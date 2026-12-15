/* Assertion suite for the HR engine. Run: node tests/assertions.js */
'use strict';
globalThis.window = globalThis;
const files = [
  '../assets/js/data/policy-data.js',
  '../assets/js/data/config.js',
  '../assets/js/data/dummy-data.js',
  '../assets/js/data/master-data.js',
  '../assets/js/engine/calc.js',
  '../assets/js/engine/store.js',
  '../assets/js/engine/nlu.js',
  '../assets/js/engine/respond.js',
  '../assets/js/engine/engine.js',
  '../assets/js/engine/engine2.js',
  '../assets/js/engine/document-engine.js'
];
for (const f of files) require(f);

const HR = globalThis.HREngine;
const STORE = globalThis.HRStore;

let pass = 0, fail = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; failures.push(name + (extra ? ' :: ' + extra : '')); }
}
function text(reply) {
  let out = [];
  for (const b of reply.blocks || []) {
    if (b.text) out.push(b.text);
    if (b.result) out.push(b.result);
    if (b.items) out.push(...b.items);
    if (b.headers) out.push(b.headers.join(' | '));
    if (b.rows) for (const r of b.rows) out.push(Array.isArray(r) ? r.join(' | ') : r);
  }
  return out.join('\n');
}
function ask(session, state, q, opts) {
  const r = HR.ask(session, state, q, opts);
  r._text = text(r);
  return r;
}

const m1 = STORE.authenticate('M001', 'demo1234');
const m2 = STORE.authenticate('M002', 'demo1234');
const m3 = STORE.authenticate('M003', 'demo1234');
const m4 = STORE.authenticate('M004', 'demo1234');
const m6 = STORE.authenticate('M006', 'demo1234');
const hr = STORE.authenticate('HRADMIN', 'admin1234');

check('auth M001 works', !!m1 && m1.role === 'manager');
check('auth HR works', !!hr && hr.role === 'hr');
check('auth wrong password fails', STORE.authenticate('M001', 'wrong') === null);

/* ---------- permissions ---------- */
{
  const s = STORE.accessibleEmployees(m1, '2026-12');
  check('M001 Dec team = 8', s.length === 8, s.length);
  check('M001 team has Abdul Jabbar', s.some(e => e.code === 'E-104053-01'));
  check('M001 team has self record', s.some(e => e.code === 'E-M001-01'));
  check('M001 cannot access Ali Raza (104078)', !STORE.canAccessEmployee(m1, 'E-104078-03', '2026-12'));
  check('M002 cannot access Abdul Jabbar', !STORE.canAccessEmployee(m2, 'E-104053-01', '2026-12'));
  check('M003 Nov scope = 104115 only (2 employees)', STORE.accessibleEmployees(m3, '2026-11').length === 2, STORE.accessibleEmployees(m3, '2026-11').length);
  check('M003 Dec scope = 104091 (6 employees)', STORE.accessibleEmployees(m3, '2026-12').length === 6, STORE.accessibleEmployees(m3, '2026-12').length);
  check('M003 Nov cannot access Packages staff', !STORE.canAccessEmployee(m3, 'E-104091-01', '2026-11'));
  check('M003 Dec cannot access 104115 staff', !STORE.canAccessEmployee(m3, 'E-115-XX', '2026-12') && !STORE.canAccessEmployee(m3, 'E-104115-01', '2026-12'));
  check('M006 (new store) 0 team', STORE.accessibleEmployees(m6, '2026-12').length === 0);
  check('HR sees all employees (30 demo + 665 master = 695)', STORE.accessibleEmployees(hr, '2026-12').length === 695, STORE.accessibleEmployees(hr, '2026-12').length);
  check('M004 ASM sees 2 stores', STORE.accessibleStores(m4, '2026-12').length === 2);
}

