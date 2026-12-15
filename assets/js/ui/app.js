/* =====================================================================
 * Stylo Retail HR Assistant — UI app (login, chat rendering, voice, files)
 * Depends on: policy-data, config, dummy-data, calc, store, nlu, respond,
 *             engine, engine2, document-engine
 * ===================================================================== */
(function () {
  'use strict';

  var $ = function (sel, rootEl) { return (rootEl || document).querySelector(sel); };
  var $$ = function (sel, rootEl) { return Array.prototype.slice.call((rootEl || document).querySelectorAll(sel)); };

  var state = {
    session: null,
    engineState: null,
    lastReply: null,
    pendingAttachment: null,   // { name, size, kind, file|null, pasteText }
    speak: false,
    listening: false
  };

  /* ================================================================== */
  /* Auth                                                                */
  /* ================================================================== */

  function doLogin(id, pw) {
    var session = HRStore.authenticate(id, pw);
    var errEl = $('#loginError');
    if (!session) {
      errEl.hidden = false;
      errEl.textContent = 'Invalid code ya password. Demo accounts se try karein (M001 / demo1234).';
      return;
    }
    errEl.hidden = true;
    state.session = session;
    state.engineState = HREngine.makeState();
    state.lastReply = null;
    state.pendingAttachment = null;
    safeStore().set({ id: id, pw: pw });
    showApp();
  }

  function showApp() {
    $('#loginScreen').hidden = true;
    $('#appShell').hidden = false;
    renderSidebar();
    renderScope();
    renderSnapshot();
    renderQuickRow(defaultQuickActions());
    clearMessages();
    pushWelcome();
    renderAttachmentBar();
  }

  function logout() {
    safeStore().clear();
    state.session = null;
    state.engineState = null;
    state.lastReply = null;
    state.pendingAttachment = null;
    $('#appShell').hidden = true;
    $('#loginScreen').hidden = false;
    $('#loginPass').value = '';
    stopSpeaking();
  }

  function defaultQuickActions() {
    var s = state.session;
    if (!s) return [];
    var team = HRStore.accessibleEmployees(s, CONFIG.demo.period);
    var demoEmp = team.find(function (e) { return HRStore.attendanceFor(e.code, CONFIG.demo.prevPeriod).length > 0; });
    if (!demoEmp && team.length) {
      // Master-based team (attendance/payroll not loaded) — profile-first quick actions
      var pickE = team[0];
      return [
        { label: 'Team list', q: 'meri team dikhao' },
        { label: 'Employee profile', q: pickE.name + ' ka profile dikhao' },
        { label: 'Leave policy', q: 'leave policy kya hai' },
        { label: 'Late policy', q: 'late coming policy kya hai' },
        { label: 'PF/CF eligibility', q: 'PF/CF loan ki eligibility kya hai' },
        { label: 'Old vs current policy', q: 'old policy kya thi' }
      ];
    }
    var first = (demoEmp || team[0] || {}).name || 'Abdul Jabbar';
    var list = [
      { label: 'Team attendance issues', q: 'mere store mein kis employee ki attendance issue hai' },
      { label: 'Salary explain', q: first + ' ki salary kam kyun ayi' },
      { label: 'Attendance detail', q: first + ' ki attendance detail dikhao' },
      { label: 'Leave balance', q: first + ' ki leave balance batao' },
      { label: 'PF/CF eligibility', q: first + ' PF/CF loan eligibility check karo' },
      { label: 'Late policy', q: 'late coming policy kya hai' },
      { label: 'Old vs current policy', q: 'old policy kya thi' },
      { label: 'Team list', q: 'meri team dikhao' },
      { label: 'Leave balances (team)', q: 'leave balances dikhao' }
    ];
    if (s.role === 'hr') {
      list.unshift({ label: 'All-team salary list', q: 'November salary list dikhao' });
      list.unshift({ label: 'All employees', q: 'meri team dikhao' });
    }
    return list;
  }

  /* ================================================================== */
  /* Sidebar + panels                                                    */
  /* ================================================================== */

  function renderSidebar() {
    var s = state.session;
    $('#userName').textContent = s.name;
    $('#userRole').textContent = s.title + ' · ' + s.code;
    $('#userAvatar').textContent = s.name.split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
    $('#topbarSub').textContent = s.role === 'hr' ? 'HR Admin view · all stores (demo)' : 'Manager login · store-scoped access';

    var list = HRStore.accessibleEmployees(s, CONFIG.demo.period);
    $('#teamCount').textContent = '(' + list.length + ')';
    var teamEl = $('#teamList');
    teamEl.innerHTML = '';
    if (!list.length) {
      teamEl.innerHTML = '<div class="tiny muted">Is store me koi employee record nahi (naya store).</div>';
    }
    list.forEach(function (e) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'team-item';
      btn.innerHTML = '<span class="team-dot"></span><span><span class="team-item-name">' + esc(e.name) + '</span><br><span class="team-item-sub">' + esc(e.designation) + '</span></span>';
      btn.title = 'Ask about ' + e.name;
      btn.addEventListener('click', function () {
        if (e.masterOnly) sendUserMessage(e.code + ' ka profile dikhao');
        else sendUserMessage(e.name + ' ki attendance detail dikhao');
        closeSidebar();
      });
      teamEl.appendChild(btn);
    });

    // quick buttons
    var demoInTeam = list.find(function (e) { return HRStore.attendanceFor(e.code, CONFIG.demo.prevPeriod).length > 0; });
    var qEl = $('#sidebarQuick');
    qEl.innerHTML = '';
    [
      { label: 'Attendance issues', q: 'mere store mein kis employee ki attendance issue hai' },
      { label: 'Salary explain', q: (demoInTeam ? demoInTeam.name : (list[0] ? list[0].name : 'Abdul Jabbar')) + (demoInTeam ? ' ki salary kam kyun ayi' : ' ka profile dikhao') },
      { label: 'Leave policy', q: 'leave policy kya hai' },
      { label: 'Weekly off policy', q: 'weekly off payment policy kya hai' },
      { label: 'PF/CF & advance', q: 'PF/CF loan ki eligibility kya hai' },
      { label: 'Old policy (legacy)', q: 'old policy kya thi' },
      { label: 'Upload salary/attendance sheet', action: 'attach' }
    ].forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'quick-btn';
      b.textContent = item.label;
      b.addEventListener('click', function () {
        closeSidebar();
        if (item.action === 'attach') { $('#fileInput').click(); return; }
        sendUserMessage(item.q);
      });
      qEl.appendChild(b);
    });
  }

  function renderScope() {
    var s = state.session;
    var stores = HRStore.accessibleStores(s, CONFIG.demo.period);
    var list = HRStore.accessibleEmployees(s, CONFIG.demo.period);
    var prev = HRStore.accessibleEmployees(s, CONFIG.demo.prevPeriod);
    var elS = $('#sidebarScope');
    elS.innerHTML = '';
    elS.innerHTML =
      row('Role', s.title === 'HR Admin' ? 'HR Admin' : s.title) +
      row('Code', s.code) +
      row('Stores (Dec)', stores.map(function (c) { return c + ' · ' + HRStore.storeName(c); }).join(' | ') || '—') +
      row('Team (Dec)', list.length + ' employees') +
      row('Team (Nov)', prev.length + ' employees');
    var sc = $('#scopeCard');
    sc.innerHTML = '';
    sc.innerHTML =
      row('Current assignment', stores.join(', ') || '—') +
      row('Employees in scope (Dec)', String(list.length)) +
      row('Employees in scope (Nov)', String(prev.length)) +
      row('Historical note', 'Nov & Dec access alag — assignment history ke mutabiq.');
  }

  function row(k, v) {
    return '<div class="scope-row"><span class="scope-label">' + esc(k) + '</span><span class="scope-value">' + esc(v) + '</span></div>';
  }

  function renderSnapshot() {
    var s = state.session;
    var pk = CONFIG.demo.prevPeriod;
    var list = HRStore.accessibleEmployees(s, pk);
    var totals = { emp: list.length, absent: 0, lateExceed: 0, missing: 0, night: 0 };
    list.forEach(function (e) {
      var recs = HRStore.attendanceFor(e.code, pk);
      var sum = HRCalc.summarizeAttendance(recs);
      totals.absent += sum.absent;
      totals.missing += sum.missingPunch;
      var le = HRCalc.lateEval(sum.lateOccurrences, sum.lateMinutes);
      if (le.triggered) totals.lateExceed++;
    });
    $('#snapshotPeriod').textContent = HRCalc.periodLabel(pk);
    var cards = [
      { n: totals.emp, l: 'Employees (Nov scope)', cls: '' },
      { n: totals.absent, l: 'Absent days (total)', cls: totals.absent ? 'snap-warn' : 'snap-ok' },
      { n: totals.lateExceed, l: 'Late limit exceeded', cls: totals.lateExceed ? 'snap-danger' : 'snap-ok' },
      { n: totals.missing, l: 'Missing punches', cls: totals.missing ? 'snap-warn' : 'snap-ok' }
    ];
    $('#snapshotCards').innerHTML = cards.map(function (c) {
      return '<div class="snap ' + c.cls + '"><div class="snap-num">' + c.n + '</div><div class="snap-label">' + c.l + '</div></div>';
    }).join('');
  }

  function renderQuickRow(actions) {
    var el = $('#quickRow');
    el.innerHTML = '';
    if (state.pendingAttachment) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'quick-chip';
      chip.textContent = '📝 Paste table instead';
      chip.addEventListener('click', openPasteModal);
      el.appendChild(chip);
    }
    (actions || []).forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'quick-chip';
      b.textContent = a.label;
      b.addEventListener('click', function () { sendUserMessage(a.q); });
      el.appendChild(b);
    });
  }

  /* ================================================================== */
  /* Chat rendering                                                      */
  /* ================================================================== */

  function clearMessages() { $('#chatMessages').innerHTML = ''; }

  function scrollToBottom() {
    var m = $('#chatMessages');
    m.scrollTop = m.scrollHeight;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pushWelcome() {
    var s = state.session;
    var list = HRStore.accessibleEmployees(s, CONFIG.demo.period);
    var stores = HRStore.accessibleStores(s, CONFIG.demo.period);
    var blocks = [
      { type: 'p', text: 'Wa Alaikum Assalam, ' + s.name + '! Main aapka Stylo Retail HR Assistant hoon. (' + s.title + ' · ' + s.code + ')' },
      { type: 'p', text: s.role === 'hr'
        ? 'HR view me aap sab stores ke employees ke baare me pooch sakte hain (demo: all ' + list.length + ' employees).'
        : 'Aapke assigned store(s): ' + stores.map(function (c) { return c + ' (' + HRStore.storeName(c) + ')'; }).join(', ') + ' — team me ' + list.length + ' employees hain. Aap sirf apni team ke baare me pooch sakte hain.' },
      { type: 'p', text: 'Poochein ya buttons use karein — English, Roman Urdu ya Urdu me. Example: "Hamza Ali ki salary kam kyun ayi?", "mere store mein kis ki attendance issue hai?", "PF/CF eligibility kya hai?"' }
    ];
    renderAssistantReply({
      role: 'assistant', blocks: blocks, sources: [], meta: { intent: 'welcome', lang: 'roman' },
      quickActions: defaultQuickActions().slice(0, 6)
    }, { isWelcome: true });
  }

  function pushUserMessage(text, attachmentName) {
    var wrap = document.createElement('div');
    wrap.className = 'msg user';
    wrap.innerHTML =
      '<div class="msg-avatar">' + esc((state.session.name || 'U')[0]) + '</div>' +
      '<div class="msg-body"><div class="msg-bubble">' + esc(text) + (attachmentName ? '<div class="tiny" style="margin-top:6px;opacity:.85">📎 ' + esc(attachmentName) + '</div>' : '') + '</div></div>';
    $('#chatMessages').appendChild(wrap);
    scrollToBottom();
  }

  function pushTyping() {
    var wrap = document.createElement('div');
    wrap.className = 'msg assistant';
    wrap.id = 'typingMsg';
    wrap.innerHTML = '<div class="msg-avatar">S</div><div class="msg-body"><div class="msg-bubble"><span class="typing"><i></i><i></i><i></i></span></div></div>';
    $('#chatMessages').appendChild(wrap);
    scrollToBottom();
  }

  function removeTyping() {
    var t = $('#typingMsg');
    if (t) t.remove();
  }

  function renderAssistantReply(reply, opts) {
    opts = opts || {};
    state.lastReply = reply;
    var wrap = document.createElement('div');
    wrap.className = 'msg assistant';

    var body = document.createElement('div');
    body.className = 'msg-body';

    var bubble = document.createElement('div');
    bubble.className = 'msg-bubble' + (reply.lang === 'ur' ? ' urdu' : '');
    bubble.appendChild(buildBlocks(reply.blocks));

    body.appendChild(bubble);

    // meta tags
    var meta = document.createElement('div');
    meta.className = 'msg-meta';
    var mLang = { en: 'English', roman: 'Roman Urdu', ur: 'اردو' }[reply.meta && reply.meta.lang] || '';
    if (reply.meta && reply.meta.intent && reply.meta.intent !== 'welcome') {
      meta.innerHTML = '<span class="tag tag-violet">' + esc(reply.meta.intent) + '</span>' +
        '<span class="tag">' + esc(mLang) + '</span>' +
        '<span class="tag">' + esc(reply.meta.period || '') + '</span>' +
        (reply.employeeName ? '<span class="tag tag-ok">' + esc(reply.employeeName) + '</span>' : '') +
        (reply.meta.canon ? '<span class="tag" title="Normalized query">NLU: ' + esc(reply.meta.canon) + '</span>' : '');
      body.appendChild(meta);
    }

    // actions: speak + copy
    var actions = document.createElement('div');
    actions.className = 'msg-actions';
    var speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'mini-btn';
    speakBtn.textContent = '🔊 Suno';
    speakBtn.title = 'Read aloud (browser TTS)';
    speakBtn.addEventListener('click', function () { speakReply(reply); });
    actions.appendChild(speakBtn);
    var copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'mini-btn';
    copyBtn.textContent = '⧉ Copy';
    copyBtn.addEventListener('click', function () {
      var text = replyText(reply);
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Copied'); });
    });
    actions.appendChild(copyBtn);
    body.appendChild(actions);

    // quick actions
    if (reply.quickActions && reply.quickActions.length) {
      var q = document.createElement('div');
      q.className = 'reply-quick';
      reply.quickActions.forEach(function (a) {
        var c = document.createElement('button');
        c.type = 'button';
        c.className = 'quick-chip';
        c.textContent = a.label;
        c.addEventListener('click', function () { sendUserMessage(a.q); });
        q.appendChild(c);
      });
      body.appendChild(q);
    }

    wrap.innerHTML = '<div class="msg-avatar">S</div>';
    wrap.appendChild(body);
    $('#chatMessages').appendChild(wrap);

    // source panel
    renderSources(reply);
    scrollToBottom();

    if (!opts.noSpeak && state.speak) speakReply(reply);
  }

  function buildBlocks(blocks) {
    var root = document.createElement('div');
    root.className = 'reply-blocks';
    (blocks || []).forEach(function (b) { root.appendChild(buildBlock(b)); });
    return root;
  }

  function buildBlock(b) {
    var el;
    switch (b.type) {
      case 'h':
        el = document.createElement('div'); el.className = 'blk-h'; el.textContent = b.text; return el;
      case 'p':
        el = document.createElement('p'); el.className = 'blk-p'; el.textContent = b.text; return el;
      case 'ul': case 'ol':
        el = document.createElement(b.type === 'ul' ? 'ul' : 'ol'); el.className = 'blk-' + b.type;
        (b.items || []).forEach(function (it) { var li = document.createElement('li'); li.textContent = it; el.appendChild(li); });
        return el;
      case 'note':
        el = document.createElement('div'); el.className = 'blk-note'; el.textContent = b.text; return el;
      case 'ok':
        el = document.createElement('div'); el.className = 'blk-ok'; el.textContent = b.text; return el;
      case 'warn':
        el = document.createElement('div'); el.className = 'blk-warn'; el.textContent = b.text; return el;
      case 'hr':
        el = document.createElement('div'); el.className = 'blk-hr'; el.textContent = b.text || 'Kindly contact your HR representative for further assistance.'; return el;
      case 'formula':
        el = document.createElement('div'); el.className = 'blk-formula';
        el.innerHTML = '<span>' + esc(b.text) + '</span>' + (b.result ? '<span class="f-res">= ' + esc(b.result) + '</span>' : '');
        return el;
      case 'kv':
        el = document.createElement('div'); el.className = 'kv';
        (b.rows || []).forEach(function (r) {
          var rowEl = document.createElement('div'); rowEl.className = 'kv-row';
          rowEl.innerHTML = '<div class="kv-key">' + esc(r[0]) + '</div><div class="kv-val">' + esc(r[1]) + '</div>';
          el.appendChild(rowEl);
        });
        return el;
      case 'table':
        el = document.createElement('div'); el.className = 'tbl-wrap';
        var t = document.createElement('table'); t.className = 'tbl';
        var thead = document.createElement('thead'); var trh = document.createElement('tr');
        (b.headers || []).forEach(function (h) { var th = document.createElement('th'); th.textContent = h; trh.appendChild(th); });
        thead.appendChild(trh); t.appendChild(thead);
        var tb = document.createElement('tbody');
        (b.rows || []).forEach(function (r) {
          var tr = document.createElement('tr');
          r.forEach(function (c) { var td = document.createElement('td'); td.textContent = c; tr.appendChild(td); });
          tb.appendChild(tr);
        });
        t.appendChild(tb); el.appendChild(t);
        return el;
      default:
        el = document.createElement('p'); el.className = 'blk-p'; el.textContent = JSON.stringify(b);
        return el;
    }
  }

  function renderSources(reply) {
    var el = $('#sourcePanel');
    el.innerHTML = '';
    var meta = reply.meta || {};
    var info = document.createElement('div');
    info.className = 'tiny muted';
    info.innerHTML = 'Intent: <code>' + esc(meta.intent || '—') + '</code> · Lang: <code>' + esc(meta.lang || '—') + '</code> · Period: <code>' + esc(meta.period || '—') + '</code>' +
      (reply.employeeName ? ' · Employee: <code>' + esc(reply.employeeName) + '</code>' : '');
    el.appendChild(info);
    if (meta.canon) {
      var c = document.createElement('div');
      c.className = 'tiny muted';
      c.innerHTML = 'Normalized: <code>' + esc(meta.canon) + '</code>';
      el.appendChild(c);
    }
    if (reply.sources && reply.sources.length) {
      var wrap = document.createElement('div');
      wrap.className = 'sources-row';
      reply.sources.forEach(function (s) {
        var tag = document.createElement('span');
        var cls = s.status === 'confirmed' ? 'tag-ok' : (s.status === 'pending' ? 'tag-warn' : 'tag');
        tag.className = 'tag ' + cls;
        tag.textContent = (s.status || 'confirmed') + ' · ' + (s.label || '');
        wrap.appendChild(tag);
      });
      el.appendChild(wrap);
    }
    if (reply.meta && reply.meta.role) {
      var auth = document.createElement('div');
      auth.className = 'source-item';
      auth.innerHTML = '<span class="src-dot"></span><span>Authz: ' + esc(reply.meta.role) + ' · stores ' + esc((reply.meta.scopeStores || []).join(', ')) + '</span>';
      el.appendChild(auth);
    }
  }

  function replyText(reply) {
    var out = [];
    (reply.blocks || []).forEach(function (b) {
      if (b.text) out.push(b.text);
      if (b.items) out.push(b.items.join('\n'));
      if (b.headers) out.push(b.headers.join(' | '));
      if (b.rows) b.rows.forEach(function (r) { out.push(Array.isArray(r) ? r.join(' | ') : (r[0] + ' | ' + r[1])); });
    });
    return out.join('\n');
  }

  /* ================================================================== */
  /* Sending logic                                                       */
  /* ================================================================== */

  var busy = false;

  function sendUserMessage(text, attachment) {
    text = String(text || '').trim();
    if (!text && !attachment) return;
    if (busy) return;
    if (!text && attachment) text = 'is file ko analyze karo';

    pushUserMessage(text, attachment ? attachment.name : null);
    $('#chatInput').value = '';
    autoGrow($('#chatInput'));
    setBusy(true);
    pushTyping();

    var delay = 350 + Math.min(900, (text.length + (attachment ? 120 : 0)) * 2);
    setTimeout(function () {
      removeTyping();
      var reply;
      if (attachment) {
        if (attachment.pasteText) {
          var ctx = buildDocCtx();
          reply = root().DocEngine.handlePaste(ctx, attachment.pasteText);
        } else {
          // async file read
          root().DocEngine.handleFile(buildDocCtx(), attachment.file).then(function (r) {
            finishReply(r);
          }).catch(function (err) {
            finishReply({
              role: 'assistant', lang: 'roman', intent: 'document_analysis',
              blocks: [
                { type: 'warn', text: 'File read nahi ho saki: ' + (err && err.message ? err.message : String(err)) },
                { type: 'note', text: 'Kindly .xlsx/.csv file try karein ya table paste karein.' }
              ],
              sources: [], meta: { intent: 'document_analysis', lang: 'roman' }
            });
          });
          return;
        }
      } else {
        try {
          reply = HREngine.ask(state.session, state.engineState, text);
        } catch (err) {
          reply = {
            role: 'assistant', lang: 'roman', intent: 'error',
            blocks: [{ type: 'warn', text: 'Engine error: ' + (err && err.message ? err.message : String(err)) }],
            sources: [], meta: { intent: 'error', lang: 'roman' }
          };
        }
      }
      finishReply(reply);
    }, delay);
  }

  function root() { return window; }

  function buildDocCtx() {
    return { lang: 'roman', session: state.session };
  }

  function finishReply(reply) {
    setBusy(false);
    state.pendingAttachment = null;
    renderAttachmentBar();
    renderAssistantReply(reply);
    renderQuickRow(defaultQuickActions().slice(0, 7));
  }

  function setBusy(b) {
    busy = b;
    $('#sendBtn').disabled = b;
    $('#chatInput').disabled = b;
  }

  function autoGrow(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.min(130, ta.scrollHeight) + 'px';
  }

  /* ================================================================== */
  /* Attachments                                                         */
  /* ================================================================== */

  function renderAttachmentBar() {
    var bar = $('#attachmentBar');
    if (!state.pendingAttachment) { bar.hidden = true; bar.innerHTML = ''; return; }
    bar.hidden = false;
    var a = state.pendingAttachment;
    bar.innerHTML = '<span>📎 <strong>' + esc(a.name) + '</strong> ' + (a.size ? '(' + Math.round(a.size / 1024) + ' KB)' : '') + '</span>' +
      '<button type="button" class="x" id="removeAttach">✕</button>';
    $('#removeAttach').addEventListener('click', function () { state.pendingAttachment = null; renderAttachmentBar(); });
  }

  function onFilePicked(file) {
    if (!file) return;
    var name = (file.name || '').toLowerCase();
    if (!/\.(xlsx|xlsm|csv|txt|pdf)$/.test(name)) { toast('Sirf .xlsx, .csv, .txt ya .pdf'); return; }
    state.pendingAttachment = { name: file.name, size: file.size, file: file };
    renderAttachmentBar();
    toast('File attached — message send karein (ya seedha send)');
    setTimeout(function () {
      if (state.pendingAttachment) sendUserMessage($('#chatInput').value || 'is file ko analyze karo', state.pendingAttachment);
    }, 250);
  }

  function openPasteModal() {
    $('#pasteModal').hidden = false;
    $('#pasteArea').focus();
  }
  function closePasteModal() { $('#pasteModal').hidden = true; }

  /* ================================================================== */
  /* Voice                                                               */
  /* ================================================================== */

  var recognition = null;
  function initRecognition() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    var rec = new SR();
    rec.lang = 'ur-PK';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    rec.onresult = function (evt) {
      var txt = '';
      for (var i = evt.resultIndex; i < evt.results.length; i++) txt += evt.results[i][0].transcript;
      $('#chatInput').value = txt;
      autoGrow($('#chatInput'));
      stopListening();
      sendUserMessage(txt);
    };
    rec.onerror = function () { stopListening(); toast('Voice input error — typing use karein'); };
    rec.onend = function () { stopListening(); };
    return rec;
  }

  function startListening() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('Is browser me voice input support nahi (Chrome/Edge try karein)'); return; }
    if (!recognition) recognition = initRecognition();
    try {
      recognition.start();
      state.listening = true;
      $('#micBtn').classList.add('listening');
      toast('Bol rahe hain… (mic on)');
    } catch (e) { stopListening(); }
  }
  function stopListening() {
    state.listening = false;
    var m = $('#micBtn'); if (m) m.classList.remove('listening');
  }

  function stopSpeaking() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  function speakReply(reply) {
    if (!('speechSynthesis' in window)) { toast('Voice output is browser me support nahi'); return; }
    stopSpeaking();
    var text = replyText(reply);
    if (!text) return;
    // trim slightly for TTS
    if (text.length > 1200) text = text.slice(0, 1200) + '…';
    var u = new SpeechSynthesisUtterance(text);
    var lang = (reply.meta && reply.meta.lang) || 'roman';
    if (lang === 'ur') u.lang = 'ur-PK'; else if (lang === 'en') u.lang = 'en-US'; else u.lang = 'en-IN';
    u.rate = 1.0;
    window.speechSynthesis.speak(u);
  }

  /* ================================================================== */
  /* Misc UI                                                             */
  /* ================================================================== */

  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }

  function openSidebar() { $('#sidebar').classList.add('open'); $('#sidebarOverlay').classList.add('show'); }
  function closeSidebar() { $('#sidebar').classList.remove('open'); $('#sidebarOverlay').classList.remove('show'); }

  /* ================================================================== */
  /* Safe storage (file:// ya private mode me localStorage block ho sakta) */
  /* ================================================================== */
  var memStore = { v: null };
  function safeStore() {
    return {
      get: function () {
        try { return JSON.parse(window.localStorage.getItem('stylo_hr_session') || 'null'); }
        catch (e) { return memStore.v; }
      },
      set: function (obj) {
        memStore.v = obj;
        try { window.localStorage.setItem('stylo_hr_session', JSON.stringify(obj)); } catch (e) { /* ignore */ }
      },
      clear: function () {
        memStore.v = null;
        try { window.localStorage.removeItem('stylo_hr_session'); } catch (e) { /* ignore */ }
      }
    };
  }

  /* ================================================================== */
  /* Wire-up                                                             */
  /* ================================================================== */

  function init() {
    // login
    $('#loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      doLogin($('#loginId').value, $('#loginPass').value);
    });
    $$('.demo-chip').forEach(function (c) {
      c.addEventListener('click', function () {
        $('#loginId').value = c.getAttribute('data-id');
        $('#loginPass').value = c.getAttribute('data-pw');
        doLogin($('#loginId').value, $('#loginPass').value);
      });
    });

    $('#logoutBtn').addEventListener('click', logout);
    $('#resetChat').addEventListener('click', function () {
      state.engineState = HREngine.makeState();
      clearMessages();
      pushWelcome();
      renderQuickRow(defaultQuickActions());
    });
    $('#menuBtn').addEventListener('click', openSidebar);
    $('#sidebarClose').addEventListener('click', closeSidebar);
    $('#sidebarOverlay').addEventListener('click', closeSidebar);

    // composer
    var input = $('#chatInput');
    input.addEventListener('input', function () { autoGrow(input); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendUserMessage(input.value, state.pendingAttachment);
      }
    });
    $('#composerForm').addEventListener('submit', function (e) {
      e.preventDefault();
      sendUserMessage(input.value, state.pendingAttachment);
    });

    // attachment
    $('#attachBtn').addEventListener('click', function () {
      // show small choice: file or paste
      if (state.pendingAttachment) { $('#fileInput').click(); return; }
      openAttachChoice();
    });
    $('#fileInput').addEventListener('change', function (e) {
      onFilePicked(e.target.files[0]);
      e.target.value = '';
    });

    // paste modal
    $('#pasteClose').addEventListener('click', closePasteModal);
    $('#pasteCancel').addEventListener('click', closePasteModal);
    $('#pasteRun').addEventListener('click', function () {
      var txt = $('#pasteArea').value;
      if (!txt.trim()) return;
      closePasteModal();
      state.pendingAttachment = { name: 'Pasted table', pasteText: txt };
      renderAttachmentBar();
      sendUserMessage('is table ko analyze karo', state.pendingAttachment);
    });

    // voice
    $('#micBtn').addEventListener('click', function () {
      if (state.listening) { stopListening(); return; }
      startListening();
    });
    $('#speakToggle').addEventListener('click', function () {
      state.speak = !state.speak;
      var b = $('#speakToggle');
      b.setAttribute('aria-pressed', state.speak ? 'true' : 'false');
      b.textContent = state.speak ? '🔊' : '🔇';
      b.title = state.speak ? 'Voice replies ON' : 'Voice replies OFF';
      if (!state.speak) stopSpeaking();
      toast(state.speak ? 'Voice replies ON' : 'Voice replies OFF');
    });

    // restore session
    try {
      var saved = safeStore().get();
      if (saved) {
        var s = HRStore.authenticate(saved.id, saved.pw);
        if (s) { state.session = s; state.engineState = HREngine.makeState(); showApp(); return; }
      }
    } catch (e) { /* ignore */ }
  }

  /* Attach choice popup (file vs paste) */
  function openAttachChoice() {
    // reuse pasteModal as a mini chooser: simplest — open file picker directly, paste option is in quick row
    $('#fileInput').click();
  }

  window.addEventListener('error', function (e) {
    // ignore promise rejections etc.
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
