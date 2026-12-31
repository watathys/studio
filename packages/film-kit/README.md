# Film kit

What a narrated video is built from. For every video, the render worker (`workers/render/src/film`) makes a folder, copies
`film/` into it with the chosen style from `looks/`, adds the approved script, the recorded voice and the client's facts, and lets
Claude build the film in code, look at its own frames and fix them. It is the way the studio's own daily videos are made.

- `film/GUIDE.md`: how to tell a story well, the same for every style. **Change this file to change how videos come out.**
- `ways/`: how pictures are made, once for each craft: `3d` (3D stick figure, whose folder is `style-short`, and Impasto), `flat` (drawn by hand on a page, ten styles), `book` (a real pop-up book), `light` (threads of light in the dark), `diorama` (a paper landscape). `DRAWING.md` is the rules, `CHEATSHEET.md` the tools, so a build does not have to
  read the code; `SOUND.md` is for all of them. **Keep them in step with `film/src/engine`, `film/src/flat` and `film/audio/track.py`.** Which style is drawn how is in `CRAFT` (`workers/render/src/film/paths.ts`).
- `film/CHANGES.md`: what a change round reads instead of the whole guide.
- `film/src`, `audio`, `scripts`: the machinery, the sound tools, and the renderer it sends jobs to. `src/engine/` is the 3D one (`stage.ts` plays a film, `set.ts` builds places, `props.ts` has things to hold), `src/flat/` the drawn one
  (`engine.ts` plays a film, `pen.ts` draws, `rig.ts` poses bodies, `cut.ts` cuts pieces of paper, `view.ts` is the camera over them), `src/core/` is shared (`pictures.ts` for photographs and screenshots). `src/films/film/` and `audio/film_audio.py` are the small 3D sample and the sound sample that every film replaces.
- `film/example`: one finished 3D film, for when a build is stuck. A drawn style brings its own sample instead.

## The two ways to build

- **`FILM_WAY=sonnet`, the default**: Sonnet builds the film and does its own last check. About $2.50 a film at list price.
- **`FILM_WAY=opus`, the careful way**: Opus builds it, then a second Claude who did not make it looks at every scene and fixes what is weak. About $11 a film. This is how the
  first good films were made (Bookends v7); it is kept for when a film has to be the very best. `FILM_MODEL=opus` alone is Opus without the second look, about $7.

Set it in the environment of the render worker and restart the worker. Both ways use the same guide, styles, checks and folders, so a film made one way can be changed the other way.

A build reads as little as it can: everything Claude reads is paid for again at every later step.

- `looks/<style>/`: a style. `LOOK.md` says what makes it itself: its people, places, movement, camera, music. `index.ts` is how a finished frame is made. A drawn style also has its own people and things (`people.ts`, ...), `CHEATSHEET.md` for them, and
  `sample/`, ten seconds of film: its preview, and what a build starts from. In a film's folder these become `LOOK.md`, `src/look/`, a part of `CHEATSHEET.md`, and `src/films/film/`.
- `dev/style.sh <style> stills 10,40 0.5` (or `clip 0-89 0.6667`, or `check`) tries a style out with its sample.

**Every style must be told apart at a glance, even in grey.** They share how a story is told, never how it looks: no shared people, places or movement between two styles.

**The client's style is never swapped for another.**

A new style: a folder in `looks/` like the others, its slug in `FILM_LOOKS` (`packages/shared/film.ts`) and in `CRAFT`, its name and guide in `packages/renderer/src/film-styles.ts`, and a look at real frames next to all the other styles before it is offered.
A film that was made before its style was redrawn (31 December 2026) keeps the style it was made in when it is changed.

The engine is style-short by FreshStack (MIT, `film/LICENSE`), with the studio's changes. The oil paint uses code from Lemo-Opuscar by
LemoLab (MIT, `looks/impasto/LICENSE`). The photographs of Collage and the torn paper of Paper cutout come from reels-edit (MIT, `looks/collage/LICENSE-pictures.txt`), the threads of Light painting
from code-animation-skill (MIT, `looks/light-painting/LICENSE-light.txt`). Fonts: SIL Open Font License (`film/public/fonts`).

Previews: ten seconds of the sample at 450 x 800 go to `packages/renderer/out/previews/<slug>.mp4`, then `pnpm styles:register --write --only=<slug>` puts them on the website and offers the style.
