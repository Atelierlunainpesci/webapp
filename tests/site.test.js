const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const i18nScript = fs.readFileSync(
  path.join(__dirname, '..', 'assets', 'js', 'i18n.js'),
  'utf8',
);

class FakeElement {
  constructor(dataset = {}) {
    this.dataset = dataset;
    this.attributes = {};
    this.children = [];
    this.classes = new Set();
    this.classList = {
      add: name => this.classes.add(name),
      remove: name => this.classes.delete(name),
      contains: name => this.classes.has(name),
      toggle: (name, force) => {
        if (force) this.classes.add(name); else this.classes.delete(name);
      },
    };
    this.hidden = false;
  }
  append(...children) {
    children.forEach(child => {
      child.parentElement = this;
      this.children.push(child);
    });
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(name, handler) {
    this.listeners ||= {};
    (this.listeners[name] ||= []).push(handler);
  }
}

test('italiano forzato anche con preferenza inglese salvata', () => {
  const stored = { 'site-language': 'en' };
  const document = {
    documentElement: { lang: 'en' },
    querySelector() { return null; },
    querySelectorAll() { return []; },
  };
  const context = vm.createContext({
    document,
    localStorage: {
      getItem: key => stored[key] || null,
      setItem(key, value) { stored[key] = value; },
      removeItem(key) { delete stored[key]; },
    },
    window: {},
    console: { warn() {} },
    URL,
    JSON,
    RegExp,
    String,
  });
  vm.runInContext(i18nScript, context);
  assert.equal(document.documentElement.lang, 'it');
  assert.equal(stored['site-language'], undefined);
  assert.equal(context.window.I18N.locale, 'it');
  assert.equal(context.window.I18N.t('common.contact'), 'Contatti');
});

// --- Struttura pagine pubbliche (versione migliorata) ---
const rootDir = path.join(__dirname, '..');
const publicPages = [
  'index.html',
  'view/opere.html',
  'view/explore-ideas.html',
  'view/commissioni.html',
  'view/dal-vivo.html',
  'view/contatti.html',
  'view/installa.html',
];
const readPage = page => fs.readFileSync(path.join(rootDir, page), 'utf8');

test('every public page has a 4-item bottom nav, no burger, and one h1', () => {
  publicPages.forEach(page => {
    const html = readPage(page);
    const bottomNav = html.match(/<nav class="bottom-nav"[\s\S]*?<\/nav>/);
    assert.ok(bottomNav, `${page}: bottom nav mancante`);
    assert.equal((bottomNav[0].match(/<a /g) || []).length, 4, `${page}: bottom nav != 4 voci`);
    assert.ok(!html.includes('id="burger"'), `${page}: burger ancora presente`);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, `${page}: h1 != 1`);
    assert.ok(html.includes('<html lang="it">'), `${page}: lang italiano mancante`);
    assert.ok(!html.includes('language-switch') && !html.includes('data-language') && !html.includes('🇬🇧'), `${page}: selettore lingua ancora presente`);
    assert.ok(html.includes('data-install-link'), `${page}: link installa mancante`);
  });
});

test('bottom nav marks the current page, and the Idee section on service pages', () => {
  const expected = {
    'index.html': 'aria-current="page" data-i18n="common.home"',
    'view/opere.html': 'aria-current="page" data-i18n="common.works"',
    'view/explore-ideas.html': 'aria-current="page" data-i18n="common.ideas"',
    'view/contatti.html': 'aria-current="page" data-i18n="common.contact"',
    'view/commissioni.html': 'aria-current="true"',
    'view/dal-vivo.html': 'aria-current="true"',
  };
  Object.entries(expected).forEach(([page, marker]) => {
    assert.ok(readPage(page).includes(marker), `${page}: manca ${marker}`);
  });
});

