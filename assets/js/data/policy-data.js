/* =====================================================================
 * Stylo Retail HR Assistant — Policy Knowledge Base (single source of truth)
 * ---------------------------------------------------------------------
 * STATUS CODES:
 *   confirmed -> User ne is chat me confirm kiya (current policy)
 *   legacy    -> Nov-2020 Policy Manual / purani policy (sirf tab dikhani
 *                hai jab user specifically old/legacy policy poochay)
 *   pending   -> Abhi tak confirm nahi hui / data pending
 *   statutory -> Government / statutory rate (har waqt verify karna hoga)
 *
 * IMPORTANT:
 *   - Salary / commission / PF-CF amounts yahan "PLACEHOLDER" hain.
 *     Master file (kal share hone wali) aane par sirf config.js ke
 *     SALARY_STRUCTURE / COMMISSION_MATRIX update karo, yahan kuch
 *     badalne ki zaroorat nahi.
 *   - Har number ke sath source aur status hai, taake future me purani
 *     aur nayi policy mix na ho.
 * ===================================================================== */
(function (root) {
  'use strict';

  var POLICY_DATA = {

    meta: {
      company: 'Stylo Retail',
      assistant: 'Stylo Retail HR Assistant',
      audience: 'Store Managers / Retail Staff (Manager-based login model)',
      fiscalYear: { start: '01 July', end: '30 June', label: 'July – June' },
      currency: 'PKR',
      version: '0.1.0 (Prototype)',
      lastUpdated: '2026-12-15',
      sources: [
        'User-confirmed current policies (chat, Dec 2026)',
        'Stylo Retail HR Policy Manual — Revised Nov 10, 2020 (legacy baseline)',
        'Retail Orientation / Compensation & Benefits presentation (reference)'
      ],
      disclaimer: 'Prototype/demo ke liye hai. Live HR systems (Dynamics AX, ESS, Payroll, Basirat) connected nahi hain. Aur koi bhi rule/amount jo yahan confirm nahi, wo "pending" mark hai — AI us par guess nahi karta.'
    },

    /* =================================================================
     * 1. ACCESS & SECURITY MODEL
     * ================================================================= */
    access: {
      status: 'confirmed',
      model: 'Manager-based login (employee-level login nahi hai)',
      rules: [
        { id: 'ACC-01', text: 'Har employee ka apna login nahi hota. Sirf Manager ke paas login hota hai aur wo apne subordinates ki attendance manage karta hai.', status: 'confirmed' },
        { id: 'ACC-02', text: 'Manager login ke baad system uski current store assignment aur assigned subordinates nikalta hai.', status: 'confirmed' },
        { id: 'ACC-03', text: 'Manager sirf apne assigned store(s) ke employees ka data dekh sakta hai. Doosre store / doosre manager ke employees ka data nahi.', status: 'confirmed' },
        { id: 'ACC-04', text: 'Manager ke monthly transfers hote hain. Manager ID permanent rehti hai, store assignment change hoti hai (Effective From / To).', status: 'confirmed' },
        { id: 'ACC-05', text: 'Current access aur historical access alag hote hain: purane period ka data tabhi dikhega jab us waqt manager us store par assigned tha.', status: 'confirmed' },
        { id: 'ACC-06', text: 'HR / Admin ka access level alag aur broader hota hai.', status: 'confirmed' },
        { id: 'ACC-07', text: 'AI khud koi HR/financial transaction execute nahi karta (leave apply, loan apply, transfer, roster change, letter issue). Wo sirf Check → Calculate → Explain → Guide karta hai.', status: 'confirmed' }
      ],
      managerTransferFlow: [
        'Manager ka Employee/Manager Code same rehta hai (e.g. M001).',
        'Monthly transfer ke sath Store Assignment update hoti hai.',
        'Purani assignment history (From Date – To Date) save rehti hai.',
        'Naye store ke subordinates automatically current team ban jate hain.',
        'HR monthly staff verification / transfer sheet upload kar ke assignment update kar sakta hai (future automation).'
      ]
    },

    /* =================================================================
     * 2. LEAVE POLICY
     * ================================================================= */
    leave: {
      status: 'confirmed',
      annual: {
        entitlement: 12,
        entitlementUnit: 'days per fiscal year',
        accrual: 1,
        accrualUnit: 'day per month',
        carryForward: false,
        encashment: true,
        encashmentRule: 'Fiscal year ke end par unused annual leaves ki encashment hoti hai — unused days × applicable daily gross.',
        leaverEncashment: false,
        leaverRule: 'Resignation / F&F par leaver ko annual leave encashment nahi milti.',
        source: 'User-confirmed (current)'
      },
      family: {
        entitlement: 3,
        paid: true,
        situations: ['Baby birth', 'Family member ki death (blood relation mein)'],
        source: 'User-confirmed (current)'
      },
      monthly: {
        entitlement: 1,
        note: 'Monthly 1 leave (annual leave ka monthly accrual).'
      },
      weeklyOff: {
        count: 4,
        per: 'month (≈ 1 per week)',
        rosterBased: true,
        note: 'Off day store/employee roster ke mutabiq different hota hai (kisi store me Friday, kisi me Monday etc.). AI generic Friday/Monday assume nahi karta.'
      },
      encashmentFormula: 'Unused annual leaves × (Gross salary ÷ 30)',
      rules: [
        { id: 'LV-01', text: 'Retail employees ko annual 12 leaves milti hain; monthly 1 leave accrue hoti hai.', status: 'confirmed' },
        { id: 'LV-02', text: '3 family leaves milti hain — paid. Sirf baby birth ya blood-relation family death par.', status: 'confirmed' },
        { id: 'LV-03', text: '4 weekly offs per month milte hain (roster based).', status: 'confirmed' },
        { id: 'LV-04', text: 'Annual leaves carry forward nahi hoti.', status: 'confirmed' },
        { id: 'LV-05', text: 'Fiscal year end (30 June) par unused annual leaves ki encashment hoti hai.', status: 'confirmed' },
        { id: 'LV-06', text: 'Leaver (resignation/exit) ko annual leave encashment nahi milti.', status: 'confirmed' },
        { id: 'LV-07', text: 'AI sirf eligibility/balance batata hai — leave apply/approve nahi karta.', status: 'confirmed' }
      ]
    },

    /* =================================================================
     * 3. ATTENDANCE POLICY
     * ================================================================= */
    attendance: {
      status: 'confirmed',
      lateComing: {
        monthlyMinutesAllowed: 120,
        maxOccurrences: 4,
        triggerRule: 'OR — 120 minutes cross ho jayein YA 4 occurrences se zyada ho jayein, to deduction trigger hoti hai.',
        deduction: [
          { type: 'half_day_gross', label: 'Half-day gross salary' },
          { type: 'commission_5pct', label: '5% commission deduction' }
        ],
        formulaHalfDay: 'Gross salary ÷ 30 ÷ 2',
        note: 'Agar aapka actual rule "AND" hai (dono cross hon) to ye rule update karna hoga — abhi OR confirm hua hai.',
        source: 'User-confirmed (current)'
      },
      absent: {
        deduction: [
          { type: 'full_day_salary', label: 'Full-day salary (1 absent day)' },
          { type: 'commission_5pct', label: '5% commission deduction' }
        ],
        formula: 'Gross salary ÷ 30 × absent days',
        source: 'User-confirmed (current)'
      },
      missingPunch: {
        allowedNormally: false,
        manualEntryAllowed: false,
        exceptions: [
          'New hire — employee code issuance late ho jaye (max 3 days manual entry)',
          'Staff transfer ki situation'
        ],
        escalation: 'Normal circumstances me missing punch ki manual entry allowed nahi. Exception apply na ho to HR representative se contact karein.',
        source: 'User-confirmed (current)'
      },
      earlyOut: {
        status: 'pending',
        question: 'Early out ki specific policy (limit, deduction, late minutes ke sath adjustment) abhi confirm nahi hui. AI is par guess nahi karega aur HR se confirm karne ko kahega.'
      },
      weeklyOffWorking: {
        paymentEligible: 'Employee ne 4 weekly offs par kaam kiya ho AUR replacement/off avail nahi kiya ho.',
        notEligibleIf: 'Agar replacement/off avail kar liya to us off ke against payment nahi milti.',
        rates: {
          'Store Manager': 1200,
          'Retail Coordinator': 1000,
          'Sales Associate – Footwear': 1000,
          'Sales Associate – Non-Footwear': 1000,
          'Gallery In-Charge': 800,
          'Stock Controller': 800
        },
        rateUnit: 'PKR per off day (off duty par kaam karne par)',
        source: 'User-confirmed (current)'
      },
      rules: [
        { id: 'ATT-01', text: 'Late coming: monthly 120 minutes allowed, maximum 4 occurrences.', status: 'confirmed' },
        { id: 'ATT-02', text: 'Late limit cross (120 min YA 4 occurrences se zyada) → half-day gross salary + 5% commission deduction.', status: 'confirmed' },
        { id: 'ATT-03', text: '1 absent day → full-day salary + 5% commission deduction.', status: 'confirmed' },
        { id: 'ATT-04', text: 'Missing punch par normally manual entry allowed nahi.', status: 'confirmed' },
        { id: 'ATT-05', text: 'Manual entry sirf: naye hire ka code late issue hone par (max 3 days) ya transfer ki situation me.', status: 'confirmed' },
        { id: 'ATT-06', text: 'Weekly off par kaam: 4/4 offs par kaam + replacement off na liya ho → designation rate par payment.', status: 'confirmed' },
        { id: 'ATT-07', text: 'Weekly off attendance se count hote hain: 4 off days aa rahe hain → off availed; nahi aa rahe → eligible.', status: 'confirmed' }
      ]
    },

    /* =================================================================
     * 4. SALARY STRUCTURE  (AMOUNTS PENDING — master file se aayenge)
     * ================================================================= */
    salary: {
      status: 'pending-amounts',
      components: [
        'Basic Salary (cluster ke hisab se fixed)',
        'Housing Allowance',
        'Medical Allowance',
        'Gross Salary = Basic + Housing + Medical'
      ],
      clusters: ['Bronze', 'Silver', 'Gold', 'Diamond', 'Platinum'],
      incrementPolicy: 'Standard annual salary increment nahi hota. Different clusters ki basic salary different hoti hai.',
      commission: {
        basis: 'Cluster + Designation/Role + Category (Footwear vs Non-Footwear alag) + Store ki applicable sales',
        formula: 'Commission = Store ki applicable category sales × applicable commission %',
        deductionOnLateAbsent: 'Late limit cross ya absent par earned commission ka 5% deduct hota hai.',
        ratesStatus: 'PENDING — Orientation / master salary file se verify karke config.js me add hongi.'
      },
      statusNote: 'Basic salary, commission % aur allowances ki exact values master salary/commission file se cross-check hone tak PENDING hain. AI in amounts ko invent nahi karta.'
    },

    /* =================================================================
     * 5. DEDUCTIONS
     * ================================================================= */
    deductions: {
      status: 'confirmed',
      types: [
        { key: 'attendance', label: 'Attendance deduction', rule: 'Absent: Gross ÷ 30 × absent days + 5% commission; Late limit cross: half-day gross (Gross ÷ 30 ÷ 2) + 5% commission.', status: 'confirmed' },
        { key: 'commission', label: 'Commission deduction', rule: 'Attendance/absence ki wajah se earned commission ka 5%.', status: 'confirmed' },
        { key: 'loan', label: 'Loan / Advance (PF/CF) deduction', rule: 'PF/CF loan: 6 fixed monthly installments. Advance salary: current month salary se 100% recovery.', status: 'confirmed' },
        { key: 'carton', label: 'Carton deduction', rule: 'Operations department HR ko details deta hai. Manager carton sale karta hai, proceeds retain karta hai; chhoti si amount salary se deduct hoti hai. AI sirf recorded amount/reason explain karega.', status: 'confirmed' },
        { key: 'inventory', label: 'Inventory deduction', rule: 'Inventory damaged / lost / other discrepancy — details Operations/Sales HR ko dete hain. AI recorded reason explain karta hai, khud amount invent nahi karta.', status: 'confirmed' },
        { key: 'eobi', label: 'EOBI', rule: 'Current applicable rate ke hisab se (configurable, hard-code nahi).', status: 'statutory' },
        { key: 'tax', label: 'Income Tax', rule: 'Salary ke hisab se current Pakistan tax slab ke mutabiq (configurable, hard-code nahi).', status: 'statutory' },
        { key: 'pessi', label: 'PESSI', rule: 'Current Punjab rules ke mutabiq employee + employer contribution (configurable).', status: 'statutory' }
      ],
      aiRule: 'AI deduction ka amount find/calculate nahi karta — payroll record ka recorded deduction explain karta hai. Record na mile to HR escalation.'
    },

    /* =================================================================
     * 6. PF/CF (LOAN) & ADVANCE SALARY
     * ================================================================= */
    loans: {
      status: 'confirmed (6-month service rule prototype-level)',
      pfcf: {
        name: 'PF/CF Loan',
        eligibilityServiceMonths: 6,
        frequency: 'Once every 6 months',
        requestWindow: '10th ke baad se 24th tak (11–24). 10 se pehle request nahi lagti.',
        amountRule: 'Employee contribution ka 75%',
        repayment: '6 fixed monthly installments',
        contribution: {
          'Store Manager': { employee: 1200, employer: 1200 },
          'Other Retail Staff': { employee: 700, employer: 700 }
        },
        example: { contribution: 700, eligibleAmount: 525, monthlyInstallment: '525 ÷ 6 = 87.5' },
        source: 'User-confirmed (current). Old manual: 70%, Rs.600/1200, 1 year service — LEGACY.'
      },
      advance: {
        name: 'Advance Salary',
        eligibilityServiceMonths: 6,
        requestWindow: '10th ke baad se 24th tak',
        amountRule: 'Basic salary ka 20%',
        repayment: 'Current month ki salary se 100% recovery',
        source: 'User-confirmed (current). Old manual: 30% — LEGACY.'
      },
      aiRule: 'AI sirf eligibility, maximum amount aur repayment/installment calculate karke batata hai. Application employee/manager khud HR ko submit karega.',
      applicationWindowNote: 'Agar aaj ki date 10 se pehle ya 24 ke baad hai, AI batayega ke window open nahi hai.'
    },

    /* =================================================================
     * 7. BENEFITS, ALLOWANCES & INCENTIVES
     * ================================================================= */
    benefits: {
      status: 'confirmed',
      items: [
        { key: 'commission', label: 'Commission', rule: 'Cluster + designation + category based (rates pending master file).', status: 'confirmed' },
        { key: 'bonus', label: 'Bonus', rule: 'Bonus milta hai (specific rule/amount pending).', status: 'pending' },
        { key: 'offday', label: 'Off-day Allowance', rule: 'Designation ke hisab se — Store Manager 1200, Retail Coordinator 1000, SAF/SANF 1000, Gallery In-Charge/Stock Controller 800 per off day (jab 4/4 offs par kaam kiya aur replacement off nahi liya).', status: 'confirmed' },
        { key: 'ramzan', label: 'Ramzan Bonus', rule: 'Fixed Rs. 4,000', amount: 4000, status: 'confirmed' },
        { key: 'sehri', label: 'Sehri Bonus', rule: 'Rs. 400', amount: 400, status: 'confirmed' },
        { key: 'iftari', label: 'Iftari Bonus', rule: 'Rs. 400', amount: 400, status: 'confirmed' }
      ],
      marriage: {
        self: {
          serviceYears: 3,
          benefit: 'Normal eligible designation: 1 Basic Salary; Manager: Rs. 20,000 fixed',
          leaves: '6 paid marriage leaves',
          managerFixed: 20000
        },
        sisterDaughter: {
          first: { serviceYears: 8, amount: 50000, leaves: 6 },
          second: { serviceYears: 10, amount: 50000, leaves: 6 },
          note: 'Sirf first aur second sister/daughter marriage par (service years ke sath).'
        },
        source: 'User-confirmed (current). Old manual: 7 years — LEGACY.'
      },
      documents: {
        retailStaff: ['Experience Letter', 'Service Letter'],
        process: 'Employee HR ko request submit karta hai. AI process/eligibility explain karta hai, letter khud issue nahi karta.',
        status: 'confirmed'
      }
    },

    /* =================================================================
     * 8. MEDICAL BENEFITS
     * ================================================================= */
    medical: {
      status: 'confirmed',
      pessi: {
        eligibleDesignations: ['Sales Associate – Footwear', 'Sales Associate – Non-Footwear', 'Gallery In-Charge', 'Stock Controller'],
        contribution: 'Current Punjab rules ke mutabiq employee + employer contribution (salary se deduction) — configurable.',
        status: 'statutory'
      },
      jubilee: {
        eligibleDesignations: ['Retail Coordinator', 'Store Manager'],
        covers: ['Hospitalization', 'Maternity'],
        note: 'Card ki apni limits hoti hain — limits company data se explain hongi.'
      }
    },

    /* =================================================================
     * 9. HIRING & ONBOARDING
     * ================================================================= */
    hiring: {
      status: 'confirmed',
      window: 'Har month 1st se 20th tak. 20th ke baad hiring closed.',
      flow: [
        'Store Manager candidate ko 2 din unpaid trial par rakhta hai.',
        'Trial ke baad confirm hone par HR interview karwata hai.',
        'Manager HR ko PDF documents + Excel written data email karta hai.',
        'HR verify karke employee code issue karta hai, manager ko email karta hai, aur machine par enroll karta hai.'
      ],
      criteria: [
        'Stock Controller / Sales Associate Footwear / Non-Footwear: minimum Matriculation',
        'Professional appearance & personal grooming',
        'Neat hair, neat nails, clean clothes',
        'Professional communication',
        'Experience mandatory nahi — agar above qualities hon to acceptable'
      ],
      codeIssuance: 'HR documents verify karke code issue karta hai aur manager ko email karta hai.',
      newHireManualEntry: 'New hired employee ki attendance me maximum 3 days ki manual entry allowed hai (code issuance late hone ki surat me).',
      source: 'User-confirmed (current)'
    },

    /* =================================================================
     * 10. TRANSFER / PROMOTION / CLUSTERS
     * ================================================================= */
    transfer: {
      status: 'confirmed',
      owner: 'ASM (Area Sales Manager) decide karta hai — koi fixed policy nahi, ASM ke kaam par depend hai.',
      flow: [
        'ASM transfer bhejta hai.',
        'RSM approval ke liye forward karta hai.',
        'Approve hone ke baad transfers HR ke paas 1st of month aate hain.',
        '17th tak staff verification — ASM ne jo bheja wo valid hai ya nahi, koi leaver to nahi.',
        '20th ko system me transfer processing hoti hai.',
        'Transfer ke baad: new store ka roster apply hota hai; HR Basirat App se thumb/attendance transfer karta hai.'
      ],
      importantDates: { staffVerification: '17th', systemTransfer: '20th', transfersArrive: '1st of month' },
      promotion: {
        status: 'no-formal-policy',
        text: 'Promotion/increment ka koi formal policy nahi. ASM performance/work ke basis par decide karta hai. AI koi eligibility/date fabricate nahi karega.'
      }
    },

    /* =================================================================
     * 11. EXIT: RESIGNATION, NOTICE, FINAL SETTLEMENT
     * ================================================================= */
    exit: {
      status: 'confirmed',
      noticePeriod: {
        'Store Manager': 30,
        'Retail Coordinator': 30,
        'Other Permanent Retail Staff': 10,
        'Trainee Staff': 1
      },
      noticeUnit: 'days',
      shortNoticeRecovery: 'Agar employee notice period serve nahi karta to remaining notice days ki salary deduct hoti hai.',
      finalSettlement: [
        'Attendance verify hogi',
        'Last Working Date verify hogi',
        'Notice period / short notice deduction check hoga',
        'Outstanding dues/deductions calculate honge',
        'PF/CF: 1 year ya zyada service → employee + employer contribution; 1 year se kam → sirf employee contribution',
        'Annual leave encashment leaver ko NAHI milti'
      ],
      experienceLetter: 'Proper resignation par experience letter mil sakta hai. Employee HR me request submit karta hai. AI process batata hai, letter khud issue nahi karta.',
      pfcfSettlement: {
        gte1Year: 'Employee + Employer contribution',
        lt1Year: 'Employee contribution only'
      },
      legalNote: 'Notice period current company policy ke mutabiq hai. Real deployment se pehle legal/Punjab labour law ke against validate karna chahiye.'
    },

    /* =================================================================
     * 12. LEGACY / OLD POLICY (sirf pooche jane par)
     * ================================================================= */
    legacy: {
      status: 'legacy',
      source: 'Stylo Retail HR Policy Manual — Revised Nov 10, 2020 + old orientation references',
      useWhen: 'Sirf jab user specifically pooche "old policy kya thi" / "pehle kya tha" / "legacy policy". Default me ye kabhi nahi batayi jaati.',
      items: [
        { topic: 'CF contribution — other outlet staff', old: 'Rs. 600', current: 'Rs. 700' },
        { topic: 'CF contribution — Manager', old: 'Rs. 1,200', current: 'Rs. 1,200' },
        { topic: 'CF loan eligibility', old: '70% of employee contribution', current: '75% of employee contribution' },
        { topic: 'Advance salary', old: '30% of basic salary', current: '20% of basic salary' },
        { topic: 'Loan / CF eligibility service', old: '1 year', current: '6 months (prototype rule)' },
        { topic: 'Sister / daughter marriage (first)', old: '7 years service', current: '8 years service' },
        { topic: 'Sehri allowance', old: 'Rs. 200–250 references', current: 'Rs. 400' },
        { topic: 'Ramzan package', old: 'Rs. 4,200', current: 'Rs. 4,000' },
        { topic: 'Permanent staff notice period', old: '1 month', current: '10 days (other permanent retail staff)' },
        { topic: 'Trainee notice', old: 'various', current: '1 day' }
      ]
    },

    /* =================================================================
     * 13. DOCUMENT INTELLIGENCE
     * ================================================================= */
    documents: {
      supported: ['Salary sheet / salary slip', 'Attendance sheet', 'Leave record', 'Roster', 'HR letter'],
      flow: 'Read → Understand → Calculate → Policy se compare → Discrepancy identify → Reason explain → Next action suggest',
      formats: ['xlsx / csv (inline demo parser)', 'paste table text (inline demo)', 'PDF (future backend / not parsed in browser)']
    },

    /* =================================================================
     * 14. PENDING ITEMS (AI in par guess nahi karta)
     * ================================================================= */
    pending: [
      'Basic salary amounts — cluster × designation (master file)',
      'Commission % matrix — cluster × designation × Footwear/Non-Footwear (master file)',
      'Housing / Medical allowance exact values',
      'EOBI current rate',
      'Pakistan income tax slabs (current year)',
      'PESSI current rate + wage ceiling',
      'Early out policy',
      'Bonus specific rule',
      'Leave encashment: kya fiscal year end par sirf "eligible employees" (jo exit nahi kar rahe) ke liye — confirmation needed',
      'Family leave paid hai (confirm) — further conditions if any',
      'Marriage incentive: 1st vs 2nd sister/daughter marriage ki "previous benefit history" ka exact record source'
    ]
  };

  root.POLICY_DATA = POLICY_DATA;
  if (typeof module !== 'undefined' && module.exports) module.exports = POLICY_DATA;
})(typeof window !== 'undefined' ? window : globalThis);
