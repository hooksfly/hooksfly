'use strict';
// A visitor starts playback explicitly; keep only one sample playing at a time.
document.querySelectorAll('.creative-video video').forEach(video => {
  video.addEventListener('play', () => {
    document.querySelectorAll('.creative-video video').forEach(other => { if (other !== video) other.pause(); });
  });
});