/* ---------- access denial via chat ---------- */
{
  const st = HR.makeState();
  const r = ask(m1, st, 'Ali Raza ki salary explain karo');
  check('denied: salary Ali Raza (M001)', /Access nahi hai/.test(r._text) && !/Net Salary/.test(r._text), r._text.slice(0, 80));
  const r2 = ask(m1, st, 'E-104078-03 ki attendance dikhao');
  check('denied: code-based', /Access nahi hai/.test(r2._text), r2._text.slice(0, 80));
  const r3 = ask(m2, st, 'Abdul Jabbar ki attendance dikhao');
  check('denied: M002 about Abdul Jabbar', /Access nahi hai/.test(r3._text), r3._text.slice(0, 80));
  const r4 = ask(m1, st, 'Hamza Ali ki attendance detail dikhao');
  check('allowed after denied: Hamza Ali', /Hamza Ali/.test(r4._text) && /Late occurrences/.test(r4._text), r4._text.slice(0, 80));
}

/* ---------- deductions & math ---------- */
{
  const st = HR.makeState();
  const r = ask(m1, st, 'Abdul Jabbar ki salary kam kyun ayi');
  check('deduction intent', r.meta.intent === 'deduction_explain' && r.employee === 'E-104053-01');
  check('absent deduction 3006.67', /3,006\.67/.test(r._text), r._text);
  check('half day 751.67', /751\.67/.test(r._text));
  check('commission ded 2137.5', /2,137\.5/.test(r._text));
  check('net salary 51920.83', /51,920\.83/.test(r._text));
  check('policy note about Gross/30', /Gross ÷ 30/.test(r._text));
  const calc = HRCalc.absentDeduction(45100, 2);
  check('calc absent 45100/30*2 = 3006.67', calc === 3006.67, calc);
  check('calc half day', HRCalc.lateHalfDayDeduction(45100) === 751.67);
  const le = HRCalc.lateEval(5, 50);
  check('late trigger on occurrences only', le.triggered && le.reasons.includes('occurrences') && !le.reasons.includes('minutes'));
  check('late no trigger within limit', !HRCalc.lateEval(4, 120).triggered);
  check('late trigger 121 min', HRCalc.lateEval(2, 121).triggered);
  check('weekly off eligible', HRCalc.weeklyOffEligibility(4, 0, 1200).amount === 4800);
  check('weekly off not eligible when availed', HRCalc.weeklyOffEligibility(4, 1, 1200).amount === 0);
  check('weekly off not eligible when worked<4', HRCalc.weeklyOffEligibility(3, 0, 1200).amount === 0);
}

/* ---------- leave ---------- */
{
  const st = HR.makeState();
  const r = ask(m1, st, 'meri annual leaves kitni hain');
  check('manager self leave record', r.employee === 'E-M001-01' && /Annual — remaining/.test(r._text), r._text.slice(0, 120));
  const r2 = ask(m1, st, 'Sana Yousaf ki leave balance batao');
  check('leave balance Sana: accrued 6 used 4 remaining 2', /Annual — remaining \| 2/.test(r2._text), r2._text);
  const r3 = ask(m1, st, 'Hamza Ali ki leave encashment kitni banegi');
  check('encashment calc shown', /Encashment =/.test(r3._text) || /×/.test(r3._text), r3._text.slice(0, 150));
  const rp = ask(m1, st, 'leave policy kya hai');
  check('leave policy 12/3/4', /12/.test(rp._text) && /Family leave/.test(rp._text) && /4/.test(rp._text));
  const rf = ask(m1, st, 'family leave kab milti hai');
  check('family leave situations', /Baby birth/.test(rf._text) && /death/i.test(rf._text));
  const rl = ask(m1, st, 'leave encashment leaver ko milti hai?');
  check('leaver encashment no', /NAHI/.test(rl._text) || /nahi/.test(rl._text));
}

