/* ==========================================================================
   Parábolas de Jesús | Religión 390R
   Lógica de la aplicación (Vanilla JS puro, sin dependencias externas)
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'parabolas_390r_state_v1';
  const PARABLES = window.PARABLES_DATA || [];
  const I18N = window.UI_TRANSLATIONS || {};

  const state = {
    lang: 'es',
    view: 'home',
    selectedId: null,
    searchQuery: '',
    gospelFilter: 'all',
    categoryFilter: 'all',
    favOnly: false,
    sortBy: 'canonical',
    favorites: [],
    studied: [],
    recentStudied: [],
    notes: {},
    readingMode: false
  };

  let toastTimer = null;

  /* ------------------------------------------------------------------------
     Persistencia segura en localStorage
     ------------------------------------------------------------------------ */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        if (saved.lang === 'es' || saved.lang === 'en') state.lang = saved.lang;
        if (Array.isArray(saved.favorites)) state.favorites = saved.favorites;
        if (Array.isArray(saved.studied)) state.studied = saved.studied;
        if (Array.isArray(saved.recentStudied)) state.recentStudied = saved.recentStudied;
        if (saved.notes && typeof saved.notes === 'object') state.notes = saved.notes;
      }
    } catch (err) {
      // Silencioso si localStorage está restringido
    }
  }

  function saveState() {
    try {
      const payload = {
        lang: state.lang,
        favorites: state.favorites,
        studied: state.studied,
        recentStudied: state.recentStudied,
        notes: state.notes
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      // Silencioso si localStorage está restringido
    }
  }

  /* ------------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------------ */
  function t(key) {
    const dict = I18N[state.lang] || I18N.es;
    return dict[key] !== undefined ? dict[key] : key;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function showToast(message) {
    const toast = document.getElementById('toastNotification');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2600);
  }

  function getParableById(id) {
    return PARABLES.find((p) => p.id === id) || null;
  }

  /* ------------------------------------------------------------------------
     Acciones de estado (Favoritos, Estudiadas, Notas, Idioma, Navegación)
     ------------------------------------------------------------------------ */
  function toggleFavorite(id) {
    const idx = state.favorites.indexOf(id);
    if (idx === -1) {
      state.favorites.push(id);
      showToast(t('toastFavAdded'));
    } else {
      state.favorites.splice(idx, 1);
      showToast(t('toastFavRemoved'));
    }
    saveState();
    renderAll();
  }

  function toggleStudied(id) {
    const idx = state.studied.indexOf(id);
    if (idx === -1) {
      state.studied.push(id);
      state.recentStudied = [id, ...state.recentStudied.filter((x) => x !== id)].slice(0, 6);
      showToast(t('toastStudiedAdded'));
    } else {
      state.studied.splice(idx, 1);
      state.recentStudied = state.recentStudied.filter((x) => x !== id);
      showToast(t('toastStudiedRemoved'));
    }
    saveState();
    renderAll();
  }

  function setLanguage(lang) {
    if (lang !== 'es' && lang !== 'en') return;
    state.lang = lang;
    document.documentElement.lang = lang;
    saveState();
    renderAll();
  }

  function navigateTo(view, options) {
    const opts = options || {};
    state.view = view;
    if (view !== 'detail') {
      state.readingMode = false;
      document.body.classList.remove('reading-mode');
    }
    if (opts.gospel !== undefined) state.gospelFilter = opts.gospel;
    if (opts.favOnly !== undefined) state.favOnly = opts.favOnly;
    if (opts.search !== undefined) state.searchQuery = opts.search;

    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openParable(id) {
    const item = getParableById(id);
    if (!item) return;
    state.selectedId = id;
    state.view = 'detail';
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function toggleReadingMode(forceVal) {
    state.readingMode = typeof forceVal === 'boolean' ? forceVal : !state.readingMode;
    document.body.classList.toggle('reading-mode', state.readingMode);
  }

  function shareCurrentParable() {
    const p = getParableById(state.selectedId);
    if (!p) return;
    const title = `${p.title[state.lang]} (${p.reference[state.lang]})`;
    const url = state.lang === 'es' ? p.scriptureLinks.spaUrl : p.scriptureLinks.engUrl;
    const shareText = `${title} — ${t('appTitle')} | ${t('appCourse')}\n${p.centralTeaching[state.lang]}\n${url}`;

    if (navigator.share) {
      navigator.share({ title, text: shareText, url }).catch(() => {});
      return;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareText).then(
        () => showToast(t('toastShared')),
        () => fallbackCopy(shareText)
      );
    } else {
      fallbackCopy(shareText);
    }
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(t('toastShared'));
    } catch (err) {
      showToast(t('toastShared'));
    }
  }

  /* ------------------------------------------------------------------------
     Renderizado de traducciones estáticas e interfaz
     ------------------------------------------------------------------------ */
  function applyStaticTranslations() {
    const dict = I18N[state.lang] || I18N.es;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key] !== undefined) {
        el.textContent = dict[key];
      }
    });

    const homeInput = document.getElementById('homeSearchInput');
    const libInput = document.getElementById('librarySearchInput');
    if (homeInput) homeInput.placeholder = dict.searchPlaceholder;
    if (libInput) libInput.placeholder = dict.searchPlaceholder;

    document.getElementById('langEsBtn').classList.toggle('active', state.lang === 'es');
    document.getElementById('langEnBtn').classList.toggle('active', state.lang === 'en');

    document.getElementById('navHomeBtn').classList.toggle('active', state.view === 'home');
    document.getElementById('navLibraryBtn').classList.toggle('active', state.view === 'library' && !state.favOnly);
    document.getElementById('navFavoritesBtn').classList.toggle('active', state.view === 'library' && state.favOnly);
  }

  function renderViewsVisibility() {
    document.getElementById('homeView').classList.toggle('hidden', state.view !== 'home');
    document.getElementById('libraryView').classList.toggle('hidden', state.view !== 'library');
    document.getElementById('detailView').classList.toggle('hidden', state.view !== 'detail');
  }

  /* ------------------------------------------------------------------------
     Renderizado: Página de Inicio
     ------------------------------------------------------------------------ */
  function renderHome() {
    const total = PARABLES.length;
    const studiedCount = state.studied.length;
    const pct = total > 0 ? Math.round((studiedCount / total) * 100) : 0;

    document.getElementById('homeProgressPct').textContent = `${pct}%`;
    document.getElementById('homeProgressFill').style.width = `${pct}%`;
    document.getElementById('homeProgressText').textContent = t('studiedProgressText').replace('{count}', studiedCount);
    document.getElementById('homeFavCount').textContent = String(state.favorites.length);

    const homeSearch = document.getElementById('homeSearchInput');
    const homeClear = document.getElementById('homeSearchClear');
    if (homeSearch.value !== state.searchQuery) homeSearch.value = state.searchQuery;
    homeClear.classList.toggle('hidden', !state.searchQuery);

    // 4 Evangelios
    const gospelsGrid = document.getElementById('homeGospelsGrid');
    const gospelKeys = ['mateo', 'marcos', 'lucas', 'juan'];
    const gospelNames = t('gospels');
    const gospelSubs = t('gospelSubtitles');

    gospelsGrid.innerHTML = gospelKeys
      .map(
        (key) => `
      <button type="button" class="gospel-card" data-open-gospel="${key}">
        <span class="gospel-name">${escapeHtml(gospelNames[key])}</span>
        <span class="gospel-count">${escapeHtml(gospelSubs[key])}</span>
      </button>
    `
      )
      .join('');

    // Recientes
    const recentContainer = document.getElementById('homeRecentList');
    const recentItems = state.recentStudied.map(getParableById).filter(Boolean);
    if (recentItems.length === 0) {
      recentContainer.innerHTML = `<p class="empty-hint">${escapeHtml(t('noRecentHint'))}</p>`;
    } else {
      recentContainer.innerHTML = recentItems
        .map(
          (p) => `
        <button type="button" class="mini-item" data-open-parable="${p.id}">
          <span>
            <span class="mini-item-title">${p.number}. ${escapeHtml(p.title[state.lang])}</span><br/>
            <span class="mini-item-ref">${escapeHtml(p.reference[state.lang])}</span>
          </span>
          <span aria-hidden="true">→</span>
        </button>
      `
        )
        .join('');
    }

    // Favoritas
    const favContainer = document.getElementById('homeFavoritesList');
    const favItems = state.favorites.map(getParableById).filter(Boolean).slice(0, 6);
    if (favItems.length === 0) {
      favContainer.innerHTML = `<p class="empty-hint">${escapeHtml(t('noFavsHint'))}</p>`;
    } else {
      favContainer.innerHTML = favItems
        .map(
          (p) => `
        <button type="button" class="mini-item" data-open-parable="${p.id}">
          <span>
            <span class="mini-item-title">${p.number}. ${escapeHtml(p.title[state.lang])}</span><br/>
            <span class="mini-item-ref">${escapeHtml(p.reference[state.lang])}</span>
          </span>
          <span style="color:#a94438;" aria-hidden="true">♥</span>
        </button>
      `
        )
        .join('');
    }
  }

  /* ------------------------------------------------------------------------
     Renderizado: Biblioteca de Parábolas
     ------------------------------------------------------------------------ */
  function getFilteredParables() {
    const q = normalizeText(state.searchQuery.trim());
    const gospelNames = t('gospels');

    let list = PARABLES.filter((p) => {
      if (state.gospelFilter !== 'all' && p.gospel !== state.gospelFilter) return false;
      if (state.categoryFilter !== 'all' && p.category !== state.categoryFilter) return false;
      if (state.favOnly && !state.favorites.includes(p.id)) return false;

      if (q) {
        const haystack = normalizeText(
          `${p.number} ${p.title.es} ${p.title.en} ${p.reference.es} ${p.reference.en} ${gospelNames[p.gospel]} ${p.centralTeaching[state.lang]}`
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (state.sortBy === 'az') {
      list = [...list].sort((a, b) => a.title[state.lang].localeCompare(b.title[state.lang], state.lang));
    } else if (state.sortBy === 'za') {
      list = [...list].sort((a, b) => b.title[state.lang].localeCompare(a.title[state.lang], state.lang));
    } else {
      list = [...list].sort((a, b) => a.number - b.number);
    }

    return list;
  }

  function renderLibrary() {
    const libInput = document.getElementById('librarySearchInput');
    const libClear = document.getElementById('librarySearchClear');
    if (libInput.value !== state.searchQuery) libInput.value = state.searchQuery;
    libClear.classList.toggle('hidden', !state.searchQuery);

    document.getElementById('categoryFilterSelect').value = state.categoryFilter;
    document.getElementById('sortSelect').value = state.sortBy;

    document.querySelectorAll('#gospelFilterChips [data-gospel]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-gospel') === state.gospelFilter);
    });
    document.getElementById('favOnlyChip').classList.toggle('active', state.favOnly);

    const list = getFilteredParables();
    const gospelNames = t('gospels');

    document.getElementById('libraryResultsCount').textContent = t('showingCount')
      .replace('{shown}', list.length)
      .replace('{total}', PARABLES.length);
    document.getElementById('libraryProgressSummary').textContent = t('studiedProgressText').replace(
      '{count}',
      state.studied.length
    );

    const grid = document.getElementById('parablesGrid');
    if (list.length === 0) {
      grid.innerHTML = `<div class="panel-card" style="grid-column: 1 / -1;"><p class="empty-hint">${escapeHtml(
        t('noResultsMsg')
      )}</p></div>`;
      return;
    }

    grid.innerHTML = list
      .map((p) => {
        const isFav = state.favorites.includes(p.id);
        const isStudied = state.studied.includes(p.id);
        const typeLabel = p.category === 'parable' ? t('typeParableBadge') : t('typeSymbolicBadge');
        const typeClass = p.category === 'parable' ? 'badge-type-parable' : 'badge-type-symbolic';

        return `
        <article class="parable-card" data-open-parable="${p.id}" tabindex="0" role="button" aria-label="${escapeHtml(
          p.title[state.lang]
        )}">
          <div class="card-watermark-mini" aria-hidden="true">${p.watermarkSvg}</div>
          <div>
            <div class="card-top-meta">
              <div class="badge-group">
                <span class="badge badge-gospel">${escapeHtml(gospelNames[p.gospel])}</span>
                <span class="badge ${typeClass}">${escapeHtml(typeLabel)}</span>
              </div>
              <span class="card-number">#${p.number}</span>
            </div>
            <h3 class="card-title">${escapeHtml(p.title[state.lang])}</h3>
            <p class="card-ref">${escapeHtml(p.reference[state.lang])}</p>
            <p class="card-excerpt">${escapeHtml(p.centralTeaching[state.lang])}</p>
          </div>
          <div class="card-footer-actions">
            <button type="button" class="icon-action-btn ${isFav ? 'is-fav' : ''}" data-toggle-fav="${p.id}">
              <span>${isFav ? '♥' : '♡'}</span>
              <span>${escapeHtml(isFav ? t('favoritedBtn') : t('favoriteBtn'))}</span>
            </button>
            <button type="button" class="icon-action-btn ${isStudied ? 'is-studied' : ''}" data-toggle-studied="${p.id}">
              <span>${isStudied ? '✓' : '○'}</span>
              <span>${escapeHtml(isStudied ? t('studiedDoneBtn') : t('studiedBtn'))}</span>
            </button>
          </div>
        </article>
      `;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     Renderizado: Ficha Interactiva de Parábola
     ------------------------------------------------------------------------ */
  function renderDetail() {
    const p = getParableById(state.selectedId);
    if (!p) return;

    const isFav = state.favorites.includes(p.id);
    const isStudied = state.studied.includes(p.id);
    const gospelNames = t('gospels');
    const typeLabel = p.category === 'parable' ? t('typeParableBadge') : t('typeSymbolicBadge');
    const typeClass = p.category === 'parable' ? 'badge-type-parable' : 'badge-type-symbolic';

    // Topbar buttons
    const favBtn = document.getElementById('detailFavBtn');
    document.getElementById('detailFavIcon').textContent = isFav ? '♥' : '♡';
    favBtn.querySelector('[data-i18n]').textContent = isFav ? t('favoritedBtn') : t('favoriteBtn');

    const studiedBtn = document.getElementById('detailStudiedBtn');
    document.getElementById('detailStudiedIcon').textContent = isStudied ? '✓' : '○';
    studiedBtn.querySelector('[data-i18n]').textContent = isStudied ? t('studiedDoneBtn') : t('studiedBtn');

    // Marca de agua única detrás del contenido
    document.getElementById('detailWatermark').innerHTML = p.watermarkSvg;

    const chapterUrl = state.lang === 'es' ? p.scriptureLinks.chapterSpaUrl : p.scriptureLinks.chapterEngUrl;
    const prevP = PARABLES.find((x) => x.number === p.number - 1) || null;
    const nextP = PARABLES.find((x) => x.number === p.number + 1) || null;
    const savedNote = state.notes[p.id] || '';

    const contentHtml = `
      <header class="detail-header">
        <div class="badge-group">
          <span class="badge badge-gospel">${escapeHtml(gospelNames[p.gospel])} • #${p.number}</span>
          <span class="badge ${typeClass}">${escapeHtml(typeLabel)}</span>
        </div>
        <h1 class="detail-title">${escapeHtml(p.title[state.lang])}</h1>
        <p class="detail-reference">${escapeHtml(p.reference[state.lang])}</p>
      </header>

      <!-- B. Escrituras oficiales -->
      <section class="scripture-box" aria-labelledby="secScripturesHeading">
        <div class="scripture-box-header">
          <h2 class="scripture-box-title" id="secScripturesHeading">${escapeHtml(t('sectionScripturesTitle'))}</h2>
        </div>
        <p class="scripture-note">${escapeHtml(t('sectionScripturesNote'))}</p>
        <div class="scripture-buttons">
          <a href="${p.scriptureLinks.spaUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
            📖 ${escapeHtml(t('btnReadPassageSpa'))}
          </a>
          <a href="${p.scriptureLinks.engUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
            📖 ${escapeHtml(t('btnReadPassageEng'))}
          </a>
          <a href="${chapterUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
            ↗ ${escapeHtml(t('btnOpenChapter'))}
          </a>
        </div>
      </section>

      <!-- C. Enseñanza central -->
      <section class="study-section">
        <h2 class="study-section-title"><span class="study-section-letter">C</span> ${escapeHtml(t('secC'))}</h2>
        <p class="study-prose">${escapeHtml(p.centralTeaching[state.lang])}</p>
      </section>

      <!-- D. Contexto histórico y cultural -->
      <section class="study-section">
        <h2 class="study-section-title"><span class="study-section-letter">D</span> ${escapeHtml(t('secD'))}</h2>
        <p class="study-prose">${escapeHtml(p.historicalContext[state.lang])}</p>
      </section>

      <!-- E. Datos curiosos -->
      <section class="study-section">
        <h2 class="study-section-title"><span class="study-section-letter">E</span> ${escapeHtml(t('secE'))}</h2>
        <ul class="facts-list">
          ${p.curiousFacts[state.lang].map((fact) => `<li>${escapeHtml(fact)}</li>`).join('')}
        </ul>
      </section>

      <!-- F. Referencias cruzadas -->
      <section class="study-section">
        <h2 class="study-section-title"><span class="study-section-letter">F</span> ${escapeHtml(t('secF'))}</h2>
        <div class="cross-refs-grid">
          ${p.crossReferences
            .map((cr) => {
              const crUrl = state.lang === 'es' ? cr.spaUrl : cr.engUrl;
              return `
              <div class="cross-ref-card">
                <div class="cross-ref-vol">${escapeHtml(cr.volume[state.lang])}</div>
                <a href="${crUrl}" target="_blank" rel="noopener noreferrer" class="cross-ref-link">
                  ${escapeHtml(cr.reference[state.lang])} ↗
                </a>
                <p class="cross-ref-desc">${escapeHtml(cr.explanation[state.lang])}</p>
              </div>
            `;
            })
            .join('')}
        </div>
      </section>

      <!-- G. Análisis doctrinal SUD -->
      <section class="study-section">
        <h2 class="study-section-title"><span class="study-section-letter">G</span> ${escapeHtml(t('secG'))}</h2>
        <p class="study-prose">${escapeHtml(p.ldsDoctrine[state.lang])}</p>
      </section>

      <!-- H. Preguntas para reflexionar -->
      <section class="study-section">
        <h2 class="study-section-title"><span class="study-section-letter">H</span> ${escapeHtml(t('secH'))}</h2>
        <ol class="questions-list">
          ${p.reflectionQuestions[state.lang].map((q) => `<li>${escapeHtml(q)}</li>`).join('')}
        </ol>
      </section>

      <!-- I. Aplicación personal -->
      <section class="study-section">
        <h2 class="study-section-title"><span class="study-section-letter">I</span> ${escapeHtml(t('secI'))}</h2>
        <div class="application-callout">
          <p class="study-prose" style="margin:0;">${escapeHtml(p.personalApplication[state.lang])}</p>
        </div>
      </section>

      <!-- Notas personales -->
      <section class="study-section">
        <h2 class="study-section-title"><span class="study-section-letter">✎</span> ${escapeHtml(t('secNotes'))}</h2>
        <textarea id="parableNotesInput" class="notes-textarea" placeholder="${escapeHtml(
          t('notesPlaceholder')
        )}" aria-label="${escapeHtml(t('secNotes'))}">${escapeHtml(savedNote)}</textarea>
        <div class="notes-status" id="notesSavedStatus">${savedNote ? escapeHtml(t('notesSaved')) : ''}</div>
      </section>

      <!-- Fuentes oficiales -->
      <section class="study-section" style="border-bottom:none; padding-bottom:0;">
        <h2 class="study-section-title" style="font-size:1.25rem;">${escapeHtml(t('secSources'))}</h2>
        <ul class="sources-list">
          ${p.sources[state.lang].map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
        </ul>
      </section>

      <!-- Navegación Anterior / Siguiente -->
      <nav class="detail-prev-next" aria-label="Navegación entre parábolas">
        <button type="button" class="prev-next-btn prev" id="prevParableBtn" ${!prevP ? 'disabled' : ''} data-nav-id="${
      prevP ? prevP.id : ''
    }">
          <span class="prev-next-label">← ${escapeHtml(t('prevParable'))}</span>
          <span class="prev-next-title">${prevP ? `${prevP.number}. ${escapeHtml(prevP.title[state.lang])}` : '—'}</span>
        </button>
        <button type="button" class="prev-next-btn next" id="nextParableBtn" ${!nextP ? 'disabled' : ''} data-nav-id="${
      nextP ? nextP.id : ''
    }">
          <span class="prev-next-label">${escapeHtml(t('nextParable'))} →</span>
          <span class="prev-next-title">${nextP ? `${nextP.number}. ${escapeHtml(nextP.title[state.lang])}` : '—'}</span>
        </button>
      </nav>
    `;

    document.getElementById('detailContent').innerHTML = contentHtml;

    const notesEl = document.getElementById('parableNotesInput');
    if (notesEl) {
      notesEl.addEventListener('input', (e) => {
        state.notes[p.id] = e.target.value;
        saveState();
        const statusEl = document.getElementById('notesSavedStatus');
        if (statusEl) statusEl.textContent = t('notesSaved');
      });
    }
  }

  /* ------------------------------------------------------------------------
     Modal: Índice General
     ------------------------------------------------------------------------ */
  function renderIndexModal() {
    const body = document.getElementById('indexModalBody');
    const gospelNames = t('gospels');
    const groups = ['mateo', 'marcos', 'lucas', 'juan'];

    body.innerHTML = groups
      .map((gKey) => {
        const items = PARABLES.filter((p) => p.gospel === gKey);
        return `
        <div class="index-gospel-group">
          <h3 class="index-gospel-heading">${escapeHtml(gospelNames[gKey])} (${items.length})</h3>
          <div class="index-items-grid">
            ${items
              .map((p) => {
                const isStudied = state.studied.includes(p.id);
                const isFav = state.favorites.includes(p.id);
                return `
                <button type="button" class="index-item-btn" data-index-open="${p.id}">
                  <span>
                    <strong>${p.number}. ${escapeHtml(p.title[state.lang])}</strong><br/>
                    <small style="color:var(--brown-soft);">${escapeHtml(p.reference[state.lang])}</small>
                  </span>
                  <span>${isFav ? '♥ ' : ''}${isStudied ? '✓' : ''}</span>
                </button>
              `;
              })
              .join('')}
          </div>
        </div>
      `;
      })
      .join('');
  }

  function openIndexModal() {
    renderIndexModal();
    document.getElementById('indexModal').classList.remove('hidden');
  }

  function closeIndexModal() {
    document.getElementById('indexModal').classList.add('hidden');
  }

  /* ------------------------------------------------------------------------
     Renderizado maestro
     ------------------------------------------------------------------------ */
  function renderAll() {
    applyStaticTranslations();
    renderViewsVisibility();
    if (state.view === 'home') {
      renderHome();
    } else if (state.view === 'library') {
      renderLibrary();
    } else if (state.view === 'detail') {
      renderDetail();
    }
    if (!document.getElementById('indexModal').classList.contains('hidden')) {
      renderIndexModal();
    }
  }

  /* ------------------------------------------------------------------------
     Eventos
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Navegación principal
    document.getElementById('brandHomeBtn').addEventListener('click', () => navigateTo('home'));
    document.getElementById('navHomeBtn').addEventListener('click', () => navigateTo('home'));
    document.getElementById('navLibraryBtn').addEventListener('click', () =>
      navigateTo('library', { favOnly: false })
    );
    document.getElementById('navFavoritesBtn').addEventListener('click', () =>
      navigateTo('library', { favOnly: true, gospel: 'all' })
    );
    document.getElementById('navIndexBtn').addEventListener('click', openIndexModal);

    // Idioma
    document.getElementById('langEsBtn').addEventListener('click', () => setLanguage('es'));
    document.getElementById('langEnBtn').addEventListener('click', () => setLanguage('en'));

    // Botones de Inicio
    document.getElementById('heroExploreBtn').addEventListener('click', () =>
      navigateTo('library', { favOnly: false, gospel: 'all' })
    );
    document.getElementById('heroIndexBtn').addEventListener('click', openIndexModal);
    document.getElementById('homeFavoritesShortcut').addEventListener('click', () =>
      navigateTo('library', { favOnly: true, gospel: 'all' })
    );

    // Buscador Inicio
    const homeSearch = document.getElementById('homeSearchInput');
    homeSearch.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      document.getElementById('homeSearchClear').classList.toggle('hidden', !state.searchQuery);
    });
    homeSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        navigateTo('library', { favOnly: false, gospel: 'all' });
      }
    });
    document.getElementById('homeSearchClear').addEventListener('click', () => {
      state.searchQuery = '';
      renderHome();
    });

    // Delegación de clics en Inicio (Evangelios, Recientes, Favoritas)
    document.getElementById('homeView').addEventListener('click', (e) => {
      const gospelBtn = e.target.closest('[data-open-gospel]');
      if (gospelBtn) {
        navigateTo('library', { gospel: gospelBtn.getAttribute('data-open-gospel'), favOnly: false });
        return;
      }
      const openBtn = e.target.closest('[data-open-parable]');
      if (openBtn) {
        openParable(openBtn.getAttribute('data-open-parable'));
      }
    });

    // Controles de Biblioteca
    const libSearch = document.getElementById('librarySearchInput');
    libSearch.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderLibrary();
    });
    document.getElementById('librarySearchClear').addEventListener('click', () => {
      state.searchQuery = '';
      renderLibrary();
    });
    document.getElementById('categoryFilterSelect').addEventListener('change', (e) => {
      state.categoryFilter = e.target.value;
      renderLibrary();
    });
    document.getElementById('sortSelect').addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderLibrary();
    });

    document.getElementById('gospelFilterChips').addEventListener('click', (e) => {
      const gBtn = e.target.closest('[data-gospel]');
      if (gBtn) {
        state.gospelFilter = gBtn.getAttribute('data-gospel');
        renderLibrary();
        return;
      }
      if (e.target.closest('#favOnlyChip')) {
        state.favOnly = !state.favOnly;
        renderLibrary();
      }
    });

    // Delegación en tarjetas de Biblioteca
    const parablesGrid = document.getElementById('parablesGrid');
    parablesGrid.addEventListener('click', (e) => {
      const favBtn = e.target.closest('[data-toggle-fav]');
      if (favBtn) {
        e.stopPropagation();
        toggleFavorite(favBtn.getAttribute('data-toggle-fav'));
        return;
      }
      const studiedBtn = e.target.closest('[data-toggle-studied]');
      if (studiedBtn) {
        e.stopPropagation();
        toggleStudied(studiedBtn.getAttribute('data-toggle-studied'));
        return;
      }
      const card = e.target.closest('[data-open-parable]');
      if (card) {
        openParable(card.getAttribute('data-open-parable'));
      }
    });

    parablesGrid.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const card = e.target.closest('[data-open-parable]');
        if (card && e.target === card) {
          e.preventDefault();
          openParable(card.getAttribute('data-open-parable'));
        }
      }
    });

    // Controles de Ficha (Detail View)
    document.getElementById('backToLibraryBtn').addEventListener('click', () => navigateTo('library'));
    document.getElementById('detailFavBtn').addEventListener('click', () => {
      if (state.selectedId) toggleFavorite(state.selectedId);
    });
    document.getElementById('detailStudiedBtn').addEventListener('click', () => {
      if (state.selectedId) toggleStudied(state.selectedId);
    });
    document.getElementById('detailReadingModeBtn').addEventListener('click', () => toggleReadingMode());
    document.getElementById('exitReadingModeBtn').addEventListener('click', () => toggleReadingMode(false));
    document.getElementById('detailShareBtn').addEventListener('click', shareCurrentParable);

    document.getElementById('detailContent').addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav-id]');
      if (navBtn && !navBtn.disabled) {
        const targetId = navBtn.getAttribute('data-nav-id');
        if (targetId) openParable(targetId);
      }
    });

    // Modal Índice General
    document.getElementById('closeIndexModalBtn').addEventListener('click', closeIndexModal);
    document.getElementById('indexModal').addEventListener('click', (e) => {
      if (e.target.id === 'indexModal') closeIndexModal();
      const itemBtn = e.target.closest('[data-index-open]');
      if (itemBtn) {
        closeIndexModal();
        openParable(itemBtn.getAttribute('data-index-open'));
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!document.getElementById('indexModal').classList.contains('hidden')) {
          closeIndexModal();
        } else if (state.readingMode) {
          toggleReadingMode(false);
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     Inicialización
     ------------------------------------------------------------------------ */
  function init() {
    loadState();
    document.documentElement.lang = state.lang;
    bindEvents();
    renderAll();

    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
