// SPDX-License-Identifier: MIT
// world.js — builds Vessal, the ring-city: 4 turning terraced rings, 12 named
// districts of low-poly houses, 24 landmark silhouettes, bridges, avenues,
// tram rails, lanterns, banners and stalls. Each ring is one merged mesh so
// a crank can swing whole districts past the player; district windows are
// separate meshes so relighting a district is a tint change, seen at once.

import { Mesh, hex, mixc, scalec, rng } from './engine.js';
import { RINGS, DISTRICTS, LANDMARKS, CRANK_STATIONS } from './data.js';

const C = (h) => hex(h);
const polar = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

// District k of a ring occupies a 120° arc; local angle of its centre:
export const districtCentre = (d) => {
  const k = DISTRICTS.filter((x) => x.ring === d.ring).indexOf(d);
  return k * (Math.PI * 2 / 3) + d.ring * 0.35;
};

function building(m, win, rand, x, z, baseY, ry, palette, roofCol, opts = {}) {
  const w = 4.6 + rand() * 4.2, d = 5 + rand() * 3;
  const floors = opts.low ? 2 + (rand() < 0.35 ? 1 : 0)
    : 2 + Math.floor(rand() * 3) + (rand() < 0.14 ? 1 : 0);
  const h = floors * 2.9 + rand() * 1.4;
  const wall = C(palette[Math.floor(rand() * palette.length)]);
  const tinted = rand() < 0.5 ? mixc(wall, C('#fff3d9'), rand() * 0.14)
    : mixc(wall, C('#8a5a3a'), rand() * 0.16);
  // Roof colour drifts per house so a street never reads as stamped copies.
  const roofAlt = ['#b5502e', '#8a4b2a', '#2e7d6b', '#4a5a7a', '#7a4a5a', '#a85838'][Math.floor(rand() * 6)];
  const roofC = mixc(C(roofCol), C(roofAlt), rand() * 0.5);
  roofCol = '#' + roofC.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  m.box(x, baseY + h / 2, z, w, h, d, ry, tinted, { top: scalec(tinted, 0.9) });
  // plinth + cornice lines give the facade its read at distance
  m.box(x, baseY + 0.35, z, w + 0.3, 0.7, d + 0.3, ry, scalec(tinted, 0.72));
  m.box(x, baseY + h - 0.18, z, w + 0.35, 0.36, d + 0.35, ry, scalec(tinted, 1.06));
  const roofKind = rand();
  if (roofKind < 0.72) m.roof(x, baseY + h, z, w, 1.8 + rand() * 1.4, d, ry, C(roofCol));
  else if (roofKind < 0.86) {
    m.box(x, baseY + h + 0.5, z, w * 0.92, 1.0, d * 0.92, ry, scalec(C(roofCol), 1.05));
    m.sphere(x, baseY + h + 1.0, z, Math.min(w, d) * 0.34, C(roofCol), { squash: 0.85, seg: 9 });
  } else {
    m.box(x, baseY + h + 0.45, z, w * 0.7, 0.9, d * 0.7, ry, tinted);
    m.roof(x, baseY + h + 0.9, z, w * 0.7, 1.5, d * 0.7, ry, C(roofCol));
  }
  if (rand() < 0.55) { // chimney
    const cx = x + Math.cos(ry) * w * 0.28, cz = z - Math.sin(ry) * w * 0.28;
    m.box(cx, baseY + h + 1.5, cz, 0.7, 2.0, 0.7, ry, C('#9c6a52'));
  }
  // Windows on the street face (local +z after yaw), warm and emissive.
  const cols = Math.max(2, Math.round(w / 2.1));
  const fwd = [Math.sin(ry), Math.cos(ry)]; // local +z in world xz
  const side = [Math.cos(ry), -Math.sin(ry)];
  for (let f = 0; f < floors; f++) for (let ci = 0; ci < cols; ci++) {
    if (rand() < 0.18) continue;
    const off = (ci - (cols - 1) / 2) * (w / cols);
    const wx = x + side[0] * off + fwd[0] * (d / 2 + 0.06);
    const wz = z + side[1] * off + fwd[1] * (d / 2 + 0.06);
    const wy = baseY + 1.7 + f * 2.9;
    const warm = mixc(C('#ffb84d'), C('#ffe9a8'), rand());
    const s = 0.42;
    const p = (so, yo) => [wx + side[0] * so, wy + yo, wz + side[1] * so];
    win.quad(p(-s, -s * 1.25), p(s, -s * 1.25), p(s, s * 1.25), p(-s, s * 1.25), warm, 0.85);
    // shutters
    if (rand() < 0.5) {
      const sh = C(opts.shutter ?? '#2e7d6b');
      m.quad(p(-s - 0.34, -s * 1.25), p(-s - 0.05, -s * 1.25), p(-s - 0.05, s * 1.25), p(-s - 0.34, s * 1.25), sh);
      m.quad(p(s + 0.05, -s * 1.25), p(s + 0.34, -s * 1.25), p(s + 0.34, s * 1.25), p(s + 0.05, s * 1.25), sh);
    }
  }
  // Side windows so gable walls never read blank from the avenue
  for (const sgn of [-1, 1]) {
    for (let f = 0; f < floors; f++) for (let ci = 0; ci < 2; ci++) {
      if (rand() < 0.35) continue;
      const off = (ci - 0.5) * (d / 2.2);
      const wx = x + side[0] * sgn * (w / 2 + 0.06) + fwd[0] * off;
      const wz = z + side[1] * sgn * (w / 2 + 0.06) + fwd[1] * off;
      const wy = baseY + 1.7 + f * 2.9;
      const warm = mixc(C('#ffb84d'), C('#ffe9a8'), rand());
      const s = 0.4;
      const p = (fo, yo) => [wx + fwd[0] * fo, wy + yo, wz + fwd[1] * fo];
      if (sgn > 0) win.quad(p(-s, -s * 1.25), p(s, -s * 1.25), p(s, s * 1.25), p(-s, s * 1.25), warm, 0.85);
      else win.quad(p(s, -s * 1.25), p(-s, -s * 1.25), p(-s, s * 1.25), p(s, s * 1.25), warm, 0.85);
    }
  }
  // Door + step
  const dx = x + fwd[0] * (d / 2 + 0.07), dz = z + fwd[1] * (d / 2 + 0.07);
  const dp = (so, yo) => [dx + side[0] * so, baseY + yo, dz + side[1] * so];
  m.quad(dp(-0.55, 0), dp(0.55, 0), dp(0.55, 2.1), dp(-0.55, 2.1), C('#5d3a22'));
  // Shopfront: painted sign board + striped awning over the ground floor.
  if (rand() < 0.62) {
    const signC = C(['#b5502e', '#2e7d6b', '#e8b04b', '#4a5a7a', '#7a4a8a'][Math.floor(rand() * 5)]);
    m.quad(dp(-w * 0.36, 2.75), dp(w * 0.36, 2.75), dp(w * 0.36, 3.55), dp(-w * 0.36, 3.55), signC, 0.22);
    const awn = (so, yo, fo) => [dx + side[0] * so + fwd[0] * fo, baseY + yo, dz + side[1] * so + fwd[1] * fo];
    for (let i = 0; i < 5; i++) {
      const s0 = -w * 0.4 + (w * 0.8 / 5) * i, s1 = -w * 0.4 + (w * 0.8 / 5) * (i + 1);
      m.quad(awn(s0, 2.7, 0), awn(s1, 2.7, 0), awn(s1, 2.25, 1.25), awn(s0, 2.25, 1.25),
        i % 2 ? C('#fff3d9') : signC);
    }
  }
  // Balcony slab with rail on the second floor.
  if (floors >= 3 && rand() < 0.4) {
    const bx = x + fwd[0] * (d / 2 + 0.55), bz = z + fwd[1] * (d / 2 + 0.55);
    m.box(bx, baseY + 4.55, bz, w * 0.62, 0.18, 1.1, ry, C('#8a6a45'));
    const rp = (so, yo) => [bx + side[0] * so + fwd[0] * 0.5, baseY + yo, bz + side[1] * so + fwd[1] * 0.5];
    m.quad(rp(-w * 0.31, 4.65), rp(w * 0.31, 4.65), rp(w * 0.31, 5.35), rp(-w * 0.31, 5.35), C('#3c3a44'));
  }
  // Dormer poking through the pitched roof.
  if (rand() < 0.42) {
    const off = (rand() - 0.5) * w * 0.4;
    const px = x + side[0] * off + fwd[0] * d * 0.18, pz = z + side[1] * off + fwd[1] * d * 0.18;
    m.box(px, baseY + h + 0.75, pz, 1.15, 1.5, 1.15, ry, tinted);
    m.roof(px, baseY + h + 1.5, pz, 1.15, 0.75, 1.15, ry, C(roofCol));
    const wp2 = (so, yo) => [px + side[0] * so + fwd[0] * 0.6, baseY + h + yo, pz + side[1] * so + fwd[1] * 0.6];
    win.quad(wp2(-0.32, 0.45), wp2(0.32, 0.45), wp2(0.32, 1.15), wp2(-0.32, 1.15), C('#ffcf7a'), 0.9);
  }
  return h;
}