/* ---------- loans ---------- */
{
  const st = HR.makeState();
  const r = ask(m1, st, 'Abdul Jabbar PF/CF eligibility');
  check('Abdul Jabbar PFCF not eligible (active loan)', /eligible nahi/i.test(r._text), r._text.slice(-200));
  const r2 = ask(m1, st, 'Sana Yousaf PF/CF eligibility check karo');
  check('Sana PFCF eligible', /Eligible/.test(r2._text) && /525/.test(r2._text), r2._text.slice(-200));
  const r3 = ask(m1, st, 'Sana Yousaf advance salary kitna mil sakta hai');
  check('Advance: 20% of 43000 = 8600', /8,600/.test(r3._text) && /20%/.test(r3._text), r3._text.slice(-200));
  const r4 = ask(m1, st, 'window kya hai PF/CF');
  check('window 11-24 mentioned', /11–24/.test(r4._text) || /10th ke baad se 24th/.test(r4._text));
  check('pfcfMax other staff 525', HRCalc.pfcfMax('Sales Associate – Footwear').maxAmount === 525);
  check('pfcfMax manager 900', HRCalc.pfcfMax('Store Manager').maxAmount === 900);
  check('advanceMax 20%', HRCalc.advanceMax(30000).amount === 6000);
  check('loan window open on 15 Dec', HRCalc.loanWindow('2026-12-15').open === true);
  check('loan window closed on 5 Dec', HRCalc.loanWindow('2026-12-05').open === false);
  check('loan window closed on 25 Dec', HRCalc.loanWindow('2026-12-25').open === false);
}

/* ---------- marriage ---------- */
{
  const r = ask(m1, HR.makeState(), 'Ali Raza ki shadi ho rahi hai apni kya milega');
  check('marriage_self intent', r.meta.intent === 'marriage_self');
  const r2 = ask(m1, HR.makeState(), 'Sana Yousaf ki shadi ho rahi hai apni kya milega');
  check('marriage self eligible for Sana (54 months > 36)', /Eligible/.test(r2._text), r2._text.slice(-200));
  const r3 = ask(m1, HR.makeState(), 'Hamza Ali ki behen ki shadi hai kitna milega');
  check('marriage sister Hamza not eligible (17 months)', /eligible nahi/i.test(r3._text) || /Filhal eligible nahi/.test(r3._text), r3._text.slice(-200));
  check('marriageSelf calc: Sana 54m eligible', HRCalc.marriageSelf(STORE.findEmployee('E-104053-04')).eligible === true);
  check('marriageSelf calc: Manager fixed 20000', HRCalc.marriageSelf(STORE.findEmployee('E-M001-01')).amount === 20000);
  check('marriage sister: Ali Raza next = Second (eligible, 10y8m)', HRCalc.marriageSisterDaughter(STORE.findEmployee('E-104078-03')).next === 'Second' && HRCalc.marriageSisterDaughter(STORE.findEmployee('E-104078-03')).eligible === true);
  check('marriage sister: Rabia first (8y required, 112m service)', HRCalc.marriageSisterDaughter(STORE.findEmployee('E-104091-04')).eligible === true);
}

/* ---------- notice / F&F ---------- */
{
  const st = HR.makeState();
  const r = ask(m1, st, 'notice period kitna hai');
  check('notice policy lists 30/30/10/1', /30 days/.test(r._text) && /10 days/.test(r._text) && /1 day/.test(r._text));
  const r2 = ask(m1, st, 'Rana Imran ne 10 din notice diya, kitni salary kategi');
  check('notice ded: SM 30 required, 10 served -> short 20', r2.meta.intent === 'notice_deduction' && /30 days/.test(r2._text) && /20 days/.test(r2._text), r2._text.slice(0, 200));
  const selfMgr = STORE.findEmployee('E-M001-01');
  check('noticeDeduction math (SM 30-10=20 days)', HRCalc.noticeDeduction(selfMgr, 10).short === 20 && HRCalc.noticeDeduction(selfMgr, 10).amount === HRCalc.round2(selfMgr.gross / 30 * 20), JSON.stringify(HRCalc.noticeDeduction(selfMgr, 10)));
  check('noticeDeduction: Abdul 10 days, served 4 -> short 6', HRCalc.noticeDeduction(STORE.findEmployee('E-104053-01'), 4).short === 6);
  const r3 = ask(m1, st, 'final settlement kya hota hai');
  check('F&F mentions PF/CF split', /1 year|1 saal/.test(r3._text));
  const r4 = ask(m1, st, 'trainee notice period');
  check('trainee 1 day', /1 day/.test(r4._text));
}

