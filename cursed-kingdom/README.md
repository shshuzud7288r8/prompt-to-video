# CURSED KINGDOM — Vertical Slice

A playable third-person **soulslike** slice built with Three.js: stamina-based
combat, dodge-roll i-frames, light/heavy attacks, lock-on, an Ashen Knight
encounter zone, a bonfire-style level-up, and the **Ash King** boss with two
phases, telegraphed attacks and an AoE slam.

The full design vision (7 regions, 30+ bosses, 25 quests, 4 endings) lives in
[`GDD.md`](./GDD.md).

## Run it

**Easiest — one file, no setup:** download
[`CursedKingdom.html`](./CursedKingdom.html) and double-click it. It is fully
self-contained (three.js + game inlined) and runs offline straight from
`file://` in any modern browser.

Rebuild it after changing `game.js` / `index.html`:

```bash
node cursed-kingdom/build-standalone.mjs
```

Or serve the folder (ES modules over `http://`):

```bash
# option 1
python3 -m http.server 8088
# option 2
npx serve cursed-kingdom
```

Then open `http://localhost:8088/cursed-kingdom/` (or the served folder) and
press **ENTER THE ASH KINGDOM**. Click the canvas to capture the mouse.

> `vendor/three.module.js` is a local copy of [three.js](https://threejs.org)
> (v0.170.0) — no internet or build step required.

## Controls

| Input | Action |
|-------|--------|
| WASD / arrows | Move |
| Mouse | Camera |
| Shift | Sprint (drains stamina) |
| Space | Dodge roll — i-frames, costs stamina |
| Left click | Light attack |
| Right click | Heavy attack (stagger, more damage) |
| Q | Toggle lock-on |
| F | Heal flask (3 charges, refilled at the flame) |
| E | Rest at the Tomb Flame (level up: STR / END / VIT) |

## Loop

Kill Ashen Knights → collect **Ashen Echoes** → spend them at the tomb flame
to level up → cross the fog gate and defeat the **Ash King**. Dying returns
you to the flame with your echoes kept (the full game uses classic
drop-on-death rules — see the GDD).

## Structure

- `index.html` — page, HUD, title / death / victory / level-up screens
- `game.js` — engine, world, combat, enemy + boss AI, WebAudio SFX & ambience
- `vendor/three.module.js` — three.js r170 (single-file build)
- `GDD.md` — the complete game design bible
