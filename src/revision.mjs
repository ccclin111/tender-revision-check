// This conservative comparator handles an original notice and its first correction.
// It reports what the supplied pair supports. Every public-facing date uses Taipei time.
export const asOf = '2026-12-31'
export const agency = '臺南市政府環境保護局'
export const city = page => 'https://www.tainan.gov.tw/News_Content2.aspx?n=4962&s=' + page +
  (page === '8851423' ? '&sms=9866' : '')

function check(ok, code) {
  if (!ok) throw new Error(code)
}

export function roc(value, kind = 'date') {
  const formats = { date: /^(\d{3})\/(\d{2})\/(\d{2})$/,
    posted: /^(\d{3})-(\d{2})-(\d{2})$/,
    time: /^(\d{3})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2})$/ }
  const match = typeof value === 'string' && formats[kind]?.exec(value)
  check(match && +match[1] > 0, 'invalid ROC ' + kind)
  const [, yy, mm, dd, hh, mi] = match
  const iso = (+yy + 1911) + '-' + mm + '-' + dd
  const parsed = new Date(iso + 'T00:00:00Z')
  check(Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === iso,
    'invalid calendar date')
  if (kind !== 'time') return iso
  check(+hh < 24 && +mi < 60, 'invalid time')
  return iso + 'T' + hh + ':' + mi + ':00+08:00'
}

export function normalize(row) {
  check(row && /^\d{7}$/.test(row.page) && typeof row.page === 'string', 'source id')
  check(typeof row.agency === 'string' && /^\d+(\.\d+)+$/.test(row.agency), 'agency')
  check(typeof row.case === 'string' && /^\d{8}$/.test(row.case), 'tender id')
  check(typeof row.title === 'string' && row.title.trim().length > 0, 'title')
  check(Number.isSafeInteger(row.budgetTWD) && row.budgetTWD >= 0, 'budget')
  check(['electronicCollection', 'electronicSubmission'].every(k => typeof row[k] === 'boolean'),
    'delivery fields')
  const date = roc(row.date), posted = roc(row.posted, 'posted')
  const due = roc(row.due, 'time'), opening = roc(row.opening, 'time')
  check(date <= due.slice(0, 10) && due <= opening, 'time order')
  return { ...row, date, posted, due, opening, source: city(row.page) }
}

export function compare(rows, snapshot = asOf) {
  check(Array.isArray(rows) && rows.length === 2, 'expected exactly one pair')
  check(/^\d{4}-\d{2}-\d{2}$/.test(snapshot) &&
    Number.isFinite(Date.parse(snapshot)) && new Date(snapshot).toISOString().startsWith(snapshot), 'snapshot date')
  const [a, b] = rows.map(normalize).sort((x, y) => x.date.localeCompare(y.date))
  check(a.agency === b.agency && a.case === b.case, 'wrong tender')
  check(a.title === b.title, 'title differs, review manually')
  check(a.page !== b.page, 'duplicate source')
  check(!Object.hasOwn(a, 'revision') && !Object.hasOwn(a, 'originalDate') &&
    b.revision === '01', 'not a complete first revision')
  check(roc(b.originalDate) === a.date && a.date < b.date, 'broken original date link')
  check(b.date <= snapshot && a.posted <= snapshot && b.posted <= snapshot, 'later than snapshot')
  check(a.electronicCollection === b.electronicCollection &&
    a.electronicSubmission === b.electronicSubmission, 'channel change needs review')
  check(typeof b.filesChanged === 'boolean', 'missing document flag')
  check(Array.isArray(b.items) && b.items.every(i => typeof i === 'string' && i.trim()) &&
    b.items.length === new Set(b.items).size, 'review changed items')
  check(b.filesChanged === (b.items.length > 0), 'document detail inconsistent')
  check(['unstated', 'electronic-collectors'].includes(b.refresh), 'unknown download clause')
  if (b.refresh === 'electronic-collectors') {
    check(b.filesChanged && b.electronicCollection, 'contradictory download clause')
  }
  check(['unstated', 'withdraw-quote-or-correct'].includes(b.earlier), 'unknown earlier filing clause')
  const hours = (Date.parse(b.due) - Date.parse(a.due)) / 3600000
  return {
    before: a, after: b, hours,
    delta: { due: hours !== 0, opening: a.opening !== b.opening, budget: b.budgetTWD !== a.budgetTWD,
      files: b.filesChanged },
    // Keep observation separate from a reviewer's conditional recommendation.
    refresh: b.refresh, earlier: b.earlier, snapshot,
    headlineWouldMiss: !hours && b.budgetTWD === a.budgetTWD && b.filesChanged
  }
}

