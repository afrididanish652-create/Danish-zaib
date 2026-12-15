/* Node test-runner for the HR engine (no browser needed). Run: node tests/engine_test.js */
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
  '../assets/js/engine/engine2.js'
];
for (const f of files) require(f);

const HR = globalThis.HREngine;
const STORE = globalThis.HRStore;

function blocksText(reply) {
  let out = [];
  for (const b of reply.blocks) {
    if (b.text) out.push(b.text);
    if (b.items) out.push(...b.items);
    if (b.rows) {
      for (const r of b.rows) out.push(Array.isArray(r) ? r.join(' | ') : r);
    }
    if (b.headers) out.push(b.headers.join(' | '));
  }
  return out.join('\n');
}

const mgr = STORE.authenticate('M001', 'demo1234');
const hr = STORE.authenticate('HRADMIN', 'admin1234');
const mgr2 = STORE.authenticate('M003', 'demo1234');

function run(session, questions, state) {
  state = state || HR.makeState();
  for (const q of questions) {
    const r = HR.ask(session, state, q);
    console.log('\n==================== [' + session.code + '] Q: ' + q);
    console.log('intent:', r.meta.intent, '| lang:', r.meta.lang, '| period:', r.meta.period, '| emp:', r.employee || '—');
    console.log('canon:', r.meta.canon);
    console.log(blocksText(r));
  }
  return state;
}

console.log('Sessions:', mgr, hr);

const tests = [
  'Salam',
  'mere store mein kis employee ki attendance issue hai?',
  'Abdul Jabbar ki salary kam kyun ayi?',
  'Abdul Jabbar ki attendance detail dikhao',
  'Abdul Jabbar ki November salary explain karo',
  'Meri annual leaves kitni hain?',
  'Sana Yousaf ki leave balance batao',
  'Meri 2 December ki attendance missing hai kya karun?',
  'mere staff mein kis ki 4 se zyada late entries hain?',
  'late coming policy kya hai',
  'Ali Raza PF/CF loan eligibility check karo',
  'Ali Raza ka loan status batao',
  'Abdul Jabbar PF/CF eligibility',
  'advance salary kitna mil sakta hai Sana Yousaf',
  'Ali Raza ki shadi ho rahi hai apni, kya milega?',
  'Mere store mein sab se zyada salary kis ki hai?',
  'old policy kya thi',
  'Hamza Ali ka missing punch policy kya hai',
  'Roster dikhao Sana Yousaf ka',
  'weekly off par 4 din kaam kiya to kitna milega, Store Manager?',
  'Ahmed Raza kitne saal service kar chuka hai',
  'Zainab Bibi ka experience letter kaise milega?',
  'ek aur sawal: Sana Yousaf ki salary kyun kam ayi'
];

run(mgr, [
  'Salam',
  'mere store mein kis employee ki attendance issue hai?',
  'Abdul Jabbar ki salary kam kyun ayi?',
  'Abdul Jabbar ki attendance detail dikhao',
  'Abdul Jabbar ki November salary explain karo',
  'meri annual leaves kitni hain?',
  'Sana Yousaf ki leave balance batao',
  'meri 2 December ki attendance missing hai kya karun?',
  'mere staff mein kis ki 4 se zyada late entries hain?',
  'late coming policy kya hai',
  'Ali Raza PF/CF loan eligibility check karo',
  'Ali Raza ka loan status batao',
  'Abdul Jabbar PF/CF eligibility',
  'advance salary kitna mil sakta hai Sana Yousaf',
  'Ali Raza ki shadi ho rahi hai apni, kya milega?',
  'old policy kya thi',
  'Hamza Ali ka missing punch policy kya hai',
  'Roster dikhao Sana Yousaf ka',
  'weekly off payment policy kya hai',
  'Ahmed Raza kitne saal service kar chuka hai',
  'Zainab Bibi ka experience letter kaise milega?',
  'kamishan kitna milega Abdul Jabbar ko'
]);

console.log('\n\n########## ACCESS TEST — M001 asks about E-104078-03 (Ali Raza — NOT his team in Dec) ##########');
run(mgr, ['Ali Raza ki attendance dikhao', 'E-104078-03 ki salary explain karo']);

console.log('\n\n########## HR VIEW ##########');
run(hr, ['store 104091 ki team dikhao', 'Maham Fatima ki salary explain karo', 'Ali Raza ka loan status batao']);

console.log('\n\n########## URDU + ENGLISH + M003 ##########');
run(mgr2, ['سلام', 'علی رضا کی تنخواہ کم کیوں آئی؟', 'What is the late coming policy?', 'Please explain Sabir khan salary']);
run(mgr2, ['میری ٹیم میں کون کون ہے؟']);

console.log('\n\n########## ROLE / FALLBACK ##########');
run(mgr, ['kuch bhi random sawal', 'what can you do', 'early out policy kya hai', 'kya pending hai']);
