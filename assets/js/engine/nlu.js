/* =====================================================================
 * Stylo Retail HR Assistant — NLU (language detect + canonicalise + intent)
 * ---------------------------------------------------------------------
 * NO external API / NO server. 100% offline deterministic rules.
 * Supports: English, Roman Urdu, Urdu script (and mixed).
 * ===================================================================== */
(function (root) {
  'use strict';

  /* ---------------- Urdu script content-word map ---------------- */
  var URDU_MAP = {
    'چھٹی': 'leave', 'چھٹیاں': 'leave', 'چھٹیوں': 'leave', 'چھٹیون': 'leave', 'رخصت': 'leave', 'چھٹياں': 'leave', 'چھٹياں': 'leave', 'چھٹیاں': 'leave', 'چھٹیٔں': 'leave',
    'سالانہ': 'annual', 'فیملی': 'family', 'فیملیلیو': 'family',
    'تنخواہ': 'salary', 'تنخوا': 'salary', 'تنخواہیں': 'salary', 'تنخواہوں': 'salary', 'پگار': 'salary',
    'کٹوتی': 'deduction', 'کٹوتیاں': 'deduction', 'کٹ': 'deduction', 'کاٹ': 'deduction', 'کٹوتیوں': 'deduction',
    'دیر': 'late', 'لیٹ': 'late', 'تاخیر': 'late',
    'غیر': 'absent', 'غیرحاضری': 'absent', 'غائب': 'absent', 'اناؤنس': 'absent',
    'حاضری': 'attendance', 'پنچ': 'punch', 'تھمب': 'punch', 'مشین': 'punch',
    'ئاتھ': 'punch',
    'قرض': 'loan', 'قرضہ': 'loan', 'ایڈوانس': 'advance', 'پیشگی': 'advance',
    'شادی': 'marriage', 'نکاح': 'marriage', 'بیاہ': 'marriage',
    'تبادلہ': 'transfer', 'ٹرانسفر': 'transfer', 'منتقلی': 'transfer',
    'استعفی': 'resignation', 'استعفا': 'resignation', 'استعفے': 'resignation',
    'نوٹس': 'notice', 'پالیسی': 'policy', 'پالیسیاں': 'policy', 'قاعدہ': 'rule', 'قواعد': 'rule', 'اصول': 'rule',
    'پرانی': 'old', 'پرانا': 'old', 'پرانیوں': 'old', 'پہلے': 'old', 'سابقہ': 'old',
    'کمیشن': 'commission', 'بونس': 'bonus', 'رمضان': 'ramzan', 'سحری': 'sehri', 'افطاری': 'iftari',
    'طبی': 'medical', 'میڈیکل': 'medical', 'صحت': 'medical', 'بیماری': 'medical', 'ہسپتال': 'hospital', 'زچگی': 'maternity',
    'بھرتی': 'hiring', 'ہائرنگ': 'hiring', 'نئی': 'new', 'نیا': 'new', 'نئے': 'new',
    'ترقی': 'promotion', 'انکریمنٹ': 'increment', 'اضافہ': 'increment',
    'کتنی': 'howmany', 'کتنے': 'howmany', 'کتنا': 'howmany', 'کتنہ': 'howmany',
    'کیسے': 'howto', 'کیسئ': 'howto', 'طریقہ': 'process', 'طریقہء': 'process', 'طریقہکار': 'process',
    'کیا': 'what', 'کیوں': 'why', 'کب': 'when', 'کہاں': 'where', 'کون': 'who', 'کونسا': 'which', 'کونسی': 'which', 'کونسے': 'which',
    'میری': 'my', 'میرا': 'my', 'میرے': 'my', 'اپنی': 'my', 'اپنا': 'my', 'اپنے': 'my', 'ہمارا': 'our', 'ہماری': 'our', 'ہمارے': 'our',
    'بتائیں': 'tell', 'بتاؤ': 'tell', 'بتا': 'tell', 'بتادیں': 'tell', 'سمجھائیں': 'explain', 'سمجھاؤ': 'explain', 'وضاحت': 'explain',
    'دکھائیں': 'show', 'دکھاؤ': 'show', 'چاہیے': 'want', 'چاہتا': 'want', 'چاہتی': 'want',
    'پیسے': 'money', 'پیسہ': 'money', 'رقم': 'amount', 'روپے': 'rs', 'ہزار': 'thousand',
    'دن': 'days', 'مہینہ': 'month', 'مہینے': 'month', 'مہینےمیں': 'month', 'سال': 'year', 'سالہ': 'year',
    'روزانہ': 'daily', 'ماہانہ': 'monthly', 'ہفتہ': 'weeklyoff', 'ہفتے': 'weeklyoff',
    'چھٹیوںکا': 'leave', 'کام': 'work', 'کرنے': 'work', 'کرنا': 'work', 'کرے': 'work', 'کی': 'of', 'کا': 'of', 'کے': 'of', 'کو': 'to', 'سے': 'from', 'میں': 'in',
    'کیاہے': 'what', 'ہے': 'is', 'ہیں': 'are', 'تھی': 'was', 'تھا': 'was', 'ہوگی': 'willbe', 'ہوگا': 'willbe', 'ملے': 'get', 'ملےگا': 'get', 'ملےگی': 'get', 'ملتی': 'get', 'ملتا': 'get',
    'نہیں': 'not', 'نہ': 'not', 'کریں': 'do', 'کرو': 'do', 'کریں۔': 'do',
    'تجربہ': 'experience', 'سروس': 'service', 'دستاویز': 'document', 'خط': 'letter', 'سرٹیفکیٹ': 'letter',
    'بچہ': 'baby', 'بچے': 'baby', 'پیدائش': 'baby', 'وفات': 'death', 'انتقال': 'death', 'موت': 'death',
    'سفری': 'travel', 'سفر': 'travel',
    'پروبی': 'probation', 'ٹریننگ': 'training', 'رہائش': 'housing', 'طبی الاؤنس': 'medicalallowance', 'الاؤنس': 'allowance',
    'انکم': 'income', 'ٹیکس': 'tax', 'ایوبی': 'eobi', 'پسی': 'pessi', 'جوبلی': 'jubilee',
    'کارٹن': 'carton', 'انوینٹری': 'inventory',
    'چوری': 'lost', 'گم': 'lost', 'نقصان': 'damaged', 'ٹوٹ': 'damaged',
    'شکایت': 'complaint', 'رابطہ': 'contact', 'رابطہکریں': 'contact', 'ایچ': 'hr', 'آر': 'hr',
    'صبح': 'morning', 'شام': 'evening', 'ٹائم': 'timing', 'شفٹ': 'shift',
    'پیدا': 'baby', 'بیٹی': 'daughter', 'بیٹیاں': 'daughter', 'بہن': 'sister', 'بہنیں': 'sister', 'بھائی': 'brother',
    'خود': 'self', 'اپنی شادی': 'self marriage',
    'زائد': 'more', 'زیادہ': 'more', 'کم': 'less', 'سرفہرست': 'top',
    'آج': 'today', 'کل': 'yesterday', 'پچھلے': 'last', 'گزشتہ': 'last', 'اس': 'this', 'موجودہ': 'current',
    'اصل': 'basic', 'بنیادی': 'basic', 'مجموعی': 'gross', 'خالص': 'net',
    'سلام': 'greeting', 'السلام': 'greeting', 'علیکم': 'greeting', 'وعلیکم': 'greeting', 'صبح': 'greeting', 'شام': 'greeting',
    'شکریہ': 'thanks', 'خداحافظ': 'bye', 'خدا': 'bye', 'حافظ': 'bye',
    'ٹیم': 'team', 'اسٹاف': 'staff', 'ملازمین': 'employees', 'ملازم': 'employee', 'سب': 'all', 'تمام': 'all',
    'فائل': 'file', 'لیٹر': 'letter', 'سرٹیفکیٹ': 'letter', 'ڈیٹا': 'details',
    'کتنے': 'howmany', 'کتنی': 'howmany', 'کتنہ': 'howmany',
    'تفصیل': 'details', 'رپورٹ': 'report', 'خرابی': 'issue', 'مسئلہ': 'issue', 'مسئلے': 'issue',
    'بیماری': 'medical', 'ڈاکٹر': 'medical', 'ادویات': 'medical',
    'چھٹی': 'leave', 'چھٹیاں': 'leave', 'رخصت': 'leave', 'فیملی': 'family', 'سالانہ': 'annual',
    'شراکت': 'contribution', 'قسط': 'installment', 'اقساط': 'installment', 'واپسی': 'repayment',
    'آخری': 'last', 'پچھلے': 'last', 'گزشتہ': 'last', 'موجودہ': 'current', 'موجود': 'current',
    'کم': 'less', 'زیادہ': 'more', 'سبسے': 'most'
  };

  /* ---------------- Roman Urdu word-level map ---------------- */
  var RO_MAP = {
    'chutti': 'leave', 'chhutti': 'leave', 'chhutii': 'leave', 'chuti': 'leave', 'chhuti': 'leave', 'chutty': 'leave', 'chhutian': 'leave', 'chuttiyan': 'leave', 'chutiyan': 'leave', 'leave': 'leave', 'leaves': 'leave', 'leavs': 'leave', 'chhuttiyan': 'leave',
    'tankhwah': 'salary', 'tankha': 'salary', 'tankhwa': 'salary', 'tankhwaah': 'salary', 'tanxwa': 'salary', 'salry': 'salary', 'salar': 'salary', 'salary': 'salary', 'salaries': 'salary', 'pay': 'salary', 'pagar': 'salary', 'tankhwah': 'salary', 'tankhaa': 'salary',
    'katoti': 'deduction', 'katauti': 'deduction', 'katautiya': 'deduction', 'katoti': 'deduction', 'kata': 'deduction', 'kati': 'deduction', 'katai': 'deduction', 'kategi': 'deduction', 'katega': 'deduction', 'katay': 'deduction', 'katna': 'deduction', 'katta': 'deduction', 'deduct': 'deduction', 'deducted': 'deduction', 'deduction': 'deduction', 'deductions': 'deduction', 'kaat': 'deduction', 'kat': 'deduction',
    'der': 'late', 'deri': 'late', 'derii': 'late', 'late': 'late', 'latecoming': 'late', 'latecoming': 'late',
    'ghair': 'absent', 'gair': 'absent', 'gairhazir': 'absent', 'ghairhazir': 'absent', 'hazri': 'attendance', 'haziri': 'attendance', 'hazir': 'attendance', 'atendance': 'attendance', 'attendance': 'attendance', 'absent': 'absent', 'absence': 'absent', 'absentee': 'absent',
    'punch': 'punch', 'punching': 'punch', 'thumb': 'punch', 'thumbprint': 'punch', 'machine': 'punch', 'enroll': 'punch',
    'shadi': 'marriage', 'shaadi': 'marriage', 'shadii': 'marriage', 'shaadii': 'marriage', 'marriage': 'marriage', 'nikah': 'marriage', 'shadi': 'marriage',
    'transfer': 'transfer', 'tabadla': 'transfer', 'tabadlaa': 'transfer', 'tabdeeli': 'transfer', 'tabdeelee': 'transfer', 'badli': 'transfer', 'badlee': 'transfer',
    'istifa': 'resignation', 'istifaa': 'resignation', 'istefa': 'resignation', 'resign': 'resignation', 'resignation': 'resignation', 'chhordiya': 'resignation', 'chhoda': 'resignation', 'chor': 'resignation', 'chhoot': 'resignation', 'chhut': 'resignation',
    'notice': 'notice', 'noticeperiod': 'notice',
    'policy': 'policy', 'policies': 'policy', 'niyam': 'policy', 'niyum': 'policy', 'rule': 'policy', 'rules': 'policy', 'usool': 'policy', 'qanoon': 'policy', 'qaiday': 'policy', 'qawaid': 'policy',
    'purani': 'old', 'purana': 'old', 'purane': 'old', 'purany': 'old', 'puranii': 'old', 'pehle': 'old', 'pehly': 'old', 'pehli': 'old', 'legacy': 'old', 'old': 'old', 'previous': 'old', 'sabiq': 'old', 'guzishta': 'old',
    'commission': 'commission', 'commision': 'commission', 'comission': 'commission', 'kamishan': 'commission', 'commission%': 'commission',
    'bonus': 'bonus', 'ramzan': 'ramzan', 'ramadan': 'ramzan', 'sehri': 'sehri', 'seheri': 'sehri', 'iftari': 'iftari', 'iftar': 'iftari',
    'medical': 'medical', 'pessi': 'pessi', 'pesi': 'pessi', 'jubilee': 'jubilee', 'jubli': 'jubilee', 'health': 'medical', 'sehat': 'medical', 'hospital': 'hospital', 'maternity': 'maternity', 'ilaj': 'medical',
    'letter': 'letter', 'letters': 'letter', 'certificate': 'letter', 'experience': 'experience', 'serviceletter': 'serviceletter', 'experiencelater': 'letter', 'experienceletter': 'experienceletter',
    'hiring': 'hiring', 'bharti': 'hiring', 'bhurti': 'hiring', 'newhire': 'newhire', 'onboarding': 'onboarding', 'interview': 'interview', 'trial': 'trial', 'joining': 'joining', 'join': 'joining', 'code': 'code',
    'promotion': 'promotion', 'promotions': 'promotion', 'tarakki': 'promotion', 'taraqi': 'promotion', 'increment': 'increment', 'increment': 'increment', 'increament': 'increment', 'barkat': 'increment',
    'kitni': 'howmany', 'kitne': 'howmany', 'kitna': 'howmany', 'kitnay': 'howmany', 'kitnii': 'howmany', 'kinni': 'howmany', 'kam': 'less', 'ziada': 'more', 'zyada': 'more', 'ziyada': 'more', 'sabse': 'most', 'sabsezyada': 'most', 'maximum': 'max', 'max': 'max',
    'kaise': 'howto', 'kese': 'howto', 'kaisy': 'howto', 'kaisay': 'howto', 'kase': 'howto', 'tarika': 'process', 'tareeqa': 'process', 'tariqa': 'process', 'tareka': 'process', 'process': 'process', 'procedure': 'process',
    'kyun': 'why', 'kyu': 'why', 'kiu': 'why', 'kyon': 'why', 'keyun': 'why', 'why': 'why', 'kya': 'what', 'kia': 'what', 'kyaa': 'what',
    'mera': 'my', 'meri': 'my', 'mere': 'my', 'meray': 'my', 'apna': 'my', 'apni': 'my', 'apne': 'my', 'apnay': 'my', 'mery': 'my',
    'batao': 'tell', 'bataen': 'tell', 'bataein': 'tell', 'btao': 'tell', 'bata': 'tell', 'bataye': 'tell', 'batayen': 'tell', 'batai': 'tell', 'bataiye': 'tell', 'batado': 'tell', 'batade': 'tell', 'samjhao': 'explain', 'samjha': 'explain', 'samjhaye': 'explain', 'samjhaen': 'explain', 'explain': 'explain', 'bta': 'tell',
    'hr': 'hr', 'escalation': 'escalate', 'escalate': 'escalate', 'complaint': 'complaint', 'complaint': 'complaint', 'shikayat': 'complaint', 'shikayt': 'complaint', 'report': 'complaint', 'sikayat': 'complaint',
    'team': 'team', 'staff': 'staff', 'employees': 'employees', 'employee': 'employee', 'employes': 'employees', 'subordinates': 'team', 'subordinate': 'team', 'workers': 'employees', 'log': 'people', 'banda': 'people', 'bande': 'people',
    'paisa': 'money', 'paise': 'money', 'paisay': 'money', 'pesa': 'money', 'pesay': 'money', 'rupees': 'rs', 'rupay': 'rs', 'rupee': 'rs', 'rs': 'rs',
    'loan': 'loan', 'loans': 'loan', 'qarz': 'loan', 'karza': 'loan', 'karz': 'loan', 'udhar': 'loan', 'udhaar': 'loan', 'advance': 'advance', 'advances': 'advance',
    'off': 'weeklyoff', 'offday': 'weeklyoff', 'offdays': 'weeklyoff', 'weeklyoff': 'weeklyoff', 'weeklyoff': 'weeklyoff', 'hafta': 'weeklyoff', 'haftay': 'weeklyoff', 'haftayme': 'weeklyoff',
    'roster': 'roster', 'rosters': 'roster', 'shift': 'shift', 'shifts': 'shift', 'duty': 'duty', 'timing': 'timing', 'timings': 'timing', 'schedule': 'roster', 'chutti': 'leave',
    'final': 'final', 'settlement': 'settlement', 'fnf': 'settlement', 'ff': 'settlement', 'fullandfinal': 'settlement',
    'encashment': 'encashment', 'encash': 'encashment', 'enchashment': 'encashment', 'encasment': 'encashment',
    'carry': 'carry', 'forward': 'forward',
    'aaj': 'today', 'abhi': 'now', 'current': 'current', 'pichle': 'last', 'pichla': 'last', 'pichly': 'last', 'last': 'last', 'this': 'this', 'is': 'this', 'iss': 'this', 'guzishta': 'last', 'guzray': 'last',
    'month': 'month', 'mahina': 'month', 'mahine': 'month', 'mahinay': 'month', 'mah': 'month', 'mahineka': 'month',
    'saal': 'year', 'sal': 'year', 'saal': 'year', 'years': 'year', 'year': 'year', 'baras': 'year', 'bars': 'year',
    'din': 'days', 'day': 'day', 'days': 'days',
    'kaam': 'work', 'worked': 'work', 'kiya': 'work', 'ki': 'work',
    'tenure': 'service', 'service': 'service', 'naukri': 'service',
    'designation': 'designation', 'ohda': 'designation', 'ohdaa': 'designation', 'post': 'designation', 'position': 'designation',
    'profile': 'profile', 'details': 'details', 'detail': 'details', 'maloomat': 'details', 'malumat': 'details', 'info': 'details', 'information': 'details',
    'early': 'early', 'jaldi': 'early', 'jaldii': 'early',
    'baby': 'baby', 'bacha': 'baby', 'bachay': 'baby', 'bachcha': 'baby', 'paidaish': 'baby', 'pedaish': 'baby', 'paida': 'baby',
    'death': 'death', 'wafat': 'death', 'maut': 'death', 'intiqal': 'death', 'fout': 'death',
    'sister': 'sister', 'behen': 'sister', 'bahen': 'sister', 'bhen': 'sister', 'behno': 'sister', 'daughter': 'daughter', 'beti': 'daughter', 'baiti': 'daughter', 'betiyo': 'daughter', 'bety': 'daughter',
    'self': 'self', 'khud': 'self', 'apni': 'my', 'own': 'self',
    'kis': 'who', 'kiski': 'who', 'kisko': 'who', 'kaun': 'who', 'kon': 'who', 'koun': 'who', 'kaunsi': 'which', 'konsi': 'which', 'konsa': 'which', 'kaunsa': 'which', 'which': 'which', 'who': 'who',
    'kab': 'when', 'kahan': 'where', 'kaha': 'where', 'kabtak': 'when', 'kabse': 'when',
    'problem': 'issue', 'issue': 'issue', 'issues': 'issue', 'masla': 'issue', 'masla': 'issue', 'masail': 'issue', 'problematic': 'issue', 'mushkil': 'issue', 'dikkat': 'issue', 'dikkat': 'issue', 'issue': 'issue',
    'hai': 'is', 'hain': 'are', 'ho': 'be', 'hoga': 'willbe', 'hogi': 'willbe', 'hongi': 'willbe', 'honge': 'willbe', 'hua': 'happened', 'hui': 'happened', 'huay': 'happened', 'hue': 'happened',
    'aya': 'came', 'ayi': 'came', 'aai': 'came', 'ayee': 'came', 'aaya': 'came', 'aa': 'came',
    'milegi': 'get', 'milega': 'get', 'milta': 'get', 'milti': 'get', 'milen': 'get', 'mile': 'get', 'milay': 'get', 'milaygi': 'get', 'milayga': 'get',
    'nahi': 'not', 'nahin': 'not', 'nhi': 'not', 'na': 'not', 'mat': 'not',
    'karna': 'do', 'karo': 'do', 'karen': 'do', 'karein': 'do', 'kare': 'do', 'kro': 'do', 'krna': 'do', 'kruga': 'do', 'krun': 'do', 'karun': 'do', 'karu': 'do', 'karwaun': 'do', 'karwana': 'do', 'karwain': 'do', 'karwaein': 'do', 'karwa': 'do',
    'chahiye': 'want', 'chahta': 'want', 'chahti': 'want', 'chahte': 'want', 'chahey': 'want', 'chahie': 'want',
    'batao': 'tell', 'bataein': 'tell', 'btaein': 'tell', 'check': 'check', 'dekhna': 'check', 'dekho': 'check', 'dekh': 'check', 'dekhein': 'check', 'dekhain': 'check', 'dikhao': 'show', 'dikha': 'show', 'show': 'show', 'list': 'list', 'lao': 'show',
    'documents': 'document', 'document': 'document', 'file': 'file', 'upload': 'upload', 'sheet': 'sheet', 'excel': 'excel', 'pdf': 'pdf',
    'starting': 'starting', 'start': 'start', 'pehla': 'first', 'first': 'first', 'second': 'second', 'doosra': 'second', 'dusra': 'second', 'dusri': 'second', 'doosri': 'second',
    'shadi': 'marriage', 'byah': 'marriage', 'rishta': 'marriage',
    'haan': 'yes', 'han': 'yes', 'ji': 'yes', 'yes': 'yes', 'theek': 'ok', 'ok': 'ok', 'acha': 'ok', 'achha': 'ok', 'thik': 'ok',
    'salam': 'greeting', 'salaam': 'greeting', 'assalam': 'greeting', 'assalamualaikum': 'greeting', 'hello': 'greeting', 'hi': 'greeting', 'hey': 'greeting', 'adaab': 'greeting',
    'shukriya': 'thanks', 'thanks': 'thanks', 'thank': 'thanks', 'jazakallah': 'thanks', 'thanx': 'thanks',
    'khuda': 'bye', 'hafiz': 'bye', 'bye': 'bye', 'goodbye': 'bye', 'allahhafiz': 'bye',
    'koi': 'any', 'kuch': 'any', 'baat': 'thing', 'cheez': 'thing', 'cheezen': 'things', 'cheezon': 'things', 'cheezain': 'things', 'sab': 'all', 'tamam': 'all', 'sari': 'all', 'saari': 'all', 'sabhi': 'all',
    'batao': 'tell', 'bata': 'tell', 'wala': 'of', 'wali': 'of', 'walay': 'of', 'ka': 'of', 'ki': 'of', 'ke': 'of', 'ko': 'to', 'se': 'from', 'me': 'in', 'mein': 'in', 'main': 'in', 'mein': 'in', 'par': 'on', 'aur': 'and', 'ya': 'or', 'tha': 'was', 'thi': 'was', 'thay': 'were', 'hona': 'be', 'honi': 'be', 'chale': 'going', 'chal': 'going', 'raha': 'going', 'rahi': 'going', 'rahe': 'going', 'gaya': 'happened', 'gayi': 'happened', 'gaye': 'happened', 'liye': 'for', 'liya': 'taken', 'li': 'taken', 'diya': 'given', 'di': 'given', 'dijiye': 'give', 'dena': 'give', 'dein': 'give', 'de': 'give',
    'bhai': 'bhai', 'yaar': 'yaar', 'bro': 'yaar', 'bhai': 'yaar', 'yr': 'yaar', 'yar': 'yaar', 'plz': 'please', 'pls': 'please', 'please': 'please', 'meharbani': 'please', 'baraye': 'please', 'mehrbani': 'please', 'kindly': 'please',
    'salarysheet': 'salarysheet', 'attendance sheet': 'attendancesheet', 'attendancesheet': 'attendancesheet', 'salarysheet': 'salarysheet', 'sheet': 'sheet',
    'pay': 'salary', 'slip': 'slip', 'payslip': 'payslip', 'payslip': 'payslip', 'salaryslip': 'payslip',
    'tax': 'tax', 'eobi': 'eobi', 'income': 'income', 'carton': 'carton', 'inventory': 'inventory', 'stock': 'inventory',
    'damage': 'damaged', 'damaged': 'damaged', 'toota': 'damaged', 'tooti': 'damaged', 'gum': 'lost', 'gaya': 'happened', 'khoya': 'lost', 'lost': 'lost',
    'deduction': 'deduction', 'deduc': 'deduction', 'minus': 'deduction', 'less': 'less', 'kam': 'less', 'kum': 'less', 'reduce': 'less', 'reduced': 'less', 'reduction': 'less', 'low': 'less', 'short': 'less',
    'percent': 'percent', 'percentage': 'percent', 'prcent': 'percent', 'rate': 'rate', 'rates': 'rate', 'ratio': 'percent',
    'basic': 'basic', 'gross': 'gross', 'net': 'net', 'allowance': 'allowance', 'allowances': 'allowance', 'housing': 'housing', 'bhatta': 'allowance', 'bhata': 'allowance',
    'amount': 'amount', 'raqam': 'amount', 'hisaab': 'calc', 'hisab': 'calc', 'calculate': 'calc', 'calculation': 'calc', 'calc': 'calc', 'nikalo': 'calc', 'nikal': 'calc', 'lagao': 'calc',
    'hafte': 'weeklyoff', 'haftay': 'weeklyoff', 'hafta': 'weeklyoff', 'weekly': 'weeklyoff', 'weeklyoff': 'weeklyoff',
    'chhutti': 'leave', 'chhutiyan': 'leave', 'chuthi': 'leave', 'chothi': 'leave',
    'jo': 'who', 'jo': 'who', 'jiski': 'who', 'jisne': 'who', 'jin': 'who', 'jinke': 'who'
  };

  var ROMAN_MARKERS = ['kya', 'kia', 'kyun', 'kyu', 'kiu', 'kyon', 'meri', 'mera', 'mere', 'meray', 'mery', 'apna', 'apni', 'apne', 'batao', 'bataen', 'bataein', 'btao', 'hai', 'hain', 'hoon', 'ho', 'ka', 'ki', 'ke', 'ko', 'se', 'mein', 'me', 'nahi', 'nahin', 'nhi', 'karna', 'karo', 'karen', 'karein', 'kaise', 'kese', 'kaisy', 'kitna', 'kitni', 'kitne', 'kab', 'kahan', 'kis', 'kiski', 'kisko', 'kaun', 'kon', 'konsi', 'konsa', 'chutti', 'chhutti', 'tankhwah', 'tankha', 'shadi', 'shaadi', 'hogi', 'hoga', 'hui', 'hua', 'aya', 'ayi', 'aai', 'milegi', 'milega', 'milta', 'milti', 'bata', 'bataye', 'samjhao', 'karwa', 'karwana', 'karwain', 'ghar', 'yaar', 'bhai', 'acha', 'achha', 'theek', 'thik', 'shukriya', 'salam', 'assalam', 'kaam', 'kiya', 'tha', 'thi', 'main', 'abhi', 'aaj', 'pichle', 'pichla', 'guzishta', 'mahina', 'mahine', 'saal', 'din', 'jaldi', 'wala', 'wali', 'walay', 'inko', 'unko', 'usko', 'uska', 'uski', 'unka', 'unki', 'inke', 'wapis', 'wapas', 'kabtak', 'kabse', 'kitnay', 'kitnii', 'kinni', 'nikalo', 'hisaab', 'hisab', 'deduct', 'katta', 'kati', 'kata', 'katai', 'jiski', 'jisne', 'jinke', 'plz', 'bataiye', 'bataie', 'chahie', 'chahiye', 'chahta', 'chahti', 'kruga', 'karun', 'krun', 'kro', 'krna', 'milay', 'milaygi', 'milayga', 'hai.', 'koi', 'kuch', 'sab', 'sabhi', 'saari', 'sari', 'banda', 'bande', 'log', 'paisa', 'paise', 'paisay', 'rupay', 'rupees', 'sirf', 'bhi', 'hi', 'to', 'phir', 'fir', 'hota', 'hoti', 'hotay', 'hote', 'detay', 'dete', 'deta', 'deti', 'le', 'lega', 'legi', 'lein', 'ly', 'lo'];

  var URDU_PHRASES = [
    ['پرانی پالیسی', 'old policy'], ['پچھلی پالیسی', 'old policy'], ['گزشتہ پالیسی', 'old policy'],
    ['چھٹی کا بیلنس', 'leave balance'], ['چھٹیوں کا بیلنس', 'leave balance'],
    ['کم کیوں', 'why less'], ['کم کیو', 'why less'], ['کم کیوں آئی', 'why less came'],
    ['فیملی لیو', 'family leave'], ['سالانہ چھٹی', 'annual leave'], ['سالانہ چھٹیاں', 'annual leave'],
    ['آف ڈے', 'weeklyoff'], ['آف ڈے پیمنٹ', 'weeklyoff payment'], ['ہفتہ وار', 'weeklyoff'],
    ['لیٹ کم', 'late'], ['لیٹ', 'late'], ['گھر میں بچہ', 'baby'], ['بچہ ہوا', 'baby'],
    ['تجربہ سرٹیفکیٹ', 'experience letter'], ['سروس سرٹیفکیٹ', 'service letter'], ['تجربہ نامہ', 'experience letter'],
    ['میری شادی', 'self marriage'], ['اپنی شادی', 'self marriage'], ['بہن کی شادی', 'sister marriage'], ['بیٹی کی شادی', 'daughter marriage'],
    ['فائنل سیٹلمنٹ', 'final settlement'], ['فول اینڈ فائنل', 'final settlement'],
    ['کتنے دن', 'howmany days'], ['کتنے مہینے', 'howmany months'], ['کتنے سال', 'howmany years'],
    ['کون سی', 'which'], ['کون سا', 'which'], ['کون کون', 'who list'],
    ['کورٹ', 'court']
  ];

  var RO_PHRASES = [
    [/\b(apni|meri|khud\s*ki|self|own)\s*(shadi|shaadi|marriage|byah)\b/g, 'self marriage'],
    [/\b(shadi|shaadi|marriage)\s*(ho\s*(rahi|raha|rahe)|hui|hai)?\s*(hai)?\s*(apni|khud|meri|mere|self|own)\b/g, 'self marriage'],
    [/(bahan|behen|bahen|bhen|sister|beti|baiti|daughter)\s*(ki|ka|ke)?\s*(shadi|shaadi|marriage)\b/g, 'sister daughter marriage'],
    [/\b(meri|mera|mere|hamari|hamara)\s*(team|staff|subordinates)\b/g, 'my team'],
    [/\b(team|staff)\s*(mein|me|main|kaun|kon|who|list|dikhao|show|kitne|howmany)\b/g, 'team list'],
    [/\bkam\s*(kyun|kyu|kiu|kyon|why)\s*(ayi|ai|aai|aya|ayee|bani|banee|hovi|hui|huyi|huwi|hoi|hai)\b/g, 'why less came'],
    [/\b(kam\s*kyun|kyun\s*kam|why\s*less|why\s*reduced|why\s*low|why\s*short)/g, 'why less'],
    [/\b(is|current|this|iss)\s*(month|mahine|mahina|mah)\b/g, 'this month'],
    [/\b(pichle|pichly|pichla|last|guzishta|guzray)\s*(month|mahine|mahina|mah)\b/g, 'last month'],
    [/\b(chutti|chhutti|chhutii|chuti|leave)\s*(ka|ki|ke)\s*(din|day)\b/g, 'weeklyoff'],
    [/\b(off|off\s*day|offday|off\s*days|weekly\s*off)\s*(ka|ki|ke)\s*(paise|paisa|paisay|payment|money)\b/g, 'weeklyoff payment'],
    [/\b(off|off\s*day|offday|off\s*days)\s*(pe|par|pr|me|mein|on)\s*(kaam|work|kaam\s*kiya|duty)\b/g, 'weeklyoff work'],
    [/\b(experience|service)\s*(letter|later|latter)\b/g, '$1letter'],
    [/\bsalary\s*(sheet|slip)\b/g, 'salarysheet'],
    [/\battendance\s*(sheet|record|report)\b/g, 'attendancesheet'],
    [/\b(loan|qarz|karza|udhar)\s*(ka|ki|ke)?\s*(status|record|kitna|bacha|hai|hisaab)\b/g, 'loan status'],
    [/\bkitni\s*(bachi|bacha|bachi\s*hai|baki|baqi|reh\s*gayi|reh\s*gai|left|remaining)\b/g, 'howmany remaining'],
    [/\bkitna\s*(bacha|bachi|baki|baqi|reh\s*gaya|left|remaining)\b/g, 'howmany remaining'],
    [/\b(reh\s*gayi|reh\s*gai|bachi\s*hui|left|remaining|balance)\b/g, 'remaining'],
    [/\b(kaam\s*pe|kaam\s*par|duty\s*pe|duty\s*par|duty\s*par|kaam\s*pr)\b/g, 'at work'],
    [/\b(4\s*se\s*zyada|4\s*se\s*ziada|more\s*than\s*4|char\s*se\s*zyada)\b/g, 'more than 4'],
    [/\b(kis\s*ne|kisne|kis\s*nay|kon\s*ne|kaun\s*ne)\b/g, 'who'],
    [/\b(dikhao|dikha\s*do|show\s*me|dikha\s*dein)\b/g, 'show'],
    [/\bsab\s*se\s*(zyada|ziada|zada)\b/g, 'most'],
    [/\bsabse\s*(zyada|ziada|zada)\b/g, 'most'],
    [/\b(salary|tankhwah|tankha)\s*(kam|less|kum)\b/g, 'salary less'],
    [/\b(amount|raqam)\s*kitna\b/g, 'amount howmany'],
    [/\b(kitne|kitni|kitna)\s*(din|days)\b/g, 'howmany days'],
    [/\b(kitne|kitni|kitna)\s*(saal|year|years|sal)\b/g, 'howmany years'],
    [/\b(kitne|kitni|kitna)\s*(mahine|month|months)\b/g, 'howmany months'],
    [/\b(meri|mera|mere|apni|apna|apne)\s*(salary|tankhwah|tankha)\b/g, 'my salary'],
    [/\b(meri|mera|mere)\s*(team|staff|employees)\b/g, 'my team'],
    [/\b(mera|mere)\s*(store|shop|branch)\b/g, 'my store'],
    [/\b(uski|uska|uske|unka|unki|unke)\b/g, 'his'],
    [/\b(mera|meri|mere)\s*(kya|kia)\s*(karna|krna)\b/g, 'my what to do'],
    [/\bkya\s*karna\s*(hai|hoga|chahiye|chahie)\b/g, 'what to do'],
    [/\b(kya|kia)\s*karun\b/g, 'what to do'],
    [/\b(kya|kia)\s*kru\b/g, 'what to do'],
    [/\b(salary|tankhwah|tankha)\s*(kaise|kese|kaisy)\s*(nikalti|nikalti\s*hai|ban\s*ti|banti|calculate|hoti)\b/g, 'salary howto calculate'],
    [/\b(commission)\s*(kaise|kese|kaisy)\s*(milta|milti|ban\s*ta|banta|calculate|hoti|hota)\b/g, 'commission howto calculate'],
    [/\b(old|purani|pehle|previous|legacy)\s*(ki|ka|ke)?\s*(policy|niyam|rule|rules)\b/g, 'old policy'],
    [/\b(pehle|pahle)\s*(kya|kia)\s*(tha|thi|hoti|hota)\b/g, 'old what was'],
    [/\b(apply|request|submit)\s*(kaise|kese|kaisy|kab|kahan|kis)\b/g, 'howto apply'],
    [/\b(kaise|kese|kaisy)\s*(apply|request|submit)\b/g, 'howto apply'],
    [/\b(chutti|chhutti|leave|chuti)\s*(kaise|kese|kaisy)\s*(apply|leni|lena|lete)\b/g, 'howto apply leave'],
    [/\b(meri|mera|mere)\s*(sehat|medical)\b/g, 'my medical'],
    [/\b(mera|meri)\s*(loan|qarz|karza|advance)\b/g, 'my loan'],
    [/\b(complain|complaint|shikayat|report)\s*(kaise|kese|kaisy|kahan|kis|kisko|karni|karna)\b/g, 'howto complaint'],
    [/\b(kaise|kese|kaisy)\s*(complain|complaint|shikayat|report)\b/g, 'howto complaint'],
    [/\b(hr|hr\s*se|hr\s*ko)\s*(contact|rabta|baat|email|call)\b/g, 'contact hr'],
    [/\b(contact|rabta)\s*(karna|karun|karu|karein|karen|karwan|karwana)?\s*(hr|kisse|kis\s*se|kis\s*ko|kisko|kahan|kaise|kese)\b/g, 'contact hr'],
    [/\b(mera|meri|mere)\s*issue\s*(hr|hr\s*ko)?\s*(report|escalate|bhejo|bhejna|raise)\b/g, 'escalate hr'],
    [/\b(what|kya|kia)\s*kar\s*sakta\s*(hai|ho|hain|you)\b/g, 'what can you do'],
    [/\b(what|kya|kia)\s*kar\s*sakte\s*(hai|ho|hain|you)\b/g, 'what can you do'],
    [/\bwhat\s*can\s*you\s*do\b/g, 'what can you do']
  ];

  var NAME_URDU = [
    ['عبدالجبار', 'abdul jabbar'], ['عبد الجبار', 'abdul jabbar'], ['عبدل جبار', 'abdul jabbar'],
    ['حمزہ علی', 'hamza ali'], ['حمزہ', 'hamza'], ['سناء یوسف', 'sana yousaf'], ['ثناء یوسف', 'sana yousaf'], ['سناء', 'sana'],
    ['سنا', 'sana'], ['نوید اختر', 'naveed akhtar'], ['نوید', 'naveed'], ['کاشف محمود', 'kashif mehmood'], ['کاشف', 'kashif'],
    ['عریبہ شاہ', 'areeba shah'], ['عریبہ', 'areeba'], ['موسیٰ خان', 'musa khan'], ['موسی', 'musa'],
    ['علی رضا', 'ali raza'], ['علی', 'ali'], ['رضا', 'raza'], ['اویس احمد', 'owais ahmed'], ['اویس', 'owais'],
    ['حنا اسلم', 'hina aslam'], ['حنا', 'hina'], ['زینب بی بی', 'zainab bibi'], ['زینب', 'zainab'],
    ['احمد رضا', 'ahmed raza'], ['احمد', 'ahmed'], ['سعد قریشی', 'saad qureshi'], ['سعد', 'saad'],
    ['ماہم فاطمہ', 'maham fatima'], ['ماہم', 'maham'], ['عمر فاروق', 'umar farooq'], ['عمر', 'umar'],
    ['رابعہ سلطان', 'rabia sultan'], ['رابعہ', 'rabia'], ['جنید اقبال', 'junaid iqbal'], ['جنید', 'junaid'],
    ['وقاص احمد', 'waqas ahmed'], ['وقاص', 'waqas'], ['نادیہ اسلم', 'nadia aslam'], ['نادیہ', 'nadia'],
    ['فرحان سعید', 'farhan saeed'], ['فرحان', 'farhan'], ['اقراء نواز', 'iqra nawaz'], ['اقرہ', 'iqra'],
    ['عادل', 'adeel'], ['بشریٰ کنول', 'bushra kanwal'], ['بشری', 'bushra'], ['حسن جاوید', 'hassan javed'], ['حسن', 'hasan'],
    ['بلال حسین', 'bilal hussain'], ['بلال', 'bilal'], ['مریم زاہد', 'maryam zahid'], ['مریم', 'maryam'],
    ['عدنان شاہ', 'adnan shah'], ['عدنان', 'adnan'], ['رانا عمران', 'rana imran'], ['رانا', 'rana'],
    ['عمران', 'imran'], ['عثمان جاوید', 'usman javed'], ['عثمان', 'usman'], ['عائشہ نور', 'ayesha noor'], ['عائشہ', 'ayesha'],
    ['فیصل خان', 'faisal khan'], ['فیصل', 'faisal'], ['خان', 'khan']
  ];

  function isUrdu(text) {
    var m = String(text).match(/[\u0600-\u06FF]/g);
    return !!(m && m.length >= 2);
  }

  function romanScore(text) {
    var words = String(text).toLowerCase().replace(/[^a-z\s']/g, ' ').split(/\s+/).filter(Boolean);
    var score = 0;
    words.forEach(function (w) {
      if (ROMAN_MARKERS.indexOf(w) >= 0) score++;
      if (RO_MAP[w] && !/[aeiou]{2,}/.test(w) === false) { /* noop, keep simple */ }
    });
    // also count mapped words that are not pure english
    var english = ['the', 'is', 'are', 'what', 'how', 'why', 'when', 'where', 'which', 'who', 'does', 'do', 'can', 'please', 'explain', 'show', 'list', 'my', 'our', 'their', 'his', 'her', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'from', 'with', 'about', 'me', 'i', 'you', 'we', 'they', 'it', 'need', 'want', 'tell', 'give', 'this', 'that', 'these', 'those', 'there', 'have', 'has', 'had'];
    var eng = 0;
    words.forEach(function (w) { if (english.indexOf(w) >= 0) eng++; });
    return { roman: score, english: eng, words: words.length };
  }

  function detectLanguage(text) {
    if (isUrdu(text)) return 'ur';
    var s = romanScore(text);
    if (s.roman >= 1 && s.roman >= Math.max(1, Math.floor(s.english / 2))) return 'roman';
    return 'en';
  }

  function canonicalize(text) {
    var orig = String(text || '').toLowerCase();
    if (/what can you do|what can you help|what can you tell|what do you do/.test(orig)) return 'what can you do';
    if (/kya kya kar sakte|kya kar sakte (ho|hai|hain)|kya kar sakta/.test(orig)) return 'what can you do';
    var t = orig;
    // Urdu script names -> roman name tokens (taake name matching English names par chale)
    if (isUrdu(t)) {
      NAME_URDU.forEach(function (p) { t = t.split(p[0]).join(' ' + p[1] + ' '); });
    }
    // phrases first
    URDU_PHRASES.forEach(function (p) {
      t = t.split(p[0]).join(' ' + p[1] + ' ');
    });
    // urdu word map
    if (isUrdu(t)) {
      var parts = t.split(/\s+/);
      parts = parts.map(function (w) {
        var clean = w.replace(/[،۔؛؟!,.:;?()"']/g, '');
        if (URDU_MAP[w]) return ' ' + URDU_MAP[w] + ' ';
        if (URDU_MAP[clean]) return ' ' + URDU_MAP[clean] + ' ';
        if (clean.length <= 1) return ' ';
        return w;
      });
      t = parts.join(' ');
    }
    // roman phrases
    RO_PHRASES.forEach(function (r) { t = t.replace(r[0], ' ' + r[1] + ' '); });
    // token mapping (roman + english words)
    var toks = t.replace(/[\/\\,\.\;\:\!\?\(\)\[\]\{\}\|\"\'\-\–\—\*\#\&]/g, ' ').split(/\s+/).filter(Boolean);
    var out = toks.map(function (w) {
      if (RO_MAP[w]) return RO_MAP[w];
      return w;
    });
    // remove some stopwords to reduce noise
    var stop = { 'a': 1, 'an': 1, 'the': 1, 'is': 0, 'are': 1, 'am': 1, 'was': 1, 'were': 1, 'be': 1, 'been': 1, 'being': 1, 'of': 1, 'to': 1, 'in': 1, 'on': 1, 'at': 1, 'for': 1, 'with': 1, 'by': 1, 'from': 1, 'and': 1, 'or': 1, 'but': 1, 'so': 1, 'as': 1, 'that': 1, 'this': 1, 'these': 1, 'those': 1, 'it': 1, 'its': 1, 'i': 1, 'me': 1, 'my': 1, 'you': 1, 'your': 1, 'we': 1, 'our': 1, 'they': 1, 'their': 1, 'he': 1, 'she': 1, 'his': 1, 'her': 1, 'them': 1, 'please': 1, 'kindly': 1, 'do': 1, 'does': 1, 'did': 1, 'can': 1, 'could': 1, 'will': 1, 'would': 1, 'should': 1, 'shall': 1, 'may': 1, 'might': 1, 'must': 1, 'have': 1, 'has': 1, 'had': 1, 'there': 1, 'what': 1, 'which': 1, 'who': 0, 'when': 0, 'where': 0, 'why': 0, 'how': 1, 'howto': 0, 'howmany': 0, 'is.': 1, 'be?': 1, 'current': 0, 'this': 1, 'yaar': 1, 'bhai': 1, 'ok': 1, 'yes': 1, 'yah': 1, 'is?': 1, 'happened': 1, 'came': 0, 'get': 0, 'going': 1, 'for': 1, 'any': 1, 'all': 0, 'about': 1, 'tell': 0, 'explain': 0, 'show': 0, 'list': 0, 'check': 0 };
    out = out.filter(function (w) { return !(stop[w] === 1); });
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  /* ---------------- Entity extraction on canonical text ---------------- */
  function extract(canon, original) {
    var e = { numbers: [], minutes: null, occurrences: null, days: null, months: null, years: null, percent: null, dateISO: null, monthHint: null, weekday: null };
    var nums = canon.match(/\b\d+(?:\.\d+)?\b/g) || [];
    e.numbers = nums.map(Number);

    var m;
    if ((m = canon.match(/(\d+)\s*(?:minutes|minute|mins|min)\b/))) e.minutes = Number(m[1]);
    if ((m = canon.match(/(\d+)\s*(?:late|lates|times|dafa|baari|baar)\b/))) e.occurrences = Number(m[1]);
    if ((m = canon.match(/(\d+)\s*(?:days|day|din)\b/))) e.days = Number(m[1]);
    if ((m = canon.match(/(\d+)\s*(?:months|month|mahine|mahina)\b/))) e.months = Number(m[1]);
    if ((m = canon.match(/(\d+)\s*(?:years|year|saal|sal)\b/))) e.years = Number(m[1]);
    if ((m = canon.match(/(\d+(?:\.\d+)?)\s*(?:percent|%|pc)\b/))) e.percent = Number(m[1]);

    // month hints
    if (/\b(nov|november|november|نومبر)\b/.test(canon)) e.monthHint = '2026-11';
    if (/\b(dec|december|دسمبر)\b/.test(canon)) e.monthHint = '2026-12';
    if (/\blast month\b/.test(canon)) e.monthHint = e.monthHint || '2026-11';
    if (/\b(this month|current month|is month)\b/.test(canon)) e.monthHint = e.monthHint || '2026-12';

    // explicit date: 5 december / 5 dec / 05-12 / 5/12
    var monthNames = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
    var mm;
    if ((mm = canon.match(/\b(\d{1,2})\s*(st|nd|rd|th)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/))) {
      var day = Number(mm[1]), mon = monthNames[mm[3]];
      e.dateISO = '2026-' + String(mon).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      e.monthHint = e.dateISO.slice(0, 7);
    } else if ((mm = canon.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/))) {
      var dd = Number(mm[1]), mo = Number(mm[2]);
      if (mo >= 1 && mo <= 12 && dd >= 1 && dd <= 31) {
        e.dateISO = '2026-' + String(mo).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
        e.monthHint = e.dateISO.slice(0, 7);
      }
    }
    return e;
  }

  /* ---------------- Intent classification (ordered rules) ---------------- */
  function classify(c) {
    function has(t) { return t.test(c); }
    function any(arr) { return arr.some(function (t) { return t.test(c); }); }

    var words = c.split(/\s+/).filter(Boolean);
    var wordCount = words.length;
    var onlyGreeting = /^(greeting|hi|hello|hey|salam|salaam|assalam|assalamualaikum|adaab|good morning|good evening)( yes| ok)?$/.test(c);

    // --- conversation social ---
    if (onlyGreeting) return { intent: 'greeting', score: 10 };
    if (any([/^(thanks|thank you|shukriya|jazakallah|thanx)( a lot| very much| v much)?$/])) return { intent: 'thanks', score: 10 };
    if (any([/^(bye|goodbye|khuda hafiz|allah hafiz|see you|good night)$/])) return { intent: 'bye', score: 10 };
    if (any([/what can you do/, /what can you help/, /what all can you/, /what you can do/, /\b(help|capabilities|features|commands)\b/, /what questions/, /kya kya/, /list of.*(features|things)/]) && wordCount <= 12) {
      return { intent: 'help', score: 10 };
    }
    if (any([/kitne employees hain/, /^how many employees$/, /how many people/])) {
      return { intent: 'team_list', score: 7 };
    }

    // --- OLD / LEGACY policy must win ---
    if (any([/old policy/, /old what was/, /legacy/, /(old|previous)\s+(policy|rule|manual)/, /manual.*(2020|old|legacy)/, /(november|nov)?\s?2020 manual/, /old (rule|value|amount|figure|rate|percentage)/])) {
      return { intent: 'old_policy', score: 10 };
    }

    // --- DOCUMENT upload / analysis ---
    if (any([/salarysheet/, /attendancesheet/, /upload/, /attach/, /analyz(e|e this|e my)/, /(check|verify|read|analyze)\s+(this\s+)?(file|sheet|excel|pdf|document)/, /(is|ye|this)\s+(salary\s*sheet|salarysheet|sheet)/, /meri? salarysheet/, /payslip/, /(file|sheet)\s+(check|verify)/, /\bpdf\b.*\b(check|verify|read|analyze)\b/, /(check|verify|read|analyze)\b.*\bpdf\b/])) {
      return { intent: 'document_analysis', score: 9 };
    }

    // --- SETTLEMENT / EXIT ---
    if (any([/final settlement/, /settlement/, /full and final/, /fnf/, /\bff\b.*(settlement|milega|kitna|process|kyun)/, /(leaver|resign|exit)\s*(ke liye|ko|ka)?\s*(settlement|milega|milegi|kitna)/])) {
      return { intent: 'final_settlement', score: 9 };
    }
    if (any([/(experienceletter|serviceletter|experience letter|service letter)/, /(letter|document)\s*(kaise|howto|process|milega|milegi|milta|kab|kaunsa|which|kitna|kitne|chahiye|request|apply|kon|kaun|kya)/, /(experience|service)\s*(letter|ka|ki|ke)/, /kaunsa (letter|document)/, /what (letter|documents?)/, /(document|letter).*(milt|mila|issue|det|denge)/])) {
      return { intent: 'documents', score: 7 };
    }
    if (any([/resign/, /istifa/, /\bnotice\b/, /(chhod|chhor|choot)\s*(raha|rahi|kar|diya|rahe)/, /early out/, /jaldi\s*(jaana|jana|chale|chala)/])) {
      if (any([/early out/, /jaldi\s*(jaana|jana|chale|chala|ja)/])) return { intent: 'early_out', score: 8 };
      if (any([/notice\s+(period)?\s*(ka\s*)?(salary|deduct|kata|katoti|recover)/, /short notice/, /notice serve nahi/, /notice nahi/, /\d+\s*(din|days?)\s*(ka\s*)?notice/, /notice\s*(diya|di|dega|degi|dene|denge|deduction|deduct|kategi|katega|katoti)/, /(kitni|howmuch|how much)\s*(salary\s*)?(kategi|katega|deduct|katoti)/])) return { intent: 'notice_deduction', score: 9 };
      return { intent: 'resignation', score: 8 };
    }

    // --- LOAN / ADVANCE STATUS vs ELIGIBILITY vs INFO ---
    var isLoanWord = any([/\bloan\b/, /\bpfcf\b/, /\bpf cf\b/, /\bcf\b\s*(loan|advance)?/, /\badvance\b/, /qarz/]);
    if (isLoanWord) {
      if (any([/\b(status|outstanding|record|history|kitna bacha|kitna baqi|kitna reh|repay|installment|instalment|kist|active|chal raha|challu|pending)\b/]) && any([/(my|his|employee|ali|m[0-9]{3}|e-)/, /kitna (bacha|baqi|outstanding)/, /status/, /installment/])) {
        if (!any([/eligib/, /le sakta|le skta|can i|can he|kitna mil|kitna le|max\s*(amount|kitna)|maximum/, /(advance|loan)\s*(kitna|kab|kaise|howto|window|apply)/]) || any([/status|outstanding|history|record|kitna bacha|installment paid/])) {
          return { intent: 'loan_status', score: 8 };
        }
      }
      if (any([/\badvance\b/]) && !any([/\bpfcf\b/, /\bcf\b\s*loan/, /bank advance/])) {
        if (any([/eligib/, /le sakta|le skta|le sakte|can i|can we|kya we|howmuch|how much|kitna|kitni|max|maximum|amount|apply|howto|window|date|kab|10|24|repay|recovery|installment|basic|20\s*percent|20%|%/, /kitna mil|kitna le/])) {
          return { intent: 'advance_calc', score: 8 };
        }
        return { intent: 'advance_info', score: 7 };
      }
      if (any([/eligib/, /le sakta|le skta|le sakte|can i|can we|kya we|howmuch|how much|kitna|kitni|max|maximum|amount|apply|howto|window|date|kab|10|24|repay|recovery|installment|75\s*percent|75%|%/])) {
        return { intent: 'pfcf_calc', score: 8 };
      }
      return { intent: 'pfcf_info', score: 7 };
    }

    // --- MARRIAGE ---
    if (any([/marriage/, /\bshadi\b/, /nikah/])) {
      if (any([/self marriage/, /my marriage/, /apni shadi/, /self/, /own marriage/, /meri shadi/])) return { intent: 'marriage_self', score: 9 };
      if (any([/sister/, /daughter/, /behen/, /bahen/, /beti/, /baiti/, /bahan/])) return { intent: 'marriage_sister', score: 9 };
      return { intent: 'marriage_info', score: 7 };
    }

    // --- MEDICAL / BENEFITS ---
    if (any([/pessi/, /jubilee/, /health card/, /hospital/, /maternity/, /insurance/])) return { intent: 'medical', score: 8 };
    if (any([/medical/]) && any([/policy|benefit|card|cover|milta|milega|kaunsa|which|kis|mera|his|employee|designation/])) return { intent: 'medical', score: 7 };
    if (any([/ramzan/, /sehri/, /iftari/, /\bbonus\b/, /off.?day (allowance|payment)/, /benefit/, /benefits/, /incentive/]) && !any([/marriage|shadi/])) {
      if (any([/off.?day|weeklyoff/])) return { intent: 'weeklyoff_policy', score: 7 };
      return { intent: 'benefits', score: 8 };
    }

    // --- WEEKLY OFF / ROSTER ---
    if (any([/weeklyoff/, /off.?day/, /\boff\s*(day|din)?\b.*(kaam|work|duty|payment|paid|milegi|milega|policy|rule|kitne|howmany|kitni)/, /chutti\s*(ka|ki)\s*din/, /replacement off/])) {
      if (any([/roster/, /shift/, /timing/, /schedule/])) return { intent: 'roster', score: 7 };
      return { intent: 'weeklyoff_policy', score: 8 };
    }
    if (any([/roster/, /\bshift\b/, /timing/]) && !any([/salary|commission|deduction/])) {
      return { intent: 'roster', score: 7 };
    }

    // --- TRANSFER ---
    if (any([/transfer/, /tabadla/])) {
      if (any([/history/, /kab hua|kab hui|kab huye|kab transfer/, /(mera|meri|mere|his|uska|uski)\s*(transfer|history)/, /(show|list|dikhao).*transfer/, /transfer.*(status|record|date)/])) {
        return { intent: 'transfer_history', score: 8 };
      }
      if (any([/salary|deduct|attendance|roster|thumb|basirat/]) && !any([/process|policy|rule|kaise|howto|kab hota|kab hoti|date|kitni tarikh/])) {
        return { intent: 'transfer_policy', score: 6 };
      }
      return { intent: 'transfer_policy', score: 8 };
    }

    // --- HIRING ---
    if (any([/hiring/, /newhire/, /onboarding/, /interview/, /\btrial\b/, /code issuance|code issue|employee code/]) || any([/(hiring|bharti|new employee|naya employee|new joining|joining process|naya banda|new staff)/])) {
      return { intent: 'hiring', score: 8 };
    }
    if (any([/promotion/, /increment/, /tarakki/, /\bsalary badhao|salary barhao|raise|increment|cluster\b.*\b(kaise|change|badalt|move|upgrade)/]) && !any([/commission/])) {
      return { intent: 'promotion', score: 8 };
    }

    // --- TEAM RANKING / TEAM LISTINGS ---
    if (any([/salary list/, /salary sheet list/, /payroll list/]) && any([/dikhao|show|list|all|sab|november|nov/])) {
      return { intent: 'team_rank_salary', score: 8 };
    }
    if (any([/leave balance/, /leave balances/]) && !any([/\bmy\b|meri|mera|apni|apna|uski|uska|his|her|\bof\b|\bfor\b|ka\b|ki\b/])) {
      if (any([/dikhao|show|list|all|sab|team|staff/])) return { intent: 'team_leave', score: 8 };
    }
    if (any([/\bteam\b/, /\bstaff\b/, /\ball employees\b/, /\bsubordinates\b/]) && !any([/\bmy salary\b|meri salary/])) {
      if (any([/most|highest|lowest|least|max|maximum|sabse|top/]) && any([/salary|commission|deduction|net|gross|leave|late|absent/])) {
        if (any([/leave/])) return { intent: 'team_leave', score: 8 };
        return { intent: 'team_rank_salary', score: 8 };
      }
      if (any([/leave/]) && any([/balance|remaining|dikhao|show|list|kitni|howmany|status/])) return { intent: 'team_leave', score: 8 };
      if (any([/salary|payroll|net salary/]) && any([/dikhao|show|list|batao|all|sab|detail|summary/])) return { intent: 'team_rank_salary', score: 8 };
      if (any([/attendance|late|absent|issue|problem/]) && any([/dikhao|show|list|batao|all|sab|kaun|kis|who|which|kitne/])) return { intent: 'attendance_issues_team', score: 8 };
      if (any([/roster|shift/]) && any([/dikhao|show|list|all|sab/])) return { intent: 'roster', score: 6 };
    }

    // --- SALARY / DEDUCTION / COMMISSION ---
    if (any([/commission/])) {
      // employee present? -> calc path; otherwise policy
      if (any([/howto|calculate|calc|how it|kaise (milta|banta|calculate|hoti|hota)|percentage|percent|rate|%|policy|rule|kitna (hoti|hai|percent|%)|based|structure/])) {
        return { intent: 'commission_info', score: 8 };
      }
      return { intent: 'commission_calc', score: 7 };
    }
    if (any([/salarysheet|payslip/])) return { intent: 'salary_summary', score: 8 };
    if (any([/why less/, /salary less/, /salary kam/, /less came/, /reduced/, /why less came/, /(deduction|deducted|deduct|kata|katoti).*(why|kyun|kyu|reason|wajah|kyunke|kyu)/, /(why|reason|wajah).*(deduction|deduct|kata|katoti|less|kam)/, /deduction kyun|kyun deduction|kyu deduction/, /(deduction|deduct|kata|katoti)\b.*\b(kya hai|kyun|why|reason)/, /(salary|tankhwah|tankha).*(deduction|deduct|kata|katoti)/, /^\s*deduction\s*$/])) {
      return { intent: 'deduction_explain', score: 9 };
    }
    if (any([/tax\b/, /\beobi\b/, /\bcarton\b/, /\binventory\b/]) && any([/kya|what|why|kyun|kitna|howmuch|deduction|deduct|kata|katoti|policy|rule|explain|samjhao|hota|hoti|hai/])) {
      if (any([/carton/])) return { intent: 'deduction_carton', score: 7 };
      if (any([/inventory/])) return { intent: 'deduction_inventory', score: 7 };
      if (any([/\beobi\b/])) return { intent: 'deduction_eobi', score: 7 };
      if (any([/tax/])) return { intent: 'deduction_tax', score: 7 };
    }
    if (any([/what.*deduction/, /which deductions/, /deductions (hoti|hote|hain|are|list|types)/, /deduction (types|list|kind)/, /kya kya (deduction|katoti|katta)/, /deduction kitni|deduction kitne/, /kitni (deduction|katoti)|kitne (deduction|katoti)/, /deductions\?/])) {
      return { intent: 'deduction_types', score: 8 };
    }
    if (any([/gross salary|basic salary|salary structure|salary components|salary breakdown|gross.*(formula|kaise|banta|compon)/, /(basic|gross|housing|medical allowance)/, /what is gross/, /gross kaise/])) {
      return { intent: 'salary_structure', score: 8 };
    }
    if (any([/\b(salary|payslip|payroll|net pay|net salary|tankhwah|tankha|pagar)\b/])) {
      if (any([/why|kyun|kyu|less|kam|deduction|deduct|kata|katoti/])) return { intent: 'deduction_explain', score: 8 };
      return { intent: 'salary_summary', score: 7 };
    }

    // --- ATTENDANCE ---
    if (any([/early out/])) return { intent: 'early_out', score: 8 };
    if (any([/missing punch|missingpunch|punch miss|punch missing|missing.*(punch|attendance|thumb)|(attendance|punch|thumb).*missing|manual (entry|attendance)|manualentry|thumb.*(miss|nahi|not|laga|missing)/, /(punch|thumb)\s*(ka|ki)?\s*(policy|rule|kya|kyun|nahi|not|miss|problem|issue)/])) {
      return { intent: 'missing_punch', score: 9 };
    }
    if (any([/\b(absent|absents|absentee|absence)\b/, /ghair hazir|ghairhazir/])) {
      if (any([/team|store|employees|staff|most|who|which|who|list|kaun|kis/]) && !any([/howmany|kitni|kitna|deduction|policy|rule|calculate/])) {
        return { intent: 'attendance_issues_team', score: 8 };
      }
      if (any([/deduction|deduct|kitni|howmuch|kitna|calculate|salary|gross|impact/])) return { intent: 'absent_policy', score: 8 };
      return { intent: 'absent_policy', score: 7 };
    }
    if (any([/\blate\b/, /latecoming/, /deri/])) {
      if (any([/more than 4|4 se zyada|4 se ziada|who|which|list|team|store|employees|staff|kaun|kis|sabse|most/]) && !any([/policy|rule|allowed|limit|howmany|kitni|kitne|kitna/])) {
        return { intent: 'attendance_issues_team', score: 8 };
      }
      if (any([/impact|affect|half day|halfday|half-day|deduction|deduct|kitni|kitna|calculate|howmuch|nuqsan|what will happen|kya hoga|kya hoga/]) && any([/\d+\s*(late|lates|times|dafa|baari)/, /late (hai|hain|entries|entry|occurrences)/])) {
        return { intent: 'late_impact', score: 8 };
      }
      return { intent: 'late_policy', score: 8 };
    }
    if (any([/attendance/, /hazri/, /haziri/])) {
      if (any([/issue|problem|issue|most|who|which|kaun|kis|sabse|team|store|list|scan|problematic|worst|kharab/, /(check|dikhao|show|batao)\s*(my|all|team|store)?/]) && !any([/\b\d{1,2}\s*(st|nd|rd|th)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/, /\d{1,2}[\/\-]\d{1,2}/, /of (an |any )?(employee|ali|person)/])) {
        return { intent: 'attendance_issues_team', score: 8 };
      }
      return { intent: 'attendance_summary', score: 8 };
    }
    if (any([/team/, /my staff/, /employees/, /subordinates/, /team members/, /headcount/, /kitne log/, /kitne employees/, /staff list/, /who (is|are) (in )?my team/]) && !any([/salary|commission|deduction/])) {
      if (any([/salary|deduction|commission|profile|joining|designation|leave/])) return { intent: 'team_list', score: 5 };
      return { intent: 'team_list', score: 8 };
    }

    // --- LEAVES ---
    if (any([/leave/, /chutti/])) {
      if (any([/encashment|enchash|encash/])) return { intent: 'leave_encashment', score: 9 };
      if (any([/carry|forward|carryforward|next year|agle saal|aage badh/])) return { intent: 'leave_carry', score: 9 };
      if (any([/family/])) {
        if (any([/baby|bacha|bachcha|death|wafat|maut|fout|kisi ki|blood|relation|milte|milta|milegi|eligible|eligib|kis (case|situation)|when|kab|kitne din|kitni/])) return { intent: 'leave_family_eligibility', score: 9 };
        return { intent: 'leave_family', score: 8 };
      }
      if (any([/\bbalance\b|remaining|howmany|kitni|kitne|kitna|bacha|bachi|baki|baqi|available|left/])) return { intent: 'leave_balance', score: 9 };
      if (any([/resign|leaver|resignation|settlement|exit/])) return { intent: 'leave_leaver', score: 9 };
      if (any([/howto|how to|apply|kaise|kese|process|request|kab|when|kahan|where|kitne pehle|advance/])) return { intent: 'leave_apply', score: 7 };
      return { intent: 'leave_policy', score: 8 };
    }
    if (any([/family\s*(leave|chutti)/])) return { intent: 'leave_family', score: 8 };

    // --- ESCALATION / COMPLAINT / HR CONTACT ---
    if (any([/complaint/, /complain/, /escalate/, /hr\b/, /contact hr/, /howto complaint/, /report (issue|problem|hr|to hr)/, /(issue|problem|discrepancy)\s*(ko\s*)?(hr|report|escalate)/, /(hr|escalation)/]) || (any([/kaun|who|kisko|kisse|kisse|whom/]) && any([/contact|rabta|baat|milna|complain|report/]))) {
      if (any([/complaint|complain|shikayat|escalat|report|contact|rabta|milna|baat/]) || wordCount <= 3) return { intent: 'escalation', score: 8 };
    }

    // --- PROFILE ---
    if (any([/profile/, /joining date/, /joining kab|kab join|join kab|joining kya|kab aaya|kab aai|date of joining/, /designation/, /cluster/, /kitne saal|how many years|service|tenure/, /employee type|trainee|permanent|status/, /kis store|which store|store code/, /kitni service|service kitni/])) {
      if (!any([/leave balance|salary|deduction|commission/])) return { intent: 'employee_profile', score: 8 };
    }
    if (any([/doosre store|other store|another store|dusre store|dusri store|other manager|doosre manager|other employee|dusre employee|unauthorized|permission|access/]) && any([/show|dikhao|data|access|dekh|sakte|can/])) {
      return { intent: 'access_explain', score: 8 };
    }
    if (any([/pending/, /confirm nahi/, /kya pending/, /what is pending/, /missing data/, /incomplete/])) {
      return { intent: 'pending_list', score: 7 };
    }
    if (any([/policy/, /niyam/]) && wordCount <= 6) {
      return { intent: 'policy_overview', score: 6 };
    }

    // generic name + generic question -> handled in engine
    return { intent: 'fallback', score: 0 };
  }

  function pronouns(raw) {
    var t = String(raw || '').toLowerCase();
    var my = /(^|\s)(meri|mera|mere|meray|mery|apni|apna|apne|apnay|my|our|hamara|hamari|hamare)(\s|$)/.test(t) || /(میری|میرا|میرے|اپنی|اپنا|اپنے|ہماری|ہمارا|ہمارے)/.test(t);
    var his = /(^|\s)(uski|uska|uske|unki|unka|unke|his|her|their)(\s|$)/.test(t) || /(اسکی|اس کا|اس کی|ان کی|ان کا|ان کے)/.test(t);
    return { my: my, his: his };
  }

  root.NLU = {
    pronouns: pronouns,
    detectLanguage: detectLanguage,
    canonicalize: canonicalize,
    extract: extract,
    classify: classify,
    isUrdu: isUrdu
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = root.NLU;
})(typeof window !== 'undefined' ? window : globalThis);
