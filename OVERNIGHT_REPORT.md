# SeatScope overnight run — report

Timebox: started 23:32, acceptance checks met and the run ended at about 00:10 (well inside four hours).
Local preview: http://localhost:5860 (production build).

## Reopen the preview
```
cd ~/Desktop/seatscope
./build.sh                     # rebuild (also refreshes the Claude preview copy)
npx vite preview --port 5860   # or: npm run dev  -> http://localhost:5173
```

## Checkpoints (git, local only)
- `ca99b1d` baseline before the run
- `cbc834a` motion fixes: fade-only shell, aisle camera path, persistent lights, shader precompile
- `d2d3997` photographic sky + HDRI lighting, Magnific cloud deck, cockpit glazing, window seals, fabric normals, seat cameras
- `f410e30` row zoom, lighting balance, tidier homepage overlay
- `2596c71` shades open, longer reveal, screenshots and clip

## What changed
**Motion and interaction**
- Reproduced the roof pop/clipping. On seat entry the shell closed after about 250 ms, while the camera was still overhead, so the camera flew through the crown. Reproduced two hitches: 83 ms on seat entry and 117 ms on returning to the hero.
- The upper shell now only fades: opaque to clear over 700 ms, kept rendered until the fade completes, reversible. Its materials stay in the transparent pass, so a fade never recompiles a shader. In the reveal it follows scroll.
- Collision-free camera paths:
  - On seat entry the camera drops through the open roof into the aisle behind the seat; the shell closes only once it is inside.
  - Seat-to-seat moves travel along the aisle.
  - On exit the camera steps into the aisle, waits for the fade, then rises.
- Hitches removed:
  - Cabin lights are always mounted; adding them later changed the light count and recompiled every material.
  - Post-processing settings are constant; changing them rebuilt the passes.
  - The cabin is always mounted, and shaders compile once on load.
- Selecting seats never replays the reveal. Rapid previews, back/preview toggles and resizes all settle coherently.

**Photoreal shots**
- Sky and light: Poly Haven "Kloofendal 48d Partly Cloudy (Pure Sky)" HDRI (CC0).
  - It is rolled in `blender/hdri_web.py` so the sun sits front-left at 48°.
  - It drives the image-based lighting and the visible sky, with the directional sun matched to its brightest point.
- Cloud deck: two Magnific-generated seamless cloud-top photos at different scales, about 420 m below, with aerial-perspective haze, plus a few cumulus towers well below the wing. Nothing sits at wing level.
- Model (`blender/build_velora.py`, from the shared spec):
  - Shaped windscreen and side windows in a dark frame band.
  - Rubber seals around recessed passenger windows.
  - Seat UVs in metres.
  - Softer, padded seat shapes.
- Materials: woven-fabric normal map at physical scale; paint roughness and tone variation; distinct glass, rubber, metal and plastic.
- Seat-eye cameras:
  - Window: own window and the wing.
  - Middle: neighbour and window.
  - Aisle: down its own row.
- Row zoom (+/−/Fit, and the wheel in the booking cabin) for close inspection.
- Blender Cycles reference renders: `screenshots/blender-ref/`.

## Verification (headless Chrome, real GPU via Metal)
- Production build passes.
- All 168 seats are unique, and each preview camera reaches that seat's eye. Checked on both the booking cabin and the homepage demo.
- Alignment: for all 56 window seats a ray passes out through the seat's own window and is blocked between windows.
- Booking flow by clicks and keyboard: 2D keyboard selection, compare, preview and Esc, validation, review, payment, confirmation, ticket. Same fee throughout (9F ₹549).
- Homepage seat carries into booking (22F pre-selected).
- Frame timing before and after on the same path:
  - Before: 83 ms and 117 ms spikes.
  - After: every segment max 17 ms, zero long frames.
- Black-canvas stress (243 frames): none dark. "Context lost" console lines appear only on deliberate unmount when leaving a 3D page.
- Narrow 390 px pass: search, header, reveal, demo with bottom sheet, compare, 2D map.

Evidence: `screenshots/overnight/` (exterior, cutaways, four seat-eye views, narrow sheet, Blender reference), and `screenshots/overnight-clip.gif` (forward/reverse scroll, the fade, fast seat changes, seat entry and return). Test scripts are in `qa/`.

## Magnific credits
270 credits (two 2k texture images). Balance before: 13,345.

## Known gaps
- The narrow-screen seat-eye view is small between the section card and the bottom sheet.
- The fuselage still reads slightly clean next to a photo (no grime or weathering).
- Cabin has no passengers.
- Figma: deferred to a later session at Vijay's request. The full Figma plugin still needs sign-in via `/mcp`.
