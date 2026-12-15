/* =====================================================================
 * Stylo Retail HR Assistant — HRStore (data access + authorization)
 * ---------------------------------------------------------------------
 * Permission model:
 *   - Manager login -> current store assignment(s) -> assigned employees
 *   - Historical period query -> us period ki assignment ke mutabiq
 *     accessible employees (current access == historical access nahi)
 *   - HR Admin -> all stores/employees
 * AI ke paas raw DB access nahi — sab kuch isi layer se aata hai.
 * ===================================================================== */
(function (root) {
  'use strict';

  function findManager(code) {
    return DUMMY_DATA.managers.find(function (m) { return m.code === code; }) || null;
  }
  function findEmployee(code) {
    return DUMMY_DATA.employees.find(function (e) { return e.code === code; }) || null;
  }
  function findStore(code) {
    return DUMMY_DATA.stores.find(function (s) { return s.code === code; }) || null;
  }
  function storeName(code) {
    var s = findStore(code);
    return s ? s.name : code;
  }

  function authenticate(loginId, password) {
    var id = String(loginId || '').trim();
    var pw = String(password || '').trim();
    var mgr = DUMMY_DATA.managers.find(function (m) { return m.loginId.toLowerCase() === id.toLowerCase() && m.password === pw; });
    if (mgr) return { role: 'manager', code: mgr.code, name: mgr.name, title: mgr.role };
    var hr = (DUMMY_DATA.hrAdmins || []).find(function (h) { return h.loginId.toLowerCase() === id.toLowerCase() && h.password === pw; });
    if (hr) return { role: 'hr', code: hr.code, name: hr.name, title: hr.role };
    return null;
  }

  function sessionAssignments(role, code, period) {
    if (role === 'hr') return MANAGER_ASSIGNMENTS_ALL();
    var pk = period || CONFIG.demo.period;
    return DUMMY_DATA.managerAssignments.filter(function (a) {
      return a.managerCode === code && coversPeriod(a, pk);
    });
  }

  function MANAGER_ASSIGNMENTS_ALL() {
    return DUMMY_DATA.managerAssignments.filter(function (a) { return a.status === 'Active'; });
  }

  function coversPeriod(a, pk) {
    var p = DUMMY_DATA.periods[pk];
    if (!p) return a.status === 'Active';
    var from = a.from, to = a.to || '2099-12-31';
    return from <= p.to && to >= p.from;
  }

  function accessibleStores(session, period) {
    if (session.role === 'hr') {
      return DUMMY_DATA.stores.map(function (s) { return s.code; });
    }
    return sessionAssignments(session.role, session.code, period).map(function (a) { return a.storeCode; });
  }

  /* Employees accessible to session for a given period (current or historical) */
  function accessibleEmployees(session, period) {
    var pk = period || CONFIG.demo.period;
    if (session.role === 'hr') return DUMMY_DATA.employees.slice();
    var assigns = DUMMY_DATA.employeeAssignments[pk] || {};
    var stores = accessibleStores(session, pk);
    return DUMMY_DATA.employees.filter(function (e) {
      var a = assigns[e.code];
      return a && stores.indexOf(a.storeCode) >= 0 && a.managerCode === session.code;
    });
  }

  /* Is employee authorized for this session (for a period)? */
  function canAccessEmployee(session, empCode, period) {
    var list = accessibleEmployees(session, period);
    return list.some(function (e) { return e.code === empCode; });
  }

  function assignmentFor(empCode, period) {
    var a = (DUMMY_DATA.employeeAssignments[period || CONFIG.demo.period] || {})[empCode];
    return a || null;
  }

  /* Attendance records for employee in a period ('2026-11' | '2026-12') */
  function attendanceFor(empCode, period) {
    return (DUMMY_DATA.attendance[period] || {})[empCode] || [];
  }

  /* Resolve a period from a date string ('2026-12-05') */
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

  /* Role title for an employee in a period */
  function employeeWithAssignment(emp, period) {
    var pk = period || CONFIG.demo.period;
    var a = assignmentFor(emp.code, pk) || { storeCode: emp.storeCode, managerCode: emp.managerCode };
    return Object.assign({}, emp, {
      activeStoreCode: a.storeCode,
      activeManagerCode: a.managerCode,
      activeStoreName: storeName(a.storeCode)
    });
  }

  root.HRStore = {
    findManager: findManager, findEmployee: findEmployee, findStore: findStore, storeName: storeName,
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
