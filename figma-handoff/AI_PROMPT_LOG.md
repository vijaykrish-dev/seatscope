# SeatScope — AI prompt and improvement log

Tool: Claude Code (Opus 5.5). Session date: 10 Dec 2026. Submit this session's conversation link alongside this log.

| # | Prompt / instruction | What the AI did | Improvement found in testing |
|---|---|---|---|
| 1 | Project brief: build SeatScope (React + React Three Fiber), every seat selectable and previewable | Created one shared aircraft spec (`src/data/aircraft.js`) and seat model (`src/data/seats.js`, 168 seats, 28 rows, 3–3) used by the 3D cabin, 2D map, comparison and booking | — |
| 2 | Original aircraft with a separately controllable shell, wing and cabin | Built the Velora V-180 procedurally: lofted fuselage, window belt cut with one window per row, swept airfoil wing, engines, tail; the upper shell is its own group that lifts and fades | Cockpit was one black band → split into side and front windscreens; box winglet → swept fin |
| 3 | Seat preview derived from seat position | `previewCamera(seat)` computes eye and target from `seat.pos` only | First views were too close to the window; moved the window-seat eye inboard and aimed it down |
| 4 | Window seat must show the wing where geometry puts it | Wing-view label (`ahead`/`over`/`trailing-edge`…) computed from the same wing numbers | Over-wing window showed only a sliver → raised the wing root and lowered the window line in the shared spec, so the exterior and cabin still agree |
| 5 | Verify every seat | Headless-Chrome script previews all 168 seats with reduced motion and checks the camera reaches each seat's eye, the badge and ID | 168/168 pass; 4 early misses were frame-timing lag during warm-up, fixed with a retry |
| 6 | Keyboard 2D map, fallback, reduced motion | ARIA grid with arrow keys, Home/End, Enter; error boundary falls back to 2D; reduced motion snaps the camera and shell | Map overflowed past row 25 → resized cells so all 28 rows fit at 1400 px |
| 7 | Scroll-linked intro, search always available | Scroll orbits the camera; a compact search bar appears once the form scrolls away | — |
| 8 | Cabin-open sequence | Camera starts on the exterior, rises overhead, then the shell lifts after 700 ms | Portrait screens choose a nose-up overhead framing |
| 9 | Full mock booking | Search → results/filters/details → fare → seat → traveler + baggage → review → mock payment → confirmation → ticket | End-to-end test confirmed the 9F fee (₹549) matches on every step |
| 10 | Figma assignment | Connector lacked write tools → produced FIGMA_SPEC.md, 1400×920 screen references, renders and icon SVGs | Blocked: needs the Figma plugin connector signed in |
