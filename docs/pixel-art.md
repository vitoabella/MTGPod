# Pixel art specification

How to draw pixel art for MTGPod so that it matches the art already in the app.
It lists the rules every piece follows, the palette, the size of each kind of
art, and the grid and the legend each one is drawn on. The design reasons behind
the rules are in `DESIGN.md`, under "The Cabinet 64" and the named rules.

To see the art as it ships, run `bun run dev` and open `/dev/pixels`. It shows
the palette as a swatch sheet and every character, portrait, glyph, frame and
scene at the size the app shows it. `/dev/trophies` shows every trophy badge at
each of its steps.

## 1. The rules every piece follows

1. **One palette.** Every color comes from the Cabinet 64 in section 2. A test
   fails on any other color.
2. **Whole cells.** Every picture is a grid. A cell is one flat color or empty.
   There are no half cells and no curves.
3. **Whole pixels.** On screen one cell is 2 CSS px, called the pixel. Nothing is
   ever shown at a fraction of it, and nothing is stretched. Scenes are shown at
   a whole number of pixels a cell.
4. **Flat color only.** No gradients, no anti-aliasing, no blur, no shadows
   besides the flat one under a figure's feet, and no partly transparent cells.
   A cell is either opaque or empty.
5. **Light from the top left.** The lit edge of a frame, a peak or an object is
   on its top and its left. The shaded edge is on its bottom and its right.
6. **Ink outlines.** Anything that stands on a scene has a one-cell outline in
   ink (`#0b0a10`).
7. **The same every time.** Scenes are placed from a hash of the scene's name,
   so a scene always looks the same, whatever size it is drawn at.
8. **Nothing in front of a character.** In a scene or a card's art, everything
   else stands beside the characters, never over them.

## 2. The palette: the Cabinet 64

The names are the ones the code uses, in `src/lib/pixel/palette.ts`. The list is
laid out as eight rows of eight.

### Row 1: the darks

| Name | Color | Used for |
| --- | --- | --- |
| `ink` | `#0b0a10` | The outline of every figure, frame and card |
| `deep` | `#0a0a0f` | Cabinet Black; the deepest shade of a badge; the sky of the Blind Eternities |
| `panel` | `#12121a` | Cabinet Panel; the plate of a badge |
| `black` | `#1d1b22` | Mana Black; the darkest step of a night sky; the dark line where hair meets the forehead |
| `cell` | `#262631` | Row Rule; the middle step of a black frame |
| `navy` | `#12163f` | The top of a night sky; city walls |
| `midnight` | `#1a1f55` | A night sky; the far skyline |
| `duskDeep` | `#251f3e` | The bottom of a night sky; shaded ground; the lines of the ether's floor |

### Row 2: the arcane

| Name | Color | Used for |
| --- | --- | --- |
| `dusk` | `#312a52` | A night sky; the shaded side of a far peak |
| `violet` | `#241640` | The top of a mountain sky |
| `plum` | `#4a2260` | A mountain sky; the lit side of a far peak |
| `magenta` | `#8a3363` | A mountain sky |
| `ether` | `#6a618e` | The ether; the rim that lets a shadow read on a scene |
| `lavenderDark` | `#8574b5` | The shaded step of the black accent; the shade of violet skin |
| `wisp` | `#948ab8` | Dim stars; wisps of ether |
| `lavender` | `#c2b2ea` | The black accent, lifted so it reads on black; violet skin |

### Row 3: water

| Name | Color | Used for |
| --- | --- | --- |
| `teal` | `#2f5a58` | A swamp sky; the water of a swamp |
| `mist` | `#3d5c5b` | The bottom of a swamp sky; mist over water |
| `sea` | `#2f8fcb` | The sea; the shade of blue skin |
| `blueDark` | `#2f6fb0` | The shaded step of the blue accent |
| `manaU` | `#3b9ae1` | Mana Blue; the top of a day sky |
| `skyBlue` | `#6ab7ff` | The blue accent; a day sky; blue skin |
| `skyLight` | `#a3daf2` | A day sky; waves |
| `skyPale` | `#d2ecf6` | The lowest band of a day sky; the underside of a cloud |

### Row 4: fire

