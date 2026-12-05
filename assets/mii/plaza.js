const plaza = document.querySelector('#plaza');
const panels = [...plaza.querySelectorAll('.plaza-panel')];
const sections = new Set(panels.map(panel => panel.id));
const nav = plaza.querySelector('.plaza-nav');
const menu = plaza.querySelector('.plaza-menu');
const canvas = plaza.querySelector('.plaza-canvas');
const viewport = plaza.querySelector('.plaza-viewport');
const poster = plaza.querySelector('.plaza-poster');
const hello = plaza.querySelector('.plaza-wave');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const navigation = [...nav.querySelectorAll('a')];
const menuSections = [...menu.querySelectorAll('a[href^="#"]')];
const sound = plaza.querySelector('.plaza-sound');
const classic = document.querySelector('#classic-portfolio');

let audio, current, mii;
function chime(confirm = false) {
  if (sound.getAttribute('aria-pressed') !== 'true') return;
  audio ??= new AudioContext();
  audio.resume().then(() => {
    const start = audio.currentTime;
    const frequencies = confirm ? [587.33, 783.99] : [523.25, 659.25];
    frequencies.forEach((frequency, index) => {
      const time = start + index * .042;
      const oscillator = audio.createOscillator();
      const volume = audio.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      volume.gain.setValueAtTime(0, time);
      volume.gain.linearRampToValueAtTime(.067, time + .016);
      volume.gain.exponentialRampToValueAtTime(.0005, time + .135);
      oscillator.connect(volume).connect(audio.destination);
      oscillator.start(time);
      oscillator.stop(time + .14);
    });
  }).catch(() => {});
}

function renderSection() {
  const hash = location.hash.slice(1);
  const next = sections.has(hash) ? hash : hash ? current ?? 'home' : 'home';
  if (hash && !sections.has(hash) && classic.querySelector('[id="' + CSS.escape(hash) + '"]')) {
    classic.open = true;
    requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView());
  }
  if (current === next) return;
  current = next;
  panels.forEach(panel => { panel.hidden = panel.id !== next; });
  [...navigation, ...menuSections].forEach(link => {
    if (link.hash === '#' + next) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  menu.toggleAttribute('data-current', menuSections.some(link => link.hasAttribute('aria-current')));
  mii?.select(next);
}

plaza.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
  if (link.hasAttribute('data-classic-link')) classic.open = true;
  if (!sections.has(link.hash.slice(1))) return;
  event.preventDefault();
  if (location.hash !== link.hash) {
    history.pushState(null, '', link.hash);
    chime();
  }
  renderSection();
  if (menu.contains(link)) menu.open = false;
  if (!nav.contains(link)) {
    const heading = document.getElementById(current).querySelector('h1, h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    if (innerWidth <= 800) heading.scrollIntoView({ block: 'nearest' });
  }
});

nav.addEventListener('keydown', event => {
  const index = navigation.indexOf(document.activeElement);
  if (index === -1) return;
  const key = event.key;
  const step = innerWidth <= 800 ? 3 : 1;
  const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -step, ArrowDown: step };
  if (!(key in offsets) && key !== 'Home' && key !== 'End') return;
  event.preventDefault();
  const next = key === 'Home' ? 0 : key === 'End' ? navigation.length - 1
    : (index + offsets[key] + navigation.length) % navigation.length;
  navigation[next].focus();
});

addEventListener('popstate', renderSection);
addEventListener('hashchange', renderSection);
renderSection();

if ('AudioContext' in window) {
  sound.hidden = false;
  sound.addEventListener('click', () => {
    const on = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', String(on));
    sound.querySelector('span').textContent = on ? 'Sound on' : 'Sound off';
    if (on) chime(true);
  });
}

menu.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});
document.addEventListener('pointerdown', event => {
  if (!menu.contains(event.target)) menu.open = false;
});

let waveTimer;
hello.addEventListener('click', () => {
  mii?.react();
  chime(true);
  hello.dataset.wave = 'true';
  clearTimeout(waveTimer);
  waveTimer = setTimeout(() => { delete hello.dataset.wave; }, 590);
});
function updateHello() {
  hello.hidden = viewport.dataset.renderer !== 'webgl';
}
new MutationObserver(updateHello).observe(viewport, { attributes: true, attributeFilter: ['data-renderer'] });

function showPoster() {
  poster.addEventListener('load', () => {
    if (viewport.dataset.renderer === 'webgl') return;
    poster.hidden = false;
    viewport.dataset.renderer = 'poster';
  }, { once: true });
  const src = new URL('./local/poster.webp', import.meta.url);
  if (poster.src !== src.href) poster.src = src;
  else if (poster.complete && poster.naturalWidth) {
    poster.hidden = false;
    viewport.dataset.renderer = 'poster';
  }
}

const localPreview = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) &&
  new URLSearchParams(location.search).get('mii') === 'local';
if (localPreview) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!context) showPoster();
  else import('./stage.js')
    .then(({ mountMii }) => mountMii({
      canvas, context, viewport, reduced: reduce, onFallback: showPoster,
      downloadResume: () => plaza.querySelector('[data-resume-download]').click(),
    }))
    .then(stage => {
      mii = stage;
      mii.select(current);
    })
    .catch(error => {
      console.warn('The Mii preview could not load.', error);
      showPoster();
    });
}
