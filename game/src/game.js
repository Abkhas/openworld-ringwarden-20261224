// SPDX-License-Identifier: MIT
// game.js — RINGWARDEN itself: walk the ring streets, crank whole districts
// 90° around, drive the cream tram, ride the crank-lifts, hang lanterns,
// bribe or climb, escort the choir and outrun Bramm's toll-tram to ring the
// Festival Bell with all 12 districts lit. 9 tasks, coal economy, win/lose.

import { Mesh, M, hex, rng } from './engine.js';
import { RINGS, DISTRICTS, LANDMARKS, TASKS, TRAMS, CRANK_STATIONS, NPCS, METRES } from './data.js';
import { buildWorld, districtCentre } from './world.js';
import { person, warden, tram, crankWheel, crankLift, pigeon, blobShadow } from './actors.js';
import { Hud } from './hud.js';
import { AudioEngine } from './audio.js';

const polar = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

export class Game {
  constructor(renderer, shot) {
    this.r = renderer;
    this.shot = shot;
    this.hud = new Hud();
    this.audio = new AudioEngine();
    const world = buildWorld();
    this.world = world;
    this.staticBuf = renderer.upload(world.statik);
    this.vaultWinBuf = renderer.upload(world.vaultWin);
    this.ringBufs = world.ringMeshes.map((m) => renderer.upload(m));
    this.windowBufs = world.windowMeshes.map((m) => renderer.upload(m));
    this.dynBuf = null;

    const rand = rng(777);
    this.state = {
      time: 0, started: false, over: false, won: false,
      ringRot: [0.35, 0, 0.7, 1.9],
      ringAnim: [null, null, null, null],
      lit: DISTRICTS.map((d) => d.lit),
      coal: 7, lanterns: 3, stamina: 1,
      taskIdx: 0, stepIdx: 0, tasksDone: 0,
      bellMinutes: 462, clockHour: 17.8,
      mode: 'foot', // foot | tram | lift
      crankSpin: 0, cranking: null,
      bramm: { ring: 1, angle: 2.4, progress: 0, speed: 0.012 },
      cream: { ring: 1, angle: 0.9, speed: 0, avenue: null },
      teal: { ring: 3, angle: 4.0 },
      lift: { t: 0, target: 0, riding: false },
      dialogue: null, completeUntil: 0,
      mapOpen: false, helpOpen: false,
    };
    this.player = {
      pos: polar(RINGS[3].radius, Math.PI * 0.82, RINGS[3].height),
      yaw: Math.PI * 0.82 + Math.PI / 2, phase: 0, moving: false, pose: 'lantern',
    };
    this.cam = { yaw: this.player.yaw, pitch: 0.32, dist: 12.5 };
    this.keys = new Set();
    this.particles = [];
    this.crowd = [];
    const coats = ['#b5502e', '#2e7d6b', '#4a7fb5', '#7a4a8a', '#e8a83a', '#f2d5a0', '#d96f3f', '#3f8a4a'];
    for (let i = 0; i < 64; i++) {
      const ring = Math.floor(rand() * 4);
      this.crowd.push({
        ring, angle: rand() * Math.PI * 2,
        off: (rand() < 0.5 ? -1 : 1) * (3.6 + rand() * 2.6),
        dir: rand() < 0.5 ? 1 : -1, speed: 0.014 + rand() * 0.02,
        coat: coats[Math.floor(rand() * coats.length)],
        hat: coats[Math.floor(rand() * coats.length)],
        phase: rand() * 9, scale: 0.92 + rand() * 0.16,
        pose: rand() < 0.18 ? 'carry' : 'walk',
      });
    }
    for (let i = 0; i < 8; i++) {
      this.crowd.push({
        ring: 1, angle: (rand() - 0.5) * 0.9 + (rand() < 0.5 ? -0.35 : 0.35),
        off: (rand() < 0.5 ? -1 : 1) * (3.8 + rand() * 2.4),
        dir: rand() < 0.5 ? 1 : -1, speed: 0.012 + rand() * 0.016,
        coat: coats[Math.floor(rand() * coats.length)],
        hat: coats[Math.floor(rand() * coats.length)],
        phase: rand() * 9, scale: 0.92 + rand() * 0.16,
        pose: rand() < 0.25 ? 'carry' : 'walk',
      });
    }
    this.choir = Array.from({ length: 6 }, (_, i) => ({
      angle: 0.62 + i * 0.035, off: i % 2 ? 4.6 : 3.4, phase: i * 1.3,
    }));
    this.pigeons = Array.from({ length: 14 }, (_, i) => i < 6 ? {
      r: 68 + rand() * 26, a: Math.PI + (rand() - 0.5) * 0.9, h: 24 + rand() * 10,
      speed: 0.05 + rand() * 0.04, flap: rand() * 9,
    } : {
      r: 52 + rand() * 90, a: rand() * Math.PI * 2, h: 26 + rand() * 18,
      speed: 0.05 + rand() * 0.05, flap: rand() * 9,
    });
    this.clouds = Array.from({ length: 16 }, (_, i) => ({
      a: (i / 16) * Math.PI * 2 + rand() * 0.3, r: 300 + rand() * 190,
      h: 95 + rand() * 70, s: 22 + rand() * 30, drift: 0.002 + rand() * 0.003,
    }));
    this.coalPickups = [];
    for (let i = 0; i < 18; i++) {
      const ring = Math.floor(rand() * 4);
      this.coalPickups.push({ ring, angle: rand() * Math.PI * 2, off: (rand() - 0.5) * 9, taken: false });
    }
    this.npcSpots = [
      { npc: 3, ring: 3, angle: Math.PI * 0.82 + 0.05, off: -5 },   // Old Fenna
      { npc: 4, ring: 3, angle: 2.2, off: 5 },                      // Pell
      { npc: 1, ring: 2, angle: 1.2, off: -8.4 },                   // Ivo at crank
      { npc: 0, ring: 1, angle: Math.PI + 0.16, off: 5.2 },        // Mira
      { npc: 5, ring: 1, angle: Math.PI - 0.1, off: -5 },          // Sorn
      { npc: 2, ring: 1, angle: 0.66, off: 5 },                     // Wren
    ];
    this.buildSteps();
    this.bindInput();
    if (shot) this.setupShot(shot);
    this.refreshHud();
  }

