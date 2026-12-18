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

## Method call rule (18 Dec 2026)
Just before a method is called on an object (for example `response.json()`):
1. a dashed box blinks 3 times around the object's name in the code **and** around the box that holds the object (`const response`);
2. then a dashed box blinks 3 times around the method in the code (`.json()`) **and** around the part of the object it works on (`body → bytes in memory`).

The method stage also blinks every place the method takes its data from (in the await canvas: Promise 1's `body → bytes in memory` and the bytes in Playwright's memory).

Code: `await methodCall(fly,{object:['cRecv','vResp'],method:['cMeth','vResp.body','p1.body','memBytes']})`.
- Code anchors can hold smaller anchors: `{name:'cJson',text:'response.json()',parts:[{name:'cRecv',text:'response'},{name:'cMeth',text:'.json()'}]}`.
- Every box that shows a marked value registers `<box>.<word>`, e.g. `vResp.body`.
- Runs on the video clock, so the slider shows it exactly. Settings: `DEFAULTS.blinkTimes`, `DEFAULTS.blinkCycleMs`.

## Perfect arrows option (18 Dec 2026)
Set `CFG.arrowEngine="perfect"` to draw arrow curves with perfect-arrows by Steve Ruiz (MIT, included in the library). Our rules still pick where each arrow starts and ends; perfect-arrows only draws the curve. Off by default. Settings: `DEFAULTS.perfect`.
