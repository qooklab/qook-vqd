const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
function load(file, mocks = {}) {
  const name = path.resolve(__dirname, '..', file), mod = new Module(name, module);
  mod.filename = name; mod.paths = Module._nodeModulePaths(path.dirname(name));
  const original = mod.require.bind(mod);
  mod.require = id => Object.hasOwn(mocks, id) ? mocks[id] : /usage-log$/.test(id) ? { logUsage: async () => {}, pruneUsage: async () => {}, visitorOf: () => ({}) } : id === './pinned-stocks' ? load('lib/pinned-stocks.ts') : original(id);
  mod._compile(ts.transpileModule(fs.readFileSync(name, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText, name);
  return mod.exports;
}
const model = load('lib/research-model.ts');
const dartErrors = load('lib/dart-errors.ts');
const sharedTiming = load('lib/request-timeout.ts');
function snapshot(patch = {}) {
  const year = new Date().getUTCFullYear() - 1;
  return {version: 1, year, checkedAt: new Date().toISOString(), basis: 'DART 연결 3년', dividends: Array.from({length: 5}, (_, i) => ({year: year-4+i, dps: 100+i*25, receipt: null})), retired: 200, issued: 9800, retirementReceipt: null, shareReceipt: null, fundamentals: [0,1,2].map(i => ({year:year-2+i,roe:12+i,receipt:null})), base: {profit_score:10,balance_score:8,growth_score:6}, errors: [], ...patch};
}
const quote = {code:'000270',price:1000,per:6,pbr:.5};
test('unknown amounts are never converted to a zero payout or zero cancellation', () => {
  for (const value of [null, undefined, '', ' ', '-', 'N/A', '1,000원']) assert.equal(model.numeric(value), null);
  assert.equal(model.numeric('0'),0); assert.equal(model.numeric('(1,000)'),-1000);
  assert.equal(model.retirementData([],[],false).retired,null);
});
test('latest report revisions win and share classes cannot leak across tickers', () => {
  const row = (stock_knd, thstrm, frmtrm, lwfr) => ({se:'주당 현금배당금(원)', stock_knd, thstrm, frmtrm, lwfr});
  const reports = [{year:2023,rows:[row('보통주','100','90','80')]},{year:2025,rows:[row('보통주','150','140','110'),row('우선주','170','160','130')]}];
  assert.deepEqual(model.dividendHistory(reports,2025,false).map(x=>x.dps),[80,90,110,140,150]);
  assert.deepEqual(model.dividendHistory(reports,2025,true).map(x=>x.dps),[null,null,130,160,170]);
  reports[1].rows.push(row('우선주2','9','9','9'));
  assert.equal(model.dividendHistory(reports,2025,true)[4].dps,null);
});
test('a newer missing value does not turn into a positive dividend-history score', () => {
  const s=snapshot(); s.dividends[2].dps=null;
  assert.equal(model.deriveResearch(quote,s).fields.dividend_history_score,null);
  s.dividends=s.dividends.map(x=>({...x,dps:0}));
  assert.equal(model.deriveResearch(quote,s).fields.dividend_history_score,0);
});
test('treasury totals are not counted again together with detail and subtotal rows', () => {
  const rows=[{stock_knd:'보통주',acqs_mth1:'배당가능이익',acqs_mth3:'장내직접취득',change_qy_incnr:'200'},{stock_knd:'보통주',acqs_mth3:'소계',change_qy_incnr:'200'},{stock_knd:'보통주',acqs_mth1:'총계',change_qy_incnr:'200'},{stock_knd:'우선주',acqs_mth1:'총계',change_qy_incnr:'900'}];
  const result=model.retirementData(rows,[{se:'보통주',istc_totqy:'9,800'}],false);
  assert.equal(result.retired,200); assert.equal(result.issued,9800);
  assert.equal(model.deriveResearch(quote,snapshot(result)).fields.buyback_score,8);
  rows[2].change_qy_incnr='-'; assert.equal(model.retirementData(rows,[],false).retired,null);
});
test('valuation and dividend yield follow current price while cached source facts stay unchanged', () => {
  const s=snapshot(); const old=model.deriveResearch(quote,s);
  assert.equal(old.fair,2000); assert.equal(old.fields.buy_price,1600); assert.equal(old.fields.margin_score,15);
  assert.equal(old.fields.dividend_yield,20);
  const next=model.deriveResearch({...quote,price:2000,per:12,pbr:1},s);
  assert.equal(next.fair,2000); assert.equal(next.fields.dividend_yield,10); assert.equal(next.fields.margin_score,6);
  assert.equal(s.dividends[4].dps,200);
});
test('losses and nonpositive equity ratios do not invent a fair entry price', () => {
  for(const [per,pbr] of [[-1,.5],[6,0],[null,.5],[0,.5]]) {
    const result=model.deriveResearch({...quote,per,pbr},null);
    assert.equal(result.fields.margin_score,null); assert.equal(result.fields.buy_price,null);
  }
});
test('profitability proxy requires all three years and shows that it is not a moat assessment', () => {
  const s=snapshot(); let r=model.deriveResearch(quote,s);
  assert.equal(r.fields.moat_score,4); assert.match(r.evidence[9],/해자 자체를 검증한 점수가 아닙니다/);
  s.fundamentals[1].roe=null; assert.equal(model.deriveResearch(quote,s).fields.moat_score,null);
});
test('cache expires on version/year boundary; partial source failures have a short cooldown', () => {
  const now=Date.now();
  assert.equal(model.researchFresh(snapshot(),now),true);
  assert.equal(model.researchFresh(snapshot({checkedAt:new Date(now-8*86400000).toISOString()}),now),false);
  assert.equal(model.researchFresh(snapshot({year:2000}),now),false);
  assert.equal(model.researchFresh(snapshot({checkedAt:new Date(now-16*60000).toISOString(),errors:['timeout']}),now),false);
  assert.equal(model.decodeResearch('[dart-score-v2] legacy'),null);
  assert.equal(model.decodeResearch(JSON.stringify(snapshot())).version,1);
});
function serviceHarness({cached=null, annualError=null, scores=null, fisis=null}={}) {
  const writes=[], calls=[], row={...quote,profit_score:6};
  let note=cached ? JSON.stringify(cached) : null;
  const client={from:table=>({
    select:()=>({eq:()=>({maybeSingle:async()=>({data:table==='stock_latest' ? row : {note},error:null})})}),
    upsert:async data=>{writes.push({table,data});if(table==='dart_financial_cache')note=data.note;return {error:null};},
    update:data=>({eq:async()=>{writes.push({table,data});return {error:null};}})
  })};
  const research=load('lib/research.ts',{
    './db':{db:()=>client},'./dart-errors':dartErrors,'./research-model':model,'./request-timeout':sharedTiming,
    './fisis':{solvency:async()=>fisis?fisis():null},
    './financial-score':{financialScores:async(code,force,year)=>scores?scores(year):({profit_score:10,balance_score:8,growth_score:6,note:'DART 연결',fundamentals:snapshot().fundamentals})},
    './dart':{findCorp:async()=> '00106641',dartAnnual:async(endpoint,corp,year)=>{
      calls.push(endpoint); if(annualError) {const error=typeof annualError==='function' ? annualError(endpoint,year) : annualError; if(error)throw error;}
      if(endpoint==='alotMatter')return [{se:'주당 현금배당금(원)',stock_knd:'보통주',thstrm:'100',frmtrm:'90',lwfr:'80'}];
      if(endpoint==='tesstkAcqsDspsSttus')return [{stock_knd:'보통주',acqs_mth1:'총계',change_qy_incnr:'200'}];
      return [{se:'보통주',istc_totqy:'9800'}];
    }}
  });
  return {research,writes,calls};
}
test('collection persists source evidence and all new fields without requiring a database migration', async()=>{
  const old=process.env.DART_API_KEY; process.env.DART_API_KEY='test';
  try {
    const h=serviceHarness(); const [a,b]=await Promise.all([h.research.updateResearch('000270'),h.research.updateResearch('000270')]);
    assert.equal(a,b); assert.equal(h.calls.length,4);
    const cached=h.writes.find(w=>w.table==='dart_financial_cache');
    assert.equal(model.decodeResearch(cached.data.note).retired,200);
    const latest=h.writes.find(w=>w.table==='stock_latest').data;
    for(const key of ['dividend_yield','dividend_history_score','buyback_score','moat_score','margin_score','buy_price'])assert.equal(typeof latest[key],'number');
    const again=await h.research.updateResearch('000270'); assert.equal(again.retired,200); assert.equal(h.calls.length,4);
  } finally {if(old===undefined)delete process.env.DART_API_KEY;else process.env.DART_API_KEY=old;}
});
test('before the new annual report is filed, the previous fiscal year keeps being evaluated',async()=>{
  const old=process.env.DART_API_KEY; process.env.DART_API_KEY='test';
  const latest=model.latestReportYear(), asked=[];
  const noData=new dartErrors.DartApiError('DART','013');
  try {
    assert.equal(model.latestReportYear(Date.UTC(2027,0,2)),2026);
    // A snapshot collected in December stays valid across 1 January instead of expiring all at once.
    assert.equal(model.researchFresh(snapshot({year:latest-1}),Date.now()),true);
    assert.equal(model.researchFresh(snapshot({year:latest-2}),Date.now()),false);
    const h=serviceHarness({
      scores:year=>{asked.push(year);return year===latest?{note:latest+'년 자료 없음',unavailable:true}:{profit_score:10,balance_score:8,growth_score:6,note:'DART 연결',fundamentals:snapshot().fundamentals};},
      annualError:(endpoint,year)=>year===latest?noData:null,
    });
    const result=await h.research.updateResearch('000270',true);
    assert.deepEqual(asked,[latest,latest-1]);
    assert.equal(result.year,latest-1); assert.deepEqual(result.errors,[]); assert.equal(result.base.profit_score,10);
    assert.equal(result.dividends[4].year,latest-1); assert.equal(result.dividends[4].dps,100); assert.equal(result.retired,200);
    const saved=h.writes.find(w=>w.table==='stock_latest').data;
    assert.equal(saved.profit_score,10); assert.equal(typeof saved.dividend_yield,'number'); assert.equal(typeof saved.dividend_history_score,'number');
    // A total outage for the latest year must not replace a stored previous-year snapshot with blanks.
    const stored=snapshot({year:latest-1});
    const down=serviceHarness({cached:stored,scores:()=>{throw new sharedTiming.UpstreamTimeoutError('DART',12000);},annualError:new sharedTiming.UpstreamTimeoutError('DART',10000)});
    const kept=await down.research.updateResearch('000270',true);
    assert.equal(kept.year,latest-1); assert.equal(kept.retired,stored.retired); assert.deepEqual(kept.dividends,stored.dividends); assert.ok(kept.errors.length>0);
  } finally {if(old===undefined)delete process.env.DART_API_KEY;else process.env.DART_API_KEY=old;}
});
test('quota errors do not persist a fake empty research result',async()=>{
  const old=process.env.DART_API_KEY; process.env.DART_API_KEY='test';
  try {
    const h=serviceHarness({annualError:new dartErrors.DartApiError('DART','020')});
    await assert.rejects(h.research.updateResearch('000270'),e=>e.status==='020');
    assert.equal(h.writes.length,0);
  } finally {if(old===undefined)delete process.env.DART_API_KEY;else process.env.DART_API_KEY=old;}
});
test('a slow annual source retries once without treating the timeout as no dividend',async()=>{
  const old=process.env.DART_API_KEY;process.env.DART_API_KEY='test';
  const seen=new Set(); const timing=sharedTiming;
  try {
    const h=serviceHarness({annualError:(endpoint,year)=>{const key=endpoint+year;if(seen.has(key))return null;seen.add(key);return new timing.UpstreamTimeoutError('DART',10000);}});
    const result=await h.research.updateResearch('000270');
    assert.equal(h.calls.length,8);assert.deepEqual(result.errors,[]);assert.equal(result.dividends[4].dps,100);
  } finally {if(old===undefined)delete process.env.DART_API_KEY;else process.env.DART_API_KEY=old;}
});
test('ROE uses annual net profit and average beginning/end total equity on a consistent basis',async()=>{
  const financial=load('lib/financial-score.ts',{
    './db':{db:()=>({from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})}),upsert:async()=>({error:null})})})},
    './dart-errors':dartErrors,'./request-timeout':sharedTiming,'./stocks':load('lib/stocks.ts'),
    './dart':{findCorp:async()=> '00106641',dartFinancials:async()=>[
      {sj_div:'IS',account_id:'dart_OperatingIncomeLoss',thstrm_amount:'100'},
      {sj_div:'IS',account_id:'ifrs-full_ProfitLoss',thstrm_amount:'150'},
      {sj_div:'BS',account_id:'ifrs-full_Equity',thstrm_amount:'1,100',frmtrm_amount:'900'},
      {sj_div:'BS',account_id:'ifrs-full_Liabilities',thstrm_amount:'500'},
    ]}
  });
  const r=await financial.financialScores('000270');
  assert.deepEqual(r.fundamentals.map(f=>f.roe),[15,15,15]);
});
test('new authenticated research mode runs DART collection without requesting KIS or exposing a secret', async()=>{
  let calls=0; const secret=process.env.CRON_SECRET;process.env.CRON_SECRET='test-secret';
  const route=load('app/api/refresh/route.ts',{
    '@/lib/resolve-stock':{resolveStock:async()=>['기아','000270']},'@/lib/db':{db:()=>({from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{price:10000},error:null})})})})})},
    '@/lib/kis':{quote:async()=>{throw Error('KIS should not be called');}},
    '@/lib/financial-score':{},'@/lib/research':{updateResearch:async()=>{calls++;return snapshot();}},
    '@/lib/request-timeout':load('lib/request-timeout.ts'),'@/lib/dart-errors':dartErrors,
  });
  try {
    const request=auth=>new Request('http://localhost/api/refresh',{method:'POST',headers:{'content-type':'application/json',...(auth?{authorization:'Bearer test-secret'}:{})},body:JSON.stringify({code:'000270',mode:'research'})});
    assert.equal((await route.POST(request(false))).status,401);assert.equal(calls,0);
    const response=await route.POST(request(true));assert.equal(response.status,200);assert.equal(calls,1);
    assert.equal((await response.json()).ok,true);
  } finally {if(secret===undefined)delete process.env.CRON_SECRET;else process.env.CRON_SECRET=secret;}
});

