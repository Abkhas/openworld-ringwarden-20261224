// SPDX-License-Identifier: MIT
// actors.js — everyone and everything that moves: the Ringwarden (hat, coat,
// scarf, lantern), townsfolk and choir, the three trams, crank wheels, the
// crank-lift, and pigeons. Drawn fresh into a dynamic mesh each frame so
// arms swing, wheels turn and coats bounce with the walk.

import { hex, scalec } from './engine.js';

const C = (h) => hex(h);

// A person standing at (x, y, z) facing yaw. pose drives the arms:
// walk | crank | lantern | wave | carry | choir | drive
export function person(m, x, y, z, yaw, o = {}) {
  const s = o.scale ?? 1;
  const coat = C(o.coat ?? '#b5502e'), hat = C(o.hat ?? '#f2d5a0');
  const skin = C(o.skin ?? '#e8b08a'), phase = o.phase ?? 0;
  const bounce = Math.abs(Math.sin(phase)) * 0.09 * (o.moving ? 1 : 0.25);
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const P = (lx, ly, lz) => [x + (lx * c + lz * sn) * s, y + (ly + bounce) * s, z + (-lx * sn + lz * c) * s];
  const B = (lx, ly, lz, sx, sy, sz, col, opt = {}) => {
    const p = P(lx, ly, lz);
    m.box(p[0], p[1], p[2], sx * s, sy * s, sz * s, yaw + (opt.yaw ?? 0), col, opt);
  };
  const swing = o.moving ? Math.sin(phase) * 0.55 : 0;
  // legs + boots, mid-stride
  for (const side of [-1, 1]) {
    const fwd = side * swing * 0.42;
    B(side * 0.21, 0.62, fwd * 0.6, 0.34, 1.05, 0.4, C(o.trousers ?? '#4a4038'));
    B(side * 0.21, 0.13, fwd + 0.1, 0.36, 0.26, 0.62, C('#3a2a1c'));
  }
  // coat: flared skirt, torso, belt, buttons
  B(0, 1.32, 0, 1.06, 0.95, 0.78, coat, { taper: 0.78 });
  B(0, 2.05, 0, 0.92, 0.85, 0.68, coat, { taper: 0.9 });
  B(0, 1.78, 0, 0.98, 0.2, 0.74, C('#3a2a1c'));
  B(0, 1.78, 0.39, 0.24, 0.16, 0.06, C('#e8b04b'));
  if (o.satchel) {
    B(0.52, 1.55, -0.18, 0.55, 0.7, 0.34, C('#7a4b26'));
    m.beam(P(-0.4, 2.42, 0.3), P(0.52, 1.9, 0.05), 0.07 * s, C('#5d3a22'));
  }
  if (o.scarf) {
    B(0, 2.52, 0, 0.72, 0.3, 0.62, C(o.scarf));
    const tail = Math.sin(phase * 0.7 + 1) * 0.12;
    B(0.3 + tail, 2.05, -0.42, 0.34, 0.85, 0.12, C(o.scarf));
    B(0.3 + tail * 1.6, 1.6, -0.5, 0.3, 0.28, 0.1, scalec(C(o.scarf), 0.85));
  }
  // head, hair, hat with brim
  const head = P(0, 2.92, 0);
  m.sphere(head[0], head[1], head[2], 0.4 * s, skin, { seg: 9, rings: 6 });
  B(0, 3.08, -0.1, 0.72, 0.34, 0.66, C(o.hair ?? '#5d3a22'));
  const brim = P(0, 3.24, 0);
  m.cylinder(brim[0], brim[1], brim[2], 0.78 * s, 0.09 * s, 12, hat);
  m.cylinder(brim[0], brim[1] + 0.08 * s, brim[2], 0.44 * s, 0.52 * s, 10, hat, { rTop: 0.38 * s, cap: true });
  m.cylinder(brim[0], brim[1] + 0.08 * s, brim[2], 0.46 * s, 0.17 * s, 10, C(o.hatBand ?? '#b5502e'));
  // arms by pose
  const arm = (side, shoulder, hand, sleeve = coat) => {
    m.beam(P(side * 0.52, 2.38, 0), P(...shoulder), 0.17 * s, sleeve);
    m.beam(P(...shoulder), P(...hand), 0.14 * s, sleeve);
    const hp = P(...hand);
    m.sphere(hp[0], hp[1], hp[2], 0.16 * s, skin, { seg: 7 });
  };
  const pose = o.pose ?? 'walk';
  if (pose === 'crank') {
    const a = o.crankAngle ?? 0;
    arm(-1, [-0.72, 2.1, 0.55], [-0.55 + Math.cos(a) * 0.3, 2.15 + Math.sin(a) * 0.55, 1.05]);
    arm(1, [0.72, 2.1, 0.55], [0.55 + Math.cos(a + Math.PI) * 0.3, 2.15 + Math.sin(a + Math.PI) * 0.55, 1.05]);
  } else if (pose === 'lantern') {
    arm(-1, [-0.78, 2.05, 0.3], [-0.72, 1.75, 0.85]);
    arm(1, [0.7, 2.0, -swing * 0.4], [0.66, 1.45, -swing * 0.7]);
    // lantern staff in the left hand
    const top = P(-0.72, 3.15, 0.85), bot = P(-0.72, 0.15, 0.85);
    m.beam(bot, top, 0.06 * s, C('#6b4a2a'));
    const lp = P(-0.72, 2.62, 0.85);
    m.box(lp[0], lp[1], lp[2], 0.46 * s, 0.6 * s, 0.46 * s, yaw, C('#ffcf7a'), { emissive: 1.1 });
    m.cone(lp[0], lp[1] + 0.3 * s, lp[2], 0.42 * s, 0.34 * s, 4, C('#b5502e'));
  } else if (pose === 'wave') {
    arm(-1, [-0.7, 2.0, 0.1], [-0.66, 1.45, 0.2]);
    const w = Math.sin(phase * 3) * 0.22;
    arm(1, [0.85, 2.85, 0.1], [0.8 + w, 3.55, 0.15]);
  } else if (pose === 'carry') {
    arm(-1, [-0.72, 2.0, 0.45], [-0.42, 1.8, 0.85]);
    arm(1, [0.72, 2.0, 0.45], [0.42, 1.8, 0.85]);
    B(0, 2.0, 0.85, 0.95, 0.75, 0.6, C(o.carry ?? '#8a6a45'));
  } else if (pose === 'choir') {
    arm(-1, [-0.68, 2.05, 0.42], [-0.3, 1.95, 0.8]);
    arm(1, [0.68, 2.05, 0.42], [0.3, 1.95, 0.8]);
    B(0, 2.05, 0.82, 0.72, 0.09, 0.52, C('#fff3d9'));
  } else if (pose === 'drive') {
    arm(-1, [-0.7, 2.15, 0.5], [-0.45, 2.2, 0.95]);
    arm(1, [0.7, 2.15, 0.5], [0.45, 2.2, 0.95]);
  } else {
    arm(-1, [-0.7, 2.0, swing * 0.45], [-0.66, 1.45, swing * 0.8]);
    arm(1, [0.7, 2.0, -swing * 0.45], [0.66, 1.45, -swing * 0.8]);
  }
  return P(0, 3.5, 0); // head top, for markers
}

