const selectElement = selector => document.querySelector(selector);
// Defensive translator: if i18n.js is stale/missing in a mixed-cache
// update, contact links and galleries must still initialise.
const safeT = (key, values) =>
  window.I18N && typeof window.I18N.t === 'function' ? window.I18N.t(key, values) : key;
const siteConfiguration = window.SITE_CONFIG || {};
const siteRoot = new URL('../../', document.currentScript.src);
const driveConfiguration =
  siteConfiguration.drive &&
  siteConfiguration.drive.apiKey &&
  siteConfiguration.drive.folderId
    ? siteConfiguration.drive
    : null;

// Context carried by the floating "Richiedi informazioni" CTA (?da=...),
// so the main WhatsApp/email messages on the contact page start on topic.
const contactContexts = {
  home: {
    whatsapp: 'contact.whatsappHome',
    email: 'contact.emailSubjectHome',
    note: 'contact.contextHome',
    highlight: 'home',
  },
  opere: {
    whatsapp: 'contact.whatsappWorks',
    email: 'contact.emailSubjectWorks',
    note: 'contact.contextWorks',
    highlight: 'opere',
  },
  idee: {
    whatsapp: 'contact.whatsappIdeas',
    email: 'contact.emailSubjectIdeas',
    note: 'contact.contextIdeas',
    highlight: 'idee',
  },
  commissioni: {
    whatsapp: 'contact.whatsappCommission',
    email: 'contact.emailSubjectCommission',
    note: 'contact.contextCommission',
    highlight: 'commissioni',
  },
  'dal-vivo': {
    whatsapp: 'contact.whatsappEvent',
    email: 'contact.emailSubjectEvent',
    note: 'contact.contextEvent',
    highlight: 'dal-vivo',
  },
  workshop: {
    whatsapp: 'contact.whatsappWorkshop',
    email: 'contact.emailSubjectWorkshop',
    note: 'contact.contextWorkshop',
    highlight: 'workshop',
  },
};
const activeContactContext = () =>
  contactContexts[new URLSearchParams(location.search).get('da')] || null;

// Apply localized Instagram, WhatsApp, and email links.
// Messaggi precompilati in italiano, contestuali alla pagina di provenienza.
const configureContactLinks = () => {
  const context = activeContactContext();

  document.querySelectorAll('[data-google-form]').forEach(link => {
    if (siteConfiguration.googleFormUrl) link.href = siteConfiguration.googleFormUrl;
    link.target = '_blank';
    link.rel = 'noopener';
  });

  document.querySelectorAll('[data-coffee]').forEach(link => {
    if (siteConfiguration.buyMeCoffeeUrl) link.href = siteConfiguration.buyMeCoffeeUrl;
    link.target = '_blank';
    link.rel = 'noopener';
  });

  document.querySelectorAll('[data-ig]').forEach(link => {
    if (siteConfiguration.instagram) link.href = siteConfiguration.instagram;
    link.target = '_blank';
    link.rel = 'noopener';
  });

  document.querySelectorAll('[data-wa]').forEach(link => {
    const message =
      context && link.hasAttribute('data-contact-main')
        ? safeT(context.whatsapp)
        : link.dataset.wa;
    if (siteConfiguration.whatsapp) {
      link.href = `https://wa.me/${siteConfiguration.whatsapp}?text=${encodeURIComponent(message)}`;
    }
    link.target = '_blank';
    link.rel = 'noopener';
  });

  document.querySelectorAll('[data-mail]').forEach(link => {
    const subject =
      context && link.hasAttribute('data-contact-main')
        ? safeT(context.email)
        : link.dataset.mail;
    if (siteConfiguration.email) {
      link.href = `mailto:${siteConfiguration.email}?subject=${encodeURIComponent(subject)}`;
    }
  });

  document.querySelectorAll('[data-mail-text]').forEach(link => {
    if (siteConfiguration.email) link.textContent = siteConfiguration.email;
  });

  const contextNote = selectElement('#contact-context');
  if (contextNote && context) {
    contextNote.textContent = safeT(context.note);
    contextNote.hidden = false;
  }
  // Evidenzia visibilmente il blocco pertinente alla pagina di provenienza
  // (?da=...), senza nascondere le alternative. Le card guida pertinenti
  // vengono anche spostate per prime nella loro griglia.
  document.querySelectorAll('[data-context-block]').forEach(block => {
    block.classList.remove('is-context-highlight');
    block.querySelector('.context-badge')?.remove();
  });
  if (context && context.highlight) {
    document.querySelectorAll('[data-context-block]').forEach(block => {
      const contexts = (block.dataset.contextBlock || '').split(/\s+/);
      if (!contexts.includes(context.highlight)) return;
      block.classList.add('is-context-highlight');
      const badge = document.createElement('p');
      badge.className = 'context-badge';
      badge.textContent = safeT('contact.contextBadge');
      block.prepend(badge);
      if (block.parentElement && block.parentElement.classList.contains('card-grid')) {
        block.parentElement.prepend(block);
      }
    });
  }
};


