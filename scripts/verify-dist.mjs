import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { runInNewContext } from 'node:vm';

const dist = 'dist';
const origin = 'https://linzebingo.github.io';
const base = '/blog/';
const site = origin + base;
const paths = [
  '', 'about/', 'archive/', 'debug-gulp-task-in-vscode/', 'javascript-number-precision/',
  'typescript-extends/', 'jquery-ts-declaration/',
];
const oldPosts = paths.slice(3);
const text = entry => readFileSync(join(dist, entry), 'utf8');
const walk = root => readdirSync(root, { withFileTypes: true }).flatMap(file =>
  file.isDirectory() ? walk(join(root, file.name)) : [join(root, file.name)]);

function internalTarget(pathname) {
  assert.ok(pathname.startsWith(base), 'not served underneath /blog/: ' + pathname);
  const path = join(dist, decodeURIComponent(pathname.slice(base.length)));
  return pathname.endsWith('/') ? join(path, 'index.html') : path;
}

const all = walk(dist);
const templates = all.filter(file => /\.html$/.test(file));
for (const file of templates) {
  const html = readFileSync(file, 'utf8');
  assert.ok(/<html lang="zh-CN"/.test(html), file + ' has a document language');
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1, file + ' has one h1');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.filter(([, attrs]) => /\bdata-blog-theme\b/.test(attrs)).length, 1, file + ' has exactly one theme bootstrap');
  for (const [, attrs, source] of scripts) {
    if (/type="application\/ld\+json"/.test(attrs)) continue;
    assert.match(attrs, /\bdata-blog-theme\b/, file + ' may only run the theme bootstrap');
    assert.ok(gzipSync(source).length < 960, file + ' theme script must remain under 960 B gzip');
  }
  for (const [, url] of html.matchAll(/(?:href|src|srcset)="([^"]+)"/g)) {
    if (url.startsWith('/') || url.startsWith(origin + '/')) {
      const path = new URL(url, origin).pathname;
      assert.ok(existsSync(internalTarget(path)), file + ' missing target ' + url);
    }
  }
  for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(html.includes('id="' + decodeURIComponent(anchor) + '"'), file + ' missing anchor ' + anchor);
  }
}
const sitemap = text('sitemap.xml');
const rss = text('rss.xml');
for (const page of paths) {
  const html = text(page + 'index.html');
  assert.ok(html.includes('rel="canonical" href="' + site + page + '"'), 'canonical ' + page);
  assert.ok(html.includes('name="description"'), 'description ' + page);
  assert.ok(sitemap.includes('<loc>' + site + page + '</loc>'), 'sitemap ' + page);
  if (oldPosts.includes(page)) {
    assert.ok(html.includes('"@type":"BlogPosting"'), 'structured data ' + page);
    assert.ok(rss.includes('<link>' + site + page + '</link>'), 'rss ' + page);
  }
}
assert.match(text('404.html'), /name="robots" content="noindex"/);
assert.ok(text('robots.txt').includes('Sitemap: ' + site + 'sitemap.xml'));
assert.match(text('jquery-ts-declaration/index.html'), /JQueryStatic/);
assert.ok(text('debug-gulp-task-in-vscode/index.html').includes('id="第一步：添加配置"'));
assert.match(text('javascript-number-precision/index.html'), /IEEE754_floating.*\.webp/);
assert.deepEqual(all.filter(file => /\.m?js$/.test(file)), [join(dist, 'sw.js')], 'only the retired worker endpoint may be a standalone JS file');
const home = text('index.html');
assert.match(home, /<h1 id="journal-title">往前走，去看看。<\/h1>/);
assert.doesNotMatch(home, /像素冒险手[账帐]|牧羊的个人博客/);
const homeBody = home.split('<body>')[1];
assert.equal((homeBody.match(/像一场缓慢而长久的冒险。/g) ?? []).length, 1, 'only one introduction in visible content');
assert.equal((homeBody.match(/剑与魔法/g) ?? []).length, 1, 'only one site wordmark');
assert.match(home, /class="camp"[^>]*aria-hidden="true"/, 'decorative scene stays out of the accessibility tree');
const bootstrap = home.match(/<script[^>]*data-blog-theme[^>]*>([\s\S]*?)<\/script>/)[1];

function themeFixture(saved, systemDark, blocked = false) {
  const root = { dataset: {} };
  const meta = {};
  const handlers = {};
  const values = new Map(saved ? [['sword-and-magic-theme', saved]] : []);
  const storage = {
    getItem: key => { if (blocked) throw Error('storage off'); return values.get(key); },
    setItem: (key, val) => { if (blocked) throw Error('storage off'); values.set(key, val); },
  };
  const toggle = {
    hidden: true,
    setAttribute: (key, value) => { toggle[key] = value; },
    addEventListener: (key, fn) => { handlers[key] = fn; },
  };
  const scheme = { matches: systemDark, addEventListener: (key, fn) => { handlers[key] = fn; } };
  const document = {
    documentElement: root,
    querySelector: selector => selector === '[data-theme-toggle]' ? toggle : meta,
    addEventListener: (key, fn) => { handlers[key] = fn; },
  };
  runInNewContext(bootstrap, { document, matchMedia: () => scheme, localStorage: storage });
  assert.equal(toggle.hidden, true, 'works lazily without blocking theme paint');
  handlers.DOMContentLoaded();
  assert.equal(toggle.hidden, false, 'toggle is available only if scripting works');
  return { root, handlers, scheme, toggle, meta, values };
}

const system = themeFixture(undefined, true);
assert.equal(system.root.dataset.theme, 'dark');
assert.equal(system.toggle['aria-pressed'], 'true');
system.scheme.matches = false;
system.handlers.change();
assert.equal(system.root.dataset.theme, 'light');
system.handlers.click();
assert.equal(system.values.get('sword-and-magic-theme'), 'dark');
assert.equal(system.meta.content, '#111827');

const stored = themeFixture('light', true);
assert.equal(stored.root.dataset.theme, 'light', 'manual preference wins over OS');
stored.handlers.change();
assert.equal(stored.toggle['aria-pressed'], 'false');
const noStorage = themeFixture(undefined, false, true);
noStorage.handlers.click();
assert.equal(noStorage.root.dataset.theme, 'dark', 'toggle still works with storage disabled');
const css = all.filter(file => file.endsWith('.css'));
const homeBytes = (art) => Buffer.byteLength(home) + css.reduce((total, file) => total + statSync(file).size, 0) +
  statSync(join(dist, 'art', art)).size + statSync(join(dist, 'art', 'traveler.png')).size;
for (const variant of ['camp.webp', 'camp-day.webp', 'camp-mobile.webp', 'camp-mobile-day.webp']) {
  assert.ok(home.includes('/blog/art/' + variant), 'missing scene ' + variant);
  assert.ok(homeBytes(variant) <= (variant.includes('mobile') ? 60 : 70) * 1024, variant + ' exceeds home budget');
}
console.log('OK: ' + templates.length + ' HTML pages, ' + oldPosts.length + ' legacy articles, canonical URLs, metadata, feeds, anchors, theme preference, no JS bundle');
console.log('Homepage raw: ' + homeBytes('camp.webp') + ' B night / ' + homeBytes('camp-day.webp') + ' B day desktop; ' + homeBytes('camp-mobile.webp') + ' B night / ' + homeBytes('camp-mobile-day.webp') + ' B day mobile; HTML ' + gzipSync(home).length + ' B gzip');
