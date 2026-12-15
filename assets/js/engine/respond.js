/* =====================================================================
 * Stylo Retail HR Assistant — Respond (bilingual block builders + vocab)
 * ---------------------------------------------------------------------
 * Reply = { role:'assistant', blocks:[...], lang, intent, sources:[], employee? }
 * Blocks: p | h | ul | ol | table | kv | note | ok | warn | hr | formula
 * ===================================================================== */
(function (root) {
  'use strict';

  var B = {
    p: function (text) { return { type: 'p', text: text }; },
    h: function (text) { return { type: 'h', text: text }; },
    ul: function (items) { return { type: 'ul', items: items.filter(function (x) { return x !== null && x !== undefined && x !== ''; }) }; },
    ol: function (items) { return { type: 'ol', items: items.filter(Boolean) }; },
    table: function (headers, rows, opts) { return { type: 'table', headers: headers, rows: rows, opts: opts || {} }; },
    kv: function (rows) { return { type: 'kv', rows: rows }; },
    note: function (text) { return { type: 'note', text: text }; },
    ok: function (text) { return { type: 'ok', text: text }; },
    warn: function (text) { return { type: 'warn', text: text }; },
    hr: function (text) { return { type: 'hr', text: text || null }; },
    formula: function (text, result) { return { type: 'formula', text: text, result: result }; }
  };

  var V = {
    en: {
      employee: 'Employee', name: 'Name', designation: 'Designation', store: 'Store', cluster: 'Cluster',
      period: 'Period', amount: 'Amount', rule: 'Rule / Policy', status: 'Status', value: 'Value',
      days: 'Days', date: 'Date', type: 'Type', detail: 'Details', reason: 'Reason', impact: 'Impact',
      present: 'Present days',
      yes: 'Yes', no: 'No', total: 'Total', current: 'Current', pending: 'Pending', note: 'Note',
      source: 'Source', confirmed: 'Confirmed policy', demo: 'Demo placeholder (not final policy)',
      employeeCode: 'Employee Code', lateOcc: 'Late occurrences', lateMin: 'Late minutes',
      absents: 'Absent days', missing: 'Missing punches', weeklyOffAvailed: 'Weekly offs availed',
      weeklyOffWorked: 'Weekly offs worked', manual: 'Manual entries', joining: 'Joining date',
      service: 'Service', manager: 'Manager', hrNote: 'Kindly contact your HR representative for further assistance.',
      fy: 'Fiscal year', perDay: 'Per day', perMonth: 'Per month', periodLabel: 'Month',
      draft: 'December 2026 payroll is not processed yet — figures below are a projection from attendance so far (1–14 Dec).',
      salaryPlaceholder: 'Salary / commission values shown are DEMO placeholders (master salary file pending).'
    },
    roman: {
      employee: 'Employee', name: 'Naam', designation: 'Designation', store: 'Store', cluster: 'Cluster',
      period: 'Period', amount: 'Amount', rule: 'Rule / Policy', status: 'Status', value: 'Value',
      days: 'Din', date: 'Date', type: 'Type', detail: 'Tafseel', reason: 'Reason', impact: 'Asar',
      present: 'Present days',
      yes: 'Haan', no: 'Nahi', total: 'Total', current: 'Current', pending: 'Pending', note: 'Note',
      source: 'Source', confirmed: 'Confirmed policy', demo: 'Demo placeholder (final policy nahi)',
      employeeCode: 'Employee Code', lateOcc: 'Late occurrences', lateMin: 'Late minutes',
      absents: 'Absent days', missing: 'Missing punches', weeklyOffAvailed: 'Weekly offs availed',
      weeklyOffWorked: 'Weekly offs par kaam', manual: 'Manual entries', joining: 'Joining date',
      service: 'Service', manager: 'Manager', hrNote: 'Kindly apne HR representative se contact karein taake ye issue verify/correct ho sake.',
      fy: 'Fiscal year', perDay: 'Per day', perMonth: 'Per month', periodLabel: 'Month',
      draft: 'December 2026 ki payroll abhi process nahi hui — neeche 1–14 Dec attendance ke hisab se projection hai.',
      salaryPlaceholder: 'Salary / commission values DEMO placeholders hain (master salary file pending).'
    },
    ur: {
      employee: 'ملازم', name: 'نام', designation: 'عہدہ', store: 'اسٹور', cluster: 'کلسٹر',
      period: 'مدت', amount: 'رقم', rule: 'قاعدہ / پالیسی', status: 'حالت', value: 'ویلیو',
      days: 'دن', date: 'تاریخ', type: 'قسم', detail: 'تفصیل', reason: 'وجہ', impact: 'اثر',
      present: 'حاضر دن',
      yes: 'جی ہاں', no: 'نہیں', total: 'کل', current: 'موجودہ', pending: 'زیر التوا', note: 'نوٹ',
      source: 'ذریعہ', confirmed: 'مصدقہ پالیسی', demo: 'ڈیمو ویلیو (حتمی پالیسی نہیں)',
      employeeCode: 'ملازم کوڈ', lateOcc: 'لیٹ کی تعداد', lateMin: 'لیٹ منٹس',
      absents: 'غیر حاضری دن', missing: 'پنچ مسنگ', weeklyOffAvailed: 'لی گئی چھٹیاں',
      weeklyOffWorked: 'آف ڈے ڈیوٹی', manual: 'مینوئل انٹریاں', joining: 'تاریخِ شمولیت',
      service: 'سروس', manager: 'مینیجر', hrNote: 'براہِ کرم اپنے HR نمائندے سے رابطہ کریں تاکہ یہ معاملہ تصدیق/درست کیا جا سکے۔',
      fy: 'مالی سال', perDay: 'فی دن', perMonth: 'فی ماہ', periodLabel: 'ماہ',
      draft: 'دسمبر 2026 کی پے رول ابھی پروسیس نہیں ہوئی — نیچے 1–14 دسمبر کی حاضری کے مطابق تخمینہ ہے۔',
      salaryPlaceholder: 'تنخواہ / کمیشن کی اقدار ڈیمو ہیں (ماسٹر فائل زیر التوا)۔'
    }
  };

  function vocab(lang) { return V[lang] || V.en; }

  /* pick by language helper: pick(lang, en, roman, ur) */
  function pick(lang, en, roman, ur) {
    if (lang === 'ur') return ur !== undefined ? ur : roman;
    if (lang === 'roman') return roman !== undefined ? roman : en;
    return en;
  }

  /* Sources: array of { label, status, ref } */
  function source(label, status, ref) { return { label: label, status: status || 'confirmed', ref: ref || '' }; }

  function hrBlock(lang, extra) {
    var v = vocab(lang);
    var base = pick(
      lang,
      'I am unable to verify or correct this from the available record. ' + v.hrNote,
      'Ye case available record se verify/correct nahi ho sakta. ' + v.hrNote,
      'یہ معاملہ دستیاب ریکارڈ سے تصدیق یا درست نہیں کیا جا سکتا۔ ' + v.hrNote
    );
    return B.hr(extra ? base + ' ' + extra : base);
  }

  root.Respond = {
    B: B, V: V, vocab: vocab, pick: pick, source: source, hrBlock: hrBlock
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = root.Respond;
})(typeof window !== 'undefined' ? window : globalThis);
