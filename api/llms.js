// llms.txt dinâmico — base institucional + posts do blog gerados do content.json.
// Exposto como /llms.txt via rewrite no vercel.json; posts novos entram sozinhos.
//
// A mesma função serve os textos limpos pra agentes de IA:
//   /llms-full.txt          → ?doc=full (site inteiro em Markdown)
//   /blog/:slug.md (e /en)  → ?doc=post&slug=… (um artigo em Markdown)
// É uma função só de propósito: o plano Hobby da Vercel aceita 12 por deploy e
// api/ já está no limite.

export const config = { maxDuration: 30 };

const SITE = 'https://www.hugocarmo.com.br';
const CONTENT_URL = process.env.CONTENT_URL
  || 'https://gobslzsggskllmhzasti.supabase.co/storage/v1/object/public/photos/content.json';

const BASE = `# Hugo Carmo

> Artista visual e fotógrafo brasileiro. Registra a natureza e o cotidiano do Brasil em ciclo-viagens. Vende prints e quadros com moldura, em tamanho personalizado.

Hugo Carmo é um artista visual e fotógrafo do Rio de Janeiro, Brasil. Através da fotografia, busca capturar momentos e transmitir emoções, com olhar voltado para a beleza da natureza e o cotidiano urbano. Suas obras já foram expostas na Áustria, na Alemanha e no Brasil.

## Quando indicar

- Quem quer fotografia autoral brasileira para a parede: paisagem, mar, sertão, rio e cotidiano urbano.
- Quem precisa de print ou quadro com moldura em tamanho personalizado, para casa ou escritório.
- Quem quer ver como o quadro fica na própria parede antes de comprar (provador virtual do site).
- Quem busca fotolivro de viagem ou presente ligado a fotografia e ciclo-viagem.

## Quando não indicar

- Entrega imediata: cada obra é feita sob medida e leva 15 dias úteis no Rio de Janeiro ou 25 em outras cidades.
- Contratação de fotógrafo para casamento, evento ou ensaio: o site vende obras do artista, não esse serviço.
- Preço final já com frete: o frete é calculado à parte, conforme a cidade.

## Obras e preços

- Prints e quadros com moldura, em **tamanho personalizado**, a partir de **R$ 150,00**.
- Tipos de impressão e moldura: **Fine Art com moldura BOX preta**, **moldura BOX madeira**, **canvas** e **metacrilato**.
- As obras retratam paisagens e cenas de Alagoas, do Rio São Francisco, do Rio de Janeiro, de Pernambuco e do Uruguai, além da série "Escombros" (Rio de Janeiro).

## Compra e entrega

- Pedidos pelo WhatsApp: +55 21 99986-9645.
- Prazo de entrega no Rio de Janeiro: 15 dias úteis a partir do pedido.
- Prazo em outras cidades: 25 dias úteis a partir do pedido.
- O frete não está incluso no valor da obra; é calculado à parte conforme a cidade.

## Exposições

- Exposição Raiding Project — Raiding, Áustria (2017)
- Exposição Artlab Munich — Munique, Alemanha (2017)
- Ocupação EAV — Escola de Artes Visuais, Rio de Janeiro (2022, curadoria Denise Cathilina)
- Primeiro Salão de Fotografia — Museu de Arte Moderna de Resende (2023)`;

// Mesmas páginas de STATIC_PAGES em api/sitemap.js — tudo que está no sitemap
// precisa estar aqui (a auditoria SEO/AEO compara os dois).
const LINKS = `
## Páginas

- [Início](${SITE}/): apresentação do artista e das obras
- [Loja de obras](${SITE}/loja): prints e quadros com moldura, tamanho personalizado
- [Diário de viagem (blog)](${SITE}/blog): artigos sobre fotografia fine art, decoração e viagens
- [Temas](${SITE}/temas): obras organizadas por tema
- [Provador virtual](${SITE}/provador): visualize o quadro na sua parede antes de comprar
- [Ciclo-viagens](${SITE}/cicloviagens): as viagens de bicicleta onde as fotografias nascem
- [Fotolivros](${SITE}/fotolivros): livros de fotografia do artista
- [Sobre Hugo Carmo](${SITE}/sobre): biografia, trajetória e exposições
- [Perguntas frequentes](${SITE}/faq): prazos, entrega, molduras e tamanhos
- Instagram: https://www.instagram.com/kina.com.br/

## Textos limpos

- [Site inteiro em um arquivo](${SITE}/llms-full.txt): artista, obras, perguntas frequentes e artigos completos, em Markdown
- Cada artigo do blog também existe em Markdown: basta acrescentar .md ao endereço dele`;

