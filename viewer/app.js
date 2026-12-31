const $ = id => document.getElementById(id)
let en = location.hash === '#en'
let index=0, mode='pair', done=[new Set(),new Set()]
const t = (z,e) => en ? e : z
const esc = x => String(x).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function anchor(row,caption) {
  return '<a rel="noreferrer noopener" href="'+esc(row.source)+'" target="_blank">'+esc(caption)+'</a>'
}
function stamp(iso) {
  return '<time datetime="'+esc(iso)+'">'+iso.slice(0,10).replaceAll('-','/')+'</time> <time>'+iso.slice(11,16)+'</time>'
}
function progress() {
  const n=done[index].size, total=$('checks').querySelectorAll('input').length
  $('progressText').textContent=t('勾選 '+n+' / '+total+' 項，僅本次保留',n+' / '+total+' ticked for this session')
}
function render() {
  const data=DB.cases[index], {before:a,after:b,topic,delta,hours}=data
  const title=t('招標更正核對單','Tender revision check')
  document.documentElement.lang=en?'en':'zh-Hant'
  document.title=title+' · '+b.case
  $('mast').textContent=title
  $('dateline').textContent=t('臺南市公開公告　截至 2026/12/31','Tainan City · 31 Dec 2026 snapshot')
  $('language').textContent=t('English','繁中')
  $('language').lang=t('en','zh-Hant')
  $('printname').textContent=t('列印本案','Print case')
  $('print').setAttribute('aria-label',$('printname').textContent)
  $('cases').setAttribute('aria-label',t('選擇標案','Choose a tender'))
  $('cases').innerHTML=DB.cases.map(({after,topic},i)=>'<button type="button" data-id="'+i+'" aria-pressed="'+(index===i)+'"><span>'+
      esc(t(topic.zh,topic.en))+'</span><small>'+after.case+'</small></button>').join('')
  const head=delta.due
    ? t('截標延後 '+hours/24+' 天，<mark>工作內容說明書也有改</mark>。','Two more days to file. <mark>The scope document changed.</mark>')
    : t('截標日沒變，<mark>兩份表件要重查</mark>。','Same deadline. <mark>Two forms to recheck.</mark>')
  const explanation=delta.due
    ? t('原訂 1 月 19 日收件，改為 1 月 21 日上午 9 時截止。已電子領標的廠商，請重新下載文件。','Bids are now due at 09:00 on 21 January instead of 19 January. The agency asks previous electronic recipients to download the documents again.')
    : t('預算和收件時間都維持原訂。更正公告仍請已電子領標的廠商重新下載文件。','The budget and submission time stayed the same. The agency still asks previous electronic recipients to download the documents again.')
  const row=(label,x,y,change,note='')=>'<tr><th scope="row">'+label+'</th><td>'+x+'</td><td class="'+(change?'changed':'')+'">'+y+(note?'<em>'+note+'</em>':'')+'</td></tr>'
  const cash=v=>'<span class="num">'+v.toLocaleString('en-US')+'</span>'
  const sourceA=t('原公告','Original'),sourceB=t('更正第 01 號','Revision 01')
  const tab='<table><thead><tr><th scope="col">'+t('核對項目','Field')+'</th><th scope="col">'+anchor(a,sourceA)+'</th><th scope="col">'+anchor(b,sourceB)+'</th></tr></thead><tbody>'+
    row(t('公告日','Notice date'),a.date.replaceAll('-','/'),b.date.replaceAll('-','/'),false)+
    row(t('截標','Bids due'),stamp(a.due),stamp(b.due),delta.due,delta.due?t('延後 48 小時','48 hours later'):t('時間未變','Unchanged'))+
    row(t('開標','Opening'),stamp(a.opening),stamp(b.opening),delta.opening)+
    row(t('預算（元）','Budget (TWD)'),cash(a.budgetTWD),cash(b.budgetTWD),delta.budget)+
    row(t('電子投標','Online filing'),t('不提供','Unavailable'),t('不提供','Unavailable'),false)+'</tbody></table>'
  const tasks=[
    t('已電子領標者，重新下載文件並標明版本。','If you already collected documents online, download the revised set and label it.'),
    ...b.items.map((item,i)=>t('核對「'+item+'」。','Check the '+topic.items[i].replace(/^(Affidavit|Statement)/,s=>s.toLowerCase())+'.')),
    delta.due ? t('將截標、開標行事曆改到 1 月 21 日。','Move both calendar reminders to 21 January.')
              : t('保留 1 月 14 日上午 9 時的收件期限。','Keep the 14 January, 09:00 filing deadline.')
  ]
  const tasklist=tasks.map((v,i)=>'<label class="check"><input type="checkbox" data-item="'+i+'" '+(done[index].has(i)?'checked':'')+'><span>'+esc(v)+'</span></label>').join('')
  const note=t('表中使用公告內日期。市府網頁另標示原件於 '+a.posted.slice(5).replace('-','/')+'、更正於 '+b.posted.slice(5).replace('-','/')+' 刊登。可線上領標，本案不提供電子投標。',
    'The table uses the dates inside the notices. The city posted the pages on '+a.posted+' and '+b.posted+'. Online collection does not enable online filing.')
  $('brief').innerHTML='<div class="issuer">'+t('臺南市政府環境保護局　','Tainan Environmental Protection Bureau · ')+b.case+'　'+
    esc(t(b.title,topic.en))+'</div><h1>'+head+'</h1><p class="lead">'+explanation+'</p>'+
    '<div class="split"><section><div class="kicker"><h2>'+t('公告前後對照','Two notices side by side')+'</h2><small>'+t('臺灣時間・新臺幣','Taipei time · UTC+08:00')+'</small></div>'+tab+
    '<p class="caption">'+note+'</p></section>'+
    '<section class="sheet"><h2>'+t('建議核對清單','Suggested handoff checks')+'</h2><div id="checks">'+tasklist+'</div>'+
    '<div class="progress"><span id="progressText" aria-live="polite"></span><button id="reset">'+t('清除勾選','Clear checks')+'</button></div>'+
    '<p class="early"><b>'+t('更正公告刊登前已投標或交郵？','Filed or mailed before the correction was posted?')+'</b>'+
    t('機關允許撤回報價或更正相關內容。若要辦理，請先向機關確認方式。','The notice allows withdrawal of the quotation or correction of relevant material. Confirm the procedure with the agency.')+
    '</p></section></div>'+
    '<div class="source"><span>'+t('資料來源','City sources')+'</span>'+anchor(a,t('市府原公告','Original notice'))+anchor(b,t('更正公告及附加說明','Correction and notes'))+
    '<span class="right">'+t('僅核對公開公告，未取得領標附件。','Public notices only. Bid files were not inspected.')+'</span></div>'+
    '<div class="printOnly">'+t('資料來源　臺南市政府環境保護局，案號 ','Tainan EPB, case ')+b.case+'<br>'+sourceA+'　'+esc(a.source)+'<br>'+sourceB+'　'+esc(b.source)+'<br>'+
    t('僅核對公開公告，未取得領標附件。','Public notices only. Bid files were not inspected.')+'</div>'
  progress()
  $('reset').onclick=()=>{done[index].clear();$('checks').querySelectorAll('input').forEach(c=>c.checked=false);progress()}
  $('checks').onchange=e=>{
    if(!e.target.matches('input')) return
    const i=+e.target.dataset.item
    if(e.target.checked) done[index].add(i); else done[index].delete(i)
    progress()
  }
  const labels={pair:t('同案兩版','Both notices'),original:t('只查到原公告','Original alone'),
    revision:t('只查到更正','Revision alone'),'both-projects':t('混入另一案','Mixed tenders'),absent:t('沒有命中資料','Empty search')}
  $('lab').innerHTML='<div class="lab-top"><div><h2>'+t('只給 AI 舊公告，會漏掉什麼？','What if an agent only finds the old notice?')+
    '</h2><p class="intro">'+t('切換查詢結果，看看哪些問題仍有證據可以回答。','Change the search results to see which claims the evidence supports.')+'</p></div>'+
    '<label>'+t('查到的資料','Retrieved evidence')+'<select id="trial">'+Object.entries(labels).map(([k,v])=>'<option value="'+k+'" '+(mode===k?'selected':'')+'>'+v+'</option>').join('')+
    '</select></label></div><div id="answer" class="answer" aria-live="polite"></div><details><summary>'+t('查看這次查詢的驗證紀錄','Inspect the recorded query')+
    '</summary><div id="receipts"></div></details>'
  $('trial').onchange=e=>{mode=e.target.value;showEvidence()}
  showEvidence()
  $('foot').innerHTML=t('本例依臺南市政府環境保護局原公告與第 01 號更正整理，含 AI 協作與編者建議。實際投標前，請至','This AI-assisted example compares the first two notices published by Tainan’s Environmental Protection Bureau. Check the ')+
    '<a href="https://web.pcc.gov.tw/" target="_blank" rel="noopener noreferrer">'+t('政府電子採購網','official procurement site')+'</a>'+
    t('確認有無後續異動，並核對正式招標文件。',' for later changes and review the official tender files before acting.')+' '+
    '<a href="https://www.tainan.gov.tw/cp.aspx?n=13612" target="_blank" rel="noopener noreferrer">'+t('市府資料使用說明','City reuse notice')+'</a>'
}
function showEvidence() {
  const item=DB.cases[index],r=item.trials[mode]
  const unavailable={
    'other-tender':t('結果混有另一案，先核對機關代碼與完整案號。','Two tender IDs are present. Separate by agency and full tender ID.'),
    'missing-baseline':t('只有更正版，缺少原公告，無法做雙版本比對。','This comparison requires the original record as well.'),
    'missing-correction':mode==='absent'?t('沒有查到可用資料。','No evidence was returned.'):t('只有原公告，沒辦法判斷後來改了什麼。','The original alone cannot establish what changed.')
  }
  const left = item.delta.due?t('原期限已變更，改為 1 月 21 日上午 9 時。','No. It moved to 21 January at 09:00.'):
    t('仍為 1 月 14 日上午 9 時。','Yes. It stays at 09:00 on 14 January.')
  const right=t('要。更正公告在附加說明中明列重新下載的要求。','Yes. The correction asks earlier electronic recipients to download again.')
  const part=(q,rec,good)=>'<div><strong>'+q+'</strong><b class="'+(rec.verdict==='unresolved'?'':'good')+'">'+
    (rec.verdict==='unresolved'?t('證據不足','Insufficient evidence'):good)+'</b>'+
    (rec.verdict==='unresolved'?unavailable[rec.reason]:t('依據市府頁面 ','City page IDs ')+rec.pages.join(' / '))+'</div>'
  $('answer').innerHTML=part(t('原訂截標日仍適用嗎？','Does the old deadline stand?'),r.old,left)+
    part(t('已電子領標者要重新下載嗎？','Download again if already collected online?'),r.download,right)
  const line = ['Query   '+r.query,'Hits    '+r.pages.length,'Receipt '+r.id,'Cite    '+r.cite,'Pack    '+DB.pin.sha256,'Root    '+DB.pin.stateRoot]
  $('receipts').innerHTML='<code>'+esc(line.join('\n'))+'</code><p>'+
    t('這是封存的 Knolo 查詢結果。驗證只檢查資料與查詢能否重現，答案還須依公告原文判讀。本頁切換不連網。',
      'This page uses recorded Knolo results offline. A receipt checks replay and integrity. The conclusions still depend on the notices and the review rules.')+'</p>'
}
$('cases').onclick=e=>{
  const b=e.target.closest('button')
  if(!b) return
  index=+b.dataset.id;render()
  $('cases').querySelectorAll('button')[index].focus({preventScroll:true})
}
$('print').onclick=()=>window.print()
$('language').onclick=()=>{en=!en;render()}
render()
