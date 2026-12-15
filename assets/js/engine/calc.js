/* =====================================================================
 * Stylo Retail HR Assistant — HRCalc (pure calculation engine)
 * ---------------------------------------------------------------------
 * Har financial/HR calculation yahan hoti hai — AI/LLM se nahi.
 * Rules CONFIG + POLICY_DATA se aate hain, numbers guess nahi hote.
 * Har calc function apne sath `assumptions` bhi return karta hai taake
 * UI/source panel me transparent dikhe.
 * ===================================================================== */
(function (root) {
  'use strict';

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

  function fmtMoney(n, opts) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    var neg = n < 0;
    var v = Math.abs(round2(n));
    var fixed = (v % 1 === 0) ? v.toFixed(0) : v.toFixed(2);
    var parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var out = parts.join(parts[1] ? '.' : '');
    return (opts && opts.bare ? '' : 'Rs. ') + (neg ? '-' : '') + out;
  }

  function fmtNum(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return String(Math.round(n * 100) / 100);
  }

  function parseDate(iso) {
    var p = String(iso).split('-');
    return new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
  }
  function toISO(d) {
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  function demoToday() { return parseDate(CONFIG.demo.today); }
  function addDays(iso, n) { var d = parseDate(iso); d.setUTCDate(d.getUTCDate() + n); return toISO(d); }
  function diffDays(aIso, bIso) { return Math.round((parseDate(bIso) - parseDate(aIso)) / 86400000); }
  function diffMonths(aIso, bIso) {
    var a = parseDate(aIso), b = parseDate(bIso);
    return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  }
  function serviceMonths(joiningIso, asOfIso) {
    return Math.max(0, diffMonths(joiningIso, asOfIso || CONFIG.demo.today));
  }
  function serviceText(joiningIso, asOfIso) {
    var m = serviceMonths(joiningIso, asOfIso);
    var y = Math.floor(m / 12), r = m % 12;
    return { months: m, years: y, remMonths: r };
  }

  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(iso) {
    if (!iso) return '—';
    var d = parseDate(iso);
    return WEEKDAYS[d.getUTCDay()] + ', ' + String(d.getUTCDate()).padStart(2, '0') + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }
  function fmtDateShort(iso) {
    if (!iso) return '—';
    var d = parseDate(iso);
    return WEEKDAYS[d.getUTCDay()] + ' ' + String(d.getUTCDate()).padStart(2, '0') + ' ' + MONTHS[d.getUTCMonth()];
  }

  function periodOfDate(iso) {
    var p = String(iso).slice(0, 7);
    return DUMMY_DATA.periods[p] ? p : null;
  }
  function periodLabel(pk) {
    return (DUMMY_DATA.periods[pk] && DUMMY_DATA.periods[pk].label) || pk;
  }
  function prevPeriod(pk) {
    if (pk === '2026-12') return '2026-11';
    return null;
  }
  function currentPeriod() { return CONFIG.demo.period; }
  function lastProcessedPeriod() { return CONFIG.demo.prevPeriod; }

  /* ----------------------- Attendance-based money ----------------------- */

  function absentDeduction(gross, days) {
    return round2(gross / 30 * days);
  }
  function lateHalfDayDeduction(gross) {
    return round2(gross / 30 / 2);
  }
  function commissionDeduction(commissionEarned, events) {
    return round2(commissionEarned * 0.05 * events);
  }
  function lateEval(occ, mins) {
    var A = CONFIG.ATTENDANCE;
    var trig = (occ > A.lateOccurrencesAllowed) || (mins > A.lateMinutesAllowed);
    var reasons = [];
    if (occ > A.lateOccurrencesAllowed) reasons.push('occurrences');
    if (mins > A.lateMinutesAllowed) reasons.push('minutes');
    return { triggered: trig, reasons: reasons, occurrences: occ, minutes: mins };
  }
  function weeklyOffEligibility(worked, availed, rate) {
    var eligible = (worked >= 4 && availed === 0);
    return {
      eligible: eligible,
      days: eligible ? 4 : 0,
      rate: rate,
      amount: eligible ? round2(4 * rate) : 0,
      worked: worked, availed: availed
    };
  }

  /* ----------------------- Leave / encashment ----------------------- */

  function leaveBalance(empCode) {
    var lv = DUMMY_DATA.leaves[empCode];
    if (!lv) return null;
    var emp = DUMMY_DATA.employees.find(function (e) { return e.code === empCode; });
    var dailyGross = emp ? round2(emp.gross / 30) : 0;
    var unused = lv.annual.remaining;
    return {
      annual: lv.annual, family: lv.family,
      unusedAnnual: unused,
      dailyGross: dailyGross,
      encashmentEstimate: round2(unused * dailyGross),
      fy: lv.fiscalYear,
      asOf: lv.asOf
    };
  }

  function encashment(gross, unusedLeaves) {
    return round2((gross / 30) * unusedLeaves);
  }

  /* ----------------------- Loan / Advance ----------------------- */

  function pfcfMax(designation) {
    var c = CONFIG.pfcfFor(designation);
    var max = round2(c.employee * (CONFIG.LOAN.pfcfPct / 100));
    return {
      contribution: c.employee, employer: c.employer,
      maxAmount: max,
      installment: round2(max / CONFIG.LOAN.pfcfInstallments),
      installments: CONFIG.LOAN.pfcfInstallments,
      pct: CONFIG.LOAN.pfcfPct
    };
  }
  function advanceMax(basic) {
    return { basic: basic, amount: round2(basic * CONFIG.LOAN.advancePctOfBasic / 100), pct: CONFIG.LOAN.advancePctOfBasic };
  }
  function loanWindow(asOfIso) {
    var d = parseDate(asOfIso || CONFIG.demo.today);
    var day = d.getUTCDate();
    var L = CONFIG.LOAN;
    var open = day > L.windowStartDay && day <= L.windowEndDay;
    var msg = '';
    if (day <= L.windowStartDay) msg = 'window-not-open-yet';
    else if (day > L.windowEndDay) msg = 'window-closed';
    else msg = 'window-open';
    return { open: open, day: day, message: msg, startDay: L.windowStartDay + 1, endDay: L.windowEndDay };
  }
  function pfcfEligibility(emp, asOfIso) {
    var asOf = asOfIso || CONFIG.demo.today;
    var svc = serviceMonths(emp.joiningDate, asOf);
    var loans = (DUMMY_DATA.loans[emp.code] || []).filter(function (l) { return l.type === 'PFCF'; });
    var active = loans.find(function (l) { return l.status === 'Active'; });
    var last = loans.slice().sort(function (a, b) { return b.requestDate < a.requestDate ? -1 : 1; })[0];
    var monthsSinceLast = last ? diffMonths(last.requestDate, asOf) : null;
    var freqOk = (monthsSinceLast === null) || (monthsSinceLast >= CONFIG.LOAN.frequencyMonths);
    var svcOk = svc >= CONFIG.LOAN.eligibilityServiceMonths;
    var max = pfcfMax(emp.designation);
    var win = loanWindow(asOf);
    var reasons = [];
    if (!svcOk) reasons.push('service<6m');
    if (active) reasons.push('active-loan');
    if (!freqOk) reasons.push('frequency<6m');
    if (!win.open) reasons.push(win.message);
    return {
      eligible: svcOk && !active && freqOk && win.open,
      serviceMonths: svc, serviceOk: svcOk,
      activeLoan: active || null,
      lastLoan: last || null,
      monthsSinceLast: monthsSinceLast, frequencyOk: freqOk,
      max: max, window: win, reasons: reasons,
      asOf: asOf
    };
  }
  function advanceEligibility(emp, asOfIso) {
    var asOf = asOfIso || CONFIG.demo.today;
    var svc = serviceMonths(emp.joiningDate, asOf);
    var advs = (DUMMY_DATA.loans[emp.code] || []).filter(function (l) { return l.type === 'Advance'; });
    var last = advs.slice().sort(function (a, b) { return b.requestDate < a.requestDate ? -1 : 1; })[0];
    var monthsSinceLast = last ? diffMonths(last.requestDate, asOf) : null;
    var freqOk = (monthsSinceLast === null) || (monthsSinceLast >= CONFIG.LOAN.frequencyMonths);
    var svcOk = svc >= CONFIG.LOAN.eligibilityServiceMonths;
    var win = loanWindow(asOf);
    var reasons = [];
    if (!svcOk) reasons.push('service<6m');
    if (!freqOk) reasons.push('frequency<6m');
    if (!win.open) reasons.push(win.message);
    return {
      eligible: svcOk && freqOk && win.open,
      serviceMonths: svc, serviceOk: svcOk,
      lastAdvance: last || null, monthsSinceLast: monthsSinceLast, frequencyOk: freqOk,
      max: advanceMax(emp.basic), window: win, reasons: reasons, asOf: asOf
    };
  }

  /* ----------------------- Benefits / marriage ----------------------- */

  function marriageSelf(emp) {
    var svc = serviceMonths(emp.joiningDate, CONFIG.demo.today);
    var eligible = svc >= 36;
    var isMgr = emp.designation === 'Store Manager';
    return {
      eligible: eligible,
      serviceMonths: svc,
      requiredYears: 3,
      benefitType: isMgr ? 'fixed' : 'basic',
      amount: isMgr ? CONFIG.ALLOWANCES.marriageSelfManagerFixed : emp.basic,
      leaves: 6
    };
  }
  function marriageSisterDaughter(emp) {
    var svc = serviceMonths(emp.joiningDate, CONFIG.demo.today);
    var hist = DUMMY_DATA.marriageHistory[emp.code] || [];
    var used = hist.filter(function (h) { return h.type === 'Sister/Daughter'; }).length;
    var next = used === 0 ? 'First' : (used === 1 ? 'Second' : 'Exhausted');
    var reqYears = next === 'First' ? 8 : (next === 'Second' ? 10 : null);
    var eligible = next !== 'Exhausted' && svc >= reqYears * 12;
    return {
      eligible: eligible, next: next, requiredYears: reqYears, serviceMonths: svc,
      amount: eligible ? CONFIG.ALLOWANCES.marriageSisterDaughter : 0, leaves: 6, history: hist
    };
  }

  /* ----------------------- Exit / notice ----------------------- */

  function noticeDays(emp) { return CONFIG.noticeFor(emp.designation, emp.employeeType); }
  function noticeDeduction(emp, servedDays) {
    var req = noticeDays(emp);
    var short = Math.max(0, req - (servedDays || 0));
    return { required: req, served: servedDays || 0, short: short, amount: short > 0 ? round2(emp.gross / 30 * short) : 0 };
  }
  function pfcfSettlement(emp) {
    var svc = serviceMonths(emp.joiningDate, CONFIG.demo.today);
    var c = CONFIG.pfcfFor(emp.designation);
    return {
      serviceMonths: svc,
      oneYearPlus: svc >= 12,
      employeeContribution: c.employee,
      employerContribution: svc >= 12 ? c.employer : 0,
      note: svc >= 12 ? 'Employee + Employer contribution' : 'Employee contribution only'
    };
  }

  /* ----------------------- Commission ----------------------- */

  function commissionFor(emp, period) {
    var pay = (DUMMY_DATA.payroll[period] || {})[emp.code];
    if (pay) {
      return {
        source: 'payroll',
        footwearSales: pay.storeSalesFootwear, nonFootwearSales: pay.storeSalesNonFootwear,
        footwearPct: pay.commPctFootwear, nonFootwearPct: pay.commPctNonFootwear,
        footwearAmount: pay.commissionFootwear, nonFootwearAmount: pay.commissionNonFootwear,
        total: pay.commissionTotal,
        placeholder: true
      };
    }
    var sales = (DUMMY_DATA.sales[period] || {})[emp.storeCode];
    if (!sales) return null;
    var pct = (CONFIG.COMMISSION_MATRIX[emp.cluster] || {})[emp.designation];
    if (!pct) return null;
    var fw = round2(sales.footwear * pct.footwear / 100);
    var nf = round2(sales.nonFootwear * pct.nonFootwear / 100);
    return {
      source: 'live-calc',
      footwearSales: sales.footwear, nonFootwearSales: sales.nonFootwear,
      footwearPct: pct.footwear, nonFootwearPct: pct.nonFootwear,
      footwearAmount: fw, nonFootwearAmount: nf, total: round2(fw + nf),
      placeholder: true
    };
  }

  /* ----------------------- Summary helpers ----------------------- */

  function summarizeAttendance(records) {
    var s = { total: 0, present: 0, absent: 0, lateOccurrences: 0, lateMinutes: 0, missingPunch: 0, weeklyOffAvailed: 0, weeklyOffWorked: 0, manualEntries: 0 };
    (records || []).forEach(function (r) {
      s.total++;
      if (r.s === 'A') s.absent++;
      else if (r.s === 'L') { s.lateOccurrences++; s.lateMinutes += (r.l || 0); s.present++; }
      else if (r.s === 'MP') s.missingPunch++;
      else if (r.s === 'WO') s.weeklyOffAvailed++;
      else if (r.s === 'P') s.present++;
      if (r.ow) s.weeklyOffWorked++;
      if (r.m) s.manualEntries++;
    });
    return s;
  }

  function issueCount(s) {
    var l = lateEval(s.lateOccurrences, s.lateMinutes);
    return { lateTriggered: l.triggered, lateReasons: l.reasons, total: s.absent + (l.triggered ? 1 : 0) + s.missingPunch };
  }

  root.HRCalc = {
    round2: round2, fmtMoney: fmtMoney, fmtNum: fmtNum,
    parseDate: parseDate, toISO: toISO, addDays: addDays, diffDays: diffDays, diffMonths: diffMonths,
    fmtDate: fmtDate, fmtDateShort: fmtDateShort,
    serviceMonths: serviceMonths, serviceText: serviceText, demoToday: demoToday, todayISO: function () { return CONFIG.demo.today; },
    periodOfDate: periodOfDate, periodLabel: periodLabel, prevPeriod: prevPeriod, currentPeriod: currentPeriod, lastProcessedPeriod: lastProcessedPeriod,
    absentDeduction: absentDeduction, lateHalfDayDeduction: lateHalfDayDeduction, commissionDeduction: commissionDeduction,
    lateEval: lateEval, weeklyOffEligibility: weeklyOffEligibility,
    leaveBalance: leaveBalance, encashment: encashment,
    pfcfMax: pfcfMax, advanceMax: advanceMax, loanWindow: loanWindow, pfcfEligibility: pfcfEligibility, advanceEligibility: advanceEligibility,
    marriageSelf: marriageSelf, marriageSisterDaughter: marriageSisterDaughter,
    noticeDays: noticeDays, noticeDeduction: noticeDeduction, pfcfSettlement: pfcfSettlement,
    commissionFor: commissionFor, summarizeAttendance: summarizeAttendance, issueCount: issueCount
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = root.HRCalc;
})(typeof window !== 'undefined' ? window : globalThis);
