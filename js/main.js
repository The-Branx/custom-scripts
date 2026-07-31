/* ============================================================
   ELEVIO GROUP — interactions & animation
   GSAP 3 + ScrollTrigger
   ============================================================ */

gsap.registerPlugin(ScrollTrigger);
// the engine is shared across pages, so some page's selectors won't exist on
// another (e.g. the home hero on a service page) — those are expected misses
gsap.config({ nullTargetWarn: false });

const $  = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isFinePointer  = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// Signals that the preloader is done and the page is being revealed. Sub-page
// hero intros (e.g. service.js) hook this to time their entrance. Fires once.
function signalRevealed() {
  if (window.__elevioRevealed) return;
  window.__elevioRevealed = true;
  document.dispatchEvent(new Event('elevio:revealed'));
}

/* ============================================================
   Split headings into masked lines
   ============================================================ */

function splitLines(el) {
  const text = el.textContent.trim().replace(/\s+/g, ' ');

  // Measure line breaks from the REAL text flow, not from inline-block word
  // boxes. Wrapping inline-block spans measures the inter-word whitespace and
  // per-box letter-spacing slightly wider than the final plain-text render in
  // some engines (Edge), so a word sitting near the container edge would be
  // pushed onto its own measured line — producing an extra masked line and a
  // stray vertical gap. A Range over the actual text node wraps exactly like
  // the final render in every browser.
  el.textContent = text;
  const node = el.firstChild;
  // width of the column while it still holds plain text — read it now, before
  // any nowrap child can push the element's min-content size around
  const columnW = el.clientWidth;
  const range = document.createRange();
  const threshold = (parseFloat(getComputedStyle(el).lineHeight) ||
                     parseFloat(getComputedStyle(el).fontSize) * 1.2) * 0.5;

  // Tokenise on every break opportunity the browser has, not just spaces — it
  // also breaks right after a hyphen or slash. Measuring whole space-delimited
  // words puts a word the browser split mid-way ("data-driven" → "data-" +
  // "driven") entirely on the line where it starts, so the rebuilt line ends up
  // wider than the container — and `.sl-inner` is `white-space: nowrap`, so it
  // can't wrap back and overflows instead. Narrow viewports hit this constantly
  // because the statement font-size clamp() bottoms out at 1.5rem while the
  // column keeps shrinking. Extra break points are harmless: if the browser
  // didn't break there, both tokens measure the same top and rejoin the line.
  const BREAK_AFTER = '-–—/';
  const tokens = [];
  for (let i = 0; i < text.length;) {
    if (text[i] === ' ') { i++; continue; }
    let j = i;
    while (j < text.length && text[j] !== ' ') {
      j++;
      if (BREAK_AFTER.includes(text[j - 1])) break;
    }
    tokens.push([i, j]);
    i = j;
  }

  const lines = [];
  let lastTop = null, line = null;
  tokens.forEach(tok => {
    range.setStart(node, tok[0]);
    range.setEnd(node, tok[1]);
    const top = range.getBoundingClientRect().top;
    if (lastTop === null || Math.abs(top - lastTop) > threshold) {
      line = []; lines.push(line); lastTop = top;
    }
    line.push(tok);
  });

  el.innerHTML = '';
  const paint = toks => text.slice(toks[0][0], toks[toks.length - 1][1]);
  const addLine = () => {
    const outer = document.createElement('span');
    outer.className = 'sl-line';
    const inner = document.createElement('span');
    inner.className = 'sl-inner';
    outer.appendChild(inner);
    el.appendChild(outer);
    return inner;
  };
  const inners = lines.map(toks => {
    const inner = addLine();
    // slice the original string so spacing and hyphens survive verbatim — a
    // join(' ') would insert a stray space at a mid-word break
    inner.textContent = paint(toks);
    return inner;
  });

  // FIT PASS — the grouping above is only as good as the metrics at the instant
  // it was measured. A webfont that swaps in after `document.fonts.ready` has
  // already resolved (iOS Safari does this readily) makes every glyph a few
  // percent wider than the plain text we measured, so a line that "fitted" no
  // longer does — and `.sl-inner` is `white-space: nowrap`, so it shoots out of
  // the column instead of re-wrapping.
  //
  // When that happens the whole grouping is stale, not just one line, so re-flow
  // from scratch against what actually renders: fill a line with tokens until
  // one no longer fits, then start the next — the same greedy pass a text engine
  // makes, so words land where plain text would have put them. Repairing line by
  // line instead would cascade (every word pushed down lengthens the next line)
  // and cost far more measurements than there are words.
  const fitRange = document.createRange();
  const widthOf = n2 => { fitRange.selectNodeContents(n2); return fitRange.getBoundingClientRect().width; };
  const limit = columnW + 0.5;

  if (inners.some(inner => widthOf(inner) > limit)) {
    const probe = inners[0];
    const reflowed = [];
    let cur = null;
    tokens.forEach(tok => {
      if (cur) {
        probe.textContent = paint(cur.concat([tok]));
        if (widthOf(probe) <= limit) { cur.push(tok); return; }
      }
      cur = [tok];
      reflowed.push(cur);
    });

    el.innerHTML = '';
    inners.length = 0;
    reflowed.forEach(toks => {
      const inner = addLine();
      inner.textContent = paint(toks);
      // a lone token wider than the column has nowhere to go — let that one wrap
      if (toks.length === 1 && widthOf(inner) > limit) inner.style.whiteSpace = 'normal';
      inners.push(inner);
    });
  }
  return inners;
}