// Reject a pending operation after the requested timeout.
const withTimeout = (promise, timeoutMilliseconds) =>
  Promise.race([
    promise,
    new Promise((resolve, reject) => {
      setTimeout(() => reject(new Error('timeout')), timeoutMilliseconds);
    }),
  ]);

// Fetch every page of Drive files matching a query.
async function fetchDriveFiles(query, fields = 'files(id,name)') {
  if (!driveConfiguration) return [];

  const driveFiles = [];
  let pageToken = '';

  do {
    const queryParameters = new URLSearchParams({
      q: query,
      fields: `nextPageToken,${fields}`,
      pageSize: '1000',
      key: driveConfiguration.apiKey,
    });

    if (pageToken) queryParameters.set('pageToken', pageToken);

    // Fetch Drive files with a 10-second timeout and one retry: a single
    // slow request used to send a whole gallery to the local placeholders,
    // which is why galleries disagreed between visits/devices.
    let driveResponse;
    for (let attempt = 0; ; attempt++) {
      try {
        driveResponse = await withTimeout(
          fetch(`https://www.googleapis.com/drive/v3/files?${queryParameters}`, {
            referrerPolicy: 'no-referrer-when-downgrade',
          }),
          10000,
        );
        if (driveResponse.ok || driveResponse.status < 500 || attempt >= 1) break;
      } catch (error) {
        if (attempt >= 1) throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 800));
    }

    if (!driveResponse.ok) {
      let errorMessage = '';
      try {
        errorMessage = (await driveResponse.json()).error.message;
      } catch (error) {
        console.warn('[Drive] Unable to parse the API error response.', error);
      }

      throw new Error(
        safeT('errors.driveRequestFailed', {
          status: driveResponse.status,
          message: errorMessage,
        }),
      );
    }

    const driveData = await driveResponse.json();
    driveFiles.push(...(driveData.files || []));
    pageToken = driveData.nextPageToken || '';
  } while (pageToken);

  return driveFiles;
}

// Normalize a folder name for reliable matching.
const normalizeName = name => String(name).trim().toLowerCase();

const galleryDriveFolderNames = {
  home: ['home'],
  commissions: ['commissioni'],
  portraits: ['ritrattini'],
  editorials: ['editoriali', 'illustrazioni'],
};
const localGalleryFolderNames = {
  commissions: 'commissioni',
  portraits: 'ritrattini',
  editorials: 'editoriali',
};

