/* ============================================================
   ELEVIO GROUP — CONTACT PAGE
   Page-specific motion + delight. Reuses the shared engine in main.js
   (nav, cursor, magnetic, [data-reveal] reveals, split-lines headings,
   subscribe form). Owns its own entrance via the page-transition curtain
   (mirrors about.js / careers.js), a minimal word-mask hero intro, a
   living local-time chip, a lazily-mounted Calendly embed, and a contact
   form with friendly validation + a star-burst success state.
   ============================================================ */

(() => {
  const q  = (s, c = document) => c.querySelector(s);
  const qa = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced     = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ============================================================
     HERO INTRO — word-mask title + eyebrow/sub/actions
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

  const heroTitle = q('[data-split-hero]');
  const eyebrow   = q('.contact-hero_eyebrow');
  const sub       = q('.contact-hero_sub');
  const actions   = q('.contact-hero_actions');
  let heroWords   = [];

  let heroPrepped = false;
  function prepHero() {
    if (heroPrepped || !heroTitle) return;
    heroPrepped = true;
    heroWords = splitWords(heroTitle);
    if (reduced || !window.gsap) return;
    gsap.set(heroWords, { yPercent: 115 });
    gsap.set([eyebrow, sub, actions].filter(Boolean), { autoAlpha: 0, y: 24 });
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
    tl.to(heroWords, { yPercent: 0, duration: 1.05, ease: 'power4.out', stagger: 0.09 }, 0.2);
    if (sub)     tl.to(sub,     { autoAlpha: 1, y: 0, duration: 0.8 }, 0.5);
    if (actions) tl.to(actions, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.62);
  }

  /* ============================================================
     SMOOTH SCROLL — "Grab a time" jumps to the booking section
     ============================================================ */
  function initScrollLinks() {
    qa('[data-scroll]').forEach(link => {
      link.addEventListener('click', e => {
        const id = link.getAttribute('href');
        const target = id && id.startsWith('#') ? q(id) : null;
        if (!target) return;
        e.preventDefault();
        const y = target.getBoundingClientRect().top + window.scrollY - 90;
        // the site already sets `scroll-behavior: smooth` (disabled under
        // reduced-motion), so native scrolling matches the rest of the site
        window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
      });
    });
  }

  /* ============================================================
     CALENDLY — mounted lazily when the section nears the viewport.
     Keeps the initial page fast; reserved height avoids layout shift.
     ============================================================ */
  function initCalendly() {
    const embed = q('#calendlyEmbed');
    if (!embed) return;
    const url = embed.dataset.calendlyUrl;
    if (!url) return;
    let started = false;

    // The custom cursor is driven by pointermove on the parent document, which
    // stops firing once the pointer is over the cross-origin Calendly iframe —
    // so it would freeze. Hide it over the embed and let Calendly show the
    // native cursor; restore it on the way out.
    const cursorEl = q('#cursor');
    if (cursorEl) {
      embed.addEventListener('pointerenter', () => cursorEl.classList.add('is-hidden'));
      embed.addEventListener('pointerleave', () => cursorEl.classList.remove('is-hidden'));
    }

    function mount() {
      if (started) return;
      started = true;

      const finish = () => embed.classList.add('is-ready');

      const build = () => {
        if (window.Calendly && typeof window.Calendly.initInlineWidget === 'function') {
          window.Calendly.initInlineWidget({ url, parentElement: embed });
          // Calendly paints its iframe async; reveal once it's in the DOM
          const check = setInterval(() => {
            if (q('iframe', embed)) { clearInterval(check); finish(); }
          }, 120);
          setTimeout(() => { clearInterval(check); finish(); }, 6000);
        } else {
          finish();
        }
      };

      if (window.Calendly) { build(); return; }
      const s = document.createElement('script');
      s.src = 'https://assets.calendly.com/assets/external/widget.js';
      s.async = true;
      s.onload = build;
      s.onerror = () => {
        embed.classList.add('is-ready');
        const msg = q('.book_loading', embed);
        if (msg) msg.innerHTML = 'Calendar unavailable — email us at <a href="mailto:info@eleviogroup.com">info@eleviogroup.com</a>.';
      };
      document.head.appendChild(s);
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries, obs) => {
        entries.forEach(en => { if (en.isIntersecting) { mount(); obs.disconnect(); } });
      }, { rootMargin: '400px 0px' });
      io.observe(embed);
    } else {
      mount();
    }

    // Fallbacks — some environments never deliver IntersectionObserver
    // callbacks (embedded/automation browsers) or throttle them heavily.
    // mount() is idempotent, so these can't double-load the widget: fire on
    // the first scroll, and guarantee a mount shortly after load regardless.
    window.addEventListener('scroll', mount, { once: true, passive: true });
    window.addEventListener('load', () => setTimeout(mount, 2500), { once: true });
    if (document.readyState === 'complete') setTimeout(mount, 2500);
  }

  /* ============================================================
     CONTACT FORM — friendly client-side validation + simulated
     success. No backend; mirrors the subscribe-form language.
     ============================================================ */
  function initNoteForm() {
    const form = q('#noteForm');
    if (!form) return;

    const btn    = q('.note-form_button', form);
    const label  = q('.note-form_button-label', form);
    const status = q('[data-form-status]', form);
    const nature = q('#nf-nature', form);
    const message = q('#nf-message', form);
    const count   = q('[data-count]', form);
    let busy = false;

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    /* per-field helpers -------------------------------------- */
    function fieldOf(control) { return control.closest('[data-field]'); }
    function setError(control, text) {
      const f = fieldOf(control);
      f.classList.add('is-error'); f.classList.remove('is-valid');
      control.setAttribute('aria-invalid', 'true');
      const msg = q('[data-msg]', f);
      if (msg) msg.textContent = text;
    }
    function setValid(control) {
      const f = fieldOf(control);
      f.classList.remove('is-error'); f.classList.add('is-valid');
      control.removeAttribute('aria-invalid');
      const msg = q('[data-msg]', f);
      if (msg) msg.textContent = '';
    }
    function clearState(control) {
      const f = fieldOf(control);
      f.classList.remove('is-error');
      control.removeAttribute('aria-invalid');
      const msg = q('[data-msg]', f);
      if (msg) msg.textContent = '';
    }

    function validate(control) {
      const v = control.value.trim();
      if (control.hasAttribute('required') && !v) {
        setError(control, 'This one’s required.');
        return false;
      }
      if (control.type === 'email' && v && !emailRe.test(v)) {
        setError(control, 'Hmm — that email looks off. Typo?');
        return false;
      }
      if (v) setValid(control); else clearState(control);
      return true;
    }

    /* live: clear errors as the user fixes them, validate on blur */
    qa('.field_control', form).forEach(control => {
      control.addEventListener('input', () => {
        if (fieldOf(control).classList.contains('is-error')) clearState(control);
      });
      control.addEventListener('blur', () => { if (control.value.trim()) validate(control); });
    });

    /* clear the select's error state once a choice is made */
    if (nature) {
      nature.addEventListener('change', () => setValid(nature));
    }

    /* live character count on the message */
    if (message && count) {
      const max = message.getAttribute('maxlength') || 1200;
      const update = () => {
        const n = message.value.length;
        count.textContent = `${n} / ${max}`;
        count.classList.toggle('is-near', n > max * 0.9);
      };
      message.addEventListener('input', update);
      update();
    }

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (busy) return;

      const controls = qa('.field_control', form);
      let firstBad = null;
      controls.forEach(c => { if (!validate(c) && !firstBad) firstBad = c; });

      if (firstBad) {
        status.textContent = 'A couple of fields need a look.';
        status.className = 'note-form_status is-error';
        if (window.gsap && !reduced) {
          gsap.fromTo(form, { x: 0 }, { keyframes: [{ x: -8 }, { x: 7 }, { x: -4 }, { x: 2 }, { x: 0 }], duration: 0.42, ease: 'power2.out' });
        }
        firstBad.focus();
        return;
      }

      /* simulated send — no backend */
      busy = true;
      status.textContent = '';
      status.className = 'note-form_status';
      if (label) label.textContent = 'Sending';

      const done = () => {
        btn.classList.add('is-success');
        if (label) label.textContent = 'Message sent ✦';
        status.textContent = 'Thanks — we’ll be in touch shortly. (Demo: nothing was actually sent.)';
        status.className = 'note-form_status is-ok';
        starBurst(btn);

        const reset = () => {
          form.reset();
          controls.forEach(clearState);
          qa('[data-field]', form).forEach(f => f.classList.remove('is-valid'));
          if (count) count.textContent = `0 / ${message ? (message.getAttribute('maxlength') || 1200) : 1200}`;
          btn.classList.remove('is-success');
          if (label) label.textContent = 'Send message';
          status.textContent = '';
          status.className = 'note-form_status';
          busy = false;
        };
        if (window.gsap) gsap.delayedCall(5, reset); else setTimeout(reset, 5000);
      };

      if (window.gsap) gsap.delayedCall(0.8, done); else setTimeout(done, 800);
    });

    /* star-burst confetti — same delight as the subscribe form */
    function starBurst(origin) {
      if (reduced || !window.gsap) return;
      const r = origin.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      for (let i = 0; i < 9; i++) {
        const s = document.createElement('span');
        s.className = 'sub-star';
        s.textContent = '✦';
        s.style.left = cx + 'px';
        s.style.top = cy + 'px';
        s.style.color = i % 2 ? '#D9A6D0' : '#95BCDA';
        document.body.appendChild(s);
        const ang = (i / 9) * Math.PI * 2 + Math.random() * 0.5;
        const d = gsap.utils.random(52, 104);
        gsap.fromTo(s,
          { x: 0, y: 0, scale: 0.4, opacity: 1, rotation: 0 },
          {
            x: Math.cos(ang) * d, y: Math.sin(ang) * d - 20,
            scale: gsap.utils.random(0.8, 1.5), rotation: gsap.utils.random(-180, 180),
            opacity: 0, duration: gsap.utils.random(0.7, 1.15), ease: 'power2.out',
            onComplete: () => s.remove()
          });
      }
    }
  }

  /* ============================================================
     PAGE TRANSITION — curtain lifts on entry, drops on nav clicks
     (mirrors about.js / careers.js)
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
    fontsReady = true;
    maybeIntro();
    initScrollLinks();
    initCalendly();
    initNoteForm();
    if (window.ScrollTrigger) ScrollTrigger.refresh();

    console.log(
      '%c✦ ELEVIO GROUP %c Contact \n%cLet’s map your market access · info@eleviogroup.com',
      'background:#141517;color:#95BCDA;padding:6px 10px;border-radius:6px 0 0 6px;font-weight:bold',
      'background:#95BCDA;color:#141517;padding:6px 10px;border-radius:0 6px 6px 0',
      'color:#8A8F98;font-size:11px'
    );
  }

  initPageTransition();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  else boot();
})();
