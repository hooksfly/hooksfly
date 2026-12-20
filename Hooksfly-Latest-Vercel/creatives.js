'use strict';
// Every sample loops silently. Sound is enabled only by an explicit user action.
const creativePlayers = [...document.querySelectorAll('.creative-video')].map(card => ({
  video: card.querySelector('video'),
  sound: card.querySelector('.video-sound-toggle'),
  fallback: card.querySelector('.video-play-fallback')
}));
creativePlayers.forEach(({video, sound, fallback}, index) => {
  const syncSound = () => {
    const audible = !video.muted && video.volume > 0;
    sound.textContent = audible ? 'Mute' : 'Unmute';
    sound.setAttribute('aria-pressed', String(audible));
    sound.setAttribute('aria-label', `${audible ? 'Mute' : 'Unmute'} creative ${String(index + 1).padStart(2, '0')}`);
    if (audible) creativePlayers.forEach(other => { if (other.video !== video) other.video.muted = true; });
  };
  const start = () => {
    const playback = video.play();
    if (playback && typeof playback.catch === 'function') playback.catch(() => { fallback.hidden = false; });
  };
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.autoplay = true;
  video.addEventListener('volumechange', syncSound);
  video.addEventListener('playing', () => { fallback.hidden = true; });
  sound.addEventListener('click', () => {
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 1;
    syncSound();
    start();
  });
  fallback.addEventListener('click', start);
  syncSound();
  start();
});
