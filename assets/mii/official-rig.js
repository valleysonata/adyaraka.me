import { AnimationMixer, MathUtils, Matrix4, Quaternion, Vector3 } from './vendor/three.js';
import { group, material } from './props.js';

const BODY_BUILD_SCALE = .0152;
const BODY_HEIGHT_SCALE = .01285;
// FFL body models use seven body units for every ten head units.
export const HEAD_SCALE = BODY_BUILD_SCALE * 10 / 7;
const SPOKE_AXIS = new Vector3(0, 0, 1);
const targetInChest = new Vector3(), direction = new Vector3();
const bend = new Vector3(), upper = new Vector3(), lower = new Vector3();
const current = new Vector3(), orient = new Quaternion(), inverse = new Quaternion();
const armTwist = new Quaternion();

function angleArm(arm, target, weight, roll) {
  // Solve in the real 3DS chest bone's space. The skin's bind directions
  // point along +X on the left and -X on the right.
  const { shoulder, elbow, wrist, side, topLength, bottomLength } = arm;
  direction.subVectors(target, shoulder.position);
  const reach = MathUtils.clamp(direction.length(), 5, topLength + bottomLength - .25);
  direction.normalize();
  bend.set(side * .55, -1, -.22);
  bend.addScaledVector(direction, -bend.dot(direction)).normalize();
  const along = (topLength ** 2 - bottomLength ** 2 + reach ** 2) / (2 * reach);
  upper.copy(direction).multiplyScalar(along).addScaledVector(bend, Math.sqrt(topLength ** 2 - along ** 2));
  lower.copy(direction).multiplyScalar(reach).sub(upper);

  current.copy(elbow.position).normalize().applyQuaternion(shoulder.quaternion);
  orient.setFromUnitVectors(current, upper.normalize()).multiply(shoulder.quaternion);
  shoulder.quaternion.slerp(orient, weight);
  lower.applyQuaternion(inverse.copy(shoulder.quaternion).invert()).normalize();
  current.copy(wrist.position).normalize().applyQuaternion(elbow.quaternion);
  orient.setFromUnitVectors(current, lower).multiply(elbow.quaternion);
  elbow.quaternion.slerp(orient, weight);
  wrist.quaternion.multiply(armTwist.setFromAxisAngle(SPOKE_AXIS, roll * weight));
}

export function bindBody(scene, body) {
  const avatar = group(scene, 'Mii');
  avatar.add(body.scene);
  body.scene.scale.set(BODY_BUILD_SCALE, BODY_HEIGHT_SCALE, BODY_BUILD_SCALE);
  avatar.updateMatrixWorld(true);

  const node = name => {
    const part = body.scene.getObjectByName(name);
    if (!part) throw new Error('The supported 3DS rig is missing ' + name);
    return part;
  };
  const chest = node('chest');
  const headBone = node('head');
  const top = node('MaleBody_body');
  const bottom = node('MaleBody_leg');
  top.material = material(0x1e2022, .50);
  bottom.material = material(0x24272a, .58);
  top.frustumCulled = bottom.frustumCulled = false;

  const spine = group(avatar, 'Prop space');
  const headBasis = group(avatar, 'Head attachment');
  const head = group(headBasis, 'Gaze and cap');
  const avatarInverse = new Matrix4(), jointMatrix = new Matrix4();
  const scale = new Vector3();
  const attachments = [[chest, spine], [headBone, headBasis]].map(([bone, anchor]) => ({
    bone, anchor, bindRotation: bone.getWorldQuaternion(new Quaternion()).invert(),
  }));

  function updateAttachments() {
    // Follow the original joints while keeping the head and handheld props
    // rigid even when the body build and height use different scales.
    avatar.updateWorldMatrix(true, false);
    avatarInverse.copy(avatar.matrixWorld).invert();
    for (const { bone, anchor, bindRotation } of attachments) {
      bone.updateWorldMatrix(true, false);
      jointMatrix.multiplyMatrices(avatarInverse, bone.matrixWorld);
      jointMatrix.decompose(anchor.position, anchor.quaternion, scale);
      anchor.quaternion.normalize().multiply(bindRotation);
    }
  }

  const arms = ['r', 'l'].map((label, i) => {
    const shoulder = node('arm_' + label + '1');
    const elbow = node('arm_' + label + '2');
    const wrist = node('wrist_' + label);
    return { shoulder, elbow, wrist, side: i * 2 - 1, topLength: elbow.position.length(), bottomLength: wrist.position.length() };
  });
  const wait = body.animations.find(clip => clip.name === 'Wait00');
  if (!wait) throw new Error('The supported 3DS rig is missing the Wait00 clip');
  const mixer = new AnimationMixer(body.scene);
  mixer.clipAction(wait).play();
  mixer.update(0);
  const animatedJoints = [chest, ...arms.flatMap(arm => [arm.shoulder, arm.elbow, arm.wrist])];
  const idleRotations = animatedJoints.map(joint => joint.quaternion.clone());
  return {
    avatar, spine, head,
    updateIdle(delta, lean) {
      // Restore the clip's base rotations before adding this frame's offsets.
      // Constant tracks can be skipped by the mixer even when a bone was posed.
      animatedJoints.forEach((joint, i) => joint.quaternion.copy(idleRotations[i]));
      mixer.update(delta);
      animatedJoints.forEach((joint, i) => idleRotations[i].copy(joint.quaternion));
      chest.quaternion.multiply(armTwist.setFromAxisAngle(SPOKE_AXIS, lean));
      updateAttachments();
    },
    aimArm(index, target, weight, roll) {
      targetInChest.copy(target);
      spine.localToWorld(targetInChest);
      chest.worldToLocal(targetInChest);
      angleArm(arms[index], targetInChest, weight, roll);
    },
  };
}
