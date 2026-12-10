import { setupPlazaAudio } from './audio.js?v=4';

const plaza = document.querySelector('#plaza');
const panels = [...plaza.querySelectorAll('.plaza-panel')];
const sections = new Set(panels.map(panel => panel.id));
const nav = plaza.querySelector('.plaza-nav');
const menu = plaza.querySelector('.plaza-menu');
const headerMenus = [...plaza.querySelectorAll('.plaza-header-menu')];
const canvas = plaza.querySelector('.plaza-canvas');
const viewport = plaza.querySelector('.plaza-viewport');
const reaction = plaza.querySelector('.plaza-reaction');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 800px)');
const navigation = [...nav.querySelectorAll('a')];
const menuSections = [...menu.querySelectorAll('a[href^="#"]')];
const quickLinks = menuSections.filter(link => !link.classList.contains('plaza-mobile-section'));
const sound = plaza.querySelector('.plaza-sound');

setupPlazaAudio(plaza, sound);
let current, mii;

function renderSection() {
  const hash = location.hash.slice(1);
  const next = sections.has(hash) ? hash : hash ? current ?? 'home' : 'home';
  if (current === next) return;
  current = next;
  delete reaction.dataset.kind;
  plaza.dataset.section = next;
  panels.forEach(panel => { panel.hidden = panel.id !== next; });
  document.getElementById(next).querySelector('.plaza-panel-body').scrollTop = 0;
  [...navigation, ...menuSections].forEach(link => {
    if (link.hash === '#' + next) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  menu.toggleAttribute('data-current', quickLinks.some(link => link.hasAttribute('aria-current')));
  mii?.select(next);
}

plaza.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
  if (!sections.has(link.hash.slice(1))) return;
  event.preventDefault();
  if (location.hash !== link.hash) {
    history.pushState(null, '', link.hash);
  }
  renderSection();
  if (menu.contains(link)) menu.open = false;
  if (compact.matches && link.closest('.plaza-header')) window.scrollTo({ top: 0, behavior: 'instant' });
  if (!nav.contains(link)) {
    const heading = document.getElementById(current).querySelector('h1, h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
});

nav.addEventListener('keydown', event => {
  const index = navigation.indexOf(document.activeElement);
  if (index === -1) return;
  const key = event.key;
  const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 };
  if (!(key in offsets) && key !== 'Home' && key !== 'End') return;
  event.preventDefault();
  const next = key === 'Home' ? 0 : key === 'End' ? navigation.length - 1
    : (index + offsets[key] + navigation.length) % navigation.length;
  navigation[next].focus();
});

addEventListener('popstate', renderSection);
addEventListener('hashchange', renderSection);
renderSection();

for (const disclosure of headerMenus) {
  disclosure.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !disclosure.open) return;
    disclosure.open = false;
    disclosure.querySelector('summary').focus();
  });
  disclosure.addEventListener('toggle', () => {
    if (disclosure.open) {
      for (const other of headerMenus) {
        if (other !== disclosure) other.open = false;
      }
    }
  });
}
document.addEventListener('pointerdown', event => {
  for (const disclosure of headerMenus) {
    if (!disclosure.contains(event.target)) disclosure.open = false;
  }
});

reaction.addEventListener('animationend', event => {
  if (event.target === reaction) delete reaction.dataset.kind;
});

const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
if (context) {
  import('./stage.js?v=2')
    .then(({ mountMii }) => mountMii({
      canvas, context, viewport, reduced: reduce,
      onReaction(kind) { if (reaction.dataset.kind !== kind) reaction.dataset.kind = kind; },
      downloadResume: () => plaza.querySelector('[data-resume-download]').click(),
    }))
    .then(stage => {
      mii = stage;
      mii.select(current);
    })
    .catch(error => {
      viewport.dataset.renderer = 'poster';
      console.warn('The Mii could not load.', error);
    });
} else {
  viewport.dataset.renderer = 'poster';
}