| Name | Color | Used for |
| --- | --- | --- |
| `goldDark` | `#b8862a` | The shaded step of the gold accent |
| `amber` | `#f2a93b` | A second gold; lava; lit windows |
| `gold` | `#f2c14e` | Arcade gold; the gold accent |
| `ember` | `#f08a4b` | The lowest band of a mountain sky |
| `redDark` | `#c2402f` | The shaded step of the red accent; the shade of ember skin |
| `manaR` | `#ef4b3a` | Mana Red |
| `flame` | `#ff7566` | The red accent; lava; ember skin |
| `sunset` | `#c9504e` | A mountain sky; flowers in a forest |

### Row 5: the warm lights

| Name | Color | Used for |
| --- | --- | --- |
| `umber` | `#4d3221` | Boots; tree trunks; the shade of brown skin |
| `leather` | `#7b5437` | Belts; brown skin |
| `bronze` | `#8a6a44` | The shade of tan skin; a palm's trunk |
| `sun` | `#ffd98a` | The lit step of the gold accent; the setting sun |
| `glow` | `#fff3b0` | The middle of the sun; lit windows; the highlight on a bald head |
| `ice` | `#bfe9ff` | The lit step of the blue accent |
| `white` | `#fffdf0` | The brightest highlight; the eyes of brown skin |
| `cream` | `#f4efdc` | Cream ink; the white accent; paper |

### Row 6: paper and metal

| Name | Color | Used for |
| --- | --- | --- |
| `stone` | `#6f6a5e` | The lit step of a black frame; the shaded step of a colorless frame; the shade of stone skin |
| `metalDark` | `#918c7a` | The shaded side of metal; the middle step of a colorless frame |
| `faint` | `#a6a08a` | Faint Ink; the shadow under feet on a beach; stone skin |
| `soft` | `#cfc8ad` | Soft Ink; the shaded step of the white accent; wet sand |
| `metal` | `#d8d3c1` | Buckles; the lit step of a colorless frame |
| `manaW` | `#f1ead0` | Mana White; sand; a castle's wall |
| `blush` | `#ffa89f` | The lit step of the red accent |
| `lilac` | `#e4dcfa` | The lit step of the black accent |

### Row 7: the greens

| Name | Color | Used for |
| --- | --- | --- |
| `leafDeep` | `#1f3824` | The deepest green; the ground of a forest |
| `leafDark` | `#3b7a38` | The shaded side of leaves; the shadow under feet on plains |
| `greenDark` | `#2f9455` | The shaded step of the green accent |
| `moss` | `#5c7f45` | Moss on branches; the lip of a swamp's ground |
| `manaG` | `#3fa65b` | Mana Green; the front of grass |
| `leaf` | `#6db45a` | Near hills; tufts of grass |
| `mint` | `#72d18e` | The green accent; the lip of grass |
| `leafLight` | `#bde5a6` | The lit step of the green accent; far hills |

### Row 8: flesh and hair

| Name | Color | Used for |
| --- | --- | --- |
| `hair` | `#6b4a2e` | Hair; tree trunks |
| `skinDark` | `#c9936b` | The shade of light skin; tan skin |
| `skin` | `#eab98f` | Light skin; the shade of pale skin |
| `pale` | `#efe0d6` | Pale skin; moons |
| `goblinDark` | `#559a3f` | The shade of green skin |
| `goblin` | `#7cc25a` | Green skin |
| `sageDark` | `#789c74` | The shade of sage skin |
| `sage` | `#9fbf8f` | Sage skin; far hills |

## 3. Sizes

| Kind of art | Grid, in cells | Pixels a cell on screen | Size on screen |
| --- | --- | --- | --- |
| Character, standing | 16 wide by 24 tall | 2 | 32 by 48 px |
| Portrait | 16 by 16 | 2 | 32 by 32 px |
| Trophy badge | 16 by 16 plate holding a 12 by 12 motif | 2, or 4 on the pod's trophy shelf | 32 px, or 64 px on the shelf |
| Glyph | 12 by 12 | 2 | 24 by 24 px |
| Set symbol | 12 by 12, in one color | 2 | 24 by 24 px |
| Card art | 44 by 32 | 8, 7, 6 or 5 | 352 by 256 px down to 220 by 160 px |
| Pair stage | 28 tall, and as many columns as fill its box | 4 | 112 px tall |
| Banner | 40 tall, at least 76 columns | 8, 6, 5, 4, 3 or 2 | 320 px tall down to 80 px tall |

