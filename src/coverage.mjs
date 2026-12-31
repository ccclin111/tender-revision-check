import {assess, queries} from './revision.mjs'

// Use the set of pages actually returned by one query. Neither the age of the receipt
// nor a high relevance score makes the first hit the governing notice.
export function coverage(pair, retrievedPages, claim) {
  const expected = assess(pair, claim)
  const allowed = [pair.before.page, pair.after.page]
  const unknown = reason => ({verdict:'unresolved',reason})
  if (retrievedPages.some(page => !allowed.includes(page))) return unknown('other-tender')
  if (!expected.pages.length) return unknown('outside-the-notice')
  if (!expected.pages.every(page => retrievedPages.includes(page))) {
    return unknown(retrievedPages.includes(pair.after.page) ? 'missing-baseline' : 'missing-correction')
  }
  return {...expected,reason:'checked-fields'}
}

export function drills(pairs) {
  return [
    ...pairs.flatMap(queries),
    {name:'both-projects', q:'amendment download', pages:pairs.map(pair=>pair.after.page)},
    {name:'absent', q:'unlistedformappendix', pages:[]}
  ]
}
