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

test('language toggle displays the destination language code and accessible label', () => {
  const languageButton = new FakeElement();
  const document = {
    documentElement: { lang: '' },
    querySelector(selector) {
      return selector === '#language-toggle' ? languageButton : null;
    },
    querySelectorAll() {
      return [];
    },
    dispatchEvent() {},
  };
  const context = vm.createContext({
    CustomEvent: class {},
    document,
    localStorage: {
      getItem: () => null,
      setItem() {},
    },
    window: {},
    console: { warn() {} },
    URL,
    JSON,
    RegExp,
    String,
  });

  vm.runInContext(i18nScript, context);
  assert.equal(languageButton.textContent, 'EN');
  assert.equal(languageButton.attributes['aria-label'], 'Passa all’inglese');

  languageButton.listeners.click[0]();
  assert.equal(languageButton.textContent, 'IT');
  assert.equal(languageButton.attributes['aria-label'], 'Switch language to Italian');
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
    assert.ok(html.includes('id="language-toggle"'), `${page}: toggle lingua mancante`);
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
