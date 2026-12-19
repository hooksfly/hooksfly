'use strict';
// Only visible cards load a video; offscreen copies release their media resources.
function observeCreativeVideos(reel, track) {
  const videos = [...track.querySelectorAll('video')];
  const visible = new Set();
  const releaseTimers = new Map();
  const connection = navigator.connection;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let reelVisible = false;
  const autoplayAllowed = () => !document.hidden && reelVisible &&
    !reducedMotion.matches && !connection?.saveData;

  function release(video) {
    video.pause();
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    releaseTimers.delete(video);
  }

  function update(video) {
    const shouldLoad = reelVisible && visible.has(video) && !document.hidden;
    if (shouldLoad) {
      clearTimeout(releaseTimers.get(video));
      releaseTimers.delete(video);
      if (!video.hasAttribute('src') && video.dataset.src) {
        video.src = video.dataset.src;
        video.load();
      }
      if (autoplayAllowed()) {
        video.play().then(() => {
          if (!autoplayAllowed() || !visible.has(video)) video.pause();
        }).catch(() => {});
      } else {
        video.pause();
      }
    } else {
      video.pause();
      if (video.hasAttribute('src') && !releaseTimers.has(video)) {
        releaseTimers.set(video, setTimeout(() => release(video), 15000));
      }
    }
  }

  videos.forEach(video => { video.controls = true; });
  if (!('IntersectionObserver' in window)) {
    videos.forEach(video => { video.src = video.dataset.src; });
    return;
  }
  const cards = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
      update(entry.target);
    });
  }, { root: reel, threshold: 0.15 });
  const section = new IntersectionObserver(entries => {
    reelVisible = entries.some(entry => entry.isIntersecting);
    videos.forEach(update);
  }, { threshold: 0 });
  videos.forEach(video => cards.observe(video));
  section.observe(reel);
  document.addEventListener('visibilitychange', () => videos.forEach(update));
  reducedMotion.addEventListener('change', () => videos.forEach(update));
  connection?.addEventListener?.('change', () => videos.forEach(update));
}
