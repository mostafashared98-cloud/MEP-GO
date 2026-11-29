# MEP Field Companion (Offline PWA — V3.0.2)

تطبيق ويب أوفلاين 100% (PWA) مصمّم خصيصاً لمهندس الميكانيكا (الموقع والمكتب الفني — HVAC / Plumbing / Fire Fighting).

## المميزات الأساسية (V3.0.2)
- **16 حاسبة هندسية مرجعية أوفلاين:** 6 تكييف (`Duct`, `CHW`, `Load`, `Duct Weight + MTO`, `Expansion Tank`, `Generator/Transformer Vent`)، 6 صحي (`Water WSFU`, `Booster & Vessel`, `Hot Water`, `Storm`, `Domestic Tanks`, `Drainage DFU + Sump + Grease Trap`)، 3 حريق (`Gas Suppression`, `Fire Tank & Pump`, `Fire Pipe Schedule NFPA 13`)، ومحول وحدات MEP.
- **موسوعة أكواد واستلام واختبارات:** 15 بطاقة معرفة مرجعية، 6 قوائم استلام (IR Checklists)، و5 اختبارات موقع تفاعلية بمؤقت وتقارير واتساب.
- **مخرجات عملية وحماية بيانات:** تصدير حصر الصاج كملف Excel أصلي (`.xlsx`) بمعادلات حية، تقارير `PDF A4` للمشاريع وأرشيف الخبرة، `Smart Merge`، ودعم الرجوع بـ Android Swipe Back واللصق الذكي من شات «خبراتي في الموقع».

## هيكلة الملفات (Zero-Build Modular PWA)
- `index.html` — هيكل الواجهة.
- `styles.css` — التصميم والوضع الليلي وقالب طباعة `A4`.
- `data-seed.js` — الموسوعة وقوائم الاستلام والاختبارات (فصل كامل للمحتوى).
- `app-core.js` — التخزين (`IndexedDB`)، النسخ الاحتياطي، `Smart Merge`، التصدير (`.xlsx` / `PDF`)، وإدارة التبويبات.
- `app-calcs.js` — الحاسبات الـ 16 وحفظ المدخلات والشريط العائم.
- `sw.js` + `manifest.json` + الأيقونات — التشغيل الأوفلاين وتثبيت التطبيق على الموبايل.
