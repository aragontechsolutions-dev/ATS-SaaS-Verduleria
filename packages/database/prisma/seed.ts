// Seed de desarrollo: crea una verdulería demo con catálogo típico uruguayo,
// lista de precios de mostrador y la config CFE apuntando al RUT de test de FEU.
//
// Ejecutar: npm run seed -w @ats/database

import {
  PrismaClient,
  IvaIndicador,
  UnidadMedida,
  Role,
  RegimenFiscal,
  TipoListaPrecio,
  ModuleKey,
  SubscriptionStatus,
} from '../client';
import { seedIvaRules } from './iva-rules';

const prisma = new PrismaClient();

// Catálogo de planes (editable). Los módulos se activan por plan.
//
// El CFE NO va en los planes: es un ADD-ON que se concede por tenant
// (Subscription.modulosExtra = [CFE]) porque tiene costo real por RUT (Surtec) y
// una verdulería Monotributo está exenta. El plan FUNDADOR (interno, 1 cliente)
// sí trae todos los módulos, CFE incluido.
const PLANES: Array<{
  code: string;
  nombre: string;
  descripcion: string;
  precioMensual: number;
  orden: number;
  publico: boolean;
  modules: ModuleKey[];
  maxUsuarios: number | null;
  maxSucursales: number | null;
  maxProductos: number | null;
  maxDispositivosPos: number | null;
}> = [
  {
    code: 'BASICO',
    nombre: 'Comercio',
    descripcion: 'POS offline, catálogo, caja y control de stock. Ideal para arrancar (Monotributo).',
    precioMensual: 1500,
    orden: 1,
    publico: true,
    modules: [ModuleKey.POS, ModuleKey.INVENTORY],
    maxUsuarios: 2,
    maxSucursales: 1,
    maxProductos: 120,
    maxDispositivosPos: 1,
  },
  {
    code: 'PRO',
    nombre: 'Pro',
    descripcion: 'Suma compras, listas de precios, reportes avanzados y cuenta corriente de mayoristas.',
    precioMensual: 2500,
    orden: 2,
    publico: true,
    modules: [
      ModuleKey.POS,
      ModuleKey.INVENTORY,
      ModuleKey.PURCHASES,
      ModuleKey.PRICING,
      ModuleKey.REPORTS_ADVANCED,
      ModuleKey.WHOLESALE,
    ],
    maxUsuarios: 5,
    maxSucursales: 1,
    maxProductos: 1000,
    maxDispositivosPos: 3,
  },
  {
    code: 'FULL',
    nombre: 'Full',
    descripcion: 'Todo: tienda online con reparto y app del repartidor, multi-sucursal y balanza en vivo.',
    precioMensual: 4000,
    orden: 3,
    publico: true,
    modules: [
      ModuleKey.POS,
      ModuleKey.INVENTORY,
      ModuleKey.PURCHASES,
      ModuleKey.PRICING,
      ModuleKey.REPORTS_ADVANCED,
      ModuleKey.WHOLESALE,
      ModuleKey.DELIVERY,
      ModuleKey.MULTI_SUCURSAL,
      ModuleKey.SCALE_LIVE,
    ],
    maxUsuarios: null,
    maxSucursales: null,
    maxProductos: null,
    maxDispositivosPos: null,
  },
  {
    // Interno: NO se muestra en la página de precios. Un único cliente fundador
    // (todo gratis a cambio de caso de éxito + estudio de datos).
    code: 'FUNDADOR',
    nombre: 'Fundador',
    descripcion: 'Acceso interno con todas las funcionalidades (incluye CFE), sin costo. Cliente fundador.',
    precioMensual: 0,
    orden: 99,
    publico: false,
    modules: [
      ModuleKey.POS,
      ModuleKey.CFE,
      ModuleKey.INVENTORY,
      ModuleKey.PURCHASES,
      ModuleKey.PRICING,
      ModuleKey.REPORTS_ADVANCED,
      ModuleKey.WHOLESALE,
      ModuleKey.DELIVERY,
      ModuleKey.MULTI_SUCURSAL,
      ModuleKey.SCALE_LIVE,
    ],
    maxUsuarios: null,
    maxSucursales: null,
    maxProductos: null,
    maxDispositivosPos: null,
  },
];

