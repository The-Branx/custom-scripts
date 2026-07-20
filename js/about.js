/* ============================================================
   ELEVIO GROUP — ABOUT PAGE
   Page-specific motion + delight. Reuses the shared engine in main.js
   (nav, cursor, magnetic, [data-reveal] reveals, split-lines headings,
   stat count-up, CTA shader, subscribe). Owns its own entrance via the
   page-transition curtain, a kinetic hero intro (word-mask "About us" +
   a gradient photo panel that wipes in), a cursor-parallax hero, the
   experts rail, the value-icon draw-in, and a small ✦ easter egg.
   ============================================================ */

(() => {
  const q  = (s, c = document) => c.querySelector(s);
  const qa = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---- draw helper: prime a stroke to be "drawn" via dashoffset ---- */
  function setDraw(el) {
    const len = el.getTotalLength ? el.getTotalLength() : 0;
    if (!len) return 0;
    gsap.set(el, { strokeDasharray: len, strokeDashoffset: len });
    return len;
  }

  /* ============================================================
     HERO INTRO — split "About us" into word-masks, reveal as the curtain
     lifts; the gradient photo panel wipes up; credential tiles float in.
     ============================================================ */
  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    return words.map((w, i) => {
      const mask = document.createElement('span');
      mask.className = 'hl';
      const inner = document.createElement('span');
      inner.className = 'hl_in';
      inner.textContent = w;
      mask.appendChild(inner);
      el.appendChild(mask);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      return inner;
    });
  }

  const heroTitle = q('[data-split-hero]');
  const eyebrow = q('.svc-hero_eyebrow');
  const sub     = q('.svc-hero_sub');
  const heroCta = q('.svc-hero_cta');
  const panel   = q('.about-hero_panel');
  const tiles   = qa('.about-hero_tile');
  const egg     = q('.about-hero_egg');
  const floaters = tiles.concat(egg ? [egg] : []);
  let heroWords = [];

  let heroPrepped = false;
  function prepHero() {
    if (heroPrepped || !heroTitle) return;
    heroPrepped = true;
    heroWords = splitWords(heroTitle);
    if (reduced || !window.gsap) return;

    gsap.set(heroWords, { yPercent: 112 });
    gsap.set([eyebrow, sub, heroCta].filter(Boolean), { autoAlpha: 0, y: 22 });
    if (panel) gsap.set(panel, { clipPath: 'inset(100% 0 0 0)' });
    if (floaters.length) gsap.set(floaters, { autoAlpha: 0, y: 26, scale: 0.92 });
  }

  let fontsReady = false, pageRevealed = false, introPlayed = false;
  function maybeIntro() {
    if (introPlayed || !fontsReady || !pageRevealed) return;
    introPlayed = true;
    playHeroIntro();
  }

  function playHeroIntro() {
    if (reduced || !window.gsap) return;
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (eyebrow) tl.to(eyebrow, { autoAlpha: 1, y: 0, duration: 0.7 }, 0.15);
    tl.to(heroWords, { yPercent: 0, duration: 1.05, ease: 'power4.out', stagger: 0.08 }, 0.2);
    if (panel) tl.to(panel, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power4.inOut' }, 0.3);
    if (sub) tl.to(sub, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.55);
    if (heroCta) tl.to(heroCta, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.68);
    if (floaters.length) tl.to(floaters, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, stagger: 0.12, ease: 'back.out(1.5)' }, 0.85);
  }

  /* ============================================================
     EASTER EGG — tap the Elevio mark: it spins and bursts a little
     confetti of brand marks + colour flecks. The brand's own symbol.
     ============================================================ */
  function initLogoEgg() {
    if (!egg || !window.gsap) return;
    const mark = q('img', egg);
    const colors = ['#95BCDA', '#D9A6D0', '#3D699C', '#FFFFFF'];

    const burst = () => {
      if (reduced) return;
      gsap.fromTo(mark, { rotation: 0 }, { rotation: 360, duration: 0.95, ease: 'back.out(1.5)', transformOrigin: 'center' });
      const N = 12;
      for (let i = 0; i < N; i++) {
        const isMark = i % 2 === 0;
        const p = document.createElement(isMark ? 'img' : 'span');
        if (isMark) { p.src = 'assets/footer-mark.svg'; p.alt = ''; }
        p.setAttribute('aria-hidden', 'true');
        p.style.cssText = 'position:absolute;left:50%;top:50%;pointer-events:none;z-index:6;will-change:transform;' +
          (isMark
            ? 'width:20px;height:20px;filter:drop-shadow(0 4px 10px rgba(0,0,0,.4));'
            : 'width:8px;height:8px;border-radius:2px;background:' + colors[i % colors.length] + ';');
        egg.appendChild(p);
        const a = (i / N) * Math.PI * 2 + gsap.utils.random(-0.25, 0.25);
        const dist = gsap.utils.random(70, 150);
        gsap.fromTo(p,
          { x: 0, y: 0, scale: 0.3, autoAlpha: 1, rotation: 0 },
          { x: Math.cos(a) * dist, y: Math.sin(a) * dist, scale: gsap.utils.random(0.6, 1.2),
            rotation: gsap.utils.random(-220, 220), autoAlpha: 0,
            duration: gsap.utils.random(0.8, 1.3), ease: 'power2.out', onComplete: () => p.remove() });
      }
    };
    egg.addEventListener('click', burst);   // <button> → Enter/Space fire click for free
  }

  /* ============================================================
     HERO PARALLAX — grain, glyph and tiles drift gently with the cursor
     ============================================================ */
  function initHeroParallax() {
    const hero = q('.about-hero');
    const chip = q('.about-hero_chip');
    if (!hero || reduced || !finePointer || !window.gsap) return;

    const layers = [
      { el: chip, amt: 10 },
      { el: tiles[0], amt: 18 },
      { el: tiles[1], amt: -14 }
    ].filter(l => l.el);

    const movers = layers.map(l => ({
      ...l,
      xTo: gsap.quickTo(l.el, 'x', { duration: 0.7, ease: 'power3' }),
      yTo: gsap.quickTo(l.el, 'y', { duration: 0.7, ease: 'power3' })
    }));

    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - (r.left + r.width / 2)) / r.width;
      const ny = (e.clientY - (r.top + r.height / 2)) / r.height;
      movers.forEach(m => { m.xTo(nx * m.amt); m.yTo(ny * m.amt); });
    });
    hero.addEventListener('pointerleave', () => {
      movers.forEach(m => { m.xTo(0); m.yTo(0); });
    });
  }

  /* ============================================================
     EXPERTS NETWORK — the constellation draws itself in (spokes + ring),
     chips and flow-dots pop, the core breathes, the whole graph floats,
     and the chips drift toward the cursor. The brand's vector language.
     ============================================================ */
  function initNetwork() {
    const svg = q('.net');
    if (!svg || !window.gsap) return;
    const draws = qa('.net-line, .net-ring', svg);
    const chips = qa('.net-chip', svg);
    const dots  = qa('.net-dot', svg);
    const core  = q('.net-core', svg);

    if (reduced || !window.ScrollTrigger) return;   // shown fully, static

    draws.forEach(setDraw);
    gsap.set(chips, { scale: 0, autoAlpha: 0 });
    gsap.set(dots,  { scale: 0 });
    if (core) gsap.set(core, { scale: 0, autoAlpha: 0 });

    const tl = gsap.timeline({ scrollTrigger: { trigger: svg, start: 'top 82%', once: true } });
    if (core) tl.to(core, { scale: 1, autoAlpha: 1, duration: 0.6, ease: 'back.out(1.7)' }, 0);
    tl.to(draws, { strokeDashoffset: 0, duration: 0.9, stagger: 0.06, ease: 'power2.out' }, 0.15);
    tl.to(chips, { scale: 1, autoAlpha: 1, duration: 0.5, stagger: 0.07, ease: 'back.out(1.9)' }, 0.5);
    tl.to(dots,  { scale: 1, duration: 0.4, stagger: 0.05, ease: 'back.out(2)' }, 0.75);
    tl.add(() => startNetIdle(svg, core, dots), 1.1);
  }

  function startNetIdle(svg, core, dots) {
    if (core) gsap.to(core, { scale: 1.06, duration: 1.7, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    const inner = q('.net_inner', svg);
    if (inner) gsap.to(inner, { y: -9, duration: 3.4, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    dots.forEach((d, i) => gsap.to(d, { autoAlpha: 0.3, duration: 1.3, delay: i * 0.2, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  }

  function initNetworkParallax() {
    const viz = q('.experts_viz');
    const chips = qa('.net-chip');
    if (!viz || !chips.length || reduced || !finePointer || !window.gsap) return;
    const movers = chips.map((c, i) => ({
      amt: 7 + (i % 3) * 5,
      xTo: gsap.quickTo(c, 'x', { duration: 0.7, ease: 'power3' }),
      yTo: gsap.quickTo(c, 'y', { duration: 0.7, ease: 'power3' })
    }));
    viz.addEventListener('pointermove', e => {
      const r = viz.getBoundingClientRect();
      const nx = (e.clientX - (r.left + r.width / 2)) / r.width;
      const ny = (e.clientY - (r.top + r.height / 2)) / r.height;
      movers.forEach(m => { m.xTo(nx * m.amt); m.yTo(ny * m.amt); });
    });
    viz.addEventListener('pointerleave', () => movers.forEach(m => { m.xTo(0); m.yTo(0); }));
  }

  /* ============================================================
     PAGE TRANSITION — curtain lifts on entry, drops on internal nav
     (mirrors product.js / service.js)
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
        maybeIntro();
        return;
      }
      gsap.timeline({ onComplete: () => { pt.style.display = 'none'; } })
        .to(mark, { autoAlpha: 0, scale: 0.7, duration: 0.4, ease: 'power2.in' }, 0)
        .to(pt, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: 'power4.inOut' }, 0.1)
        .add(maybeIntro, 0.5);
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
     VALUES — draw the on-brand stroke icons in on scroll (delight)
     ============================================================ */
  function initValues() {
    if (reduced || !window.gsap || !window.ScrollTrigger) return;
    qa('.value-card').forEach(card => {
      const svg = q('svg', card);
      if (!svg) return;
      const strokes = qa('path, circle, ellipse, line', svg);
      strokes.forEach(setDraw);
      gsap.to(strokes, {
        strokeDashoffset: 0, duration: 0.9, stagger: 0.03, ease: 'power2.out',
        scrollTrigger: { trigger: card, start: 'top 84%', once: true }
      });
    });
  }

  /* ---- boot ---- */
  function boot() {
    prepHero();
    fontsReady = true;
    maybeIntro();
    initHeroParallax();
    initLogoEgg();
    initNetwork();
    initNetworkParallax();
    initValues();
    if (window.ScrollTrigger) ScrollTrigger.refresh();

    console.log(
      '%c✦ ELEVIO GROUP %c About us \n%c50+ drugs. 60+ experts. One team, worldwide. Want in? hello@eleviogroup.com',
      'background:#141517;color:#95BCDA;padding:6px 10px;border-radius:6px 0 0 6px;font-weight:bold',
      'background:#95BCDA;color:#141517;padding:6px 10px;border-radius:0 6px 6px 0',
      'color:#8A8F98;font-size:11px'
    );
  }

  initPageTransition();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  else boot();
})();