function tree(m, rand, x, z, baseY, autumn) {
  m.cylinder(x, baseY, z, 0.22, 1.9, 6, C('#6b4a2a'));
  const greens = autumn ? ['#e07f2e', '#d96f3f', '#e8b04b', '#b5502e'] : ['#3f8a4a', '#57a85a', '#2e7d5b', '#7ab648'];
  const c1 = C(greens[Math.floor(rand() * greens.length)]);
  m.sphere(x, baseY + 3.1, z, 1.55 + rand() * 0.5, c1, { seg: 8, squash: 1.12 });
  m.sphere(x + 0.9, baseY + 2.3, z + 0.4, 1.0, scalec(c1, 0.88), { seg: 7 });
  m.sphere(x - 0.8, baseY + 2.5, z - 0.5, 0.9, scalec(c1, 1.08), { seg: 7 });
}

function lanternPost(m, x, z, baseY, ry) {
  m.cylinder(x, baseY, z, 0.11, 3.6, 6, C('#3c3a44'));
  const ax = x + Math.sin(ry) * 0.85, az = z + Math.cos(ry) * 0.85;
  m.beam([x, baseY + 3.55, z], [ax, baseY + 3.8, az], 0.07, C('#3c3a44'));
  m.box(ax, baseY + 3.35, az, 0.52, 0.68, 0.52, ry, C('#ffcf7a'), { emissive: 1.0 });
  m.cone(ax, baseY + 3.7, az, 0.48, 0.4, 4, C('#b5502e'));
  return [ax, baseY + 3.35, az];
}

function stall(m, rand, x, z, baseY, ry) {
  const cols = ['#b5502e', '#2e7d6b', '#e8b04b', '#7a4a8a', '#d96f3f'];
  const c = C(cols[Math.floor(rand() * cols.length)]);
  m.box(x, baseY + 0.65, z, 2.6, 1.3, 1.7, ry, C('#8a6a45'));
  for (const [ox, oz] of [[-1.15, -0.7], [1.15, -0.7], [-1.15, 0.7], [1.15, 0.7]]) {
    const px = x + ox * Math.cos(ry) + oz * Math.sin(ry), pz = z - ox * Math.sin(ry) + oz * Math.cos(ry);
    m.cylinder(px, baseY, pz, 0.07, 2.5, 5, C('#6b4a2a'));
  }
  // striped awning, tilted toward the street
  const stripes = 6;
  for (let i = 0; i < stripes; i++) {
    const t0 = -1.5 + (3 / stripes) * i, t1 = -1.5 + (3 / stripes) * (i + 1);
    const P = (lx, ly, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), baseY + ly, z - lx * Math.sin(ry) + lz * Math.cos(ry)];
    m.quad(P(t0, 2.85, -1.05), P(t1, 2.85, -1.05), P(t1, 2.35, 1.15), P(t0, 2.35, 1.15),
      i % 2 ? C('#fff3d9') : c);
  }
  // goods: bright heaps
  for (let i = 0; i < 4; i++) {
    const gx = x + (rand() - 0.5) * 1.9, gz = z + (rand() - 0.5) * 0.9;
    m.sphere(gx, baseY + 1.45, gz, 0.34, C(cols[Math.floor(rand() * cols.length)]), { seg: 7, squash: 0.7 });
  }
}