function initSplitHeadings() {
  $$('.split-lines').forEach(el => {
    // remember the plain text so we can re-measure line breaks on resize
    el.dataset.slText = el.textContent.trim().replace(/\s+/g, ' ');
    const inners = splitLines(el);
    gsap.set(inners, { yPercent: 112 });
    gsap.to(inners, {
      yPercent: 0,
      duration: 1.1,
      ease: 'power4.out',
      stagger: 0.1,
      scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      // NB: we no longer swap back to plain text on complete — the measured
      // line wrapping is kept so there is no post-reveal reflow jump (e.g.
      // hyphenated words like "cross-functional" rebreaking). Resize re-splits.
    });
  });

  const resplit = els => {
    els.forEach(el => {
      if (!el.dataset.slText) return;
      el.textContent = el.dataset.slText;   // reset, then re-wrap at the new width
      splitLines(el);                        // new inners default to visible
    });
    if (els.length && window.ScrollTrigger) ScrollTrigger.refresh();
  };

  // does any masked line no longer fit the column it sits in?
  const overflowing = el => {
    const r = document.createRange();
    return $$('.sl-inner', el).some(inner => {
      if (getComputedStyle(inner).whiteSpace === 'normal') return false;  // already allowed to wrap
      r.selectNodeContents(inner);
      return r.getBoundingClientRect().width > inner.parentElement.clientWidth + 0.5;
    });
  };

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => resplit($$('.split-lines')), 200);
  });

  // `document.fonts.ready` resolves once the faces pending AT THAT MOMENT are
  // done — a face the layout only asks for later still lands after it, and every
  // line was then measured against the fallback's narrower glyphs. Re-measure
  // when that happens, but only for headings the swap actually broke: a re-split
  // builds fresh inners that default to visible, so doing it unconditionally
  // would drop the entrance animation on any page where a font loads late.
  // A frame's wait lets the swap reach layout before we read from it.
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', () => requestAnimationFrame(() => {
      resplit($$('.split-lines').filter(overflowing));
    }));
  }
}

/* ============================================================
   Preloader → hero intro
   ============================================================ */

// Fallback reveal for any page that has neither the homepage preloader nor its
// own .pt curtain — e.g. the style guide, or a page the client creates later.
// Injects a standard curtain (inline styles, so no CSS dependency), plays the
// same wipe as the sub-page reveal, and always clears `is-loading` so scrolling
// is never left locked. Mark is served from the public custom-scripts CDN.
const REVEAL_MARK = 'https://cdn.jsdelivr.net/gh/The-Branx/custom-scripts@v2/assets/footer-mark.svg';
function initGlobalReveal() {
  const clear = () => {
    document.documentElement.classList.remove('is-loading');
    signalRevealed();
  };
  if (prefersReduced || !window.gsap) { clear(); return; }

  const pt = document.createElement('div');
  pt.className = 'pt';
  pt.setAttribute('aria-hidden', 'true');
  Object.assign(pt.style, {
    position: 'fixed', inset: '0', zIndex: '998',
    display: 'grid', placeItems: 'center',
    background: 'var(--ink, #141517)',
    clipPath: 'inset(0% 0% 0% 0%)', willChange: 'clip-path'
  });
  const mark = document.createElement('span');
  mark.className = 'pt_mark';
  mark.innerHTML = '<img src="' + REVEAL_MARK + '" alt="" width="56" height="55" style="width:3.5rem;height:auto">';
  pt.appendChild(mark);
  document.body.appendChild(pt);

  let done = false;
  const reveal = () => {
    if (done) return;
    done = true;
    clear();
    gsap.timeline({ onComplete: () => pt.remove() })
      .to(mark, { autoAlpha: 0, scale: 0.7, duration: 0.4, ease: 'power2.in' }, 0)
      .to(pt, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: 'power4.inOut' }, 0.1);
  };

  if (document.readyState === 'complete') requestAnimationFrame(reveal);
  else window.addEventListener('load', () => requestAnimationFrame(reveal), { once: true });
  setTimeout(reveal, 1800);   // failsafe
}

// Global exit curtain — plays on EVERY page just before an internal navigation,
// regardless of whether the page authored a .pt (homepage, style guide and any
// future client page included). Reuses an existing .pt if present, otherwise
// injects a bare inline-styled panel (no CSS dependency). The wipe is a plain
// ink fill bottom → top (clip-path top inset 100% → 0%) — no mark, so it stays
// fast — then navigates. Owning exit here keeps the page scripts free of their
// own copies. No-op under reduced motion / no gsap.
function initGlobalExit() {
  if (prefersReduced || !window.gsap) return;

  let pt = null;
  const ensureCurtain = () => {
    if (pt) return;
    pt = $('.pt');
    if (pt) {
      // reused an authored curtain — hide its mark so the exit is a plain fill
      const m = $('.pt_mark', pt);
      if (m) gsap.set(m, { autoAlpha: 0 });
      return;
    }
    pt = document.createElement('div');
    pt.className = 'pt';
    pt.setAttribute('aria-hidden', 'true');
    Object.assign(pt.style, {
      position: 'fixed', inset: '0', zIndex: '998',
      background: 'var(--ink, #141517)', willChange: 'clip-path'
    });
    document.body.appendChild(pt);
  };

  let leaving = false;
  document.addEventListener('click', e => {
    if (leaving) { e.preventDefault(); return; }   // curtain already dropping
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || a.target === '_blank' || a.hasAttribute('download')) return;
    let url;
    try { url = new URL(a.href, location.href); } catch { return; }
    if (url.origin !== location.origin) return;        // external link
    if (url.pathname === location.pathname) return;     // same page (hash / self)

    e.preventDefault();
    leaving = true;
    ensureCurtain();
    const dest = a.href;
    gsap.set(pt, { display: 'block', clipPath: 'inset(100% 0% 0% 0%)' });
    gsap.timeline({ onComplete: () => { window.location.href = dest; } })
      .to(pt, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.45, ease: 'power4.inOut' });
  });

  // Back/forward cache restore: the browser snapshots the page mid-exit (curtain
  // down, `leaving` still true → clicks blocked). On a bfcache restore `load`
  // never re-fires, so nothing lifts the curtain — the page looks frozen. Reset
  // it here: re-enable navigation, clear any loading lock, hide the curtain.
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    leaving = false;
    document.documentElement.classList.remove('is-loading');
    const cur = pt || $('.pt');
    if (cur) { gsap.killTweensOf(cur); cur.style.display = 'none'; }
  });
}

