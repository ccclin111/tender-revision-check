# Evidence and boundaries

The public notices are from the **Tainan City Government, Environmental Protection Bureau (臺南市政府環境保護局)**, agency code `3.95.15`. Snapshot taken 31 December 2026, Taiwan time. [Municipal website reuse notice](https://www.tainan.gov.tw/cp.aspx?n=13612). Only selected facts, document names, short labels, translations and independently written summaries are included. No vendor or agency contacts, bid schedules with personal identifiers, logos, full website archives or purchased attachments are part of the pack.

| Tender | Record | Date inside the notice | Website posting | Municipal record |
|---|---|---|---|---|
| 11531213 | Original | 2026-12-15 | 2026-12-14 | [8851423](https://www.tainan.gov.tw/News_Content2.aspx?n=4962&s=8851423&sms=9866) |
| 11531213 | Correction 01 | 2026-12-28 | 2026-12-24 | [8853423](https://www.tainan.gov.tw/News_Content2.aspx?n=4962&s=8853423) |
| 11531217 | Original | 2026-12-17 | 2026-12-16 | [8851751](https://www.tainan.gov.tw/News_Content2.aspx?n=4962&s=8851751) |
| 11531217 | Correction 01 | 2026-12-29 | 2026-12-28 | [8853642](https://www.tainan.gov.tw/News_Content2.aspx?n=4962&s=8853642) |

### Recheck the original fields

1. Match 機關代碼 and 標案案號 on both notices. In the correction, compare 原公告日 with the first notice’s 機關自定公告日. The website’s separate 刊登日期 serves a different purpose. Year 115 in the ROC calendar is 2026. Year 116 is 2027. Local time is UTC+08:00.
2. Compare 預算金額, 截止投標 and 開標時間 separately. In both cases opening is at 14:00 and submission closes at 09:00 on the corresponding day. Check 是否提供電子領標 and 是否提供電子投標 separately as well.
3. Inspect 是否異動招標文件 and the end of 附加說明 in each correction. Both ask previous electronic collectors to download again. For bids already submitted or mailed before the correction was posted, the notices describe an option to withdraw the quotation or correct relevant content. Confirm the precise procedure and any borderline filing date with the agency. The example makes no decision about individual eligibility, invalidity, payment, or a bidder’s legal obligations.
4. The documents named in the first correction for 11531213 concern an affidavit and an ICT restriction form. The first correction for 11531217 names the statement of work. The actual attachments were not obtained. The changes inside them, potential later versions and the status of any particular bid remain unknown. Consult the [official procurement site](https://web.pcc.gov.tw/) before using any real tender.

### Optional local source check

Save the four public HTML pages listed above under their numeric page IDs, for example `8851423.html`, in a separate folder. Then run

```sh
python3 -I -B scripts/source_check.py /path/to/four-local-pages
```

This optional standard-library check reads those local files, selects only the fact fields, checks the two change descriptions against the chosen anchors and compares the result with [notices.json](cases/notices.json). It stops if a field is absent, ambiguous or different. Source URLs are assembled from the page IDs. The checker is specific to these four records. Markup changes may require review. It does not fetch the pages, test their authenticity, certify the English summaries or validate that no later notice exists. The documents in `proof/` support offline reproduction without the raw pages.

The source declaration authorizes reuse with attribution and describes exceptions. Keep the municipal attribution, distinguish commentary from the official wording, and preserve the original meaning. The city has not endorsed this project.