// The Ringwarden: teal hat, mustard coat, red scarf, satchel, lantern staff.
// Built hero-large (scale 1.26) so she owns a quarter of the cover frame.
export function warden(m, x, y, z, yaw, o = {}) {
  return person(m, x, y, z, yaw, {
    coat: '#e8a83a', hat: '#1f6b6b', hatBand: '#b5502e', scarf: '#b5502e',
    trousers: '#3f4a5a', satchel: true, hair: '#3a2a1c',
    pose: o.pose ?? 'lantern', phase: o.phase ?? 0, moving: o.moving,
    crankAngle: o.crankAngle, scale: 1.26,
  });
}

// Long golden-hour blob shadow, stretched away from the low sun so actors
// and trams sit IN the street instead of floating over a flat wash.
export function blobShadow(m, x, y, z, rx, rz, yaw = 0) {
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const ox = rx * 0.55, oz = rz * 0.4; // sun is north-west: shadows fall south-east
  const P = (lx, lz) => [x + ox + lx * c + lz * sn, y + 0.17, z + oz - lx * sn + lz * c];
  const col = hex('#6e4a30');
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pts.push(P(Math.cos(a) * rx, Math.sin(a) * rz));
  }
  for (let i = 1; i < 9; i++) m.tri(pts[0], pts[i + 1], pts[i], col);
}

