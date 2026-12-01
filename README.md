# House of Makers · A virtual museum

An interactive 3D digital museum built with React, TypeScript, Vite, Three.js, React Three Fiber, Drei, Framer Motion and GSAP. The HTML interface uses [AWS Cloudscape](https://cloudscape.design) components (dark mode, with a warm gold theme in `src/styles/cloudscape.ts`); the 3D world is pure Three.js. This prototype opens three galleries: **Pablo Picasso**, **Frédéric Chopin** and **William Shakespeare**.

The architecture, signs and Cubist compositions are procedural, and the gallery piano is synthesized live with the Web Audio API. The Grand Hall uses a few real assets (all free to use, see **Credits** below): a realistic, motion-captured human visitor, public-domain portraits and manuscripts of the artists, a public-domain recording of Chopin's Nocturne Op. 9 No. 2, and photographic stone, plaster and lighting textures.

---

## Run it on your Mac

You need **Node.js 18 or newer** (check with `node -v`; install it from nodejs.org if needed).

```bash
cd museum-31
npm install        # downloads the libraries (about a minute)
npm run dev        # starts the local server
```

Open the address it prints (usually http://localhost:5173) in Chrome, Safari or Firefox.

Other commands:

| Command | What it does |
|---|---|
| `npm run build` | Type-checks, then builds an optimized version into `dist/` |
| `npm run preview` | Serves the built version locally (use this for your class demo: it's the fastest) |
| `npm run typecheck` | Runs TypeScript only |

**Demo tip:** before presenting, run `npm run build && npm run preview` and open the preview URL. Turn the volume up for the Chopin gallery.

---

## What visitors can do

You are a visitor walking through the museum: a realistic human with motion-captured walking, running and idle movement, who blinks and glances at the art. The same controls work everywhere:

| | |
|---|---|
| **W A S D** or arrow keys | Walk (relative to the camera) |
| **Shift** | Run |
| **E** | Look closer at, or use, what you are standing in front of |
| Drag / scroll | Look around / move the camera closer or further |
| Click the floor | Walk there |
| **Escape** | Close a panel, then return to the Grand Hall |

1. **Arrival**: the site opens straight into the Grand Hall; the camera glides down to your visitor. *Click here for more info* (or the ⓘ button at the top) explains the site, how to visit, its features, its technology and its credits.
2. **The Grand Hall**: each artist's portraits and works hang beside their gallery's doorway. Press **E** in front of one for a close-up with its date, story and source. Chopin's works can be heard. Walk through a doorway (or press Enter in front of it) to go in. The *Walk to* control and the top menu also take you anywhere.
3. **Gallery I, Picasso** (a white gallery): his periods and best-known works on the left wall, public-domain photographs of him on the right. At the **easel**, press E to open the Cubist Studio and build your own composition (it appears on the big canvas, labelled as yours, not as a Picasso). Click the sculpture to break it into fragments.
4. **Gallery II, Chopin** (a moonlit salon): wall texts on his nocturnes, preludes, dances and études. At the **piano**, press E for the recital: real recordings of the Nocturne Op. 9 No. 2, the Prelude in E minor Op. 28 No. 4, the "Minute" Waltz and the "Heroic" Polonaise. You can also play the piano yourself (keys A W S E D F T G Y H U J K O L P ; ', Z / X change octave). While you sit at the piano, the keyboard plays notes instead of walking.
5. **Gallery III, Shakespeare** (an Elizabethan playhouse modelled on the Globe): you stand in the yard with the groundlings. At the **front of the stage**, press E for tonight's repertoire: key scenes from *Romeo and Juliet*, *Macbeth* and *Hamlet*, in Shakespeare's own words with act and scene. Choose which scene to watch next and collect them all. The curtain, lights and props respond. Two wall texts in the yard tell the story of the Globe and its audience.
6. **About the painter / composer / playwright** (or press I) opens the wall text: lifespan, origin, discipline, biography, significance, a fact and how to explore.
7. Walk back out through a gallery's door (or use *Grand Hall*) to return to the hall, in front of the gallery you left.

**Advanced features.**
- *Light that follows your clock (the hall's fourth dimension)*: daylight through the oculus and skylights follows the visitor's local time, from dawn to midday, golden hour, dusk and a candlelit night, with a visible shaft of sunlight (`state/daylight.ts`). Settings → *Time of day* can fix a moment instead.
- *Spatial 3D audio*: recordings play from the piano or the gramophone through an HRTF Web Audio panner; the listener follows the camera every frame (`utils/spatialAudio.ts`).
- *Minimap*: a live plan of the hall with the fifteen doorways and you. It works like a touch pad: move the mouse over it and the visitor walks there; move off it and they stop (`components/Minimap.tsx`).
- *Other visitors*: people exploring alongside you, with speech bubbles of what they say. They look at the art and at each other, point, gesture and stroll between doorways, and you walk round them (`scenes/Crowd.tsx`, `data/crowd.ts`). Settings → *Other visitors* hides them.
- *Photo mode*: press **P** or the camera button to save a PNG of your view (`utils/photo.ts`).
- *Chandeliers*: brass candle chandeliers with crystal drops (instanced), flickering and swaying, brighter at night.

**Sound.** Soft background music, original and generated live in the browser, changes its mood in each space and fades under Chopin's recordings and the piano. Buttons click softly, footsteps change with the floor (stone in the hall, concrete, parquet, packed earth and timber in the galleries), and a gentle whoosh marks each move between spaces. Sound starts with your first click (a browser rule).

Settings (top right): volume, mute, **Background music**, **Sound effects**, **Reduce motion** (also follows your system setting) and **Performance mode**. Performance mode turns off reflections and shadows, and switches on automatically if the frame rate drops.

---

## How the project is organised

```
src/
  main.tsx                 Entry point: fonts, global CSS, <App/>
  App.tsx                  The "director": intro → lobby ↔ exhibits, transitions, shortcuts
  data/
    artists.ts             All artist content (add new artists here)
    stories.ts             Tonight's repertoire: real scenes from three plays (pure data)
    collection.ts          Works and wall texts (hall and rooms), Chopin recordings: titles, dates, sources, licences
  components/              HTML interface + the lobby
    MuseumEntrance.tsx     Cinematic intro (2D canvas stars + GSAP timeline)
    MuseumLobby.tsx        The 3D Grand Hall, gallery alcoves, central installation
    LobbyOverlay.tsx       Tour controls + "Enter gallery" card
    Navigation.tsx         Top bar, gallery menu, settings
    ArtistInfoPanel.tsx    The wall-text side panel
    ExhibitFrame.tsx       Shared chrome around each exhibit's interface
    ExhibitTransition.tsx  Fade-to-black title card between spaces
    LoadingScreen.tsx, FallbackLobby.tsx, ErrorBoundary.tsx
  scenes/
    MuseumScene.tsx        The single <Canvas>: mounts the lobby OR one exhibit room
    ReflectiveFloor.tsx    Polished floor (with a cheap fallback)
    RealisticVisitor.tsx   The realistic visitor: Rocketbox model, mocap blending, blinks, eye and head movement
    Visitor.tsx            Simple stand-in figure (shown while the realistic one loads) + contact shadow
    WallGallery.tsx        Framed portraits, manuscripts and wall texts in the hall, with labels and picture lights
    surfaces.tsx           Plaster walls and limestone floor (photographic PBR textures)
    Explorer.tsx           The visitor + camera for every space: walking, collisions, E to inspect
    LobbyExplorer.tsx      The Grand Hall as a walkable "world" (doorways, works, the plinth)
    roomKit.tsx            Doors back to the hall, walls with doorways
    sceneHelpers.tsx       Exhibit camera + aimed spotlight helpers
  exhibits/
    registry.ts            Maps each artist to its lazy-loaded Room (3D) + Overlay (HTML)
    picasso/               PicassoRoom, PicassoStudio, composition generator, canvas renderer
    chopin/                ChopinRoom (piano, particles), PianoOverlay, noteBus
    shakespeare/           TheatreRoom (stage, curtains, props), StoryOverlay, theatreStore
  utils/soundscape.ts      Background music, clicks, footsteps and transitions (Web Audio)
  hooks/useCanvasTexture.ts  Turns a canvas drawing function into a Three.js texture
  utils/
    audio.ts               Web Audio piano synthesizer + ambience
    store.ts               20-line global store (see below)
    lobbyLayout.ts         Hall dimensions and camera viewpoints
    proceduralArt.ts       Canvas drawings: signs, previews, wood, sheet music
    random.ts, css.ts, webgl.ts
  state/avatar.ts          Where the visitor stands, and walking orders from the interface
  state/gallery.ts         The work you're standing at / viewing, and the Nocturne player
  styles/cloudscape.ts     Cloudscape dark mode + museum theme tokens
  styles/global.css        Positions the panels over 3D; the intro, piano keys, script
```

### Key ideas

**One canvas, one space at a time.** `MuseumScene` mounts either the lobby or one exhibit room inside a single WebGL `<Canvas>`. This keeps memory low on a laptop.

**Room + Overlay.** Every exhibit has a 3D *Room* (a walkable world: walls, floor, what you can inspect, the door out) and an HTML *Overlay* (studio tools, piano, script) that opens when you press E at its station. Both are lazy-loaded through `exhibits/registry.ts`, so an exhibit's code downloads only when a visitor approaches it. Because the overlays are plain HTML, every interaction still works if WebGL is unavailable: the museum switches to a "gallery mode" (`FallbackLobby`).

**Sharing state between 3D and HTML.** In React Three Fiber v8, React context does not pass into the `<Canvas>`. So the shared state lives in tiny module-level stores (`utils/store.ts`):
- `picassoStore`: the studio edits the composition, and the gallery painting redraws from it.
- `noteBus`: the piano overlay announces notes, and the 3D room presses keys and spawns particles.
- `theatreStore`: the story overlay changes scenes, and the stage opens curtains and moves props.

**Transitions.** In the lobby, the visitor walks to a gallery and through its opening (`LobbyExplorer`). `App` then fades in the veil, swaps the scene, waits for the new room to report it's ready (`onReady`), and fades back out.

**Procedural Cubism** (`exhibits/picasso/composition.ts`). Each artwork is built in layers, as a Cubist painting is: a faceted background grid, translucent "viewpoint" planes, a motif (portrait, still life or guitar) whose parts are seen from two angles at once, then collage patterns and ink lines. A seeded random generator keeps artworks reproducible.

**The piano sound** (`utils/audio.ts`). Each note is several sine waves at the note's harmonics (slightly stretched, as on a real piano), with a fast attack, a long decay, a darkening filter, a short noise "hammer" and a synthetic reverb.

---

## Adding another maker

1. In `src/data/artists.ts`, add the id to `ArtistId` and an entry to `ARTISTS`.
2. Create `src/exhibits/<id>/` with a `Room.tsx` (3D, receives `onReady`) and an `Overlay.tsx` (HTML, receives `standalone`). Copying an existing exhibit is the easiest start.
3. Register both in `src/exhibits/registry.ts`.

The navigation, info panel, transitions and title cards pick the new artist up automatically. The lobby currently has three walls. For more galleries, add more halls or a corridor, and extend `LobbyWall` and `WALLS` in `utils/lobbyLayout.ts`.

---

## Credits

| Asset | Source | Licence |
|---|---|---|
| Visitor model (Male_Adult_08), textures and motion captures (idle, look around, walk, run) | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | MIT |
| Environment light (Museum of Ethnography HDRI) and textures (Marble 01, Beige Wall 001, White Plaster 02, Concrete Floor 02, Herringbone Parquet, Oak Wood Planks, Medieval Wood, Plastered Wall 02, Thatch Roof Angled, Clay Floor 001, Velour Velvet) | [Poly Haven](https://polyhaven.com) | CC0 |
| Portrait of Picasso (anonymous, 1908); Picasso in his Montmartre studio (Gelett Burgess, 1908) | Wikimedia Commons | Public domain |
| Chopin daguerreotype (Louis-Auguste Bisson, 1849); portrait by Eugène Delacroix (1838); manuscripts of Prelude Op. 28 No. 4 and Polonaise Op. 53 | Wikimedia Commons | Public domain |
| Chandos portrait of Shakespeare; First Folio title page (1623); Sonnets title page (1609) | Wikimedia Commons | Public domain |
| Recording of Nocturne in E-flat major, Op. 9 No. 2 ("Frederic Chopin - Nocturne Eb major Opus 9, number 2.ogg") | Wikimedia Commons | Public domain |
| Recording of Waltz in D-flat major, Op. 64 No. 1, played by Sigrid Schneevoigt, 1931 ("Chopin Minute Waltz.ogg") | Wikimedia Commons (via Europeana) | Public domain |
| Recording of Polonaise in A-flat major, Op. 53, played by Giorgi Latsabidze ("Latsabidze plays Polonaise in A flat, Op. 53.ogg") | Wikimedia Commons | Public domain |
| Recording of Prelude in E minor, Op. 28 No. 4 ("FChopinPreludeOp28n4.OGG"), by Porticodoro / SmartCGArt Media Productions | Wikimedia Commons | CC BY 3.0 |
| Shakespeare quotations (*Romeo and Juliet*, *Macbeth*, *Hamlet*, Sonnet 18) | Shakespeare's texts, modern spelling | Public domain |

The home page images (`public/art/renders`) are renders of this museum.

Picasso's paintings are still under copyright, so his wall shows public-domain photographs of the artist and written wall texts about *Les Demoiselles d'Avignon* and *Guernica* instead of reproductions.

**Performance:** the realistic hall uses ambient occlusion, bloom and real-time reflections. If a laptop struggles, Performance mode (top right) switches them off; it also turns on automatically when the frame rate drops.

## Notes

- Every line spoken in the theatre is Shakespeare's; stage directions summarise the plot. The Cubist compositions in Gallery I are generated here and labelled as the visitor's own. The portraits, manuscripts, title pages and recordings are real, public-domain or openly licensed items (see Credits). The wall texts were written for this museum.
- Fonts (Cormorant Garamond and Inter) are bundled through Fontsource, so no internet connection is needed after `npm install`.
- Browsers only allow sound after a click or key press, so the piano wakes up on your first note.
