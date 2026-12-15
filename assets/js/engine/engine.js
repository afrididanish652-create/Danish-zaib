/* =====================================================================
 * Stylo Retail HR Assistant — ENGINE (intent → data → calc → reply)
 * ---------------------------------------------------------------------
 * Flow (as decided):
 *   Question → NLU → Permission/Assignment → Data → Policy + HRCalc
 *   → Human-like reply (EN / Roman Urdu / Urdu mirror)
 *
 * Rules baked in:
 *   - Current policy default; legacy sirf poochne par
 *   - Unexecutable actions: "kindly contact your HR representative"
 *   - HR: no guessing; pending items par guess nahi
 *   - Calculations sirf HRCalc se (LLM nahi)
 * ===================================================================== */
(function (root) {
  'use strict';

  var B = root.Respond.B;
  var V = root.Respond.V;
  var pick = root.Respond.pick;
  var src = root.Respond.source;
  var hrBlock = root.Respond.hrBlock;

  var money = function (n) { return root.HRCalc.fmtMoney(n); };
  var R2 = function (n) { return root.HRCalc.round2(n); };

  /* ------------------------------------------------------------------ */
  /* Context helpers                                                     */
  /* ------------------------------------------------------------------ */

  var LAST_EMP_INTENTS = {
    salary_summary: 1, deduction_explain: 1, commission_calc: 1, commission_info: 1, salary_structure: 1,
    leave_balance: 1, leave_apply: 1, leave_policy: 1, leave_family: 1, leave_family_eligibility: 1,
    leave_carry: 1, leave_encashment: 1, leave_leaver: 1,
    attendance_summary: 1, employee_profile: 1,
    loan_status: 1, pfcf_calc: 1, advance_calc: 1,
    marriage_self: 1, marriage_sister: 1, marriage_info: 1,
    documents: 1, late_impact: 1, weeklyoff_policy: 1, roster: 1, transfer_history: 1,
    missing_punch: 1, absent_policy: 1, late_policy: 1, medical: 1, notice_deduction: 1, resignation: 1
  };

  function detectStoreMention(canon) {
    // by store code (canonicalized dashes removed -> "104053") or by store name words
    var m = canon.match(/\b(1040\d{2}|1041\d{2})\b/);
    if (m) return m[1];
    var hit = null;
    DUMMY_DATA.stores.forEach(function (s) {
      var nm = root.HRStore.normalizeText(s.name);
      var words = nm.split(' ').filter(function (w) { return w.length > 3 && ['store', 'mall', 'main', 'new', 'high', 'street', 'clifton', 'boulevard', 'bazaar', 'chowk'].indexOf(w) < 0; });
      var matched = words.filter(function (w) { return canon.split(' ').indexOf(w) >= 0; });
      if (matched.length >= 1 && (words.length <= 2 ? matched.length === words.length : matched.length >= 2)) {
        hit = s.code;
      }
    });
    return hit;
  }

  function detectEmployeeCode(input) {
    var m = String(input).match(/E\s?-?\d{6}\s?-?\d{1,2}/i);
    if (!m) return null;
    return m[0].toUpperCase().replace(/\s+/g, '').replace(/^E(?=\d)/, 'E-').replace(/(\d{6})(\d{1,2})$/, '$1-$2');
  }

  function matchEmployeeInText(canon, list) {
    var padded = ' ' + canon + ' ';
    var toks = canon.split(' ').filter(Boolean);
    var set = {};
    toks.forEach(function (t) { set[t] = 1; });
    var full = [], partial = [];
    (list || []).forEach(function (e) {
      var n = root.HRStore.normalizeText(e.name);
      var parts = n.split(' ');
      if (padded.indexOf(' ' + n + ' ') >= 0) { full.push(e); return; }
      var hits = parts.filter(function (p) { return p.length >= 3 && set[p]; });
      var firstHit = parts.length > 0 && parts[0].length >= 3 && set[parts[0]] === 1;
      if (hits.length >= 2 || (hits.length >= 1 && firstHit)) partial.push({ e: e, hits: hits.length, first: firstHit });
    });
    if (full.length) return { matches: full, exact: true };
    // if a partial hit has 2+ name tokens matched -> strong
    var strong = partial.filter(function (p) { return p.hits >= 2; }).map(function (p) { return p.e; });
    if (strong.length) return { matches: strong, exact: false };
    return { matches: partial.map(function (p) { return p.e; }), exact: false };
  }

  function pickPeriod(canon, ent, intent) {
    if (ent && ent.monthHint) return ent.monthHint;
    if (/\b(last month|pichla month)\b/.test(canon)) return '2026-11';
    if (/\b(this month|current month)\b/.test(canon)) return '2026-12';
    if (/\b(november|nov)\b/.test(canon)) return '2026-11';
    if (/\b(december|dec)\b/.test(canon)) return '2026-12';
    // Attendance/salary-type employee-data intents -> last COMPLETE processed month (Nov 2026)
    if (intent && /^(salary_summary|deduction_explain|deduction_carton|deduction_inventory|deduction_eobi|deduction_tax|commission_calc|salary_compare|deduction_types|attendance_summary|attendance_issues_team|late_impact|missing_punch|early_out)$/.test(intent)) return '2026-11';
    return '2026-12';
  }

  function buildContext(session, state, input, canon, ent, intent) {
    var period = pickPeriod(canon, ent, intent);
    var ctx = {
      session: session, state: state || {}, period: period,
      emp: null, own: null, denied: null, ambiguous: null,
      accessible: root.HRStore.accessibleEmployees(session, period),
      list: null, periodFromText: !!((ent && ent.monthHint) || /last month|this month|november|december|\bnov\b|\bdec\b/.test(canon)),
      storeMention: detectStoreMention(canon)
    };
    var accessible = ctx.accessible;
    ctx.list = accessible;

    // HR: optional store filter
    if (session.role === 'hr' && ctx.storeMention) {
      ctx.list = accessible.filter(function (e) {
        var a = root.HRStore.assignmentFor(e.code, period);
        return (a ? a.storeCode : e.storeCode) === ctx.storeMention;
      });
    }

    // explicit employee code
    var code = detectEmployeeCode(input);
    if (code) {
      var foundAll = root.HRStore.findEmployee(code);
      if (foundAll) {
        if (root.HRStore.canAccessEmployee(session, foundAll.code, period) &&
            (session.role === 'hr' || ctx.list.indexOf(foundAll) >= 0)) {
          ctx.emp = foundAll;
        } else {
          ctx.denied = foundAll;
        }
      }
    }

    // name mention:
    //   1) Pehle POORE naam ka global match (e.g. "Ali Raza") — agar wo employee
    //      kisi aur team ka hai to clearly access-denied dikhana hai.
    //   2) Phir apni accessible team me partial match (e.g. "Sana" -> Sana Yousaf).
    if (!ctx.emp && !ctx.denied) {
      var globalFull = matchEmployeeInText(canon, DUMMY_DATA.employees);
      var fullOnly = globalFull.exact ? globalFull.matches : [];
      if (fullOnly.length === 1) {
        var g = fullOnly[0];
        if (accessible.indexOf(g) >= 0 && (session.role === 'hr' || ctx.list.indexOf(g) >= 0)) ctx.emp = g;
        else ctx.denied = g;
      } else if (fullOnly.length > 1) {
        ctx.ambiguous = fullOnly.filter(function (m) { return accessible.indexOf(m) >= 0; });
        if (!ctx.ambiguous.length) ctx.ambiguous = fullOnly;
      } else {
        var res = matchEmployeeInText(canon, ctx.list);
        if (res.matches.length === 1) ctx.emp = res.matches[0];
        else if (res.matches.length > 1) ctx.ambiguous = res.matches;
        else if (session.role !== 'hr') {
          var allRes = matchEmployeeInText(canon, DUMMY_DATA.employees);
          if (allRes.matches.length === 1 && accessible.indexOf(allRes.matches[0]) < 0) ctx.denied = allRes.matches[0];
        }
      }
    }

    // pronouns "my" (meri/mera/apni/my...) / "his" (uski/uska/his...)
    if (!ctx.emp && !ctx.denied && !ctx.ambiguous) {
      var pn = root.NLU.pronouns ? root.NLU.pronouns(input) : { my: /(^|\s)my(\s|$)/.test(canon), his: false };
      if (pn.his) {
        if (state && state.lastEmpCode) {
          var last = root.HRStore.findEmployee(state.lastEmpCode);
          if (last && accessible.indexOf(last) >= 0) ctx.emp = last;
        }
      } else if (pn.my && !/(store|team|staff|employees|subordinates|branch|shop)/i.test(canon)) {
        if (session.role === 'manager') {
          var mgrRec = DUMMY_DATA.managers.find(function (m) { return m.code === session.code; });
          var selfEmp = mgrRec && mgrRec.employeeCode ? root.HRStore.findEmployee(mgrRec.employeeCode) : null;
          if (selfEmp && accessible.indexOf(selfEmp) >= 0) ctx.emp = selfEmp; else ctx.own = 'manager';
        } else {
          ctx.own = 'hr';
        }
      }
    }

    // Tiny follow-up ("aur deduction?" / "aur attendance?") — sirf jab message
    // chhota ho aur usme apna action-noun na ho (warna "late policy" jaise
    // policy sawal pichle employee par chipak jate hain).
    var ACTION_NOUN = /\b(leave|loan|advance|commission|roster|profile|marriage|notice|resignation|family|policy|rule|rules)\b/;
    var words = canon.split(/\s+/).filter(Boolean).length;
    if (!ctx.emp && !ctx.denied && !ctx.ambiguous && !ctx.own && state && state.lastEmpCode && LAST_EMP_INTENTS[intent] && !ACTION_NOUN.test(canon) && words <= 4) {
      var lastE = root.HRStore.findEmployee(state.lastEmpCode);
      if (lastE && accessible.indexOf(lastE) >= 0) ctx.emp = lastE;
    }

    // Period resolution: agar employee ka joining date requested period ke baad
    // hai to us period me employee exist nahi karta -> current period le lo.
    if (ctx.emp) {
      if (ctx.period === '2026-11' && ctx.emp.joiningDate > '2026-11-30') ctx.period = '2026-12';
    }

    // Unknown-name detection: agar user ne koi proper-naam likha (capitalized token
    // jo kisi employee se match nahi hua) to "kis employee" poochna chahiye,
    // team-table dikhane ke bajaye.
    if (!ctx.emp && !ctx.denied && !ctx.ambiguous && !ctx.own) {
      var STOP_CAP = { what: 1, which: 1, who: 1, where: 1, when: 1, why: 1, how: 1, please: 1, show: 1, tell: 1, explain: 1, list: 1, check: 1, november: 1, december: 1, nov: 1, dec: 1, pf: 1, cf: 1, hr: 1, eobi: 1, pessi: 1, jubilee: 1, store: 1, manager: 1, sales: 1, associate: 1, retail: 1, coordinator: 1, stock: 1, controller: 1, gallery: 1, in: 1, charge: 1, my: 1, team: 1, staff: 1, salary: 1, leave: 1, attendance: 1, late: 1, annual: 1, family: 1, owner: 1, the: 1, is: 1, are: 1, of: 1, for: 1, and: 1, can: 1, you: 1, do: 1, does: 1, this: 1, that: 1, total: 1, all: 1, get: 1, give: 1, week: 1, weekly: 1, off: 1, day: 1, payment: 1, policy: 1, rules: 1, rule: 1, loan: 1, advance: 1, commission: 1, deduction: 1, roster: 1, shift: 1, notice: 1, bond: 1, mr: 1, mrs: 1, miss: 1 };
      var capTok = null;
      String(input || '').split(/[^A-Za-z]+/).forEach(function (w) {
        if (!w || capTok) return;
        if (/^[A-Z][a-z]{2,}$/.test(w) && !STOP_CAP[w.toLowerCase()]) capTok = w;
      });
      if (capTok) ctx.unknownNameToken = capTok;
    }

    return ctx;
  }

  /* ------------------------------------------------------------------ */
  /* Small builders                                                      */
  /* ------------------------------------------------------------------ */

  function empRef(emp) { return emp.name + ' (' + emp.code + ')'; }

  function empMeta(ctx, emp) {
    var lang = ctx.lang;
    var v = V[lang];
    var a = root.HRStore.employeeWithAssignment(emp, ctx.period);
    return B.kv([
      [v.name, emp.name + ' — ' + emp.code],
      [v.designation, emp.designation + ' (' + emp.employeeType + ')'],
      [v.store, a.activeStoreName + ' (' + a.activeStoreCode + ')'],
      [v.cluster, emp.cluster],
      [v.periodLabel, root.HRCalc.periodLabel(ctx.period)]
    ]);
  }

  function askWhichEmployee(ctx, intent) {
    var lang = ctx.lang;
    var list = ctx.list || [];
    var lines = list.slice(0, 12).map(function (e) { return e.name + ' — ' + e.designation; });
    if (lang === 'en') {
      return {
        blocks: [
          B.p('Which employee do you mean? Please tell me the name (or employee code).'),
          B.ul(lines),
          B.note('Example: "' + (list[0] ? list[0].name.split(' ')[0] : 'Ali') + ' ki attendance check karo"')
        ], sources: []
      };
    }
    if (lang === 'ur') {
      return {
        blocks: [
          B.p('آپ کس ملازم کے بارے میں پوچھ رہے ہیں؟ براہِ کرم نام یا ملازم کوڈ بتائیں۔'),
          B.ul(lines)
        ], sources: []
      };
    }
    return {
      blocks: [
        B.p('Aap kis employee ke baare me pooch rahe hain? Naam ya employee code bata dein.'),
        B.ul(lines),
        B.note('Example: "' + (list[0] ? list[0].name.split(' ')[0] : 'Ali') + ' ki attendance check karo"')
      ], sources: []
    };
  }

  function deniedBlock(ctx, emp) {
    var lang = ctx.lang;
    var v = V[lang];
    var a = root.HRStore.employeeWithAssignment(emp, ctx.period);
    var stores = root.HRStore.accessibleStores(ctx.session, ctx.period);
    var msg = pick(lang,
      'Access nahi hai: ' + emp.name + ' (' + emp.code + ') aapke assigned store/team me nahi hain (wo ' + a.activeStoreName + ' — store ' + a.activeStoreCode + ' me hain). Manager sirf apne assigned store(s) ke employees ka data dekh sakta hai.',
      'Access nahi hai: ' + emp.name + ' (' + emp.code + ') aapke assigned store/team me nahi hain (wo ' + a.activeStoreName + ' — store ' + a.activeStoreCode + ' me hain). Manager sirf apne assigned store(s) ke employees ka data dekh sakta hai.',
      'رسائی نہیں ہے: ' + emp.name + ' (' + emp.code + ') آپ کے مقرر کردہ اسٹور/ٹیم میں نہیں ہیں (وہ ' + a.activeStoreName + ' — اسٹور ' + a.activeStoreCode + ' میں ہیں)۔ مینیجر صرف اپنے اسٹور کے ملازمین کا ڈیٹا دیکھ سکتا ہے۔'
    );
    var blocks = [B.warn(msg)];
    if (stores.length) {
      blocks.push(B.p(pick(lang,
        'Aapke assigned store(s): ' + stores.join(', ') + '. Aap apni team ke employees ke baare me pooch sakte hain.',
        'Aapke assigned store(s): ' + stores.join(', ') + '. Aap apni team ke employees ke baare me pooch sakte hain.',
        'آپ کے اسٹورز: ' + stores.join(', ') + '۔ آپ اپنی ٹیم کے ملازمین کے بارے میں پوچھ سکتے ہیں۔')));
    }
    return { blocks: blocks, sources: [src('Access rule — ACC-03/ACC-05', 'confirmed', 'Manager-based access model')] };
  }

  function ambiguousBlock(ctx) {
    var lang = ctx.lang;
    var names = ctx.ambiguous.map(function (e) { return e.name + ' — ' + e.designation; });
    return {
      blocks: [
        B.p(pick(lang, 'Ek se zyada employees match karte hain. Poora naam ya employee code bata dein:', 'Ek se zyada employees match karte hain. Poora naam ya employee code bata dein:', 'ایک سے زیادہ ملازمین میچ کرتے ہیں۔ پورا نام یا ملازم کوڈ بتائیں:')),
        B.ul(names)
      ], sources: []
    };
  }

  function managerOwnBlock(ctx) {
    var lang = ctx.lang;
    return {
      blocks: [
        B.note(pick(lang,
          'Aapka login Manager account hai. Demo dataset me payroll/attendance records retail staff (E-xxxxxx-xx codes) ke liye hain — manager ki apni salary/attendance is demo me shamil nahi. Aap apni team ke kisi employee ke baare me pooch sakte hain (example: "Ali Raza ki salary explain karo").',
          'Aapka login Manager account hai. Demo data me payroll/attendance records retail staff (E-xxxxxx-xx) ke liye hain — manager ki apni salary/attendance is demo me shamil nahi. Aap apni team ke kisi employee ke baare me pooch sakte hain (example: "Ali Raza ki salary explain karo").',
          'آپ کا لاگ ان مینیجر اکاؤنٹ ہے۔ ڈیمو ڈیٹا میں پے رول/حاضری کے ریکارڈ ریٹیل اسٹاف (E-xxxxxx-xx) کے لیے ہیں — مینیجر کی اپنی تنخواہ/حاضری اس ڈیمو میں شامل نہیں۔ آپ اپنی ٹیم کے کسی ملازم کے بارے میں پوچھ سکتے ہیں۔')),
        B.p(pick(lang, 'Aapki current team:', 'Aapki current team:', 'آپ کی موجودہ ٹیم:'))
      ].concat([B.ul((ctx.list || []).map(function (e) { return e.name + ' — ' + e.designation + ' (' + e.code + ')'; }))]),
      sources: []
    };
  }

  function needEmp(ctx, fallbackHandler) {
    if (ctx.denied) return deniedBlock(ctx, ctx.denied);
    if (ctx.ambiguous) return ambiguousBlock(ctx);
    if (ctx.emp) return null;
    if (ctx.own === 'manager') return managerOwnBlock(ctx);
    if (ctx.own === 'hr') {
      return {
        blocks: [B.p(pick(ctx.lang, 'HR view me "my" record nahi hota — kisi employee ka naam ya code bata dein (sab 27 employees accessible hain).', 'HR view me "my" record nahi hota — kisi employee ka naam ya code bata dein (sab 27 employees accessible hain).', 'HR ویو میں "my" ریکارڈ نہیں ہوتا — کسی ملازم کا نام یا کوڈ بتائیں۔'))],
        sources: []
      };
    }
    return askWhichEmployee(ctx);
  }

  function makeReply(ctx, intent, blocks, sources, extra) {
    var r = {
      role: 'assistant',
      blocks: blocks,
      lang: ctx.lang,
      intent: intent,
      sources: sources || []
    };
    if (ctx.emp) {
      r.employee = ctx.emp.code;
      r.employeeName = ctx.emp.name;
      r.period = ctx.period;
    }
    if (extra) Object.assign(r, extra);
    return r;
  }

  /* ================================================================== */
  /* HANDLERS                                                            */
  /* ================================================================== */

  var H = {};

  /* ------------------------- social ------------------------- */

  H.greeting = function (ctx) {
    var lang = ctx.lang, s = ctx.session;
    var blocks = [];
    blocks.push(B.p(pick(lang,
      'Wa Alaikum Assalam, ' + s.name + '! Main aapka Stylo Retail HR Assistant hoon. Aap apni team ke employees ke attendance, leave, salary/deductions, commission, roster, PF/CF aur HR policies ke baare me naturally pooch sakte hain — English, Urdu ya Roman Urdu me.',
      'Wa Alaikum Assalam, ' + s.name + '! Main aapka Stylo Retail HR Assistant hoon. Aap apni team ke employees ke attendance, leave, salary/deductions, commission, roster, PF/CF aur HR policies ke baare me naturally pooch sakte hain — English, Urdu ya Roman Urdu me.',
      'وعلیکم السلام، ' + s.name + '! میں آپ کا اسٹائلو ریٹیل HR اسسٹنٹ ہوں۔ آپ اپنی ٹیم کے ملازمین کی حاضری، چھٹیاں، تنخواہ/کٹوتی، کمیشن، روسٹر، PF/CF اور HR پالیسیوں کے بارے میں پوچھ سکتے ہیں۔'
    )));
    blocks.push(B.p(pick(lang, 'Kuch examples:', 'Kuch examples:', 'کچھ مثالیں:')));
    blocks.push(B.ul([
      pick(lang, '"Mere store me kis employee ki attendance issue hai?"', '"Mere store me kis employee ki attendance issue hai?"', '"میرے اسٹور میں کس ملازم کی حاضری کا مسئلہ ہے؟"'),
      pick(lang, '"Abdul Jabbar ki salary kam kyun ayi?"', '"Abdul Jabbar ki salary kam kyun ayi?"', '"عبدالجبار کی تنخواہ کم کیوں آئی؟"'),
      pick(lang, '"PF/CF loan ki eligibility kya hai?"', '"PF/CF loan ki eligibility kya hai?"', '"PF/CF قرض کی اہلیت کیا ہے؟"'),
      pick(lang, '"Weekly off payment ka rule batao"', '"Weekly off payment ka rule batao"', '"ویکلی آف پیمنٹ کا قاعدہ بتاؤ"'),
      pick(lang, '"Annual leaves kitni bachi hain?"', '"Annual leaves kitni bachi hain?"', '"سالانہ چھٹیاں کتنی باقی ہیں؟"')
    ]));
    return makeReply(ctx, 'greeting', blocks, [], {
      quickActions: [
        { label: 'Attendance issues', q: 'mere store mein kis employee ki attendance issue hai' },
        { label: 'Salary summary', q: 'Abdul Jabbar ki salary explain karo' },
        { label: 'Leave balance', q: 'Sana Yousaf ki leave balance batao' },
        { label: 'PF/CF eligibility', q: 'Ali Raza PF/CF loan eligibility check karo' },
        { label: 'Weekly off policy', q: 'weekly off payment policy kya hai' },
        { label: 'Policies', q: 'policies kya hain' }
      ]
    });
  };

  H.thanks = function (ctx) {
    return makeReply(ctx, 'thanks', [B.p(pick(ctx.lang,
      'Koi baat nahi! Kuch aur poochna ho to main yahin hoon.',
      'Koi baat nahi! Kuch aur poochna ho to main yahin hoon.',
      'کوئی بات نہیں! کچھ اور پوچھنا ہو تو میں یہیں ہوں۔'))], []);
  };

  H.bye = function (ctx) {
    return makeReply(ctx, 'bye', [B.p(pick(ctx.lang,
      'Allah Hafiz! Apna khayal rakhna.',
      'Allah Hafiz! Apna khayal rakhna.',
      'اللہ حافظ! اپنا خیال رکھنا۔'))], []);
  };

  H.help = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Main Stylo Retail managers ke liye HR Assistant hoon. Main ye kaam kar sakta hoon:',
        'Main Stylo Retail managers ke liye HR Assistant hoon. Main ye kaam kar sakta hoon:',
        'میں اسٹائلو ریٹیل مینیجرز کے لیے HR اسسٹنٹ ہوں۔ میں یہ کام کر سکتا ہوں:')),
      B.ul(pick(lang, [
        'Policy answers — leave, attendance, late/absent, weekly off, PF/CF, advance, benefits, marriage, medical, hiring, transfer, notice/F&F, documents (sirf current policy; old policy sirf poochne par)',
        'Employee data (authorized team only) — attendance summary, late/absent/missing punch, leave balance, roster',
        'Salary analysis — November payroll ka breakdown aur har deduction ka reason (policy ke saath)',
        'Calculations — absent deduction, late impact, weekly-off payment, commission (demo %), PF/CF eligibility, advance, marriage eligibility, notice deduction',
        'Team analysis — "kis ki attendance issue hai", "kis ki 4 se zyada late hain"',
        'Document upload — salary sheet / attendance sheet (.xlsx/.csv ya paste) ka analysis',
        'Urdu, Roman Urdu aur English — aap jis language me likhein, usi me jawab'
      ], [
        'Policy answers — leave, attendance, late/absent, weekly off, PF/CF, advance, benefits, marriage, medical, hiring, transfer, notice/F&F, documents (sirf current policy; old policy sirf poochne par)',
        'Employee data (sirf authorized team) — attendance summary, late/absent/missing punch, leave balance, roster',
        'Salary analysis — November payroll breakdown aur har deduction ka reason (policy ke saath)',
        'Calculations — absent deduction, late impact, weekly off payment, commission (demo %), PF/CF eligibility, advance, marriage eligibility, notice deduction',
        'Team analysis — "kis ki attendance issue hai", "kis ki 4 se zyada late hain"',
        'Document upload — salary sheet / attendance sheet (.xlsx/.csv ya paste) ka analysis',
        'Urdu, Roman Urdu aur English — aap jis language me likhein, usi me jawab'
      ], [
        'پالیسی کے جوابات — چھٹیاں، حاضری، لیٹ/غیر حاضری، ویکلی آف، PF/CF، ایڈوانس، مراعات، شادی، طبی، ہائرنگ، ٹرانسفر، نوٹس/F&F، دستاویزات (صرف موجودہ پالیسی)',
        'ملازمین کا ڈیٹا (صرف آپ کی ٹیم) — حاضری کا خلاصہ، لیٹ/غیر حاضری/پنچ مسنگ، چھٹیوں کا بیلنس، روسٹر',
        'تنخواہ کا تجزیہ — نومبر پے رول کی تفصیل اور ہر کٹوتی کی وجہ',
        'حسابات — غیر حاضری کٹوتی، لیٹ کا اثر، آف ڈے پیمنٹ، کمیشن (ڈیمو %)، PF/CF اہلیت، ایڈوانس، شادی اہلیت، نوٹس کٹوتی',
        'ٹیم تجزیہ — "کس کی حاضری کا مسئلہ ہے"، "کس کے 4 سے زیادہ لیٹ ہیں"',
        'دستاویز اپ لوڈ — salary sheet / attendance sheet کا تجزیہ',
        'اردو، رومن اردو اور انگریزی — جس زبان میں لکھیں، اسی میں جواب'
      ])),
      B.note(pick(lang,
        'Limitations: main koi HR action khud execute nahi karta (leave/loan/transfer apply, roster change, letter issue nahi). Aisa case ho to main aapko HR representative se contact karne ka raasta bataunga. Live AX/ESS/payroll/basirat connected nahi — ye prototype dummy data par chalta hai.',
        'Limitations: main koi HR action khud execute nahi karta (leave/loan/transfer apply, roster change, letter issue nahi). Aisa case ho to main aapko HR representative se contact karne ka raasta bataunga. Live AX/ESS/payroll/basirat connected nahi — ye prototype dummy data par chalta hai.',
        'حدود: میں کوئی HR عمل خود انجام نہیں دیتا (چھٹی/قرض/ٹرانسفر اپلائی، روسٹر تبدیلی، لیٹر اجرا نہیں)۔ ایسی صورت میں میں آپ کو HR نمائندے سے رابطے کا راستہ بتاؤں گا۔ لائیو سسٹمز کنیکٹڈ نہیں — یہ پروٹوٹائپ ڈیمو ڈیٹا پر چلتا ہے۔'))
    ];
    return makeReply(ctx, 'help', blocks, [], {
      quickActions: [
        { label: 'Team attendance', q: 'mere store mein kis employee ki attendance issue hai' },
        { label: 'Salary explain', q: 'Abdul Jabbar ki salary kam kyun ayi' },
        { label: 'Leave policy', q: 'leave policy kya hai' },
        { label: 'Old policy', q: 'old policy kya thi' },
        { label: 'Pending data', q: 'kya pending hai' }
      ]
    });
  };

  function unknownEmployeeBlock(ctx, token) {
    var lang = ctx.lang;
    var list = ctx.list || [];
    var names = list.slice(0, 12).map(function (e) { return e.name + ' — ' + e.designation; });
    return {
      blocks: [
        B.warn(pick(lang,
          '"' + token + '" naam ka koi employee aapki team me nahi mila. Naam check karein ya neeche list me se choose karein:',
          '"' + token + '" naam ka koi employee aapki team me nahi mila. Naam check karein ya neeche list me se choose karein:',
          '"' + token + '" نام کا کوئی ملازم آپ کی ٹیم میں نہیں ملا۔ نام چیک کریں یا فہرست سے منتخب کریں:')),
        B.ul(names)
      ], sources: []
    };
  }

  root.HREngineCore = {
    handlers: H,
    pick: pick, src: src, hrBlock: hrBlock, V: V,
    empRef: empRef, empMeta: empMeta, askWhichEmployee: askWhichEmployee, deniedBlock: deniedBlock,
    ambiguousBlock: ambiguousBlock, managerOwnBlock: managerOwnBlock, unknownEmployeeBlock: unknownEmployeeBlock, needEmp: needEmp, makeReply: makeReply,
    detectStoreMention: detectStoreMention, detectEmployeeCode: detectEmployeeCode,
    matchEmployeeInText: matchEmployeeInText, pickPeriod: pickPeriod, buildContext: buildContext,
    LAST_EMP_INTENTS: LAST_EMP_INTENTS,
    helpersExtra: {
      B: B, fmtMoney: function (n) { return root.HRCalc.fmtMoney(n); }, money: function (n) { return root.HRCalc.fmtMoney(n); }
    }
  };

})(typeof window !== 'undefined' ? window : globalThis);