function bannerSpan(m, a, b, rand) {
  const cols = ['#e07f2e', '#2e7d6b', '#e8b04b', '#b5502e', '#4a7fb5', '#f2d5a0'];
  const n = 9;
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const sag = Math.sin(t * Math.PI) * 1.1;
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t];
    m.beam(prev, p, 0.035, C('#5d4a33'));
    if (i <= n) {
      const mid = [(prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2, (prev[2] + p[2]) / 2];
      const c = C(cols[Math.floor(rand() * cols.length)]);
      m.tri([prev[0], prev[1] - 0.05, prev[2]], [p[0], p[1] - 0.05, p[2]], [mid[0], mid[1] - 0.8, mid[2]], c, 0.38);
    }
    prev = p;
  }
}

// Landmark silhouettes — each kind reads differently on the horizon.
function landmark(m, win, kind, x, z, baseY, ry, rand) {
  const stone = C('#e8dcc0'), gold = C('#e8b04b'), terra = C('#b5502e');
  const P = (lx, ly, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), baseY + ly, z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  const B = (lx, ly, lz, sx, sy, sz, col, o = {}) => {
    const p = P(lx, ly, lz); m.box(p[0], p[1], p[2], sx, sy, sz, ry + (o.yaw ?? 0), col, o);
  };
  switch (kind) {
    case 'spire': {
      B(0, 9, 0, 4.6, 18, 4.6, C('#f2e2c0'));
      B(0, 18.6, 0, 5.4, 1.2, 5.4, terra);
      const top = P(0, 19.2, 0);
      m.cone(top[0], top[1], top[2], 3.4, 8.5, 4, C('#2e7d6b'));
      const clock = P(0, 15.5, 2.36);
      m.cylinder(clock[0], clock[1] - 1.5, clock[2], 1.5, 0.01, 16, C('#fff3d9'), { emissive: 0.5 });
      win.quad(P(-1.1, 14.4, 2.42), P(1.1, 14.4, 2.42), P(1.1, 16.6, 2.42), P(-1.1, 16.6, 2.42), C('#fff0c0'), 0.7);
      m.beam(P(0, 15.5, 2.5), P(0.75, 16.2, 2.5), 0.09, C('#3c3a44'));
      m.beam(P(0, 15.5, 2.5), P(-0.55, 14.9, 2.5), 0.09, C('#3c3a44'));
      for (let i = 0; i < 4; i++) win.quad(P(-0.4, 3 + i * 3.2, 2.36), P(0.4, 3 + i * 3.2, 2.36),
        P(0.4, 4.4 + i * 3.2, 2.36), P(-0.4, 4.4 + i * 3.2, 2.36), C('#ffcf7a'), 0.9);
      break;
    }
    case 'arch': {
      B(-3.4, 4.5, 0, 1.8, 9, 2.2, stone); B(3.4, 4.5, 0, 1.8, 9, 2.2, stone);
      B(0, 9.6, 0, 9.6, 1.8, 2.6, stone); B(0, 11.1, 0, 7.5, 1.2, 2.2, gold);
      B(0, 7.6, 0, 1.4, 2.2, 0.5, terra); // hanging banner block
      m.sphere(...P(0, 12.3, 0), 0.65, C('#ffcf7a'), { emissive: 1.0, seg: 8 });
      break;
    }
    case 'tower': {
      const p = P(0, 0, 0);
      m.cylinder(p[0], baseY, p[2], 3.0, 15, 10, C('#e8c8a0'), { rTop: 2.4 });
      m.cone(p[0], baseY + 15, p[2], 3.6, 5.5, 10, terra);
      for (let i = 0; i < 5; i++) win.quad(P(-0.45, 3 + i * 2.6, 2.95 - i * 0.12), P(0.45, 3 + i * 2.6, 2.95 - i * 0.12),
        P(0.45, 4.3 + i * 2.6, 2.95 - i * 0.12), P(-0.45, 4.3 + i * 2.6, 2.95 - i * 0.12), C('#ffcf7a'), 0.9);
      break;
    }
    case 'dome': {
      B(0, 3, 0, 8, 6, 8, C('#f6e3bb'));
      const p = P(0, 6, 0);
      m.sphere(p[0], p[1], p[2], 4.1, C('#3fae8a'), { seg: 12, squash: 0.95 });
      m.cylinder(p[0], baseY + 9.6, p[2], 0.16, 2.4, 6, gold);
      m.sphere(p[0], baseY + 12.3, p[2], 0.55, C('#ffcf7a'), { emissive: 1.0, seg: 8 });
      break;
    }
    case 'lighthouse': {
      const p = P(0, 0, 0);
      for (let i = 0; i < 5; i++)
        m.cylinder(p[0], baseY + i * 3.2, p[2], 2.5 - i * 0.22, 3.2, 10, i % 2 ? C('#f2e2c0') : terra, { rTop: 2.28 - i * 0.22 });
      m.cylinder(p[0], baseY + 16, p[2], 1.5, 2.0, 8, C('#ffcf7a'), { emissive: 1.0 });
      m.cone(p[0], baseY + 18, p[2], 2.0, 2.2, 8, C('#3c3a44'));
      break;
    }
    case 'mill': {
      B(0, 5, 0, 5.5, 10, 5.5, C('#e8dcc0'), { taper: 0.8 });
      const p = P(0, 10, 0); m.cone(p[0], p[1], p[2], 3.6, 3.4, 8, C('#8a5a3a'));
      const hub = P(0, 9.2, 3.1);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.5;
        const tip = [hub[0] + Math.cos(ry) * Math.cos(a) * 5.2, hub[1] + Math.sin(a) * 5.2,
          hub[2] - Math.sin(ry) * Math.cos(a) * 5.2];
        m.beam(hub, tip, 0.16, C('#8a6a45'));
        m.quad(hub, tip, [tip[0], tip[1] - 1.1, tip[2]], [hub[0], hub[1] - 1.1, hub[2]], C('#fff3d9'));
      }
      break;
    }
    case 'crane': {
      B(-2.5, 5, 0, 1.1, 10, 1.1, C('#6b4a2a')); B(2.5, 5, 0, 1.1, 10, 1.1, C('#6b4a2a'));
      m.beam(P(-2.5, 10, 0), P(6.5, 13.5, 0), 0.32, C('#8a6a45'));
      m.beam(P(6.5, 13.5, 0), P(6.5, 7.5, 0), 0.06, C('#3c3a44'));
      B(6.5, 6.8, 0, 1.6, 1.4, 1.6, C('#b5502e'));
      break;
    }
    case 'pyramids': {
      for (const [ox, s] of [[-3.6, 3.2], [0.4, 4.4], [4.2, 2.6]]) {
        const p = P(ox, 0, 0); m.cone(p[0], baseY, p[2], s, s * 1.15, 4, C('#fdf6e3'));
      }
      break;
    }
    case 'gantry': {
      B(-3.6, 4, 0, 0.9, 8, 0.9, C('#6b4a2a')); B(3.6, 4, 0, 0.9, 8, 0.9, C('#6b4a2a'));
      B(0, 8.2, 0, 8.6, 0.9, 1.1, C('#8a6a45'));
      B(0, 6.9, 0, 2.2, 1.6, 1.4, C('#2e7d6b'));
      break;
    }
    case 'furnace': {
      B(0, 2.6, 0, 6.5, 5.2, 6, C('#8a5a45'));
      const p = P(1.8, 5.2, 0); m.cylinder(p[0], p[1], p[2], 1.1, 7.5, 9, C('#9c6a52'), { rTop: 0.85 });
      win.quad(P(-1.8, 0.6, 3.06), P(0.6, 0.6, 3.06), P(0.6, 3.0, 3.06), P(-1.8, 3.0, 3.06), C('#ff8a3a'), 1.1);
      break;
    }
    case 'vats': {
      for (let i = 0; i < 4; i++) {
        const p = P(-4.5 + i * 3, 0, (i % 2) * 2.4 - 1.2);
        m.cylinder(p[0], baseY, p[2], 1.35, 1.7, 10, C('#8a6a45'));
        m.cylinder(p[0], baseY + 1.55, p[2], 1.2, 0.18, 10,
          C(['#3a5a9c', '#b5507a', '#2e7d6b', '#e8b04b'][i]), { emissive: 0.25 });
      }
      break;
    }
    case 'green': {
      for (let i = 0; i < 3; i++) {
        m.beam(P(-5, 3.4, -2.4 + i * 2.4), P(5, 3.4, -2.4 + i * 2.4), 0.04, C('#5d4a33'));
        for (let j = 0; j < 5; j++) {
          const c = C(['#f2b8c6', '#a8d8c8', '#f6d186', '#b8c8e8', '#e88f4d'][(i + j) % 5]);
          m.quad(P(-4.4 + j * 2, 3.35, -2.4 + i * 2.4), P(-3 + j * 2, 3.35, -2.4 + i * 2.4),
            P(-3 + j * 2, 1.7, -2.4 + i * 2.4), P(-4.4 + j * 2, 1.7, -2.4 + i * 2.4), c);
        }
      }
      break;
    }
    case 'chapel': {
      B(0, 3, 0, 6, 6, 9, C('#f6eedd'));
      const p = P(0, 6, 0); m.roof(p[0], p[1], p[2], 9, 3, 6, ry + Math.PI / 2, C('#4a5a7a'));
      B(0, 8.6, 3.4, 1.6, 5.2, 1.6, C('#f6eedd'));
      const sp = P(0, 11.2, 3.4); m.cone(sp[0], sp[1], sp[2], 1.5, 3.2, 4, C('#4a5a7a'));
      win.quad(P(-0.8, 2, 4.56), P(0.8, 2, 4.56), P(0.8, 4.8, 4.56), P(-0.8, 4.8, 4.56), C('#a8d8ff'), 0.8);
      break;
    }
    case 'exchange': case 'tollhouse': case 'loft': {
      const dark = kind === 'tollhouse';
      B(0, 4, 0, 10, 8, 7, dark ? C('#4c4a52') : C('#f2d5a0'));
      const p = P(0, 8, 0); m.roof(p[0], p[1], p[2], 10, 3, 7, ry, dark ? C('#26222e') : terra);
      for (let i = -2; i <= 2; i++) {
        const cp = P(i * 2.1, 0, 4.1);
        m.cylinder(cp[0], baseY, cp[2], 0.34, 6.4, 8, dark ? gold : stone);
      }
      B(0, 6.8, 4.1, 11, 0.8, 1.4, dark ? gold : stone);
      for (let i = -1; i <= 1; i++)
        win.quad(P(i * 2.8 - 0.6, 2.2, 3.56), P(i * 2.8 + 0.6, 2.2, 3.56),
          P(i * 2.8 + 0.6, 4.6, 3.56), P(i * 2.8 - 0.6, 4.6, 3.56), C('#ffcf7a'), 0.9);
      break;
    }
    case 'cross': {
      const p = P(0, 0, 0);
      m.cylinder(p[0], baseY, p[2], 2.2, 1.0, 8, stone);
      m.cylinder(p[0], baseY + 1, p[2], 0.42, 6.5, 8, stone, { rTop: 0.3 });
      B(0, 6.4, 0, 2.6, 0.5, 0.5, gold); B(0, 6.4, 0, 0.5, 0.5, 2.6, gold);
      m.sphere(p[0], baseY + 8.1, p[2], 0.6, C('#ffcf7a'), { emissive: 1.0, seg: 8 });
      break;
    }
    case 'bell': {
      B(-2.2, 3.4, 0, 0.8, 6.8, 0.8, C('#6b4a2a')); B(2.2, 3.4, 0, 0.8, 6.8, 0.8, C('#6b4a2a'));
      B(0, 7.0, 0, 5.6, 0.8, 1.0, C('#8a6a45'));
      const p = P(0, 6.6, 0);
      m.cylinder(p[0], p[1] - 2.2, p[2], 1.5, 2.2, 10, gold, { rTop: 0.55 });
      break;
    }
    case 'lantern': {
      const p = P(0, 0, 0);
      m.cylinder(p[0], baseY, p[2], 0.3, 7.5, 7, C('#3c3a44'));
      m.box(p[0], baseY + 8.2, p[2], 1.7, 2.1, 1.7, ry, C('#ffcf7a'), { emissive: 1.1 });
      m.cone(p[0], baseY + 9.3, p[2], 1.7, 1.3, 4, terra);
      break;
    }
    case 'stair': {
      for (let i = 0; i < 7; i++) B(0, 0.5 + i * 0.55, 4.5 - i * 1.15, 6.5 - i * 0.4, 1.1, 1.3, stone);
      B(-3.6, 2.2, 0, 0.7, 4.4, 8, stone); B(3.6, 2.2, 0, 0.7, 4.4, 8, stone);
      break;
    }
    default: { // vault handled at city centre; generic hall
      B(0, 3.5, 0, 8, 7, 8, stone);
      const p = P(0, 7, 0); m.roof(p[0], p[1], p[2], 8, 2.6, 8, ry, terra);
    }
  }
}

