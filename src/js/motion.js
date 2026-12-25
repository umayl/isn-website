// Motion for isn-lang.org. Contract and reasons: motion-spec.md.
// An enhancement only: without it every page is complete and still, and
// motion.css alone honours reduced motion. It reads data-motion roles and
// view-transition-names, and writes only data-motion-state,
// data-motion-orient, --motion-i and data-scrolled.
{
  const root = document.documentElement;
  const role = (r, el = document) => [...el.querySelectorAll(`[data-motion~="${r}"]`)];
  const instant = (el) => !!el.closest('[data-motion~="instant"]');
  const ms = (el, prop) => {
    const v = getComputedStyle(el).getPropertyValue(prop).trim();
    return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : parseFloat(v) || 0;
  };
  const inView = (el) => {
    const r = el.getBoundingClientRect();
    return r.width + r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  };

  // Past 24px of scroll <html> carries data-scrolled, for a header that
  // compacts; it clears under 8px, so it cannot flutter at one boundary.
  let scrolled = false;
  let queued = false;
  const onScroll = () => {
    queued = false;
    const next = scrolled ? scrollY > 8 : scrollY > 24;
    if (next !== scrolled) root.toggleAttribute('data-scrolled', (scrolled = next));
  };
  addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  // The persistent header (view-transition-name: site-header) is tagged so
  // motion.css can fade its bar in once the page has scrolled.
  for (const el of document.querySelectorAll('header')) {
    if (getComputedStyle(el).viewTransitionName === 'site-header') el.dataset.motionState = 'header';
  }

  // Between pages, a named figure or axis morphs only if it is in view on
  // both sides; otherwise it would fly in from off screen, so its name is
  // dropped and it crossfades with the page. A name used twice would cancel
  // the transition, so only the first in view keeps it.
  const dropped = [];
  const prune = () => {
    const seen = new Set();
    for (const el of [...role('figure'), ...role('axis')]) {
      const name = getComputedStyle(el).viewTransitionName;
      if (!name || name === 'none') continue;
      if (seen.has(name) || !inView(el)) { 
        el.style.viewTransitionName = 'none'; 
        dropped.push(el); 
      } else {
        seen.add(name);
      }
    }
  };
  const restore = () => { for (const el of dropped.splice(0)) el.style.viewTransitionName = ''; };
  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    prune();
    e.viewTransition.finished.then(restore, restore);
  });
  addEventListener('pageshow', (e) => { if (e.persisted) restore(); });

  // Sections and figures below the fold at load are armed (hidden in place)
  // and come in once as they enter view. One already in view at the first
  // report, after a jump to an anchor, is simply shown.
  const armed = [...role('section'), ...role('figure')].filter((el) => !instant(el) && el.getBoundingClientRect().top > innerHeight);
  if (armed.length && 'IntersectionObserver' in window) {
    let first = true;
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        en.target.dataset.motionState = first ? 'shown' : 'in';
        io.unobserve(en.target);
      }
      first = false;
    }, { rootMargin: '0px 0px -8% 0px' });
    for (const el of armed) {
      if (el.matches('[data-motion~="figure"]')) {
        role('scope', el).forEach((s, i) => s.style.setProperty('--motion-i', String(Math.min(i, 8))));
        for (const a of role('axis', el)) {
          const r = a.getBoundingClientRect();
          if (r.height > r.width) a.dataset.motionOrient = 'block';
        }
      }
      el.dataset.motionState = 'armed';
      io.observe(el);
    }
    addEventListener('beforeprint', () => { for (const el of armed) if (el.dataset.motionState === 'armed') el.dataset.motionState = 'shown'; });
  }

  // A numeral whose text changed settles from the side the value moved
  // (or fades, if it is not a number). Rapid changes, as while scrubbing,
  // are not animated, so the value tracks the hand exactly. Numerals are
  // compared by position in their figure, so rebuilt markup still matches.
  const num = (t) => parseFloat(t.replace(/\u2212/g, '-').replace(/[^\d.eE+-]/g, ''));
  const watch = (scope) => {
    const read = () => (scope.matches('[data-motion~="numeral"]') ? [scope] : role('numeral', scope)).map((el) => [el, el.textContent]);
    const g = { before: read(), last: 0, queued: false };
    const settle = () => {
      g.queued = false;
      const now = read();
      const t = performance.now();
      const fade = ms(root, '--motion-fade');
      const rapid = t - g.last < fade;
      g.last = t;
      now.forEach(([el, text], i) => {
        const was = g.before[i]?.[1];
        if (was === undefined || was === text) return;
        for (const a of el.getAnimations()) if (a.id === 'motion-numeral') a.cancel();
        if (rapid || instant(el)) return;
        const travel = Number(getComputedStyle(root).getPropertyValue('--motion-travel')) || 0;
        const d = Math.sign(num(text) - num(was)) || 0;
        const a = el.animate(
          [{ opacity: 0.35, transform: `translateY(${travel * d * 0.3}em)` }, { opacity: 1, transform: 'none' }],
          { duration: fade, easing: getComputedStyle(root).getPropertyValue('--motion-ease').trim() || 'ease-out' },
        );
        a.id = 'motion-numeral';
      });
      g.before = now;
    };
    new MutationObserver(() => {
      if (!g.queued) { g.queued = true; queueMicrotask(settle); }
    }).observe(scope, { subtree: true, childList: true, characterData: true });
  };
  for (const fig of role('figure')) if (role('numeral', fig).length) watch(fig);
  for (const el of role('numeral')) if (!el.closest('[data-motion~="figure"]')) watch(el);
}
