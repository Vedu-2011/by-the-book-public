# Person review

Run `npx tsx scripts/review-server.ts`. It prints a local address and opens the review page at that address in your browser.

The page shows 49 cards in order: 21 census passages where the two readers disagreed, the 8 handbooks in `docs/law-audit/person-read.md`, and 20 checked clear findings selected with seed `20261129`. It displays one card at a time. Choose Conflict, No conflict, or Cannot tell; keys 1, 2, and 3 do the same. Each answer saves right away to `bench/person/labels-vedhanth.csv` and the page resumes at the last card. A one-line note is optional.

The tool runs on this computer at `127.0.0.1` and stores the answers locally. The score command is `npx tsx scripts/review-score.ts`; it reports agreement with each reader on the 21 opposite-answer census rows and with the currently published decision on all applicable cards. `cannot tell` in a published possible finding is compared as Cannot tell. The person's answers do not update or publish findings; the planner decides what to do with them.

To rebuild the blind cards without starting the server, run `npx tsx scripts/review-build.ts`. The root `package.json` belongs to the lead lane, so this lane does not add the requested `npm run review` alias; the direct command above is equivalent. The planner can add an alias when the shared file is free.
