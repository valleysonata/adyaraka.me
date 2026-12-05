import {
  BoxGeometry, CapsuleGeometry, CylinderGeometry, ExtrudeGeometry, Group,
  Mesh, MeshStandardMaterial, Shape, SphereGeometry,
} from './vendor/three.js';

export const material = (color, roughness = .58, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });

export function group(parent, name, x = 0, y = 0, z = 0) {
  const node = new Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function part(parent, geometry, surface, x, y, z) {
  const object = new Mesh(geometry, surface);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

const roundedSphere = new SphereGeometry(1, 20, 14);

export function ball(parent, surface, x, y, z, sx, sy, sz) {
  const object = part(parent, roundedSphere, surface, x, y, z);
  object.scale.set(sx, sy, sz);
  return object;
}

function box(parent, surface, x, y, z, width, height, depth) {
  return part(parent, new BoxGeometry(width, height, depth), surface, x, y, z);
}

function shape(parent, surface, x, y, z, outline, depth, bevel) {
  const path = new Shape();
  path.moveTo(...outline[0]);
  for (const vertex of outline.slice(1)) path.lineTo(...vertex);
  path.closePath();
  return part(parent, new ExtrudeGeometry(path, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2,
  }), surface, x, y, z);
}

function roundedBox(parent, surface, x, y, z, width, height, depth, radius = .025) {
  const w = width / 2 - radius, h = height / 2 - radius;
  return shape(parent, surface, x, y, z - depth / 2,
    [[-w,-h],[w,-h],[w,h],[-w,h]], depth, radius);
}

function capsule(parent, surface, length, radius) {
  return part(parent, new CapsuleGeometry(radius, length - .68 * radius, 5, 12),
    surface, 0, -length / 2, 0);
}

export function buildProps(spine, head) {
  const frost = material(0xbfcfd4, .38, .16);
  const slate = material(0x364b57, .5);
  const ink = material(0x203743, .54);
  const jade = material(0x3a9586);
  const paper = material(0xfff7e1, .85);
  const line = material(0x82a1a1);
  const white = material(0xfcfdf5, .8);
  const gold = material(0xe4ae48, .5);
  const leather = material(0x865a43, .62);
  const leatherDark = material(0x523627, .68);

  const laptop = group(spine, 'Laptop');
  roundedBox(laptop, frost, 0, 0, 0, .79, .455, .033, .021).rotation.x = Math.PI / 2;
  box(laptop, slate, 0, .027, .028, .648, .01, .219);
  for (let row = 0; row < 3; row++) {
    for (let key = 0; key < 8; key++) {
      box(laptop, ink, -.276 + key * .079, .036, -.044 + row * .073, .06, .009, .052);
    }
  }
  box(laptop, frost, 0, .025, -.147, .238, .009, .107);
  const hinge = group(laptop, 'Laptop screen hinge', 0, .018, .205);
  const back = roundedBox(hinge, frost, 0, .203, 0, .79, .41, .035, .024);
  box(hinge, ink, 0, .205, -.025, .73, .343, .018);
  box(hinge, jade, 0, .208, -.038, .69, .31, .005);
  ball(hinge, white, 0, .207, .027, .046, .046, .008);
  back.name = 'Laptop lid';

  const book = group(spine, 'Open book');
  for (const side of [-1, 1]) {
    const leaf = group(book, 'Book cover and pages');
    leaf.rotation.z = side * .19;
    roundedBox(leaf, jade, side * .195, -.025, 0, .388, .48, .026, .016).rotation.x = Math.PI / 2;
    roundedBox(leaf, paper, side * .187, .006, 0, .355, .443, .029, .012).rotation.x = Math.PI / 2;
    for (let row = 0; row < 4; row++) box(leaf, line, side * .187, .036, -.128 + row * .077, .216, .003, .009);
  }
  const cap = group(head, 'Graduation cap');
  const crown = part(cap, new CylinderGeometry(.354, .439, .151, 24), ink, 0, -.051, 0);
  crown.scale.z = .9;
  roundedBox(cap, slate, 0, .034, 0, .94, .86, .042, .015).rotation.set(Math.PI / 2, 0, Math.PI / 4);
  ball(cap, ink, 0, .073, 0, .047, .02, .047);
  box(cap, gold, .203, .07, .24, .018, .012, .62).rotation.y = .66;
  capsule(group(cap, 'Tassel', .395, .068, .473), gold, .205, .02);

  const briefcase = group(spine, 'Briefcase');
  roundedBox(briefcase, leather, 0, -.31, 0, .47, .34, .13, .034);
  roundedBox(briefcase, leatherDark, 0, -.265, .074, .437, .17, .015, .017);
  box(briefcase, leatherDark, -.101, -.116, 0, .043, .085, .05);
  box(briefcase, leatherDark, .101, -.116, 0, .043, .085, .05);
  roundedBox(briefcase, leatherDark, 0, -.063, 0, .244, .044, .045, .016);
  roundedBox(briefcase, gold, 0, -.33, .09, .094, .055, .007, .01);

  const wrench = group(spine, 'Open-ended wrench');
  const steel = material(0x9abac3, .31, .34);
  roundedBox(wrench, steel, 0, .144, 0, .105, .431, .045, .026);
  shape(wrench, steel, 0, .321, -.023, [
    [-.056, -.032],[-.129, .037],[-.161, .144],[-.102, .219],[-.069, .153],
    [0, .101],[.07, .149],[.11, .216],[.161, .147],[.128, .041],[.059, -.039],
  ], .047, .012);
  roundedBox(wrench, jade, 0, .095, .019, .062, .22, .018, .019);

  const envelope = group(spine, 'Envelope');
  roundedBox(envelope, white, 0, 0, 0, .611, .379, .025, .015);
  shape(envelope, paper, 0, 0, .021, [[-.294,.166],[0,-.063],[.294,.166]], .006, .006);
  shape(envelope, line, 0, 0, .019, [[-.293,-.169],[-.03,.033],[-.265,-.169]], .001, 0);
  shape(envelope, line, 0, 0, .019, [[.293,-.169],[.03,.033],[.265,-.169]], .001, 0);
  ball(envelope, jade, 0, -.063, .03, .04, .034, .009);

  const document = group(spine, 'Résumé document');
  roundedBox(document, frost, .024, -.028, -.022, .466, .599, .015, .01);
  shape(document, white, 0, 0, 0, [[-.24,-.29],[.24,-.29],[.24,.185],[.141,.293],[-.24,.293]], .018, .008);
  shape(document, frost, 0, 0, .022, [[.141,.293],[.141,.185],[.24,.185]], .004, .004);
  box(document, jade, -.041, .159, .035, .259, .035, .006);
  for (const [i,width] of [.29,.329,.31,.255,.33,.29].entries()) {
    const y = .074 - i * .052 - (i > 2 ? .019 : 0);
    box(document, line, -.169 + width / 2, y, .034, width, .015, .005);
  }

  return { laptop, hinge, book, cap, briefcase, wrench, envelope, document };
}
