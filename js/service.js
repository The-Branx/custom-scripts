/* ============================================================
   ELEVIO GROUP — SERVICE PAGE TEMPLATE
   Page-specific motion + delight. Reuses the shared engine in main.js
   (nav, cursor, magnetic, reveals, split-lines, CTA shader, subscribe).
   Owns its own entrance via a page-transition curtain (no preloader).
   ============================================================ */

(() => {
  const q  = (s, c = document) => c.querySelector(s);
  const qa = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---- animated number helper ---- */
  function countUp(el, opts = {}) {
    const target = parseFloat(el.dataset.count);
    if (Number.isNaN(target)) return;
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    const dec = parseInt(el.dataset.decimals || '0', 10);
    const fmt = v => prefix + v.toFixed(dec) + suffix;
    if (reduced || !window.gsap) { el.textContent = fmt(target); return; }
    const o = { v: 0 };
    gsap.to(o, {
      v: target,
      duration: opts.duration || 1.6,
      delay: opts.delay || 0,
      ease: 'power3.out',
      onUpdate: () => { el.textContent = fmt(o.v); },
      onComplete: () => { el.textContent = fmt(target); }
    });
  }

  /* ============================================================
     HERO INTRO — split title into word-masks, reveal as the curtain lifts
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
  const visual = q('.svc-hero_visual');
  const photo = q('.svc-hero_photo');
  const widget = q('.svc-hero_tracker');
  const eyebrow = q('.svc-hero_eyebrow');
  const sub = q('.svc-hero_sub');
  const heroCta = q('.svc-hero_cta');
  let heroWords = [];

  // Split + lock initial states only once (and ideally after the web font is
  // ready, so word-mask heights are measured against the final metrics).
  let heroPrepped = false;
  function prepHero() {
    if (heroPrepped || !heroTitle) return;
    heroPrepped = true;
    heroWords = splitWords(heroTitle);
    if (!reduced && window.gsap) {
      gsap.set(heroWords, { yPercent: 112 });
      gsap.set([eyebrow, sub, heroCta].filter(Boolean), { autoAlpha: 0, y: 22 });
      // Reveal the visual + tracker with transforms only (never opacity): an
      // ancestor with opacity < 1 disables the glass card's backdrop-filter, so
      // fading would make the blur pop in after the SVG. Pre-load hide is handled
      // by `html.is-loading .svc-hero_visual { opacity: 0 }` and lifts behind the curtain.
      gsap.set(visual, { autoAlpha: 1 });
      if (photo) gsap.set(photo, { clipPath: 'inset(14% 0% 0% 0%)', scale: 1.08 });
      if (widget) gsap.set(widget, { y: 28, scale: 0.94 });
      gsap.set('.mas-step', { autoAlpha: 0 });   // tracker pills start hidden, revealed by drawTracker
    }
  }

  let fontsReady = false, pageRevealed = false, introPlayed = false;
  function maybeIntro() {
    if (introPlayed || !fontsReady || !pageRevealed) return;
    introPlayed = true;
    playHeroIntro();
  }

  function playHeroIntro() {
    if (reduced || !window.gsap) { drawTracker(); return; }

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.to(photo, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.25, ease: 'expo.out' }, 0)
      .to(heroWords, { yPercent: 0, duration: 1.05, ease: 'power4.out', stagger: 0.07 }, 0.2)
      .to(sub, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.55)
      .to(heroCta, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.65)
      .to(widget, { y: 0, scale: 1, duration: 0.85, ease: 'back.out(1.5)' }, 0.5)
      .add(drawTracker, 0.95);
    if (eyebrow) tl.to(eyebrow, { autoAlpha: 1, y: 0, duration: 0.7 }, 0.15);
  }

  /* ---- tracker SVG entry: any step pills cascade in, then every progress
         line / chart curve tagged .mas-bar draws itself once. Works for all
         three service trackers (status bars, clinical bars, market curves) ---- */
  function drawTracker() {
    if (reduced || !window.gsap) return;        // static SVG already reads complete
    const tl = gsap.timeline();
    if (qa('.mas-step').length) {
      tl.fromTo('.mas-step',
        { autoAlpha: 0, y: 10 },
        { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.12, ease: 'power2.out' }, 0);
    }
    qa('.mas-bar').forEach((bar, i) => {
      const len = bar.getTotalLength();
      tl.fromTo(bar, { strokeDasharray: len, strokeDashoffset: len },
        { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut' }, 0.25 + i * 0.16);
    });
  }

  /* ============================================================
     PAGE TRANSITION — curtain lifts on entry, drops on internal nav
     ============================================================ */
  function initPageTransition() {
    const pt = q('.pt');
    const mark = pt ? q('.pt_mark', pt) : null;
    let done = false;

    // curtain lifts (clip-path wipe up) → hero intro. Idempotent + failsafed.
    function reveal() {
      if (done) return;
      done = true;
      prepHero();                                   // stage the hero before we unhide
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

    // wait a frame so layout + the gsap ticker are live before animating
    const kick = () => requestAnimationFrame(reveal);
    if (document.readyState === 'complete') kick();
    else window.addEventListener('load', kick, { once: true });
    setTimeout(reveal, 1800);                        // failsafe

    // exit — drop the curtain back down (clip-path wipe), then navigate
    if (!pt || reduced || !window.gsap) return;
    document.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || a.target === '_blank' || a.hasAttribute('download')) return;
      let url;
      try { url = new URL(a.href, location.href); } catch { return; }
      if (url.origin !== location.origin) return;       // external link
      if (url.pathname === location.pathname) return;    // same page (hash / self)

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
      y: () => rail.offsetHeight - 13,
      ease: 'none',
      scrollTrigger: { trigger: section, start: 'top 70%', end: 'bottom 65%', scrub: 0.6 }
    });
  }

  /* ============================================================
     DELIVER — staggered subservice reveal + a clean image reveal
     (image shown untouched; hover line effect is pure CSS)
     ============================================================ */
  function initDeliver() {
    const section = q('.deliver');
    const rows = qa('.deliver-row');
    if (!section || !rows.length || reduced || !window.gsap) return;
    const orb = q('.deliver_orb-field');

    gsap.from(rows, {
      y: 30, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08,
      scrollTrigger: { trigger: section, start: 'top 72%', once: true }
    });
    // wipe the image in (a positional mask — the image itself is unaltered)
    if (orb) gsap.from(orb, {
      clipPath: 'inset(0% 0% 100% 0%)', duration: 1.1, ease: 'expo.out',
      scrollTrigger: { trigger: orb, start: 'top 85%', once: true }
    });
  }

  /* ---- boot ---- */
  function boot() {
    prepHero();
    fontsReady = true;
    maybeIntro();
    initStatement();
    initDeliver();
    if (window.ScrollTrigger) ScrollTrigger.refresh();

    console.log(
      '%c✦ ELEVIO GROUP %c Global Market Access \n%cMapped every angle of access. Curious how? hello@eleviogroup.com',
      'background:#141517;color:#95BCDA;padding:6px 10px;border-radius:6px 0 0 6px;font-weight:bold',
      'background:#95BCDA;color:#141517;padding:6px 10px;border-radius:0 6px 6px 0',
      'color:#8A8F98;font-size:11px'
    );
  }

  // transition drives the reveal timing; boot wires up scroll animations
  initPageTransition();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  else boot();
})();
