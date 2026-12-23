# Improvement prompt: one game, one style, one quality

This is the brief for any quality pass over Riftline. It covers the whole game. Read it as an order to yourself:
look first, judge by what a player sees and hears, fix the cause, then prove it.

## The game in one sentence

A Lantern Keeper walks a road through six lands in a hand-made storybook, and every page of that book should look,
sound and read as if the same person made it.

## How to work

1. Photograph everything before you touch it (`node tools/verify.js screens`, `visual`, `combat`, `equipment`), at
   desktop, landscape phone and small phone size. Judge the pictures at gameplay distance, not zoomed in.
2. List every place where two parts of the game disagree: material, colour, wording, shape language, sound, spacing.
3. Decide one rule for each disagreement, write it below, and change the odd one out. Do not add a third style.
4. Take the same photographs again and compare. Compare draw calls and triangles too.
5. Finish when no picture looks as if it came from another game. "It works" is not the bar.

## Rules by area

### Menus and pages: two materials only

- **Paper** for everything you stop to read: Workshop, Journal, What's New, Settings, Pause, Results, craft and
  Guardian choices, road map, visitors, story, dialogs. Parchment, brown ink, thin sepia lines.
- **Lantern glass** for anything that lies over the living 3D scene: the HUD, the home screen, the Bestiary card,
  camp labels, notices. Dark, translucent, thin brass line.
- One set of tokens per material (`tokens.css`, `paper.css`). No page brings its own colours.
- Titles are serif, small labels are sans. Text on paper reaches a contrast of at least 4.5 to 1.
- Nothing covers a page you are reading: notices wait, sit in the margin or disappear when the page opens.
- Rarity is a coloured edge, seal and icon on the same paper, not a different card.

### Lands

- Each floor is a calm field, the Lantern Road and one centrepiece.
- Every piece of cover is a thing with a name that a player could say aloud (a beehive, a telescope, an anvil). If you
  cannot name it from the gameplay camera, rebuild it.
- Cover is lighter or darker than its floor by a clear step, is lit from above, and glows only where a real lamp, coal
  or crystal would. Nothing is a black lump. Hazard colours stay on hazards.
- Every land gets the same care: the same number of props, detail and accents as Blossom Meadow.

### The Lantern Road

- Two stops on offer never differ only in how hard they are. Each kind of fight asks for something else (break, catch,
  hunt, light, hold, survive a ring), and each stop shows its danger and its pay before it is chosen.
- A stop keeps its promise: a weapon craft is a choice of weapon crafts.
- Goals are named by the land they stand in, and their targets are marked at the edge of the screen when out of view.

### Creatures, Guardians and weapons

- A creature looks like its name at gameplay distance, has eyes, and stands out from its land's floor.
- A Guardian is what its name says: the Star Heart is a heart and it beats. Its body is lighter than the floor it
  fights on, in every attack, not only when it stands still.
- Warnings, beams and shots keep one colour language in every land.
- Rings on the ground are thin (`wideRings` above 1 m) and mean something: a warning, an arrival, a volatile elite.
  Defeating a creature draws none. A creature wears one badge at a time.
- An upgrade is never offered when it can do nothing, and no level makes a weapon weaker
  (`node tools/upgrade-power.mjs`).

### Camp

- The camp is the main menu and its props are the only controls. What a prop looks like says what it opens; its label is
  one or two words. Nothing flat is added to the home screen: a new feature needs a prop or belongs behind one.
- The props show the save: owned weapons hang in colour, lit candles are the difficulty, a saved journey has a signpost.
- The camp is the cover of the book: the fire flickers and has logs, the tent is cloth with depth, and the display
  stand is a piece of furniture and not a light source.

### Words

- One word for one thing: **land** (not area or biome), **step** (not wave), **Guardian** (not boss), **craft**,
  **shard**, **keepsake**. Texts describe what is really in the game today.
- Short, warm, concrete sentences. **Journey** is the word for one play-through (not run or expedition).
- Nothing is explained only on hover: a phone has none. Whatever carries meaning can be tapped and then says it.
- A craft card holds one plain sentence (`CRAFT_LINES`); at most one number stands beside it, and all
  the figures are in the pause menu.
- Whatever stands over a live fight is a glance long: a name and at most one short line.
- What the player can afford or claim is marked where it is, and every page after a journey offers the next step.

### Sound

- One voice per object, one creature accent at a time, combat sounds share lanes, and each land has its own bed.
- A tune that comes round again changes: another voice answers, a harmony joins, the drums lead on
  (`node tools/verify.js music`).
- A menu makes the same sound for the same action everywhere.

### Performance

- A pass never makes a land heavier without a reason. Stay near or below the draw calls and triangles measured before
  it. Budgets: 1,800 triangles per enemy, 6,500 per hero or Guardian kit.
- Edges are never jagged: large round shapes have enough sides, and MSAA stays on for phones.
- Prefer merged, instanced and shared materials, and no new full-screen effects.

## Done means

- Every screen and land photographed at all sizes with no overlap, clipping, unreadable text or script error.
- All tests, lint and formatting pass, with none skipped or loosened to get there.
- Before and after pictures and the performance numbers are in the pull request.
