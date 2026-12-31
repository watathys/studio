# How it is drawn: in 3D

You build this film in 3D: places, people on cards, light, a camera. The style then paints each frame. The story, the acting and the shots are yours; what changes with the style is which colours, shapes and
light come out well. `LOOK.md` says that, and wins over this file where they differ. The machinery is `src/engine/`: add to it when you must, do not rewrite it.

- **Judge every frame as it comes out**, in its style. A thing the style swallows (a thin thread on a wall of nearly the same colour, small print, pale on pale)
  is not there: make it bigger, or give it a colour or tone that stands apart.
- Use the look's own ink and people, so the film works in its style and could be painted in another:
  `import { PEOPLE, inked } from '../../engine/people'`. `PEOPLE.ink` is the only outline colour. Draw animals and creatures on `inked(canvas.getContext('2d')!)`,
  and stroke each outline right after filling its shape. No black sticks of your own for arms.
- Arms, legs and hands that reach, hold or sit are 3D: `hands` and `seat` in `f.put`, `f.grip`, `f.bigHand` (cheat sheet). They take the person's sleeve and skin by themselves. A finger,
  palm or wrist you draw yourself with `tube` needs the part `'hand'`, or it comes out as sleeve.
- Cut-outs of people and animals write alpha 0.98 in their `normalMaterial` (`PERSON` in `engine/people.ts`; the cast and the limbs do so already): that is how a style knows people from the set. Things write 1.0.
- People differ by `skin` too (a `skin` colour in the cast's spec) when the style draws skin; leave it out and the style's own is used. A family shares one.
- Heads differ in `headW` and `headH` (0.8 to 1.4), `headShape`, `hairStyle`, `eyeGap` and `eyeScale`. Background people keep plain proportions.
- The camera shake `hand` follows the mood: 0.2 to 0.4 in a calm film, 0.6 to 0.8 in a steady one, 0.8 to 1 in a lively one.

## The picture

- **Light.** Warm and motivated, with contrast: lamps that pool, a window's sunbeam, a blue evening with lit windows. No flat noon light, no brown
  murk. The main person's face is the brightest thing in the frame. If the thumbnail looks dark on a phone, it is too dark. Vary it: a morning, a
  lamp-lit evening and a blue night in one film, when the story allows.
- **Dress every place** as if someone lives there: on the wall at least three things the camera can see (a shelf with things on it, a picture, a clock, hooks with coats, a calendar), one thing that glows or lets light in, one thing near the lens.
- **Surfaces.** (Unless `LOOK.md` says otherwise.) `paint()` everything bigger than a prop: wood, boards, stone, brick, tiles, wallpaper, felt, rugs. No bare flat walls. Shelves with things
  on them, a lamp, a plant, a coat on a hook, a drawing on the fridge.
- **Full frames.** Something near the lens, the people, and something behind them. An empty wall or floor over a third of the frame fails.
- **Medium shots.** People fill a third to a half of the width; the camera at chest height (1.2 to 1.4 m), at least 2.6 m away; `aperture` 1.5 to 3.
  Wide only to show a place or how many. Close only for a page, a screen, a hand with a thing in it.
- **The thing the line is about is whole in the frame** and big. The frame is narrow: about 0.42 x the distance wide at fov 40, about 0.55 x at fov 52.
- **The camera moves as the mood says, and never zooms.** An arc, a side track, a crane down, a tilt that follows the action, a slow pull back: how much and how fast is in "Mood".
  Never two the same in a row, never a push-in or a snap zoom (`steady()` guards this; leave it on). It passes through nothing: check both
  ends of each move against walls, ceiling and people.
- **Cuts.** As the mood says. Hard cuts inside a place or `joinAt` for one continuous take; a dissolve when time passes, and between places in a calm film.
  Between two people on the phone, before a joke, or in the first five seconds, cut: two heads on top of each other kill the timing. Never cut to the same place from
  nearly the same angle.
- **Keep the edges clear.** Faces, hands and words stay out of the top 9 %, the bottom 24 % and the right 11 %: Instagram covers them. Captions sit at 70 % of the
  height: no face or readable word behind them.

## Things that always look broken

- **Flicker**: two faces in one plane. Keep surfaces 5 mm apart, labels and pictures 1 cm in front of what they sit on, `far` as near as the set allows.
- A sign behind its own backing box renders black. A label with `depthWrite: false` is blurred by the depth of field.
- Light shafts across a person. Glowing signs whose words burn out: glow about 0.7, a dark outline round the letters.
- Whites that burn out: a tablecloth, a page, a plate or a pale animal near a lamp turns into a glowing blob. Give pale things a colour of about 0.75, keep lamps
  away from them, and lower that place's exposure until folds, feathers and written words can be seen.
- Dust, steam and smoke drawn as solid balls. Use soft, see-through puffs that fade, few and behind the face, or leave them out.
- A person who passes close to the lens fills the frame: keep them out of the camera's path.
- Moving `InstancedMesh` props need `frustumCulled = false`.
