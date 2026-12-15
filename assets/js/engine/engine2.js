/* =====================================================================
 * Stylo Retail HR Assistant — ENGINE part 2
 * Data / Calculation handlers + route() + ask() dispatcher
 * Requires: engine.js (HREngineCore)
 * ===================================================================== */
(function (root) {
  'use strict';

  var core = root.HREngineCore;
  if (!core) throw new Error('engine.js must load before engine2.js');
  var H = core.handlers;
  var B = root.Respond.B;
  var V = root.Respond.V;
  var pick = core.pick;
  var src = core.src;
  var hrBlock = core.hrBlock;
  var fmtMoney = function (n) { return root.HRCalc.fmtMoney(n); };
  var R2 = function (n) { return root.HRCalc.round2(n); };
  var makeReply = core.makeReply;
  var needEmp = core.needEmp;
  var empMeta = core.empMeta;
  var deniedBlock = core.deniedBlock;
  var ambiguousBlock = core.ambiguousBlock;
  var manageOwnBlock = core.managerOwnBlock;
  var detectStoreMention = core.detectStoreMention;
  var profileOnlyBlock = core.profileOnlyBlock;
  var joiningMissingBlock = core.joiningMissingBlock;

  /* ================================================================== */
  /* POLICY-ONLY HANDLERS                                                */
  /* ================================================================== */

  H.policy_overview = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Ye Stylo Retail ki current HR policies ka overview hai (retail staff ke liye). Kisi bhi policy ka poora detail poochna ho to na likhein:',
        'Ye Stylo Retail ki current HR policies ka overview hai (retail staff ke liye). Kisi bhi policy ka poora detail poochna ho to na likhein:',
        'یہ اسٹائلو ریٹیل کی موجودہ HR پالیسیوں کا خلاصہ ہے (ریٹیل اسٹاف کے لیے)۔ کسی بھی پالیسی کی تفصیل جاننے کے لیے اس کا نام لکھیں:')),
      B.table(
        [pick(lang, 'Area', 'Area', 'شعبہ'), pick(lang, 'Short summary', 'Short summary', 'خلاصہ')],
        [
          [pick(lang, 'Leaves', 'Leaves', 'چھٹیاں'), pick(lang, '12 annual (1/month), 3 paid family leaves, 4 weekly offs/month (roster)', '12 annual (1/month), 3 paid family leaves, 4 weekly offs/month (roster)', '12 سالانہ (ماہانہ 1)، 3 بامعاوضہ فیملی چھٹیاں، 4 ویکلی آف (روسٹر)')],
          [pick(lang, 'Late coming', 'Late coming', 'لیٹ کم'), pick(lang, '120 min/month OR 4 occurrences → half-day gross + 5% commission', '120 min/month YA 4 occurrences → half-day gross + 5% commission', '120 منٹ/ماہ یا 4 بار → ہاف ڈے gross + 5% کمیشن')],
          [pick(lang, 'Absent', 'Absent', 'غیر حاضری'), pick(lang, 'Full-day salary (Gross÷30×days) + 5% commission', 'Full-day salary (Gross÷30×days) + 5% commission', 'پوری دن کی تنخواہ (Gross÷30×دن) + 5% کمیشن')],
          [pick(lang, 'Weekly off payment', 'Weekly off payment', 'ویکلی آف پیمنٹ'), pick(lang, '4/4 offs par duty + replacement off nahi liya → SM 1200, RC 1000, SAF/SANF 1000, GIC/SC 800 per off', '4/4 offs par duty + replacement off nahi liya → SM 1200, RC 1000, SAF/SANF 1000, GIC/SC 800 per off', '4/4 آف پر ڈیوٹی اور تبدیلی چھٹی نہ لی → SM 1200، RC 1000، SAF/SANF 1000، GIC/SC 800 فی آف')],
          [pick(lang, 'PF/CF & advance', 'PF/CF & advance', 'PF/CF اور ایڈوانس'), pick(lang, 'PF/CF 75% of contribution, 6 installments; advance 20% of basic; window 11–24, once in 6 months', 'PF/CF 75% of contribution, 6 installments; advance 20% of basic; window 11–24, once in 6 months', 'PF/CF 75%، 6 اقساط؛ ایڈوانس 20% بنیادی تنخواہ؛ ونڈو 11–24، 6 ماہ میں ایک بار')],
          [pick(lang, 'Marriage benefit', 'Marriage benefit', 'شادی مراعات'), pick(lang, 'Self: 3 yrs → 1 basic (Manager Rs 20,000) + 6 leaves; Sister/daughter 1st: 8 yrs, 2nd: 10 yrs → Rs 50,000 + 6 leaves', 'Self: 3 yrs → 1 basic (Manager Rs 20,000) + 6 leaves; Sister/daughter 1st: 8 yrs, 2nd: 10 yrs → Rs 50,000 + 6 leaves', 'خود: 3 سال → 1 بنیادی تنخواہ (مینیجر 20,000) + 6 چھٹیاں؛ بہن/بیٹی پہلی: 8 سال، دوسری: 10 سال → 50,000 + 6 چھٹیاں')],
          [pick(lang, 'Transfer', 'Transfer', 'ٹرانسفر'), pick(lang, 'ASM → RSM approval → HR; 17th verification, 20th system transfer; new store roster', 'ASM → RSM approval → HR; 17th verification, 20th system transfer; new store roster', 'ASM → RSM منظوری → HR؛ 17 تاریخ تصدیق، 20 تاریخ سسٹم ٹرانسفر')],
          [pick(lang, 'Exit', 'Exit', 'اختتام'), pick(lang, 'Notice: SM/RC 30 days, other permanent 10 days, trainee 1 day; F&F me leave encashment nahi', 'Notice: SM/RC 30 days, other permanent 10 days, trainee 1 day; F&F me leave encashment nahi', 'نوٹس: SM/RC 30 دن، دیگر مستقل 10 دن، ٹرینی 1 دن؛ F&F میں چھٹیوں کی رقم نہیں')]
        ])
    ];
    return makeReply(ctx, 'policy_overview', blocks, [src('Current policy master (based on user-confirmed rules)')], {
      quickActions: [
        { label: 'Leave policy', q: 'leave policy kya hai' },
        { label: 'Late coming', q: 'late coming policy kya hai' },
        { label: 'Absent policy', q: 'absent deduction policy kya hai' },
        { label: 'PF/CF', q: 'PF/CF loan ki eligibility kya hai' },
        { label: 'Benefits', q: 'benefits aur incentives kya hain' },
        { label: 'Notice period', q: 'notice period kitna hai' }
      ]
    });
  };

  H.leave_policy = function (ctx) {
    var lang = ctx.lang, P = POLICY_DATA.leave;
    var blocks = [
      B.p(pick(lang,
        'Stylo Retail ki current leave policy (retail staff) ye hai:',
        'Stylo Retail ki current leave policy (retail staff) ye hai:',
        'اسٹائلو ریٹیل کی موجودہ چھٹیوں کی پالیسی (ریٹیل اسٹاف) یہ ہے:')),
      B.table(
        [pick(lang, 'Leave type', 'Leave type', 'چھٹی کی قسم'), pick(lang, 'Entitlement', 'Entitlement', 'حق'), pick(lang, 'Details', 'Details', 'تفصیل')],
        [
          [pick(lang, 'Annual leave', 'Annual leave', 'سالانہ چھٹی'), '12 ' + pick(lang, 'per year', 'per year', 'فی سال'), pick(lang, '1 per month accrual. Carry forward nahi hoti. Fiscal year end (30 June) par unused leaves ki encashment (gross ÷ 30 × unused days).', '1 per month accrual. Carry forward nahi hoti. Fiscal year end (30 June) par unused leaves ki encashment (gross ÷ 30 × unused days).', 'ہر ماہ 1 چھٹی۔ اگلے سال منتقل نہیں ہوتی۔ مالی سال کے اختتام (30 جون) پر غیر استعمال شدہ چھٹیوں کی رقم۔')],
          [pick(lang, 'Family leave', 'Family leave', 'فیملی چھٹی'), '3 ' + pick(lang, 'paid', 'paid', 'بامعاوضہ'), pick(lang, 'Sirf baby birth ya blood relation mein death par.', 'Sirf baby birth ya blood relation mein death par.', 'صرف بچے کی پیدائش یا خونی رشتے میں کسی کی وفات پر۔')],
          [pick(lang, 'Weekly off', 'Weekly off', 'ویکلی آف'), '4 ' + pick(lang, 'per month', 'per month', 'فی ماہ'), pick(lang, 'Roster ke mutabiq (har store alag day). Off par duty + replacement off nahi → payment.', 'Roster ke mutabiq (har store alag day). Off par duty + replacement off nahi → payment.', 'روسٹر کے مطابق (ہر اسٹور کا دن الگ)۔ آف ڈے ڈیوٹی اور تبدیلی چھٹی نہ لی جائے تو پیمنٹ۔')],
          [pick(lang, 'Leaver', 'Leaver', 'استعفیٰ دینے والا'), '—', pick(lang, 'Resignation / F&F par annual leave encashment nahi milti.', 'Resignation / F&F par annual leave encashment nahi milti.', 'استعفیٰ / F&F پر سالانہ چھٹیوں کی رقم نہیں ملتی۔')]
        ]),
      B.note(pick(lang,
        'Fiscal year: 1 July – 30 June. Main leave apply/approve nahi karta — apply karna ho to HR process follow hota hai.',
        'Fiscal year: 1 July – 30 June. Main leave apply/approve nahi karta — apply karna ho to HR process follow hota hai.',
        'مالی سال: 1 جولائی – 30 جون۔ میں چھٹی اپلائی/منظور نہیں کرتا — اپلائی کے لیے HR عمل لازم ہے۔'))
    ];
    return makeReply(ctx, 'leave_policy', blocks, [src('Leave policy — current (user-confirmed)', 'confirmed')], {
      quickActions: [
        { label: 'Leave balance', q: 'Sana Yousaf ki leave balance batao' },
        { label: 'Encashment', q: 'leave encashment kaise calculate hoti hai' },
        { label: 'Family leave', q: 'family leave kab milti hai' },
        { label: 'Old policy', q: 'old leave policy kya thi' }
      ]
    });
  };

  H.leave_carry = function (ctx) {
    var blocks = [
      B.p(pick(ctx.lang,
        'Annual leaves carry forward NAHI hoti.',
        'Annual leaves carry forward NAHI hoti.',
        'سالانہ چھٹیاں اگلے سال منتقل نہیں ہوتیں۔')),
      B.p(pick(ctx.lang,
        'Unused annual leaves fiscal year ke end (30 June) par encash ho jati hain — unused days × (gross ÷ 30).',
        'Unused annual leaves fiscal year ke end (30 June) par encash ho jati hain — unused days × (gross ÷ 30).',
        'غیر استعمال شدہ سالانہ چھٹیاں مالی سال کے اختتام (30 جون) پر رقم میں تبدیل ہو جاتی ہیں — دن × (gross ÷ 30)۔')),
      B.note(pick(ctx.lang, 'Leaver ko F&F mein ye encashment nahi milti.', 'Leaver ko F&F mein ye encashment nahi milti.', 'استعفیٰ دینے والے کو F&F میں یہ رقم نہیں ملتی۔'))
    ];
    return makeReply(ctx, 'leave_carry', blocks, [src('Leave policy — current (user-confirmed)')]);
  };

  H.leave_family = function (ctx) {
    var blocks = [
      B.p(pick(ctx.lang,
        'Family leaves: 3 paid leaves per year. Ye sirf do situations me milti hain:',
        'Family leaves: 3 paid leaves per year. Ye sirf do situations me milti hain:',
        'فیملی چھٹیاں: سالانہ 3 بامعاوضہ چھٹیاں۔ صرف دو صورتوں میں:')),
      B.ul([
        pick(ctx.lang, 'Baby birth (bacha paida hona)', 'Baby birth (bacha paida hona)', 'بچے کی پیدائش'),
        pick(ctx.lang, 'Family member ki death — blood relation mein honi chahiye', 'Family member ki death — blood relation mein honi chahiye', 'خاندان میں کسی کی وفات — خونی رشتہ ہونا ضروری')
      ]),
      B.note(pick(ctx.lang, 'AI sirf eligibility batata hai; leave apply/approve nahi karta.', 'AI sirf eligibility batata hai; leave apply/approve nahi karta.', 'AI صرف اہلیت بتاتا ہے؛ چھٹی اپلائی/منظور نہیں کرتا۔'))
    ];
    return makeReply(ctx, 'leave_family', blocks, [src('Family leave policy — current (user-confirmed)')]);
  };

  H.late_policy = function (ctx) {
    var lang = ctx.lang, A = CONFIG.ATTENDANCE;
    var blocks = [
      B.p(pick(lang,
        'Late coming policy (retail staff):',
        'Late coming policy (retail staff):',
        'لیٹ آنے کی پالیسی (ریٹیل اسٹاف):')),
      B.kv([
        [pick(lang, 'Monthly late minutes allowed', 'Monthly late minutes allowed', 'ماہانہ لیٹ منٹس'), '120'],
        [pick(lang, 'Maximum late occurrences', 'Maximum late occurrences', 'زیادہ سے زیادہ لیٹ کی تعداد'), '4'],
        [pick(lang, 'Deduction trigger', 'Deduction trigger', 'کٹوتی کب'), pick(lang, '120 minutes cross hon YA 4 occurrences se zyada ho jayein (OR rule)', '120 minutes cross hon YA 4 occurrences se zyada ho jayein (OR rule)', '120 منٹ سے زیادہ یا 4 سے زیادہ بار')],
        [pick(lang, 'Deduction', 'Deduction', 'کٹوتی'), pick(lang, 'Half-day gross salary + 5% commission', 'Half-day gross salary + 5% commission', 'ہاف ڈے gross + 5% کمیشن')]
      ]),
      B.formula(pick(lang, 'Half-day deduction = Gross salary ÷ 30 ÷ 2', 'Half-day deduction = Gross salary ÷ 30 ÷ 2', 'ہاف ڈے کٹوتی = Gross ÷ 30 ÷ 2')),
      B.p(pick(lang,
        'Example: 5 late occurrences (chahe total minutes 120 se kam hon) tab bhi deduction trigger hogi.',
        'Example: 5 late occurrences (chahe total minutes 120 se kam hon) tab bhi deduction trigger hogi.',
        'مثال: 5 بار لیٹ (اگرچہ کل منٹس 120 سے کم ہوں) تب بھی کٹوتی ہوگی۔'))
    ];
    return makeReply(ctx, 'late_policy', blocks, [src('Attendance policy — late coming (user-confirmed)')]);
  };

  H.absent_policy = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Absent policy: 1 absent day par do cheezen deduct hoti hain:',
        'Absent policy: 1 absent day par do cheezen deduct hoti hain:',
        'غیر حاضری پالیسی: 1 دن غیر حاضری پر دو کٹوتیاں ہوتی ہیں:')),
      B.ol([
        pick(lang, 'Full-day salary deduction — Gross ÷ 30 × absent days', 'Full-day salary deduction — Gross ÷ 30 × absent days', 'پوری دن کی تنخواہ کٹوتی — Gross ÷ 30 × غیر حاضری دن'),
        pick(lang, '5% commission deduction (us period ki earned commission par)', '5% commission deduction (us period ki earned commission par)', '5% کمیشن کٹوتی (اُس مدت کے کمیشن پر)')
      ]),
      B.formula(pick(lang, 'Absent deduction = Gross salary ÷ 30 × absent days', 'Absent deduction = Gross salary ÷ 30 × absent days', 'غیر حاضری کٹوتی = Gross ÷ 30 × دن'))
    ];
    return makeReply(ctx, 'absent_policy', blocks, [src('Attendance policy — absent (user-confirmed)')]);
  };

  H.early_out = function (ctx) {
    return makeReply(ctx, 'early_out', [
      B.warn(pick(ctx.lang,
        'Early out (duty time se pehle jaana) ki policy abhi confirm nahi hui. Main is par guess nahi karunga.',
        'Early out (duty time se pehle jaana) ki policy abhi confirm nahi hui. Main is par guess nahi karunga.',
        'جلدی جانے (early out) کی پالیسی ابھی مصدقہ نہیں۔ میں اس پر اندازہ نہیں لگاؤں گا۔')),
      B.p(pick(ctx.lang,
        'Confirm karne ke liye ye baatein chahiye: monthly limit, deduction rule, aur late minutes ke sath adjustment hota hai ya alag rule hai. Jab tak HR confirm nahi karta, kindly apne HR representative se poochein.',
        'Confirm karne ke liye ye baatein chahiye: monthly limit, deduction rule, aur late minutes ke sath adjustment hota hai ya alag rule hai. Jab tak HR confirm nahi karta, kindly apne HR representative se poochein.',
        'تصدیق کے لیے درکار: ماہانہ حد، کٹوتی کا اصول، اور لیٹ منٹس کے ساتھ ایڈجسٹمنٹ۔ جب تک HR تصدیق نہ کرے، اپنے HR نمائندے سے پوچھیں۔'))
    ], [src('Early out policy', 'pending')]);
  };

  H.missing_punch = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Missing punch policy:',
        'Missing punch policy:',
        'پنچ مسنگ پالیسی:')),
      B.ul([
        pick(lang, 'Normal circumstances me missing punch par manual entry allowed NAHI hai.', 'Normal circumstances me missing punch par manual entry allowed NAHI hai.', 'عام حالات میں پنچ مسنگ پر مینوئل انٹری کی اجازت نہیں۔'),
        pick(lang, 'Exception 1: Naye hire ka employee code issuance late ho — us case me maximum 3 days manual entry allowed.', 'Exception 1: Naye hire ka employee code issuance late ho — us case me maximum 3 days manual entry allowed.', 'استثناء 1: نئے ملازم کا کوڈ دیر سے جاری ہو — زیادہ سے زیادہ 3 دن مینوئل انٹری۔'),
        pick(lang, 'Exception 2: Staff transfer ki situation.', 'Exception 2: Staff transfer ki situation.', 'استثناء 2: اسٹاف ٹرانسفر کی صورت۔')
      ])
    ];
    var emp = ctx.emp;
    if (emp) {
      var recs = root.HRStore.attendanceFor(emp.code, ctx.period);
      var mp = recs.filter(function (r) { return r.s === 'MP'; });
      if (mp.length) {
        blocks.push(B.warn(pick(lang,
          emp.name + ' ke ' + root.HRCalc.periodLabel(ctx.period) + ' record me ' + mp.length + ' missing punch hai: ' + mp.map(function (r) { return root.HRCalc.fmtDate(r.d); }).join(', ') + '.',
          emp.name + ' ke ' + root.HRCalc.periodLabel(ctx.period) + ' record me ' + mp.length + ' missing punch hai: ' + mp.map(function (r) { return root.HRCalc.fmtDate(r.d); }).join(', ') + '.',
          emp.name + ' کے ' + root.HRCalc.periodLabel(ctx.period) + ' ریکارڈ میں ' + mp.length + ' پنچ مسنگ ہے: ' + mp.map(function (r) { return root.HRCalc.fmtDate(r.d); }).join('، ') + '۔')));
      } else {
        blocks.push(B.ok(pick(lang, emp.name + ' ke ' + root.HRCalc.periodLabel(ctx.period) + ' record me koi missing punch nahi.', emp.name + ' ke ' + root.HRCalc.periodLabel(ctx.period) + ' record me koi missing punch nahi.', emp.name + ' کے ' + root.HRCalc.periodLabel(ctx.period) + ' ریکارڈ میں کوئی پنچ مسنگ نہیں۔')));
      }
    }
    blocks.push(hrBlock(lang, pick(lang,
      'Manual entry normal case me allowed nahi — missing punch adjust karwana ho to HR se baat karein.',
      'Manual entry normal case me allowed nahi — missing punch adjust karwana ho to HR se baat karein.',
      'عام صورت میں مینوئل انٹری نہیں — پنچ مسنگ درست کرانے کے لیے HR سے رابطہ کریں۔')));
    return makeReply(ctx, 'missing_punch', blocks, [src('Attendance policy — missing punch (user-confirmed)')]);
  };

  H.weeklyoff_policy = function (ctx) {
    var lang = ctx.lang;
    var rows = ['Store Manager', 'Retail Coordinator', 'Sales Associate – Footwear', 'Sales Associate – Non-Footwear', 'Gallery In-Charge', 'Stock Controller'].map(function (d) {
      return [d, fmtMoney(CONFIG.WEEKLY_OFF_PAY[d])];
    });
    var blocks = [
      B.p(pick(lang,
        'Weekly off policy (current):',
        'Weekly off policy (current):',
        'ویکلی آف پالیسی (موجودہ):')),
      B.ul([
        pick(lang, 'Har retail employee ko mahine me 4 weekly offs milte hain (roster ke mutabiq).', 'Har retail employee ko mahine me 4 weekly offs milte hain (roster ke mutabiq).', 'ہر ریٹیل ملازم کو ماہانہ 4 ویکلی آفس ملتے ہیں (روسٹر کے مطابق)۔'),
        pick(lang, 'Off day har store ka different hota hai (kisi ka Friday, kisi ka Monday).', 'Off day har store ka different hota hai (kisi ka Friday, kisi ka Monday).', 'آف ڈے ہر اسٹور کا الگ ہوتا ہے (کسی کا جمعہ، کسی کا پیر)۔'),
        pick(lang, 'Payment tab milti hai jab employee ne 4/4 weekly offs par kaam kiya ho AUR replacement off avail nahi liya ho.', 'Payment tab milti hai jab employee ne 4/4 weekly offs par kaam kiya ho AUR replacement off avail nahi liya ho.', 'پیمنٹ تب ملتی ہے جب ملازم نے 4/4 آف ڈے پر کام کیا ہو اور تبدیلی چھٹی نہ لی ہو۔'),
        pick(lang, 'Agar replacement off avail kar liya to us off ke against payment nahi milti.', 'Agar replacement off avail kar liya to us off ke against payment nahi milti.', 'اگر تبدیلی چھٹی لے لی تو اُس آف کے لیے پیمنٹ نہیں ملتی۔')
      ]),
      B.table([pick(lang, 'Designation', 'Designation', 'عہدہ'), pick(lang, 'Payment per off day', 'Payment per off day', 'فی آف پیمنٹ')], rows),
      B.note(pick(lang,
        'Weekly off attendance se count hote hain: 4 off days aa rahe hain → off availed; nahi aa rahe → eligible. Roster galat ho to HR se correction karwaein — AI roster khud change nahi karta.',
        'Weekly off attendance se count hote hain: 4 off days aa rahe hain → off availed; nahi aa rahe → eligible. Roster galat ho to HR se correction karwaein — AI roster khud change nahi karta.',
        'ویکلی آف حاضری سے گنے جاتے ہیں: 4 آف ڈے آ رہے ہیں → چھٹی لی گئی؛ نہیں آ رہے → اہل۔ روسٹر غلط ہو تو HR سے درست کرائیں۔'))
    ];
    return makeReply(ctx, 'weeklyoff_policy', blocks, [src('Weekly off policy — current (user-confirmed)')]);
  };

  H.roster = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var r = (DUMMY_DATA.roster[ctx.period] || {})[emp.code];
    if (!r) return makeReply(ctx, 'roster', [B.warn(pick(lang, 'Roster record nahi mila.', 'Roster record nahi mila.', 'روسٹر ریکارڈ نہیں ملا۔'))], []);
    var blocks = [
      B.h(pick(lang, 'Roster — ' + emp.name, 'Roster — ' + emp.name, 'روسٹر — ' + emp.name)),
      B.kv([
        [pick(lang, 'Store', 'Store', 'اسٹور'), root.HRStore.storeName(root.HRStore.assignmentFor(emp.code, ctx.period).storeCode)],
        [pick(lang, 'Shift', 'Shift', 'شفٹ'), r.shift],
        [pick(lang, 'Weekly off day', 'Weekly off day', 'ویکلی آف ڈے'), r.offDay],
        [pick(lang, 'Off dates', 'Off dates', 'آف تاریخیں'), r.offDates.map(function (d) { return root.HRCalc.fmtDateShort(d); }).join(' | ')],
        [pick(lang, 'Off-day pay rate', 'Off-day pay rate', 'آف ڈے ریٹ'), fmtMoney(r.weekOffPayRate)]
      ]),
      B.note(pick(lang,
        'Roster galat ho to kindly apne HR representative se contact karein — AI roster change nahi karta.',
        'Roster galat ho to kindly apne HR representative se contact karein — AI roster change nahi karta.',
        'روسٹر غلط ہو تو HR نمائندے سے رابطہ کریں — AI روسٹر تبدیل نہیں کرتا۔'))
    ];
    return makeReply(ctx, 'roster', blocks, [src('Roster (demo data) + Weekly off policy', 'confirmed')]);
  };

  H.benefits = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Benefits, allowances aur incentives (current):',
        'Benefits, allowances aur incentives (current):',
        'مراعات، الاؤنسز اور انعامات (موجودہ):')),
      B.table([pick(lang, 'Benefit', 'Benefit', 'مراعات'), pick(lang, 'Detail', 'Detail', 'تفصیل')], [
        ['Commission', pick(lang, 'Cluster + designation + category (Footwear/Non-Footwear) + store sales. Percentages pending master file.', 'Cluster + designation + category (Footwear/Non-Footwear) + store sales. Percentages pending master file.', 'کلسٹر + عہدہ + کیٹیگری + اسٹور سیلز۔ فیصد ماسٹر فائل کے بعد۔')],
        ['Ramzan Bonus', 'Rs. 4,000 ' + pick(lang, 'fixed', 'fixed', 'مقررہ')],
        ['Sehri Bonus', 'Rs. 400'],
        ['Iftari Bonus', 'Rs. 400'],
        [pick(lang, 'Off-day allowance', 'Off-day allowance', 'آف ڈے الاؤنس'), pick(lang, 'SM 1200 / RC 1000 / SAF-SANF 1000 / GIC-SC 800 per off day', 'SM 1200 / RC 1000 / SAF-SANF 1000 / GIC-SC 800 per off day', 'SM 1200 / RC 1000 / SAF-SANF 1000 / GIC-SC 800 فی آف ڈے')],
        ['Marriage', pick(lang, 'Self: 3 years → 1 basic (Manager Rs 20,000) + 6 paid leaves; Sister/daughter: 1st 8 yrs, 2nd 10 yrs → Rs 50,000 + 6 leaves', 'Self: 3 years → 1 basic (Manager Rs 20,000) + 6 paid leaves; Sister/daughter: 1st 8 yrs, 2nd 10 yrs → Rs 50,000 + 6 leaves', 'خود: 3 سال → 1 بنیادی تنخواہ (مینیجر 20,000) + 6 چھٹیاں؛ بہن/بیٹی: پہلی 8 سال، دوسری 10 سال → 50,000 + 6 چھٹیاں')],
        ['Medical', pick(lang, 'SAF/SANF/GIC/SC → PESSI; RC & Store Manager → Jubilee Health Card (hospitalization, maternity)', 'SAF/SANF/GIC/SC → PESSI; RC & Store Manager → Jubilee Health Card (hospitalization, maternity)', 'SAF/SANF/GIC/SC → PESSI؛ RC اور مینیجر → جوبلی ہیلتھ کارڈ (ہسپتالائزیشن، زچگی)')]
      ]),
      B.note(pick(lang, 'Bonus ki specific rule/amount aur commission percentages pending hain — AI in par guess nahi karta.', 'Bonus ki specific rule/amount aur commission percentages pending hain — AI in par guess nahi karta.', 'بونس کی مخصوص تفصیل اور کمیشن فیصد زیر التوا ہیں — AI اندازہ نہیں لگاتا۔'))
    ];
    return makeReply(ctx, 'benefits', blocks, [src('Benefits — current (user-confirmed)')]);
  };

  H.medical = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.h(pick(lang, 'Medical benefits (current)', 'Medical benefits (current)', 'طبی مراعات (موجودہ)')),
      B.table([pick(lang, 'Designation', 'Designation', 'عہدہ'), pick(lang, 'Benefit', 'Benefit', 'مراعات'), pick(lang, 'Coverage', 'Coverage', 'کوریج')], [
        ['Sales Associate – Footwear', 'PESSI', pick(lang, 'Punjab rules ke mutabiq employee + employer contribution', 'Punjab rules ke mutabiq employee + employer contribution', 'پنجاب قواعد کے مطابق ملازم + آجر کی شراکت')],
        ['Sales Associate – Non-Footwear', 'PESSI', '—'],
        ['Gallery In-Charge', 'PESSI', '—'],
        ['Stock Controller', 'PESSI', '—'],
        ['Retail Coordinator', 'Jubilee Health Card', pick(lang, 'Hospitalization + Maternity (card limits ke andar)', 'Hospitalization + Maternity (card limits ke andar)', 'ہسپتالائزیشن + زچگی (کارڈ کی حد کے اندر)')],
        ['Store Manager', 'Jubilee Health Card', pick(lang, 'Hospitalization + Maternity (card limits ke andar)', 'Hospitalization + Maternity (card limits ke andar)', 'ہسپتالائزیشن + زچگی (کارڈ کی حد کے اندر)')]
      ]),
      B.note(pick(lang, 'PESSI ka current rate/wage ceiling statutory hai — final deployment se pehle current notification verify hogi.', 'PESSI ka current rate/wage ceiling statutory hai — final deployment se pehle current notification verify hogi.', 'PESSI کا موجودہ ریٹ/سقف قانونی ہے — حتمی تعیناتی سے پہلے تصدیق ہوگی۔'))
    ];
    return makeReply(ctx, 'medical', blocks, [src('Medical benefits — current (user-confirmed)'), src('PESSI rate', 'statutory')]);
  };

  H.hiring = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.h(pick(lang, 'Hiring & onboarding (current)', 'Hiring & onboarding (current)', 'ہائرنگ اور آن بورڈنگ (موجودہ)')),
      B.kv([
        [pick(lang, 'Hiring window', 'Hiring window', 'ہائرنگ ونڈو'), pick(lang, 'Har month 1st se 20th tak. 20th ke baad hiring closed.', 'Har month 1st se 20th tak. 20th ke baad hiring closed.', 'ہر ماہ 1 سے 20 تاریخ تک۔ 20 کے بعد ہائرنگ بند۔')],
        [pick(lang, 'Trial', 'Trial', 'ٹرائل'), pick(lang, 'Store Manager 2 din unpaid trial rakhta hai.', 'Store Manager 2 din unpaid trial rakhta hai.', 'اسٹور مینیجر 2 دن بغیر تنخواہ ٹرائل رکھتا ہے۔')],
        [pick(lang, 'HR interview', 'HR interview', 'HR انٹرویو'), pick(lang, 'Trial ke baad confirm hone par HR interview mandatory.', 'Trial ke baad confirm hone par HR interview mandatory.', 'ٹرائل کے بعد تصدیق پر HR انٹرویو لازمی۔')],
        [pick(lang, 'Data to HR', 'Data to HR', 'HR کو ڈیٹا'), pick(lang, 'Manager PDF documents + Excel written data email karta hai.', 'Manager PDF documents + Excel written data email karta hai.', 'مینیجر PDF دستاویزات اور ایکسل ڈیٹا ای میل کرتا ہے۔')],
        [pick(lang, 'Code issuance', 'Code issuance', 'کوڈ اجرا'), pick(lang, 'HR verify karke employee code issue karta hai, manager ko email karta hai aur machine par enroll karta hai.', 'HR verify karke employee code issue karta hai, manager ko email karta hai aur machine par enroll karta hai.', 'HR تصدیق کر کے کوڈ جاری کرتا ہے، مینیجر کو ای میل اور مشین پر انرول کرتا ہے۔')],
        [pick(lang, 'Manual entry (new hire)', 'Manual entry (new hire)', 'نئے ملازم مینوئل انٹری'), pick(lang, 'Code issuance late hone par maximum 3 days manual entry allowed.', 'Code issuance late hone par maximum 3 days manual entry allowed.', 'کوڈ دیر سے جاری ہونے پر زیادہ سے زیادہ 3 دن مینوئل انٹری۔')]
      ]),
      B.p(pick(lang, 'Minimum criteria (Stock Controller / SAF / SANF):', 'Minimum criteria (Stock Controller / SAF / SANF):', 'کم از کم معیار (اسٹاک کنٹرولر / SAF / SANF):')),
      B.ul([
        pick(lang, 'Minimum Matriculation', 'Minimum Matriculation', 'کم از کم میٹرک'),
        pick(lang, 'Professional appearance aur grooming — neat hair, neat nails, clean clothes', 'Professional appearance aur grooming — neat hair, neat nails, clean clothes', 'پیشہ ورانہ ظاہری شکل — صاف بال، ناخن، صاف کپڑے'),
        pick(lang, 'Professional communication', 'Professional communication', 'پیشہ ورانہ گفتگو'),
        pick(lang, 'Experience mandatory nahi — qualities hon to acceptable', 'Experience mandatory nahi — qualities hon to acceptable', 'تجربہ لازمی نہیں — خوبیاں ہوں تو قابل قبول')
      ])
    ];
    return makeReply(ctx, 'hiring', blocks, [src('Hiring policy — current (user-confirmed)')]);
  };

  H.promotion = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Promotion aur salary increment ka koi formal policy nahi hai.',
        'Promotion aur salary increment ka koi formal policy nahi hai.',
        'ترقی اور تنخواہ میں اضافے کی کوئی باقاعدہ پالیسی نہیں۔')),
      B.ul([
        pick(lang, 'Promotion: ASM employee ki performance/work ke basis par decide karta hai.', 'Promotion: ASM employee ki performance/work ke basis par decide karta hai.', 'ترقی: ASM ملازم کی کارکردگی کی بنیاد پر فیصلہ کرتا ہے۔'),
        pick(lang, 'Standard annual increment nahi hota.', 'Standard annual increment nahi hota.', 'سالانہ معیاری انکریمنٹ نہیں ہوتا۔'),
        pick(lang, 'Different clusters hain — Bronze, Silver, Gold, Diamond, Platinum — har cluster ki basic salary different hai.', 'Different clusters hain — Bronze, Silver, Gold, Diamond, Platinum — har cluster ki basic salary different hai.', 'مختلف کلسٹر ہیں — برونز، سلور، گولڈ، ڈائمنڈ، پلاٹینم — ہر کلسٹر کی بنیادی تنخواہ مختلف ہے۔')
      ]),
      B.note(pick(lang,
        'Main koi promotion ki eligibility/date fabricate nahi karunga — ye management/ASM ka decision hota hai.',
        'Main koi promotion ki eligibility/date fabricate nahi karunga — ye management/ASM ka decision hota hai.',
        'میں ترقی کی کوئی تاریخ یا اہلیت خود نہیں بناؤں گا — یہ مینجمنٹ/ASM کا فیصلہ ہے۔'))
    ];
    return makeReply(ctx, 'promotion', blocks, [src('Promotion & salary structure — current (user-confirmed)')]);
  };

  H.transfer_policy = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.h(pick(lang, 'Transfer process (current)', 'Transfer process (current)', 'ٹرانسفر عمل (موجودہ)')),
      B.ol([
        pick(lang, 'ASM transfer bhejta hai.', 'ASM transfer bhejta hai.', 'ASM ٹرانسفر بھیجتا ہے۔'),
        pick(lang, 'RSM approval ke liye forward karta hai.', 'RSM approval ke liye forward karta hai.', 'RSM منظوری کے لیے آگے بھیجتا ہے۔'),
        pick(lang, 'Approve hone ke baad transfers HR ke paas 1st of month aate hain.', 'Approve hone ke baad transfers HR ke paas 1st of month aate hain.', 'منظوری کے بعد ٹرانسفرز مہینے کی 1 تاریخ کو HR کو ملتے ہیں۔'),
        pick(lang, '17th tak staff verification — ASM ne jo bheja wo valid hai ya nahi, koi leaver to nahi.', '17th tak staff verification — ASM ne jo bheja wo valid hai ya nahi, koi leaver to nahi.', '17 تاریخ تک اسٹاف تصدیق — ٹرانسفر درست ہے اور کوئی لیور نہیں۔'),
        pick(lang, '20th ko system me transfer processing hoti hai.', '20th ko system me transfer processing hoti hai.', '20 تاریخ کو سسٹم میں ٹرانسفر پروسیسنگ ہوتی ہے۔'),
        pick(lang, 'Transfer ke baad: new store ka roster apply hota hai aur HR Basirat App se thumb/attendance transfer karta hai.', 'Transfer ke baad: new store ka roster apply hota hai aur HR Basirat App se thumb/attendance transfer karta hai.', 'ٹرانسفر کے بعد: نئے اسٹور کا روسٹر لاگو ہوتا ہے اور HR بصیرت ایپ سے تھمب/حاضری منتقل کرتا ہے۔')
      ])
    ];
    blocks.push(B.note(pick(lang,
      'AI transfer approve/change nahi karta. Transfer status/correction ke liye HR representative se contact karein.',
      'AI transfer approve/change nahi karta. Transfer status/correction ke liye HR representative se contact karein.',
      'AI ٹرانسفر منظور یا تبدیل نہیں کرتا۔ ٹرانسفر کی حالت/درستی کے لیے HR نمائندے سے رابطہ کریں۔')));
    return makeReply(ctx, 'transfer_policy', blocks, [src('Transfer process — current (user-confirmed)')]);
  };

  H.resignation = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.h(pick(lang, 'Resignation / exit policy (current)', 'Resignation / exit policy (current)', 'استعفیٰ / اختتام پالیسی (موجودہ)')),
      B.table([pick(lang, 'Category', 'Category', 'زمرہ'), pick(lang, 'Notice period', 'Notice period', 'نوٹس مدت')], [
        ['Store Manager', '30 ' + pick(lang, 'days', 'days', 'دن')],
        ['Retail Coordinator', '30 ' + pick(lang, 'days', 'days', 'دن')],
        [pick(lang, 'Other permanent retail staff', 'Other permanent retail staff', 'دیگر مستقل ریٹیل اسٹاف'), '10 ' + pick(lang, 'days', 'days', 'دن')],
        [pick(lang, 'Trainee staff', 'Trainee staff', 'ٹرینی اسٹاف'), '1 ' + pick(lang, 'day', 'day', 'دن')]
      ]),
      B.p(pick(lang,
        'Agar notice period serve nahi karta to remaining notice days ki salary deduct hoti hai (Gross ÷ 30 × short days).',
        'Agar notice period serve nahi karta to remaining notice days ki salary deduct hoti hai (Gross ÷ 30 × short days).',
        'اگر نوٹس مدت پوری نہ کی جائے تو باقی دنوں کی تنخواہ کٹوتی ہوتی ہے (Gross ÷ 30 × دن)۔')),
      B.note(pick(lang,
        'Final settlement (F&F) ke liye "final settlement" poochein. Notice period current company policy hai — deployment se pehle legal review zaroori hai.',
        'Final settlement (F&F) ke liye "final settlement" poochein. Notice period current company policy hai — deployment se pehle legal review zaroori hai.',
        'F&F کے لیے "final settlement" پوچھیں۔ نوٹس مدت موجودہ کمپنی پالیسی ہے — تعیناتی سے پہلے قانونی جائزہ ضروری۔'))
    ];
    return makeReply(ctx, 'resignation', blocks, [src('Exit policy — current (user-confirmed)')]);
  };

  H.final_settlement = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.h(pick(lang, 'Final Settlement (F&F)', 'Final Settlement (F&F)', 'فائنل سیٹلمنٹ (F&F)')),
      B.p(pick(lang, 'F&F me system/HR ye cheezen check karta hai:', 'F&F me system/HR ye cheezen check karta hai:', 'F&F میں یہ چیزیں دیکھی جاتی ہیں:')),
      B.ul([
        pick(lang, 'Attendance verification', 'Attendance verification', 'حاضری کی تصدیق'),
        pick(lang, 'Last Working Date verify hoti hai', 'Last Working Date verify hoti hai', 'آخری ورکنگ ڈیٹ کی تصدیق'),
        pick(lang, 'Notice period / short notice deduction', 'Notice period / short notice deduction', 'نوٹس مدت / مختصر نوٹس کٹوتی'),
        pick(lang, 'Outstanding dues aur deductions', 'Outstanding dues aur deductions', 'واجب الادا رقوم اور کٹوتیاں'),
        pick(lang, 'PF/CF: 1 saal ya zyada service → employee + employer contribution; 1 saal se kam → sirf employee contribution', 'PF/CF: 1 saal ya zyada service → employee + employer contribution; 1 saal se kam → sirf employee contribution', 'PF/CF: 1 سال یا زیادہ → ملازم + آجر؛ 1 سال سے کم → صرف ملازم کا حصہ')
      ]),
      B.warn(pick(lang,
        'Annual leave encashment leaver ko NAHI milti.',
        'Annual leave encashment leaver ko NAHI milti.',
        'سالانہ چھٹیوں کی رقم استعفیٰ دینے والے کو نہیں ملتی۔')),
      B.p(pick(lang,
        'Experience letter: proper resignation aur exit process complete hone par milta hai; employee HR ko request submit karta hai.',
        'Experience letter: proper resignation aur exit process complete hone par milta hai; employee HR ko request submit karta hai.',
        'تجربہ سرٹیفکیٹ: درست استعفیٰ اور مکمل عمل کے بعد؛ ملازم HR کو درخواست دیتا ہے۔'))
    ];
    return makeReply(ctx, 'final_settlement', blocks, [src('Exit / F&F policy — current (user-confirmed)')]);
  };

  H.documents = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Retail staff ko company ki taraf se sirf ye letters milte hain:',
        'Retail staff ko company ki taraf se sirf ye letters milte hain:',
        'ریٹیل اسٹاف کو کمپنی کی طرف سے صرف یہ لیٹرز ملتے ہیں:')),
      B.ul(['Experience Letter', 'Service Letter']),
      B.p(pick(lang,
        'Process: employee HR ko request submit karta hai. Proper resignation aur exit process complete hona zaroori hai (experience letter ke liye).',
        'Process: employee HR ko request submit karta hai. Proper resignation aur exit process complete hona zaroori hai (experience letter ke liye).',
        'عمل: ملازم HR کو درخواست دیتا ہے۔ درست استعفیٰ اور مکمل ایگزٹ عمل ضروری ہے۔')),
      B.note(pick(lang,
        'Main letter khud issue nahi karta — request HR ko karni hogi.',
        'Main letter khud issue nahi karta — request HR ko karni hogi.',
        'میں لیٹر خود جاری نہیں کرتا — درخواست HR کو دینی ہوگی۔'))
    ];
    return makeReply(ctx, 'documents', blocks, [src('Documents policy — current (user-confirmed)')]);
  };

  H.old_policy = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.warn(pick(lang,
        'Ye LEGACY / OLD policy hai (Nov 2020 Policy Manual ke mutabiq). Default me main sirf current policy batata hoon — ye sirf aapke poochne par bata raha hoon.',
        'Ye LEGACY / OLD policy hai (Nov 2020 Policy Manual ke mutabiq). Default me main sirf current policy batata hoon — ye sirf aapke poochne par bata raha hoon.',
        'یہ پرانی پالیسی ہے (نومبر 2020 مینوئل کے مطابق)۔ عام طور پر میں صرف موجودہ پالیسی بتاتا ہوں — یہ صرف آپ کے پوچھنے پر بتا رہا ہوں۔')),
      B.table([pick(lang, 'Topic', 'Topic', 'موضوع'), pick(lang, 'Old (2020 manual)', 'Old (2020 manual)', 'پرانی'), pick(lang, 'Current', 'Current', 'موجودہ')],
        POLICY_DATA.legacy.items.map(function (i) { return [i.topic, i.old, i.current]; }))
    ];
    return makeReply(ctx, 'old_policy', blocks, [src('Nov-2020 Policy Manual (LEGACY)', 'legacy'), src('Current policy master', 'confirmed')]);
  };

  H.pending_list = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Ye items abhi confirm/pending hain — AI in par guess nahi karta aur HR se confirm karne ko kehta hai:',
        'Ye items abhi confirm/pending hain — AI in par guess nahi karta aur HR se confirm karne ko kehta hai:',
        'یہ امور ابھی زیر التوا ہیں — AI اندازہ نہیں لگاتا اور HR سے تصدیق کا کہتا ہے:')),
      B.ul(POLICY_DATA.pending),
      B.note(pick(lang,
        'Salary/commission ki exact values master file aane par config.js me update hongi — poora engine same rahega.',
        'Salary/commission ki exact values master file aane par config.js me update hongi — poora engine same rahega.',
        'تنخواہ/کمیشن کی درست اقدار ماسٹر فائل آنے پر config.js میں اپ ڈیٹ ہوں گی — انجن وہی رہے گا۔'))
    ];
    return makeReply(ctx, 'pending_list', blocks, [src('Pending items list')]);
  };

  H.access_explain = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Access rule: Manager sirf apne assigned store(s) ke employees ka data dekh sakta hai. Doosre store/manager ke employees ka data nahi.',
        'Access rule: Manager sirf apne assigned store(s) ke employees ka data dekh sakta hai. Doosre store/manager ke employees ka data nahi.',
        'رسائی اصول: مینیجر صرف اپنے مقرر کردہ اسٹور کے ملازمین کا ڈیٹا دیکھ سکتا ہے۔ دوسرے اسٹور کے ملازمین کا نہیں۔')),
      B.ul([
        pick(lang, 'Current access aur historical access alag hoti hain — purane period ka data tabhi jab us waqt manager us store par assigned tha.', 'Current access aur historical access alag hoti hain — purane period ka data tabhi jab us waqt manager us store par assigned tha.', 'موجودہ اور تاریخی رسائی الگ ہے — پرانے دور کا ڈیٹا تب ہی جب اُس وقت مینیجر اُس اسٹور پر تھا۔'),
        pick(lang, 'HR/Admin ka access broader hota hai.', 'HR/Admin ka access broader hota hai.', 'HR/ایڈمن کی رسائی وسیع تر ہے۔'),
        pick(lang, 'Manager transfer hone par assignment history update hoti hai — Manager ID same rehti hai.', 'Manager transfer hone par assignment history update hoti hai — Manager ID same rehti hai.', 'مینیجر ٹرانسفر پر اسائنمنٹ تاریخ اپ ڈیٹ ہوتی ہے — آئی ڈی وہی رہتی ہے۔')
      ])
    ];
    return makeReply(ctx, 'access_explain', blocks, [src('Access model — ACC-01..ACC-07', 'confirmed')]);
  };

  /* ================================================================== */
  /* EMPLOYEE-SPECIFIC HANDLERS                                          */
  /* ================================================================== */

  H.employee_profile = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var a = root.HRStore.employeeWithAssignment(emp, ctx.period);
    var svc = emp.joiningDate ? root.HRCalc.serviceText(emp.joiningDate) : null;
    var joinTxt = emp.joiningDate
      ? (root.HRCalc.fmtDate(emp.joiningDate) + ' (' + svc.years + 'y ' + svc.remMonths + 'm ' + pick(lang, 'service', 'service', 'سروس') + ')')
      : pick(lang, 'Master me missing — HR se confirm karein', 'Master me missing — HR se confirm karein', 'ماسٹر میں نہیں — HR سے تصدیق کریں');
    var blocks = [
      B.h(pick(lang, 'Employee profile — ' + emp.name, 'Employee profile — ' + emp.name, 'ملازم پروفائل — ' + emp.name)),
      B.kv([
        [V[lang].name, emp.name + ' — ' + emp.code],
        [pick(lang, 'Designation', 'Designation', 'عہدہ'), emp.designation + (emp.grade ? ' (' + emp.grade + ')' : '')],
        [pick(lang, 'Employee type', 'Employee type', 'ملازم قسم'), emp.employeeType],
        [V[lang].store, a.activeStoreName + ' (' + a.activeStoreCode + ')'],
        [V[lang].cluster, emp.cluster],
        [pick(lang, 'Department', 'Department', 'ڈیپارٹمنٹ'), emp.department || '—'],
        [pick(lang, 'Joining date', 'Joining date', 'تاریخِ شمولیت'), joinTxt],
        [pick(lang, 'Status', 'Status', 'حالت'), emp.status]
      ])
    ];
    if (emp.masterOnly) {
      blocks.push(B.note(pick(lang,
        'Ye profile Employee Master (real data file) se hai. Is prototype me attendance / payroll / leave records sirf demo team (M001–M006) ke liye load hain — ' + emp.name + ' ka record load karte waqt HR se verify karein.',
        'Ye profile Employee Master (real data file) se hai. Is prototype me attendance / payroll / leave records sirf demo team (M001–M006) ke liye load hain.',
        'یہ پروفائل ایمپلائی ماسٹر (ریئل ڈیٹا فائل) سے ہے۔ اس پروٹوٹائپ میں حاضری / پے رول / چھٹیوں کے ریکارڈ صرف ڈیمو ٹیم کے لیے لوڈ ہیں۔')));
    }
    return makeReply(ctx, 'employee_profile', blocks, [src(emp.masterOnly ? 'Employee Master (OCR-extracted file)' : 'Employee master (demo data)', 'confirmed')]);
  };

  H.team_list = function (ctx) {
    var lang = ctx.lang;
    var list = ctx.list || [];
    if (ctx.denied) return deniedBlock(ctx, ctx.denied);
    var rows = list.map(function (e) {
      var a = root.HRStore.assignmentFor(e.code, ctx.period);
      return [e.name, e.code, e.designation, root.HRStore.storeName(a ? a.storeCode : e.storeCode), e.cluster];
    });
    var CAP = 120;
    var truncated = list.length > CAP;
    var shown = truncated ? rows.slice(0, CAP) : rows;
    var blocks = [
      B.p(pick(lang,
        'Aapki team (authorized employees) — ' + root.HRCalc.periodLabel(ctx.period) + ': ' + list.length + ' employees',
        'Aapki team (authorized employees) — ' + root.HRCalc.periodLabel(ctx.period) + ': ' + list.length + ' employees',
        'آپ کی ٹیم (مجاز ملازمین) — ' + root.HRCalc.periodLabel(ctx.period) + ': ' + list.length + ' ملازمین')),
      B.table([pick(lang, 'Name', 'Name', 'نام'), 'Code', 'Designation', 'Store', 'Cluster'], shown)
    ];
    if (truncated) {
      blocks.push(B.note(pick(lang,
        'Table me pehle ' + CAP + ' employees dikhaye gaye hain (total ' + list.length + '). Kisi specific employee ka naam/code likh kar poochein.',
        'Table me pehle ' + CAP + ' employees dikhaye gaye hain (total ' + list.length + '). Kisi specific employee ka naam/code likh kar poochein.',
        'ٹیبل میں پہلے ' + CAP + ' ملازمین دکھائے گئے ہیں (کل ' + list.length + ')۔ کسی ملازم کا نام یا کوڈ لکھ کر پوچھیں۔')));
    }
    return makeReply(ctx, 'team_list', blocks, [src('Manager assignment (current) + Employee Master', 'confirmed')]);
  };

  H.employee_assignments = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var per = ['2026-11', '2026-12'].map(function (pk) {
      var a = root.HRStore.assignmentFor(emp.code, pk);
      return [pk, a ? a.storeCode : '—', a ? a.managerCode : '—'];
    });
    var blocks = [
      B.p(pick(lang, 'Assignment history (demo):', 'Assignment history (demo):', 'اسائنمنٹ تاریخ (ڈیمو):')),
      B.table([pick(lang, 'Period', 'Period', 'مدت'), 'Store', 'Manager'], per)
    ];
    return makeReply(ctx, 'employee_profile', blocks, [src('Employee assignment history')]);
  };

  /* ---------------- team rankings / listings ---------------- */

  H.team_rank_salary = function (ctx) {
    var lang = ctx.lang;
    var list = ctx.list || [];
    if (ctx.denied) return deniedBlock(ctx, ctx.denied);
    var rows = [];
    list.forEach(function (e) {
      var pay = root.HRStore.payrollFor(e.code, ctx.period);
      if (!pay) return;
      rows.push({ e: e, net: pay.netSalary, gross: pay.gross, ded: pay.totalDeductions, pay: pay });
    });
    if (!rows.length) {
      return makeReply(ctx, 'team_rank_salary', [B.warn(pick(lang,
        root.HRCalc.periodLabel(ctx.period) + ' ki payroll processed nahi (draft month hai). November 2026 ki salary list poochein — example: "November salary list dikhao".',
        root.HRCalc.periodLabel(ctx.period) + ' ki payroll processed nahi (draft month hai). November 2026 ki salary list poochein — example: "November salary list dikhao".',
        root.HRCalc.periodLabel(ctx.period) + ' کی پے رول پروسیس نہیں ہوئی۔ نومبر 2026 کی فہرست پوچھیں۔'))], []);
    }
    var missingPay = list.length - rows.length;
    var byNet = rows.slice().sort(function (a, b) { return b.net - a.net; });
    var wantLow = /lowest|least|sabse kam|kam/.test(ctx.canon || '');
    var askedMax = /most|highest|max|maximum|sabse|top|zyada|ziada/.test(ctx.canon || '');
    var showAll = /list|all|sab|dikhao|show/.test(ctx.canon || '');
    var blocks = [];
    if (showAll) {
      blocks.push(B.h(pick(lang, 'Team salary list — ' + root.HRCalc.periodLabel(ctx.period), 'Team salary list — ' + root.HRCalc.periodLabel(ctx.period), 'ٹیم تنخواہ فہرست — ' + root.HRCalc.periodLabel(ctx.period))));
      blocks.push(B.table([pick(lang, 'Employee', 'Employee', 'ملازم'), 'Designation', 'Gross', 'Deductions', 'Net'], byNet.map(function (r) {
        return [r.e.name, r.e.designation, fmtMoney(r.gross), fmtMoney(r.ded), fmtMoney(r.net)];
      })));
    } else if (wantLow) {
      var mn = byNet[byNet.length - 1];
      blocks.push(B.p(pick(lang,
        'Sab se kam net salary: ' + mn.e.name + ' (' + mn.e.designation + ') — ' + fmtMoney(mn.net) + '.',
        'Sab se kam net salary: ' + mn.e.name + ' (' + mn.e.designation + ') — ' + fmtMoney(mn.net) + '.',
        'سب سے کم خالص تنخواہ: ' + mn.e.name + ' (' + mn.e.designation + ') — ' + fmtMoney(mn.net) + '۔')));
    } else {
      var mx = byNet[0];
      blocks.push(B.p(pick(lang,
        'Sab se zyada net salary: ' + mx.e.name + ' (' + mx.e.designation + ') — ' + fmtMoney(mx.net) + '.',
        'Sab se zyada net salary: ' + mx.e.name + ' (' + mx.e.designation + ') — ' + fmtMoney(mx.net) + '.',
        'سب سے زیادہ خالص تنخواہ: ' + mx.e.name + ' (' + mx.e.designation + ') — ' + fmtMoney(mx.net) + '۔')));
      blocks.push(B.table([pick(lang, 'Employee', 'Employee', 'ملازم'), 'Designation', 'Gross', 'Deductions', 'Net'], byNet.slice(0, 8).map(function (r) {
        return [r.e.name, r.e.designation, fmtMoney(r.gross), fmtMoney(r.ded), fmtMoney(r.net)];
      })));
    }
    blocks.push(B.note(pick(lang,
      'Salary/commission amounts DEMO placeholders hain (master file pending).' + (missingPay > 0 ? ' ' + missingPay + ' employees (Employee Master) ka payroll record is prototype me load nahi hai — sirf demo employees ki salary dikhayi gayi hai.' : ''),
      'Salary/commission amounts DEMO placeholders hain (master file pending).' + (missingPay > 0 ? ' ' + missingPay + ' employees (Employee Master) ka payroll record is prototype me load nahi hai — sirf demo employees ki salary dikhayi gayi hai.' : ''),
      'تنخواہ/کمیشن کی اقدار ڈیمو ہیں (ماسٹر فائل زیر التوا)۔' + (missingPay > 0 ? ' ' + missingPay + ' ملازمین کا پے رول ریکارڈ لوڈ نہیں۔' : ''))));
    return makeReply(ctx, 'team_rank_salary', blocks, [src('Payroll ' + root.HRCalc.periodLabel(ctx.period) + ' (demo)')]);
  };

  H.team_leave = function (ctx) {
    var lang = ctx.lang;
    var list = ctx.list || [];
    if (ctx.denied) return deniedBlock(ctx, ctx.denied);
    var rows = [];
    list.forEach(function (e) {
      var lb = root.HRCalc.leaveBalance(e.code);
      if (!lb) return;
      rows.push({ e: e, annualRem: lb.annual.remaining, accrued: lb.annual.accrued, used: lb.annual.used, fam: lb.family.remaining, enc: lb.encashmentEstimate });
    });
    rows.sort(function (a, b) { return b.annualRem - a.annualRem; });
    var missingLv = list.length - rows.length;
    var blocks = [
      B.h(pick(lang, 'Team leave balances — as of 15 Dec 2026', 'Team leave balances — as of 15 Dec 2026', 'ٹیم چھٹی بیلنس — 15 دسمبر 2026 تک')),
      B.table([pick(lang, 'Employee', 'Employee', 'ملازم'), 'Designation', pick(lang, 'Annual accrued', 'Annual accrued', 'جمع'), 'Used', 'Remaining', 'Family left', pick(lang, 'Encashment est.', 'Encashment est.', 'تخمینہ رقم')],
        rows.map(function (r) {
          return [r.e.name, r.e.designation, String(r.accrued), String(r.used), String(r.annualRem), String(r.fam), fmtMoney(r.enc)];
        })),
      B.note(pick(lang,
        'Entitlement 12/year (1 per month accrual), carry forward nahi. Leaver ko encashment nahi milti. Encashment estimate fiscal year ke end par unused leaves × (gross ÷ 30).' + (missingLv > 0 ? ' ' + missingLv + ' employees ka leave record is prototype me load nahi hai.' : ''),
        'Entitlement 12/year (1 per month accrual), carry forward nahi. Leaver ko encashment nahi milti. Encashment estimate fiscal year ke end par unused leaves × (gross ÷ 30).' + (missingLv > 0 ? ' ' + missingLv + ' employees ka leave record is prototype me load nahi hai.' : ''),
        'حق 12/سال (ماہانہ 1)، کیری فارورڈ نہیں۔ استعفیٰ دینے والے کو رقم نہیں۔ تخمینہ: غیر استعمال شدہ × (gross ÷ 30)۔' + (missingLv > 0 ? ' ' + missingLv + ' ملازمین کا چھٹی ریکارڈ لوڈ نہیں۔' : '')))
    ];
    return makeReply(ctx, 'team_leave', blocks, [src('Leave policy (confirmed) + demo leave data')]);
  };

  /* ---------------- attendance ---------------- */

  H.attendance_summary = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var recs = root.HRStore.attendanceFor(emp.code, ctx.period);
    var s = root.HRCalc.summarizeAttendance(recs);
    var isPartial = ctx.period === '2026-12';
    var blocks = [
      B.h(pick(lang, emp.name + ' — attendance summary', emp.name + ' — attendance summary', emp.name + ' — حاضری خلاصہ')),
      B.p(pick(lang, root.HRCalc.periodLabel(ctx.period) + (isPartial ? ' (1–14 Dec, month abhi jaari hai)' : ''), root.HRCalc.periodLabel(ctx.period) + (isPartial ? ' (1–14 Dec, month abhi jaari hai)' : ''), root.HRCalc.periodLabel(ctx.period) + (isPartial ? ' (1–14 دسمبر، ماہ جاری ہے)' : ''))),
      B.kv([
        [(V[lang] && V[lang].present) || 'Present days', String(s.present)],
        [V[lang].absents, String(s.absent)],
        [V[lang].lateOcc, s.lateOccurrences + ' (' + s.lateMinutes + ' min)'],
        [V[lang].missing, String(s.missingPunch)],
        [V[lang].weeklyOffAvailed, String(s.weeklyOffAvailed)],
        [V[lang].weeklyOffWorked, String(s.weeklyOffWorked)],
        [V[lang].manual, String(s.manualEntries)]
      ]),
      empMeta(ctx, emp)
    ];
    if (isPartial) blocks.push(B.note(pick(lang, 'Month abhi jaari hai — ye summary 1–14 December tak hai. Final month-end summary 30 Dec ke baad milegi.', 'Month abhi jaari hai — ye summary 1–14 December tak hai. Final month-end summary 30 Dec ke baad milegi.', 'ماہ جاری ہے — یہ خلاصہ 1–14 دسمبر تک ہے۔ حتمی خلاصہ 30 دسمبر کے بعد۔')));
    return makeReply(ctx, 'attendance_summary', blocks, [src('Attendance (demo data)')]);
  };

  H.attendance_issues_team = function (ctx) {
    var lang = ctx.lang;
    var list = ctx.list || [];
    if (!list.length) {
      return makeReply(ctx, 'attendance_issues_team', [B.warn(pick(lang, 'Koi employee aapke scope me nahi mila.', 'Koi employee aapke scope me nahi mila.', 'آپ کے دائرے میں کوئی ملازم نہیں ملا۔'))], []);
    }
    if (ctx.emp) return H.attendance_summary(ctx);
    var lateOnly = /late/.test(ctx.canon || '') && !/absent/.test(ctx.canon || '');
    var withData = list.filter(function (e) { return root.HRStore.attendanceFor(e.code, ctx.period).length > 0; });
    if (!withData.length) {
      return makeReply(ctx, 'attendance_issues_team', [
        B.warn(pick(lang,
          'Is team ke employees Employee Master me hain, lekin prototype me inka attendance record load nahi hai — is liye main attendance issue list nahi de sakta (koi number guess nahi karunga). Kindly apne HR representative se contact karein.',
          'Is team ke employees Employee Master me hain, lekin prototype me inka attendance record load nahi hai — is liye attendance issue list nahi de sakta (koi number guess nahi karunga). Kindly apne HR representative se contact karein.',
          'اس ٹیم کے ملازمین ایمپلائی ماسٹر میں ہیں، لیکن پروٹوٹائپ میں ان کا حاضری ریکارڈ لوڈ نہیں — اس لیے حاضری مسائل کی فہرست نہیں دے سکتا۔ براہِ کرم HR سے رابطہ کریں۔')),
        B.note(pick(lang,
          'Attendance records is prototype me demo teams (M001–M006 logins) ke liye available hain.',
          'Attendance records is prototype me demo teams (M001–M006 logins) ke liye available hain.',
          'حاضری ریکارڈ اس پروٹوٹائپ میں ڈیمو ٹیموں (M001–M006) کے لیے دستیاب ہیں۔'))
      ], [src('Employee Master (profile only) — attendance not loaded', 'confirmed')]);
    }
    var rows = [];
    var issuePeople = [];
    list.forEach(function (e) {
      var recs = root.HRStore.attendanceFor(e.code, ctx.period);
      var s = root.HRCalc.summarizeAttendance(recs);
      if (lateOnly && !(s.lateOccurrences > 4 || s.lateMinutes > 120)) return;
      var ic = root.HRCalc.issueCount(s);
      var parts = [];
      if (s.lateOccurrences > 4) parts.push('Late: ' + s.lateOccurrences + ' occurrences');
      if (s.lateMinutes > 120) parts.push('Late: ' + s.lateMinutes + ' min');
      if (s.lateOccurrences > 4 || s.lateMinutes > 120) parts.push('Late limit EXCEEDED');
      if (s.absent > 0) parts.push('Absent: ' + s.absent);
      if (s.missingPunch > 0) parts.push('Missing punch: ' + s.missingPunch);
      if (s.manualEntries > CONFIG.ATTENDANCE.newHireManualEntryDays) parts.push('Manual entries: ' + s.manualEntries);
      if (parts.length) {
        rows.push([e.name, e.designation, parts.join(' | ')]);
        issuePeople.push({ e: e, s: s, score: s.absent * 2 + (s.lateOccurrences > 4 || s.lateMinutes > 120 ? 3 : 0) + s.missingPunch + s.lateOccurrences / 10 });
      }
    });
    var blocks = [
      B.h(pick(lang, 'Team attendance issues — ' + root.HRCalc.periodLabel(ctx.period), 'Team attendance issues — ' + root.HRCalc.periodLabel(ctx.period), 'ٹیم حاضری مسائل — ' + root.HRCalc.periodLabel(ctx.period)))
    ];
    if (!rows.length) {
      blocks.push(B.ok(pick(lang, 'Koi attendance issue nahi mila — sab clear hai.', 'Koi attendance issue nahi mila — sab clear hai.', 'کوئی حاضری مسئلہ نہیں ملا — سب واضح ہے۔')));
      return makeReply(ctx, 'attendance_issues_team', blocks, [src('Attendance (demo data)')]);
    }
    issuePeople.sort(function (a, b) { return b.score - a.score; });
    blocks.push(B.p(pick(lang,
      'Sab se zyada problematic: ' + issuePeople[0].e.name + ' (' + issuePeople[0].s.absent + ' absent, ' + issuePeople[0].s.lateOccurrences + ' late, ' + issuePeople[0].s.missingPunch + ' missing punch).',
      'Sab se zyada problematic: ' + issuePeople[0].e.name + ' (' + issuePeople[0].s.absent + ' absent, ' + issuePeople[0].s.lateOccurrences + ' late, ' + issuePeople[0].s.missingPunch + ' missing punch).',
      'سب سے زیادہ مسئلہ: ' + issuePeople[0].e.name + ' (' + issuePeople[0].s.absent + ' غیر حاضری، ' + issuePeople[0].s.lateOccurrences + ' لیٹ، ' + issuePeople[0].s.missingPunch + ' پنچ مسنگ)۔')));
    blocks.push(B.table([pick(lang, 'Employee', 'Employee', 'ملازم'), 'Designation', pick(lang, 'Issues', 'Issues', 'مسائل')], rows));
    blocks.push(B.note(pick(lang,
      'Har issue ka reason aur deduction policy ke saath jaanna ho to employee ka naam le kar poochein (example: "Hamza Ali ki attendance explain karo").',
      'Har issue ka reason aur deduction policy ke saath jaanna ho to employee ka naam le kar poochein (example: "Hamza Ali ki attendance explain karo").',
      'ہر مسئلے کی وجہ اور کٹوتی پالیسی جاننے کے لیے ملازم کا نام لکھیں۔')));
    return makeReply(ctx, 'attendance_issues_team', blocks, [src('Attendance (demo data) + Late/Absent policy', 'confirmed')], {
      quickActions: issuePeople.slice(0, 4).map(function (p) {
        return { label: p.e.name.split(' ')[0] + ' — attendance', q: p.e.name + ' ki attendance detail dikhao' };
      })
    });
  };

  /* ---------------- late impact ---------------- */

  H.late_impact = function (ctx) {
    var lang = ctx.lang, ent = ctx.ent;
    var emp = ctx.emp;
    var gross = emp ? emp.gross : null;
    var occ = ent.occurrences, mins = ent.minutes;
    var recs = emp ? root.HRStore.attendanceFor(emp.code, ctx.period) : null;
    var s = recs ? root.HRCalc.summarizeAttendance(recs) : null;
    if (!occ && !mins && s) { occ = s.lateOccurrences; mins = s.lateMinutes; }
    if (occ === null && mins === null) {
      return makeReply(ctx, 'late_impact', [B.p(pick(lang,
        'Kitni late occurrences ya minutes hain wo bata dein (ya employee ka naam le kar poochein) — main policy ke against impact calculate kar dunga.',
        'Kitni late occurrences ya minutes hain wo bata dein (ya employee ka naam le kar poochein) — main policy ke against impact calculate kar dunga.',
        'کتنی بار لیٹ یا کتنے منٹس ہیں بتائیں (یا ملازم کا نام لیں) — میں پالیسی کے مطابق اثر نکال دوں گا۔'))], []);
    }
    occ = occ || 0; mins = mins || 0;
    var ev = root.HRCalc.lateEval(occ, mins);
    var blocks = [B.h(pick(lang, 'Late coming impact', 'Late coming impact', 'لیٹ آنے کا اثر'))];

    blocks.push(B.kv([
      [V[lang].lateOcc, String(occ) + ' (allowed: 4)'],
      [V[lang].lateMin, String(mins) + ' (allowed: 120)']
    ]));
    if (!ev.triggered) {
      blocks.push(B.ok(pick(lang,
        'Aap allowed limit ke andar hain — koi deduction trigger nahi hui.',
        'Aap allowed limit ke andar hain — koi deduction trigger nahi hui.',
        'آپ حد کے اندر ہیں — کوئی کٹوتی نہیں ہوئی۔')));
      blocks.push(B.p(pick(lang,
        'Note: allowed hai 120 minutes YAA 4 occurrences; in me se koi ek bhi cross ho to deduction lagti hai.',
        'Note: allowed hai 120 minutes YAA 4 occurrences; in me se koi ek bhi cross ho to deduction lagti hai.',
        'نوٹ: حد 120 منٹ یا 4 بار ہے؛ ان میں سے کوئی ایک بھی بڑھے تو کٹوتی۔')));
    } else {
      blocks.push(B.warn(pick(lang,
        'Deduction TRIGGER ho gayi (' + ev.reasons.join(' + ') + ' limit cross).',
        'Deduction TRIGGER ho gayi (' + ev.reasons.join(' + ') + ' limit cross).',
        'کٹوتی لاگو ہو گئی (' + ev.reasons.join(' + ') + ' حد سے زیادہ)۔')));
      blocks.push(B.ul([
        pick(lang, 'Half-day gross salary deduction: Gross ÷ 30 ÷ 2', 'Half-day gross salary deduction: Gross ÷ 30 ÷ 2', 'ہاف ڈے gross کٹوتی: Gross ÷ 30 ÷ 2'),
        pick(lang, '5% commission deduction (us period ki earned commission par)', '5% commission deduction (us period ki earned commission par)', '5% کمیشن کٹوتی')
      ]));
      if (gross) {
        var half = root.HRCalc.lateHalfDayDeduction(gross);
        blocks.push(B.formula(pick(lang,
          emp.name + ': Gross ' + fmtMoney(gross) + ' ÷ 30 ÷ 2 = ' + fmtMoney(half),
          emp.name + ': Gross ' + fmtMoney(gross) + ' ÷ 30 ÷ 2 = ' + fmtMoney(half),
          emp.name + ': Gross ' + fmtMoney(gross) + ' ÷ 30 ÷ 2 = ' + fmtMoney(half)), fmtMoney(half)));
        if (s) {
          var pay = root.HRStore.payrollFor(emp.code, ctx.period);
          if (pay) {
            blocks.push(B.p(pick(lang,
              'Payroll me late half-day deduction: ' + fmtMoney(pay.lateHalfDayDeduction) + ', commission deduction: ' + fmtMoney(pay.commissionDeduction) + '.',
              'Payroll me late half-day deduction: ' + fmtMoney(pay.lateHalfDayDeduction) + ', commission deduction: ' + fmtMoney(pay.commissionDeduction) + '.',
              'پے رول میں ہاف ڈے کٹوتی: ' + fmtMoney(pay.lateHalfDayDeduction) + '، کمیشن کٹوتی: ' + fmtMoney(pay.commissionDeduction) + '۔')));
          }
        }
      }
    }
    return makeReply(ctx, 'late_impact', blocks, [src('Late coming policy — 120 min / 4 occurrences (user-confirmed)')]);
  };

  /* ---------------- leaves ---------------- */

  H.leave_balance = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var lb = root.HRCalc.leaveBalance(emp.code);
    if (!lb) return makeReply(ctx, 'leave_balance', [B.warn(pick(lang, 'Leave record nahi mila.', 'Leave record nahi mila.', 'چھٹی ریکارڈ نہیں ملا۔'))], []);
    var blocks = [
      B.h(pick(lang, emp.name + ' — leave balance', emp.name + ' — leave balance', emp.name + ' — چھٹیوں کا بیلنس')),
      B.kv([
        ['Annual — entitlement', '12'],
        ['Annual — accrued (' + lb.fy + ')', String(lb.annual.accrued)],
        ['Annual — used', String(lb.annual.used)],
        ['Annual — remaining', String(lb.annual.remaining)],
        ['Family — entitlement / used / remaining', lb.family.entitlement + ' / ' + lb.family.used + ' / ' + lb.family.remaining],
        [pick(lang, 'Weekly offs (monthly)', 'Weekly offs (monthly)', 'ویکلی آف (ماہانہ)'), '4 (roster)']
      ]),
      B.p(pick(lang,
        'Encashment estimate (agar fiscal year end tak ye leaves unused rahin): ' + lb.unusedAnnual + ' × ' + fmtMoney(lb.dailyGross) + ' = ' + fmtMoney(lb.encashmentEstimate),
        'Encashment estimate (agar fiscal year end tak ye leaves unused rahin): ' + lb.unusedAnnual + ' × ' + fmtMoney(lb.dailyGross) + ' = ' + fmtMoney(lb.encashmentEstimate),
        'انکیشمنٹ تخمینہ (اگر مالی سال کے آخر تک یہ چھٹیاں استعمال نہ ہوں): ' + lb.unusedAnnual + ' × ' + fmtMoney(lb.dailyGross) + ' = ' + fmtMoney(lb.encashmentEstimate))),
      B.note(pick(lang,
        'Entitlement 12/year, 1 per month accrual, carry forward nahi. Leaver ko encashment nahi milti. Main leave apply nahi karta.',
        'Entitlement 12/year, 1 per month accrual, carry forward nahi. Leaver ko encashment nahi milti. Main leave apply nahi karta.',
        'حق 12/سال، ماہانہ 1، کیری فارورڈ نہیں۔ استعفیٰ دینے والے کو رقم نہیں۔ میں اپلائی نہیں کرتا۔'))
    ];
    return makeReply(ctx, 'leave_balance', blocks, [src('Leave policy — current (user-confirmed) + demo leave data')]);
  };

  H.leave_apply = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Main leave apply ya approve nahi karta — ye HR process se hota hai.',
        'Main leave apply ya approve nahi karta — ye HR process se hota hai.',
        'میں چھٹی اپلائی یا منظور نہیں کرتا — یہ HR عمل سے ہوتا ہے۔')),
      B.p(pick(lang, 'Main sirf eligibility batata hoon:', 'Main sirf eligibility batata hoon:', 'میں صرف اہلیت بتاتا ہوں:')),
      B.ul([
        pick(lang, 'Annual leave: 12/year, 1 per month accrue — available balance dekh kar HR ko apply karein.', 'Annual leave: 12/year, 1 per month accrue — available balance dekh kar HR ko apply karein.', 'سالانہ: 12/سال، ماہانہ 1 — بیلنس دیکھ کر HR کو اپلائی کریں۔'),
        pick(lang, 'Family leave: only baby birth aur blood-relation death par (3 paid leaves).', 'Family leave: only baby birth aur blood-relation death par (3 paid leaves).', 'فیملی چھٹی: صرف بچے کی پیدائش یا خونی رشتے میں وفات (3 بامعاوضہ)۔'),
        pick(lang, 'Leave encashment: fiscal year end par unused annual leaves.', 'Leave encashment: fiscal year end par unused annual leaves.', 'انکیشمنٹ: مالی سال کے آخر میں غیر استعمال شدہ سالانہ چھٹیاں۔')
      ])
    ];
    if (ctx.emp) {
      var lb = root.HRCalc.leaveBalance(ctx.emp.code);
      if (lb) {
        blocks.push(B.p(pick(lang,
          ctx.emp.name + ' ke paas abhi ' + lb.annual.remaining + ' annual leave remaining hain (accrued ' + lb.annual.accrued + ', used ' + lb.annual.used + ').',
          ctx.emp.name + ' ke paas abhi ' + lb.annual.remaining + ' annual leave remaining hain (accrued ' + lb.annual.accrued + ', used ' + lb.annual.used + ').',
          ctx.emp.name + ' کے پاس ابھی ' + lb.annual.remaining + ' سالانہ چھٹیاں باقی ہیں (جمع ' + lb.annual.accrued + '، استعمال ' + lb.annual.used + ')۔')));
      }
    }
    blocks.push(hrBlock(lang, pick(lang, 'Application ke liye apne HR representative / HR portal se rabta karein.', 'Application ke liye apne HR representative / HR portal se rabta karein.', 'درخواست کے لیے HR نمائندے / HR پورٹل سے رابطہ کریں۔')));
    return makeReply(ctx, 'leave_apply', blocks, [src('Leave policy — current (user-confirmed)')]);
  };

  H.leave_family_eligibility = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Family leave (3 paid) ke liye ye situations eligible hain:',
        'Family leave (3 paid) ke liye ye situations eligible hain:',
        'فیملی چھٹی (3 بامعاوضہ) کے لیے یہ صورتیں اہل ہیں:')),
      B.ul([
        pick(lang, 'Baby birth', 'Baby birth', 'بچے کی پیدائش'),
        pick(lang, 'Family member ki death — blood relation mein', 'Family member ki death — blood relation mein', 'خاندان میں کسی کی وفات — خونی رشتہ')
      ])
    ];
    var exp = ctx.ent && !!(/baby|birth/.test(ctx.canon));
    var death = ctx.ent && !!(/death|wafat|maut/.test(ctx.canon));
    if (exp) blocks.push(B.ok(pick(lang, 'Baby birth ke case me family leave applicable hai (paid).', 'Baby birth ke case me family leave applicable hai (paid).', 'بچے کی پیدائش کی صورت میں فیملی چھٹی لاگو ہے (بامعاوضہ)۔')));
    if (death) blocks.push(B.note(pick(lang, 'Death ke case me blood relation hona zaroori hai — relation verify HR karega.', 'Death ke case me blood relation hona zaroori hai — relation verify HR karega.', 'وفات کی صورت میں خونی رشتہ ہونا ضروری ہے — تصدیق HR کرے گا۔')));
    if (ctx.emp) {
      var lb = root.HRCalc.leaveBalance(ctx.emp.code);
      if (lb) blocks.push(B.p(pick(lang,
        ctx.emp.name + ': family leaves remaining ' + lb.family.remaining + ' / ' + lb.family.entitlement + '.',
        ctx.emp.name + ': family leaves remaining ' + lb.family.remaining + ' / ' + lb.family.entitlement + '.',
        ctx.emp.name + ': فیملی چھٹیاں باقی ' + lb.family.remaining + ' / ' + lb.family.entitlement + '۔')));
    }
    blocks.push(B.note(pick(lang, 'AI sirf eligibility batata hai; leave apply/approve nahi karta.', 'AI sirf eligibility batata hai; leave apply/approve nahi karta.', 'AI صرف اہلیت بتاتا ہے؛ اپلائی/منظوری نہیں کرتا۔')));
    return makeReply(ctx, 'leave_family_eligibility', blocks, [src('Family leave policy — current (user-confirmed)')]);
  };

  H.leave_encashment = function (ctx) {
    var need = needEmp(ctx);
    var lang = ctx.lang;
    var blocks = [
      B.h(pick(lang, 'Annual leave encashment', 'Annual leave encashment', 'سالانہ چھٹیوں کی انکیشمنٹ')),
      B.p(pick(lang,
        'Rule: Annual leaves carry forward nahi hoti. Unused annual leaves fiscal year ke end par encash hoti hain — unused days × (gross ÷ 30).',
        'Rule: Annual leaves carry forward nahi hoti. Unused annual leaves fiscal year ke end par encash hoti hain — unused days × (gross ÷ 30).',
        'اصول: سالانہ چھٹیاں کیری فارورڈ نہیں ہوتیں۔ غیر استعمال شدہ چھٹیاں مالی سال کے آخر پر رقم میں — دن × (gross ÷ 30)۔')),
      B.formula(pick(lang, 'Encashment = Unused annual leaves × (Gross salary ÷ 30)', 'Encashment = Unused annual leaves × (Gross salary ÷ 30)', 'انکیشمنٹ = غیر استعمال شدہ چھٹیاں × (Gross ÷ 30)')),
      B.warn(pick(lang, 'Leaver (resignation/exit) ko encashment NAHI milti.', 'Leaver (resignation/exit) ko encashment NAHI milti.', 'استعفیٰ دینے والے کو انکیشمنٹ نہیں ملتی۔')),
      B.note(pick(lang, 'Fiscal year: 1 July – 30 June.', 'Fiscal year: 1 July – 30 June.', 'مالی سال: 1 جولائی – 30 جون۔'))
    ];
    if (!need && ctx.emp) {
      var lb = root.HRCalc.leaveBalance(ctx.emp.code);
      if (lb) {
        blocks.push(B.p(pick(lang,
          ctx.emp.name + ' (abhi tak): ' + lb.unusedAnnual + ' unused annual leaves × ' + fmtMoney(lb.dailyGross) + ' (daily gross) = ' + fmtMoney(lb.encashmentEstimate) + ' — ye estimate hai, fiscal year end ki final calculation salary par hogi.',
          ctx.emp.name + ' (abhi tak): ' + lb.unusedAnnual + ' unused annual leaves × ' + fmtMoney(lb.dailyGross) + ' (daily gross) = ' + fmtMoney(lb.encashmentEstimate) + ' — ye estimate hai, fiscal year end ki final calculation salary par hogi.',
          ctx.emp.name + ' (اب تک): ' + lb.unusedAnnual + ' غیر استعمال شدہ × ' + fmtMoney(lb.dailyGross) + ' = ' + fmtMoney(lb.encashmentEstimate) + ' — یہ تخمینہ ہے، حتمی حساب مالی سال کے آخر میں ہوگا۔')));
        blocks.push(B.formula(lb.unusedAnnual + ' × (' + fmtMoney(ctx.emp.gross) + ' ÷ 30) = ' + fmtMoney(lb.encashmentEstimate)));
      }
    } else if (need && ctx.denied) {
      return deniedBlock(ctx, ctx.denied);
    }
    return makeReply(ctx, 'leave_encashment', blocks, [src('Leave encashment policy — current (user-confirmed)')]);
  };

  H.leave_leaver = function (ctx) {
    return makeReply(ctx, 'leave_leaver', [
      B.warn(pick(ctx.lang,
        'Leaver (resignation / exit) ko F&F me annual leave encashment NAHI milti.',
        'Leaver (resignation / exit) ko F&F me annual leave encashment NAHI milti.',
        'استعفیٰ دینے والے کو F&F میں سالانہ چھٹیوں کی رقم نہیں ملتی۔')),
      B.p(pick(ctx.lang,
        'Annual leave encashment sirf fiscal year end par applicable employees ko milti hai.',
        'Annual leave encashment sirf fiscal year end par applicable employees ko milti hai.',
        'سالانہ چھٹیوں کی رقم صرف مالی سال کے آخر میں مستحق ملازمین کو ملتی ہے۔'))
    ], [src('Leave encashment — leavers (user-confirmed)')]);
  };

  /* ---------------- salary ---------------- */

  H.salary_summary = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var pay = root.HRStore.payrollFor(emp.code, ctx.period);
    if (!pay) {
      // Dec — draft projection
      return H.salary_draft(ctx);
    }
    var blocks = [
      B.h(pick(lang, 'Salary summary — ' + emp.name + ' (' + root.HRCalc.periodLabel(ctx.period) + ')', 'Salary summary — ' + emp.name + ' (' + root.HRCalc.periodLabel(ctx.period) + ')', 'تنخواہ خلاصہ — ' + emp.name + ' (' + root.HRCalc.periodLabel(ctx.period) + ')')),
      empMeta(ctx, emp),
      B.kv([
        ['Basic', fmtMoney(pay.basic)],
        ['Housing Allowance', fmtMoney(pay.housing)],
        ['Medical Allowance', fmtMoney(pay.medical)],
        ['Gross Salary', fmtMoney(pay.gross)],
        ['Commission (gross)', fmtMoney(pay.commissionTotal)],
        ['Weekly off payment', fmtMoney(pay.weeklyOffPayment)],
        ['Gross payable', fmtMoney(pay.grossPayable)],
        ['Total deductions', fmtMoney(pay.totalDeductions)],
        ['Net Salary', fmtMoney(pay.netSalary)]
      ]),
      B.note(POLICY_DATA.salary.statusNote)
    ];
    return makeReply(ctx, 'salary_summary', blocks, [src('Payroll Nov 2026 (demo data) — placeholders', 'demo'), src('Salary structure — pending master file', 'pending')], {
      quickActions: [
        { label: 'Why deducted?', q: emp.name + ' ki salary kam kyun ayi' },
        { label: 'Attendance', q: emp.name + ' ki attendance detail dikhao' },
        { label: 'Commission', q: emp.name + ' ka commission kitna bana' },
        { label: 'Leave balance', q: emp.name + ' ki leave balance batao' }
      ]
    });
  };

  H.salary_draft = function (ctx) {
    var lang = ctx.lang, emp = ctx.emp;
    var recs = root.HRStore.attendanceFor(emp.code, ctx.period);
    var s = root.HRCalc.summarizeAttendance(recs);
    var absentDed = root.HRCalc.absentDeduction(emp.gross, s.absent);
    var late = root.HRCalc.lateEval(s.lateOccurrences, s.lateMinutes);
    var half = late.triggered ? root.HRCalc.lateHalfDayDeduction(emp.gross) : 0;
    var off = root.HRCalc.weeklyOffEligibility(s.weeklyOffWorked, s.weeklyOffAvailed, CONFIG.WEEKLY_OFF_PAY[emp.designation]);
    var blocks = [
      B.h(pick(lang, 'Salary projection — ' + emp.name + ' (' + root.HRCalc.periodLabel(ctx.period) + ')', 'Salary projection — ' + emp.name + ' (' + root.HRCalc.periodLabel(ctx.period) + ')', 'تنخواہ کا تخمینہ — ' + emp.name + ' (' + root.HRCalc.periodLabel(ctx.period) + ')')),
      B.note(V[lang].draft),
      B.kv([
        ['Gross salary (monthly)', fmtMoney(emp.gross)],
        ['Absent days (1–14 Dec)', String(s.absent) + ' → ' + fmtMoney(absentDed)],
        ['Late occurrences/minutes', s.lateOccurrences + ' / ' + s.lateMinutes + (late.triggered ? ' → limit exceeded' : ' → within limit')],
        ['Late half-day (if triggered)', fmtMoney(half)],
        ['Weekly offs availed / worked', s.weeklyOffAvailed + ' / ' + s.weeklyOffWorked],
        ['Weekly off pay so far', fmtMoney(off.amount)]
      ]),
      B.note(pick(lang, 'Credit ke liye November payroll poochein (example: "' + emp.name + ' ki November salary dikhao").', 'Credit ke liye November payroll poochein (example: "' + emp.name + ' ki November salary dikhao").', 'مکمل تفصیل کے لیے نومبر پے رول پوچھیں۔'))
    ];
    return makeReply(ctx, 'salary_summary', blocks, [src('Attendance 1–14 Dec (demo) + policies', 'confirmed')]);
  };

  H.deduction_explain = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var pay = root.HRStore.payrollFor(emp.code, ctx.period);
    if (!pay) {
      var first = H.salary_draft(ctx);
      return first;
    }
    var recs = root.HRStore.attendanceFor(emp.code, ctx.period);
    var s = root.HRCalc.summarizeAttendance(recs);
    var rows = [];
    rows.push([pick(lang, 'Absent days (' + pay.absentDays + ') — Gross ÷ 30 × days', 'Absent days (' + pay.absentDays + ') — Gross ÷ 30 × days', 'غیر حاضری (' + pay.absentDays + ')'), fmtMoney(pay.absentDeduction), pick(lang, 'Full-day salary deduction', 'Full-day salary deduction', 'پوری دن کی تنخواہ کٹوتی')]);
    if (pay.lateHalfDayDeduction > 0) {
      rows.push([pick(lang, 'Late limit crossed (' + pay.lateOccurrences + ' occ, ' + pay.lateMinutes + ' min) — Gross ÷ 30 ÷ 2', 'Late limit crossed (' + pay.lateOccurrences + ' occ, ' + pay.lateMinutes + ' min) — Gross ÷ 30 ÷ 2', 'لیٹ حد سے زیادہ (' + pay.lateOccurrences + ' بار، ' + pay.lateMinutes + ' منٹ)'), fmtMoney(pay.lateHalfDayDeduction), pick(lang, 'Half-day gross deduction', 'Half-day gross deduction', 'ہاف ڈے کٹوتی')]);
    }
    if (pay.commissionDeduction > 0) {
      rows.push([pick(lang, '5% commission deduction (' + pay.commissionDeductionEvents + ' event: ' + pay.absentDays + ' absent' + (pay.lateHalfDayDeduction > 0 ? ' + 1 late' : '') + ' × 5% of ' + fmtMoney(pay.commissionTotal) + ')', '5% commission deduction (' + pay.commissionDeductionEvents + ' event: ' + pay.absentDays + ' absent' + (pay.lateHalfDayDeduction > 0 ? ' + 1 late' : '') + ' × 5% of ' + fmtMoney(pay.commissionTotal) + ')', '5% کمیشن کٹوتی'), fmtMoney(pay.commissionDeduction), pick(lang, '5% of earned commission per event', '5% of earned commission per event', 'ہر واقعے پر کمیشن کا 5%')]);
    }
    if (pay.pfcfDeduction > 0) rows.push(['PF/CF contribution', fmtMoney(pay.pfcfDeduction), pick(lang, emp.designation === 'Store Manager' ? 'Manager rate Rs. 1,200' : 'Other staff rate Rs. 700', emp.designation === 'Store Manager' ? 'Manager rate Rs. 1,200' : 'Other staff rate Rs. 700', 'مینیجر 1200 / دیگر 700')]);
    if (pay.loanInstallment > 0) rows.push([pick(lang, 'PF/CF loan installment', 'PF/CF loan installment', 'PF/CF قرض قسط'), fmtMoney(pay.loanInstallment), pick(lang, '6 fixed monthly installments', '6 fixed monthly installments', '6 مقررہ ماہانہ اقساط')]);
    if (pay.advanceDeduction > 0) rows.push([pick(lang, 'Advance salary recovery', 'Advance salary recovery', 'ایڈوانس تنخواہ وصولی'), fmtMoney(pay.advanceDeduction), pick(lang, '100% recovery from current month salary', '100% recovery from current month salary', 'موجودہ ماہ کی تنخواہ سے 100% وصولی')]);
    if (pay.cartonDeduction > 0) rows.push(['Carton deduction', fmtMoney(pay.cartonDeduction), pick(lang, 'Operations department ne HR ko provide kiya', 'Operations department ne HR ko provide kiya', 'آپریشنز ڈیپارٹمنٹ نے HR کو فراہم کیا')]);
    if (pay.inventoryDeduction > 0) rows.push(['Inventory deduction', fmtMoney(pay.inventoryDeduction), pick(lang, 'Inventory discrepancy (Operations-provided)', 'Inventory discrepancy (Operations-provided)', 'انوینٹری فرق (آپریشنز کی فراہمی)')]);
    rows.push(['EOBI', fmtMoney(pay.eobi) + (pay.statutoryPending ? ' (' + pick(lang, 'pending', 'pending', 'زیر التوا') + ')' : ''), pick(lang, 'Current applicable rate (configurable)', 'Current applicable rate (configurable)', 'موجودہ ریٹ (کنفیگر ایبل)')]);
    rows.push(['Income Tax', fmtMoney(pay.tax) + (pay.statutoryPending ? ' (' + pick(lang, 'pending', 'pending', 'زیر التوا') + ')' : ''), pick(lang, 'Current Pakistan tax slab (configurable)', 'Current Pakistan tax slab (configurable)', 'موجودہ ٹیکس سلیب (کنفیگر ایبل)')]);

    var blocks = [
      B.h(pick(lang, emp.name + ' — salary breakdown (' + root.HRCalc.periodLabel(ctx.period) + ')', emp.name + ' — salary breakdown (' + root.HRCalc.periodLabel(ctx.period) + ')', emp.name + ' — تنخواہ تفصیل (' + root.HRCalc.periodLabel(ctx.period) + ')')),
      B.p(pick(lang,
        pay.absentDays > 0 || pay.lateHalfDayDeduction > 0
          ? emp.name + ' ki November salary me gross se zyada farq mainly attendance-related hai: ' + pay.absentDays + ' absent day(s)' + (pay.lateHalfDayDeduction > 0 ? ' aur late limit cross (half-day)' : '') + '. Neeche har deduction ka reason hai:'
          : emp.name + ' ki November salary me koi attendance deduction nahi hui. Neeche complete breakdown hai:',
        pay.absentDays > 0 || pay.lateHalfDayDeduction > 0
          ? emp.name + ' ki November salary me gross se zyada farq mainly attendance-related hai: ' + pay.absentDays + ' absent day(s)' + (pay.lateHalfDayDeduction > 0 ? ' aur late limit cross (half-day)' : '') + '. Neeche har deduction ka reason hai:'
          : emp.name + ' ki November salary me koi attendance deduction nahi hui. Neeche complete breakdown hai:',
        pay.absentDays > 0 || pay.lateHalfDayDeduction > 0
          ? emp.name + ' کی نومبر تنخواہ میں فرق بنیادی طور پر حاضری سے متعلق ہے: ' + pay.absentDays + ' غیر حاضری' + (pay.lateHalfDayDeduction > 0 ? ' اور لیٹ حد سے زیادہ (ہاف ڈے)' : '') + '۔ نیچے ہر کٹوتی کی وجہ ہے:'
          : emp.name + ' کی نومبر تنخواہ میں کوئی حاضری کٹوتی نہیں ہوئی۔ نیچے مکمل تفصیل ہے:')),
      B.kv([
        ['Gross Salary', fmtMoney(pay.gross)],
        ['Commission earned', fmtMoney(pay.commissionTotal) + ' (' + pick(lang, 'FW', 'FW', 'فوٹ ویئر') + ' ' + pay.commPctFootwear + '% / ' + pick(lang, 'NFW', 'NFW', 'نان فوٹ ویئر') + ' ' + pay.commPctNonFootwear + '%)'],
        ['Weekly off payment', fmtMoney(pay.weeklyOffPayment)],
        ['Gross payable', fmtMoney(pay.grossPayable)]
      ]),
      B.table([pick(lang, 'Deduction', 'Deduction', 'کٹوتی'), pick(lang, 'Amount', 'Amount', 'رقم'), pick(lang, 'Policy / reason', 'Policy / reason', 'پالیسی / وجہ')], rows),
      B.formula(pick(lang, 'Net Salary = Gross payable − Total deductions = ' + fmtMoney(pay.grossPayable) + ' − ' + fmtMoney(pay.totalDeductions), 'Net Salary = Gross payable − Total deductions = ' + fmtMoney(pay.grossPayable) + ' − ' + fmtMoney(pay.totalDeductions), 'خالص تنخواہ = Gross payable − کل کٹوتیاں'), fmtMoney(pay.netSalary)),
      B.note(pick(lang,
        'Attendance ke mutabiq: ' + s.absent + ' absent, ' + s.lateOccurrences + ' late (' + s.lateMinutes + ' min), ' + s.missingPunch + ' missing punch, ' + s.weeklyOffAvailed + ' weekly off availed, ' + s.weeklyOffWorked + ' off par duty. Agar attendance incorrect lagti hai to kindly HR se contact karein — main record khud change nahi karta.',
        'Attendance ke mutabiq: ' + s.absent + ' absent, ' + s.lateOccurrences + ' late (' + s.lateMinutes + ' min), ' + s.missingPunch + ' missing punch, ' + s.weeklyOffAvailed + ' weekly off availed, ' + s.weeklyOffWorked + ' off par duty. Agar attendance incorrect lagti hai to kindly HR se contact karein — main record khud change nahi karta.',
        'حاضری کے مطابق: ' + s.absent + ' غیر حاضری، ' + s.lateOccurrences + ' لیٹ (' + s.lateMinutes + ' منٹ)، ' + s.missingPunch + ' پنچ مسنگ، ' + s.weeklyOffAvailed + ' ویکلی آف۔ حاضری غلط لگے تو HR سے رابطہ کریں — میں ریکارڈ خود تبدیل نہیں کرتا۔'))
    ];
    return makeReply(ctx, 'deduction_explain', blocks, [src('Payroll Nov 2026 (demo) + Attendance policy (confirmed)', 'demo'), src('Salary structure — pending master file', 'pending')], {
      quickActions: [
        { label: 'Attendance detail', q: emp.name + ' ki attendance detail dikhao' },
        { label: 'Commission', q: emp.name + ' ka commission kitna bana' },
        { label: 'Loan status', q: emp.name + ' ka loan status batao' },
        { label: 'Leave balance', q: emp.name + ' ki leave balance batao' }
      ]
    });
  };

  H.deduction_types = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang, 'Retail salary me ye deductions hoti hain:', 'Retail salary me ye deductions hoti hain:', 'ریٹیل تنخواہ میں یہ کٹوتیاں ہوتی ہیں:')),
      B.ul([
        pick(lang, 'Attendance deduction — absent days (full-day salary) aur late limit cross (half-day gross)', 'Attendance deduction — absent days (full-day salary) aur late limit cross (half-day gross)', 'حاضری کٹوتی — غیر حاضری (پوری تنخواہ) اور لیٹ حد سے زیادہ (ہاف ڈے)'),
        pick(lang, 'Commission deduction — attendance/absence ki wajah se 5% per event', 'Commission deduction — attendance/absence ki wajah se 5% per event', 'کمیشن کٹوتی — حاضری/غیر حاضری پر 5%'),
        pick(lang, 'Loan / Advance — PF/CF installment ya advance recovery', 'Loan / Advance — PF/CF installment ya advance recovery', 'قرض / ایڈوانس — PF/CF قسط یا ایڈوانس وصولی'),
        pick(lang, 'Carton deduction — Operations-provided details', 'Carton deduction — Operations-provided details', 'کارٹن کٹوتی — آپریشنز کی تفصیل'),
        pick(lang, 'Inventory deduction — damage/loss/discrepancy (Operations-provided)', 'Inventory deduction — damage/loss/discrepancy (Operations-provided)', 'انوینٹری کٹوتی — نقصان/گمشدگی (آپریشنز)'),
        'EOBI — ' + pick(lang, 'current applicable rate', 'current applicable rate', 'موجودہ ریٹ'),
        'Income Tax — ' + pick(lang, 'current Pakistan tax slab', 'current Pakistan tax slab', 'موجودہ ٹیکس سلیب'),
        'PESSI — ' + pick(lang, 'current Punjab rules (eligible designations)', 'current Punjab rules (eligible designations)', 'پنجاب قواعد (مستحق عہدے)')
      ]),
      B.note(pick(lang, 'EOBI, tax aur PESSI rates configurable hain (pending) — AI in par guess nahi karta.', 'EOBI, tax aur PESSI rates configurable hain (pending) — AI in par guess nahi karta.', 'EOBI، ٹیکس اور PESSI ریٹس کنفیگر ایبل (زیر التوا) ہیں — AI اندازہ نہیں لگاتا۔'))
    ];
    return makeReply(ctx, 'deduction_types', blocks, [src('Deductions — current (user-confirmed)')]);
  };

  H.deduction_carton = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Carton deduction ka concept: jab Store Manager store par carton sale karta hai to uske paise wo khud retain karta hai; uske against chhoti si amount salary se deduct hoti hai. Details Operations department HR ko provide karta hai aur payroll ke waqt HR usi data se deduct karta hai.',
        'Carton deduction ka concept: jab Store Manager store par carton sale karta hai to uske paise wo khud retain karta hai; uske against chhoti si amount salary se deduct hoti hai. Details Operations department HR ko provide karta hai aur payroll ke waqt HR usi data se deduct karta hai.',
        'کارٹن کٹوتی: جب اسٹور مینیجر کارٹن فروخت کرتا ہے تو رقم خود رکھتا ہے؛ اس کے عوض چھوٹی رقم تنخواہ سے کٹتی ہے۔ تفصیل آپریشنز HR کو دیتا ہے۔'))
    ];
    if (ctx.emp) {
      var pay = root.HRStore.payrollFor(ctx.emp.code, ctx.period);
      if (pay && pay.cartonDeduction > 0) {
        blocks.push(B.warn(pick(lang, ctx.emp.name + ' ki ' + root.HRCalc.periodLabel(ctx.period) + ' salary me carton deduction: ' + fmtMoney(pay.cartonDeduction) + ' (Operations-provided).', ctx.emp.name + ' ki salary me carton deduction: ' + fmtMoney(pay.cartonDeduction), ctx.emp.name + ' کی تنخواہ میں کارٹن کٹوتی: ' + fmtMoney(pay.cartonDeduction))));
      } else {
        blocks.push(B.ok(pick(lang, ctx.emp.name + ' ki ' + root.HRCalc.periodLabel(ctx.period) + ' salary me koi carton deduction nahi.', ctx.emp.name + ' ki salary me koi carton deduction nahi.', ctx.emp.name + ' کی تنخواہ میں کوئی کارٹن کٹوتی نہیں۔')));
      }
    }
    return makeReply(ctx, 'deduction_carton', blocks, [src('Carton deduction — current (user-confirmed)')]);
  };

  H.deduction_inventory = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Inventory deduction different reasons se ho sakti hai — inventory damage, gum (lost), ya other discrepancy. Details Operations/Sales HR ko provide karte hain. AI sirf payroll record ka recorded reason explain karta hai, khud amount/kaaran invent nahi karta.',
        'Inventory deduction different reasons se ho sakti hai — inventory damage, gum (lost), ya other discrepancy. Details Operations/Sales HR ko provide karte hain. AI sirf payroll record ka recorded reason explain karta hai, khud amount/kaaran invent nahi karta.',
        'انوینٹری کٹوتی مختلف وجوہات سے — نقصان، گمشدگی یا دیگر فرق۔ تفصیل آپریشنز/سیلز HR کو دیتے ہیں۔ AI صرف ریکارڈ کی وجہ بتاتا ہے اور خود رقم/وجہ نہیں بناتا۔'))
    ];
    if (ctx.emp) {
      var pay = root.HRStore.payrollFor(ctx.emp.code, ctx.period);
      if (pay && pay.inventoryDeduction > 0) {
        blocks.push(B.warn(pick(lang, ctx.emp.name + ' ki ' + root.HRCalc.periodLabel(ctx.period) + ' salary me inventory deduction: ' + fmtMoney(pay.inventoryDeduction) + ' — reason: inventory discrepancy (Operations-provided record). Detail ke liye HR se baat karein.', ctx.emp.name + ' ki salary me inventory deduction: ' + fmtMoney(pay.inventoryDeduction) + ' — reason: Operations-provided record.', ctx.emp.name + ' کی تنخواہ میں انوینٹری کٹوتی: ' + fmtMoney(pay.inventoryDeduction) + ' — وجہ آپریشنز کے ریکارڈ سے۔')));
      } else {
        blocks.push(B.ok(pick(lang, ctx.emp.name + ' ki ' + root.HRCalc.periodLabel(ctx.period) + ' salary me koi inventory deduction nahi.', ctx.emp.name + ' ki salary me koi inventory deduction nahi.', ctx.emp.name + ' کی تنخواہ میں کوئی انوینٹری کٹوتی نہیں۔')));
      }
    }
    return makeReply(ctx, 'deduction_inventory', blocks, [src('Inventory deduction — current (user-confirmed)')]);
  };

  H.deduction_eobi = function (ctx) {
    return makeReply(ctx, 'deduction_eobi', [
      B.p(pick(ctx.lang,
        'EOBI salary se deduct hoti hai — current applicable rate ke hisab se. Rate configurable hai (hard-code nahi) taake government rate change hone par update ho sake.',
        'EOBI salary se deduct hoti hai — current applicable rate ke hisab se. Rate configurable hai (hard-code nahi) taake government rate change hone par update ho sake.',
        'EOBI موجودہ لاگو ریٹ کے مطابق تنخواہ سے کٹتی ہے۔ ریٹ کنفیگر ایبل ہے تاکہ حکومتی تبدیلی پر اپ ڈیٹ ہو سکے۔')),
      B.note(pick(ctx.lang, 'Current EOBI rate abhi pending hai — confirm hone tak AI koi figure nahi batayega.', 'Current EOBI rate abhi pending hai — confirm hone tak AI koi figure nahi batayega.', 'موجودہ EOBI ریٹ زیر التوا ہے — تصدیق تک AI کوئی رقم نہیں بتائے گا۔'))
    ], [src('EOBI — statutory/configurable', 'statutory')]);
  };

  H.deduction_tax = function (ctx) {
    return makeReply(ctx, 'deduction_tax', [
      B.p(pick(ctx.lang,
        'Income tax salary ke according deduct hota hai — current Pakistan tax slab ke mutabiq. Tax slabs configurable hain (hard-code nahi).',
        'Income tax salary ke according deduct hota hai — current Pakistan tax slab ke mutabiq. Tax slabs configurable hain (hard-code nahi).',
        'انکم ٹیکس تنخواہ کے مطابق موجودہ پاکستانی ٹیکس سلیب کے تحت کٹتا ہے۔ سلیب کنفیگر ایبل ہیں۔')),
      B.note(pick(ctx.lang, 'Tax slabs abhi pending hain — final deployment se pehle current year ke slabs verify honge.', 'Tax slabs abhi pending hain — final deployment se pehle current year ke slabs verify honge.', 'ٹیکس سلیب زیر التوا ہیں — حتمی تعیناتی سے پہلے موجودہ سال کے سلیب کی تصدیق ہوگی۔'))
    ], [src('Income tax — statutory/configurable', 'statutory')]);
  };

  H.salary_structure = function (ctx) {
    var lang = ctx.lang;
    var emp = ctx.emp;
    var blocks = [
      B.h(pick(lang, 'Salary structure (retail)', 'Salary structure (retail)', 'تنخواہ کا ڈھانچہ (ریٹیل)')),
      B.kv([
        ['Basic Salary', pick(lang, 'Cluster ke hisab se fixed (Bronze, Silver, Gold, Diamond, Platinum)', 'Cluster ke hisab se fixed (Bronze, Silver, Gold, Diamond, Platinum)', 'کلسٹر کے مطابق (برونز، سلور، گولڈ، ڈائمنڈ، پلاٹینم)')],
        ['Gross Salary', 'Basic + Housing Allowance + Medical Allowance'],
        ['Commission', pick(lang, 'Cluster + designation + category (FW/NFW) + store sales', 'Cluster + designation + category (FW/NFW) + store sales', 'کلسٹر + عہدہ + کیٹیگری + اسٹور سیلز')],
        [pick(lang, 'Increment', 'Increment', 'انکریمنٹ'), pick(lang, 'Standard annual increment nahi — clusters hain', 'Standard annual increment nahi — clusters hain', 'سالانہ اضافہ نہیں — کلسٹرز ہیں')]
      ])
    ];
    if (emp) {
      blocks.push(B.p(pick(lang,
        emp.name + ' (' + emp.designation + ', ' + emp.cluster + '): Basic ' + fmtMoney(emp.basic) + ' + Housing ' + fmtMoney(emp.housing) + ' + Medical ' + fmtMoney(emp.medical) + ' = Gross ' + fmtMoney(emp.gross) + '.',
        emp.name + ' (' + emp.designation + ', ' + emp.cluster + '): Basic ' + fmtMoney(emp.basic) + ' + Housing ' + fmtMoney(emp.housing) + ' + Medical ' + fmtMoney(emp.medical) + ' = Gross ' + fmtMoney(emp.gross) + '.',
        emp.name + ' (' + emp.designation + '، ' + emp.cluster + '): Basic ' + fmtMoney(emp.basic) + ' + Housing ' + fmtMoney(emp.housing) + ' + Medical ' + fmtMoney(emp.medical) + ' = Gross ' + fmtMoney(emp.gross) + '۔')));
    }
    blocks.push(B.note(pick(lang,
      'Basic/Housing/Medical ki exact cluster-wise values master salary file se aayengi — abhi demo placeholders hain.',
      'Basic/Housing/Medical ki exact cluster-wise values master salary file se aayengi — abhi demo placeholders hain.',
      'بنیادی/ہاؤسنگ/میڈیکل کی درست کلسٹر وائز ویلیوز ماسٹر فائل سے آئیں گی — ابھی ڈیمو ہیں۔')));
    return makeReply(ctx, 'salary_structure', blocks, [src('Salary structure — current rules (user-confirmed)', 'confirmed'), src('Salary amounts', 'pending')]);
  };

  H.commission_calc = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var c = root.HRCalc.commissionFor(emp, ctx.period);
    if (!c) return makeReply(ctx, 'commission_calc', [B.warn(pick(lang, 'Sales data nahi mila.', 'Sales data nahi mila.', 'سیلز ڈیٹا نہیں ملا۔'))], []);
    var blocks = [
      B.h(pick(lang, emp.name + ' — commission (' + root.HRCalc.periodLabel(ctx.period) + ')', emp.name + ' — commission (' + root.HRCalc.periodLabel(ctx.period) + ')', emp.name + ' — کمیشن (' + root.HRCalc.periodLabel(ctx.period) + ')')),
      B.kv([
        [pick(lang, 'Cluster / Designation', 'Cluster / Designation', 'کلسٹر / عہدہ'), emp.cluster + ' / ' + emp.designation],
        [pick(lang, 'Store sales — Footwear', 'Store sales — Footwear', 'اسٹور سیلز — فوٹ ویئر'), fmtMoney(c.footwearSales)],
        [pick(lang, 'Store sales — Non-Footwear', 'Store sales — Non-Footwear', 'اسٹور سیلز — نان فوٹ ویئر'), fmtMoney(c.nonFootwearSales)],
        [pick(lang, 'Applicable %', 'Applicable %', 'لاگو فیصد'), c.footwearPct + '% (FW) / ' + c.nonFootwearPct + '% (NFW)'],
        ['Footwear commission', fmtMoney(c.footwearAmount)],
        ['Non-Footwear commission', fmtMoney(c.nonFootwearAmount)],
        [pick(lang, 'Total commission', 'Total commission', 'کل کمیشن'), fmtMoney(c.total)]
      ]),
      B.formula(pick(lang, 'Commission = Store sales (category) × applicable %', 'Commission = Store sales (category) × applicable %', 'کمیشن = اسٹور سیلز × لاگو فیصد')),
      B.note(pick(lang,
        'Ye % abhi DEMO placeholders hain (master commission file pending). Formula/theek structure wahi rahega — file aane par sirf numbers update honge.',
        'Ye % abhi DEMO placeholders hain (master commission file pending). Formula/theek structure wahi rahega — file aane par sirf numbers update honge.',
        'یہ فیصد ڈیمو ہیں (ماسٹر فائل زیر التوا)۔ فارمولا وہی رہے گا — فائل آنے پر صرف نمبر اپ ڈیٹ ہوں گے۔'))
    ];
    return makeReply(ctx, 'commission_calc', blocks, [src('Commission structure — current rules; % DEMO', 'pending')]);
  };

  H.commission_info = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Commission ka structure: Commission = Store ki applicable category sales × applicable %, jahan % cluster + designation + category (Footwear/Non-Footwear alag) par depend karta hai.',
        'Commission ka structure: Commission = Store ki applicable category sales × applicable %, jahan % cluster + designation + category (Footwear/Non-Footwear alag) par depend karta hai.',
        'کمیشن کا ڈھانچہ: کمیشن = اسٹور کی متعلقہ کیٹیگری سیلز × لاگو فیصد، جہاں فیصد کلسٹر + عہدہ + کیٹیگری پر منحصر ہے۔')),
      B.ul([
        pick(lang, 'Footwear aur Non-Footwear ka commission percentage alag hota hai.', 'Footwear aur Non-Footwear ka commission percentage alag hota hai.', 'فوٹ ویئر اور نان فوٹ ویئر کا فیصد الگ ہے۔'),
        pick(lang, 'Commission percentage cluster aur designation ke hisab se fixed hai.', 'Commission percentage cluster aur designation ke hisab se fixed hai.', 'کمیشن فیصد کلسٹر اور عہدے کے مطابق مقرر ہے۔'),
        pick(lang, 'Late limit cross ya absent par earned commission ka 5% deduct hota hai.', 'Late limit cross ya absent par earned commission ka 5% deduct hota hai.', 'لیٹ حد سے زیادہ یا غیر حاضری پر کمیشن کا 5% کٹتا ہے۔')
      ]),
      B.note(pick(lang, 'Exact percentages master commission file se verify honge — abhi DEMO hain. Kisi specific employee ka commission nikalwana ho to naam ke sath poochein.', 'Exact percentages master commission file se verify honge — abhi DEMO hain. Kisi specific employee ka commission nikalwana ho to naam ke sath poochein.', 'درست فیصد ماسٹر فائل سے تصدیق ہوں گے — ابھی ڈیمو ہیں۔ کسی ملازم کا کمیشن نکالنے کے لیے نام کے ساتھ پوچھیں۔'))
    ];
    return makeReply(ctx, 'commission_info', blocks, [src('Commission structure (user-confirmed)', 'confirmed'), src('Commission % matrix', 'pending')]);
  };

  /* ---------------- loan / advance ---------------- */

  H.pfcf_info = function (ctx) {
    return H.pfcf_calc(ctx);
  };

  H.pfcf_calc = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.h(pick(lang, 'PF/CF Loan — policy', 'PF/CF Loan — policy', 'PF/CF قرض — پالیسی')),
      B.kv([
        [pick(lang, 'Eligibility service', 'Eligibility service', 'اہلیت سروس'), '6 ' + pick(lang, 'months', 'months', 'ماہ')],
        [pick(lang, 'Frequency', 'Frequency', 'تعدد'), pick(lang, 'Once every 6 months', 'Once every 6 months', 'ہر 6 ماہ میں ایک بار')],
        [pick(lang, 'Request window', 'Request window', 'درخواست ونڈو'), pick(lang, '10th ke baad se 24th tak (11–24)', '10th ke baad se 24th tak (11–24)', '10 کے بعد 24 تک (11–24)')],
        [pick(lang, 'Amount', 'Amount', 'رقم'), pick(lang, 'Employee contribution ka 75%', 'Employee contribution ka 75%', 'ملازم کے حصے کا 75%')],
        [pick(lang, 'Repayment', 'Repayment', 'واپسی'), pick(lang, '6 fixed monthly installments', '6 fixed monthly installments', '6 مقررہ ماہانہ اقساط')],
        [pick(lang, 'Contribution (Manager)', 'Contribution (Manager)', 'شراکت (مینیجر)'), pick(lang, 'Employee Rs. 1,200 + Employer Rs. 1,200', 'Employee Rs. 1,200 + Employer Rs. 1,200', 'ملازم 1200 + آجر 1200')],
        [pick(lang, 'Contribution (Other staff)', 'Contribution (Other staff)', 'شراکت (دیگر)'), pick(lang, 'Employee Rs. 700 + Employer Rs. 700', 'Employee Rs. 700 + Employer Rs. 700', 'ملازم 700 + آجر 700')]
      ]),
      B.p(pick(lang, 'Calculation example:', 'Calculation example:', 'مثال:')),
      B.formula(pick(lang, 'Other staff: 75% × 700 = Rs. 525 max; 525 ÷ 6 = Rs. 87.50 per month (illustrative, based on contribution)', 'Other staff: 75% × 700 = Rs. 525 max; 525 ÷ 6 = Rs. 87.50 per month', 'دیگر: 75% × 700 = 525 زیادہ سے زیادہ؛ 525 ÷ 6 = 87.50 ماہانہ'))
    ];
    // employee specific eligibility
    if (ctx.emp) {
      var emp = ctx.emp;
      var e = root.HRCalc.pfcfEligibility(emp, CONFIG.demo.today);
      var rl = [];
      rl.push([pick(lang, 'Service', 'Service', 'سروس'), e.serviceMonths + (e.serviceMonths >= 12 ? ' ' + pick(lang, 'months', 'months', 'ماہ') : ' ' + pick(lang, 'months', 'months', 'ماہ')) + ' (' + (e.serviceOk ? '✓ 6+ months' : '✗ < 6 months') + ')']);
      rl.push([pick(lang, 'Active loan', 'Active loan', 'فعال قرض'), e.activeLoan ? (e.activeLoan.id + ' — outstanding ' + fmtMoney(e.activeLoan.outstanding)) : pick(lang, 'None', 'None', 'کوئی نہیں')]);
      if (e.monthsSinceLast !== null) rl.push([pick(lang, 'Last loan', 'Last loan', 'پچھلا قرض'), e.lastLoan.id + ' (' + e.lastLoan.requestDate + ', ' + e.monthsSinceLast + ' months ago)']);
      rl.push([pick(lang, 'Max PF/CF', 'Max PF/CF', 'زیادہ سے زیادہ PF/CF'), fmtMoney(e.max.maxAmount) + ' (' + e.max.pct + '% of ' + fmtMoney(e.max.contribution) + ')']);
      rl.push([pick(lang, 'Monthly installment', 'Monthly installment', 'ماہانہ قسط'), fmtMoney(e.max.installment) + ' × ' + e.max.installments + ' months']);
      rl.push([pick(lang, 'Window (today: 15 Dec)', 'Window (today: 15 Dec)', 'ونڈو (آج: 15 دسمبر)'), e.window.open ? pick(lang, 'OPEN (11–24)', 'OPEN (11–24)', 'کھلی (11–24)') : pick(lang, 'CLOSED', 'CLOSED', 'بند')]);
      blocks.push(B.h(pick(lang, emp.name + ' — eligibility check', emp.name + ' — eligibility check', emp.name + ' — اہلیت چیک')));
      blocks.push(B.kv(rl.map(function (r) { return [r[0], r[1]]; })));
      if (!e.eligible) {
        var why = [];
        if (!e.serviceOk) why.push(pick(lang, 'Service 6 months se kam hai', 'Service 6 months se kam hai', 'سروس 6 ماہ سے کم'));
        if (e.activeLoan) why.push(pick(lang, 'Ek PF/CF loan already active hai', 'Ek PF/CF loan already active hai', 'ایک قرض پہلے سے فعال'));
        if (!e.frequencyOk) why.push(pick(lang, 'Aakhri loan 6 months se kam pehle liya gaya', 'Aakhri loan 6 months se kam pehle liya gaya', 'پچھلا قرض 6 ماہ سے کم پہلے'));
        if (!e.window.open) why.push(pick(lang, 'Request window abhi open nahi (11–24)', 'Request window abhi open nahi (11–24)', 'درخواست ونڈو ابھی کھلی نہیں (11–24)'));
        blocks.push(B.warn(pick(lang, 'Filhal eligible nahi: ' + why.join(', ') + '.', 'Filhal eligible nahi: ' + why.join(', ') + '.', 'فی الحال اہل نہیں: ' + why.join('، ') + '۔')));
      } else {
        blocks.push(B.ok(pick(lang, 'Eligible — maximum PF/CF ' + fmtMoney(e.max.maxAmount) + ', 6 installments of ' + fmtMoney(e.max.installment) + ' each. Application aap khud HR ko submit karenge (main submit nahi karta).', 'Eligible — maximum PF/CF ' + fmtMoney(e.max.maxAmount) + ', 6 installments of ' + fmtMoney(e.max.installment) + ' each. Application aap khud HR ko submit karenge.', 'اہل — زیادہ سے زیادہ ' + fmtMoney(e.max.maxAmount) + '، 6 اقساط۔ درخواست آپ خود HR کو دیں گے۔')));
      }
    }
    return makeReply(ctx, 'pfcf_calc', blocks, [src('PF/CF policy — current (user-confirmed); 6-month rule prototype-level', 'confirmed')]);
  };

  H.advance_info = function (ctx) {
    return H.advance_calc(ctx);
  };

  H.advance_calc = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.h(pick(lang, 'Advance Salary — policy', 'Advance Salary — policy', 'ایڈوانس تنخواہ — پالیسی')),
      B.kv([
        [pick(lang, 'Eligibility service', 'Eligibility service', 'اہلیت سروس'), '6 ' + pick(lang, 'months', 'months', 'ماہ')],
        [pick(lang, 'Amount', 'Amount', 'رقم'), pick(lang, 'Basic salary ka 20%', 'Basic salary ka 20%', 'بنیادی تنخواہ کا 20%')],
        [pick(lang, 'Repayment', 'Repayment', 'واپسی'), pick(lang, 'Current month ki salary se 100% recovery', 'Current month ki salary se 100% recovery', 'موجودہ ماہ کی تنخواہ سے 100% وصولی')],
        [pick(lang, 'Window', 'Window', 'ونڈو'), pick(lang, '10th ke baad se 24th tak', '10th ke baad se 24th tak', '10 کے بعد 24 تک')]
      ]),
      B.p(pick(lang, 'Formula: Advance = Basic salary × 20%', 'Formula: Advance = Basic salary × 20%', 'فارمولا: ایڈوانس = بنیادی تنخواہ × 20%'))
    ];
    if (ctx.emp) {
      var emp = ctx.emp;
      var e = root.HRCalc.advanceEligibility(emp, CONFIG.demo.today);
      blocks.push(B.h(pick(lang, emp.name + ' — eligibility', emp.name + ' — eligibility', emp.name + ' — اہلیت')));
      blocks.push(B.kv([
        ['Basic salary', fmtMoney(emp.basic)],
        [pick(lang, '20% advance', '20% advance', '20% ایڈوانس'), fmtMoney(e.max.amount)],
        [pick(lang, 'Service', 'Service', 'سروس'), e.serviceMonths + ' months (' + (e.serviceOk ? '✓' : '✗ < 6 months') + ')'],
        [pick(lang, 'Window', 'Window', 'ونڈو'), e.window.open ? 'OPEN (11–24)' : 'CLOSED']
      ]));
      if (e.eligible) {
        blocks.push(B.ok(pick(lang, 'Eligible — advance ' + fmtMoney(e.max.amount) + ', jo current month salary se 100% recover hoga. Application aap khud HR ko submit karenge.', 'Eligible — advance ' + fmtMoney(e.max.amount) + ', jo current month salary se 100% recover hoga.', 'اہل — ایڈوانس ' + fmtMoney(e.max.amount) + '، موجودہ ماہ کی تنخواہ سے 100% وصولی۔')));
      } else {
        var why = [];
        if (!e.serviceOk) why.push(pick(lang, 'service < 6 months', 'service < 6 months', 'سروس < 6 ماہ'));
        if (!e.frequencyOk) why.push(pick(lang, 'last advance 6 months ke andar liya tha', 'last advance 6 months ke andar liya tha', 'پچھلا ایڈوانس 6 ماہ کے اندر لیا تھا'));
        if (!e.window.open) why.push(pick(lang, 'request window closed (11–24)', 'request window closed (11–24)', 'ونڈو بند (11–24)'));
        blocks.push(B.warn(pick(lang, 'Filhal eligible nahi: ' + why.join(', ') + '.', 'Filhal eligible nahi: ' + why.join(', ') + '.', 'فی الحال اہل نہیں: ' + why.join('، ') + '۔')));
      }
    }
    return makeReply(ctx, 'advance_calc', blocks, [src('Advance policy — current (user-confirmed)', 'confirmed')]);
  };

  H.loan_status = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var loans = DUMMY_DATA.loans[emp.code] || [];
    var blocks = [B.h(pick(lang, emp.name + ' — loan / advance record', emp.name + ' — loan / advance record', emp.name + ' — قرض / ایڈوانس ریکارڈ'))];
    if (!loans.length) {
      blocks.push(B.ok(pick(lang, 'Koi loan ya advance record nahi mila. PF/CF loan ki eligibility check karwani ho to "PF/CF eligibility" poochein.', 'Koi loan ya advance record nahi mila. PF/CF loan ki eligibility check karwani ho to "PF/CF eligibility" poochein.', 'کوئی قرض یا ایڈوانس ریکارڈ نہیں ملا۔ اہلیت کے لیے "PF/CF eligibility" پوچھیں۔')));
    } else {
      var rows = loans.map(function (l) {
        if (l.type === 'PFCF') {
          return [l.id, 'PF/CF', fmtMoney(l.amount), l.status, fmtMoney(l.monthlyInstallment) + ' × ' + l.installmentsTotal + ' (paid ' + l.installmentsPaid + ')', fmtMoney(l.outstanding)];
        }
        return [l.id, 'Advance', fmtMoney(l.amount), l.status, pick(lang, '100% recovery ' + l.recoveredPeriod, '100% recovery ' + l.recoveredPeriod, '100% وصولی ' + l.recoveredPeriod), fmtMoney(0)];
      });
      blocks.push(B.table([pick(lang, 'ID', 'ID', 'آئی ڈی'), 'Type', 'Amount', 'Status', pick(lang, 'Repayment', 'Repayment', 'واپسی'), 'Outstanding'], rows));
    }
    blocks.push(B.note(pick(lang, 'Loan apply/change main nahi karta — record ke mutabiq sirf status bata raha hoon.', 'Loan apply/change main nahi karta — record ke mutabiq sirf status bata raha hoon.', 'میں قرض اپلائی/تبدیل نہیں کرتا — ریکارڈ کے مطابق صرف حالت بتا رہا ہوں۔')));
    return makeReply(ctx, 'loan_status', blocks, [src('Loan record (demo data)')]);
  };

  /* ---------------- marriage ---------------- */

  H.marriage_info = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.h(pick(lang, 'Marriage benefits (current)', 'Marriage benefits (current)', 'شادی مراعات (موجودہ)')),
      B.table([pick(lang, 'Case', 'Case', 'صورت'), pick(lang, 'Service', 'Service', 'سروس'), pick(lang, 'Benefit', 'Benefit', 'مراعات'), pick(lang, 'Leaves', 'Leaves', 'چھٹیاں')], [
        [pick(lang, 'Own marriage', 'Own marriage', 'اپنی شادی'), '3 ' + pick(lang, 'years', 'years', 'سال'), pick(lang, 'Normal designation: 1 Basic Salary; Manager: Rs. 20,000 fixed', 'Normal designation: 1 Basic Salary; Manager: Rs. 20,000 fixed', 'عام عہدہ: 1 بنیادی تنخواہ؛ مینیجر: 20,000 مقررہ'), '6 paid'],
        [pick(lang, 'Sister/Daughter — 1st marriage', 'Sister/Daughter — 1st marriage', 'بہن/بیٹی — پہلی شادی'), '8 ' + pick(lang, 'years', 'years', 'سال'), 'Rs. 50,000', '6 paid'],
        [pick(lang, 'Sister/Daughter — 2nd marriage', 'Sister/Daughter — 2nd marriage', 'بہن/بیٹی — دوسری شادی'), '10 ' + pick(lang, 'years', 'years', 'سال'), 'Rs. 50,000', '6 paid']
      ])
    ];
    return makeReply(ctx, 'marriage_info', blocks, [src('Marriage benefits — current (user-confirmed)')]);
  };

  H.marriage_self = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var r = root.HRCalc.marriageSelf(emp);
    var blocks = [
      B.h(pick(lang, emp.name + ' — own marriage eligibility', emp.name + ' — own marriage eligibility', emp.name + ' — اپنی شادی کی اہلیت')),
      B.kv([
        [pick(lang, 'Service', 'Service', 'سروس'), r.serviceMonths + ' months (' + Math.floor(r.serviceMonths / 12) + 'y ' + (r.serviceMonths % 12) + 'm)'],
        [pick(lang, 'Required', 'Required', 'ضروری'), '3 years'],
        [pick(lang, 'Eligible', 'Eligible', 'اہل'), r.eligible ? 'Yes' : 'Not yet'],
        [pick(lang, 'Benefit if eligible', 'Benefit if eligible', 'مراعات'), (r.benefitType === 'fixed' ? 'Rs. 20,000 fixed (Manager)' : '1 Basic Salary (' + fmtMoney(emp.basic) + ')') + ' + 6 paid marriage leaves']
      ])
    ];
    if (r.eligible) blocks.push(B.ok(pick(lang, 'Eligible — benefit: ' + (r.benefitType === 'fixed' ? 'Rs. 20,000 fixed' : '1 × Basic Salary = ' + fmtMoney(emp.basic)) + ' + 6 paid leaves. Application HR ko submit hogi (main submit nahi karta).', 'Eligible — benefit: ' + (r.benefitType === 'fixed' ? 'Rs. 20,000 fixed' : '1 × Basic Salary = ' + fmtMoney(emp.basic)) + ' + 6 paid leaves.', 'اہل — مراعات: ' + (r.benefitType === 'fixed' ? '20,000 مقررہ' : '1 × بنیادی تنخواہ') + ' + 6 بامعاوضہ چھٹیاں۔')));
    else blocks.push(B.warn(pick(lang, 'Filhal eligible nahi — 3 saal ki service poori hone par eligible honge (remaining ' + (36 - r.serviceMonths) + ' months).', 'Filhal eligible nahi — 3 saal ki service poori hone par eligible honge (remaining ' + (36 - r.serviceMonths) + ' months).', 'فی الحال اہل نہیں — 3 سال مکمل ہونے پر اہل ہوں گے۔')));
    return makeReply(ctx, 'marriage_self', blocks, [src('Marriage benefit — self (user-confirmed)')]);
  };

  H.marriage_sister = function (ctx) {
    var need = needEmp(ctx);
    if (need) return need;
    var lang = ctx.lang, emp = ctx.emp;
    var r = root.HRCalc.marriageSisterDaughter(emp);
    var blocks = [
      B.h(pick(lang, emp.name + ' — sister/daughter marriage eligibility', emp.name + ' — sister/daughter marriage eligibility', emp.name + ' — بہن/بیٹی شادی اہلیت')),
      B.kv([
        [pick(lang, 'Service', 'Service', 'سروس'), r.serviceMonths + ' months (' + Math.floor(r.serviceMonths / 12) + 'y ' + (r.serviceMonths % 12) + 'm)'],
        [pick(lang, 'Next case', 'Next case', 'اگلی صورت'), r.next + (r.next !== 'Exhausted' ? ' (' + r.requiredYears + ' years required)' : '')],
        [pick(lang, 'Benefit', 'Benefit', 'مراعات'), r.next !== 'Exhausted' ? 'Rs. 50,000 + 6 paid leaves' : '—']
      ])
    ];
    if (r.eligible) blocks.push(B.ok(pick(lang, 'Eligible — Rs. 50,000 + 6 paid leaves (pehli/dusri sister/daughter marriage policy ke mutabiq).', 'Eligible — Rs. 50,000 + 6 paid leaves.', 'اہل — 50,000 + 6 بامعاوضہ چھٹیاں۔')));
    else if (r.next === 'Exhausted') blocks.push(B.warn(pick(lang, 'Record ke mutabiq first & second marriage benefit use ho chuka hai — further eligibility ke liye HR se baat karein.', 'Record ke mutabiq first & second marriage benefit use ho chuka hai — further eligibility ke liye HR se baat karein.', 'ریکارڈ کے مطابق پہلی اور دوسری شادی کی مراعات استعمال ہو چکی ہیں — مزید کے لیے HR سے بات کریں۔')));
    else blocks.push(B.warn(pick(lang, 'Filhal eligible nahi — ' + r.requiredYears + ' saal service chahiye (' + r.serviceMonths + ' months abhi).', 'Filhal eligible nahi — ' + r.requiredYears + ' saal service chahiye (' + r.serviceMonths + ' months abhi).', 'فی الحال اہل نہیں — ' + r.requiredYears + ' سال سروس ضروری (' + r.serviceMonths + ' ماہ ابھی)۔')));
    return makeReply(ctx, 'marriage_sister', blocks, [src('Marriage benefit — sister/daughter (user-confirmed)')]);
  };

  /* ---------------- transfer / loans / notice ---------------- */

  H.transfer_history = function (ctx) {
    var lang = ctx.lang;
    var list = (ctx.list || []);
    var rows = DUMMY_DATA.employeeTransfers.filter(function (t) {
      return list.some(function (e) { return e.code === t.employeeCode; });
    }).map(function (t) {
      var e = root.HRStore.findEmployee(t.employeeCode);
      return [t.employeeCode, e ? e.name : '—', root.HRStore.storeName(t.fromStore) + ' → ' + root.HRStore.storeName(t.toStore), t.effectiveDate, t.status, t.basiratThumbTransferred ? 'Yes' : 'Pending'];
    });
    var blocks = [
      B.p(pick(lang, 'Transfer history (aapki team, demo):', 'Transfer history (aapki team, demo):', 'ٹرانسفر تاریخ (آپ کی ٹیم، ڈیمو):'))
    ];
    if (rows.length) blocks.push(B.table(['Code', pick(lang, 'Name', 'Name', 'نام'), 'Transfer', 'Effective', 'Status', 'Basirat thumb'], rows));
    else blocks.push(B.ok(pick(lang, 'Koi transfer record nahi mila.', 'Koi transfer record nahi mila.', 'کوئی ٹرانسفر ریکارڈ نہیں ملا۔')));
    blocks.push(B.note(pick(lang, 'Transfer ke baad new store ka roster apply hota hai aur HR Basirat App se thumb/attendance transfer karta hai. AI transfer change/approve nahi karta.', 'Transfer ke baad new store ka roster apply hota hai aur HR Basirat App se thumb/attendance transfer karta hai. AI transfer change/approve nahi karta.', 'ٹرانسفر کے بعد نئے اسٹور کا روسٹر لاگو اور HR بصیرت ایپ سے تھمب/حاضری منتقل کرتا ہے۔ AI ٹرانسفر تبدیل نہیں کرتا۔')));
    return makeReply(ctx, 'transfer_history', blocks, [src('Transfer history (demo) + Transfer process (confirmed)')]);
  };

  H.notice_deduction = function (ctx) {
    var need = needEmp(ctx);
    var lang = ctx.lang;
    var ent = ctx.ent || {};
    var blocks = [B.h(pick(lang, 'Notice period deduction', 'Notice period deduction', 'نوٹس مدت کٹوتی'))];
    if (!need && ctx.emp) {
      var emp = ctx.emp;
      var req = root.HRCalc.noticeDays(emp);
      var served = ent.days || 0;
      var nd = root.HRCalc.noticeDeduction(emp, served);
      blocks.push(B.kv([
        [pick(lang, 'Designation', 'Designation', 'عہدہ'), emp.designation + ' (' + emp.employeeType + ')'],
        [pick(lang, 'Required notice', 'Required notice', 'مطلوبہ نوٹس'), req + ' days'],
        [pick(lang, 'Served', 'Served', 'پوری کی'), served + ' days'],
        [pick(lang, 'Short', 'Short', 'کم'), nd.short + ' days'],
        [pick(lang, 'Deduction (Gross ÷ 30 × short days)', 'Deduction (Gross ÷ 30 × short days)', 'کٹوتی (Gross ÷ 30 × دن)'), fmtMoney(nd.amount)]
      ]));
      blocks.push(B.formula(fmtMoney(emp.gross) + ' ÷ 30 × ' + nd.short + ' = ' + fmtMoney(nd.amount)));
      blocks.push(B.note(pick(lang, 'Calculation demo hai — actual F&F HR verify karega. Jo employee 6 months se kam sewa me hai, usko "served days" batana hoga.', 'Calculation demo hai — actual F&F HR verify karega. Jo employee 6 months se kam sewa me hai, usko "served days" batana hoga.', 'حساب ڈیمو ہے — حتمی F&F HR تصدیق کرے گا۔')));
    } else if (need && ctx.denied) {
      return deniedBlock(ctx, ctx.denied);
    } else {
      blocks.push(B.p(pick(lang, 'Notice: Store Manager 30 days, Retail Coordinator 30 days, other permanent retail staff 10 days, trainee 1 day. Shortfall par Gross ÷ 30 × short days deduct hoti hai. Employee ka naam batayen to exact calculation kar deta hoon.', 'Notice: Store Manager 30 days, Retail Coordinator 30 days, other permanent retail staff 10 days, trainee 1 day. Shortfall par Gross ÷ 30 × short days deduct hoti hai. Employee ka naam batayen to exact calculation kar deta hoon.', 'نوٹس: SM 30 دن، RC 30 دن، دیگر مستقل 10 دن، ٹرینی 1 دن۔ کمی پر Gross ÷ 30 × دن کٹوتی۔ ملازم کا نام بتائیں تو حساب دوں۔')));
    }
    return makeReply(ctx, 'notice_deduction', blocks, [src('Notice period policy — current (user-confirmed)')]);
  };

  H.escalation = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Main aisa koi HR action/complaint khud create ya forward nahi karta. Aisa case ho jahan record se resolve na ho (attendance galat, deduction galat, roster galat, salary issue), to kindly apne HR representative se contact karein — wo issue verify/correct karenge.',
        'Main aisa koi HR action/complaint khud create ya forward nahi karta. Aisa case ho jahan record se resolve na ho (attendance galat, deduction galat, roster galat, salary issue), to kindly apne HR representative se contact karein — wo issue verify/correct karenge.',
        'میں کوئی HR شکایت/عمل خود نہیں بناتا یا آگے نہیں بھیجتا۔ اگر ریکارڈ سے حل نہ ہو تو اپنے HR نمائندے سے رابطہ کریں۔')),
      B.ul([
        pick(lang, 'Attendance / missing punch discrepancy', 'Attendance / missing punch discrepancy', 'حاضری / پنچ مسنگ فرق'),
        pick(lang, 'Salary ya deduction ka issue', 'Salary ya deduction ka issue', 'تنخواہ یا کٹوتی کا مسئلہ'),
        pick(lang, 'Roster correction', 'Roster correction', 'روسٹر درستی'),
        pick(lang, 'Transfer / leave / loan application aur approval', 'Transfer / leave / loan application aur approval', 'ٹرانسفر / چھٹی / قرض کی درخواست اور منظوری'),
        pick(lang, 'Experience / service letter request', 'Experience / service letter request', 'تجربہ / سروس لیٹر کی درخواست')
      ]),
      B.note(pick(lang, 'Employee record ka koi bhi issue ho to pehle HR representative — AI record ko khud change nahi karta aur na hi guess karta hai.', 'Employee record ka koi bhi issue ho to pehle HR representative — AI record ko khud change nahi karta aur na hi guess karta hai.', 'کسی بھی ریکارڈ کے مسئلے پر HR نمائندے سے رابطہ کریں — AI ریکارڈ خود تبدیل یا اندازہ نہیں کرتا۔'))
    ];
    return makeReply(ctx, 'escalation', blocks, [src('Escalation rule — current (user-confirmed)')]);
  };

  H.fallback = function (ctx) {
    var lang = ctx.lang;
    var blocks = [
      B.p(pick(lang,
        'Is sawal ko main confidently samajh nahi paya. Aap apna sawal thora detail me poochein — masalan:',
        'Is sawal ko main confidently samajh nahi paya. Aap apna sawal thora detail me poochein — masalan:',
        'میں یہ سوال یقینی طور پر نہیں سمجھ سکا۔ براہِ کرم تھوڑی تفصیل سے پوچھیں — مثلاً:')),
      B.ul([
        pick(lang, '"Abdul Jabbar ki salary kam kyun ayi?"', '"Abdul Jabbar ki salary kam kyun ayi?"', '"عبدالجبار کی تنخواہ کم کیوں آئی؟"'),
        pick(lang, '"Mere store mein kis ki attendance issue hai?"', '"Mere store mein kis ki attendance issue hai?"', '"میرے اسٹور میں کس کی حاضری کا مسئلہ ہے؟"'),
        pick(lang, '"PF/CF loan eligibility kya hai?"', '"PF/CF loan eligibility kya hai?"', '"PF/CF قرض کی اہلیت کیا ہے؟"'),
        pick(lang, '"Family leave kab milti hai?"', '"Family leave kab milti hai?"', '"فیملی چھٹی کب ملتی ہے؟"'),
        pick(lang, '"Merai team ki leave balance dikhao"', '"Meri team ki leave balance dikhao"', '"میری ٹیم کا چھٹی بیلنس دکھاؤ"')
      ]),
      B.note(pick(lang,
        'Agar ye kisi aisi policy/cheez ke baare me hai jo abhi confirm nahi, to main guess nahi karunga — "kya pending hai" poochein ya HR representative se confirm karein.',
        'Agar ye kisi aisi policy/cheez ke baare me hai jo abhi confirm nahi, to main guess nahi karunga — "kya pending hai" poochein ya HR representative se confirm karein.',
        'اگر یہ کسی غیر مصدقہ پالیسی کے بارے میں ہے تو میں اندازہ نہیں لگاؤں گا — "kya pending hai" پوچھیں یا HR سے تصدیق کریں۔'))
    ];
    return makeReply(ctx, 'fallback', blocks, [], {
      quickActions: [
        { label: 'What can you do?', q: 'what can you do' },
        { label: 'Policies', q: 'policies kya hain' },
        { label: 'Pending', q: 'kya pending hai' }
      ]
    });
  };

  /* document analysis handler is in document-engine.js; attach at runtime */
  H.document_analysis = function (ctx) {
    if (root.DocEngine && root.DocEngine.handle) return root.DocEngine.handle(ctx);
    return makeReply(ctx, 'document_analysis', [
      B.p(pick(ctx.lang, 'Document analysis ke liye file attach karein (salary sheet / attendance sheet .xlsx ya .csv), ya table paste karein.', 'Document analysis ke liye file attach karein (salary sheet / attendance sheet .xlsx ya .csv), ya table paste karein.', 'دستاویز کے تجزیے کے لیے فائل اٹیچ کریں یا ٹیبل پیسٹ کریں۔'))
    ], []);
  };

  /* ================================================================== */
  /* ROUTER / ASK                                                        */
  /* ================================================================== */

  function route(intent) {
    return H[intent] || H.fallback;
  }

  function makeState() {
    return { lastEmpCode: null, lastIntent: null, lastPeriod: null };
  }

  /**
   * ask(session, state, input, opts)
   *   session: { role:'manager'|'hr', code, name, title }
   *   state: conversation state (mutated)
   *   opts.attachment: parsed doc summary (optional)
   */
  function ask(session, state, input, opts) {
    opts = opts || {};
    state = state || makeState();
    var text = String(input || '').trim();
    var lang = root.NLU.detectLanguage(text);
    var canon = root.NLU.canonicalize(text);
    var ent = root.NLU.extract(canon, text);
    var cls = root.NLU.classify(canon);

    var intent = cls.intent;
    var ctx = core.buildContext(session, state, text, canon, ent, intent);
    ctx.lang = lang;
    ctx.canon = canon;
    ctx.ent = ent;
    ctx.raw = text;

    // Policy vs balance: "annual leaves kitni hoti hain" jaisa general sawal
    // (koi employee/pronoun context nahi) -> policy answer, not "which employee".
    if (intent === 'leave_balance' && !ctx.emp && !ctx.denied && !ctx.ambiguous && !ctx.own) {
      intent = 'leave_policy';
    }

    // attachment overrides route if present
    if (opts.attachment) {
      intent = 'document_analysis';
      ctx.attachment = opts.attachment;
      ctx.emp = null; ctx.denied = null; ctx.ambiguous = null;
    }

    var EMP_SPECIFIC = {
      salary_summary: 1, deduction_explain: 1, commission_calc: 1, leave_balance: 1, leave_apply: 1,
      leave_family_eligibility: 1, leave_encashment: 1, attendance_summary: 1, employee_profile: 1,
      loan_status: 1, pfcf_calc: 1, advance_calc: 1, marriage_self: 1, marriage_sister: 1,
      roster: 1, late_impact: 1, notice_deduction: 1, transfer_history: 1, attendance_issues_team: 1
    };
    var handler = route(intent);
    var reply;
    // Employee Master (real data) me profile hai lekin attendance/payroll/leave
    // records load nahi — in intents par honest "record loaded nahi" reply.
    var DATA_DEPENDENT = {
      attendance_summary: 1, deduction_explain: 1, salary_summary: 1, commission_calc: 1,
      leave_balance: 1, leave_encashment: 1, roster: 1, loan_status: 1, late_impact: 1,
      notice_deduction: 1, pfcf_calc: 1, advance_calc: 1, marriage_self: 1, marriage_sister: 1,
      deduction_carton: 1, deduction_inventory: 1, attendance_issues_team: 1
    };
    try {
      if (ctx.denied) {
        reply = core.deniedBlock(ctx, ctx.denied);
      } else if (ctx.unknownNameToken && EMP_SPECIFIC[intent] && !ctx.emp && !ctx.ambiguous) {
        reply = core.unknownEmployeeBlock(ctx, ctx.unknownNameToken);
      } else if (ctx.emp && ctx.emp.masterOnly && DATA_DEPENDENT[intent] && !ctx.attachment) {
        reply = profileOnlyBlock(ctx, ctx.emp, intent === 'leave_balance' || intent === 'leave_encashment' ? 'leave' :
          (intent === 'pfcf_calc' || intent === 'advance_calc' || intent === 'loan_status' ? 'PF/CF / loan / advance' :
            (intent === 'roster' ? 'roster' : 'attendance / salary')));
      } else {
        reply = handler(ctx);
      }
    } catch (err) {
      reply = makeReply(ctx, intent, [
        B.warn('Engine error: ' + (err && err.message ? err.message : String(err))),
        B.note('Kindly apne HR representative se contact karein.')
      ], []);
    }

    // state update
    if (reply.employee) state.lastEmpCode = reply.employee;
    if (reply.period) state.lastPeriod = reply.period;
    state.lastIntent = intent;
    state.lastLang = lang;

    reply.meta = {
      intent: intent,
      canon: canon,
      lang: lang,
      period: ctx.period,
      role: session.role,
      scopeStores: root.HRStore.accessibleStores(session, ctx.period),
      demoToday: CONFIG.demo.today
    };
    return reply;
  }

  root.HREngine = {
    ask: ask,
    route: route,
    makeState: makeState,
    handlers: H,
    _nlu: root.NLU,
    _calc: root.HRCalc
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = root.HREngine;
})(typeof window !== 'undefined' ? window : globalThis);