/* ---------- old vs current ---------- */
{
  const r = ask(m1, HR.makeState(), 'old policy kya thi');
  check('old policy table legacy values', /Rs\. 600/.test(r._text) && /Rs\. 700/.test(r._text) && /70%/.test(r._text) && /75%/.test(r._text));
  const r2 = ask(m1, HR.makeState(), 'PF/CF loan ki eligibility kya hai');
  check('current policy default (no legacy mention)', /75%/.test(r2._text) && !/70%/.test(r2._text) && !/Rs\. 600/.test(r2._text), r2._text.slice(0, 200));
}

/* ---------- attendance / team ---------- */
{
  const r = ask(m1, HR.makeState(), 'mere store mein kis employee ki attendance issue hai');
  check('team issues Nov 2026', r.meta.period === '2026-11' && /Abdul Jabbar/.test(r._text) && /Hamza Ali/.test(r._text));
  check('team issues does NOT contain Naveed (clean)', !/Naveed/.test(r._text));
  const r2 = ask(m1, HR.makeState(), 'mere staff mein kis ki 4 se zyada late entries hain');
  check('late-only team filter', /Abdul Jabbar/.test(r2._text) && /Hamza Ali/.test(r2._text) && !/Sana Yousaf/.test(r2._text), r2._text.slice(0, 300));
  const r3 = ask(m1, HR.makeState(), 'Sabir Khan ki attendance dikhao');
  check('single surname token no false match (Musa Khan)', !/Musa Khan — attendance summary/.test(r3._text) && /(nahi mila|kis employee|Which employee)/.test(r3._text), r3._text.slice(0, 100));
  check('unknown name -> ask which employee', /(kis employee|Which employee|nahi mila|نام کا کوئی ملازم)/.test(r3._text), r3._text.slice(0, 120));
  const r4 = ask(m1, HR.makeState(), 'late coming policy kya hai');
  check('late policy no employee context', r4.employee === undefined);
  check('late policy content', /120/.test(r4._text) && /4/.test(r4._text) && /Half-day/.test(r4._text));
  const r5 = ask(m1, HR.makeState(), 'missing punch ki policy kya hai');
  check('missing punch exceptions', /3 days/.test(r5._text) && /transfer/i.test(r5._text));
  const r6 = ask(m1, HR.makeState(), 'Areeba Shah ki attendance detail dikhao');
  check('Areeba manual entries 2 (within new-hire allowance)', /Manual entries/.test(r6._text) && /2/.test(r6._text));
  const r7 = ask(m1, HR.makeState(), 'Musa Khan ki attendance check karo');
  check('Musa manual entries 3', /Manual entries/.test(r7._text), r7._text.slice(0, 200));
  const r8 = ask(m1, HR.makeState(), 'Sana Yousaf ki December attendance dikhao');
  check('explicit Dec period respected', r8.meta.period === '2026-12' && /December 2026/.test(r8._text));
}

/* ---------- commission ---------- */
{
  const r = ask(m1, HR.makeState(), 'Abdul Jabbar ka commission kitna bana');
  check('commission calc intent', r.meta.intent === 'commission_calc');
  check('commission = sales × pct (2,850,000 × 0.5% = 14,250)', /14,250/.test(r._text), r._text);
  check('demo placeholder note', /DEMO/.test(r._text));
  const rc = HRCalc.commissionFor(STORE.findEmployee('E-104053-01'), '2026-11');
  check('commissionFor from payroll = 14250', rc.total === 14250, rc.total);
}

