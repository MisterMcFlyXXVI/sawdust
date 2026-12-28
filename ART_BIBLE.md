# Sawdust: The Most Magnificent Show
## Art Bible

## Setting

The Golden Age of the American Circus, **1871-1919**. Four European campaigns
(France, Germany, Russia, Italy) and a six-stop World Tour: Argentina, Brazil,
South Africa, Egypt, India, Japan.

## Art style: "Grounded Lithograph"

- Strobridge-style Victorian circus poster ink linework.
- Cross-hatched Prussian blue shadows.
- Realistic wooden wagon and canvas proportions.
- A subtle warm newsprint paper grain over everything, 5-8% opacity (game uses 6%).

## Core American palette

| Name                      | Hex       |
| ------------------------- | --------- |
| Cream Canvas              | `#F0E4CC` |
| Aged Newsprint / Grain    | `#E6D5B8` |
| Vermilion / Crimson       | `#9E2B25` |
| Peacock / Prussian Teal   | `#1F5C66` |
| Marigold / Antique Gold   | `#D49A2A` |
| Oiled Walnut Wood         | `#4A3222` |
| Prussian Blue Shadow      | `#1B2838` |
| Charcoal Ink Black        | `#1E1A18` |
| Kerosene Amber Glow       | `#FFB347` |
| Carbon-Arc Searchlight    | `#FFF4D6` |

## Regional palette swaps (first draft)

Each swaps the four leading colours. Ink, shadow and light colours stay the same.
The values the game reads are in `src/data/campaigns/`.

| Campaign   | Swaps                                              | Mood                           |
| ---------- | -------------------------------------------------- | ------------------------------ |
| France     | `#27406B` `#A8323E` `#E8DCC0` `#C79A3B`            | Ultramarine and rose poster    |
| Germany    | `#2F4A38` `#7A2E22` `#E3D3B0` `#B8862E`            | Forest green and oxblood       |
| Russia     | `#8C1F1F` `#23395B` `#EADFC8` `#C8952D`            | Deep red, midnight blue, gilt  |
| Italy      | `#3E6B4A` `#B4472E` `#EFE2C4` `#D08C2F`            | Olive and terracotta           |
| World Tour | `#1F5C66` `#D49A2A` `#A04A2A` `#F0E4CC`            | Travel-poster teal and saffron |

## Lighting

- **Tiers 1-4:** flickering kerosene oil lamps and calcium-flare torches.
- **Tiers 5-8:** carbon-arc searchlights and Edison string bulbs.
- **Ramp:** Day, then Crimson Dusk, then Midnight Prussian Show.
- **Burning Canvas Fire:** fast amber-to-crimson flicker with rising embers
  (the Tier 8 prologue).

The Pass 1 diorama is a preview: it shows kerosene lamps and arc beams together.

## Typography

- Display headers: **Rye** (Victorian woodblock).
- Reading text: **Lora** (broadsheet serif).

Both are bundled with the game.

## Strict bans

- No pure black (`#000000`) and no pure white (`#FFFFFF`).
- No emojis.
- No raw HTML default borders.
- No flat rectangles, circles or system sans-serif fonts as final visuals.

The built-in tent, wagon and lamp posts are stand-ins until real art arrives.

---

## Delivering art

Upload from the iPhone to the folders below. **PNG, JPG and JPEG all work**, in
any letter case. For anything that is not a texture, use a flat **magenta
`#FF00FF`** background (or a transparent PNG). The build removes the magenta and
trims the empty space. A PNG wins over a JPEG of the same name.

### Your uploads are never overwritten

| Folder | Who writes it |
| ------ | ------------- |
| `public/assets/sprites/`, `textures/`, `banners/`, `rigs/` | You only |
| `public/assets/sprites/baked/` | The sprite bakers |
| `public/assets/generated/` | The build (not stored in GitHub) |

Your upload always wins over a baked render of the same name.

### Pictures

| Upload as (extension may differ)         | Used for |
| ---------------------------------------- | -------- |
| `public/assets/sprites/big_top.png`      | Big top |
| `public/assets/sprites/wagon.png`        | Show wagon |
| `public/assets/sprites/booth_ticket.png` | Ticket booth |
| `public/assets/sprites/lamp_post.png`    | Lamp post |
| `public/assets/sprites/medicine_stage.png` | Medicine stage |
| `public/assets/banners/main_banner.png`  | Midway banner |
| `public/assets/sprites/sideshow_tent.png` | Sideshow tent |
| `public/assets/sprites/rail_car.png`     | Rail car |
| `public/assets/sprites/concert_tent.png` | Concert tent |
| `public/assets/sprites/menagerie.png`    | Menagerie tent |
| `public/assets/textures/ground_dirt_tile.png` | Ground |
| `public/assets/textures/paper_grain.png` | Paper grain |

Draw buildings in isometric view. The list the build reads is
`src/data/assets.json`; sizes and footprints are in `src/data/structures.json`.

### Characters: one sheet per role

Upload `sheet.png` to `public/assets/rigs/<role>/`, where the role is
`ringmaster`, `sweeper`, `rigger`, `canvas_crew` or `bouncer`.

