# SeatScope — Figma build specification

Status: **the Figma file is not created yet.** This session's Figma connector had no write tools (`create_new_file` and `use_figma` were missing), and the full Figma plugin server needed sign-in. The spec below plus `screens/`, `renders/` and `icons/` are everything needed to build the file. Once the connector is authorised, an AI session can build it directly from this spec.

## File setup
- New Figma Design file: **SeatScope — From Idea to Web**
- Page 1 **Screens**: 4 sections, 20 frames (each **1400 × 920**), plus 1 **Assets** frame
- Page 2 **Renders**: the PNGs from `renders/` as image fills
- Font: **Zoho Puvi** for all text (Regular 400, Medium 500, Semibold 600, Bold 700)

## Tokens (create as Figma variables, collection "SeatScope")
| Token | Value | Use |
|---|---|---|
| ink | #0E1630 | text, dark buttons, flight context bar |
| ink-2 | #3C4562 | secondary text |
| ink-3 | #6B7390 | muted text |
| line | #E2E6EF | borders |
| bg | #F4F6FB | page background |
| surface | #FFFFFF | cards |
| coral | #FF5B45 | primary action, selected seat |
| teal | #19B4A6 | compared seat |
| navy | #16215C | Velora tail livery |
| seat-front | #2B3A7A | front-cabin seats |
| seat-exit | #2D6F7E | extra-legroom seats |
| seat-std | #56627E | standard seats |
| radius-card | 14 | cards |
| radius-btn | 10 | buttons and inputs |

Type scale: Display 52/54 Bold · H1 28 Bold · H2 22 Bold · H3 17 Bold · Body 15/22 Regular · Label 12 Semibold uppercase +2% · Small 13.

## Shared components
- **Top bar** (1400×64): logo, 5-step stepper (Flights, Seat, Traveler, Review, Pay)
- **Flight context bar** (1400×62, ink): route · date · flight + aircraft · times · fare · [3D cabin | 2D map] toggle
- **Button**: Primary (coral), Dark (ink), Ghost (white with line border); sizes 44 and 34
- **Seat (2D)**: 24×24, radius 7/7/5/5; variants zone = front / exit / standard; state = default / hover / selected / compare
- **Seat panel** (380 wide): zone badge, seat-ID tile (64, coral), type, price, fact list, actions, confirm button
- **Price summary**: rows plus total

## Sections and frames
| Section | # | Frame | Reference | Key content |
|---|---|---|---|---|
| Search | 1 | Home | screens/01 | hero copy, 3D aircraft render (renders/exterior-hero) behind, search card |
| | 2 | Airport selection | 01 + open list | From field open: searchable list of 8 sample airports |
| | 3 | Date selection | 01 + calendar | December 2026 calendar, 24 Dec selected |
| | 4 | Travelers | 01 + popover | 1 adult · Economy (demo supports one traveler) |
| Flight choice | 5 | Results | screens/05 | 6 Velora flights, sort tabs, filter rail |
| | 6 | Filters | screens/06 | Morning + 1-stop filters applied |
| | 7 | Flight details | screens/07 | expanded card: aircraft, on-time rate, bags, seats left |
| | 8 | Fare selection | screens/08 | Lite / Value (most chosen) / Flex |
| Seats | 9 | Aircraft exterior | screens/09 + renders/exterior-top | closed aircraft before the shell lifts |
| | 10 | Cabin cutaway | screens/10 + renders/cutaway-overhead | overhead view with the shell lifted; seat panel empty state |
| | 11 | 2D seat map | screens/11 | 28 rows × A–F, wing band, 14A selected |
| | 12 | Window preview | screens/12 + renders/seat-eye-14A | "Illustrative preview" badge; seat 14A over the wing |
| | 13 | Aisle preview | screens/13 + renders/seat-eye-8D | seat 8D |
| | 14 | Seat comparison | screens/14 | 14A vs 25C table, differing rows highlighted |
| Booking | 15 | Traveler details | screens/15 | form plus summary |
| | 16 | Baggage | screens/16 | +10 kg selected |
| | 17 | Booking review | screens/17 | flight, seat 14A, traveler, price |
| | 18 | Mock payment | screens/18 | card form, "Mock payment · no charge" badge |
| | 19 | Confirmation | screens/19 | booking reference, seat fee paid |
| | 20 | Ticket | screens/20 | boarding pass with seat 14A |

Keep the seat ID and fee identical on frames 10–20 (14A · ₹449 on the Value fare).

**Assets frame**: all 27 icons from `icons/` (24×24, stroke 1.8, ink) as components named `icon/<name>`, the logo, the seat component set and the color swatches.

## Prototype connections (On click → Navigate to, Smart animate 400 ms ease-out)
1→2 From field · 2→3 choose MAA→DEL · 3→4 choose date · 4→5 Search flights · 5→6 Filters · 6→7 Flight details · 7→8 Select · 8→9 Continue with Value · 9→10 after 800 ms (shell lifts) · 10→11 2D map tab · 11→10 3D cabin tab · 10/11→12 View from seat (14A) · 12→10 Back to map · 10→13 seat 8D → View from seat · 10→14 Compare · 14→12 View 14A · 14→15 Confirm · 15→16 · 16→17 Continue · 17→18 Continue to payment · 18→19 Pay · 19→20 View ticket · 20→1 Book another trip.

## Bottom-toolbar talking points (use examples from this file)
- **Move (V)**: reposition the seat panel inside frame 10
- **Frame (F)**: frames are 1400 × 920; sections group the four stages
- **Rectangle and shapes (R)**: seat tiles and the boarding-pass stub
- **Pen (P)**: the wing band and nose outline on the 2D map
- **Text (T)**: Zoho Puvi type scale
- **Comment (C)**: review notes on the comparison frame
- **Actions / Dev Mode toggle**: inspect token values for handoff
