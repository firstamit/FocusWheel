# Animation library

**animkit/components.js is THE animation library** (React + htm). It is one fixed file: it is changed here, in place,
and never saved under a new name. Every animation copies this file in, so the rules live in code:

- arrows: tip just outside the box, left/right edge; a value arrow goes from the exact value box to the exact value box (not the big box around it); two curve handles per arrow,
  two end squares to snap either end onto any box; a chosen shape is used on every step
- pipes: two pipes (out and back) into holes in the box and the server; the out pipe goes on inside the box and opens downward into the inner box (inner={into,above}); packets take pipePath()
- flights: a moving thing is an exact copy of itself (fly('@copy:name')); every "=" uses assign(), which flies the exact value along the arrow that joins the two places
- player: works like a video (useVideoPlayer): the slider sets the exact moment, nothing plays by itself
- progress line on time, time left; pause default 2 s; speed list
- check(): finds arrows inside boxes, overlapping boxes, cut-off text (for a Playwright test)

animkit/animkit.js is the older plain-JavaScript library (18 Dec 2026). It is still used by the Promise animation
and will be retired once that animation is moved to components.js.
