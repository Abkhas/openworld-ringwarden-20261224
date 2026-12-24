# RINGWARDEN — turn the Market Ring 90° or Bramm's toll-tram takes the Festival Vault first: 4 turning rings, 12 named districts, 24 landmarks, 36 streets, 9 festival tasks, 3 trams

[![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![make.fun rank](https://make.fun/badge/best-open-world-game-20261224-0000/Abkhas/openworld-ringwarden-20261224/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![make.fun reward](https://make.fun/badge/best-open-world-game-20261224-0000/Abkhas/openworld-ringwarden-20261224/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

**RINGWARDEN** is a true third-person 3D open-world game set in Vessal, a
ring-city of **4 turning rings** seen from inside. You are the Ringwarden:
walk the curved ring streets, crank whole districts **90°** around at
**8 crank stations**, drive the cream festival tram across bridges you
align, ride the crank-lifts between rings, and relight all **12 named
districts** before the Festival Bell — and before Bramm's black-gold
toll-tram, which rides every alignment you open, reaches the Festival Vault
first.

## The city, audited

- **4 turning rings** — Vault, Market, Lantern, Harbour; each rotates as one
  terraced district band, buildings and tram lines swinging past.
- **12 named districts** — Bellfounders, Vault Steps, Choir Close, Market,
  Spice Rows, Tollgate, Lantern Row, Dyers, Moth Yard, Harbour, Salt Steps,
  Ferry End. 9 start lit; 3 are dark and must be relit.
- **24 landmarks** — Festival Vault, Clock-Spire, Great Bell Arch, Saffron
  Exchange, Moth Lighthouse, Harbour Crane and 18 more, each with its own
  silhouette and live distance marker.
- **36 streets** — three named streets per district.
- **9 festival tasks** — wake the harbour lamps, gather coal, first turning,
  hang the Market lanterns, bribe-or-climb, escort the choir by tram,
  relight Moth Yard, outrun the toll-tram, ring the Festival Bell.
- **3 trams** — the cream festival tram you drive, Bramm's toll-tram, and the
  teal harbour tram. **12 bell hours** on the festival clock.

## The decision

At the Market junction fork signpost, every route is priced:
**CRANK 90° · 2 coal · 40s** (the bridge aligns, but Bramm rides it too) |
**LONG STAIR · free · 3 min** (slow, and the bell does not wait) |
**BRIBE GATEKEEPER · 5 coal** (Sorn looks away, the tollgate opens now).
Cranking permanently rearranges the city — streets become other streets —
and every alignment also advances Bramm. Mutation, loss and a priced
decision, inside a world you cross on foot and by tram.

## How to play

Open `game/index.html` in a desktop browser (static files, no network).
**WASD** move · mouse drag look · **Shift** sprint · **E** crank / talk /
drive / ride · **M** brass ring-map · **H** help · **R** restart after the
bell. Complete the 9 tasks and light all 12 districts before the counter
reaches zero — or before Bramm's progress fills. Original WebAudio bells,
crank creaks and tram bells; no audio files.

## Structure

One-job source files under `game/src/`: `data.js` (the audited city counts),
`engine.js` (original WebGL renderer), `world.js` (ring-city builder),
`actors.js` (warden, townsfolk, trams, crank wheels, lifts, pigeons),
`hud.js` (compass, minimap, markers, ring-map), `audio.js` (WebAudio),
`game.js` (tasks, economy, Bramm, win/lose), `main.js` (boot + screenshots).

MIT licensed. Built for the make.fun open-world bounty.
