import { MathUtils, TextureSource, Vector3 } from './vendor/three.js';

const { damp, lerp, smoothstep } = MathUtils;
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

const propSlots = {
  laptop: ['projects', 0, .171, .492, 0, .14, 0],
  book: ['education', 0, .225, .483, -.43, 0, -.05],
  cap: ['education', 0, 1.409, -.115, -.065, .04, .12],
  briefcase: ['experience', -.46, -.032, .158, .065, -.08, -.09],
  wrench: ['open-source', .423, .34, .293, -.09, 0, -.25],
  envelope: ['contact', 0, .40, .576, -.10, -.07, -.065],
  document: ['resume', .028, .36, .55, -.17, -.09, -.10],
};

function blinkController(mask) {
  const original = mask.material.map;
  const image = original.image;
  const face = window.document.createElement('canvas');
  face.width = image.width;
  face.height = image.height;
  const context = face.getContext('2d');
  let last = 0;
  // The export bakes eyebrows, eyes, and mouth into one sheet. Compress only
  // the eye bands vertically; the original face map is used between blinks.
  const blinkTexture = original.clone();
  blinkTexture.source = new TextureSource(face);
  return amount => {
    const step = Math.round(amount * 5);
    if (step === last) return;
    last = step;
    if (!step) {
      mask.material.map = original;
      return;
    }
    context.clearRect(0, 0, face.width, face.height);
    context.drawImage(image, 0, 0);
    for (const x of [154, 277]) {
      context.clearRect(x, 237, 109, 63);
      const height = Math.round(63 - step * 11.4);
      context.drawImage(image, x, 237, 109, 63, x, 266 - height / 2, 109, height);
    }
    blinkTexture.needsUpdate = true;
    mask.material.map = blinkTexture;
  };
}

export function buildMotion(rig, props, mask, reduced) {
  let section = 'home', elapsed = 0, age = 0, reactionAge = Infinity;
  let nextBlink = 3.1, blinkAge = Infinity;
  const blink = blinkController(mask);
  const activeProps = Object.keys(propSlots).map(name => ({ name, mesh: props[name], reveal: 0 }));
  const wrists = rest.map(values => new Vector3(...values));
  const armWeights = [0, 0];

  function select(next) {
    if (section === next) return;
    section = next;
    age = 0;
  }

  function react() {
    reactionAge = 0;
  }

  function tick(delta, gaze) {
    elapsed += delta;
    age += delta;
    reactionAge += delta;
    blinkAge += delta;
    const quiet = reduced.matches;
    if (!quiet && elapsed >= nextBlink) {
      blinkAge = 0;
      nextBlink = elapsed + 3.5 + Math.random() * 2.8;
    }
    blink(quiet || blinkAge > .18 ? 0 : Math.sin(Math.PI * blinkAge / .18));

    const pose = poses[section];
    const breathe = quiet ? 0 : Math.sin(elapsed * 2.15) * .012;
    const sway = quiet ? 0 : Math.sin(elapsed * 1.13) * .021;
    const nod = quiet || reactionAge > .58 ? 0 : Math.sin(Math.PI * reactionAge / .58) * .17;
    const track = !quiet && (section === 'home' || section === 'about') ? gaze : { x: 0, y: 0 };
    const blend = (from, to, rate = 10) => quiet ? to : damp(from, to, rate, delta);
    rig.avatar.rotation.y = blend(rig.avatar.rotation.y, pose.turn);
    rig.updateIdle(quiet ? 0 : delta, pose.roll + sway * .42);
    rig.head.rotation.x = blend(rig.head.rotation.x, pose.pitch + breathe - track.y * .115 + nod);
    rig.head.rotation.y = blend(rig.head.rotation.y, track.x * .27);
    rig.head.rotation.z = blend(rig.head.rotation.z, -.024 + sway * .7);

    const waveTime = Math.min(age, reactionAge);
    const wave = section === 'home' && !quiet
      ? smoothstep(waveTime, .02, .38) * (1 - smoothstep(waveTime, 2.12, 2.63))
      : 0;
    const talk = section === 'about' && !quiet ? Math.max(0, Math.sin(elapsed * 1.14 - .75)) ** 5 : 0;
    const typing = section === 'projects' && !quiet ? smoothstep(age, .67, 1) : 0;
    const offer = section === 'contact' && !quiet ? smoothstep(age, .25, .94) : 0;
    const mayType = reactionAge < 1.5 ? 1.7 : 1;
    wrists.forEach((wrist, i) => {
      hand.set(...pose.hands[i]);
      if (i === 0 && wave) {
        hand.x = lerp(hand.x, -.53 + Math.sin(waveTime * 13) * .11, wave);
        hand.y = lerp(hand.y, .793 + Math.cos(waveTime * 13) * .045, wave);
        hand.z = lerp(hand.z, .19, wave);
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
      armWeights[i] = blend(armWeights[i], baseWeight, 11);
      if (armWeights[i] > .001) rig.aimArm(i, wrist, armWeights[i], pose.palms[i] - (i === 0 ? wave * .76 : 0));
    });

    for (const slot of activeProps) {
      const [forSection,x,y,z,rx,ry,rz] = propSlots[slot.name];
      const shouldShow = section === forSection && (quiet || age > .16);
      slot.reveal = quiet ? Number(shouldShow) : damp(slot.reveal, Number(shouldShow), shouldShow ? 6.6 : 9, delta);
      slot.mesh.visible = slot.reveal > .025;
      if (!slot.mesh.visible) continue;
      const reveal = smoothstep(slot.reveal, .02, .97);
      const hat = slot.name === 'cap';
      const close = 1 - reveal;
      slot.mesh.scale.setScalar(lerp(.37, 1, reveal));
      slot.mesh.position.set(x + close * (hat ? -.16 : -.29),
        y + close * (hat ? .26 : -.17), z - close * .34);
      slot.mesh.rotation.set(rx - close * .48, ry + close * .58, rz - close * .24);
      if (slot.name === 'envelope') slot.mesh.position.z += offer * .075;
      if (slot.name === 'briefcase') slot.mesh.rotation.z += sway * 1.6;
    }
    props.hinge.rotation.x = lerp(-Math.PI / 2 + .13, .29,
      quiet ? 1 : smoothstep(activeProps[0].reveal, .48, .975));
  }

  return { select, react, tick };
}