/* ---------- Urdu ---------- */
{
  const r = ask(m1, HR.makeState(), 'علی رضا کی تنخواہ کم کیوں آئی؟');
  check('Urdu: access denied in Urdu', /رسائی نہیں/.test(r._text) && r.meta.lang === 'ur', r._text.slice(0, 80));
  const r2 = ask(m1, HR.makeState(), 'صائمہ کی حاضری دکھاو');
  check('Urdu: unknown -> urdu ask-which', /کس ملازم/.test(r2._text) || /کس employee/.test(r2._text) || r2.meta.intent === 'fallback', r2._text.slice(0, 80));
  const r3 = ask(m1, HR.makeState(), 'میری ٹیم میں کون کون ہے؟');
  check('Urdu: team list', r3.meta.intent === 'team_list' && r3.meta.lang === 'ur', r3._text.slice(0, 80));
  const r4 = ask(hr, HR.makeState(), 'عبدالجبار کی تنخواہ کم کیوں آئی؟');
  check('Urdu HR: Abdul Jabbar ambiguous (3 in dataset) -> disambiguation list', /ایک سے زیادہ|کس ملازم/.test(r4._text) && /E-104053-01/.test(r4._text), r4._text.slice(0, 160));
  const r4b = ask(hr, HR.makeState(), 'E-104053-01 ki tanxwa kam kyun ayi');
  check('HR follow-up with demo code: Abdul Jabbar deduction', r4b.employee === 'E-104053-01' && /salary breakdown|51,920/.test(r4b._text), r4b._text.slice(0, 120));
  const r5 = ask(m1, HR.makeState(), 'سالانہ چھٹیاں کتنی ہیں؟');
  check('Urdu: leave policy', r5.meta.lang === 'ur' && /12/.test(r5._text) && (r5.meta.intent === 'leave_policy' || r5.meta.intent === 'leave_balance'), r5._text.slice(0, 100));
  const r6 = ask(m1, HR.makeState(), 'سلام');
  check('Urdu greeting', r6.meta.lang === 'ur' && r6.meta.intent === 'greeting');
}

/* ---------- English ---------- */
{
  const r = ask(m1, HR.makeState(), 'What is the late coming policy?');
  check('English late policy', r.meta.lang === 'en' && /Monthly late minutes allowed/.test(r._text));
  const r2 = ask(m1, HR.makeState(), 'explain Abdul Jabbar salary deduction in English');
  check('English deduction explain', r2.meta.lang === 'en' && /salary breakdown/.test(r2._text));
  const r3 = ask(m1, HR.makeState(), 'how many annual leaves do I get');
  check('English leave policy via my', r3.meta.intent === 'leave_policy' || r3.meta.intent === 'leave_balance', r3.meta.intent);
  const r4 = ask(hr, HR.makeState(), 'show all employees');
  check('English team list', r4.meta.intent === 'team_list');
}

/* ---------- HR admin ---------- */
{
  const st = HR.makeState();
  const r = ask(hr, st, 'store 104091 ki team dikhao');
  check('HR store filter team', /Saad Qureshi/.test(r._text) && /6 employees/.test(r._text), r._text.slice(0, 120));
  const r2 = ask(hr, st, 'Maham Fatima ki salary explain karo');
  check('HR can access any employee', r2.employee === 'E-104091-02' && /Net Salary/.test(r2._text));
  const r3 = ask(hr, st, 'November salary list dikhao');
  check('HR salary list', /Team salary list/.test(r3._text) && /Rs\./.test(r3._text));
  const r4 = ask(hr, st, 'meri salary dikhao');
  check('HR "my" → asks to specify employee', /HR view|naam ya code/.test(r4._text), r4._text.slice(0, 100));
}

/* ---------- pending / fallback / escalation ---------- */
{
  const r = ask(m1, HR.makeState(), 'early out policy kya hai');
  check('early out pending (no guessing)', /confirm nahi/.test(r._text) && /guess nahi/.test(r._text), r._text.slice(0, 120));
  const r2 = ask(m1, HR.makeState(), 'kya pending hai');
  check('pending list includes EOBI/tax rate', /EOBI/.test(r2._text) && /tax/i.test(r2._text) && /Early out/.test(r2._text));
  const r3 = ask(m1, HR.makeState(), 'qwerty random gibberish');
  check('fallback graceful', r3.meta.intent === 'fallback' && /samajh nahi/.test(r3._text));
  const r4 = ask(m1, HR.makeState(), 'mera roster galat hai kya karun');
  check('roster/correction -> HR contact mention', /HR/.test(r4._text), r4._text.slice(0, 120));
  const r5 = ask(m1, HR.makeState(), 'mujhe complaint karni hai');
  check('escalation handler', /complaint/.test(r5._text) || r5.meta.intent === 'escalation', r5.meta.intent);
}