function initPreloader() {
  const pre   = $('.preloader');
  const veil  = $('.loadveil');
  const count = $('.preloader_count');
  const mark  = $('.preloader_mark');

  // the counter preloader is homepage-only; sub-pages reveal via a .pt curtain
  // that their page script animates (see service.js). A page with NO preloader
  // and NO curtain — the style guide, or any page the client creates later —
  // has nothing to reveal it, so inject a standard curtain and play it here.
  if (!pre) {
    if (!$('.pt')) initGlobalReveal();
    return;
  }

  if (prefersReduced) {
    document.documentElement.classList.remove('is-loading');
    pre.style.display = veil.style.display = 'none';
    signalRevealed();
    return;
  }

  window.scrollTo(0, 0);

  const spin = gsap.to(mark, { rotation: 360, duration: 2.4, repeat: -1, ease: 'none' });
  gsap.to('.pw_in', { y: 0, duration: 1, ease: 'power4.out', stagger: 0.1, delay: 0.15 });

  const progress = { v: 0 };
  const counting = new Promise(res => {
    gsap.to(progress, {
      v: 100,
      duration: 0.7,
      ease: 'power2.inOut',
      onUpdate: () => {
        count.textContent = String(Math.round(progress.v)).padStart(2, '0');
        gsap.set('.preloader_bar-fill', { scaleX: progress.v / 100 });
      },
      onComplete: res
    });
  });

  // The homepage LCP is the hero copy, hidden behind this curtain until the exit
  // plays — so the reveal timing IS the LCP. Reveal right after the counter (which
  // is trimmed to 0.7s) and don't gate on window.load (it fires well before the
  // counter anyway). Exit durations below are also shortened to cut mobile LCP.
  counting.then(() => {
    spin.kill();

    // freeze hero/nav start states, then drop the loading class
    gsap.set('.site-nav', { y: -24, autoAlpha: 0 });
    gsap.set('.hero_foot', { y: 30, autoAlpha: 0 });
    // y:0 clears the px offset GSAP parses from the `html.is-loading` CSS transform
    gsap.set('.hline_in', { y: 0, yPercent: 112 });
    gsap.set('.hero_kick', { scale: 1.14 });
    document.documentElement.classList.remove('is-loading');
    signalRevealed();
    // 'flex' — the preloader centers its content with flexbox; forcing
    // 'block' here would snap the logo to the top during the exit
    pre.style.display = 'flex';
    veil.style.display = 'block';

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    // exit mirrors the entrance: word lines sink back into their masks,
    // and the panel only moves once the center content is fully gone
    tl.to(mark, { rotation: '+=200', scale: 0, duration: 0.4, ease: 'back.in(1.6)' })
      .to('.pw_in', { y: '112%', duration: 0.4, ease: 'power2.in', stagger: { each: 0.05, from: 'end' } }, '<')
      .to('.preloader_meta, .preloader_bar', { autoAlpha: 0, duration: 0.25 }, '<')
      .to(pre, { yPercent: -100, duration: 0.7, ease: 'power4.inOut' }, '+=0.02')
      .to(veil, { yPercent: -100, duration: 0.7, ease: 'power4.inOut' }, '<0.12')
      .set([pre, veil], { display: 'none' })
      .to('.hero_kick', { scale: 1, duration: 1.7, ease: 'expo.out' }, 0.7)
      .to('.hline_in', { yPercent: 0, duration: 1.15, ease: 'power4.out', stagger: 0.13 }, 0.85)
      .to('.site-nav', { y: 0, autoAlpha: 1, duration: 0.8 }, 1.05)
      .to('.hero_foot', { y: 0, autoAlpha: 1, duration: 0.9 }, 1.15);
  });
}

/* ============================================================
   Navbar — scroll state + animated dropdowns
   ============================================================ */

function initNav() {
  const nav = $('#siteNav');
  const cluster = $('#navCluster');
  const dropdown = $('#navDropdown');
  const triggers = $$('.nav-trigger');
  const panels = Object.fromEntries($$('.nav-panel').map(p => [p.dataset.panel, p]));

  let current = null;
  let closeTimer = null;

  /* --- scrolled state ---
     The nav stays visible on scroll across every page (it never auto-hides);
     only the frosted glass bar fades in once past the top. On the homepage the
     preloader leaves an inline transform on .site-nav, so the old `.is-hidden`
     hide-on-scroll never took effect there anyway — this keeps every page
     consistent with that always-visible behaviour. */
  window.addEventListener('scroll', () => {
    nav.classList.toggle('is-scrolled', window.scrollY > 70);
  }, { passive: true });

  /* --- dropdown engine ---
     Bulletproof rules to avoid the old "collapse to a white dot" glitch:
       1. Every transition first kills any in-flight tween on the dropdown, so a
          stale fade/morph (and its onComplete) can never clobber a fresh open.
       2. width/height are NEVER cleared while the panel is visible — the only
          thing that ever zeroed the box was a late clearProps from a previous
          close landing after a new open. We just overwrite them on each open.
       3. Panel visibility is resolved entirely inside open() (show target, hide
          the rest, strip any leftover inline opacity/visibility), so close()
          never has to touch the panels and races there are impossible. */
  function animateLinks(panel, delay = 0.08) {
    gsap.fromTo(panel.children,
      { y: 14, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.055, ease: 'power3.out', delay, overwrite: 'auto' });
  }

  function showPanel(name) {
    Object.entries(panels).forEach(([key, p]) => {
      p.classList.toggle('is-current', key === name);
      gsap.set(p, { clearProps: 'opacity,visibility' });   // never leave an inline hide behind
    });
  }

  function open(name) {
    clearTimeout(closeTimer);
    if (current === name) return;
    const prev = current;
    current = name;

    triggers.forEach(t => {
      const active = t.dataset.menu === name;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-expanded', active);
    });

    const panel = panels[name];
    showPanel(name);
    const w = panel.offsetWidth;
    const h = panel.offsetHeight;

    dropdown.setAttribute('aria-hidden', 'false');
    gsap.killTweensOf(dropdown);

    if (!prev) {
      gsap.set(dropdown, { width: w, height: h, transformOrigin: 'top right' });
      gsap.fromTo(dropdown,
        { autoAlpha: 0, y: -14, scale: 0.96 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.42, ease: 'power3.out' });
    } else {
      gsap.set(dropdown, { autoAlpha: 1, y: 0, scale: 1 });
      gsap.to(dropdown, { width: w, height: h, duration: 0.42, ease: 'power3.inOut' });
    }
    animateLinks(panel, prev ? 0.08 : 0.12);
  }

  function close() {
    if (!current) return;
    current = null;
    triggers.forEach(t => { t.classList.remove('is-active'); t.setAttribute('aria-expanded', 'false'); });
    dropdown.setAttribute('aria-hidden', 'true');
    gsap.killTweensOf(dropdown);
    // fade/scale out only — width/height stay put (hidden box, harmless) and are
    // overwritten on the next open, so there is nothing to race against.
    gsap.to(dropdown, { autoAlpha: 0, y: -10, scale: 0.97, duration: 0.3, ease: 'power2.in' });
  }

  function scheduleClose() {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(close, 220);
  }

  triggers.forEach(t => {
    t.addEventListener('mouseenter', () => open(t.dataset.menu));
    t.addEventListener('focus', () => open(t.dataset.menu));
    // click always opens (hover may already have) — closing is handled by
    // mouseleave, outside click and Escape, so hover+click never fight
    t.addEventListener('click', () => open(t.dataset.menu));
  });
  cluster.addEventListener('mouseenter', () => clearTimeout(closeTimer));
  cluster.addEventListener('mouseleave', scheduleClose);
  // belt-and-suspenders: also keep alive while pointer is over the dropdown itself
  dropdown.addEventListener('mouseenter', () => clearTimeout(closeTimer));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.addEventListener('click', e => { if (!cluster.contains(e.target)) close(); });
  $$('.nav-panel a').forEach(a => a.addEventListener('click', close));
}

