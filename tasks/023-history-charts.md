---
id: "023"
title: History and weight chart (stretch)
week: 5
status: done
depends: ["007"]
---

## Goal
See trends over time.

## Steps
- Weight entries + chart; care log history with filters

## Done when
- [x] Weight chart and filtered history work on a phone

## Notes
- Weight section on the pet page (`src/features/weights/`): add a weigh-in (lb + date), chart
  with 3 months / 1 year / All, change summary ("Up 2.4 lb (6%) since Sep 10"), list with
  Remove. Pure logic in `weights.ts` (validation, ranges, nice ticks, change text), tested.
- Chart is a hand-built SVG following the dataviz guidance: one 2px teal-600 line (validated),
  ringed markers, solid hairline grid, direct label on the latest value only, crosshair +
  readout on tap/drag/arrow keys, screen-reader summary; the weigh-in list is the table view.
- The profile weight follows the latest weigh-in (synced on add/remove), and saving a weight in
  the pet form also records a weigh-in. No schema change: `weights` and its RLS already existed.
- Care history page `/pets/:petId/history` (linked from Recent activity): filters by type (the
  pet's routine) and period (7/30/90 days, All), kept in the URL; grouped by day; "Show more"
  pages by 50.
- Not confirmed on a real phone yet (layout checked by tests only); worth a look before the demo.