// Fetch all folders directly inside a parent folder.
const fetchSubfolders = parentFolderId =>
  fetchDriveFiles(
    `'${parentFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );

// Find a folder by exact name or a case-insensitive name prefix.
const findFolder = (folderList, possibleNames) =>
  (
    folderList.find(folder => possibleNames.includes(normalizeName(folder.name))) ||
    folderList.find(folder =>
      possibleNames.some(name => normalizeName(folder.name).startsWith(name)),
    ) ||
    {}
  ).id;

// Gallery -> Drive subfolder mapping (inside the shared "foto" folder).
// This is the single replacement point for the real photos: Dal vivo page
// and the Dal vivo section in Opere both use section "portraits"
// (Drive folder "ritrattini"); Illustrazioni uses "editorials"
// (Drive folder "editoriali" or "illustrazioni"). Local files under
// foto/<folder>/ are abstract placeholders, only a last-resort fallback.

// Discover the Drive folder ids once per page and share the result between
// galleries (Opere has three): previously every gallery repeated the same
// folder requests in parallel, so one could time out while another loaded.
let driveFoldersPromise = null;
const discoverDriveFolders = () => {
  if (!driveFoldersPromise) {
    driveFoldersPromise = (async () => {
      const subfolders = await fetchSubfolders(driveConfiguration.folderId);
      const photoRootId =
        findFolder(subfolders, ['foto']) || driveConfiguration.folderId;
      const sectionFolders =
        photoRootId === driveConfiguration.folderId
          ? subfolders
          : await fetchSubfolders(photoRootId);
      const folderIds = {};
      Object.keys(galleryDriveFolderNames).forEach(sectionName => {
        folderIds[sectionName] = findFolder(
          sectionFolders,
          galleryDriveFolderNames[sectionName],
        );
      });
      return folderIds;
    })().catch(error => {
      driveFoldersPromise = null; // allow a later gallery/page to retry
      throw error;
    });
  }
  return driveFoldersPromise;
};

// Fetch and cache Drive photos for a gallery section.
const drivePhotosInFlight = {};
async function fetchDrivePhotos(sectionName) {
  if (drivePhotosInFlight[sectionName]) {
    return drivePhotosInFlight[sectionName];
  }

  const request = (async () => {
    const cacheKey = `luna-drive-${sectionName}`;
    let cachedData = null;

    try {
      cachedData = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
    } catch (error) {
      console.warn('[Drive] Unable to read the session cache.', error);
    }

    // 5 minutes (was 30s): keeps Opere and Dal vivo consistent while
    // navigating, instead of refetching and possibly falling back.
    if (cachedData && Date.now() - cachedData.timestamp < 300000) {
      return cachedData.files;
    }

    const folderIds = await discoverDriveFolders();
    const sectionFolderId = folderIds[sectionName];

    if (!sectionFolderId) {
      throw new Error(
        safeT('errors.driveFolderNotFound', { name: sectionName }),
      );
    }

    const files = (
      await fetchDriveFiles(
        `'${sectionFolderId}' in parents and trashed=false`,
        'files(id,name,mimeType,thumbnailLink,imageMediaMetadata(rotation,width,height))',
      )
    )
      .filter(file => file.mimeType && file.mimeType.startsWith('image/'))
      .sort((firstFile, secondFile) =>
        firstFile.name.localeCompare(secondFile.name, undefined, { numeric: true }),
      );

    if (files.length) {
      try {
        sessionStorage.setItem(
          cacheKey,
          JSON.stringify({ timestamp: Date.now(), files }),
        );
      } catch (error) {
        console.warn('[Drive] Unable to write the session cache.', error);
      }
    }

    return files;
  })();

  drivePhotosInFlight[sectionName] = request;
  try {
    return await request;
  } finally {
    delete drivePhotosInFlight[sectionName];
  }
}

// Build all supported image URLs for a Drive file.
const buildDriveImageUrls = (driveFile, width) => [
  driveFile.thumbnailLink &&
    driveFile.thumbnailLink.replace(/=s\d+.*$/, `=w${width}`),
  `https://lh3.googleusercontent.com/d/${driveFile.id}=w${width}`,
  `https://drive.google.com/thumbnail?id=${driveFile.id}&sz=w${width}`,
].filter(Boolean);

// Dignified local placeholder (moon on brand gradient) used when every
// remote/local source fails: never an empty mute box.
const placeholderImageUrl = label => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F9EBEA"/><stop offset="1" stop-color="#FBF7E9"/></linearGradient></defs><rect width="800" height="800" fill="url(#g)"/><path d="M470 210a190 190 0 1 0 130 320A160 160 0 0 1 470 210z" fill="#883D37" opacity=".75"/><text x="400" y="650" text-anchor="middle" font-family="Georgia,serif" font-size="34" fill="#2A1815">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

// Try image sources in sequence, with one retry of the whole chain and a
// per-source timeout (a hanging Drive preview used to leave empty olive
// boxes with no error event). Report only when every source fails.
const tryImageSources = (imageElement, sourceList, onFailure, onSuccess) => {
  const sources = [...new Set((sourceList || []).filter(Boolean))];
  let sourceIndex = 0;
  let retriedChain = false;
  let timer = null;
  imageElement.referrerPolicy = 'no-referrer';
  const clearTimer = () => { if (timer) { clearTimeout(timer); timer = null; } };
  const fail = () => {
    clearTimer();
    if (++sourceIndex < sources.length) { load(); return; }
    if (!retriedChain && sources.length) {
      retriedChain = true;
      sourceIndex = 0;
      setTimeout(load, 700);
      return;
    }
    imageElement.onerror = null;
    imageElement.onload = null;
    onFailure();
  };
  const load = () => {
    clearTimer();
    timer = setTimeout(fail, 8000);
    imageElement.src = sources[sourceIndex];
  };
  imageElement.onerror = fail;
  imageElement.onload = () => {
    clearTimer();
    imageElement.onerror = null;
    if (onSuccess) onSuccess();
  };
  if (!sources.length) { onFailure(); return; }
  load();
};

