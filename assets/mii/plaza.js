const $ = selector => document.querySelector(selector);
const panels = [...document.querySelectorAll('.plaza-panel')];
const rail = $('#rail'), needle = $('#needle');
const copy = $('.copy'), speech = $('#speech'), sound = $('#sound');
const resumeDownload = $('[data-resume-download]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const last = panels.length - 1, steps = 8;
const clamp = n => Math.max(0, Math.min(last, n));
const indexOf = hash => panels.findIndex(panel => '#' + panel.id === hash);

resumeDownload.addEventListener('click', async event => {
  if (!('DecompressionStream' in window)) return;
  event.preventDefault();
  const link = document.createElement('a');
  link.href = resumeDownload.href;
  link.download = '';
  try {
    const { openResumeFile } = await import('../resume.js');
    link.href = await openResumeFile(resumeDownload.href);
    link.download = 'Adyaraka_Banyu_Langit_Resume.pdf';
  } catch {
    // The compressed file remains downloadable if browser decoding fails.
  }
  link.click();
  if (link.download) setTimeout(() => URL.revokeObjectURL(link.href), 60000);
});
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
  if (audio.state === 'suspended') {
    audio.resume().catch(() => {});
  }
}
function clickSound(major) {
  if (!enabled || !audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  if (now - lastTick < (major ? .025 : .065)) return;
  lastTick = now;
  // Short, damped pulses with a quieter overtone for phone speakers.
  const length = major ? .052 : .032;
  const pitch = major ? 165 : 205;
  for (const harmonic of [1, 2]) {
    const source = audio.createOscillator(), volume = audio.createGain();
    const peak = (major ? .16 : .095) * (harmonic === 1 ? 1 : .28);
    source.frequency.setValueAtTime(pitch * harmonic * 1.24, now);
    source.frequency.exponentialRampToValueAtTime(pitch * harmonic, now + .009);
    volume.gain.setValueAtTime(0, now);
    volume.gain.linearRampToValueAtTime(peak, now + .002);
    volume.gain.exponentialRampToValueAtTime(.00001, now + length);
    source.connect(volume).connect(audio.destination);
    source.start(now);
    source.stop(now + length);
  }
}
function showSound() {
  sound.setAttribute('aria-pressed', enabled);
  sound.title = enabled ? 'Sound on' : 'Sound off';
  sound.setAttribute('aria-label', sound.title);
}
showSound();
// Start immediately where autoplay is allowed. A blocked context resumes on interaction.
if (enabled && window.AudioContext) {
  try { audio = new AudioContext(); } catch { /* Retry on a gesture. */ }
}
sound.onclick = () => {
  enabled = !enabled;
  showSound();
  unlock();
  clickSound(true);
  if (stage) say(enabled ? 'Sound on!' : 'Quiet mode.', 1400);
  localStorage.setItem('timelineSound', enabled ? 'on' : 'off');
};
addEventListener('pointerdown', unlock);
addEventListener('touchend', unlock);
addEventListener('keydown', unlock);

const sleep = $('.plaza-sleep');
sleep.lastElementChild.onanimationend = () => { sleep.hidden = true; };
let messageTimer, idleTimer, audioHintShown = false;
const mobile = matchMedia('(max-width:760px)');
const pick = lines => lines[Math.floor(Math.random() * lines.length)];

function say(text, duration) {
  clearTimeout(messageTimer);
  speech.textContent = text;
  speech.classList.remove('hide');
  if (duration) messageTimer = setTimeout(() => speech.classList.add('hide'), duration);
}

function soundHint() {
  if (audioHintShown || !window.AudioContext || (enabled && audio?.state === 'running')) return;
  audioHintShown = true;
  if (!enabled) return mobile.matches ? 'Unmute above for ticks.' : 'Unmute below for ticks.';
  return mobile.matches ? 'Tap for scroll sounds.' : 'Click for scroll sounds.';
}

function greet() {
  say(pick(['Hi there!', 'Hey, I’m Raka!', 'Nice to see you!']));
  messageTimer = setTimeout(() => {
    say(mobile.matches ? pick(['Swipe to explore.', 'Try a swipe up.'])
      : pick(['Scroll to explore.', 'Give the ruler a spin.']));
    messageTimer = setTimeout(() => {
      const hint = soundHint();
      if (hint) say(hint, 3600);
      else speech.classList.add('hide');
    }, 3200);
  }, 1900);
}

function idle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!stage || document.hidden || drag || swipe) return;
    const hint = current === last ? 'Tap my résumé.' : pick([
      'Try the ruler below.', 'Drag the orange line.', 'Want to see more?',
    ]);
    say(soundHint() || hint, 3200);
  }, 10000);
}

