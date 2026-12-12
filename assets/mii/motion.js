import { MathUtils, Vector3 } from './vendor/three.js';

const { clamp, damp, lerp, smoothstep } = MathUtils;
const hand = new Vector3();

const rest = [[-.39, -.122, .024], [.39, -.122, -.016]];
const poses = {
  home: { turn: .09, pitch: 0, roll: -.018, hands: rest, palms: [0,0] },
  about: { turn: -.10, pitch: -.02, roll: -.055, hands: [[-.43,-.06,.08],[.36,.05,.17]], palms: [0,-.28] },
  projects: { turn: .54, pitch: .16, roll: .015, hands: [[-.24,.25,.45],[.24,.25,.45]], palms: [-.95,-.95] },
  education: { turn: -.21, pitch: .09, roll: -.021, hands: [[-.34,.19,.44],[.34,.19,.44]], palms: [-.78,-.78] },
  experience: { turn: -.17, pitch: -.05, roll: .031, hands: [[-.46,-.037,.16],[.39,.07,.18]], palms: [0,-.37] },
  'open-source': { turn: .18, pitch: -.028, roll: -.032, hands: [[-.43,-.034,.08],[.42,.36,.27]], palms: [0,-.5] },
  contact: { turn: -.12, pitch: .025, roll: -.025, hands: [[-.28,.29,.58],[.29,.29,.59]], palms: [-.8,-.8] },
  resume: { turn: .1, pitch: -.022, roll: .034, hands: [[-.34,.22,.52],[.28,.27,.50]], palms: [-.52,-.6] },
};

// Each item travels from a carry position beside the body to the displayed pose.
const propCues = {
  laptop: { section: 'projects', from: [-.41,-.20,-.15], to: [0,.171,.492], angle: [0,.14,0], grips: [0,1], time: .58 },
  book: { section: 'education', from: [.42,-.13,-.08], to: [0,.225,.483], angle: [-.43,0,-.05], grips: [0,1], time: .56, delay: .53 },
  briefcase: { section: 'experience', from: [-.39,-.19,-.13], to: [-.46,-.032,.158], angle: [.065,-.08,-.09], grips: [0], time: .50 },
  wrench: { section: 'open-source', from: [.39,-.13,-.12], to: [.423,.34,.293], angle: [-.09,0,-.25], grips: [1], time: .49 },
  envelope: { section: 'contact', from: [.39,-.085,-.12], to: [0,.40,.576], angle: [-.10,-.07,-.065], grips: [0,1], time: .54 },
  document: { section: 'resume', from: [.40,-.10,-.12], to: [.028,.36,.55], angle: [-.17,-.09,-.10], grips: [0,1], time: .57 },
};
const capSeat = new Vector3(0, 1.65, -.115);
const capStash = new Vector3(-.53, -.13, .05);
const capRelease = new Vector3(-.70, .90, .30);

const sectionFaces = {
  about: 'cheerful', projects: 'focused', education: 'thoughtful', experience: 'confident',
  'open-source': 'open-source-grin', contact: 'contact-smile', resume: 'calm',
};
const still = { x: 0, y: 0 };

