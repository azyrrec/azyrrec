/* ==========================================================================
   Portfolio – main.js

   1. Settings
   2. Loading screen (a grid of 0s and 1s)
   3. Header, navigation and section numbers
   4. Copy email, footer year
   5. Optical alignment of the section numbers
   6. Crosshair cursor
   ========================================================================== */

(() => {
  'use strict';

  /* 1. Settings
     ====================================================================== */
  const LOADER_MS = 2000;           // length of the loading screen
  const LOADER_MS_REDUCED = 1200;   // used when the visitor prefers reduced motion

  // The full loading screen plays once per browser session, and can be skipped
  const INTRO_KEY = 'intro-seen';   // kept in sessionStorage: a new tab or window plays it again
  const SKIP_GRACE_MS = 350;        // key presses and taps in the first moments are ignored

  // Loading screen: a grid of 0s and 1s
  const GRID_FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Roboto Mono", "DejaVu Sans Mono", "Courier New", monospace';
  const GRID_PITCH_X = 2.1;         // distance between digit centres across, in font sizes
  const GRID_PITCH_Y = 2.6;         // distance between digit centres down, in font sizes
  const ALPHA_ZERO = 0.3;           // brightness of a 0
  const ALPHA_ONE = 0.85;           // brightness of a 1
  const FLIP_MS = 130;              // how long a single 0 <-> 1 change takes
  const FLIP_FIRST = 0.06;          // nothing changes before 6% of the loading time (the all-0s start)
  const FLIP_LAST = 0.80;           // ordinary cells have settled on 1 by 80%
  const FLIP_FINAL = 0.86;          // the very last cell turns to 1 at 86%, then the all-1s grid is held
  const BACKFLIP_SHARE = 0.2;       // share of cells that go 0 -> 1 -> 0 -> 1 on the way

  // Crosshair cursor (section 6): over any of these the plus turns into a ring
  const CROSSHAIR_TARGETS = 'a[href], button:not(:disabled), summary, [role="button"], [role="link"], label[for], select:not(:disabled)';

  const root = document.documentElement;
  const body = document.body;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;


  /* 2. Loading screen
     ====================================================================== */
  let loadingFinished = false;

  // Reveals the page and fades the loader away. Safe to call more than once.
  function finishLoading(loader) {
    if (loadingFinished) return;
    loadingFinished = true;

    body.classList.remove('is-loading');
    root.classList.add('is-loaded');

    if (!loader) return;
    rememberIntro();
    loader.classList.add('is-done');

    const remove = () => { if (loader.parentNode) loader.remove(); };
    loader.addEventListener('transitionend', (e) => {
      if (e.target === loader && e.propertyName === 'opacity') remove();
    });
    setTimeout(remove, 1200); // fallback if transitionend never fires
  }

  // The full loading screen plays once per browser session. Opening the page
  // with ?intro on the end of the address (for example index.html?intro) plays it again.
  function introAlreadySeen() {
    if (new URLSearchParams(window.location.search).has('intro')) return false;
    try { return window.sessionStorage.getItem(INTRO_KEY) === '1'; } catch (err) { return false; }
  }

  function rememberIntro() {
    try { window.sessionStorage.setItem(INTRO_KEY, '1'); } catch (err) { /* storage blocked: it just plays every time */ }
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  // Lays the digits out on an evenly spaced grid that, together with its edge
  // padding, fills the whole canvas. The digits always keep their natural
  // proportions: only the gaps between them are adjusted so the grid fits exactly.
  function createGrid(width, height) {
    const shortSide = Math.min(width, height);
    const fontSize = clamp(shortSide / 38, 13, 22);
    const pad = clamp(shortSide * 0.05, 16, 48);

    const innerW = Math.max(width - pad * 2, fontSize * 3);
    const innerH = Math.max(height - pad * 2, fontSize * 3);
    const cols = Math.max(3, Math.round(innerW / (fontSize * GRID_PITCH_X)));
    const rows = Math.max(3, Math.round(innerH / (fontSize * GRID_PITCH_Y)));
    const pitchX = innerW / cols;
    const pitchY = innerH / rows;

    return {
      fontSize,
      cols,
      rows,
      count: cols * rows,
      xs: Array.from({ length: cols }, (_, c) => pad + (c + 0.5) * pitchX),
      ys: Array.from({ length: rows }, (_, r) => pad + (r + 0.5) * pitchY)
    };
  }

  // Gives every cell a list of moments (as fractions of the loading time) at
  // which it flips. Every cell starts as 0, so after one flip it shows 1, after
  // two it shows 0 again, after three 1 again. Every cell ends on an odd
  // number of flips, so the final grid is all 1s.
  function createSchedule(grid, instant) {
    const { cols, rows, count } = grid;
    const times = new Array(count);

    // Reduced motion: no flicker, the whole grid simply switches from 0 to 1 once.
    if (instant) {
      for (let i = 0; i < count; i++) times[i] = [0.5];
      return times;
    }

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = (i / cols) | 0;
      // 0 at the top-left corner, 1 at the bottom-right: a loose diagonal sweep
      const sweep = (col / Math.max(cols - 1, 1) + row / Math.max(rows - 1, 1)) / 2;
      const spread = 0.7 * Math.random() + 0.3 * sweep;

      if (Math.random() < BACKFLIP_SHARE) {
        const on = FLIP_FIRST + Math.random() * 0.45;                         // turns to 1 early,
        const off = on + 0.08 + Math.random() * 0.1;                          // drops back to 0,
        const again = Math.min(off + 0.08 + Math.random() * 0.12, FLIP_LAST); // and ends on 1
        times[i] = [on, off, again];
      } else {
        times[i] = [FLIP_FIRST + (FLIP_LAST - FLIP_FIRST) * spread];
      }
    }

    // Two anchor cells guarantee that no frame between the start and the end is
    // all 0s or all 1s: one cell turns to 1 right at the start and never
    // changes back, and one cell stays 0 until the very last moment.
    const early = (Math.random() * count) | 0;
    const late = (early + 1 + ((Math.random() * (count - 1)) | 0)) % count;
    times[early] = [FLIP_FIRST + 0.01];
    times[late] = [FLIP_FINAL];

    return times;
  }

  function initLoader() {
    const loader = document.getElementById('loader');
    if (!loader) { finishLoading(null); return; }

    // Already seen in this browser session: no loading screen at all
    if (introAlreadySeen()) {
      loader.remove();
      finishLoading(null);
      return;
    }

    const canvas = loader.querySelector('.loader__canvas');
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;

    const duration = reducedMotion ? LOADER_MS_REDUCED : LOADER_MS;
    const flipLength = reducedMotion ? 0 : FLIP_MS / duration; // as a fraction of the loading time
    const showGrid = Boolean(ctx);
    const gridInk = getComputedStyle(root).getPropertyValue('--text').trim() || '#ffffff';

    let width = 0;
    let height = 0;
    let grid = null;
    let schedule = null;
    let startTime = null;
    let rafId = 0;
    let observer = null;

    // The skip prompt: plain text in the last row of the grid. The digits behind it
    // are left out (see draw), so it sits in the grid like part of the matrix.
    const touchOnly = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const hint = document.createElement('p');
    hint.className = 'loader__hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = touchOnly ? 'tap anywhere to skip' : 'press any key to skip';
    loader.appendChild(hint);
    let hole = null;   // the stretch of the last row that the prompt occupies

    function placeHint() {
      const c = canvas.getBoundingClientRect();
      const l = loader.getBoundingClientRect();
      const row = grid.rows - 1;
      hint.style.left = (c.left - l.left + width / 2) + 'px';
      hint.style.top = (c.top - l.top + grid.ys[row]) + 'px';
      hint.style.bottom = 'auto';
      hint.style.transform = 'translate(-50%, -50%)';
      const half = hint.offsetWidth / 2 + grid.fontSize * 1.5;
      hole = { row, left: width / 2 - half, right: width / 2 + half };
    }

    // Lock scrolling while loading. Done here (not in the HTML) so the page
    // can never stay locked if this script fails to load.
    body.classList.add('is-loading');

    // Re-fits the grid whenever the screen size changes (rotation, resizing,
    // browser toolbars). The bitmap is scaled by one factor on both axes, so
    // the digits can never be stretched.
    function resize() {
      if (!showGrid) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;

      // Sharp on high-density screens, but capped so a very large screen never
      // has to paint an enormous bitmap (about 8 million pixels at most).
      const maxScale = Math.min(w > 900 ? 2 : 3, Math.sqrt(8e6 / (w * h)));
      const scale = Math.max(1, Math.min(window.devicePixelRatio || 1, maxScale));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const exact = canvas.width / w;
      ctx.setTransform(exact, 0, 0, exact, 0, 0);

      width = w;
      height = h;

      const next = createGrid(w, h);
      const changed = !grid || next.cols !== grid.cols || next.rows !== grid.rows;
      grid = next;
      if (changed) schedule = createSchedule(grid, reducedMotion);
      placeHint();
    }

    // progress: 0 (start) to 1 (end) of the loading time
    function draw(progress) {
      ctx.clearRect(0, 0, width, height);
      ctx.font = grid.fontSize + 'px ' + GRID_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = gridInk;

      const { cols, xs, ys, count } = grid;
      const zeros = [];
      const ones = [];
      const changing = []; // cells in the middle of a change: [index, newValue, how far along]

      for (let i = 0; i < count; i++) {
        if (hole && ((i / cols) | 0) === hole.row) {
          const x = xs[i % cols];
          if (x > hole.left && x < hole.right) continue;   // under the skip prompt
        }

        const list = schedule[i];
        let flips = 0;
        while (flips < list.length && list[flips] <= progress) flips++;

        const value = flips & 1;
        if (flips > 0 && flipLength > 0) {
          const along = (progress - list[flips - 1]) / flipLength;
          if (along < 1) {
            changing.push([i, value, along * along * (3 - 2 * along)]);
            continue;
          }
        }
        (value ? ones : zeros).push(i);
      }

      const put = (digit, i) => ctx.fillText(digit, xs[i % cols], ys[(i / cols) | 0]);

      ctx.globalAlpha = ALPHA_ZERO;
      for (let k = 0; k < zeros.length; k++) put('0', zeros[k]);

      ctx.globalAlpha = ALPHA_ONE;
      for (let k = 0; k < ones.length; k++) put('1', ones[k]);

      // Quick, soft cross-fade between the old and the new digit
      for (let k = 0; k < changing.length; k++) {
        const [i, value, t] = changing[k];
        const from = value ? ALPHA_ZERO : ALPHA_ONE;
        const to = value ? ALPHA_ONE : ALPHA_ZERO;
        ctx.globalAlpha = from * (1 - t);
        put(value ? '0' : '1', i);
        ctx.globalAlpha = to * t;
        put(value ? '1' : '0', i);
      }

      ctx.globalAlpha = 1;
    }

    function complete() {
      cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('keydown', onKey);
      finishLoading(loader);
    }

    // Skipping: any key, or a click or tap anywhere. The loading screen then fades
    // away a little faster than it normally does.
    const openedAt = performance.now();
    let skipped = false;

    function skip() {
      if (skipped || performance.now() - openedAt < SKIP_GRACE_MS) return;
      skipped = true;
      loader.classList.add('is-skipping');
      complete();
    }

    function onKey(e) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;     // browser shortcuts
      if (/^(Shift|Control|Alt|AltGraph|Meta|OS|CapsLock|Fn)$|^F\d+$/.test(e.key)) return;   // modifier and function keys
      if (e.key === 'Enter' || e.key === ' ') e.preventDefault();     // don't also press something under the loader
      skip();
    }

    function frame(now) {
      if (startTime === null) startTime = now;
      const progress = Math.min((now - startTime) / duration, 1);

      if (showGrid && grid) draw(progress);

      if (progress < 1) rafId = requestAnimationFrame(frame);
      else complete();
    }

    document.addEventListener('keydown', onKey);
    loader.addEventListener('click', skip);

    resize();
    window.addEventListener('resize', resize);
    if (showGrid && 'ResizeObserver' in window) {
      observer = new ResizeObserver(resize);
      observer.observe(canvas);
    }
    rafId = requestAnimationFrame(frame);

    // Safety net: never leave a visitor stuck on the loading screen
    setTimeout(complete, duration + 3000);
  }


  /* 3. Header and navigation
     ====================================================================== */
  function initNavigation() {
    const header = document.querySelector('.header');
    const toggle = document.querySelector('.nav-toggle');
    const nav = document.getElementById('site-nav');
    const links = Array.from(document.querySelectorAll('.nav__link'));
    if (!header || !toggle || !nav || !links.length) return;

    const sections = links
      .map((link) => document.querySelector(link.getAttribute('href')))
      .filter(Boolean);

    // Mobile menu
    const setMenu = (open) => {
      nav.classList.toggle('is-open', open);
      body.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };

    toggle.addEventListener('click', () => {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });

    nav.addEventListener('click', (e) => {
      if (e.target.closest('a')) setMenu(false);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        toggle.focus();
      }
    });

    const desktopQuery = window.matchMedia('(min-width: 47.5625rem)');
    const onBreakpoint = (e) => { if (e.matches) setMenu(false); };
    if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', onBreakpoint);
    else if (desktopQuery.addListener) desktopQuery.addListener(onBreakpoint);

    // Header border and highlight for the section currently in view
    const cue = document.querySelector('.scroll-cue__inner');
    const brand = document.querySelector('.brand');
    const heroTitle = document.querySelector('.hero__title');
    const hero = document.querySelector('.hero');
    let ticking = false;

    function update() {
      ticking = false;
      header.classList.toggle('is-scrolled', window.scrollY > 8);
      // Once the landing page has scrolled by, the header takes the section colours
      if (hero) header.classList.toggle('is-past-hero', hero.getBoundingClientRect().bottom <= header.offsetHeight);

      // The name in the header only appears once the big name has scrolled up out of sight
      if (brand && heroTitle) {
        const nameGone = heroTitle.getBoundingClientRect().bottom <= header.offsetHeight;
        brand.classList.toggle('is-hidden', !nameGone);
      }

      // "Scroll to see more" fades out smoothly over the first fifth of a screen of scrolling
      if (cue) {
        const fade = clamp(1 - window.scrollY / (window.innerHeight * 0.2), 0, 1);
        cue.style.opacity = fade < 1 ? String(fade) : '';
        cue.classList.toggle('is-gone', fade <= 0.02);
      }

      const probe = window.scrollY + window.innerHeight * 0.35;
      let current = sections[0];
      sections.forEach((section) => {
        if (section.getBoundingClientRect().top + window.scrollY <= probe) current = section;
      });

      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) current = sections[sections.length - 1];

      links.forEach((link) => {
        const active = link.getAttribute('href') === '#' + current.id;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }


  // Numbers the sections in binary, following the order of the navigation links:
  // Home is 0000 0000, About is 0000 0001, Work is 0000 0010, and so on. Add or remove
  // a section and the numbers follow. They appear above each section title and in the
  // phone menu. (index.html also holds the same text, as a fallback without JavaScript.)
  function toBits(n) {
    const bits = n.toString(2).padStart(8, '0');
    return bits.slice(0, 4) + ' ' + bits.slice(4);
  }

  function initSectionNumbers() {
    document.querySelectorAll('.nav__link').forEach((link, i) => {
      const bits = toBits(i);

      const item = link.closest('.nav__item');
      if (item) item.setAttribute('data-bits', bits);

      const section = document.querySelector(link.getAttribute('href'));
      const mark = section && section.querySelector('.section__mark');
      if (mark) mark.textContent = bits;
    });
  }


  // Dark theme switch. The choice is remembered for the next visit.
  function initTheme() {
    const button = document.getElementById('theme-toggle');
    if (!button) return;
    const meta = document.querySelector('meta[name="theme-color"]');

    const apply = (dark) => {
      if (dark) root.dataset.theme = 'dark';
      else delete root.dataset.theme;
      button.setAttribute('aria-checked', String(dark));
      if (meta) meta.content = dark ? '#e8822a' : '#485893';
    };

    apply(root.dataset.theme === 'dark');
    button.addEventListener('click', () => {
      const dark = root.dataset.theme !== 'dark';
      apply(dark);
      try { window.localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (err) { /* storage blocked */ }
    });
  }


  /* 4. Copy email, footer year
     ====================================================================== */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    // Fallback for older browsers
    return new Promise((resolve, reject) => {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      area.style.fontSize = '16px';              // stops iPhone Safari zooming in
      area.style.webkitUserSelect = 'text';      // text can't be selected by default on this site,
      area.style.userSelect = 'text';            // so this temporary field opts back in
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, text.length);    // iPhone Safari needs this as well
      const ok = document.execCommand('copy');
      area.remove();
      ok ? resolve() : reject(new Error('Copy failed'));
    });
  }

  function initCopyEmail() {
    const button = document.getElementById('copy-email');
    const link = document.getElementById('email-link');
    const status = document.getElementById('copy-status');
    if (!button || !link) return;

    const idleLabel = button.textContent;
    let timer = 0;

    const flash = (message) => {
      button.textContent = message;
      if (status) status.textContent = message;
      clearTimeout(timer);
      timer = setTimeout(() => {
        button.textContent = idleLabel;
        if (status) status.textContent = '';
      }, 1800);
    };

    button.addEventListener('click', () => {
      copyText(link.textContent.trim()).then(() => flash('Copied'), () => flash('Copy failed'));
    });
  }

  function setFooterYear() {
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
  }


  /* 5. Optical alignment of the section numbers
     ====================================================================== */
  // The big title and the small number above it start at the same left edge of their boxes, but a
  // letter does not start at the edge of its box: each one has a little space on its left (its
  // "side bearing"), different for every letter, font and size. So the number looked slightly out of
  // line with the title, and differently so for each heading. This measures where the ink of the
  // title's first letter and of the number's first digit really starts, and web.css shifts the
  // number by the difference, so both start at the same visible edge.
  function initLabelAlignment() {
    const heads = document.querySelectorAll('.section__head');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!heads.length || !ctx) return;

    // How far the ink of the first character starts from the left of its box, as a fraction of the font size
    function bearing(el) {
      const first = el.textContent.trim().charAt(0);
      if (!first) return 0;
      const cs = getComputedStyle(el);
      ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' 100px ' + cs.fontFamily;
      ctx.textAlign = 'left';
      const m = ctx.measureText(first);
      return typeof m.actualBoundingBoxLeft === 'number' ? -m.actualBoundingBoxLeft / 100 : 0;
    }

    function align() {
      heads.forEach((head) => {
        const title = head.querySelector('.section__title');
        const mark = head.querySelector('.section__mark');
        if (!title || !mark) return;
        head.style.setProperty('--title-bearing', bearing(title).toFixed(4));
        head.style.setProperty('--mark-bearing', bearing(mark).toFixed(4));
      });
    }

    align();
    // Measure again when the web fonts arrive: a different font has different side bearings
    if (document.fonts) {
      if (document.fonts.ready) document.fonts.ready.then(align);
      if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', align);
    }
    window.addEventListener('load', align);
  }


  /* 6. Crosshair cursor
     ====================================================================== */
  // On screens with a mouse or trackpad, the system cursor is replaced by a faint crosshair: a small plus
  // at the pointer, with four hairlines running from it to the edges of the window. Over links and buttons
  // the plus turns into a ring with a dot, and it tightens while the button is held down. The drawing lives
  // in web.css (.xhair, in index.html); this only moves it and tells it what is under the pointer.
  //   - Touch screens are left alone, and so is any browser that lacks what this needs: they keep their
  //     normal cursor (html.xhair-on, which hides the system cursor, is only added once a mouse moves).
  //   - If the mouse is unplugged or forced-colours mode is switched on, the system cursor comes back.
  function initCrosshair() {
    const layer = document.getElementById('xhair');
    if (!layer || !window.PointerEvent || !window.matchMedia) return;
    if (!(window.CSS && CSS.supports && CSS.supports('translate', '1px 1px'))) return;

    const mouseLike = window.matchMedia('(hover: hover) and (pointer: fine)');
    const forcedColors = window.matchMedia('(forced-colors: active)');   // high-contrast mode: the lines would not blend
    const usable = () => mouseLike.matches && !forcedColors.matches;

    let engaged = false;     // the system cursor is hidden
    let visible = false;
    let overLink = false;
    let down = false;        // the main button is held down over something clickable
    let lastTarget = null;
    let px = 0;              // pointer position in window coordinates
    let py = 0;
    let queued = false;

    function show(on) {
      if (on === visible) return;
      visible = on;
      layer.classList.toggle('is-visible', on);
    }

    function setLink(on) {
      if (on === overLink) return;
      overLink = on;
      layer.classList.toggle('is-link', on);
      if (!on) release();
    }

    // Is this something clickable? Only asked again when the element under the pointer changes.
    function look(target) {
      if (target === lastTarget) return;
      lastTarget = target;
      setLink(Boolean(target && target.closest && target.closest(CROSSHAIR_TARGETS)));
    }

    function onMove(e) {
      if (e.pointerType === 'touch') { show(false); return; }   // a finger on a touch laptop: no crosshair
      if (!usable()) return;

      if (!engaged) {
        engaged = true;
        root.classList.add('xhair-on');
      }

      px = e.clientX;
      py = e.clientY;
      // Whole device pixels keep the one-pixel lines sharp on every screen
      const dpr = window.devicePixelRatio || 1;
      layer.style.setProperty('--xhair-x', Math.round(px * dpr) / dpr + 'px');
      layer.style.setProperty('--xhair-y', Math.round(py * dpr) / dpr + 'px');

      if (down && !(e.buttons & 1)) release();   // the button was let go outside the window
      look(e.target);
      show(true);
    }

    function press(e) {
      if (e.pointerType === 'touch' || e.button !== 0 || !overLink) return;
      down = true;
      layer.classList.add('is-down');
    }

    function release() {
      if (!down) return;
      down = false;
      layer.classList.remove('is-down');
    }

    function onChange() {
      if (usable()) return;
      show(false);
      engaged = false;
      root.classList.remove('xhair-on');
    }

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', press, true);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    window.addEventListener('blur', release);

    // Out of the window: fade away; it comes back with the next movement
    root.addEventListener('mouseleave', () => { show(false); lastTarget = null; });

    // Scrolling moves the page under a pointer that stands still: look again
    window.addEventListener('scroll', () => {
      if (!visible || queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (visible) look(document.elementFromPoint(px, py));
      });
    }, { passive: true });

    [mouseLike, forcedColors].forEach((query) => {
      if (query.addEventListener) query.addEventListener('change', onChange);
      else if (query.addListener) query.addListener(onChange);
    });
  }


  /* Start
     ====================================================================== */
  // A fresh visit always starts on the first screen (unless the link points at a section)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!window.location.hash) window.scrollTo(0, 0);

  // Each step is isolated: if one fails, the others (and the loader) still run.
  [initTheme, initNavigation, initSectionNumbers, initLabelAlignment, initCopyEmail, setFooterYear, initCrosshair].forEach((step) => {
    try { step(); } catch (err) { console.error(err); }
  });

  try {
    initLoader();
  } catch (err) {
    console.error(err);
    finishLoading(document.getElementById('loader'));
  }
})();
