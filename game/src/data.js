// SPDX-License-Identifier: MIT
// data.js — the audited city of Vessal: every count the title claims lives here.
// 4 rings · 12 districts · 24 landmarks · 36 streets · 9 tasks · 3 trams ·
// 8 crank stations · 12 bell hours. Title, sheet, README and HUD read these.

export const COUNTS = {
  rings: 4, districts: 12, landmarks: 24, streets: 36,
  tasks: 9, trams: 3, crankStations: 8, bellHours: 12,
};

// Ring terraces, innermost first. radius = street centreline, height = terrace top.
export const RINGS = [
  { id: 0, name: 'Vault Ring',   radius: 36,  height: 15, width: 30, hue: '#e8b04b' },
  { id: 1, name: 'Market Ring',  radius: 80,  height: 10, width: 34, hue: '#e07f2e' },
  { id: 2, name: 'Lantern Ring', radius: 126, height: 5.5, width: 36, hue: '#3fae8a' },
  { id: 3, name: 'Harbour Ring', radius: 174, height: 1.5, width: 38, hue: '#4a7fb5' },
];

// 12 districts, 3 per ring. palette = wall colours, roof = roof colour.
// lit = festival lanterns burning at game start (9 lit, 3 dark).
export const DISTRICTS = [
  { name: 'Bellfounders', ring: 0, palette: ['#f2d5a0', '#e8b04b', '#d98e4a'], roof: '#8a4b2a', lit: true },
  { name: 'Vault Steps',  ring: 0, palette: ['#f6e3bb', '#ecc27e', '#dfa856'], roof: '#7a3f22', lit: true },
  { name: 'Choir Close',  ring: 0, palette: ['#f9ecc8', '#f0d194', '#e3b96a'], roof: '#94502c', lit: false },
  { name: 'Market',       ring: 1, palette: ['#f7e0b4', '#f0b978', '#e58e52', '#f9efdb', '#a8d8c8', '#f2b8c6'], roof: '#b5502e', lit: true },
  { name: 'Spice Rows',   ring: 1, palette: ['#f6c177', '#e88f4d', '#f9e2ae', '#d96f3f'], roof: '#9c4226', lit: true },
  { name: 'Tollgate',     ring: 1, palette: ['#d9d3c3', '#b8b2a0', '#8f8a7c'], roof: '#4c4a52', lit: false },
  { name: 'Lantern Row',  ring: 2, palette: ['#f9efdb', '#f2d5a0', '#e8c88a'], roof: '#2e7d6b', lit: true },
  { name: 'Dyers',        ring: 2, palette: ['#f2b8c6', '#a8d8c8', '#f6d186', '#b8c8e8'], roof: '#5a4a7a', lit: true },
  { name: 'Moth Yard',    ring: 2, palette: ['#9aa3b8', '#7c869c', '#6b7690'], roof: '#3c4258', lit: false },
  { name: 'Harbour',      ring: 3, palette: ['#f6e3bb', '#d9e4ec', '#f0c8a0'], roof: '#3a6b8a', lit: true },
  { name: 'Salt Steps',   ring: 3, palette: ['#fdf6e3', '#ece0c4', '#d8cba8'], roof: '#4a7fb5', lit: true },
  { name: 'Ferry End',    ring: 3, palette: ['#f2d5a0', '#c8d8b8', '#e8b8a0'], roof: '#6b8a4a', lit: true },
];

// 24 landmarks, 2 per district. kind picks the silhouette the world builder raises.
export const LANDMARKS = [
  { name: 'Festival Vault', district: 1, kind: 'vault' },
  { name: 'Clock-Spire', district: 1, kind: 'spire' },
  { name: 'Great Bell Arch', district: 0, kind: 'arch' },
  { name: 'Founder’s Furnace', district: 0, kind: 'furnace' },
  { name: 'Vault Stair', district: 3, kind: 'stair' },
  { name: 'Choir Loft', district: 2, kind: 'loft' },
  { name: 'Hush Chapel', district: 2, kind: 'chapel' },
  { name: 'Market Cross', district: 3, kind: 'cross' },
  { name: 'Saffron Exchange', district: 4, kind: 'exchange' },
  { name: 'Pepper Tower', district: 4, kind: 'tower' },
  { name: 'Tollgate Arch', district: 5, kind: 'arch' },
  { name: 'Bramm’s Toll House', district: 5, kind: 'tollhouse' },
  { name: 'First Lantern', district: 6, kind: 'lantern' },
  { name: 'Glassblowers’ Dome', district: 6, kind: 'dome' },
  { name: 'Indigo Vats', district: 7, kind: 'vats' },
  { name: 'Rainbow Drying Green', district: 7, kind: 'green' },
  { name: 'Moth Lighthouse', district: 8, kind: 'lighthouse' },
  { name: 'Paper Mill', district: 8, kind: 'mill' },
  { name: 'Harbour Crane', district: 9, kind: 'crane' },
  { name: 'Tide Bell', district: 9, kind: 'bell' },
  { name: 'Salt Pyramids', district: 10, kind: 'pyramids' },
  { name: 'Brine Chapel', district: 10, kind: 'chapel' },
  { name: 'Ferry Gantry', district: 11, kind: 'gantry' },
  { name: 'Last Lamp Post', district: 11, kind: 'lantern' },
];

