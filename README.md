# Sawdust: The Most Magnificent Show

A mobile-first circus building game, 1871-1919. React, TypeScript, Vite and
PixiJS. Pass 2 adds the live simulation, building placement and drawers.

Art rules and upload paths are in [ART_BIBLE.md](ART_BIBLE.md).

## Where things live

| Path              | Contents                                      |
| ----------------- | --------------------------------------------- |
| `src/data/`       | Campaigns, tiers, roustabouts, modes, asset manifest (JSON) |
| `src/renderer/`   | Four-layer diorama                            |
| `src/rigs/`       | Skeletal rig system                           |
| `src/engine/`     | The live simulation and player actions        |
| `src/ui/`         | HUD                                           |
| `public/assets/`  | Uploaded art                                  |
| `art/models/`     | 3D models for Blender to render               |
| `scripts/`        | Art processor and sprite bakers               |

## Commands

`npm run dev` to work locally, `npm run build` to check and build.

## Game numbers

Prices, wages, unlock levels and footprints are in `src/data/`. Progress is saved
in the browser on each device. Raise `VERSION` in `src/engine/save.ts` if the
saved shape changes.