// Load the home photo from Drive, then fall back to a local photo or placeholder.
const loadHomePhoto = () => {
  document.querySelectorAll('.foto[data-photo]').forEach(async photoElement => {
    const photoBox = photoElement.closest('.fotobox');
    const localPhotoUrls = [
      'jpeg',
      'jpg',
      'png',
      'webp',
      'JPG',
      'JPEG',
      'svg',
    ].map(extension =>
      new URL(`foto/home/${photoElement.dataset.photo}.${extension}`, siteRoot).href,
    );

    let imageSources = localPhotoUrls;
    if (driveConfiguration) {
      try {
        const homeFiles = await fetchDrivePhotos('home');
        const matchingFile =
          homeFiles.find(file =>
            file.name
              .toLowerCase()
              .startsWith(photoElement.dataset.photo),
          ) || homeFiles[0];

        if (matchingFile) {
          imageSources = [
            ...buildDriveImageUrls(matchingFile, 1400),
            ...localPhotoUrls,
          ];
        }
      } catch (error) {
        console.warn('[Drive]', error.message);
      }
    }

    tryImageSources(
      photoElement,
      imageSources,
      () => {
        photoBox.classList.add('ko');
        photoElement.src = placeholderImageUrl(safeT('gallery.unavailable'));
      },
      () => photoBox.classList.add('ok'),
    );
  });
};

// Load one gallery from Drive or from its local fallback images.
const loadGallery = async galleryElement => {
  const sectionName = galleryElement.dataset.gallery;
  const localFolderName = localGalleryFolderNames[sectionName] || sectionName;
  const maximumPhotos = Math.min(
    12,
    parseInt(galleryElement.dataset.limit, 10) || 12,
  );
  let localFallbackAdded = false;

  // Skeleton placeholders with a fixed aspect ratio: the gallery keeps its
  // final shape while Drive loads, instead of spinner + empty space.
  const showSkeletons = () => {
    galleryElement.replaceChildren();
    const skeletonCount = Math.min(maximumPhotos, 6);
    for (let index = 0; index < skeletonCount; index++) {
      const figure = document.createElement('figure');
      figure.className = 'gallery-skeleton';
      figure.setAttribute('aria-hidden', 'true');
      const box = document.createElement('div');
      box.className = 'skeleton-box';
      figure.append(box);
      galleryElement.append(figure);
    }
  };

  const createGalleryItem = (imageNumber, driveFile) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gallery-image-button';
    button.dataset.lightbox = '';
    const imageElement = new Image();
    // Nessuna descrizione visibile sotto le foto (richiesta V3.2):
    // resta solo un alt conciso in italiano per accessibilità.
    const altLabel = safeT(`gallery.alt.${sectionName}`);
    imageElement.alt = safeT('common.imageAlt', {
      caption: altLabel,
      number: imageNumber,
    });
    imageElement.decoding = 'async';
    imageElement.loading = 'lazy';
    // Foto Drive ruotata: usa la rotazione dichiarata nei metadati Drive
    // (gradi in senso orario da applicare), non il nome del file.
    const rotation = driveFile && driveFile.imageMediaMetadata
      ? Number(driveFile.imageMediaMetadata.rotation) || 0
      : 0;
    if (rotation) {
      imageElement.style.transform = `rotate(${rotation}deg)`;
      imageElement.dataset.driveRotation = String(rotation);
    }
    button.setAttribute(
      'aria-label',
      safeT('common.enlarge', { caption: imageElement.alt }),
    );
    button.append(imageElement);
    const figure = document.createElement('figure');
    figure.append(button);
    return { container: figure, image: imageElement };
  };

  const addLocalGallery = () => {
    if (localFallbackAdded) return;
    localFallbackAdded = true;
    galleryElement.dataset.source = 'local-fallback';
    galleryElement.replaceChildren();
    galleryElement.classList.remove('carica');
    for (let imageNumber = 1; imageNumber <= maximumPhotos; imageNumber++) {
      const { container, image: imageElement } = createGalleryItem(imageNumber);
      // Local files exist for 1-6; beyond that do not invent extra items.
      tryImageSources(
        imageElement,
        [new URL(`foto/${localFolderName}/${imageNumber}.jpeg`, siteRoot).href],
        () => {
          if (imageNumber > 6) { container.remove(); return; }
          container.classList.add('is-unavailable');
          imageElement.src = placeholderImageUrl(safeT('gallery.unavailable'));
        },
      );
      galleryElement.append(container);
    }
  };

  showSkeletons();
  if (driveConfiguration) {
    galleryElement.classList.add('carica');
    try {
      const driveFiles = (await fetchDrivePhotos(sectionName)).slice(
        0,
        maximumPhotos,
      );
      if (driveFiles.length) {
        galleryElement.dataset.source = 'drive';
        galleryElement.replaceChildren();
        let failedImages = 0;
        driveFiles.forEach((driveFile, imageIndex) => {
          const { container, image: imageElement } = createGalleryItem(
            imageIndex + 1,
            driveFile,
          );
          const localNumber = (imageIndex % 6) + 1;
          tryImageSources(
            imageElement,
            [
              ...buildDriveImageUrls(driveFile, 600),
              new URL(`foto/${localFolderName}/${localNumber}.jpeg`, siteRoot).href,
            ],
            () => {
              // Per-image fallback: keep the figure, show a
              // dignified placeholder, never an empty mute box.
              failedImages += 1;
              container.classList.add('is-unavailable');
              imageElement.dataset.source = 'placeholder';
              imageElement.src = placeholderImageUrl(safeT('gallery.unavailable'));
              galleryElement.dataset.source =
                failedImages === driveFiles.length ? 'local-fallback' : 'mixed';
            },
            () => {
              imageElement.dataset.source = 'drive-or-local';
              galleryElement.classList.remove('carica');
            },
          );
          galleryElement.append(container);
        });
        galleryElement.classList.remove('carica');
      } else {
        addLocalGallery();
      }
    } catch (error) {
      console.warn('[Drive]', error.message);
      addLocalGallery();
    }
  } else {
    addLocalGallery();
  }
};

