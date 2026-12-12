const $ = selector => document.querySelector(selector);
const panels = [...document.querySelectorAll('.plaza-panel')];
const rail = $('#rail'), needle = $('#needle'), menu = $('#menu');
const copy = $('.copy'), speech = $('#speech'), sound = $('#sound');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const last = panels.length - 1, steps = 8;
const clamp = n => Math.max(0, Math.min(last, n));
const indexOf = hash => panels.findIndex(panel => '#' + panel.id === hash);
const ticks = Array.from({length:last * steps + 1}, (_, i) => {
  const tick = document.createElement('i');
  if (!(i % steps)) tick.className = 'major';
  rail.append(tick);
  return tick;
});

let audio, lastTick = -1;
let enabled = localStorage.getItem('timelineSound') !== 'off';
function unlock() {
  if (!enabled || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}
function clickSound(major) {
  if (!enabled || !audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  if (!major && now - lastTick < .045) return;
  lastTick = now;
  const source = audio.createOscillator(), volume = audio.createGain();
  source.type = 'triangle';
  source.frequency.setValueAtTime(major ? 1250 : 1950, now);
  source.frequency.exponentialRampToValueAtTime(major ? 440 : 850, now + .016);
  volume.gain.setValueAtTime(major ? .085 : .037, now);
  volume.gain.exponentialRampToValueAtTime(.0001, now + (major ? .075 : .023));
  source.connect(volume).connect(audio.destination);
  source.start(now);
  source.stop(now + .08);
}
function showSound() {
  sound.setAttribute('aria-pressed', enabled);
  sound.querySelector('span').textContent = sound.title = enabled ? 'Sound on' : 'Sound off';
  sound.setAttribute('aria-label', sound.title);
}
showSound();
sound.onclick = () => {
  enabled = !enabled;
  showSound();
  unlock();
  clickSound(true);
  localStorage.setItem('timelineSound', enabled ? 'on' : 'off');
};
addEventListener('pointerdown', unlock);
addEventListener('touchend', unlock);
addEventListener('keydown', unlock);

let messageTimer, idleTimer;
function say(text, duration) {
  clearTimeout(messageTimer);
  speech.textContent = text;
  speech.classList.remove('hide');
  if (duration) messageTimer = setTimeout(() => speech.classList.add('hide'), duration);
}
function idle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!document.hidden && !menu.open && !drag && current < last) say('Try the ruler below.', 3200);
  }, 26000);
}

