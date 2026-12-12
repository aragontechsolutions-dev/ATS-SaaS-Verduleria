import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { IvaIndicador, Prisma, TipoListaPrecio } from '@ats/database';
import { PrismaService } from '../prisma/prisma.service';
import { IvaService } from '../iva/iva.service';
import { EntitlementsService, limiteAlcanzado } from '../entitlements/entitlements.service';
import { getTenantContext } from '../tenant/tenant-context';

/** Solo estos roles pueden fijar el IVA a mano (override del motor). */
const ROLES_OVERRIDE_IVA = new Set(['ADMIN', 'CONTADOR']);
import { PromoTipo } from '@ats/database';
import { normalizarFila, normalizarNombre } from './catalog-import';
import type {
  BulkPriceDto,
  CreateCategoriaDto,
  CreatePromoDto,
  CreateProductDto,
  ImportCatalogDto,
  UpdateCategoriaDto,
  UpdateProductDto,
  UpdatePromoDto,
} from './products.dto';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly iva: IvaService,
    private readonly entitlements: EntitlementsService,
  ) {}

  /** Productos activos: los que cuentan para el límite del plan. */
  private contarActivos(tenantId: string): Promise<number> {
    return this.prisma.product.count({ where: { tenantId, activo: true } });
  }

  /** Lista de precios de mostrador del tenant (la crea si no existe). */
  private async mostradorListId(tenantId: string): Promise<string> {
    const existing = await this.prisma.priceList.findFirst({
      where: { tenantId, tipo: TipoListaPrecio.MOSTRADOR },
      orderBy: { createdAt: 'asc' },
    });
    if (existing) return existing.id;
    const created = await this.prisma.priceList.create({
      data: { tenantId, nombre: 'Mostrador', tipo: TipoListaPrecio.MOSTRADOR },
    });
    return created.id;
  }

  async list(tenantId: string) {
    const listId = await this.mostradorListId(tenantId);
    const products = await this.prisma.product.findMany({
      where: { tenantId },
      orderBy: { nombre: 'asc' },
      include: { categoria: true, priceItems: { where: { priceListId: listId } } },
    });
    return products.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      plu: p.plu,
      codigoBarras: p.codigoBarras,
      categoriaId: p.categoriaId,
      categoriaNombre: p.categoria?.nombre ?? null,
      unidadVenta: p.unidadVenta,
      esPesable: p.esPesable,
      ivaIndicador: p.ivaIndicador,
      ivaOverride: p.ivaOverride,
      ivaRegla: p.ivaRegla,
      esEstadoNatural: p.esEstadoNatural,
      esImportado: p.esImportado,
      imagenUrl: p.imagenUrl,
      visibleOnline: p.visibleOnline,
      descripcionOnline: p.descripcionOnline,
      proveedorId: p.proveedorId,
      stockMinimo: p.stockMinimo != null ? Number(p.stockMinimo) : null,
      activo: p.activo,
      precio: Number(p.priceItems[0]?.precio ?? 0),
    }));
  }

  /** Clasifica un nombre con el motor de IVA (para la vista previa del alta). */
  clasificarIva(nombre: string) {
    return this.iva.clasificar(nombre);
  }

  /** ¿El usuario del request puede fijar el IVA a mano? (ADMIN/CONTADOR). */
  private puedeOverrideIva(): boolean {
    const role = getTenantContext()?.role ?? '';
    return ROLES_OVERRIDE_IVA.has(role);
  }

  async create(tenantId: string, dto: CreateProductDto) {
    await this.entitlements.assertWithinLimit(tenantId, 'maxProductos', await this.contarActivos(tenantId));
    const listId = await this.mostradorListId(tenantId);
    if (dto.categoriaId) await this.assertCategoria(tenantId, dto.categoriaId);

    // IVA: por override manual del contador (solo ADMIN/CONTADOR), o asignado por
    // el motor según el nombre.
    let iva: { ivaIndicador: IvaIndicador; esEstadoNatural: boolean; esImportado: boolean; ivaOverride: boolean; ivaRegla: string | null };
    if (dto.ivaOverride && dto.ivaIndicador && this.puedeOverrideIva()) {
      iva = {
        ivaIndicador: dto.ivaIndicador,
        esEstadoNatural: dto.esEstadoNatural ?? false,
        esImportado: dto.esImportado ?? false,
        ivaOverride: true,
        ivaRegla: null,
      };
    } else {
      const c = await this.iva.clasificar(dto.nombre);
      iva = {
        ivaIndicador: c.ivaIndicador as IvaIndicador,
        esEstadoNatural: c.esEstadoNatural,
        esImportado: c.esImportado,
        ivaOverride: false,
        ivaRegla: c.regla,
      };
    }

    const product = await this.prisma.product.create({
      data: {
        tenantId,
        nombre: dto.nombre,
        unidadVenta: dto.unidadVenta,
        esPesable: dto.esPesable,
        ...iva,
        categoriaId: dto.categoriaId,
        plu: dto.plu,
        codigoBarras: dto.codigoBarras,
        imagenUrl: dto.imagenUrl,
        ...(dto.visibleOnline !== undefined ? { visibleOnline: dto.visibleOnline } : {}),
        ...(dto.descripcionOnline !== undefined ? { descripcionOnline: dto.descripcionOnline || null } : {}),
        priceItems: { create: { tenantId, priceListId: listId, precio: new Prisma.Decimal(dto.precio) } },
      },
    });
    return { id: product.id };
  }

  /**
   * Importación masiva de catálogo (onboarding). Crea/actualiza productos y su
   * precio de mostrador desde filas ya parseadas por el panel. Coincide un
   * producto existente por PLU (si viene) o por nombre normalizado. El IVA de los
   * productos nuevos lo asigna el motor; los existentes conservan su IVA.
   */
  async importCatalog(tenantId: string, dto: ImportCatalogDto) {
    const listId = await this.mostradorListId(tenantId);

    // Precargar categorías y productos existentes para no consultar por fila.
    const [cats, prods] = await Promise.all([
      this.prisma.categoria.findMany({ where: { tenantId }, select: { id: true, nombre: true } }),
      this.prisma.product.findMany({ where: { tenantId }, select: { id: true, nombre: true, plu: true } }),
    ]);
    const catByName = new Map(cats.map((c) => [normalizarNombre(c.nombre), c.id]));
    const prodByPlu = new Map<number, string>();
    const prodByName = new Map<string, string>();
    for (const p of prods) {
      if (p.plu != null) prodByPlu.set(p.plu, p.id);
      prodByName.set(normalizarNombre(p.nombre), p.id);
    }

    // Límite del plan: los productos nuevos se crean hasta el tope; el resto se
    // informa por fila (las actualizaciones de existentes no cuentan).
    const maxProductos = await this.entitlements.getLimit(tenantId, 'maxProductos');
    let activos = maxProductos === null ? 0 : await this.contarActivos(tenantId);

    let creados = 0;
    let actualizados = 0;
    const errores: Array<{ fila: number; motivo: string }> = [];

    for (let i = 0; i < dto.items.length; i++) {
      const fila = i + 1;
      const r = normalizarFila(dto.items[i]);
      if (!r.ok) {
        errores.push({ fila, motivo: r.motivo });
        continue;
      }
      const f = r.fila;
      try {
        // Categoría: reutiliza la existente (por nombre) o la crea.
        let categoriaId: string | null = null;
        if (f.categoria) {
          const key = normalizarNombre(f.categoria);
          categoriaId = catByName.get(key) ?? null;
          if (!categoriaId) {
            const c = await this.prisma.categoria.create({ data: { tenantId, nombre: f.categoria } });
            categoriaId = c.id;
            catByName.set(key, c.id);
          }
        }

        const existingId =
          (f.plu != null ? prodByPlu.get(f.plu) : undefined) ?? prodByName.get(normalizarNombre(f.nombre));

        if (existingId) {
          await this.prisma.product.update({
            where: { id: existingId },
            data: {
              nombre: f.nombre,
              unidadVenta: f.unidad,
              esPesable: f.pesable,
              visibleOnline: f.visibleOnline,
              ...(categoriaId ? { categoriaId } : {}),
              ...(f.plu != null ? { plu: f.plu } : {}),
              ...(f.codigoBarras ? { codigoBarras: f.codigoBarras } : {}),
            },
          });
          await this.prisma.priceListItem.upsert({
            where: { priceListId_productId: { priceListId: listId, productId: existingId } },
            update: { precio: new Prisma.Decimal(f.precio) },
            create: { tenantId, priceListId: listId, productId: existingId, precio: new Prisma.Decimal(f.precio) },
          });
          actualizados++;
        } else {
          if (maxProductos !== null && activos >= maxProductos) {
            errores.push({ fila, motivo: limiteAlcanzado('maxProductos', maxProductos) });
            continue;
          }
          const c = await this.iva.clasificar(f.nombre);
          const p = await this.prisma.product.create({
            data: {
              tenantId,
              nombre: f.nombre,
              unidadVenta: f.unidad,
              esPesable: f.pesable,
              ivaIndicador: c.ivaIndicador as IvaIndicador,
              esEstadoNatural: c.esEstadoNatural,
              esImportado: c.esImportado,
              ivaOverride: false,
              ivaRegla: c.regla,
              categoriaId,
              plu: f.plu,
              codigoBarras: f.codigoBarras,
              visibleOnline: f.visibleOnline,
              priceItems: { create: { tenantId, priceListId: listId, precio: new Prisma.Decimal(f.precio) } },
            },
          });
          prodByName.set(normalizarNombre(f.nombre), p.id);
          if (f.plu != null) prodByPlu.set(f.plu, p.id);
          creados++;
          activos++;
        }
      } catch (e) {
        const msg = e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'
          ? 'PLU o código de barras duplicado'
          : e instanceof Error ? e.message : 'Error al guardar';
        errores.push({ fila, motivo: msg });
      }
    }

    return { total: dto.items.length, creados, actualizados, errores };
  }

  /** Marca/desmarca en bloque la visibilidad en la tienda online. */
  async setVisibleOnline(tenantId: string, ids: string[], visible: boolean) {
    const res = await this.prisma.product.updateMany({
      where: { tenantId, id: { in: ids } },
      data: { visibleOnline: visible },
    });
    return { actualizados: res.count };
  }

  async update(tenantId: string, id: string, dto: UpdateProductDto) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId } });
    if (!product) throw new NotFoundException('Producto no encontrado');
    if (dto.categoriaId) await this.assertCategoria(tenantId, dto.categoriaId);
    if (dto.activo === true && !product.activo) {
      await this.entitlements.assertWithinLimit(tenantId, 'maxProductos', await this.contarActivos(tenantId));
    }

    // Resuelve el IVA: override del contador, reclasificación del motor, o sin cambios.
    const iva = await this.resolverIvaUpdate(product, dto);

    await this.prisma.product.update({
      where: { id },
      data: {
        nombre: dto.nombre,
        unidadVenta: dto.unidadVenta,
        esPesable: dto.esPesable,
        ...iva,
        categoriaId: dto.categoriaId,
        plu: dto.plu,
        codigoBarras: dto.codigoBarras,
        imagenUrl: dto.imagenUrl,
        ...(dto.visibleOnline !== undefined ? { visibleOnline: dto.visibleOnline } : {}),
        ...(dto.descripcionOnline !== undefined ? { descripcionOnline: dto.descripcionOnline || null } : {}),
        ...(dto.proveedorId !== undefined ? { proveedorId: dto.proveedorId || null } : {}),
        ...(dto.stockMinimo !== undefined ? { stockMinimo: new Prisma.Decimal(dto.stockMinimo) } : {}),
        activo: dto.activo,
      },
    });

    if (dto.precio !== undefined) {
      const listId = await this.mostradorListId(tenantId);
      await this.prisma.priceListItem.upsert({
        where: { priceListId_productId: { priceListId: listId, productId: id } },
        update: { precio: new Prisma.Decimal(dto.precio) },
        create: { tenantId, priceListId: listId, productId: id, precio: new Prisma.Decimal(dto.precio) },
      });
    }
    return { id };
  }

  /**
   * Decide qué campos de IVA escribir al actualizar un producto:
   *  - override del contador → guarda los valores manuales, sin reclasificar.
   *  - sin override → si cambió el nombre (o se acaba de sacar el override),
   *    reclasifica con el motor; si no, no toca el IVA.
   */
  private async resolverIvaUpdate(
    product: { nombre: string; ivaIndicador: IvaIndicador; esEstadoNatural: boolean; esImportado: boolean; ivaOverride: boolean; ivaRegla: string | null },
    dto: UpdateProductDto,
  ): Promise<Prisma.ProductUncheckedUpdateInput> {
    // Los cambios de override solo los aplica un rol habilitado (ADMIN/CONTADOR).
    const puede = this.puedeOverrideIva();
    const overrideReq = puede ? dto.ivaOverride : undefined;
    const overrideNext = overrideReq ?? product.ivaOverride;

    if (overrideNext) {
      return {
        ivaIndicador: (puede ? dto.ivaIndicador : undefined) ?? product.ivaIndicador,
        esEstadoNatural: (puede ? dto.esEstadoNatural : undefined) ?? product.esEstadoNatural,
        esImportado: (puede ? dto.esImportado : undefined) ?? product.esImportado,
        ivaOverride: true,
        ivaRegla: null,
      };
    }

    const nombreCambia = dto.nombre !== undefined && dto.nombre !== product.nombre;
    const seSacoOverride = product.ivaOverride === true; // pasaba a auto
    if (!nombreCambia && !seSacoOverride) return {}; // nada que reclasificar

    const c = await this.iva.clasificar(dto.nombre ?? product.nombre);
    return {
      ivaIndicador: c.ivaIndicador as IvaIndicador,
      esEstadoNatural: c.esEstadoNatural,
      esImportado: c.esImportado,
      ivaOverride: false,
      ivaRegla: c.regla,
    };
  }

  // --- Categorías ---
  async listCategorias(tenantId: string) {
    return this.prisma.categoria.findMany({ where: { tenantId }, orderBy: { orden: 'asc' } });
  }

  async createCategoria(tenantId: string, dto: CreateCategoriaDto) {
    return this.prisma.categoria.create({
      data: { tenantId, nombre: dto.nombre, ivaIndicadorDefault: dto.ivaIndicadorDefault },
    });
  }

  async updateCategoria(tenantId: string, id: string, dto: UpdateCategoriaDto) {
    await this.assertCategoria(tenantId, id);
    return this.prisma.categoria.update({
      where: { id },
      data: { nombre: dto.nombre, ivaIndicadorDefault: dto.ivaIndicadorDefault, orden: dto.orden },
    });
  }

  /**
   * Actualización masiva de precios de mostrador (por % o precio fijo), opcional
   * por categoría y con redondeo. Pensado para el ajuste diario de la verdulería.
   */
  async bulkUpdatePrices(tenantId: string, dto: BulkPriceDto) {
    if (dto.operacion === 'PORCENTAJE' && dto.valor <= -100) {
      throw new BadRequestException('El porcentaje dejaría precios negativos');
    }
    const listId = await this.mostradorListId(tenantId);
    const items = await this.prisma.priceListItem.findMany({
      where: {
        tenantId,
        priceListId: listId,
        product: { is: { activo: true, ...(dto.categoriaId ? { categoriaId: dto.categoriaId } : {}) } },
      },
    });

    let actualizados = 0;
    for (const it of items) {
      const actual = Number(it.precio);
      let nuevo = dto.operacion === 'FIJO' ? dto.valor : actual * (1 + dto.valor / 100);
      if (dto.redondear && dto.redondear > 0) nuevo = Math.round(nuevo / dto.redondear) * dto.redondear;
      nuevo = Math.max(0, Number(nuevo.toFixed(4)));
      await this.prisma.priceListItem.update({ where: { id: it.id }, data: { precio: new Prisma.Decimal(nuevo) } });
      actualizados++;
    }
    return { actualizados };
  }

  // --- Promociones ----------------------------------------------------------

  async listPromos(tenantId: string) {
    const promos = await this.prisma.promo.findMany({
      where: { tenantId },
      include: { product: { select: { nombre: true } } },
      orderBy: [{ activo: 'desc' }, { createdAt: 'desc' }],
    });
    return promos.map((p) => this.promoRow(p));
  }

  async createPromo(tenantId: string, dto: CreatePromoDto) {
    this.validarPromo(dto.tipo, dto.llevaN, dto.pagaM, dto.precioTotal);
    const prod = await this.prisma.product.findFirst({ where: { id: dto.productId, tenantId }, select: { id: true } });
    if (!prod) throw new NotFoundException('Producto no encontrado');
    const p = await this.prisma.promo.create({
      data: {
        tenantId,
        productId: dto.productId,
        nombre: dto.nombre,
        tipo: dto.tipo,
        llevaN: dto.llevaN,
        pagaM: dto.tipo === PromoTipo.NXM ? dto.pagaM : null,
        precioTotal: dto.tipo === PromoTipo.CANTIDAD ? new Prisma.Decimal(dto.precioTotal ?? 0) : null,
        desde: dto.desde ? new Date(dto.desde) : null,
        hasta: dto.hasta ? new Date(dto.hasta) : null,
        activo: dto.activo ?? true,
      },
      include: { product: { select: { nombre: true } } },
    });
    return this.promoRow(p);
  }

  async updatePromo(tenantId: string, id: string, dto: UpdatePromoDto) {
    const actual = await this.prisma.promo.findFirst({ where: { id, tenantId } });
    if (!actual) throw new NotFoundException('Promoción no encontrada');
    const tipo = dto.tipo ?? actual.tipo;
    const llevaN = dto.llevaN ?? actual.llevaN;
    const pagaM = dto.pagaM ?? actual.pagaM ?? undefined;
    const precioTotal = dto.precioTotal ?? (actual.precioTotal != null ? Number(actual.precioTotal) : undefined);
    this.validarPromo(tipo, llevaN, pagaM, precioTotal);
    const p = await this.prisma.promo.update({
      where: { id },
      data: {
        nombre: dto.nombre,
        tipo: dto.tipo,
        llevaN: dto.llevaN,
        pagaM: tipo === PromoTipo.NXM ? pagaM ?? null : null,
        precioTotal: tipo === PromoTipo.CANTIDAD ? new Prisma.Decimal(precioTotal ?? 0) : null,
        desde: dto.desde !== undefined ? (dto.desde ? new Date(dto.desde) : null) : undefined,
        hasta: dto.hasta !== undefined ? (dto.hasta ? new Date(dto.hasta) : null) : undefined,
        activo: dto.activo,
      },
      include: { product: { select: { nombre: true } } },
    });
    return this.promoRow(p);
  }

  async deletePromo(tenantId: string, id: string) {
    const p = await this.prisma.promo.findFirst({ where: { id, tenantId }, select: { id: true } });
    if (!p) throw new NotFoundException('Promoción no encontrada');
    await this.prisma.promo.delete({ where: { id } });
    return { ok: true };
  }

  private validarPromo(tipo: PromoTipo, llevaN: number, pagaM?: number | null, precioTotal?: number | null): void {
    if (tipo === PromoTipo.NXM) {
      if (pagaM == null || pagaM < 1 || pagaM >= llevaN) {
        throw new BadRequestException('En NxM, "paga M" debe ser menor que "lleva N".');
      }
    } else if (tipo === PromoTipo.CANTIDAD) {
      if (precioTotal == null || precioTotal <= 0) {
        throw new BadRequestException('En "N por precio", indicá el precio total.');
      }
    }
  }

  private promoRow(p: {
    id: string; productId: string; nombre: string; tipo: PromoTipo; llevaN: number;
    pagaM: number | null; precioTotal: Prisma.Decimal | null; desde: Date | null; hasta: Date | null;
    activo: boolean; product?: { nombre: string };
  }) {
    return {
      id: p.id,
      productId: p.productId,
      productoNombre: p.product?.nombre ?? '',
      nombre: p.nombre,
      tipo: p.tipo,
      llevaN: p.llevaN,
      pagaM: p.pagaM,
      precioTotal: p.precioTotal != null ? Number(p.precioTotal) : null,
      desde: p.desde,
      hasta: p.hasta,
      activo: p.activo,
    };
  }

  private async assertCategoria(tenantId: string, categoriaId: string): Promise<void> {
    const cat = await this.prisma.categoria.findFirst({ where: { id: categoriaId, tenantId } });
    if (!cat) throw new BadRequestException('Categoría inexistente');
  }
}