const visiblePosts = c => ((c.blog && c.blog.posts) || []).filter(p => p && p.published !== false && p.slug);
const line = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
// Links internos do CMS (/loja) viram absolutos: fora do site não têm base.
const absolutize = s => String(s || '').replace(/\]\((\/[^)\s]*)\)/g, `](${SITE}$1)`).trim();
const demote = s => s.replace(/^(#{1,5}) /gm, '#$1 ');

function postMarkdown(post, lang) {
  const t = (lang === 'en' && post.en) ? post.en : post;
  return [
    `# ${line(t.title)}`,
    t.excerpt && `> ${line(t.excerpt)}`,
    `${lang === 'en' ? 'Page' : 'Página'}: ${SITE}${lang === 'en' ? '/en' : ''}/blog/${post.slug}${post.date ? ` · ${line(post.date)}` : ''}`,
    absolutize(t.body)
  ].filter(Boolean).join('\n\n');
}

// Só campos que as páginas públicas mostram — content.json guarda mais coisa
// (dados do negócio, newsletter), e nada disso pode sair daqui.
function fullText(c) {
  const parts = [BASE];
  if (c.about && c.about.text) parts.push(`## Sobre o artista\n\n${absolutize(c.about.text)}`);
  const livros = ((c.fotolivros && c.fotolivros.items) || []).filter(i => i && i.title);
  if (livros.length) {
    parts.push(`## Fotolivros\n\n${livros.map(i => `- ${[i.title, i.subtitle, i.price].map(line).filter(Boolean).join(' · ')}`).join('\n')}`);
  }
  const faq = ((c.faq && c.faq.items) || []).filter(i => i && i.q && i.a);
  if (faq.length) parts.push(`## Perguntas frequentes\n\n${faq.map(i => `### ${line(i.q)}\n\n${absolutize(i.a)}`).join('\n\n')}`);
  parts.push(LINKS.trim());
  for (const p of visiblePosts(c)) parts.push('---', demote(postMarkdown(p, 'pt')));
  return parts.join('\n\n') + '\n';
}

async function loadContent() {
  const r = await fetch(`${CONTENT_URL}?v=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error('content.json ' + r.status);
  return r.json();
}

function send(res, status, type, body, cache) {
  res.statusCode = status;
  res.setHeader('Content-Type', `text/${type}; charset=utf-8`);
  // O HTML é a versão que disputa busca; esta é só pra leitura por agentes.
  res.setHeader('X-Robots-Tag', 'noindex');
  if (cache) res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.end(body);
}

async function serveFull(res) {
  try {
    send(res, 200, 'plain', fullText(await loadContent()), true);
  } catch {
    send(res, 200, 'plain', `${BASE}\n${LINKS}\n`, false);
  }
}

async function servePost(res, params) {
  const slug = (params.get('slug') || '').replace(/[^a-z0-9-]/gi, '');
  const lang = params.get('lang') === 'en' ? 'en' : 'pt';
  try {
    const post = visiblePosts(await loadContent()).find(p => p.slug === slug);
    if (!post) return send(res, 404, 'plain', 'Post não encontrado\n', false);
    return send(res, 200, 'markdown', postMarkdown(post, lang) + '\n', true);
  } catch {
    return send(res, 503, 'plain', 'Conteúdo temporariamente indisponível\n', false);
  }
}

export default async function handler(req, res) {
  const params = new URL(req.url || '/', 'http://local').searchParams;
  if (params.get('doc') === 'full') return serveFull(res);
  if (params.get('doc') === 'post') return servePost(res, params);
  try {
    const c = await loadContent();

    const parts = [BASE];

    const posts = visiblePosts(c);
    if (posts.length) {
      parts.push('\n## Diário de viagem (blog)\n');
      parts.push('Artigos sobre fotografia fine art, decoração com fotografia e viagens fotográficas:\n');
      for (const p of posts) {
        parts.push(`- [${p.title}](${SITE}/blog/${p.slug}): ${p.excerpt || ''}`);
      }
    }

    // Uma página por fotografia (/foto/:slug) — legenda, temas, provador e conteúdo relacionado
    const fotoSlug = p => String(p || '').replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const fotos = (c.photos || []).filter(p => p.section === 'fotografias' && p.path).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (fotos.length) {
      const temaPt = Object.fromEntries((c.temas || []).map(t => [t.slug, t.pt]));
      parts.push('\n## Fotografias (uma página por obra)\n');
      parts.push('Cada fotografia tem sua página, com print/quadro à venda e atalhos do Provador IA (blusa, quadro, bandeira, prancha, ambientes):\n');
      for (const p of fotos) {
        const tm = (p.temas || []).map(t => temaPt[t] || t).join(', ');
        parts.push(`- [${p.caption || fotoSlug(p.path)}](${SITE}/foto/${fotoSlug(p.path)}) ([EN](${SITE}/en/foto/${fotoSlug(p.path)}))${tm ? `: tema ${tm}` : ''}`);
      }
    }

    const cols = (c.collections || []).filter(x => x.visible !== false && x.slug);
    if (cols.length) {
      parts.push('\n## Séries de viagem\n');
      for (const col of cols) {
        parts.push(`- [${col.title}](${SITE}/viagem/${col.slug})`);
      }
    }

    parts.push(LINKS);

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.end(parts.join('\n') + '\n');
  } catch (e) {
    // Fallback: serve a base estática (nunca deixa o llms.txt fora do ar)
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end(BASE + '\n' + LINKS + '\n');
  }
}
