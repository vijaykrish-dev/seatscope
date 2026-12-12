# SeatScope

Fictional flight-booking demo (Zoho Schools "From Idea to Web"): see your seat, and the view from it, before you pay.

```
npm install
npm run dev        # http://localhost:5173
./build.sh         # production build + copy to the Claude preview folder (port 5860)
```

- `src/data/aircraft.js`: single airframe spec (scale, wing, rows) used by both the exterior and the cabin
- `src/data/seats.js`: the one seat model (168 seats); `previewCamera(seat)` derives every eye-level view
- `src/three/`: procedural Velora V-180 (separate upper shell, wing, cabin, tail), sky, clouds, camera rig
- `src/screens/`: search → results → fare → seats → traveler → review → payment → confirmation/ticket
- `figma-handoff/`: Figma build spec, 1400×920 screen references, aircraft renders, icon SVGs, AI prompt log

All airline, fare, traveler and payment data is fictional. Seat views are labelled "Illustrative preview".

## Aircraft model (Blender)
`blender/build_velora.py` builds `public/models/velora.glb` from `blender/spec.json`, which is exported from `src/data/aircraft.js`, so the model, cabin and seat data share one set of numbers:
```
node blender/export-spec.mjs
/Applications/Blender.app/Contents/MacOS/Blender -b --python blender/build_velora.py -- blender/spec.json public/models/velora.glb
```
Parts are named by group: `Hull_*` (static), `Upper_*` (shell, lining and bins that lift away), `Wing_*`, `Engine_*`, `Tail_*`, `Cabin_*`, `SeatPart_*` (seat templates instanced for all 168 seats).