let stage, current = -1, notch, progress = 1;
let position = clamp(indexOf(location.hash)), target = position;
let frame, snap, drag, previousTime, settleTicks;
let railWidth = rail.clientWidth;
function placeNeedle() {
  needle.style.transform = 'translate3d(' + (railWidth * position / last) + 'px,0,0) translateX(-50%)';
}
function render(value) {
  // Follow the displayed playhead, including the glide to the nearest stop.
  if (value !== position && !reduced.matches) {
    magnify(value);
    clearTimeout(settleTicks);
    settleTicks = setTimeout(() => magnify(-1), 160);
  }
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
    const label = index ? panel.getAttribute('aria-label') : 'Home';
    $('#needle span').textContent = label;
    rail.setAttribute('aria-valuenow', index + 1);
    rail.setAttribute('aria-valuetext', label);
  }
  placeNeedle();
  progress = 1 - 2 * Math.abs(value - index);
  panel.style.opacity = reduced.matches ? 1 : .22 + .78 * Math.min(1, progress * 2.6);
  copy.style.transform = reduced.matches ? '' : 'translateY(' + (index - value) * 26 + 'px)';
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
  // Limit abrupt jumps on fast wheels while keeping continuous input responsive.
  const step = distance * (1 - Math.exp(-dt / 105));
  const limit = dt * .0032;
  render(position + Math.max(-limit, Math.min(limit, step)));
  frame = requestAnimationFrame(animate);
}
function move(to, direct = false) {
  clearTimeout(snap);
  clearTimeout(messageTimer);
  speech.classList.add('hide');
  sleep.hidden = true;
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
new ResizeObserver(() => {
  railWidth = rail.clientWidth;
  placeNeedle();
}).observe(rail);
render(position);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (link && indexOf(link.hash) >= 0) {
    event.preventDefault();
    move(indexOf(link.hash));
  }
});
addEventListener('hashchange', () => move(indexOf(location.hash)));
addEventListener('keydown', event => {
  if (event.target.closest('.github-scroll') || event.altKey || event.metaKey || event.ctrlKey) return;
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
function magnify(x, hover = false) {
  if (reduced.matches) return;
  const spread = hover ? 7 : 5;
  const strength = hover ? 1.65 : .85;
  ticks.forEach((tick,i) => {
    const lift = Math.max(0, 1 - Math.abs(i - x * steps) / spread);
    tick.style.transform = 'scaleY(' + (1 + lift * lift * strength) + ')';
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
  if (drag === event.pointerId) move(x, true);
  else if (!frame) {
    clearTimeout(settleTicks);
    magnify(x, true);
  }
};
rail.onpointerleave = () => { if (!frame) magnify(-1); };
rail.onlostpointercapture = () => {
  drag = null;
  move(Math.round(position));
};
function canScroll(delta) {
  return delta > 0 ? copy.scrollTop + copy.clientHeight < copy.scrollHeight - 1 : copy.scrollTop > 1;
}
addEventListener('wheel', event => {
  if (audio?.state !== 'running' && navigator.userActivation?.hasBeenActive) unlock();
  if (event.ctrlKey || drag) return;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (copy.contains(event.target) && canScroll(delta)) return;
  event.preventDefault();
  move(target + delta * (event.deltaMode ? .19 : .0056));
  snap = setTimeout(() => move(Math.round(target)), 155);
}, {passive:false});
let swipe;
addEventListener('touchstart', event => {
  if (event.touches.length !== 1 || event.target.closest('#sound,footer')) return;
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

let tapOccurrences = 0, tapBurst = 0, tapBurstTimer, broCooldownUntil = 0;
try {
  const {mountMii} = await import('./stage.js?v=7');
  const canvas = $('canvas');
  stage = await mountMii({
    canvas, viewport:$('#stage'), reduced,
    initialPose:() => [panels[current].id, progress],
    context:canvas.getContext('webgl2', {alpha:true, antialias:true}),
    downloadResume:() => resumeDownload.click(),
    onReaction:type => {
      if (type === 'sleep' && !reduced.matches) sleep.hidden = false;
      if (type === 'tap') {
        clearTimeout(tapBurstTimer);
        tapBurst += 1;
        if (tapBurst === 1 && performance.now() >= broCooldownUntil) {
          tapOccurrences += 1;
          if (tapOccurrences <= 2) say(pick(['Hi!', 'Hey!', 'Hello!', 'Hey there!']), 1600);
        }
        tapBurstTimer = setTimeout(() => {
          if (tapOccurrences >= 3) {
            say('Bro.', 1800);
            tapOccurrences = 0;
            broCooldownUntil = performance.now() + 5000;
          }
          tapBurst = 0;
        }, 450);
      }
    },
  });
  idle();
} catch (error) {
  console.warn('3D character unavailable', error);
}
