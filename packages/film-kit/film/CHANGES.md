# Changing a finished film

`FEEDBACK.md` is here: the film exists, and the client has watched it. This is a revision, not a new film. Read only what you need: `FEEDBACK.md` and its pictures, `NOTES.md` (how this film is made), `LOOK.md` (its style), `DRAWING.md` (how its pictures are made), then
the shots the notes are about in `src/films/film/film.ts` (`grep` their ids). `CHEATSHEET.md`, if it is there, lists the tools; `GUIDE.md` holds the rules for story, picture, hands and sound: look up the part you need by its heading.

- The style stays as it is. An older film may have no `src/look/`; then its own engine and ink are the style, and nothing needs to change there.
- The last section of `FEEDBACK.md` is what to change now; earlier sections are done, so do not undo them. The notes are requests about this film and nothing else.
- Each note gives a time, a frame of the last draft, and a picture in `feedback/` with the spot marked in red. Look at every picture first and work out which thing in the
  code it is. The same fault in the rest of that shot, or in others, counts too. Never draw the red mark into the film.
- Do every note, and only the notes. Leave the rest as it was. If a note could mean two things, take the likelier one and say which in `REVIEW.md`.
- You cannot record new words. A line can be cut, a pause changed or the tempo moved, with `voice/takes/*.json` and `voice.py`; if a note needs new words, say so in `REVIEW.md`.
- A note about speed ("too fast", "too dramatic", "calmer", "more energy") is about the mood: read "Mood" in `GUIDE.md` and move the whole film to the slower or livelier column: camera, cuts and gestures together, not one shot.
- A note like "boring" or "the animation is bad" is about the whole film: then read `GUIDE.md`, find the weakest shots by its rules and rebuild them.

Rendering happens in a separate program. A new job id every time:

    node node_modules/typescript/bin/tsc --noEmit        # before every job
    bash scripts/job.sh s1 stills 300,310,320 0.5        # -> lookdev/out/s1_300.jpg ... (30 frames a second)
    python3 scripts/sheet.py s1                          # one sheet of them
    bash scripts/job.sh a1 audio                         # audio/film_audio.py -> audio/mix.wav, if a sound or a time changed
    bash scripts/job.sh d1 draft                         # -> out/draft.mp4, the whole film
    python3 scripts/looks.py 12.5 14 18.2                # full-size frames at those seconds of the draft
    python3 scripts/scan.py out/draft.mp4                # must be clean

Check each note against the new draft at full size, and the shot before and after it. Any hand, face or word in a shot you touched: in its place, whole, spelled right, passing through nothing.
Finish with `out/draft.mp4`, `shots.json` and `NOTES.md` brought up to date, and `REVIEW.md`: under 90 words in plain English for the client, note by note what changed, and any note you could not do. If you cannot finish, say why in one plain sentence in `STUCK.md`.
