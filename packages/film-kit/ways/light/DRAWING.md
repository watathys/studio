# How it is drawn: threads of light

This film is built in 3D, in metres, and nothing in it has a surface: there are only thin soft lines of light, thousands of them, laid over the forms. Inside each form is a dark shape that hides what is behind it. The camera is a real one, with a lens that blurs what is not in focus.

## The picture

- **One place is one stage.** Build it once with `place(air, (n) => ...)`, then make several shots in it. Work out where things stand on paper first: the ground is y 0, the lens looks along -z, a person is 1.4 to 1.8 high.
- **Portrait is narrow.** At a distance d with `wide: 30` you see 0.53 d high and 0.3 d wide. A person of 1.6 m from head to foot needs 4 m; head and shoulders 2 m; a leaping whale of 10 m needs 20 m. `wide: 45` for landscapes.
- **Lamps make the place visible.** Everything with `lit` is nearly black until a lamp (`n.lamp(i, at, power, hue, soft)`) is near. Set them in `live`, every frame, where the shining things are: on the flame, on the bird, inside the whale (four or five along its body). Power: 0.3 for a candle's reach, 1 for a room, 3 for a house, 7 or more at sea. Ten at most.
- **Three depths**: something near and dark or blurred at the edge (grass, a gunwale, a table edge), the actor, and far things that glow (stars, windows, the horizon).
- **Put people where they would be**: on a chair behind a table, not inside it; feet on the ground (`land` has a height: use the same function for the feet, the trees and the house).

## How it moves

- Everything is always a little alive: water, hair (`wind`), flames (`flame`), leaves. Birds and whales follow a path you write as a function of time or metres.
- **Light first, then the thing.** Let a glow or a trail arrive before what it belongs to.
- `drawn` from 0 to 1 over 0.8 to 1.5 s is the best way to bring something new: light draws it. Use it for houses, words, a map, a person who is remembered.
- `eye` is a function of the shot's own k: give `from` and `at` each a slow eased move. Never start or stop hard.

## Things that always look broken

- A face closer than 1.6 m, from below, or with a lamp right on it.
- A hand target further than 0.6 m from the shoulder: the arm just stretches straight. Hands that rest on a table need its height (0.74 + 0.04) and a `z` in front of the person.
- `width` too large: neon tubes. Too few threads: a wire frame. Halve the width and double the threads.
- Lamps that are too strong: the water and the table turn white. Look at every place in a still.
- A big animal that ends at the edge of the picture for the whole shot. Move the camera back.
- A thing with `lit` far from any lamp: it is there, but nobody sees it.
