const preference = 'plaza-sound';

function readPreference() {
  try { return localStorage.getItem(preference) === 'on'; }
  catch { return false; }
}

export function setupPlazaAudio(plaza, toggle, localPreview) {
  let enabled = readPreference(), activated = false;
  let context, music;
  const label = toggle.querySelector('span');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;

  function reflect() {
    toggle.setAttribute('aria-pressed', String(enabled));
    label.textContent = enabled ? 'Sound on' : 'Sound off';
  }

  function syncMusic() {
    if (!localPreview || !enabled || !activated || document.hidden) {
      music?.pause();
      return;
    }
    if (!music) {
      music = new Audio(new URL('./local/mii-plaza.mp3', import.meta.url));
      music.loop = true;
      music.volume = .22;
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

  toggle.hidden = !AudioEngine;
  reflect();
  toggle.addEventListener('click', event => {
    if (!event.isTrusted) return;
    activated = true;
    enabled = !enabled;
    try { localStorage.setItem(preference, enabled ? 'on' : 'off'); } catch {}
    reflect();
    syncMusic();
    if (enabled) chime(true);
  });
  plaza.addEventListener('click', event => {
    if (!event.isTrusted || toggle.contains(event.target)) return;
    activated = true;
    syncMusic();
    const control = event.target.closest('a, button, summary, canvas');
    if (control) chime(!control.closest('.plaza-nav, .plaza-tile'));
  });
  document.addEventListener('visibilitychange', syncMusic);
}
