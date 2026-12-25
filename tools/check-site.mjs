// Checks the five pages before a merge. Run from the repo root: node tools/check-site.mjs
import { existsSync, readFileSync } from 'node:fs';

const pages = ['', 'mixes/', 'process/', 'about/', 'booking/'];
const problems = [];
const need = (ok, message) => { if (!ok) problems.push(message); };
const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const part = (html, tag) => html.match(new RegExp(`<${tag}[ >][\\s\\S]*?</${tag}>`))?.[0];
const ids = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);

const html = Object.fromEntries(pages.map((p) => [p, read(`${p}index.html`)]));
const home = html[''];
const sitemap = read('sitemap.xml');
const titles = new Set();
const descriptions = new Set();

// does a link inside the site (/page/#section or /assets/file) lead somewhere?
function checkLink(from, link) {
  const [path, hash] = link.split('#');
  const page = path.slice(1);
  if (page in html) need(!hash || ids(html[page]).includes(hash), `${from}: ${link} has no such section`);
  else need(existsSync(page), `${from}: ${link} does not exist`);
}

for (const p of pages) {
  const name = `/${p}`;
  const h = html[p];
  const title = h.match(/<title>(.+?)<\/title>/)?.[1];
  const description = h.match(/<meta name="description" content="([^"]+)"/)?.[1];
  need(title && !titles.has(title), `${name}: title missing or not its own`);
  need(description && !descriptions.has(description), `${name}: description missing or not its own`);
  titles.add(title);
  descriptions.add(description);

  const url = `https://cmunselecta.com${name}`;
  need(h.includes(`<link rel="canonical" href="${url}" />`), `${name}: canonical is not ${url}`);
  need(h.includes(`<meta property="og:url" content="${url}" />`), `${name}: og:url is not ${url}`);
  need(sitemap.includes(`<loc>${url}</loc>`), `${name}: not in sitemap.xml`);

  need(part(h, 'nav') && part(h, 'nav') === part(home, 'nav'), `${name}: menu differs from the homepage`);
  need(part(h, 'footer') && part(h, 'footer') === part(home, 'footer'), `${name}: footer differs from the homepage`);
  need((h.match(/<h1[ >]/g) || []).length === 1, `${name}: needs exactly one h1`);
  need(new Set(ids(h)).size === ids(h).length, `${name}: the same id twice`);

  for (const [, link] of h.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https:|mailto:)/.test(link)) continue;
    if (link.startsWith('#')) need(ids(h).includes(link.slice(1)), `${name}: ${link} has no such section`);
    else if (link.startsWith('/')) checkLink(name, link);
    else problems.push(`${name}: ${link} should start with /`);
  }
}

// old one-page links: every former section is forwarded to a section or page that exists
for (const id of ['about', 'gallery', 'selections', 'more-mixes', 'mixes', 'gigs', 'booking']) {
  const target = home.match(new RegExp(`'#${id}': '([^']+)'`))?.[1];
  need(target, `/: old link #${id} is not forwarded`);
  if (target) checkLink('/ forward', target);
}

// the weekly update's target: one list of weeks, on the mixes page only
const grids = (h) => (h.match(/class="selections-grid"/g) || []).length;
for (const p of pages) need(grids(html[p]) === (p === 'mixes/' ? 1 : 0), `/${p}: wrong number of Past Weeks lists`);
const weeks = (html['mixes/'].match(/class="week-label"/g) || []).length;
need(weeks > 0, '/mixes/: no weeks');

need(!html['process/'].includes('DRAFT-STEPS'), '/process/: the approved wording is not in yet (DRAFT-STEPS)');
const steps = (part(html['process/'], 'ol')?.match(/<li>/g) || []).length;
need(steps === 7, `/process/: ${steps} steps instead of 7`);

if (problems.length) {
  console.error(problems.map((p) => `FAIL ${p}`).join('\n'));
  process.exit(1);
}
console.log(`OK: ${pages.length} pages, ${weeks} weeks on /mixes/`);
