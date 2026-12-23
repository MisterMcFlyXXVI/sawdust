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

All art must be a **real PNG**, with a transparent background unless it is a
texture. Names are lowercase and must match exactly. Save from the iPhone
**Files** app, because Photos can convert images.

### Single pictures and banners

| Upload to                                  | Replaces          |
| ------------------------------------------ | ----------------- |
| `public/assets/sprites/big_top.png`        | Stand-in tent     |
| `public/assets/sprites/wagon.png`          | Stand-in wagon    |
| `public/assets/sprites/lamp_post.png`      | Lamp posts        |
| `public/assets/sprites/ticket_booth.png`   | (new, left side)  |
| `public/assets/banners/main_banner.png`    | (new, sways)      |
| `public/assets/textures/ground_dirt.png`   | Ground (tiles)    |
| `public/assets/textures/paper_grain.png`   | Paper grain (tiles) |

Trim empty space around a picture: its bottom edge is where it touches the
ground. Size, position, sway and shadow are set in `src/data/assets.json`.

### Spritesheets

A looping sheet is a PNG plus a `.json` with the same name, read left to right,
top to bottom:

```json
{ "frameWidth": 512, "frameHeight": 512, "frames": 12, "columns": 4, "fps": 12 }
```

### 3D models (Blender bakes them for you)

Upload `.glb` or `.blend` files to `art/models/`. GitHub renders a 12-frame
isometric loop into `public/assets/sprites/<name>.png`. So `big_top.glb` fills
the tent slot. A `.glb` should be self-contained. A model with no animation gets
a gentle sway.

### Skeletal rigs (roustabouts)

Upload six layers into `public/assets/rigs/<role>/`, where the role is
`sweeper`, `rigger`, `canvas_crew` or `bouncer`. A character appears once all
six are present.

- Every layer is exactly **512 x 512**, drawn where it sits on the whole figure.
- The character faces **right**. Feet rest at y = 480, centred on x = 256.

| File (back to front) | Joint (x, y) |
| -------------------- | ------------ |
| `arm_back.png`       | 236, 250     |
| `leg_back.png`       | 236, 370     |
| `leg_front.png`      | 284, 370     |
| `torso.png`          | 256, 370     |
| `head.png`           | 260, 224     |
| `arm_front.png`      | 280, 250     |

Joints and movement are set in each folder's `rig.json`.