test('floating pair Richiedi informazioni + Contattami, hidden on contatti/installa', () => {
  const expectedInfo = {
    'index.html': 'view/contatti.html?da=home',
    'view/opere.html': 'contatti.html?da=opere',
    'view/explore-ideas.html': 'contatti.html?da=idee',
    'view/commissioni.html': 'contatti.html?da=commissioni',
    'view/dal-vivo.html': 'contatti.html?da=dal-vivo',
  };
  Object.entries(expectedInfo).forEach(([page, href]) => {
    const html = readPage(page);
    assert.ok(html.includes('class="floating-actions"'), `${page}: coppia floating mancante`);
    assert.ok(html.includes(`class="floating-cta floating-info" href="${href}"`), `${page}: Richiedi informazioni destinazione errata`);
    const contactHref = href.split('?')[0];
    assert.ok(html.includes(`class="floating-cta floating-contact" href="${contactHref}"`), `${page}: Contattami deve andare diretto a Contatti`);
    assert.ok(html.includes('>Contattami</span>'), `${page}: etichetta Contattami mancante`);
  });
  ['view/contatti.html', 'view/installa.html']
    .forEach(page => assert.ok(!readPage(page).includes('floating-actions'), `${page}: floating non deve esserci`));
});

test('opere hosts the three galleries; servizi pages host their gallery', () => {
  const opere = readPage('view/opere.html');
  ['commissions', 'portraits', 'editorials'].forEach(name =>
    assert.ok(opere.includes(`data-gallery="${name}"`), `opere: galleria ${name} mancante`));
  assert.ok(readPage('view/commissioni.html').includes('data-gallery="commissions"'));
  assert.ok(readPage('view/dal-vivo.html').includes('data-gallery="portraits"'));
  const idee = readPage('view/explore-ideas.html');
  assert.ok(idee.includes('href="commissioni.html"') && idee.includes('href="dal-vivo.html"'));
  assert.ok(!idee.includes('<details'), 'idee: niente accordion come unico accesso');
});

test('all internal links resolve to existing files and anchors exist', () => {
  publicPages.forEach(page => {
    const html = readPage(page);
    const dir = path.dirname(path.join(rootDir, page));
    [...html.matchAll(/href="([^"]+)"/g)].forEach(([, href]) => {
      if (/^(https?:|mailto:|tel:)/.test(href)) return;
      const [filePart, anchor] = href.split('#');
      const target = filePart ? path.resolve(dir, filePart.split('?')[0]) : path.join(rootDir, page);
      assert.ok(fs.existsSync(target), `${page}: link rotto ${href}`);
      if (anchor) {
        assert.ok(fs.readFileSync(target, 'utf8').includes(`id="${anchor}"`),
          `${page}: ancora #${anchor} mancante in ${href}`);
      }
    });
  });
});

test('testi solo in italiano, nessun dizionario inglese', () => {
  const source = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  assert.ok(!source.includes('en: {'), 'dizionario inglese ancora presente');
  assert.ok(!/Skip to content|Request a quote|Switch language|English/.test(source));
  assert.ok(source.includes("localStorage.removeItem('site-language')"));
  assert.ok(!fs.existsSync(path.join(rootDir, 'manifest.en.webmanifest')));
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.lang, 'it');
});

test('every data-i18n key used in pages exists in the dictionary', () => {
  const source = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  publicPages.forEach(page => {
    const html = readPage(page);
    const used = [
      ...[...html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)].map(m => m[1]),
      ...[...html.matchAll(/data-i18n-attr="([^"]+)"/g)]
        .flatMap(m => m[1].split(',').map(pair => pair.split(':')[1])),
    ];
    used.forEach(key => assert.ok(source.includes(`'${key}':`), `${page}: chiave i18n mancante ${key}`));
  });
});

test('contact page exposes email and handle, with real no-JS fallbacks', () => {
  const html = readPage('view/contatti.html');
  assert.ok(html.includes('atelierlunainpesci@gmail.com'));
  assert.ok(html.includes('@atelierlunainpesci'));
  assert.ok(html.includes('href="https://www.instagram.com/atelierlunainpesci/"'));
  assert.ok(html.includes('href="mailto:atelierlunainpesci@gmail.com?subject='));
  assert.ok(!html.includes('href="https://www.instagram.com/"'));
});

test('sitemap lists every public page and drive-test is not shipped', () => {
  const sitemap = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
  publicPages.forEach(page => {
    const loc = page === 'index.html'
      ? 'https://atelierlunainpesci.github.io/webapp/'
      : `https://atelierlunainpesci.github.io/webapp/${page}`;
    assert.ok(sitemap.includes(`<loc>${loc}</loc>`), `sitemap: manca ${loc}`);
  });
  assert.ok(!fs.existsSync(path.join(rootDir, 'view/drive-test.html')));
  assert.ok(!fs.existsSync(path.join(rootDir, 'assets/js/drive-test-i18n.js')));
});


