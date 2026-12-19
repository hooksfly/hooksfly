'use strict';

// CSS moves the reel. This control lets visitors pause it without hover.
document.querySelectorAll('.template-reel').forEach(reel => {
  const toggle = reel.querySelector('[data-reel-toggle]');
  if (!toggle) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused = false;

  function syncReel() {
    reel.dataset.paused = String(userPaused || reducedMotion.matches || document.hidden);
    toggle.hidden = reducedMotion.matches;
    toggle.setAttribute('aria-pressed', String(userPaused));
    toggle.textContent = userPaused ? 'Play previews' : 'Pause previews';
  }

  toggle.addEventListener('click', () => {
    userPaused = !userPaused;
    syncReel();
  });
  reducedMotion.addEventListener('change', syncReel);
  document.addEventListener('visibilitychange', syncReel);
  syncReel();
});
