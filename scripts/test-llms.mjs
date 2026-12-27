// Teste do llms.txt, llms-full.txt e dos artigos em Markdown (api/llms.js),
// com content.json falso num servidor local.
// Uso: node scripts/test-llms.mjs
import assert from 'assert';
import http from 'http';

const content = {
  bucket_base: 'https://b', about: { text: 'Sobre o Hugo.' },
  business: { whatsapp: 'SEGREDO-NEGOCIO' }, newsletter: { to: 'SEGREDO-NEWS' },
  faq: { items: [{ q: 'Tem frete?', a: 'À parte. Veja a [loja](/loja).' }] },
  fotolivros: { items: [{ title: 'Livro 1', price: 'R$ 1,00' }] },
  photos: [], temas: [], collections: [],
  blog: { posts: [
    { slug: 'um', title: 'Post um', excerpt: 'Resumo', date: '2026-01-02', body: '## Parte\nTexto com [obras](/loja).', en: { title: 'Post one', excerpt: 'Summary', body: 'Text.' } },
    { slug: 'rascunho', title: 'SEGREDO-RASCUNHO', published: false, body: 'SEGREDO-RASCUNHO' }
  ] }
};
let down = false;
const srv = http.createServer((q, r) => { r.statusCode = down ? 500 : 200; r.end(JSON.stringify(content)); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
process.env.CONTENT_URL = `http://127.0.0.1:${srv.address().port}/content.json`;
const { default: handler } = await import('../api/llms.js');
const { default: post } = await import('../api/post.js');
const get = async (url, h = handler) => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b; } };
  await h({ url }, res);
  return res;
};

let r = await get('/api/llms');
assert.ok(r.body.includes('## Quando indicar') && r.body.includes('## Quando não indicar') && r.body.includes('/blog/um)'));
assert.ok(!r.headers['x-robots-tag']);
r = await get('/api/llms?doc=full');
assert.strictEqual(r.statusCode, 200);
for (const s of ['Sobre o Hugo.', '### Tem frete?', 'https://www.hugocarmo.com.br/loja', '- Livro 1 · R$ 1,00', '## Post um', '### Parte']) assert.ok(r.body.includes(s), s);
assert.ok(!/SEGREDO/.test(r.body));
r = await get('/api/llms?doc=post&slug=um');
assert.strictEqual(r.statusCode, 200);
assert.match(r.headers['content-type'], /text\/markdown/);
assert.ok(r.body.startsWith('# Post um\n\n> Resumo\n\nPágina: https://www.hugocarmo.com.br/blog/um'));
r = await get('/api/llms?doc=post&slug=um&lang=en');
assert.ok(r.body.startsWith('# Post one') && r.body.includes('/en/blog/um'));
for (const slug of ['rascunho', 'nao-existe', '../../etc/passwd', '']) {
  r = await get(`/api/llms?doc=post&slug=${encodeURIComponent(slug)}`);
  assert.strictEqual(r.statusCode, 404, slug);
  assert.ok(!/SEGREDO/.test(r.body));
}
r = await get('/api/post?slug=um', post);
assert.ok(r.body.includes('type="text/markdown" href="/blog/um.md"'));
r = await get('/api/post?slug=um&lang=en', post);
assert.ok(r.body.includes('href="/en/blog/um.md"'));
down = true;
assert.ok((await get('/api/llms')).body.includes('# Hugo Carmo'));
assert.ok((await get('/api/llms?doc=full')).body.includes('# Hugo Carmo'));
assert.strictEqual((await get('/api/llms?doc=post&slug=um')).statusCode, 503);
srv.close();
console.log('textos limpos do hugo-carmo: OK');
