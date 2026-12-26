'use strict';
(() => {
  const players = [...document.querySelectorAll('.reel-video-card')].map(card => ({
    card,
    video: card.querySelector('video'),
    sound: card.querySelector('.reel-sound'),
    fallback: card.querySelector('.reel-play'),
    visible: false,
  }));
  const quietOthers = active => {
    players.forEach(player => { if (player !== active) player.video.muted = true; });
  };
  const start = player => {
    const video = player.video;
    if (!video.getAttribute('src')) video.src = video.dataset.src;
    const pending = video.play();
    if (pending && typeof pending.catch === 'function') {
      pending.catch(() => { player.fallback.hidden = false; });
    }
  };
  players.forEach(player => {
    const {video, sound, fallback} = player;
    video.muted = true;
    video.defaultMuted = true;
    const syncSound = () => {
      const audible = !video.muted && video.volume > 0;
      sound.setAttribute('aria-pressed', String(audible));
      sound.setAttribute('aria-label', `${audible ? 'Mute' : 'Unmute'} ${video.getAttribute('aria-label')}`);
      if (audible) quietOthers(player);
    };
    video.addEventListener('volumechange', syncSound);
    video.addEventListener('playing', () => { fallback.hidden = true; });
    video.addEventListener('error', () => {
      fallback.hidden = false;
      fallback.textContent = 'Retry';
    });
    sound.addEventListener('click', () => {
      video.muted = !video.muted;
      if (!video.muted && video.volume === 0) video.volume = 1;
      syncSound();
      start(player);
    });
    fallback.addEventListener('click', () => start(player));
    syncSound();
  });
  // Only the samples entering the viewport download and play. Visible cards always loop.
  if ('IntersectionObserver' in window) {
    const byCard = new Map(players.map(player => [player.card, player]));
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const player = byCard.get(entry.target);
        player.visible = entry.isIntersecting;
        if (entry.isIntersecting && !document.hidden) start(player);
        else { player.video.muted = true; player.video.pause(); }
      });
    }, {rootMargin:'80px 40px', threshold:0});
    players.forEach(player => observer.observe(player.card));
  } else {
    players.forEach(player => { player.visible = true; start(player); });
  }
  document.addEventListener('visibilitychange', () => {
    players.forEach(player => {
      if (document.hidden) { player.video.muted = true; player.video.pause(); }
      else if (player.visible) start(player);
    });
  });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.work-reel-viewport').forEach(viewport => {
    const track = viewport.querySelector('.work-reel-track');
    const original = track.querySelector('.work-reel-group:not([aria-hidden="true"])');
    const section = viewport.closest('.work-reel-section');
    const pauseButton = section.querySelector('.reel-motion-toggle');
    const direction = track.classList.contains('work-reel-right') ? -1 : 1;
    let span = 0;
    let paused = false;
    let interacting = false;
    let resumeAfter = 0;
    let lastFrame = 0;
    let position = null;
    let mouseDrag = null;
    const delayAuto = () => { resumeAfter = performance.now() + 3500; position = null; };
    const normalize = () => {
      if (reducedMotion.matches || !span) return 0;
      if (viewport.scrollLeft < span * 0.5) { viewport.scrollLeft += span; return span; }
      if (viewport.scrollLeft > span * 1.5) { viewport.scrollLeft -= span; return -span; }
      return 0;
    };
    const measure = () => {
      const progress = span ? (viewport.scrollLeft % span) / span : 0;
      span = original.getBoundingClientRect().width;
      position = null;
      viewport.scrollLeft = reducedMotion.matches ? 0 : span * (1 + progress);
      normalize();
      viewport.dataset.ready = 'true';
    };
    const move = sign => {
      delayAuto();
      const card = original.querySelector('article,figure');
      const step = card ? card.getBoundingClientRect().width + 16 : viewport.clientWidth * 0.8;
      viewport.scrollLeft += sign * step;
      normalize();
    };
    section.querySelectorAll('.reel-step').forEach(button => {
      button.addEventListener('click', () => move(Number(button.dataset.step)));
    });
    pauseButton.addEventListener('click', () => {
      paused = !paused;
      position = null;
      viewport.dataset.paused = String(paused);
      pauseButton.setAttribute('aria-pressed', String(paused));
      pauseButton.setAttribute('aria-label', `${paused ? 'Resume' : 'Pause'} automatic scrolling`);
    });
    viewport.addEventListener('scroll', normalize, {passive:true});
    viewport.addEventListener('wheel', delayAuto, {passive:true});
    viewport.addEventListener('focusin', delayAuto);
    viewport.addEventListener('pointerdown', event => {
      interacting = true;
      delayAuto();
      if (event.pointerType !== 'mouse' || event.button !== 0 ||
          event.target.closest('button,a,input,select,textarea')) return;
      mouseDrag = {id:event.pointerId, x:event.clientX};
      viewport.dataset.dragging = 'true';
      viewport.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    viewport.addEventListener('pointermove', event => {
      if (!mouseDrag || mouseDrag.id !== event.pointerId) return;
      viewport.scrollLeft -= event.clientX - mouseDrag.x;
      mouseDrag.x = event.clientX;
      normalize();
      event.preventDefault();
    });
    const finishPointer = event => {
      interacting = false;
      if (mouseDrag && event.pointerId === mouseDrag.id) {
        if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
        mouseDrag = null;
        viewport.dataset.dragging = 'false';
      }
      delayAuto();
    };
    // The release may happen beyond the reel after a touch scroll or a mouse click.
    window.addEventListener('pointerup', finishPointer, {passive:true});
    window.addEventListener('pointercancel', finishPointer, {passive:true});
    viewport.addEventListener('keydown', event => {
      if (event.target !== viewport) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }
    });
    reducedMotion.addEventListener?.('change', measure);
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(original);
    else window.addEventListener('resize', measure);
    measure();
    const tick = now => {
      const elapsed = lastFrame ? Math.min(now - lastFrame, 40) : 0;
      lastFrame = now;
      const keyboardFocused = viewport.matches(':focus-visible') || viewport.querySelector(':focus-visible');
      if (!paused && !interacting && !reducedMotion.matches && !document.hidden &&
          now >= resumeAfter && !keyboardFocused && span > viewport.clientWidth) {
        if (position === null) position = viewport.scrollLeft;
        position += direction * elapsed * 0.027;
        viewport.scrollLeft = position;
        position += normalize();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
})();