// Set up the gallery loading routine for every gallery on the page.
const setupGalleries = () => {
  document.querySelectorAll('[data-gallery]').forEach(galleryElement => {
    // One broken gallery/Drive error must not affect the others or nav.
    Promise.resolve(loadGallery(galleryElement)).catch(error =>
      console.warn('[Gallery] Gallery failed; page stays usable.', error),
    );
  });
};

// Open gallery images in a native, keyboard-accessible modal, with
// previous/next navigation inside the same gallery.
const setupLightbox = () => {
  const lightbox = selectElement('.lightbox');
  if (!lightbox) return;

  const lightboxImage = lightbox.querySelector('img');
  const lightboxCounter = lightbox.querySelector('.lightbox-counter');
  const closeButton = lightbox.querySelector('.lightbox-close');
  const previousButton = lightbox.querySelector('.lightbox-prev');
  const nextButton = lightbox.querySelector('.lightbox-next');
  let currentTriggers = [];
  let currentIndex = 0;
  let lastTrigger = null;
  let scrollBeforeOpen = 0;
  let touchStartX = null;

  const showCurrent = () => {
    const trigger = currentTriggers[currentIndex];
    const sourceImage = trigger && trigger.querySelector('img');
    if (!sourceImage) return;
    lightboxImage.src = sourceImage.currentSrc || sourceImage.src;
    lightboxImage.alt = sourceImage.alt;
    const multiple = currentTriggers.length > 1;
    if (previousButton) previousButton.hidden = !multiple;
    if (nextButton) nextButton.hidden = !multiple;
    if (lightboxCounter) {
      lightboxCounter.textContent = multiple
        ? safeT('common.photoCounter', { current: currentIndex + 1, total: currentTriggers.length })
        : '';
      lightboxCounter.setAttribute('aria-label', lightboxCounter.textContent);
    }
  };

  const step = delta => {
    if (currentTriggers.length < 2) return;
    currentIndex =
      (currentIndex + delta + currentTriggers.length) %
      currentTriggers.length;
    showCurrent();
  };

  closeButton.addEventListener('click', () => lightbox.close());
  if (previousButton) {
    previousButton.addEventListener('click', () => step(-1));
  }
  if (nextButton) nextButton.addEventListener('click', () => step(1));

  lightbox.addEventListener('click', event => {
    if (event.target === lightbox) lightbox.close();
  });

  // Arrow keys navigate; Esc is the native <dialog> behaviour.
  lightbox.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    }
  });

  lightbox.addEventListener('close', () => {
    // Restore the exact scroll position and focus on the thumbnail.
    window.scrollTo(0, scrollBeforeOpen);
    if (lastTrigger) lastTrigger.focus({ preventScroll: true });
  });

  lightbox.addEventListener('touchstart', event => {
    touchStartX = event.changedTouches[0].clientX;
  }, { passive: true });
  lightbox.addEventListener('touchend', event => {
    if (touchStartX === null) return;
    const deltaX = event.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(deltaX) > 48) step(deltaX < 0 ? 1 : -1);
  }, { passive: true });

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-lightbox]');
    if (!trigger) return;
    const gallery = trigger.closest('.gallery');
    currentTriggers = gallery
      ? [...gallery.querySelectorAll('[data-lightbox]')].filter(item =>
          item.querySelector('img'),
        )
      : [trigger];
    currentIndex = Math.max(0, currentTriggers.indexOf(trigger));
    lastTrigger = trigger;
    scrollBeforeOpen = window.scrollY;
    showCurrent();
    if (!lightbox.open) lightbox.showModal();
    closeButton.focus();
  });

};

