// Render del kit: node render.js volante onepager posts
const { chromium } = require('playwright');
const path = require('path');
const dir = __dirname;
const out = (f) => path.join(dir, '..', 'entregables', f);
const url = (f) => 'file://' + path.join(dir, f);

const JOBS = {
  async volante(b) {
    const p = await b.newPage({ deviceScaleFactor: 3, viewport: { width: 560, height: 800 } });
    await p.goto(url('volante.html'), { waitUntil: 'networkidle' });
    await p.pdf({ path: out('Volante-A5-Aragon-Verduleria.pdf'), preferCSSPageSize: true, printBackground: true });
    await (await p.$('.page')).screenshot({ path: out('Volante-A5-Aragon-Verduleria.png') });
    await p.close();
  },
  async onepager(b) {
    const p = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 800, height: 1130 } });
    await p.goto(url('onepager.html'), { waitUntil: 'networkidle' });
    await p.pdf({ path: out('Presentacion-Aragon-Verduleria.pdf'), preferCSSPageSize: true, printBackground: true });
    await (await p.$('.page')).screenshot({ path: out('Presentacion-Aragon-Verduleria.png') });
    await p.close();
  },
  async posts(b) {
    const p = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 540, height: 540 } });
    await p.goto(url('posts.html'), { waitUntil: 'networkidle' });
    const posts = await p.$$('.post');
    for (let i = 0; i < posts.length; i++) {
      const id = await posts[i].getAttribute('data-id');
      await posts[i].screenshot({ path: out(`Post-${i + 1}-${id}.png`) });
    }
    await p.close();
  },
};

(async () => {
  const b = await chromium.launch();
  for (const job of process.argv.slice(2)) {
    await JOBS[job](b);
    console.log('OK', job);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
