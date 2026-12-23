# Sawdust Art Bible

The **file rules** are required: the baker rejects art that breaks the size, PNG
or transparency rules. The **look** section is a starting suggestion to change.

## File rules (required)

- Real PNG with a transparent background. No JPEG or HEIC.
- Every part is exactly **512 x 512**, even a small one like an arm.
- Draw each part where it sits on the finished character. Stacking all the layers
  must show the whole character, standing.
- File names are lowercase with underscores, matching `rig.json` exactly.
- The character **faces right**. The game mirrors it for walking left.
- Feet touch the line at **y = 480** (32 px above the bottom edge), centred on x = 256.

## Parts for `public/assets/rigs/hero/`

Listed from back to front. A pivot is the joint the part rotates around, in
pixels from the top-left corner.

| File            | Pivot (x, y) | What it is       |
| --------------- | ------------ | ---------------- |
| `arm_back.png`  | 236, 250     | Far arm          |
| `leg_back.png`  | 236, 370     | Far leg          |
| `leg_front.png` | 284, 370     | Near leg         |
| `torso.png`     | 256, 370     | Body             |
| `head.png`      | 260, 224     | Head and hat     |
| `arm_front.png` | 280, 250     | Near arm         |

Draw the rounded end of each limb slightly past its joint, so no gap opens when
it swings. If your joints land elsewhere, change the pivots in `rig.json`.

## Adding a new character

Make `public/assets/rigs/<name>/` holding the part PNGs and a `rig.json` (copy
the hero's). The baker writes `public/assets/sprites/<name>.png` and `.json`.
To show it in the game, load it by name in `src/main.ts`.

Never edit `public/assets/sprites/` by hand. It is overwritten on every bake.

## The look (suggested, not final)

- Chunky, readable shapes that still work on a phone screen.
- Dark outline, about 6 px at 512 size.
- Flat colour with at most one shadow tone. No gradients.

| Use     | Colour    |
| ------- | --------- |
| Outline | `#2b211c` |
| Sawdust | `#c9a06a` |
| Skin    | `#e0b07a` |
| Flannel | `#b5462f` |
| Moss    | `#3f6b4f` |
| Cream   | `#f3e6d0` |
