const preference = 'plaza-sound';
const plazaTheme = new URL('./plaza-theme.mp3', import.meta.url);

function readPreference() {
  try { return localStorage.getItem(preference) !== 'off'; }
  catch { return true; }
}

export function setupPlazaAudio(plaza, toggle, localPreview) {
  let enabled = readPreference();
  let context, music;
  const label = toggle.querySelector('span');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;

  function reflect() {
    toggle.setAttribute('aria-pressed', String(enabled));
    label.textContent = enabled ? 'Sound on' : 'Sound off';
  }

  function syncMusic() {
    if (!enabled || document.hidden) {
      music?.pause();
      return;
    }
    if (!music) {
      music = new Audio();
      music.preload = 'none';
      music.loop = true;
      music.volume = localPreview ? .22 : .20;
      music.src = localPreview ? new URL('./local/mii-plaza.mp3', import.meta.url) : plazaTheme;
      if (localPreview) music.addEventListener('error', () => {
        music.src = plazaTheme;
        syncMusic();
      }, { once: true });
    }
    if (music.paused) music.play().catch(() => {});
  }

  function chime(confirm) {
    if (!enabled || !AudioEngine) return;
    context ??= new AudioEngine();
    context.resume().then(() => {
      if (!enabled) return;
      const start = context.currentTime;
      const notes = confirm ? [659.25, 987.77] : [784, 587.33];
      notes.forEach((frequency, index) => {
        const time = start + index * .036;
        const oscillator = context.createOscillator();
        const volume = context.createGain();
        oscillator.type = index === 0 ? 'sine' : 'triangle';
        oscillator.frequency.setValueAtTime(frequency, time);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * (confirm ? 1.08 : .86), time + .086);
        volume.gain.setValueAtTime(.0001, time);
        volume.gain.linearRampToValueAtTime(index === 0 ? .076 : .046, time + .009);
        volume.gain.exponentialRampToValueAtTime(.0001, time + .105);
        oscillator.connect(volume).connect(context.destination);
        oscillator.start(time);
        oscillator.stop(time + .11);
      });
    }).catch(() => {});
  }

  toggle.hidden = false;
  reflect();
  toggle.addEventListener('click', event => {
    if (!event.isTrusted) return;
    enabled = !enabled;
    try { localStorage.setItem(preference, enabled ? 'on' : 'off'); } catch {}
    reflect();
    syncMusic();
    if (enabled) chime(true);
  });
  document.addEventListener('click', event => {
    if (!event.isTrusted || toggle.contains(event.target)) return;
    syncMusic();
    if (!plaza.contains(event.target)) return;
    const control = event.target.closest('a, button, summary, canvas');
    if (control) chime(!control.closest('.plaza-nav, .plaza-tile'));
  });
  document.addEventListener('keydown', event => {
    if (event.isTrusted && !event.repeat && !toggle.contains(event.target)) syncMusic();
  });
  document.addEventListener('visibilitychange', syncMusic);
  syncMusic();
}
