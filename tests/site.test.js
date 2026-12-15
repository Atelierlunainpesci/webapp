const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const scripts = ['navigation.js', 'gallery.js', 'install.js'].map(
  name => ({
    name,
    source: fs.readFileSync(
      path.join(__dirname, '..', 'assets', 'js', name),
      'utf8',
    ),
  }),
);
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
    };
    this.hidden = false;
  }

  append(...children) {
    children.forEach(child => {
      child.parentElement = this;
      this.children.push(child);
    });
  }

  remove() {
    this.removed = true;
    if (this.parentElement) {
      this.parentElement.children = this.parentElement.children.filter(
        child => child !== this,
      );
    }
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  addEventListener(name, handler) {
    this.listeners ||= {};
    (this.listeners[name] ||= []).push(handler);
  }
}

class FakeImage extends FakeElement {
  set src(value) {
    this._src = value;
    queueMicrotask(() => {
      const localImage = new URL(value).pathname.startsWith('/foto/');
      const handler = localImage ? this.onload : this.onerror;
      if (handler) handler();
    });
  }

  get src() {
    return this._src;
  }
}

const createSite = ({ standalone = false, driveEnabled = false } = {}) => {
  const documentHandlers = {};
  const globalHandlers = {};
  const window = {
    SITE_CONFIG: driveEnabled
      ? { drive: { apiKey: 'test-key', folderId: 'root-folder' } }
      : {},
    addEventListener(name, handler) {
      (globalHandlers[name] ||= []).push(handler);
    },
    matchMedia: () => ({ matches: standalone }),
  };
  const burger = new FakeElement();
  const menu = new FakeElement();
  menu.hidden = true;
  menu.contains = () => false;
  const installLinks = [
    new FakeElement(),
    new FakeElement(),
  ];
  installLinks[0].href = 'view/installa.html';
  installLinks[1].href = 'installa.html';
  const createdElements = [];

  const document = {
    currentScript: { src: '' },
    querySelector(selector) {
      return {
        '#burger': burger,
        '#menu': menu,
        '#one-tap': null,
        '.lightbox': null,
        '[data-tab]': null,
      }[selector] || null;
    },
    querySelectorAll(selector) {
      if (selector === '[data-install-link]') return installLinks;
      return [];
    },
    createElement() {
      const element = new FakeElement();
      createdElements.push(element);
      return element;
    },
    addEventListener(name, handler) {
      (documentHandlers[name] ||= []).push(handler);
    },
  };

  const fetchDrive = async url => {
    const query = new URL(url).searchParams.get('q');
    let files;

    if (query.includes("mimeType='application/vnd.google-apps.folder'")) {
      files = query.includes("'foto-folder'")
        ? [{ id: 'commissioni-folder', name: 'commissioni' }]
        : [{ id: 'foto-folder', name: 'foto' }];
    } else {
      files = [{
        id: 'drive-image',
        name: '1.jpeg',
        mimeType: 'image/jpeg',
        thumbnailLink: 'https://preview.test/image',
      }];
    }

    return { ok: true, json: async () => ({ files }) };
  };

  const context = vm.createContext({
    URL,
    URLSearchParams,
    Image: FakeImage,
    Promise,
    Date,
    JSON,
    RegExp,
    String,
    encodeURIComponent,
    queueMicrotask,
    setTimeout: () => 1,
    navigator: { userAgent: 'test', standalone: false },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
    },
    fetch: driveEnabled ? fetchDrive : undefined,
    document,
    window,
    I18N: {
      t: (key, values = {}) =>
        Object.keys(values).reduce(
          (message, name) =>
            message.replace(`{${name}}`, String(values[name])),
          key,
        ),
    },
    console: { warn() {} },
  });

  scripts.forEach(script => {
    document.currentScript.src = `https://site.test/assets/js/${script.name}`;
    vm.runInContext(script.source, context);
  });
  context.window.SiteNavigation.init();
  context.window.SiteGallery.init();
  context.window.SiteInstallation.init();

  return {
    api: context.window.SiteGallery,
    burger,
    createdElements,
    documentHandlers,
    globalHandlers,
    installLinks,
    menu,
  };
};

test('menu keeps its expanded state in sync and closes on language change', () => {
  const site = createSite();

  site.burger.onclick({ stopPropagation() {} });
  assert.equal(site.menu.hidden, false);
  assert.equal(site.burger.attributes['aria-expanded'], 'true');

  site.documentHandlers['site-language-change'][0]();
  assert.equal(site.menu.hidden, true);
  assert.equal(site.burger.attributes['aria-expanded'], 'false');
});

