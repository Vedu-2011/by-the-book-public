# Minnesota blind census input

Input: `to-label.csv`. It has 13 unique passages from the draft clear findings and 39 other candidate passages. It contains no engine labels or answer hints. Do not label this file in this job.

The row order and blind IDs use fixed seed `190729`. Rows were deduplicated by source handbook and page; the other passages do not reuse a page represented by a clear finding. Passage text and page numbers come from saved extracted handbook text, and links point to the source handbook.

Frozen draft card commit: `7c494cef1ea921efe7b9661ecca3c26476da40bd` (`engine/cards/drafts/mn-recess.json`).
