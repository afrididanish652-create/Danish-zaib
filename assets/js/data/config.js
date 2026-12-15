/* =====================================================================
 * Stylo Retail HR Assistant — Master Config
 * ---------------------------------------------------------------------
 * Ye file hi "master data" hai. Jab aap master salary/commission file
 * share karein (kal), sirf yahan numbers update karein:
 *   - SALARY_STRUCTURE  (basic, housing, medical, gross per designation × cluster)
 *   - COMMISSION_MATRIX (cluster × designation × footwear/non-footwear %)
 *   - ALLOWANCES / OTHER_RATES (EOBI, tax, PESSI etc.)
 * Code ya chat engine me kuch badalne ki zaroorat nahi.
 *
 * NOTE: Jahan "PENDING" likha hai wahan prototype placeholder hai —
 *       AI un numbers ko fabricated policy ki tarah nahi batata.
 * ===================================================================== */
(function (root) {
  'use strict';

  var CONFIG = {

    /* ----- Demo clock: data period isi ke around hai (Dec 2026) ----- */
    demo: {
      today: '2026-12-15',
      year: 2026,
      period: '2026-12',
      periodLabel: 'December 2026',
      prevPeriod: '2026-11',
      prevPeriodLabel: 'November 2026',
      fiscalYear: 'FY 2026-27 (July 2026 – June 2027)'
    },

    /* ----- Designations (canonical names) ----- */
    designations: [
      'Store Manager',
      'Retail Coordinator',
      'Sales Associate – Footwear',
      'Sales Associate – Non-Footwear',
      'Gallery In-Charge',
      'Stock Controller'
    ],

    shortNames: {
      'Store Manager': 'SM',
      'Retail Coordinator': 'RC',
      'Sales Associate – Footwear': 'SAF',
      'Sales Associate – Non-Footwear': 'SANF',
      'Gallery In-Charge': 'GIC',
      'Stock Controller': 'SC'
    },

    clusters: ['Bronze', 'Silver', 'Gold', 'Diamond', 'Platinum'],

    /* =================================================================
     * SALARY STRUCTURE — PLACEHOLDER until master file arrives.
     * Orientation me sirf Manager ke cluster-wise fixed numbers confirm
     * hue thay; baaki staff ke numbers PENDING hain.
     * Shape: SALARY_STRUCTURE[cluster][designation] = {basic, housing, medical}
     * ================================================================= */
    SALARY_DATA_STATUS: 'PENDING (master salary file)',

    SALARY_STRUCTURE: {
      Manager: {
        Bronze:   { basic: 42000, housing: 0, medical: 0, confirmed: false },
        Silver:   { basic: 52000, housing: 0, medical: 0, confirmed: false },
        Gold:     { basic: 62000, housing: 0, medical: 0, confirmed: false },
        Diamond:  { basic: 75000, housing: 0, medical: 0, confirmed: false },
        Platinum: { basic: 90000, housing: 0, medical: 0, confirmed: false }
      },
      'Other Staff': {
        Bronze:   { basic: 0, housing: 0, medical: 0, confirmed: false },
        Silver:   { basic: 0, housing: 0, medical: 0, confirmed: false },
        Gold:     { basic: 0, housing: 0, medical: 0, confirmed: false },
        Diamond:  { basic: 0, housing: 0, medical: 0, confirmed: false },
        Platinum: { basic: 0, housing: 0, medical: 0, confirmed: false }
      }
    },

    /* Salary lookup by canonical designation + cluster */
    salaryFor: function (designation, cluster) {
      var group = (designation === 'Store Manager') ? 'Manager' : 'Other Staff';
      var c = this.clusters.indexOf(cluster) >= 0 ? cluster : 'Bronze';
      return this.SALARY_STRUCTURE[group][c];
    },

    /* =================================================================
     * COMMISSION MATRIX — PLACEHOLDER (PENDING master file)
     * Shape: COMMISSION_MATRIX[cluster][designation] = {footwear %, nonFootwear %}
     * Example (demo illustration only — verify from master file):
     *   Bronze / SAF  : 1.0% of store footwear sales
     *   Bronze / SANF : 1.0% of store non-footwear sales
     * ================================================================= */
    COMMISSION_DATA_STATUS: 'PENDING (master commission file)',

    /* =================================================================
     * COMMISSION MATRIX — PLACEHOLDER / DEMO VALUES ONLY (not policy)
     * Master commission file PENDING hai. Ye values sirf demo illustration
     * ke liye hain (dummy-data.js ke payroll me bhi wahi use hain).
     * Shape: [cluster][designation] = { footwear: %, nonFootwear: % }
     * ================================================================= */
    COMMISSION_DATA_STATUS: 'PENDING (master commission file) — current values DEMO placeholders',

    COMMISSION_MATRIX: {
      Bronze: {
        'Store Manager': { footwear: 0.1, nonFootwear: 0.1, confirmed: false, demoPlaceholder: true },
        'Retail Coordinator': { footwear: 0.2, nonFootwear: 0.2, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Footwear': { footwear: 0.5, nonFootwear: 0.0, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Non-Footwear': { footwear: 0.0, nonFootwear: 0.5, confirmed: false, demoPlaceholder: true },
        'Gallery In-Charge': { footwear: 0.25, nonFootwear: 0.25, confirmed: false, demoPlaceholder: true },
        'Stock Controller': { footwear: 0.15, nonFootwear: 0.15, confirmed: false, demoPlaceholder: true }
      },
      Silver: {
        'Store Manager': { footwear: 0.1, nonFootwear: 0.1, confirmed: false, demoPlaceholder: true },
        'Retail Coordinator': { footwear: 0.2, nonFootwear: 0.2, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Footwear': { footwear: 0.5, nonFootwear: 0.0, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Non-Footwear': { footwear: 0.0, nonFootwear: 0.5, confirmed: false, demoPlaceholder: true },
        'Gallery In-Charge': { footwear: 0.25, nonFootwear: 0.25, confirmed: false, demoPlaceholder: true },
        'Stock Controller': { footwear: 0.15, nonFootwear: 0.15, confirmed: false, demoPlaceholder: true }
      },
      Gold: {
        'Store Manager': { footwear: 0.1, nonFootwear: 0.1, confirmed: false, demoPlaceholder: true },
        'Retail Coordinator': { footwear: 0.2, nonFootwear: 0.2, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Footwear': { footwear: 0.5, nonFootwear: 0.0, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Non-Footwear': { footwear: 0.0, nonFootwear: 0.5, confirmed: false, demoPlaceholder: true },
        'Gallery In-Charge': { footwear: 0.25, nonFootwear: 0.25, confirmed: false, demoPlaceholder: true },
        'Stock Controller': { footwear: 0.15, nonFootwear: 0.15, confirmed: false, demoPlaceholder: true }
      },
      Diamond: {
        'Store Manager': { footwear: 0.1, nonFootwear: 0.1, confirmed: false, demoPlaceholder: true },
        'Retail Coordinator': { footwear: 0.2, nonFootwear: 0.2, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Footwear': { footwear: 0.5, nonFootwear: 0.0, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Non-Footwear': { footwear: 0.0, nonFootwear: 0.5, confirmed: false, demoPlaceholder: true },
        'Gallery In-Charge': { footwear: 0.25, nonFootwear: 0.25, confirmed: false, demoPlaceholder: true },
        'Stock Controller': { footwear: 0.15, nonFootwear: 0.15, confirmed: false, demoPlaceholder: true }
      },
      Platinum: {
        'Store Manager': { footwear: 0.1, nonFootwear: 0.1, confirmed: false, demoPlaceholder: true },
        'Retail Coordinator': { footwear: 0.2, nonFootwear: 0.2, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Footwear': { footwear: 0.5, nonFootwear: 0.0, confirmed: false, demoPlaceholder: true },
        'Sales Associate – Non-Footwear': { footwear: 0.0, nonFootwear: 0.5, confirmed: false, demoPlaceholder: true },
        'Gallery In-Charge': { footwear: 0.25, nonFootwear: 0.25, confirmed: false, demoPlaceholder: true },
        'Stock Controller': { footwear: 0.15, nonFootwear: 0.15, confirmed: false, demoPlaceholder: true }
      }
    },

    /* =================================================================
     * ALLOWANCES & OTHER RATES — statutory / configurable
     * ================================================================= */
    ALLOWANCES: {
      ramzanBonus: 4000,
      sehriBonus: 400,
      iftariBonus: 400,
      marriageSelfManagerFixed: 20000,
      marriageSisterDaughter: 50000
    },

    /* Statutory rates — PENDING / configurable (AI in par guess nahi karta) */
    STATUTORY: {
      eobi: { rate: null, note: 'Current applicable rate configurable — pending' },
      incomeTax: { slabs: null, note: 'Current Pakistan tax slabs — pending' },
      pessi: { employeePct: null, employerPct: null, note: 'Current Punjab rules — pending' }
    },

    /* PF/CF contribution (confirmed) */
    PFCF: {
      'Manager': { employee: 1200, employer: 1200 },
      'Other Staff': { employee: 700, employer: 700 }
    },
    pfcfFor: function (designation) {
      return (designation === 'Store Manager') ? this.PFCF['Manager'] : this.PFCF['Other Staff'];
    },

    /* Weekly off payment per off-day (confirmed) */
    WEEKLY_OFF_PAY: {
      'Store Manager': 1200,
      'Retail Coordinator': 1000,
      'Sales Associate – Footwear': 1000,
      'Sales Associate – Non-Footwear': 1000,
      'Gallery In-Charge': 800,
      'Stock Controller': 800
    },

    /* Notice period days (confirmed) */
    NOTICE_PERIOD: {
      'Store Manager': 30,
      'Retail Coordinator': 30,
      'Other Permanent Retail Staff': 10,
      'Trainee Staff': 1
    },
    noticeFor: function (designation, employeeType) {
      if (employeeType === 'Trainee') return 1;
      if (designation === 'Store Manager' || designation === 'Retail Coordinator') return 30;
      return 10;
    },

    /* Leaves (confirmed) */
    LEAVES: { annual: 12, family: 3, weeklyOff: 4 },

    /* Attendance (confirmed) */
    ATTENDANCE: {
      lateMinutesAllowed: 120,
      lateOccurrencesAllowed: 4,
      lateDeduction: { halfDayGross: true, commissionPct: 5 },
      absentDeduction: { fullDaySalary: true, commissionPct: 5 },
      newHireManualEntryDays: 3
    },

    /* Loan / Advance (confirmed) */
    LOAN: {
      eligibilityServiceMonths: 6,
      frequencyMonths: 6,
      windowStartDay: 10,
      windowEndDay: 24,
      pfcfPct: 75,
      pfcfInstallments: 6,
      advancePctOfBasic: 20
    },

    /* Week-off duty money per designation (same table as weekly off pay) */
    OFF_DAY_PAY: {
      'Store Manager': 1200,
      'Retail Coordinator': 1000,
      'Sales Associate – Footwear': 1000,
      'Sales Associate – Non-Footwear': 1000,
      'Gallery In-Charge': 800,
      'Stock Controller': 800
    }
  };

  root.CONFIG = CONFIG;
  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