Inside a banner or a stage, a character takes the scene's scale, so its cells
line up with the scene's.

## 4. How art is stored, and how to deliver yours

The app does not load image files. A sprite is a grid of characters written in a
TypeScript file, one character for each cell, and a legend that says which
palette color each character stands for. A scene is painted by code from the
colors in section 10.

An asset you draw has to be turned into that grid before the app can show it. To
make that possible:

- **Draw at one image pixel per cell**, at the exact size in section 3. A
  portrait is a 16 by 16 pixel image.
- **Use only the 64 colors**, exactly. Type the hex values from section 2 into
  your color picker.
- **Leave a cell empty as a fully transparent pixel.** Every other pixel is
  fully opaque.
- **Turn off smoothing, anti-aliasing and brush opacity.** No gradient fills,
  blur or layer effects.
- **Export as PNG at 100%**, with no resizing.

A script that turns such a PNG into the text grid does not exist yet for
characters, scenes or motifs in the app's own files. For a glyph or a card's
symbol, the Admin page does it: the site's administrator chooses a 12 by 12
PNG there (one pixel for each cell), and the page turns it into the grid the
API checks, cell by cell.

## 5. Characters

A character is not drawn as one picture. It is assembled from three parts on a
16 by 24 grid, in `src/lib/pixel/avatar.ts`:

- a head, which every character shares;
- one of four bodies;
- one of six hair styles, laid over the head.

A skin is a choice of three colors, and the color of the clothes follows the pod's
accent.

### The grid

- The grid is 16 cells wide and 24 cells tall.
- The head is 10 rows: a round face, two eyes, a mouth and a neck. The eyes are
  the two cells marked `e`.
- The bodies `slim`, `sturdy` and `broad` put the head's top row on row 2 and
  use rows 12 to 23 for the body.
- The body `short` puts the head's top row on row 5 and uses rows 15 to 23.
- A hair style is laid over the head, starting a given number of rows above the
  head's top row: 1 row above for `short` and `long`, 2 rows above for `spiky`,
  `bun` and `curly`, and at the head's top row for `bald`.

### The legend

| Mark | Color | Stands for |
| --- | --- | --- |
| `o` | `ink` | The outline |
| `s` | The skin | Skin |
| `t` | The skin's shade | The shade of the skin: the mouth and the neck |
| `e` | The skin's eye color | The eyes. Only these cells blink |
| `c` | The accent's cloth | Clothes |
| `d` | The accent's dark cloth | The folds and rims of the clothes |
| `b` | `leather` | The belt |
| `m` | `metal` | The buckle |
| `k` | `umber` | The boots |
| `h` | `hair` | Hair |
| `j` | `black` | The dark line where the hair meets the forehead |
| `w` | `glow` | A highlight |
| `.` | Empty | An open cell |

### Skins

| Skin | Skin color | Shade | Eyes |
| --- | --- | --- | --- |
| `pale` | `pale` | `skin` | `ink` |
| `light` | `skin` | `skinDark` | `ink` |
| `tan` | `skinDark` | `bronze` | `ink` |
| `brown` | `leather` | `umber` | `white` |
| `green` | `goblin` | `goblinDark` | `ink` |
| `sage` | `sage` | `sageDark` | `ink` |
| `blue` | `skyBlue` | `sea` | `ink` |
| `violet` | `lavender` | `lavenderDark` | `ink` |
| `ember` | `flame` | `redDark` | `ink` |
| `stone` | `faint` | `stone` | `ink` |

### Clothes

| Pod accent | Cloth `c` | Dark cloth `d` |
| --- | --- | --- |
| Gold | `gold` | `goldDark` |
| White | `cream` | `soft` |
| Blue | `skyBlue` | `blueDark` |
| Black | `lavender` | `lavenderDark` |
| Red | `flame` | `redDark` |
| Green | `mint` | `greenDark` |

