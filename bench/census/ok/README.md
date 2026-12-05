# Oklahoma blind census input

Input: `to-label.csv`. It has 7 unique passages from the draft clear findings and 21 other candidate passages. Only source handbooks marked 2026–27 or later were eligible. It contains no engine labels or answer hints. Do not label this file in this job.

The row order and blind IDs use fixed seed `190730`. Rows were deduplicated by source handbook and page; the other passages do not reuse a page represented by a clear finding. Passage text and page numbers come from saved extracted handbook text, and links point to the source handbook.

Frozen draft card commit: `f52ba56a74849d2b69b85b92e7963d0a7c9882aa` (`engine/cards/drafts/ok-recess.json`).
