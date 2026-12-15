/* =====================================================================
 * Stylo Retail HR Assistant — DOC ENGINE (offline xlsx / csv / paste analysis)
 * ---------------------------------------------------------------------
 * - XLSX: minimal ZIP reader + <sheet>.xml inline string / shared string parser
 *   (DecompressionStream('deflate-raw') — modern browsers)
 * - CSV: simple parser
 * - Paste: tab/pipe/comma table
 * Flow: read → validate → calculate → policy compare → discrepancy →
 *       reason → next action (HR contact if needed)
 * ===================================================================== */
(function (root) {
  'use strict';

  var B = root.Respond.B, V = root.Respond.V, src = root.Respond.source;
  var pick = root.Respond.pick;
  var fmtMoney = function (n) { return root.HRCalc.fmtMoney(n); };
  var R2 = function (n) { return root.HRCalc.round2(n); };

  /* ============================ ZIP (store/deflate) ============================ */
  function readU16(b, o) { return b[o] | (b[o + 1] << 8); }
  function readU32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function decode(b) { return new TextDecoder('utf-8').decode(b); }

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('DecompressionStream not supported in this browser');
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    var buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function unzip(arrayBuffer) {
    var b = new Uint8Array(arrayBuffer);
    var eocd = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
      if (readU32(b, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Not a ZIP/XLSX file');
    var count = readU16(b, eocd + 10);
    var cdOff = readU32(b, eocd + 16);
    var files = {};
    var p = cdOff;
    for (var c = 0; c < count; c++) {
      if (readU32(b, p) !== 0x02014b50) break;
      var method = readU16(b, p + 10);
      var compSize = readU32(b, p + 20);
      var nameLen = readU16(b, p + 28);
      var extraLen = readU16(b, p + 30);
      var commentLen = readU16(b, p + 32);
      var lho = readU32(b, p + 42);
      var name = decode(b.subarray(p + 46, p + 46 + nameLen));
      var lNameLen = readU16(b, lho + 26);
      var lExtraLen = readU16(b, lho + 28);
      var dataStart = lho + 30 + lNameLen + lExtraLen;
      var comp = b.subarray(dataStart, dataStart + compSize);
      files[name] = { method: method, data: comp };
      p += 46 + nameLen + extraLen + commentLen;
    }
    return files;
  }

  async function getFileText(files, name) {
    var f = files[name];
    if (!f) return null;
    if (f.method === 0) return decode(f.data);
    if (f.method === 8) return decode(await inflateRaw(f.data));
    throw new Error('Unsupported ZIP method ' + f.method);
  }

  /* ============================ XLSX reader ============================ */
  function colToIndex(col) {
    var n = 0;
    for (var i = 0; i < col.length; i++) n = n * 26 + (col.charCodeAt(i) - 64);
    return n - 1;
  }

  function unescapeXML(str) {
    return String(str || '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#x([0-9a-fA-F]+);/g, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
      .replace(/&#(\d+);/g, function (_, d) { return String.fromCharCode(parseInt(d, 10)); })
      .replace(/&amp;/g, '&');
  }

  function parseSheetXML(xmlStr) {
    var rows = [];
    var rowRe = /<row[^>]*>([\s\S]*?)<\/row>/g;
    var rm;
    while ((rm = rowRe.exec(xmlStr)) !== null) {
      var inner = rm[1];
      var row = [];
      var cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      var cm;
      while ((cm = cellRe.exec(inner)) !== null) {
        var attrs = cm[1] || '';
        var content = cm[2] || '';
        var refM = attrs.match(/r="([A-Z]+)(\d+)"/);
        var idx = refM ? colToIndex(refM[1]) : row.length;
        var tM = attrs.match(/t="([^"]+)"/);
        var t = tM ? tM[1] : 'n';
        var val = '';
        if (t === 'inlineStr') {
          var isM = content.match(/<is>([\s\S]*?)<\/is>/);
          var txt = isM ? isM[1] : content;
          var ts = txt.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || [];
          val = ts.map(function (x) { return unescapeXML(x.replace(/<t[^>]*>/, '').replace(/<\/t>$/, '')); }).join('');
        } else if (t === 's') {
          var vM1 = content.match(/<v>([\s\S]*?)<\/v>/);
          if (vM1) val = 'SHARED:' + Number(vM1[1]);
        } else {
          var vM2 = content.match(/<v>([\s\S]*?)<\/v>/);
          val = vM2 ? unescapeXML(vM2[1]) : '';
          if (val !== '' && !isNaN(Number(val))) val = Number(val);
        }
        row[idx] = val;
      }
      rows.push(row.map(function (x) { return x === undefined ? '' : x; }));
    }
    return rows;
  }

  function parseSharedStrings(xmlStr) {
    var out = [];
    var siRe = /<si>([\s\S]*?)<\/si>/g;
    var m;
    while ((m = siRe.exec(xmlStr)) !== null) {
      var ts = m[1].match(/<t[^>]*>([\s\S]*?)<\/t>/g) || [];
      out.push(ts.map(function (x) { return unescapeXML(x.replace(/<t[^>]*>/, '').replace(/<\/t>$/, '')); }).join(''));
    }
    return out;
  }

  function parseSheetNames(xmlStr) {
    var out = [];
    var re = /<sheet\b[^>]*\bname="([^"]+)"/g;
    var m;
    while ((m = re.exec(xmlStr)) !== null) out.push(unescapeXML(m[1]));
    return out;
  }

  function resolveShared(rows, shared) {
    return rows.map(function (r) {
      return r.map(function (v) {
        if (typeof v === 'string' && v.indexOf('SHARED:') === 0) {
          var i = parseInt(v.slice(7), 10);
          return shared[i] !== undefined ? shared[i] : '';
        }
        return v;
      });
    });
  }

  async function xlsxSheets(arrayBuffer) {
    var files = await unzip(arrayBuffer);
    var shared = [];
    if (files['xl/sharedStrings.xml']) {
      shared = parseSharedStrings(await getFileText(files, 'xl/sharedStrings.xml'));
    }
    var names = Object.keys(files).filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); }).sort();
    var sheetNames = [];
    if (files['xl/workbook.xml']) {
      sheetNames = parseSheetNames(await getFileText(files, 'xl/workbook.xml'));
    }
    var out = [];
    for (var s = 0; s < names.length; s++) {
      var rows = resolveShared(parseSheetXML(await getFileText(files, names[s])), shared);
      out.push({ name: sheetNames[s] || ('Sheet' + (s + 1)), rows: cleanRows(rows) });
    }
    return out;
  }

  function cleanRows(rows) {
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); }).map(function (r) {
      var copy = r.slice();
      for (var i = 0; i < copy.length; i++) if (copy[i] === undefined) copy[i] = '';
      return copy;
    });
  }

  /* ============================ CSV / pasted table ============================ */
  function parseCSV(text) {
    var rows = [], row = [], cur = '', inQ = false;
    var t = String(text || '').replace(/^\uFEFF/, '');
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (inQ) {
        if (ch === '"') {
          if (t[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
        } else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ',' || ch === '\t') { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); cur = ''; rows.push(row); row = []; }
      else if (ch === '\r') { /* skip */ }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return cleanRows(rows);
  }

  function parsePaste(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) return [];
    var first = lines[0];
    var sep = first.indexOf('\t') >= 0 ? /\t+/ : (first.split('|').length > 2 ? /\s*\|\s*/ : /\s*,\s*/);
    var rows = lines.map(function (l) { return l.split(sep).map(function (x) { return x.trim(); }); });
    return cleanRows(rows);
  }

  /* ============================ Table → records ============================ */
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

  function findHeaderRow(rows) {
    for (var i = 0; i < Math.min(rows.length, 12); i++) {
      var lower = rows[i].map(function (c) { return norm(c); });
      var hits = 0;
      if (lower.some(function (c) { return /(emp|employee|empcode|employee code)/.test(c); })) hits++;
      if (lower.some(function (c) { return /(name)/.test(c); })) hits++;
      if (lower.some(function (c) { return /(basic|gross|net|salary|deduct|allowance|commission)/.test(c); })) hits++;
      if (lower.some(function (c) { return /(date|day|present|absent|late|status|attend)/.test(c); })) hits++;
      if (hits >= 2) return i;
    }
    return -1;
  }

  var ALIASES = {
    empCode: ['emp code', 'empcode', 'employee code', 'employee id', 'code', 'emp id', 'employee'],
    name: ['name', 'employee name', 'emp name'],
    designation: ['designation', 'desig', 'role', 'post'],
    basic: ['basic', 'basic salary'],
    housing: ['housing', 'housing allowance', 'house rent', 'hra'],
    medical: ['medical', 'medical allowance'],
    gross: ['gross', 'gross salary', 'gross pay'],
    commission: ['commission', 'comm', 'commission total', 'commission earned'],
    absent: ['absent', 'absent days', 'absents', 'absent days count'],
    deduction: ['deduction', 'deductions', 'total deductions', 'attendance deduction'],
    net: ['net', 'net salary', 'net pay', 'net payable'],
    date: ['date', 'date ', 'day', 'att date'],
    status: ['status', 'attendance', 'attendance status', 'p a l mp wo', 'mark'],
    lateMin: ['late minutes', 'late min', 'late mins', 'minutes'],
    lateOcc: ['late', 'late occurrences', 'late count', 'late days']
  };

  function buildMap(header) {
    var map = {};
    var normed = header.map(function (h) { return norm(h); });
    Object.keys(ALIASES).forEach(function (key) {
      var idx = -1;
      ALIASES[key].some(function (a) {
        var i = normed.findIndex(function (h) { return h === a; });
        if (i >= 0) { idx = i; return true; }
        return false;
      });
      if (idx < 0) {
        ALIASES[key].some(function (a) {
          if (a.length < 3) return false; // short aliases: exact only
          var i = normed.findIndex(function (h) { return h.indexOf(a) >= 0; });
          if (i >= 0) { idx = i; return true; }
          return false;
        });
      }
      map[key] = idx;
    });
    return map;
  }

  function toNum(v) {
    if (typeof v === 'number') return v;
    var s = String(v || '').replace(/[^0-9.\-]/g, '');
    if (s === '' || s === '-' || s === '.') return NaN;
    return Number(s);
  }

  function detectKind(rows, map) {
    if (map.basic >= 0 || map.net >= 0 || map.gross >= 0) return 'salary';
    if (map.date >= 0 && map.status >= 0) return 'attendance';
    if (rows.length > 1) {
      // look at status column values
      var map2 = map;
      if (map2.empCode >= 0) {
        var vals = rows.slice(1, Math.min(rows.length, 30)).map(function (r) { return String(r[map2.status >= 0 ? map2.status : 0] || '').toUpperCase().trim(); });
        if (vals.filter(function (v) { return ['P', 'A', 'L', 'MP', 'WO', 'PRESENT', 'ABSENT'].indexOf(v) >= 0; }).length >= 3) return 'attendance';
      }
    }
    return 'unknown';
  }

  function recordsFrom(rows, headerIdx, map) {
    var header = rows[headerIdx];
    var recs = [];
    for (var i = headerIdx + 1; i < rows.length; i++) {
      var r = rows[i];
      if (!r || !r.some(function (c) { return String(c).trim() !== ''; })) continue;
      var rec = {};
      Object.keys(map).forEach(function (k) { rec[k] = map[k] >= 0 ? r[map[k]] : undefined; });
      rec._raw = r;
      recs.push(rec);
    }
    return recs;
  }

  /* ============================ Analysis ============================ */

  function analyzeSalary(recs, ctx) {
    var lang = ctx.lang || 'roman';
    var blocks = [];
    var issues = [];
    var totalNet = 0, flagged = 0;
    var tableRows = [];
    recs.forEach(function (rec, i) {
      var basic = toNum(rec.basic), gross = toNum(rec.gross), net = toNum(rec.net);
      var housing = toNum(rec.housing), medical = toNum(rec.medical);
      var commission = toNum(rec.commission), deduction = toNum(rec.deduction);
      var absent = toNum(rec.absent);
      var label = (rec.name ? String(rec.name) : '') || (rec.empCode ? String(rec.empCode) : ('Row ' + (i + 1)));
      var checks = [];
      if (!isNaN(basic) && !isNaN(gross)) {
        var expectedGross = basic + (isNaN(housing) ? 0 : housing) + (isNaN(medical) ? 0 : medical);
        if (Math.abs(expectedGross - gross) > 1) {
          checks.push(pick(lang, 'Gross mismatch: expected ' + fmtMoney(expectedGross) + ' (Basic+Allw) vs sheet ' + fmtMoney(gross), 'Gross mismatch: expected ' + fmtMoney(expectedGross) + ' vs sheet ' + fmtMoney(gross), 'Gross فرق: متوقع ' + fmtMoney(expectedGross) + ' بمقابلہ شیٹ ' + fmtMoney(gross)));
        }
        if (!isNaN(absent) && absent > 0) {
          // Sirf tab flag karo jab expected absent deduction sheet deduction se ZYADA ho
          // (yani sheet me absent deduction kam lag rahi ho). Extra deductions
          // (PF/CF, loan, EOBI, tax etc.) normal hain — unko mismatch na samjho.
          var expectedAbsentDed = R2(gross / 30 * absent);
          if (!isNaN(deduction) && deduction + 1 < expectedAbsentDed) {
            checks.push(pick(lang, 'Absent deduction: policy Gross÷30×' + absent + ' = ' + fmtMoney(expectedAbsentDed) + ' vs sheet total deduction ' + fmtMoney(deduction) + ' (kam lag rahi hai)', 'Absent deduction: policy se ' + fmtMoney(expectedAbsentDed) + ' banta hai vs sheet deduction ' + fmtMoney(deduction) + ' (kam lag rahi hai)', 'غیر حاضری کٹوتی: پالیسی سے ' + fmtMoney(expectedAbsentDed) + ' بمقابلہ شیٹ ' + fmtMoney(deduction)));
          }
        }
      }
      if (!isNaN(gross) && !isNaN(net)) {
        var expectedNet = gross + (isNaN(commission) ? 0 : commission) - (isNaN(deduction) ? 0 : deduction);
        if (Math.abs(expectedNet - net) > 1) {
          checks.push(pick(lang, 'Net mismatch: Gross+Commission−Deduction = ' + fmtMoney(expectedNet) + ' vs sheet Net ' + fmtMoney(net), 'Net mismatch: ' + fmtMoney(expectedNet) + ' vs sheet Net ' + fmtMoney(net), 'خالص فرق: ' + fmtMoney(expectedNet) + ' بمقابلہ ' + fmtMoney(net)));
        }
      }
      if (!isNaN(net)) totalNet += net;
      if (checks.length) {
        flagged++;
        issues.push({ label: label, checks: checks });
      }
      tableRows.push([label, isNaN(gross) ? '—' : fmtMoney(gross), isNaN(net) ? '—' : fmtMoney(net), checks.length ? '⚠' : '✓']);
    });

    blocks.push(B.p(pick(lang,
      'Maine salary sheet read kar li hai — ' + recs.length + ' rows analyze ki hain (' + (recs.length - flagged) + ' clean, ' + flagged + ' with discrepancies).',
      'Maine salary sheet read kar li hai — ' + recs.length + ' rows analyze ki hain (' + (recs.length - flagged) + ' clean, ' + flagged + ' with discrepancies).',
      'میں نے سلیری شیٹ پڑھ لی ہے — ' + recs.length + ' قطاریں تجزیہ کی گئیں (' + (recs.length - flagged) + ' درست، ' + flagged + ' میں فرق)۔')));
    blocks.push(B.table([pick(lang, 'Employee', 'Employee', 'ملازم'), 'Gross', 'Net', pick(lang, 'Check', 'Check', 'چیک')], tableRows.slice(0, 20)));
    if (issues.length) {
      blocks.push(B.h(pick(lang, 'Discrepancies found', 'Discrepancies found', 'ملے ہوئے فرق')));
      issues.slice(0, 10).forEach(function (it) {
        blocks.push(B.p('• ' + it.label + ': ' + it.checks.join('; ')));
      });
    }
    if (!isNaN(totalNet)) blocks.push(B.p(pick(lang, 'Total net (sheet): ' + fmtMoney(totalNet), 'Total net (sheet): ' + fmtMoney(totalNet), 'کل خالص (شیٹ): ' + fmtMoney(totalNet))));
    blocks.push(B.note(pick(lang,
      'Policy formulas used: Absent = Gross ÷ 30 × days; Gross = Basic + Housing + Medical; Net = Gross + Commission − Deductions. Ye generic checks hain — actual payroll me EOBI/tax/loan etc. bhi hote hain; mismatch par HR record se verify karwaen.',
      'Policy formulas used: Absent = Gross ÷ 30 × days; Gross = Basic + Housing + Medical; Net = Gross + Commission − Deductions. Ye generic checks hain — actual payroll me EOBI/tax/loan etc. bhi hote hain; mismatch par HR record se verify karwaen.',
      'استعمال شدہ فارمولے: غیر حاضری = Gross ÷ 30 × دن؛ Gross = Basic + Housing + Medical؛ Net = Gross + Commission − Deductions۔ فرق کی صورت میں HR ریکارڈ سے تصدیق کرائیں۔')));
    if (flagged > 0) blocks.push(B.hr(pick(lang,
      'Discrepancies ko HR representative se verify/correct karwaen — main record khud change nahi karta.',
      'Discrepancies ko HR representative se verify/correct karwaein — main record khud change nahi karta.',
      'فرق کی تصدیق/درستی HR نمائندے سے کرائیں — میں ریکارڈ خود تبدیل نہیں کرتا۔')));
    return blocks;
  }

  function analyzeAttendance(recs, ctx) {
    var lang = ctx.lang || 'roman';
    var blocks = [];
    var counts = { P: 0, A: 0, L: 0, MP: 0, WO: 0, other: 0 };
    var lateMin = 0;
    recs.forEach(function (rec) {
      var st = String(rec.status || '').toUpperCase().trim();
      if (st.indexOf('PRESENT') === 0) st = 'P';
      if (st.indexOf('ABSENT') === 0) st = 'A';
      if (st.indexOf('LATE') === 0) st = 'L';
      if (counts[st] !== undefined) counts[st]++; else counts.other++;
      var lm = toNum(rec.lateMin);
      if (!isNaN(lm)) lateMin += lm;
    });
    var lateOcc = counts.L;
    if (!isNaN(toNum(recs[0] && recs[0].lateOcc)) && counts.L === 0) {
      recs.forEach(function (rec) { var v = toNum(rec.lateOcc); if (!isNaN(v)) lateOcc += v; });
    }
    var lateEv = root.HRCalc.lateEval(lateOcc, lateMin);
    blocks.push(B.p(pick(lang,
      'Attendance sheet read kar li — ' + recs.length + ' records.',
      'Attendance sheet read kar li — ' + recs.length + ' records.',
      'حاضری شیٹ پڑھ لی — ' + recs.length + ' ریکارڈ۔')));
    blocks.push(B.kv([
      ['Present (P)', String(counts.P + counts.L)],
      ['Absent (A)', String(counts.A)],
      ['Late (L)', String(lateOcc) + ' occurrences' + (lateMin ? ' / ' + lateMin + ' min' : '')],
      ['Missing punch (MP)', String(counts.MP)],
      ['Weekly off (WO)', String(counts.WO)],
      ['Other', String(counts.other)]
    ]));
    if (lateEv.triggered) {
      blocks.push(B.warn(pick(lang,
        'Late policy violation: ' + lateOcc + ' occurrences / ' + lateMin + ' min — limit (4 occurrences OR 120 min) cross. Applicable deduction: half-day gross + 5% commission.',
        'Late policy violation: ' + lateOcc + ' occurrences / ' + lateMin + ' min — limit cross. Deduction: half-day gross + 5% commission.',
        'لیٹ حدود کی خلاف ورزی: ' + lateOcc + ' بار / ' + lateMin + ' منٹ۔ کٹوتی: ہاف ڈے gross + 5% کمیشن۔')));
    } else {
      blocks.push(B.ok(pick(lang, 'Late coming limit ke andar hai (≤4 occurrences aur ≤120 min).', 'Late coming limit ke andar hai.', 'لیٹ حد کے اندر ہے۔')));
    }
    if (counts.A > 0) {
      blocks.push(B.warn(pick(lang,
        'Absent days: ' + counts.A + ' — policy deduction: full-day salary (Gross ÷ 30 × ' + counts.A + ') + 5% commission per event.',
        'Absent days: ' + counts.A + ' — deduction: full-day salary + 5% commission per event.',
        'غیر حاضری: ' + counts.A + ' دن — کٹوتی: پوری تنخواہ + 5% کمیشن۔')));
    }
    if (counts.MP > 0) {
      blocks.push(B.note(pick(lang,
        'Missing punches: ' + counts.MP + ' — normally manual entry allowed nahi (sirf new-hire code delay max 3 days / transfer case). Kindly HR se contact karein.',
        'Missing punches: ' + counts.MP + ' — normally manual entry allowed nahi. Kindly HR se contact karein.',
        'پنچ مسنگ: ' + counts.MP + ' — عام طور پر مینوئل انٹری نہیں۔ HR سے رابطہ کریں۔')));
    }
    blocks.push(B.note(pick(lang,
      'Ye generic policy checks hain — employee-specific record ke liye chatbot me naam le kar poochein.',
      'Ye generic policy checks hain — employee-specific record ke liye chatbot me naam le kar poochein.',
      'یہ عمومی چیک ہیں — ملازم کے ریکارڈ کے لیے نام کے ساتھ پوچھیں۔')));
    return blocks;
  }

  function analyzeUnknown(recs, ctx) {
    var lang = ctx.lang || 'roman';
    return [B.warn(pick(lang,
      'Table parse ho gayi (' + recs.length + ' rows) lekin columns pehchane nahi ja sake. Salary sheet me "Employee, Basic, Gross, Net" ya attendance sheet me "Employee, Date, Status" columns hon to analysis ho sakti hai.',
      'Table parse ho gayi (' + recs.length + ' rows) lekin columns pehchane nahi ja sake. Salary sheet/attendance sheet format check karein.',
      'ٹیبل پڑھ لی گئی مگر کالم پہچانے نہیں گئے۔ سلیری/حاضری شیٹ فارمیٹ چیک کریں۔'))];
  }

  /* ============================ Public entry ============================ */

  function respond(ctx, analysisBlocks) {
    return {
      role: 'assistant',
      blocks: analysisBlocks,
      lang: ctx.lang || 'roman',
      intent: 'document_analysis',
      sources: [src('Document analysis (offline, browser) + policy (confirmed)', 'confirmed')],
      meta: { intent: 'document_analysis', lang: ctx.lang || 'roman' }
    };
  }

  /**
   * handleFile(ctx, file) -> Promise<reply>
   */
  async function handleFile(ctx, file) {
    var name = String(file.name || '').toLowerCase();
    var tables;
    if (name.endsWith('.xlsx') || name.endsWith('.xlsm')) {
      var ab = await file.arrayBuffer();
      tables = await xlsxSheets(ab);
    } else if (name.endsWith('.csv') || name.endsWith('.txt')) {
      tables = [{ name: 'CSV', rows: parseCSV(await file.text()) }];
    } else if (name.endsWith('.pdf')) {
      return respond(ctx, [B.warn(pick(ctx.lang,
        'PDF parsing is demo me browser-side available nahi hai. Kindly Excel/CSV attach karein ya table paste karein.',
        'PDF parsing is demo me browser-side available nahi hai. Kindly Excel/CSV attach karein ya table paste karein.',
        'PDF پارسنگ اس ڈیمو میں دستیاب نہیں۔ ایکسل/CSV اٹیچ کریں یا ٹیبل پیسٹ کریں۔')),
        B.note(pick(ctx.lang,
          'Future backend (Python) me PDF text extraction + OCR add hoga — salary slip/scanned letters ke liye.',
          'Future backend (Python) me PDF text extraction + OCR add hoga.',
          'مستقبل کے بیک اینڈ میں PDF/OCR شامل ہوگا۔'))]);
    } else {
      return respond(ctx, [B.warn(pick(ctx.lang, 'Ye file type support nahi — .xlsx, .csv ya .txt attach karein.', 'Ye file type support nahi — .xlsx, .csv ya .txt attach karein.', 'یہ فائل ٹائپ سپورٹڈ نہیں — .xlsx، .csv یا .txt اٹیچ کریں۔'))]);
    }
    var sheettables = tables || [];
    var best = null;
    for (var i = 0; i < sheettables.length; i++) {
      var rows = sheettables[i].rows;
      if (!rows || rows.length < 2) continue;
      var hi = findHeaderRow(rows);
      if (hi >= 0) {
        best = { hi: hi, rows: rows, map: buildMap(rows[hi]), sheet: sheettables[i].name };
        break;
      }
    }
    if (!best) {
      var r0 = (sheettables[0] && sheettables[0].rows) || [];
      var hi0 = findHeaderRow(r0);
      if (hi0 < 0) {
        return respond(ctx, [B.warn(pick(ctx.lang,
          'File read ho gayi lekin header row nahi mili. Pehli row me column names (Employee, Basic, Gross, Net...) hone chahiye.',
          'File read ho gayi lekin header row nahi mili. Pehli row me column names hone chahiye.',
          'فائل پڑھ لی گئی مگر ہیڈر قطار نہیں ملی۔ پہلی قطار میں کالم کے نام ہوں۔'))]);
      }
      best = { hi: hi0, rows: r0, map: buildMap(r0[hi0]), sheet: 'Sheet1' };
    }
    var recs = recordsFrom(best.rows, best.hi, best.map);
    var kind = detectKind(best.rows, best.map);
    var blocks;
    if (kind === 'salary') blocks = analyzeSalary(recs, ctx);
    else if (kind === 'attendance') blocks = analyzeAttendance(recs, ctx);
    else blocks = analyzeUnknown(recs, ctx);
    blocks.unshift(B.note(pick(ctx.lang,
      'File: ' + file.name + ' — sheet: ' + best.sheet + ' — ' + recs.length + ' data rows. (Offline browser analysis, demo)',
      'File: ' + file.name + ' — sheet: ' + best.sheet + ' — ' + recs.length + ' data rows. (Offline browser analysis, demo)',
      'فائل: ' + file.name + ' — شیٹ: ' + best.sheet + ' — ' + recs.length + ' قطاریں۔')));
    return respond(ctx, blocks);
  }

  function handlePaste(ctx, text) {
    var rows = parsePaste(text);
    if (rows.length < 2) {
      return respond(ctx, [B.warn(pick(ctx.lang, 'Table paste karein — kam se kam header + 1 row (tabs/commas/pipe se separated).', 'Table paste karein — kam se kam header + 1 row.', 'ٹیبل پیسٹ کریں — کم از کم ہیڈر + 1 قطار۔'))]);
    }
    var hi = findHeaderRow(rows);
    if (hi < 0) hi = 0;
    var map = buildMap(rows[hi]);
    var recs = recordsFrom(rows, hi, map);
    var kind = detectKind(rows, map);
    var blocks;
    if (kind === 'salary') blocks = analyzeSalary(recs, ctx);
    else if (kind === 'attendance') blocks = analyzeAttendance(recs, ctx);
    else blocks = analyzeUnknown(recs, ctx);
    return respond(ctx, blocks);
  }

  root.DocEngine = {
    handleFile: handleFile,
    handlePaste: handlePaste,
    _parseCSV: parseCSV,
    _parsePaste: parsePaste,
    _xlsxSheets: xlsxSheets,
    _analyzeSalary: analyzeSalary,
    _analyzeAttendance: analyzeAttendance
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = root.DocEngine;
})(typeof window !== 'undefined' ? window : globalThis);
