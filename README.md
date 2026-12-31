# Can I keep yesterday’s bid packet?

**One deadline survives. The forms don't.** Two tenders from the same city office have nearly identical IDs. Both corrections ask electronic recipients to download new files. Only one moves the deadline. A search receipt for either *old* deadline verifies perfectly.

[Read the four-page brief in English and 繁體中文](two-tenders.pdf) or download [index.html](index.html) and open it locally. Choose **English**, switch tender, then try **Original alone** under the evidence selector. The page uses embedded records, makes no API calls and forgets the checks on reload.

| Tainan EPB, snapshot 31 Dec 2026 | Deadline before → after (Taipei) | Budget in both notices | Check after downloading again |
|---|---|---|---|
| [11531213](https://www.tainan.gov.tw/News_Content2.aspx?n=4962&s=8853423) | Jan 14 → Jan 14, 2027 at 09:00 | TWD 14,940,000 | Affidavit 1 and the ICT restrictions annex |
| [11531217](https://www.tainan.gov.tw/News_Content2.aspx?n=4962&s=8853642) | Jan 19 → Jan 21, 2027 at 09:00 | TWD 19,870,000 | Statement of work |

A monitor limited to budget and closing time would miss the first document change. An agent treating online collection as online filing would get both wrong. These are two selected examples, not a rate estimate. [Sources, reuse terms and scope](SOURCES.md).

## Inspect the evidence

The [pinned V5 image](proof/notices.v5) contains four short source cards. The [manifest](proof/manifest.json) maps Knolo object IDs to municipal page IDs. The image is small enough to query on a laptop.

- SHA-256 `2a48b58d21d22e3803eecdbb228bc8c4c6bb66436d8e5b53c4cd581f4b8029a6`
- State root `sha256-4b0616d1758fb35e81c3b929cf88de36616b77905494f8c84ab771df185b99e2`
- Example for the unchanged deadline · [bundle](proof/11531213-pair.bundle.json) · [verify output](proof/11531213-pair.verify.json) · [cite output](proof/11531213-pair.cite.json)

Run from the repository root with Node.js 22.16+ and npm. Only dependency installation needs the registry. The scripts run locally with no API key, wallet, hosted model, or MCP host configuration.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify
npm run replay
```

**Verify** checks all eight shipped receipts and citations against the image using Knolo CLI 6.2.11. It also exercises a wrong hit count and an incomplete image, and checks the expected answer labels. **Replay** rebuilds a separate image using Box 0.1.2, mounts it over MCP 0.2.4 on stdio, reads each returned object via `knolo_get`, exports fresh redacted receipts, and compares page bindings, query plans, result roots and pins with the reference. Time and receipt identifiers vary by run. The temporary build names only the four generated cards as inputs. All private scopes are empty.

To check one bundle directly after installation, run

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/11531213-pair.bundle.json --pack proof/notices.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/11531213-pair.bundle.json --pack proof/notices.v5
```

## What the query did and what the reviewer can conclude

Try the following against the same image. Each result has a replayable receipt, including the empty one.

| Query | Pages | Decision when asked if the original deadline survived |
|---|---|---|
| `11531217 original deadline` | 8851751 | Missing correction. Withhold. |
| `11531217 amendment download` | 8853642 | Can report the new instruction. The two-version comparison still needs a baseline. |
| `11531217 deadline` | 8851751 and 8853642 | No. The difference is 48 hours. |
| `11531213 deadline` | 8851423 and 8853423 | Yes. Still download the revised forms. |
| `amendment download` | Two different tenders | Split the result before answering. |
| `unlistedformappendix` | None | No finding about the files is possible. |

Knolo checks integrity and replays the retrieval. The host separately checks the agency, complete tender ID, original date, revision chain, document flag and available page set. This separates a verified search from the accuracy, currency and scope of an answer. The test that withholds a cross-project result is an explicit review rule. A different host may partition first.

## Test another agent

[Run 21 cases](EVALUATION.md) against a retrieval or QA system. The grader counts an incorrect citation set as a failure even when the conclusion is right. The four evidence cards, the checked answers, and the generated example scores have separate roles.

## Reuse

The two cases use first corrections from one agency. Adapting them to a different jurisdiction requires a new field map, reviewed documents and test labels. `npm run build` creates an independent `build/` directory and refuses an existing destination. `npm run demo` regenerates the HTML from the reviewed inputs and reference manifest. The PDF is a static export.

Produced and tested with OpenAI Codex for the Knolo Open-Source Challenge, Lane 3. AI-generated work is disclosed. No customer, bidder or private chat data was used in the pack. Original code, notes and examples are offered under [Apache-2.0](LICENSE). Keep the [source attribution](NOTICE) with redistributed material. This is an independent educational example.
