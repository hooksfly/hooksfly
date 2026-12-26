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
    }, {rootMargin:'120px 180px', threshold:0});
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
  document.querySelectorAll('.reel-motion-toggle').forEach(button => {
    const viewport = document.getElementById(button.dataset.reel);
    button.addEventListener('click', () => {
      const paused = viewport.dataset.paused !== 'true';
      viewport.dataset.paused = String(paused);
      button.setAttribute('aria-pressed', String(paused));
      button.textContent = paused ? 'Resume scrolling' : 'Pause scrolling';
    });
  });
})();
