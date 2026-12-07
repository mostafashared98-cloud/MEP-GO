(function(global) {
  'use strict';
  const MEP = global.MEP = global.MEP || {};

  const KB_FOLDERS = [
    { id: 'تكييف', name: 'تكييف', en: 'HVAC', icon: '❄️', bg: 'var(--info-soft)', color: 'var(--info)' },
    { id: 'سباكة', name: 'سباكة وصحي', en: 'Plumbing', icon: '💧', bg: 'var(--primary-soft)', color: 'var(--primary)' },
    { id: 'حريق', name: 'مكافحة حريق', en: 'Fire Fighting', icon: '🔥', bg: 'var(--danger-soft)', color: 'var(--danger)' },
    { id: 'BIM & Revit', name: 'BIM & Revit', en: 'Modeling', icon: '💻', bg: 'var(--accent-soft)', color: 'var(--accent)' },
    { id: 'مكتب فني وعام', name: 'مكتب فني وعام', en: 'Tech Office', icon: '📐', bg: 'var(--success-soft)', color: 'var(--success)' }
  ];

  const QA_FOLDERS = [
    { id: 'تكييف', name: 'تكييف', en: 'HVAC', icon: '❄️', bg: 'var(--info-soft)', color: 'var(--info)' },
    { id: 'سباكة', name: 'سباكة وصحي', en: 'Plumbing', icon: '💧', bg: 'var(--primary-soft)', color: 'var(--primary)' },
    { id: 'حريق', name: 'مكافحة حريق', en: 'Fire Fighting', icon: '🔥', bg: 'var(--danger-soft)', color: 'var(--danger)' },
    { id: 'مكتب فني وتصميم', name: 'مكتب فني وتصميم', en: 'Tech Office', icon: '📐', bg: 'var(--accent-soft)', color: 'var(--accent)' }
  ];

  const SVG_EYE = `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const SVG_EYE_OFF = `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88L6.59 6.59m7.532 7.532l3.29 3.29M3 3l18 18"/></svg>`;

  const SEED_STATE = {
    version: 3,
    theme: 'light',
    privacyMode: false,
    lastBackupAt: null,
    backupSnoozeUntil: 0,
    unsavedChanges: 0,
    ductMtoItems: [],
    lastVisited: null,
    timerState: { testId: null, presetMin: 30, remainingMs: 30 * 60 * 1000, endTs: null },
    favCalcs: ['units', 'duct'],
    knowledgeCards: [
      {
        id: 'kb-plumbing-heights',
        title: 'مناسيب السباكة القياسية للتشطيبات (السوق المصري)',
        discipline: 'سباكة',
        context: 'تنفيذ وموقع',
        pinned: true,
        linkedQaId: 'chk-plumbing',
        keywords: 'شطاف حوض وش مطبخ سخان قاعدة معلقة عادية غسالة شاور فانيتي شرب تشطيب صرف تغذية geberit grohe vanity ffl',
        quickPoints: [
          { label: 'مرجع التأسيس على الطوب', value: 'الشرب +1.00m − (10–15 سم تشطيب | افتراضي 15 سم)' },
          { label: 'حوض الوش (سطح الحوض)', value: '80 – 85 سم' },
          { label: 'تغذية / صرف حوض الوش (عادي)', value: '50 سم / 45 سم' },
          { label: 'تغذية / صرف حوض بوحدة Vanity', value: '55–60 سم / 50–55 سم' },
          { label: 'خلاط الحوض الدفن', value: '100 سم (فوق الحوض 15–20 سم)' },
          { label: 'حوض المطبخ (تغذية وصرف)', value: 'الحوض 90 سم | مخارج 50–60 سم' },
          { label: 'القاعدة المعلقة (وش السيراميك)', value: '41 – 42 سم (مسامير الشاسيه 32–35)' },
          { label: 'القاعدة العادية (S-Trap / P-Trap)', value: 'S-Trap: 25–30 سم من الحائط | P-Trap: ~18 سم ارتفاع' },
          { label: 'خلاط الشطاف', value: '60 سم' },
          { label: 'خلاط الشاور / الهاند شاور', value: '100–110 سم / 130 سم' },
          { label: 'الرين شاور (سقف ≥ 240 سم)', value: '210 – 220 سم' },
          { label: 'الغسالة الأوتوماتيك (تغذية وصرف)', value: '60 – 75 سم (على الجنب بجانب الغسالة)' },
          { label: 'سخان المياه (بارد وساخن)', value: '140–150 سم (بينهم 10–15 سم)' }
        ],
        warnings: [
          'لا تقيس من الخرسانة مباشرة — استخدم الشرب المعماري (+1.00m FFL) دائماً.',
          'في أحواض الفانيتي بأدراج، راجع كتالوج الوحدة قبل التأسيس لتفادي تعارض الصرف مع الدرج السفلي.',
          'رقم 41–42 سم للقاعدة المعلقة هو وش السيراميك النهائي وليس ارتفاع مسامير الشاسيه (32–35 سم).',
          'مخرج صرف ومحبس تغذية الغسالة يكونا على الجنب بجانب الغسالة (وليس في ضهرها مباشرة) حتى ترجع الغسالة للحائط دون ضغط على الخرطوم ولسهولة الصيانة.' ,
          'اترك 40–50 سم خلوص فوق جسم السخان للسقف لأعمال الصيانة.'
        ],
        details: 'المرجع الأول في التنفيذ والاستلام مع الاستشاري هو لوحات الـ Shop Drawing المعتمدة وكتالوجات الأجهزة الصحية (Submittals).\n\n• في حوض المطبخ يُفضل إزاحة التغذية عن منتصف الصرف بـ 10–15 سم لتسهيل تركيب كوع الصرف وفلتر المياه.\n• مسطرة الدش المنزلقة (Slide Bar) تُثبت غالباً بين 110 و180 سم.\n• شاسيه القاعدة المعلقة (Geberit / Grohe) يُضبط بعلامة المتر المحفورة على الشاسيه مع الشرب المعماري.',
        svgType: 'plumbing_wall',
        photos: []
      },
      {
        id: 'kb-ppr-test',
        title: 'اختبار ضغط مواسير البولي (PPR — DIN 1988-2)',
        discipline: 'سباكة',
        context: 'أكواد ومعايير',
        pinned: false,
        linkedQaId: 'test-ppr',
        keywords: 'بولي كبس ضغط اختبار تسريب ppr hydrostatic din 1988 bar',
        quickPoints: [
          { label: 'ضغط الاختبار القياسي', value: '1.5 × ضغط التشغيل المسموح' },
          { label: 'المرحلة التمهيدية (تمدد البولي)', value: '30 دقيقة (تعويض عند 10 و20 د)' },
          { label: 'سماحية الهبوط بعد 30 دقيقة التالية', value: '≤ 0.6 bar (صفر تسريب)' },
          { label: 'الاختبار الرئيسي (Main Test)', value: '120 دقيقة — هبوط ≤ 0.2 bar' },
          { label: 'دقة عداد الضغط ومكانه', value: '0.1 bar في أوطى نقطة بالشبكة' }
        ],
        warnings: [
          'ممنوع تماماً اختبار البولي بالهواء المضغوط في الاختبار النهائي (خطر انفجار).',
          'لا تختصر الاختبار في 15 دقيقة؛ تمدد البولي المرن يخفي التسريبات البطيئة.',
          'ممنوع الردم أو التقفيل بالمحارة قبل اعتماد محضر الكبس.'
        ],
        details: 'خطوات التنفيذ حسب DIN 1988-2:\n1. الانتظار بعد آخر لحام حراري وتفريغ الهواء بالكامل من أعلى نقطة أثناء الملء بالمياه النظيفة.\n2. رفع الضغط تدريجياً إلى 1.5 × ضغط التشغيل.\n3. خلال أول 30 دقيقة يُعاد تعويض الضغط مرتين (عند 10 و20 دقيقة) للسماح بتمدد خامة الـ PPR.\n4. مراقبة 30 دقيقة بدون ضخ: الهبوط المسموح ≤ 0.6 bar.\n5. استكمال 120 دقيقة متواصلة بدون ضخ: الهبوط المسموح ≤ 0.2 bar مع فحص بصري لكل اللحامات.',
        svgType: null,
        photos: []
      },
      {
        id: 'kb-duct-smacna',
        title: 'مسافات تحاميل دكت التكييف (SMACNA Supports)',
        discipline: 'تكييف',
        context: 'تنفيذ وموقع',
        pinned: true,
        linkedQaId: 'chk-hvac',
        keywords: 'دكت تحاميل تعليق صاج تيش زاوية سمكنا فلكسبل hvac duct hanger smacna',
        quickPoints: [
          { label: 'المسافة القياسية للدكت الصاج المستطيل', value: '2.4 m (8 ft) أو 3.0 m (10 ft)' },
          { label: 'الدكت الكبير (مساحة > 10 ft²)', value: 'كل 1.2 m (4 ft) أو حسب الجدول' },
          { label: 'مسافة التحميل عند الأكواع (Elbows)', value: 'خلال 0.61 m (2 ft) من الكوع' },
          { label: 'عند التفرعات (Intersections)', value: 'خلال 1.2 m (4 ft)' },
          { label: 'الدكت المرن (Flexible Duct)', value: 'أقصى مسافة 1.5 m (5 ft) | ترخيم ≤ 0.5"/ft' }
        ],
        warnings: [
          'استخدم زاوية وشريحة تحميل مناسبة لنصف المحيط (P/2) حسب جدول SMACNA Table 4-1M.',
          'اربط الفلكسبل بسير عريض (Wide Saddle) وليس سلك رفيع يخنق مسار الهواء.',
          'افصل الدكت المعزول عن التحميلة أو اعزلها لمنع التكثيف (Thermal Bridge).'
        ],
        details: 'جدول تحاميل الدكت (SMACNA Table 4-1M — نصف المحيط P/2 = W + H):\n• P/2 ≤ 1830 mm: مسافة 2.4 m (تيش M8 / 6.4mm) أو 3.0 m (تيش M10 / 3/8") · C-Channel 41×21 أو زاوية 30×30×3 mm (وفوق عرض 1500mm نستخدم Double C-Channel 41×41 Back-to-Back).\n• P/2 = 1500–2400 mm: مسافة 2.4 m · تيش 10 mm · زاوية 35×35×3 mm.\n• P/2 = 2400–3600 mm: مسافة 1.8–2.4 m · تيش 10–12 mm · زاوية 40×40×4 mm.\n• P/2 > 3600 mm (دكت ضخم): مسافة 1.2–1.5 m · تيش 12 mm · زاوية 50×50×5 mm.\n\nسرعات الدكت الموصى بها لتقليل الضوضاء (Carrier Manual):\n• سكني: 600 FPM · فنادق ومستشفيات: 1000 FPM · مكاتب خاصة: 1200 FPM · مكاتب عامة وبنوك: 1500 FPM · محلات وكافيتريات: 1800 FPM · صناعي: 2500 FPM.\n• راجع استقامة المسار بالليزر، جودة السيلانت على الوصلات، وسلامة حاجز البخار (Vapor Barrier) بدون فواصل مفتوحة.',
        svgType: 'duct_support',
        photos: [],
        sources: [
          { label: 'IMPORTANT FROM HVAC CODE (Carrier / ASHRAE)', url: 'https://drive.google.com/file/d/1wcd77cEGJPTOSY62rLig8BQQK6abGOf6/view?usp=drivesdk', time: '' }
        ]
      },
      {
        id: 'kb-vent-codes',
        title: 'مرجع التهوية الشامل — أكواد واشتراطات الموقع والرسومات (ASHRAE / الكود المصري / NFPA 20)',
        discipline: 'تكييف',
        context: 'تصميم ومكتب فني',
        pinned: true,
        linkedQaId: 'chk-hvac',
        svgType: 'vent_pack',
        keywords: 'تهوية ventilation ashrae 62.1 154 170 nfpa 20 جراجات سحب دخان مطابخ هود حمامات لوكر مخزن جاف مراوح centrifugal axial inline jet fan مسافات فصل rain hood bird screen drain pan ضغط سالب موجب',
        quickPoints: [
          { label: 'ASHRAE 62.1 (هواء نقي VRP)', value: 'Vbz = Rp·Pz + Ra·Az · Voz = Vbz / Ez (مكاتب 5+0.06 · مخزن جاف 0+0.06 · مطعم 7.5+0.18)' },
          { label: 'Table 6-2 (طرد حمامات/لوكرات/خدمات)', value: 'حمام عام 50/70 CFM/unit · لوكر 0.25 عادي / 0.50 رياضي · قمامة 1.0 · بوفيه 0.30 · كيماويات 1.50 CFM/ft²' },
          { label: 'الكود المصري للجراجات (H = 4.5m)', value: 'عادي ≥7.5 L/s·m² (أو 6 ACH) · حريق ≥10 L/s·m² (أو 10 ACH) · قطاع ≤4,800 m² · سحب ⅔ علوي + ⅓ سفلي' },
          { label: 'هود المطابخ (ASHRAE 154)', value: 'SS 304 (1.2mm) · ارتفاع 1.95–2m · Overhang 30/15cm · كولار ≤900 FPM · دكت شحوم 1800–2200 FPM' },
          { label: 'مسافات الفصل (Table 5.5.1)', value: 'Class 2 (حمام/لوكر) = 3m · Class 3 (جراج/قمامة) = 5m · أبراج تبريد = 7.5m · Class 4 (كيماويات) = 10m' },
          { label: 'تركيب المراوح وتعويض الهواء', value: 'دكت مستقيم 2.5D–3D · توسيع ≤7° / تضييق ≤15° · ≤500 CFM يكفي Undercut / >500 CFM مروحة FA (80–85%)' },
          { label: 'غرف طلمبات الحريق (NFPA 20)', value: 'لا يوجد ACH ثابت! تحكم حراري بين 4°C (40°F) و49°C (120°F) عند مدخل احتراق الديزل' }
        ],
        warnings: [
          'قاعدة 7%–15% من هواء التكييف كـ Fresh Air مجرد تقريب غير معتمد في الأكواد — التصميم الرسمي يتبع ASHRAE 62.1 VRP.',
          'معدل 1.50 CFM/ft² في ASHRAE 62.1 خاص بمخازن الكيماويات (Class 4) فقط وليس المخازن الجافة العادية (0.06 CFM/ft²).',
          'في الجراجات متعددة البدرومات: ممنوع استخدام Jet Fans أو التهوية الطبيعية عبر الرامب للأدوار السفلية — يلزم دكتات كاملة ومراوح Fire-Rated ساعتين @ 300–400°C.',
          'في أنظمة Multi-Zone Recirculating: لا تجمع Voz مباشرة؛ احسب Vou = D·Σ(Rp·Pz)+Σ(Ra·Az) ÷ Ev (أو استخدم ASHRAE 62MZCalc).',
          'مروحة الطرد تُركب عند نهاية الدكت (ضغط سالب داخل المبنى) وإلا يلزم اختبار الدكت على SMACNA Seal Class A.'
        ],
        details: [
          '1) خريطة الأكواد (امتى تستخدم إيه؟):',
          '• ASHRAE 62.1 (VRP): المباني الإدارية والتجارية والفنادق والمطاعم والمخازن الجافة (معادلة Vbz = Rp·Pz + Ra·Az ثم القسمة على كفاءة التوزيع Ez).',
          '• ASHRAE 170 (المستشفيات): غرف العمليات ≥ 20 ACH كلي (منها 4 ACH هواء نقي)، ضغط موجب +0.01 in.wc، فلتر MERV 16 / HEPA.',
          '• الكود المصري للجراجات: عادي ≥ 7.5 L/s·m² حتى H=4.5م و≥ 6 ACH فوق 4.5م | حريق ≥ 10 L/s·m² حتى 4.5م و≥ 10 ACH فوق 4.5م (8 ACH قديم). سقف المروحة العملي 30,000–33,000 CFM على سرعة الحريق (مرجع SBC/IBC 910.4.2: 850 m³/min ≈ 30,000 CFM).',
          '• ASHRAE 154 (المطابخ التجارية): سحب خطي (L/s·m) حسب نوع الهود (Wall/Island) ودرجة الحمل (Light–Extra-Heavy) — دكت صاج أسود ملحوم 1.5–2 مم معزول، وDouble Hood لو المطبخ مكيف، وMakeup 80–95% خلف الشيف.',
          '• NFPA 20 (غرف طلمبات الحريق): Sec 11.3.3.1 حد أقصى 49°C (120°F) عند مدخل احتراق الديزل + Sec 4.14.3.1 حد أدنى 4°C (40°F) — بالاتزان الحراري بدون ACH ثابت.',
          '',
          '2) اشتراطات ASHRAE 62.1 التنفيذية (Section 5 & 6):',
          '• تصنيف الهواء: Class 1 يعاد تدويره بحرية | Class 2 داخل نفس الفراغ أو مماثل | Class 3 داخل نفس الفراغ فقط | Class 4 طرد 100%.',
          '• مآخذ الهواء الخارجي: Rain Hood بسرعة ≤ 2.5 م/ث (500 FPM) | شبك طيور Bird Screen ≤ 13 مم | فلتر ≥ MERV 8 قبل أي كويل رطب (وMERV 11 لمناطق PM2.5) | Drain Pan بميل ≥ 1% وP-Trap وامتداد ≥ 0.5H | رطوبة نسبية ≤ 65% RH لمنع العفن.',
          '• التهوية الطبيعية (Sec 6.4): فتحات قابلة للفتح ≥ 4% من مساحة الأرضية، وعمق التغطية 2H (فتحة جهة واحدة) حتى 5H (فتحتين متقابلتين).',
          '',
          '3) الجراجات المفتوحة وفروق الضغط (الكود المصري):',
          '• الجراج المفتوح طبيعياً: عمق ≤ 50 م، ارتداد عن الجار ≥ 1/5 H أو 10 م.',
          '• الجراج المغلق: تقسيم السحب ⅔ علوي (≥ 2.20 م) + ⅓ سفلي (0.30 م) مع Motorized Smoke Damper يقفل السفلي بالحريق | حساسات CO كل 200–300 م² (≤ 50 ppm عادي / 100 ppm ذروة) | مأخذ FA بارتفاع ≥ 60 سم ويبعد ≥ 9 م عن العوادم.',
          '• فروق الضغط المجاورة: غرف الكهرباء والطلمبات والأمن والحمامات ≥ +12 Pa | سلالم الهروب ≥ +35 Pa.',
          '',
          '4) معادلة قدرة المروحة السريعة:',
          '• Fan BHP = (CFM × ESP_inWG) / (6356 × η) — كفاءة المروحة η عادة 55%–65%، وأضف 15% أمان لاختيار الموتور القياسي (kW = HP × 0.7457).'
        ].join('\n'),
        sources: [
          { label: 'ASHRAE 62.1', note: 'Tables 6-1, 6-2, 5.5.1 & Sec 5–6' },
          { label: 'ASHRAE 154 / 170', note: 'Commercial Kitchens & Healthcare' },
          { label: 'الكود المصري للجراجات', note: '2007 والنسخة المحدّثة + SBC 801' },
          { label: 'NFPA 20', note: 'Sec 11.3.3.1 & 4.14.3.1 (Pump Room)' }
        ]
      },
      {
        id: 'kb-duct-fittings-esp',
        title: 'تصنيع الصاج والتحاميل والإكسسوارات والـ ESP السريع (SMACNA / الكود المصري)',
        discipline: 'تكييف',
        context: 'تصميم ومكتب فني',
        pinned: true,
        linkedQaId: 'chk-hvac',
        keywords: 'صاج دكت تحاميل كود مصري فيتنجز كوع مسلوب فلكسبل فاير دامبر فوليوم دامبر كانفاس عزل رولات duct fittings guide vanes vcd fd plenum esp smacna',
        quickPoints: [
          { label: 'فئات الضغط (SMACNA)', value: '½"–1" (FCU/CCD) · 2" (AHU الأشهر) · 3"–4" (Smoke/VAV Main — اختبار تسريب إلزامي)' },
          { label: 'Equal Friction (ليست كود)', value: 'Supply 0.08 · Return 0.06 · Fresh/Exh/Smoke 0.10 in.WG/100ft' },
          { label: 'الوصلات + Guide Vanes', value: 'S-Slip حتى 60" / Flange فوق 60" · ريش التوجيه: ≤10" بدون · 12–16" (1) · 16–24" (2) · 24–30" (3)' },
          { label: 'مراجعة العزل (ليست كود)', value: 'رول خارجي 24 m² (6–7.5 رول / طن صاج) · رول داخلي 36 m²' },
          { label: 'تحاميل الرأسي والدائري والفلكسبل', value: 'رأسي: زاوية U كل ≤ 3m · دائري: U-Bolt وتيش · فلكسبل: كل 1.2–1.5m (ترخيم ≤ 0.5"/ft)' }
        ],
        warnings: [
          'تحاميل SMACNA محسوبة لوزن الصاج والعزل فقط (حد أقصى 16G) — ممنوع تماماً تحميل أي مواسير أو كابلات أو أحمال خارجية عليها.',
          'ممنوع مرور الـ Flexible Duct داخل حوائط مقاومة للحريق (Fire-Rated Walls)؛ استخدم صاج + Fire Damper + Fire Sealant (NFPA 90A).',
          'ممنوع تركيب كوع ملاصق لمخرج/مدخل المروحة — اترك مسافة مستقيمة لا تقل عن 1.5D مع وصلة Canvas بعرض 10–15 cm.',
          'اختبار التسريب (Smoke / Light / Pressure) يتم قبل العزل، وهو إلزامي في SMACNA عند فئة ضغط ≥ 3" w.g.'
        ],
        details: '1) جدول تحاميل الكود المصري (بجانب SMACNA Table 4-1M):\n• أكبر ضلع ≤ 20": تيش Ø8mm · زاوية 25×25×2 · كل 3.0 m\n• 21–30": تيش Ø10mm · زاوية 35×35×2.5 · كل 2.5 m\n• 31–40": تيش Ø10mm · زاوية 35×35×3 · كل 2.5 m\n• 41–60": تيش Ø12mm · زاوية 40×40×3 · كل 2.0 m\n• أكبر من 60": تيش Ø12mm · زاوية 50×50×5 · كل 1.5 m\n• أقصى حمل للتيش الواحد (SMACNA): Ø6.4mm (1/4")=122kg · Ø9.5mm (3/8")=308kg · Ø12.7mm (1/2")=567kg · Ø15.9mm (5/8")=907kg.\n\n2) قواعد تصنيع الفيتنجز (Rules of Thumb — ليست كود):\n• Take-off: بزاوية 45° أو ربع دائرة (Ri=10/15/20/25 cm حسب W)، ارتفاع = ¼W (لا يقل عن 10 cm)، والـ Reducer أو VCD يبدأ بعد ≥ 10 cm.\n• Reducer: أقل طول 30 cm وزاوية ≤ 30° (ثبّت الـ Depth H للحفاظ على السقف وتقليل الهالك؛ لا تعمل مسلوب لفرق أقل من 2").\n• Branch: أعرض من رقبة الدفيوزر بـ 2" على الأقل (1" من كل جنب).\n• الكوع الدائري المجمع (SMACNA Table 3-1): ≤1000 FPM (3 قطع) · 1001–1500 (4 قطع) · >1500 FPM (5 قطع).\n\n3) الإكسسوارات والـ Plenum Box:\n• VCD: يُركّب بعد ≥ 10 cm من الـ Take-off (Opposed للتحكم / Parallel للفتح والغلق، ΔP≈0.1 in.wg) مع Access Door للـ TAB.\n• Plenum Box: طول 50–80 cm على مخرج AHU/FCU، عزل حراري خارجي (Fiberglass) + عزل صوتي داخلي (Armaflex) + وصلة Canvas.\n\n4) تقدير سريع للـ ESP (ليست كود — للتقدير المبدئي):\n• الأطوال المكافئة: Take-off = 5 ft · Elbow = 10 ft · Reducer = 15 ft · Branch = 20–25 ft.\n• ESP = [(Longest Run + ΣEq.Len) × (0.1/100) + ΔP(VCD + FD + Outlet)] × 1.25 (الأدق: Elite / ASHRAE Fitting DB).',
        svgType: 'duct_support',
        photos: [],
        sources: [
          { label: 'كورس التكييف م. وليد محمد (الباب الخامس: الصاج ص 49–74)', url: 'https://drive.google.com/file/d/1yhLZRtJ6u1QBb1G3744LIy2kwodXKd50/view?usp=drivesdk', time: '' }
        ]
      },
      {
        id: 'kb-fire-hydro',
        title: 'الاختبار الهيدروستاتيكي لشبكة الحريق (NFPA 13)',
        discipline: 'حريق',
        context: 'أكواد ومعايير',
        pinned: false,
        linkedQaId: 'test-fire-hydro',
        keywords: 'حريق رشاشات هيدروستاتيك ضغط فاير nfpa 13 hydrostatic bar psi',
        quickPoints: [
          { label: 'ضغط الاختبار القياسي (NFPA 13)', value: '200 psi (13.8 bar) لمدة ساعتين' },
          { label: 'لو ضغط التشغيل > 150 psi', value: 'ضغط التشغيل + 50 psi لمدة ساعتين' },
          { label: 'السماحية المسموحة للهبوط/التسريب', value: 'صفر تسريب مرئي أو هبوط ضغط' }
        ],
        warnings: [
          'تأكد من إزالة أو عزل أي معدات غير مصممة لتحمل ضغط الاختبار قبل الكبس.',
          'افحص كل اللحامات والـ Grooved Couplings والـ Threaded Joints بصرياً أثناء الاختبار.'
        ],
        details: 'حسب NFPA 13، تُختبر جميع مواسير شبكة الرشاشات هيدروستاتيكياً عند ضغط لا يقل عن 200 psi (13.8 bar) لمدة ساعتين متواصلتين بدون أي تسريب ظاهر، وقبل تقفيل الأسقف المعلقة.',
        svgType: null,
        photos: []
      },
      {
        id: 'kb-bim-coord',
        title: 'قواعد ضبط موديل Revit قبل الـ Coordination',
        discipline: 'BIM & Revit',
        context: 'تصميم ومكتب فني',
        pinned: false,
        linkedQaId: 'chk-shop',
        keywords: 'ريفيت بيم موديل كلاش navisworks revit bim coordination worksets levels',
        quickPoints: [
          { label: 'توحيد الإحداثيات والمناسيب', value: 'Copy/Monitor للـ Grids والـ Levels من المعماري' },
          { label: 'التحقق من السقف الساقط (RCP)', value: 'مطابقة منسوب الجبس بورد قبل مد الدكت' },
          { label: 'تجهيز Clash Detection', value: 'تصدير NWC منفصل لكل نظام (HVAC / FF / PL)' }
        ],
        warnings: [
          'لا تبدأ الرسم في Revit قبل التأكد إن ملفات المعماري والإنشائي هي آخر Revision معتمد.',
          'اترك خلوص الصيانة (Clearance Zone) للـ FCU والـ VAV في الموديل قبل فحص الكلاشات.'
        ],
        details: 'خطوات سريعة لتقليل إعادة الشغل في الـ BIM:\n1. افصل الأنظمة بـ System Types وألوان واضحة.\n2. فعّل Slope على مواسير الصرف من البداية عشان يبان أي تعارض حقيقي مع الكمرات الساقطة.\n3. راجع قائمة "ما قبل الـ Shop Drawing" قبل تصدير اللوحات.',
        svgType: null,
        photos: []
      },
      {
        id: 'kb-canvas-flex',
        title: 'وصلة الكانفاس والفلكسبل دكت (Canvas & Flexible Duct)',
        discipline: 'تكييف',
        disciplines: ['تكييف'],
        context: 'تنفيذ وموقع',
        pinned: false,
        linkedQaId: 'chk-hvac',
        keywords: 'كانفاس فلكسبل عزل اهتزاز جريلة مكنة offset canvas flexible duct connector pvc silicone smacna',
        quickPoints: [
          { label: 'كانفاس لفة كنزة (FCU / Concealed)', value: '45 × 75 × 45 mm (أو 45×60×45)' },
          { label: 'كانفاس لفة عريضة (AHU / مراوح)', value: '70 × 100 × 70 mm (أو 100×120×100)' },
          { label: 'خامة القماش حسب الحرارة', value: 'PVC حتى 80°C | Silicone للدخان 280°C' },
          { label: 'إرخاء الكانفاس (Slack)', value: 'مستريح 1–2 سم (ممنوع الشد أو الـ Offset)' },
          { label: 'شدّ وتعليق الفلكسبل (SMACNA)', value: 'مشدود 100% | تحميلة حزام عريض ≤ 1.5 m' }
        ],
        warnings: [
          'ممنوع استخدام الكانفاس كوصلة ترحيل (Offset) لتعويض فرق ارتفاع بين المكنة والجريلة — يسبب شد ونقل اهتزاز وصوت عالي.',
          'الكانفاس البلدي بالبرشام يسرب هواء وغير معتمد ضد الحريق (NFPA 90A).',
          'كشكشة الفلكسبل 15% تضاعف فقد الضغط ~2.5× (وتصل إلى ~4× عند 30% انضغاط حسب ASHRAE).'
        ],
        details: 'الفرق العملي في الموقع:\n• الكانفاس اللفة القياسي (Metal-Fabric-Metal) مكبوس ميكانيكياً من المصنع ومحكم ضد تسريب الهواء.\n• إذا كان بوق المكنة أعلى من الجريلة بـ 7–8 سم على مسافة قريبة: إما تنزّل المكنة على التيش للاستقامة، أو ترجع المكنة وتعمل وصلة صاج مائلة (Offset Transition) ويركب الكانفاس مستريحاً بدون شد.\n• الفلكسبل يُقص على المقاس وهو مشدود بالكامل، ويمر بانحناءات ناعمة ويُثبت بسير عريض (≥ 38 mm) لا بسلك رباط.',
        svgType: null,
        photos: []
      },
      {
        id: 'kb-welding-rods',
        title: 'أسلاك لحام مواسير الحريق والتشيلد (E6010 / E7018)',
        discipline: 'حريق',
        disciplines: ['حريق', 'تكييف'],
        context: 'تنفيذ وموقع',
        pinned: true,
        linkedQaId: 'chk-fire',
        keywords: 'لحام سلك اسلاك حريق تشيلد 6010 7018 6013 تغريز تبنيط كاب welding rod root cap quiver',
        quickPoints: [
          { label: 'طبقة التغريز — الجذر (Root Pass)', value: 'E6010 (تغلغل عميق داخل الجذر)' },
          { label: 'التعبئة والوش النهائي (Fill & Cap)', value: 'E7018 (مقاومة 70 ksi — منخفض الهيدروجين)' },
          { label: 'سلك E6013 في مواسير الضغط', value: 'مرفوض تماماً في طبقات اللحام!' },
          { label: 'حفظ سلك E7018 في الموقع', value: 'حافظة تسخين (Quiver) لمنع الرطوبة' }
        ],
        warnings: [
          'إزاي تقفش المقاول؟ متكتفيش برؤية باكو 6010 على السقالة — افحص بواقي وأعقاب السلك الواقعة على الأرض تحت اللحّام (بيكون مطبوع عليها الرقم). لو كلها 6013 و7018 يبقى غش في التغريز!',
          'لو اتعمل التبنيط (Tack) بسلك E6013 لازم يتشال بالصاروخ قبل الـ Root Pass، والأصح التبنيط بـ E6010 حسب الـ WPS.',
          'سلك E7018 المكشوف للرطوبة يسبب فقاعات هواء (Porosity) وشروخ في اللحام.'
        ],
        details: 'قاعدة استلام لحامات مواسير الحديد Schedule 40 (Fire Fighting & Chilled Water):\n1. سلك E6010 سيلولوزي يخترق جذر الوصلة بعمق ويضمن عدم التسريب تحت اختبار الـ 200 psi.\n2. سلك E7018 يعطي متانة شد عالية (70,000 psi) ومقاومة ممتازة للشروخ.\n3. سلك E6013 روتيل اختراقه سطحي ومخصص للحدادة الخفيفة فقط.',
        svgType: null,
        photos: []
      },
      {
        id: 'kb-coord-rules',
        title: 'أولوية المسارات وحل التعارضات (MEP Coordination)',
        discipline: 'مكتب فني وعام',
        context: 'تصميم ومكتب فني',
        pinned: false,
        linkedQaId: 'chk-shop',
        keywords: 'تعارض كلاش تنسيق مسارات شوب درونج clash coordination routing rfi',
        quickPoints: [
          { label: 'الأولوية 1 (الأعلى — غير قابل للتحريك)', value: 'مواسير الصرف بالميول (Gravity Drainage)' },
          { label: 'الأولوية 2', value: 'مجاري الهواء الكبيرة (Main HVAC Ducts)' },
          { label: 'الأولوية 3', value: 'مواسير التبريد والحريق الرئيسية (CHW / FF)' },
          { label: 'الأولوية 4', value: 'حوامل الكابلات والباص واي (Cable Trays)' },
          { label: 'الأولوية 5 (الأسهل في التحويل)', value: 'مواسير التغذية المضغوطة ومواسير الكهرباء' }
        ],
        warnings: [
          'ممنوع مرور مواسير مياه أو صرف فوق غرف الكهرباء أو اللوحات الرئيسية.',
          'تأكد من خلوص الصيانة (Access Doors) للـ FCU والـ VAV والـ Fire Dampers قبل اعتماد الكوردنيشن.'
        ],
        details: 'قبل إصدار لوحات الـ Shop Drawing، طبّق قائمة الـ 11 خطوة لتحديد هل التعارض يُحل بالتنسيق الداخلي (Coordination) أم يتطلب رفع استفسار رسمي للاستشاري (RFI).',
        svgType: null,
        photos: []
      },
      {
        id: 'kb-fire-sprinklers',
        title: 'مرجع رشاشات الحريق (ألوان الزجاج، K-Factor، والمسافات — NFPA 13)',
        discipline: 'حريق',
        disciplines: ['حريق'],
        context: 'أكواد ومعايير',
        pinned: true,
        linkedQaId: 'chk-fire',
        keywords: 'رشاش رشاشات حريق زجاج الوان حرارة ديفلكتور deflector k-factor k5.6 k8 k11.2 spacing light ordinary extra hazard sprinkler bulb nfpa 13 fm',
        quickPoints: [
          { label: 'Ordinary (سقف حتى 38°C)', value: '🟠 برتقالي 57°C (135°F) · 🔴 أحمر 68°C (155–160°F) — الأشهر' },
          { label: 'Intermediate (سقف حتى 66°C)', value: '🟡 أصفر 79°C (175°F) · 🟢 أخضر 93–100°C (مطابخ وغرف معدات)' },
          { label: 'High / Extra / Ultra', value: '🔵 أزرق 121–149°C · 🟣 بنفسجي 163–191°C · ⚫ أسود 204–343°C' },
          { label: 'معامل K-Factor والسن (NPT)', value: 'K=5.6 (½") · K=8.0 (¾" أو ½") · K=11.2 (¾") · K=14–16.8 (¾") · K=19.6–28 (1")' },
          { label: 'تغطية Light / Ordinary / Extra', value: 'Light: 20.9 m² (4.6m) · Ordinary: 12.1 m² (4.6m) · Extra: 9.3 m² (3.7m)' },
          { label: 'المسافة من الحائط وبين الرشاشين', value: 'من الحائط: 102 mm min إلى نصف المسافة القصوى · بين رشاشين: 1.8 m min' },
          { label: 'مسافة الديفلكتور عن السقف (Deflector)', value: 'سقف أملس (Unobstructed): 25–305 mm (1"–12") · Sidewall: 102–152 mm (4"–6")' }
        ],
        warnings: [
          'ممنوع تماماً خلط رشاشات مختلفة في الـ K-Factor أو درجة الحرارة أو الاتجاه أو الـ RTI داخل نفس منطقة الخطورة (FM 2-0 Sec 2.1.3.1.3).',
          'في الأسقف المائلة تُقاس المسافة بين الرشاشات على طول ميل السقف وليس كمسقط أفقي.',
          'ممنوع تقريب المسافة بين رشاشين عن 1.8 m (6 ft) إلا بوجود فاصل معدني (Baffle) بمواصفات NFPA 13.'
        ],
        details: 'ملخص مرجعي من NFPA 13 (Table 6.2.3.1, 6.2.5.1, 8.6.2.2.1) وFM Global 2-0:\n• Light Hazard (مكاتب، فنادق، فصول): 20.9 m² (225 ft²) هيدروليكي أو 18.6 m² جدول، أقصى مسافة 4.6 m (15 ft).\n• Ordinary Hazard (جراجات، مطابخ، محلات): 12.1 m² (130 ft²)، أقصى مسافة 4.6 m (15 ft).\n• Extra Hazard (ورش، مخازن خطرة): 9.3 m² (100 ft²) لكثافة ≥0.25 أو 8.4 m² جدول، أقصى مسافة 3.7 m (12 ft).\n• Standard Sidewall: Light (18.2 m² / S=4.3m) · Ordinary (9.3 m² / S=3.0m).',
        svgType: null,
        photos: [],
        sources: [
          { label: 'Color of Sprinkler Glass Bulb (FM 2-0)', url: 'https://drive.google.com/file/d/1EwcS1wPn3nQhcKUJ2NL9oqhfETfIXkkQ/view?usp=drivesdk', time: '' },
          { label: '02 Temperature Rating & K-FACTOR (NFPA 13)', url: 'https://drive.google.com/file/d/1JT7tiixytyrit9w_IGoAMx7NSjX3hASr/view?usp=drivesdk', time: '' },
          { label: '04 Protection Areas & Max Spacing (NFPA 13)', url: 'https://drive.google.com/file/d/1TsPytDtmj0vn6JcCfCUSpaxFDSfw03Nj/view?usp=drivesdk', time: '' }
        ]
      },
      {
        id: 'kb-fire-pipes-drain-fdc',
        title: 'أقطار مواسير الحريق (Pipe Schedules) والـ Main Drain والـ FDC',
        discipline: 'حريق',
        disciplines: ['حريق'],
        context: 'أكواد ومعايير',
        pinned: false,
        linkedQaId: 'chk-fire',
        keywords: 'اقطار مواسير حريق جدول رشاشات pipe schedule main drain fdc وصلة دفاع مدني floor control valve nfpa 13',
        quickPoints: [
          { label: 'مواسير 1" / 1¼" / 1½" (Steel)', value: 'Light: 2 / 3 / 5 · Ordinary: 2 / 4 / 7 · Extra: 1 / 2 / 5 رشاش' },
          { label: 'مواسير 2" / 2½" / 3" (Steel)', value: 'Light: 10 / 30 / 60 · Ordinary: 15 / 50 / (65 لـ 3½") · Extra: 8 / 15 / 27' },
          { label: 'مواسير 4" / 6" (Steel)', value: 'Ordinary: 100 / 275 رشاش · Extra: 55 / 150 رشاش (الهيدروليكي إلزامي للجديد)' },
          { label: 'قاعدة الفرع (Branch Line)', value: 'حد أقصى 8 رشاشات على كل جنب من الـ Cross Main (تزيد لـ 9–10 بشروط)' },
          { label: 'مقاس الـ Main Drain (Table 8.16.2.4.2)', value: 'رايزر ≤2" ← ¾" · رايزر 2½"–3½" ← 1¼" · رايزر ≥4" ← 2" فقط' },
          { label: 'وصلة الدفاع المدني (FDC — 8.17.2)', value: 'أقل قطر 4" (100mm) على جانب الشبكة + Check Valve + Automatic Drip' }
        ],
        warnings: [
          'ممنوع تماماً ربط وصلة الدفاع المدني (FDC) على فرع (Branch Line) — تُربط على الـ Main أو الرايزر في جانب الشبكة (System Side) بعد محبس عدم الرجوع.',
          'المباني الأكثر من دورين تتطلب Floor Control Valve Assembly لكل دور (محبس + Check Valve + Main Drain + Flow Switch).',
          'جدول أقطار Extra Hazard استرشادي للأنظمة القائمة فقط؛ أي مشروع جديد في Extra Hazard يُلزم بحساب هيدروليكي كامل.'
        ],
        details: 'مراجع NFPA 13 (Tables 23.5.2.2.1, 23.5.3.4, A.23.5.4, 8.16.2.4.2 & Sec 8.17.2):\n• جدول مواسير الحديد (Steel Pipe Schedule):\n  1": Light 2 | Ord 2 | Extra 1\n  1¼": Light 3 | Ord 4 | Extra 2\n  1½": Light 5 | Ord 7 | Extra 5\n  2": Light 10 | Ord 15 | Extra 8\n  2½": Light 30 | Ord 50 | Extra 15\n  3": Light 60 | Ord (40 فوق وتحت سقف) | Extra 27\n  4": Ord 100 | Extra 55 | 6": Ord 275 | Extra 150\n• الصرف الفرعي (Auxiliary Drain): لو الجزء المحبوس ≥ 50 gal (189 L) يلزم محبس 1" على الأقل؛ لو 5–50 gal يلزم ¾" بطبة.',
        svgType: null,
        photos: [],
        sources: [
          { label: '05 PIPE SCHEDULES (NFPA 13)', url: 'https://drive.google.com/file/d/1j2wbiso6OTmQYUpGgKraTuvLAtrvQ61i/view?usp=drivesdk', time: '' },
          { label: '08 Drain Size (NFPA 13)', url: 'https://drive.google.com/file/d/1RELmpLhPKqKlacAybcWkGkC7vdrEXohu/view?usp=drivesdk', time: '' },
          { label: '13 Fire Department Connections (NFPA 13)', url: 'https://drive.google.com/file/d/1mmm7xytlOmeNRNuCn5CVub9iD0N9j38v/view?usp=drivesdk', time: '' }
        ]
      },
      {
        id: 'kb-fire-hangers',
        title: 'مسافات تحاميل مواسير الحريق وتثبيت الأكمون (FM 2-0 / NFPA 13)',
        discipline: 'حريق',
        disciplines: ['حريق'],
        context: 'تنفيذ وموقع',
        pinned: false,
        linkedQaId: 'chk-fire',
        keywords: 'تحاميل حريق مسافات مواسير اكمون فيشر خرسانة طوب مفرغ pipe hangers spacing steel cpvc upright hollow block fm 2-0 nfpa 13',
        quickPoints: [
          { label: 'مواسير الصلب 1" (Steel 25mm)', value: 'أقصى مسافة بين التحاميل 3.6 m (12 ft)' },
          { label: 'مواسير الصلب 1¼" فأكبر (≥32mm)', value: 'أقصى مسافة بين التحاميل 4.5 m (15 ft)' },
          { label: 'مواسير CPVC للحريق (1" حتى 3")', value: '1": 1.8m · 1¼": 1.95m · 1½": 2.1m · 2": 2.4m · 2½": 2.7m · 3": 3.0m' },
          { label: 'المسافة من الرشاش العلوي (Upright)', value: 'أقل مسافة أفقية 30 cm (1 ft) بين التحميل وأي رشاش Upright' },
          { label: 'أقل طول ماسورة يستلزم تحميل', value: 'أي قطعة ماسورة أطول من 1.8 m (6 ft) لازم ليها تحميل واحد على الأقل' }
        ],
        warnings: [
          'ممنوع تماماً تثبيت فيشر أو أكمون تحاميل الحريق في الطوب المفرّغ (Hollow Block / Masonry) — التثبيت في الخرسانة المسلحة فقط!',
          'تجنب الإضرار بحديد التسليح أو كابلات الـ Post-Tension عند التخريم في البلاطات، وممنوع استخدام المسدس الطلقي (Powder-Actuated) في مناطق الزلازل.',
          'مطلوب اختبار شد ميداني (Field Load Test) على 3 تحاميل ممثلة لكل سقف بضعف وزن الماسورة مملوءة ماء في التثبيت الرأسي لمواسير أكبر من 3".'
        ],
        details: 'مرجع FM Global Data Sheet 2-0 (Section 2.5.4.4 & Table 24) وNFPA 13:\n• للمواسير الصلب الأكبر من 4" (100mm) يمكن زيادة المسافة حتى 1.5 m إضافية بشرط وجود تحميلين على الأقل لكل قطعة ماسورة وحساب الحمل الإنشائي.\n• الوصلات المرنة للرشاشات (Flexible Sprinkler Hose) تُثبّت وتُعلّق طبقاً لاعتماد الـ UL/FM الخاص بالشركة المصنعة.',
        svgType: null,
        photos: [],
        sources: [
          { label: 'Maximum Distance Between Pipe Hangers (FM 2-0)', url: 'https://drive.google.com/file/d/1siel66AXFOow0Zptqj92QCLZ21BLFEix/view?usp=drivesdk', time: '' }
        ]
      },
      {
        id: 'kb-chw-insulation',
        title: 'عزل مواسير التشيلد وصرف التكاثف وألوان ASME (ASHRAE 90.1)',
        discipline: 'تكييف',
        disciplines: ['تكييف'],
        context: 'أكواد ومعايير',
        pinned: true,
        linkedQaId: 'chk-chw',
        keywords: 'تشيلد عزل مواسير مياه مثلجة تكثيف فابور بارير كوندنسيت صرف تكييف الوان chilled water insulation vapor barrier ashrae 90.1 condensate drain asme dielectric',
        quickPoints: [
          { label: 'عزل تشيلد 4–16°C (ASHRAE 90.1)', value: 'الحد الأدنى بالكود: <40mm ← 13mm · ≥40mm ← 25mm' },
          { label: 'واقع السوق المصري والاستشاريين', value: 'عادةً 25mm حد أدنى داخلي (≤2") · 40–50mm للأقطار ≥3" أو المكشوف على السطح' },
          { label: 'عزل درجات حرارة <4°C (Brine)', value: '<25mm: 13mm · 25–150mm: 25mm · ≥200mm: 40mm' },
          { label: 'عزل مياه ساخنة (41–93°C)', value: '41–60°C: 25–40mm · 61–93°C: 40–50mm' },
          { label: 'أقطار صرف التكاثف (Condensate)', value: '≤20 TR: ¾" · 20–40: 1" · 40–90: 1¼" · 90–125: 1½" · 125–250 TR: 2"' },
          { label: 'مواصفات التشيلد وDielectric Union', value: 'Sch 40 (≤DN300) · ضغط عمل 1520 kPa · Dielectric Union بين المعادن المختلفة' },
          { label: 'ألوان تعريف المواسير (ASME)', value: '🟢 تشيلد/مياه: أبيض على أخضر · 🔴 حريق: أبيض على أحمر · 🔵 هواء مضغوط: أبيض على أزرق' }
        ],
        warnings: [
          'ممنوع ملامسة الماسورة للتحميل الحديد مباشرة بدون قطعة عزل عالية الكثافة (High-Density Insulation / Wooden Block + Saddle) لمنع الجسر الحراري والتنقيط على الجبسمبورد.',
          'ممنوع البدء في العزل قبل نجاح اختبار الضغط الهيدروستاتيكي (Hydrostatic Test) واستلام الاستشاري.',
          'عدم تركيب Dielectric Union بين النحاس والصلب يسبب تآكل جلفاني سريع (Galvanic Corrosion) وتسريب عند الوصلات.'
        ],
        details: 'مرجع ASHRAE 90.1 وASME (ملخص IMPORTANT FROM HVAC CODE):\n• ضغط تشغيل مواسير التشيلد القياسي: 1520 kPa عند 16°C (مواسير Carbon Steel Sch 40 حتى DN 300، وStandard Schedule للأكبر).\n• الوصلات ≤ 2" يُسمح بالمحابس المسننة (Threaded)؛ والأكبر Flanged أو Grooved.\n• عزل الدكت (ASHRAE 90.1): R-1.41 للخارجي، R-1.06 للأماكن غير المكيفة، R-0.34 للأماكن المكيفة غير المباشرة.\n• احرص على استمرارية حاجز البخار (Vapor Barrier) فوق كل الفلنجات والمحابس مع عمل كسوة ألومنيوم (Cladding) للمواسير المكشوفة على السطح.',
        svgType: null,
        photos: [],
        sources: [
          { label: 'IMPORTANT FROM HVAC CODE (ASHRAE 90.1 / ASME)', url: 'https://drive.google.com/file/d/1wcd77cEGJPTOSY62rLig8BQQK6abGOf6/view?usp=drivesdk', time: '' }
        ]
      },
      {
        id: 'kb-hvac-piping-ref',
        title: 'ضغوط اختبار الفريون وتحاميل مواسير Hydronic وUPVC',
        discipline: 'تكييف',
        disciplines: ['تكييف', 'سباكة'],
        context: 'تنفيذ وموقع',
        pinned: false,
        linkedQaId: 'chk-chw',
        keywords: 'فريون نيتروجين اختبار ضغط r410a r407c r134a تحاميل مواسير upvc hydronic carbon steel hanger spacing 23 05 29',
        quickPoints: [
          { label: 'ضغط اختبار R-410A (نيتروجين)', value: 'سحب تكييف: 20.7 bar (2068 kPa) · سائل / Heat Pump: 36.9 bar (3689 kPa)' },
          { label: 'ضغط اختبار R-407C / R-134a', value: 'R-407C: 15.9 / 26.2 bar · R-134a: 7.9 / 15.5 bar' },
          { label: 'تحاميل الصلب الرأسية (Carbon Steel)', value: 'عند كل دور وبحد أقصى 4.5 m بين التحاميل (Sec 23 05 29)' },
          { label: 'تحاميل UPVC أفقياً (15–100mm)', value: '15mm: 60cm · 25mm: 75cm · 40mm: 90cm · 50mm: 105cm · 75mm: 135cm · 100mm: 150cm' },
          { label: 'تحاميل UPVC أفقياً (150–200mm)', value: '150mm: 180cm · ≥200mm: 215cm (ورأسياً 300–360cm · تيش 16mm)' }
        ],
        warnings: [
          'ممنوع تماماً اختبار مواسير الفريون بالأكسجين أو الهواء المضغوط — الاختبار بغاز النيتروجين الجاف (OFN) فقط!',
          'في مواسير التشيلد الطويلة (≥ 6 m) استخدم Roller Hangers / Spring Hangers عند التمدد الحراري ولا تثبّت المسار بالكامل كـ Fixed Anchor.'
        ],
        details: 'مرجع Section 23 05 29 (Hangers & Supports) وجدول ضغوط الفريون:\n• جدول مسافات تحاميل مواسير UPVC (أفقي / رأسي / قطر التيش):\n  15mm: 60 / 120 cm (10mm) · 20mm: 70 / 140 cm (10mm) · 25mm: 75 / 150 cm (10mm)\n  32mm: 80 / 160 cm (10mm) · 40mm: 90 / 180 cm (10mm) · 50mm: 105 / 210 cm (10mm)\n  75mm: 135 / 270 cm (13mm) · 100mm: 150 / 300 cm (16mm) · 150mm: 180 / 360 cm (16mm) · ≥200mm: 215 / 360 cm (16mm).\n• لمواسير البخار والـ Hydronic الأفقية < 6m: Clevis Hanger قابل للضبط؛ ≥ 6m: Roller/Spring Hanger.',
        svgType: null,
        photos: [],
        sources: [
          { label: 'IMPORTANT FROM HVAC CODE (Sec 23 05 29)', url: 'https://drive.google.com/file/d/1wcd77cEGJPTOSY62rLig8BQQK6abGOf6/view?usp=drivesdk', time: '' }
        ]
      },
      {
        id: 'kb-mep-fasteners-hardware',
        title: 'دليل المثبّتات وإكسسوارات التحميل (الأكمون، Setting Tool، C-Channel، والهناجر)',
        discipline: 'مكتب فني وعام',
        disciplines: ['مكتب فني وعام', 'تكييف', 'سباكة', 'حريق'],
        context: 'تنفيذ وموقع',
        pinned: true,
        linkedQaId: 'chk-hvac',
        keywords: 'أكمون أكمونات تيش بنطة هيلتي setting tool drop in wedge chemical anchor beam clamp c-channel unistrut double spring nut clevis pear hanger roller pir armafix خردوات مثبتات تحاميل pr mto',
        quickPoints: [
          { label: 'تيش M8 (صرف 50–75 · PPR ≤63 · دكت صغير)', value: 'أكمون M8×30 · بنطة هيلتي 10 mm · Setting Tool M8' },
          { label: 'تيش M10 (صرف 110 · PPR 75–110 · حريق ≤4" · دكت متوسط)', value: 'أكمون M10×40 · بنطة هيلتي 12 mm · Setting Tool M10' },
          { label: 'تيش M12 (صرف 160–200 · تشيلد 2½"–4" · حريق 5–8" · دكت كبير)', value: 'أكمون M12×50 · بنطة هيلتي 15–16 mm · Setting Tool M12' },
          { label: 'تيش M16 (حريق 10–12" · تشيلد 6–8" · أحمال ثقيلة)', value: 'أكمون M16×65 · بنطة هيلتي 20 mm · Setting Tool M16' },
          { label: 'مجرى C-Channel / Unistrut للدكت', value: '≤750mm: 41×21 | 751–1500: 41×41 | >1500mm: Double 41×41 (ضهر في ضهر)' },
          { label: 'إكسسوارات كل تيش في طلب الشراء (PR)', value: '1 أكمون + 2 صامولة + 2 وردة (+ Spring Nut ووردة مربعة للـ C-Channel)' },
          { label: 'أنواع التثبيت الخرساني والحديدي', value: 'Drop-In (سقف) | Wedge (قواعد طلمبات) | Chemical (أحمال عالية) | Beam Clamp (كمرات حديد)' },
          { label: 'كراسي عزل التشيلد (CHW Inserts)', value: 'PIR/PUF أو مطاط Armafix (≤3") أو خشب معالج (≥4") + سادل صاج مجلفن' }
        ],
        warnings: [
          'ممنوع دقّ الأكمون (Drop-In Anchor) بمسمار عادي أو مفك — لازم Setting Tool بنفس مقاس الأكمون، وإلا هيبوّظ سن الأكمون الداخلي ومش هيربط التيش أو هيفكّ تحت الحمل!',
          'في الحريق (NFPA 13 / FM 2-0): ممنوع تيش M8 نهائياً — الحد الأدنى M10 (3/8") حتى لماسورة 1 بوصة.',
          'في مواسير التشيلد المعزولة (CHW): مقاس الهانجر (Clevis) يُطلب على القطر الخارجي للعزل (OD الماسورة + 2× سمك العزل) وليس قطر الماسورة الحديد، مع لف Alu-Tape بتداخل 5 سم يمين وشمال الكرسي.',
          'عند التخريم في الخرسانة للأكمون: نظّف الثقب من التراب بالمنفاخ قبل تركيب الأكمون وتأكد من عمق الثقب المطابق لطول الأكمون (30 / 40 / 50 / 65 mm).',
          'في الدكت الضخم (>1500mm) عند استخدام Double C-Channel (Back-to-Back): اضرب أمتار الـ C-Channel × 2 في طلب الشراء (PR).'
        ],
        details: 'المرجع العملي السريع لطلبات الشراء (PR) واستلام المثبّتات في الموقع:\n\n1) لماذا الـ Setting Tool إلزامي مع الأكمون (Drop-In Anchor)؟\n• الأكمون عبارة عن جلبة بسن داخلي وفي قاعها مخروط تمدد (Expander Plug). أداة الـ Setting Tool لها كتف (Shoulder) يوقف الدق عند العمق المظبوط بالظبط عشان يفتح المخروط في الخرسانة من غير ما يلمس السن الداخلي للتيش.\n\n2) متى تختار كل نوع تثبيت؟\n• Drop-In Anchor (أكمون دق): القياسي لتعليق الإتياش في السقف الخرساني (دكت ومواسير).\n• Wedge Anchor / Through-Bolt: لتثبيت قواعد الطلمبات والمراوح والـ AHU على القواعد الخرسانية (أحمال قص وشد عالية).\n• Chemical Anchor (تزريع إيبوكسي): للأحمال الثقيلة جداً أو القريبة من حافة الخرسانة أو الخرسانة الضعيفة.\n• Beam Clamp: للتعليق في كمرات الحديد (I-Beam) بالمصانع والهناجر بدون تخريم أو لحام.\n\n3) دليل الهناجر حسب النظام:\n• صرف uPVC / Kessel PP و تغذية PPR: أفيز بكوتش (Rubber-lined Clamp) لعزل الاهتزاز ومنع تجريح الماسورة.\n• حريق Black Steel: Pear Hanger (≤2") و Clevis Hanger (≥2½") معتمد UL/FM.\n• تشيلد CHW: Clevis على القطر الخارجي للعزل + كرسي عازل (PIR/Armafix/Hardwood) + سادل صاج مجلفن 120°–180° (و Roller للخطوط الطويلة ≥6" للتمدد).\n• دكت مستطيل: ترابيز C-Channel (أو Double C-Channel فوق 1500mm) بطول = W + (2×سمك العزل) + 10 سم + Spring Nuts وورد مربعة.',
        photos: []
      },
      {
        id: 'kb-sanitary-vent-encyclopedia',
        title: 'موسوعة تهوية الصرف الصحي والبيارات والسيفونات (IPC Ch.9 & Ch.10)',
        discipline: 'سباكة',
        disciplines: ['سباكة'],
        context: 'أكواد ومعايير',
        pinned: true,
        linkedQaId: 'chk-drainage',
        keywords: 'تهوية صرف vent circuit relief wet stack sump aav trap arm double trapping floor gully بيبة سيفون بيارة ipc 906 909 912 914 1002 hydraulic jump 10d',
        quickPoints: [
          { label: 'حد فرق الضغط لحماية السيفون (IPC 901.2)', value: '±1 in.WC (249 Pa) · عمق حاجز المياه ≥ 50 mm' },
          { label: 'قطر التهوية الفردية / الفرع (IPC 906.2)', value: '≥ ½ الصرف (عملياً Ø50mm) · لو الطول > 12.2م يكبر نمرة' },
          { label: 'مسافة السيفون عن التهوية (IPC Table 909.1)', value: 'Ø32: 1.52م | Ø40: 1.83م | Ø50: 2.44م | Ø75: 3.66م | Ø110: 4.88م' },
          { label: 'الارتفاع فوق الفيضان والميل (IPC 905)', value: '≥ 15 سم (6") فوق Flood Rim · ربط Above Centerline · ميل 0.5–1% لفوق' },
          { label: 'التهوية الدائرية (Circuit Vent — IPC 914)', value: '≤ 8 أجهزة/دائرة · الربط بين أبعد جهازين · Relief Vent عند ≥ 4 WCs + أدوار أعلى' },
          { label: 'التهوية الرطبة (Wet Vent — IPC 912)', value: '≤ مجموعتين في نفس الدور · 1→40 | 4→50 | 6→63 | 12→75mm (حد أقصى 12 DFU)' },
          { label: 'عمود التهوية المستقل (Vent Stack — IPC 904)', value: 'إلزامي ≥ 5 أدوار · ربط القاعدة داخل ≤ 10D (عكس فرع الصرف بعد ≥ 10D)' },
          { label: 'تهوية البيارات (Sump Vent — IPC 906.5.1)', value: 'حسب GPM وطول مكافئ (×1.5 للقطع) · غطاء Gastight · ممنوع AAV نهائياً' },
          { label: 'نهاية التهوية على السطح (IPC 903.5)', value: 'بعد أفقي ≥ 3م عن أي شباك/باب/Fresh Air أو أعلى منه بـ ≥ 90 سم' },
          { label: 'الحوض مع البيبة (IPC 1002.1 vs العرف المصري)', value: 'IPC: كل حوض بـ P-Trap مستقل بعد البيبة | مصري (Floor Gully): بدون سيفون حوض منعاً للـ Double Trap' }
        ],
        warnings: [
          'ممنوع تماماً تركيب سيفونين على التوالي (Double Trapping — IPC 1002.1) مثل سيفون تحت الحوض + بيبة بسيفون، لأنه يسبب Air Lock وصرف بطيء وبقبقة.',
          'ممنوع تركيب AAV على بيارة الصرف الصحي (Sump Pit) لأنها تولد ضغطاً موجباً وقت الملء، وممنوع الاعتماد على AAV للمبنى بالكامل دون عمود مفتوح للخارج.',
          'في كود IPC 1002.1 حرفياً (فنادق/مستشفيات/مصانع أغذية): لا يصح ربط حوض بدون سيفون على البيبة لأن السقوط الرأسي (~85 سم) يتجاوز الحد الأقصى 61 سم (24")؛ الحل المطابق هو P-Trap مستقل للحوض يُربط بعد البيبة + Trap Primer للبيبة.',
          'احذر الخلط عند قاعدة العمود: فرع الصرف الأفقي يُمنع داخل 10D (قفزة هيدروليكية — IPC 704.3)، بينما قاعدة الـ Vent Stack تُربط داخل ≤ 10D (IPC 904.4) لتنفيس الضغط الموجب.',
          'لا تضع نقطة التهوية أقرب من 2× قطر الماسورة من السيفون (Crown Venting ممنوع — IPC 909.3).'
        ],
        details: 'دليل مرجعي تنفيذي وتصميمي شامل للتهوية والسيفونات (IPC 2021 Chapters 9 & 10):\n\n1) متى لا نحتاج ماسورة تهوية إضافية؟\n• إذا كان المبنى أقل من 5 أدوار (لا يلزم Vent Stack) وكانت مسافة السيفون عن عمود الصرف المفتوح للسطح (Stack Vent) ضمن جدول IPC 909.1 ومجموع الهبوط بالميل لا يتجاوز قطر الماسورة (IPC 909.2).\n\n2) تحاميل خطوط التهوية:\n• خطوط التهوية تحمل هواءً فقط (وزن خفيف)، فتُحمّل بأفيزان عادية بكوتش (Rubber-lined Clamps) كل 80 سم لقطر Ø75mm دون الحاجة لقطاعات حديد ثقيلة، مع الحفاظ على ميل 0.5%–1% لأعلى في اتجاه العمود لتصريف أي تكثيف بالجاذبية.\n\n3) تهوية البيارات (Sump Pit):\n• تُركب فتحة التهوية في أعلى نقطة بجنب البيارة فوق منسوب High Water Alarm.\n• في نظام طلمبتين (1 Duty + 1 Standby) يُحسب قطر التهوية على تصرف طلمبة واحدة؛ وإذا كانت الطلمبتان تعملان معاً في الذروة يُحسب على مجموع التصرفين.\n• غطاء البيارة يجب أن يكون محكماً للغازات (Gastight) بجوان ومسامير وإلا ستتسرب الروائح للمكان قبل الوصول لماسورة التهوية.',
        photos: []
      },
      {
        id: 'kb-sanitary-slopes',
        title: 'ميول الصرف الصحي والـ Cleanouts والتهوية (IPC 2021)',
        discipline: 'سباكة',
        disciplines: ['سباكة'],
        context: 'أكواد ومعايير',
        pinned: true,
        linkedQaId: 'chk-drainage',
        keywords: 'صرف صحي ميول ميل طبة تسليك كلين اوت تهوية سيفون بيب p-trap cleanout slope vent ipc 704 708 312 long sweep',
        quickPoints: [
          { label: 'ميول المواسير ≤ 2½" (IPC 704.1)', value: '2% (2 سم لكل متر / 1/4" per ft)' },
          { label: 'ميول المواسير 3" حتى 6"', value: '1% (1 سم لكل متر / 1/8" per ft)' },
          { label: 'ميول المواسير ≥ 8"', value: '0.5% (0.5 سم لكل متر / 1/16" per ft)' },
          { label: 'قاعدة عدم تقليل القطر (IPC 704.2)', value: 'ممنوع تقليل قطر الصرف في اتجاه السريان إطلاقاً' },
          { label: 'مسافات طبات التسليك (Cleanouts)', value: 'كل 30 m (100 ft) أفقياً · عند تغير اتجاه >45° · أسفل كل Stack' },
          { label: 'عمق حاجز المياه (P-Trap Seal)', value: '50–100 mm (2"–4") لمنع الروائح ومنع السحب بالـ Vent' }
        ],
        warnings: [
          'ممنوع استخدام كوع 90° حاد (Short Sweep) في تغيير الاتجاه الأفقي للصرف — استخدم 2×45° أو Long Sweep لمنع السدد.',
          'الميل الزائد عن اللازم خطير زي الميل القليل! لأنه بيفصل المياه عن المخلفات الصلبة وبيسبب سدد متكرر.',
          'ممنوع تجميع صرف العمل (WC / Soil) على سيفون الأرضية (Floor Drain) — يروح للعمود الرئيسي مباشرة.'
        ],
        details: 'ملخص مرجعي من كود IPC 2021 (Chapters 3, 7, 9):\n• أي تغير في الاتجاه من رأسي لأفقي (قاعدة الـ Stack) يُنفذ بكوعين 45° + وصلة مستقيمة أو كوع Long Sweep.\n• اختبار تسريب الصرف الداخلي (IPC 312.2): ملء الشبكة بعمود مياه ارتفاعه لا يقل عن 3 m (10 ft) لمدة 15 دقيقة بدون أي هبوط أو ترشيح قبل التقفيل والردم.\n• اختبار الكرة (Ball Test): تمرير كرة خشبية/مطاطية قطرها أقل 12mm من القطر الداخلي للماسورة للتأكد من خلو المسار من الزوائد والأسمنت.',
        svgType: null,
        photos: []
      },
      {
        id: 'kb-external-chlorination',
        title: 'استلام الشبكات الخارجية والغسيل والتعقيم بالكلور (Infrastructure)',
        discipline: 'سباكة',
        disciplines: ['سباكة', 'حريق'],
        context: 'تنفيذ وموقع',
        pinned: false,
        linkedQaId: 'chk-drainage',
        keywords: 'شبكات خارجية بنية تحتية ردم فرشة رمل دك invert level thrust block دعامات صد تعقيم كلور كلورة غسيل chlorination ppm 50',
        quickPoints: [
          { label: 'فرشة الرمل والردم حول المواسير', value: 'فرشة رمل نظيف 10–15 cm أسفل الماسورة + 10–20 cm أعلاها' },
          { label: 'طبقات الردم والدك (Compaction)', value: 'طبقات ≤ 25 cm مع الترطيب والدك بنسبة ≥ 90% من الكثافة القصوى' },
          { label: 'دعامات الصد الخرسانية (Thrust Blocks)', value: 'عند الأكواع والتيهات — الانتظار 5 أيام على الأقل قبل اختبار الضغط' },
          { label: 'اختبار ضغط الشبكات الخارجية', value: 'طول المقطع ≤ 300 m · ضغط 10–15 bar (ساعتين مكشوف / 4 ساعات مردوم)' },
          { label: 'التعقيم بالكلور (Chlorination)', value: 'تركيز 50 ppm لمدة ≥ 3 ساعات · كلور متبقي عند النهايات ≥ 0.25 ppm' },
          { label: 'الغسيل النهائي والفحص المعملي', value: 'غسيل بمياه نظيفة لمدة يومين على الأقل ثم سحب عينات للمعمل' }
        ],
        warnings: [
          'ممنوع البدء في اختبار الضغط قبل مرور 5 أيام على صب دعامات الصد الخرسانية (Thrust Blocks) وإلا هتتحرك الوصلات.',
          'ممنوع ردم الوصلات قبل اختبار الضغط؛ اترك الرؤوس والوصلات مكشوفة للفحص البصري أثناء الاختبار مع ردم جزئي بينها لتثبيت الماسورة.',
          'أثناء التنفيذ اليومي: سد نهاية الماسورة المفتوحة بطبة محكمة بنهاية كل وردية لمنع دخول مخلفات أو أتربة.'
        ],
        details: 'مستخلص من ملف الخلاصة في تنفيذ واستلام شبكات الصرف والمياه:\n• ضغوط اختبار الشبكات الخارجية: زهر مرن (Ductile) وصلب لحام حتى 15 bar · صلب مسنن حتى 10 bar.\n• جرعة التعقيم: 1 كجم غاز كلور لكل 20 م³ مياه (أو 1 كجم هيبوكلوريت/HTH لكل 14 م³) لتحقيق 50 ppm.\n• لو عينة نهاية الخط أعطت أقل من 0.25 ppm كلور متبقي تُفرّغ الشبكة وتُعاد عملية التعقيم بالكامل.\n• بعد الاستلام النهائي يتم عمل الرفع المساحي (As-Built) شاملة إحداثيات المطابق ومنسوب القاع (Invert Level).',
        svgType: null,
        photos: [],
        sources: [
          { label: 'الخلاصة في تنفيذ واستلام شبكات الصرف والمياه', url: 'https://drive.google.com/file/d/1Jwsgao8sStioKNnyIEZt0JgnHStdCbBl/view?usp=drivesdk', time: '' }
        ]
      }
    ],
    experienceLogs: [
      {
        id: 'exp-sample-1',
        title: 'تعارض درج وحدة حوض Vanity مع مخرج الصرف',
        discipline: 'سباكة',
        tag: 'خبرة تنفيذية',
        projectContext: 'مشروع تشطيب سكني',
        date: '2026-11-18',
        isDraft: false,
        lesson: 'في أي حمام فيه وحدة حوض بأدراج، ارفع الصرف لـ 50–55 سم والتغذية لـ 55–60 سم بعد مراجعة كتالوج الوحدة قبل التأسيس.',
        journal: 'بعد ما السيراميك ركب وبدأنا نركب وحدات الحوض الجاهزة، اكتشفنا إن الدرج السفلي بيخبط في كوع الصرف لأن التأسيس كان معمول على 45 سم القياسي. اضطرينا نعدل في ظهر الدرج بالنجار عشان نعدي الموقف. من يومها بقيت بطلب كتالوج الوحدات من المعماري قبل استلام تأسيس السباكة.',
        linkedKbId: 'kb-plumbing-heights',
        promotedIds: [],
        photos: []
      }
    ],
    checklists: [
      {
        id: 'chk-hvac',
        title: 'استلام دكت التكييف',
        enTag: 'HVAC IR',
        folder: 'تكييف',
        linkedKbId: 'kb-duct-smacna',
        items: [
          { id: 'h1', text: 'مطابقة تخانة الصاج (Gauge) والماتريال مع الـ Material Submittal المعتمد', status: null, note: '' },
          { id: 'h2', text: 'التأكد من مسافات التحاميل (Supports) وأقطار التيش والزوايا حسب SMACNA', status: null, note: '' },
          { id: 'h3', text: 'إحكام الفلنجات والوصلات وتطبيق السيلانت (Duct Sealant) بالكامل', status: null, note: '' },
          { id: 'h4', text: 'نجاح اختبار التسريب / الضوء / الدخان قبل تركيب العزل', status: null, note: '' },
          { id: 'h5', text: 'تغطية العزل بالكامل وسلامة حاجز البخار (Vapor Barrier) وشريط الألومنيوم', status: null, note: '' },
          { id: 'h6', text: 'استلام الفلكسبل دكت: مشدود 100% بدون كشكشة أو خنق عند الأكواع ومعلّق بحزام عريض كل ≤ 1.5م', status: null, note: '' },
          { id: 'h7', text: 'استلام وصلة الكانفاس: عرض 10–15 سم، راكبة على استقامة واحدة ومستريحة بدون شد أو استخدام كـ Offset', status: null, note: '' },
          { id: 'h8', text: 'مراجعة الفيتنجز: عرض البرانش ≥ رقبة الدفيوزر بـ 2"، والـ VCD/Reducer بعد ≥ 10 سم من الـ Take-off مع باب كشف (Access Door)', status: null, note: '' },
          { id: 'h9', text: 'التحاميل: الدكت الرأسي بزاوية U كل ≤ 3م، والدائري بـ U-Bolt، وممنوع تحميل أي خدمات خارجية على تياش الدكت', status: null, note: '' },
          { id: 'h10', text: 'تركيب Fire Damper + Fire Sealant عند اختراق الحوائط المقاومة للحريق (NFPA 90A)، وممنوع مرور الفلكسبل خلالها', status: null, note: '' },
          { id: 'h11', text: 'التأكد من مسافة 2.5D–3D دكت مستقيم قبل وبعد المروحة (وبحد أدنى مطلق 1.5D في الأماكن الضيقة بدون كوع ملاصق)، وعزل الـ Plenum Box خارجياً وداخلياً (Armaflex)', status: null, note: '' },
          { id: 'h12', text: 'مسافات فصل الـ Intake عن الـ Exhaust طبقاً لـ ASHRAE 62.1 Table 5.5.1 (Class 2=3م، جراج/قمامة=5م، Class 4=10م، أبراج تبريد=7.5م) + Rain Hood ≤ 2.5 م/ث وBird Screen ≤ 13 مم', status: null, note: '' },
          { id: 'h13', text: 'تهوية الجراجات (الكود المصري): تقسيم السحب ⅔ علوي (≥ 2.2م) و⅓ سفلي (0.3م) بـ Motorized Smoke Damper يقفل السفلي بالحريق + حساسات CO كل 200–300م² + مراوح Fire-Rated ساعتين @ 300–400°م', status: null, note: '' }
        ]
      },
      {
        id: 'chk-chw',
        title: 'استلام مواسير المياه المثلجة (تشيلد — CHW)',
        enTag: 'Chilled Water IR',
        folder: 'تكييف',
        linkedKbId: 'kb-chw-insulation',
        items: [
          { id: 'cw1', text: 'مطابقة خامة وسمك المواسير (Carbon Steel Sch 40 حتى DN300) مع الـ Material Submittal المعتمد', status: null, note: '' },
          { id: 'cw2', text: 'فحص جودة اللحامات وأسلاك اللحام (E6010 للجذر + E7018 للوش) والوصلات الميكانيكية (Grooved / Flanged)', status: null, note: '' },
          { id: 'cw3', text: 'التأكد من مسافات التحاميل وتركيب القطع العازلة عالية الكثافة (High-Density Blocks + Saddles) لمنع التكثيف', status: null, note: '' },
          { id: 'cw4', text: 'تركيب Dielectric Unions عند التقاء المعادن المختلفة (نحاس مع حديد) لمنع التآكل الجلفاني', status: null, note: '' },
          { id: 'cw5', text: 'وجود محابس تنفيس هواء أوتوماتيك (AAV) عند أعلى النقاط ومحابس صرف (Drain Valves) عند أوطى النقاط', status: null, note: '' },
          { id: 'cw6', text: 'إتمام ونجاح الاختبار الهيدروستاتيكي (1.5× ضغط التشغيل بحد أدنى 10 bar) قبل العزل بدون أي تسريب', status: null, note: '' },
          { id: 'cw7', text: 'إتمام الغسيل الكيميائي (Flushing & Chemical Treatment) وتنظيف مصافي Y-Strainers قبل التشغيل', status: null, note: '' },
          { id: 'cw8', text: 'مطابقة سمك العزل (ASHRAE 90.1) واستمرارية حاجز البخار (Vapor Barrier) وتركيب الكلادينج للمواسير الخارجية', status: null, note: '' },
          { id: 'cw9', text: 'تركيب علامات التعريف واتجاه السريان (ASME: أبيض على أخضر) وتجهيز الـ Hook-up Valves للوحدات', status: null, note: '' }
        ]
      },
      {
        id: 'chk-plumbing',
        title: 'استلام تأسيس السباكة',
        enTag: 'Plumbing IR',
        folder: 'سباكة',
        linkedKbId: 'kb-plumbing-heights',
        items: [
          { id: 'p1', text: 'مراجعة جميع المناسيب من الشرب المعماري (+1.00m FFL) وليس من الخرسانة', status: null, note: '' },
          { id: 'p2', text: 'مراجعة مناسيب الصرف والتغذية مع كتالوج وحدات الفانيتي والأجهزة الصحية', status: null, note: '' },
          { id: 'p3', text: 'التأكد من استقامة وضبط شاسيه القاعدة المعلقة على علامة المتر (مسامير 32–35 سم)', status: null, note: '' },
          { id: 'p4', text: 'مراجعة ميول مواسير الصرف واختبار سريان المياه والغمر', status: null, note: '' },
          { id: 'p5', text: 'إتمام اختبار ضغط البولي (DIN 1988-2) واعتماد القراءات قبل التقفيل', status: null, note: '' }
        ]
      },
      {
        id: 'chk-drainage',
        title: 'استلام شبكات الصرف الصحي (Sanitary IR)',
        enTag: 'Sanitary Drainage IR',
        folder: 'سباكة',
        linkedKbId: 'kb-sanitary-slopes',
        items: [
          { id: 'd1', text: 'مراجعة الميول بميزان الميه (2% لأقطار ≤2.5" و1% لأقطار 3"–6") وعدم وجود ميول عكسية أو بطن في الماسورة', status: null, note: '' },
          { id: 'd2', text: 'التأكد من عدم تقليل قطر ماسورة الصرف في اتجاه السريان (IPC 704.2) ومطابقة الأقطار للوحات المعتمدة', status: null, note: '' },
          { id: 'd3', text: 'استخدام كوعين 45° أو Long Sweep في التحويلات الأفقية وقاعدة الـ Stack ومنع الكوع 90° الحاد', status: null, note: '' },
          { id: 'd4', text: 'توفير طبات التسليك (Cleanouts) كل ≤30m وعند تغير الاتجاه >45° وأسفل كل عمود صرف مع سهولة الوصول لها', status: null, note: '' },
          { id: 'd5', text: 'التحقق من مسافات تحاميل مواسير UPVC وعدم تسبب التحميل في خنق أو عكس ميل الماسورة', status: null, note: '' },
          { id: 'd6', text: 'مراجعة الجرابات (Sleeves) عند اختراق الكمرات والحوائط وتقفيل موانع الحريق (Firestop) في المناور', status: null, note: '' },
          { id: 'd7', text: 'فحص سيفون الأرضية (Floor Drain) وعمق الـ P-Trap (50–100mm) وفصل صرف القاعدة عن السيفون', status: null, note: '' },
          { id: 'd8', text: 'إتمام اختبار الغمر بالمياه (عمود 3m لمدة 15 دقيقة — IPC 312) واختبار الكرة (Ball Test) بدون تسريب', status: null, note: '' }
        ]
      },
      {
        id: 'chk-fire',
        title: 'استلام شبكة مكافحة الحريق',
        enTag: 'Fire Fighting IR',
        folder: 'حريق',
        linkedKbId: 'kb-fire-hydro',
        items: [
          { id: 'f1', text: 'مطابقة أقطار المواسير (SCH 40 / Seamless) واعتماد الخامات والمحابس (UL/FM)', status: null, note: '' },
          { id: 'f2', text: 'مراجعة جودة اللحامات أو وصلات الـ Grooved Couplings وعدم وجود تسريب', status: null, note: '' },
          { id: 'f3', text: 'مراجعة مسافات التحاميل (Hangers) والـ Sway Bracing حسب NFPA 13', status: null, note: '' },
          { id: 'f4', text: 'مراجعة توزيع ومناسيب الرشاشات (Sprinklers) وتنسيقها مع السقف المعلق (RCP)', status: null, note: '' },
          { id: 'f5', text: 'إتمام الاختبار الهيدروستاتيكي (200 psi لمدة ساعتين) قبل الطلاء أو التقفيل', status: null, note: '' },
          { id: 'f6', text: 'التحقق من أسلاك اللحام (E6010 للجذر + E7018 من حافظة تسخين للوش) وفحص أعقاب السلك على الأرض ومنع E6013', status: null, note: '' },
          { id: 'f7', text: 'مطابقة لون زجاج الرشاش ودرجة الحرارة وعدم خلط الـ K-Factor أو النوع داخل نفس منطقة الخطورة', status: null, note: '' },
          { id: 'f8', text: 'التأكد من مسافة ≥ 30 cm بين التحميل وأقرب رشاش علوي (Upright) ومسافات التعليق (3.6m لـ 1" و4.5m لـ 1¼" فأكبر)', status: null, note: '' },
          { id: 'f9', text: 'التحقق من تثبيت الأكمون/الفيشر في الخرسانة المسلحة فقط ومنع التثبيت في الطوب المفرّغ (Hollow Block)', status: null, note: '' },
          { id: 'f10', text: 'مراجعة وصلة الدفاع المدني FDC (≥ 4" على جانب الشبكة + Check Valve + Automatic Drip) ومقاس الـ Main Drain حسب قطر الرايزر', status: null, note: '' }
        ]
      },
      {
        id: 'chk-shop',
        title: 'ما قبل الـ Shop Drawing (الـ 11 خطوة)',
        enTag: 'Pre-Shop',
        folder: 'مكتب فني وتصميم',
        isShopMode: true,
        linkedKbId: 'kb-coord-rules',
        items: [
          { id: 's1', text: '1. آخر إصدار لوحات IFC Drawings المعتمدة', status: null, note: '' },
          { id: 's2', text: '2. مراجعة المواصفات الفنية (Specifications)', status: null, note: '' },
          { id: 's3', text: '3. مطابقة اللوحات المعمارية (Architectural Drawings & RCP)', status: null, note: '' },
          { id: 's4', text: '4. مطابقة اللوحات الإنشائية (Structural Beams & Slabs)', status: null, note: '' },
          { id: 's5', text: '5. التنسيق مع باقي تخصصات MEP (Coordination)', status: null, note: '' },
          { id: 's6', text: '6. مراجعة جداول المعدات والأجهزة (Equipment & Fixture Schedules)', status: null, note: '' },
          { id: 's7', text: '7. التحقق من لوحات الـ Approved Shop Drawings السابقة', status: null, note: '' },
          { id: 's8', text: '8. مطابقة اعتمادات الخامات (Material Submittals)', status: null, note: '' },
          { id: 's9', text: '9. مراجعة النوت الحسابية (Calculations)', status: null, note: '' },
          { id: 's10', text: '10. حصر ملاحظات الاستشاري والـ RFIs السابقة', status: null, note: '' },
          { id: 's11', text: '11. مطابقة الوضع القائم على الطبيعة (Site Condition)', status: null, note: '' }
        ]
      }
    ],
    tests: [
      {
        id: 'test-ppr',
        title: 'اختبار ضغط مواسير البولي',
        enTag: 'PPR · DIN 1988-2',
        folder: 'سباكة',
        hasTimer: true,
        timerPresets: [
          { label: '10 د (تعويض)', min: 10 },
          { label: '30 د (تمهيدي)', min: 30 },
          { label: '120 د (رئيسي)', min: 120 }
        ],
        linkedKbId: 'kb-ppr-test',
        mode: 'ppr',
        summary: '1.5× ضغط التشغيل · هبوط ≤ 0.6 bar (تمهيدي) و ≤ 0.2 bar (رئيسي)'
      },
      {
        id: 'test-duct-smoke',
        title: 'اختبار دخان وإضاءة الدكت',
        enTag: 'HVAC Smoke/Light',
        folder: 'تكييف',
        hasTimer: true,
        timerPresets: [
          { label: '15 د (فحص قطاع)', min: 15 },
          { label: '30 د (خط رئيسي)', min: 30 }
        ],
        linkedKbId: 'kb-duct-smacna',
        mode: 'duct_smoke',
        summary: 'فحص إحكام الوصلات والفلنجات بالسيلانت قبل تركيب العزل'
      },
      {
        id: 'test-fire-hydro',
        title: 'الاختبار الهيدروستاتيكي للحريق',
        enTag: 'NFPA 13 Hydrostatic',
        folder: 'حريق',
        hasTimer: true,
        timerPresets: [
          { label: '30 د (فحص مبدئي)', min: 30 },
          { label: '120 د (ساعتان NFPA)', min: 120 }
        ],
        linkedKbId: 'kb-fire-hydro',
        mode: 'fire_hydro',
        summary: '200 psi (13.8 bar) لمدة ساعتين بدون أي هبوط أو تسريب'
      },
      {
        id: 'test-chw-hydro',
        title: 'اختبار ضغط مواسير التشيلد (CHW)',
        enTag: 'CHW Hydrostatic',
        folder: 'تكييف',
        hasTimer: true,
        timerPresets: [
          { label: '120 د (ساعتان فحص)', min: 120 },
          { label: '240 د (4 ساعات استشاري)', min: 240 }
        ],
        linkedKbId: 'kb-chw-insulation',
        mode: 'chw_hydro',
        summary: '1.5× ضغط التشغيل (حد أدنى 10 bar) قبل العزل لمدة 2–4 ساعات أو 24 ساعة بدون هبوط'
      },
      {
        id: 'test-drain-flood',
        title: 'اختبار تسريب وغمر الصرف الصحي',
        enTag: 'IPC 312 Flood Test',
        folder: 'سباكة',
        hasTimer: true,
        timerPresets: [
          { label: '15 د (قياسي IPC 312)', min: 15 },
          { label: '30 د (تأكيد استشاري)', min: 30 }
        ],
        linkedKbId: 'kb-sanitary-slopes',
        mode: 'drain_flood',
        summary: 'ملء الشبكة بارتفاع عمود مياه 3m (10 ft) لمدة 15 دقيقة بدون هبوط في المنسوب أو ترشيح'
      }
    ],
    projects: [
      {
        id: 'proj-demo',
        name: 'مشروع تجريبي — مبنى إداري',
        createdAt: '2026-11-20',
        savedCalcs: [],
        savedTests: [],
        notes: [
          { id: 'pn1', date: '2026-11-20', text: 'تأكد من مراجعة منسوب السقف الساقط في الدور الأول قبل تصنيع دكت الممر الرئيسي.' }
        ]
      }
    ]
  };


  MEP.KB_FOLDERS = KB_FOLDERS;
  MEP.QA_FOLDERS = QA_FOLDERS;
  MEP.SVG_EYE = SVG_EYE;
  MEP.SVG_EYE_OFF = SVG_EYE_OFF;
  MEP.SEED_STATE = SEED_STATE;
})(window);
