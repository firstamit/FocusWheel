# Animation library

**animkit/components.js is THE animation library** (React + htm). It is one fixed file: it is changed here, in place,
and never saved under a new name. Every animation copies this file in, so the rules live in code:

- arrows: tip just outside the box, left/right edge, outer box for a box inside a box, two curve handles per arrow
- pipes: two pipes (out and back) into holes in the box and the server; the out pipe goes on inside the box and opens downward into the inner box (inner={into,above}); packets take pipePath()
- player: works like a video (useVideoPlayer): the slider sets the exact moment, nothing plays by itself
- progress line on time, time left; pause default 2 s; speed list
- check(): finds arrows inside boxes, overlapping boxes, cut-off text (for a Playwright test)

animkit/animkit.js is the older plain-JavaScript library (18 Dec 2026). It is still used by the Promise animation
and will be retired once that animation is moved to components.js.