export function pairs(rows) {
  const byId = Map.groupBy(rows, row => row.agency + ':' + row.case)
  return Array.from(byId.values(), group => compare(group))
    .sort((x,y) => x.after.case.localeCompare(y.after.case))
}

// A reviewer can verify one statement at a time, including assertions often
// suggested by an agent that has only seen a date or a stale retrieval.
export function assess(pair, claim) {
  const {before: a, after: b, delta, earlier, refresh} = pair
  const both = [a.page, b.page], latest = [b.page]
  const test = (ok, cited = both) => ({verdict: ok ? 'supported' : 'contradicted', pages: cited})
  const unknown = {verdict:'unresolved', pages:[]}
  switch (claim) {
    case 'oldDeadlineStillApplies': return test(!delta.due)
    case 'noDocumentChange': return test(!delta.files, latest)
    case 'electronicFiling': return test(b.electronicSubmission, latest)
    case 'sameBudget': return test(!delta.budget)
    case 'downloadAgain': return refresh === 'electronic-collectors' ? test(true,latest) : unknown
    case 'mayCorrectEarlierMail': return earlier === 'withdraw-quote-or-correct' ? test(true,latest) : unknown
    case 'mustWithdraw': case 'oldBidRejected': case 'formTextVerified':
    case 'noLaterNotice': case 'additionalCharge': return unknown
    default: throw new Error('unknown claim')
  }
}

export const topics = {
  '11531213': {
    en: 'Air incidents, joss paper and smoke assessment',
    zh: '空污應變與判煙',
    items: ['Affidavit 1 in the bidding instructions and supplements',
      'ICT restrictions consent / undertaking in Annex 1 to the contract template’s special declaration']
  },
  '11531217': {
    en: 'Stationary sources and permit checks',
    zh: '固定污染源與許可比對',
    items: ['Statement of work']
  }
}

export const shortTime = iso => iso.slice(0, 16).replace('T',' ')

export function queries(pair) {
  const id = pair.after.case
  return [
    {name:id + '-original', q:id + ' original deadline', pages:[pair.before.page]},
    {name:id + '-revision', q:id + ' amendment download', pages:[pair.after.page]},
    {name:id + '-pair', q:id + ' deadline', pages:[pair.before.page, pair.after.page]}
  ]
}

export function cards(pair) {
  const id = pair.after.case
  const topic = topics[id]
  const download = pair.refresh === 'electronic-collectors'
  const earlier = pair.earlier === 'withdraw-quote-or-correct'
  check(topic && topic.items.length === pair.after.items.length, 'review item translation')
  return [pair.before, pair.after].map((r, index) => {
    const amended = index === 1
    const labels = [
      [id, amended ? 'Amendment ' + r.revision : 'Original', 'deadline', amended && download ? 'download' : ''].filter(Boolean).join(' '),
      'Page ' + r.page + ' | ' + agency + ' | ' + r.agency,
      r.title + ' | ' + topic.en,
      'Notice ' + r.date + ' | website post ' + r.posted + ' | Taipei (UTC+08:00)',
      'Deadline ' + shortTime(r.due) + ' | opening ' + shortTime(r.opening),
      'Budget TWD ' + r.budgetTWD + ' | electronic collection ' + (r.electronicCollection ? 'yes' : 'no') +
        ' | electronic filing ' + (r.electronicSubmission ? 'yes' : 'no')
    ]
    if (amended) {
      labels.push('Refers to the notice dated ' + pair.before.date + '. Files changed: ' + (r.filesChanged ? 'yes' : 'no') + '.')
      for (const [i, name] of r.items.entries()) labels.push(name + ' | ' + topic.items[i])
      if (download) labels.push('Previous electronic collectors are asked to download the documents again.')
      if (earlier) labels.push('Those who submitted or mailed before the correction was posted may withdraw their quote or correct relevant material.')
      labels.push('No attached file contents or automatic rejection decision established here.')
    } else {
      labels.push('Historical baseline only. This record alone cannot establish whether the forms remain current.')
    }
    labels.push('Tainan City Government | ' + r.source)
    return {page:r.page, text:labels.join('\n') + '\n'}
  })
}