  // ---- task step definitions, positions in ring-local terms ----
  buildSteps() {
    const S = (kind, ring, angle, off, label, extra = {}) => ({ kind, ring, angle, off, label, ...extra });
    this.steps = [
      [S('go', 3, Math.PI * 0.86, -7.6, 'Light the first harbour lamp'),
       S('go', 3, Math.PI * 0.94, -7.6, 'Light the second harbour lamp'),
       S('go', 3, Math.PI * 1.02, -7.6, 'Light the third harbour lamp')],
      [S('go', 3, 2.05, 6, 'Take a coal sack'), S('go', 3, 2.3, -6, 'Take a coal sack'),
       S('go', 3, 2.55, 6, 'Take a coal sack'), S('go', 3, 2.8, -6, 'Take a coal sack')],
      [S('crank', 2, 1.2, -8.4, 'Crank the Lantern Ring 90°')],
      [S('crank', 1, 0.0, -8.4, 'Crank the Market Ring 90°'),
       S('go', 1, 0.35, -7.6, 'Hang a Market lantern'),
       S('go', 1, 0.55, 7.6, 'Hang a Market lantern'),
       S('go', 1, 0.75, -7.6, 'Hang a Market lantern')],
      [S('choose', 1, Math.PI - 0.1, -5, 'Bribe Sorn 5 coal — or climb to the Vault Ring')],
      [S('drive', 1, 2.6, 0, 'Drive the cream tram to the choir bridge')],
      [S('go', 2, 4.5, -7.6, 'Hang a lantern in Moth Yard'),
       S('go', 2, 4.75, 7.6, 'Hang a lantern in Moth Yard'),
       S('go', 2, 5.0, -7.6, 'Hang a lantern in Moth Yard')],
      [S('go', 1, districtCentre(DISTRICTS[5]) - 0.52, 11.5, 'Reach the Tollgate Arch before Bramm')],
      [S('bell', 0, Math.PI, -14, 'Ring the Festival Bell')],
    ];
  }
  currentStep() {
    const st = this.state;
    if (st.taskIdx >= TASKS.length) return null;
    return this.steps[st.taskIdx][st.stepIdx] ?? null;
  }
  stepWorldPos(step) {
    if (!step) return null;
    const ring = RINGS[step.ring];
    const a = step.angle + this.state.ringRot[step.ring];
    return polar(ring.radius + step.off, a, ring.height);
  }
  litCount() { return this.state.lit.filter(Boolean).length; }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      this.audio.ensure();
      if (e.code === 'KeyM') this.toggleMap();
      if (e.code === 'KeyH') this.toggleHelp();
      if (e.code === 'KeyE') this.interact();
      if (e.code === 'KeyR' && this.state.over) location.reload();
      if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    let drag = null;
    const canvas = this.r.canvas;
    canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; this.audio.ensure(); });
    window.addEventListener('pointerup', () => { drag = null; });
    window.addEventListener('pointermove', (e) => {
      if (!drag || this.shot) return;
      this.cam.yaw -= (e.clientX - drag[0]) * 0.0052;
      this.cam.pitch = clamp(this.cam.pitch + (e.clientY - drag[1]) * 0.004, 0.05, 1.05);
      drag = [e.clientX, e.clientY];
    });
    canvas.addEventListener('wheel', (e) => {
      this.cam.dist = clamp(this.cam.dist + Math.sign(e.deltaY) * 1.6, 7, 22);
    });
    document.getElementById('start-btn')?.addEventListener('click', () => this.start());
    document.getElementById('restart-btn')?.addEventListener('click', () => location.reload());
  }
  start() {
    this.state.started = true;
    document.getElementById('title-screen').classList.add('hidden');
    this.audio.ensure(); this.audio.bell();
    this.hud.toast('Task 1/9 — wake the Harbour lamps with Old Fenna', this.state.time, 4);
  }
  toggleMap() {
    const st = this.state;
    st.mapOpen = !st.mapOpen;
    document.getElementById('mapscreen').classList.toggle('hidden', !st.mapOpen);
  }
  toggleHelp() {
    this.hud.toast('WASD move · drag mouse look · E crank/talk/drive · M ring-map · Shift sprint. Crank 2 coal, bribe 5 coal, lifts free.', this.state.time, 5);
  }

  groundY(x, z) {
    const r = Math.hypot(x, z);
    if (r < 27) return 16.8;
    for (const ring of RINGS) {
      if (Math.abs(r - ring.radius) <= ring.width / 2 + 3) return ring.height;
    }
    // on a bridge between terraces: interpolate
    const bands = [[24, 16.8], [36, 15], [63, 10], [80, 10], [108, 5.5], [126, 5.5], [156, 1.5], [174, 1.5], [200, -1.6]];
    for (let i = 0; i < bands.length - 1; i++) {
      if (r >= bands[i][0] && r <= bands[i + 1][0]) {
        const t = (r - bands[i][0]) / (bands[i + 1][0] - bands[i][0]);
        return lerp(bands[i][1], bands[i + 1][1], t);
      }
    }
    return 1.5;
  }
  playerRing() {
    const r = Math.hypot(this.player.pos[0], this.player.pos[2]);
    let best = 0, bd = 1e9;
    RINGS.forEach((ring, i) => { const d = Math.abs(r - ring.radius); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  nearestCrank() {
    let best = null, bd = 7.5;
    for (const c of this.world.crankPos) {
      const a = c.angle + this.state.ringRot[c.ring];
      const p = polar(RINGS[c.ring].radius - 8.4, a, RINGS[c.ring].height);
      const d = Math.hypot(p[0] - this.player.pos[0], p[2] - this.player.pos[2]);
      if (d < bd) { bd = d; best = { ...c, world: p, worldAngle: a }; }
    }
    return best;
  }
  tramWorldPos(t) {
    if (t.avenue) return polar(t.avenue.r, t.avenue.angle, this.groundY(Math.cos(t.avenue.angle) * t.avenue.r, Math.sin(t.avenue.angle) * t.avenue.r));
    const ring = RINGS[t.ring];
    return polar(ring.radius, t.angle + this.state.ringRot[t.ring], ring.height + 0.18);
  }

  interact() {
    const st = this.state;
    if (!st.started || st.over || this.shot) return;
    if (st.dialogue) { this.advanceDialogue(); return; }
    if (st.mode === 'tram') {
      st.mode = 'foot';
      const p = this.tramWorldPos(st.cream);
      this.player.pos = [p[0] + 4.5, this.groundY(p[0] + 4.5, p[2]), p[2]];
      this.hud.toast('You step down from the cream tram', st.time, 2);
      return;
    }
    const step = this.currentStep();
    const stepPos = this.stepWorldPos(step);
    const nearStep = stepPos && Math.hypot(stepPos[0] - this.player.pos[0], stepPos[2] - this.player.pos[2]) < 8;
    // board the cream tram
    const creamPos = this.tramWorldPos(st.cream);
    if (Math.hypot(creamPos[0] - this.player.pos[0], creamPos[2] - this.player.pos[2]) < 8.5) {
      st.mode = 'tram'; st.cream.speed = 0;
      this.audio.tramBell();
      this.hud.toast('Driving the cream tram — W/S speed, E step down. Avenues switch rings when aligned.', st.time, 4);
      return;
    }
    // crank stations
    const crank = this.nearestCrank();
    if (crank) { this.startCrank(crank); return; }
    // lift
    if (this.nearLift()) { this.rideLift(); return; }
    if (nearStep) { this.doStep(step); return; }
    // talk to a named NPC
    for (const spot of this.npcSpots) {
      const ring = RINGS[spot.ring];
      const p = polar(ring.radius + spot.off, spot.angle + st.ringRot[spot.ring], ring.height);
      if (Math.hypot(p[0] - this.player.pos[0], p[2] - this.player.pos[2]) < 6) {
        const npc = NPCS[spot.npc];
        this.showDialogue(npc.name, this.npcLine(spot.npc));
        return;
      }
    }
  }
  npcLine(i) {
    const lines = [
      'Every lantern I hang, a street remembers its name. Hang them with me, Warden.',
      'Two coal, forty seconds, and a whole district turns. Mind Bramm rides the alignments too.',
      'The choir sings best crossing water. Drive us over the bridge, Warden.',
      'Harbour lamps first, dear. Ships steer by our festival.',
      'Coal sacks on the Salt Steps, Warden — crank crews run on them.',
      'Five coal and I never saw you. Or take the long stair, free and slow. Your bell, your choice.',
    ];
    return lines[i];
  }
  showDialogue(name, text) {
    this.state.dialogue = { name, text };
    this.hud.dialogue(name, text);
  }
  advanceDialogue() {
    this.state.dialogue = null;
    this.hud.hideDialogue();
  }
  nearLift() {
    const lifts = [{ ring: 1, angle: Math.PI * 0.5 }, { ring: 2, angle: Math.PI * 1.5 }];
    for (const l of lifts) {
      const ring = RINGS[l.ring];
      const p = polar(ring.radius + ring.width / 2 + 2, l.angle, ring.height);
      if (Math.hypot(p[0] - this.player.pos[0], p[2] - this.player.pos[2]) < 7) return l;
    }
    return null;
  }
  rideLift() {
    const st = this.state;
    st.mode = 'lift';
    st.lift.target = st.lift.t > 0.5 ? 0 : 1;
    st.lift.riding = true;
    this.audio.crankCreak();
    this.hud.toast('The crank-lift groans between rings…', st.time, 2.6);
  }
  startCrank(crank) {
    const st = this.state;
    if (st.ringAnim[crank.ring]) { this.hud.toast('That ring is already turning!', st.time, 2); return; }
    if (st.coal < 2) { this.hud.toast('Cranking costs 2 coal — gather sacks or finish tasks', st.time, 3); return; }
    st.coal -= 2;
    const from = st.ringRot[crank.ring];
    st.ringAnim[crank.ring] = { from, to: from + Math.PI / 2, t: 0, dur: 4.2 };
    st.cranking = crank.ring;
    this.player.pose = 'crank';
    this.player.yaw = Math.atan2(crank.world[0] - this.player.pos[0], crank.world[2] - this.player.pos[2]);
    this.audio.crankCreak();
    this.hud.toast(`Cranking the ${RINGS[crank.ring].name} 90° — 2 coal · streets swing past!`, st.time, 3.6);
    this.refreshHud();
  }
  doStep(step) {
    const st = this.state;
    if (step.kind === 'crank') {
      const crank = this.nearestCrank();
      if (crank && crank.ring === step.ring) this.startCrank(crank);
      else this.hud.toast(`Stand at a ${RINGS[step.ring].name} crank wheel and press E`, st.time, 3);
      return;
    }
    if (step.kind === 'choose') {
      if (st.coal >= 5) {
        st.coal -= 5;
        this.showDialogue('Gatekeeper Sorn', 'Five coal. I never saw you, Warden. The tollgate stands open.');
        this.completeStep('Bribed — the tollgate opens');
      } else {
        this.hud.toast('Sorn wants 5 coal — or climb the long stair to the Vault Ring, free', st.time, 3.6);
      }
      return;
    }
    if (step.kind === 'bell') {
      if (this.litCount() < 12) {
        this.hud.toast(`${12 - this.litCount()} districts still dark — the bell would ring hollow`, st.time, 3.6);
        return;
      }
      this.completeStep('The bell answers');
      return;
    }
    if (step.kind === 'go') {
      const task = TASKS[st.taskIdx];
      if (task.verb === 'gather') { st.coal += 1; this.audio.coin(); }
      if (task.verb === 'hang') { st.lanterns = Math.max(0, st.lanterns - 1); this.audio.chime(); }
      if (task.verb === 'walk') this.audio.chime();
      this.burst(this.player.pos, [1, 0.8, 0.4], 16);
      this.completeStep(step.label + ' ✓');
    }
  }
  completeStep(message) {
    const st = this.state;
    st.stepIdx++;
    const steps = this.steps[st.taskIdx];
    if (st.stepIdx >= steps.length) this.completeTask();
    else this.hud.toast(message, st.time, 2.6);
    this.refreshHud();
  }
  completeTask() {
    const st = this.state;
    const task = TASKS[st.taskIdx];
    st.tasksDone++;
    st.coal += 3; st.lanterns += 2;
    // relight the dark district this task saves
    const relight = { 3: 5, 5: 2, 6: 8 }[st.taskIdx];
    if (relight !== undefined && !st.lit[relight]) {
      st.lit[relight] = true;
      this.hud.toast(`${DISTRICTS[relight].name} relights — windows wake gold!`, st.time, 4);
    }
    this.hud.completeBanner(task.done, this.litCount(), st.tasksDone,
      ` · COAL ${st.coal} · LANTERNS ${st.lanterns}`);
    st.completeUntil = st.time + 4.2;
    this.audio.fanfare();
    this.burst([this.player.pos[0], this.player.pos[1] + 4, this.player.pos[2]], [0.5, 1, 0.8], 42);
    st.taskIdx++; st.stepIdx = 0;
    if (st.taskIdx >= TASKS.length) this.endGame(true, 'Twelve districts lit, the choir singing, and Bramm’s toll-tram still a street behind. The Festival Bell rings over a city that turned itself toward the light.');
    this.refreshHud();
  }
  endGame(won, text) {
    const st = this.state;
    if (st.over) return;
    st.over = true; st.won = won;
    document.getElementById('end-title').textContent = won ? 'THE FESTIVAL BELL RINGS' : 'THE BELL RINGS DARK';
    document.getElementById('end-text').textContent = text;
    document.getElementById('end-stats').textContent =
      `DISTRICTS ${this.litCount()}/12 · TASKS ${st.tasksDone}/9 · COAL ${st.coal} · ${Math.max(0, Math.floor(st.bellMinutes))} bell-minutes to spare`;
    document.getElementById('end-screen').classList.remove('hidden');
    if (won) this.audio.fanfare(); else this.audio.bell(true);
  }
  burst(pos, rgb, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
      this.particles.push({
        x: pos[0], y: pos[1] + 1, z: pos[2],
        vx: Math.cos(a) * sp, vy: 3 + Math.random() * 5, vz: Math.sin(a) * sp,
        life: 1.4 + Math.random(), maxLife: 2.2, r: rgb[0], g: rgb[1], b: rgb[2], size: 0.55,
      });
    }
  }
  refreshHud() {
    const st = this.state;
    this.hud.setQuest(st.taskIdx, TASKS[st.taskIdx], this.litCount(), st.tasksDone);
    this.hud.setCounter(Math.max(0, st.bellMinutes), 12 - this.litCount());
  }

  update(dt) {
    const st = this.state;
    st.time += dt;
    const t = st.time;
    // bell clock
    if (st.started && !st.over && !this.shot) {
      st.bellMinutes -= dt * (462 / 720);
      st.clockHour += dt * (7.7 / 720);
      if (st.bellMinutes <= 0) {
        this.endGame(false, 'The Festival Bell rings over dark districts. Somewhere below, Bramm collects his toll in the unlit streets. Crank earlier, Warden — the city was yours to turn.');
      }
      if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) this.refreshHud();
    }
    // ring rotation animations carry the player and crowd with the district
    RINGS.forEach((ring, i) => {
      const anim = st.ringAnim[i];
      if (!anim) return;
      anim.t += dt / anim.dur;
      const k = Math.min(1, anim.t);
      const ease = k * k * (3 - 2 * k);
      const newRot = lerp(anim.from, anim.to, ease);
      const delta = newRot - st.ringRot[i];
      st.ringRot[i] = newRot;
      st.crankSpin += delta * 6;
      if (this.playerRing() === i && st.mode === 'foot') {
        const p = this.player.pos;
        const r = Math.hypot(p[0], p[2]), a = Math.atan2(p[2], p[0]) + delta;
        this.player.pos = [Math.cos(a) * r, p[1], Math.sin(a) * r];
        this.cam.yaw += delta;
      }
      if (Math.random() < 0.5) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({
          x: Math.cos(a) * ring.radius, y: ring.height + 0.6, z: Math.sin(a) * ring.radius,
          vx: -Math.sin(a) * 3, vy: 1.2, vz: Math.cos(a) * 3,
          life: 1.6, maxLife: 1.6, r: 0.9, g: 0.78, b: 0.58, size: 1.5,
        });
      }
      if (k >= 1) {
        st.ringAnim[i] = null;
        if (st.cranking === i) { st.cranking = null; this.player.pose = 'lantern'; }
        this.audio.bell();
        // Bramm rides every alignment you open
        st.bramm.progress += 0.16;
        st.bramm.speed += 0.004;
        this.hud.toast(`${ring.name} aligned — bridge open! But Bramm’s toll-tram rides it too…`, t, 3.6);
        const step = this.currentStep();
        if (step && step.kind === 'crank' && step.ring === i) this.completeStep('Ring turned 90° ✓');
      }
    });
    // crowd walks the ring streets (carried by rotation via ring-local angle)
    for (const personC of this.crowd) {
      personC.angle += personC.dir * personC.speed * dt * (80 / RINGS[personC.ring].radius);
      personC.phase += dt * 7;
    }
    for (const p of this.pigeons) { p.a += p.speed * dt; p.flap += dt * 11; }
    for (const c of this.clouds) c.a += c.drift * dt;
    // ambient trams
    st.teal.angle += dt * 0.028;
    // Bramm advances: circles the Market Ring, then dives for the Vault
    if (st.started && !st.over && !this.shot) {
      st.bramm.progress += dt * 0.0016;
      st.bramm.angle += dt * st.bramm.speed * 2.2;
      if (st.bramm.progress >= 1) {
        this.endGame(false, 'Bramm’s black-gold toll-tram rolls through the Festival Vault gate first, and every unlit district pays his toll. The alignments you opened carried him — crank with the bell in mind, Warden.');
      }
    }
    // player movement
    if (st.started && !st.over && !this.shot) this.updatePlayer(dt);
    // particles
    this.updateParticles(dt);
    this.hud.tickToast(t);
    if (t > st.completeUntil) this.hud.hideComplete();
    // HUD live bits
    const ring = RINGS[this.playerRing()];
    const modeText = st.mode === 'tram' ? `Driving the cream tram · ${ring.name}`
      : st.mode === 'lift' ? 'Riding the crank-lift'
      : `On foot · ${ring.name}`;
    this.hud.setResources(st.coal, st.lanterns, modeText, st.stamina);
    this.hud.setClock(st.clockHour, ring.name.replace(' Ring', ''));
    if (st.mapOpen) this.hud.drawMapScreen(this.mapState());
  }

  updatePlayer(dt) {
    const st = this.state, p = this.player;
    if (st.mode === 'tram') {
      const tramS = st.cream;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) tramS.speed = Math.min(0.16, tramS.speed + dt * 0.05);
      else if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) tramS.speed = Math.max(-0.07, tramS.speed - dt * 0.05);
      else tramS.speed *= Math.pow(0.4, dt);
      tramS.angle += tramS.speed * dt * (80 / RINGS[tramS.ring].radius);
      const pos = this.tramWorldPos(tramS);
      p.pos = [pos[0], pos[1] + 1.5, pos[2]];
      p.yaw = -(tramS.angle + st.ringRot[tramS.ring]) + (tramS.speed < 0 ? Math.PI : 0);
      if (Math.abs(tramS.speed) > 0.02 && Math.random() < dt * 0.7) this.audio.tramBell();
      const step = this.currentStep();
      if (step && step.kind === 'drive') {
        const target = this.stepWorldPos(step);
        if (Math.hypot(target[0] - pos[0], target[2] - pos[2]) < 13 && Math.abs(tramS.speed) < 0.05) {
          this.completeStep('Choir delivered across the bridge ✓');
        } else if (Math.hypot(target[0] - pos[0], target[2] - pos[2]) < 30) {
          this.hud.showPrompt('Slow to a stop at the choir bridge — <b>S</b> brake');
        }
      }
      return;
    }
    if (st.mode === 'lift') {
      const dir = Math.sign(st.lift.target - st.lift.t);
      st.lift.t += dir * dt * 0.22;
      if ((dir > 0 && st.lift.t >= st.lift.target) || (dir < 0 && st.lift.t <= st.lift.target)) {
        st.lift.t = st.lift.target; st.lift.riding = false; st.mode = 'foot';
        const a = Math.PI * 0.5;
        const ring = st.lift.t > 0.5 ? RINGS[2] : RINGS[1];
        p.pos = polar(ring.radius, a, ring.height);
        this.hud.toast(`Crank-lift arrives at the ${ring.name}`, st.time, 2.4);
        this.audio.bell();
      } else {
        const a = Math.PI * 0.5;
        const r = lerp(RINGS[1].radius + RINGS[1].width / 2 + 2, RINGS[2].radius - RINGS[2].width / 2 - 2, st.lift.t);
        const y = lerp(RINGS[1].height, RINGS[2].height, st.lift.t);
        p.pos = [Math.cos(a) * r, y + 0.9, Math.sin(a) * r];
      }
      return;
    }
    // on foot
    let mx = 0, mz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    p.moving = (mx !== 0 || mz !== 0) && st.cranking === null;
    if (p.moving) {
      const sprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && st.stamina > 0.05;
      const speed = sprint ? 21 : 12.5;
      st.stamina = clamp(st.stamina + (sprint ? -dt * 0.22 : dt * 0.12), 0, 1);
      const len = Math.hypot(mx, mz);
      const sin = Math.sin(this.cam.yaw), cos = Math.cos(this.cam.yaw);
      const vx = (mx * cos + mz * sin) / len, vz = (-mx * sin + mz * cos) / len;
      const nx = p.pos[0] + vx * speed * dt, nz = p.pos[2] + vz * speed * dt;
      const nr = Math.hypot(nx, nz);
      const na = Math.atan2(nz, nx);
      const onAvenue = [0, Math.PI / 2, Math.PI, -Math.PI / 2].some((a) => Math.abs(angDiff(na, a)) < 0.085);
      const inBand = RINGS.some((ring) => Math.abs(nr - ring.radius) <= ring.width / 2 + 1.5);
      if (nr > 15 && nr < 196 && (inBand || onAvenue || nr < 30)) {
        p.pos[0] = nx; p.pos[2] = nz;
      }
      p.pos[1] = this.groundY(p.pos[0], p.pos[2]);
      const targetYaw = Math.atan2(vx, vz);
      p.yaw += angDiff(targetYaw, p.yaw) * Math.min(1, dt * 10);
      const prevPhase = p.phase;
      p.phase += dt * (sprint ? 11 : 8.4);
      if (Math.floor(prevPhase / Math.PI) !== Math.floor(p.phase / Math.PI)) this.audio.step();
    } else {
      st.stamina = clamp(st.stamina + dt * 0.12, 0, 1);
      p.phase += dt * 1.6;
    }
    // coal pickups
    for (const pickup of this.coalPickups) {
      if (pickup.taken) continue;
      const ring = RINGS[pickup.ring];
      const pos = polar(ring.radius + pickup.off, pickup.angle + st.ringRot[pickup.ring], ring.height);
      if (Math.hypot(pos[0] - p.pos[0], pos[2] - p.pos[2]) < 3.2) {
        pickup.taken = true; st.coal += 1;
        this.audio.coin();
        this.hud.toast('+1 coal', st.time, 1.4);
        this.refreshHud();
      }
    }
    // task auto-checks: choose-by-climbing, race arrival
    const step = this.currentStep();
    if (step && step.kind === 'choose' && Math.hypot(p.pos[0], p.pos[2]) < 52) {
      this.completeStep('You climbed the long stair — free, and the bell waited');
    }
    if (step && st.taskIdx === 7) {
      const target = this.stepWorldPos(step);
      if (Math.hypot(target[0] - p.pos[0], target[2] - p.pos[2]) < 9) this.completeStep('You beat the toll-tram to the arch ✓');
    }
    // interaction prompt
    this.updatePrompt();
  }
  updatePrompt() {
    const st = this.state;
    if (st.dialogue || st.mode !== 'foot') { this.hud.showPrompt(null); return; }
    const crank = this.nearestCrank();
    if (crank) {
      this.hud.showPrompt(`<b>E</b> — Crank the ${RINGS[crank.ring].name} 90° · 2 coal · 40s`);
      return;
    }
    const creamPos = this.tramWorldPos(st.cream);
    if (Math.hypot(creamPos[0] - this.player.pos[0], creamPos[2] - this.player.pos[2]) < 8.5) {
      this.hud.showPrompt('<b>E</b> — Drive the cream festival tram');
      return;
    }
    if (this.nearLift()) { this.hud.showPrompt('<b>E</b> — Ride the crank-lift between rings'); return; }
    const step = this.currentStep();
    const stepPos = this.stepWorldPos(step);
    if (stepPos && Math.hypot(stepPos[0] - this.player.pos[0], stepPos[2] - this.player.pos[2]) < 8) {
      this.hud.showPrompt(`<b>E</b> — ${step.label}`);
      return;
    }
    this.hud.showPrompt(null);
  }
  updateParticles(dt) {
    const st = this.state;
    // chimney smoke + lantern glow motes, sampled from the world
    if (Math.random() < 0.65) {
      const ring = Math.floor(Math.random() * 4);
      const pts = this.world.chimneyPts[ring];
      if (pts.length) {
        const pt = pts[Math.floor(Math.random() * pts.length)];
        const a = Math.atan2(pt[2], pt[0]) + st.ringRot[ring];
        const r = Math.hypot(pt[0], pt[2]);
        this.particles.push({
          x: Math.cos(a) * r, y: pt[1], z: Math.sin(a) * r,
          vx: 0.7, vy: 2.1, vz: 0.3, life: 3.4, maxLife: 3.4,
          r: 0.92, g: 0.9, b: 0.95, size: 2.6,
        });
      }
    }
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy += (p.size > 2 ? 0.25 : -2.6) * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0).slice(-420);
  }

  mapState() {
    const st = this.state;
    return {
      ringRot: st.ringRot, lit: st.lit, litCount: this.litCount(),
      tasksDone: st.tasksDone, coal: st.coal,
      playerPos: this.player.pos,
      brammPos: this.tramWorldPos(st.bramm),
      objective: this.stepWorldPos(this.currentStep()),
      landmarkWorld: this.world.landmarkPos.map((lm) => {
        const a = lm.angle + st.ringRot[lm.ring];
        return { name: lm.name, pos: polar(lm.radius, a, 0) };
      }),
    };
  }

  camera() {
    if (this.shotCam) return this.shotCam;
    const p = this.player.pos;
    const back = this.state.mode === 'tram' ? this.cam.dist + 7 : this.cam.dist;
    const cx = p[0] - Math.sin(this.cam.yaw) * Math.cos(this.cam.pitch) * back;
    const cz = p[2] - Math.cos(this.cam.yaw) * Math.cos(this.cam.pitch) * back;
    const cy = p[1] + 2.6 + Math.sin(this.cam.pitch) * back;
    return {
      pos: [cx, cy, cz],
      at: [p[0] + Math.sin(this.cam.yaw) * 7, p[1] + 2.4, p[2] + Math.cos(this.cam.yaw) * 7],
      fov: 0.96,
    };
  }

  render() {
    const st = this.state, t = st.time;
    const cam = this.camera();
    this.r.begin(cam);
    this.r.draw(this.staticBuf);
    this.r.draw(this.vaultWinBuf, M.ident(), [1, 1, 1]);
    RINGS.forEach((ring, i) => {
      this.r.draw(this.ringBufs[i], M.rotY(-st.ringRot[i]));
    });
    DISTRICTS.forEach((d, di) => {
      const tint = st.lit[di] ? [1, 1, 1] : [0.16, 0.22, 0.42];
      this.r.draw(this.windowBufs[di], M.rotY(-st.ringRot[d.ring]), tint);
    });
    // ---- dynamic actors ----
    const m = new Mesh();
    // clouds
    for (const c of this.clouds) {
      const x = Math.cos(c.a) * c.r, z = Math.sin(c.a) * c.r;
      m.sphere(x, c.h, z, c.s, hex('#f6e8f2'), { seg: 8, rings: 4, squash: 0.32, emissive: 0.22 });
      m.sphere(x + c.s * 0.7, c.h - 2, z + 4, c.s * 0.62, hex('#eedcf0'), { seg: 7, rings: 4, squash: 0.3, emissive: 0.2 });
    }
    // crank wheels
    for (const c of this.world.crankPos) {
      const a = c.angle + st.ringRot[c.ring];
      const p = polar(RINGS[c.ring].radius - 8.4, a, RINGS[c.ring].height);
      const spinning = st.ringAnim[c.ring] ? st.crankSpin : Math.sin(t * 0.4 + c.angle) * 0.05;
      crankWheel(m, p[0], p[1], p[2], -a + Math.PI / 2, spinning);
    }
    // lifts
    crankLift(m, ...polar(RINGS[1].radius + RINGS[1].width / 2 + 2, Math.PI / 2, RINGS[1].height), -Math.PI / 2, st.lift.t);
    crankLift(m, ...polar(RINGS[2].radius + RINGS[2].width / 2 + 2, Math.PI * 1.5, RINGS[2].height), Math.PI / 2, 0.65 + Math.sin(t * 0.3) * 0.05);
    // signpost at the Market west junction (the priced fork)
    this.drawSignpost(m);
    // trams (long shadows first, so bodies sit in the street)
    const creamPos = this.tramWorldPos(st.cream);
    blobShadow(m, creamPos[0], creamPos[1] - 0.18, creamPos[2], 6.4, 2.6,
      -(st.cream.angle + st.ringRot[st.cream.ring]));
    const creamYaw = st.cream.avenue ? -st.cream.avenue.angle
      : -(st.cream.angle + st.ringRot[st.cream.ring]) - Math.PI / 2;
    tram(m, creamPos[0], creamPos[1], creamPos[2], creamYaw, TRAMS[0], {
      driver: st.mode === 'tram' || !!this.shot, choir: st.taskIdx === 5 || this.shot === 'tram',
    });
    const brammPos = this.tramWorldPos(st.bramm);
    blobShadow(m, brammPos[0], brammPos[1] - 0.18, brammPos[2], 6.4, 2.6,
      st.bramm.avenue ? -st.bramm.avenue.angle + Math.PI / 2 : -(st.bramm.angle + st.ringRot[1]));
    tram(m, brammPos[0], brammPos[1], brammPos[2], st.bramm.avenue ? -st.bramm.avenue.angle : -(st.bramm.angle + st.ringRot[1]) - Math.PI / 2, TRAMS[1], {});
    // Bramm himself, black hat, on the rear platform
    person(m, brammPos[0], brammPos[1] + 1.5, brammPos[2], -(st.bramm.angle + st.ringRot[1]) + Math.PI / 2, {
      coat: '#26222e', hat: '#17141f', hatBand: '#e8b04b', pose: 'wave', phase: t * 0.8, scale: 1.08,
    });
    const tealPos = this.tramWorldPos(st.teal);
    tram(m, tealPos[0], tealPos[1], tealPos[2], -(st.teal.angle + st.ringRot[3]) - Math.PI / 2, TRAMS[2], {});
    // crowd
    for (const c of this.crowd) {
      const ring = RINGS[c.ring];
      const a = c.angle + st.ringRot[c.ring];
      const p = polar(ring.radius + c.off, a, ring.height);
      const yaw = -a + (c.dir > 0 ? 0 : Math.PI);
      blobShadow(m, p[0], p[1], p[2], 1.15, 0.8, yaw);
      person(m, p[0], p[1], p[2], yaw, {
        coat: c.coat, hat: c.hat, phase: c.phase, moving: true, pose: c.pose, scale: c.scale,
      });
    }
    // choir waiting by the bridge
    if (st.taskIdx <= 5 || this.shot === 'tram') {
      for (const c of this.choir) {
        const a = c.angle + st.ringRot[1];
        const p = polar(RINGS[1].radius + c.off, a, RINGS[1].height);
        person(m, p[0], p[1], p[2], -a + Math.PI, {
          coat: '#f7ead0', hat: '#e8b04b', pose: 'choir', phase: c.phase + t, scale: 0.98,
        });
      }
    }
    // named NPCs
    for (const spot of this.npcSpots) {
      const ring = RINGS[spot.ring];
      const a = spot.angle + st.ringRot[spot.ring];
      const p = polar(ring.radius + spot.off, a, ring.height);
      const npc = NPCS[spot.npc];
      const near = Math.hypot(p[0] - this.player.pos[0], p[2] - this.player.pos[2]) < 16;
      blobShadow(m, p[0], p[1], p[2], 1.15, 0.8, -a);
      person(m, p[0], p[1], p[2], -a + Math.PI + Math.sin(t * 0.5 + spot.npc) * 0.2, {
        coat: npc.coat, hat: npc.hat, pose: near ? 'wave' : 'lantern', phase: t * 1.4 + spot.npc,
      });
    }
    // coal sacks
    for (const pickup of this.coalPickups) {
      if (pickup.taken) continue;
      const ring = RINGS[pickup.ring];
      const p = polar(ring.radius + pickup.off, pickup.angle + st.ringRot[pickup.ring], ring.height);
      m.box(p[0], p[1] + 0.5, p[2], 1.05, 1.0, 1.05, pickup.angle, hex('#3a3430'), { taper: 0.72 });
      m.sphere(p[0], p[1] + 1.05, p[2], 0.34, hex('#17141f'), { seg: 7 });
    }
    // objective beacon
    const stepPos = this.stepWorldPos(this.currentStep());
    if (stepPos && st.started && !this.shot) {
      const bob = Math.sin(t * 2.6) * 0.5;
      m.sphere(stepPos[0], stepPos[1] + 4.6 + bob, stepPos[2], 0.55, hex('#7fe3c0'), { emissive: 1.1, seg: 9 });
      m.cylinder(stepPos[0], stepPos[1], stepPos[2], 0.16, 4.2, 6, hex('#7fe3c0'), { emissive: 0.7 });
    }
    // pigeons
    for (const p of this.pigeons) {
      const x = Math.cos(p.a) * p.r, z = Math.sin(p.a) * p.r;
      pigeon(m, x, p.h + Math.sin(t * 1.3 + p.flap) * 1.6, z, -p.a, p.flap);
    }
    // the Ringwarden (hidden inside the tram while driving, driver shown there)
    if (st.mode !== 'tram' || this.shot === 'tram') {
      const p = this.player;
      if (st.mode !== 'tram') blobShadow(m, p.pos[0], p.pos[1], p.pos[2], 1.5, 1.05, p.yaw);
      warden(m, p.pos[0], p.pos[1], p.pos[2], p.yaw, {
        pose: st.cranking !== null ? 'crank' : p.pose,
        phase: p.phase, moving: p.moving, crankAngle: st.crankSpin,
      });
    }
    this.dynBuf = this.r.uploadDynamic(m, this.dynBuf);
    this.r.draw(this.dynBuf);
    // particles + lantern glow
    const pts = this.particles.map((p) => ({
      x: p.x, y: p.y, z: p.z, r: p.r, g: p.g, b: p.b,
      a: clamp(p.life / p.maxLife, 0, 1) * (p.size > 2 ? 0.34 : 0.9), size: p.size,
    }));
    RINGS.forEach((ring, i) => {
      for (const pt of this.world.lanternPts[i]) {
        const a = Math.atan2(pt[2], pt[0]) + st.ringRot[i];
        const r = Math.hypot(pt[0], pt[2]);
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        const d = Math.hypot(x - cam.pos[0], z - cam.pos[2]);
        if (d > 190) continue;
        const flicker = 0.82 + 0.18 * Math.sin(t * 7 + pt[0] * 3.1);
        pts.push({ x, y: pt[1], z, r: 1, g: 0.78, b: 0.42, a: 0.5 * flicker, size: 1.9 });
      }
    });
    this.r.particles(pts);
    this.updateMarkers(cam);
    // compass + minimap
    const heading = Math.atan2(Math.sin(this.cam.yaw), -Math.cos(this.cam.yaw));
    let objBearing = null;
    if (stepPos) objBearing = Math.atan2(stepPos[0] - this.player.pos[0], -(stepPos[2] - this.player.pos[2]));
    this.hud.drawCompass(this.shotHeading ?? heading, objBearing);
    this.hud.drawMinimap({
      ringRot: st.ringRot, lit: st.lit, playerPos: this.player.pos,
      heading: this.shotHeading ?? this.cam.yaw,
      brammPos, objective: stepPos,
    });
  }

  drawSignpost(m) {
    // wooden fork signpost at the Market Ring west junction
    const a = Math.PI - 0.13;
    const p = polar(RINGS[1].radius - 6, a, RINGS[1].height);
    m.cylinder(p[0], p[1], p[2], 0.24, 6.4, 7, hex('#5d3a22'));
    m.sphere(p[0], p[1] + 6.7, p[2], 0.42, hex('#e8b04b'), { seg: 8 });
    for (let i = 0; i < 3; i++) {
      m.box(p[0] + 1.5, p[1] + 5.3 - i * 1.35, p[2], 4.6, 1.15, 0.22, 0.5 - i * 0.16,
        hex(i === 0 ? '#8a5a2c' : '#6b421f'));
    }
    this.signpostPos = [p[0] + 1.5, p[1] + 4.2, p[2]];
  }

  updateMarkers(cam) {
    const st = this.state;
    const list = [];
    const add = (id, worldPos, html, kind) => {
      const s = this.r.project(worldPos);
      if (!s) return;
      const dist = Math.hypot(worldPos[0] - this.player.pos[0], worldPos[2] - this.player.pos[2]);
      if (s.x < 95 || s.x > innerWidth - 95 || s.y < 88 || s.y > innerHeight - 20) return;
      list.push({ id, x: s.x, y: s.y, html: html(Math.round(dist * METRES)), kind });
    };
    // Festival Vault + Clock-Spire: the horizon pulls
    add('vault', [0, 39, 0], (d) => `◆ Festival Vault <b>${d} m</b>`);
    const spire = this.world.landmarkPos.find((l) => l.name === 'Clock-Spire');
    if (spire) {
      const a = spire.angle + st.ringRot[spire.ring];
      const p = polar(spire.radius, a, RINGS[spire.ring].height + 17);
      add('spire', p, (d) => `◆ Clock-Spire <b>${d} m</b>`);
    }
    const brammPos = this.tramWorldPos(st.bramm);
    const fwd = [cam.at[0] - cam.pos[0], cam.at[2] - cam.pos[2]];
    const toB = [brammPos[0] - this.player.pos[0], brammPos[2] - this.player.pos[2]];
    const ahead = fwd[0] * toB[0] + fwd[1] * toB[1] >= 0;
    add('bramm', [brammPos[0], brammPos[1] + 6.2, brammPos[2]],
      (d) => `Bramm’s toll-tram <b>${d} m</b> ${ahead ? 'ahead' : 'behind'}`, 'rival');
    const step = this.currentStep();
    const stepPos = this.stepWorldPos(step);
    if (stepPos && st.started && !this.shot) {
      add('objective', [stepPos[0], stepPos[1] + 6.4, stepPos[2]],
        (d) => `${TASKS[st.taskIdx].title} <b>${d} m</b>`, 'task');
    }
    // De-overlap labels: rival first, then vault, spire, objective.
    const order = { bramm: 0, vault: 1, spire: 2, objective: 3 };
    list.sort((a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9));
    for (let i = 1; i < list.length; i++) {
      for (let j = 0; j < i; j++) {
        if (Math.abs(list[i].x - list[j].x) < 210 && Math.abs(list[i].y - list[j].y) < 40) {
          list[i].y = list[j].y + 42;
        }
      }
    }
    // priced signpost boards when near the junction (or in the cover shot)
    const sp = this.signpostPos;
    if (sp) {
      const d = Math.hypot(sp[0] - this.player.pos[0], sp[2] - this.player.pos[2]);
      const s = this.r.project(sp);
      if (s && st.mode === 'foot' && (d < 46 || this.shot === 'cover')) {
        this.hud.setSignpost({ x: clamp(s.x, 170, innerWidth - 170), y: s.y, scale: clamp(17 / Math.max(9, d), 0.5, 0.72) });
      } else this.hud.setSignpost(null);
    }
    this.hud.setMarkers(list);
  }

  // ---- deterministic screenshot states (real gameplay states, posed) ----
  setupShot(name) {
    const st = this.state;
    st.started = true;
    document.getElementById('title-screen').classList.add('hidden');
    if (name === 'cover') {
      // Market Ring mid-turn at the west junction: warden cranking, avenue +
      // tram line leading to the Festival Vault, Bramm on the aligned street.
      st.ringRot = [2.2, Math.PI, -2.25, 1.9];
      st.taskIdx = 3; st.stepIdx = 0; st.tasksDone = 3;
      st.coal = 7; st.lanterns = 3; st.bellMinutes = 462; st.clockHour = 17.8;
      st.cranking = 1; st.crankSpin = 0.7;
      st.ringAnim[1] = { from: st.ringRot[1] - 0.5, to: st.ringRot[1] + 0.5, t: 0.5, dur: 9999 };
      this.player.pos = [-75.2, RINGS[1].height, 0.5];
      this.player.yaw = Math.atan2(10.4, 1);
      this.player.pose = 'crank';
      st.bramm.avenue = { angle: Math.PI, r: 49 }; // on the bridge street, ahead
      st.cream.angle = 2.2;
      // Foreground life at the junction: townsfolk crossing the avenue,
      // a crate-carrier at the kerb, pigeons low over the rails.
      const junction = [
        { angle: 0.055, off: -4.6, dir: 1, pose: 'carry' },
        { angle: -0.045, off: 4.9, dir: -1, pose: 'walk' },
        { angle: 0.11, off: 5.6, dir: 1, pose: 'walk' },
        { angle: -0.1, off: -5.4, dir: -1, pose: 'carry' },
        { angle: 0.17, off: -5.2, dir: 1, pose: 'walk' },
      ];
      junction.forEach((j, i) => {
        const c = this.crowd[i];
        c.ring = 1; c.angle = j.angle; c.off = j.off; c.dir = j.dir;
        c.pose = j.pose; c.phase = 1.1 + i * 1.7; c.scale = 1.02;
      });
      this.pigeons.forEach((pg, i) => {
        if (i < 5) { pg.r = 86 - i * 3.5; pg.a = Math.PI + 0.05 - i * 0.045; pg.h = 15.5 + i * 0.8; }
      });
      const p = this.player.pos;
      // Low, close, behind her shoulder: warden owns the left quarter,
      // avenue + tram line + Bramm + Vault pull through the right.
      this.shotCam = {
        pos: [p[0] - 9.6, p[1] + 4.8, p[2] + 2.5],
        at: [p[0] + 46, p[1] + 4.3, p[2] - 7.5],
        fov: 1.0,
      };
      this.shotHeading = Math.PI / 2;
        } else if (name === 'map') {
      st.ringRot = [2.2, Math.PI, -2.25, 1.9];
      st.taskIdx = 3; st.tasksDone = 3; st.coal = 7;
      st.bramm.angle = 0.62;
      this.player.pos = polar(RINGS[1].radius, Math.PI, RINGS[1].height);
      this.shotCam = { pos: [-120, 40, 60], at: [0, 12, 0], fov: 0.96 };
      st.mapOpen = true;
      document.getElementById('mapscreen').classList.remove('hidden');
    } else if (name === 'tram') {
      // Driving the cream tram across the just-aligned bridge, choir aboard,
      // crowd on the platform, Festival Vault ahead.
      st.ringRot = [2.2, Math.PI, -2.25, 1.9];
      st.taskIdx = 5; st.stepIdx = 0; st.tasksDone = 5;
      st.coal = 9; st.lanterns = 4; st.bellMinutes = 318; st.clockHour = 18.35;
      st.lit[5] = true;
      st.cream = { ring: 1, angle: 0, speed: 0.1, avenue: { angle: Math.PI, r: 57 } };
      st.bramm.avenue = { angle: Math.PI, r: 38 }; // racing the same bridge, ahead
      this.choir.forEach((c, i) => { c.angle = -0.24 + i * 0.045; c.off = i % 2 ? 5.4 : 4.2; });
      const pos = this.tramWorldPos(st.cream);
      this.player.pos = [pos[0], pos[1] + 1.5, pos[2]];
      st.mode = 'tram';
      this.shotCam = {
        pos: [pos[0] - 16, pos[1] + 7.6, pos[2] + 11],
        at: [pos[0] + 34, pos[1] + 1.2, pos[2] - 6],
        fov: 0.98,
      };
      this.shotHeading = Math.PI / 2;
    } else if (name === 'npc') {
      // Task-complete with Mira in the relit district: dialogue, windows
      // waking, Bramm's toll-tram silhouette on the bridge above.
      st.ringRot = [2.2, Math.PI, -2.25, 1.9];
      st.taskIdx = 6; st.stepIdx = 0; st.tasksDone = 6;
      st.coal = 10; st.lanterns = 5; st.bellMinutes = 254; st.clockHour = 18.7;
      st.lit[5] = true; // Tollgate relit: 10/12
      this.npcSpots[3].angle = 0.16; // Mira at the west junction
      const a = Math.PI + 0.16;
      const miraP = polar(RINGS[1].radius + 5.2, a, RINGS[1].height);
      this.player.pos = [miraP[0] + 5.2, RINGS[1].height, miraP[2] + 4.6];
      this.player.yaw = Math.atan2(miraP[0] - this.player.pos[0], miraP[2] - this.player.pos[2]);
      this.player.pose = 'lantern';
      st.bramm.avenue = { angle: Math.PI, r: 44 };
      st.cream.angle = 2.4;
      const p = this.player.pos;
      this.shotCam = {
        pos: [p[0] - 10, p[1] + 4.4, p[2] + 7.5],
        at: [p[0] + 17, p[1] + 2.4, p[2] - 9],
        fov: 0.98,
      };
      this.shotHeading = Math.PI / 2;
      st.completeUntil = 99999;
      this.hud.completeBanner('The Lantern Street Wakes', 10, 6,
        ` · COAL ${st.coal} · BELL 04:14`);
      this.hud.dialogue('Mira the Lamplighter',
        'There — Tollgate windows waking gold. Bramm can toll an unlit street, but not this one. Two districts still dark.');
    }
    this.refreshHud();
  }
}