export function buildMotion(rig, props, face, reduced, onReaction) {
  let section = 'home', elapsed = 0, age = 0, reactionAge = Infinity;
  let nextBlink = 3.3, blinkAge = Infinity, lastActivity = 0;
  let waveShown = false, sectionEffect = false, dozing = false;
  const activeProps = Object.entries(propCues).map(([name, cue]) => ({
    ...cue, name, mesh: props[name], progress: 0, offset: new Vector3(),
  }));
  const laptop = activeProps.find(cue => cue.name === 'laptop');
  const book = activeProps.find(cue => cue.name === 'book');
  const capPath = new Vector3(), capDestination = new Vector3();

  const wrists = rest.map(values => new Vector3(...values));
  const armWeights = [0, 0];
  const wristRolls = [0, 0];

  // Keep the ruler responsive, but never compress a whole gesture into a wheel event.
  let phase = 1, targetPhase = 1, destination;
  function select(next, progress) {
    if (destination !== next || targetPhase !== progress) activity();
    if (!destination) {
      enter(next);
      phase = progress;
    }
    destination = next;
    targetPhase = progress;
  }

  function advancePose(delta) {
    if (!destination) return;
    if (reduced.matches) {
      enter(destination);
      phase = targetPhase;
      return;
    }
    // Return to neutral before changing props. A reversal picks up from
    // the current pose, and quick skips go straight to the latest section.
    const remaining = (destination === section ? targetPhase : 0) - phase;
    const duration = section === 'education'
      ? (remaining < 0 ? .82 : 1.09)
      : (remaining < 0 ? .52 : .8);
    const step = delta / duration;
    phase += clamp(remaining, -step, step);
    if (phase === 0) enter(destination);
  }

  function enter(next) {
    if (section === next) return;
    section = next;
    age = 0;
    lastActivity = elapsed;
    waveShown = section !== 'home';
    sectionEffect = false;
    dozing = false;
  }

  function react() {
    reactionAge = 0;
    lastActivity = elapsed;
    if (section === 'home') waveShown = false;
    else if (!reduced.matches) onReaction('tap');
  }

  function activity() { lastActivity = elapsed; }

  function tick(delta, gaze) {
    advancePose(delta);
    elapsed += delta;
    age += delta;
    reactionAge += delta;
    blinkAge += delta;
    const quiet = reduced.matches;
    if (!quiet && elapsed >= nextBlink) {
      blinkAge = 0;
      nextBlink = elapsed + 3.5 + Math.random() * 2.8;
    }
    const blink = quiet || blinkAge > .18 ? 0 : Math.sin(Math.PI * blinkAge / .18);
    const idle = elapsed - lastActivity;
    const idlePhase = Math.max(0, idle - 8) % 12;
    const gettingSleepy = !quiet && section === 'home' && age > 7 && idle >= 8 && idlePhase < 3;
    if (gettingSleepy && !dozing) onReaction('sleep');
    dozing = gettingSleepy;

    const pose = poses[section];
    const weight = quiet ? 1 : smoothstep(phase, 0, 1);
    // The cap and book share a longer, staggered cue.
    const localTime = phase * (section === 'education' ? 1.09 : 1);
    const education = section === 'education';
    const capProgress = education ? (quiet ? 1 : Math.min(1, localTime / .85)) : 0;
    const liftCap = smoothstep(capProgress, 0, .39);
    const tossCap = smoothstep(capProgress, .38, 1);
    const watchCap = quiet || !education ? 0 : smoothstep(capProgress, .38, .66) * (1 - smoothstep(capProgress, .78, 1));
    const breathe = quiet ? 0 : Math.sin(elapsed * 2.15) * .012;
    const sway = quiet ? 0 : Math.sin(elapsed * 1.13) * .021;
    const nod = quiet || reactionAge > .58 ? 0 : Math.sin(Math.PI * reactionAge / .58) * .17;
    const track = !quiet && (section === 'home' || section === 'about') ? gaze : still;
    const blend = (from, to, rate = 10) => quiet ? to : damp(from, to, rate, delta);
    rig.avatar.rotation.y = blend(rig.avatar.rotation.y, pose.turn * weight);
    rig.updateIdle(quiet ? 0 : delta, pose.roll * weight + sway * .42);
    rig.head.rotation.x = blend(rig.head.rotation.x, pose.pitch * weight + breathe - track.y * .115 + nod - watchCap * .20 + (dozing ? .115 : 0));
    rig.head.rotation.y = blend(rig.head.rotation.y, track.x * .27);
    rig.head.rotation.z = blend(rig.head.rotation.z, -.024 + sway * .7 + (dozing ? -.06 : track.x * .035));

    const waveTime = Math.min(age, reactionAge);
    const wave = weight * (section === 'home' && !quiet
      ? smoothstep(waveTime, .10, .55) * (1 - smoothstep(waveTime, 1.80, 2.22))
      : 0);
    const waveSwing = Math.sin((waveTime - .56) * 13) *
      smoothstep(waveTime, .47, .73) * (1 - smoothstep(waveTime, 1.59, 1.90));
    if (wave > .86 && !waveShown) {
      waveShown = true;
      onReaction('wave');
    } else if (!quiet && !sectionEffect && age > .38) {
      sectionEffect = true;
      if (education) onReaction('wonder');
      if (section === 'open-source') onReaction('spark');
    }
    const expression = section === 'home'
      ? dozing ? 'sleepy' : age > 7 && wave > .45 ? 'smile' : 'neutral'
      : sectionFaces[section];
    const slowRest = dozing ? smoothstep(idlePhase, .45, 1.2) * (1 - smoothstep(idlePhase, 2, 2.75)) : 0;
    face.update(expression, Math.max(blink, slowRest), delta, quiet);
    const greet = smoothstep(age, .08, .42) * (1 - smoothstep(age, .74, 1.17));
    const idleTalk = Math.max(0, Math.sin(elapsed * 1.14 - .75)) ** 5 * smoothstep(age, 1.2, 2);
    const talk = section === 'about' && !quiet ? Math.max(greet, idleTalk) : 0;
    // The cap follows the hand out from the side, then arcs onto the head.
    // Calculate the destination from the current animated head pose.
    props.cap.visible = capProgress > .025;
    if (props.cap.visible) {
      capDestination.copy(capSeat);
      rig.head.localToWorld(capDestination);
      rig.spine.worldToLocal(capDestination);
      capPath.copy(capStash).lerp(capRelease, liftCap).lerp(capDestination, tossCap);
      capPath.y += tossCap * (1 - tossCap) * 1.6;
      rig.spine.localToWorld(capPath);
      rig.head.worldToLocal(capPath);
      props.cap.position.copy(capPath);
      props.cap.rotation.set(lerp(-.43, -.065, tossCap), lerp(.61, .04, tossCap), lerp(-.55, .12, tossCap));
      props.cap.scale.setScalar(lerp(.14, 1, smoothstep(capProgress, 0, .65)));
    }

    const offer = section === 'contact' && !quiet ? smoothstep(localTime, .43, .99) : 0;
    let carried;
    for (const cue of activeProps) {
      const shown = section === cue.section;
      const cueTime = education ? localTime : phase * (cue.time + .02);
      cue.progress = !shown ? 0 : quiet ? 1 : clamp((cueTime - (cue.delay ?? .02)) / cue.time, 0, 1);
      const eased = smoothstep(cue.progress, 0, 1);
      const [x, y, z] = cue.to;
      cue.offset.set(
        lerp(cue.from[0], x, eased) - x,
        lerp(cue.from[1], y, eased) - y + .065 * Math.sin(Math.PI * eased),
        lerp(cue.from[2], z, eased) - z,
      );
      cue.mesh.visible = cue.progress > .025;
      if (cue.mesh.visible) {
        cue.mesh.position.set(x, y, z).add(cue.offset);
        if (cue.name === 'envelope') cue.mesh.position.z += offer * .075;
        cue.mesh.scale.setScalar(lerp(.14, 1, smoothstep(cue.progress, 0, .72)));
        const [rx, ry, rz] = cue.angle, close = 1 - eased;
        cue.mesh.rotation.set(rx - close * .68, ry + close * .54,
          rz - close * .34 + (cue.name === 'briefcase' ? sway * 1.6 : 0));
      }
      if (shown) carried = cue;
    }
    props.hinge.rotation.x = lerp(-Math.PI / 2 + .13, .29, smoothstep(laptop.progress, .48, 1));
    const bookAngle = lerp(1.42, .19, smoothstep(book.progress, .23, .91));
    props.book.children.forEach((cover, index) => { cover.rotation.z = index === 0 ? -bookAngle : bookAngle; });
    const typing = section === 'projects' && !quiet ? smoothstep(localTime, .51, .83) : 0;
    const useCapHand = education && !quiet ? 1 - smoothstep(capProgress, .41, .88) : 0;
    const mayType = reactionAge < 1.5 ? 1.7 : 1;
    wrists.forEach((wrist, i) => {
      hand.set(...pose.hands[i]);
      if (carried?.grips.includes(i)) hand.addScaledVector(carried.offset, .77);
      if (i === 0 && useCapHand > 0) {
        hand.x = lerp(hand.x, lerp(-.43, -.61, liftCap), useCapHand);
        hand.y = lerp(hand.y, lerp(-.11, .82, liftCap), useCapHand);
        hand.z = lerp(hand.z, lerp(.05, .27, liftCap), useCapHand);
      }
      if (i === 0 && wave) {
        hand.x = lerp(hand.x, -.84 + waveSwing * .072, wave);
        hand.y = lerp(hand.y, .94 + waveSwing * .054, wave);
        hand.z = lerp(hand.z, .26 + waveSwing * .04, wave);
      }
      if (i === 1 && talk) {
        hand.y += talk * .28;
        hand.x += talk * .08;
        hand.z += talk * .14;
      }
      hand.y += typing * (.048 + .045 * Math.sin(elapsed * 15 * mayType + i * 2.8));
      hand.x += typing * Math.sin(elapsed * 7.7 + i) * .067;
      hand.z += offer * .075;
      wrist.set(blend(wrist.x, hand.x, 13), blend(wrist.y, hand.y, 16), blend(wrist.z, hand.z, 13));
      const baseWeight = section === 'home' ? (i === 0 ? wave : 0) : section === 'about' ? .45 + talk * .55 : 1;
      // Reach the grip before the object lifts away from the resting hand.
      const grip = i === 0 && education ? capProgress
        : carried?.grips.includes(i) ? carried.progress : 0;
      const reach = Math.max(weight, smoothstep(grip, 0, .19));
      armWeights[i] = blend(armWeights[i], baseWeight * reach, 11);
      const wristRoll = pose.palms[i] - (i === 0 ? wave * (.48 + waveSwing * .48) : 0);
      wristRolls[i] = blend(wristRolls[i], wristRoll, 14);
      if (armWeights[i] > .001) rig.aimArm(i, wrist, armWeights[i], wristRolls[i]);
    });
  }

  return { select, react, activity, tick };
}