### Rules for a new body, hair style or skin

- Keep the character inside the 16 by 24 grid, and use only the marks in the
  legend.
- Keep the outline one cell wide all around.
- The character must read at 32 px wide: its build and its hair should be clear
  from the silhouette alone.
- A new body or hair style must look different from the ones that already
  exist. A test compares them.
- A figure may be turned around to face the other way, so a character should
  look right mirrored.
- In a banner the figure bobs by one cell in steps, and the two eyes blink. No
  other cell moves.

### The blank slate

A name that nobody has claimed stands as the blank slate: a still, faceless
shadow with a question mark floating above it. The shadow is on the same 16 by 24
grid, drawn in the scene's own body and rim colors (section 10). The question
mark is 5 cells wide and 7 tall, in the pod's accent, with a one-cell ink outline
so it reads on any sky.

## 6. Portraits

A portrait is not drawn separately. It is cut from the character: 16 rows,
starting two rows above the head's top row, so it holds the hair, the face and
the shoulders. Its last row is turned to outline where the shoulders end. A
portrait of the blank slate is the shadow's head and shoulders with the question
mark where the face would be.

## 7. Trophy badges and glyphs

### Badges

A trophy badge is a 16 by 16 plate holding a 12 by 12 motif. The app draws the
plate. An artist draws only the motif.

The plate, from the edge inward:

1. A frame one cell wide, in the color of the trophy's step.
2. A dark inner rule one cell wide, in `deep`.
3. The plate itself, in `panel`.
4. The motif, starting two cells in from the top-left corner.

Along the bottom of the frame there is a two-cell mark in the motif's highlight
color for each step the trophy has reached. The first starts at column 3, and
each next one is three columns further.

### The legend for a motif

A motif is twelve rows of twelve characters.

| Letter | Color | Stands for |
| --- | --- | --- |
| `a` | The step's color | Changes with each step of the trophy |
| `p` | The motif's main color | The body of the motif |
| `h` | The motif's highlight | Its lit edge |
| `q` | The motif's second color | A second part of the motif |
| `d` | `deep` | The shaded body |
| `w` | `manaW` | Mana White, when the motif shows a color |
| `u` | `manaU` | Mana Blue |
| `b` | `black` | Mana Black |
| `r` | `manaR` | Mana Red |
| `g` | `manaG` | Mana Green |
| `.` | Empty | The plate shows through |

Each trophy also names its own colors in `src/lib/awards/badges.ts`:

- one step color for each of its steps, lowest first;
- its main color, highlight and second color;
- its shaded color, which is `deep` for every trophy so far.

The steps of one trophy are told apart by the color of the frame and by the
marks along the bottom. The motif stays the same.

### Glyphs

A glyph is a 12 by 12 motif with no plate around it, shown at 24 px. It opens a
figure or a name bar, and always sits beside the words it stands for. A glyph
can be drawn in full color or stamped in a single color, as a card's set symbol
is. Any trophy's motif can be used as a glyph.

The glyphs that no trophy draws are in `src/lib/pixel/glyphs.ts`: a bracket, a
calendar, a podium, a target, two linked rings, a moon, crossed swords, a star, a
cup and a die.

## 8. Set symbols

A player card carries a set symbol at the right of its type bar: a 12 by 12
shape in one color. There are eight: a star, a sun, a wave, a moon, a peak, a
leaf, a tower and an orbit, one for each place in section 10 and one for the
ether. They are drawn by rule in `src/lib/pixel/set-symbols.ts`.

A name that has not been claimed carries a different symbol: a plate 9 rows tall
holding an "M" and a season number. Its letters are 5 rows tall.

## 9. Card art

The art of a player card is one of the seven places, composed for a window 44
cells wide and 32 tall. The character stands in the middle, with its boots on the
lip of the ground:

- The ground's lip, where the character stands, is row 29.
- The horizon, where the far layer ends, is row 17.
- The character's top-left cell is at column 14, row 5.
- The shadow under its feet is 10 cells wide and one row tall, on row 29,
  starting three cells in from the character's left edge.

