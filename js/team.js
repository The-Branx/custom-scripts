/* ============================================================
   ELEVIO GROUP — TEAM PAGE
   Page-specific motion + delight. Reuses the shared engine in main.js
   (nav, cursor, magnetic, [data-reveal] fade-ups, split-lines, CTA
   shader, subscribe form). Owns: hero split-word entrance, photo mosaic
   collage reveal, scroll-triggered card clipPath stagger, hover bio
   overlays (tap-to-toggle at 767px and below), floating-tile parallax,
   and page-transition curtain.
   ============================================================ */

(() => {
  const q  = (s, c = document) => c.querySelector(s);
  const qa = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced     = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ============================================================
     HERO — split "Meet our team" into word-masks; reveal with the
     curtain lift. Same technique as about.js.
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
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      return inner;
    });
  }

  const heroTitle = q('[data-split-hero]');
  const heroSub   = q('.team-hero_sub');
  const heroTag   = q('.team-hero .tag');
  const tiles     = qa('.team-hero_tile');
  const mosaics   = qa('.mosaic-photo');
  let heroWords   = [];
  let heroPrepped = false;

  function prepHero() {
    if (heroPrepped || !heroTitle) return;
    heroPrepped = true;
    heroWords = splitWords(heroTitle);
    if (reduced || !window.gsap) return;
    gsap.set(heroWords, { yPercent: 112 });
    gsap.set([heroTag, heroSub].filter(Boolean), { autoAlpha: 0, y: 22 });
    if (mosaics.length) gsap.set(mosaics, { autoAlpha: 0, y: 36, scale: 0.92 });
    if (tiles.length)   gsap.set(tiles,   { autoAlpha: 0, y: 20, scale: 0.90 });
  }

  let fontsReady   = false;
  let pageRevealed = false;
  let introPlayed  = false;

  function maybeIntro() {
    if (introPlayed || !fontsReady || !pageRevealed) return;
    introPlayed = true;
    playHeroIntro();
  }

  function playHeroIntro() {
    if (reduced || !window.gsap) return;
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    if (heroTag) tl.to(heroTag, { autoAlpha: 1, y: 0, duration: 0.7 }, 0.14);
    tl.to(heroWords, { yPercent: 0, duration: 1.05, ease: 'power4.out', stagger: 0.08 }, 0.22);
    if (heroSub) tl.to(heroSub, { autoAlpha: 1, y: 0, duration: 0.85 }, 0.56);

    /* mosaic photos stagger in with a springy pop */
    if (mosaics.length) {
      tl.to(mosaics, {
        autoAlpha: 1, y: 0, scale: 1,
        duration: 0.82, stagger: 0.11,
        ease: 'back.out(1.3)'
      }, 0.46);
    }
    /* credential tiles float in last */
    if (tiles.length) {
      tl.to(tiles, {
        autoAlpha: 1, y: 0, scale: 1,
        duration: 0.65, stagger: 0.15,
        ease: 'back.out(1.6)'
      }, 0.92);
    }
  }

  /* ============================================================
     MOSAIC PARALLAX — tiles + photos drift gently with the cursor
     ============================================================ */
  function initMosaicParallax() {
    const hero   = q('.team-hero');
    const mosaic = q('.team-hero_mosaic');
    if (!hero || !mosaic || reduced || !finePointer || !window.gsap) return;

    const items = [...mosaics, ...tiles];
    const movers = items.map((el, i) => ({
      xTo: gsap.quickTo(el, 'x', { duration: 0.75, ease: 'power3' }),
      yTo: gsap.quickTo(el, 'y', { duration: 0.75, ease: 'power3' }),
      amt: 7 + (i % 4) * 5
    }));

    hero.addEventListener('pointermove', e => {
      const r  = hero.getBoundingClientRect();
      const nx = (e.clientX - (r.left + r.width  / 2)) / r.width;
      const ny = (e.clientY - (r.top  + r.height / 2)) / r.height;
      movers.forEach(m => { m.xTo(nx * m.amt); m.yTo(ny * m.amt); });
    });
    hero.addEventListener('pointerleave', () => {
      movers.forEach(m => { m.xTo(0); m.yTo(0); });
    });
  }

  /* ============================================================
     SCROLL REVEALS — leader cards and team cards slide up via
     clipPath: inset(100%→0%). Mirrors the exp-card pattern.
     ============================================================ */
  function initCardReveals() {
    if (reduced || !window.gsap || !window.ScrollTrigger) return;

    /* leader cards — staggered per row */
    const leaders = qa('.leader-card');
    if (leaders.length) {
      gsap.set(leaders, { autoAlpha: 0, clipPath: 'inset(100% 0 0 0)' });
      ScrollTrigger.batch(leaders, {
        onEnter: batch => gsap.to(batch, {
          autoAlpha: 1,
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 0.9,
          stagger: 0.14,
          ease: 'power4.out'
        }),
        start: 'top 88%',
        once: true
      });
    }

    /* team cards — tighter stagger for the dense grid */
    const cards = qa('.team-card');
    if (cards.length) {
      gsap.set(cards, { autoAlpha: 0, clipPath: 'inset(100% 0 0 0)' });
      ScrollTrigger.batch(cards, {
        onEnter: batch => gsap.to(batch, {
          autoAlpha: 1,
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 0.72,
          stagger: 0.055,
          ease: 'power3.out'
        }),
        start: 'top 92%',
        once: true
      });
    }
  }

  /* ============================================================
     TEAM CARD HOVER — bio overlay slides up (clipPath) on mouseenter,
     retreats on mouseleave. Fine-pointer only; touch users see the
     overlay statically via the reduced-motion CSS fallback.
     ============================================================ */
  function initCardHovers() {
    if (reduced || !window.gsap || !finePointer) return;

    qa('.team-card').forEach(card => {
      const overlay = q('.team-card_hoverlay', card);
      if (!overlay) return;

      let tween = null;

      card.addEventListener('mouseenter', () => {
        if (tween) tween.kill();
        tween = gsap.to(overlay, {
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 0.42,
          ease: 'power3.out'
        });
      });

      card.addEventListener('mouseleave', () => {
        if (tween) tween.kill();
        tween = gsap.to(overlay, {
          clipPath: 'inset(100% 0% 0% 0%)',
          duration: 0.34,
          ease: 'power2.in'
        });
      });
    });
  }

  /* ============================================================
     MOBILE BIO TOGGLE — at 767px and below there is no hover to
     reveal the bio, so the card itself becomes the control: tap opens
     it, tap again closes it. The open state mirrors exactly what
     :hover does on desktop (bio in, label out, photo dimmed).

     The hover rules are neutralised at this width on purpose: touch
     browsers leave a sticky :hover on the last-tapped element, which
     would otherwise keep a card looking open after the toggle closed
     it. `pointer-events` is granted only while open — the bio covers
     the whole card at `inset: 0`, so leaving it clickable when it is
     invisible would swallow page swipes into its own scroll.

     The neutralising rules carry `:not(.is-bio-open)` to outweigh the
     authored `.team-card:hover` ones rather than merely tie with them:
     those live in the Global-styles embed inside <body>, so on equal
     specificity they'd win on document order and the sticky hover would
     hold the bio open forever. Same reason this <style> goes at the end
     of <body> instead of into <head>.
     ============================================================ */
  const BIO_MQ  = '(max-width: 767px)';
  const BIO_CSS = `
@media ${BIO_MQ} {
  .team-card:not(.is-bio-open):hover .team-card_bio   { opacity: 0; }
  .team-card:not(.is-bio-open):hover .team-card_label { opacity: 1; transform: none; }
  .team-card:not(.is-bio-open):hover .team-card_photo { transform: scale(1.01); filter: none; }
  .team-card.is-bio-tappable        { cursor: pointer; }
  .team-card.is-bio-open .team-card_bio   { opacity: 1; pointer-events: auto; }
  .team-card.is-bio-open .team-card_label { opacity: 0; transform: translateY(0.75rem); }
  .team-card.is-bio-open .team-card_photo { transform: scale(1.06); filter: brightness(0.6); }
}`;

  function initBioToggle() {
    const cards = qa('.team-card').filter(c => q('.team-card_bio', c));
    if (!cards.length) return;

    const style = document.createElement('style');
    style.textContent = BIO_CSS;
    (document.body || document.head).appendChild(style);

    const mq = window.matchMedia(BIO_MQ);

    function setOpen(card, open) {
      card.classList.toggle('is-bio-open', open);
      card.setAttribute('aria-expanded', open ? 'true' : 'false');
      // a reopened card should start at the top of the text, not where
      // the reader left off last time
      if (!open) {
        const p = q('.team-card_bio p', card);
        if (p) p.scrollTop = 0;
      }
    }
    const toggle = card => setOpen(card, !card.classList.contains('is-bio-open'));

    function onClick(e) { toggle(e.currentTarget); }
    function onKeydown(e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      e.preventDefault();               // Space would scroll the page
      toggle(e.currentTarget);
    }

    function apply() {
      cards.forEach(card => {
        if (mq.matches) {
          if (card.dataset.bioTap) return;          // already wired
          card.dataset.bioTap = '1';
          card.classList.add('is-bio-tappable');
          card.setAttribute('role', 'button');
          card.setAttribute('tabindex', '0');
          card.setAttribute('aria-expanded', 'false');
          card.addEventListener('click', onClick);
          card.addEventListener('keydown', onKeydown);
        } else {
          if (!card.dataset.bioTap) return;         // already unwired
          delete card.dataset.bioTap;
          setOpen(card, false);                     // don't leave one stuck open
          card.classList.remove('is-bio-tappable');
          card.removeAttribute('role');
          card.removeAttribute('tabindex');
          card.removeAttribute('aria-expanded');
          card.removeEventListener('click', onClick);
          card.removeEventListener('keydown', onKeydown);
        }
      });
    }

    apply();
    mq.addEventListener('change', apply);
  }

  /* ============================================================
     JOIN BAND — headline + button sweep in on scroll
     ============================================================ */
  function initJoinBand() {
    const band = q('.join-band');
    if (!band || reduced || !window.gsap || !window.ScrollTrigger) return;

    const els = qa('.join-band_title, .join-band_sub, .join-band .button', band);
    if (!els.length) return;

    gsap.fromTo(els,
      { y: 30, autoAlpha: 0 },
      {
        y: 0, autoAlpha: 1,
        duration: 0.85, stagger: 0.1, ease: 'power3.out',
        scrollTrigger: { trigger: band, start: 'top 82%', once: true }
      }
    );
  }

  /* ============================================================
     PAGE TRANSITION CURTAIN — lifts on entry, drops on internal links.
     Identical logic to about.js / service.js.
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

    /* exit curtain is handled globally in main.js (initGlobalExit) */
  }

  /* ---- boot ---- */
  function boot() {
    prepHero();
    fontsReady = true;
    maybeIntro();
    initCardReveals();
    initCardHovers();
    initBioToggle();
    initMosaicParallax();
    initJoinBand();
    if (window.ScrollTrigger) ScrollTrigger.refresh();

    console.log(
      '%c✦ ELEVIO GROUP %c Meet our team \n%cTalented? We\'re always looking. hello@eleviogroup.com',
      'background:#141517;color:#95BCDA;padding:6px 10px;border-radius:6px 0 0 6px;font-weight:bold',
      'background:#95BCDA;color:#141517;padding:6px 10px;border-radius:0 6px 6px 0',
      'color:#8A8F98;font-size:11px'
    );
  }

  initPageTransition();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  else boot();
})();
