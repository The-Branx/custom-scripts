/* ============================================================
   ELEVIO GROUP — PRODUCT PAGE TEMPLATE
   Page-specific motion + delight. Reuses the shared engine in main.js
   (nav, cursor, magnetic, reveals, split-lines headings, CTA shader,
   subscribe). Owns its own entrance via a page-transition curtain, a
   product hero intro that animates the dashboard interior, the statement
   rail, the deliver rows, and the per-section data-viz drawings.
   ============================================================ */

(() => {
  const q  = (s, c = document) => c.querySelector(s);
  const qa = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---- draw helper: set a stroke up to be "drawn" by animating dashoffset ---- */
  function setDraw(el) {
    const len = el.getTotalLength ? el.getTotalLength() : 0;
    if (!len) return 0;
    gsap.set(el, { strokeDasharray: len, strokeDashoffset: len });
    return len;
  }

  /* ============================================================
     HERO INTRO — split title into word-masks; reveal as the curtain lifts;
     the dashboard interior animates in (KPIs, charts, bars, donut).
     ============================================================ */
  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    return words.map((w, i) => {
      const mask = document.createElement('span');
      mask.className = 'hl';
      // set the mask styles inline too — the .hl/.hl_in CSS isn't guaranteed to
      // be present (e.g. missing on the Webflow product template), and transforms
      // are silently ignored on display:inline elements, so the words wouldn't
      // move. Inline styles make the reveal work regardless of the stylesheet.
      mask.style.display = 'inline-block';
      mask.style.overflow = 'hidden';
      mask.style.verticalAlign = 'top';
      mask.style.paddingBottom = '0.12em';
      mask.style.marginBottom = '-0.12em';
      const inner = document.createElement('span');
      inner.className = 'hl_in';
      inner.style.display = 'inline-block';
      inner.style.willChange = 'transform';
      inner.textContent = w;
      mask.appendChild(inner);
      el.appendChild(mask);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      return inner;
    });
  }

  const heroTitle = q('[data-split-hero]');
  const visual  = q('.svc-hero_visual');
  const heroDash = q('.psight-dash');
  const eyebrow = q('.svc-hero_eyebrow');
  const sub     = q('.svc-hero_sub');
  const heroCta = q('.svc-hero_cta');
  let heroWords = [];

  let heroPrepped = false;
  function prepHero() {
    if (heroPrepped || !heroTitle) return;
    heroPrepped = true;
    heroWords = splitWords(heroTitle);
    if (reduced || !window.gsap) return;

    gsap.set(heroWords, { yPercent: 112 });
    gsap.set([eyebrow, sub, heroCta].filter(Boolean), { autoAlpha: 0, y: 22 });
    // the dashboard reveals on scroll-into-view (initHeroDashReveal), not on load
    if (heroDash) gsap.set(heroDash, {
      autoAlpha: 0, y: 96, scale: 0.93, rotateX: 9,
      transformPerspective: 1300, transformOrigin: 'center top'
    });
  }

  let fontsReady = false, pageRevealed = false, started = false;
  // Fires once — only when the page is revealed AND fonts have settled: builds
  // the scroll scenes and plays the hero intro once the curtain has lifted.
  function maybeStart() {
    if (started || !fontsReady || !pageRevealed) return;
    started = true;
    initScrollScenes();
    playIntroWhenUncovered();
  }

  // main.js reveals the page behind a curtain it injects (a body-level .pt) and
  // uncovers the hero LAST — so firing the intro on the reveal *signal* runs it
  // out of sight behind the curtain. Wait until that curtain is actually removed
  // from the DOM, so the entrance is fully seen. Pages that ship their own .pt
  // animate it via initPageTransition (no body-level curtain) → play at once.
  function playIntroWhenUncovered() {
    let fired = false;
    const go = () => { if (fired) return; fired = true; playHeroIntro(); };
    const curtain = document.querySelector('body > .pt');
    if (reduced || !window.gsap || !curtain) { go(); return; }
    const obs = new MutationObserver(() => {
      if (!document.body.contains(curtain)) { obs.disconnect(); go(); }
    });
    obs.observe(document.body, { childList: true });
    gsap.delayedCall(1.6, () => { obs.disconnect(); go(); });   // failsafe
  }

  function playHeroIntro() {
    if (reduced || !window.gsap) { return; }
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (eyebrow) tl.to(eyebrow, { autoAlpha: 1, y: 0, duration: 0.7 }, 0.15);
    tl.to(heroWords, { yPercent: 0, duration: 1.05, ease: 'power4.out', stagger: 0.06 }, 0.2)
      .to(sub, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.5)
      .to(heroCta, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.6);
  }

  /* ============================================================
     HERO DASHBOARD — reveals as it scrolls into view: rises, settles
     out of a slight 3D tilt, and fades up. A little moment of delight.
     ============================================================ */
  function initHeroDashReveal() {
    if (!heroDash || reduced || !window.gsap) return;   // left fully visible
    if (!window.ScrollTrigger) {
      gsap.set(heroDash, { autoAlpha: 1, y: 0, scale: 1, rotateX: 0 });
      return;
    }
    gsap.to(heroDash, {
      autoAlpha: 1, y: 0, scale: 1, rotateX: 0,
      duration: 1.25, ease: 'power3.out',
      scrollTrigger: { trigger: heroDash, start: 'top 86%', once: true }
    });
  }

  /* ============================================================
     PAGE TRANSITION — curtain lifts on entry, drops on internal nav
     (mirrors service.js so product pages enter the same way)
     ============================================================ */
  function initPageTransition() {
    const pt = q('.pt');
    const mark = pt ? q('.pt_mark', pt) : null;
    let done = false;

    function reveal() {
      if (done) return;
      done = true;
      prepHero();
      document.documentElement.classList.remove('is-loading');
      pageRevealed = true;
      if (!pt || reduced || !window.gsap) {
        if (pt) pt.style.display = 'none';
        maybeStart();
        return;
      }
      gsap.timeline({ onComplete: () => { pt.style.display = 'none'; } })
        .to(mark, { autoAlpha: 0, scale: 0.7, duration: 0.4, ease: 'power2.in' }, 0)
        .to(pt, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: 'power4.inOut' }, 0.1)
        .add(maybeStart, 0.5);
    }

    const kick = () => requestAnimationFrame(reveal);
    if (document.readyState === 'complete') kick();
    else window.addEventListener('load', kick, { once: true });
    setTimeout(reveal, 1800);   // failsafe

    if (!pt || reduced || !window.gsap) return;
    document.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || a.target === '_blank' || a.hasAttribute('download')) return;
      let url;
      try { url = new URL(a.href, location.href); } catch { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname) return;

      e.preventDefault();
      gsap.set(pt, { display: 'grid', clipPath: 'inset(100% 0% 0% 0%)' });
      gsap.set(mark, { autoAlpha: 0, scale: 0.7, rotation: -40 });
      gsap.timeline({ onComplete: () => { window.location.href = a.href; } })
        .to(pt, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power4.inOut' })
        .to(mark, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.45, ease: 'back.out(1.6)' }, 0.12);
    });
  }

  /* ============================================================
     STATEMENT — draw the gradient rail, send a glow travelling down
     (same as service.js)
     ============================================================ */
  function initStatement() {
    const section = q('.svc-statement');
    const rail = q('.svc-statement_rail');
    const glow = q('.svc-statement_rail-glow');
    if (!section || !rail || reduced || !window.gsap) return;

    gsap.from(rail, {
      scaleY: 0, transformOrigin: 'top', duration: 1.2, ease: 'power3.out',
      scrollTrigger: { trigger: section, start: 'top 82%', once: true }
    });
    gsap.fromTo(glow, { autoAlpha: 0 }, {
      autoAlpha: 1, duration: 0.5,
      scrollTrigger: { trigger: section, start: 'top 82%', once: true }
    });
    gsap.fromTo(glow, { y: 0 }, {
      y: () => rail.offsetHeight - 13, ease: 'none',
      scrollTrigger: { trigger: section, start: 'top 70%', end: 'bottom 65%', scrub: 0.6 }
    });
  }

  /* ============================================================
     DELIVER (robust insights) — staggered rows + markets visual reveal
     ============================================================ */
  function initDeliver() {
    const section = q('.deliver');
    const rows = qa('.deliver-row');
    if (!section || !rows.length || reduced || !window.gsap) return;

    gsap.from(rows, {
      y: 30, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: { trigger: section, start: 'top 72%', once: true }
    });

    // markets vector: draw the spokes, pop the country nodes, breathe the core
    const viz = q('.markets-viz');
    if (viz) {
      qa('.draw-line', viz).forEach(setDraw);
      gsap.set(qa('.pop-dot', viz), { scale: 0, transformOrigin: 'center' });
      const tl = gsap.timeline({ scrollTrigger: { trigger: viz, start: 'top 80%', once: true } });
      tl.to(qa('.draw-line', viz), { strokeDashoffset: 0, duration: 0.9, stagger: 0.05, ease: 'power2.out' }, 0)
        .to(qa('.pop-dot', viz), { scale: 1, duration: 0.5, stagger: 0.04, ease: 'back.out(2)' }, 0.3);
      gsap.fromTo(qa('.markets-core', viz), { scale: 0.6, transformOrigin: 'center' },
        { scale: 1, duration: 0.7, ease: 'back.out(1.7)',
          scrollTrigger: { trigger: viz, start: 'top 80%', once: true } });
    }
  }

  /* ============================================================
     DATA-VIZ — draw lines / pop shapes for sim cards + case cards on scroll;
     replay a tiny "reaction" on hover (delight)
     ============================================================ */
  function initViz() {
    qa('[data-viz]').forEach(card => {
      const svg = q('svg', card);
      if (!svg) return;
      const draws = qa('.draw-ring, .draw-line, .draw-curve', svg);
      const pops  = qa('.pop-seg, .pop-dot, .pop-node, .pop-bub, .pop-radar', svg);

      if (reduced || !window.gsap) return;

      draws.forEach(setDraw);
      gsap.set(pops, { scale: 0, autoAlpha: 0, transformOrigin: 'center' });

      const tl = gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 82%', once: true } });
      if (draws.length) tl.to(draws, { strokeDashoffset: 0, duration: 1, stagger: 0.12, ease: 'power2.out' }, 0);
      if (pops.length)  tl.to(pops,  { scale: 1, autoAlpha: 1, duration: 0.5, stagger: 0.08, ease: 'back.out(2)' }, draws.length ? 0.4 : 0);
    });
  }

  /* ============================================================
     MORE PRODUCTS — auto-inject the "in development" placeholder.
     When the More-products grid holds just ONE real product card, append the
     "✦ IN DEVELOPMENT / More on the way" card as the second cell. This card is
     intentionally NOT authored in Webflow — it is built here.
     ============================================================ */
  function initMoreGrid() {
    const grid = q('.more_grid');
    if (!grid) return;
    const cards = qa('.more-card', grid);        // real product cards already in the grid
    if (cards.length !== 1) return;              // only augment a single-item grid
    if (q('.more-card.is-soon', grid)) return;   // never double-inject

    const card = document.createElement('div');
    card.className = 'more-card is-soon';
    card.innerHTML =
      '<span class="more-card_body">' +
        '<span class="more-card_soon-mark">✦ IN DEVELOPMENT</span>' +
        '<h3 class="more-card_title more-card_soon-title">More on the way</h3>' +
        '<p class="more-card_desc">New products are taking shape in the Elevio lab. Watch this space.</p>' +
      '</span>';
    grid.appendChild(card);

    // match the neighbouring cards' scroll-reveal (main.js's [data-reveal] pass
    // has already run by now, so animate this injected one directly)
    if (window.gsap && window.ScrollTrigger && !reduced) {
      gsap.fromTo(card, { y: 32, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 1, ease: 'power3.out',
          scrollTrigger: { trigger: card, start: 'top 88%', once: true } });
    }
  }

  /* ---- scroll-triggered scenes ----
     Built once, and only after the reveal + fonts have settled, so the
     `once:true` triggers can't fire (and self-destruct) during the reveal's
     layout churn — which is what left the statement rail + glow stuck hidden. */
  let scenesInited = false;
  function initScrollScenes() {
    if (scenesInited) return;
    scenesInited = true;
    initHeroDashReveal();
    initStatement();
    initDeliver();
    initViz();
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }

  /* ---- reveal handshake ----
     The shared engine (main.js) owns the page reveal: it clears `is-loading`
     and fires `elevio:revealed` (setting window.__elevioRevealed) once the page
     is shown — via the homepage preloader, an authored .pt curtain, or its
     injected fallback curtain. We key the hero intro + scroll scenes off that
     signal so they fire reliably whether or not THIS page ships its own .pt. */
  function onRevealed() {
    prepHero();
    pageRevealed = true;
    maybeStart();
  }

  /* ---- boot ---- */
  function boot() {
    prepHero();
    fontsReady = true;
    maybeStart();

    console.log(
      '%c✦ ELEVIO GROUP %c ElevioSight \n%cWe simulated 320 futures to find yours. Curious how? hello@eleviogroup.com',
      'background:#141517;color:#95BCDA;padding:6px 10px;border-radius:6px 0 0 6px;font-weight:bold',
      'background:#95BCDA;color:#141517;padding:6px 10px;border-radius:0 6px 6px 0',
      'color:#8A8F98;font-size:11px'
    );
  }

  initMoreGrid();

  // Only drive our own curtain when THIS page actually ships one (a .pt authored
  // inside .page-wrapper). Otherwise the engine reveals us — main.js injects its
  // fallback curtain as a direct child of <body>, and we must NOT fight it; we
  // just listen for its signal.
  if (document.querySelector('.page-wrapper > .pt')) initPageTransition();
  if (window.__elevioRevealed) onRevealed();
  else document.addEventListener('elevio:revealed', onRevealed, { once: true });
  // failsafe: never leave the page hidden if a reveal signal never arrives
  setTimeout(() => { document.documentElement.classList.remove('is-loading'); onRevealed(); }, 2200);

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  else boot();
})();