// A ring tram: body, glowing window band, roof, pantograph, wheels, bell.
export function tram(m, x, y, z, yaw, spec, o = {}) {
  const body = C(spec.body), trim = C(spec.trim), roof = C(spec.roof);
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const P = (lx, ly, lz) => [x + lx * c + lz * sn, y + ly, z - lx * sn + lz * c];
  const B = (lx, ly, lz, sx, sy, sz, col, opt = {}) => {
    const p = P(lx, ly, lz); m.box(p[0], p[1], p[2], sx, sy, sz, yaw, col, opt);
  };
  const L = 11, W = 3.4;
  B(0, 0.55, 0, L - 0.6, 0.7, W - 0.5, C('#3c3a44'));            // chassis
  B(0, 2.15, 0, L, 2.6, W, body);                                 // body
  B(0, 1.15, 0, L + 0.08, 0.5, W + 0.08, trim);                   // skirt stripe
  B(0, 3.62, 0, L + 0.5, 0.5, W + 0.45, roof, { taper: 0.94 });   // roof
  B(0, 4.02, 0, L * 0.55, 0.42, W * 0.55, roof);                  // clerestory
  for (const end of [-1, 1]) {
    B(end * (L / 2 + 0.28), 2.0, 0, 0.7, 2.3, W - 0.7, body, { taper: 0.82 }); // cab ends
    B(end * (L / 2 + 0.66), 2.75, 0, 0.14, 1.15, 2.0, C('#ffe9a8'), { emissive: 0.9 }); // cab glass
    const lamp = P(end * (L / 2 + 0.78), 1.55, 0);
    m.sphere(lamp[0], lamp[1], lamp[2], 0.34, C('#ffdf8a'), { emissive: 1.2, seg: 8 });
    B(end * (L / 2 + 0.5), 0.62, 0, 0.5, 0.34, 2.6, trim);        // cowcatcher bar
  }
  // window band with passenger silhouettes
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const lx = -4.3 + i * 1.72;
      B(lx, 2.72, side * (W / 2 + 0.05), 1.28, 1.3, 0.1, C('#ffdf9a'), { emissive: 0.85 });
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0)
        B(lx, 2.62, side * (W / 2 + 0.12), 0.52, 0.85, 0.08, C('#4a3a30'));
    }
    B(0, 3.42, side * (W / 2 + 0.06), L - 0.4, 0.22, 0.1, trim);
  }
  // wheels + rods
  for (const lx of [-3.9, -2.6, 2.6, 3.9]) for (const side of [-1, 1]) {
    const p = P(lx, 0.52, side * 1.55);
    m.cylinder(p[0], p[1] - 0.52, p[2], 0.52, 1.04, 10, C('#26222e'));
  }
  // pantograph to the overhead wire + roof bell
  const pTop = P(0, 6.1, 0);
  m.beam(P(-1.6, 4.2, -0.8), pTop, 0.09, C('#3c3a44'));
  m.beam(P(1.6, 4.2, 0.8), pTop, 0.09, C('#3c3a44'));
  m.beam(P(-1.6, 4.2, 0.8), pTop, 0.09, C('#3c3a44'));
  m.beam(P(1.6, 4.2, -0.8), pTop, 0.09, C('#3c3a44'));
  B(0, 6.18, 0, 2.6, 0.14, 0.5, C('#3c3a44'));
  const bell = P(3.4, 4.35, 0);
  m.cylinder(bell[0], bell[1], bell[2], 0.42, 0.62, 9, C('#e8b04b'), { rTop: 0.18 });
  if (o.driver) person(m, ...P(4.55, 0.85, 0), yaw + Math.PI / 2, {
    coat: '#e8a83a', hat: '#1f6b6b', scarf: '#b5502e', pose: 'drive', scale: 1.05,
  });
  if (o.choir) for (let i = 0; i < 4; i++)
    person(m, ...P(-3.4 + i * 1.9, 0.8, i % 2 ? 0.8 : -0.8), yaw + Math.PI / 2, {
      coat: '#f7ead0', hat: '#e8b04b', pose: 'choir', scale: 0.98, phase: i,
    });
  return P(0, 6.4, 0);
}