An exploded flat-lay on magenta, **3 columns by 2 rows**, parts not touching and
each inside its own cell. The character stands in 3/4 view **facing right**.

| Cell | Top row | Cell | Bottom row |
| ---- | ------- | ---- | ---------- |
| 1 | head | 4 | **near arm** (shoulder cut on its right) |
| 2 | torso (near armhole on its left) | 5 | near leg |
| 3 | **far arm** (shoulder cut on its left; a tool goes here) | 6 | far leg |

The build cuts the sheet into layers, drawn back to front: far arm, far leg,
near leg, torso, head, near arm. It stands the figure on y = 480. A role with no
art shows a silhouette.

### Tuning joints: `src/rigs/manifests.json`

One entry per role. All characters stand the same neck-to-ground height times
`roleScale`; hats and hair add on top.

| Field | Meaning |
| ----- | ------- |
| `anchorX`, `anchorY` | Joint inside the trimmed part, 0 to 1 from its top left |
| `offsetX`, `offsetY` | Nudge from the parent joint, in torso widths and heights. On a leg, `offsetY` lifts or lowers the foot |
| `zIndex` | Draw order, higher is nearer |
| `partScale` | Size trim for one part |
| `torso.joints` | Where the neck, shoulders and hips are on the torso |
| `torso.front`, `torso.coatZIndex` | Tailcoats: the `front` outline is drawn again at `coatZIndex`, over the legs |
| `keep` | Outline (0 to 1 points) that trims a part, such as a collar on a head |
| `patch` | Paints over a drawn armhole |
| `flip` | Mirrors a part that was drawn facing left |
| `tuck` | Stops the near arm poking up above the shoulder |

To check the result, open **Show**, then **Rig Check**. A new sheet with a very
different pose may need its anchors adjusted. The `bouncer` and
`canvas_crew` entries are untested starting values until they have art.

Movements (`idle`, `walk`, `work`) are in each folder's `rig.json`.

### Spritesheets and 3D models

A looping spritesheet is an image plus a `.json` of the same name:

```json
{ "frameWidth": 512, "frameHeight": 512, "frames": 12, "columns": 4, "fps": 12 }
```

Or upload `.glb` or `.blend` files to `art/models/` and GitHub renders the loop
into `public/assets/sprites/baked/`.

## Rebrand wardrobe

`scripts/disguise.mjs` builds the Ringmaster's costumes from the sliced layers at
build time: re-dyed coats, the bouncer's bowler, the sweeper's flat cap and an
inked domino mask. Outlines and placements are in `src/rigs/disguises.json`.
Uploads are only read.

## Weather and town rules

Each campaign weather entry names a `condition` from `src/data/modifiers.json`
(movement, rigging, lamp oil, favoured drink, what falls from the sky). Town
rules (blue laws, animal bans, rival bills) are under `rules` in each campaign.

## Show train

`src/engine/consist.ts` couples the train from the tier, the lot and the crew;
Sandbox couples one of every car. Cars are side views facing right on #FF00FF,
in `public/assets/sprites/`: `locomotive`, `tender`, `flatcar`, `coach`,
`canvas_car`, `menagerie_giraffe_car`, `menagerie_lion_car`, `clown_car`,
`clown_car_alt`. A missing one is drawn as a silhouette.

Each car has two numbers in `src/data/assets.json`, in pixels of a 1512-high
upload: `rail`, the last row of the wheels (anything below is cut off), and
`coupler`, the coupler's height above it, which sets the car's size. The art must
end in couplers at both sides so neighbours meet. Re-measure after replacing a
file with a differently framed one. Deck, lamp and window positions and the sway
of each car are in `src/data/train.json`.

## Regional ground and rail maps

Optional, no code change needed. Ground tiles go in `public/assets/textures/`:
`ground_dirt_tile`, `ground_mud_tile`, `ground_snow_tile`, `ground_cobble_tile`.
Add a country (`ground_cobble_tile_france`) or a stop id
(`ground_dirt_tile_egypt`) for a variant; the most particular one wins. Tiles
are square, seen from above, with no magenta. Without one the ground is painted
in code (mud borrows the dirt tile, darkened).

Rail maps go in `public/assets/banners/` as `map_rail_america`, `map_rail_france`,
`map_rail_germany`, `map_rail_russia`, `map_rail_italy`, `map_rail_world_tour`:
a tall parchment with no lettering, since towns and track are drawn over it.
Stops, ordinances, tastes and ribbons are in `src/data/campaigns/`; ribbon rules
in `src/data/ribbons.json` and `src/engine/tour.ts`; trophies in
`src/data/trophies.json`.

## Headline performers

Optional 3x2 sheets, same layout and magenta background as the crew sheets:

`public/assets/rigs/{acrobat,strongman,fire_juggler,clown,animal_trainer}/sheet.{png,jpg,jpeg}`

Until a sheet is uploaded the role wears a hatched stand-in. Joints start from
a general manifest in `src/rigs/manifests.json` and want tuning per sheet.

## Sound

All sound is worked out in code (`src/audio/samples.ts`); there are no audio
files. The calliope waltz is original. Blue laws silence it on Sundays.