// The Festival Vault at the city heart: plinth, four arches, gold dome, bell.
function buildVault(m, win) {
  const stone = C('#f2e2c0'), gold = C('#e8b04b'), terra = C('#b5502e');
  m.cylinder(0, 12, 0, 27, 3.2, 36, C('#d9c8a4'), { cap: true });
  m.cylinder(0, 15.2, 0, 21, 1.6, 36, C('#e8d8b4'), { cap: true });
  // main hall
  m.box(0, 22.5, 0, 20, 11, 20, 0, stone);
  m.box(0, 28.4, 0, 21.4, 1.0, 21.4, 0, terra);
  m.sphere(0, 28.9, 0, 9.6, gold, { seg: 16, rings: 7, squash: 1.02 });
  m.cylinder(0, 38.2, 0, 0.35, 4.4, 7, gold);
  m.sphere(0, 43.2, 0, 1.15, C('#ffdf8a'), { emissive: 1.15, seg: 10 });
  // light beam to the sky — the festival beacon
  m.cylinder(0, 43.5, 0, 1.7, 46, 10, C('#ffe9a8'), { emissive: 0.55, rTop: 3.8 });
  // four gate arches, the west one faces the cover camera
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI;
    const gx = Math.cos(a) * 15.5, gz = Math.sin(a) * 15.5;
    const ry = -a + Math.PI / 2;
    const side = [Math.cos(ry), -Math.sin(ry)];
    for (const s of [-4.6, 4.6])
      m.box(gx + side[0] * s, 21.8, gz + side[1] * s, 2.4, 10.4, 2.6, ry, stone);
    m.box(gx, 27.6, gz, 12.6, 2.2, 3.0, ry, stone);
    m.box(gx, 29.2, gz, 10.4, 1.2, 2.6, ry, gold);
    m.box(gx, 24.6, gz, 2.0, 3.6, 0.6, ry, terra); // banner
    m.sphere(gx, 30.6, gz, 0.85, C('#ffcf7a'), { emissive: 1.05, seg: 8 });
    // glowing doorway
    const f = [Math.sin(ry), Math.cos(ry)];
    const dp = (so, yo) => [gx + side[0] * so + f[0] * 0.4, yo, gz + side[1] * so + f[1] * 0.4];
    win.quad(dp(-3.2, 16.8), dp(3.2, 16.8), dp(3.2, 26.4), dp(-3.2, 26.4), C('#ffd98a'), 0.95);
  }
  // bell tower beside the dome
  m.box(13.5, 23, -9, 4.6, 13.6, 4.6, 0.3, C('#f6e3bb'));
  m.cone(13.5, 29.8, -9, 3.9, 5.2, 4, C('#2e7d6b'));
  m.cylinder(13.5, 26.6, -9, 1.45, 2.3, 10, gold, { rTop: 0.6 });
  // colonnade ring
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    m.cylinder(Math.cos(a) * 23.5, 15.2, Math.sin(a) * 23.5, 0.42, 6.4, 7, stone);
  }
  m.annulus(22.6, 24.4, 21.8, 0, Math.PI * 2, 48, terra);
}

