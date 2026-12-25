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
  const isArticle = html.includes('"@type":"BlogPosting"');
  assert.equal((html.match(/class="ai-disclosure"/g) ?? []).length, isArticle ? 1 : 0, file + ' has the disclosure only on articles');
  if (isArticle) assert.match(html, /class="ai-disclosure"><strong>AI 使用声明：<\/strong>/, file + ' renders the AI disclosure');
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
    if (/\bdata-sky-controller\b/.test(attrs)) {
      assert.equal(file, join(dist, 'index.html'), 'sky surprise is homepage-only');
      assert.ok(gzipSync(source).length < 650, 'sky controller stays below 650 B gzip');
      continue;
    }
    if (/\bdata-slime-controller\b/.test(attrs)) {
      assert.equal(file, join(dist, 'index.html'), 'the interactive pet only runs on the homepage');
      assert.ok(gzipSync(source).length < 1700, 'pet controller stays below 1700 B gzip');
      continue;
    }
    if (/\bdata-blog-reading\b/.test(attrs)) {
      assert.ok(gzipSync(source).length < 1750, file + ' reading script must remain under 1750 B gzip');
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
assert.match(text('404.html'), /好像走错路了/);
assert.match(text('404.html'), /href="\/blog\/"[^>]*>← 返回首页/);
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
assert.equal((home.match(/class="slime-pet slime-pet--(?:rose|sky)"/g) ?? []).length, 2, 'both friends render in the initial HTML');
assert.match(home, /<button[^>]+aria-label="逗一逗/, 'pet is keyboard accessible');
assert.match(home, /data-sky-surprise/, 'the occasional sky event is rendered only on the home hero');
assert.match(home, /data-slime-controller/, 'pet behavior is homepage-only');
assert.doesNotMatch(home, /starlit-wildflowers/);
assert.doesNotMatch(home, /冒险日志/);
assert.match(home, /<div class="trail-world" aria-hidden="true">/, 'the full-width landscape is decorative');
assert.match(home, /<header class="site-header site-header--home">/, 'homepage navigation belongs to the banner');
for (const page of paths.slice(1)) {
  const subpage = text(page + 'index.html');
  assert.match(subpage, /<header class="site-header site-header--compact">/, page + ' has the matching narrow header');
  assert.match(subpage, /class="trail-world trail-world--compact"/, page + ' shares the landscape treatment');
  assert.doesNotMatch(subpage, /site-header--home|class="camp-pieces"|data-slime-controller|data-sky-controller/, page + ' does not render the full homepage scene');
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

assert.doesNotMatch(home, /像素冒险手[账帐]/);
assert.match(home, /© 2018–\d{4} 剑与星光/, "footer uses the site brand");
assert.match(text("crossing-into-2027/index.html"), /"author":\{"@type":"Person","name":"剑与星光"/, "default article author uses the site brand");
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
// Exercise the actual inline pet controller with a deterministic clock.
const petSource = home.match(/<script[^>]*data-slime-controller[^>]*>([\s\S]*?)<\/script>/)?.[1];
assert.ok(petSource);
function petFixture(reduced = false) {
  let time = 0, sequence = 0, observe;
  const timers = new Map(), handlers = {};
  const on = prefix => (event, cb) => { handlers[prefix + event] = cb; };
  const pets = [.99, .01].map((start, index) => {
    const values = new Map();
    return {
      disabled: true, dataset: { start, mode: 'idle' }, values,
      style: { setProperty: (key, value) => values.set(key, value), removeProperty: key => values.delete(key) },
      addEventListener: on('pet' + index + ':'), matches: () => false,
      getBoundingClientRect: () => ({ left: 0, width: 72 }),
    };
  });
  const trail = { dataset: { active: 'false' }, querySelectorAll: () => pets };
  const document = { hidden: false, querySelector: () => trail, addEventListener: on('doc:') };
  const motion = { matches: reduced, addEventListener: on('motion:') };
  runInNewContext(petSource, {
    document, matchMedia: () => motion, window: { IntersectionObserver: true, addEventListener: on('win:') },
    IntersectionObserver: class { constructor(callback) { observe = callback; } observe() {} },
    Date: { now: () => time },
    setTimeout: (fn, delay) => { const id = ++sequence; timers.set(id, { fn, at: time + delay }); return id; },
    clearTimeout: id => timers.delete(id),
  });
  function advance(ms) {
    const end = time + ms;
    while (timers.size) {
      const [id, task] = [...timers].sort((a,b) => a[1].at - b[1].at)[0];
      if (task.at > end) break;
      timers.delete(id); time = task.at; task.fn();
    }
    time = end;
  }
  return { trail, pets, handlers, advance, show: inView => observe([{ isIntersecting: inView }]) };
}
const slime = petFixture();
assert.ok(slime.pets.every(pet => !pet.disabled));
slime.show(true);
slime.advance(2200);
assert.equal(slime.pets[0].dataset.mode, 'hop');
slime.advance(480);
assert.equal(slime.pets[1].dataset.mode, 'hop');
slime.advance(3020); // Second round, blue goes first.
assert.equal(slime.pets[1].dataset.mode, 'hop');
slime.advance(3500 + 1070); // Third round, return to the middle and greet.
assert.equal(slime.trail.dataset.play, 'cheer');
assert.equal(slime.pets[0].values.get('--position'), '0.96');
assert.equal(slime.pets[1].values.get('--position'), '0.04');
slime.handlers['pet0:pointerenter']({ clientX: 0, pointerType: 'mouse' });
slime.advance(130);
assert.equal(slime.pets[0].dataset.mode, 'escape');
assert.equal(slime.trail.dataset.play, '');
slime.advance(620);
assert.equal(slime.pets[0].dataset.mode, 'idle');
slime.handlers['pet1:click']({ clientX: 70 });
assert.equal(slime.pets[1].dataset.mode, 'escape');
slime.advance(38000);
assert.ok(slime.pets.every(pet => pet.dataset.mode === 'sleep'));
slime.handlers['doc:pointermove']();
assert.ok(slime.pets.every(pet => pet.dataset.mode === 'idle'));
slime.show(false);
slime.advance(35000);
assert.equal(slime.trail.dataset.active, 'false');
assert.ok(slime.pets.every(pet => pet.dataset.mode === 'idle'));
const reducedSlime = petFixture(true);
reducedSlime.show(true);
reducedSlime.advance(25000);
assert.ok(reducedSlime.pets.every(pet => pet.dataset.mode === 'idle'));
reducedSlime.handlers['pet0:click']({ clientX: 12 });
assert.equal(reducedSlime.pets[0].dataset.mode, 'escape');
reducedSlime.advance(620);
assert.equal(reducedSlime.pets[0].dataset.mode, 'idle');

// A rare event must not animate offscreen or with reduced motion.
const skySource = home.match(/<script[^>]*data-sky-controller[^>]*>([\s\S]*?)<\/script>/)?.[1];
assert.ok(skySource);
let nextSky, skyObserver, skyTheme, skyDelay;
const skyScene = { dataset: {}, closest: () => ({}) };
const skyDoc = { documentElement: {}, hidden: false, querySelector: () => skyScene, addEventListener() {} };
const skyMotion = { matches: false, addEventListener() {} };
runInNewContext(skySource, {
  document: skyDoc, window: { IntersectionObserver: true }, matchMedia: () => skyMotion,
  Math: { random: () => .5 },
  setTimeout: (fn, delay) => { nextSky = fn; skyDelay = delay; return 1; },
  clearTimeout: () => { nextSky = undefined; },
  MutationObserver: class { constructor(fn) { skyTheme = fn; } observe() {} },
  IntersectionObserver: class { constructor(fn) { skyObserver = fn; } observe() {} },
});
assert.equal(nextSky, undefined);
skyObserver([{ isIntersecting: true }]);
assert.equal(skyDelay, 21000);
nextSky();
assert.equal(skyScene.dataset.event, 'fly');
skyTheme();
assert.equal(skyScene.dataset.event, '');
skyObserver([{ isIntersecting: false }]);
assert.equal(nextSky, undefined);
skyMotion.matches = true;
skyObserver([{ isIntersecting: true }]);
assert.equal(nextSky, undefined);
assert.match(text('requirement-discovery/index.html'), /class="outline-journey"/, 'articles with an outline show a reading star');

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
  assert.ok(homeBytes(variant) <= (variant.includes('mobile') ? 75 : 81) * 1024, variant + ' exceeds home budget');
}
console.log('OK: ' + templates.length + ' HTML pages, ' + oldPosts.length + ' legacy articles, canonical URLs, metadata, feeds, anchors, theme preference, no JS bundle');
console.log('Homepage raw: ' + homeBytes('camp.webp') + ' B night / ' + homeBytes('camp-day.webp') + ' B day desktop; ' + homeBytes('camp-mobile.webp') + ' B night / ' + homeBytes('camp-mobile-day.webp') + ' B day mobile; HTML ' + gzipSync(home).length + ' B gzip');
