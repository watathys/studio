# How it is drawn: by hand, on a page

This film has no 3D. Every shot is a drawing on a page of 1080 x 1920 that you make again for every frame, with a 2D pen. The style turns your drawing into the finished picture (paper, print, bleed,
light) and has its own people, things, captions and scene change. So the film looks right when you **use the style's own tools and colours**, and wrong the moment you draw things the way another style would.

## The picture

- **One idea a picture.** You see the thing the line is about in half a second, at arm's length, on a phone. If it is small, make it bigger; if it is lost, take something else away.
- **Big and small.** One thing is large, the rest is clearly smaller. Six things of the same size are a pattern, not a picture. Next shot, another size: a whole street, then one face, then a hand.
- **Depth without 3D**: something far, something in the middle, something near that is cut off by the edge, each in its own strength of colour. Draw from far to near.
- **Where things go.** The floor people stand on is at y 1200 to 1340. Faces and hands stay between y 180 and 1300 and left of x 960. The captions stand at about y 1424 (`LOOK.md` says so if they are elsewhere):
  nothing that must be seen lies under them, and only ground, floor or water below them, because Instagram covers the lowest quarter. Fill that quarter all the same: it is part of the page.
- **Fill the page as the style fills it.** Some styles want a full picture, some an empty one; `LOOK.md` says which. An empty page by choice has one strong thing on it, never a small lonely one by accident.
- **The outline test.** Fill the main person black in your mind: can you still tell what they are doing? Arms away from the body, a bent back, a lifted knee. If not, change the pose, not the detail.
- **Draw what the script needs.** The style has some things ready; most of yours will be new. Draw them from a few big shapes with the style's own pen, look at them alone at full size once, then use them. A dog is a chest, a head, ears
  and four legs in the right places; look at the outline before you add the fur.
- **The client's screen** goes through `screen` (cheat sheet): the phone, the hand and the line round it in the style, what is on the glass drawn to its real layout. Nearly upright and large, never bent.

## How it moves

- **Everything in the picture is alive, at different speeds.** The person acts, something answers (a scarf, a tail, a lamp, water), the far things drift. A picture in which only one thing moves looks like a slide.
- **A move has a start, a middle and an end**: a small move the other way first, the move, a little too far, then rest. `between(a, b, k)` with an ease does it. Nothing slides from pose to pose at one speed.
- **People who go somewhere walk**: `walk(phase)`, the phase from the way they have come (a step is about 0.4 of their height), so the feet do not slide.
- **The camera is the page.** A pan or a drift shifts the far, middle and near things by different amounts: `at(c, -d * 0.4, 0, {}, ...)` for far, `* 1` for the ground, `* 1.6` for near. A pull back or a rise is the same with `s` or `y`.
  Never a zoom towards someone. Draw the scene wider than the page so no edge comes into view. How much, the mood says: calm 10 to 40 px a second, steady 40 to 120, lively faster and with the action.
- **Scene changes**: `enter` on the shot that comes in is the style's own change. Use it where the place or the time changes; inside a place, a hard cut to another size. In a calm film give it 0.7 to 1.1 s, in a lively one 0.3 to 0.45 s.
  In the middle of a change both shots are drawn: a shot must still look right a little before its `a` and after its `b`.
- **From one picture into the next**: the best changes carry a shape. The moon becomes the plate, the ball becomes the head. Plan at least two of those.

## Things that always look broken

- **Arms and legs**: an elbow that bends the wrong way, a hand that ends in the air next to the cup, a leg through a table. Look at every pose at full size once. `elbow: -1` for arms that go up.
- **A person inside a table.** The order is always: chair back, person, table, then hands, plates and things on the table. The table top covers the body from the waist down, over its whole width; a jacket drawn over the table top
  puts the person in the middle of it. The same for a desk, a counter, a car door, a boat's side, a fence.
- **A person in front of a line** (horizon, table, wire) with the line running through the face: draw the person after it, or, in styles with separate plates for colour and line, use the tool that covers both.
- **Jumps**: a random number that changes with every frame makes a shape shiver. Give each thing its own fixed `seed`, and use `rng(seed)`, `hash1(i)` or `noise1(t)`, never `Math.random`.
- **Things that pop in**: they are there when the shot starts, they come in from outside the page, or they are drawn, unfolded or opened the way this style brings things in.
- **Small print.** Lettering smaller than 34 px cannot be read on a phone. Sentences go through `lines`, never past the edge of what they stand on.
- **The same pose twice.** The style's own person with other hair is not another picture. Change what the body does.
- A drawing that stops at the edge of the page during a pan; a floor that ends above the bottom of the page.
