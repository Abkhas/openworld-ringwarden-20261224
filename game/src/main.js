// SPDX-License-Identifier: MIT
// main.js — boots RINGWARDEN, runs the frame loop, and honours ?shot=cover|
// map|tram|npc for the maker's screenshots (posed real gameplay states).

import { Renderer } from './engine.js';
import { Game } from './game.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const canvas = document.getElementById('gl');
const renderer = new Renderer(canvas);
const game = new Game(renderer, shot);

if (!shot) document.getElementById('title-screen').classList.remove('hidden');
if (shot) {
  document.documentElement.style.cssText = 'width:1024px;height:640px;position:relative;overflow:hidden';
  document.body.style.cssText = 'width:1024px;height:640px;position:relative;overflow:hidden';
}

let last = performance.now();
let frames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.render();
  frames++;
  if (shot && frames >= 3) { document.title = 'SHOT-READY ' + innerWidth + 'x' + innerHeight; return; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', () => renderer.resize());
