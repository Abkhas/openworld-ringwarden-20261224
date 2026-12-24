// SPDX-License-Identifier: MIT
// hud.js — compass strip, circular brass minimap (district arcs turn in exact
// sync with the world), quest tracker, giant bell counter, in-world distance
// markers, the priced fork signpost, and the full brass ring-map screen.

import { RINGS, DISTRICTS, LANDMARKS, COUNTS } from './data.js';
import { districtCentre } from './world.js';

const $ = (id) => document.getElementById(id);
const DISTRICT_COLOURS = ['#e8b04b', '#f0c86a', '#f6d98a', '#e07f2e', '#d96f3f', '#8f8a7c',
  '#3fae8a', '#b57ab5', '#6b7690', '#4a7fb5', '#d9c8a4', '#7ab648'];

export class Hud {
  constructor() {
    this.questKicker = $('quest-kicker'); this.questTitle = $('quest-title');
    this.questSub = $('quest-sub'); this.questDots = $('quest-dots');
    this.questLit = $('quest-lit'); this.counter = $('counter');
    this.bellclock = $('bellclock'); this.coalN = $('coal-n');
    this.lantN = $('lant-n'); this.modeLine = $('mode-line');
    this.stamina = $('stamina-fill'); this.prompt = $('prompt');
    this.toastEl = $('toast'); this.markersEl = $('markers');
    this.compass = $('compass').getContext('2d');
    this.minimap = $('minimap').getContext('2d');
    this.markerPool = new Map();
    this.toastUntil = 0;
  }
  setQuest(taskIdx, task, litCount, doneCount) {
    this.questKicker.textContent = `TASK ${Math.min(taskIdx + 1, COUNTS.tasks)}/${COUNTS.tasks}`;
    this.questTitle.textContent = task ? task.title : 'The festival is lit';
    this.questSub.textContent = task ? `▸ ${task.brief}` : '▸ Every district answers the bell';
    this.questDots.textContent = '●'.repeat(doneCount) + '○'.repeat(COUNTS.tasks - doneCount);
    this.questLit.textContent = `Districts lit ${litCount}/${COUNTS.districts} · 24 landmarks`;
  }
  setCounter(minutesLeft, darkCount) {
    const h = Math.floor(minutesLeft / 60), m = Math.floor(minutesLeft % 60);
    this.counter.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} TO THE FESTIVAL BELL — ${darkCount} DISTRICT${darkCount === 1 ? '' : 'S'} DARK`;
  }
  setClock(hourFloat, place) {
    const h = Math.floor(hourFloat), m = Math.floor((hourFloat - h) * 60);
    const phase = hourFloat < 17.2 ? 'Afternoon' : hourFloat < 18.6 ? 'Golden hour' : hourFloat < 19.6 ? 'Dusk' : 'Festival night';
    this.bellclock.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} · ${phase} — ${place}`;
  }
  setResources(coal, lanterns, mode, stamina) {
    this.coalN.textContent = coal; this.lantN.textContent = lanterns;
    this.modeLine.textContent = mode;
    this.stamina.style.width = `${Math.round(stamina * 100)}%`;
  }
  showPrompt(html) {
    if (html) { this.prompt.innerHTML = html; this.prompt.style.display = 'block'; }
    else this.prompt.style.display = 'none';
  }
  toast(text, now, seconds = 3.2) {
    this.toastEl.textContent = text;
    this.toastEl.style.display = 'block';
    this.toastUntil = now + seconds;
  }
  tickToast(now) { if (now > this.toastUntil) this.toastEl.style.display = 'none'; }
  dialogue(name, text) {
    $('dlg-name').textContent = name;
    $('dlg-text').textContent = text;
    $('dialogue').classList.remove('hidden');
  }
  hideDialogue() { $('dialogue').classList.add('hidden'); }
  completeBanner(title, lit, tasksDone, extra = '') {
    $('complete-title').textContent = title;
    $('complete-tally').textContent =
      `DISTRICTS ${lit}/${COUNTS.districts} · TASKS ${tasksDone}/${COUNTS.tasks}${extra}`;
    $('complete-banner').classList.remove('hidden');
  }
  hideComplete() { $('complete-banner').classList.add('hidden'); }

  // In-world markers: [{id, x, y, html, kind}] in CSS pixels (already projected).
  setMarkers(list) {
    const seen = new Set();
    for (const mk of list) {
      seen.add(mk.id);
      let el = this.markerPool.get(mk.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'marker';
        el.innerHTML = '<span class="pill"></span><div class="diamond"></div>';
        this.markersEl.appendChild(el);
        this.markerPool.set(mk.id, el);
      }
      el.className = `marker ${mk.kind ?? ''}`;
      el.style.left = `${mk.x}px`; el.style.top = `${mk.y}px`;
      el.style.opacity = mk.opacity ?? 1;
      const pill = el.querySelector('.pill');
      if (pill.innerHTML !== mk.html) pill.innerHTML = mk.html;
    }
    for (const [id, el] of this.markerPool) {
      if (!seen.has(id)) { el.remove(); this.markerPool.delete(id); }
    }
  }
  setSignpost(pos) {
    let el = document.getElementById('signpost');
    if (!pos) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'signpost';
      el.innerHTML = `
        <div class="board hot"><h4>CRANK 90° · 2 coal · 40s</h4><p>Turn the Market Ring — bridge aligns, Bramm rides too</p></div>
        <div class="board"><h4>LONG STAIR · free · 3 min</h4><p>Climb Crank Stair — slow, and the bell does not wait</p></div>
        <div class="board"><h4>BRIBE GATEKEEPER · 5 coal</h4><p>Sorn looks away. The tollgate opens now</p></div>`;
      this.markersEl.appendChild(el);
    }
    el.style.left = `${pos.x}px`; el.style.top = `${pos.y}px`;
    el.style.opacity = pos.opacity ?? 1;
    const scale = pos.scale ?? 1;
    el.style.transform = `translate(-50%,-50%) rotate(-1.2deg) scale(${scale})`;
  }

  drawCompass(heading, objectiveBearing) {
    const g = this.compass, W = 360, H = 32;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(22,19,38,0.78)';
    g.beginPath(); g.roundRect(0, 0, W, H, 8); g.fill();
    g.strokeStyle = 'rgba(255,214,140,0.5)'; g.stroke();
    const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let deg = -90; deg <= 90; deg += 7.5) {
      const world = heading + deg * Math.PI / 180;
      const x = W / 2 + deg * 1.85;
      const card = Math.round(((world * 180 / Math.PI) % 360 + 360) % 360 / 45);
      const nearCard = Math.abs(((world * 180 / Math.PI) % 45 + 45) % 45) < 4 || Math.abs(((world * 180 / Math.PI) % 45 + 45) % 45 - 45) < 4;
      if (nearCard) {
        g.fillStyle = card % 2 === 0 ? '#ffd76e' : '#ffe9bd';
        g.font = card % 2 === 0 ? 'bold 16px Georgia' : '13px Georgia';
        g.fillText(names[card % 8], x, H / 2);
      } else {
        g.fillStyle = 'rgba(255,233,189,0.55)';
        g.fillRect(x - 0.75, H / 2 - 4, 1.5, 8);
      }
    }
    if (objectiveBearing !== null) {
      let rel = objectiveBearing - heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      const x = W / 2 + Math.max(-92, Math.min(92, rel * 180 / Math.PI)) * 1.85;
      g.fillStyle = '#7fe3c0';
      g.beginPath();
      g.moveTo(x, 5); g.lineTo(x + 6, 13); g.lineTo(x, 21); g.lineTo(x - 6, 13);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#ffb84d';
    g.beginPath(); g.moveTo(W / 2 - 6, 0); g.lineTo(W / 2 + 6, 0); g.lineTo(W / 2, 9); g.closePath(); g.fill();
  }

  drawMinimap(state) {
    const g = this.minimap, S = 142, c = S / 2;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(c, c, c - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#24304f'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#2e7d8a';
    g.beginPath(); g.arc(c, c, c - 2, 0, Math.PI * 2); g.fill();
    const scale = (c - 10) / 196;
    DISTRICTS.forEach((d, di) => {
      const ring = RINGS[d.ring];
      const a0 = districtCentre(d) - Math.PI / 3 + state.ringRot[d.ring];
      const a1 = districtCentre(d) + Math.PI / 3 + state.ringRot[d.ring];
      g.strokeStyle = state.lit[di] ? DISTRICT_COLOURS[di] : '#46506e';
      g.lineWidth = ring.width * scale * 0.92;
      g.beginPath();
      g.arc(c, c, ring.radius * scale, a0, a1);
      g.stroke();
    });
    // bridges + vault
    g.strokeStyle = 'rgba(255,233,189,0.75)'; g.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 14, c + Math.sin(a) * 14);
      g.lineTo(c + Math.cos(a) * 196 * scale, c + Math.sin(a) * 196 * scale);
      g.stroke();
    }
    g.fillStyle = '#ffd76e';
    g.beginPath(); g.arc(c, c, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7a4b16'; g.font = 'bold 9px Georgia'; g.textAlign = 'center';
    g.fillText('✦', c, c + 3);
    const dot = (p, col, r) => {
      g.fillStyle = col;
      g.beginPath(); g.arc(c + p[0] * scale, c + p[2] * scale, r, 0, Math.PI * 2); g.fill();
    };
    if (state.objective) {
      const p = state.objective;
      g.save();
      g.translate(c + p[0] * scale, c + p[2] * scale); g.rotate(Math.PI / 4);
      g.fillStyle = '#7fe3c0'; g.fillRect(-4, -4, 8, 8); g.restore();
    }
    dot(state.brammPos, '#ff6a3a', 4.6);
    g.strokeStyle = '#fff3d9'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(c + state.brammPos[0] * scale, c + state.brammPos[2] * scale, 4.6, 0, Math.PI * 2); g.stroke();
    // player arrow
    g.save();
    g.translate(c + state.playerPos[0] * scale, c + state.playerPos[2] * scale);
    g.rotate(Math.PI - state.heading);
    g.fillStyle = '#fff7e6';
    g.beginPath(); g.moveTo(0, -7); g.lineTo(4.6, 5); g.lineTo(0, 2.4); g.lineTo(-4.6, 5); g.closePath(); g.fill();
    g.strokeStyle = '#b5502e'; g.lineWidth = 1.2; g.stroke();
    g.restore();
    g.restore();
    g.strokeStyle = '#c9962e'; g.lineWidth = 3.4;
    g.beginPath(); g.arc(c, c, c - 3, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffd76e'; g.font = 'bold 13px Georgia'; g.textAlign = 'center';
    g.fillText('N', c, 15);
  }

  // Full brass ring-map: the M screen and screenshot 2.
  drawMapScreen(state) {
    const canvas = document.getElementById('mapscreen');
    const g = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const grad = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 620);
    grad.addColorStop(0, '#3a4470'); grad.addColorStop(0.65, '#2b3358'); grad.addColorStop(1, '#1d2342');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    const cx = 430, cy = H / 2 + 8, scale = 272 / 196;
    // water + shore
    g.fillStyle = '#2e6b7a';
    g.beginPath(); g.arc(cx, cy, 196 * scale + 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c9a876';
    g.beginPath(); g.arc(cx, cy, 196 * scale + 4, 0, Math.PI * 2); g.fill();
    DISTRICTS.forEach((d, di) => {
      const ring = RINGS[d.ring];
      const a0 = districtCentre(d) - Math.PI / 3 + 0.03 + state.ringRot[d.ring];
      const a1 = districtCentre(d) + Math.PI / 3 - 0.03 + state.ringRot[d.ring];
      g.strokeStyle = state.lit[di] ? DISTRICT_COLOURS[di] : '#4a5478';
      g.lineWidth = ring.width * scale * 0.94;
      g.beginPath(); g.arc(cx, cy, ring.radius * scale, a0, a1); g.stroke();
      if (!state.lit[di]) {
        g.strokeStyle = 'rgba(140,170,255,0.5)'; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, ring.radius * scale, a0, a1); g.stroke();
      }
    });
    // avenues + bridges
    g.strokeStyle = '#e8dcc0'; g.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      g.lineTo(cx + Math.cos(a) * 196 * scale, cy + Math.sin(a) * 196 * scale);
      g.stroke();
    }
    // route ribbon: harbour -> market -> vault
    g.strokeStyle = '#ffd76e'; g.lineWidth = 4; g.setLineDash([11, 7]);
    g.beginPath();
    g.arc(cx, cy, RINGS[3].radius * scale, Math.PI * 0.72, Math.PI * 1.0);
    g.lineTo(cx - RINGS[1].radius * scale, cy);
    g.arc(cx, cy, RINGS[1].radius * scale, Math.PI, Math.PI * 1.32);
    g.lineTo(cx - 20, cy - 26);
    g.stroke(); g.setLineDash([]);
    // landmarks
    g.font = '11px Georgia'; g.textAlign = 'left';
    for (const lm of state.landmarkWorld) {
      const x = cx + lm.pos[0] * scale, y = cy + lm.pos[2] * scale;
      g.fillStyle = '#fff3d9';
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-3, -3, 6, 6); g.restore();
    }
    // district names
    g.textAlign = 'center';
    DISTRICTS.forEach((d, di) => {
      const ring = RINGS[d.ring];
      const a = districtCentre(d) + state.ringRot[d.ring];
      const r = ring.radius * scale;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      g.font = 'bold 17px Georgia';
      g.fillStyle = 'rgba(20,17,34,0.72)';
      const w = g.measureText(d.name).width + 12;
      g.beginPath(); g.roundRect(x - w / 2, y - 11, w, 21, 6); g.fill();
      g.fillStyle = state.lit[di] ? '#fff3d9' : '#aebfe8';
      g.fillText(d.name, x, y + 4.5);
    });
    // vault heart
    g.fillStyle = '#ffd76e';
    g.beginPath(); g.arc(cx, cy, 17, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7a4b16'; g.font = 'bold 17px Georgia';
    g.fillText('✦', cx, cy + 6);
    // player + Bramm
    const dot = (p, col, r, ringCol) => {
      g.fillStyle = col;
      g.beginPath(); g.arc(cx + p[0] * scale, cy + p[2] * scale, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = ringCol; g.lineWidth = 2.2; g.stroke();
    };
    dot(state.brammPos, '#26222e', 8, '#ffb84d');
    dot(state.playerPos, '#fff7e6', 8, '#b5502e');
    // side panel
    const px = 752;
    g.fillStyle = 'rgba(22,19,38,0.9)';
    g.beginPath(); g.roundRect(px - 18, 26, 258, H - 52, 14); g.fill();
    g.strokeStyle = '#c9962e'; g.lineWidth = 2; g.stroke();
    g.textAlign = 'left';
    g.fillStyle = '#ffd76e'; g.font = 'bold 30px Georgia';
    g.fillText('VESSAL', px, 68);
    g.fillStyle = '#ffe9bd'; g.font = '16px Georgia';
    g.fillText('The ring-city · festival watch', px, 93);
    g.fillStyle = '#bfe8d8'; g.font = 'bold 19px Georgia';
    g.fillText(`DISTRICTS LIT ${state.litCount}/${COUNTS.districts}`, px, 130);
    g.fillText(`TASKS ${state.tasksDone}/${COUNTS.tasks} · COAL ${state.coal}`, px, 157);
    g.fillStyle = '#ffe9bd'; g.font = '16px Georgia';
    const lines = [
      `${COUNTS.rings} turning rings · ${COUNTS.districts} districts`,
      `${COUNTS.landmarks} landmarks · ${COUNTS.streets} streets`,
      `${COUNTS.trams} trams · ${COUNTS.crankStations} crank stations`,
      `${COUNTS.bellHours} bell hours`,
    ];
    lines.forEach((t, i) => g.fillText(t, px, 190 + i * 26));
    // Priced route planner: the three ways to the Vault, priced on the map.
    let ly = 316;
    g.fillStyle = '#ffb84d'; g.font = 'bold 16px Georgia';
    g.fillText('ROUTE TO THE VAULT', px, ly); ly += 12;
    const routes = [
      ['CRANK 90°', '2 coal · 40s', true],
      ['LONG STAIR', 'free · 3 min', false],
      ['BRIBE SORN', '5 coal · now', false],
    ];
    for (const [name, price, hot] of routes) {
      g.fillStyle = hot ? 'rgba(138,90,44,0.95)' : 'rgba(52,44,74,0.95)';
      g.beginPath(); g.roundRect(px - 6, ly, 232, 44, 8); g.fill();
      g.strokeStyle = hot ? '#ffd76e' : 'rgba(255,214,140,0.45)'; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = '#ffd76e'; g.font = 'bold 17px Georgia';
      g.fillText(name, px + 6, ly + 20);
      g.fillStyle = '#fff3d9'; g.font = 'bold 15px Georgia';
      g.fillText(price, px + 6, ly + 38);
      ly += 52;
    }
    // legend, compact
    ly += 8;
    const legend = [
      ['#e8b04b', 'Lit district'], ['#4a5478', 'Dark — relight it'],
      ['#fff7e6', 'You'], ['#26222e', 'Bramm’s toll-tram'],
    ];
    g.font = '15px Georgia';
    for (const [col, label] of legend) {
      g.fillStyle = col;
      g.beginPath(); g.arc(px + 8, ly - 5, 7, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,233,189,0.6)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#ffe9bd'; g.fillText(label, px + 26, ly);
      ly += 25;
    }
    g.fillStyle = '#c9b896'; g.font = '13.5px Georgia';
    g.fillText('M — close map · map turns with the city', px, H - 44);
    // title strip
    g.textAlign = 'left';
    g.fillStyle = 'rgba(22,19,38,0.88)';
    g.beginPath(); g.roundRect(24, 22, 430, 58, 12); g.fill();
    g.strokeStyle = 'rgba(255,214,140,0.55)'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#ffd76e'; g.font = 'bold 27px Georgia';
    g.fillText('RING-MAP OF VESSAL', 44, 50);
    g.fillStyle = '#ffe9bd'; g.font = '15.5px Georgia';
    g.fillText('12 districts · 24 landmarks · route to the Festival Vault', 44, 71);
  }
}