test('standalone mode removes install links independent of their relative href', () => {
  const site = createSite({ standalone: true });

  assert.ok(site.installLinks.every(link => link.removed));
});

test('gallery uses lazy local images when every Drive preview fails', async () => {
  const site = createSite({ driveEnabled: true });
  const gallery = new FakeElement({ gallery: 'commissions' });

  await site.api.loadGallery(gallery);
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(gallery.children.length, 12);
  assert.equal(gallery.classList.contains('carica'), false);
  assert.ok(
    gallery.children.every(button => {
      const image = button.children[0];
      return image.loading === 'lazy' &&
        new URL(image.src).pathname.startsWith('/foto/commissioni/');
    }),
  );
});

test('language switch buttons set locale, active state and persistence', () => {
  const makeOption = language => {
    const el = new FakeElement({ language });
    el.classList.toggle = (name, force) => {
      if (force) el.classes.add(name); else el.classes.delete(name);
    };
    return el;
  };
  const itButton = makeOption('it');
  const enButton = makeOption('en');
  const documentHandlers = {};
  const stored = {};
  const document = {
    documentElement: { lang: '' },
    querySelector() { return null; },
    querySelectorAll(selector) {
      return selector === '[data-language]' ? [itButton, enButton] : [];
    },
    addEventListener(name, handler) { documentHandlers[name] = handler; },
    dispatchEvent() {},
  };
  const context = vm.createContext({
    CustomEvent: class {},
    document,
    localStorage: {
      getItem: key => stored[key] || null,
      setItem(key, value) { stored[key] = value; },
    },
    window: {},
    console: { warn() {} },
    URL,
    JSON,
    RegExp,
    String,
  });

  vm.runInContext(i18nScript, context);
  assert.equal(itButton.attributes['aria-pressed'], 'true');
  assert.equal(enButton.attributes['aria-pressed'], 'false');

  // Click lands on the flag span inside the EN button: delegation via
  // closest('[data-language]') must still switch language.
  documentHandlers.click({
    target: { closest: selector => (selector === '[data-language]' ? enButton : null) },
  });
  assert.equal(stored['site-language'], 'en');
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(enButton.attributes['aria-pressed'], 'true');
  assert.ok(enButton.classes.has('is-active'));

  documentHandlers.click({
    target: { closest: selector => (selector === '[data-language]' ? itButton : null) },
  });
  assert.equal(stored['site-language'], 'it');
  assert.equal(itButton.attributes['aria-pressed'], 'true');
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
    assert.ok(html.includes('data-language="it"') && html.includes('data-language="en"'), `${page}: selettore lingua mancante`);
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

test('floating CTA is on home/opere/idee/servizi and hidden on contatti/installa', () => {
  ['index.html', 'view/opere.html', 'view/explore-ideas.html', 'view/commissioni.html', 'view/dal-vivo.html']
    .forEach(page => assert.ok(readPage(page).includes('class="floating-cta"'), `${page}: CTA mancante`));
  ['view/contatti.html', 'view/installa.html']
    .forEach(page => assert.ok(!readPage(page).includes('floating-cta'), `${page}: CTA non deve esserci`));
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

test('i18n dictionaries have identical keys in Italian and English', () => {
  const source = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  const keysOf = block => [...block.matchAll(/^\s*'([^']+)':/gm)].map(m => m[1]).sort();
  const itBlock = source.slice(source.indexOf('it: {'), source.indexOf('en: {'));
  const enBlock = source.slice(source.indexOf('en: {'), source.indexOf('};', source.indexOf('en: {')));
  assert.deepEqual(keysOf(enBlock), keysOf(itBlock));
});

test('every data-i18n key used in pages exists in the dictionary', () => {
  const source = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  publicPages.forEach(page => {
    const html = readPage(page);
    const used = [
      ...[...html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)].map(m => m[1]),
      ...[...html.matchAll(/data-i18n-attr="([^"]+)"/g)]
        .flatMap(m => m[1].split(',').map(pair => pair.split(':')[1])),
      ...[...html.matchAll(/data-caption="([^"]+)"/g)].map(m => m[1]),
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

test('no esempio/example captions remain and footer is coherent everywhere', () => {
  const i18n = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  assert.ok(!/esempio \{number\}|example \{number\}/.test(i18n));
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
const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSd69t4IfoGlFpQZfy2WStFRyI-GEaBT8ffsSqgIN6HynO9esw/viewform?usp=publish-editor';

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

test('language switch is explicit flags with active state on every page', () => {
  publicPages.forEach(page => {
    const html = readPage(page);
    assert.ok(html.includes('class="language-switch"'), `${page}: switch lingua mancante`);
    assert.ok(html.includes('🇮🇹') && html.includes('🇬🇧'), `${page}: bandiere mancanti`);
    assert.ok(html.includes('aria-pressed="true"'), `${page}: stato attivo lingua mancante`);
    assert.ok(!html.includes('id="language-toggle"'), `${page}: vecchio toggle ancora presente`);
  });
  const i18n = fs.readFileSync(path.join(rootDir, 'assets/js/i18n.js'), 'utf8');
  assert.ok(i18n.includes("closest('[data-language]')"), 'i18n: delega click bandiere mancante');
  assert.ok(i18n.includes("localStorage.setItem('site-language'"), 'i18n: persistenza lingua mancante');
});

test('service worker cache version is bumped and update-safe', () => {
  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  assert.ok(sw.includes("cacheVersion = 'luna-v7-2026-12-15-v3-1'"), 'sw: versione cache non aggiornata');
  assert.ok(sw.includes('SKIP_WAITING') && sw.includes('clients.claim()'), 'sw: attivazione immediata mancante');
  assert.ok(sw.includes("cache: 'no-store'"), 'sw: network-first mancante');
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('registration.update()'), 'site.js: controllo aggiornamenti SW mancante');
  ['manifest.webmanifest', 'manifest.en.webmanifest'].forEach(name => {
    const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, name), 'utf8'));
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
    assert.ok(manifest.icons.some(icon => icon.sizes === '192x192'));
    assert.ok(manifest.icons.some(icon => icon.sizes === '512x512'));
  });
});

// --- V3.1 15/12/2026: dead taps, Drive fallback, floating, PWA ---
test('v3.1 service worker is v7 network-first with old-cache cleanup', () => {
  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  assert.ok(sw.includes("cacheVersion = 'luna-v7-2026-12-15-v3-1'"));
  assert.ok(sw.includes("cache: 'no-store'") && sw.includes('navigationPreload'));
  assert.ok(sw.includes('caches.delete') && sw.includes('clients.claim()'));
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('controllerchange') && site.includes('luna-sw-reloaded-v7'));
  publicPages.forEach(page => {
    const html = readPage(page);
    assert.ok(html.includes('style.css?v=3.1.0'), `${page}: css non versionato`);
    assert.ok(html.includes('site.js?v=3.1.0'), `${page}: site.js non versionato`);
    assert.ok(html.includes('i18n.js?v=3.1.0'), `${page}: i18n.js non versionato`);
  });
});

test('v3.1 init is isolated and navigation stays plain hrefs', () => {
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('steps.forEach') && site.includes('setupBackLinks'));
  assert.ok(site.includes('safeT') && site.includes('Promise.resolve(loadGallery'));
  const css = fs.readFileSync(path.join(rootDir, 'assets/css/style.css'), 'utf8');
  assert.ok(css.includes('dialog:not([open])') && css.includes('[hidden]'));
});

test('v3.1 gallery images have per-image fallback, never empty boxes', () => {
  const site = fs.readFileSync(path.join(rootDir, 'assets/js/site.js'), 'utf8');
  assert.ok(site.includes('placeholderImageUrl') && site.includes('is-unavailable'));
  assert.ok(site.includes('retriedChain') && site.includes('8000'));
  assert.ok(!site.includes('container.remove();\n              failedImages'),
    'drive failure must keep figure/caption');
  const css = fs.readFileSync(path.join(rootDir, 'assets/css/style.css'), 'utf8');
  assert.ok(css.includes('image-orientation: from-image'));
});

test('v3.1 floating is compact on mobile with safe-area', () => {
  const css = fs.readFileSync(path.join(rootDir, 'assets/css/style.css'), 'utf8');
  assert.ok(css.includes('.floating-label-short') && css.includes('max-width: 132px'));
  assert.ok(css.includes('env(safe-area-inset-bottom)'));
  ['index.html', 'view/opere.html', 'view/explore-ideas.html', 'view/commissioni.html', 'view/dal-vivo.html']
    .forEach(page => assert.ok(readPage(page).includes('floating-label-short'), page));
});

test('v3.1 back links, copy feedback, lightbox counter, theme/installa', () => {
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
  ['manifest.webmanifest', 'manifest.en.webmanifest'].forEach(name => {
    const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, name), 'utf8'));
    assert.equal(manifest.background_color, '#F7F0E6');
    assert.equal(manifest.theme_color, '#883D37');
    assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
  });
});