// --- Correzioni 14/12/2026 ---
test('commissioni page presents itself as Commissioni, not In atelier', () => {
  const html = readPage('view/commissioni.html');
  assert.ok(html.includes('data-i18n="commissions.heading">Commissioni</h1>'));
  assert.ok(html.includes('Commissioni · Atelier Luna in Pesci'));
  assert.ok(!html.includes('<h1 data-i18n="services.commissions.heading">'));
});

test('desktop top nav includes Commissioni and Dal vivo with own current state', () => {
  publicPages.forEach(page => {
    const html = readPage(page);
    const topNav = html.match(/<nav class="top-nav"[\s\S]*?<\/nav>/)[0];
    assert.equal((topNav.match(/<a /g) || []).length, 6, `${page}: top nav != 6 voci`);
  });
  assert.ok(readPage('view/commissioni.html').includes('href="commissioni.html" aria-current="page"'));
  assert.ok(readPage('view/dal-vivo.html').includes('href="dal-vivo.html" aria-current="page"'));
});

test('no visible photo captions remain and footer is coherent everywhere', () => {
  const i18n = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  assert.ok(!/esempio \{number\}|example \{number\}/.test(i18n));
  publicPages.forEach(page => {
    const html = readPage(page);
    assert.ok(!html.includes('data-caption'), `${page}: data-caption residuo`);
    assert.ok(!html.includes('lightbox-caption'), `${page}: caption lightbox residua`);
    assert.ok(!html.includes('<figcaption'), `${page}: figcaption residua`);
  });
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(!site.includes("createElement('figcaption')"), 'site.js crea ancora figcaption');
  assert.ok(site.includes('gallery.alt.'), 'alt concisi galleria mancanti');
  publicPages.forEach(page => {
    const html = readPage(page);
    assert.ok(html.includes('atelierlunainpesci@gmail.com'), `${page}: email footer mancante`);
    assert.ok(html.includes('@atelierlunainpesci'), `${page}: instagram footer mancante`);
  });
});

test('lightbox pages have prev/next and contatti has copy buttons', () => {
  ['index.html', 'view/opere.html', 'view/commissioni.html', 'view/dal-vivo.html'].forEach(page => {
    const html = readPage(page);
    assert.ok(html.includes('lightbox-prev') && html.includes('lightbox-next'), `${page}: frecce lightbox mancanti`);
  });
  const contatti = readPage('view/contatti.html');
  assert.ok(contatti.includes('data-copy="email"') && contatti.includes('data-copy="instagram"'));
});

// --- V3 15/12/2026 ---
const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSd69t4IfoGlFpQZfy2WStFRyI-GEaBT8ffsSqgIN6HynO9esw/viewform';

test('no Continua scroll strips remain anywhere in the UI', () => {
  publicPages.forEach(page => {
    const html = readPage(page);
    assert.ok(!html.includes('class="continua"'), `${page}: striscia Continua ancora presente`);
    assert.ok(!html.includes('common.continue'), `${page}: chiave Continua ancora usata`);
    assert.ok(!/>Continua</.test(html), `${page}: testo Continua ancora presente`);
  });
  const css = fs.readFileSync(path.join(rootDir, 'assets/css/style.css'), 'utf8');
  assert.ok(!css.includes('.continua {'), 'css: regole .continua orfane');
  const i18n = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  assert.ok(!i18n.includes('common.continue'), 'i18n: chiave Continua orfana');
});

test('google form quote link is centralised in config and used as CTA', () => {
  const config = fs.readFileSync(path.join(rootDir, 'assets/js/config.js'), 'utf8');
  assert.ok(config.includes(`googleFormUrl: '${FORM_URL}'`), 'config: GOOGLE_FORM_URL mancante/diverso');
  ['index.html', 'view/contatti.html', 'view/commissioni.html', 'view/dal-vivo.html', 'view/explore-ideas.html']
    .forEach(page => {
      const html = readPage(page);
      assert.ok(html.includes('data-google-form'), `${page}: CTA preventivo mancante`);
      assert.ok(html.includes(FORM_URL), `${page}: fallback href form mancante`);
      assert.ok(!html.includes('usp=publish-editor'), `${page}: link form non ripulito`);
      assert.ok(html.includes('target="_blank" rel="noopener"'), `${page}: form deve aprire nuova scheda sicura`);
    });
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('[data-google-form]') && site.includes('googleFormUrl'),
    'site.js: i pulsanti form devono leggere la config centrale');
});

