(function () {
  'use strict';

  var root = document.getElementById('toysRoot');
  var manifestEl = document.getElementById('toysManifest');
  if (!root || !manifestEl) return;

  var items = [];
  try {
    items = JSON.parse(manifestEl.textContent || '[]');
  } catch (e) {
    return;
  }

  var itemsById = Object.create(null);
  items.forEach(function (item) { itemsById[item.id] = item; });

  /* Preload specimen images quietly so index hover has zero lag */
  var preloaded = Object.create(null);
  function warmImage(src) {
    if (!src || preloaded[src]) return;
    preloaded[src] = true;
    var im = new Image();
    im.decoding = 'async';
    im.src = src;
  }

  /* DOM handles */
  var tabBtns = Array.prototype.slice.call(root.querySelectorAll('.tg-tab'));
  var viewBtns = Array.prototype.slice.call(root.querySelectorAll('.tg-view-btn'));
  var editorialWorks = Array.prototype.slice.call(root.querySelectorAll('.tg-editorial-view .tg-work'));
  var chapters = Array.prototype.slice.call(root.querySelectorAll('.tg-editorial-view .tg-chapter'));
  var leadSpread = root.querySelector('.tg-lead-spread');
  var idxList = document.getElementById('tgIndexList');
  var colophonCount = document.getElementById('tgColophonCount');

  /* Specimen panel handles */
  var spPlate = document.getElementById('tgSpecimenPlate');
  var spImg = document.getElementById('tgSpecimenImg');
  var spDate = document.getElementById('tgSpecimenDate');
  var spHost = document.getElementById('tgSpecimenHost');
  var spTitle = document.getElementById('tgSpecimenTitle');
  var spDesc = document.getElementById('tgSpecimenDesc');
  var spActions = document.getElementById('tgSpecimenActions');

  /* Lightbox handles */
  var lightbox = document.getElementById('tgLightbox');
  var lbImg = document.getElementById('tgLbImg');
  var lbTitle = document.getElementById('tgLbTitle');
  var lbSub = document.getElementById('tgLbSub');
  var lbDesc = document.getElementById('tgLbDesc');
  var lbLink = document.getElementById('tgLbLink');
  var lbClose = document.getElementById('tgLbClose');
  var lbPrev = document.getElementById('tgLbPrev');
  var lbNext = document.getElementById('tgLbNext');

  var state = {
    view: 'editorial',
    cat: 'all',
    selectedId: items[0] ? items[0].id : '',
    lbIndex: -1,
    lastFocus: null
  };

  function visibleItems() {
    if (state.cat === 'all') return items;
    return items.filter(function (it) { return it.cat === state.cat; });
  }

  /* ---------- Build Archival Index Rows ---------- */
  function buildActionsFragment(item, compact) {
    var frag = document.createDocumentFragment();
    if (item.url) {
      var primary = document.createElement('a');
      primary.className = compact ? 'tg-text-link tg-text-link-main' : 'tg-btn-primary';
      primary.href = item.url;
      if (item.external) {
        primary.target = '_blank';
        primary.rel = 'noopener';
      }
      primary.textContent = (item.cta || '打开') + (item.external ? ' ↗' : ' →');
      frag.appendChild(primary);
    } else {
      var zoomTrigger = document.createElement('button');
      zoomTrigger.type = 'button';
      zoomTrigger.className = 'tg-btn-ghost';
      zoomTrigger.textContent = '放大界面';
      zoomTrigger.addEventListener('click', function () {
        openLightboxById(item.id);
      });
      frag.appendChild(zoomTrigger);
    }

    if (item.links && item.links.length) {
      var wrap = document.createElement('div');
      wrap.className = 'tg-links';
      item.links.forEach(function (lnk) {
        var a = document.createElement('a');
        a.className = 'tg-text-link';
        a.href = lnk.href;
        if (lnk.external) {
          a.target = '_blank';
          a.rel = 'noopener';
        }
        a.textContent = lnk.label;
        wrap.appendChild(a);
      });
      frag.appendChild(wrap);
    }
    return frag;
  }

  function renderIndexList() {
    if (!idxList) return;
    idxList.innerHTML = '';
    var list = visibleItems();
    if (!list.some(function (it) { return it.id === state.selectedId; }) && list[0]) {
      state.selectedId = list[0].id;
    }

    list.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'tg-idx-item' + (item.id === state.selectedId ? ' is-selected' : '');
      li.setAttribute('data-id', item.id);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tg-idx-row';
      btn.setAttribute('aria-expanded', 'false');

      var d = document.createElement('span');
      d.className = 'tg-idx-date';
      d.textContent = item.date;

      var n = document.createElement('span');
      n.className = 'tg-idx-name';
      n.textContent = item.title;

      var b = document.createElement('span');
      b.className = 'tg-idx-brief';
      b.textContent = item.brief;

      var arr = document.createElement('span');
      arr.className = 'tg-idx-arrow';
      if (item.live) {
        var pin = document.createElement('i');
        pin.className = 'tg-live-pin';
        pin.setAttribute('aria-hidden', 'true');
        arr.appendChild(pin);
      }
      arr.appendChild(document.createTextNode(item.url ? (item.external ? '↗' : '→') : '待定'));

      btn.appendChild(d);
      btn.appendChild(n);
      btn.appendChild(b);
      btn.appendChild(arr);

      /* Mobile expandable drawer */
      var drawer = document.createElement('div');
      drawer.className = 'tg-idx-drawer';

      var plate = document.createElement('div');
      plate.className = 'tg-plate tg-plate-16x10' + (item.center ? ' tg-plate-cover-center' : '');
      var img = document.createElement('img');
      img.src = item.img;
      img.alt = item.title + ' 界面截图';
      img.loading = 'lazy';
      img.decoding = 'async';
      plate.appendChild(img);

      var desc = document.createElement('p');
      desc.className = 'tg-work-desc';
      desc.textContent = item.desc;

      var actions = document.createElement('div');
      actions.className = 'tg-actions';
      actions.appendChild(buildActionsFragment(item, false));

      drawer.appendChild(plate);
      drawer.appendChild(desc);
      drawer.appendChild(actions);

      btn.addEventListener('mouseenter', function () {
        if (window.innerWidth >= 960) selectSpecimen(item.id);
      });
      btn.addEventListener('focus', function () {
        if (window.innerWidth >= 960) selectSpecimen(item.id);
      });
      btn.addEventListener('click', function () {
        if (window.innerWidth < 960) {
          var willOpen = !li.classList.contains('is-open');
          Array.prototype.forEach.call(idxList.children, function (el) {
            el.classList.remove('is-open');
            var bEl = el.querySelector('.tg-idx-row');
            if (bEl) bEl.setAttribute('aria-expanded', 'false');
          });
          li.classList.toggle('is-open', willOpen);
          btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
          selectSpecimen(item.id);
        } else {
          selectSpecimen(item.id);
        }
      });

      li.appendChild(btn);
      li.appendChild(drawer);
      idxList.appendChild(li);
    });

    if (state.selectedId) {
      updateSpecimenPanel(itemsById[state.selectedId], false);
    }
  }

  function selectSpecimen(id) {
    if (!itemsById[id]) return;
    var changed = state.selectedId !== id;
    state.selectedId = id;
    Array.prototype.forEach.call(idxList.children, function (el) {
      el.classList.toggle('is-selected', el.getAttribute('data-id') === id);
    });
    if (changed) updateSpecimenPanel(itemsById[id], true);
  }

  var fadeTimer = null;
  function updateSpecimenPanel(item, animate) {
    if (!item || !spImg) return;
    clearTimeout(fadeTimer);
    if (animate && spPlate) {
      spPlate.classList.add('is-fading');
      fadeTimer = setTimeout(function () {
        applySpecimenData(item);
        spPlate.classList.remove('is-fading');
      }, 90);
    } else {
      applySpecimenData(item);
    }
  }

  function applySpecimenData(item) {
    spImg.src = item.img;
    spImg.alt = item.title + ' 界面截图';
    spImg.style.objectPosition = item.center ? 'center center' : 'center top';
    spDate.textContent = item.date;
    spHost.innerHTML = '';
    if (item.live) {
      var pin = document.createElement('i');
      pin.className = 'tg-live-pin';
      pin.setAttribute('aria-hidden', 'true');
      spHost.appendChild(pin);
    }
    spHost.appendChild(document.createTextNode(item.host));
    spHost.className = item.url ? 'tg-host' : 'tg-status-soon';

    spTitle.textContent = item.title;
    spDesc.textContent = item.desc;
    spActions.innerHTML = '';
    spActions.appendChild(buildActionsFragment(item, false));
  }

  /* ---------- Filtering & View Switching ---------- */
  function applyCategory(cat) {
    state.cat = cat;
    tabBtns.forEach(function (btn) {
      var active = btn.getAttribute('data-cat') === cat;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    /* Editorial view visibility */
    if (leadSpread) {
      var leadCat = leadSpread.getAttribute('data-cat');
      leadSpread.classList.toggle('is-hidden', cat !== 'all' && leadCat !== cat);
    }

    chapters.forEach(function (ch) {
      var chCat = ch.getAttribute('data-cat');
      ch.classList.toggle('is-hidden', cat !== 'all' && chCat !== cat);
    });

    editorialWorks.forEach(function (w) {
      var wCat = w.getAttribute('data-cat');
      w.classList.toggle('is-hidden', cat !== 'all' && wCat !== cat);
    });

    var shown = visibleItems().length;
    if (colophonCount) {
      colophonCount.textContent = shown + ' / ' + items.length + ' 件作品';
    }

    renderIndexList();
    syncHash();
  }

  function applyView(view) {
    state.view = view === 'index' ? 'index' : 'editorial';
    root.setAttribute('data-view', state.view);
    viewBtns.forEach(function (btn) {
      var active = btn.getAttribute('data-view') === state.view;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (state.view === 'index') {
      items.forEach(function (it) { warmImage(it.img); });
    }
    syncHash();
  }

  function syncHash() {
    try {
      var parts = [];
      if (state.view === 'index') parts.push('view=index');
      if (state.cat !== 'all') parts.push('cat=' + state.cat);
      var target = parts.length ? '#' + parts.join('&') : location.pathname + location.search;
      history.replaceState(null, '', target);
    } catch (e) {}
  }

  function hydrateFromHash() {
    var raw = (location.hash || '').replace(/^#/, '');
    if (!raw) return;
    if (raw === 'index') {
      state.view = 'index';
      return;
    }
    raw.split('&').forEach(function (pair) {
      var kv = pair.split('=');
      if (kv[0] === 'view' && (kv[1] === 'editorial' || kv[1] === 'index')) state.view = kv[1];
      if (kv[0] === 'cat' && ['all', 'ai', 'tool', 'craft'].indexOf(kv[1]) >= 0) state.cat = kv[1];
    });
  }

  /* ---------- Lightbox ---------- */
  function openLightboxById(id) {
    var list = visibleItems();
    var idx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) { idx = i; break; }
    }
    if (idx < 0) return;
    state.lastFocus = document.activeElement;
    state.lbIndex = idx;
    renderLightbox();
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (lbClose) lbClose.focus();
  }

  function renderLightbox() {
    var list = visibleItems();
    var item = list[state.lbIndex];
    if (!item) return;
    lbImg.src = item.img;
    lbImg.alt = item.title + ' 界面截图';
    lbTitle.textContent = item.title;
    lbSub.textContent = (state.lbIndex + 1) + ' / ' + list.length + ' · ' + item.host;
    lbDesc.textContent = item.brief;
    if (item.url) {
      lbLink.href = item.url;
      lbLink.textContent = (item.cta || '打开') + (item.external ? ' ↗' : ' →');
      lbLink.style.display = '';
      if (item.external) {
        lbLink.target = '_blank';
        lbLink.rel = 'noopener';
      } else {
        lbLink.removeAttribute('target');
        lbLink.removeAttribute('rel');
      }
    } else {
      lbLink.style.display = 'none';
    }
  }

  function stepLightbox(delta) {
    var list = visibleItems();
    if (!list.length) return;
    state.lbIndex = (state.lbIndex + delta + list.length) % list.length;
    renderLightbox();
  }

  function closeLightbox() {
    if (!lightbox.classList.contains('is-open')) return;
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (state.lastFocus && typeof state.lastFocus.focus === 'function') {
      state.lastFocus.focus();
    }
  }

  /* ---------- Wire Event Listeners ---------- */
  tabBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyCategory(btn.getAttribute('data-cat'));
    });
  });

  viewBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyView(btn.getAttribute('data-view'));
    });
  });

  root.querySelectorAll('[data-zoom-id]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openLightboxById(btn.getAttribute('data-zoom-id'));
    });
  });

  if (spPlate) {
    spPlate.addEventListener('click', function () {
      if (state.selectedId) openLightboxById(state.selectedId);
    });
  }

  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lbPrev) lbPrev.addEventListener('click', function () { stepLightbox(-1); });
  if (lbNext) lbNext.addEventListener('click', function () { stepLightbox(1); });
  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;

    if (lightbox && lightbox.classList.contains('is-open')) {
      if (e.key === 'Escape') { closeLightbox(); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { stepLightbox(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { stepLightbox(1); e.preventDefault(); }
      return;
    }

    if (e.key === 'i' || e.key === 'I') {
      applyView('index');
      return;
    }
    if (e.key === 'g' || e.key === 'G') {
      applyView('editorial');
      return;
    }

    if (state.view === 'index' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      var list = visibleItems();
      if (!list.length) return;
      var cur = 0;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === state.selectedId) { cur = i; break; }
      }
      var next = e.key === 'ArrowDown'
        ? (cur + 1) % list.length
        : (cur - 1 + list.length) % list.length;
      selectSpecimen(list[next].id);
      var row = idxList.querySelector('[data-id="' + list[next].id + '"] .tg-idx-row');
      if (row) row.focus();
      e.preventDefault();
    }
  });

  window.addEventListener('hashchange', function () {
    state.view = 'editorial';
    state.cat = 'all';
    hydrateFromHash();
    applyCategory(state.cat);
    applyView(state.view);
  });

  hydrateFromHash();
  applyCategory(state.cat);
  applyView(state.view);
})();