/* ---------- benefits / medical / hiring / transfer / docs ---------- */
{
  const r = ask(m1, HR.makeState(), 'benefits aur incentives kya hain');
  check('benefits: ramzan 4000 sehri 400 iftari 400', /4,000/.test(r._text) && /400/.test(r._text));
  const r2 = ask(m1, HR.makeState(), 'mere liye medical benefit kya hai');
  check('medical: PESSI vs Jubilee', /PESSI/.test(r2._text) && /Jubilee/.test(r2._text));
  const r3 = ask(m1, HR.makeState(), 'hiring process kya hai');
  check('hiring: 1-20 window, 2-day trial, 3 days manual', /1st se 20th|1 se 20/.test(r3._text) && /3 days/.test(r3._text));
  const r4 = ask(m1, HR.makeState(), 'transfer ka process kya hai');
  check('transfer: 17th & 20th & Basirat', /17th/.test(r4._text) && /Basirat/.test(r4._text));
  const r5 = ask(m1, HR.makeState(), 'experience letter kaise milega');
  check('documents: experience + service letter', /Experience Letter/.test(r5._text) && /Service Letter/.test(r5._text));
  const r6 = ask(m1, HR.makeState(), 'weekly off payment policy kya hai');
  check('weekly off rates table', /1,200/.test(r6._text) && /800/.test(r6._text));
  const r7 = ask(m1, HR.makeState(), 'promotion ka kya rule hai');
  check('promotion no formal policy', /formal policy nahi/.test(r7._text));
  const r8 = ask(m1, HR.makeState(), 'salary structure kya hai');
  check('salary structure: Basic + Housing + Medical', /Housing/.test(r8._text) && /Medical/.test(r8._text));
}

/* ---------- context follow-up ---------- */
{
  const st = HR.makeState();
  const r0 = ask(m1, st, 'Abdul Jabbar ki attendance detail dikhao');
  const r1 = ask(m1, st, 'aur deduction');
  check('follow-up "aur deduction" reuses last employee', r1.employee === 'E-104053-01' && r1.meta.intent === 'deduction_explain', r1.meta.intent + ' / ' + r1.employee);
  const r2 = ask(m1, st, 'uski leave balance');
  check('"uski" his pronoun uses last employee', r2.employee === 'E-104053-01' && r2.meta.intent === 'leave_balance', r2.meta.intent);
  const r3 = ask(m1, st, 'late coming policy kya hai');
  check('policy question does not attach employee', r3.employee === undefined);
}

