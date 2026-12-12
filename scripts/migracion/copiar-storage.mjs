// Copia todos los archivos de Supabase Storage del proyecto viejo al nuevo.
// Recorre cada bucket (con subcarpetas y paginado), crea en el destino los buckets
// que falten y sube cada archivo con upsert. Termina con código 1 si algo falló.
//
// Variables: OLD_SUPABASE_URL, OLD_SERVICE_ROLE_KEY, NEW_SUPABASE_URL, NEW_SERVICE_ROLE_KEY
// Uso: node scripts/migracion/copiar-storage.mjs

const env = (k) => {
  const v = (process.env[k] ?? '').trim().replace(/\/$/, '');
  if (!v) throw new Error(`Falta la variable ${k}`);
  return v;
};
const ORIGEN = { url: env('OLD_SUPABASE_URL'), key: env('OLD_SERVICE_ROLE_KEY') };
const DESTINO = { url: env('NEW_SUPABASE_URL'), key: env('NEW_SERVICE_ROLE_KEY') };
const PAGINA = 100;
const PARALELO = 4;

const auth = (p) => ({ Authorization: `Bearer ${p.key}`, apikey: p.key });
const ruta = (path) => path.split('/').map(encodeURIComponent).join('/');

async function pedir(p, metodo, path, { json, body, headers } = {}) {
  for (let intento = 1; ; intento++) {
    const res = await fetch(`${p.url}/storage/v1${path}`, {
      method: metodo,
      headers: { ...auth(p), ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: json ? JSON.stringify(json) : body,
    });
    if (res.ok || intento >= 3 || (res.status < 500 && res.status !== 429)) return res;
    await new Promise((r) => setTimeout(r, 1000 * intento));
  }
}

async function listarTodo(p, bucket, prefijo = '') {
  const archivos = [];
  for (let offset = 0; ; offset += PAGINA) {
    const res = await pedir(p, 'POST', `/object/list/${bucket}`, {
      json: { prefix: prefijo, limit: PAGINA, offset, sortBy: { column: 'name', order: 'asc' } },
    });
    if (!res.ok) throw new Error(`No se pudo listar ${bucket}/${prefijo}: HTTP ${res.status} ${await res.text()}`);
    const items = await res.json();
    for (const it of items) {
      const completo = prefijo ? `${prefijo}/${it.name}` : it.name;
      if (it.id === null) archivos.push(...(await listarTodo(p, bucket, completo))); // carpeta
      else archivos.push({ path: completo, tipo: it.metadata?.mimetype ?? 'application/octet-stream' });
    }
    if (items.length < PAGINA) return archivos;
  }
}

async function copiar(bucket, archivo) {
  const baj = await pedir(ORIGEN, 'GET', `/object/${bucket}/${ruta(archivo.path)}`);
  if (!baj.ok) throw new Error(`descarga HTTP ${baj.status}`);
  const datos = Buffer.from(await baj.arrayBuffer());
  const sub = await pedir(DESTINO, 'POST', `/object/${bucket}/${ruta(archivo.path)}`, {
    body: datos,
    headers: { 'Content-Type': archivo.tipo, 'x-upsert': 'true', 'cache-control': 'max-age=3600' },
  });
  if (!sub.ok) throw new Error(`subida HTTP ${sub.status} ${await sub.text()}`);
  return datos.length;
}

async function main() {
  const resB = await pedir(ORIGEN, 'GET', '/bucket');
  if (!resB.ok) throw new Error(`No se pudieron listar los buckets del origen: HTTP ${resB.status}`);
  const buckets = await resB.json();
  const resD = await pedir(DESTINO, 'GET', '/bucket');
  if (!resD.ok) throw new Error(`No se pudieron listar los buckets del destino: HTTP ${resD.status}`);
  const enDestino = new Set((await resD.json()).map((b) => b.id));

  let total = 0, bytes = 0;
  const fallas = [];
  for (const b of buckets) {
    if (!enDestino.has(b.id)) {
      const res = await pedir(DESTINO, 'POST', '/bucket', {
        json: { id: b.id, name: b.name, public: b.public, file_size_limit: b.file_size_limit, allowed_mime_types: b.allowed_mime_types },
      });
      if (!res.ok) throw new Error(`No se pudo crear el bucket ${b.id}: HTTP ${res.status} ${await res.text()}`);
      console.log(`Bucket creado en destino: ${b.id}`);
    }
    const archivos = await listarTodo(ORIGEN, b.id);
    console.log(`Bucket ${b.id}: ${archivos.length} archivos`);
    for (let i = 0; i < archivos.length; i += PARALELO) {
      await Promise.all(archivos.slice(i, i + PARALELO).map(async (a) => {
        try { bytes += await copiar(b.id, a); total++; }
        catch (e) { fallas.push(`${b.id}/${a.path}: ${e.message}`); }
      }));
    }
  }
  console.log(`Copiados ${total} archivos (${(bytes / 1024 / 1024).toFixed(1)} MB).`);
  if (fallas.length) {
    console.error(`Fallaron ${fallas.length}:\n` + fallas.join('\n'));
    process.exit(1);
  }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