test('home presents Isabella with services from Instagram facts', () => {
  const html = readPage('index.html');
  assert.ok(html.includes('Ciao, sono Isabella'));
  ['home.paragraph1', 'home.paragraph2', 'home.paragraph3', 'home.paragraph4',
   'home.tagLive', 'home.tagPortraits'].forEach(key =>
    assert.ok(html.includes(`data-i18n="${key}"`), `home: manca ${key}`));
  const i18n = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  ['Isabella', 'Roma', 'Luna in Pesci', 'acquerello', 'matrimoni', 'workshop', 'gatti']
    .forEach(word => assert.ok(i18n.includes(word), `i18n: descrizione artista senza ${word}`));
  assert.ok(html.includes('data-i18n="common.workshops"'), 'home: card workshop mancante');
  assert.ok(readPage('view/explore-ideas.html').includes('data-i18n="common.workshops"'),
    'idee: card workshop mancante');
});

test('nessun selettore lingua in pagine, css e js', () => {
  publicPages.forEach(page => {
    const html = readPage(page);
    assert.ok(!html.includes('language-switch') && !html.includes('🇮🇹') && !html.includes('🇬🇧'), page);
  });
  const css = fs.readFileSync(path.join(rootDir, 'assets/css/style.css'), 'utf8');
  assert.ok(!css.includes('.language-switch') && !css.includes('.language-option'));
  const i18n = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  assert.ok(!i18n.includes('data-language') && !i18n.includes('setLocale'));
});

test('service worker cache version is bumped and update-safe', () => {
  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  assert.ok(sw.includes("cacheVersion = 'luna-v8-2026-12-15-v3-2'"), 'sw: versione cache non aggiornata');
  assert.ok(sw.includes('SKIP_WAITING') && sw.includes('clients.claim()'), 'sw: attivazione immediata mancante');
  assert.ok(sw.includes("cache: 'no-store'"), 'sw: network-first mancante');
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('registration.update()'), 'site.js: controllo aggiornamenti SW mancante');
  ['manifest.webmanifest'].forEach(name => {
    const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, name), 'utf8'));
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
    assert.ok(manifest.icons.some(icon => icon.sizes === '192x192'));
    assert.ok(manifest.icons.some(icon => icon.sizes === '512x512'));
  });
});

// --- V3.1 15/12/2026: dead taps, Drive fallback, floating, PWA ---
test('v3.2 service worker is v8 network-first with old-cache cleanup', () => {
  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  assert.ok(sw.includes("cacheVersion = 'luna-v8-2026-12-15-v3-2'"));
  assert.ok(sw.includes("cache: 'no-store'") && sw.includes('navigationPreload'));
  assert.ok(sw.includes('caches.delete') && sw.includes('clients.claim()'));
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('controllerchange') && site.includes('luna-sw-reloaded-v8'));
  publicPages.forEach(page => {
    const html = readPage(page);
    assert.ok(html.includes('style.css?v=3.2.0'), `${page}: css non versionato`);
    assert.ok(html.includes('site.js?v=3.2.0'), `${page}: site.js non versionato`);
    assert.ok(html.includes('i18n.js?v=3.2.0'), `${page}: i18n.js non versionato`);
  });
});

test('v3.2 init is isolated and navigation stays plain hrefs', () => {
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('steps.forEach') && site.includes('setupBackLinks'));
  assert.ok(site.includes('safeT') && site.includes('Promise.resolve(loadGallery'));
  const css = fs.readFileSync(path.join(rootDir, 'assets/css/style.css'), 'utf8');
  assert.ok(css.includes('dialog:not([open])') && css.includes('[hidden]'));
});

test('v3.2 gallery images have per-image fallback, never empty boxes or captions', () => {
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('placeholderImageUrl') && site.includes('is-unavailable'));
  assert.ok(site.includes('retriedChain') && site.includes('8000'));
  assert.ok(!site.includes('container.remove();\n              failedImages'),
    'drive failure must keep figure without caption');
  const css = fs.readFileSync(path.join(rootDir, 'assets/css/style.css'), 'utf8');
  assert.ok(css.includes('image-orientation: from-image'));
});