// Switch between Android and iPhone installation instructions.
const setInstallTab = tabName => {
  document.querySelectorAll('[data-tab]').forEach(button => {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.tab === tabName),
    );
  });

  document.querySelectorAll('[data-pane]').forEach(pane => {
    pane.hidden = pane.dataset.pane !== tabName;
  });
};

// Set up install tabs and remove install links when already running standalone.
const setupInstallExperience = () => {
  if (selectElement('[data-tab]')) {
    document.querySelectorAll('[data-tab]').forEach(button => {
      button.onclick = () => setInstallTab(button.dataset.tab);
    });

    setInstallTab(
      /android/i.test(navigator.userAgent) ? 'android' : 'iphone',
    );
  }

  if (
    matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone
  ) {
    document
      .querySelectorAll('[data-install-link]')
      .forEach(link => link.remove());
  }
};

// Register the install prompt and expose the one-tap install button.
const setupInstallPrompt = () => {
  let installPromptEvent = null;
  const isMobileDevice =
    /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
  const oneTapButton = selectElement('#one-tap');

  addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPromptEvent = event;
    if (oneTapButton && isMobileDevice) oneTapButton.hidden = false;
  });

  if (oneTapButton) {
    oneTapButton.onclick = async () => {
      if (!installPromptEvent) return;
      installPromptEvent.prompt();
      await installPromptEvent.userChoice;
      oneTapButton.hidden = true;
    };
  }
};

// Register the service worker with cache revalidation disabled.
const registerServiceWorker = () => {
  if (!('serviceWorker' in navigator)) return;
  // If a new worker takes control of an already-controlled page (mixed
  // old HTML/JS after a publish), reload once so everything matches.
  // Guards: only when there was a previous controller, once per session
  // per version, and never while the lightbox is open.
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    if (document.querySelector('dialog[open]')) return;
    try {
      if (sessionStorage.getItem('luna-sw-reloaded-v8')) return;
      sessionStorage.setItem('luna-sw-reloaded-v8', '1');
    } catch (error) { return; }
    location.reload();
  });
  navigator.serviceWorker
    .register(new URL('sw.js', siteRoot), { updateViaCache: 'none' })
    .then(registration => {
      // Ask the browser to check for a newer sw.js on every visit and
      // activate it straight away, so an installed PWA does not stay
      // stuck on old HTML/JS (old flags / "Continua" strips).
      registration.update().catch(() => {});
      const activateWaiting = () => {
        if (registration.waiting) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      };
      activateWaiting();
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed') activateWaiting();
        });
      });
    })
    .catch(error => console.warn('[PWA] Service worker registration failed.', error));
};

