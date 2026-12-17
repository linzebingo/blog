import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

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
  assert.doesNotMatch(html, /<script(?![^>]+type="application\/ld\+json")\b/, file + ' needs no client JS');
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
assert.deepEqual(all.filter(file => /\.m?js$/.test(file)), [join(dist, 'sw.js')], 'only the retired worker endpoint may contain JS');
const home = text('index.html');
const css = all.filter(file => file.endsWith('.css'));
const homeBytes = (art) => Buffer.byteLength(home) + css.reduce((total, file) => total + statSync(file).size, 0) +
  statSync(join(dist, 'art', art)).size + statSync(join(dist, 'art', 'traveler.png')).size;
assert.ok(homeBytes('camp.webp') <= 70 * 1024, 'desktop home raw budget 70 KiB');
assert.ok(homeBytes('camp-mobile.webp') <= 60 * 1024, 'mobile home raw budget 60 KiB');
console.log('OK: ' + templates.length + ' HTML pages, ' + oldPosts.length + ' legacy articles, canonical URLs, metadata, feeds, anchors, no application JS');
console.log('Homepage: ' + homeBytes('camp.webp') + ' B desktop / ' + homeBytes('camp-mobile.webp') + ' B mobile raw; HTML ' + gzipSync(home).length + ' B gzipped');