// Catálogo base (estacionalidad hemisferio sur simplificada). precio = mostrador con IVA.
const CATALOGO: Array<{
  plu: number;
  nombre: string;
  categoria: string;
  unidadVenta: UnidadMedida;
  unidadCompra: UnidadMedida;
  factor: number;
  precio: number;
  pesable: boolean;
  iva?: IvaIndicador;
}> = [
  { plu: 1, nombre: 'Tomate perita', categoria: 'Verduras', unidadVenta: 'KG', unidadCompra: 'CAJON', factor: 18, precio: 89, pesable: true },
  { plu: 2, nombre: 'Papa lavada', categoria: 'Tubérculos', unidadVenta: 'KG', unidadCompra: 'BOLSA', factor: 25, precio: 52, pesable: true },
  { plu: 3, nombre: 'Cebolla', categoria: 'Verduras', unidadVenta: 'KG', unidadCompra: 'BOLSA', factor: 25, precio: 48, pesable: true },
  { plu: 4, nombre: 'Lechuga mantecosa', categoria: 'Hoja', unidadVenta: 'UNIDAD', unidadCompra: 'CAJON', factor: 24, precio: 45, pesable: false },
  { plu: 5, nombre: 'Acelga', categoria: 'Hoja', unidadVenta: 'ATADO', unidadCompra: 'CAJON', factor: 20, precio: 40, pesable: false },
  { plu: 6, nombre: 'Morrón rojo', categoria: 'Verduras', unidadVenta: 'KG', unidadCompra: 'CAJON', factor: 10, precio: 190, pesable: true },
  { plu: 7, nombre: 'Zanahoria', categoria: 'Tubérculos', unidadVenta: 'KG', unidadCompra: 'BOLSA', factor: 20, precio: 55, pesable: true },
  { plu: 8, nombre: 'Manzana roja', categoria: 'Frutas', unidadVenta: 'KG', unidadCompra: 'CAJON', factor: 18, precio: 98, pesable: true },
  { plu: 9, nombre: 'Banana', categoria: 'Frutas', unidadVenta: 'KG', unidadCompra: 'CAJON', factor: 20, precio: 72, pesable: true },
  { plu: 10, nombre: 'Naranja', categoria: 'Frutas', unidadVenta: 'KG', unidadCompra: 'BOLSA', factor: 20, precio: 60, pesable: true },
];

