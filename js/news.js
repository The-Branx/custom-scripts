/* ============================================================
   ELEVIO GROUP — NEWS & ARTICLES (news.html + article.html)
   Reuses the shared engine in main.js (nav, cursor, magnetic,
   [data-reveal], split-lines, subscribe). Owns its own entrance via
   the page-transition curtain + a data-split-hero word-mask intro.
   Category filtering on news.html is handled by Finsweet Attributes
   (List Filter — see fs-list-* attributes in news.html), with a small
   vanilla-JS fallback here in case that script fails to init. Adds:
   hero floating spark and article share actions. Every init is
   guarded so this one file is safe on both pages.
   ============================================================ */
(() => {
  const q  = (s, c = document) => c.querySelector(s);
  const reduced     = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---- hero word-mask intro (identical mechanism to careers.js) ---- */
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
  const sub       = q('.svc-hero_sub');
  let heroWords   = [];

  let heroPrepped = false;
  function prepHero() {
    if (heroPrepped || !heroTitle) return;
    heroPrepped = true;
    heroWords = splitWords(heroTitle);
    if (reduced || !window.gsap) return;
    gsap.set(heroWords, { yPercent: 112 });
    if (sub) gsap.set(sub, { autoAlpha: 0, y: 22 });
  }

  let fontsReady = false, pageRevealed = false, introPlayed = false;
  function maybeIntro() {
    if (introPlayed || !fontsReady || !pageRevealed) return;
    introPlayed = true;
    playHeroIntro();
  }
  function playHeroIntro() {
    if (!heroTitle || reduced || !window.gsap) return;
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.to(heroWords, { yPercent: 0, duration: 1.05, ease: 'power4.out', stagger: 0.08 }, 0.15);
    if (sub) tl.to(sub, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.45);
  }

  /* ---- page transition curtain (verbatim mechanism from careers.js) ---- */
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
    setTimeout(reveal, 1800);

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

  /* ---- CATEGORY FILTER FALLBACK ----
     Finsweet Attributes (fs-list-*, see news.html) owns filtering. If its
     "list" module hasn't finished initializing shortly after load — e.g. the
     CDN script is blocked — this drives the same radio/clear markup by hand
     so the filter still works. */
  function initFilterFallback() {
    const filterGroup = q('.news-filter');
    const grid = q('#newsGrid');
    if (!filterGroup || !grid) return;

    setTimeout(() => {
      const list = window.FinsweetAttributes && window.FinsweetAttributes.modules.list;
      if (list && !list.resolve) return; // Finsweet Attributes is handling it

      const items    = [...grid.querySelectorAll('.blog-card')];
      const radios   = [...filterGroup.querySelectorAll('.news-filter_radio')];
      const allBtn   = q('.news-filter_chip is-all', filterGroup);
      const countEl  = q('[fs-list-element="results-count"]', filterGroup);
      const emptyEl  = q('.news-empty');

      function apply() {
        const checked = radios.find(r => r.checked);
        const want = checked ? checked.getAttribute('fs-list-value').toLowerCase() : null;
        let visible = 0;
        items.forEach(item => {
          const tag = q('[fs-list-field="category"]', item);
          const match = !want || (tag && tag.textContent.trim().toLowerCase() === want);
          item.style.display = match ? '' : 'none';
          if (match) visible++;
        });
        if (countEl) countEl.textContent = String(visible);
        if (emptyEl) emptyEl.style.display = visible === 0 ? 'flex' : 'none';
      }

      radios.forEach(r => r.addEventListener('change', apply));
      if (allBtn) allBtn.addEventListener('click', () => { radios.forEach(r => { r.checked = false; }); apply(); });
      apply();
    }, 1500);
  }

  /* ---- ARTICLE SHARE: social intents + copy-link w/ confirmation ---- */
  function initShare() {
    const share = q('.article_share');
    if (!share) return;
    const msg   = q('.article_share-msg', share);
    const url   = location.href;
    const title = (q('[data-split-hero]')?.textContent || document.title).trim();

    const li = q('[data-share="linkedin"]', share);
    if (li) li.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    const x = q('[data-share="x"]', share);
    if (x) x.href = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;

    const copyBtn = q('[data-share="copy"]', share);
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(url);
          if (msg) msg.textContent = 'Link copied ✦';
        } catch {
          if (msg) msg.textContent = 'Press ⌘/Ctrl+C to copy';
        }
        if (!reduced && window.gsap) {
          gsap.fromTo(copyBtn, { scale: 0.86 }, { scale: 1, duration: 0.45, ease: 'back.out(2)' });
        }
        clearTimeout(copyBtn._t);
        copyBtn._t = setTimeout(() => { if (msg) msg.textContent = ''; }, 2600);
      });
    }
  }

  /* ---- boot ---- */
  function boot() {
    prepHero();
    fontsReady = true;
    maybeIntro();
    initFilterFallback();
    initShare();
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }
  initPageTransition();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  else boot();
})();