Everything else in the art stands beside the character: the sun, moon or tower
near an edge, clouds high in the sky, trees and buildings kept clear of the
middle.

The art is shown at 8, 7, 6 or 5 pixels a cell, whichever is the largest that
fits the card's box.

## 10. Banner scenes and the pair stage

A scene fills a grid that is 40 rows tall for a banner and 28 rows tall for the
pair stage. Its width follows the box it is drawn in. Each scene is painted in
three layers from back to front.

### Where things stand

Counted from the top row of the scene, with `rows` for the scene's height:

- The lip of the ground, where figures stand, is row `rows - 3`.
- The horizon, the last row of the far layer, is row `rows - 15`, and never
  higher than row 10.
- Figures standing a little further back stand on row `rows - 7`.

For a banner, with 40 rows, that puts the lip on row 37, the horizon on row 25
and the further row on row 33. For the pair stage, with 28 rows, the lip is on
row 25 and the horizon on row 13.

A character is 16 by 24 cells, with its boots on the lip of the ground. The
shadow under its feet is 10 cells wide and one row tall, in the scene's shadow
color.

### The three layers

1. **The sky:** flat bands of color filling the rows above the horizon.
2. **The far layer:** hills, peaks, trees, buildings, the sea or the stars,
   standing on the horizon. Ranges and skylines are laid from the left edge
   outward, so a wider scene extends them. The sun, the moon and anything with
   one place are placed relative to the middle, where the characters stand.
3. **The ground:** four parts. The back, from the row under the horizon to the
   lip; the lip itself, one row; the front, from the lip to the last two rows;
   and the edge, the last two rows.

### The seven places

| Place | Sky, top to bottom | Far layer | Ground: back, front, edge, lip | Shadow color |
| --- | --- | --- | --- | --- |
| Blind Eternities | `deep`, `ink`, `panel`, `black` | Stars in `cream` and `wisp`; a glow of `navy`, `duskDeep` and `dusk` on the horizon | A dark floor in `ink` with a grid in `panel`, `black` and `cell`; the edge in `deep` | `deep` |
| Plains | `manaU`, `skyBlue`, `skyLight`, `skyPale` | Far hills in `sage` and `leafLight`; a castle in `manaW`, `metal`, `lavenderDark` and `metalDark`; near hills in `leaf` and `mint` | `leaf`, `manaG`, `leafDark`, `mint` | `leafDark` |
| Island | `manaU`, `skyBlue`, `skyLight`, `skyPale` | A sea in `sea` with waves in `skyLight` and `white`; an islet in `manaW` with a palm | `manaW` as sand, `manaW`, `soft`, `cream` | `faint` |
| Swamp | `black`, `cell`, `teal`, `mist` | A moon in `pale`; mist in `mist`; bare trees in `black` and `moss`; still pools in `panel` | `leafDeep`, `umber`, `black`, `moss` | `leafDeep` |
| Mountain | `violet`, `plum`, `magenta`, `sunset`, `ember` | Far peaks in `dusk` and `plum`; a setting sun in `sun` and `glow`; near peaks in `duskDeep` and `dusk`; lava in `amber` and `flame` | `duskDeep`, `black`, `ink`, `dusk` | `ink` |
| Forest | `skyLight`, `skyPale`, `skyPale`, `cream` | A canopy in `greenDark` and `manaG`; trees in `leafDark`; near trunks in `umber` and `black`; shafts of light in `manaW` | `leafDark`, `leafDeep`, `leafDeep`, `manaG` | `leafDeep` |
| City | `navy`, `navy`, `midnight`, `dusk` | Stars in `cream` and `wisp`; a moon in `cream` and `pale`; a far skyline in `midnight`; buildings in `navy` with windows in `gold` and `glow` | `cell`, `black`, `ink`, `dusk` | `panel` |

On the Island, the ground's back and front are both sand, with `soft` as the
last two rows and `cream` as the lip.

The blank slate takes its colors from the scene:

| Place | Shadow body | Shadow rim |
| --- | --- | --- |
| Blind Eternities | `deep` | `ether` |
| Plains | `panel` | `moss` |
| Island | `panel` | `bronze` |
| Swamp | `deep` | `moss` |
| Mountain | `ink` | `plum` |
| Forest | `ink` | `moss` |
| City | `deep` | `ether` |

