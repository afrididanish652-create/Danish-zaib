/* =====================================================================
 * Stylo Retail HR Assistant — HRStore (data access + authorization)
 * ---------------------------------------------------------------------
 * Two data sources:
 *   1) MASTER_DATA  — real Employee Master (665 employees / 62 locations)
 *                     profile-only (no attendance / payroll records)
 *   2) DUMMY_DATA   — demo dataset (30 rich employees with attendance,
 *                     payroll, leaves, roster, loans)
 *
 * Permission model:
 *   - Manager login -> current store assignment(s) -> assigned employees
 *   - Historical period query -> us period ki assignment ke mutabiq
 *   - HR Admin -> all stores/employees
 * AI ke paas raw DB access nahi — sab kuch isi layer se aata hai.
 * ===================================================================== */
(function (root) {
  'use strict';

  function master() { return (typeof MASTER_DATA !== 'undefined') ? MASTER_DATA : null; }

  /* ---------------- lookups (master first, then demo) ---------------- */

  function findManager(code) {
    var m = (master() && master().managers) || [];
    var hit = m.find(function (x) { return x.code === code; });
    if (hit) return hit;
    return DUMMY_DATA.managers.find(function (x) { return x.code === code; }) || null;
  }
  function findEmployee(code) {
    var m = (master() && master().employees) || [];
    var hit = m.find(function (x) { return x.code === code; });
    if (hit) return hit;
    return DUMMY_DATA.employees.find(function (x) { return x.code === code; }) || null;
  }
  function findStore(code) {
    var m = (master() && master().stores) || [];
    var hit = m.find(function (x) { return x.code === code; });
    if (hit) return hit;
    return DUMMY_DATA.stores.find(function (x) { return x.code === code; }) || null;
  }
  function storeName(code) {
    var s = findStore(code);
    return s ? s.name : code;
  }
  function allStores() {
    var out = [];
    var seen = {};
    ((master() && master().stores) || []).forEach(function (s) { if (!seen[s.code]) { seen[s.code] = 1; out.push(s); } });
    DUMMY_DATA.stores.forEach(function (s) { if (!seen[s.code]) { seen[s.code] = 1; out.push(s); } });
    return out;
  }
  function allEmployees() {
    var out = [];
    var seen = {};
    ((master() && master().employees) || []).forEach(function (e) { if (!seen[e.code]) { seen[e.code] = 1; out.push(e); } });
    DUMMY_DATA.employees.forEach(function (e) { if (!seen[e.code]) { seen[e.code] = 1; out.push(e); } });
    return out;
  }

  /* ---------------- auth ---------------- */

  function authenticate(loginId, password) {
    var id = String(loginId || '').trim();
    var pw = String(password || '').trim();
    var mgrs = ((master() && master().managers) || []).concat(DUMMY_DATA.managers);
    var mgr = mgrs.find(function (m) { return m.loginId.toLowerCase() === id.toLowerCase() && m.password === pw; });
    if (mgr) return { role: 'manager', code: mgr.code, name: mgr.name, title: mgr.role, loginId: mgr.loginId, employeeCode: mgr.employeeCode || null };
    var hr = (DUMMY_DATA.hrAdmins || []).find(function (h) { return h.loginId.toLowerCase() === id.toLowerCase() && h.password === pw; });
    if (hr) return { role: 'hr', code: hr.code, name: hr.name, title: hr.role };
    return null;
  }

  /* ---------------- assignments ---------------- */

  function masterAssignments() { return (master() && master().managerAssignments) || []; }

  function coversPeriod(a, pk) {
    var p = DUMMY_DATA.periods[pk];
    if (!p) return a.status === 'Active';
    var from = a.from, to = a.to || '2099-12-31';
    return from <= p.to && to >= p.from;
  }

  function sessionAssignments(role, code, period) {
    if (role === 'hr') return MANAGER_ASSIGNMENTS_ALL();
    var pk = period || CONFIG.demo.period;
    var list = DUMMY_DATA.managerAssignments.concat(masterAssignments());
    return list.filter(function (a) {
      return a.managerCode === code && coversPeriod(a, pk);
    });
  }

  function MANAGER_ASSIGNMENTS_ALL() {
    var list = DUMMY_DATA.managerAssignments.concat(masterAssignments());
    return list.filter(function (a) { return a.status === 'Active'; });
  }

  function accessibleStores(session, period) {
    if (session.role === 'hr') {
      return allStores().map(function (s) { return s.code; });
    }
    var codes = sessionAssignments(session.role, session.code, period).map(function (a) { return a.storeCode; });
    // de-dupe
    return codes.filter(function (c, i) { return codes.indexOf(c) === i; });
  }

  /* Employees accessible to session for a given period (current or historical) */
  function accessibleEmployees(session, period) {
    var pk = period || CONFIG.demo.period;
    if (session.role === 'hr') return allEmployees();
    var stores = accessibleStores(session, pk);
    if (!stores.length) return [];
    var out = [];
    var seen = {};
    // Rich demo dataset first (has employeeAssignments per period)
    var assigns = DUMMY_DATA.employeeAssignments[pk] || {};
    DUMMY_DATA.employees.forEach(function (e) {
      var a = assigns[e.code];
      if (a && stores.indexOf(a.storeCode) >= 0 && a.managerCode === session.code) {
        if (!seen[e.code]) { seen[e.code] = 1; out.push(e); }
      }
    });
    // Master dataset (assignment = store + its Store Manager)
    var mAssigns = (master() && master().employeeAssignments[pk]) || {};
    ((master() && master().employees) || []).forEach(function (e) {
      var a = mAssigns[e.code];
      if (!a) return;
      if (stores.indexOf(a.storeCode) < 0) return;
      // master manager login -> store matching managerCode
      if (a.managerCode !== session.code) return;
      if (!seen[e.code]) { seen[e.code] = 1; out.push(e); }
    });
    return out;
  }

  /* Is employee authorized for this session (for a period)? */
  function canAccessEmployee(session, empCode, period) {
    var list = accessibleEmployees(session, period);
    return list.some(function (e) { return e.code === empCode; });
  }

  function assignmentFor(empCode, period) {
    var pk = period || CONFIG.demo.period;
    var a = (DUMMY_DATA.employeeAssignments[pk] || {})[empCode];
    if (a) return a;
    var m = (master() && master().employeeAssignments[pk]) || {};
    return m[empCode] || null;
  }

  /* Attendance records for employee in a period ('2026-11' | '2026-12') */
  function attendanceFor(empCode, period) {
    return (DUMMY_DATA.attendance[period] || {})[empCode] || [];
  }

  /* Period from date string ('2026-12-05') */
  function periodForDate(iso) {
    return HRCalc.periodOfDate(iso);
  }

  /* Period that has a processed payroll (Nov 2026) */
  function payrollFor(empCode, period) {
    return (DUMMY_DATA.payroll[period] || {})[empCode] || null;
  }
  function processedPayrollPeriods() {
    return Object.keys(DUMMY_DATA.payroll).filter(function (k) {
      return DUMMY_DATA.periods[k] && DUMMY_DATA.periods[k].payrollProcessed;
    });
  }

  /* Find employee by name fragment within authorized list */
  function findEmployeeByName(query, list) {
    var q = normalizeText(query);
    if (!q) return null;
    var best = null, bestScore = 0;
    (list || []).forEach(function (e) {
      var n = normalizeText(e.name);
      var parts = n.split(/\s+/);
      var score = 0;
      if (n === q) score = 100;
      else if (n.indexOf(q) === 0) score = 80;
      else if (n.indexOf(q) >= 0) score = 60;
      else if (parts.some(function (p) { return p.indexOf(q) === 0 || q.indexOf(p) === 0; })) score = 40;
      else if (q.indexOf(n) >= 0) score = 35;
      if (score > bestScore) { bestScore = score; best = e; }
    });
    return bestScore >= 35 ? best : null;
  }

  function normalizeText(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /* Employee + assignment for a period */
  function employeeWithAssignment(emp, period) {
    var pk = period || CONFIG.demo.period;
    var a = assignmentFor(emp.code, pk) || { storeCode: emp.storeCode, managerCode: emp.managerCode || null };
    return Object.assign({}, emp, {
      activeStoreCode: a.storeCode,
      activeManagerCode: a.managerCode,
      activeStoreName: storeName(a.storeCode)
    });
  }

  root.HRStore = {
    findManager: findManager, findEmployee: findEmployee, findStore: findStore, storeName: storeName,
    allStores: allStores, allEmployees: allEmployees,
    authenticate: authenticate,
    sessionAssignments: sessionAssignments,
    accessibleStores: accessibleStores, accessibleEmployees: accessibleEmployees,
    canAccessEmployee: canAccessEmployee, assignmentFor: assignmentFor,
    attendanceFor: attendanceFor, periodForDate: periodForDate,
    payrollFor: payrollFor, processedPayrollPeriods: processedPayrollPeriods,
    findEmployeeByName: findEmployeeByName, normalizeText: normalizeText,
    employeeWithAssignment: employeeWithAssignment
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = root.HRStore;
})(typeof window !== 'undefined' ? window : globalThis);
