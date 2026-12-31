# Evaluate page selection and answers

Use this as a small, repeatable acceptance test. An agent must answer each claim with a verdict and cite the smallest required set of municipal pages. The packet is bilingual. Claims and instructions are in English.

```sh
node scripts/eval.mjs prompts > prompts.jsonl
node scripts/eval.mjs reference | node scripts/eval.mjs score
```

The second command is a **grader self-test**. Passing it demonstrates that the reference key round-trips through the scorer. It measures no outside model.

Give only one prompt at a time to a system under test. Do not supply the repository, the answer key or the other questions. These are public fixtures, so any new benchmark for deployment should use fresh held-out notices. Save one JSON object per line in `answers.jsonl`, then run

```sh
node scripts/eval.mjs score answers.jsonl
```

A response format example with fictitious IDs is

```json
{"id":"T99","verdict":"supported","pages":["8000001","8000002"]}
```

The emitted prompts use T01 to T21. Verdicts are `supported`, `contradicted`, or `unresolved`. Page IDs are strings. Page order does not matter. Missing answers, excessive citation sets, and confident conclusions on incomplete evidence are failures. Unknown IDs, duplicates and malformed verdicts stop the run. Exit status is nonzero on any failure. An exact score of 21/21 applies only to this small case set, under this review policy.

The [labels](cases/questions.json) are separate from the generated notes in the image. Expected citations follow the [field comparator](src/revision.mjs). [Page coverage](src/coverage.mjs) requires both records for a comparison and the selected revision for a direct correction instruction. Results mixing two tenders must be split before use. A claim beyond the notices remains unresolved even if retrieval succeeded. To inspect a difficult result, match its trial to [the manifest](proof/manifest.json), then open the matching receipt and the [municipal source](SOURCES.md).

### Sharing safely

The walkthrough in [prove.mjs](scripts/prove.mjs) runs a local `knolo_search`, reads its own receipt ID, exports it with `--redact`, and verifies and cites the bundle. The runner checks the caller is absent and the public query is retained. A redacted receipt still reveals the query. Never share a receipt for a private question. If you need a shareable example, ask a new, public question against a publishable image and export that separate receipt.