// 36 streets, 3 named per district (the ring street, a lane, a stair).
export const STREETS = [
  'Bellfounders Row', 'Casting Lane', 'Furnace Stair',
  'Vault Steps', 'Pilgrim Lane', 'Offering Stair',
  'Choir Close', 'Hush Lane', 'Vesper Stair',
  'Market Ring Street', 'Lantern Lane', 'Crank Stair',
  'Spice Row', 'Saffron Lane', 'Pepper Stair',
  'Tollgate Street', 'Ledger Lane', 'Coin Stair',
  'Lantern Row', 'Wick Lane', 'Glass Stair',
  'Dyers Row', 'Indigo Lane', 'Vat Stair',
  'Moth Yard', 'Paper Lane', 'Wing Stair',
  'Harbour Row', 'Rope Lane', 'Tide Stair',
  'Salt Steps', 'Brine Lane', 'Crystal Stair',
  'Ferry End', 'Gantry Lane', 'Last Lamp Stair',
];

// 9 festival tasks, played start to finish. verb = the system each one proves.
export const TASKS = [
  { title: 'Wake the Harbour lamps', verb: 'walk', npc: 'Old Fenna',
    brief: 'Light the 3 harbour lamps with Old Fenna',
    done: 'The harbour answers, lamp by lamp.' },
  { title: 'Coal for the crank crews', verb: 'gather', npc: 'Pell the Coal-boy',
    brief: 'Gather 4 coal sacks from the Salt Steps',
    done: 'Four sacks, and the crank crews cheer.' },
  { title: 'First turning', verb: 'crank', npc: 'Crankmaster Ivo',
    brief: 'Crank the Lantern Ring 90° to align the bridge',
    done: 'The whole ring sighs round. Streets become other streets.' },
  { title: 'Hang the Market lanterns', verb: 'hang', npc: 'Mira the Lamplighter',
    brief: 'Crank the Market Ring, then hang 3 lanterns',
    done: 'Market windows wake gold, one by one.' },
  { title: 'Bribe or climb', verb: 'choose', npc: 'Gatekeeper Sorn',
    brief: 'Reach the Vault Ring: bribe Sorn 5 coal, or take the long stair',
    done: 'However you came, the Vault Ring lets you stand on it.' },
  { title: 'Escort the choir', verb: 'tram', npc: 'Cantor Wren',
    brief: 'Drive the cream tram across the aligned bridge with the choir',
    done: 'The choir sings the bridge into tune.' },
  { title: 'Relight Moth Yard', verb: 'hang', npc: 'Mira the Lamplighter',
    brief: 'Hang lanterns until Moth Yard burns again',
    done: 'Moths return to Moth Yard, delighted.' },
  { title: 'Outrun the toll-tram', verb: 'race', npc: 'Cantor Wren',
    brief: 'Beat Bramm’s toll-tram to the Tollgate Arch',
    done: 'Bramm tips his black hat. “Next alignment, Warden.”' },
  { title: 'Ring the Festival Bell', verb: 'bell', npc: 'Crankmaster Ivo',
    brief: 'All 12 districts lit: ring the bell at the Festival Vault',
    done: 'Twelve districts answer the bell with light.' },
];

// 3 trams. The cream one is yours to drive; the black-gold one is Bramm's.
export const TRAMS = [
  { name: 'Cream Festival Tram', body: '#f7ead0', trim: '#b5502e', roof: '#7a3f22', ring: 1, driveable: true },
  { name: 'Bramm’s Toll-Tram', body: '#26222e', trim: '#e8b04b', roof: '#17141f', ring: 1, driveable: false },
  { name: 'Teal Harbour Tram', body: '#2e7d6b', trim: '#f2d5a0', roof: '#1f5749', ring: 3, driveable: false },
];

// 8 crank stations, 2 per ring — the wheels that turn whole districts.
export const CRANK_STATIONS = [
  { ring: 0, angle: 0.4 }, { ring: 0, angle: 3.5 },
  { ring: 1, angle: 0.0 }, { ring: 1, angle: 3.1 },
  { ring: 2, angle: 1.2 }, { ring: 2, angle: 4.4 },
  { ring: 3, angle: 2.2 }, { ring: 3, angle: 5.3 },
];

export const NPCS = [
  { name: 'Mira the Lamplighter', coat: '#b5502e', hat: '#f2d5a0' },
  { name: 'Crankmaster Ivo', coat: '#4a5a7a', hat: '#26222e' },
  { name: 'Cantor Wren', coat: '#f7ead0', hat: '#e8b04b' },
  { name: 'Old Fenna', coat: '#2e7d6b', hat: '#f6e3bb' },
  { name: 'Pell the Coal-boy', coat: '#6b4a2a', hat: '#b5502e' },
  { name: 'Gatekeeper Sorn', coat: '#3c4258', hat: '#e8b04b' },
];

// Display scale: world units to the metres the markers claim.
export const METRES = 5.33;
export const TITLE = 'RINGWARDEN — turn the Market Ring 90° or Bramm’s toll-tram takes the Festival Vault first: ' +
  '4 turning rings, 12 named districts, 24 landmarks, 36 streets, 9 festival tasks, 3 trams';
