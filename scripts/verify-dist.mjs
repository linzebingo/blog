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
  '', 'posts/', 'debug-gulp-task-in-vscode/', 'javascript-number-precision/',
  'typescript-extends/', 'jquery-ts-declaration/',
];
const oldPosts = paths.slice(2);
const text = entry => readFileSync(join(dist, entry), 'utf8');
const walk = root => readdirSync(root, { withFileTypes: true }).flatMap(file =>
  file.isDirectory() ? walk(join(root, file.name)) : [join(root, file.name)]);

function internalTarget(pathname) {
  assert.ok(pathname.startsWith(base), 'not served underneath /blog/: ' + pathname);
  const path = join(dist, decodeURIComponent(pathname.slice(base.length)));
  return pathname.endsWith('/') ? join(path, 'index.html') : path;
}

function verifyRedirect(file, html, target) {
  const url = new URL(target, origin);
  const targetFile = internalTarget(url.pathname);
  assert.ok(existsSync(targetFile), file + ' redirect destination exists');
  if (url.hash) assert.ok(readFileSync(targetFile, 'utf8').includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"'), file + ' redirect anchor exists');
  assert.ok(html.includes('http-equiv="refresh" content="0;url=' + target + '"'), file + ' redirects without JavaScript');
  assert.ok(html.includes('rel="canonical" href="' + origin + url.pathname + '"'), file + ' canonical points to its destination');
  assert.ok(html.includes('href="' + target + '"'), file + ' includes a manual fallback link');
  assert.doesNotMatch(html, /<script\b/, file + ' needs no scripts');
}

const all = walk(dist);
const templates = all.filter(file => /\.html$/.test(file));
for (const file of templates) {
  const html = readFileSync(file, 'utf8');
  assert.ok(/<html lang="zh-CN"/.test(html), file + ' has a document language');
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1, file + ' has one h1');
  if (file.startsWith(join(dist, 'archive') + '/')) {
    const suffix = file.slice(join(dist, 'archive').length, -'index.html'.length);
    verifyRedirect(file, html, new URL(base + 'posts' + suffix, origin).pathname);
    continue;
  }
  if (file === join(dist, 'about/index.html')) {
    verifyRedirect(file, html, base + '#about');
    continue;
  }
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.filter(([, attrs]) => /\bdata-blog-theme\b/.test(attrs)).length, 1, file + ' has exactly one theme bootstrap');
  for (const [, attrs, source] of scripts) {
    if (/type="application\/ld\+json"/.test(attrs)) continue;
    if (/\bdata-camp-scene\b/.test(attrs)) {
      assert.equal(file, join(dist, 'index.html'), 'only the homepage drives the animated scene');
      assert.ok(gzipSync(source).length < 740, 'home scene inline script must remain under 740 B gzip');
      continue;
    }
    if (/\bdata-blog-reading\b/.test(attrs)) {
      assert.ok(gzipSync(source).length < 1500, file + ' reading script must remain under 1500 B gzip');
      continue;
    }
    if (/\bdata-blog-filter\b/.test(attrs)) {
      assert.ok(gzipSync(source).length < 500, file + ' filter script must remain under 500 B gzip');
      continue;
    }
    assert.match(attrs, /\bdata-blog-theme\b/, file + ' may only run the theme, reading, or filter inline script');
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
assert.ok(existsSync(join(dist, 'archive/index.html')), 'legacy archive landing page still exists');
for (const file of templates.filter(file => file.startsWith(join(dist, 'posts/tag') + '/'))) {
  const legacy = file.replace(join(dist, 'posts'), join(dist, 'archive'));
  assert.ok(existsSync(legacy), 'tag keeps a legacy entry point: ' + legacy);
}
const sitemap = text('sitemap.xml');
const rss = text('rss.xml');
assert.ok(!sitemap.includes('<loc>' + site + 'archive/') && !sitemap.includes('<loc>' + site + 'about/'), 'sitemap only lists canonical pages');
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
assert.ok(existsSync(join(dist, 'about/index.html')), 'legacy about URL still exists');
assert.ok(text('robots.txt').includes('Sitemap: ' + site + 'sitemap.xml'));
assert.match(text('jquery-ts-declaration/index.html'), /JQueryStatic/);
assert.ok(text('debug-gulp-task-in-vscode/index.html').includes('id="第一步：添加配置"'));
assert.match(text('javascript-number-precision/index.html'), /IEEE754_floating.*\.webp/);
assert.deepEqual(all.filter(file => /\.m?js$/.test(file)), [join(dist, 'sw.js')], 'only the retired worker endpoint may be a standalone JS file');
const home = text('index.html');
assert.match(home, /<h1 id="journal-title">前方，尽是心动的未知<\/h1>/);
assert.match(home, /<section[^>]*id="about"[^>]*aria-labelledby="about-title"/);
assert.match(home, /<h2 id="about-title">关于我<\/h2>/);
assert.match(home, /<h2>关于这个博客<\/h2>/);
assert.match(home, /<img class="home-vignette"[^>]*alt=""[^>]*loading="lazy"/, 'the homepage vignette is decorative and lazy-loaded');
assert.ok(statSync(join(dist, 'art', 'starlit-wildflowers.webp')).size <= 30 * 1024, 'the homepage vignette stays below 30 KiB');
assert.doesNotMatch(home, /冒险日志/);
assert.match(home, /<div class="trail-world" aria-hidden="true">/, 'the full-width landscape is decorative');
assert.match(home, /<header class="site-header site-header--home">/, 'homepage navigation belongs to the banner');
for (const page of paths.slice(1)) {
  const subpage = text(page + 'index.html');
  assert.match(subpage, /<header class="site-header site-header--compact">/, page + ' has the matching narrow header');
  assert.match(subpage, /class="trail-world trail-world--compact"/, page + ' shares the landscape treatment');
  assert.doesNotMatch(subpage, /site-header--home|class="camp-pieces"/, page + ' does not render the full homepage scene');
}
assert.match(home, /class="traveler-eyes"[^>]+fill="#38271f"/, 'avatar eyes use opaque pixel artwork in both themes');
assert.match(home, /class="traveler-smile"/, 'interactive sprite uses a quiet smile');
assert.doesNotMatch(home, /data-scene-toggle/, 'keep playback controls out of the decorative scene');
assert.doesNotMatch(home, /@view-transition/, 'do not delay returning to the homepage with a page fade');
assert.ok(home.indexOf('id="about"') < home.indexOf('data-camp-scene'), 'render introduction before the decorative scene controller');
assert.doesNotMatch(home, /traveler-pose--swing/, 'no sword-swing pose');
assert.equal((home.match(/class="camp-piece camp-piece--/g) ?? []).length, 6, 'camp uses distinct texture cutouts instead of a flat poster');
assert.match(home, /class="camp-slope"/, 'the camp slope extends under the artwork edge');
assert.match(home, /class="camp-sod">(?:\s*<i><\/i>){3}/, 'carry original turf texture across the slope seam');
assert.match(home, /class="trail-orb"/, 'the sun or moon is separate from the camp texture');
assert.match(home, /class="camp-night-fire"/, 'night state has a fire');
assert.match(home, /class="camp-day-fire"/, 'day state has an ash pile without the flame');

const latest = home.match(/<ol class="home-posts"[^>]*>([\s\S]*?)<\/ol>/)?.[1];
assert.ok(latest, 'the homepage renders the latest articles in the initial HTML');
const recentLinks = [...latest.matchAll(/<a href="([^"]+)"/g)].map(([, url]) => url);
const feedLinks = [...rss.matchAll(/<item>.*?<link>(.*?)<\/link>/gs)].map(([, url]) => new URL(url).pathname);
assert.deepEqual(recentLinks, feedLinks.slice(0, 3), 'homepage lists only the latest three articles in feed order');
assert.equal((latest.match(/<time datetime="(\d{4}-\d{2}-\d{2})">\1<\/time>/g) ?? []).length, recentLinks.length);
assert.match(home, /class="home-archive-link arrow-link" href="\/blog\/posts\/">查看全部文章/);
assert.equal((text('posts/index.html').match(/<time\b/g) ?? []).length, (rss.match(/<item>/g) ?? []).length, 'posts page lists every article');

assert.doesNotMatch(home, /像素冒险手[账帐]|牧羊的个人博客/);
const homeBody = home.split(/<body[^>]*>/)[1];
assert.equal((homeBody.match(/这就是我的冒险！/g) ?? []).length, 1, 'only one introduction in visible content');
assert.equal((homeBody.match(/class="brand-name">剑与星光</g) ?? []).length, 1, 'only one site wordmark');
assert.match(home, /class="camp"[^>]*aria-hidden="true"/, 'decorative scene stays out of the accessibility tree');
assert.match(home, /<div class="theme-switch"[^>]*data-theme-toggle[^>]*>/, 'theme control ships in the initial header');
assert.doesNotMatch(home, /<div class="theme-switch"[^>]*\bhidden\b/, 'initial header must reserve the theme control width');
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
  const radios = {};
  for (const value of ['light', 'dark']) {
    radios[`[value="${value}"]`] = {
      value,
      set checked(state) { if (state) toggle.selected = value; },
    };
  }
  const toggle = {
    querySelector: selector => radios[selector],
    addEventListener: (key, fn) => { handlers['theme-' + key] = fn; },
  };
  const scheme = { matches: systemDark, addEventListener: (key, fn) => { handlers[key] = fn; } };
  const document = {
    documentElement: root,
    querySelector: selector => selector === '[data-theme-toggle]' ? toggle : meta,
    addEventListener: (key, fn) => { handlers[key] = fn; },
  };
  runInNewContext(bootstrap, { document, matchMedia: () => scheme, localStorage: storage });
  assert.ok(root.dataset.theme, 'theme paints before controls bind');
  handlers.DOMContentLoaded();
  assert.equal(toggle.selected, root.dataset.theme, 'controls reflect the initial paint');
  return { root, handlers, scheme, toggle, meta, values };
}

const system = themeFixture(undefined, true);
assert.equal(system.root.dataset.theme, 'dark');
assert.equal(system.toggle.selected, 'dark');
system.scheme.matches = false;
system.handlers.change();
assert.equal(system.root.dataset.theme, 'light');
system.handlers['theme-change']({ target: { value: 'dark' } });
assert.equal(system.values.get('sword-and-magic-theme'), 'dark');
assert.equal(system.meta.content, '#111827');

const stored = themeFixture('light', true);
assert.equal(stored.root.dataset.theme, 'light', 'manual preference wins over OS');
stored.handlers.change();
assert.equal(stored.toggle.selected, 'light');
const noStorage = themeFixture(undefined, false, true);
noStorage.handlers['theme-change']({ target: { value: 'dark' } });
assert.equal(noStorage.root.dataset.theme, 'dark', 'toggle still works with storage disabled');
const sceneSource = home.match(/<script[^>]*data-camp-scene[^>]*>([\s\S]*?)<\/script>/)?.[1];
assert.ok(sceneSource, 'homepage includes the scene controller');
let replayScene;
let playCount = 0;
const finishedGrass = { animationName: 'trail-grass-sway', currentTime: 3800, play: () => { playCount++; } };
const incidentalTransition = { currentTime: 50 };
runInNewContext(sceneSource, {
  document: {
    documentElement: {},
    addEventListener() {},
    querySelector: () => ({
      querySelector: () => ({ addEventListener() {} }),
      classList: { add() {}, contains: () => false },
      getAnimations: () => [finishedGrass, incidentalTransition],
    }),
  },
  MutationObserver: class {
    constructor(callback) { replayScene = callback; }
    observe(_, options) { assert.equal(options.attributeFilter[0], 'data-theme'); }
  },
  window: {},
});
for (let i = 1; i <= 2; i++) {
  finishedGrass.currentTime = 3800;
  replayScene();
  assert.equal(finishedGrass.currentTime, 0, 'theme switches restart even a finished animation');
  assert.equal(playCount, i, 'restart on every theme change');
  assert.equal(incidentalTransition.currentTime, 50, 'do not restart unrelated CSS transitions');
}
const css = [...home.matchAll(/<link rel="stylesheet" href="([^"]+\.css)"/g)]
  .filter(([, href]) => href.startsWith('/'))
  .map(([, href]) => internalTarget(href));
assert.ok(css.length > 0, 'homepage budgets include the stylesheets it actually loads');
for (const file of css) assert.doesNotMatch(readFileSync(file, 'utf8'), /@view-transition\s*\{/, 'do not opt the homepage into cross-document fades again');
const displayFont = 'fonts/fusion-pixel/display.woff2';
const displayFontBytes = statSync(join(dist, displayFont)).size;
assert.ok(displayFontBytes <= 8 * 1024, 'display font stays below 8 KiB');
assert.ok(css.some(file => readFileSync(file, 'utf8').includes(base + displayFont)), 'homepage uses the local display font');
const homeBytes = (art) => Buffer.byteLength(home) + css.reduce((total, file) => total + statSync(file).size, 0) +
  displayFontBytes + statSync(join(dist, 'art', art)).size + statSync(join(dist, 'art', 'traveler.png')).size;
for (const variant of ['camp.webp', 'camp-day.webp', 'camp-mobile.webp', 'camp-mobile-day.webp']) {
  assert.ok(home.includes('/blog/art/' + variant), 'missing scene ' + variant);
  assert.ok(homeBytes(variant) <= (variant.includes('mobile') ? 60 : 70) * 1024, variant + ' exceeds home budget');
}
console.log('OK: ' + templates.length + ' HTML pages, ' + oldPosts.length + ' legacy articles, canonical URLs, metadata, feeds, anchors, theme preference, no JS bundle');
console.log('Homepage raw: ' + homeBytes('camp.webp') + ' B night / ' + homeBytes('camp-day.webp') + ' B day desktop; ' + homeBytes('camp-mobile.webp') + ' B night / ' + homeBytes('camp-mobile-day.webp') + ' B day mobile; HTML ' + gzipSync(home).length + ' B gzip');