async function main() {
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'demo-maldonado' },
    update: {},
    create: {
      nombre: 'Verdulería Demo Maldonado',
      slug: 'demo-maldonado',
      rut: '218617380010', // RUT de test de FEU
      razonSocial: 'ACME VERDULERIA SRL',
      regimenFiscal: RegimenFiscal.LITERAL_E,
      direccion: 'Av. Roosevelt, Maldonado',
      cfeConfig: {
        create: {
          provider: 'FEU',
          ambiente: 'test',
          emisorRut: '218617380010',
          sucursalDefault: 1,
          codMontosBrutos: 1,
        },
      },
      sucursales: {
        create: { nombre: 'Casa central', codigo: 1, direccion: 'Av. Roosevelt, Maldonado' },
      },
    },
  });

  // La contraseña la gestiona Supabase Auth; acá solo aseguramos que exista
  // nuestro User (el backend lo enlaza al usuario de Supabase por email).
  const admin = await prisma.user.upsert({
    where: { email: 'admin@demo.uy' },
    update: {},
    create: { email: 'admin@demo.uy', nombre: 'Admin Demo', homeTenantId: tenant.id },
  });

  // Super-admin de la PLATAFORMA (Aragon), por encima de todos los tenants.
  // No pertenece a ninguna verdulería: opera la Consola de Plataforma.
  await prisma.user.upsert({
    where: { email: 'owner@aragontech.uy' },
    update: { isPlatformAdmin: true },
    create: { email: 'owner@aragontech.uy', nombre: 'Aragon Owner', isPlatformAdmin: true },
  });

  await prisma.membership.upsert({
    where: { tenantId_userId: { tenantId: tenant.id, userId: admin.id } },
    update: {},
    create: { tenantId: tenant.id, userId: admin.id, role: Role.ADMIN },
  });

  // Planes (catálogo de niveles) y suscripción demo (Full para probar todo).
  const planesById = new Map<string, string>();
  for (const p of PLANES) {
    const plan = await prisma.plan.upsert({
      where: { code: p.code },
      update: {
        nombre: p.nombre,
        descripcion: p.descripcion,
        precioMensual: p.precioMensual,
        orden: p.orden,
        publico: p.publico,
        modules: p.modules,
        maxUsuarios: p.maxUsuarios,
        maxSucursales: p.maxSucursales,
        maxProductos: p.maxProductos,
        maxDispositivosPos: p.maxDispositivosPos,
      },
      create: {
        code: p.code,
        nombre: p.nombre,
        descripcion: p.descripcion,
        precioMensual: p.precioMensual,
        orden: p.orden,
        publico: p.publico,
        modules: p.modules,
        maxUsuarios: p.maxUsuarios,
        maxSucursales: p.maxSucursales,
        maxProductos: p.maxProductos,
        maxDispositivosPos: p.maxDispositivosPos,
      },
    });
    planesById.set(p.code, plan.id);
  }

  // Tenant demo = Fundador (todos los módulos, incluido CFE) para probar todo en local.
  await prisma.subscription.upsert({
    where: { tenantId: tenant.id },
    update: { planId: planesById.get('FUNDADOR')!, estado: SubscriptionStatus.ACTIVA },
    create: { tenantId: tenant.id, planId: planesById.get('FUNDADOR')!, estado: SubscriptionStatus.ACTIVA },
  });

  const priceList = await prisma.priceList.upsert({
    where: { id: tenant.id }, // placeholder id; real lookup below
    update: {},
    create: { tenantId: tenant.id, nombre: 'Mostrador', tipo: TipoListaPrecio.MOSTRADOR },
  }).catch(async () => {
    return prisma.priceList.create({
      data: { tenantId: tenant.id, nombre: 'Mostrador', tipo: TipoListaPrecio.MOSTRADOR },
    });
  });

  // Categorías default con su tasa de IVA (docs/CFE-IVA.md §4). El producto
  // hereda la tasa de su categoría; el contador la puede editar por excepción.
  const IVA_POR_CATEGORIA: Record<string, IvaIndicador> = {
    Verduras: IvaIndicador.MINIMA,
    Hoja: IvaIndicador.MINIMA,
    Tubérculos: IvaIndicador.MINIMA,
    Frutas: IvaIndicador.MINIMA,
    Cítricos: IvaIndicador.MINIMA,
    'Flores y plantas': IvaIndicador.MINIMA,
    'Almacén - primera necesidad': IvaIndicador.MINIMA,
    'Almacén - elaborados/envasados': IvaIndicador.BASICA,
    'Procesados / cuarta gama': IvaIndicador.BASICA,
    'Lácteos - leche': IvaIndicador.EXENTO,
    'Limpieza / varios': IvaIndicador.BASICA,
  };

  const categoriasCache = new Map<string, string>();
  async function getCategoria(nombre: string): Promise<string> {
    if (categoriasCache.has(nombre)) return categoriasCache.get(nombre)!;
    const ivaDefault = IVA_POR_CATEGORIA[nombre] ?? IvaIndicador.MINIMA;
    const cat = await prisma.categoria.upsert({
      where: { tenantId_nombre: { tenantId: tenant.id, nombre } },
      update: { ivaIndicadorDefault: ivaDefault },
      create: { tenantId: tenant.id, nombre, ivaIndicadorDefault: ivaDefault },
    });
    categoriasCache.set(nombre, cat.id);
    return cat.id;
  }

  for (const p of CATALOGO) {
    const categoriaId = await getCategoria(p.categoria);
    const product = await prisma.product.upsert({
      where: { tenantId_plu: { tenantId: tenant.id, plu: p.plu } },
      update: {},
      create: {
        tenantId: tenant.id,
        nombre: p.nombre,
        categoriaId,
        plu: p.plu,
        unidadVenta: p.unidadVenta,
        unidadCompra: p.unidadCompra,
        factorConversion: p.factor,
        esPesable: p.pesable,
        // Hereda la tasa de la categoría (todos frescos en estado natural).
        ivaIndicador: p.iva ?? IVA_POR_CATEGORIA[p.categoria] ?? IvaIndicador.MINIMA,
        esEstadoNatural: true,
        esImportado: false,
        mermaPct: 0.06,
      },
    });
    await prisma.priceListItem.upsert({
      where: { priceListId_productId: { priceListId: priceList.id, productId: product.id } },
      update: { precio: p.precio },
      create: { tenantId: tenant.id, priceListId: priceList.id, productId: product.id, precio: p.precio },
    });
  }

  const nReglas = await seedIvaRules(prisma);

  console.log(
    `✓ Seed OK. Tenant=${tenant.slug}  productos=${CATALOGO.length}  planes=${PLANES.length}  reglasIVA=${nReglas}  (sub demo=FULL)`,
  );
  console.log('  Usuario app (tenant admin): admin@demo.uy');
  console.log('  Super-admin plataforma:     owner@aragontech.uy');
  console.log('  (creá ambos logins en Supabase → Authentication → Users, con el mismo email)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
