/* ============================================================
   ELEVIO GROUP — CAREERS PAGE
   Page-specific motion + delight. Reuses the shared engine in main.js
   (nav, cursor, magnetic, [data-reveal] reveals, split-lines headings,
   CTA shader, subscribe). Owns its own entrance via the page-transition
   curtain, a kinetic hero intro (word-mask + gradient photo panel wipe),
   a circle-reveal image-swap on hover (posing → laughing), cursor
   parallax for the floating tiles, and the infinite voices marquee.
   ============================================================ */

(() => {
  const q  = (s, c = document) => c.querySelector(s);
  const qa = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced     = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ============================================================
     HERO INTRO — word-mask title + panel wipe + tiles + eyebrow
     Identical pattern to about.js; adapted for careers elements.
     ============================================================ */
  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    return words.map((w, i) => {
      const mask  = document.createElement('span');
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

  const heroTitle  = q('[data-split-hero]');
  const eyebrow    = q('.careers-hero_eyebrow');
  const sub        = q('.svc-hero_sub');
  const heroCta    = q('.svc-hero_cta');
  let heroWords    = [];

  let heroPrepped = false;
  function prepHero() {
    if (heroPrepped || !heroTitle) return;
    heroPrepped = true;
    heroWords = splitWords(heroTitle);
    if (reduced || !window.gsap) return;

    gsap.set(heroWords, { yPercent: 112 });
    gsap.set([eyebrow, sub, heroCta].filter(Boolean), { autoAlpha: 0, y: 22 });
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
    if (eyebrow) tl.to(eyebrow, { autoAlpha: 1, y: 0, duration: 0.7 }, 0.1);
    tl.to(heroWords, { yPercent: 0, duration: 1.05, ease: 'power4.out', stagger: 0.08 }, 0.2);
    if (sub) tl.to(sub, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.5);
    if (heroCta) tl.to(heroCta, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.62);
  }

  /* ============================================================
     VALUE ICONS — draw the stroke icons in on scroll
     ============================================================ */
  function setDraw(el) {
    const len = el.getTotalLength ? el.getTotalLength() : 0;
    if (!len) return 0;
    gsap.set(el, { strokeDasharray: len, strokeDashoffset: len });
    return len;
  }

  function initValueIcons() {
    if (reduced || !window.gsap || !window.ScrollTrigger) return;
    qa('.value-card').forEach(card => {
      const svg     = q('svg', card);
      if (!svg) return;
      const strokes = qa('path, circle, ellipse, line, polygon', svg);
      strokes.forEach(setDraw);
      gsap.to(strokes, {
        strokeDashoffset: 0,
        duration: 0.9,
        stagger: 0.04,
        ease: 'power2.out',
        scrollTrigger: { trigger: card, start: 'top 85%', once: true }
      });
    });
  }

  /* ============================================================
     JOB CARD STAGGER — cards cascade in when section enters view
     ============================================================ */
  function initJobCards() {
    if (reduced || !window.gsap || !window.ScrollTrigger) return;
    const cards = qa('.job-card');
    if (!cards.length) return;
    gsap.set(cards, { autoAlpha: 0, y: 32 });
    gsap.to(cards, {
      autoAlpha: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.12,
      ease: 'power3.out',
      scrollTrigger: { trigger: cards[0], start: 'top 82%', once: true }
    });
  }

  /* ============================================================
     VOICES MARQUEE — infinite left-scroll via GSAP ticker.
     The unique cards are cloned once so the track can loop seamlessly:
     it scrolls by exactly the width of the original set, then resets.
     Pauses on hover, resumes on leave. Reduced motion → static, manually
     scrollable row (see CSS).
     ============================================================ */
  function initVoicesMarquee() {
    const viewport = q('.career-voices_viewport');
    const track    = q('.career-voices_track');
    if (!viewport || !track) return;

    const cards = qa('.voice-card', track);
    if (!cards.length || reduced || !window.gsap) return;

    /* clone the unique set once for a seamless wrap (clones are decorative) */
    cards.forEach(card => {
      const clone = card.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.removeAttribute('role');
      track.appendChild(clone);
    });

    const SPEED = 0.6;   /* px per frame at 60 fps */
    let x = 0, paused = false, halfW = 0;

    function measure() {
      /* scrollWidth spans original + clones; half = the original set's width */
      halfW = track.scrollWidth / 2;
    }

    if (document.readyState === 'complete') measure();
    else window.addEventListener('load', measure, { once: true });

    gsap.ticker.add(() => {
      if (paused || !halfW) return;
      x -= SPEED;
      if (x <= -halfW) x += halfW;   /* seamless jump back */
      track.style.transform = `translate3d(${x}px,0,0)`;
    });

    viewport.addEventListener('mouseenter', () => { paused = true;  });
    viewport.addEventListener('mouseleave', () => { paused = false; });

    let rt;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        measure();
        if (halfW && x <= -halfW) x = x % halfW;
      }, 200);
    });
  }

  /* ============================================================
     PAGE TRANSITION — curtain lifts on entry, drops on nav clicks
     (mirrors about.js / team.js)
     ============================================================ */
  function initPageTransition() {
    const pt   = q('.pt');
    const mark = pt ? q('.pt_mark', pt) : null;
    let done   = false;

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
        .to(pt,   { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: 'power4.inOut' }, 0.1)
        .add(maybeIntro, 0.5);
    }

    const kick = () => requestAnimationFrame(reveal);
    if (document.readyState === 'complete') kick();
    else window.addEventListener('load', kick, { once: true });
    setTimeout(reveal, 1800); /* failsafe */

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
      gsap.set(pt,   { display: 'grid', clipPath: 'inset(100% 0% 0% 0%)' });
      gsap.set(mark, { autoAlpha: 0, scale: 0.7, rotation: -40 });
      gsap.timeline({ onComplete: () => { window.location.href = a.href; } })
        .to(pt,   { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power4.inOut' })
        .to(mark, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.45, ease: 'back.out(1.6)' }, 0.12);
    });
  }

  /* ---- boot ---- */
  function boot() {
    prepHero();
    fontsReady    = true;
    maybeIntro();
    initValueIcons();
    initJobCards();
    initVoicesMarquee();
    if (window.ScrollTrigger) ScrollTrigger.refresh();

    console.log(
      '%c✦ ELEVIO GROUP %c Careers \n%cWe are hiring. Strategy · AI · Data Science · hello@eleviogroup.com',
      'background:#141517;color:#95BCDA;padding:6px 10px;border-radius:6px 0 0 6px;font-weight:bold',
      'background:#95BCDA;color:#141517;padding:6px 10px;border-radius:0 6px 6px 0',
      'color:#8A8F98;font-size:11px'
    );
  }

  initPageTransition();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  else boot();
})();
