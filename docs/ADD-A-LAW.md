# Add a rule card in 10 steps

A new card is code, a saved legal source, scope decisions, tests, and a measured release gate. Keep the card `draft` and out of published data until every step is checked. The planner owns the decision about which law to research; builders do not choose new laws on their own.

1. **Write the question and boundary.** Record the exact handbook wording the project will check, the state, covered grades and school types, relevant years, exceptions, and what the card will not decide. Put candidate sources and questions in the planning notes.
2. **Read the official law.** Open the current official state statute or agency source. Follow amendments, effective dates, sunset dates, cross-references, and definitions that affect the rule. Do not copy the legal rule from memory or a secondary summary.
3. **Save and cite the source.** Add the retrieved official text to `engine/laws/` with its official URL and fetch date in the file. Add the source and any contextual references to `docs/SOURCES.md`. If the wording or effective date cannot be confirmed, stop and leave the card draft.
4. **Write a plain-language analysis.** Explain what a conflict might look like, what is not a conflict, exceptions and uncertainty. Keep the phrase “appears to conflict with” and say that the app does not give legal advice. Have the planner decide whether the rule is narrow enough to test.
5. **Create the card.** Add one JSON file under `engine/cards/` with jurisdiction, official citation, saved text path, effective/sunset dates, grade and charter scope, trigger terms, context window, overrides, ignore terms, reader question, and English/Spanish family-facing explanation. Keep it `draft` until gates pass.
6. **Add card examples.** Add positive and negative passages in the card's own `tests` section. Cover the difficult boundaries: exceptions, older years, grades outside scope, pasted statutory text, table formatting, negation, and missing context. Use fictional names and short made-up text in tests.
7. **Test the deterministic checks.** Add unit tests under `tests/engine/` for retrieval, quote-in-text, personal-data rejection, scope, year, overrides, and the final decision. Test clear, possible, and omitted outcomes. Use replay fixtures so tests never call a paid API.
8. **Label an accuracy set before tuning.** Freeze a sample set and have a person label it independently. Keep the tuning/dev set separate from the hidden set. Record every miss and calculate precision, recall, and enough decided examples to meet the project's gate. Do not write or alter human labels as a builder.
9. **Run the release gate.** Run typecheck, unit tests, lint, and build. Run the card benchmark on saved answers. Do not publish if the frozen precision gate drops below the project's allowed threshold or if the test sample is too small. If the card changes website behavior, also run the browser smoke and accessibility checks.
10. **Publish with a traceable snapshot.** After review and the required integration lock, switch the card to `on`, rebuild the applicable `public-data/live/` files, verify the source links and counts, and document the date, tested set, misses, and limits. Keep the public result separate from draft research. Merge into `next` only after the gate; production `main` still requires Vedhanth's explicit “merge.”

## Leave the card off when

- An official source or effective date is uncertain.
- The rule needs facts the app cannot reliably read from handbook text.
- The positive and negative examples do not separate the rule from its exceptions.
- The frozen-set gate fails or has too few decisions.
- A quote cannot be tied back to its page and source file.