/* ============================================================
   Hero — WebGL "silk flow" shader
   domain-warped fbm over the brand blue, bent by the cursor and
   rippled by clicks. Colours sampled from the reference artwork.
   ============================================================ */

function initSilkShader(canvasSel, sectionSel) {
  const canvas = $(canvasSel);
  const section = $(sectionSel);
  if (!canvas || !section) return;

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false })
          || canvas.getContext('experimental-webgl');

  // graceful fallback — a static brand-tinted gradient if WebGL is missing
  if (!gl) {
    canvas.style.background =
      'radial-gradient(70% 90% at 35% 30%, #C9A8DE 0%, rgba(201,168,222,0) 55%),' +
      'radial-gradient(60% 80% at 75% 70%, #8FD3DC 0%, rgba(143,211,220,0) 55%),' +
      'linear-gradient(120deg, #3D699C, #7E7FB4 55%, #3D699C)';
    return;
  }

  const VERT = `
    attribute vec2 aPos;
    void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
  `;

  const FRAG = `
    precision highp float;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec2 uMouse;     // 0..1, gl y-up, smoothed
    uniform float uHover;    // 0..1

    vec2 hash2(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
                     dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
                 mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
                     dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
      return v;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / uRes.xy;
      float aspect = uRes.x / uRes.y;
      vec2 p = vec2(uv.x * aspect, uv.y);
      vec2 m = vec2(uMouse.x * aspect, uMouse.y);

      // rotate, then compress one axis so the noise stretches into long,
      // soft, brushed streaks (silk / light-trails, not water)
      float a = -0.7;
      mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
      vec2 ps = rot * p;
      ps = vec2(ps.x * 0.36, ps.y * 2.8);

      float t = uTime * 0.16;

      // the warp scrolls so the streaks visibly drift on their own; higher
      // frequency gives crisper definition (less blur)
      vec2 r = vec2(fbm(ps * 1.5 + vec2(t * 0.6, t)),
                    fbm(ps * 1.5 + vec2(4.0, 1.0) - t * 0.9));

      // cursor force: bend the streaks toward the pointer + soft bloom
      vec2 toM = m - p;
      float md = length(toM);
      float mInf = exp(-md * 3.4) * (0.22 + uHover * 0.7);
      r += normalize(toM + 1e-4) * mInf * 0.6;

      float f = fbm(ps * 2.0 + r * 1.0);
      float g = fbm(ps * 2.0 + r * 0.6 + vec2(2.5, 1.0));

      // drifting focal masses — crisp, and they travel noticeably so the
      // field keeps moving even with no cursor present
      vec2 e1 = rot * (p - vec2(0.42 * aspect + 0.26 * sin(t * 0.6), 0.58 + 0.18 * cos(t * 0.5)));
      e1.x *= 0.34;
      float blobV = exp(-dot(e1, e1) * 7.0);
      vec2 e2 = rot * (p - vec2(0.70 * aspect + 0.28 * cos(t * 0.5), 0.40 + 0.20 * sin(t * 0.6)));
      e2.x *= 0.32;
      float blobC = exp(-dot(e2, e2) * 8.0);

      // brighter than the original, but kept to a readable mid-tone so the
      // white headline stays legible; colour lives in the streaks + masses
      vec3 base    = vec3(0.239, 0.412, 0.612);  // brand deep blue #3D699C
      vec3 violet  = vec3(0.64, 0.45, 0.92);
      vec3 magenta = vec3(0.94, 0.58, 0.89);
      vec3 cyan    = vec3(0.56, 0.91, 0.96);
      vec3 light   = vec3(0.97, 0.97, 1.0);

      vec3 col = base;
      col = mix(col, violet,  smoothstep(0.34, 0.74, f * 0.5 + 0.5));
      col = mix(col, cyan,    smoothstep(0.48, 0.88, g * 0.5 + 0.5) * 0.8);
      col = mix(col, magenta, smoothstep(0.58, 0.96, (f + g) * 0.4 + 0.55) * 0.9);
      // drifting focal masses — coloured, not white, so they read as forms
      // drifting focal masses — coloured, not white, so they read as forms
      col = mix(col, magenta, blobV * 0.5);
      col = mix(col, cyan,    blobC * 0.55);
      // restrained highlights only on the brightest crests
      col = mix(col, light,   smoothstep(0.74, 0.98, f * 0.5 + 0.5) * 0.7);

      col += light * mInf * 0.14 * (0.4 + uHover);
      col += hash2(uv * uRes).x * 0.015;   // anti-banding grain
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  // fullscreen triangle
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const U = n => gl.getUniformLocation(prog, n);
  const uRes = U('uRes'), uTime = U('uTime'), uMouse = U('uMouse'), uHover = U('uHover');

  // Render below native res — a soft ambient gradient shader doesn't need full
  // DPR, and this cuts per-frame GPU/main-thread cost ~2-3x on slow mobile (a
  // top cause of the Lighthouse TBT blow-up). Barely perceptible on a blur field.
  // Cap the shader's backing resolution to an absolute width, so large desktop
  // viewports don't multiply the per-frame cost. It's a soft gradient field, so
  // upscaling to full size is invisible — but it keeps every frame cheap on slow
  // CPUs (the residual desktop Total Blocking Time). Longest edge ~800px.
  const MAXW = 800;
  let W = 0, H = 0;
  function resize() {
    const r = section.getBoundingClientRect();
    const s = Math.min(1, MAXW / Math.max(r.width, 1));
    W = Math.max(1, Math.floor(r.width * s));
    H = Math.max(1, Math.floor(r.height * s));
    canvas.width = W; canvas.height = H;
    gl.viewport(0, 0, W, H);
  }
  resize();
  window.addEventListener('resize', resize);

  // interaction state
  const mouse = { tx: 0.5, ty: 0.55, x: 0.5, y: 0.55 };
  let hoverTarget = 0, hover = 0;

  function setMouse(e) {
    const r = section.getBoundingClientRect();
    mouse.tx = (e.clientX - r.left) / r.width;
    mouse.ty = 1.0 - (e.clientY - r.top) / r.height;
    hoverTarget = 1;
  }
  section.addEventListener('pointermove', setMouse);
  section.addEventListener('pointerenter', () => { hoverTarget = 1; });
  section.addEventListener('pointerleave', () => { hoverTarget = 0; });

  const start = performance.now();
  function draw(t, smooth) {
    if (smooth) {
      mouse.x += (mouse.tx - mouse.x) * 0.06;
      mouse.y += (mouse.ty - mouse.y) * 0.06;
      hover += (hoverTarget - hover) * 0.05;
    }
    gl.uniform2f(uRes, W, H);
    gl.uniform1f(uTime, t);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uHover, hover);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  if (prefersReduced) {
    draw(14.0, false);   // one settled static frame
    return;
  }

  // Cap to ~30fps and only run while the hero is on-screen. A perpetual 60fps
  // rAF at full res is what pins the main thread busy (huge TBT) on slow mobile;
  // stopping it off-screen + halving the frame rate lets the page reach idle.
  let rafId = null, lastDraw = 0;
  function frame(now) {
    rafId = requestAnimationFrame(frame);
    if (now - lastDraw < 33) return;   // ~30fps
    lastDraw = now;
    draw((performance.now() - start) / 1000, true);
  }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { if (rafId === null) { lastDraw = 0; rafId = requestAnimationFrame(frame); } }
    else if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
  }).observe(section);
}

/* ============================================================
   Section 2 — expertise cards build-in
   ============================================================ */

function initExpertise() {
  const grid = $('.expertise_grid');
  const cards = $$('.exp-card');
  if (!grid || prefersReduced) return;

  const strokes = $$('.exp-card .i-stroke');
  strokes.forEach(el => {
    const len = el.getTotalLength();
    el.style.strokeDasharray = len;
    el.style.strokeDashoffset = len;
  });

  gsap.set(cards, { clipPath: 'inset(100% 0% 0% 0%)' });
  cards.forEach(card => {
    gsap.set($$('.i-fill', card), { scale: 0, transformOrigin: '50% 50%' });
    gsap.set($('.exp-card_num', card), { autoAlpha: 0, rotationX: -90 });
    gsap.set($('.exp-card_body', card), { y: 34, autoAlpha: 0 });
  });

  const tl = gsap.timeline({
    scrollTrigger: { trigger: grid, start: 'top 72%', once: true },
    onComplete: () => gsap.set(cards, { clearProps: 'clipPath' })
  });

  cards.forEach((card, i) => {
    const at = i * 0.18;
    const cardStrokes = $$('.i-stroke', card);
    tl.to(card, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.05, ease: 'expo.out' }, at);
    if (cardStrokes.length) tl.to(cardStrokes, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut', stagger: 0.07 }, at + 0.25);
    tl.to($$('.i-fill', card), { scale: 1, duration: 0.7, ease: 'back.out(2.2)', stagger: 0.05 }, at + 0.4)
      .to($('.exp-card_num', card), { autoAlpha: 1, rotationX: 0, duration: 0.7, ease: 'back.out(1.8)' }, at + 0.45)
      .to($('.exp-card_body', card), { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out' }, at + 0.5);
  });
}

/* ============================================================
   Section 3 — scroll-aware marquee + synaptic-firing network
   ============================================================ */

function initMarquee() {
  const track = $('.marquee_track');
  if (!track || prefersReduced) return;
  const group = $('.marquee_group');

  let x = 0;
  let targetDir = -1;   // scroll down → left
  let dir = -1;
  let boost = 0;
  const BASE = 90;      // px / s

  let lastY = window.scrollY;
  let lastT = performance.now();
  window.addEventListener('scroll', () => {
    const now = performance.now();
    const dy = window.scrollY - lastY;
    if (dy !== 0) targetDir = dy > 0 ? -1 : 1;
    boost = Math.min(boost + Math.abs(dy / Math.max(now - lastT, 1)) * 0.9, 4);
    lastY = window.scrollY;
    lastT = now;
  }, { passive: true });

  let wrapFn = gsap.utils.wrap(-group.offsetWidth, 0);
  window.addEventListener('resize', () => { wrapFn = gsap.utils.wrap(-group.offsetWidth, 0); });

  const tick = (time, deltaMS) => {
    const dt = Math.min(deltaMS, 64) / 1000;
    dir += (targetDir - dir) * 0.055;
    boost *= 0.95;
    x = wrapFn(x + dir * BASE * (1 + boost) * dt);
    gsap.set(track, { x });
  };
  // Only tick while the marquee is on-screen so GSAP's ticker can idle otherwise
  // (this ran every frame forever, keeping the main thread from ever settling).
  let running = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { gsap.ticker.add(tick); running = true; }
    else if (!e.isIntersecting && running) { gsap.ticker.remove(tick); running = false; }
  }, { rootMargin: '150px' }).observe(track);
}

function initSynapse() {
  const section = $('.section_pulse');
  const canvas = $('.pulse_canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  // neuron / connection colours — white plus the two pinks
  const COLORS = [
    [255, 255, 255],  // white
    [196, 121, 208],  // #C479D0
    [217, 166, 208]   // #D9A6D0
  ];

  let W = 0, H = 0;
  let base = null;
  const nodes = [];         // neurons (soma + dendrites)
  let connections = [];     // { a, b, off } curved synaptic links
  const signals = [];       // travelling impulses
  const sparkles = [];      // drifting white motes (brand sparkle spray)
  let fireTimer = 1.2;

  // deep brand-blue field with pink blooms (the swooshes) so the glowing
  // neurons read like the reference while staying on-brand
  function paintBase() {
    base = document.createElement('canvas');
    base.width = Math.ceil(W * dpr);
    base.height = Math.ceil(H * dpr);
    const b = base.getContext('2d');
    b.scale(dpr, dpr);
    // brand blue gradient, left → right
    const lin = b.createLinearGradient(0, 0, W, 0);
    lin.addColorStop(0, '#3D699C');
    lin.addColorStop(1, '#95BCDA');
    b.fillStyle = lin; b.fillRect(0, 0, W, H);
  }

  // a neuron's dendrites: several tapering, slightly wandering tendrils
  function makeDendrites() {
    const branches = [];
    const B = Math.round(gsap.utils.random(4, 7));
    for (let k = 0; k < B; k++) {
      let ang = gsap.utils.random(0, Math.PI * 2);
      const len = gsap.utils.random(30, 100);
      const S = 5, step = len / S;
      let x = 0, y = 0;
      const seg = [{ x: 0, y: 0, w: 1 }];
      for (let s = 1; s <= S; s++) {
        ang += gsap.utils.random(-0.4, 0.4);
        x += Math.cos(ang) * step;
        y += Math.sin(ang) * step;
        seg.push({ x, y, w: 1 - s / S });
      }
      branches.push(seg);
    }
    return branches;
  }

  function build() {
    nodes.length = 0;
    // fewer, larger neurons read as organic cells, not a dot grid
    const count = Math.max(7, Math.min(16, Math.round(W / 130)));
    for (let i = 0; i < count; i++) {
      nodes.push({
        u: (i + 0.5) / count + gsap.utils.random(-0.5, 0.5) / count,
        v: gsap.utils.random(0.16, 0.84),
        r: gsap.utils.random(3.5, 7),
        col: COLORS[Math.floor(Math.random() * COLORS.length)],
        phase: Math.random() * Math.PI * 2,
        amp: gsap.utils.random(4, 10),
        speed: gsap.utils.random(0.1, 0.26),
        den: makeDendrites(),
        swayPh: Math.random() * Math.PI * 2,
        swaySpd: gsap.utils.random(0.2, 0.5),
        x: 0, y: 0,
        fire: 0
      });
    }
  }

  function buildSparkles() {
    sparkles.length = 0;
    const count = Math.max(28, Math.min(90, Math.round(W / 22)));
    for (let i = 0; i < count; i++) {
      sparkles.push({
        x: W * (0.5 + gsap.utils.random(-0.4, 0.4)),
        y: gsap.utils.random(0, H),
        r: gsap.utils.random(0.6, 2.0),
        ph: Math.random() * Math.PI * 2,
        tw: gsap.utils.random(0.6, 1.8),
        vy: gsap.utils.random(3, 11)
      });
    }
  }

  // wire each neuron to its nearest neighbours with a gently curved axon
  function buildConnections() {
    connections = [];
    const seen = new Set();
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const order = nodes
        .map((n, j) => ({ j, d: j === i ? Infinity : Math.hypot((a.u - n.u) * W, (a.v - n.v) * H) }))
        .sort((p, q) => p.d - q.d);
      for (let m = 0; m < Math.min(3, order.length - 1); m++) {
        if (order[m].d > W * 0.3) break;
        const j = order[m].j;
        const key = Math.min(i, j) + '-' + Math.max(i, j);
        if (!seen.has(key)) {
          seen.add(key);
          connections.push({
            a: Math.min(i, j), b: Math.max(i, j),
            off: gsap.utils.random(-0.2, 0.2),
            col: COLORS[Math.floor(Math.random() * COLORS.length)]
          });
        }
      }
    }
  }

  // quadratic-bezier control point for a connection, from live positions
  function ctrlOf(c) {
    const A = nodes[c.a], B = nodes[c.b];
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    const dx = B.x - A.x, dy = B.y - A.y;
    return { x: mx - dy * c.off, y: my + dx * c.off };
  }
  function bez(p0, p1, p2, t) {
    const mt = 1 - t;
    return { x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
             y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y };
  }

  function incident(i) { return connections.filter(c => c.a === i || c.b === i); }

  // fire an impulse from a neuron along one of its synapses
  function emit(from, gen, exclude) {
    const opts = incident(from).filter(c => (c.a === from ? c.b : c.a) !== exclude);
    if (!opts.length) return;
    const c = opts[Math.floor(Math.random() * opts.length)];
    const to = c.a === from ? c.b : c.a;
    signals.push({ from, to, c, t: 0, dur: gsap.utils.random(1.1, 1.9), gen });  // slower
    nodes[from].fire = 1;
  }

  function resize() {
    W = section.offsetWidth;
    H = section.offsetHeight;
    canvas.width = Math.ceil(W * dpr);
    canvas.height = Math.ceil(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintBase();
    build();
    buildSparkles();
    buildConnections();
  }
  resize();
  window.addEventListener('resize', resize);

  // cursor wakes nearby neurons into firing
  const mouse = { px: -9999, py: -9999 };
  section.addEventListener('pointermove', e => {
    const r = section.getBoundingClientRect();
    mouse.px = e.clientX - r.left;
    mouse.py = e.clientY - r.top;
  });
  section.addEventListener('pointerleave', () => { mouse.px = mouse.py = -9999; });

  function render(time, dt) {
    ctx.drawImage(base, 0, 0, W, H);

    for (const n of nodes) {
      n.x = n.u * W + Math.sin(time * n.speed + n.phase) * n.amp;
      n.y = n.v * H + Math.cos(time * n.speed * 0.8 + n.phase) * n.amp * 0.7;
    }
    if (mouse.px > -9998) {
      for (const n of nodes) {
        const d = Math.hypot(n.x - mouse.px, n.y - mouse.py);
        if (d < 120) n.fire = Math.max(n.fire, 1 - d / 120);
      }
    }

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // dendrites — tapering tendrils, gently swaying, glowing when firing
    for (const n of nodes) {
      const [cr, cg, cb] = n.col;
      const a0 = 0.10 + 0.35 * n.fire;
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(Math.sin(time * n.swaySpd + n.swayPh) * 0.05);
      for (const seg of n.den) {
        for (let s = 0; s < seg.length - 1; s++) {
          const p = seg[s], q = seg[s + 1];
          ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${a0 * p.w})`;
          ctx.lineWidth = 2.4 * p.w + 0.3;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // curved synaptic links between neurons
    for (const c of connections) {
      const na = nodes[c.a], nb = nodes[c.b];
      const ctrl = ctrlOf(c);
      const glow = Math.max(na.fire, nb.fire);
      const [lr, lg, lb] = c.col;
      ctx.strokeStyle = `rgba(${lr}, ${lg}, ${lb}, ${0.06 + glow * 0.5})`;
      ctx.lineWidth = 0.6 + glow * 1.8;
      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y, nb.x, nb.y);
      ctx.stroke();
    }

    // travelling impulses (slow), following the curved axon
    if (dt > 0) for (let i = signals.length - 1; i >= 0; i--) {
      const s = signals[i];
      s.t += dt / s.dur;
      const e = Math.min(Math.max(s.t, 0), 1);
      const A = nodes[s.c.a], B = nodes[s.c.b], ctrl = ctrlOf(s.c);
      const param = s.from === s.c.a ? e : 1 - e;
      const pt = bez(A, ctrl, B, param);
      const grd = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 9);
      grd.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grd.addColorStop(0.4, 'rgba(217, 166, 208, 0.5)');
      grd.addColorStop(1, 'rgba(217, 166, 208, 0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
      ctx.fill();

      if (s.t >= 1) {
        nodes[s.to].fire = 1;
        // cascade — rarer + shallower so firing stays sparse
        if (s.gen < 2 && Math.random() < 0.4) emit(s.to, s.gen + 1, s.from);
        signals.splice(i, 1);
      }
    }

    // soma — breathing glow halo + bright core, spiking when firing
    for (const n of nodes) {
      const [cr, cg, cb] = n.col;
      const breathe = 0.4 + 0.22 * Math.sin(time * 0.9 + n.phase);
      const intensity = Math.min(1, breathe + n.fire);
      const hr = n.r * (3.0 + n.fire * 4.5);
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, hr);
      g.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${0.5 * intensity})`);
      g.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(n.x, n.y, hr, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${0.5 + 0.45 * n.fire})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r * (0.8 + n.fire * 0.5), 0, Math.PI * 2);
      ctx.fill();

      if (dt > 0) n.fire *= 0.94;   // slower decay
    }

    // drifting white sparkle spray
    for (const sp of sparkles) {
      if (dt > 0) {
        sp.y -= sp.vy * dt;
        sp.x += Math.sin(time * 0.5 + sp.ph) * 0.15;
        if (sp.y < -4) { sp.y = H + 4; sp.x = W * (0.5 + gsap.utils.random(-0.4, 0.4)); }
      }
      const a = 0.2 + 0.7 * Math.abs(Math.sin(time * sp.tw + sp.ph));
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  if (prefersReduced) {
    render(0, 0);   // one settled static frame
    return;
  }

  const tick = (time, deltaMS) => {
    const dt = Math.min(deltaMS, 64) / 1000;

    // spontaneous firings — sparse, so the network fires now and then
    fireTimer -= dt;
    if (fireTimer <= 0 && nodes.length) {
      emit(Math.floor(Math.random() * nodes.length), 0, -1);
      fireTimer = gsap.utils.random(1.6, 3.2);
    }

    render(time, dt);
  };
  // Add/remove the ticker on viewport entry so it is fully idle off-screen.
  // Before, it early-returned when off-screen but the ticker still fired every
  // frame forever — keeping GSAP's rAF alive and the main thread never settling.
  let running = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { gsap.ticker.add(tick); running = true; }
    else if (!e.isIntersecting && running) { gsap.ticker.remove(tick); running = false; }
  }, { rootMargin: '100px' }).observe(section);
}

/* ============================================================
   Section 5 — stat counters
   ============================================================ */

function initCounters() {
  $$('.stat').forEach((el, i) => {
    const num = $('.stat_num', el);
    const target = +num.dataset.value;
    const prefix = num.dataset.prefix || '';
    const suffix = num.dataset.suffix || '';

    ScrollTrigger.create({
      trigger: el,
      start: 'top 88%',
      once: true,
      onEnter: () => {
        const o = { v: 0 };
        gsap.to(o, {
          v: target,
          duration: 1.8,
          delay: i * 0.1,
          ease: 'power3.out',
          onUpdate: () => { num.textContent = prefix + Math.round(o.v) + suffix; },
          onComplete: () => gsap.fromTo(num, { scale: 1.04 }, { scale: 1, duration: 0.4, ease: 'power2.out' })
        });
      }
    });
  });
}

/* ============================================================
   Generic reveals + magnetic buttons
   ============================================================ */

function initReveals() {
  $$('[data-reveal]').forEach(el => {
    gsap.fromTo(el,
      { y: 32, autoAlpha: 0 },
      {
        y: 0, autoAlpha: 1, duration: 1, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        onComplete: () => gsap.set(el, { clearProps: 'all' })
      });
  });
}

/* Section 4 — blurred-dots image drifts up as the section scrolls (parallax) */
function initServicesParallax() {
  if (prefersReduced) return;
  const img = document.querySelector('.services_media img');
  if (!img) return;
  const mm = gsap.matchMedia();
  mm.add('(min-width: 1101px)', () => {
    // image is rotated 180deg (see CSS) — keep that rotation and drift the
    // cluster up as the media window crosses the viewport:
    // starts mostly in view (yPercent 20) and rises past its natural position (-30).
    // Big travel is safe — `.section_services` is overflow:clip so it's cropped at the
    // section edge. Triggered on the media window so the full sweep is on screen.
    gsap.fromTo(img,
      { yPercent: 20, rotation: 180 },
      {
        yPercent: -30,
        rotation: 180,
        ease: 'none',
        // scrub: <seconds> instead of true — the image lags and eases toward the
        // scroll position, giving the drift a small, smooth catch-up delay.
        scrollTrigger: { trigger: '.services_media', start: 'top bottom', end: 'bottom top', scrub: 1 }
      });
  });
}

function initMagnetic() {
  if (!isFinePointer || prefersReduced) return;
  $$('.magnetic').forEach(btn => {
    const xTo = gsap.quickTo(btn, 'x', { duration: 0.35, ease: 'power3' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.35, ease: 'power3' });
    btn.addEventListener('pointermove', e => {
      const r = btn.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.32);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.42);
    });
    btn.addEventListener('pointerleave', () => {
      gsap.to(btn, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.35)' });
    });
  });
}

/* ============================================================
   Custom cursor — instant dot + lagging ring
   ============================================================ */

function initCursor() {
  const cursor = $('#cursor');
  if (!cursor || !isFinePointer || prefersReduced) return;
  const ring = $('.cursor_ring', cursor);
  const dot = $('.cursor_dot', cursor);

  document.documentElement.classList.add('has-cursor');

  // dot tracks the pointer almost exactly; the ring trails behind for weight
  const dotX = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3' });
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3' });
  const ringX = gsap.quickTo(ring, 'x', { duration: 0.5, ease: 'power3' });
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.5, ease: 'power3' });

  window.addEventListener('pointermove', e => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    dotX(e.clientX); dotY(e.clientY);
    ringX(e.clientX); ringY(e.clientY);
  }, { passive: true });

  // grow over anything clickable
  const hoverSel = 'a, button, input, .magnetic, .exp-card, .service-row, .blog-card, .nav-trigger';
  document.addEventListener('pointerover', e => {
    if (e.target.closest(hoverSel)) cursor.classList.add('is-hover');
  });
  document.addEventListener('pointerout', e => {
    if (e.target.closest(hoverSel) && !e.relatedTarget?.closest(hoverSel)) cursor.classList.remove('is-hover');
  });
  window.addEventListener('pointerdown', () => cursor.classList.add('is-down'));
  window.addEventListener('pointerup', () => cursor.classList.remove('is-down'));
  document.addEventListener('mouseleave', () => cursor.classList.remove('is-hover'));
}

/* ============================================================
   Mobile menu (burger)
   ============================================================ */

function initMobileMenu() {
  const burger = $('.nav-burger');
  const menu = $('#mobileMenu');
  if (!burger || !menu) return;
  const nav = $('#siteNav');
  let open = false;

  const tl = gsap.timeline({ paused: true })
    .set(menu, { visibility: 'visible' })
    .to(menu, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.65, ease: 'power4.inOut' })
    .fromTo('.mobile-menu_group, .mobile-menu_cta',
      { y: 36, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.07, ease: 'power3.out' }, '-=0.22');

  function toggle(force) {
    const next = typeof force === 'boolean' ? force : !open;
    if (next === open) return;
    open = next;
    burger.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.classList.toggle('menu-open', open);
    nav.classList.remove('is-hidden');
    document.documentElement.classList.toggle('menu-locked', open);
    menu.setAttribute('aria-hidden', String(!open));
    if (open) tl.timeScale(1).play();
    else tl.timeScale(1.5).reverse();
  }

  burger.addEventListener('click', () => toggle());
  $$('.mobile-menu a').forEach(a => a.addEventListener('click', () => toggle(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
  window.addEventListener('resize', () => { if (window.innerWidth > 720) toggle(false); });
}

/* ============================================================
   Footer subscribe form
   ============================================================ */

function initSubscribe() {
  const form = $('#subForm');
  if (!form) return;
  const input = $('#subEmail');
  const btn = $('.sub-form_button');
  const label = $('.sub-form_button-label');
  const msg = $('.sub-form_msg');
  let busy = false;

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (busy) return;
    const email = input.value.trim();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

    if (!valid) {
      form.classList.add('is-error');
      input.setAttribute('aria-invalid', 'true');
      msg.classList.remove('is-ok');
      msg.textContent = email ? 'HMM — THAT EMAIL LOOKS OFF. TYPO?' : 'WE NEED AN EMAIL TO SEND BRIEFS TO.';
      gsap.fromTo(form, { x: 0 }, { keyframes: [{ x: -9 }, { x: 8 }, { x: -5 }, { x: 3 }, { x: 0 }], duration: 0.45, ease: 'power2.out' });
      input.focus();
      return;
    }

    busy = true;
    form.classList.remove('is-error');
    input.removeAttribute('aria-invalid');
    msg.textContent = '';
    label.textContent = 'Sending';

    gsap.delayedCall(0.7, () => {
      btn.classList.add('is-success');
      label.textContent = "You're in ✦";
      msg.classList.add('is-ok');
      msg.textContent = 'FIRST BRIEF LANDS IN YOUR INBOX SOON.';
      input.value = '';
      input.placeholder = 'Welcome aboard';
      starBurst(btn);

      gsap.delayedCall(4, () => {
        btn.classList.remove('is-success');
        label.textContent = 'Subscribe';
        input.placeholder = 'Enter your email address';
        msg.textContent = '';
        msg.classList.remove('is-ok');
        busy = false;
      });
    });
  });

  function starBurst(origin) {
    if (prefersReduced) return;
    const r = origin.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    for (let i = 0; i < 7; i++) {
      const s = document.createElement('span');
      s.className = 'sub-star';
      s.textContent = '✦';
      s.style.left = cx + 'px';
      s.style.top = cy + 'px';
      s.style.color = i % 2 ? '#D9A6D0' : '#95BCDA';
      document.body.appendChild(s);
      const ang = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
      const d = gsap.utils.random(46, 92);
      gsap.fromTo(s,
        { x: 0, y: 0, scale: 0.4, opacity: 1, rotation: 0 },
        {
          x: Math.cos(ang) * d, y: Math.sin(ang) * d - 18,
          scale: gsap.utils.random(0.8, 1.4), rotation: gsap.utils.random(-180, 180),
          opacity: 0, duration: gsap.utils.random(0.7, 1.1), ease: 'power2.out',
          onComplete: () => s.remove()
        });
    }
  }
}

/* ============================================================
   Boot
   ============================================================ */

function init() {
  initPreloader();
  initGlobalExit();
  initCursor();
  initNav();
  initMobileMenu();
  initSilkShader('.hero_canvas', '.section_home-hero');
  initSilkShader('.cta_canvas', '.section_cta');
  initExpertise();
  initMarquee();
  initSynapse();
  initCounters();
  initReveals();
  initServicesParallax();
  initMagnetic();
  initSubscribe();

  // split headings after fonts settle so line breaks are final
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { initSplitHeadings(); ScrollTrigger.refresh(); });
  } else {
    initSplitHeadings();
  }

  console.log(
    '%c✦ ELEVIO GROUP %c Future-Ready Market Access \n%cYou found the console. We like people who look deeper — work with us: hello@eleviogroup.com',
    'background:#141517;color:#95BCDA;padding:6px 10px;border-radius:6px 0 0 6px;font-weight:bold',
    'background:#95BCDA;color:#141517;padding:6px 10px;border-radius:0 6px 6px 0',
    'color:#8A8F98;font-size:11px'
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