let stage, current = -1, notch, progress = 1;
let position = clamp(indexOf(location.hash)), target = position;
let frame, snap, drag, previousTime;
function render(value) {
  position = value;
  const index = Math.round(value), panel = panels[index];
  const nextNotch = Math.round(value * steps);
  if (notch !== undefined && nextNotch !== notch) {
    const a = Math.min(nextNotch, notch), b = Math.max(nextNotch, notch);
    clickSound(nextNotch % steps === 0 || Math.floor(a / steps + 1) * steps < b);
  }
  notch = nextNotch;
  if (current !== index) {
    current = index;
    panels.forEach(p => p.classList.toggle('active', p === panel));
    copy.scrollTop = 0;
    $('.counter b').textContent = String(index + 1).padStart(2, '0');
    const label = index ? panel.getAttribute('aria-label') : 'Home';
    $('#needle span').textContent = label;
    rail.setAttribute('aria-valuenow', index + 1);
    rail.setAttribute('aria-valuetext', label);
    menu.querySelector('[aria-current]')?.removeAttribute('aria-current');
    menu.querySelector('a[href="#' + panel.id + '"]').setAttribute('aria-current', 'location');
    $('footer button').disabled = index === 0;
    $('footer button:last-child').disabled = index === last;
  }
  needle.style.left = 100 * value / last + '%';
  progress = 1 - 2 * Math.abs(value - index);
  panel.style.opacity = reduced.matches ? 1 : .22 + .78 * Math.min(1, progress * 2.6);
  panel.style.transform = reduced.matches ? '' : 'translateY(' + (index - value) * 26 + 'px)';
  stage?.select(panel.id, progress);
}
function animate(time) {
  // A queued frame can predate the input that started this animation.
  const dt = Math.max(0, Math.min(50, time - previousTime));
  previousTime = time;
  const distance = target - position;
  if (reduced.matches || Math.abs(distance) < .002) {
    render(target);
    frame = null;
    if (Number.isInteger(target)) history.replaceState(null, '', '#' + panels[current].id);
    return;
  }
  render(position + distance * (1 - Math.exp(-dt / 86)));
  frame = requestAnimationFrame(animate);
}
function move(to, direct = false) {
  clearTimeout(snap);
  clearTimeout(messageTimer);
  speech.classList.add('hide');
  idle();
  target = clamp(to);
  if (direct) {
    cancelAnimationFrame(frame);
    frame = null;
    render(target);
  } else if (!frame) {
    previousTime = performance.now();
    frame = requestAnimationFrame(animate);
  }
}
render(position);
if (!current) {
  say('Hi there!');
  messageTimer = setTimeout(() => say('Scroll to explore.'), 1800);
} else speech.classList.add('hide');
idle();
$('footer button').onclick = () => move(current - 1);
$('footer button:last-child').onclick = () => move(current + 1);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (link && indexOf(link.hash) >= 0) {
    event.preventDefault();
    move(indexOf(link.hash));
  }
  if (!event.target.closest('#menu summary')) menu.open = false;
});
addEventListener('hashchange', () => move(indexOf(location.hash)));
addEventListener('keydown', event => {
  if (event.key === 'Escape') menu.open = false;
  if (menu.open || event.target.closest('.github-scroll') || event.altKey || event.metaKey || event.ctrlKey) return;
  const base = Math.round(target);
  const keys = {ArrowRight:base+1, ArrowDown:base+1, ArrowLeft:base-1, ArrowUp:base-1, Home:0, End:last};
  if (Object.hasOwn(keys,event.key)) {
    event.preventDefault();
    move(keys[event.key]);
  }
});
function coordinate(event) {
  const rect = rail.getBoundingClientRect();
  return last * (event.clientX - rect.left) / rect.width;
}
function magnify(x) {
  if (reduced.matches) return;
  ticks.forEach((tick,i) => {
    const lift = Math.max(0, 1 - Math.abs(i - x * steps) / 5);
    tick.style.transform = 'scaleY(' + (1 + lift * lift * .85) + ')';
  });
}
rail.onpointerdown = event => {
  if (event.button || drag) return;
  rail.setPointerCapture(event.pointerId);
  drag = event.pointerId;
  move(coordinate(event), true);
};
rail.onpointermove = event => {
  const x = coordinate(event);
  magnify(x);
  if (drag === event.pointerId) move(x, true);
};
rail.onpointerleave = () => magnify(-1);
rail.onlostpointercapture = () => {
  drag = null;
  move(Math.round(position));
};
function canScroll(delta) {
  return delta > 0 ? copy.scrollTop + copy.clientHeight < copy.scrollHeight - 1 : copy.scrollTop > 1;
}
addEventListener('wheel', event => {
  if (!audio && navigator.userActivation?.hasBeenActive) unlock();
  if (event.ctrlKey || menu.open || drag || event.target.closest('.github-scroll')) return;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (copy.contains(event.target) && canScroll(delta)) return;
  event.preventDefault();
  move(target + delta * (event.deltaMode ? .19 : .0056));
  snap = setTimeout(() => move(Math.round(target)), 155);
}, {passive:false});
let swipe;
addEventListener('touchstart', event => {
  if (event.touches.length !== 1 || menu.open || event.target.closest('header,footer,.github-scroll')) return;
  swipe = {y:event.touches[0].clientY, start:position};
}, {passive:true});
addEventListener('touchmove', event => {
  if (!swipe || event.touches.length !== 1) return;
  const dy = swipe.y - event.touches[0].clientY;
  if (!swipe.active && copy.contains(event.target) && canScroll(dy)) {
    swipe = null;
    return;
  }
  event.preventDefault();
  swipe.active = true;
  move(swipe.start + dy / 180, true);
}, {passive:false});
function release() {
  if (swipe?.active) move(Math.round(position));
  swipe = null;
}
addEventListener('touchend', release);
addEventListener('touchcancel', release);

try {
  const {mountMii} = await import('./stage.js');
  const canvas = $('canvas');
  stage = await mountMii({
    canvas, viewport:$('#stage'), reduced,
    context:canvas.getContext('webgl2', {alpha:true, antialias:true}),
    downloadResume:() => $('[data-resume-download]').click(),
    onReaction:type => {
      if (type === 'tap') say('Hey!', 1600);
    },
  });
  stage.select(panels[current].id, progress);
} catch (error) {
  console.warn('Using Mii poster', error);
}