const ratio=(patch={})=>({kind:'cet1',value:13.45,baseMonth:'202609',company:'하나금융지주',checkedAt:new Date().toISOString(),...patch});
test('financial issuers are scored on their regulatory capital ratio, never on a debt ratio',()=>{
  const bank=patch=>model.deriveResearch(quote,snapshot({base:{profit_score:10,balance_score:null,growth_score:6},...patch}));
  let r=bank({solvency:ratio()});
  assert.equal(r.fields.balance_score,10); assert.match(r.evidence[7],/2026\.09 보통주자본비율\(CET1\) 13\.45%.*FISIS\(금융감독원\) 금융회사 경영정보/);
  assert.deepEqual([12.99,11,10.5,8,7.9].map(value=>bank({solvency:ratio({value})}).fields.balance_score),[8,6,4,2,0]);
  assert.deepEqual([210,175,150,149,100,99].map(value=>bank({solvency:ratio({kind:'kics',value})}).fields.balance_score),[10,8,6,4,2,0]);
  // An unconfirmed ratio stays unassessed, and a general company keeps its debt-ratio score.
  assert.equal(bank({solvency:ratio({value:null,baseMonth:null,detail:'미확인'})}).fields.balance_score,null);
  assert.equal(bank({}).fields.balance_score,null);
  assert.equal(model.deriveResearch(quote,snapshot({solvency:ratio()})).fields.balance_score,snapshot().base.balance_score);
});
function fisisHarness(tables){
  const asked=[]; const original=global.fetch;
  global.fetch=async url=>{
    const u=new URL(url), endpoint=u.pathname.split('/').pop().replace('.json',''); asked.push(endpoint+':'+(u.searchParams.get('partDiv')||u.searchParams.get('lrgDiv')||u.searchParams.get('listNo')));
    const answer=tables(endpoint,u.searchParams);
    return {ok:true,json:async()=>answer.err_cd?{result:answer}:{result:{err_cd:'000',err_msg:'정상',list:answer}}};
  };
  const fisis=load('lib/fisis.ts',{'./research-model':model,'./request-timeout':sharedTiming});
  return {fisis,asked,restore:()=>{global.fetch=original;}};
}
test('FISIS lookup finds codes by name, takes the latest plausible quarter and maps preferred shares to the issuer',async()=>{
  const old=process.env.FISIS_API_KEY; process.env.FISIS_API_KEY='k'.repeat(32);
  const now=Date.UTC(2026,11,5);
  const h=fisisHarness((endpoint,q)=>{
    if(endpoint==='companySearch')return q.get('partDiv')==='L'?[{finance_cd:'0011111',finance_nm:'(구)하나금융지주[폐]'},{finance_cd:'0012222',finance_nm:'하나금융지주'}]:[{finance_cd:'0013333',finance_nm:'삼성화재해상보험'}];
    if(endpoint==='statisticsListSearch')return [{list_no:'SL001',list_nm:'임직원현황'},{list_no:'SL050',list_nm:q.get('lrgDiv')==='L'?'자본적정성 지표':'지급여력비율 현황'}];
    if(endpoint==='accountListSearch')return q.get('listNo')!=='SL050'?[]:[{account_cd:'A',account_nm:'총자본비율'},{account_cd:'B',account_nm:'보통주자본비율'},{account_cd:'K1',account_nm:'지급여력비율(경과조치 전)'},{account_cd:'K2',account_nm:'지급여력비율(경과조치 후)'}];
    assert.equal(q.get('term'),'Q'); assert.equal(q.get('startBaseMm'),'202506'); assert.equal(q.get('endBaseMm'),'202612');
    return q.get('accountCd')==='B'?[{base_month:'202606',account_cd:'B',a:'13.10'},{base_month:'202609',account_cd:'B',a:'13.45'},{base_month:'202612',account_cd:'B',a:'-'}]
      :[{base_month:'202609',account_cd:q.get('accountCd'),a:'25,300,000',b:'280.8'}];
  });
  try {
    const bank=await h.fisis.solvency('086790',now);
    assert.equal(bank.value,13.45); assert.equal(bank.baseMonth,'202609'); assert.equal(bank.company,'하나금융지주'); assert.equal(bank.account,'보통주자본비율');
    const insurer=await h.fisis.solvency('000815',now);
    assert.equal(insurer.kind,'kics'); assert.equal(insurer.value,280.8); assert.equal(insurer.account,'지급여력비율(경과조치 후)');
    const calls=h.asked.length; await h.fisis.solvency('086790',now);
    assert.equal(h.asked.length,calls+1); // code tables are reused; only the ratio is requested again
    assert.equal(await h.fisis.solvency('005930',now),null); assert.equal(await h.fisis.solvency('138040',now),null);
    delete process.env.FISIS_API_KEY; assert.equal(await h.fisis.solvency('086790',now),null);
  } finally {h.restore(); if(old===undefined)delete process.env.FISIS_API_KEY;else process.env.FISIS_API_KEY=old;}
});
test('FISIS failures are explicit: unknown tables stay unassessed and provider errors never expose the key',async()=>{
  const old=process.env.FISIS_API_KEY; process.env.FISIS_API_KEY='secret-key-value';
  const none=fisisHarness(endpoint=>endpoint==='companySearch'?[{finance_cd:'0012222',finance_nm:'하나금융지주'}]:[]);
  try {
    const r=await none.fisis.solvency('086790'); assert.equal(r.value,null); assert.match(r.detail,/비율 항목을 찾지 못했습니다/);
  } finally {none.restore();}
  const denied=fisisHarness(()=>({err_cd:'010',err_msg:'미등록 인증키'}));
  try {
    await assert.rejects(denied.fisis.solvency('086790'),e=>e.code==='010'&&/미등록 인증키/.test(e.message)&&!e.message.includes('secret-key-value'));
  } finally {denied.restore(); if(old===undefined)delete process.env.FISIS_API_KEY;else process.env.FISIS_API_KEY=old;}
});
test('collection stores the capital ratio, scores it, and keeps the stored ratio when FISIS fails',async()=>{
  const old=process.env.DART_API_KEY; process.env.DART_API_KEY='test';
  const scores=()=>({profit_score:10,growth_score:6,note:'DART 연결 · 금융업 재무 건전성은 미평가',fundamentals:snapshot().fundamentals});
  try {
    const h=serviceHarness({scores,fisis:()=>ratio()});
    const saved=await h.research.updateResearch('000270',true);
    assert.equal(saved.solvency.value,13.45); assert.deepEqual(saved.errors,[]);
    assert.equal(h.writes.find(w=>w.table==='stock_latest').data.balance_score,10);
    const down=serviceHarness({scores,cached:saved,fisis:()=>{throw Error('FISIS [900]: 정의되지 않은 오류');}});
    const kept=await down.research.updateResearch('000270',true);
    assert.equal(kept.solvency.value,13.45); assert.match(kept.errors.join(),/건전성: FISIS \[900\]/);
    assert.equal(down.writes.find(w=>w.table==='stock_latest').data.balance_score,10);
  } finally {if(old===undefined)delete process.env.DART_API_KEY;else process.env.DART_API_KEY=old;}
});

test('FISIS company names as actually listed are matched, including issuers listed under an older or spelled-out name',()=>{
  const {solvencyTargets}=load('lib/fisis.ts',{'./research-model':model,'./request-timeout':sharedTiming});
  const listed={'105560':'주식회사 케이비금융지주','055550':'주식회사 신한금융지주회사','086790':'주식회사 하나금융지주','316140':'주식회사 우리금융지주','138930':'(주)BNK금융지주','175330':'JB금융지주','139130':'주식회사 디지비금융지주','024110':'중소기업은행','032830':'삼성생명보험주식회사','000810':'삼성화재해상보험주식회사'};
  assert.deepEqual(Object.keys(solvencyTargets).sort(),Object.keys(listed).sort());
  for(const [code,name] of Object.entries(listed))assert.ok(solvencyTargets[code].name.test(name),name);
});