// The great crank wheel at a station, spinning as the ring turns.
export function crankWheel(m, x, y, z, yaw, spin) {
  const brass = C('#c9962e'), dark = C('#6b4a2a');
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const P = (lx, ly, lz) => [x + lx * c + lz * sn, y + ly, z - lx * sn + lz * c];
  const centre = P(0, 3.3, 0);
  const R = 1.95, seg = 14;
  for (let i = 0; i < seg; i++) {
    const a1 = spin + (i / seg) * Math.PI * 2, a2 = spin + ((i + 1) / seg) * Math.PI * 2;
    m.beam(P(Math.cos(a1) * R, 3.3 + Math.sin(a1) * R, 0),
      P(Math.cos(a2) * R, 3.3 + Math.sin(a2) * R, 0), 0.17, brass);
  }
  for (let i = 0; i < 4; i++) {
    const a = spin + i * Math.PI / 2;
    m.beam(centre, P(Math.cos(a) * R, 3.3 + Math.sin(a) * R, 0), 0.13, dark);
    const hp = P(Math.cos(a) * R, 3.3 + Math.sin(a) * R, 0.55);
    m.beam(P(Math.cos(a) * R, 3.3 + Math.sin(a) * R, 0), hp, 0.11, dark);
    m.sphere(hp[0], hp[1], hp[2], 0.2, C('#b5502e'), { seg: 7 });
  }
  m.sphere(centre[0], centre[1], centre[2], 0.42, brass, { seg: 9 });
  // gear teeth below, meshing with the ring
  for (let i = 0; i < 8; i++) {
    const a = -spin * 2 + (i / 8) * Math.PI * 2;
    const p = P(Math.cos(a) * 0.85, 1.15 + Math.sin(a) * 0.85, 0);
    m.box(p[0], p[1], p[2], 0.34, 0.34, 0.5, yaw, brass);
  }
}

// Crank-lift between rings: platform, frame, pulley, counterweight.
export function crankLift(m, x, y, z, yaw, liftT) {
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const P = (lx, ly, lz) => [x + lx * c + lz * sn, y + ly, z - lx * sn + lz * c];
  const B = (lx, ly, lz, sx, sy, sz, col, opt = {}) => {
    const p = P(lx, ly, lz); m.box(p[0], p[1], p[2], sx, sy, sz, yaw, col, opt);
  };
  for (const sx of [-2.6, 2.6]) for (const sz of [-2.2, 2.2])
    B(sx, 4.6, sz, 0.42, 9.2, 0.42, C('#6b4a2a'));
  B(0, 9.35, 0, 6.2, 0.5, 5.4, C('#8a6a45'));
  B(0, 9.95, 0, 5.2, 0.8, 4.4, C('#b5502e'), { taper: 0.85 });
  const py = 0.7 + liftT * 7.6;
  B(0, py, 0, 4.9, 0.35, 4.1, C('#c9a876'));
  for (const sx of [-2.3, 2.3]) B(sx, py + 0.65, 0, 0.18, 1.0, 4.1, C('#e8b04b'));
  for (const sz of [-1.95, 1.95]) B(0, py + 0.65, sz, 4.9, 1.0, 0.18, C('#e8b04b'));
  m.beam(P(0, 9.1, 0), P(0, py + 0.2, 0), 0.07, C('#3c3a44'));
  B(3.3, 8.6 - liftT * 7.6, 0, 1.1, 1.7, 1.1, C('#5a5a66')); // counterweight
  const lamp = P(0, 10.7, 0);
  m.sphere(lamp[0], lamp[1], lamp[2], 0.42, C('#ffcf7a'), { emissive: 1.05, seg: 8 });
  return py;
}

// Pigeon: body, head, flapping wings.
export function pigeon(m, x, y, z, yaw, flap) {
  const grey = C('#9aa3b8'), dark = C('#6b7690');
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const P = (lx, ly, lz) => [x + lx * c + lz * sn, y + ly, z - lx * sn + lz * c];
  m.sphere(x, y, z, 0.34, grey, { seg: 7, rings: 5, squash: 0.85 });
  const hp = P(0, 0.22, 0.42);
  m.sphere(hp[0], hp[1], hp[2], 0.19, C('#3f7a7a'), { seg: 7 });
  const w = Math.sin(flap) * 0.55;
  m.tri(P(0, 0.1, 0.25), P(0, 0.1, -0.45), P(-1.05, 0.15 + w, -0.15), dark);
  m.tri(P(0, 0.1, -0.45), P(0, 0.1, 0.25), P(1.05, 0.15 + w, -0.15), dark);
  m.tri(P(0, 0.05, -0.3), P(-0.3, 0.02, -0.95), P(0.3, 0.02, -0.95), dark);
}