// Mobile floating CTA: hide while scrolling down so it never sits over
// contenuti, mostra di nuovo scorrendo in su, in cima e a fine pagina.
// Desktop (>=900px) is untouched: the button sits in the side margin.
const setupFloatingCta = () => {
  const floatingCta = selectElement('.floating-actions') || selectElement('.floating-cta');
  if (!floatingCta) return;
  const mobileQuery = matchMedia('(max-width: 899px)');
  let lastScrollY = window.scrollY;
  let ticking = false;

  const update = () => {
    ticking = false;
    if (!mobileQuery.matches) {
      floatingCta.classList.remove('is-hidden');
      return;
    }
    const scrollY = window.scrollY;
    const nearBottom =
      scrollY + window.innerHeight >=
      document.documentElement.scrollHeight - 240;
    if (scrollY < 140 || nearBottom || floatingCta.contains(document.activeElement)) {
      floatingCta.classList.remove('is-hidden');
    } else if (scrollY > lastScrollY + 8) {
      floatingCta.classList.add('is-hidden');
    } else if (scrollY < lastScrollY - 8) {
      floatingCta.classList.remove('is-hidden');
    }
    lastScrollY = scrollY;
  };

  addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  mobileQuery.addEventListener('change', update);
  update();
};

// One-tap copy for email / Instagram handle on the contact page.
// Feedback appears next to the button that was tapped, with aria-live.
const setupCopyButtons = () => {
  document.querySelectorAll('[data-copy]').forEach(button => {
    let feedback = button.parentElement.querySelector('.copy-feedback');
    if (!feedback) {
      feedback = document.createElement('span');
      feedback.className = 'copy-feedback';
      feedback.setAttribute('role', 'status');
      feedback.setAttribute('aria-live', 'polite');
      button.after(feedback);
    }
    let feedbackTimer = null;
    button.addEventListener('click', async () => {
      const isEmail = button.dataset.copy === 'email';
      const value = isEmail
        ? siteConfiguration.email || 'atelierlunainpesci@gmail.com'
        : '@atelierlunainpesci';
      let copied = false;
      try {
        await navigator.clipboard.writeText(value);
        copied = true;
      } catch (error) {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.append(textarea);
        textarea.select();
        try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
        textarea.remove();
      }
      feedback.textContent = safeT(
        copied ? (isEmail ? 'common.copiedEmail' : 'common.copiedInstagram') : 'common.copyFailed',
      );
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => { feedback.textContent = ''; }, 4500);
    });
  });
};

// In-page Back for secondary pages (PWA standalone has no browser chrome).
// Uses history only when we arrived from this site; otherwise the href
// fallback (Idee/Home) works as a normal link, even without JS.
const setupBackLinks = () => {
  // Segna le pagine interne visitate in questa sessione: nella PWA il
  // referrer puo' mancare, ma la cronologia interna resta utilizzabile.
  let visitedInternalPage = false;
  try {
    visitedInternalPage = sessionStorage.getItem('luna-visited-internal') === '1';
    sessionStorage.setItem('luna-visited-internal', '1');
  } catch (error) { visitedInternalPage = false; }
  document.querySelectorAll('[data-back]').forEach(link => {
    link.addEventListener('click', event => {
      let sameSiteReferrer = false;
      try {
        sameSiteReferrer = Boolean(document.referrer) &&
          new URL(document.referrer).origin === location.origin;
      } catch (error) { sameSiteReferrer = false; }
      if ((visitedInternalPage || sameSiteReferrer) && history.length > 1) {
        event.preventDefault();
        history.back();
      }
      // Altrimenti resta il normale href di ripiego (Idee/Home).
    });
  });
};

// Initialize all shared site behavior.
const initializeSite = () => {
  // Critical interactions first, each isolated: a gallery/Drive/manifest
  // error can never block navigation, lightbox or tabs.
  // Plain hrefs keep working even if every script below fails.
  const steps = [
    configureContactLinks,
    setupBackLinks,
    setupLightbox,
    setupFloatingCta,
    setupCopyButtons,
    setupInstallExperience,
    setupInstallPrompt,
    registerServiceWorker,
    loadHomePhoto,
    setupGalleries,
  ];
  steps.forEach(step => {
    try { step(); }
    catch (error) { console.warn('[Site] A feature failed; the rest stays usable.', error); }
  });
};

initializeSite();
