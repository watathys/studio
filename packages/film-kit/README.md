# Film kit

What a narrated video is built from. For every video, the render worker (`workers/render/src/film`) makes a folder, copies a
starter from here into it, adds the approved script, the recorded voice and the client's facts, and lets Claude build the film in
code, look at its own frames and fix them. It is the way the studio's own daily videos are made.

- `style-short/GUIDE.md`: the rules the builder follows. **Change this file to change how videos come out.**
- `style-short/src`, `audio`, `scripts`: the engine, the sound tools, and the renderer it sends jobs to.
- `style-short/example`: one finished film, to learn the machinery and the level from. Never copied into a client's film.

A second look is a second folder with the same files, plus its line in `FILM_LOOKS` (`packages/shared/film.ts`).

The engine is style-short by FreshStack (MIT, see `style-short/LICENSE`), with the studio's changes. Fonts: SIL Open Font License
(`style-short/public/fonts`).