### The banner

- A banner is 40 rows tall and never narrower than 76 columns.
- Figures stand on the lip in roster order, with two cells of air at each end.
- Neighbors stand 18 columns apart for up to four figures, 16 for up to eight,
  and 14 for more. A figure's outermost column is usually open, so the closest
  spacing hides no face.
- The banner is drawn wider rather than letting a figure be cut off.
- It is shown at a whole number of pixels a cell, 8, 6, 5, 4, 3 or 2, whichever
  brings it closest to the shape of its box.

### The pair stage

The pair stage is a corner of the pod's scene, 28 rows tall, shown at 4 pixels a
cell. The two figures stand in the middle with two cells of air between them and
at each end. The figure on the left is turned to face the one on the right. A
glyph stands between them at the height of their chests.

## 11. Frames and accents

A pixel frame is drawn by the app in CSS, not as art. It has a two-pixel ink
outline, a lit step one pixel wide along the top and the left, the frame's own
color, and a shaded step one pixel wide along the bottom and the right. A window
in the frame sits on an ink groove, with one pixel of the frame's color set into
each corner.

### Frames by color identity

A commander's art, and a player card with mana colors chosen, take their frame
from the colors.

| Colors | Lit step | Frame | Shaded step |
| --- | --- | --- | --- |
| White | `white` | `manaW` | `soft` |
| Blue | `skyBlue` | `manaU` | `blueDark` |
| Black | `stone` | `cell` | `black` |
| Red | `flame` | `manaR` | `redDark` |
| Green | `mint` | `manaG` | `greenDark` |
| More than one color | `sun` | `gold` | `goldDark` |
| No color | `metal` | `metalDark` | `stone` |

### Frames by pod accent

The boards of the pod page and a character's clothes follow the pod's accent.

| Accent | Lit step | Frame | Shaded step |
| --- | --- | --- | --- |
| Gold | `sun` | `gold` | `goldDark` |
| White | `white` | `cream` | `soft` |
| Blue | `ice` | `skyBlue` | `blueDark` |
| Black | `lilac` | `lavender` | `lavenderDark` |
| Red | `blush` | `flame` | `redDark` |
| Green | `leafLight` | `mint` | `greenDark` |

## 12. Checklist for a new piece

- [ ] It uses only colors from the Cabinet 64.
- [ ] It is the right number of cells wide and tall, and no cell is empty by
      mistake.
- [ ] It is drawn at one pixel per cell, with no anti-aliasing or transparency
      besides fully empty cells.
- [ ] Anything that stands on a scene has a one-cell ink outline.
- [ ] Its lit edges are at the top and the left, and its shaded edges at the
      bottom and the right.
- [ ] It still reads at the size in section 3.
- [ ] For a character part: it uses only the marks in section 5, and it looks
      different from the parts that already exist.
- [ ] For a motif: it is twelve rows of twelve letters, and it reads when the
      frame and the rule of the plate are around it.

## 13. Where the art lives

| Art | File |
| --- | --- |
| The palette | `src/lib/pixel/palette.ts` |
| Characters: head, bodies, hair styles, skins | `src/lib/pixel/avatar.ts` |
| Portraits and standing figures of a player | `src/lib/pixel/face.ts` |
| The blank slate's shadow | `src/lib/banner/characters.ts` |
| Trophy motifs and the badge plate | `src/lib/awards/badges.ts` |
| Glyphs | `src/lib/pixel/glyphs.ts` |
| Set symbols | `src/lib/pixel/set-symbols.ts` |
| The seven places | `src/lib/banner/scenes.ts` |
| Card art | `src/lib/pixel/card-art.ts` |
| The banner and where its figures stand | `src/lib/banner/banner-scene.ts` |
| The pair stage | `src/lib/pixel/stage.ts` |
| Frame colors | `src/lib/pixel/frame.ts` |
| Sizes | `src/lib/pixel/scale.ts` |
| The tests that keep art to these rules | `src/lib/pixel/palette.test.ts`, `src/lib/pixel/avatar.test.ts`, `src/lib/banner/banner.test.ts` |