test('v3.2 floating pair is compact on mobile with safe-area', () => {
  const css = fs.readFileSync(path.join(rootDir, 'assets/css/style.css'), 'utf8');
  assert.ok(css.includes('.floating-actions') && css.includes('.floating-contact') && css.includes('max-width: 132px'));
  assert.ok(css.includes('env(safe-area-inset-bottom)'));
  ['index.html', 'view/opere.html', 'view/explore-ideas.html', 'view/commissioni.html', 'view/dal-vivo.html']
    .forEach(page => assert.ok(readPage(page).includes('floating-label-short'), page));
});

test('v3.2 back links, copy feedback, lightbox counter, theme/installa', () => {
  ['view/commissioni.html', 'view/dal-vivo.html', 'view/installa.html']
    .forEach(page => assert.ok(readPage(page).includes('data-back'), page));
  const contatti = readPage('view/contatti.html');
  assert.equal((contatti.match(/copy-feedback/g) || []).length, 2);
  ['index.html', 'view/opere.html', 'view/commissioni.html', 'view/dal-vivo.html']
    .forEach(page => assert.ok(readPage(page).includes('lightbox-counter'), page));
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('common.photoCounter') && site.includes('scrollBeforeOpen'));
  assert.ok(site.includes('touchend') && site.includes('copiedEmail'));
  publicPages.forEach(page => {
    assert.ok(readPage(page).includes('content="#F7F0E6"'), `${page}: theme crema mancante`);
    assert.ok(!readPage(page).includes('#AF7C30'), `${page}: theme oro vecchio`);
  });
  const installa = readPage('view/installa.html');
  assert.ok(installa.includes('app-preview') && installa.includes('install.inAppNote'));
  assert.ok(readPage('view/opere.html').includes('quote-card-end'));
  ['manifest.webmanifest'].forEach(name => {
    const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, name), 'utf8'));
    assert.equal(manifest.background_color, '#F7F0E6');
    assert.equal(manifest.theme_color, '#883D37');
    assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
  });
});

// --- V3.2 15/12/2026: Drive, contesto contatti, back ---
test('drive api predisposta: config non vuota, mapping cartelle, guida Isabella', () => {
  const config = fs.readFileSync(path.join(rootDir, 'assets/js/config.js'), 'utf8');
  assert.ok(/folderId:\s*'[^']+'/.test(config), 'drive folderId vuoto');
  assert.ok(/apiKey:\s*'[^']+'/.test(config), 'drive apiKey vuota');
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  ['home', 'commissioni', 'ritrattini', 'editoriali'].forEach(name =>
    assert.ok(site.includes(`'${name}'`), `mapping Drive ${name} mancante`));
  assert.ok(site.includes('imageMediaMetadata(rotation'), 'rotazione Drive non letta');
  assert.ok(site.includes('driveRotation'), 'rotazione Drive non applicata');
  const guide = fs.readFileSync(path.join(rootDir, 'FOTO-DRIVE.md'), 'utf8');
  ['foto/home/', 'foto/commissioni/', 'foto/ritrattini/', 'foto/editoriali/',
   'Chiunque abbia il link', '01-', 'fino a 12', 'Google Drive API'].forEach(text =>
    assert.ok(guide.includes(text), `FOTO-DRIVE.md: manca ${text}`));
  assert.ok(!guide.includes('usp=publish-editor'));
});

test('contatti evidenzia contesto ?da= e back usa cronologia interna', () => {
  const contatti = readPage('view/contatti.html');
  ['commissioni', 'dal-vivo', 'workshop', 'idee', 'opere', 'home'].forEach(name =>
    assert.ok(contatti.includes(name), `contesto ${name} mancante`));
  assert.ok(contatti.includes('data-context-block="workshop"'), 'card workshop contatti mancante');
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('is-context-highlight') && site.includes('context-badge'));
  assert.ok(site.includes('luna-visited-internal') && site.includes('history.back()'));
  const css = fs.readFileSync(path.join(rootDir, 'assets/css/style.css'), 'utf8');
  assert.ok(css.includes('.is-context-highlight') && css.includes('.floating-actions.is-hidden'));
});