export function buildWorld() {
  const rand = rng(20261224);
  const statik = new Mesh();
  const vaultWin = new Mesh();
  const ringMeshes = RINGS.map(() => new Mesh());
  const windowMeshes = DISTRICTS.map(() => new Mesh());
  const landmarkPos = [];   // {name, ring, local:[x,y,z]}
  const lanternPts = RINGS.map(() => []); // ring-local glow points
  const chimneyPts = RINGS.map(() => []);

  // ---- ground, water, horizon ----
  statik.cylinder(0, -3.4, 0, 330, 1.2, 48, C('#c8a06a'), { cap: true });
  statik.annulus(196, 330, -2.1, 0, Math.PI * 2, 64, C('#2e7d8a'), {
    shadeFn: (i) => 0.92 + 0.16 * ((i * 7) % 5) / 4,
  });
  statik.annulus(150, 198, -2.0, 0, Math.PI * 2, 64, C('#d9b47c'), {
    shadeFn: (i) => 0.94 + 0.1 * ((i * 11) % 4) / 3,
  });
  // distant mountains + snow
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rand() * 0.14;
    const r = 430 + rand() * 130, h = 55 + rand() * 85;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const col = mixc(C('#5a5a8c'), C('#8a7aa8'), rand());
    statik.cone(x, -4, z, 62 + rand() * 46, h, 7, col);
    statik.cone(x, h * 0.62 - 4, z, (62) * 0.36, h * 0.38, 7, C('#f4ecfa'));
  }
  // harbour boats
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2, r = 222 + rand() * 42;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, ry = rand() * Math.PI;
    statik.box(x, -1.2, z, 7, 1.8, 2.6, ry, C('#8a5a3a'), { taper: 0.55 });
    statik.cylinder(x, -0.4, z, 0.14, 8.5, 5, C('#6b4a2a'));
    const fx = Math.cos(ry), fz = -Math.sin(ry);
    statik.tri([x, 0.6, z], [x, 7.6, z], [x + fx * 4.6, 0.9, z + fz * 4.6], C('#fff3d9'));
  }

  buildVault(statik, vaultWin);

  // ---- radial avenues + bridges (fixed in world; rings turn beneath) ----
  const bridgeAngles = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];
  for (const a of bridgeAngles) {
    const dir = [Math.cos(a), Math.sin(a)];
    const ry = -a;
    // avenue strips across each terrace + tram rails down the middle
    for (const ring of RINGS) {
      const cx = dir[0] * ring.radius, cz = dir[1] * ring.radius;
      statik.box(cx, ring.height + 0.06, cz, ring.width + 6, 0.14, 11, ry, C('#c9a876'));
      for (const off of [-1.6, 1.6]) {
        const px = cx + Math.cos(ry) * 0 + Math.sin(a) * off, pz = cz - Math.cos(a) * off;
        statik.box(px, ring.height + 0.24, pz, ring.width + 6, 0.1, 0.34, ry, C('#5a5a66'));
      }
      // Festival route carpet between the rails + gold chevrons pointing
      // to the Vault: the road itself pulls you forward.
      statik.box(cx, ring.height + 0.2, cz, ring.width + 6, 0.06, 3.4, ry, C('#9c3a2e'));
      const perp = [-dir[1], dir[0]];
      for (let s = -ring.width / 2; s <= ring.width / 2; s += 6.5) {
        const bx = cx + dir[0] * s, bz = cz + dir[1] * s;
        const tip = [bx - dir[0] * 1.7, ring.height + 0.27, bz - dir[1] * 1.7];
        const b1 = [bx + dir[0] * 0.9 + perp[0] * 1.35, ring.height + 0.27, bz + dir[1] * 0.9 + perp[1] * 1.35];
        const b2 = [bx + dir[0] * 0.9 - perp[0] * 1.35, ring.height + 0.27, bz + dir[1] * 0.9 - perp[1] * 1.35];
        statik.tri(b1, b2, tip, C('#ffd76e'), 0.45);
      }
      // Paving joints across the avenue so the foreground is never blank.
      for (let s = -ring.width / 2 - 2; s <= ring.width / 2 + 2; s += 4.4) {
        statik.box(cx + dir[0] * s, ring.height + 0.17, cz + dir[1] * s,
          0.42, 0.05, 10.6, ry, C('#a87f52'));
      }
      // Junction life where avenue meets ring street: stalls, crates,
      // barrels, coal sacks, trees and a bunting span over the road.
      for (const sideSign of [-1, 1]) {
        const jx = cx + dir[0] * (sideSign * 11) + perp[0] * 10.4;
        const jz = cz + dir[1] * (sideSign * 11) + perp[1] * 10.4;
        stall(statik, rand, jx, jz, ring.height, -a + (sideSign > 0 ? Math.PI : 0));
        const kx = cx - dir[0] * (sideSign * 8.5) - perp[0] * 8.2;
        const kz = cz - dir[1] * (sideSign * 8.5) - perp[1] * 8.2;
        statik.box(kx, ring.height + 0.55, kz, 1.15, 1.1, 1.15, rand() * 3, C('#a87f52'));
        statik.box(kx + perp[0] * 1.3, ring.height + 0.5, kz + perp[1] * 1.3, 1.0, 1.0, 1.0, rand() * 3, C('#8a6a45'));
        statik.cylinder(kx - perp[0] * 1.2, ring.height, kz - perp[1] * 1.2, 0.54, 1.3, 9, C('#8a5a3a'));
        statik.box(kx + dir[0] * 1.6, ring.height + 0.45, kz + dir[1] * 1.6, 1.05, 0.9, 1.05, rand() * 3, C('#3a3430'), { taper: 0.72 });
        tree(statik, rand, cx + dir[0] * (sideSign * 11) - perp[0] * 9.4,
          cz + dir[1] * (sideSign * 11) - perp[1] * 9.4, ring.height, rand() < 0.45);
      }
      bannerSpan(statik,
        [cx + perp[0] * 6.4 - dir[0] * 20, ring.height + 7.6, cz + perp[1] * 6.4 - dir[1] * 20],
        [cx - perp[0] * 6.4 - dir[0] * 20, ring.height + 7.6, cz - perp[1] * 6.4 - dir[1] * 20], rand);
      bannerSpan(statik,
        [cx + perp[0] * 6.4 + dir[0] * 15, ring.height + 7.6, cz + perp[1] * 6.4 + dir[1] * 15],
        [cx - perp[0] * 6.4 + dir[0] * 15, ring.height + 7.6, cz - perp[1] * 6.4 + dir[1] * 15], rand);
    }
    // Overhead tram wire down the whole avenue, pole to pole to the Vault.
    const wirePts = [[24, 16.8], ...RINGS.map((r) => [r.radius, r.height]), [198, -1.2]];
    for (let i = 0; i < wirePts.length - 1; i++) {
      const [r0, y0] = wirePts[i], [r1, y1] = wirePts[i + 1];
      const steps = 6;
      let prev = [dir[0] * r0, y0 + 6.35, dir[1] * r0];
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const p = [dir[0] * (r0 + (r1 - r0) * t),
          y0 + (y1 - y0) * t + 6.35 - Math.sin(t * Math.PI) * 0.35,
          dir[1] * (r0 + (r1 - r0) * t)];
        statik.beam(prev, p, 0.035, C('#3c3a44'));
        prev = p;
      }
    }
    for (const ring of RINGS) {
      const perp = [-dir[1], dir[0]];
      const px = dir[0] * ring.radius + perp[0] * 6.3;
      const pz = dir[1] * ring.radius + perp[1] * 6.3;
      statik.cylinder(px, ring.height, pz, 0.11, 6.8, 5, C('#4a4038'));
      statik.beam([px, ring.height + 6.6, pz],
        [dir[0] * ring.radius, ring.height + 6.35, dir[1] * ring.radius], 0.06, C('#4a4038'));
      statik.sphere(px, ring.height + 5.4, pz, 0.36, C('#ffcf7a'), { emissive: 1.0, seg: 7 });
    }
    // bridges between terraces
    const spans = [[0, 27, 15.2], [36, 63, null], [80, 108, null], [126, 156, null]];
    const heights = [15.2, 10, 5.5, 1.5, -1.6];
    const radii = [24, 36, 63, 80, 108, 126, 156, 174, 200];
    for (let s = 0; s < 4; s++) {
      const r0 = radii[s * 2], r1 = radii[s * 2 + 1];
      const y0 = heights[s], y1 = heights[s + 1];
      const p0 = [dir[0] * r0, y0, dir[1] * r0], p1 = [dir[0] * r1, y1, dir[1] * r1];
      statik.beam([p0[0], p0[1] - 1.5, p0[2]], [p1[0], p1[1] - 1.5, p1[2]], 1.5, C('#b8a888'));
      // deck planks + rails + lamp posts
      const steps = 7;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = p0[0] + (p1[0] - p0[0]) * t, pz = p0[2] + (p1[2] - p0[2]) * t;
        const py = p0[1] + (p1[1] - p0[1]) * t;
        statik.box(px, py + 0.08, pz, 2.2, 0.16, 9.4, ry, i % 2 ? C('#c9a876') : C('#b89468'));
        if (i % 2 === 0) for (const off of [-4.4, 4.4]) {
          const lx = px + Math.sin(a) * off, lz = pz - Math.cos(a) * off;
          statik.cylinder(lx, py, lz, 0.09, 2.6, 5, C('#3c3a44'));
          statik.sphere(lx, py + 2.85, lz, 0.34, C('#ffcf7a'), { emissive: 1.0, seg: 7 });
        }
      }
      // arch supports
      const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
      statik.box(mid[0], (mid[1] - 6) / 2 - 1, mid[2], 2.4, mid[1] + 4, 7.5, ry, C('#9c8a6c'));
    }
  }

  // ---- the four turning rings ----
  for (const ring of RINGS) {
    const m = ringMeshes[ring.id];
    const rIn = ring.radius - ring.width / 2, rOut = ring.radius + ring.width / 2;
    const seg = 96;
    // terrace top: grassy verge, cobbled street band, tram track bed
    m.annulus(rIn, rOut, ring.height, 0, Math.PI * 2, seg, C('#a8b878'), {
      shadeFn: (i) => 0.93 + 0.12 * ((i * 13) % 5) / 4,
    });
    m.annulus(ring.radius - 6.4, ring.radius + 6.4, ring.height + 0.07, 0, Math.PI * 2, seg, C('#b28a5c'), {
      shadeFn: (i) => 0.86 + 0.24 * ((i * 7) % 4) / 3,
    });
    // street edge kerbs + centre tram rails
    m.annulus(ring.radius - 6.7, ring.radius - 6.35, ring.height + 0.12, 0, Math.PI * 2, seg, C('#e8dcc0'));
    m.annulus(ring.radius + 6.35, ring.radius + 6.7, ring.height + 0.12, 0, Math.PI * 2, seg, C('#e8dcc0'));
    for (const off of [-1.55, 1.55])
      m.annulus(ring.radius + off - 0.17, ring.radius + off + 0.17, ring.height + 0.16, 0, Math.PI * 2, seg, C('#5a5a66'));
    // sleepers
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const [x, , z] = polar(ring.radius, a, 0);
      m.box(x, ring.height + 0.1, z, 4.4, 0.12, 1.1, -a, C('#7a5c3e'));
    }
    // terrace retaining walls (inner + outer) with brass trim
    const below = ring.id === 3 ? -2.2 : RINGS[ring.id + 1].height - 0.4;
    m.wall(rOut, below, ring.height, 0, Math.PI * 2, seg, C('#b89a72'));
    m.wall(rIn, ring.height - 4.6, ring.height, 0, Math.PI * 2, seg, C('#a88a64'), { inward: true });
    m.annulus(rOut - 0.5, rOut + 0.25, ring.height + 0.1, 0, Math.PI * 2, seg, C('#e8b04b'));
    // balustrade posts on the outer edge
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const [x, , z] = polar(rOut - 0.7, a, 0);
      m.box(x, ring.height + 0.55, z, 0.32, 1.1, 0.32, -a, C('#e8dcc0'));
    }
    // overhead tram wires on poles, following the street curve
    for (let i = 0; i < 40; i++) {
      const a1 = (i / 40) * Math.PI * 2, a2 = ((i + 1) / 40) * Math.PI * 2;
      const p1 = polar(ring.radius, a1, ring.height + 6.3);
      const p2 = polar(ring.radius, a2, ring.height + 6.3);
      const mid = polar(ring.radius, (a1 + a2) / 2, ring.height + 6.05);
      m.beam(p1, mid, 0.035, C('#3c3a44'));
      m.beam(mid, p2, 0.035, C('#3c3a44'));
      if (i % 4 === 0) {
        const [px, , pz] = polar(ring.radius + 6.9, a1, 0);
        m.cylinder(px, ring.height, pz, 0.1, 6.6, 5, C('#4a4038'));
        m.beam([px, ring.height + 6.5, pz], p1, 0.06, C('#4a4038'));
      }
    }
    // rotating bridge stub: swings with the ring, aligns with fixed bridges
    for (let b = 0; b < 4; b++) {
      const a = b * Math.PI / 2;
      const [x, , z] = polar(rIn - 3.4, a, 0);
      m.box(x, ring.height - 0.5, z, 8.5, 1.1, 9.6, -a, C('#c9a876'));
      m.box(x, ring.height + 0.35, z, 8.5, 0.5, 0.6, -a, C('#e8b04b'));
      const [x2, , z2] = polar(rIn - 7.2, a, 0);
      m.box(x2, ring.height - 1.6, z2, 1.2, 3.4, 9.6, -a, C('#9c8a6c'));
    }
  }

  // ---- districts: houses, landmarks, life ----
  DISTRICTS.forEach((district, di) => {
    const ring = RINGS[district.ring];
    const m = ringMeshes[ring.id];
    const win = windowMeshes[di];
    const centre = districtCentre(district);
    const halfArc = Math.PI / 3 - 0.055;
    const shutter = ['#2e7d6b', '#b5502e', '#4a7fb5', '#7a4a8a'][di % 4];
    // landmark plots first so houses skip them
    const plots = LANDMARKS.map((l, li) => ({ l, li })).filter(({ l }) => l.district === di)
      .map(({ l, li }, j) => {
        const a = centre + (j === 0 ? -0.52 : 0.52);
        const r = ring.radius + (j === 0 ? 11.5 : -11.5);
        return { l, li, a, r };
      });
    for (const { l, a, r } of plots) {
      const [x, , z] = polar(r, a, 0);
      const ry = Math.PI / 2 - a + (r > ring.radius ? Math.PI : 0);
      if (l.kind !== 'vault') landmark(m, win, l.kind, x, z, ring.height, ry, rand);
      landmarkPos.push({ name: l.name, ring: ring.id, local: [x, ring.height + 9, z], angle: a, radius: r });
    }
    // two rows of houses facing the ring street
    for (const rowOff of [-11.5, 11.5]) {
      const r = ring.radius + rowOff;
      const step = 8.6 / r;
      for (let a = centre - halfArc; a < centre + halfArc; a += step) {
        const aa = a + (rand() - 0.5) * 0.012;
        if (plots.some((p) => Math.abs(p.a - aa) < 0.16 && Math.sign(p.r - ring.radius) === Math.sign(rowOff))) continue;
        // radial avenue gaps: when the ring aligns, streets meet the bridges
        const avenueGap = Math.abs(((aa % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2));
        if (Math.min(avenueGap, Math.PI / 2 - avenueGap) < 0.17) continue;
        if (rand() < 0.1) { // pocket garden
          const [x, , z] = polar(r, aa, 0);
          tree(m, rand, x, z, ring.height, rand() < 0.4);
          m.box(x, ring.height + 0.3, z, 4.6, 0.6, 4.6, -aa, C('#8a9a5c'));
          continue;
        }
        const [x, , z] = polar(r + (rand() - 0.5) * 1.6, aa, 0);
        const ry = Math.PI / 2 - aa + (rowOff > 0 ? Math.PI : 0);
        const h = building(m, win, rand, x, z, ring.height, ry, district.palette, district.roof, { shutter, low: rowOff < 0 || ring.id === 0 });
        if (rand() < 0.3) chimneyPts[ring.id].push([x, ring.height + h + 2.6, z]);
        // awning over the door on market-ish rings
        if (ring.id === 1 && rand() < 0.6) {
          const f = [Math.sin(ry), Math.cos(ry)], s = [Math.cos(ry), -Math.sin(ry)];
          const bx = x + f[0] * 3.6, bz = z + f[1] * 3.6;
          const P = (so, yo, fo) => [bx + s[0] * so + f[0] * fo, ring.height + yo, bz + s[1] * so + f[1] * fo];
          m.quad(P(-2.2, 3.1, -0.6), P(2.2, 3.1, -0.6), P(2.2, 2.55, 1.3), P(-2.2, 2.55, 1.3),
            C(['#b5502e', '#2e7d6b', '#e8b04b'][Math.floor(rand() * 3)]));
        }
      }
    }
    // street furniture along the district arc
    const lampStep = 13.5 / ring.radius;
    for (let a = centre - halfArc; a < centre + halfArc; a += lampStep) {
      const gapA = Math.abs(((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2));
      if (Math.min(gapA, Math.PI / 2 - gapA) < 0.15) continue;
      for (const off of [-7.6, 7.6]) {
        if (off > 0 && ((a * 10) | 0) % 2) continue;
        const [x, , z] = polar(ring.radius + off, a, 0);
        const pt = lanternPost(m, x, z, ring.height, -a + (off < 0 ? 0 : Math.PI));
        lanternPts[ring.id].push(pt);
      }
      if (rand() < 0.75) {
        const [x, , z] = polar(ring.radius + (rand() < 0.5 ? -8.6 : 8.6), a + lampStep * 0.5, 0);
        tree(m, rand, x, z, ring.height, rand() < 0.45);
      }
      if (ring.id === 1 && rand() < 0.8) {
        const [x, , z] = polar(ring.radius - 8.8, a + lampStep * 0.3, 0);
        stall(m, rand, x, z, ring.height, -a);
      }
      if (rand() < 0.5) { // crates & barrels
        const [x, , z] = polar(ring.radius + (rand() < 0.5 ? -7.4 : 7.4), a + rand() * lampStep, 0);
        m.box(x, ring.height + 0.55, z, 1.1, 1.1, 1.1, rand() * 3, C('#a87f52'));
        m.cylinder(x + 1.1, ring.height, z + 0.4, 0.52, 1.25, 9, C('#8a5a3a'));
      }
    }
    // festival banner spans across the street
    for (let a = centre - halfArc + 0.14; a < centre + halfArc; a += 0.42) {
      const p1 = polar(ring.radius - 7.8, a, ring.height + 5.6);
      const p2 = polar(ring.radius + 7.8, a, ring.height + 5.6);
      bannerSpan(m, p1, p2, rand);
    }
  });

  // ---- crank stations: stone base + frame (wheel itself is dynamic) ----
  const crankPos = CRANK_STATIONS.map((s) => {
    const ring = RINGS[s.ring];
    const m = ringMeshes[s.ring];
    const [x, , z] = polar(ring.radius - 8.4, s.angle, 0);
    m.box(x, ring.height + 0.5, z, 4.4, 1.0, 4.4, -s.angle, C('#9c8a6c'));
    m.box(x, ring.height + 1.15, z, 3.4, 0.35, 3.4, -s.angle, C('#e8b04b'));
    const side = [Math.cos(-s.angle), -Math.sin(-s.angle)];
    for (const off of [-1.5, 1.5])
      m.box(x + side[0] * off, ring.height + 2.6, z + side[1] * off, 0.55, 3.4, 0.55, -s.angle, C('#6b4a2a'));
    m.sphere(x, ring.height + 5.15, z, 0.5, C('#ffcf7a'), { emissive: 1.0, seg: 8 });
    return { ring: s.ring, angle: s.angle, local: [x, ring.height, z] };
  });

  return { statik, vaultWin, ringMeshes, windowMeshes, landmarkPos, lanternPts, chimneyPts, crankPos };
}
