/* UI smoke test using jsdom: loads index.html + scripts, logs in as M001, sends messages, checks render.
 * Run: node tests/ui_smoke.js  (requires jsdom in /tmp/node_modules) */
'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('/tmp/node_modules/jsdom');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const vc = new VirtualConsole();
vc.on('jsdomError', (e) => console.log('JSDOM ERROR:', e.message));
vc.on('error', (e) => console.log('console.error:', e));
vc.on('warn', (e) => console.log('console.warn:', e));

const dom = new JSDOM(html, {
  url: 'file://' + ROOT + '/index.html',
  runScripts: 'outside-only',
  pretendToBeVisual: true,
  virtualConsole: vc
});
const { window } = dom;

// Give jsdom polyfills used by app code
window.SpeechSynthesisUtterance = function(text) { this.text = text; };
window.speechSynthesis = { speak(){}, cancel(){} };
window.HTMLElement.prototype.scrollIntoView = function(){};

const scripts = [
  'assets/js/data/policy-data.js',
  'assets/js/data/config.js',
  'assets/js/data/dummy-data.js',
  'assets/js/data/master-data.js',
  'assets/js/engine/calc.js',
  'assets/js/engine/store.js',
  'assets/js/engine/nlu.js',
  'assets/js/engine/respond.js',
  'assets/js/engine/engine.js',
  'assets/js/engine/engine2.js',
  'assets/js/engine/document-engine.js',
  'assets/js/ui/app.js'
];
for (const s of scripts) {
  window.eval(fs.readFileSync(path.join(ROOT, s), 'utf8'));
}
// trigger DOMContentLoaded
window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

(async () => {
  const d = window.document;
  console.log('login visible:', !d.getElementById('loginScreen').hidden);
  // fill login + submit
  d.getElementById('loginId').value = 'M001';
  d.getElementById('loginPass').value = 'demo1234';
  d.getElementById('loginForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));

  await sleep(50);
  console.log('app visible:', !d.getElementById('appShell').hidden);
  console.log('user name:', d.getElementById('userName').textContent);
  console.log('team count:', d.getElementById('teamCount').textContent);
  console.log('scope:', d.getElementById('sidebarScope').textContent.replace(/\s+/g,' ').slice(0, 200));

  const input = d.getElementById('chatInput');
  async function ask(q) {
    input.value = q;
    d.getElementById('composerForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await sleep(1600);
    const msgs = d.querySelectorAll('.msg');
    const last = msgs[msgs.length - 1];
    const head = last.querySelector('.msg-bubble') ? last.querySelector('.msg-bubble').textContent.slice(0, 180) : '';
    console.log('\nQ:', q, '\n ->', head.replace(/\s+/g, ' '));
    const meta = last.querySelector('.msg-meta');
    console.log(' meta:', meta ? meta.textContent.replace(/\s+/g, ' ').slice(0, 200) : '(none)');
  }

  await ask('mere store mein kis employee ki attendance issue hai');
  await ask('Abdul Jabbar ki salary kam kyun ayi');
  await ask('Abdul Jabbar ki attendance detail dikhao');
  await ask('Sana Yousaf ki leave balance batao');
  await ask('Ali Raza ki salary explain karo'); // access denied expected (M001)
  await ask('old policy kya thi');
  await ask('PF/CF loan ki eligibility kya hai');
  await ask('meri team dikhao');
  await ask('leave balances dikhao');
  await ask('What is the late coming policy?');

  console.log('\nmessages count:', d.querySelectorAll('.msg').length);
  console.log('source panel text:', d.getElementById('sourcePanel').textContent.replace(/\s+/g, ' ').slice(0, 200));
  console.log('snapshot:', d.getElementById('snapshotCards').textContent.replace(/\s+/g, ' ').slice(0, 200));

  /* ---- Employee Master login smoke ---- */
  d.getElementById('logoutBtn').click();
  await sleep(50);
  d.getElementById('loginId').value = '000008860';
  d.getElementById('loginPass').value = 'demo1234';
  d.getElementById('loginForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(80);
  console.log('\n[MASTER] app visible:', !d.getElementById('appShell').hidden);
  console.log('[MASTER] user name:', d.getElementById('userName').textContent);
  console.log('[MASTER] team count:', d.getElementById('teamCount').textContent);
  await ask('meri team dikhao');
  await ask('000040131 ka profile dikhao');
  await ask('000040131 ki attendance detail dikhao');
  console.log('[MASTER] team item count:', d.querySelectorAll('#teamList .team-item').length);
  process.exit(0);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