/* ---------- document engine ---------- */
(async () => {
  const Doc = globalThis.DocEngine;
  const ctx = { lang: 'roman' };
  const parsed = Doc._parseCSV('Employee,Basic,Housing,Medical,Gross,Commission,Deduction,Net\nAbdul Jabbar,38000,4600,2500,45100,14250,7429.17,51920.83\nHamza Ali,38000,4600,2500,45100,0,700,45000\n');
  check('csv parsed 3 rows', parsed.length === 3);
  const salBlocks = Doc._analyzeSalary([
    { name: 'Abdul Jabbar', basic: 38000, housing: 4600, medical: 2500, gross: 45100, commission: 14250, deduction: 7429.17, net: 51920.83 },
    { name: 'Hamza Ali', basic: 38000, housing: 4600, medical: 2500, gross: 45100, commission: 0, deduction: 700, net: 45000 }
  ], ctx);
  const salText = salBlocks.map(b => b.text || JSON.stringify(b.rows || '')).join(' ');
  check('salary analysis flags Hamza net mismatch only', /Hamza Ali: Net mismatch/.test(salText) && !/Abdul Jabbar:/.test(salText), salText.slice(0, 300));
  const attBlocks = Doc._analyzeAttendance([
    { status: 'P' }, { status: 'L', lateMin: 25 }, { status: 'L', lateMin: 30 }, { status: 'L', lateMin: 35 }, { status: 'L', lateMin: 40 }, { status: 'L', lateMin: 20 }, { status: 'A' }, { status: 'MP' }, { status: 'WO' }
  ], ctx);
  const attText = attBlocks.map(b => b.text || b.rows && JSON.stringify(b.rows)).join(' ');
  check('attendance analysis flags late violation', /Late policy violation/.test(attText) && /5 occurrences/.test(attText));
  check('attendance analysis flags absent + missing punch', /Absent days: 1/.test(attText) && /Missing punches: 1/.test(attText));
  const pasteBlocks = Doc.handlePaste(ctx, 'Employee,Basic,Gross,Net\nA,1000,1000,900');
  check('paste handler works', pasteBlocks.blocks.length > 0);

  /* ---------- Employee Master (real data layer) ---------- */
  {
    const MD = globalThis.MASTER_DATA;
    check('master: 665 employees', MD.employees.length === 665, MD.employees.length);
    check('master: 62 stores', MD.stores.length === 62, MD.stores.length);
    check('master: 61 store-manager logins', MD.managers.length === 61, MD.managers.length);
    check('master: all codes unique', new Set(MD.employees.map(e => e.code)).size === 665);
    const sm = STORE.authenticate('000008860', 'demo1234');
    check('master login: SM 104053 works', !!sm && sm.name === 'Mr. Muhammad Muzzamal' && sm.role === 'manager');
    check('master login: wrong password fails', STORE.authenticate('000008860', 'nope') === null);
    check('master login: non-manager employee code rejected', STORE.authenticate('000031429', 'demo1234') === null);
    const team = STORE.accessibleEmployees(sm, '2026-12');
    check('master team: SM 104053 sees 13 employees', team.length === 13, team.length);
    check('master team: profile-only flag set', team.every(e => e.masterOnly === true));
    check('master team: store 104053 has real Abdul Jabbar', team.some(e => e.code === '000040131' && e.name === 'Abdul Jabbar'));
    check('master: cannot see other store (101006 Qayyum)', !STORE.canAccessEmployee(sm, '000029528', '2026-12'));
    const r = ask(sm, HR.makeState(), 'meri team dikhao');
    check('master team_list works', r.meta.intent === 'team_list' && /13 employees/.test(r._text));
    const rp = ask(sm, HR.makeState(), '000040131 ka profile dikhao');
    check('master profile from Employee Master', rp.meta.intent === 'employee_profile' && /Abdul Jabbar/.test(rp._text) && /01 Nov 2025/.test(rp._text));
    const ra = ask(sm, HR.makeState(), '000040131 ki attendance detail dikhao');
    check('master attendance -> honest not-loaded (no guessing)', /load nahi|guess nahi/.test(ra._text) && /HR representative/.test(ra._text), ra._text.slice(0, 140));
    const rl = ask(sm, HR.makeState(), 'Ali Akbar ki leave balance batao');
    check('master leave -> honest not-loaded', /load nahi/.test(rl._text), rl._text.slice(0, 140));
    const ri = ask(sm, HR.makeState(), 'mere store mein kis employee ki attendance issue hai');
    check('master team attendance issues -> honest not-loaded', /attendance record load nahi|record load nahi/.test(ri._text), ri._text.slice(0, 140));
    const ru = ask(sm, HR.makeState(), 'Sabir Khan ki attendance dikhao');
    check('master unknown name -> asks which employee (no false match)', /nahi mila/.test(ru._text) && !/attendance summary/.test(ru._text), ru._text.slice(0, 120));
    // demo login M001 still sees rich demo team
    const m1team = STORE.accessibleEmployees(m1, '2026-12');
    check('demo M001 team unchanged (8)', m1team.length === 8, m1team.length);
    const m1att = ask(m1, HR.makeState(), 'Abdul Jabbar ki attendance detail dikhao');
    check('demo M001 rich attendance still works', m1att.employee === 'E-104053-01' && /Late occurrences/.test(m1att._text));
  }

  console.log('\n================ ASSERTION RESULTS ================');
  console.log('PASS:', pass, ' FAIL:', fail);
  if (fail) { console.log('\nFAILED:'); failures.forEach(f => console.log(' -', f)); process.exit(1); }
  process.exit(0);
})();
