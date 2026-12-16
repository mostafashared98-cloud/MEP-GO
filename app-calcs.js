(function(MEP) {
  'use strict';
  const {
    saveState, esc, showToast, copyText, openPickProjectModal,
    openKbDetail, openLightboxHtml, buildDuctMtoXlsxBytes, shareOrDownloadFile,
    getDuctSupportSvg, getRoundDuctSvg, formatBidiText, formatBidiHtml
  } = MEP;
  const setBidiHtml = (el, html) => {
    if (!el) return;
    el.innerHTML = formatBidiHtml ? formatBidiHtml(html) : html;
  };
  /* ==================== CALCULATORS ==================== */
  const CALC_LIST = [
    { id: 'units', name: '🔄 محول الوحدات', cat: 'general' },
    { id: 'hangers', name: '🪝 حوامل وتحاميل', cat: 'general' },
    { id: 'duct', name: '📐 مقاس الدكت', cat: 'hvac' },
    { id: 'chw', name: '🧊 مواسير التشيلد', cat: 'hvac' },
    { id: 'load', name: '❄️ الحمل الحراري', cat: 'hvac' },
    { id: 'ductwt', name: '⚖️ وزن الصاج والعزل', cat: 'hvac' },
    { id: 'exptank', name: '🛢️ خزان التمدد', cat: 'hvac' },
    { id: 'vent', name: '🌬️ تهوية المباني', cat: 'hvac' },
    { id: 'outlets', name: '🎛️ مخارج الهواء', cat: 'hvac' },
    { id: 'genvent', name: '🌀 تهوية مولد/محول', cat: 'hvac' },
    { id: 'water', name: '💧 مواسير التغذية', cat: 'plumbing' },
    { id: 'booster', name: '⚙️ طلمبة الرفع', cat: 'plumbing' },
    { id: 'hotwater', name: '🔥 سخانات المياه', cat: 'plumbing' },
    { id: 'storm', name: '🌧️ صرف الأمطار', cat: 'plumbing' },
    { id: 'domtank', name: '💧 خزانات ونقل مياه', cat: 'plumbing' },
    { id: 'drainage', name: '🚽 صرف وبيارة وشحوم', cat: 'plumbing' },
    { id: 'gasfire', name: '🧯 إطفاء بالغازات', cat: 'fire' },
    { id: 'firetank', name: '🚒 خزان وطلمبة حريق', cat: 'fire' },
    { id: 'firepipe', name: '🔥 أقطار مواسير الحريق', cat: 'fire' }
  ];
  let activeCalc = 'units';
  let calcFilter = 'all';

  function updateCalcFilterCounts() {
    const map = { all: CALC_LIST.length, hvac: 0, plumbing: 0, fire: 0, general: 0 };
    CALC_LIST.forEach(c => { if (map[c.cat] !== undefined) map[c.cat]++; });
    const labels = { all: 'الكل', hvac: 'تكييف', plumbing: 'صحي', fire: 'حريق', general: 'عام' };
    document.querySelectorAll('[data-cfilter]').forEach(btn => {
      const f = btn.dataset.cfilter;
      if (labels[f]) btn.textContent = `${labels[f]} (${map[f]})`;
    });
  }

  function renderCalcNav() {
    updateCalcFilterCounts();
    const filtered = CALC_LIST.filter(c => calcFilter === 'all' ? true : (calcFilter === 'fav' ? MEP.getState().favCalcs.includes(c.id) : c.cat === calcFilter));
    const wrap = document.getElementById('calcTabs');
    if (!filtered.length) { wrap.innerHTML = `<span style="font-size:12.5px;color:var(--text-muted);">لا توجد حاسبات في المفضلة بعد — اضغط ☆ على أي حاسبة لإضافتها.</span>`; document.querySelectorAll(".calc-pane").forEach(p => p.style.display = "none"); return; }
    if (!filtered.some(c => c.id === activeCalc)) activeCalc = filtered[0].id;
    wrap.innerHTML = filtered.map(c => `<button class="pill ${activeCalc === c.id ? 'active' : ''}" data-selcalc="${c.id}">${c.name}</button>`).join('');
    wrap.querySelectorAll('button').forEach(b => b.addEventListener('click', () => selectCalc(b.dataset.selcalc)));
    selectCalc(activeCalc);
  }

  function selectCalc(id) {
    activeCalc = id;
    document.querySelectorAll('.calc-pane').forEach(p => p.style.display = 'none');
    const pane = document.getElementById('calc-' + id);
    if (pane) pane.style.display = 'block';
    document.querySelectorAll('[data-selcalc]').forEach(b => b.classList.toggle('active', b.dataset.selcalc === id));
    document.querySelectorAll('[data-favcalc]').forEach(b => {
      const isFav = MEP.getState().favCalcs.includes(b.dataset.favcalc);
      b.textContent = isFav ? '★' : '☆'; b.classList.toggle('active', isFav);
    });
    if (typeof updateCalcStickyBar === 'function') setTimeout(updateCalcStickyBar, 30);
  }

  document.querySelectorAll('[data-cfilter]').forEach(b => b.addEventListener('click', () => {
    calcFilter = b.dataset.cfilter;
    document.querySelectorAll('[data-cfilter]').forEach(x => x.classList.toggle('active', x === b));
    renderCalcNav();
  }));
  document.querySelectorAll('[data-favcalc]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.favcalc;
    MEP.getState().favCalcs = MEP.getState().favCalcs.includes(id) ? MEP.getState().favCalcs.filter(x => x !== id) : MEP.getState().favCalcs.concat(id);
    saveState({ silentChange: true }); renderCalcNav();
  }));

  const UNIT_CATS = [
    {
      id: 'length', label: 'الطول · Length', defFrom: 'm', defTo: 'mm',
      units: [
        { id: 'm', name: 'Meter (m)', sym: 'm', toBase: 1 },
        { id: 'mm', name: 'Millimeter (mm)', sym: 'mm', toBase: 0.001 },
        { id: 'cm', name: 'Centimeter (cm)', sym: 'cm', toBase: 0.01 },
        { id: 'in', name: 'Inch (in)', sym: 'in', toBase: 0.0254 },
        { id: 'ft', name: 'Foot (ft)', sym: 'ft', toBase: 0.3048 }
      ]
    },
    {
      id: 'area', label: 'المساحة · Area', defFrom: 'm2', defTo: 'ft2',
      units: [
        { id: 'm2', name: 'Square Meter (m²)', sym: 'm²', toBase: 1 },
        { id: 'mm2', name: 'Square Millimeter (mm²)', sym: 'mm²', toBase: 1e-6 },
        { id: 'in2', name: 'Square Inch (in²)', sym: 'in²', toBase: 0.00064516 },
        { id: 'ft2', name: 'Square Foot (ft²)', sym: 'ft²', toBase: 0.09290304 }
      ]
    },
    {
      id: 'volume', label: 'الحجم · Volume', defFrom: 'm3', defTo: 'L',
      units: [
        { id: 'm3', name: 'Cubic Meter (m³)', sym: 'm³', toBase: 1 },
        { id: 'L', name: 'Liter (L)', sym: 'L', toBase: 0.001 },
        { id: 'ft3', name: 'Cubic Foot (ft³)', sym: 'ft³', toBase: 0.0283168466 },
        { id: 'gal_us', name: 'Gallon (US) (gal)', sym: 'gal (US)', toBase: 0.0037854118 },
        { id: 'gal_uk', name: 'Gallon (UK) (gal)', sym: 'gal (UK)', toBase: 0.00454609 }
      ]
    },
    {
      id: 'flow', label: 'التدفق · Flow Rate', defFrom: 'Ls', defTo: 'CFM',
      units: [
        { id: 'm3s', name: 'Cubic Meter per Second (m³/s)', sym: 'm³/s', toBase: 1 },
        { id: 'm3h', name: 'Cubic Meter per Hour (m³/h)', sym: 'm³/h', toBase: 1 / 3600 },
        { id: 'Ls', name: 'Liter per Second (L/s)', sym: 'L/s', toBase: 0.001 },
        { id: 'Lmin', name: 'Liter per Minute (L/min)', sym: 'L/min', toBase: 0.001 / 60 },
        { id: 'CFM', name: 'Cubic Foot per Minute (CFM)', sym: 'CFM', toBase: 0.00047194745 },
        { id: 'GPM_US', name: 'Gallon per Minute (US) (GPM)', sym: 'GPM (US)', toBase: 0.0037854118 / 60 },
        { id: 'GPM_UK', name: 'Gallon per Minute (UK) (GPM)', sym: 'GPM (UK)', toBase: 0.00454609 / 60 }
      ]
    },
    {
      id: 'velocity', label: 'السرعة · Velocity', defFrom: 'ms', defTo: 'FPM',
      units: [
        { id: 'ms', name: 'Meter per Second (m/s)', sym: 'm/s', toBase: 1 },
        { id: 'FPS', name: 'Foot per Second (FPS)', sym: 'FPS', toBase: 0.3048 },
        { id: 'FPM', name: 'Foot per Minute (FPM)', sym: 'FPM', toBase: 0.00508 }
      ]
    },
    {
      id: 'pressure', label: 'الضغط · Pressure', defFrom: 'bar', defTo: 'psi',
      units: [
        { id: 'Pa', name: 'Pascal (Pa)', sym: 'Pa', toBase: 1 },
        { id: 'kPa', name: 'Kilopascal (kPa)', sym: 'kPa', toBase: 1000 },
        { id: 'bar', name: 'Bar (bar)', sym: 'bar', toBase: 100000 },
        { id: 'psi', name: 'Pound per Square Inch (psi)', sym: 'psi', toBase: 6894.757 },
        { id: 'atm', name: 'Atmosphere (atm)', sym: 'atm', toBase: 101325 },
        { id: 'inWG', name: 'Inch Water Gauge (inWG)', sym: 'inWG', toBase: 249.0889 }
      ]
    },
    {
      id: 'mass', label: 'الكتلة · Mass', defFrom: 'kg', defTo: 'lb',
      units: [
        { id: 'kg', name: 'Kilogram (kg)', sym: 'kg', toBase: 1 },
        { id: 'g', name: 'Gram (g)', sym: 'g', toBase: 0.001 },
        { id: 'lb', name: 'Pound (lb)', sym: 'lb', toBase: 0.45359237 }
      ]
    },
    {
      id: 'temp', label: 'الحرارة · Temperature', defFrom: 'C', defTo: 'F', isTemp: true,
      units: [
        { id: 'C', name: 'Celsius (°C)', sym: '°C' },
        { id: 'F', name: 'Fahrenheit (°F)', sym: '°F' },
        { id: 'K', name: 'Kelvin (K)', sym: 'K' }
      ]
    },
    {
      id: 'cooling', label: 'التبريد · Cooling Load', defFrom: 'TR', defTo: 'HP_COOL',
      units: [
        { id: 'TR', name: 'Ton of Refrigeration (TR)', sym: 'TR', toBase: 3.5168528 },
        { id: 'HP_COOL', name: 'Horsepower (Cooling · 8000 BTU/hr)', label: 'Horsepower · تبريد (8000 BTU/hr)', sym: 'HP (تكييف)', toBase: 8000 / 3412.1416 },
        { id: 'kW', name: 'Kilowatt (kW)', sym: 'kW', toBase: 1 },
        { id: 'BTU', name: 'BTU per Hour (BTU/hr)', sym: 'BTU/hr', toBase: 1 / 3412.1416 },
        { id: 'HP_ELEC', name: 'Horsepower (Electric · 0.746 kW)', label: 'Horsepower · كهربي (0.746 kW)', sym: 'HP (كهربي)', toBase: 0.7457 }
      ]
    },
    {
      id: 'density', label: 'الكثافة · Density', defFrom: 'kgm3', defTo: 'lbft3',
      units: [
        { id: 'kgm3', name: 'Kilogram per Cubic Meter (kg/m³)', sym: 'kg/m³', toBase: 1 },
        { id: 'lbft3', name: 'Pound per Cubic Foot (lb/ft³)', sym: 'lb/ft³', toBase: 16.018463 },
        { id: 'lbgal', name: 'Pound per US Gallon (lb/gal)', sym: 'lb/gal', toBase: 119.82643 }
      ]
    },
    {
      id: 'time', label: 'الزمن · Time', defFrom: 'h', defTo: 'min',
      units: [
        { id: 's', name: 'Second (s)', sym: 's', toBase: 1 },
        { id: 'min', name: 'Minute (min)', sym: 'min', toBase: 60 },
        { id: 'h', name: 'Hour (h)', sym: 'h', toBase: 3600 },
        { id: 'd', name: 'Day (d)', sym: 'd', toBase: 86400 }
      ]
    }
  ];

  let activeUnitCat = 'flow';
  let lastUnitSummary = '';
  let lastUnitToStr = '';

  function fmtNum(n) {
    if (!isFinite(n)) return '—';
    const abs = Math.abs(n);
    if (abs === 0) return '0';
    if (abs >= 10000 || (abs > 0 && abs < 0.001)) return Number(n.toPrecision(5)).toString();
    return Number(n.toFixed(4)).toString();
  }

  function convertVal(catObj, val, fromId, toId) {
    if (catObj.isTemp) {
      let c = fromId === 'C' ? val : (fromId === 'F' ? (val - 32) * 5 / 9 : val - 273.15);
      return toId === 'C' ? c : (toId === 'F' ? c * 9 / 5 + 32 : c + 273.15);
    }
    const fU = catObj.units.find(u => u.id === fromId);
    const tU = catObj.units.find(u => u.id === toId);
    return (val * fU.toBase) / tU.toBase;
  }

  function populateUnits() {
    const pillsWrap = document.getElementById('unitCatPills');
    pillsWrap.innerHTML = UNIT_CATS.map(c => `<button class="pill ${activeUnitCat === c.id ? 'active' : ''}" data-ucat="${c.id}">${c.label}</button>`).join('');
    pillsWrap.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      activeUnitCat = b.dataset.ucat;
      populateUnits();
    }));

    const catObj = UNIT_CATS.find(c => c.id === activeUnitCat) || UNIT_CATS[0];
    const opts = catObj.units.map(u => `<option value="${u.id}">${u.name}</option>`).join('');
    const selFrom = document.getElementById('unitFrom');
    const selTo = document.getElementById('unitTo');
    selFrom.innerHTML = opts;
    selTo.innerHTML = opts;
    selFrom.value = catObj.defFrom;
    selTo.value = catObj.defTo;
    calcUnits();
  }

  function calcUnits() {
    const catObj = UNIT_CATS.find(c => c.id === activeUnitCat) || UNIT_CATS[0];
    const val = parseFloat(document.getElementById('unitVal').value);
    const fromId = document.getElementById('unitFrom').value;
    const toId = document.getElementById('unitTo').value;
    const fU = catObj.units.find(u => u.id === fromId);
    const tU = catObj.units.find(u => u.id === toId);

    if (isNaN(val)) {
      document.getElementById('unitToVal').textContent = '—';
      document.getElementById('unitFormula').textContent = 'أدخل قيمة رقمية للتحويل';
      document.getElementById('allConvList').innerHTML = '';
      lastUnitSummary = ''; lastUnitToStr = ''; return;
    }

    const res = convertVal(catObj, val, fromId, toId);
    const resStr = fmtNum(res);
    lastUnitToStr = `${resStr} ${tU.sym}`;
    lastUnitSummary = `${val} ${fU.sym} = ${resStr} ${tU.sym}`;
    document.getElementById('unitToVal').textContent = resStr;
    document.getElementById('unitFormula').textContent = lastUnitSummary;
    document.getElementById('allConvTitle').textContent = `جميع التحويلات · ${val} ${fU.sym}`;

    const listEl = document.getElementById('allConvList');
    listEl.innerHTML = catObj.units.map(u => {
      const v = fmtNum(convertVal(catObj, val, fromId, u.id));
      return `<li class="${u.id === toId ? 'hl' : ''}" data-pickto="${u.id}"><span>${esc(u.label || u.name.split('(')[0].trim())}</span><span class="ltr" style="font-weight:800;">${v} ${u.sym}</span></li>`;
    }).join('');
    listEl.querySelectorAll('[data-pickto]').forEach(li => li.addEventListener('click', () => {
      document.getElementById('unitTo').value = li.dataset.pickto;
      calcUnits();
    }));
  }

  document.getElementById('unitVal').addEventListener('input', calcUnits);
  document.getElementById('unitFrom').addEventListener('change', calcUnits);
  document.getElementById('unitTo').addEventListener('change', calcUnits);
  document.getElementById('btnSwapUnits').addEventListener('click', () => {
    const f = document.getElementById('unitFrom');
    const t = document.getElementById('unitTo');
    const tmp = f.value; f.value = t.value; t.value = tmp;
    calcUnits();
  });
  document.getElementById('btnCopyUnitInline').addEventListener('click', () => lastUnitToStr && copyText(lastUnitToStr, 'تم نسخ القيمة 📋'));
  document.getElementById('btnCopyUnit').addEventListener('click', () => lastUnitSummary && copyText(lastUnitSummary, 'تم نسخ المعادلة 📋'));
  document.getElementById('btnSaveUnit').addEventListener('click', () => lastUnitSummary && openPickProjectModal('حفظ تحويل الوحدات', 'calc', lastUnitSummary));

  /* ---- Calc 2: Upgraded Duct Sizer (ASHRAE Equal Friction + Constant Velocity + IP/SI) ---- */
  let ductMethod = 'friction';
  let ductShape = 'rect';
  let ductSys = 'ip';
  let lastDuctSummary = '';
  let lastDuctSvg = '';

  function syncDuctUi() {
    const isFlex = ductShape === 'flex';
    document.querySelector('[data-ductmethod="friction"]').parentElement.style.display = isFlex ? 'none' : 'flex';
    document.getElementById('ductFricGroup').style.display = (!isFlex && ductMethod === 'friction') ? 'block' : 'none';
    document.getElementById('ductVelGroup').style.display = (!isFlex && ductMethod === 'velocity') ? 'block' : 'none';
    document.getElementById('ductHGroup').style.display = ductShape === 'rect' ? 'block' : 'none';
    const pcGrp = document.getElementById('ductPClassGroup');
    if (pcGrp) pcGrp.style.display = isFlex ? 'none' : 'block';
    document.getElementById('ductFlexOpts').style.display = isFlex ? 'grid' : 'none';
    const fHint = document.getElementById('ductFricHint');
    if (ductSys === 'ip') {
      document.getElementById('lblDuctFlow').textContent = 'التدفق (CFM)';
      document.getElementById('lblDuctFric').textContent = 'فقد الضغط (in.WC / 100ft)';
      document.getElementById('lblDuctVel').textContent = 'السرعة المستهدفة (FPM)';
      document.getElementById('lblDuctH').textContent = 'أحد أبعاد الدكت H (بوصة inch)';
      if (fHint) fHint.innerHTML = '💡 إرشاد عملي (ليست كود): <span class="ltr">Supply 0.08 · Return 0.06 · Fresh/Exh/Smoke 0.10</span>';
    } else {
      document.getElementById('lblDuctFlow').textContent = 'التدفق (L/s)';
      document.getElementById('lblDuctFric').textContent = 'فقد الضغط (Pa / m)';
      document.getElementById('lblDuctVel').textContent = 'السرعة المستهدفة (m/s)';
      document.getElementById('lblDuctH').textContent = 'أحد أبعاد الدكت H (مم mm)';
      if (fHint) fHint.innerHTML = '💡 إرشاد عملي (ليست كود): <span class="ltr">Supply 0.65 · Return 0.49 · Fresh/Exh/Smoke 0.82 Pa/m</span>';
    }
    calcDuct();
  }

  document.querySelectorAll('[data-ductmethod]').forEach(b => b.addEventListener('click', () => {
    ductMethod = b.dataset.ductmethod;
    document.querySelectorAll('[data-ductmethod]').forEach(x => x.classList.toggle('active', x.dataset.ductmethod === ductMethod));
    ductOverrideW = null; ductOverrideDia = null; syncDuctUi();
  }));
  document.querySelectorAll('[data-ductshape]').forEach(b => b.addEventListener('click', () => {
    ductShape = b.dataset.ductshape;
    document.querySelectorAll('[data-ductshape]').forEach(x => x.classList.toggle('active', x.dataset.ductshape === ductShape));
    ductOverrideW = null; ductOverrideDia = null; syncDuctUi();
  }));
  document.querySelectorAll('[data-ductsys]').forEach(b => b.addEventListener('click', () => {
    const newSys = b.dataset.ductsys;
    if (newSys !== ductSys) {
      const fVal = parseFloat(document.getElementById('ductFlow').value);
      const frVal = parseFloat(document.getElementById('ductFric').value);
      const vVal = parseFloat(document.getElementById('ductVel').value);
      const hVal = parseFloat(document.getElementById('ductH').value);
      ductSys = newSys;
      if (ductSys === 'si') {
        if (!isNaN(fVal) && fVal > 0) document.getElementById('ductFlow').value = Math.round(fVal * 0.471947);
        if (!isNaN(frVal) && frVal > 0) document.getElementById('ductFric').value = +(frVal / 0.012239).toFixed(2);
        if (!isNaN(vVal) && vVal > 0) document.getElementById('ductVel').value = +(vVal / 196.8504).toFixed(2);
        if (!isNaN(hVal) && hVal > 0) document.getElementById('ductH').value = Math.round((hVal * 25.4) / 25) * 25;
      } else {
        if (!isNaN(fVal) && fVal > 0) document.getElementById('ductFlow').value = Math.round(fVal * 2.11888);
        if (!isNaN(frVal) && frVal > 0) document.getElementById('ductFric').value = +(frVal * 0.012239).toFixed(3);
        if (!isNaN(vVal) && vVal > 0) document.getElementById('ductVel').value = Math.round(vVal * 196.8504);
        if (!isNaN(hVal) && hVal > 0) document.getElementById('ductH').value = Math.max(4, Math.round(hVal / 25.4));
      }
    }
    document.querySelectorAll('[data-ductsys]').forEach(x => x.classList.toggle('active', x.dataset.ductsys === ductSys));
    ductOverrideW = null; ductOverrideDia = null; syncDuctUi();
  }));

  let ductOverrideW = null;
  let ductOverrideDia = null;
  function carrierNoiseLabel(fpm) {
    if (fpm <= 650) return 'سكني / هادئ جداً';
    if (fpm <= 1050) return 'فنادق ومستشفيات فأعلى';
    if (fpm <= 1550) return 'مكاتب وبنوك فأعلى';
    if (fpm <= 1850) return 'محلات وكافيتريات';
    return 'مرتفع (صناعي فقط)';
  }
  const GAGE_MM_MAP = { 28: '0.48mm', 26: '0.55mm', 24: '0.70mm', 22: '0.85mm', 20: '1.00mm', 18: '1.31mm', 16: '1.61mm' };
  function getSmacnaRectSpec(maxSideIn, pClass) {
    const tbl = {
      0.5: [[18,26],[20,24],[24,22],[26,20],[30,18],[36,16]],
      1:   [[12,26],[14,24],[18,22],[20,20],[26,18],[30,16]],
      2:   [[10,26],[12,24],[14,22],[18,20],[20,18],[24,16]],
      3:   [[10,24],[12,22],[14,20],[18,18],[24,16]],
      4:   [[8,24],[10,22],[12,20],[16,18]]
    };
    const rows = tbl[pClass] || tbl[2];
    const hit = rows.find(r => maxSideIn <= r[0]);
    const reinforced = !hit;
    const gage = hit ? hit[1] : (maxSideIn <= 30 ? 22 : maxSideIn <= 54 ? 20 : maxSideIn <= 84 ? 18 : 16);
    const slipGage = gage >= 22 ? '24G' : (gage === 20 ? '22G' : (gage === 18 ? '20G' : '18G'));
    return { gage, mm: GAGE_MM_MAP[gage] || '0.70mm', reinforced, slipGage };
  }
  function getSmacnaRoundSpec(diaIn, pClass, vFpm) {
    const hiP = pClass >= 3;
    let sp = 28, lg = 28;
    if (diaIn <= 8) { sp = 28; lg = 28; }
    else if (diaIn <= 12) { sp = 28; lg = 26; }
    else if (diaIn <= 14) { sp = hiP ? 26 : 28; lg = hiP ? 24 : 26; }
    else if (diaIn <= 18) { sp = hiP ? 24 : 26; lg = 24; }
    else if (diaIn <= 26) { sp = hiP ? 24 : 26; lg = hiP ? 22 : 24; }
    else if (diaIn <= 36) { sp = hiP ? 22 : 24; lg = hiP ? 20 : 22; }
    else if (diaIn <= 50) { sp = hiP ? 20 : 22; lg = 20; }
    else if (diaIn <= 60) { sp = hiP ? 18 : 20; lg = 18; }
    else { sp = 18; lg = 16; }
    const miter = vFpm <= 1000 ? '3 قطع (R/D=0.6)' : (vFpm <= 1500 ? '4 قطع (R/D=1.0)' : '5 قطع (R/D=1.5)');
    return { sp, lg, miter };
  }
  function getDuctHangerSpecs(halfPerimMm, maxSideIn) {
    let smacna;
    if (halfPerimMm <= 760) smacna = { rod: 'Ø8mm (أو سلك 3.4mm)', rodNum: '8', angle: '25×25×3', sp: '2.4–3.0', load: '122 kg', special: false };
    else if (halfPerimMm <= 1830) smacna = { rod: 'Ø8mm (1/4"–3/8")', rodNum: '8', angle: '25×25×3', sp: '2.4', load: '122 kg', special: false };
    else if (halfPerimMm <= 2440) smacna = { rod: 'Ø10mm (3/8")', rodNum: '10', angle: '35×35×3', sp: '2.4', load: '308 kg', special: false };
    else if (halfPerimMm <= 3050) smacna = { rod: 'Ø10mm (3/8")', rodNum: '10', angle: '40×40×4', sp: '2.4', load: '308 kg', special: false };
    else if (halfPerimMm <= 4270) smacna = { rod: 'Ø12mm (1/2")', rodNum: '12', angle: '40×40×4', sp: '2.4 (أو 1.5م بـ Ø10)', load: '567 kg', special: false };
    else if (halfPerimMm <= 4880) smacna = { rod: 'Ø12mm (1/2")', rodNum: '12', angle: '50×50×5', sp: '2.4 (أو 1.5م بـ Ø10)', load: '567 kg', special: false };
    else smacna = { rod: 'تحليل إنشائي خاص', rodNum: '12', angle: 'Special Analysis', sp: '1.2', load: '≥ 567 kg', special: true };
    let egypt;
    if (maxSideIn <= 20) egypt = 'Ø8mm · 25×25×2 · كل 3.0m';
    else if (maxSideIn <= 30) egypt = 'Ø10mm · 35×35×2.5 · كل 2.5m';
    else if (maxSideIn <= 40) egypt = 'Ø10mm · 35×35×3 · كل 2.5m';
    else if (maxSideIn <= 60) egypt = 'Ø12mm · 40×40×3 · كل 2.0m';
    else egypt = 'Ø12mm · 50×50×5 · كل 1.5m';
    return { smacna, egypt };
  }
  function getGuideVanesLabel(wIn) {
    if (wIn <= 10) return 'بدون (W ≤ 10")';
    if (wIn <= 16) return '1 ريشة (12–16")';
    if (wIn <= 24) return '2 ريشة (16–24")';
    if (wIn <= 30) return '3 ريش (24–30")';
    return '≥ 3 ريش (W > 30")';
  }
  function calcDuct() {
    const flowIn = parseFloat(document.getElementById('ductFlow').value);
    const fricIn = parseFloat(document.getElementById('ductFric').value);
    const velIn = parseFloat(document.getElementById('ductVel').value);
    const hIn = parseFloat(document.getElementById('ductH').value);
    const outWrap = document.getElementById('ductOutputWrap');
    const svgWrap = document.getElementById('ductSvgWrap');

    if (isNaN(flowIn) || flowIn <= 0 ||
        (ductShape !== 'flex' && ductMethod === 'friction' && (isNaN(fricIn) || fricIn <= 0)) ||
        (ductShape !== 'flex' && ductMethod === 'velocity' && (isNaN(velIn) || velIn <= 0)) ||
        (ductShape === 'rect' && (isNaN(hIn) || hIn <= 0))) {
      outWrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل القيم المطلوبة لعرض المقاس القياسي وفقد الضغط الفعلي.</div>`;
      svgWrap.style.display = 'none'; lastDuctSummary = ''; return;
    }

    const cfm = ductSys === 'ip' ? flowIn : flowIn * 2.11888;

    if (ductShape === 'flex') {
      const qM3s = cfm * 0.000471947;
      const vLimitFpm = parseFloat(document.getElementById('flexApp').value) || 800;
      const compRatio = parseFloat(document.getElementById('flexComp').value) || 0;
      const pdcf = 1 + 9.9 * compRatio; // ASHRAE Fundamentals PDCF
      const rho = 1.2, nu = 1.516e-5, eps = 0.003; // 3.0 mm ASHRAE flexible duct roughness
      const sizes = [4, 6, 8, 10, 12, 14, 16];
      let bestFound = false;
      let bestSummary = '';

      const rowsHtml = sizes.map(dIn => {
        const dM = dIn * 0.0254;
        const dMm = Math.round(dIn * 25.4 / 25) * 25;
        const area = Math.PI * dM * dM / 4;
        const vMs = qM3s / area;
        const vFpm = vMs * 196.8504;
        const Re = Math.max(4001, (vMs * dM) / nu);
        const f = 0.25 / Math.pow(Math.log10((eps / (3.7 * dM)) + (5.74 / Math.pow(Re, 0.9))), 2);
        const dpPam = f * (1 / dM) * (rho * vMs * vMs / 2) * pdcf;
        const dpInWc = dpPam * 0.012239;

        let cls = 'row-bad', tag = 'سرعة عالية';
        if (vFpm <= vLimitFpm && dpInWc <= 0.20) {
          cls = 'row-ok';
          if (!bestFound) { bestFound = true; tag = 'موصى به ✓'; bestSummary = `فلكسبل ${Math.round(cfm)} CFM: الموصى به Ø${dIn}" (${dMm}mm) | V=${Math.round(vFpm)} FPM (${vMs.toFixed(2)} m/s) | ΔP=${dpInWc.toFixed(2)} in.WC (${dpPam.toFixed(1)} Pa/m)`; }
          else tag = 'مناسب';
        } else if (vFpm <= vLimitFpm && dpInWc > 0.20) {
          cls = 'row-warn'; tag = 'فقد ضغط عالٍ';
        } else if (vFpm <= vLimitFpm + 350) {
          cls = 'row-warn'; tag = 'سرعة حدودية';
        }
        return `<tr class="${cls}">
          <td class="ltr">${ductSys === 'ip' ? dIn + '"' : dMm + ' mm'}</td>
          <td class="ltr">${ductSys === 'ip' ? Math.round(vFpm) : vMs.toFixed(2)}</td>
          <td class="ltr">${ductSys === 'ip' ? dpInWc.toFixed(2) : dpPam.toFixed(1)}</td>
          <td>${tag}</td>
        </tr>`;
      }).join('');

      lastDuctSummary = bestSummary || `فلكسبل ${Math.round(cfm)} CFM — يلزم تقسيم التدفق على أكثر من وصلة فلكسبل`;
      setBidiHtml(outWrap, `
        <div class="layer-box" style="margin-top:8px;">
          <div style="font-size:12.5px;font-weight:800;color:var(--primary);margin-bottom:4px;">جدول مقارنة أقطار الـ Flexible Duct (ASHRAE Darcy–Weisbach · PDCF ×${pdcf.toFixed(2)})</div>
          <table class="flex-tbl">
            <thead><tr><th>القطر (${ductSys === 'ip' ? 'in' : 'mm'})</th><th>السرعة (${ductSys === 'ip' ? 'FPM' : 'm/s'})</th><th>الفقد (${ductSys === 'ip' ? 'in.WC' : 'Pa/m'})</th><th>التقييم</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:8px;">📌 SMACNA: يُركّب مشدوداً 100% بطول قصير (يفضل ≤ 1.5–2م)، تحميلة بحزام عريض (≥ 38mm) كل ≤ 1.5م، وترخيم ≤ 0.5"/ft.</div>
        </div>`);
      svgWrap.style.display = 'none'; lastDuctSvg = '';
      return;
    }

    const dpReqInWc = ductSys === 'ip' ? fricIn : fricIn * 0.012239;
    const velReqFpm = ductSys === 'ip' ? velIn : velIn * 196.8504;

    // Required Equivalent Round Diameter (inches)
    const dReqIn = ductMethod === 'friction'
      ? Math.pow((0.109136 * Math.pow(cfm, 1.9)) / dpReqInWc, 1 / 5.02)
      : Math.sqrt((4 * (cfm / velReqFpm)) / Math.PI) * 12;

    if (ductShape === 'round') {
      const recDiaUnit = ductSys === 'ip' ? Math.max(4, Math.ceil(dReqIn / 2) * 2) : Math.max(100, Math.ceil((dReqIn * 25.4) / 50) * 50);
      const step = ductSys === 'ip' ? 2 : 50;
      const minD = ductSys === 'ip' ? 4 : 100;
      const isOver = ductOverrideDia !== null && ductOverrideDia !== recDiaUnit;
      const curDiaUnit = ductOverrideDia !== null ? Math.max(minD, ductOverrideDia) : recDiaUnit;
      const stdDiaIn = ductSys === 'ip' ? curDiaUnit : curDiaUnit / 25.4;
      const stdDiaMm = ductSys === 'ip' ? Math.round(curDiaUnit * 25.4) : curDiaUnit;
      const actV_fpm = cfm / (Math.PI * Math.pow(stdDiaIn / 24, 2));
      const actV_ms = actV_fpm / 196.8504;
      const actDp_inwc = (0.109136 * Math.pow(cfm, 1.9)) / Math.pow(stdDiaIn, 5.02);
      const actDp_pam = actDp_inwc / 0.012239;
      const pClass = parseFloat(document.getElementById('ductPClass')?.value) || 2;
      const spacingM = stdDiaMm > 965 ? '1.2' : (stdDiaMm >= 125 ? '1.8' : '2.4');
      const rSpec = getSmacnaRoundSpec(stdDiaIn, pClass, actV_fpm);
      const gauge = `Spiral ${rSpec.sp}G / Long ${rSpec.lg}G`;
      const mainLabel = ductSys === 'ip' ? `Ø ${curDiaUnit}" (${stdDiaMm} mm)` : `Ø ${stdDiaMm} mm (${stdDiaIn.toFixed(1)}")`;
      const recLabel = ductSys === 'ip' ? `Ø ${recDiaUnit}"` : `Ø ${recDiaUnit} mm`;
      const exceedWarn = isOver && ((ductMethod === 'friction' && actDp_inwc > dpReqInWc * 1.02) || (ductMethod === 'velocity' && actV_fpm > velReqFpm * 1.02))
        ? `<div class="warn-box" style="margin-top:8px;"><strong>⚠️ تأثير تصغير القطر:</strong> فقد الضغط ارتفع إلى <span class="ltr">${ductSys === 'ip' ? actDp_inwc.toFixed(3) + ' in.WC' : actDp_pam.toFixed(2) + ' Pa/m'}</span> والسرعة <span class="ltr">${Math.round(actV_fpm)} FPM</span> (أعلى من الحد المطلوب).</div>` : '';
      const leakNoteR = pClass >= 3 ? `<div class="warn-box" style="margin-top:8px;"><strong>🧪 اختبار التسريب إلزامي (SMACNA):</strong> عند فئة ضغط <span class="ltr">${pClass}" w.g.</span> يلزم إجراء اختبار تسريب قبل العزل.</div>` : '';

      lastDuctSummary = `دكت دائري ${Math.round(cfm)} CFM: ${mainLabel}${isOver ? ' (تجريبي)' : ''} | V=${Math.round(actV_fpm)} FPM (${actV_ms.toFixed(2)} m/s) | ΔP=${actDp_inwc.toFixed(3)} in.WC/100ft | ${gauge} | كوع ${rSpec.miter}`;
      setBidiHtml(outWrap, `
        <div class="calc-result">
          <div style="font-size:12px;color:${isOver ? 'var(--accent)' : 'var(--primary)'};font-weight:800;">${isOver ? `🔧 مقاس تجريبي (المقترح الأصلي: ${recLabel})` : 'المقاس القياسي الدائري — اطلب هذا'}</div>
          <div class="calc-main-val ltr">${mainLabel}</div>
          <div class="whatif-bar">
            <span style="font-weight:700;color:var(--text-muted);">🔧 جرّب تعديل القطر:</span>
            <div class="whatif-ctrl">
              <button type="button" class="whatif-btn" id="btnDuctDiaMinus">−</button>
              <strong class="ltr" style="min-width:56px;text-align:center;">${ductSys === 'ip' ? 'Ø ' + curDiaUnit + '"' : 'Ø ' + curDiaUnit + 'mm'}</strong>
              <button type="button" class="whatif-btn" id="btnDuctDiaPlus">+</button>
              ${isOver ? `<button type="button" class="btn btn-soft btn-sm" id="btnDuctDiaReset" style="padding:3px 7px;font-size:11px;">↺ المقترح</button>` : ''}
            </div>
          </div>
          ${exceedWarn}${leakNoteR}
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>السرعة الفعلية (Actual V)</span><strong class="ltr">${Math.round(actV_fpm)} FPM · ${actV_ms.toFixed(2)} m/s</strong></div>
            <div class="calc-mini"><span>فقد الضغط الفعلي (Actual ΔP)</span><strong class="ltr">${actDp_inwc.toFixed(3)} in.WC · ${actDp_pam.toFixed(2)} Pa/m</strong></div>
            <div class="calc-mini"><span>SMACNA Table 3-2 (${pClass}" w.g.)</span><strong class="ltr">${gauge}</strong></div>
            <div class="calc-mini"><span>الكوع المجمع (Table 3-1)</span><strong class="ltr">${rSpec.miter}</strong></div>
            <div class="calc-mini"><span>التحاميل (U-Bolt + تيش)</span><strong>مسافة ≤ ${spacingM}m</strong></div>
            <div class="calc-mini"><span>مناسب صوتياً لـ (Carrier)</span><strong>${carrierNoiseLabel(actV_fpm)}</strong></div>
          </div>
        </div>`);
      document.getElementById('btnDuctDiaMinus').addEventListener('click', () => { ductOverrideDia = Math.max(minD, curDiaUnit - step); calcDuct(); });
      document.getElementById('btnDuctDiaPlus').addEventListener('click', () => { ductOverrideDia = curDiaUnit + step; calcDuct(); });
      if (isOver) document.getElementById('btnDuctDiaReset').addEventListener('click', () => { ductOverrideDia = null; calcDuct(); });
      lastDuctSvg = getRoundDuctSvg(stdDiaMm, spacingM);
      svgWrap.style.display = 'block';
      svgWrap.innerHTML = lastDuctSvg + `<div class="zoom-hint">🔍 اضغط على الرسم للتكبير</div>`;
      return;
    }

    // Rectangular sizing: solve W so Huebscher Deq >= dReqIn (or Area >= Q/V)
    const hInVal = ductSys === 'ip' ? hIn : hIn / 25.4;
    let wSolveIn = 4;
    if (ductMethod === 'friction') {
      let lo = 2, hi = 400;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        const deq = 1.30 * Math.pow(mid * hInVal, 0.625) / Math.pow(mid + hInVal, 0.25);
        if (deq < dReqIn) lo = mid; else hi = mid;
      }
      wSolveIn = hi;
    } else {
      const areaFt2 = cfm / velReqFpm;
      wSolveIn = (areaFt2 * 144) / hInVal;
    }

    const recWUnit = ductSys === 'ip' ? Math.max(4, Math.ceil(wSolveIn / 2) * 2) : Math.max(150, Math.ceil((wSolveIn * 25.4) / 50) * 50);
    const stepW = ductSys === 'ip' ? 2 : 50;
    const minW = ductSys === 'ip' ? 4 : 100;
    const isOverW = ductOverrideW !== null && ductOverrideW !== recWUnit;
    const curWUnit = ductOverrideW !== null ? Math.max(minW, ductOverrideW) : recWUnit;
    const stdW_in = ductSys === 'ip' ? curWUnit : curWUnit / 25.4;
    const stdW_mm = ductSys === 'ip' ? Math.round(curWUnit * 25.4) : curWUnit;
    const stdH_mm = ductSys === 'ip' ? Math.round(hInVal * 25.4) : Math.round(hIn);

    const eqHuebIn = 1.30 * Math.pow(stdW_in * hInVal, 0.625) / Math.pow(stdW_in + hInVal, 0.25);
    const actDp_inwc = (0.109136 * Math.pow(cfm, 1.9)) / Math.pow(eqHuebIn, 5.02);
    const actDp_pam = actDp_inwc / 0.012239;
    const actV_fpm = cfm / ((stdW_in * hInVal) / 144);
    const actV_ms = actV_fpm / 196.8504;
    const aspectRatio = +(Math.max(stdW_in, hInVal) / Math.min(stdW_in, hInVal)).toFixed(2);
    const pClass = parseFloat(document.getElementById('ductPClass')?.value) || 2;
    const maxSideIn = Math.max(stdW_in, hInVal);
    const rectSpec = getSmacnaRectSpec(maxSideIn, pClass);
    const gauge = `${rectSpec.gage}G (${rectSpec.mm})`;
    const halfPerim = stdW_mm + stdH_mm;
    const halfPerimIn = +(stdW_in + hInVal).toFixed(1);
    const hangers = getDuctHangerSpecs(halfPerim, maxSideIn);
    const spacingM = halfPerim > 3050 ? '1.2' : (halfPerim > 2440 ? '1.5' : '2.4');
    const rodMm = hangers.smacna.rodNum;
    const jointType = maxSideIn > 60 ? 'Flange + Gasket' : `S-Slip & Drive (≥${rectSpec.slipGage})`;
    const vanesLbl = getGuideVanesLabel(Math.max(stdW_in, hInVal));

    const mainLabel = ductSys === 'ip' ? `${curWUnit}" × ${hIn}" (${stdW_mm}×${stdH_mm} mm)` : `${stdW_mm} × ${stdH_mm} mm (${Math.round(stdW_in)}"×${Math.round(hInVal)}")`;
    const recLabel = ductSys === 'ip' ? `${recWUnit}" × ${hIn}"` : `${recWUnit}×${stdH_mm} mm`;
    const exceedWarnW = isOverW && ((ductMethod === 'friction' && actDp_inwc > dpReqInWc * 1.02) || (ductMethod === 'velocity' && actV_fpm > velReqFpm * 1.02))
      ? `<div class="warn-box" style="margin-top:8px;"><strong>⚠️ تأثير تصغير الضلع:</strong> فقد الضغط ارتفع إلى <span class="ltr">${ductSys === 'ip' ? actDp_inwc.toFixed(3) + ' in.WC' : actDp_pam.toFixed(2) + ' Pa/m'}</span> والسرعة <span class="ltr">${Math.round(actV_fpm)} FPM</span> (أعلى من الحد المطلوب).</div>` : '';
    const reinfWarn = rectSpec.reinforced
      ? `<div class="warn-box" style="margin-top:8px;"><strong>⚠️ يلزم تدعيم الصاج (Reinforcement Required):</strong> أكبر ضلع (<span class="ltr">${maxSideIn.toFixed(0)}"</span>) تخطى حد الصاج غير المدعّم على فئة ضغط <span class="ltr">${pClass}" w.g.</span> حسب SMACNA.</div>` : '';
    const specialHangerWarn = hangers.smacna.special
      ? `<div class="warn-box" style="margin-top:8px;"><strong>⚠️ تحاميل خاصة:</strong> نصف المحيط <span class="ltr">P/2 = ${halfPerim} mm (&gt; 4880 mm)</span> يحتاج تحليل إنشائي خاص (Special Analysis).</div>` : '';
    const leakNoteW = pClass >= 3
      ? `<div class="warn-box" style="margin-top:8px;"><strong>🧪 اختبار التسريب إلزامي (SMACNA):</strong> عند فئة ضغط <span class="ltr">${pClass}" w.g.</span> يلزم اختبار تسريب قبل العزل.</div>` : '';

    lastDuctSummary = `دكت ${Math.round(cfm)} CFM: ${mainLabel}${isOverW ? ' (تجريبي)' : ''} | P/2=${halfPerimIn}" (${halfPerim}mm) | V=${Math.round(actV_fpm)} FPM | ΔP=${actDp_inwc.toFixed(3)} in.WC/100ft | ${gauge}${rectSpec.reinforced ? ' + تدعيم' : ''} (${pClass}" w.g.) | تحاميل SMACNA: ${hangers.smacna.rod} · ${hangers.smacna.angle} · ≤${hangers.smacna.sp}m`;

    setBidiHtml(outWrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:${isOverW ? 'var(--accent)' : 'var(--primary)'};font-weight:800;">${isOverW ? `🔧 مقاس تجريبي (المقترح الأصلي: ${recLabel})` : 'المقاس القياسي — اطلب هذا'}</div>
        <div class="calc-main-val ltr">${mainLabel}</div>
        <div class="whatif-bar">
          <span style="font-weight:700;color:var(--text-muted);">🔧 جرّب تعديل الضلع W:</span>
          <div class="whatif-ctrl">
            <button type="button" class="whatif-btn" id="btnDuctWMinus">−</button>
            <strong class="ltr" style="min-width:52px;text-align:center;">${ductSys === 'ip' ? curWUnit + '"' : curWUnit + 'mm'}</strong>
            <button type="button" class="whatif-btn" id="btnDuctWPlus">+</button>
            ${isOverW ? `<button type="button" class="btn btn-soft btn-sm" id="btnDuctWReset" style="padding:3px 7px;font-size:11px;">↺ المقترح</button>` : ''}
          </div>
        </div>
        ${exceedWarnW}${reinfWarn}${specialHangerWarn}${leakNoteW}
        ${aspectRatio > 4 ? `<div class="warn-box" style="margin-top:8px;"><strong>⚠️ تنبيه Aspect Ratio = ${aspectRatio}:1</strong>يُفضل ألا تتجاوز 4:1 — جرّب ${stdW_in >= hInVal ? 'رفع' : 'تقليل'} H إلى <span class="ltr">${ductSys === "ip" ? (Math.ceil(Math.sqrt((stdW_in * hInVal) / 4) / 2) * 2) + '"' : (Math.ceil(Math.sqrt((stdW_mm * stdH_mm) / 4) / 50) * 50) + " mm"}</span>.</div>` : ''}
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>السرعة الفعلية (Actual V)</span><strong class="ltr">${Math.round(actV_fpm)} FPM · ${actV_ms.toFixed(2)} m/s</strong></div>
          <div class="calc-mini"><span>فقد الضغط الفعلي (Actual ΔP)</span><strong class="ltr">${actDp_inwc.toFixed(3)} in.WC · ${actDp_pam.toFixed(2)} Pa/m</strong></div>
          <div class="calc-mini"><span>نصف المحيط (P/2 = W+H)</span><strong class="ltr">${halfPerimIn}" · ${halfPerim} mm</strong></div>
          <div class="calc-mini"><span>المكافئ الدائري (Huebscher)</span><strong class="ltr">Ø ${eqHuebIn.toFixed(1)}" (${Math.round(eqHuebIn*25.4)} mm)</strong></div>
          <div class="calc-mini"><span>تخانة الصاج (${pClass}" w.g.)</span><strong>${gauge}${rectSpec.reinforced ? ' + تدعيم' : ''}</strong></div>
          <div class="calc-mini"><span>الوصلة + Guide Vanes</span><strong>${jointType} · ${vanesLbl}</strong></div>
          <div class="calc-mini"><span>تحاميل SMACNA (زاوية L + تيش مجلفن)</span><strong>${hangers.smacna.rod} · ${hangers.smacna.angle} · ≤${hangers.smacna.sp}m (حمل ${hangers.smacna.load})</strong></div>
          <div class="calc-mini"><span>مرجع تحاميل الكود المصري</span><strong>${hangers.egypt}</strong></div>
          <div class="calc-mini" style="grid-column:1/-1;"><span>مناسب صوتياً لـ (Carrier)</span><strong>${carrierNoiseLabel(actV_fpm)} · ⚠️ ممنوع تعليق أي أحمال خارجية على تياش الدكت</strong></div>
        </div>
      </div>`);
    document.getElementById('btnDuctWMinus').addEventListener('click', () => { ductOverrideW = Math.max(minW, curWUnit - stepW); calcDuct(); });
    document.getElementById('btnDuctWPlus').addEventListener('click', () => { ductOverrideW = curWUnit + stepW; calcDuct(); });
    if (isOverW) document.getElementById('btnDuctWReset').addEventListener('click', () => { ductOverrideW = null; calcDuct(); });
    lastDuctSvg = getDuctSupportSvg(stdW_mm, stdH_mm, spacingM, rodMm);
    svgWrap.style.display = 'block';
    svgWrap.innerHTML = lastDuctSvg + `<div class="zoom-hint">🔍 اضغط على الرسم للتكبير</div>`;
  }
  ['ductFlow', 'ductFric', 'ductVel', 'ductH', 'ductPClass', 'flexApp', 'flexComp'].forEach(id => { const fn = () => { ductOverrideW = null; ductOverrideDia = null; calcDuct(); }; document.getElementById(id).addEventListener('input', fn); document.getElementById(id).addEventListener('change', fn); });
  document.getElementById('ductSvgWrap').addEventListener('click', () => lastDuctSvg && openLightboxHtml(lastDuctSvg));
  document.getElementById('btnCopyDuct').addEventListener('click', () => lastDuctSummary && copyText(lastDuctSummary, 'تم نسخ مقاس الدكت 📋'));
  document.getElementById('btnSaveDuct').addEventListener('click', () => lastDuctSummary && openPickProjectModal('حفظ مقاس الدكت في مشروع', 'calc', lastDuctSummary));

  /* ---- Calc 3: Cooling Load (8000 BTU/hr per HP) ---- */
  let lastLoadSummary = '';
  function calcLoad() {
    const area = parseFloat(document.getElementById('loadArea').value);
    const factor = parseFloat(document.getElementById('loadType').value) || 16;
    const wrap = document.getElementById('loadOutputWrap');
    if (isNaN(area) || area <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل المساحة بالمتر المربع لحساب الحمل التقديري.</div>`;
      lastLoadSummary = ''; return;
    }
    const tr = +(area / factor).toFixed(2);
    const kw = +(tr * 3.517).toFixed(2);
    const btu = Math.round(tr * 12000);
    const hp = +(btu / 8000).toFixed(2);
    lastLoadSummary = `حمل حراري (${area} م²): ${tr} TR (${hp} HP @ 8000 BTU/h · ${kw} kW · ${btu.toLocaleString()} BTU/h)`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">الحمل التقديري</div>
        <div class="calc-main-val ltr">${tr} TR · ${hp} HP</div>
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>بالحصان (8000 BTU/hr)</span><strong class="ltr">${hp} HP</strong></div>
          <div class="calc-mini"><span>BTU/h</span><strong class="ltr">${btu.toLocaleString()}</strong></div>
          <div class="calc-mini"><span>بالكيلووات</span><strong class="ltr">${kw} kW</strong></div>
          <div class="calc-mini"><span>المعامل</span><strong class="ltr">${factor} m²/TR</strong></div>
        </div>
      </div>`);
  }

  /* ---- Calc 4: Chilled Water Pipe Sizer (ASME B36.10M Sch 40) ---- */
  const SCH40_PIPES = [
    { nps: '1/4"', dn: 8, odIn: 0.54, idIn: 0.364, tMm: 2.24 },
    { nps: '3/8"', dn: 10, odIn: 0.675, idIn: 0.493, tMm: 2.31 },
    { nps: '1/2"', dn: 15, odIn: 0.84, idIn: 0.622, tMm: 2.77 },
    { nps: '3/4"', dn: 20, odIn: 1.05, idIn: 0.824, tMm: 2.87 },
    { nps: '1"', dn: 25, odIn: 1.315, idIn: 1.049, tMm: 3.38 },
    { nps: '1 1/4"', dn: 32, odIn: 1.66, idIn: 1.38, tMm: 3.56 },
    { nps: '1 1/2"', dn: 40, odIn: 1.9, idIn: 1.61, tMm: 3.68 },
    { nps: '2"', dn: 50, odIn: 2.375, idIn: 2.067, tMm: 3.91 },
    { nps: '2 1/2"', dn: 65, odIn: 2.875, idIn: 2.469, tMm: 5.16 },
    { nps: '3"', dn: 80, odIn: 3.5, idIn: 3.068, tMm: 5.49 },
    { nps: '3 1/2"', dn: 90, odIn: 4.0, idIn: 3.548, tMm: 5.74 },
    { nps: '4"', dn: 100, odIn: 4.5, idIn: 4.026, tMm: 6.02 },
    { nps: '5"', dn: 125, odIn: 5.563, idIn: 5.047, tMm: 6.55 },
    { nps: '6"', dn: 150, odIn: 6.625, idIn: 6.065, tMm: 7.11 },
    { nps: '8"', dn: 200, odIn: 8.625, idIn: 7.981, tMm: 8.18 },
    { nps: '10"', dn: 250, odIn: 10.75, idIn: 10.02, tMm: 9.27 },
    { nps: '12"', dn: 300, odIn: 12.75, idIn: 11.938, tMm: 10.31 },
    { nps: '14"', dn: 350, odIn: 14.0, idIn: 13.124, tMm: 11.13 },
    { nps: '16"', dn: 400, odIn: 16.0, idIn: 15.0, tMm: 12.7 },
    { nps: '18"', dn: 450, odIn: 18.0, idIn: 16.876, tMm: 14.27 },
    { nps: '20"', dn: 500, odIn: 20.0, idIn: 18.812, tMm: 15.11 },
    { nps: '24"', dn: 600, odIn: 24.0, idIn: 22.624, tMm: 17.48 }
  ];
  let chwMode = 'tr';
  let lastChwSummary = '';

  function initChwDropdown() {
    const sel = document.getElementById('chwSize');
    sel.innerHTML = `<option value="auto" selected>تلقائي (أنسب مقاس ASHRAE)</option>` +
      SCH40_PIPES.map((p, i) => `<option value="${i}">${p.nps} (DN${p.dn}) — ID ${(p.idIn*25.4).toFixed(1)}mm</option>`).join('');
  }

  let chwAnchor = { mode: 'tr', val: null };
  document.querySelectorAll('[data-chwmode]').forEach(b => b.addEventListener('click', () => {
    const newMode = b.dataset.chwmode;
    if (newMode === chwMode) return;
    const prevMode = chwMode;
    const inp = document.getElementById('chwVal');
    const curVal = parseFloat(inp.value);
    const dt = parseFloat(document.getElementById('chwDt').value) || 10;
    chwMode = newMode;
    document.querySelectorAll('[data-chwmode]').forEach(x => x.classList.toggle('active', x.dataset.chwmode === chwMode));
    document.getElementById('chwDtGroup').style.display = chwMode === 'tr' ? 'block' : 'none';
    document.getElementById('lblChwIn').textContent = chwMode === 'tr' ? 'الحمل التبريدي (TR)' : (chwMode === 'gpm' ? 'التدفق (US GPM)' : 'التدفق (L/s)');
    if (chwAnchor.val !== null && chwMode === chwAnchor.mode) {
      inp.value = chwAnchor.val;
    } else if (!isNaN(curVal) && curVal > 0) {
      if (chwAnchor.val === null) chwAnchor = { mode: prevMode, val: curVal };
      const gpm = prevMode === 'tr' ? curVal * (24 / dt) : (prevMode === 'gpm' ? curVal : curVal * 15.850323);
      if (chwMode === 'tr') inp.value = +((gpm * dt) / 24).toFixed(1);
      else if (chwMode === 'gpm') inp.value = +gpm.toFixed(1);
      else inp.value = +(gpm / 15.850323).toFixed(2);
    }
    if (typeof persistSingleCalcInput === 'function') persistSingleCalcInput(inp);
    calcChw();
  }));

  function calcChw() {
    const val = parseFloat(document.getElementById('chwVal').value);
    const dt = parseFloat(document.getElementById('chwDt').value) || 10;
    const C = parseFloat(document.getElementById('chwC').value) || 135.038;
    const sizeChoice = document.getElementById('chwSize').value;
    const wrap = document.getElementById('chwOutputWrap');
    if (isNaN(val) || val <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل الحمل التبريدي أو التدفق لحساب مقاس الماسورة.</div>`;
      lastChwSummary = ''; return;
    }

    const gpm = chwMode === 'tr' ? val * (24 / dt) : (chwMode === 'gpm' ? val : val * 15.850323);
    const ls = gpm / 15.850323;

    const evalPipe = (p) => {
      const vFts = (0.4085 * gpm) / (p.idIn * p.idIn);
      const hlFt100 = 0.2083 * Math.pow(100 / C, 1.852) * (Math.pow(gpm, 1.852) / Math.pow(p.idIn, 4.8655));
      return { p, vFts, vMs: vFts * 0.3048, hlFt100, hlPam: hlFt100 * 98.0665 };
    };

    let picked;
    if (sizeChoice === 'auto') {
      picked = SCH40_PIPES.map(evalPipe).find(r => r.hlFt100 <= 4.0 && r.vFts <= (r.p.dn <= 50 ? 4.5 : (r.p.dn <= 100 ? 7.5 : 9.5))) || evalPipe(SCH40_PIPES[SCH40_PIPES.length - 1]);
    } else {
      picked = evalPipe(SCH40_PIPES[Number(sizeChoice)]);
    }

    const hlWarn = picked.hlFt100 > 4.0;
    const vWarn = picked.vFts > (picked.p.dn <= 50 ? 5.0 : 10.0);
    lastChwSummary = `ماسورة CHW (${gpm.toFixed(1)} GPM / ${ls.toFixed(2)} L/s): ${picked.p.nps} (DN${picked.p.dn} Sch40) | V=${picked.vFts.toFixed(2)} ft/s (${picked.vMs.toFixed(2)} m/s) | ΔP=${picked.hlFt100.toFixed(2)} ft/100ft (${Math.round(picked.hlPam)} Pa/m)`;

    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">${sizeChoice === 'auto' ? 'المقاس المقترح (ASHRAE · Sch 40)' : 'نتيجة المقاس المختار (Sch 40)'}</div>
        <div class="calc-main-val ltr">${picked.p.nps} · DN ${picked.p.dn}</div>
        ${(hlWarn || vWarn) ? `<div class="warn-box" style="margin-top:8px;"><strong>⚠️ تنبيه هيدروليكي</strong>${hlWarn ? 'فقد الضغط أعلى من 4 ft/100ft. ' : ''}${vWarn ? 'السرعة مرتفعة — يُنصح بتكبير القطر درجة.' : ''}</div>` : ''}
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>التدفق (Flow)</span><strong class="ltr">${gpm.toFixed(1)} GPM · ${ls.toFixed(2)} L/s</strong></div>
          <div class="calc-mini"><span>السرعة الفعلية (V)</span><strong class="ltr">${picked.vFts.toFixed(2)} ft/s · ${picked.vMs.toFixed(2)} m/s</strong></div>
          <div class="calc-mini"><span>فقد الضغط (Head Loss)</span><strong class="ltr">${picked.hlFt100.toFixed(2)} ft/100ft · ${Math.round(picked.hlPam)} Pa/m</strong></div>
          <div class="calc-mini"><span>أبعاد Sch 40 (ID / t)</span><strong class="ltr">ID ${(picked.p.idIn*25.4).toFixed(1)}mm · t ${picked.p.tMm}mm</strong></div>
          <div class="calc-mini"><span>سمك العزل (ASHRAE / سوق مصر)</span><strong>${picked.p.dn < 40 ? '13mm' : '25mm'} (كود) · ${picked.p.dn <= 50 ? '25mm' : '40–50mm'} (مصر)</strong></div>
          <div class="calc-mini"><span>صرف التكاثف (${((chwMode === 'tr' ? val : (gpm * dt) / 24)).toFixed(1)} TR)</span><strong class="ltr">${((t)=>t<=20?'¾" (20mm)':t<=40?'1" (25mm)':t<=90?'1¼" (32mm)':t<=125?'1½" (40mm)':'2" (50mm)')(chwMode === 'tr' ? val : (gpm * dt) / 24)}</strong></div>
        </div>
      </div>`);
  }
  ['chwVal', 'chwDt'].forEach(id => {
    const fn = () => {
      const v = parseFloat(document.getElementById('chwVal').value);
      chwAnchor = { mode: chwMode, val: (!isNaN(v) && v > 0) ? v : null };
      const sz = document.getElementById('chwSize');
      if (sz && sz.value !== 'auto') { sz.value = 'auto'; if (typeof persistSingleCalcInput === 'function') persistSingleCalcInput(sz); }
      calcChw();
    };
    document.getElementById(id).addEventListener('input', fn);
    document.getElementById(id).addEventListener('change', fn);
  });
  document.getElementById('chwC').addEventListener('input', calcChw);
  document.getElementById('chwC').addEventListener('change', calcChw);
  document.getElementById('chwSize').addEventListener('change', calcChw);
  document.getElementById('btnCopyChw').addEventListener('click', () => lastChwSummary && copyText(lastChwSummary, 'تم نسخ مقاس ماسورة التشيلد 📋'));
  document.getElementById('btnSaveChw').addEventListener('click', () => lastChwSummary && openPickProjectModal('حفظ مقاس CHW في مشروع', 'calc', lastChwSummary));

  /* ---- Calc 5 & 6 Shared IPC Tables: WSFU -> GPM (IPC Table E103.3(3)) + Pipe Di ---- */
  const IPC_CURVE = [
    [0.5,3,3],[1,3,3],[2,5,5],[3,6.5,6.5],[4,8,8],[5,9.4,15],[6,10.7,17.4],[7,11.8,19.8],[8,12.8,22.2],[9,13.7,24.6],
    [10,14.6,27],[11,15.4,27.8],[12,16,28.6],[13,16.5,29.4],[14,17,30.2],[15,17.5,31],[16,18,31.8],[17,18.4,32.6],[18,18.8,33.4],[19,19.2,34.2],
    [20,19.6,35],[25,21.5,38],[30,23.3,42],[35,24.9,44],[40,26.3,46],[45,27.7,48],[50,29.1,50],[60,32,54],[70,35,58],[80,38,61.2],
    [90,41,64.3],[100,43.5,67.5],[120,48,73],[140,52.5,77],[160,57,81],[180,61,85.5],[200,65,90],[225,70,95.5],[250,75,101],[275,80,104.5],
    [300,85,108],[400,105,127],[500,124,143],[750,170,177],[1000,208,208],[1250,239,239],[1500,269,269],[1750,297,297],[2000,325,325],
    [2500,380,380],[3000,433,433],[4000,525,525],[5000,593,593]
  ];

  function wsfuToGpm(wsfu, flushType) {
    const col = flushType === 'valve' ? 2 : 1;
    if (wsfu <= IPC_CURVE[0][0]) return IPC_CURVE[0][col];
    if (wsfu >= IPC_CURVE[IPC_CURVE.length - 1][0]) return IPC_CURVE[IPC_CURVE.length - 1][col];
    for (let i = 0; i < IPC_CURVE.length - 1; i++) {
      const [x0, y0t, y0v] = IPC_CURVE[i];
      const [x1, y1t, y1v] = IPC_CURVE[i + 1];
      if (wsfu >= x0 && wsfu <= x1) {
        const y0 = col === 1 ? y0t : y0v;
        const y1 = col === 1 ? y1t : y1v;
        return y0 + ((wsfu - x0) / (x1 - x0)) * (y1 - y0);
      }
    }
    return 3;
  }

  function gpmToWsfu(gpm, flushType) {
    const col = flushType === 'valve' ? 2 : 1;
    if (gpm <= IPC_CURVE[0][col]) return IPC_CURVE[0][0];
    if (gpm >= IPC_CURVE[IPC_CURVE.length - 1][col]) return IPC_CURVE[IPC_CURVE.length - 1][0];
    for (let i = 0; i < IPC_CURVE.length - 1; i++) {
      const y0 = IPC_CURVE[i][col], y1 = IPC_CURVE[i + 1][col];
      if (gpm >= y0 && gpm <= y1) {
        const x0 = IPC_CURVE[i][0], x1 = IPC_CURVE[i + 1][0];
        if (y1 === y0) return x0;
        return x0 + ((gpm - y0) / (y1 - y0)) * (x1 - x0);
      }
    }
    return 1;
  }

  const WATER_PIPES = {
    ppr16: { C: 150, name: 'PPR PN16', list: [[20,14.4],[25,18],[32,23.2],[40,29],[50,36.2],[63,45.8],[75,54.4],[90,65.4],[110,79.8],[125,90.8],[160,116.2],[200,153.6],[250,195.4]] },
    ppr20: { C: 150, name: 'PPR PN20/25', list: [[20,13.2],[25,16.6],[32,21.2],[40,26.6],[50,33.2],[63,42],[75,50],[90,60],[110,73.2],[125,83.4],[160,106.8],[200,143.4],[250,183.4]] },
    copper: { C: 130, name: 'Copper Type K', list: [[15,13.6],[22,20.2],[28,26.2],[35,32.6],[42,39.6],[54,51.6],[67,64.6],[76,73],[108,105],[133,130],[159,155]] }
  };

  function evalWaterPipeIdx(qLs, matKey, idx) {
    const mat = WATER_PIPES[matKey] || WATER_PIPES.ppr16;
    const safeIdx = Math.max(0, Math.min(mat.list.length - 1, idx));
    const [dn, di] = mat.list[safeIdx];
    const qM3s = qLs / 1000;
    const actV = qM3s / (Math.PI * Math.pow(di / 2000, 2));
    // Hazen-Williams SI: hf (m/100m) = 100 * 10.67 * Q^1.852 / (C^1.852 * D^4.8704)
    const hfPer100m = 100 * 10.67 * Math.pow(qM3s, 1.852) / (Math.pow(mat.C, 1.852) * Math.pow(di / 1000, 4.8704));
    return { idx: safeIdx, dn, di, actV, hfPer100m, C: mat.C, matName: mat.name };
  }

  function pickWaterPipe(qLs, matKey, maxV) {
    const mat = WATER_PIPES[matKey] || WATER_PIPES.ppr16;
    const qM3s = qLs / 1000;
    const reqDiMm = Math.sqrt((4 * qM3s) / (Math.PI * maxV)) * 1000;
    let recIdx = mat.list.findIndex(([, di]) => di >= reqDiMm);
    if (recIdx < 0) recIdx = mat.list.length - 1;
    return { ...evalWaterPipeIdx(qLs, matKey, recIdx), reqDiMm, recIdx };
  }

  /* ---- Calc 5: Water Supply Pipe Sizer ---- */
  const FIXTURE_DEFS = [
    { id: 'wc', label: 'قاعدة WC (شامل شطاف)', priv: 2.2, pub: 5, pC: 2.2, pH: 0, uC: 5, uH: 0, vPriv: 6, vPub: 10 },
    { id: 'lav', label: 'حوض وش (Lavatory)', priv: 0.7, pub: 2, pC: 0.5, pH: 0.5, uC: 1.5, uH: 1.5 },
    { id: 'sho', label: 'شاور (Shower)', priv: 1.4, pub: 4, pC: 1, pH: 1, uC: 3, uH: 3 },
    { id: 'tub', label: 'بانيو (Bathtub)', priv: 1.4, pub: 4, pC: 1, pH: 1, uC: 3, uH: 3 },
    { id: 'ks', label: 'حوض مطبخ (Kitchen)', priv: 1.4, pub: 4, pC: 1, pH: 1, uC: 3, uH: 3 },
    { id: 'dw', label: 'غسالة أطباق (DW)', priv: 1.4, pub: 1.4, pC: 0, pH: 1.4, uC: 0, uH: 1.4 },
    { id: 'hb', label: 'حنفية خرطوم (Hose Bib)', priv: 2.5, pub: 2.5, pC: 2.5, pH: 0, uC: 2.5, uH: 0 },
    { id: 'ur', label: 'مبولة (Urinal)', priv: 3, pub: 3, pC: 3, pH: 0, uC: 3, uH: 0, vPriv: 5, vPub: 5 },
    { id: 'ss', label: 'حوض خدمة (Service Sink)', priv: 3, pub: 3, pC: 2.25, pH: 2.25, uC: 2.25, uH: 2.25 },
    { id: 'df', label: 'مبرد شرب (Drinking F.)', priv: 0.25, pub: 0.25, pC: 0.25, pH: 0, uC: 0.25, uH: 0 },
    { id: 'gw', label: 'غسالة أكواب (Glass W.)', priv: 1, pub: 1, pC: 1, pH: 0, uC: 1, uH: 0 }
  ];
  let waterMode = 'direct';
  let waterBranch = 'total';
  let waterOverrideIdx = null;
  let fixCounts = { wc: 2, lav: 2, sho: 2, tub: 0, ks: 1, dw: 1, hb: 0, ur: 0, ss: 0, df: 0, gw: 0 };
  let lastWaterSummary = '';

  function getFixtureWsfu(f, occ, flush, branch) {
    if (flush === 'valve' && f.vPub !== undefined) {
      if (branch === 'hot') return 0;
      return occ === 'public' ? f.vPub : f.vPriv;
    }
    if (branch === 'cold') return occ === 'public' ? f.uC : f.pC;
    if (branch === 'hot') return occ === 'public' ? f.uH : f.pH;
    return occ === 'public' ? f.pub : f.priv;
  }

  function renderFixtureCounters() {
    const occ = document.getElementById('wOcc').value;
    const flush = document.getElementById('wFlush').value;
    const grid = document.getElementById('wFixGrid');
    grid.innerHTML = FIXTURE_DEFS.map(f => {
      const fu = getFixtureWsfu(f, occ, flush, waterBranch);
      const dimStyle = fu === 0 ? 'opacity:0.45;' : '';
      const fvTag = (flush === 'valve' && f.vPub !== undefined) ? ' · صمام دفق' : '';
      return `<div class="fix-row" style="${dimStyle}">
        <div><strong>${formatBidiText ? formatBidiText(f.label) : f.label}</strong><div style="font-size:10.5px;color:var(--text-muted);">${formatBidiText ? formatBidiText(`${fu} WSFU${waterBranch === 'cold' ? ' (بارد)' : (waterBranch === 'hot' ? ' (ساخن)' : '')}${fvTag}`) : `${fu} WSFU`}</div></div>
        <div class="fix-ctrl">
          <button class="fix-btn" data-fchg="${f.id}|-1">−</button>
          <input type="number" class="fix-num-inp ltr" data-finp="${f.id}" value="${fixCounts[f.id] || 0}" min="0" max="999">
          <button class="fix-btn" data-fchg="${f.id}|1">+</button>
        </div>
      </div>`;
    }).join('');
    const totC = FIXTURE_DEFS.reduce((a, f) => a + (fixCounts[f.id] || 0) * getFixtureWsfu(f, occ, flush, 'cold'), 0);
    const totH = FIXTURE_DEFS.reduce((a, f) => a + (fixCounts[f.id] || 0) * getFixtureWsfu(f, occ, flush, 'hot'), 0);
    const totT = FIXTURE_DEFS.reduce((a, f) => a + (fixCounts[f.id] || 0) * getFixtureWsfu(f, occ, flush, 'total'), 0);
    const totEl = document.getElementById('wFixTotals');
    if (totEl) totEl.textContent = `بارد: ${totC.toFixed(1)} · ساخن: ${totH.toFixed(1)} · إجمالي: ${totT.toFixed(1)} WSFU`;

    grid.querySelectorAll('[data-fchg]').forEach(b => b.addEventListener('click', () => {
      const [fid, d] = b.dataset.fchg.split('|');
      fixCounts[fid] = Math.max(0, (fixCounts[fid] || 0) + Number(d));
      waterOverrideIdx = null;
      renderFixtureCounters(); calcWater();
    }));
    grid.querySelectorAll('[data-finp]').forEach(inp => inp.addEventListener('change', () => {
      fixCounts[inp.dataset.finp] = Math.max(0, Math.round(parseFloat(inp.value) || 0));
      waterOverrideIdx = null;
      renderFixtureCounters(); calcWater();
    }));
  }
  document.getElementById('btnResetFix').addEventListener('click', () => {
    Object.keys(fixCounts).forEach(k => fixCounts[k] = 0);
    waterOverrideIdx = null;
    renderFixtureCounters(); calcWater(); showToast('تم تصفير عدّاد الأجهزة 🔄');
  });

  document.querySelectorAll('[data-wbranch]').forEach(b => b.addEventListener('click', () => {
    waterBranch = b.dataset.wbranch;
    waterOverrideIdx = null;
    document.querySelectorAll('[data-wbranch]').forEach(x => x.classList.toggle('active', x.dataset.wbranch === waterBranch));
    renderFixtureCounters(); calcWater();
  }));

  document.querySelectorAll('[data-wmode]').forEach(b => b.addEventListener('click', () => {
    waterMode = b.dataset.wmode;
    waterOverrideIdx = null;
    document.querySelectorAll('[data-wmode]').forEach(x => x.classList.toggle('active', x.dataset.wmode === waterMode));
    document.getElementById('wDirectBox').style.display = waterMode === 'direct' ? 'block' : 'none';
    document.getElementById('wFixturesBox').style.display = waterMode === 'fixtures' ? 'block' : 'none';
    if (waterMode === 'fixtures') renderFixtureCounters();
    calcWater();
  }));

  function calcWater() {
    const occ = document.getElementById('wOcc').value;
    const flush = document.getElementById('wFlush').value;
    const mat = document.getElementById('wMat').value;
    const maxV = parseFloat(document.getElementById('wMaxV').value) || 1.5;
    const wrap = document.getElementById('waterOutputWrap');

    let wsfu = 0;
    if (waterMode === 'direct') {
      wsfu = parseFloat(document.getElementById('wDirectFu').value);
    } else {
      wsfu = FIXTURE_DEFS.reduce((acc, f) => acc + (fixCounts[f.id] || 0) * getFixtureWsfu(f, occ, flush, waterBranch), 0);
    }
    if (isNaN(wsfu) || wsfu <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل قيمة WSFU أو أضف أجهزة صحية لحساب قطر الماسورة.</div>`;
      lastWaterSummary = ''; return;
    }

    const hotTankOverride = (waterMode === 'fixtures' && waterBranch === 'hot' && flush === 'valve');
    const gpm = wsfuToGpm(wsfu, hotTankOverride ? 'tank' : flush);
    const ls = gpm * 0.0630902;
    const m3h = ls * 3.6;
    const matObj = WATER_PIPES[mat] || WATER_PIPES.ppr16;
    const rec = pickWaterPipe(ls, mat, maxV);
    const chosenIdx = (waterOverrideIdx !== null && waterOverrideIdx >= 0 && waterOverrideIdx < matObj.list.length) ? waterOverrideIdx : rec.recIdx;
    const pipe = evalWaterPipeIdx(ls, mat, chosenIdx);
    const isAudit = (waterOverrideIdx !== null && chosenIdx !== rec.recIdx);

    // 3-Color Traffic Light Evaluation (Velocity + Friction Loss)
    const vStatus = pipe.actV > maxV ? 'danger' : ((pipe.actV >= maxV * 0.85 || pipe.actV < 0.6) ? 'warn' : 'ok');
    const hfStatus = pipe.hfPer100m > 4.0 ? 'danger' : (pipe.hfPer100m >= 3.0 ? 'warn' : 'ok');
    const overall = (vStatus === 'danger' || hfStatus === 'danger') ? 'danger' : ((vStatus === 'warn' || hfStatus === 'warn') ? 'warn' : 'ok');

    const statusStyle = (st) => st === 'danger'
      ? { border: 'var(--danger)', bg: 'var(--danger-soft)', color: 'var(--danger)', icon: '🔴' }
      : (st === 'warn'
        ? { border: 'var(--accent)', bg: 'var(--accent-soft)', color: 'var(--accent)', icon: '🟡' }
        : { border: 'var(--primary)', bg: '', color: 'var(--primary)', icon: '🟢' });

    const ovSt = statusStyle(overall);
    const vSt = statusStyle(vStatus);
    const hfSt = statusStyle(hfStatus);

    const alerts = [];
    if (pipe.actV > maxV) alerts.push(`🔴 <strong>تجاوز حد السرعة (<bdi dir="ltr">${pipe.actV.toFixed(2)} &gt; ${maxV} m/s</bdi>):</strong> خطر صوت وتآكل ومطرقة مائية — يُنصح بتكبير القطر.`);
    else if (pipe.actV >= maxV * 0.85) alerts.push(`🟡 <strong>السرعة قريبة من الليمت (<bdi dir="ltr">${pipe.actV.toFixed(2)} / ${maxV} m/s</bdi>):</strong> راجع حساسية الصوت لو الخط قريب من غرف هادية.`);
    else if (pipe.actV < 0.6) alerts.push(`🟡 <strong>سرعة منخفضة (<bdi dir="ltr">${pipe.actV.toFixed(2)} &lt; 0.6 m/s</bdi>):</strong> المقاس أكبر من المطلوب اقتصادياً وقد يسبب ركوداً.`);

    if (pipe.hfPer100m > 4.0) alerts.push(`🔴 <strong>فقد احتكاك مرتفع (<bdi dir="ltr">${pipe.hfPer100m.toFixed(2)} &gt; 4.0 m/100m</bdi>):</strong> هيهلك هيد الطلمبة ويضعف الضغط في أبعد جهاز — كبّر القطر.`);
    else if (pipe.hfPer100m >= 3.0) alerts.push(`🟡 <strong>فقد الاحتكاك قرب الليمت (<bdi dir="ltr">${pipe.hfPer100m.toFixed(2)} m/100m</bdi>):</strong> مناسب للمسارات القصيرة، وتأكد من هيد الطلمبة في المسارات الطويلة.`);

    const alertBannerHtml = alerts.length
      ? `<div class="${overall === 'danger' ? 'warn-box' : 'layer-box'}" style="margin-top:8px;font-size:12px;line-height:1.55;border:1px solid ${ovSt.border};background:${ovSt.bg};">${alerts.join('<br>')}</div>`
      : '';

    const sizeOpts = matObj.list.map(([dn, di], i) => `<option value="${i}"${i === chosenIdx ? ' selected' : ''}>DN ${dn} mm (Di ${di}mm)${i === rec.recIdx ? ' ★ الموصى به' : ''}</option>`).join('');
    const overrideBarHtml = `
      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--border);">
        <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;margin-bottom:6px;">🔧 تجربة تكبير / تصغير القطر (مراجعة الموقع و VE):</div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" id="btnWaterPrev" ${chosenIdx <= 0 ? 'disabled' : ''} style="padding:6px 10px;">◀ أصغر</button>
          <select id="waterSizeSel" class="form-control ltr" style="flex:1;min-width:140px;padding:6px 8px;font-size:12.5px;">${sizeOpts}</select>
          <button type="button" class="btn btn-outline btn-sm" id="btnWaterNext" ${chosenIdx >= matObj.list.length - 1 ? 'disabled' : ''} style="padding:6px 10px;">أكبر ▶</button>
          ${isAudit ? `<button type="button" class="btn btn-primary btn-sm" id="btnWaterReset" style="padding:6px 10px;">↺ الموصى به (DN ${rec.dn})</button>` : ''}
        </div>
      </div>`;

    const branchTxt = waterMode === 'fixtures' ? (waterBranch === 'cold' ? 'خط بارد' : (waterBranch === 'hot' ? 'خط ساخن' : 'إجمالي بارد+ساخن')) : 'تغذية مياه';
    const headerTitle = isAudit ? `مقاس يدوي — ${branchTxt} (${pipe.matName}) · الموصى به DN ${rec.dn}` : `المقاس المطلوب — ${branchTxt} (${pipe.matName})`;
    lastWaterSummary = `ماسورة ${branchTxt}${isAudit ? ' [مقاس يدوي]' : ''} (${wsfu.toFixed(1)} WSFU · ${pipe.matName}): DN ${pipe.dn} mm (Di=${pipe.di}mm) | Q=${gpm.toFixed(2)} GPM (${ls.toFixed(2)} L/s) | V=${pipe.actV.toFixed(2)} m/s ${vSt.icon} | ΔP=${pipe.hfPer100m.toFixed(2)} m/100m ${hfSt.icon}`;

    setBidiHtml(wrap, `
      <div class="calc-result" style="${overall !== 'ok' ? `border-color:${ovSt.border};background:${ovSt.bg};` : ''}">
        <div style="font-size:12px;color:${ovSt.color};font-weight:800;">${ovSt.icon} ${headerTitle}</div>
        <div class="calc-main-val ltr" style="${overall !== 'ok' ? `color:${ovSt.color};` : ''}">DN ${pipe.dn} mm <span style="font-size:14px;font-weight:700;">(Di ${pipe.di} mm)</span></div>
        ${hotTankOverride ? '<div style="font-size:11.5px;color:var(--primary);margin-top:4px;font-weight:700;">ℹ️ تم تطبيق منحنى Flush Tank تلقائياً لأن محابس الدفق للبارد فقط (IPC).</div>' : ''}
        ${alertBannerHtml}
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>التدفق (IPC E103.3)</span><strong class="ltr">${gpm.toFixed(2)} GPM · ${ls.toFixed(2)} L/s</strong></div>
          <div class="calc-mini"><span>إجمالي WSFU / m³/h</span><strong class="ltr">${wsfu.toFixed(1)} FU · ${m3h.toFixed(2)} m³/h</strong></div>
          <div class="calc-mini" style="border-color:${vSt.border};"><span>السرعة الفعلية (≤ ${maxV} m/s)</span><strong class="ltr" style="color:${vSt.color};">${pipe.actV.toFixed(2)} m/s ${vSt.icon}</strong></div>
          <div class="calc-mini" style="border-color:${hfSt.border};"><span>فقد الاحتكاك (≤ 4 m/100m)</span><strong class="ltr" style="color:${hfSt.color};">${pipe.hfPer100m.toFixed(2)} m/100m ${hfSt.icon}</strong></div>
        </div>
        ${overrideBarHtml}
      </div>`);

    const prevBtn = document.getElementById('btnWaterPrev');
    const nextBtn = document.getElementById('btnWaterNext');
    const selSize = document.getElementById('waterSizeSel');
    const rstBtn = document.getElementById('btnWaterReset');
    if (prevBtn) prevBtn.addEventListener('click', () => { if (chosenIdx > 0) { waterOverrideIdx = chosenIdx - 1; calcWater(); } });
    if (nextBtn) nextBtn.addEventListener('click', () => { if (chosenIdx < matObj.list.length - 1) { waterOverrideIdx = chosenIdx + 1; calcWater(); } });
    if (selSize) selSize.addEventListener('change', () => { const v = Number(selSize.value); waterOverrideIdx = (v === rec.recIdx) ? null : v; calcWater(); });
    if (rstBtn) rstBtn.addEventListener('click', () => { waterOverrideIdx = null; calcWater(); });
  }
  ['wOcc', 'wFlush', 'wMat', 'wMaxV', 'wDirectFu'].forEach(id => {
    const handler = () => {
      waterOverrideIdx = null;
      if (waterMode === 'fixtures' && (id === 'wOcc' || id === 'wFlush')) renderFixtureCounters();
      calcWater();
    };
    document.getElementById(id).addEventListener('input', handler);
    document.getElementById(id).addEventListener('change', handler);
  });
  document.getElementById('btnCopyWater').addEventListener('click', () => lastWaterSummary && copyText(lastWaterSummary, 'تم نسخ مقاس ماسورة التغذية 📋'));
  document.getElementById('btnSaveWater').addEventListener('click', () => lastWaterSummary && openPickProjectModal('حفظ مقاس تغذية المياه', 'calc', lastWaterSummary));

  /* ---- Calc 6: Booster Pump Duty Point (WSFU or Direct Flow + Editable Safety Factors) ---- */
  let bpMode = 'wsfu';
  let bpAnchor = { mode: 'wsfu', val: null };
  let lastBoosterSummary = '';

  document.querySelectorAll('[data-bpmode]').forEach(b => b.addEventListener('click', () => {
    const newMode = b.dataset.bpmode;
    if (newMode === bpMode) return;
    const prevMode = bpMode;
    const lbl = document.getElementById('lblBpIn');
    const inp = document.getElementById('bpWsfu');
    const flush = document.getElementById('bpFlush').value;
    const curVal = parseFloat(inp.value);
    bpMode = newMode;
    document.querySelectorAll('[data-bpmode]').forEach(x => x.classList.toggle('active', x.dataset.bpmode === bpMode));
    document.getElementById('bpFlushGroup').style.display = bpMode === 'wsfu' ? 'block' : 'none';
    if (bpMode === 'wsfu') lbl.textContent = 'إجمالي WSFU للمبنى';
    else if (bpMode === 'ls') lbl.textContent = 'التدفق الأقصى (L/s)';
    else lbl.textContent = 'التدفق الأقصى (m³/h)';

    if (bpAnchor.val !== null && bpMode === bpAnchor.mode) {
      inp.value = bpAnchor.val;
    } else if (!isNaN(curVal) && curVal > 0) {
      if (bpAnchor.val === null) bpAnchor = { mode: prevMode, val: curVal };
      const baseLs = prevMode === 'wsfu' ? wsfuToGpm(curVal, flush) * 0.0630902 : (prevMode === 'ls' ? curVal : curVal / 3.6);
      if (bpMode === 'wsfu') inp.value = +gpmToWsfu(baseLs / 0.0630902, flush).toFixed(1);
      else if (bpMode === 'ls') inp.value = +baseLs.toFixed(2);
      else inp.value = +(baseLs * 3.6).toFixed(2);
    }
    if (typeof persistSingleCalcInput === 'function') persistSingleCalcInput(inp);
    calcBooster();
  }));

  document.getElementById('bpWsfu').addEventListener('input', () => {
    const v = parseFloat(document.getElementById('bpWsfu').value);
    bpAnchor = { mode: bpMode, val: (!isNaN(v) && v > 0) ? v : null };
  });
  document.getElementById('bpFlush').addEventListener('change', () => {
    if (bpMode === 'wsfu') {
      const v = parseFloat(document.getElementById('bpWsfu').value);
      bpAnchor = { mode: 'wsfu', val: (!isNaN(v) && v > 0) ? v : null };
    } else {
      bpAnchor = { mode: bpMode, val: null };
    }
  });

  document.getElementById('btnToggleBpAdv').addEventListener('click', () => {
    const box = document.getElementById('bpAdvBox');
    const open = box.style.display === 'block';
    box.style.display = open ? 'none' : 'block';
    document.getElementById('btnToggleBpAdv').textContent = open ? '⚙️ معاملات الأمان المتقدمة ▾' : '⚙️ إخفاء معاملات الأمان ▴';
  });

  function calcBooster() {
    const rawIn = parseFloat(document.getElementById('bpWsfu').value);
    const flush = document.getElementById('bpFlush').value;
    const staticH = parseFloat(document.getElementById('bpStatic').value) || 0;
    const len = parseFloat(document.getElementById('bpLen').value) || 0;
    const resBar = parseFloat(document.getElementById('bpRes').value) || 1.5;
    const equipM = parseFloat(document.getElementById('bpEquip').value) || 0;
    const mat = document.getElementById('bpMat').value;
    const eff = Math.max(0.1, (parseFloat(document.getElementById('bpEff').value) || 60) / 100);
    const sfFlow = 1 + ((parseFloat(document.getElementById('bpSfFlow').value) || 0) / 100);
    const sfHead = 1 + ((parseFloat(document.getElementById('bpSfHead').value) || 0) / 100);
    const fitMult = 1 + ((parseFloat(document.getElementById('bpFitPct').value) || 0) / 100);
    const suctionM = parseFloat(document.getElementById('bpSuction').value) || 0;
    const wrap = document.getElementById('boosterOutputWrap');

    if (isNaN(rawIn) || rawIn <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل قيمة التدفق أو WSFU لحساب نقطة تشغيل طلمبة الرفع.</div>`;
      lastBoosterSummary = ''; return;
    }

    let peakLs = 0;
    if (bpMode === 'wsfu') peakLs = wsfuToGpm(rawIn, flush) * 0.0630902;
    else if (bpMode === 'ls') peakLs = rawIn;
    else peakLs = rawIn / 3.6;

    const designLs = peakLs * sfFlow;
    const designM3h = designLs * 3.6;
    const designGpm = designLs / 0.0630902;

    const mainPipe = pickWaterPipe(designLs, mat, 1.5);
    const unitFric = Math.max(4.0, mainPipe.hfPer100m);
    const fricLossM = (len * fitMult * unitFric) / 100;
    const resHeadM = resBar * 10.2;
    const tdh = Math.max(0, staticH + fricLossM + equipM + resHeadM - suctionM);
    const designHeadM = tdh * sfHead;
    const designHeadBar = designHeadM / 10.2;
    const hydKw = (9.81 * (designLs / 1000) * designHeadM) / eff;
    const motorKw = hydKw * 1.2;
    const motorHp = motorKw / 0.7457;
    const needsPrv = designHeadBar > 5.5;

    const bpDisc = document.getElementById('bpDisclaimer'); if (bpDisc) bpDisc.textContent = `معاملات الحساب: أمان تدفق ${Math.round((sfFlow-1)*100)}% · أمان Head ${Math.round((sfHead-1)*100)}% · Fittings ${Math.round((fitMult-1)*100)}% · فحص PRV عند 5.5 bar (IPC 604.8).`;
    const pvQEl = document.getElementById('pvQ'); if (pvQEl && !pvQEl.dataset.manual) pvQEl.value = Math.round(designLs * 60); calcPressureVessel();
    lastBoosterSummary = `طلمبة رفع Booster: Q=${designM3h.toFixed(2)} m³/h (${designLs.toFixed(2)} L/s) @ H=${designHeadM.toFixed(1)} m (${designHeadBar.toFixed(2)} bar) | خط طرد DN ${mainPipe.dn}mm | موتور ${motorKw.toFixed(2)} kW (${motorHp.toFixed(2)} HP) | ${needsPrv ? 'مطلوب PRV' : 'لا يحتاج PRV'}`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">نقطة التشغيل (Duty Point — شامل الأمان)</div>
        <div class="calc-main-val ltr">${designM3h.toFixed(2)} m³/h @ ${designHeadM.toFixed(1)} m</div>
        <div style="margin-top:8px;">
          <span class="badge ${needsPrv ? 'badge-danger' : 'badge-success'}">${needsPrv ? '⚠️ مطلوب صمام تقليل ضغط PRV (تجاوز 5.5 bar — IPC 604.8)' : '✅ الضغط آمن — لا يحتاج PRV (≤ 5.5 bar)'}</span>
        </div>
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>التدفق التصميمي (Q)</span><strong class="ltr">${designLs.toFixed(2)} L/s · ${designGpm.toFixed(1)} GPM</strong></div>
          <div class="calc-mini"><span>الضاغط التصميمي (H)</span><strong class="ltr">${designHeadM.toFixed(1)} m · ${designHeadBar.toFixed(2)} bar</strong></div>
          <div class="calc-mini"><span>قطر خط الطرد (${mainPipe.matName})</span><strong class="ltr">DN ${mainPipe.dn} mm (V=${mainPipe.actV.toFixed(2)} m/s)</strong></div>
          <div class="calc-mini"><span>قدرة الموتور (+20% أمان)</span><strong class="ltr">${motorKw.toFixed(2)} kW (${motorHp.toFixed(2)} HP)</strong></div>
        </div>
      </div>`);
  }
  ['bpWsfu', 'bpFlush', 'bpStatic', 'bpLen', 'bpRes', 'bpEquip', 'bpMat', 'bpEff', 'bpSfFlow', 'bpSfHead', 'bpFitPct', 'bpSuction'].forEach(id => {
    document.getElementById(id).addEventListener('input', calcBooster);
    document.getElementById(id).addEventListener('change', calcBooster);
  });
  document.getElementById('btnCopyBooster').addEventListener('click', () => lastBoosterSummary && copyText(lastBoosterSummary, 'تم نسخ نقطة تشغيل الطلمبة 📋'));
  document.getElementById('btnSaveBooster').addEventListener('click', () => lastBoosterSummary && openPickProjectModal('حفظ طلمبة الرفع في مشروع', 'calc', lastBoosterSummary));
  document.getElementById('btnTogglePv').addEventListener('click', () => {
    const box = document.getElementById('pvBox');
    const open = box.style.display === 'block';
    box.style.display = open ? 'none' : 'block';
    document.getElementById('btnTogglePv').textContent = open ? '🫧 حساب خزان الضغط المدمج (Pressure Vessel) ▾' : '🫧 إخفاء خزان الضغط المدمج ▴';
    if (!open) calcPressureVessel();
  });
  function calcPressureVessel() {
    const qLpm = parseFloat(document.getElementById('pvQ').value);
    const zMax = parseFloat(document.getElementById('pvZ').value) || 15;
    const pStartG = parseFloat(document.getElementById('pvPstart').value);
    const pStopG = parseFloat(document.getElementById('pvPstop').value);
    const out = document.getElementById('pvOut');
    if (!out) return;
    if (isNaN(qLpm) || qLpm <= 0 || isNaN(pStartG) || isNaN(pStopG) || pStopG <= pStartG) {
      out.innerHTML = `<div class="warn-box">تأكد أن ضغط الفصل P_stop أكبر من ضغط التشغيل P_start.</div>`;
      return;
    }
    const pi = pStartG + 1.0, pu = pStopG + 1.0, dp = pu - pi, pc = Math.max(0.5, pi - 0.5);
    const vL = 16.5 * (qLpm / zMax) * ((pu * pi) / (dp * pc));
    const stdSizes = [24, 50, 80, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000];
    const selL = stdSizes.find(s => s >= vL) || (Math.ceil(vL / 500) * 500);
    setBidiHtml(out, `<div style="background:var(--primary-soft);padding:10px;border-radius:10px;margin-top:6px;">
      <div style="font-size:12px;font-weight:800;color:var(--primary);">سعة خزان الضغط القياسية (Pressure Vessel)</div>
      <div class="calc-main-val ltr" style="font-size:20px;font-weight:900;margin:2px 0;">${selL} L <span style="font-size:12.5px;font-weight:700;">(المحسوب ${Math.ceil(vL)} L)</span></div>
      <div style="font-size:11px;color:var(--text-muted);">ℹ️ تم التحويل تلقائياً للضغط المطلق (+1 bar): <span class="ltr">Pi=${pi.toFixed(1)} · Pu=${pu.toFixed(1)} · Pc=${pc.toFixed(1)} bar abs</span> (شحن الهواء الابتدائي ≈ <span class="ltr">${Math.max(0.2, pStartG - 0.3).toFixed(1)} bar gauge</span>).</div>
    </div>`);
  }
  document.getElementById('pvQ').addEventListener('input', (e) => { e.target.dataset.manual = '1'; calcPressureVessel(); });
  document.getElementById('btnSyncPvQ').addEventListener('click', () => { delete document.getElementById('pvQ').dataset.manual; calcBooster(); showToast('تم سحب التدفق من طلمبة الرفع ↺'); });
  ['pvZ', 'pvPstart', 'pvPstop'].forEach(id => { document.getElementById(id).addEventListener('input', calcPressureVessel); document.getElementById(id).addEventListener('change', calcPressureVessel); });


  /* ---- Calc 7: Hot Water Heater Sizing (ASPE Table 6-1 / Eng. Waleed / ASHRAE Ch.50) ---- */
  const HW_BLDGS = {
    apt:    { name: 'سكني / شقق',   df: 0.30, sf: 1.25, lav: 2, lavPub: 4,  sho: 30,  tub: 20, ks: 10, dw: 15, ln: 20, pan: 5,  ss: 20 },
    res:    { name: 'فيلا / خاص',   df: 0.30, sf: 0.70, lav: 2, lavPub: 0,  sho: 30,  tub: 20, ks: 10, dw: 15, ln: 20, pan: 5,  ss: 15 },
    office: { name: 'مبنى إداري',   df: 0.30, sf: 2.00, lav: 2, lavPub: 6,  sho: 30,  tub: 20, ks: 20, dw: 0,  ln: 20, pan: 10, ss: 20 },
    hotel:  { name: 'فندق',         df: 0.25, sf: 0.80, lav: 2, lavPub: 8,  sho: 75,  tub: 20, ks: 30, dw: 50, ln: 28, pan: 10, ss: 30 },
    hosp:   { name: 'مستشفى',       df: 0.25, sf: 0.60, lav: 2, lavPub: 6,  sho: 75,  tub: 20, ks: 20, dw: 50, ln: 28, pan: 10, ss: 20 },
    club:   { name: 'نادي اجتماعي', df: 0.30, sf: 0.90, lav: 2, lavPub: 6,  sho: 150, tub: 20, ks: 20, dw: 50, ln: 28, pan: 10, ss: 20 },
    gym:    { name: 'جيم / رياضي',  df: 0.40, sf: 1.00, lav: 2, lavPub: 8,  sho: 225, tub: 30, ks: 0,  dw: 0,  ln: 0,  pan: 0,  ss: 0  },
    school: { name: 'مدرسة',        df: 0.40, sf: 1.00, lav: 2, lavPub: 15, sho: 225, tub: 30, ks: 20, dw: 20, ln: 28, pan: 10, ss: 20 },
    ind:    { name: 'مصنع',         df: 0.40, sf: 1.00, lav: 2, lavPub: 12, sho: 225, tub: 0,  ks: 20, dw: 20, ln: 0,  pan: 0,  ss: 20 },
    ymca:   { name: 'سكن طلاب',     df: 0.40, sf: 1.00, lav: 2, lavPub: 8,  sho: 225, tub: 0,  ks: 20, dw: 20, ln: 28, pan: 10, ss: 20 }
  };
  const HW_FIX_LIST = [
    { id: 'lav',    label: 'حوض وش خاص (Private Lav)' },
    { id: 'lavPub', label: 'حوض وش عام (Public Lav)' },
    { id: 'sho',    label: 'شاور (Shower)' },
    { id: 'tub',    label: 'بانيو (Bathtub)' },
    { id: 'ks',     label: 'حوض مطبخ (Kitchen Sink)' },
    { id: 'dw',     label: 'غسالة أطباق (Dishwasher)' },
    { id: 'ln',     label: 'غسالة / حوض غسيل (Laundry)' },
    { id: 'pan',    label: 'أوفيس / بانتري (Pantry)' },
    { id: 'ss',     label: 'حوض خدمة (Service Sink)' }
  ];
  let hwMode = 'storage';
  let hwCounts = { lav: 1, lavPub: 0, sho: 0, tub: 1, ks: 1, dw: 0, ln: 0, pan: 0, ss: 0 };
  let lastHwSummary = '';

  document.querySelectorAll('[data-hwmode]').forEach(b => b.addEventListener('click', () => {
    hwMode = b.dataset.hwmode;
    document.querySelectorAll('[data-hwmode]').forEach(x => x.classList.toggle('active', x.dataset.hwmode === hwMode));
    const uGrp = document.getElementById('hwUsableGrp');
    if (uGrp) uGrp.style.display = hwMode === 'central' ? 'block' : 'none';
    calcHotWater();
    if (typeof updateCalcStickyBar === 'function') setTimeout(updateCalcStickyBar, 30);
  }));

  function renderHwFixtures() {
    const b = HW_BLDGS[document.getElementById('hwBldg').value] || HW_BLDGS.apt;
    const grid = document.getElementById('hwFixGrid');
    grid.innerHTML = HW_FIX_LIST.map(f => {
      const gph = b[f.id] || 0;
      const lph = Math.round(gph * 3.78541);
      return `<div class="fix-row" style="${gph === 0 ? 'opacity:0.45;' : ''}">
        <div><strong>${f.label}</strong><div style="font-size:10.5px;color:var(--text-muted);" class="ltr">${gph} GPH (${lph} LPH)</div></div>
        <div class="fix-ctrl">
          <button class="fix-btn" data-hwchg="${f.id}|-1">−</button>
          <input type="number" class="fix-num-inp ltr" data-hwinp="${f.id}" value="${hwCounts[f.id] || 0}" min="0" max="999">
          <button class="fix-btn" data-hwchg="${f.id}|1">+</button>
        </div>
      </div>`;
    }).join('');
    grid.querySelectorAll('[data-hwchg]').forEach(btn => btn.addEventListener('click', () => {
      const [fid, d] = btn.dataset.hwchg.split('|');
      hwCounts[fid] = Math.max(0, (hwCounts[fid] || 0) + Number(d));
      renderHwFixtures(); calcHotWater(); persistFixtureCounts(); setTimeout(updateCalcStickyBar, 30);
    }));
    grid.querySelectorAll('[data-hwinp]').forEach(inp => inp.addEventListener('change', () => {
      hwCounts[inp.dataset.hwinp] = Math.max(0, Math.round(parseFloat(inp.value) || 0));
      renderHwFixtures(); calcHotWater(); persistFixtureCounts(); setTimeout(updateCalcStickyBar, 30);
    }));
  }

  function calcHotWater() {
    const b = HW_BLDGS[document.getElementById('hwBldg').value] || HW_BLDGS.apt;
    const dtC = parseFloat(document.getElementById('hwDtC').value) || 45;
    const usable = Math.max(0.5, Math.min(0.95, (parseFloat(document.getElementById('hwUsable').value) || 75) / 100));
    const wrap = document.getElementById('hwOutputWrap');

    const totalGph = HW_FIX_LIST.reduce((acc, f) => acc + (hwCounts[f.id] || 0) * (b[f.id] || 0), 0);
    if (totalGph <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أضف أجهزة صحية لحساب سعة السخان وقدرة التسخين.</div>`;
      lastHwSummary = ''; return;
    }
    const totalLph = totalGph * 3.78541;
    const recGph = totalGph * b.df;
    const recLhr = recGph * 3.78541;
    const recLpm = recLhr / 60;
    const dtF = dtC * 1.8;
    const btuHr = 8.33 * recGph * dtF;
    const powerKw = btuHr / 3412.14;

    // Electrical sizing helper (1-Phase 220V if <= 4.5 kW else 3-Phase 380V)
    const is3Ph = powerKw > 4.5;
    const amps = is3Ph ? (powerKw * 1000) / (1.732 * 380) : (powerKw * 1000) / 220;
    const breakers = [10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250];
    const brkA = breakers.find(x => x >= amps * 1.25) || Math.ceil((amps * 1.25) / 50) * 50;
    const elecStr = `${amps.toFixed(1)} A · قاطع ${brkA}A (${is3Ph ? '3Ph' : '1Ph'})`;

    if (hwMode === 'instant') {
      const gasSizes = [6, 10, 12, 14, 16, 20, 24, 30];
      const selGas = gasSizes.find(s => s >= recLpm) || Math.ceil(recLpm / 5) * 5;
      lastHwSummary = `سخان غاز/فوري (${b.name} · بدون تخزين): تدفق لحظي ${recLpm.toFixed(1)} L/min (${Math.round(recLhr)} L/hr) ← مقاس قياسي ${selGas} L/min | قدرة ${powerKw.toFixed(1)} kW (${(btuHr/1000).toFixed(1)} MBH)`;
      setBidiHtml(wrap, `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">سعة سخان الغاز / الفوري (بدون Storage Factor)</div>
          <div class="calc-main-val">${selGas} L/min <span style="font-size:14px;font-weight:700;">(الفعلي ${recLpm.toFixed(1)} L/min)</span></div>
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>التدفق المستمر (Probable Max)</span><strong class="ltr">${Math.round(recLhr)} L/hr · ${recGph.toFixed(1)} GPH</strong></div>
            <div class="calc-mini"><span>القدرة الحرارية (ΔT=${dtC}°C)</span><strong class="ltr">${powerKw.toFixed(1)} kW · ${(btuHr/1000).toFixed(1)} MBH</strong></div>
            <div class="calc-mini"><span>إجمالي الطلب قبل DF</span><strong class="ltr">${totalGph} GPH (${Math.round(totalLph)} LPH)</strong></div>
            <div class="calc-mini"><span>معامل التزامن (DF)</span><strong>${b.df} (بدون تخزين)</strong></div>
          </div>
        </div>`);
      return;
    }

    const netStorGal = recGph * b.sf;
    const netStorL = netStorGal * 3.78541;
    const tankGal = hwMode === 'central' ? (netStorGal / usable) : netStorGal;
    const tankL = tankGal * 3.78541;
    const stdHeaters = [10, 15, 30, 40, 50, 65, 80, 100, 120, 150, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000];
    const selL = stdHeaters.find(s => s >= tankL) || (Math.ceil(tankL / 500) * 500);
    const stdKw = selL <= 30 ? 1.2 : (selL <= 80 ? 1.5 : (selL <= 100 ? 2.0 : Math.max(3, Math.ceil(powerKw))));
    const modeTitle = hwMode === 'central' ? `سعة الخزان المركزي (استفادة ${Math.round(usable*100)}%)` : 'سعة السخان الكهربائي (ASPE Table 6-1 المباشر)';

    lastHwSummary = `سخان كهرباء (${b.name} · ${hwMode === 'central' ? 'مركزي' : 'ASPE'}): محسوب ${Math.round(tankL)} L (${Math.round(tankGal)} Gal) ← قياسي ${selL} L | استرداد ${Math.round(recLhr)} L/hr | قدرة ${powerKw.toFixed(1)} kW (${elecStr})`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">${modeTitle}</div>
        <div class="calc-main-val">${Math.round(tankL).toLocaleString()} L <span style="font-size:14px;font-weight:700;">← قياسي ${selL.toLocaleString()} L (${Math.round(tankGal)} Gal)</span></div>
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>معدل الاسترداد (HWRT)</span><strong class="ltr">${Math.round(recLhr)} L/hr · ${recGph.toFixed(1)} GPH</strong></div>
          <div class="calc-mini"><span>قدرة التسخين (ΔT=${dtC}°C)</span><strong>${powerKw.toFixed(1)} kW${selL <= 100 ? ` (كتالوج ${stdKw} kW)` : ''}</strong></div>
          <div class="calc-mini"><span>الأمبير والقاطع المقترح</span><strong>${elecStr}</strong></div>
          <div class="calc-mini"><span>المعاملات (DF · SF)</span><strong class="ltr">DF ${b.df} · SF ${b.sf} (${Math.round(totalLph)} LPH)</strong></div>
        </div>
      </div>`);
  }
  document.getElementById('hwBldg').addEventListener('change', () => { renderHwFixtures(); calcHotWater(); });
  ['hwDtC', 'hwUsable'].forEach(id => { document.getElementById(id).addEventListener('input', calcHotWater); document.getElementById(id).addEventListener('change', calcHotWater); });
  document.getElementById('btnResetHw').addEventListener('click', () => { Object.keys(hwCounts).forEach(k => hwCounts[k] = 0); renderHwFixtures(); calcHotWater(); showToast('تم تصفير عدّاد السخان 🔄'); });
  document.getElementById('btnCopyHw').addEventListener('click', () => lastHwSummary && copyText(lastHwSummary, 'تم نسخ حساب السخان المركزي 📋'));
  document.getElementById('btnSaveHw').addEventListener('click', () => lastHwSummary && openPickProjectModal('حفظ حساب السخان المركزي', 'calc', lastHwSummary));

  /* ---- Calc 8: Storm Water Sizing (IPC 2021 Ch.11) ---- */
  const IPC_LEADERS = [
    { in: 2, mm: 50, gpm: 30 }, { in: 2.5, mm: 65, gpm: 54 }, { in: 3, mm: 75, gpm: 92 },
    { in: 4, mm: 100, gpm: 192 }, { in: 5, mm: 125, gpm: 360 }, { in: 6, mm: 150, gpm: 563 },
    { in: 8, mm: 200, gpm: 1208 }
  ];
  const IPC_HORIZ = [
    { in: 3, mm: 75,  s1: 55,   s2: 79,   s4: 111 },
    { in: 4, mm: 100, s1: 115,  s2: 163,  s4: 231 },
    { in: 5, mm: 125, s1: 165,  s2: 234,  s4: 331 },
    { in: 6, mm: 150, s1: 344,  s2: 487,  s4: 689 },
    { in: 8, mm: 200, s1: 714,  s2: 1010, s4: 1429 },
    { in: 10, mm: 250, s1: 1311, s2: 1855, s4: 2623 },
    { in: 12, mm: 300, s1: 2093, s2: 2960, s4: 4187 },
    { in: 15, mm: 375, s1: 3546, s2: 5016, s4: 7093 }
  ];
  let stSys = 'si';
  let lastStormSummary = '';

  document.querySelectorAll('[data-stsys]').forEach(b => b.addEventListener('click', () => {
    const prev = stSys; stSys = b.dataset.stsys;
    if (prev !== stSys) {
      const a = parseFloat(document.getElementById('stArea').value) || 0;
      const w = parseFloat(document.getElementById('stWall').value) || 0;
      const r = parseFloat(document.getElementById('stRain').value) || 0;
      if (stSys === 'ip') {
        document.getElementById('stArea').value = Math.round(a * 10.7639);
        document.getElementById('stWall').value = Math.round(w * 10.7639);
        document.getElementById('stRain').value = +(r / 25.4).toFixed(2);
      } else {
        document.getElementById('stArea').value = Math.round(a / 10.7639);
        document.getElementById('stWall').value = Math.round(w / 10.7639);
        document.getElementById('stRain').value = Math.round(r * 25.4);
      }
    }
    document.querySelectorAll('[data-stsys]').forEach(x => x.classList.toggle('active', x.dataset.stsys === stSys));
    document.getElementById('lblStArea').textContent = stSys === 'si' ? 'مساحة السطح الأفقية (m²)' : 'مساحة السطح الأفقية (ft²)';
    document.getElementById('lblStWall').textContent = stSys === 'si' ? 'مساحة حوائط مجاورة (m² · +50%)' : 'مساحة حوائط مجاورة (ft² · +50%)';
    document.getElementById('lblStRain').textContent = stSys === 'si' ? 'معدل المطر (mm/hr)' : 'معدل المطر (in/hr)';
    calcStorm();
  }));

  function calcStorm() {
    const areaIn = parseFloat(document.getElementById('stArea').value);
    const wallIn = parseFloat(document.getElementById('stWall').value) || 0;
    const rainIn = parseFloat(document.getElementById('stRain').value);
    const drains = Math.max(1, Math.round(parseFloat(document.getElementById('stDrains').value) || 1));
    const slope = document.getElementById('stSlope').value;
    const wrap = document.getElementById('stOutputWrap');

    if (isNaN(areaIn) || areaIn <= 0 || isNaN(rainIn) || rainIn <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل مساحة السطح ومعدل المطر لحساب أقطار صرف الأمطار.</div>`;
      lastStormSummary = ''; return;
    }

    const effAreaIn = areaIn + 0.5 * wallIn;
    const areaM2 = stSys === 'si' ? effAreaIn : effAreaIn / 10.7639;
    const rainMm = stSys === 'si' ? rainIn : rainIn * 25.4;
    const totalLs = (areaM2 * rainMm) / 3600;
    const totalGpm = totalLs / 0.0630902;
    const perDrainGpm = totalGpm / drains;
    const perDrainLs = totalLs / drains;

    const leader = IPC_LEADERS.find(x => x.gpm >= perDrainGpm);
    const horiz = IPC_HORIZ.find(x => x[slope] >= totalGpm);
    const slopeLbl = slope === 's1' ? '1% (1/8"/ft)' : (slope === 's2' ? '2% (1/4"/ft)' : '4% (1/2"/ft)');
    const leaderTxt = leader ? `Ø ${leader.in}" (${leader.mm} mm)` : 'يتجاوز 8" — زوّد عدد البالوعات';
    const horizTxt = horiz ? `Ø ${horiz.in}" (${horiz.mm} mm)` : 'يتجاوز 15" — قسّم الخطوط';
    const ipcReduceWarn = (leader && horiz && horiz.in < leader.in);

    lastStormSummary = `صرف أمطار IPC (${Math.round(areaM2)} m² @ ${Math.round(rainMm)} mm/h): Q=${totalLs.toFixed(2)} L/s (${totalGpm.toFixed(1)} GPM) | ${drains} عمود رأسي ${leaderTxt} | الخط الأفقي (${slopeLbl}) ${horizTxt}`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">أقطار مواسير صرف الأمطار (IPC 2021)</div>
        <div class="calc-main-val" style="font-size:21px;">رأسي: ${leaderTxt} · أفقي: ${horizTxt}</div>
        ${ipcReduceWarn ? `<div class="warn-box" style="margin-top:8px;"><strong>⚠️ قاعدة IPC 1101.5:</strong> لا يُسمح بتصغير القطر في اتجاه الجريان — اجعل الأفقي لا يقل عن قطر الرأسي (${leaderTxt}).</div>` : ''}
        ${(leader && leader.in < 3) ? `<div class="warn-box" style="margin-top:8px;"><strong>📌 ملاحظة موقع عملية:</strong> القطر النظري أقل من 3" — عملياً لا يُفضل تركيب صرف مطر أقل من <span class="ltr">Ø 3" (75 mm)</span> أو <span class="ltr">4" (100 mm)</span> منعاً للانسداد بالتراب وأوراق الشجر.</div>` : ''}
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>التدفق الإجمالي (Total Q)</span><strong class="ltr">${totalLs.toFixed(2)} L/s · ${totalGpm.toFixed(1)} GPM</strong></div>
          <div class="calc-mini"><span>التدفق لكل بالوعة (${drains})</span><strong class="ltr">${perDrainLs.toFixed(2)} L/s · ${perDrainGpm.toFixed(1)} GPM</strong></div>
          <div class="calc-mini"><span>المساحة الفعالة (+50% حوائط)</span><strong class="ltr">${Math.round(areaM2)} m² · ${Math.round(areaM2*10.7639)} ft²</strong></div>
          <div class="calc-mini"><span>سعة الخط الأفقي (${slopeLbl})</span><strong>${horiz ? horiz[slope] + ' GPM' : 'خارج الجدول'}</strong></div>
        </div>
      </div>`);
  }
  ['stArea', 'stWall', 'stRain', 'stDrains', 'stSlope'].forEach(id => { document.getElementById(id).addEventListener('input', calcStorm); document.getElementById(id).addEventListener('change', calcStorm); });
  document.getElementById('btnCopyStorm').addEventListener('click', () => lastStormSummary && copyText(lastStormSummary, 'تم نسخ حساب صرف الأمطار 📋'));
  document.getElementById('btnSaveStorm').addEventListener('click', () => lastStormSummary && openPickProjectModal('حفظ حساب صرف الأمطار', 'calc', lastStormSummary));

  /* ---- Fire Calc #1: Gas Fire Suppression (FM-200 / Novec 1230 / CO2 / Aerosol) ---- */
  let gasType = 'fm200';
  let lastGasFireSummary = '';
  const GAS_PRESETS = {
    fm200: [
      { label: 'Class A — مواد صلبة عادية (6.25%)', val: 6.25 },
      { label: 'Class C — غرف كهرباء وسيرفرات (7.0%)', val: 7.0 },
      { label: 'Class C — تركيز عالي (7.5%)', val: 7.5 },
      { label: 'Class B — سوائل قابلة للاشتعال (8.7%)', val: 8.7 }
    ],
    novec: [
      { label: 'Class A — مواد صلبة عادية (4.2%)', val: 4.2 },
      { label: 'Class C — غرف كهرباء وسيرفرات (4.5%)', val: 4.5 },
      { label: 'Class C — تركيز أوروبي/احتياطي (4.7%)', val: 4.7 },
      { label: 'Class B — سوائل قابلة للاشتعال (5.9%)', val: 5.9 }
    ]
  };

  function syncGasFireUi() {
    document.getElementById('gfCleanBox').style.display = (gasType === 'fm200' || gasType === 'novec') ? 'block' : 'none';
    document.getElementById('gfCo2Box').style.display = gasType === 'co2' ? 'block' : 'none';
    document.getElementById('gfAeroBox').style.display = gasType === 'aerosol' ? 'block' : 'none';
    if (gasType === 'fm200' || gasType === 'novec') {
      const sel = document.getElementById('gfConcPreset');
      const list = GAS_PRESETS[gasType];
      sel.innerHTML = list.map((p, i) => `<option value="${p.val}" ${i === 1 ? 'selected' : ''}>${p.label}</option>`).join('');
      document.getElementById('gfConc').value = list[1].val;
    }
    calcGasFire();
  }

  document.querySelectorAll('[data-gtype]').forEach(b => b.addEventListener('click', () => {
    gasType = b.dataset.gtype;
    document.querySelectorAll('[data-gtype]').forEach(x => x.classList.toggle('active', x.dataset.gtype === gasType));
    syncGasFireUi();
  }));
  document.getElementById('gfConcPreset').addEventListener('change', (e) => {
    document.getElementById('gfConc').value = e.target.value;
    calcGasFire();
  });

  function calcGasFire() {
    const L = parseFloat(document.getElementById('gfL').value);
    const W = parseFloat(document.getElementById('gfW').value);
    const H = parseFloat(document.getElementById('gfH').value);
    const voidH = parseFloat(document.getElementById('gfVoid').value) || 0;
    const wrap = document.getElementById('gfOutputWrap');

    if (isNaN(L) || L <= 0 || isNaN(W) || W <= 0 || isNaN(H) || H <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل أبعاد الغرفة لحساب كمية غاز الإطفاء المطلوبة.</div>`;
      lastGasFireSummary = ''; return;
    }
    const roomVol = L * W * H;
    const voidVol = L * W * voidH;
    const netVol = roomVol + voidVol;
    const voidNote = voidH > 0 ? `<div style="font-size:11.5px;color:var(--primary);margin-top:4px;font-weight:700;">📌 شامل فراغ الأرضية/السقف (${voidVol.toFixed(1)} m³) — كل فراغ يتطلب فوهة (Nozzle) مستقلة.</div>` : '';

    if (gasType === 'fm200' || gasType === 'novec') {
      const isFm = gasType === 'fm200';
      const C = parseFloat(document.getElementById('gfConc').value);
      const tMin = parseFloat(document.getElementById('gfTmin').value);
      const tMax = parseFloat(document.getElementById('gfTmax').value);
      if (isNaN(C) || C <= 0 || C >= 30 || isNaN(tMin) || isNaN(tMax)) {
        wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل تركيز تصميمي صحيح (بين 1% و 29%) ودرجات الحرارة.</div>`;
        lastGasFireSummary = ''; return;
      }
      if (tMax < tMin) {
        setBidiHtml(wrap, `<div class="warn-box"><strong>⚠️ تنبيه درجات الحرارة:</strong> أقصى حرارة صيفاً (<span class="ltr">${tMax}°C</span>) يجب أن تكون أكبر من أو تساوي أقل حرارة تصميمية (<span class="ltr">${tMin}°C</span>).</div>`);
        lastGasFireSummary = ''; return;
      }

      const sMin = isFm ? (0.1269 + 0.000513 * tMin) : (0.0664 + 0.0002741 * tMin);
      const sMax = isFm ? (0.1269 + 0.000513 * tMax) : (0.0664 + 0.0002741 * tMax);
      const massKg = (netVol / sMin) * (C / (100 - C));
      const fillKg = Math.ceil(massKg);
      const cMax = (100 * fillKg * sMax) / (netVol + fillKg * sMax);
      const noael = isFm ? 9.0 : 10.0;
      const safe = cMax <= noael;
      const cylVolL = Math.ceil(fillKg / (isFm ? 1.15 : 1.35));
      const agentName = isFm ? 'FM-200 (HFC-227ea)' : 'Novec 1230 (FK-5-1-12)';

      lastGasFireSummary = `إطفاء ${agentName} (${netVol.toFixed(1)} m³ · C=${C}% @ ${tMin}°C): الوزن ${massKg.toFixed(1)} kg (تعبئة ${fillKg} kg · ~${cylVolL} L) | تركيز الصيف @${tMax}°C = ${cMax.toFixed(2)}% (NOAEL ${noael}%)`;
      setBidiHtml(wrap, `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">كمية غاز ${agentName} المطلوبة (NFPA 2001)</div>
          <div class="calc-main-val ltr">${fillKg} kg <span style="font-size:14px;font-weight:700;">(المحسوب ${massKg.toFixed(1)} kg)</span></div>
          <div style="margin-top:8px;">
            <span class="badge ${safe ? 'badge-success' : 'badge-danger'}">${safe ? `✅ آمن للأفراد: تركيز الصيف ${cMax.toFixed(2)}% ≤ NOAEL (${noael}%)` : `⚠️ تحذير أمان: تركيز الصيف ${cMax.toFixed(2)}% يتجاوز NOAEL (${noael}%)!`}</span>
          </div>
          ${voidNote}
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>الحجم المحمي (Net V)</span><strong class="ltr">${netVol.toFixed(1)} m³</strong></div>
            <div class="calc-mini"><span>الحجم النوعي S (@${tMin}°C)</span><strong class="ltr">${sMin.toFixed(4)} m³/kg</strong></div>
            <div class="calc-mini"><span>سعة الأسطوانات التقديرية</span><strong class="ltr">~${cylVolL} L</strong></div>
            <div class="calc-mini"><span>تركيز الصيف (@${tMax}°C)</span><strong>${cMax.toFixed(2)}% (حد ${noael}%)</strong></div>
          </div>
        </div>`);
      return;
    }

    if (gasType === 'co2') {
      const haz = document.getElementById('gfCo2Haz').value;
      const cylKg = parseFloat(document.getElementById('gfCo2Cyl').value) || 45;
      const factor = haz === 'deep' ? (netVol <= 56.6 ? 1.60 : 1.33) : (netVol <= 56.6 ? 1.00 : 0.89);
      const totalKg = netVol * factor;
      const nCyl = Math.ceil(totalKg / cylKg);
      lastGasFireSummary = `إطفاء CO₂ (NFPA 12 · ${netVol.toFixed(1)} m³ · معامل ${factor} kg/m³): الوزن ${totalKg.toFixed(1)} kg | عدد الأسطوانات ${nCyl} × ${cylKg} kg`;
      setBidiHtml(wrap, `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">كمية غاز CO₂ المطلوبة (NFPA 12)</div>
          <div class="calc-main-val ltr">${Math.ceil(totalKg)} kg <span style="font-size:14px;font-weight:700;">(${nCyl} × ${cylKg} kg)</span></div>
          <div class="warn-box" style="margin-top:8px;"><strong>⛔ تحذير سلامة قاطع:</strong> تركيز إطفاء CO₂ قاتل للأفراد — يُستخدم للغرف غير المأهولة فقط مع إنذار تأخير (Pre-Discharge Alarm) ومحبس إغلاق أمان (Lock-Off Valve).</div>
          ${voidNote}
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>الحجم المحمي (Net V)</span><strong class="ltr">${netVol.toFixed(1)} m³</strong></div>
            <div class="calc-mini"><span>معامل الغمر (Flooding)</span><strong class="ltr">${factor.toFixed(2)} kg/m³</strong></div>
            <div class="calc-mini"><span>الوزن المحسوب</span><strong class="ltr">${totalKg.toFixed(1)} kg</strong></div>
            <div class="calc-mini"><span>إجمالي الأسطوانات</span><strong class="ltr">${nCyl} × ${cylKg} kg</strong></div>
          </div>
        </div>`);
      return;
    }

    const dens = parseFloat(document.getElementById('gfAeroDens').value) || 60;
    const genG = parseFloat(document.getElementById('gfAeroGen').value) || 2500;
    const massG = netVol * dens;
    const nGen = Math.ceil(massG / genG);
    lastGasFireSummary = `إطفاء Aerosol (NFPA 2010 · ${netVol.toFixed(1)} m³ @ ${dens} g/m³): الكتلة ${Math.round(massG)} g (${(massG/1000).toFixed(2)} kg) | ${nGen} مولد × ${genG} g`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">كمية الإيروسول المطلوبة (NFPA 2010)</div>
        <div class="calc-main-val ltr">${Math.round(massG).toLocaleString()} g <span style="font-size:14px;font-weight:700;">(${(massG/1000).toFixed(2)} kg)</span></div>
        ${voidNote}
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>الحجم المحمي (Net V)</span><strong class="ltr">${netVol.toFixed(1)} m³</strong></div>
          <div class="calc-mini"><span>كثافة التصميم (شامل 30%)</span><strong class="ltr">${dens} g/m³</strong></div>
          <div class="calc-mini"><span>عدد المولدات المقترح</span><strong class="ltr">${nGen} × ${genG} g</strong></div>
          <div class="calc-mini"><span>الكتلة المركّبة الفعلية</span><strong class="ltr">${((nGen*genG)/1000).toFixed(2)} kg</strong></div>
        </div>
      </div>`);
  }
  ['gfL', 'gfW', 'gfH', 'gfVoid', 'gfConc', 'gfTmin', 'gfTmax', 'gfCo2Haz', 'gfCo2Cyl', 'gfAeroDens', 'gfAeroGen'].forEach(id => {
    document.getElementById(id).addEventListener('input', calcGasFire);
    document.getElementById(id).addEventListener('change', calcGasFire);
  });
  document.getElementById('btnCopyGasFire').addEventListener('click', () => lastGasFireSummary && copyText(lastGasFireSummary, 'تم نسخ حساب إطفاء الغازات 📋'));
  document.getElementById('btnSaveGasFire').addEventListener('click', () => lastGasFireSummary && openPickProjectModal('حفظ حساب إطفاء الغازات', 'calc', lastGasFireSummary));

  /* ---- Fire Calc #2: Fire Water Tank & Pump Quick Sizer (NFPA 13 / 20) ---- */
  let lastFireTankSummary = '';
  const FT_PRESETS = { light: { min: 30, hose: 100 }, ord60: { min: 60, hose: 250 }, ord90: { min: 90, hose: 250 }, ext90: { min: 90, hose: 500 }, ext120: { min: 120, hose: 500 } };

  document.getElementById('ftHazard').addEventListener('change', (e) => {
    const p = FT_PRESETS[e.target.value];
    if (p) {
      document.getElementById('ftMin').value = p.min;
      document.getElementById('ftHose').value = p.hose;
    }
    calcFireTank();
  });

  function calcFireTank() {
    const sysGpm = parseFloat(document.getElementById('ftGpm').value) || 0;
    const hoseGpm = parseFloat(document.getElementById('ftHose').value) || 0;
    const gpm = sysGpm + hoseGpm;
    const mins = parseFloat(document.getElementById('ftMin').value);
    const bar = parseFloat(document.getElementById('ftBar').value) || 7;
    const depth = Math.max(1, parseFloat(document.getElementById('ftDepth').value) || 3);
    const wrap = document.getElementById('ftOutputWrap');

    if (gpm <= 0 || isNaN(mins) || mins <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل تدفق طلمبة الحريق وزمن التشغيل لحساب سعة الخزان.</div>`;
      lastFireTankSummary = ''; return;
    }

    const totalGal = gpm * mins;
    const volM3 = (totalGal * 3.78541) / 1000;
    const areaM2 = volM3 / depth;
    const sideM = Math.sqrt(areaM2);
    const totalDepth = depth + 0.5;
    const qM3s = (gpm * 0.0630902) / 1000;
    const headM = bar * 10.2;
    const motorKw = ((qM3s * headM * 9.81) / 0.70) * 1.15;
    const motorHp = motorKw / 0.7457;
    const jockGpm = Math.max(10, Math.round(gpm * 0.01));
    const jockBar = +(bar + 0.7).toFixed(1);

    lastFireTankSummary = `خزان وطلمبة حريق (إجمالي ${gpm} GPM × ${mins} min): السعة ${volM3.toFixed(1)} m³ (${Math.round(totalGal).toLocaleString()} Gal) | أبعاد مقترحة ${sideM.toFixed(1)}×${sideM.toFixed(1)}×${totalDepth.toFixed(1)}m | موتور ~${motorKw.toFixed(1)} kW (${Math.ceil(motorHp)} HP) @ ${bar} bar | Jockey ${jockGpm} GPM @ ${jockBar} bar`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">السعة الفعالة لخزان مياه الحريق (إجمالي Q = ${gpm} GPM)</div>
        <div class="calc-main-val ltr">${volM3.toFixed(1)} m³ <span style="font-size:14px;font-weight:700;">(${Math.round(totalGal).toLocaleString()} US Gal)</span></div>
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>أبعاد الخزان (شامل 0.5m Freeboard)</span><strong class="ltr">${sideM.toFixed(1)} × ${sideM.toFixed(1)} × ${totalDepth.toFixed(1)} m</strong></div>
          <div class="calc-mini"><span>قدرة طلمبة الحريق (@ ${bar} bar)</span><strong class="ltr">~${motorKw.toFixed(1)} kW (${Math.ceil(motorHp)} HP)</strong></div>
          <div class="calc-mini"><span>طلمبة التعويض (Jockey)</span><strong class="ltr">${jockGpm} GPM @ ${jockBar} bar</strong></div>
          <div class="calc-mini"><span>التدفق الإجمالي (L/s)</span><strong class="ltr">${(gpm * 0.0630902).toFixed(1)} L/s (${gpm} GPM)</strong></div>
        </div>
      </div>`);
  }
  ['ftGpm', 'ftBar', 'ftDepth'].forEach(id => {
    document.getElementById(id).addEventListener('input', calcFireTank);
    document.getElementById(id).addEventListener('change', calcFireTank);
  });
  ['ftMin', 'ftHose'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => { document.getElementById('ftHazard').value = 'custom'; calcFireTank(); });
    document.getElementById(id).addEventListener('change', () => { document.getElementById('ftHazard').value = 'custom'; calcFireTank(); });
  });
  document.getElementById('btnCopyFireTank').addEventListener('click', () => lastFireTankSummary && copyText(lastFireTankSummary, 'تم نسخ حساب خزان وطلمبة الحريق 📋'));
  document.getElementById('btnSaveFireTank').addEventListener('click', () => lastFireTankSummary && openPickProjectModal('حفظ حساب خزان وطلمبة الحريق', 'calc', lastFireTankSummary));

  /* ---- Fire Calc #3: Fire Pipe Schedule & Sprinklers Quick Sizer (NFPA 13 / FM 2-0) ---- */
  let fpMode = 'count';
  let lastFpSummary = '';
  const NFPA13_SCHED = {
    light: {
      areaM2: 20.9, maxSpacing: '4.6 m (15 ft)',
      steel:  [[1,25,2],[1.25,32,3],[1.5,40,5],[2,50,10],[2.5,65,30],[3,80,60],[3.5,90,100]],
      copper: [[1,25,2],[1.25,32,3],[1.5,40,5],[2,50,12],[2.5,65,40],[3,80,65],[3.5,90,115]]
    },
    ord: {
      areaM2: 12.1, maxSpacing: '4.6 m (15 ft)',
      steel:  [[1,25,2],[1.25,32,4],[1.5,40,7],[2,50,15],[2.5,65,50],[3.5,90,65],[4,100,100],[5,125,160],[6,150,275]],
      copper: [[1,25,2],[1.25,32,4],[1.5,40,7],[2,50,18],[2.5,65,65],[3.5,90,75],[4,100,115],[5,125,180],[6,150,300]]
    },
    ext: {
      areaM2: 9.3, maxSpacing: '3.7 m (12 ft)',
      steel:  [[1,25,1],[1.25,32,2],[1.5,40,5],[2,50,8],[2.5,65,15],[3,80,27],[3.5,90,40],[4,100,55],[5,125,90],[6,150,150]],
      copper: [[1,25,1],[1.25,32,2],[1.5,40,5],[2,50,8],[2.5,65,20],[3,80,30],[3.5,90,45],[4,100,65],[5,125,100],[6,150,170]]
    }
  };

  function fmtFpIn(v) {
    if (v === 1.25) return '1¼"';
    if (v === 1.5) return '1½"';
    if (v === 2.5) return '2½"';
    if (v === 3.5) return '3½"';
    return v + '"';
  }

  document.querySelectorAll('[data-fpmode]').forEach(b => b.addEventListener('click', () => {
    fpMode = b.dataset.fpmode;
    document.querySelectorAll('[data-fpmode]').forEach(x => x.classList.toggle('active', x.dataset.fpmode === fpMode));
    document.getElementById('fpCountGrp').style.display = fpMode === 'count' ? 'block' : 'none';
    document.getElementById('fpAreaGrp').style.display = fpMode === 'area' ? 'block' : 'none';
    calcFirePipe();
  }));

  function calcFirePipe() {
    const haz = document.getElementById('fpHazard').value;
    const mat = document.getElementById('fpMat').value;
    const lineType = document.getElementById('fpLineType').value;
    const temp = document.getElementById('fpTemp').value;
    const wrap = document.getElementById('fpOutputWrap');
    const cfg = NFPA13_SCHED[haz] || NFPA13_SCHED.ord;

    let count = 0;
    let areaNote = '';
    if (fpMode === 'count') {
      count = Math.round(parseFloat(document.getElementById('fpCount').value) || 0);
    } else {
      const area = parseFloat(document.getElementById('fpArea').value) || 0;
      if (area > 0) {
        count = Math.max(1, Math.ceil(area / cfg.areaM2));
        areaNote = `مساحة ${area} m² ÷ ${cfg.areaM2} m²/رشاش ≈ ${count} رشاش`;
      }
    }

    if (count <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل عدد الرشاشات أو مساحة المنطقة لحساب القطر المطلوب.</div>`;
      lastFpSummary = ''; return;
    }

    const table = cfg[mat] || cfg.steel;
    const row = table.find(r => count <= r[2]);
    const mainTxt = row ? `${fmtFpIn(row[0])} (DN ${row[1]})` : 'يلزم حساب هيدروليكي (تجاوز جدول الـ Pipe Schedule)';
    const pipeIn = row ? row[0] : 6;
    const drainSize = pipeIn <= 2 ? '¾" (20mm) فأكبر' : (pipeIn <= 3.5 ? '1¼" (32mm) فأكبر' : '2" (50mm) فقط');
    const hangerDist = mat === 'copper' ? (pipeIn <= 1 ? '2.4 m (8 ft)' : pipeIn <= 1.5 ? '3.0 m (10 ft)' : pipeIn <= 3 ? '3.7 m (12 ft)' : '4.6 m (15 ft)') : (pipeIn <= 1 ? '3.6 m (12 ft)' : '4.5 m (15 ft)');
    const bulbTxt = temp === 'ord' ? '🟠 57°C / 🔴 68°C (Ordinary)' : (temp === 'int' ? '🟡 79°C / 🟢 93°C (Intermediate)' : '🔵 121–149°C (High)');
    const hazName = haz === 'light' ? 'Light Hazard' : (haz === 'ord' ? 'Ordinary Hazard' : 'Extra Hazard');

    const warns = [];
    if (lineType === 'branch' && count > 8) warns.push('قاعدة الفرع (NFPA 13): الحد الأقصى 8 رشاشات على كل جنب من الـ Cross Main (يسمح بـ 9–10 فقط بتكبير آخر وصلتين).');
    if (haz === 'ext') warns.push('في Extra Hazard: جدول الأقطار استرشادي للأنظمة القائمة فقط — أي مشروع جديد يُلزم بحساب هيدروليكي.');
    if (!row) warns.push(`عدد الرشاشات (${count}) تجاوز حد جدول ${hazName} — احسب الشبكة هيدروليكياً (Elite / PipeNet).`);

    lastFpSummary = `مواسير حريق (${hazName} · ${mat === 'steel' ? 'Steel' : 'Copper'} · ${count} رشاش): قطر ${mainTxt} | Main Drain: ${drainSize} | تحاميل: ≤${hangerDist} | زجاج: ${bulbTxt}`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">قطر الماسورة المطلوب (NFPA 13 — ${hazName})</div>
        <div class="calc-main-val">${mainTxt}</div>
        ${areaNote ? `<div style="font-size:11.5px;color:var(--primary);margin-top:4px;font-weight:700;">📐 ${areaNote} (أقصى مسافة بين الرشاشات ${cfg.maxSpacing})</div>` : ''}
        ${warns.length ? `<div class="warn-box" style="margin-top:8px;"><strong>⚠️ تنبيه كود NFPA 13:</strong>${warns.map(w => `<div>• ${w}</div>`).join('')}</div>` : ''}
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>مقاس الـ Main Drain</span><strong>${drainSize}</strong></div>
          <div class="calc-mini"><span>أقصى مسافة تحاميل (${mat === 'steel' ? 'Steel' : 'Copper'})</span><strong class="ltr">≤ ${hangerDist}</strong></div>
          <div class="calc-mini"><span>لون زجاج الرشاش المقترح</span><strong>${bulbTxt}</strong></div>
          <div class="calc-mini"><span>مسافة الرشاشات (Max Spacing)</span><strong class="ltr">${cfg.maxSpacing}</strong></div>
        </div>
      </div>`);
  }
  ['fpHazard', 'fpMat', 'fpCount', 'fpArea', 'fpLineType', 'fpTemp'].forEach(id => {
    document.getElementById(id).addEventListener('input', calcFirePipe);
    document.getElementById(id).addEventListener('change', calcFirePipe);
  });
  document.getElementById('btnCopyFp').addEventListener('click', () => lastFpSummary && copyText(lastFpSummary, 'تم نسخ قطر مواسير الحريق 📋'));
  document.getElementById('btnSaveFp').addEventListener('click', () => lastFpSummary && openPickProjectModal('حفظ حساب أقطار مواسير الحريق', 'calc', lastFpSummary));
  document.getElementById('btnFpOpenKb').addEventListener('click', () => openKbDetail('kb-fire-pipes-drain-fdc'));

  /* ---- Plumbing Calc #1: Domestic Water Tanks & Transfer Pump ---- */
  let lastDomTankSummary = '';
  function syncDomTankUi() {
    const sys = document.getElementById('dtSys').value;
    document.getElementById('dtDaysStdBox').style.display = sys === 'custom_split' ? 'none' : 'block';
    document.getElementById('dtDaysSplitBox').style.display = sys === 'custom_split' ? 'grid' : 'none';
    document.getElementById('dtTransBox').style.display = sys === 'ground_only' ? 'none' : 'block';
    calcDomTank();
  }
  function calcDomTank() {
    const sys = document.getElementById('dtSys').value;
    const lpd = parseFloat(document.getElementById('dtBldg').value) || 200;
    const pop = parseFloat(document.getElementById('dtPop').value);
    const sf = 1 + ((parseFloat(document.getElementById('dtSf').value) || 10) / 100);
    const wrap = document.getElementById('dtOutputWrap');
    if (isNaN(pop) || pop <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل عدد الأفراد/الوحدات لحساب سعة الخزانات.</div>`;
      lastDomTankSummary = ''; return;
    }
    const dailyM3 = (pop * lpd) / 1000;
    const dailyDesignM3 = dailyM3 * sf;
    let groundM3 = 0, roofM3 = 0, totalM3 = 0;
    if (sys === 'ground_only') {
      const days = parseFloat(document.getElementById('dtDays').value) || 1.5;
      groundM3 = dailyDesignM3 * days; totalM3 = groundM3;
    } else if (sys === 'ground_roof') {
      const days = parseFloat(document.getElementById('dtDays').value) || 1.5;
      totalM3 = dailyDesignM3 * days;
      groundM3 = totalM3 * (2 / 3); roofM3 = totalM3 * (1 / 3);
    } else {
      const gd = parseFloat(document.getElementById('dtGdays').value) || 2;
      const rd = parseFloat(document.getElementById('dtRdays').value) || 1;
      groundM3 = dailyDesignM3 * gd; roofM3 = dailyDesignM3 * rd; totalM3 = groundM3 + roofM3;
    }

    let transHtml = '', transTxt = '';
    if (roofM3 > 0) {
      const fillH = Math.max(0.5, parseFloat(document.getElementById('dtFillH').value) || 3);
      const statM = parseFloat(document.getElementById('dtStat').value) || 18;
      const lenM = parseFloat(document.getElementById('dtLen').value) || 35;
      const extraH = parseFloat(document.getElementById('dtExtraH').value) || 4;
      const qLs = (roofM3 / fillH / 3.6) * 1.1;
      const qM3h = qLs * 3.6;
      const headM = Math.ceil((0.04 * lenM + statM + extraH) * 1.1);
      const headBar = headM / 10.2;
      transTxt = ` | Transfer Pump: ${qM3h.toFixed(1)} m³/h (${qLs.toFixed(2)} L/s) @ ${headM} m (${headBar.toFixed(1)} bar)`;
      transHtml = `
        <div class="calc-mini"><span>طلمبة النقل (Transfer Q)</span><strong class="ltr">${qM3h.toFixed(1)} m³/h · ${qLs.toFixed(2)} L/s</strong></div>
        <div class="calc-mini"><span>ضاغط النقل (Transfer H)</span><strong class="ltr">${headM} m · ${headBar.toFixed(1)} bar</strong></div>`;
    }

    const noteHtml = sys === 'ground_roof'
      ? `<div style="font-size:11.5px;color:var(--primary);margin-top:6px;font-weight:700;">📌 ملاحظة: في نظام الجاذبية من الخزان العلوي، عادةً يحتاج آخر دور أو دورين طلمبة Booster صغيرة لتعويض فرق الضغط (&lt; 1.5 bar).</div>`
      : (sys === 'ground_only' ? `<div style="font-size:11.5px;color:var(--primary);margin-top:6px;font-weight:700;">📌 التغذية مباشرة من الخزان الأرضي عبر Booster Pump VFD (احسبها من حاسبة طلمبة الرفع).</div>` : '');

    lastDomTankSummary = `خزانات مياه (${pop} فرد · يومي ${dailyDesignM3.toFixed(1)} m³): إجمالي ${totalM3.toFixed(1)} m³ | أرضي ${groundM3.toFixed(1)} m³${roofM3 > 0 ? ` | علوي ${roofM3.toFixed(1)} m³` : ''}${transTxt}`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">سعة التخزين المطلوبة (شامل ${Math.round((sf-1)*100)}% أمان)</div>
        <div class="calc-main-val">${roofM3 > 0 ? `أرضي ${groundM3.toFixed(1)} m³ · علوي ${roofM3.toFixed(1)} m³` : `خزان أرضي ${groundM3.toFixed(1)} m³`}</div>
        ${noteHtml}
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>الاستهلاك اليومي التصميمي</span><strong class="ltr">${dailyDesignM3.toFixed(1)} m³/day</strong></div>
          <div class="calc-mini"><span>إجمالي السعة الكلية</span><strong class="ltr">${totalM3.toFixed(1)} m³</strong></div>
          <div class="calc-mini"><span>تعقيم الخزان (50 ppm · 3h)</span><strong>HTH ${(totalM3/14).toFixed(2)} kg · غاز ${(totalM3/20).toFixed(2)} kg</strong></div>
          ${transHtml}
        </div>
      </div>`);
  }
  document.getElementById('dtSys').addEventListener('change', syncDomTankUi);
  ['dtBldg', 'dtPop', 'dtDays', 'dtSf', 'dtGdays', 'dtRdays', 'dtFillH', 'dtStat', 'dtLen', 'dtExtraH'].forEach(id => {
    document.getElementById(id).addEventListener('input', calcDomTank);
    document.getElementById(id).addEventListener('change', calcDomTank);
  });
  document.getElementById('btnCopyDomTank').addEventListener('click', () => lastDomTankSummary && copyText(lastDomTankSummary, 'تم نسخ حساب الخزانات وطلمبة النقل 📋'));
  document.getElementById('btnSaveDomTank').addEventListener('click', () => lastDomTankSummary && openPickProjectModal('حفظ حساب خزانات المياه', 'calc', lastDomTankSummary));

  /* ---- Plumbing Calc #2: Sanitary Drainage (DFU) + Sump/Sewage + Grease Interceptor ---- */
  let drTab = 'dfu';
  let lastDrainSummary = '';
  const DFU_FIX = [
    { id: 'wc',  label: 'قاعدة WC', sys: 'soil', priv: 3, pub: 4 },
    { id: 'ur',  label: 'مبولة (Urinal)', sys: 'soil', priv: 2, pub: 4 },
    { id: 'lav', label: 'حوض وش (Lavatory)', sys: 'waste', priv: 1, pub: 1 },
    { id: 'sho', label: 'شاور (Shower)', sys: 'waste', priv: 2, pub: 2 },
    { id: 'tub', label: 'بانيو (Bathtub)', sys: 'waste', priv: 2, pub: 2 },
    { id: 'ks',  label: 'حوض مطبخ (Kitchen)', sys: 'waste', priv: 2, pub: 2 },
    { id: 'wm',  label: 'غسالة (DW / WM)', sys: 'waste', priv: 2, pub: 2 },
    { id: 'fd',  label: 'بيبة أرضية (Floor Drain)', sys: 'waste', priv: 2, pub: 2 }
  ];
  let drSys = 'combined';
  let dfuCounts = { wc: 2, lav: 2, sho: 2, tub: 0, ks: 1, wm: 1, fd: 2, ur: 0 };

  const IPC_DRAIN_BLDG = [
    { in: 2, mm: 50, s1: 0, s2: 21, s4: 26 },
    { in: 2.5, mm: 65, s1: 0, s2: 24, s4: 31 },
    { in: 3, mm: 75, s1: 36, s2: 42, s4: 50 },
    { in: 4, mm: 100, s1: 180, s2: 216, s4: 250 },
    { in: 5, mm: 125, s1: 390, s2: 480, s4: 575 },
    { in: 6, mm: 150, s1: 700, s2: 840, s4: 1000 },
    { in: 8, mm: 200, s1: 1600, s2: 1920, s4: 2300 },
    { in: 10, mm: 250, s1: 2900, s2: 3500, s4: 4200 },
    { in: 12, mm: 300, s1: 4600, s2: 5600, s4: 6700 }
  ];
  const IPC_DRAIN_BR_ST = [
    { in: 1.5, mm: 40, br: 3, le3: 4, gt3: 8 },
    { in: 2, mm: 50, br: 6, le3: 10, gt3: 24 },
    { in: 2.5, mm: 65, br: 12, le3: 20, gt3: 42 },
    { in: 3, mm: 75, br: 20, le3: 48, gt3: 72 },
    { in: 4, mm: 100, br: 160, le3: 240, gt3: 500 },
    { in: 5, mm: 125, br: 360, le3: 540, gt3: 1100 },
    { in: 6, mm: 150, br: 620, le3: 960, gt3: 1900 },
    { in: 8, mm: 200, br: 1400, le3: 2200, gt3: 3600 }
  ];
  const ZURN_GREASE = [
    { gpm: 4, model: 'GT2700-04' }, { gpm: 7, model: 'GT2700-07' }, { gpm: 10, model: 'GT2700-10' },
    { gpm: 15, model: 'GT2700-15' }, { gpm: 20, model: 'GT2700-20' }, { gpm: 25, model: 'GT2700-25' },
    { gpm: 35, model: 'GT2700-35' }, { gpm: 50, model: 'GT2700-50' }, { gpm: 75, model: 'GT2700-75' },
    { gpm: 100, model: 'GT2700-100' }
  ];

  function renderDfuFixtures() {
    const occ = document.getElementById('drOcc').value;
    const grid = document.getElementById('drFixGrid');
    grid.innerHTML = DFU_FIX.map(f => {
      const dfu = occ === 'pub' ? f.pub : f.priv;
      const inSys = drSys === 'combined' || drSys === f.sys;
      const sysBadge = f.sys === 'soil' ? 'Soil' : 'Waste';
      return `<div class="fix-row" style="${inSys ? '' : 'opacity:0.42;'}">
        <div><strong>${f.label}</strong><div style="font-size:10.5px;color:var(--text-muted);" class="ltr">${dfu} DFU · ${sysBadge}</div></div>
        <div class="fix-ctrl">
          <button class="fix-btn" data-dchg="${f.id}|-1">−</button>
          <input type="number" class="fix-num-inp ltr" data-dinp="${f.id}" value="${dfuCounts[f.id] || 0}" min="0" max="999">
          <button class="fix-btn" data-dchg="${f.id}|1">+</button>
        </div>
      </div>`;
    }).join('');
    const soilDfu = DFU_FIX.filter(f => f.sys === 'soil').reduce((a, f) => a + (dfuCounts[f.id] || 0) * (occ === 'pub' ? f.pub : f.priv), 0);
    const wasteDfu = DFU_FIX.filter(f => f.sys === 'waste').reduce((a, f) => a + (dfuCounts[f.id] || 0) * (occ === 'pub' ? f.pub : f.priv), 0);
    const totEl = document.getElementById('drSysTotals');
    if (totEl) totEl.textContent = `عمل Soil: ${soilDfu} DFU · صرف خفيف Waste: ${wasteDfu} DFU · إجمالي: ${soilDfu + wasteDfu} DFU`;

    grid.querySelectorAll('[data-dchg]').forEach(b => b.addEventListener('click', () => {
      const [fid, d] = b.dataset.dchg.split('|');
      dfuCounts[fid] = Math.max(0, (dfuCounts[fid] || 0) + Number(d));
      renderDfuFixtures(); calcDrainage(); persistFixtureCounts(); setTimeout(updateCalcStickyBar, 30);
    }));
    grid.querySelectorAll('[data-dinp]').forEach(inp => inp.addEventListener('change', () => {
      dfuCounts[inp.dataset.dinp] = Math.max(0, Math.round(parseFloat(inp.value) || 0));
      renderDfuFixtures(); calcDrainage(); persistFixtureCounts(); setTimeout(updateCalcStickyBar, 30);
    }));
  }
  document.querySelectorAll('[data-drsys]').forEach(b => b.addEventListener('click', () => {
    drSys = b.dataset.drsys;
    document.querySelectorAll('[data-drsys]').forEach(x => x.classList.toggle('active', x.dataset.drsys === drSys));
    renderDfuFixtures(); calcDrainage();
    if (typeof updateCalcStickyBar === 'function') setTimeout(updateCalcStickyBar, 30);
  }));

  document.querySelectorAll('[data-drtab]').forEach(b => b.addEventListener('click', () => {
    drTab = b.dataset.drtab;
    document.querySelectorAll('[data-drtab]').forEach(x => x.classList.toggle('active', x.dataset.drtab === drTab));
    document.getElementById('drPaneDfu').style.display = drTab === 'dfu' ? 'block' : 'none';
    document.getElementById('drPaneSlope').style.display = drTab === 'slope' ? 'block' : 'none';
    document.getElementById('drPaneVent').style.display = drTab === 'vent' ? 'block' : 'none';
    document.getElementById('drPaneSump').style.display = drTab === 'sump' ? 'block' : 'none';
    document.getElementById('drPaneGrease').style.display = drTab === 'grease' ? 'block' : 'none';
    calcDrainage();
    if (typeof updateCalcStickyBar === 'function') setTimeout(updateCalcStickyBar, 30);
  }));
  document.getElementById('grMethod').addEventListener('change', (e) => {
    document.getElementById('grSinkBox').style.display = e.target.value === 'sink' ? 'block' : 'none';
    document.getElementById('grDfuBox').style.display = e.target.value === 'dfu' ? 'block' : 'none';
    calcDrainage();
  });
  document.getElementById('btnResetDfu').addEventListener('click', () => { Object.keys(dfuCounts).forEach(k => dfuCounts[k] = 0); renderDfuFixtures(); calcDrainage(); showToast('تم تصفير عدّاد الصرف 🔄'); });

  function calcDrainage() {
    const wrap = document.getElementById('drOutputWrap');
    if (drTab === 'dfu') {
      const occ = document.getElementById('drOcc').value;
      const slope = document.getElementById('drSlope').value;
      const stCol = document.getElementById('drStories').value;
      const activeFix = DFU_FIX.filter(f => drSys === 'combined' || drSys === f.sys);
      const totalDfu = activeFix.reduce((a, f) => a + (dfuCounts[f.id] || 0) * (occ === 'pub' ? f.pub : f.priv), 0);
      const hasWc = (drSys !== 'waste') && ((dfuCounts.wc || 0) > 0);
      const sysLbl = drSys === 'soil' ? 'خط عمل (Soil)' : (drSys === 'waste' ? 'صرف خفيف (Waste)' : 'مدمج (Soil+Waste)');
      if (totalDfu <= 0) {
        wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أضف أجهزة تابعة لـ ${sysLbl} لحساب مقاس المواسير بالـ DFU.</div>`;
        lastDrainSummary = ''; return;
      }
      const minIn = hasWc ? 4 : 2;
      const br = IPC_DRAIN_BR_ST.find(x => x.in >= minIn && x.br >= totalDfu);
      const stRaw = IPC_DRAIN_BR_ST.find(x => x.in >= minIn && x[stCol] >= totalDfu);
      const bdRaw = IPC_DRAIN_BLDG.find(x => x.in >= minIn && x[slope] >= totalDfu);
      const effMinDown = br ? Math.max(minIn, br.in) : minIn;
      const st = IPC_DRAIN_BR_ST.find(x => x.in >= effMinDown && x[stCol] >= totalDfu);
      const bd = IPC_DRAIN_BLDG.find(x => x.in >= effMinDown && x[slope] >= totalDfu);
      const nonReduce = (br && stRaw && stRaw.in < br.in) || (br && bdRaw && bdRaw.in < br.in);
      const fmt = (x) => x ? `Ø ${x.in}" (${x.in === 4 ? 110 : (x.in === 6 ? 160 : x.mm)}mm)` : 'أكبر من الجدول';
      const ventIn = st ? Math.max(2, Math.ceil((st.in / 2) * 2) / 2) : 2;
      const ventMm = ventIn <= 2 ? 50 : (ventIn <= 3 ? 75 : (ventIn <= 4 ? 110 : Math.round(ventIn * 25.4)));
      const ventMode = stCol === 'le3' ? 'Stack Vent (فوق العمود كافي غالباً)' : 'Vent Stack موازي إلزامي';
      const coDist = (bd && bd.in <= 4) ? 'كل 15م عملي (22.8–30م كود)' : 'كل 30م + قاعدة العمود';
      lastDrainSummary = `صرف صحي ${sysLbl} (${totalDfu} DFU${hasWc ? ' · يشمل WC' : ''}): فرع ${fmt(br)} | عمود ${fmt(st)} | رئيسي ${fmt(bd)} | تهوية Ø${ventIn}" (${ventMm}mm)`;
      setBidiHtml(wrap, `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">مقاسات ${sysLbl} (${totalDfu} DFU · IPC 710.1)</div>
          <div class="calc-main-val" style="font-size:20px;">رئيسي: ${fmt(bd)} · عمود: ${fmt(st)}</div>
          ${nonReduce ? `<div style="font-size:11.5px;color:var(--accent);margin-top:4px;font-weight:800;">⚠️ قاعدة IPC 704.2: تم توحيد قطر العمود/الرئيسي إلى ${fmt(br)} لمنع تصغير القطر في اتجاه الجريان.</div>` : ''}
          ${hasWc ? `<div style="font-size:11.5px;color:var(--primary);margin-top:4px;font-weight:700;">ℹ️ قاعدة السوق المصري والكود: أي خط يخدم قاعدة WC لا يقل عن Ø4" (110mm) حتى لو قاعدة واحدة.</div>` : ''}
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>فرع أفقي (Fixture Branch)</span><strong class="ltr">${fmt(br)}</strong></div>
            <div class="calc-mini"><span>العمود الرأسي (Stack)</span><strong class="ltr">${fmt(st)}</strong></div>
            <div class="calc-mini"><span>الخط الرئيسي (Building Drain)</span><strong class="ltr">${fmt(bd)}</strong></div>
            <div class="calc-mini"><span>عمود التهوية (Vent · IPC 906)</span><strong class="ltr">Ø ${ventIn}" (${ventMm}mm)</strong><div style="font-size:10px;color:var(--text-muted);margin-top:2px;">${ventMode}</div></div>
            <div class="calc-mini"><span>الميل القياسي (IPC 704.1)</span><strong class="ltr">${bd.in <= 2.5 ? '2% (2 cm/m)' : bd.in <= 6 ? '1% (1 cm/m)' : '0.5% (0.5 cm/m)'}</strong></div>
            <div class="calc-mini"><span>طبة التسليك (Cleanout · IPC 708)</span><strong style="font-size:12px;">${coDist}</strong></div>
            <div class="calc-mini" style="grid-column:1/-1;"><span>تحاميل uPVC (IPC 308.5 · تيش وأكمون · بنطة هيلتي) · مسافة 10D</span><strong>${bd.in <= 3 ? '80–100 / 150–200cm · M8 (بنطة 10)' : bd.in <= 4 ? '100–120 / 200–300cm · M10 (بنطة 12)' : '120 / 300cm · M12 (بنطة 15/16)'} · 10D = ${((st ? (st.in === 4 ? 110 : (st.in === 6 ? 160 : st.mm)) : 110) * 10 / 1000).toFixed(2)} m</strong></div>
          </div>
        </div>`);
      return;
    }

    if (drTab === 'slope') {
      const loc = document.getElementById('slLoc').value;
      const dir = document.getElementById('slDir').value;
      const diaMm = parseFloat(document.getElementById('slDia').value) || 110;
      const diaCm = diaMm / 10;
      const slopePct = parseFloat(document.getElementById('slSlope').value);
      const lenM = parseFloat(document.getElementById('slLen').value);
      const refElev = parseFloat(document.getElementById('slElev').value);
      const pt = document.getElementById('slPt').value;
      const datum = document.getElementById('slDatum').value;
      const finishCm = parseFloat(document.getElementById('slFinish').value) || 0;
      const ceilCm = parseFloat(document.getElementById('slCeil').value) || 40;

      if (isNaN(slopePct) || slopePct <= 0 || isNaN(lenM) || lenM <= 0 || isNaN(refElev)) {
        wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل الطول والميل ومنسوب المرجع لحساب المنسوب والـ Invert Level.</div>`;
        lastDrainSummary = ''; return;
      }

      const dropCm = lenM * slopePct; // since 1% = 1 cm per meter!
      // Convert measured point to IL (Bottom/Invert)
      const toIl = (val) => pt === 'il' ? val : (pt === 'cl' ? val - diaCm / 2 : val - diaCm);

      let startIl, endIl, statusHtml = '';
      if (loc === 'onslab') {
        // Positive = above datum (FFL or SSL), drops downward along flow
        const refIl = toIl(refElev);
        if (dir === 'fwd') { startIl = refIl; endIl = refIl - dropCm; }
        else { endIl = refIl; startIl = refIl + dropCm; }
        const endIlSsl = datum === 'ffl' ? (endIl + finishCm) : endIl;
        const endIlFfl = datum === 'ffl' ? endIl : (endIl - finishCm);
        const startIlSsl = datum === 'ffl' ? (startIl + finishCm) : startIl;
        const startIlFfl = datum === 'ffl' ? startIl : (startIl - finishCm);

        if (endIlSsl < 0) {
          const reqFill = Math.ceil(Math.abs(endIlSsl) + finishCm);
          statusHtml = `<div class="warn-box" style="margin-top:8px;">🔴 <strong>تنبيه تكسير بلاطة:</strong> قاع الماسورة في النهاية نزل <bdi dir="ltr">${Math.abs(endIlSsl).toFixed(1)} cm</bdi> تحت الخرسانة (SSL) — تحتاج رفع تشطيب/ردم إجمالي ≈ <bdi dir="ltr">${reqFill} cm</bdi> أو تقصير المسار.</div>`;
        } else if (endIlFfl < 0) {
          statusHtml = `<div class="layer-box" style="margin-top:8px;font-size:12px;border:1px solid var(--accent);background:var(--accent-soft);">🟡 <strong>تحت وش السيراميك بـ <bdi dir="ltr">${Math.abs(endIlFfl).toFixed(1)} cm</bdi> (لكن فوق الخرسانة بـ <bdi dir="ltr">+${endIlSsl.toFixed(1)} cm</bdi>):</strong> آمن بدون تكسير خرسانة طالما سمك التشطيب <bdi dir="ltr">${finishCm} cm</bdi>.</div>`;
        } else {
          statusHtml = `<div class="layer-box" style="margin-top:8px;font-size:12px;border:1px solid rgba(21,128,61,0.3);background:var(--success-soft);">🟢 <strong>آمن تماماً فوق التشطيب والخرسانة:</strong> قاع النهاية <bdi dir="ltr">+${endIlFfl.toFixed(1)} cm</bdi> فوق FFL (<bdi dir="ltr">+${endIlSsl.toFixed(1)} cm</bdi> فوق الخرسانة SSL).</div>`;
        }

        const startCl = startIl + diaCm / 2, endCl = endIl + diaCm / 2;
        const startTop = startIl + diaCm, endTop = endIl + diaCm;
        const lowSlopeWarn = slopePct < 1.0 ? `<div class="layer-box" style="margin-top:6px;font-size:11.5px;border:1px solid var(--accent);background:var(--accent-soft);">⚠️ <strong>ميل أقل من 1% (<bdi dir="ltr">${slopePct}%</bdi>):</strong> يُلزم الاستلام بميزان قامة (Level) وتثبيت جيد لمنع الترخيم.</div>` : '';

        // Live SVG Side Profile (On-Slab — Theme-Aware, Zero Clipping, Dual FFL & SSL Lines)
        const pipeBad = endIlSsl < 0;
        const pipeWarn = !pipeBad && endIlFfl < 0;
        const pCol = pipeBad ? '#dc2626' : (pipeWarn ? '#d97706' : '#0f766e');
        const pFill = pipeBad ? '#fee2e2' : (pipeWarn ? '#fef3c7' : '#ccfbf1');
        const svgY0 = 46;
        const svgY1 = pipeBad ? 106 : (pipeWarn ? 90 : Math.min(76, 46 + Math.min(28, dropCm * 1.4)));
        const svgHtml = `<div class="svg-wrap" style="margin-bottom:8px;padding:8px;"><svg viewBox="0 0 360 128" style="direction:ltr;width:100%;max-width:440px;height:auto;display:block;margin:auto;font-family:system-ui,sans-serif;">
          <text x="180" y="16" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text)">Ø${diaMm}mm · L=${lenM}m · S=${slopePct}% (ΔH = ${dropCm.toFixed(1)} cm)</text>
          <line x1="18" y1="84" x2="342" y2="84" stroke="var(--text-muted)" stroke-width="1.5" stroke-dasharray="5,3"/>
          <text x="20" y="79" text-anchor="start" font-size="9" fill="var(--text-muted)">FFL (التشطيب)</text>
          <rect x="18" y="100" width="324" height="8" rx="2" fill="rgba(148,163,184,0.35)"/>
          <line x1="18" y1="100" x2="342" y2="100" stroke="var(--text-muted)" stroke-width="1.5"/>
          <text x="340" y="120" text-anchor="end" font-size="9" fill="var(--text-muted)">SSL الخرسانة (−${finishCm}cm)</text>
          <line x1="36" y1="${svgY0}" x2="324" y2="${svgY1}" stroke="${pCol}" stroke-width="10" stroke-linecap="round"/>
          <line x1="36" y1="${svgY0}" x2="324" y2="${svgY1}" stroke="${pFill}" stroke-width="5" stroke-linecap="round"/>
          <circle cx="36" cy="${svgY0}" r="3.5" fill="#0f766e"/><circle cx="324" cy="${svgY1}" r="3.5" fill="${pCol}"/>
          <text x="20" y="34" text-anchor="start" font-size="10" font-weight="700" fill="var(--primary)">بداية IL: ${startIl >= 0 ? '+' : ''}${startIl.toFixed(1)}cm</text>
          <text x="340" y="${Math.min(72, svgY1 - 12)}" text-anchor="end" font-size="10" font-weight="700" fill="${pCol}">نهاية IL: ${endIl >= 0 ? '+' : ''}${endIl.toFixed(1)}cm</text>
        </svg></div>`;

        const fmtCm = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} cm (${(v/100).toFixed(3)} m)`;
        lastDrainSummary = `ميول صرف (فوق البلاطة · ${datum.toUpperCase()} · Ø${diaMm}mm): L=${lenM}m @ ${slopePct}% | هبوط ΔH=${dropCm.toFixed(1)}cm | بداية IL=${startIl.toFixed(1)}cm ← نهاية IL=${endIl.toFixed(1)}cm (فوق الخرسانة ${endIlSsl.toFixed(1)}cm)`;
        setBidiHtml(wrap, `
          <div class="calc-result">
            ${svgHtml}
            <div style="font-size:12px;color:var(--primary);font-weight:800;">نتيجة الميل والمناسيب (${dir === 'fwd' ? 'أمامي' : 'عكسي'} · مرجع ${datum.toUpperCase()})</div>
            <div class="calc-main-val">ΔH = ${dropCm.toFixed(1)} cm <span style="font-size:14px;font-weight:700;">| ${dir === 'fwd' ? 'نهاية IL' : 'بداية IL'}: ${dir === 'fwd' ? (endIl >= 0 ? '+' : '') + endIl.toFixed(1) : (startIl >= 0 ? '+' : '') + startIl.toFixed(1)} cm</span></div>
            ${statusHtml}${lowSlopeWarn}
            <div class="calc-sub-grid">
              <div class="calc-mini"><span>البداية (IL / CL / TOP)</span><strong class="ltr" style="font-size:11.5px;">${startIl.toFixed(1)} / ${startCl.toFixed(1)} / ${startTop.toFixed(1)} cm</strong></div>
              <div class="calc-mini"><span>النهاية (IL / CL / TOP)</span><strong class="ltr" style="font-size:11.5px;">${endIl.toFixed(1)} / ${endCl.toFixed(1)} / ${endTop.toFixed(1)} cm</strong></div>
              <div class="calc-mini"><span>النهاية بالنسبة لـ FFL</span><strong class="ltr">${fmtCm(endIlFfl)}</strong></div>
              <div class="calc-mini"><span>النهاية فوق الخرسانة SSL</span><strong class="ltr">${fmtCm(endIlSsl)}</strong></div>
            </div>
          </div>`);
      } else {
        // Under-Slab: refElev is distance DOWN from structural slab soffit (positive cm downwards)
        // BOP (Bottom of Pipe) = TOP + diaCm; if user enters TOP -> BOP = ref + diaCm; CL -> ref + diaCm/2; IL/BOP -> ref
        const toBopDown = (val) => pt === 'il' ? val : (pt === 'cl' ? val + diaCm / 2 : val + diaCm);
        const refBop = toBopDown(refElev);
        let startBop, endBop;
        if (dir === 'fwd') { startBop = refBop; endBop = refBop + dropCm; }
        else { endBop = refBop; startBop = refBop - dropCm; }
        const startTop = startBop - diaCm, endTop = endBop - diaCm;
        const startCl = startBop - diaCm / 2, endCl = endBop - diaCm / 2;
        const clearance = ceilCm - endBop;

        if (startTop < 0) {
          statusHtml = `<div class="warn-box" style="margin-top:8px;">🔴 <strong>خطأ منسوب:</strong> أعلى الماسورة عند البداية داخل جوه البلاطة الخرسانية (<bdi dir="ltr">${startTop.toFixed(1)} cm</bdi>) — زوّد سقوط البداية!</div>`;
        } else if (clearance < 0) {
          statusHtml = `<div class="warn-box" style="margin-top:8px;">🔴 <strong>تعارض مع السقف المعلق (Clash):</strong> أسفل الماسورة (BOP = <bdi dir="ltr">${endBop.toFixed(1)} cm</bdi>) نزل تحت الجبس بـ <bdi dir="ltr">${Math.abs(clearance).toFixed(1)} cm</bdi>!</div>`;
        } else if (clearance < 5) {
          statusHtml = `<div class="layer-box" style="margin-top:8px;font-size:12px;border:1px solid var(--accent);background:var(--accent-soft);">🟡 <strong>خلوص ضيق جداً فوق الجبس (<bdi dir="ltr">${clearance.toFixed(1)} cm</bdi> فقط):</strong> راجع سماكة الشاسيه الصاج بتاع الجبس.</div>`;
        } else {
          statusHtml = `<div class="layer-box" style="margin-top:8px;font-size:12px;border:1px solid rgba(21,128,61,0.3);background:var(--success-soft);">🟢 <strong>آمن داخل السقف المعلق:</strong> فاضل خلوص <bdi dir="ltr">${clearance.toFixed(1)} cm</bdi> فوق الجبس (أقصى سقوط BOP = <bdi dir="ltr">${endBop.toFixed(1)} cm</bdi>).</div>`;
        }
        const lowSlopeWarn = slopePct < 1.0 ? `<div class="layer-box" style="margin-top:6px;font-size:11.5px;border:1px solid var(--accent);background:var(--accent-soft);">⚠️ <strong>ميل أقل من 1% (<bdi dir="ltr">${slopePct}%</bdi>):</strong> يُلزم الاستلام بميزان قامة (Level) وتثبيت جيد لمنع الترخيم.</div>` : '';

        const clash = clearance < 0;
        const pCol = clash ? '#dc2626' : (clearance < 5 ? '#d97706' : '#0f766e');
        const pFill = clash ? '#fee2e2' : (clearance < 5 ? '#fef3c7' : '#ccfbf1');
        const svgY0 = 42, svgY1 = clash ? 100 : Math.min(82, 42 + Math.min(38, dropCm * 1.4));
        const svgHtml = `<div class="svg-wrap" style="margin-bottom:8px;padding:8px;"><svg viewBox="0 0 360 130" style="direction:ltr;width:100%;max-width:440px;height:auto;display:block;margin:auto;font-family:system-ui,sans-serif;">
          <rect x="18" y="4" width="324" height="10" rx="2" fill="rgba(148,163,184,0.35)"/>
          <line x1="18" y1="14" x2="342" y2="14" stroke="var(--text-muted)" stroke-width="1.5"/>
          <text x="340" y="12" text-anchor="end" font-size="8.5" fill="var(--text-muted)">بطنية السقف الخرساني (0.0)</text>
          <text x="180" y="29" text-anchor="middle" font-size="10" font-weight="700" fill="var(--text)">Ø${diaMm}mm · L=${lenM}m · S=${slopePct}% (ΔH = ${dropCm.toFixed(1)} cm)</text>
          <line x1="18" y1="92" x2="342" y2="92" stroke="${pCol}" stroke-width="2" stroke-dasharray="5,3"/>
          <text x="20" y="110" text-anchor="start" font-size="9.5" font-weight="700" fill="${pCol}">حد السقف المعلق (${ceilCm} cm)</text>
          <line x1="36" y1="${svgY0}" x2="324" y2="${svgY1}" stroke="${pCol}" stroke-width="10" stroke-linecap="round"/>
          <line x1="36" y1="${svgY0}" x2="324" y2="${svgY1}" stroke="${pFill}" stroke-width="5" stroke-linecap="round"/>
          <text x="20" y="${svgY0 + 20}" text-anchor="start" font-size="9.5" font-weight="700" fill="var(--text)">بداية BOP: -${startBop.toFixed(1)}cm</text>
          <text x="340" y="122" text-anchor="end" font-size="9.5" font-weight="700" fill="${pCol}">نهاية BOP: -${endBop.toFixed(1)}cm</text>
        </svg></div>`;

        lastDrainSummary = `ميول صرف (تحت السقف المعلق · Ø${diaMm}mm): L=${lenM}m @ ${slopePct}% | هبوط ΔH=${dropCm.toFixed(1)}cm | سقوط بداية BOP=-${startBop.toFixed(1)}cm ← نهاية BOP=-${endBop.toFixed(1)}cm (خلوص جبس ${clearance.toFixed(1)}cm)`;
        setBidiHtml(wrap, `
          <div class="calc-result" style="${clash ? 'border-color:var(--danger);background:var(--danger-soft);' : ''}">
            ${svgHtml}
            <div style="font-size:12px;color:${clash ? 'var(--danger)' : 'var(--primary)'};font-weight:800;">نتيجة السقوط تحت السقف المعلق (${dir === 'fwd' ? 'أمامي' : 'عكسي'})</div>
            <div class="calc-main-val" style="${clash ? 'color:var(--danger);' : ''}">ΔH = ${dropCm.toFixed(1)} cm <span style="font-size:14px;font-weight:700;">| ${dir === 'fwd' ? 'سقوط النهاية BOP' : 'سقوط البداية BOP'}: -${dir === 'fwd' ? endBop.toFixed(1) : startBop.toFixed(1)} cm</span></div>
            ${statusHtml}${lowSlopeWarn}
            <div class="calc-sub-grid">
              <div class="calc-mini"><span>البداية (TOP / CL / BOP)</span><strong class="ltr" style="font-size:11.5px;">-${startTop.toFixed(1)} / -${startCl.toFixed(1)} / -${startBop.toFixed(1)} cm</strong></div>
              <div class="calc-mini"><span>النهاية (TOP / CL / BOP)</span><strong class="ltr" style="font-size:11.5px;">-${endTop.toFixed(1)} / -${endCl.toFixed(1)} / -${endBop.toFixed(1)} cm</strong></div>
              <div class="calc-mini"><span>الخلوص المتبقي فوق الجبس</span><strong class="ltr" style="color:${clash ? 'var(--danger)' : 'var(--primary)'};">${clearance.toFixed(1)} cm</strong></div>
              <div class="calc-mini"><span>الميل والهبوط الكلي</span><strong class="ltr">${slopePct}% · ${dropCm.toFixed(1)} cm (${(dropCm/100).toFixed(3)} m)</strong></div>
            </div>
          </div>`);
      }
      return;
    }


    if (drTab === 'vent') {
      const mode = document.getElementById('vntMode').value;
      const market = document.getElementById('vntMarket').value;
      const drainDia = Number(document.getElementById('vntDrainDia').value) || 110;
      const lenM = Math.max(0.5, parseFloat(document.getElementById('vntLen').value) || 10);
      const lenFt = lenM / 0.3048;
      const minFloorMm = market === 'eg50' ? 50 : 32;
      const NOM = [32, 40, 50, 63, 75, 110, 160, 200];
      const INCH_LBL = { 32:'1¼"', 40:'1½"', 50:'2"', 63:'2½"', 75:'3"', 110:'4"', 160:'6"', 200:'8"' };
      const HANGER_SP = { 32:'50 سم', 40:'50 سم', 50:'50–80 سم', 63:'70–80 سم', 75:'80–100 سم', 110:'100–120 سم', 160:'120–160 سم', 200:'150–200 سم' };
      const nextNom = (mm) => {
        const idx = NOM.indexOf(mm);
        if (idx === -1) return NOM.find(x => x > mm) || 200;
        // In Egypt market, jump 50 -> 75 (63mm uPVC/PP is rare in drainage)
        if (market === 'eg50' && mm === 50) return 75;
        return NOM[Math.min(NOM.length - 1, idx + 1)];
      };
      const pickNom = (minMm) => {
        const list = market === 'eg50' ? [50, 75, 110, 160, 200] : NOM;
        return list.find(x => x >= Math.max(minMm, minFloorMm)) || 200;
      };
      const halfDrainBase = (d) => {
        // IPC half-diameter rule mapped to standard nominal sizes
        const map = { 50: 32, 75: 40, 110: 50, 160: 75, 200: 110 };
        return pickNom(map[d] || Math.ceil(d / 2));
      };

      // Trap Arm quick check (IPC Table 909.1 + 909.3 2D min)
      const armDia = Number(document.getElementById('vntArmDia').value) || 50;
      const armDist = parseFloat(document.getElementById('vntArmDist').value) || 0;
      const ARM_MAX = { 32: 1.52, 40: 1.83, 50: 2.44, 75: 3.66, 110: 4.88 };
      const armMaxM = ARM_MAX[armDia] || 2.44;
      const armMinM = +(2 * armDia / 1000).toFixed(2);
      let armBadge = '';
      if (armDist < armMinM) {
        armBadge = `<span style="color:var(--danger);font-weight:800;">⛔ قريب جدًا (أقل من 2D = ${armMinM}m · Crown Venting ممنوع — IPC 909.3)</span>`;
      } else if (armDist <= armMaxM) {
        armBadge = `<span style="color:var(--primary);font-weight:800;">✅ آمن (${armDist.toFixed(2)}m ≤ ${armMaxM}m · IPC Table 909.1)</span>`;
      } else {
        armBadge = `<span style="color:var(--danger);font-weight:800;">⚠️ تعدّى الحد (${armDist.toFixed(2)}m > ${armMaxM}m) — يلزم تهوية أقرب أو تكبير ذراع الصرف</span>`;
      }

      let mainDia = 50, mainTitle = '', subRows = [], notes = [], badgeColor = 'var(--primary)', svgHtml = '';

      if (mode === 'branch' || mode === 'circuit') {
        const baseDia = halfDrainBase(drainDia);
        const upsized = lenM > 12.192;
        mainDia = upsized ? nextNom(baseDia) : baseDia;

        if (mode === 'branch') {
          mainTitle = `قطر التهوية المطلوب: Ø ${mainDia} mm (${INCH_LBL[mainDia]})`;
          subRows.push(['القطر الأساسي (½ الصرف)', `Ø ${baseDia} mm (${INCH_LBL[baseDia]})`]);
          subRows.push(['قاعدة الطول > 12.2 م (IPC 906.2)', upsized ? `⚠️ عدّى 12.2م ← اتكبّر نمرة لكامل الخط` : `✅ ضمن 12.2م (لا يلزم تكبير)`]);
          subRows.push(['الارتفاع فوق الفيضان (IPC 905.4)', '≥ 15 سم (6") فوق أعلى حافة جهاز']);
          subRows.push(['التحميل والميل (IPC 905.2)', `أفيزان كل ${HANGER_SP[mainDia]} · ميل 0.5–1% لفوق`]);
          notes.push('الربط على الخط الأفقي يكون فوق المنتصف (Above Centerline — IPC 905.3).');
          notes.push('مسموح بـ AAV (ASSE 1051) هنا في الأماكن الضيقة بشرط وجود عمود تهوية رئيسي واحد مفتوح للهواء الخارجي في المبنى.');
        } else {
          const fixN = Math.max(2, parseInt(document.getElementById('vntCirFix').value, 10) || 8);
          const wcN = Math.max(0, parseInt(document.getElementById('vntCirWc').value, 10) || 0);
          const hasUpper = document.getElementById('vntCirUpper').value === 'yes';
          const circuitsNeeded = Math.ceil(fixN / 8);
          const needRelief = wcN >= 4 && hasUpper;
          mainTitle = `Circuit Vent: Ø ${mainDia} mm (${INCH_LBL[mainDia]})` + (circuitsNeeded > 1 ? ` × ${circuitsNeeded} دوائر` : '');
          subRows.push(['عدد دوائر التهوية المطلوبة (≤ 8 أجهزة/دائرة)', `${circuitsNeeded} دائرة (${fixN} جهاز إجمالي — IPC 914.1)`]);
          subRows.push(['مكان ربط الـ Circuit Vent (IPC 914.2)', 'بين أبعد جهازين في أول الخط (Upstream)']);
          subRows.push(['الـ Relief Vent (IPC 914.4)', needRelief ? `⚠️ إلزامي (Ø ${mainDia} mm · ≥ 4 WCs + أدوار أعلى)` : '✅ غير مطلوب (لا يوجد أدوار أعلى أو أقل من 4 WCs)']);
          subRows.push(['قاعدة الطول > 12.2 م (IPC 906.2)', upsized ? `⚠️ طول ${lenM}م > 12.2م ← اتكبّر إلى Ø ${mainDia} mm` : `✅ طول ${lenM}م ≤ 12.2م`]);
          notes.push('خط الـ Circuit Vent ممنوع يستقبل أي صرف مياه (Dry Vent فقط)، ويرتفع ≥ 15 سم فوق أعلى حافة فيضان قبل المشي أفقي.');
          notes.push(`التحميل والميل: أفيزان عادية كل ${HANGER_SP[mainDia]} بميل 0.5–1% لفوق في اتجاه العمود (بدون قطاعات حديد ثقيلة).`);
        }

        svgHtml = `<svg viewBox="0 0 640 205" style="direction:ltr;width:100%;height:auto;" xmlns="http://www.w3.org/2000/svg">
          <rect x="0" y="0" width="640" height="205" rx="10" fill="var(--surface-2)"/>
          <!-- Flood level rim dashed line -->
          <line x1="24" y1="78" x2="616" y2="78" stroke="var(--danger)" stroke-width="1.3" stroke-dasharray="5,4"/>
          <text x="610" y="71" text-anchor="end" font-size="10.5" font-weight="800" fill="var(--danger)">Flood Level Rim (أعلى حافة فيضان)</text>
          <!-- Vent Header sloping UP towards stack -->
          <line x1="145" y1="42" x2="545" y2="30" stroke="var(--primary)" stroke-width="4" stroke-linecap="round"/>
          <text x="345" y="23" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">Dry Vent Ø${mainDia}mm (ميل 0.5–1% لفوق ↗ · L=${lenM}m)</text>
          <!-- +15 cm clearance callout -->
          <line x1="168" y1="42" x2="168" y2="78" stroke="var(--accent)" stroke-width="1.5"/>
          <text x="176" y="64" text-anchor="start" font-size="10.5" font-weight="800" fill="var(--accent)">≥ 15 سم (6")</text>
          <!-- Vertical vent riser from above centerline -->
          <line x1="145" y1="42" x2="145" y2="144" stroke="var(--primary)" stroke-width="4"/>
          <!-- Main Vent/Drain Stack on right -->
          <line x1="545" y1="16" x2="545" y2="188" stroke="var(--text)" stroke-width="6"/>
          <text x="556" y="108" text-anchor="start" font-size="10.5" font-weight="800" fill="var(--text)">Stack</text>
          <!-- Horizontal Drain Pipe sloping DOWN -->
          <line x1="65" y1="144" x2="545" y2="162" stroke="var(--text)" stroke-width="6" stroke-linecap="round"/>
          <text x="330" y="182" text-anchor="middle" font-size="11" font-weight="800" fill="var(--text)">خط الصرف الأفقي Ø${drainDia}mm (الربط Above Centerline)</text>
          <!-- Fixture markers -->
          <circle cx="95" cy="145" r="7" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/>
          <text x="95" y="128" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">${mode === 'circuit' ? 'أبعد #1' : 'الجهاز'}</text>
          ${mode === 'circuit' ? `<circle cx="195" cy="149" r="7" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/><text x="195" y="132" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">#2</text><circle cx="295" cy="153" r="7" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/><text x="295" y="136" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">#3..8</text><text x="145" y="196" text-anchor="middle" font-size="10" font-weight="800" fill="var(--primary)">الربط بين أبعد جهازين (IPC 914.2)</text>` : ''}
        </svg>`;
      } else if (mode === 'wet') {
        const dfu = Math.max(1, parseInt(document.getElementById('vntWetDfu').value, 10) || 6);
        const grp = parseInt(document.getElementById('vntWetGrp').value, 10) || 1;
        const validWet = dfu <= 12 && grp <= 2;
        const wetMmRaw = dfu <= 1 ? 40 : dfu <= 4 ? 50 : dfu <= 6 ? 63 : dfu <= 12 ? 75 : 110;
        const wetMm = market === 'eg50' ? (wetMmRaw <= 50 ? 50 : wetMmRaw <= 75 ? 75 : 110) : wetMmRaw;
        const dryBase = halfDrainBase(drainDia);
        const dryMm = lenM > 12.192 ? nextNom(dryBase) : dryBase;
        mainDia = wetMm;
        badgeColor = validWet ? 'var(--primary)' : 'var(--danger)';
        mainTitle = validWet
          ? `Wet Vent: Ø ${wetMm} mm (${INCH_LBL[wetMm]}) · Dry Vent: Ø ${dryMm} mm`
          : `⛔ خارج حدود Wet Vent (${dfu} DFU / ${grp} مجموعات)`;
        subRows.push(['قطر الجزء الرطب (IPC Table 912.3)', validWet ? `Ø ${wetMm} mm (${INCH_LBL[wetMm]}) لـ ${dfu} DFU` : 'تجاوز الحد الأقصى (12 DFU أو مجموعتين)']);
        subRows.push(['قطر الـ Dry Vent فوقه (IPC 912.3 & 906.2)', `Ø ${dryMm} mm (${INCH_LBL[dryMm]}) لطول ${lenM}م`]);
        subRows.push(['الشرط المعماري (IPC 912.1)', grp <= 2 ? '✅ ضمن مجموعتين حمام في نفس الدور' : '⛔ ممنوع: أكثر من مجموعتين أو أدوار مختلفة']);
        subRows.push(['توصيل الأجهزة', 'كل جهاز يتربط بشكل مستقل على الـ Wet Vent + قطع صرف (Table 706.3)']);
        notes.push(validWet
          ? 'في التهوية الرطبة، خط صرف الحوض المكبّر يشتغل صرف للحوض + تهوية لباقي الحمام (قاعدة/بانيو/بيبة).'
          : 'الحل: قسّم الحمامات لفرعين منفصلين أو استخدم Circuit Vent / Individual Vent بدلاً من Wet Vent.');
        svgHtml = `<svg viewBox="0 0 640 190" style="direction:ltr;width:100%;height:auto;" xmlns="http://www.w3.org/2000/svg">
          <rect x="0" y="0" width="640" height="190" rx="10" fill="var(--surface-2)"/>
          <line x1="120" y1="22" x2="120" y2="95" stroke="var(--primary)" stroke-width="4"/>
          <text x="132" y="45" text-anchor="start" font-size="11" font-weight="800" fill="var(--primary)">Dry Vent Ø${dryMm}mm (فوق الحوض)</text>
          <rect x="46" y="75" width="52" height="24" rx="6" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/>
          <text x="72" y="91" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">حوض</text>
          <line x1="98" y1="95" x2="120" y2="95" stroke="var(--text)" stroke-width="3.5"/>
          <line x1="120" y1="95" x2="120" y2="148" stroke="var(--accent)" stroke-width="6"/>
          <line x1="120" y1="148" x2="540" y2="156" stroke="var(--accent)" stroke-width="6" stroke-linecap="round"/>
          <text x="330" y="136" text-anchor="middle" font-size="11" font-weight="800" fill="var(--accent)">منطقة الـ Wet Vent (Ø${wetMm}mm · مياه + هواء معاً · ≤ 12 DFU)</text>
          <circle cx="290" cy="151" r="7" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/>
          <text x="290" y="175" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">بيبة / دش</text>
          <circle cx="430" cy="154" r="7" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/>
          <text x="430" y="175" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)">قاعدة WC</text>
          <line x1="540" y1="22" x2="540" y2="178" stroke="var(--text)" stroke-width="6"/>
          <text x="552" y="102" text-anchor="start" font-size="10.5" font-weight="800" fill="var(--text)">Stack</text>
        </svg>`;
      } else if (mode === 'stack') {
        const dfu = Math.max(1, parseInt(document.getElementById('vntStackDfu').value, 10) || 120);
        const floors = Math.max(1, parseInt(document.getElementById('vntStackFloors').value, 10) || 6);
        // Official IPC 2021 Table 906.1 (Stack mm -> rows of [maxDfu, { ventMm: maxLenFt }])
        const T906_1 = {
          50:  [[12, {32:30, 40:75, 50:200}], [20, {32:26, 40:50, 50:150}]],
          75:  [[10, {40:42, 50:150, 63:360, 75:1040}], [21, {40:32, 50:110, 63:270, 75:810}], [53, {40:27, 50:94, 63:230, 75:680}], [102, {40:25, 50:86, 63:210, 75:620}]],
          110: [[43, {50:35, 63:85, 75:250, 110:980}], [140, {50:27, 63:65, 75:200, 110:750}], [320, {50:23, 63:55, 75:170, 110:640}], [540, {50:21, 63:50, 75:150, 110:580}]],
          160: [[500, {75:33, 110:130, 160:1000}], [1100, {75:26, 110:100, 160:780}], [2000, {75:22, 110:84, 160:660}], [2900, {75:20, 110:77, 160:600}]],
          200: [[1800, {110:31, 160:240, 200:940}], [3400, {110:24, 160:190, 200:729}], [5600, {110:20, 160:160, 200:610}], [7600, {110:18, 160:140, 200:560}]]
        };
        const rows = T906_1[drainDia] || T906_1[110];
        const row = rows.find(r => dfu <= r[0]) || rows[rows.length - 1];
        const minHalf = halfDrainBase(drainDia);
        const candidates = Object.keys(row[1]).map(Number).sort((a,b) => a - b);
        let picked = null, maxAllowedM = 0;
        for (const vMm of candidates) {
          if (vMm < minHalf) continue;
          if (market === 'eg50' && vMm === 63) continue;
          if (lenFt <= row[1][vMm]) { picked = vMm; maxAllowedM = +(row[1][vMm] * 0.3048).toFixed(1); break; }
        }
        if (!picked) {
          picked = drainDia;
          maxAllowedM = +(row[1][candidates[candidates.length - 1]] * 0.3048).toFixed(1);
        }
        mainDia = picked;
        const needVentStack = floors >= 5;
        const needRelief10 = floors > 10;
        const tenD = +(10 * drainDia / 1000).toFixed(2);
        mainTitle = `عمود التهوية (IPC 906.1): Ø ${mainDia} mm (${INCH_LBL[mainDia]})`;
        subRows.push(['إلزامية Vent Stack مستقل (IPC 904.2)', needVentStack ? `⚠️ إلزامي (${floors} أدوار ≥ 5 أدوار)` : `✅ يكفي Stack Vent (${floors} أدوار — أقل من 5)`]);
        subRows.push(['أقصى طول مسموح للقطر المختار', `حتى ${maxAllowedM} م (طولك ${lenM} م · ${dfu} DFU)`]);
        subRows.push(['ربط القاعدة (IPC 904.4)', `تحت أوطى فرع أفقي أو داخل 10D (≤ ${tenD}م من القاعدة)`]);
        subRows.push(['Relief Vent للمباني العالية (IPC 908)', needRelief10 ? `⚠️ مطلوب Relief Vent كل 10 أدوار بقطر Ø ${mainDia} mm` : '✅ غير مطلوب (≤ 10 أدوار)']);
        notes.push('انتبه للفرق عند قاعدة العمود: فرع الصرف الأفقي يتربط بعد 10D (IPC 704.3)، بينما قاعدة عمود التهوية تتربط داخل 10D (IPC 904.4) لتنفيس الضغط الموجب.');
        notes.push('نهاية السطح (IPC 903.5): تبعد أفقياً ≥ 3 م عن أي شباك أو باب أو سحب تكييف، أو تعلى فوقه بـ ≥ 90 سم.');
        svgHtml = `<svg viewBox="0 0 640 200" style="direction:ltr;width:100%;height:auto;" xmlns="http://www.w3.org/2000/svg">
          <rect x="0" y="0" width="640" height="200" rx="10" fill="var(--surface-2)"/>
          <line x1="20" y1="36" x2="620" y2="36" stroke="var(--text-muted)" stroke-width="1.5" stroke-dasharray="4,4"/>
          <text x="612" y="28" text-anchor="end" font-size="10.5" font-weight="800" fill="var(--text-muted)">السطح (≥ 3m عن أي شباك / Fresh Air)</text>
          <!-- Drainage Stack -->
          <line x1="220" y1="20" x2="220" y2="152" stroke="var(--text)" stroke-width="7"/>
          <path d="M220 152 Q220 166 236 166 L590 166" fill="none" stroke="var(--text)" stroke-width="7" stroke-linecap="round"/>
          <text x="208" y="96" text-anchor="end" font-size="11" font-weight="800" fill="var(--text)">Drain Stack Ø${drainDia}</text>
          <!-- Vent Stack -->
          <line x1="330" y1="20" x2="330" y2="166" stroke="var(--primary)" stroke-width="4.5"/>
          <text x="342" y="96" text-anchor="start" font-size="11" font-weight="800" fill="var(--primary)">Vent Stack Ø${mainDia}</text>
          <!-- 10D zone bracket -->
          <line x1="220" y1="184" x2="365" y2="184" stroke="var(--accent)" stroke-width="1.6"/>
          <text x="292" y="196" text-anchor="middle" font-size="10" font-weight="800" fill="var(--accent)">ربط التهوية داخل ≤ 10D (${tenD}m)</text>
          <!-- Downstream horizontal branch after 10D -->
          <line x1="470" y1="125" x2="470" y2="166" stroke="var(--danger)" stroke-width="4"/>
          <text x="470" y="116" text-anchor="middle" font-size="10" font-weight="800" fill="var(--danger)">فرع صرف بعد 10D</text>
        </svg>`;
      } else {
        // Sump Vent — IPC Table 906.5.1
        const gpm = Math.max(10, parseFloat(document.getElementById('vntSumpGpm').value) || 80);
        const fitMult = parseFloat(document.getElementById('vntSumpFit').value) || 1.5;
        const eqLenM = +(lenM * fitMult).toFixed(1);
        const eqLenFt = eqLenM / 0.3048;
        // [maxGpm, { ventMm: maxEqLenFt (9999 = No limit) }]
        const T906_5 = [
          [20,  {32:9999, 40:9999, 50:9999, 75:9999, 110:9999}],
          [40,  {32:72,   40:160,  50:9999, 75:9999, 110:9999}],
          [60,  {32:31,   40:75,   50:270,  75:9999, 110:9999}],
          [80,  {32:16,   40:41,   50:150,  75:9999, 110:9999}],
          [100, {32:10,   40:25,   50:97,   75:9999, 110:9999}],
          [150, {40:10,   50:44,   75:370,  110:9999}],
          [200, {50:20,   75:210,  110:9999}],
          [250, {50:10,   75:132,  110:9999}],
          [300, {75:10,   110:380}],
          [400, {110:210, 160:9999}]
        ];
        const row = T906_5.find(r => gpm <= r[0]) || T906_5[T906_5.length - 1];
        const cands = Object.keys(row[1]).map(Number).sort((a,b) => a - b);
        let picked = 110, maxAllowedFt = 9999;
        for (const vMm of cands) {
          if (vMm < minFloorMm) continue;
          if (eqLenFt <= row[1][vMm]) { picked = vMm; maxAllowedFt = row[1][vMm]; break; }
        }
        mainDia = picked;
        const maxTxt = maxAllowedFt >= 9999 ? 'مفتوح (> 150 م)' : `حتى ${(maxAllowedFt * 0.3048).toFixed(1)} م مكافئ`;
        mainTitle = `تهوية البيارة (IPC 906.5.1): Ø ${mainDia} mm (${INCH_LBL[mainDia]})`;
        subRows.push(['تصرف الطلمبة المحسوب', `${gpm} GPM (${(gpm * 0.0631).toFixed(2)} L/s)`]);
        subRows.push(['الطول المكافئ (شامل فواقد القطع)', `${eqLenM} م (${lenM} م × ${fitMult})`]);
        subRows.push(['الحد الأقصى للقطر المختار', maxTxt]);
        subRows.push(['غطاء البيارة والـ AAV', '⛔ ممنوع AAV نهائياً · إلزامي غطاء Gastight بجوان']);
        notes.push('فتحة التهوية تركب في أعلى نقطة بجنب البيارة فوق منسوب High Water Alarm، وتميل 0.5–1% لفوق لتصريف التكثيف.');
        notes.push('في حالة طلمبتين (1 Duty + 1 Standby) احسب على طلمبة واحدة؛ ولو شغالين معاً في الذروة احسب على مجموع التصرفين.');
        svgHtml = `<svg viewBox="0 0 640 195" style="direction:ltr;width:100%;height:auto;" xmlns="http://www.w3.org/2000/svg">
          <rect x="0" y="0" width="640" height="195" rx="10" fill="var(--surface-2)"/>
          <!-- Sump Pit Box -->
          <rect x="60" y="72" width="190" height="108" rx="6" fill="var(--surface)" stroke="var(--text)" stroke-width="2.5"/>
          <!-- Gastight Cover -->
          <line x1="52" y1="72" x2="258" y2="72" stroke="var(--danger)" stroke-width="4.5"/>
          <text x="155" y="62" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--danger)">غطاء محكم Gastight بجوان</text>
          <!-- Water level -->
          <rect x="63" y="122" width="184" height="55" fill="var(--info)" fill-opacity="0.22"/>
          <line x1="63" y1="112" x2="247" y2="112" stroke="var(--accent)" stroke-width="1.3" stroke-dasharray="4,3"/>
          <text x="155" y="106" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--accent)">High Water Alarm</text>
          <!-- Pump -->
          <rect x="122" y="138" width="50" height="36" rx="6" fill="var(--primary)"/>
          <text x="147" y="160" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">${gpm} GPM</text>
          <!-- Vent Pipe from top side above HWA -->
          <path d="M250 88 L360 88 L360 28 L575 28" fill="none" stroke="var(--primary)" stroke-width="4.5" stroke-linecap="round"/>
          <text x="468" y="20" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">Sump Vent Ø${mainDia}mm ← للهواء الخارجي (ممنوع AAV)</text>
          <text x="372" y="68" text-anchor="start" font-size="10" font-weight="700" fill="var(--text-muted)">فوق HWA · L_eq = ${eqLenM}m</text>
          <text x="468" y="135" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text)">يعادل الضغط الموجب (+P) وقت الملء</text>
          <text x="468" y="153" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text)">والسالب (-P) وقت تشغيل الغاطس</text>
        </svg>`;
      }

      setBidiHtml(wrap, `<div class="calc-result">
        <div style="font-size:12px;color:var(--text-muted);font-weight:700;">نتيجة تصميم التهوية (IPC Chapter 9)</div>
        <div class="calc-main-val" style="color:${badgeColor};">${mainTitle}</div>
        <div class="calc-sub-grid">
          ${subRows.map(r => `<div class="calc-mini"><span>${r[0]}</span><strong>${r[1]}</strong></div>`).join('')}
        </div>
        <div class="layer-box" style="margin-top:8px;padding:8px 10px;font-size:12px;">
          <strong>📏 فحص مسافة السيفون (Trap Arm Ø${armDia}mm):</strong> ${armBadge}
        </div>
        <div class="svg-wrap" style="margin-top:8px;">${svgHtml}</div>
        <div style="margin-top:8px;font-size:11.5px;color:var(--text-muted);line-height:1.6;">
          ${notes.map(n => `<div>• ${n}</div>`).join('')}
        </div>
      </div>`);
      return;
    }

    if (drTab === 'sump') {
      const sType = document.getElementById('spType').value;
      const qLpm = parseFloat(document.getElementById('spQ').value);
      const mins = parseFloat(document.getElementById('spMin').value) || 10;
      const effD = Math.max(0.5, parseFloat(document.getElementById('spDepth').value) || 1.0);
      const statM = parseFloat(document.getElementById('spStat').value) || 5.0;
      if (isNaN(qLpm) || qLpm <= 0) { wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل تدفق الدخول لحساب البيارة والغاطس.</div>`; lastDrainSummary = ''; return; }
      const volM3 = (qLpm * mins) / 1000;
      const areaM2 = Math.max(0.64, volM3 / effD);
      const sideM = Math.sqrt(areaM2);
      const totalDepth = effD + 0.7;
      const qLs = qLpm / 60;
      const headM = Math.ceil((statM + 3.5) * 1.15);
      const minPipe = sType === 'sewage' ? 'Ø 2"–3" (50–75mm · Solids-Handling)' : 'Ø 2" (50mm)';
      lastDrainSummary = `بيارة ${sType === 'sewage' ? 'مجاري Sewage' : 'جراج/مطر Sump'} (${qLpm} L/min): سعة فعالة ${volM3.toFixed(2)} m³ (${sideM.toFixed(1)}×${sideM.toFixed(1)}×${totalDepth.toFixed(1)}m) | غاطس ${qLs.toFixed(2)} L/s @ ${headM} m (1 Duty + 1 Standby)`;
      setBidiHtml(wrap, `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">سعة البيارة ومواصفة الغاطس (IPC 712)</div>
          <div class="calc-main-val ltr">${volM3.toFixed(2)} m³ · ${qLs.toFixed(2)} L/s @ ${headM} m</div>
          <div class="warn-box" style="margin-top:8px;"><strong>📌 اشتراطات موقع أساسية:</strong> تركيب طلمبتين (<strong>1 Duty + 1 Standby</strong> بالتبادل) مع Check Valve + Gate Valve على خط الطرد (${minPipe}).</div>
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>أبعاد البيارة (شامل 0.7m خلوص)</span><strong class="ltr">${sideM.toFixed(1)} × ${sideM.toFixed(1)} × ${totalDepth.toFixed(1)} m</strong></div>
            <div class="calc-mini"><span>تدفق الطلمبة الواحدة</span><strong class="ltr">${qLpm} L/min (${qLs.toFixed(2)} L/s)</strong></div>
            <div class="calc-mini"><span>الضاغط التقديري (Head)</span><strong class="ltr">${headM} m (${(headM/10.2).toFixed(1)} bar)</strong></div>
            <div class="calc-mini"><span>ماسورة الطرد (IPC 712)</span><strong class="ltr">${minPipe}</strong></div>
          </div>
        </div>`);
      return;
    }

    const method = document.getElementById('grMethod').value;
    const drainMin = parseFloat(document.getElementById('grDrain').value) || 2;
    let baseGpm = 0;
    if (method === 'sink') {
      const lIn = (parseFloat(document.getElementById('grL').value) || 0) / 2.54;
      const wIn = (parseFloat(document.getElementById('grW').value) || 0) / 2.54;
      const dIn = (parseFloat(document.getElementById('grD').value) || 0) / 2.54;
      const qty = Math.max(1, Math.round(parseFloat(document.getElementById('grQty').value) || 1));
      const extra = parseFloat(document.getElementById('grExtra').value) || 0;
      const oneSinkGpm = lIn * wIn * dIn * 0.00325;
      const mult = qty === 1 ? 1.0 : (qty === 2 ? 1.5 : (1.5 + (qty - 2) * 0.25));
      baseGpm = oneSinkGpm * mult + extra;
    } else {
      const dfu = parseFloat(document.getElementById('grDfu').value) || 0;
      baseGpm = dfu * 3;
    }
    if (baseGpm <= 0) { wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل بيانات الأحواض أو الـ DFU لحساب مصيدة الشحوم.</div>`; lastDrainSummary = ''; return; }
    const reqGpm = Math.ceil(baseGpm / drainMin);
    const sel = ZURN_GREASE.find(z => z.gpm >= reqGpm);
    const stdGpm = sel ? sel.gpm : reqGpm;
    const greaseLbs = stdGpm * 2;
    const modelTxt = sel ? sel.model : 'استشارة المورد (>100 GPM)';
    lastDrainSummary = `مصيدة شحوم (PDI-G101 · تفريغ ${drainMin} دقيقة): المطلوب ${reqGpm} GPM → المقاس القياسي ${stdGpm} GPM (${greaseLbs} lbs شحوم · ${modelTxt})`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">مقاس مصيدة الشحوم القياسي (PDI-G101 / Zurn)</div>
        <div class="calc-main-val ltr">${stdGpm} GPM · ${greaseLbs} lbs</div>
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>التدفق المحسوب (${drainMin}-min)</span><strong class="ltr">${reqGpm} GPM (${(reqGpm*0.0631).toFixed(2)} L/s)</strong></div>
          <div class="calc-mini"><span>موديل Zurn المرجعي</span><strong class="ltr">${modelTxt}</strong></div>
          <div class="calc-mini"><span>سعة تخزين الشحوم</span><strong class="ltr">${greaseLbs} lbs (${Math.round(greaseLbs*0.4536)} kg)</strong></div>
          <div class="calc-mini"><span>طريقة الحساب</span><strong>${method === 'sink' ? 'أبعاد الأحواض' : 'طريقة DFU'}</strong></div>
        </div>
      </div>`);
  }
  let slChain = [];
  function renderSlChain() {
    const box = document.getElementById('slChainList');
    const clr = document.getElementById('btnSlClearChain');
    if (!box) return;
    if (!slChain.length) { box.innerHTML = ''; if (clr) clr.style.display = 'none'; return; }
    if (clr) clr.style.display = 'inline-flex';
    const totL = slChain.reduce((a, s) => a + s.len, 0);
    const totH = slChain.reduce((a, s) => a + s.drop, 0);
    setBidiHtml(box, `<div class="layer-box" style="font-size:12px;line-height:1.55;">
      <div style="font-weight:800;color:var(--primary);margin-bottom:4px;">🔗 سلسلة المسار (${slChain.length} مقاطع · إجمالي <bdi dir="ltr">L=${totL.toFixed(1)}m · ΔH=${totH.toFixed(1)}cm</bdi>):</div>
      ${slChain.map((s, i) => `<div class="ltr" style="font-size:11.5px;">#${i+1}: Ø${s.dia}mm · ${s.len}m @ ${s.slope}% (ΔH ${s.drop.toFixed(1)}cm) | ${s.from.toFixed(1)} → ${s.to.toFixed(1)} cm</div>`).join('')}
    </div>`);
  }
  function syncSlUi() {
    const loc = document.getElementById('slLoc').value;
    const dir = document.getElementById('slDir').value;
    document.getElementById('slDatumGrp').style.display = loc === 'onslab' ? 'block' : 'none';
    document.getElementById('slFinishGrp').style.display = loc === 'onslab' ? 'block' : 'none';
    document.getElementById('slCeilGrp').style.display = loc === 'underslab' ? 'block' : 'none';
    document.getElementById('lblSlRefElev').textContent = loc === 'onslab'
      ? (dir === 'fwd' ? 'منسوب البداية (سم)' : 'منسوب النهاية الثابت (سم)')
      : (dir === 'fwd' ? 'سقوط البداية أسفل البلاطة (سم)' : 'سقوط النهاية الثابت أسفل البلاطة (سم)');
  }
  document.getElementById('slDia').addEventListener('change', (e) => {
    const d = Number(e.target.value);
    const defS = d <= 50 ? 2.0 : (d <= 160 ? 1.0 : 0.5);
    document.getElementById('slSlope').value = defS;
    if (typeof persistSingleCalcInput === 'function') persistSingleCalcInput(document.getElementById('slSlope'));
    calcDrainage();
  });
  document.querySelectorAll('[data-slpreset]').forEach(b => b.addEventListener('click', () => {
    document.getElementById('slSlope').value = b.dataset.slpreset;
    if (typeof persistSingleCalcInput === 'function') persistSingleCalcInput(document.getElementById('slSlope'));
    calcDrainage();
  }));
  document.getElementById('slLoc').addEventListener('change', () => { slChain = []; renderSlChain(); syncSlUi(); calcDrainage(); });
  document.getElementById('slDir').addEventListener('change', () => { syncSlUi(); calcDrainage(); });
  document.getElementById('btnSlAddSeg').addEventListener('click', () => {
    const loc = document.getElementById('slLoc').value;
    const dir = document.getElementById('slDir').value;
    const dia = Number(document.getElementById('slDia').value) || 110;
    const slope = parseFloat(document.getElementById('slSlope').value) || 1;
    const len = parseFloat(document.getElementById('slLen').value) || 0;
    const elev = parseFloat(document.getElementById('slElev').value);
    if (len <= 0 || isNaN(elev)) return showToast('أدخل طول ومنسوب صحيح أولاً');
    const drop = len * slope;
    const nextElev = loc === 'onslab' ? (dir === 'fwd' ? elev - drop : elev + drop) : (dir === 'fwd' ? elev + drop : elev - drop);
    slChain.push({ dia, slope, len, drop, from: elev, to: nextElev });
    document.getElementById('slElev').value = +nextElev.toFixed(1);
    renderSlChain(); calcDrainage();
    showToast(`تمت إضافة المقطع #${slChain.length} ونقل المنسوب (${nextElev.toFixed(1)} cm) ✅`);
  });
  document.getElementById('btnSlClearChain').addEventListener('click', () => { slChain = []; renderSlChain(); showToast('تم مسح السلسلة'); });
  syncSlUi();

  function syncVntUi() {
    const m = document.getElementById('vntMode').value;
    document.getElementById('vntDrainGrp').style.display = m === 'sump' ? 'none' : 'block';
    document.getElementById('vntCircuitBox').style.display = m === 'circuit' ? 'block' : 'none';
    document.getElementById('vntWetBox').style.display = m === 'wet' ? 'block' : 'none';
    document.getElementById('vntStackBox').style.display = m === 'stack' ? 'block' : 'none';
    document.getElementById('vntSumpBox').style.display = m === 'sump' ? 'block' : 'none';
    const dLbl = document.getElementById('vntDrainLbl');
    if (dLbl) dLbl.textContent = m === 'stack' ? 'قطر عمود الصرف (Drain Stack mm)' : (m === 'wet' ? 'أكبر قطر صرف في المجموعة (للـ Dry Vent)' : 'قطر ماسورة الصرف المخدومة (mm)');
  }
  document.getElementById('vntMode').addEventListener('change', () => { syncVntUi(); calcDrainage(); if (typeof updateCalcStickyBar === 'function') setTimeout(updateCalcStickyBar, 30); });
  ['vntMarket', 'vntDrainDia', 'vntLen', 'vntCirFix', 'vntCirWc', 'vntCirUpper', 'vntWetDfu', 'vntWetGrp', 'vntStackDfu', 'vntStackFloors', 'vntSumpGpm', 'vntSumpFit', 'vntArmDia', 'vntArmDist'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.addEventListener('input', calcDrainage); el.addEventListener('change', calcDrainage); }
  });
  syncVntUi();


  ['drOcc', 'drSlope', 'drStories', 'slSlope', 'slLen', 'slElev', 'slPt', 'slDatum', 'slFinish', 'slCeil', 'spType', 'spQ', 'spMin', 'spDepth', 'spStat', 'grDrain', 'grL', 'grW', 'grD', 'grQty', 'grExtra', 'grDfu'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => { if (id === 'drOcc') renderDfuFixtures(); calcDrainage(); });
    document.getElementById(id).addEventListener('change', () => { if (id === 'drOcc') renderDfuFixtures(); calcDrainage(); });
  });
  document.getElementById('btnCopyDrain').addEventListener('click', () => lastDrainSummary && copyText(lastDrainSummary, 'تم نسخ حساب الصرف الصحي 📋'));
  document.getElementById('btnSaveDrain').addEventListener('click', () => lastDrainSummary && openPickProjectModal('حفظ حساب الصرف الصحي', 'calc', lastDrainSummary));

  /* ---- HVAC Calc #1: Duct Weight & Insulation Area (ASHRAE / Dar Al-Handasah) ---- */
  let dwSys = 'in';
  let lastDwSummary = '';
  let lastDwPiece = null;
  const ASHRAE_GAUGE_KG = { 26: 4.42, 24: 5.64, 22: 6.86, 20: 8.08, 18: 10.52, 16: 12.96 };

  document.querySelectorAll('[data-dwsys]').forEach(b => b.addEventListener('click', () => {
    const prev = dwSys; dwSys = b.dataset.dwsys;
    if (prev !== dwSys) {
      const w = parseFloat(document.getElementById('dwW').value) || 0;
      const h = parseFloat(document.getElementById('dwH').value) || 0;
      if (dwSys === 'mm') {
        document.getElementById('dwW').value = Math.round((w * 25.4) / 25) * 25;
        document.getElementById('dwH').value = Math.round((h * 25.4) / 25) * 25;
      } else {
        document.getElementById('dwW').value = Math.round(w / 25.4);
        document.getElementById('dwH').value = Math.round(h / 25.4);
      }
    }
    document.querySelectorAll('[data-dwsys]').forEach(x => x.classList.toggle('active', x.dataset.dwsys === dwSys));
    document.getElementById('lblDwW').textContent = dwSys === 'in' ? 'عرض الدكت W (in)' : 'عرض الدكت W (mm)';
    document.getElementById('lblDwH').textContent = dwSys === 'in' ? 'ارتفاع الدكت H (in)' : 'ارتفاع الدكت H (mm)';
    calcDuctWt();
  }));

  function calcDuctWt() {
    const wIn = parseFloat(document.getElementById('dwW').value);
    const hIn = parseFloat(document.getElementById('dwH').value);
    const lM = parseFloat(document.getElementById('dwL').value);
    const gSel = document.getElementById('dwGauge').value;
    const waste = parseFloat(document.getElementById('dwWaste').value) || 0;
    const insMm = parseFloat(document.getElementById('dwIns').value) || 0;
    const rollM2 = Math.max(1, parseFloat(document.getElementById('dwRollM2')?.value) || 24);
    const wrap = document.getElementById('dwOutputWrap');
    if (isNaN(wIn) || wIn <= 0 || isNaN(hIn) || hIn <= 0 || isNaN(lM) || lM <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل أبعاد الدكت والطول لحساب وزن الصاج ومساحة العزل.</div>`;
      lastDwPiece = null; return;
    }
    const wMm = dwSys === 'in' ? wIn * 25.4 : wIn;
    const hMm = dwSys === 'in' ? hIn * 25.4 : hIn;
    const maxMm = Math.max(wMm, hMm);
    const gauge = gSel === 'auto' ? (maxMm <= 300 ? 26 : maxMm <= 750 ? 24 : maxMm <= 1350 ? 22 : maxMm <= 2100 ? 20 : 18) : Number(gSel);
    const kgPerM2 = ASHRAE_GAUGE_KG[gauge] || 5.64;
    const ductArea = 2 * ((wMm + hMm) / 1000) * lM;
    const insArea = insMm > 0 ? 2 * ((wMm + hMm + 4 * insMm) / 1000) * lM : 0;
    const netKg = ductArea * kgPerM2;
    const grossKg = netKg * (1 + waste / 100);
    const dimLabel = dwSys === 'in' ? `${wIn}"×${hIn}"` : `${Math.round(wMm)}×${Math.round(hMm)}mm`;

    const fmtQuarterRolls = (val) => {
      if (!val || val <= 0) return '—';
      const q = Math.ceil(val * 4) / 4;
      const w = Math.floor(q);
      const f = Math.round((q - w) * 4);
      if (w === 0) return f === 1 ? 'ربع لفة' : f === 2 ? 'نص لفة' : f === 3 ? '¾ لفة' : 'لفة';
      if (f === 0) return `${w} ${w === 1 ? 'لفة' : (w === 2 ? 'لفتين' : (w <= 10 ? 'لفات' : 'لفة'))}`;
      return `${w} لفة ${f === 1 ? 'وربع' : f === 2 ? 'ونص' : 'و¾'}`;
    };
    const rollsExact = insMm > 0 ? insArea / rollM2 : 0;
    const rollsLbl = insMm > 0 ? fmtQuarterRolls(rollsExact) : '—';
    const rollsPerTon = (insMm > 0 && grossKg > 0) ? (rollsExact / (grossKg / 1000)) : 0;
    const auditBadge = insMm > 0 ? (rollsPerTon >= 5.5 && rollsPerTon <= 8.0 ? 'ضمن المعتاد (6–7.5)' : (rollsPerTon > 8.0 ? 'أعلى من المعتاد' : 'أقل من المعتاد')) : 'بدون عزل';

    lastDwPiece = { dimLabel, lM, gauge, ductArea, insArea, netKg, grossKg };
    updateDwSummaryText();
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">الوزن الإجمالي للصاج (${gauge}G · شامل ${waste}% هالك)</div>
        <div class="calc-main-val ltr">${grossKg.toFixed(1)} kg <span style="font-size:14px;font-weight:700;">(صافي ${netKg.toFixed(1)} kg)</span></div>
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>مساحة الصاج (Duct Area)</span><strong class="ltr">${ductArea.toFixed(2)} m²</strong></div>
          <div class="calc-mini"><span>مساحة العزل (${insMm}mm)</span><strong>${insMm > 0 ? insArea.toFixed(2) + ' m²' : 'بدون عزل'}</strong></div>
          <div class="calc-mini"><span>عدد لفات العزل (<bdi dir="ltr">${rollM2} m²</bdi>)</span><strong>${insMm > 0 ? `${rollsLbl} <span style="font-weight:600;color:var(--text-muted);">(<bdi dir="ltr">${rollsExact.toFixed(2)}</bdi>)</span>` : '—'}</strong></div>
          <div class="calc-mini"><span>مراجعة العزل / الطن</span><strong>${insMm > 0 ? `<bdi dir="ltr">${rollsPerTon.toFixed(1)}</bdi> لفة/طن · ${auditBadge}` : '—'}</strong></div>
          <div class="calc-mini" style="grid-column:1/-1;"><span>التخانة × الأبعاد</span><strong class="ltr">${gauge}G (${kgPerM2} kg/m²) · ${dimLabel} × ${lM} m</strong></div>
        </div>
      </div>`);
  }
  function getDwMto() {
    if (!Array.isArray(MEP.getState().ductMtoItems)) MEP.getState().ductMtoItems = [];
    return MEP.getState().ductMtoItems;
  }
  function fmtQuarterRollsGlobal(val) {
    if (!val || val <= 0) return '—';
    const q = Math.ceil(val * 4) / 4;
    const wi = Math.floor(q), f = Math.round((q - wi) * 4);
    if (wi === 0) return f === 1 ? 'ربع لفة' : f === 2 ? 'نص لفة' : f === 3 ? '¾ لفة' : 'لفة';
    if (f === 0) return `${wi} ${wi === 1 ? 'لفة' : (wi === 2 ? 'لفتين' : (wi <= 10 ? 'لفات' : 'لفة'))}`;
    return `${wi} لفة ${f === 1 ? 'وربع' : f === 2 ? 'ونص' : 'و¾'}`;
  }
  function updateDwSummaryText() {
    const items = getDwMto();
    const rollM2 = Math.max(1, parseFloat(document.getElementById('dwRollM2')?.value) || 24);
    if (items.length) {
      const totKg = items.reduce((a, x) => a + x.grossKg, 0);
      const totArea = items.reduce((a, x) => a + x.ductArea, 0);
      const totIns = items.reduce((a, x) => a + x.insArea, 0);
      const rollTxt = totIns > 0 ? ` (${fmtQuarterRollsGlobal(totIns / rollM2)} · ${rollM2}m²/لفة)` : '';
      lastDwSummary = `حصر صاج (${items.length} مقاطع): إجمالي وزن ${totKg.toFixed(1)} kg | مساحة صاج ${totArea.toFixed(1)} m² | عزل ${totIns.toFixed(1)} m²${rollTxt}\n` + items.map((x, i) => `${i+1}) ${x.dimLabel} × ${x.lM}m (${x.gauge}G) = ${x.grossKg.toFixed(1)} kg`).join('\n');
    } else if (lastDwPiece) {
      const p = lastDwPiece;
      const rollTxt = p.insArea > 0 ? ` (${fmtQuarterRollsGlobal(p.insArea / rollM2)} · ${rollM2}m²/لفة)` : '';
      lastDwSummary = `وزن صاج (${p.dimLabel} × ${p.lM}m · ${p.gauge}G): إجمالي ${p.grossKg.toFixed(1)} kg (صافي ${p.netKg.toFixed(1)} kg) | مساحة ${p.ductArea.toFixed(2)} m² | عزل ${p.insArea.toFixed(2)} m²${rollTxt}`;
    } else lastDwSummary = '';
  }
  async function exportDwMtoExcel(preferShare) {
    const items = getDwMto();
    if (!items.length) { showToast('أضف مقطعاً واحداً على الأقل للتجميع أولاً'); return; }
    const bytes = buildDuctMtoXlsxBytes(items, { date: new Date().toISOString().slice(0, 10) });
    const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const blob = new Blob([bytes], { type: mime });
    const filename = `MEP_Duct_MTO_${new Date().toISOString().slice(0, 10)}.xlsx`;
    const res = await shareOrDownloadFile(blob, filename, mime, 'حصر كميات الصاج والعزل (Duct MTO)', 'ملف إكسل حصر الصاج من MEP Go — by Tefa', preferShare);
    if (res === 'shared') showToast('تمت مشاركة ملف الإكسل (.xlsx) ✅');
    else if (res === 'downloaded') showToast('تم تنزيل شيت الإكسل (.xlsx) ✅');
  }
  function renderDwMto() {
    const w = document.getElementById('dwMtoWrap');
    const items = getDwMto();
    if (!items.length) { w.innerHTML = ''; updateDwSummaryText(); return; }
    const totKg = items.reduce((a, x) => a + x.grossKg, 0);
    const totArea = items.reduce((a, x) => a + x.ductArea, 0);
    const totIns = items.reduce((a, x) => a + x.insArea, 0);
    const rollM2 = Math.max(1, parseFloat(document.getElementById('dwRollM2')?.value) || 24);
    const totRolls = totIns > 0 ? totIns / rollM2 : 0;
    const fmtQ = (val) => {
      if (!val || val <= 0) return '—';
      const q = Math.ceil(val * 4) / 4;
      const wi = Math.floor(q), f = Math.round((q - wi) * 4);
      if (wi === 0) return f === 1 ? 'ربع لفة' : f === 2 ? 'نص لفة' : f === 3 ? '¾ لفة' : 'لفة';
      if (f === 0) return `${wi} ${wi === 1 ? 'لفة' : (wi === 2 ? 'لفتين' : (wi <= 10 ? 'لفات' : 'لفة'))}`;
      return `${wi} لفة ${f === 1 ? 'وربع' : f === 2 ? 'ونص' : 'و¾'}`;
    };
    const totRPT = totKg > 0 && totIns > 0 ? (totRolls / (totKg / 1000)) : 0;
    setBidiHtml(w, `<div class="layer-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="font-size:12.5px;color:var(--primary);">📦 تجميع خط الدكت (${items.length} مقاطع · محفوظ تلقائياً)</strong>
        <button class="btn btn-danger btn-sm" id="btnClearDwMto" style="padding:3px 8px;font-size:11px;">مسح الكل</button>
      </div>
      ${items.map((x, i) => `<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;padding:4px 0;border-bottom:1px solid var(--border);">
        <span class="ltr">${esc(x.dimLabel)} × ${x.lM}m (${x.gauge}G)</span>
        <span><strong class="ltr">${x.grossKg.toFixed(1)} kg</strong> <button class="icon-btn" style="width:24px;height:24px;font-size:11px;" data-dwdel="${i}">✕</button></span>
      </div>`).join('')}
      <div dir="rtl" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border);">
        <div style="font-size:12px;font-weight:800;color:var(--primary);margin-bottom:6px;">📊 الإجمالي المجمّع</div>
        <div class="calc-sub-grid" style="margin-top:0;">
          <div class="calc-mini"><span>إجمالي وزن الصاج</span><strong><bdi dir="ltr">${totKg.toFixed(1)} kg</bdi> (<bdi dir="ltr">${(totKg/1000).toFixed(2)} Ton</bdi>)</strong></div>
          <div class="calc-mini"><span>إجمالي مساحة الصاج</span><strong><bdi dir="ltr">${totArea.toFixed(1)} m²</bdi></strong></div>
          <div class="calc-mini"><span>العزل (<bdi dir="ltr">${rollM2} m²</bdi>/لفة)</span><strong>${totIns > 0 ? `${fmtQ(totRolls)} · <bdi dir="ltr">${totIns.toFixed(1)} m²</bdi>` : 'بدون عزل'}</strong></div>
          <div class="calc-mini"><span>مراجعة العزل / الطن</span><strong>${totRPT > 0 ? `<bdi dir="ltr">${totRPT.toFixed(1)}</bdi> لفة/طن (المعتاد <bdi dir="ltr">6–7.5</bdi>)` : '—'}</strong></div>
        </div>
      </div>
      <div class="btn-row" style="margin-top:8px;">
        <button class="btn btn-primary btn-sm" id="btnExportDwXlsx" style="flex:1;">📊 تصدير شيت Excel (.xlsx)</button>
        <button class="btn btn-soft btn-sm" id="btnShareDwXlsx">📤 مشاركة</button>
      </div>
    </div>`);
    w.querySelectorAll('[data-dwdel]').forEach(b => b.addEventListener('click', () => { items.splice(Number(b.dataset.dwdel), 1); saveState(); renderDwMto(); }));
    document.getElementById('btnClearDwMto').addEventListener('click', () => { MEP.getState().ductMtoItems = []; saveState(); renderDwMto(); });
    document.getElementById('btnExportDwXlsx').addEventListener('click', () => exportDwMtoExcel(false));
    document.getElementById('btnShareDwXlsx').addEventListener('click', () => exportDwMtoExcel(true));
    updateDwSummaryText();
  }
  ['dwW', 'dwH', 'dwL', 'dwGauge', 'dwWaste', 'dwIns', 'dwRollM2'].forEach(id => { const el = document.getElementById(id); if (el) { el.addEventListener('input', () => { calcDuctWt(); renderDwMto(); }); el.addEventListener('change', () => { calcDuctWt(); renderDwMto(); }); } });
  document.getElementById('btnAddDwItem').addEventListener('click', () => { if (!lastDwPiece) return; getDwMto().push({ ...lastDwPiece }); saveState(); renderDwMto(); showToast('تمت إضافة المقطع وحفظه في التجميع ✅'); });
  document.getElementById('btnCopyDw').addEventListener('click', () => lastDwSummary && copyText(lastDwSummary, 'تم نسخ حساب وزن الصاج والعزل 📋'));
  document.getElementById('btnSaveDw').addEventListener('click', () => lastDwSummary && openPickProjectModal('حفظ حصر وزن الصاج والعزل', 'calc', lastDwSummary));

  /* ---- HVAC Calc #2: Expansion Tank & System Water Volume (ASHRAE) ---- */
  let etTab = 'tank';
  let lastEtSummary = '';
  let lastEstVs = 5200;
  const WATER_SV = [[4,0.0010000],[10,0.0010003],[15,0.0010009],[20,0.0010018],[25,0.0010030],[30,0.0010044],[35,0.0010060],[40,0.0010079],[50,0.0010121],[60,0.0010171],[70,0.0010228],[80,0.0010290],[90,0.0010359],[100,0.0010435]];
  function getWaterSv(tC) {
    if (tC <= 4) return WATER_SV[0][1];
    if (tC >= 100) return WATER_SV[WATER_SV.length - 1][1];
    for (let i = 0; i < WATER_SV.length - 1; i++) {
      const [t0, v0] = WATER_SV[i], [t1, v1] = WATER_SV[i + 1];
      if (tC >= t0 && tC <= t1) return v0 + ((tC - t0) / (t1 - t0)) * (v1 - v0);
    }
    return 0.0010018;
  }

  document.querySelectorAll('[data-ettab]').forEach(b => b.addEventListener('click', () => {
    etTab = b.dataset.ettab;
    document.querySelectorAll('[data-ettab]').forEach(x => x.classList.toggle('active', x.dataset.ettab === etTab));
    document.getElementById('etPaneTank').style.display = etTab === 'tank' ? 'block' : 'none';
    document.getElementById('etPaneVol').style.display = etTab === 'vol' ? 'block' : 'none';
    calcExpTank();
  }));
  let etPipes = [];
  function renderEtPipeList() {
    const w = document.getElementById('etPipeListWrap');
    if (!w) return;
    if (!etPipes.length) { w.innerHTML = ''; return; }
    const sumL = etPipes.reduce((a, x) => a + x.volL, 0);
    setBidiHtml(w, `<div class="layer-box" style="padding:8px 10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong style="font-size:12px;color:var(--primary);">🔧 خطوط المواسير المضافة (${etPipes.length})</strong>
        <button type="button" class="btn btn-danger btn-sm" id="btnClearEtPipes" style="padding:2px 7px;font-size:11px;">مسح الخطوط</button>
      </div>
      ${etPipes.map((x, i) => `<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;padding:3px 0;border-bottom:1px solid var(--border);">
        <span><bdi dir="ltr">${esc(x.lbl)} × ${x.lenM} m</bdi> (<bdi dir="ltr">${x.lPerM} L/m</bdi>)</span>
        <span><strong dir="ltr">${Math.round(x.volL).toLocaleString()} L</strong> <button type="button" class="icon-btn" style="width:22px;height:22px;font-size:11px;" data-etdel="${i}">✕</button></span>
      </div>`).join('')}
      <div style="font-size:11.5px;font-weight:700;color:var(--primary);margin-top:5px;">إجمالي المواسير المضافة: <bdi dir="ltr">${Math.round(sumL).toLocaleString()} L</bdi></div>
    </div>`);
    w.querySelectorAll('[data-etdel]').forEach(b => b.addEventListener('click', () => {
      etPipes.splice(Number(b.dataset.etdel), 1); persistFixtureCounts(); renderEtPipeList(); calcExpTank();
    }));
    document.getElementById('btnClearEtPipes')?.addEventListener('click', () => {
      etPipes = []; persistFixtureCounts(); renderEtPipeList(); calcExpTank();
    });
  }
  document.getElementById('btnAddEtPipe')?.addEventListener('click', () => {
    const sel = document.getElementById('etPipeSz');
    const lPerM = parseFloat(sel.value) || 0;
    const lenM = parseFloat(document.getElementById('etPipeL').value) || 0;
    if (lPerM <= 0 || lenM <= 0) { showToast('اختر قطر الماسورة وأدخل الطول أولاً'); return; }
    const lbl = sel.options[sel.selectedIndex]?.dataset?.lbl || sel.options[sel.selectedIndex]?.text.split(' ')[0] || '';
    etPipes.push({ lbl, lPerM, lenM, volL: lPerM * lenM });
    document.getElementById('etPipeL').value = '0';
    persistFixtureCounts(); renderEtPipeList(); calcExpTank(); showToast(`تمت إضافة خط ${lbl} × ${lenM}m ✅`);
  });
  document.getElementById('btnSendVsToTank').addEventListener('click', () => {
    document.getElementById('etVs').value = Math.round(lastEstVs);
    etTab = 'tank';
    document.querySelectorAll('[data-ettab]').forEach(x => x.classList.toggle('active', x.dataset.ettab === 'tank'));
    document.getElementById('etPaneTank').style.display = 'block';
    document.getElementById('etPaneVol').style.display = 'none';
    calcExpTank(); showToast(`تم نقل حجم المياه (${Math.round(lastEstVs)} L) لخزان التمدد ✅`);
  });

  function calcExpTank() {
    const wrap = document.getElementById('etOutputWrap');
    if (etTab === 'vol') {
      const tr = parseFloat(document.getElementById('etTr').value) || 0;
      const lPerTr = parseFloat(document.getElementById('etLoopType').value) || 13;
      const lPerM = parseFloat(document.getElementById('etPipeSz').value) || 0;
      const pLen = parseFloat(document.getElementById('etPipeL').value) || 0;
      const listVol = etPipes.reduce((a, x) => a + x.volL, 0);
      const listLen = etPipes.reduce((a, x) => a + x.lenM, 0);
      const curPipeVol = lPerM * pLen;
      const totalPipeVol = listVol + curPipeVol;
      const totalPipeLen = listLen + (lPerM > 0 ? pLen : 0);
      const vsL = tr * lPerTr + totalPipeVol;
      lastEstVs = vsL;
      const vsGal = vsL / 3.78541;
      lastEtSummary = `حجم مياه الشبكة (${tr} TR + ${etPipes.length} خطوط مواسير): ${Math.round(vsL).toLocaleString()} L (${Math.round(vsGal).toLocaleString()} US Gal)`;
      setBidiHtml(wrap, `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">حجم المياه التقديري بالشبكة (Vs)</div>
          <div class="calc-main-val ltr">${Math.round(vsL).toLocaleString()} L <span style="font-size:14px;font-weight:700;">(${Math.round(vsGal).toLocaleString()} Gal)</span></div>
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>من سعة الشيلر (<bdi dir="ltr">${tr} TR × ${lPerTr}</bdi>)</span><strong class="ltr">${Math.round(tr*lPerTr).toLocaleString()} L</strong></div>
            <div class="calc-mini"><span>من خطوط المواسير (<bdi dir="ltr">${totalPipeLen} m</bdi>)</span><strong class="ltr">${Math.round(totalPipeVol).toLocaleString()} L</strong></div>
          </div>
        </div>`);
      return;
    }

    const vsL = parseFloat(document.getElementById('etVs').value);
    const t1 = parseFloat(document.getElementById('etT1').value);
    const t2 = parseFloat(document.getElementById('etT2').value);
    const p1g = parseFloat(document.getElementById('etP1').value);
    const p2g = parseFloat(document.getElementById('etP2').value);
    const alpha = document.getElementById('etPipe').value === 'copper' ? 17.1e-6 : 11.7e-6;
    if (isNaN(vsL) || vsL <= 0 || isNaN(t1) || isNaN(t2) || t2 <= t1 || isNaN(p1g) || isNaN(p2g) || p2g <= p1g) {
      setBidiHtml(wrap, `<div class="warn-box">تأكد أن T2 > T1 وأن أقصى ضغط P_max أكبر من ضغط التعبئة P_fill.</div>`);
      lastEtSummary = ''; return;
    }
    const v1 = getWaterSv(t1), v2 = getWaterSv(t2);
    const eNet = Math.max(0.0005, ((v2 / v1) - 1) - 3 * alpha * (t2 - t1));
    const p1a = p1g + 1.013, p2a = p2g + 1.013;
    const af = 1 - (p1a / p2a);
    const expVolL = vsL * eNet;
    const vtL = expVolL / af;
    const std = [24, 35, 50, 80, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 3000];
    const selL = std.find(s => s >= vtL) || (Math.ceil(vtL / 500) * 500);
    lastEtSummary = `خزان تمدد مغلق ASHRAE (Vs=${Math.round(vsL)} L · ${t1}→${t2}°C · ${p1g}→${p2g} bar g): المحسوب ${Math.ceil(vtL)} L → القياسي ${selL} L (${Math.round(selL/3.78541)} Gal)`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">سعة خزان التمدد المغلق القياسية (ASHRAE)</div>
        <div class="calc-main-val ltr">${selL} L <span style="font-size:14px;font-weight:700;">(${Math.round(selL/3.78541)} Gal · المحسوب ${Math.ceil(vtL)} L)</span></div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">ℹ️ تم التحويل للضغط المطلق (+1.013 bar): <span class="ltr">P1=${p1a.toFixed(2)} · P2=${p2a.toFixed(2)} bar abs · AF=${af.toFixed(3)}</span></div>
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>حجم التمدد الصافي</span><strong class="ltr">${expVolL.toFixed(1)} L (${(eNet*100).toFixed(2)}%)</strong></div>
          <div class="calc-mini"><span>معامل القبول (Acceptance)</span><strong class="ltr">${(af*100).toFixed(1)}%</strong></div>
          <div class="calc-mini"><span>ضغط شحن الهواء المبدئي</span><strong class="ltr">${p1g.toFixed(1)} bar gauge</strong></div>
          <div class="calc-mini"><span>حجم مياه الشبكة (Vs)</span><strong class="ltr">${Math.round(vsL).toLocaleString()} L</strong></div>
        </div>
      </div>`);
  }
  ['etVs', 'etPipe', 'etT1', 'etT2', 'etP1', 'etP2', 'etTr', 'etLoopType', 'etPipeSz', 'etPipeL'].forEach(id => {
    document.getElementById(id).addEventListener('input', calcExpTank);
    document.getElementById(id).addEventListener('change', calcExpTank);
  });
  document.getElementById('btnCopyExpTank').addEventListener('click', () => lastEtSummary && copyText(lastEtSummary, 'تم نسخ حساب خزان التمدد 📋'));
  document.getElementById('btnSaveExpTank').addEventListener('click', () => lastEtSummary && openPickProjectModal('حفظ حساب خزان التمدد', 'calc', lastEtSummary));

  /* ---- HVAC Calc #3: Transformer & Generator Room Ventilation (Dar Al-Handasah) ---- */
  let gvTab = 'trans';
  let lastGvSummary = '';
  document.querySelectorAll('[data-gvtab]').forEach(b => b.addEventListener('click', () => {
    gvTab = b.dataset.gvtab;
    document.querySelectorAll('[data-gvtab]').forEach(x => x.classList.toggle('active', x.dataset.gvtab === gvTab));
    document.getElementById('gvPaneTrans').style.display = gvTab === 'trans' ? 'block' : 'none';
    document.getElementById('gvPaneGen').style.display = gvTab === 'gen' ? 'block' : 'none';
    calcGenVent();
  }));

  function calcGenVent() {
    const wrap = document.getElementById('gvOutputWrap');
    const freePct = Math.max(20, Math.min(90, parseFloat(document.getElementById('gvFree').value) || 50)) / 100;
    const faceVel = Math.max(1.0, parseFloat(document.getElementById('gvVel').value) || 2.5);

    if (gvTab === 'trans') {
      const kva = parseFloat(document.getElementById('gvTKva').value);
      const lossPct = parseFloat(document.getElementById('gvTLoss').value);
      const qty = Math.max(1, Math.round(parseFloat(document.getElementById('gvTQty').value) || 1));
      const dtC = parseFloat(document.getElementById('gvTDt').value);
      if (isNaN(kva) || kva <= 0 || isNaN(lossPct) || lossPct <= 0 || isNaN(dtC) || dtC <= 0) {
        wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل بيانات المحول لحساب تهوية الغرفة.</div>`;
        lastGvSummary = ''; return;
      }
      const heatKw = kva * (lossPct / 100) * qty;
      const heatBtu = heatKw * 3412.14;
      const qLs = (heatKw * 1000) / (1.2 * 1.005 * dtC);
      const qCfm = qLs * 2.11888;
      const freeAreaM2 = (qLs / 1000) / faceVel;
      const grossAreaM2 = freeAreaM2 / freePct;
      lastGvSummary = `تهوية غرفة محول (${qty}×${kva} kVA · فقد ${heatKw.toFixed(1)} kW · ΔT=${dtC}°C): التدفق ${Math.round(qCfm).toLocaleString()} CFM (${Math.round(qLs).toLocaleString()} L/s) | مساحة Louver ${grossAreaM2.toFixed(2)} m² (فراغ ${Math.round(freePct*100)}%)`;
      setBidiHtml(wrap, `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">تدفق التهوية المطلوب لغرفة المحول</div>
          <div class="calc-main-val ltr">${Math.round(qCfm).toLocaleString()} CFM <span style="font-size:14px;font-weight:700;">(${Math.round(qLs).toLocaleString()} L/s)</span></div>
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>الحرارة المفقودة الكلية</span><strong class="ltr">${heatKw.toFixed(1)} kW · ${(heatBtu/1000).toFixed(1)} MBH</strong></div>
            <div class="calc-mini"><span>مساحة Louver الكلية (Gross)</span><strong class="ltr">${grossAreaM2.toFixed(2)} m²</strong></div>
            <div class="calc-mini"><span>المساحة الحرة (Free Area)</span><strong class="ltr">${freeAreaM2.toFixed(2)} m² (@ ${faceVel} m/s)</strong></div>
            <div class="calc-mini"><span>فرق الحرارة التصميمي</span><strong class="ltr">ΔT = ${dtC} °C (${(dtC*1.8).toFixed(0)} °F)</strong></div>
          </div>
        </div>`);
      return;
    }

    const kva = parseFloat(document.getElementById('gvGKva').value);
    const radIn = parseFloat(document.getElementById('gvGRad').value) || 0;
    const combIn = parseFloat(document.getElementById('gvGComb').value) || 0;
    const dtC = parseFloat(document.getElementById('gvGDt').value);
    if (isNaN(kva) || kva <= 0 || isNaN(dtC) || dtC <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل قدرة المولد لحساب تهوية الغرفة والـ Louvers.</div>`;
      lastGvSummary = ''; return;
    }
    const kwe = kva * 0.8;
    const radKw = radIn > 0 ? radIn : (kwe * 0.08);
    const coolLs = (radKw * 1000) / (1.2 * 1.005 * dtC);
    const coolCfm = coolLs * 2.11888;
    const combCfm = combIn > 0 ? combIn : (kwe * 2.1);
    const totalIntakeCfm = coolCfm + combCfm;
    const totalIntakeLs = totalIntakeCfm / 2.11888;
    const intakeGrossM2 = ((totalIntakeLs / 1000) / faceVel) / freePct;
    const exhaustGrossM2 = ((coolLs / 1000) / faceVel) / freePct;

    lastGvSummary = `تهوية غرفة مولد (${kva} kVA / ${Math.round(kwe)} kWe · ΔT=${dtC}°C): إجمالي هواء السحب ${Math.round(totalIntakeCfm).toLocaleString()} CFM (${Math.round(totalIntakeLs).toLocaleString()} L/s) | Louver سحب ${intakeGrossM2.toFixed(2)} m² | طرد ${exhaustGrossM2.toFixed(2)} m²`;
    setBidiHtml(wrap, `
      <div class="calc-result">
        <div style="font-size:12px;color:var(--primary);font-weight:800;">إجمالي هواء السحب المطلوب لغرفة المولد</div>
        <div class="calc-main-val ltr">${Math.round(totalIntakeCfm).toLocaleString()} CFM <span style="font-size:14px;font-weight:700;">(${Math.round(totalIntakeLs).toLocaleString()} L/s)</span></div>
        <div class="calc-sub-grid">
          <div class="calc-mini"><span>هواء التبريد (إشعاع ${radKw.toFixed(1)} kW)</span><strong class="ltr">${Math.round(coolCfm).toLocaleString()} CFM</strong></div>
          <div class="calc-mini"><span>هواء الاحتراق (Combustion)</span><strong class="ltr">${Math.round(combCfm).toLocaleString()} CFM</strong></div>
          <div class="calc-mini"><span>Louver السحب (Intake Gross)</span><strong class="ltr">${intakeGrossM2.toFixed(2)} m²</strong></div>
          <div class="calc-mini"><span>Louver الطرد (Exhaust Gross)</span><strong class="ltr">${exhaustGrossM2.toFixed(2)} m²</strong></div>
        </div>
      </div>`);
  }
  ['gvTKva', 'gvTLoss', 'gvTQty', 'gvTDt', 'gvGKva', 'gvGRad', 'gvGComb', 'gvGDt', 'gvFree', 'gvVel'].forEach(id => {
    document.getElementById(id).addEventListener('input', calcGenVent);
    document.getElementById(id).addEventListener('change', calcGenVent);
  });
  document.getElementById('btnCopyGenVent').addEventListener('click', () => lastGvSummary && copyText(lastGvSummary, 'تم نسخ حساب تهوية الغرفة 📋'));
  document.getElementById('btnSaveGenVent').addEventListener('click', () => lastGvSummary && openPickProjectModal('حفظ حساب تهوية المولد/المحول', 'calc', lastGvSummary));

  /* ==================== SMART BUILDING & FACILITY VENTILATION (calc-vent) ==================== */
  const VENT_VRP_PRESETS = [
    // المكاتب والإداري
    { id: 'office', group: 'المكاتب والإداري (Office & Admin)', label: 'مكاتب إدارية (Office Space)', rp: 5, ra: 0.06, dens: 5, cls: 1, kw: 'مكتب مكاتب اداري office' },
    { id: 'conf', group: 'المكاتب والإداري (Office & Admin)', label: 'قاعة اجتماعات (Conference / Meeting)', rp: 5, ra: 0.06, dens: 50, cls: 1, kw: 'اجتماع اجتماعات قاعة conference meeting' },
    { id: 'recep', group: 'المكاتب والإداري (Office & Admin)', label: 'استقبال ولوبي (Reception / Lobby)', rp: 5, ra: 0.06, dens: 30, cls: 1, kw: 'استقبال لوبي مدخل reception lobby' },
    { id: 'corridor', group: 'المكاتب والإداري (Office & Admin)', label: 'ممرات وطرقات (Corridors)', rp: 0, ra: 0.06, dens: 0, cls: 1, kw: 'ممر ممرات طرقات corridor' },
    // المخازن والمرافق
    { id: 'store_occ', group: 'المخازن والمرافق (Storage & Warehouses)', label: 'مخزن جاف مأهول (Occupiable Dry Storage)', rp: 5, ra: 0.06, dens: 2, cls: 1, kw: 'مخزن جاف مأهول مستودع storage dry warehouse' },
    { id: 'store_dry', group: 'المخازن والمرافق (Storage & Warehouses)', label: 'مخزن جاف عام / بضائع (Warehouse / Dry Storage)', rp: 0, ra: 0.06, dens: 0, cls: 1, kw: 'مخزن جاف بضائع مستودع warehouse dry storage' },
    { id: 'store_liq', group: 'المخازن والمرافق (Storage & Warehouses)', label: 'مخزن سوائل وعبوات (Liquids / Gels Storage)', rp: 0, ra: 0.12, dens: 0, cls: 2, kw: 'مخزن سوائل عبوات بضائع liquid gel storage' },
    // التجاري والمطاعم
    { id: 'retail', group: 'التجاري والمطاعم (Retail & F&B)', label: 'محلات تجارية / معارض (Retail Sales)', rp: 7.5, ra: 0.12, dens: 15, cls: 2, kw: 'محل محلات تجاري معرض مول retail shop' },
    { id: 'dining', group: 'التجاري والمطاعم (Retail & F&B)', label: 'صالة مطعم / كافيه (Restaurant Dining)', rp: 7.5, ra: 0.18, dens: 70, cls: 2, kw: 'مطعم صالة طعام كافيه restaurant dining cafe' },
    { id: 'fastfood', group: 'التجاري والمطاعم (Retail & F&B)', label: 'كافيتريا / وجبات سريعة (Cafeteria / Fast Food)', rp: 7.5, ra: 0.18, dens: 100, cls: 2, kw: 'كافيتريا وجبات سريعة فود كورت cafeteria fast food' },
    // التعليمي والفندقي والرياضي
    { id: 'classroom', group: 'التعليمي والفندقي والرياضي (Edu, Hotel & Sports)', label: 'فصل دراسي (Classroom 9+)', rp: 10, ra: 0.12, dens: 35, cls: 1, kw: 'فصل دراسي مدرسة جامعة قاعة تدريس classroom' },
    { id: 'auditorium', group: 'التعليمي والفندقي والرياضي (Edu, Hotel & Sports)', label: 'قاعة محاضرات / مسجد / تجمعات (Auditorium)', rp: 5, ra: 0.06, dens: 150, cls: 1, kw: 'مسجد قاعة محاضرات مسرح تجمعات auditorium mosque' },
    { id: 'hotel_bed', group: 'التعليمي والفندقي والرياضي (Edu, Hotel & Sports)', label: 'غرفة فندقية / معيشة (Hotel Bedroom / Living)', rp: 5, ra: 0.06, dens: 10, cls: 1, kw: 'فندق غرفة نوم معيشة شقة hotel bedroom living' },
    { id: 'gym', group: 'التعليمي والفندقي والرياضي (Edu, Hotel & Sports)', label: 'جيم / صالة رياضية (Gym / Sports Play Area)', rp: 20, ra: 0.18, dens: 7, cls: 2, kw: 'جيم رياضة صالة العاب لياقة gym sports fitness' },
    { id: 'custom', group: 'مخصص (Custom)', label: 'إدخال يدوي مخصص (Custom Rp & Ra)', rp: 5, ra: 0.06, dens: 0, cls: 1, kw: 'يدوي مخصص custom' }
  ];

  const VENT_EXH_PRESETS = [
    // حمامات ومرافق صحية
    { id: 'wc_pub_int', group: 'حمامات ومرافق صحية (Toilets & Showers)', label: 'حمام عام — تشغيل متقطع (Public Toilet - 70 CFM/unit)', mode: 'unit', rate: 70, unitName: 'مرحاض/مبولة (WC/Urinal)', ach: 12, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (Intermittent)', kw: 'حمام عام دورة مياه تواليت toilet public wc' },
    { id: 'wc_pub_cont', group: 'حمامات ومرافق صحية (Toilets & Showers)', label: 'حمام عام — تشغيل مستمر (Public Toilet - 50 CFM/unit)', mode: 'unit', rate: 50, unitName: 'مرحاض/مبولة (WC/Urinal)', ach: 12, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (Continuous)', kw: 'حمام عام مستمر تواليت toilet public continuous' },
    { id: 'wc_priv', group: 'حمامات ومرافق صحية (Toilets & Showers)', label: 'حمام خاص / شقة / فندق (Private Toilet - 50 CFM/room)', mode: 'unit', rate: 50, unitName: 'عدد الحمامات الخاصة', ach: 8, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (25 cont / 50 int)', kw: 'حمام خاص شقة فندق غرفة private toilet bath' },
    { id: 'shower', group: 'حمامات ومرافق صحية (Toilets & Showers)', label: 'غرفة دُش / استحمام (Shower Room - 50 CFM/shower)', mode: 'unit', rate: 50, unitName: 'عدد رؤوس الدُش (Shower Heads)', ach: 10, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (20 cont / 50 int)', kw: 'دش استحمام شاور حمام shower' },
    // غرف تغيير الملابس واللوكرات
    { id: 'locker_std', group: 'غرف تغيير الملابس واللوكرات (Locker & Dressing Rooms)', label: 'لوكر / تغيير ملابس عادي (All Other Locker / Dressing — 0.25 CFM/ft²)', mode: 'area', rate: 0.25, ach: 8, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (1.25 L/s·m²)', kw: 'لوكر لوكرات تغيير ملابس عمال موظفين خزائن locker dressing changing' },
    { id: 'locker_ath', group: 'غرف تغيير الملابس واللوكرات (Locker & Dressing Rooms)', label: 'لوكر رياضي / مصنع / صحي (Athletic / Industrial / Health — 0.50 CFM/ft²)', mode: 'area', rate: 0.50, ach: 10, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (2.5 L/s·m²)', kw: 'لوكر لوكرات رياضي جيم مصنع مستشفى تغيير ملابس locker athletic industrial' },
    // المخازن والنظافة والغسيل
    { id: 'exh_store_dry', group: 'المخازن والنظافة والغسيل (Storage, Trash & Laundry)', label: 'مخزن جاف عام (Dry Storage / Warehouse — 0.06 CFM/ft²)', mode: 'area', rate: 0.06, ach: 6, cls: 1, ref: 'ASHRAE 62.1 Table 6-1 (0.3 L/s·m²)', kw: 'مخزن جاف مستودع بضائع ارشيف dry storage warehouse' },
    { id: 'exh_store_liq', group: 'المخازن والنظافة والغسيل (Storage, Trash & Laundry)', label: 'مخزن سوائل / عبوات (Liquid/Gel Storage — 0.12 CFM/ft²)', mode: 'area', rate: 0.12, ach: 6, cls: 2, ref: 'ASHRAE 62.1 Table 6-1 (0.6 L/s·m²)', kw: 'مخزن سوائل عبوات زيوت liquid gel storage' },
    { id: 'exh_store_chem', group: 'المخازن والنظافة والغسيل (Storage, Trash & Laundry)', label: 'مخزن كيماويات (Chemical Storage — 1.50 CFM/ft²)', mode: 'area', rate: 1.50, ach: 12, cls: 4, ref: 'ASHRAE 62.1 Table 6-2 (7.5 L/s·m² · Class 4)', kw: 'مخزن كيماويات مواد خطرة chemical storage' },
    { id: 'trash', group: 'المخازن والنظافة والغسيل (Storage, Trash & Laundry)', label: 'غرفة قمامة / نظافة (Janitor / Trash Room — 1.00 CFM/ft²)', mode: 'area', rate: 1.00, ach: 10, cls: 3, ref: 'ASHRAE 62.1 Table 6-2 (5.0 L/s·m² · Class 3)', kw: 'قمامة زبالة نظافة janitor trash garbage recycling' },
    { id: 'laundry', group: 'المخازن والنظافة والغسيل (Storage, Trash & Laundry)', label: 'مغسلة / مخزن غسيل متسخ (Soiled Laundry — 1.00 CFM/ft²)', mode: 'area', rate: 1.00, ach: 10, cls: 3, ref: 'ASHRAE 62.1 Table 6-2 (5.0 L/s·m² · Class 3)', kw: 'مغسلة غسيل متسخ لوندري laundry soiled' },
    // بوفيهات وتصوير ومطابخ وورش
    { id: 'pantry', group: 'بوفيهات وتصوير ومطابخ وورش (Pantry, Copy & Shops)', label: 'بوفيه / أوفيس شاي (Kitchenette / Pantry — 0.30 CFM/ft²)', mode: 'area', rate: 0.30, ach: 10, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (1.5 L/s·m²)', kw: 'بوفيه اوفيس شاي مطبخ صغير pantry kitchenette' },
    { id: 'copy', group: 'بوفيهات وتصوير ومطابخ وورش (Pantry, Copy & Shops)', label: 'غرفة تصوير وطباعة (Copy / Printing Room — 0.50 CFM/ft²)', mode: 'area', rate: 0.50, ach: 8, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (2.5 L/s·m²)', kw: 'تصوير طباعة طابعات copy printing' },
    { id: 'kit_dom', group: 'بوفيهات وتصوير ومطابخ وورش (Pantry, Copy & Shops)', label: 'مطبخ منزلي (Domestic Kitchen — 100 CFM)', mode: 'unit', rate: 100, unitName: 'عدد المطابخ المنزلية', ach: 10, cls: 2, ref: 'ASHRAE 62.2 (100 int / 25 cont)', kw: 'مطبخ منزلي شقة domestic kitchen' },
    { id: 'kit_com', group: 'بوفيهات وتصوير ومطابخ وورش (Pantry, Copy & Shops)', label: 'مطبخ تجاري — سحب عام للفراغ (Commercial Kitchen — 0.70 CFM/ft²)', mode: 'area', rate: 0.70, ach: 20, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (3.5 L/s·m² · راجع تبويب الهود)', kw: 'مطبخ تجاري مطعم commercial kitchen' },
    { id: 'shop', group: 'بوفيهات وتصوير ومطابخ وورش (Pantry, Copy & Shops)', label: 'ورشة نجارة / صيانة (Woodwork / Maintenance — 0.50 CFM/ft²)', mode: 'area', rate: 0.50, ach: 8, cls: 2, ref: 'ASHRAE 62.1 Table 6-2 (2.5 L/s·m²)', kw: 'ورشة نجارة صيانة ميكانيكا woodwork maintenance shop' }
  ];

  // ASHRAE 154 Table 3 linear exhaust rates (L/s per linear meter of hood)
  const VENT_KIT_RATES = {
    wall:   { light: [230, 310, 270], medium: [310, 465, 390], heavy: [310, 620, 465], extra: [540, 700, 620] },
    island: { light: [390, 465, 430], medium: [465, 620, 540], heavy: [465, 930, 700], extra: [850, 1085, 930] }
  };

  let vTab = 'vrp';
  let lastVentSummary = '';
  let lastVentCfm = 0;
  let lastVentFlowLabel = 'الهواء النقي (Voz)';
  let lastVrpDefPz = 0;

  function normAr(str) {
    return (str || '').toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .trim();
  }

  function populateGroupedSelect(selEl, items, filterText, keepVal, infoEl) {
    const q = normAr(filterText);
    const filtered = q ? items.filter(it => normAr(it.label + ' ' + it.group + ' ' + it.kw).includes(q)) : items;
    const noMatch = q && filtered.length === 0;
    const list = noMatch ? items : filtered;
    const groups = [];
    const map = {};
    list.forEach(it => {
      if (!map[it.group]) { map[it.group] = []; groups.push(it.group); }
      map[it.group].push(it);
    });
    selEl.innerHTML = groups.map(g =>
      `<optgroup label="${g}">${map[g].map(it => `<option value="${it.id}">${it.label}</option>`).join('')}</optgroup>`
    ).join('');
    if (keepVal && list.some(it => it.id === keepVal)) selEl.value = keepVal;
    else if (list.length) selEl.value = list[0].id;
    if (infoEl) {
      if (!q) infoEl.textContent = '';
      else if (noMatch) infoEl.innerHTML = '<span style="color:var(--danger);font-weight:700;">⚠️ لا يوجد فراغ مطابق — تم عرض كل الخيارات</span>';
      else infoEl.innerHTML = `<span style="color:var(--primary);font-weight:700;">✓ تم العثور على ${filtered.length} خيار مطابق</span>`;
    }
  }

  function applyVrpPreset() {
    const id = document.getElementById('vVrpPreset').value;
    const p = VENT_VRP_PRESETS.find(x => x.id === id) || VENT_VRP_PRESETS[0];
    if (p.id !== 'custom') {
      document.getElementById('vVrpRp').value = p.rp;
      document.getElementById('vVrpRa').value = p.ra;
    }
    calcVent();
  }

  function syncExhUnitsUi() {
    const id = document.getElementById('vExhPreset').value;
    const p = VENT_EXH_PRESETS.find(x => x.id === id) || VENT_EXH_PRESETS[0];
    const uWrap = document.getElementById('vExhUnitsWrap');
    if (p.mode === 'unit') {
      uWrap.style.display = 'block';
      document.getElementById('vExhUnitsLbl').textContent = 'عدد: ' + (p.unitName || 'القطع');
    } else {
      uWrap.style.display = 'none';
    }
    return p;
  }

  function applyExhPreset() {
    const p = syncExhUnitsUi();
    document.getElementById('vExhAch').value = p.ach;
    persistSingleCalcInput(document.getElementById('vExhAch'));
    calcVent();
  }

  function quickTieInDuct(cfm) {
    const q = Math.max(10, cfm || 0);
    // ASHRAE Equal Friction @ 0.10 in.WG/100ft (galvanized steel)
    const dCalc = Math.pow((0.109136 * Math.pow(q, 1.9)) / 0.10, 1 / 5.02);
    const stdDias = [4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48];
    const dia = stdDias.find(d => d >= dCalc) || Math.ceil(dCalc / 2) * 2;
    const velRound = Math.round(q / ((Math.PI * Math.pow(dia / 12, 2)) / 4));
    // Equivalent rectangular (even inches, aspect ratio <= 2:1, Huebscher eq)
    let bestW = 6, bestH = 6;
    const evens = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48];
    let found = false;
    for (const h of evens) {
      for (const w of evens) {
        if (w < h || w > h * 2) continue;
        const deq = 1.30 * Math.pow(w * h, 0.625) / Math.pow(w + h, 0.25);
        if (deq >= dCalc) { bestW = w; bestH = h; found = true; break; }
      }
      if (found) break;
    }
    return { dia, velRound, rect: `${bestW}"×${bestH}"` };
  }

  function updateVentFanPower() {
    const out = document.getElementById('vFanPowerOut');
    if (!out) return;
    const cfm = lastVentCfm || 0;
    const espVal = Math.max(0.05, parseFloat(document.getElementById('vFanEsp').value) || 1.5);
    const espUnit = document.getElementById('vFanEspUnit').value;
    const espInWg = espUnit === 'pa' ? (espVal / 249.09) : espVal;
    const eff = Math.max(30, Math.min(88, parseFloat(document.getElementById('vFanEff').value) || 60)) / 100;
    const bhp = (cfm * espInWg) / (6356 * eff);
    const stdHps = [0.25, 0.33, 0.5, 0.75, 1, 1.5, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100];
    const recHp = stdHps.find(h => h >= bhp * 1.15) || Math.ceil(bhp * 1.15);
    const kw = bhp * 0.7457;
    setBidiHtml(out, `<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">
      التدفق (${lastVentFlowLabel}): <strong style="color:var(--text);"><bdi dir="ltr">${Math.round(cfm).toLocaleString()} CFM</bdi></strong> ·
      ESP: <strong style="color:var(--text);"><bdi dir="ltr">${espInWg.toFixed(2)} in.WG (${Math.round(espInWg*249.09)} Pa)</bdi></strong>
    </div>
    <div class="calc-sub-grid" style="margin-top:6px;">
      <div class="calc-mini"><span>القدرة المحسوبة (BHP)</span><strong class="ltr">${bhp.toFixed(2)} HP (${kw.toFixed(2)} kW)</strong></div>
      <div class="calc-mini" style="border-color:var(--primary);"><span>الموتور القياسي (+15% أمان)</span><strong class="ltr" style="color:var(--primary);">${recHp} HP (${(recHp*0.7457).toFixed(2)} kW)</strong></div>
    </div>`);
  }

  function calcVent() {
    const wrap = document.getElementById('vOutputWrap');
    if (!wrap) return;
    let html = '';

    if (vTab === 'vrp') {
      const id = document.getElementById('vVrpPreset').value;
      const p = VENT_VRP_PRESETS.find(x => x.id === id) || VENT_VRP_PRESETS[0];
      const areaVal = Math.max(1, parseFloat(document.getElementById('vVrpArea').value) || 100);
      const unit = document.getElementById('vVrpUnit').value;
      const areaM2 = unit === 'm2' ? areaVal : areaVal / 10.7639;
      const areaFt2 = unit === 'ft2' ? areaVal : areaVal * 10.7639;
      const defPz = Math.round((areaFt2 / 1000) * (p.dens || 0));
      lastVrpDefPz = defPz;
      const btnPz = document.getElementById('vVrpDefPzBtn');
      if (btnPz) {
        if (p.dens > 0) {
          btnPz.style.display = 'inline-block';
          btnPz.textContent = `تطبيق افتراضي الكود: ${defPz}`;
        } else {
          btnPz.style.display = 'none';
        }
      }
      const pz = Math.max(0, parseFloat(document.getElementById('vVrpPz').value) || 0);
      const ez = Math.max(0.4, parseFloat(document.getElementById('vVrpEz').value) || 1.0);
      const h = Math.max(2, parseFloat(document.getElementById('vVrpH').value) || 3.0);
      const rp = Math.max(0, parseFloat(document.getElementById('vVrpRp').value) || 0);
      const ra = Math.max(0, parseFloat(document.getElementById('vVrpRa').value) || 0);

      const vbz = rp * pz + ra * areaFt2;
      const voz = vbz / ez;
      const ls = voz * 0.47195;
      const m3h = voz * 1.699;
      const dcvMin = (ra * areaFt2) / ez;
      const eqAch = (areaM2 * h) > 0 ? (m3h / (areaM2 * h)) : 0;
      const tie = quickTieInDuct(voz);
      lastVentCfm = voz;
      lastVentFlowLabel = 'الهواء النقي Voz';

      html = `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">الهواء النقي المطلوب للغرفة Voz (ASHRAE 62.1 VRP)</div>
          <div class="calc-main-val ltr">${Math.round(voz).toLocaleString()} CFM <span style="font-size:14px;font-weight:700;">(${ls.toFixed(1)} L/s)</span></div>
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>التدفق بالساعة</span><strong class="ltr">${Math.round(m3h).toLocaleString()} m³/h</strong></div>
            <div class="calc-mini"><span>مكافئ التغيير الهوائي</span><strong class="ltr">≈ ${eqAch.toFixed(2)} OA ACH</strong></div>
            <div class="calc-mini"><span>منطقة التنفس Vbz</span><strong class="ltr">${Math.round(vbz).toLocaleString()} CFM</strong></div>
            <div class="calc-mini"><span>حد DCV الأدنى (بدون أشخاص)</span><strong class="ltr">${Math.round(dcvMin).toLocaleString()} CFM</strong></div>
            <div class="calc-mini" style="grid-column:1/-1;border-color:var(--primary);"><span>صاج Tie-In مقترح (<bdi dir="ltr">0.10 in.WG/100ft</bdi>)</span><strong>Ø${tie.dia}" (${tie.velRound} FPM) أو ${tie.rect}</strong></div>
          </div>
        </div>
        <div class="layer-box" style="font-size:12.5px;line-height:1.6;">
          <strong>📋 مرجع الكود (${p.label}):</strong><br>
          • المعادلة: <bdi dir="ltr">Vbz = (${rp}×${pz}) + (${ra}×${Math.round(areaFt2)}) = ${Math.round(vbz)} CFM</bdi> ÷ <bdi dir="ltr">Ez (${ez})</bdi><br>
          • تصنيف الهواء: <strong>Air Class ${p.cls}</strong> ${p.cls === 1 ? '(يمكن إعادة تدويره بحرية)' : '(ممنوع نقله لفراغ Class 1)'}<br>
          • الفلترة: فلتر <strong>MERV 8</strong> كحد أدنى قبل الكويل الرطب (و<strong>MERV 11</strong> لمناطق الغبار الدقيق PM2.5).
        </div>`;

      lastVentSummary = `تهوية هواء نقي (ASHRAE 62.1 VRP)\nالفراغ: ${p.label}\nالمساحة: ${areaM2.toFixed(1)} m² (${Math.round(areaFt2)} ft²) | الأشخاص Pz: ${pz} | Ez: ${ez}\nالمعاملات: Rp=${rp} CFM/p, Ra=${ra} CFM/ft²\nVbz = ${Math.round(vbz)} CFM | المطلوب Voz = ${Math.round(voz)} CFM (${ls.toFixed(1)} L/s · ${Math.round(m3h)} m³/h)\nالحد الأدنى لـ DCV: ${Math.round(dcvMin)} CFM | Air Class ${p.cls}\nصاج Tie-In مقترح (0.10): Ø${tie.dia}" أو ${tie.rect}`;
    }
    else if (vTab === 'exh') {
      const p = syncExhUnitsUi();
      const areaM2 = Math.max(1, parseFloat(document.getElementById('vExhArea').value) || 25);
      const areaFt2 = areaM2 * 10.7639;
      const h = Math.max(2, parseFloat(document.getElementById('vExhH').value) || 3.0);
      const units = Math.max(1, parseInt(document.getElementById('vExhUnits').value, 10) || 1);
      const ach = Math.max(1, parseFloat(document.getElementById('vExhAch').value) || p.ach);

      const cfmAshrae = p.mode === 'unit' ? (p.rate * units) : (p.rate * areaFt2);
      const cfmAch = (areaM2 * h * ach) / 1.699;
      const cfmGov = Math.max(cfmAshrae, cfmAch);
      const lsGov = cfmGov * 0.47195;
      const m3hGov = cfmGov * 1.699;
      const makeup80 = cfmGov * 0.80;
      const makeup85 = cfmGov * 0.85;
      const tieExh = quickTieInDuct(cfmGov);
      lastVentCfm = cfmGov;
      lastVentFlowLabel = 'السحب الحاكم (Exhaust)';

      const isMechMakeup = cfmGov > 500;
      const makeupBox = isMechMakeup
        ? `<div class="warn-box">⚠️ السحب <bdi dir="ltr">&gt; 500 CFM</bdi>: يلزم مروحة تعويض <strong>Fresh Air Fan</strong> بتصرف <strong><bdi dir="ltr">${Math.round(makeup80).toLocaleString()}–${Math.round(makeup85).toLocaleString()} CFM</bdi></strong> (80%–85%) للحفاظ على الضغط السالب (-ve).</div>`
        : `<div class="layer-box" style="font-size:12.5px;border:1px solid rgba(21,128,61,0.25);background:var(--success-soft);">✅ السحب <bdi dir="ltr">≤ 500 CFM</bdi>: يكفي تعويض الهواء الطبيعي (Transfer Air) عبر فتحة أسفل الباب <strong>Door Undercut (<bdi dir="ltr">1.5–2.5 cm</bdi>)</strong> أو <strong>Door Louver</strong>.</div>`;

      const sepDist = p.cls === 4 ? '≥ 10 m (Class 4)' : p.cls === 3 ? '≥ 5 m (Class 3)' : p.cls === 2 ? '≥ 3 m (Class 2)' : 'حسب الكود (Class 1)';

      html = `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">السحب الحاكم (الأكبر بين ASHRAE والسوق المصري)</div>
          <div class="calc-main-val ltr">${Math.round(cfmGov).toLocaleString()} CFM <span style="font-size:14px;font-weight:700;">(${Math.round(m3hGov).toLocaleString()} m³/h)</span></div>
          <div class="calc-sub-grid">
            <div class="calc-mini" style="${cfmAshrae >= cfmAch ? 'border-color:var(--primary);' : ''}">
              <span>حساب ASHRAE 62.1 (${p.mode === 'unit' ? `${units}×${p.rate}` : `${p.rate} CFM/ft²`})</span>
              <strong class="ltr">${Math.round(cfmAshrae).toLocaleString()} CFM</strong>
            </div>
            <div class="calc-mini" style="${cfmAch > cfmAshrae ? 'border-color:var(--primary);' : ''}">
              <span>عرف السوق المصري (<bdi dir="ltr">${ach} ACH</bdi> · ${(areaM2*h).toFixed(0)} m³)</span>
              <strong class="ltr">${Math.round(cfmAch).toLocaleString()} CFM</strong>
            </div>
            <div class="calc-mini"><span>التدفق باللتر/ثانية</span><strong class="ltr">${lsGov.toFixed(1)} L/s</strong></div>
            <div class="calc-mini"><span>فصل الطرد (Table 5.5.1)</span><strong><bdi dir="ltr">${sepDist}</bdi></strong></div>
            <div class="calc-mini" style="grid-column:1/-1;border-color:var(--primary);"><span>صاج طرد مقترح (<bdi dir="ltr">0.10 in.WG/100ft</bdi>)</span><strong>Ø${tieExh.dia}" (${tieExh.velRound} FPM) أو ${tieExh.rect}</strong></div>
          </div>
        </div>
        ${makeupBox}
        <div class="layer-box" style="font-size:12px;color:var(--text-muted);line-height:1.55;">
          • المرجع: <strong style="color:var(--text);">${p.ref}</strong> | تصنيف الهواء: <strong style="color:var(--text);">Air Class ${p.cls}</strong>.
        </div>`;

      lastVentSummary = `تهوية طرد (ASHRAE vs السوق المصري)\nالفراغ: ${p.label}\nالمساحة: ${areaM2} m² | الارتفاع: ${h} m${p.mode==='unit' ? ' | العدد: ' + units : ''}\nASHRAE 62.1: ${Math.round(cfmAshrae)} CFM | السوق المصري (${ach} ACH): ${Math.round(cfmAch)} CFM\nالسحب الحاكم: ${Math.round(cfmGov)} CFM (${lsGov.toFixed(1)} L/s · ${Math.round(m3hGov)} m³/h)\nAir Class ${p.cls} | فصل الطرد ${sepDist}`;
    }
    else if (vTab === 'garage') {
      const areaM2 = Math.max(50, parseFloat(document.getElementById('vGarArea').value) || 2000);
      const h = Math.max(2.2, parseFloat(document.getElementById('vGarH').value) || 3.2);
      const levels = parseInt(document.getElementById('vGarLevels').value, 10) || 1;
      const smokeAch = parseFloat(document.getElementById('vGarSmokeAch').value) || 10;
      const fanMax = Math.max(5000, parseFloat(document.getElementById('vGarFanMax').value) || 33000);

      const normLsArea = areaM2 * 7.5;
      const normLsAch = (areaM2 * h * 6) / 3.6;
      const normLs = h <= 4.5 ? normLsArea : Math.max(normLsArea, normLsAch);
      const normCfm = normLs * 2.11888;
      const normM3h = normLs * 3.6;

      const smokeLsArea = areaM2 * 10;
      const smokeLsAch = (areaM2 * h * smokeAch) / 3.6;
      const smokeLs = h <= 4.5 ? smokeLsArea : Math.max(smokeLsArea, smokeLsAch);
      const smokeCfm = smokeLs * 2.11888;
      const smokeM3h = smokeLs * 3.6;

      const ashraeCfm = (areaM2 * 10.7639) * 0.75;
      const high23 = smokeCfm * (2 / 3);
      const low13 = smokeCfm * (1 / 3);
      const faNorm85 = normCfm * 0.85;
      const faSmoke85 = smokeCfm * 0.85;
      const fanCount = Math.max(1, Math.ceil(smokeCfm / fanMax));
      const zones = Math.max(1, Math.ceil(areaM2 / 4800));
      const coMin = Math.max(1, Math.ceil(areaM2 / 300));
      const coMax = Math.max(1, Math.ceil(areaM2 / 200));
      lastVentCfm = smokeCfm;
      lastVentFlowLabel = 'على سرعة الحريق (Smoke)';

      const condNorm = h <= 4.5 ? 'H ≤ 4.5 m → 7.5 L/s·m²' : 'H > 4.5 m → 6 ACH';
      const condSmoke = h <= 4.5 ? 'H ≤ 4.5 m → 10 L/s·m²' : `H > 4.5 m → ${smokeAch} ACH`;

      const levelBox = levels > 1
        ? `<div class="warn-box">🚫 <strong>بدرومات متعددة:</strong> ممنوع استخدام <strong>Jet Fans</strong> أو التهوية الطبيعية عبر الرامب للأدوار السفلية — يلزم شبكة دكتات كاملة + Fresh Air ميكانيكي.</div>`
        : `<div class="layer-box" style="font-size:12.5px;border:1px solid rgba(21,128,61,0.25);background:var(--success-soft);">✅ <strong>بدروم أول واحد:</strong> يجوز استخدام <strong>Jet Fans</strong> (بشرط دراسة CFD واعتماد) أو تعويض طبيعي من الرامب بسرعة <bdi dir="ltr">1–1.5 m/s</bdi> (بحد أقصى <bdi dir="ltr">2 m/s</bdi>).</div>`;

      html = `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--danger);font-weight:800;">سحب الدخان — حريق <bdi dir="ltr" class="bidi-ltr">(Smoke Exhaust · ${condSmoke})</bdi></div>
          <div class="calc-main-val ltr" style="color:var(--danger);">${Math.round(smokeCfm).toLocaleString()} CFM <span style="font-size:14px;font-weight:700;">(${Math.round(smokeM3h).toLocaleString()} m³/h)</span></div>
          <div class="calc-sub-grid">
            <div class="calc-mini" style="border-color:var(--primary);">
              <span>التهوية العادية <bdi dir="ltr" class="bidi-ltr">(${condNorm})</bdi></span>
              <strong class="ltr" style="color:var(--primary);">${Math.round(normCfm).toLocaleString()} CFM</strong>
              <span style="font-size:11px;color:var(--text-muted);" class="ltr">${Math.round(normM3h).toLocaleString()} m³/h · ${Math.round(normLs).toLocaleString()} L/s</span>
            </div>
            <div class="calc-mini">
              <span>تعويض Fresh Air (85% حريق)</span>
              <strong class="ltr">${Math.round(faSmoke85).toLocaleString()} CFM</strong>
              <span style="font-size:11px;color:var(--text-muted);">عادي: <bdi dir="ltr">${Math.round(faNorm85).toLocaleString()} CFM</bdi></span>
            </div>
            <div class="calc-mini">
              <span>تقسيم السحب (⅔ علوي / ⅓ سفلي)</span>
              <strong class="ltr">${Math.round(high23).toLocaleString()} / ${Math.round(low13).toLocaleString()}</strong>
            </div>
            <div class="calc-mini">
              <span>المراوح (<bdi dir="ltr">≤ ${fanMax.toLocaleString()} CFM</bdi> حريق)</span>
              <strong>${fanCount} مروحة · ${zones} قطاع حريق</strong>
              <span style="font-size:11px;color:var(--text-muted);">المروحة: <bdi dir="ltr">${Math.round(smokeCfm/fanCount).toLocaleString()}</bdi> حريق / <bdi dir="ltr">${Math.round(normCfm/fanCount).toLocaleString()}</bdi> عادي CFM</span>
            </div>
            <div class="calc-mini">
              <span>حساسات CO (كل 200–300م²)</span>
              <strong>${coMin}–${coMax} حساس</strong>
            </div>
            <div class="calc-mini">
              <span>مرجع ASHRAE (<bdi dir="ltr">0.75 CFM/ft²</bdi>)</span>
              <strong class="ltr">${Math.round(ashraeCfm).toLocaleString()} CFM</strong>
            </div>
          </div>
        </div>
        ${levelBox}
        <div class="layer-box" style="font-size:12px;line-height:1.6;">
          • <strong>اشتراطات الحماية المدنية:</strong> مراوح <strong>Fire-Rated (ساعتين @ <bdi dir="ltr">300–400°C</bdi>)</strong> بـ 2-Speed أو VFD + <strong>Motorized Smoke Damper</strong> يقفل السحب السفلي (⅓) عند الحريق.<br>
          • <strong>فروق الضغط المجاورة:</strong> غرف الكهرباء والطلمبات والحمامات <strong class="ltr">≥ +12 Pa</strong> | سلالم الهروب <strong class="ltr">≥ +35 Pa</strong>.
        </div>`;

      lastVentSummary = `تهوية وسحب دخان جراج (الكود المصري)\nالمساحة: ${areaM2} m² | الارتفاع H: ${h} m | الأدوار: ${levels > 1 ? 'متعدد' : 'دور واحد'}\nالعادي (Normal): ${Math.round(normCfm)} CFM (${Math.round(normM3h)} m³/h)\nالدخان (Smoke): ${Math.round(smokeCfm)} CFM (${Math.round(smokeM3h)} m³/h)\nالتقسيم: ⅔ علوي ${Math.round(high23)} CFM + ⅓ سفلي ${Math.round(low13)} CFM (Motorized Damper)\nFresh Air (85%): عادي ${Math.round(faNorm85)} / حريق ${Math.round(faSmoke85)} CFM | المراوح: ${fanCount} | حساسات CO: ${coMin}–${coMax}`;
    }
    else if (vTab === 'kitchen') {
      const kType = document.getElementById('vKitType').value;
      const kDuty = document.getElementById('vKitDuty').value;
      const len = Math.max(0.8, parseFloat(document.getElementById('vKitLen').value) || 3.0);
      const wid = Math.max(0.6, parseFloat(document.getElementById('vKitW').value) || 1.2);

      const [rMin, rMax, rRec] = (VENT_KIT_RATES[kType] && VENT_KIT_RATES[kType][kDuty]) || [310, 465, 390];
      const lsMin = rMin * len, lsMax = rMax * len, lsRec = rRec * len;
      const cfmRec = lsRec * 2.11888;
      const cfmMin = lsMin * 2.11888;
      const cfmMax = lsMax * 2.11888;
      const m3hRec = lsRec * 3.6;
      const cfmFace = (len * wid * 0.5) * 2118.88;
      const mu85 = cfmRec * 0.85;
      const mu90 = cfmRec * 0.90;
      const collars = Math.max(1, Math.ceil(len / 1.25));
      // Per-collar sizing @ <= 900 FPM
      const collarCfm = cfmRec / collars;
      const collarAreaIn2 = (collarCfm / 900) * 144;
      const collarSqIn = Math.ceil(Math.sqrt(collarAreaIn2) / 2) * 2;
      const collarDiaIn = Math.ceil(Math.sqrt((4 * collarAreaIn2) / Math.PI));
      // Main Grease Duct sizing @ 2000 FPM (1800-2200 FPM)
      const ductAreaIn2 = (cfmRec / 2000) * 144;
      const ductSqIn = Math.ceil(Math.sqrt(ductAreaIn2) / 2) * 2;
      const ductDiaIn = Math.ceil(Math.sqrt((4 * ductAreaIn2) / Math.PI));
      lastVentCfm = cfmRec;
      lastVentFlowLabel = 'سحب هود المطبخ';

      html = `
        <div class="calc-result">
          <div style="font-size:12px;color:var(--primary);font-weight:800;">سحب الهود التصميمي (ASHRAE 154 Table 3)</div>
          <div class="calc-main-val ltr">${Math.round(cfmRec).toLocaleString()} CFM <span style="font-size:14px;font-weight:700;">(${Math.round(lsRec).toLocaleString()} L/s)</span></div>
          <div class="calc-sub-grid">
            <div class="calc-mini"><span>النطاق المسموح (Table 3)</span><strong class="ltr">${Math.round(cfmMin).toLocaleString()}–${Math.round(cfmMax).toLocaleString()} CFM</strong></div>
            <div class="calc-mini"><span>تعويض Makeup Air (85–90%)</span><strong class="ltr">${Math.round(mu85).toLocaleString()}–${Math.round(mu90).toLocaleString()} CFM</strong></div>
            <div class="calc-mini"><span>الكولارات (<bdi dir="ltr">≤ 900 FPM</bdi>)</span><strong>${collars} × <bdi dir="ltr">${collarSqIn}"×${collarSqIn}"</bdi> (أو <bdi dir="ltr">Ø${collarDiaIn}"</bdi>)</strong></div>
            <div class="calc-mini"><span>دكت الشحوم (<bdi dir="ltr">@ 2000 FPM</bdi>)</span><strong>${ductSqIn}"×${ductSqIn}" أو Ø${ductDiaIn}"</strong></div>
            <div class="calc-mini" style="grid-column:1/-1;"><span>مقارنة السرعة الوجهية (<bdi dir="ltr">0.5 m/s / 100 FPM</bdi>) · التدفق بالساعة</span><strong class="ltr">${Math.round(cfmFace).toLocaleString()} CFM · ${Math.round(m3hRec).toLocaleString()} m³/h</strong></div>
          </div>
        </div>
        <div class="layer-box" style="font-size:12px;line-height:1.6;">
          • <strong>معدل Table 3:</strong> <bdi dir="ltr">${rMin}–${rMax} L/s·m</bdi> (المختار <bdi dir="ltr">${rRec} L/s·m</bdi> × طول <bdi dir="ltr">${len} m</bdi>).<br>
          • <strong>التنفيذ:</strong> هود ستانلس <strong>SS 304 (<bdi dir="ltr">1.2 mm</bdi>)</strong> بارتفاع سفلي <bdi dir="ltr">1.95–2.0 m</bdi>، وOverhang <bdi dir="ltr">30 cm</bdi> أمام و<bdi dir="ltr">15–30 cm</bdi> أجناب.<br>
          • <strong>دكت الشحوم:</strong> صاج أسود ملحوم <bdi dir="ltr">1.5–2 mm</bdi> (أو SS 304) معزول، سرعة <bdi dir="ltr">1,800–2,200 FPM</bdi> + فتحات نظافة Cleanout، والـ Makeup عبر دفيوزرات خلف الشيف.
        </div>`;

      lastVentSummary = `هود مطبخ تجاري (ASHRAE 154)\nالنوع: ${kType==='wall'?'Wall-Mounted':'Single-Island'} | الحمل: ${kDuty} | المقاس: ${len}m × ${wid}m\nالسحب التصميمي: ${Math.round(cfmRec)} CFM (${Math.round(lsRec)} L/s · ${Math.round(m3hRec)} m³/h) [نطاق: ${Math.round(cfmMin)}–${Math.round(cfmMax)} CFM]\nMakeup Air (85–90%): ${Math.round(mu85)}–${Math.round(mu90)} CFM\nالكولارات (≤900 FPM): ${collars} × ${collarSqIn}"×${collarSqIn}" (أو Ø${collarDiaIn}") | Grease Duct (@2000 FPM): ${ductSqIn}"×${ductSqIn}" أو Ø${ductDiaIn}"`;
    }

    setBidiHtml(wrap, html);
    updateVentFanPower();
    updateCalcStickyBar();
  }

  // Initialize searchable selects
  populateGroupedSelect(document.getElementById('vVrpPreset'), VENT_VRP_PRESETS, '', 'office', document.getElementById('vVrpMatchInfo'));
  populateGroupedSelect(document.getElementById('vExhPreset'), VENT_EXH_PRESETS, '', 'locker_std', document.getElementById('vExhMatchInfo'));

  document.getElementById('vVrpSearch').addEventListener('input', e => {
    populateGroupedSelect(document.getElementById('vVrpPreset'), VENT_VRP_PRESETS, e.target.value, document.getElementById('vVrpPreset').value, document.getElementById('vVrpMatchInfo'));
    applyVrpPreset();
  });
  document.getElementById('vExhSearch').addEventListener('input', e => {
    populateGroupedSelect(document.getElementById('vExhPreset'), VENT_EXH_PRESETS, e.target.value, document.getElementById('vExhPreset').value, document.getElementById('vExhMatchInfo'));
    applyExhPreset();
  });
  document.getElementById('vVrpPreset').addEventListener('change', applyVrpPreset);
  document.getElementById('vExhPreset').addEventListener('change', applyExhPreset);
  document.getElementById('vVrpDefPzBtn').addEventListener('click', () => {
    const pzEl = document.getElementById('vVrpPz');
    pzEl.value = lastVrpDefPz;
    persistSingleCalcInput(pzEl);
    calcVent();
  });

  document.querySelectorAll('[data-vtab]').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('[data-vtab]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    vTab = btn.dataset.vtab;
    document.getElementById('vPaneVrp').style.display = vTab === 'vrp' ? 'block' : 'none';
    document.getElementById('vPaneExh').style.display = vTab === 'exh' ? 'block' : 'none';
    document.getElementById('vPaneGarage').style.display = vTab === 'garage' ? 'block' : 'none';
    document.getElementById('vPaneKitchen').style.display = vTab === 'kitchen' ? 'block' : 'none';
    calcVent();
  }));

  ['vVrpArea','vVrpUnit','vVrpPz','vVrpEz','vVrpH','vVrpRp','vVrpRa',
   'vExhArea','vExhH','vExhUnits','vExhAch',
   'vGarArea','vGarH','vGarLevels','vGarSmokeAch','vGarFanMax',
   'vKitType','vKitDuty','vKitLen','vKitW'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', calcVent);
      el.addEventListener('change', calcVent);
    }
  });
  ['vFanEsp','vFanEspUnit','vFanEff'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', updateVentFanPower);
      el.addEventListener('change', updateVentFanPower);
    }
  });

  document.getElementById('btnCopyVent').addEventListener('click', () => lastVentSummary && copyText(lastVentSummary, 'تم نسخ حساب التهوية 📋'));
  document.getElementById('btnSaveVent').addEventListener('click', () => lastVentSummary && openPickProjectModal('حفظ حساب التهوية', 'calc', lastVentSummary));
  document.getElementById('btnVentToDuct').addEventListener('click', () => {
    const q = Math.max(10, Math.round(lastVentCfm || 0));
    const ipBtn = document.querySelector('[data-ductsys="ip"]');
    const fricBtn = document.querySelector('[data-ductmethod="friction"]');
    if (ipBtn) ipBtn.click();
    if (fricBtn) fricBtn.click();
    const flowEl = document.getElementById('ductFlow');
    const fricEl = document.getElementById('ductFric');
    if (flowEl) { flowEl.value = q; persistSingleCalcInput(flowEl); }
    if (fricEl) { fricEl.value = '0.10'; persistSingleCalcInput(fricEl); }
    ductOverrideW = null; ductOverrideDia = null;
    calcFilter = 'all';
    renderCalcNav();
    selectCalc('duct');
    calcDuct();
    if (typeof showToast === 'function') showToast(`تم نقل ${q.toLocaleString()} CFM لحاسبة مقاس الدكت 📐`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ==================== AIR OUTLETS SELECTION — AL-ANDALOSIA (calc-outlets) ==================== */
  const OUT_SPACE_NC = {
    office: { name: 'مكاتب / قاعة اجتماعات', min: 25, max: 35, def: 30 },
    board:  { name: 'مجلس إدارة / استوديو', min: 20, max: 30, def: 25 },
    hotel:  { name: 'غرف فندقية / فصول دراسية', min: 30, max: 40, def: 35 },
    hosp:   { name: 'غرف مستشفى خاصة', min: 25, max: 35, def: 30 },
    retail: { name: 'لوبي / محلات / ممرات', min: 35, max: 45, def: 40 },
    rest:   { name: 'مطاعم / جيم / كافيتريا', min: 35, max: 45, def: 40 },
    util:   { name: 'حمامات / مطابخ / جراج', min: 40, max: 50, def: 45 }
  };

  // 1) Square SCD 1 & 2 Supply (01 square.pdf pp. 9-14)
  const AND_SQ_SUP_VN = [200, 250, 300, 350, 400, 500, 600, 700, 800];
  const AND_SQ_SUP = [
    { size: '6×6"',   mm: '150×150', faceMm: '300×300', an: 0.250, cfm: [50,63,75,88,100,125,150,175,200],     pt: [0.013,0.020,0.028,0.039,0.051,0.079,0.144,0.156,0.198], th: [[3,4,8],[4,6,11],[4,7,12],[5,8,13],[6,9,14],[7,11,16],[9,12,17],[10,13,18],[11,14,19]],       nc: [14,14,14,14,14,19,24,29,33] },
    { size: '9×9"',   mm: '225×225', faceMm: '375×375', an: 0.563, cfm: [110,140,170,195,225,280,335,395,450], pt: [0.013,0.020,0.029,0.040,0.052,0.081,0.117,0.160,0.208], th: [[5,7,14],[6,9,16],[7,11,18],[8,12,20],[10,14,21],[11,16,23],[14,18,26],[16,20,28],[17,21,31]], nc: [14,14,14,14,16,22,28,33,37] },
    { size: '12×12"', mm: '300×300', faceMm: '450×450', an: 1.000, cfm: [200,250,300,350,400,500,600,700,800], pt: [0.014,0.021,0.031,0.042,0.055,0.075,0.114,0.147,0.190], th: [[6,9,18],[7,11,21],[9,13,24],[11,16,26],[12,18,27],[15,21,30],[18,24,33],[21,26,36],[23,27,38]], nc: [14,14,14,16,23,29,35,40,42] },
    { size: '15×15"', mm: '375×375', faceMm: '525×525', an: 1.563, cfm: [310,390,470,545,625,780,940,1090,1250], pt: [0.014,0.022,0.032,0.043,0.056,0.087,0.126,0.172,0.225], th: [[8,12,23],[10,14,27],[12,17,30],[13,19,34],[16,23,34],[19,27,38],[23,30,43],[26,32,46],[28,34,50]], nc: [14,14,17,23,28,35,41,45,49] },
    { size: '18×18"', mm: '450×450', faceMm: '600×600', an: 2.250, cfm: [450,560,675,785,900,1125,1350,1575,1800], pt: [0.015,0.016,0.018,0.024,0.036,0.047,0.132,0.178,0.235], th: [[9,12,27],[11,17,32],[14,20,35],[16,23,39],[19,27,41],[22,32,45],[27,35,51],[31,38,54],[41,54,59]], nc: [14,16,20,27,33,39,44,48,53] },
    { size: '21×21"', mm: '525×525', faceMm: '675×675', an: 3.063, cfm: [610,765,920,1070,1225,1530,1835,2140,2450], pt: [0.015,0.024,0.034,0.046,0.060,0.095,0.136,0.186,0.241], th: [[11,16,31],[13,20,37],[16,24,41],[19,27,45],[22,32,47],[26,37,53],[32,41,59],[36,44,63],[39,47,69]], nc: [16,20,25,31,37,42,47,51,55] },
    { size: '24×24"', mm: '600×600', faceMm: '750×750', an: 4.000, cfm: [800,1000,1200,1400,1600,2000,2400,2800,3200], pt: [0.015,0.024,0.035,0.047,0.061,0.095,0.138,0.188,0.245], th: [[12,19,36],[15,23,43],[18,27,47],[21,31,52],[25,37,54],[30,43,60],[37,47,67],[41,51,72],[45,54,79]], nc: [18,23,29,34,40,45,50,53,57] }
  ];

  // 1b) Square SCD 1 & 2 Return (01 square.pdf pp. 15-16)
  const AND_SQ_RET_VN = [300, 400, 500, 600, 700, 800];
  const AND_SQ_RET = [
    { size: '6×6"',   mm: '150×150', faceMm: '300×300', an: 0.250, cfm: [75,100,125,150,175,200],       pt: [0.050,0.080,0.130,0.180,0.250,0.320], nc: [14,17,25,31,36,41] },
    { size: '9×9"',   mm: '225×225', faceMm: '375×375', an: 0.563, cfm: [169,225,281,338,394,450],      pt: [0.060,0.100,0.150,0.220,0.300,0.390], nc: [14,22,30,36,41,46] },
    { size: '12×12"', mm: '300×300', faceMm: '450×450', an: 1.000, cfm: [300,400,500,600,700,800],      pt: [0.060,0.110,0.170,0.240,0.330,0.430], nc: [16,26,33,39,45,49] },
    { size: '15×15"', mm: '375×375', faceMm: '525×525', an: 1.563, cfm: [468,624,780,936,1092,1248],    pt: [0.060,0.110,0.170,0.240,0.330,0.430], nc: [19,28,36,42,47,52] },
    { size: '18×18"', mm: '450×450', faceMm: '600×600', an: 2.250, cfm: [675,900,1125,1350,1575,1800],  pt: [0.060,0.110,0.170,0.240,0.330,0.430], nc: [21,31,39,44,50,54] },
    { size: '21×21"', mm: '525×525', faceMm: '675×675', an: 3.063, cfm: [918,1224,1530,1836,2142,2448], pt: [0.060,0.110,0.170,0.240,0.330,0.430], nc: [23,33,40,46,52,56] },
    { size: '24×24"', mm: '600×600', faceMm: '750×750', an: 4.000, cfm: [1200,1600,2000,2400,2800,3200],pt: [0.060,0.110,0.170,0.240,0.330,0.430], nc: [24,34,42,48,53,58] }
  ];

  // 2) Round Ceiling Diffuser Supply (02 round.pdf p. 8)
  const AND_RND_VN = [300, 400, 500, 600, 700, 800, 1000, 1200, 1400, 1600];
  const AND_RND = [
    { size: 'Ø6"',  mm: 'Ø150', faceMm: 'Ø275', an: 0.196, cfm: [60,80,100,120,135,155,195,235,275,315],       pt: [0.025,0.040,0.061,0.082,0.106,0.132,0.201,0.282,0.380,0.480], th: [[3,5],[3,6],[3,6],[4,6],[4,6],[4,6],[5,7],[5,7],[6,8],[7,10]],             nc: [19,19,19,19,19,30,35,40,44,50] },
    { size: 'Ø8"',  mm: 'Ø200', faceMm: 'Ø325', an: 0.349, cfm: [105,140,175,210,245,280,350,420,490,560],     pt: [0.021,0.030,0.052,0.071,0.100,0.122,0.183,0.271,0.370,0.480], th: [[4,6],[4,6],[5,7],[6,8],[6,8],[6,8],[7,10],[7,11],[8,13],[9,14]],          nc: [19,19,19,25,30,34,38,43,47,51] },
    { size: 'Ø10"', mm: 'Ø250', faceMm: 'Ø375', an: 0.545, cfm: [165,220,275,325,380,435,545,655,765,870],     pt: [0.040,0.060,0.092,0.122,0.181,0.242,0.361,0.500,0.710,0.950], th: [[4,6],[6,9],[7,10],[7,10],[7,11],[8,13],[9,14],[10,16],[12,18],[15,22]],   nc: [19,19,19,26,31,35,39,44,48,52] },
    { size: 'Ø12"', mm: 'Ø300', faceMm: 'Ø425', an: 0.785, cfm: [225,315,395,470,550,630,785,940,1100,1255],   pt: [0.026,0.040,0.072,0.101,0.152,0.201,0.313,0.490,0.670,0.870], th: [[6,8],[7,10],[7,11],[7,11],[8,13],[9,14],[10,16],[14,21],[15,23],[19,27]], nc: [19,19,19,28,33,37,41,46,50,53] },
    { size: 'Ø14"', mm: 'Ø350', faceMm: 'Ø475', an: 1.070, cfm: [320,430,535,640,750,855,1070,1285,1500,1710], pt: [0.034,0.050,0.080,0.112,0.156,0.201,0.313,0.460,0.600,0.800], th: [[6,8],[8,13],[9,15],[10,16],[11,17],[12,18],[15,23],[19,25],[19,27],[21,31]], nc: [19,19,19,29,34,38,42,47,51,54] },
    { size: 'Ø16"', mm: 'Ø400', faceMm: 'Ø525', an: 1.400, cfm: [420,560,700,840,980,1120,1400,1680,1960,2240],pt: [0.043,0.070,0.106,0.140,0.202,0.262,0.413,0.593,0.800,0.980], th: [[7,11],[9,14],[9,15],[11,17],[12,18],[15,23],[16,25],[19,27],[21,31],[25,36]], nc: [19,19,25,30,35,39,43,48,52,56] },
    { size: 'Ø18"', mm: 'Ø450', faceMm: 'Ø575', an: 1.770, cfm: [530,710,885,1060,1240,1415,1770,2125,2480,2830],pt:[0.050,0.082,0.113,0.166,0.220,0.350,0.530,0.710,0.820,0.950], th: [[8,13],[9,14],[10,16],[12,18],[14,19],[17,24],[19,27],[21,31],[22,33],[26,38]], nc: [19,29,34,38,41,44,48,51,53,55] },
    { size: 'Ø20"', mm: 'Ø500', faceMm: 'Ø625', an: 2.180, cfm: [660,850,1100,1300,1530,1750,2150,2650,3050,3500],pt:[0.040,0.060,0.092,0.131,0.182,0.251,0.450,0.640,0.820,0.930], th: [[8,14],[11,16],[14,20],[17,21],[19,25],[22,28],[29,34],[34,40],[41,47],[43,50]], nc: [19,19,26,32,37,41,45,50,54,57] },
    { size: 'Ø24"', mm: 'Ø600', faceMm: 'Ø725', an: 3.140, cfm: [940,1250,1570,1850,2200,2500,3130,3850,4320,4950],pt:[0.045,0.070,0.105,0.135,0.195,0.265,0.460,0.690,0.790,0.960], th: [[10,15],[14,20],[17,23],[20,26],[24,30],[27,34],[35,41],[43,50],[46,52],[51,58]], nc: [19,19,27,33,38,42,46,51,55,58] }
  ];

  // 3) Swirl Diffuser (03 SWIRL DIFFUSER.pdf — AND-GI-SQSW p. 22 & Plenum dimensions p. 21)
  const AND_SW_PT = [0.020, 0.045, 0.080, 0.125, 0.180, 0.245];
  const AND_SWIRL = [
    { size: '300×300 mm', mm: '300×300', faceMm: '360×360', spigot: 'Ø158 mm', an: 0.96, cfm: [190,290,385,480,575,670],     pt: AND_SW_PT, th: [[1,4],[2,7],[4,11],[6,17],[8,23],[9,26]],   nc: [19,20,28,35,40,45] },
    { size: '350×350 mm', mm: '350×350', faceMm: '410×410', spigot: 'Ø198 mm', an: 1.30, cfm: [260,390,520,650,780,910],     pt: AND_SW_PT, th: [[1,4],[3,9],[5,15],[8,23],[10,29],[11,33]], nc: [19,21,29,36,41,46] },
    { size: '400×400 mm', mm: '400×400', faceMm: '460×460', spigot: 'Ø198 mm', an: 1.70, cfm: [340,510,680,850,1020,1190],   pt: AND_SW_PT, th: [[1,5],[3,9],[5,15],[8,24],[11,32],[13,35]], nc: [19,22,30,37,42,46] },
    { size: '450×450 mm', mm: '450×450', faceMm: '510×510', spigot: 'Ø198 mm', an: 2.17, cfm: [435,650,870,1085,1300,1520],  pt: AND_SW_PT, th: [[1,6],[3,10],[5,16],[9,27],[12,35],[13,39]],nc: [19,23,31,37,43,47] },
    { size: '500×500 mm', mm: '500×500', faceMm: '560×560', spigot: 'Ø198 mm', an: 2.67, cfm: [535,800,1070,1335,1600,1870], pt: AND_SW_PT, th: [[1,7],[3,11],[5,17],[9,28],[12,37],[13,41]],nc: [19,24,32,38,44,48] },
    { size: '600×600 mm', mm: '600×600', faceMm: '660×660', spigot: 'Ø248 mm', an: 3.87, cfm: [774,1160,1550,1935,2320,2710],pt: AND_SW_PT, th: [[1,8],[3,12],[5,17],[9,29],[12,38],[13,43]],nc: [21,25,33,38,45,50] }
  ];

  // 4) Linear Slot Diffuser SL50 Horizontal Supply (04 LINEAR SLOT DIFFUSER.pdf p. 11 — CFM per Foot)
  const AND_SLOT_DATA = {
    '1': [
      { size: '1 Slot (1")',  slots: 1, ak: 0.023, cfm: [15,23,30,38,45],   pt: [0.020,0.045,0.080,0.125,0.179], th: [[1,3,7],[3,5,9],[5,8,13],[7,12,19],[10,15,23]],     nc: [14,17,23,27,31] },
      { size: '2 Slots (1")', slots: 2, ak: 0.056, cfm: [15,30,45,60,75],   pt: [0.006,0.026,0.058,0.101,0.160], th: [[3,5,7],[3,9,15],[4,11,20],[7,16,25],[10,21,30]],   nc: [14,14,22,29,33] },
      { size: '3 Slots (1")', slots: 3, ak: 0.090, cfm: [30,45,60,75,90],   pt: [0.013,0.028,0.050,0.078,0.119], th: [[3,5,10],[4,8,15],[5,12,21],[8,16,26],[12,20,31]],  nc: [14,15,22,27,30] },
      { size: '4 Slots (1")', slots: 4, ak: 0.121, cfm: [45,60,75,90,105],  pt: [0.016,0.028,0.044,0.064,0.086], th: [[3,5,13],[4,9,16],[5,11,20],[8,16,25],[10,21,31]],  nc: [14,17,21,25,29] },
      { size: '5 Slots (1")', slots: 5, ak: 0.154, cfm: [60,75,90,105,120], pt: [0.022,0.033,0.048,0.065,0.086], th: [[4,6,14],[6,10,18],[8,12,21],[10,17,26],[11,21,30]],nc: [14,18,21,24,28] },
      { size: '6 Slots (1")', slots: 6, ak: 0.185, cfm: [75,90,105,120,135],pt: [0.026,0.036,0.050,0.065,0.083], th: [[4,7,14],[6,10,18],[8,13,21],[9,17,27],[11,21,31]], nc: [14,19,22,25,27] }
    ],
    '4/5': [
      { size: '1 Slot (4/5")',  slots: 1, ak: 0.018, cfm: [15,23,30,38,45],   pt: [0.031,0.070,0.125,0.195,0.280], th: [[1,4,8],[3,6,10],[5,9,14],[8,13,21],[12,17,26]],    nc: [14,21,29,34,39] },
      { size: '2 Slots (4/5")', slots: 2, ak: 0.045, cfm: [15,30,45,60,75],   pt: [0.010,0.040,0.090,0.158,0.250], th: [[3,5,8],[4,10,17],[5,12,22],[8,18,28],[12,23,33]],  nc: [14,16,27,36,41] },
      { size: '3 Slots (4/5")', slots: 3, ak: 0.072, cfm: [30,45,60,75,90],   pt: [0.020,0.044,0.078,0.122,0.186], th: [[3,5,11],[5,9,18],[6,13,23],[9,18,29],[13,22,34]],  nc: [14,19,27,34,38] },
      { size: '4 Slots (4/5")', slots: 4, ak: 0.097, cfm: [45,60,75,90,105],  pt: [0.025,0.044,0.069,0.100,0.135], th: [[4,6,15],[5,10,18],[6,13,22],[9,18,28],[12,23,34]], nc: [15,21,26,31,36] },
      { size: '5 Slots (4/5")', slots: 5, ak: 0.123, cfm: [60,75,90,105,120], pt: [0.034,0.052,0.075,0.102,0.134], th: [[5,7,16],[7,11,20],[9,14,23],[11,19,29],[13,23,33]],nc: [17,22,26,30,35] },
      { size: '6 Slots (4/5")', slots: 6, ak: 0.148, cfm: [75,90,105,120,135],pt: [0.040,0.057,0.078,0.102,0.130], th: [[5,8,16],[7,11,20],[9,15,24],[10,19,30],[12,23,34]],nc: [18,24,27,31,34] }
    ],
    '3/5': [
      { size: '1 Slot (3/5")',  slots: 1, ak: 0.014, cfm: [15,23,30,38,45],   pt: [0.048,0.109,0.195,0.305,0.438], th: [[1,4,8],[4,7,11],[6,10,15],[9,15,23],[14,19,29]],   nc: [17,26,36,43,49] },
      { size: '2 Slots (3/5")', slots: 2, ak: 0.036, cfm: [15,30,45,60,75],   pt: [0.016,0.063,0.141,0.247,0.391], th: [[3,6,9],[5,11,19],[6,13,25],[10,20,30],[14,25,37]], nc: [18,20,34,45,51] },
      { size: '3 Slots (3/5")', slots: 3, ak: 0.058, cfm: [30,45,60,75,90],   pt: [0.031,0.069,0.122,0.191,0.281], th: [[4,6,12],[6,10,20],[7,15,25],[10,20,32],[15,24,36]],nc: [16,24,34,43,48] },
      { size: '4 Slots (3/5")', slots: 4, ak: 0.078, cfm: [45,60,75,90,105],  pt: [0.039,0.069,0.108,0.156,0.211], th: [[5,7,17],[6,11,19],[7,15,24],[10,20,30],[14,25,37]],nc: [19,26,33,39,45] },
      { size: '5 Slots (3/5")', slots: 5, ak: 0.098, cfm: [60,75,90,105,120], pt: [0.053,0.081,0.117,0.159,0.209], th: [[6,8,18],[8,13,22],[10,16,25],[13,21,32],[15,25,36]],nc: [21,28,33,38,44] },
      { size: '6 Slots (3/5")', slots: 6, ak: 0.118, cfm: [75,90,105,120,135],pt: [0.063,0.089,0.122,0.159,0.203], th: [[6,10,18],[8,12,23],[10,17,27],[11,21,33],[13,25,37]],nc: [23,30,34,39,43] }
    ]
  };

  // 5) Linear Bar Grille LBG 0° 13mm spacing (06 LINEAR BAR.pdf p. 11 — per 1 m length; Ps converted mmH2O -> in.WG *0.03937; Throw in meters!)
  const MM2IN = 0.03937;
  const AND_BAR = [
    { size: '50 mm عرض',  mm: '50',  faceMm: '114', an: 0.039 * 10.7639, cfm: [169,213,255,297,339,381,423],   pt: [0.14,0.20,0.20,0.23,0.29,0.37,0.45].map(x=>x*MM2IN), thM: [[2.7,4.1,5.6],[3.5,4.4,6.2],[4.1,5.1,7.1],[4.5,5.5,7.9],[4.9,5.8,8.2],[5.4,6.4,9.4],[5.4,6.8,9.7]],     nc: [14,14,14,17,22,25,31] },
    { size: '100 mm عرض', mm: '100', faceMm: '164', an: 0.059 * 10.7639, cfm: [275,346,413,483,550,620,689],   pt: [0.15,0.20,0.20,0.28,0.36,0.46,0.56].map(x=>x*MM2IN), thM: [[3.5,4.6,7.1],[4.1,5.3,7.8],[4.8,5.9,8.5],[5.3,6.3,9.2],[5.8,7.2,10.1],[6.4,8.1,11.4],[6.9,8.6,12.5]],  nc: [14,14,15,18,23,27,32] },
    { size: '150 mm عرض', mm: '150', faceMm: '214', an: 0.078 * 10.7639, cfm: [373,466,559,653,745,838,932],   pt: [0.15,0.19,0.23,0.33,0.42,0.54,0.65].map(x=>x*MM2IN), thM: [[4.2,5.7,8.3],[4.7,6.2,9.1],[5.5,7.0,10.2],[6.2,7.7,10.9],[6.9,8.7,11.6],[7.4,9.3,13.1],[7.8,9.8,14.0]],nc: [14,14,16,18,34,37,42] },
    { size: '200 mm عرض', mm: '200', faceMm: '264', an: 0.097 * 10.7639, cfm: [470,589,706,824,940,1059,1175], pt: [0.16,0.20,0.29,0.36,0.49,0.60,0.84].map(x=>x*MM2IN), thM: [[4.6,6.2,9.0],[5.3,6.9,10.1],[6.4,7.8,11.3],[7.1,8.5,12.3],[7.9,9.5,13.1],[8.4,10.4,14.5],[9.0,11.0,15.9]],nc: [14,16,17,21,26,32,36] },
    { size: '250 mm عرض', mm: '250', faceMm: '314', an: 0.116 * 10.7639, cfm: [567,709,851,994,1135,1277,1420],pt: [0.19,0.23,0.32,0.40,0.53,0.71,0.87].map(x=>x*MM2IN), thM: [[5.1,6.8,10.0],[5.6,7.8,11.0],[6.7,8.5,12.1],[7.6,9.4,13.4],[8.6,10.3,14.4],[9.0,11.0,15.9],[9.6,11.9,17.5]],nc: [14,16,21,27,31,35,40] },
    { size: '300 mm عرض', mm: '300', faceMm: '364', an: 0.136 * 10.7639, cfm: [686,857,1029,1200,1372,1543,1715],pt:[0.19,0.28,0.33,0.44,0.59,0.78,0.94].map(x=>x*MM2IN), thM: [[5.3,7.5,10.8],[6.2,8.4,11.8],[7.2,9.4,13.0],[8.4,10.5,14.4],[9.2,11.2,15.4],[9.6,12.2,17.0],[10.2,13.0,18.6]],nc: [14,18,25,30,33,37,42] }
  ];

  // 6) Register / Grille SG1 & SG2 (07 REGISTER.pdf pp. 12-14)
  const AND_REG_TP = {
    '0':    [0.015,0.026,0.041,0.059,0.081,0.106,0.165,0.238,0.324],
    '22.5': [0.017,0.030,0.047,0.068,0.093,0.122,0.190,0.274,0.373],
    '45':   [0.026,0.046,0.072,0.103,0.142,0.186,0.289,0.417,0.567]
  };
  const AND_REG = [
    { size: '6×6"',   alt: '8×4" / 10×4"',   mm: '150×150', faceMm: '215×215', an: 0.20, cfm: [60,80,100,120,140,160,200,240,280],       th0: [[5,7,13],[7,9,16],[8,12,18],[10,14,20],[11,15,21],[12,16,23],[15,18,25],[16,20,27],[17,21,30]],     nc: [14,14,14,14,19,23,29,35,40] },
    { size: '10×6"',  alt: '12×5" / 16×4"',  mm: '250×150', faceMm: '315×215', an: 0.35, cfm: [105,140,175,210,245,280,350,420,490],     th0: [[6,9,18],[9,13,21],[10,16,24],[12,19,26],[15,20,28],[17,21,30],[20,23,33],[21,25,36],[22,27,39]],    nc: [14,14,11,16,21,25,31,37,42] },
    { size: '12×6"',  alt: '18×4"',          mm: '300×150', faceMm: '365×215', an: 0.42, cfm: [126,168,210,252,294,336,420,504,588],     th0: [[6,9,19],[9,14,22],[11,16,25],[13,19,27],[16,21,30],[18,22,32],[19,24,34],[21,28,38],[23,29,41]],    nc: [14,14,12,17,22,26,32,38,43] },
    { size: '12×8"',  alt: '16×6" / 24×4"',  mm: '300×200', faceMm: '365×265', an: 0.58, cfm: [174,232,290,348,406,464,580,696,812],     th0: [[7,11,21],[10,15,24],[12,19,27],[15,21,30],[17,23,32],[20,24,34],[22,27,38],[24,30,42],[26,32,45]],  nc: [14,14,14,19,24,28,34,40,45] },
    { size: '12×10"', alt: '20×6" / 24×5"',  mm: '300×250', faceMm: '365×315', an: 0.74, cfm: [222,296,370,444,518,592,740,888,1036],    th0: [[8,13,24],[11,17,27],[14,21,31],[17,24,33],[20,26,36],[22,27,39],[25,31,43],[27,33,48],[30,36,51]],  nc: [14,14,15,20,25,29,35,41,46] },
    { size: '18×10"', alt: '30×6"',          mm: '450×250', faceMm: '515×315', an: 1.13, cfm: [339,452,565,678,791,904,1130,1356,1582],  th0: [[9,15,29],[14,20,33],[17,25,36],[20,29,40],[24,30,43],[27,33,46],[30,36,51],[33,40,57],[35,43,61]],  nc: [14,10,17,22,27,31,37,43,48] },
    { size: '24×10"', alt: '20×12" / 30×8"', mm: '600×250', faceMm: '665×315', an: 1.52, cfm: [456,608,760,912,1064,1216,1520,1824,2128],th0: [[12,19,35],[16,25,41],[21,32,45],[25,35,50],[29,38,53],[34,41,57],[37,45,64],[41,50,70],[43,53,76]], nc: [14,11,18,23,28,32,38,44,49] },
    { size: '24×12"', alt: '30×10" / 36×8"', mm: '600×300', faceMm: '665×365', an: 1.85, cfm: [555,740,925,1110,1295,1480,1850,2220,2590],th0:[[12,20,38],[18,27,44],[22,33,48],[27,38,54],[32,40,58],[36,44,62],[40,48,69],[44,54,76],[48,58,82]], nc: [14,12,19,24,29,33,39,45,50] },
    { size: '24×16"', alt: '32×12"',         mm: '600×400', faceMm: '665×465', an: 2.50, cfm: [750,1000,1250,1500,1750,2000,2500,3000,3500],th0:[[14,24,45],[22,32,52],[27,40,58],[32,45,64],[37,49,68],[43,52,74],[48,58,82],[52,64,90],[56,68,97]],nc: [14,13,20,25,30,34,40,46,51] },
    { size: '30×18"', alt: '34×16" / 40×14"',mm: '750×450', faceMm: '815×515', an: 3.54, cfm: [1062,1416,1770,2124,2478,2832,3540,4248,4956],th0:[[18,28,53],[25,37,61],[31,47,69],[37,53,75],[44,57,81],[50,61,86],[56,69,97],[61,75,106],[66,81,115]],nc:[14,14,21,26,31,35,41,47,52] },
    { size: '36×18"', alt: '40×16" / 46×14"',mm: '900×450', faceMm: '965×515', an: 4.29, cfm: [1287,1716,2145,2574,3003,3432,4290,5148,6006],th0:[[19,31,58],[28,42,68],[35,52,75],[42,58,83],[48,63,89],[55,68,95],[61,75,106],[68,83,117],[73,89,125]],nc:[14,15,22,27,32,36,42,48,53] }
  ];


  // 7a) Disc Valve Aluminum ADV (16 Disc valve.pdf p. 7 — Extract L/s -> CFM, PD Pa -> in.WG)
  const AND_DISC_ADV = [
    { size: 'Ø100 mm (4")', mm: 'Ø100', faceMm: 'Ø139', an: 0.085, cfm: [21,32,42],                    pt: [8,16,26].map(x=>x/249.09),                       nc: [14,16,20] },
    { size: 'Ø125 mm (5")', mm: 'Ø125', faceMm: 'Ø160', an: 0.132, cfm: [42,53,64,85,106],             pt: [15,24,34,60,93].map(x=>x/249.09),                nc: [14,15,20,34,35] },
    { size: 'Ø150 mm (6")', mm: 'Ø150', faceMm: 'Ø192', an: 0.190, cfm: [53,64,85,106],                pt: [11,15,25,39].map(x=>x/249.09),                   nc: [14,15,20,27] },
    { size: 'Ø160 mm',      mm: 'Ø160', faceMm: 'Ø196', an: 0.216, cfm: [42,53,64,85,106],             pt: [11,16,23,41,64].map(x=>x/249.09),                nc: [14,16,20,25,30] },
    { size: 'Ø200 mm (8")', mm: 'Ø200', faceMm: 'Ø232', an: 0.338, cfm: [106,127,148,170,191,212,233,254], pt: [9,13,20,22,29,40,43,50].map(x=>x/249.09),    nc: [14,14,17,20,24,27,32,35] }
  ];
  // 7b) Disc Valve Plastic PDV (16 Disc valve.pdf p. 5)
  const AND_DISC_PDV = [
    { size: 'Ø6" (150 mm)',  mm: 'Ø150', faceMm: 'Ø260', an: 0.196, cfm: [79,98,118,137,157,177,196,236,275,314],     pt: [0.034,0.053,0.076,0.103,0.134,0.169,0.209,0.300,0.407,0.531], th: [[1,2,3],[2,2,5],[2,3,7],[3,4,9],[3,5,10],[4,6,12],[4,7,13],[6,9,14],[7,11,15],[8,13,17]],     nc: [14,14,14,14,16,21,24,30,36,41] },
    { size: 'Ø8" (200 mm)',  mm: 'Ø200', faceMm: 'Ø320', an: 0.349, cfm: [140,175,209,244,279,314,349,419,489,559],   pt: [0.033,0.052,0.075,0.104,0.136,0.174,0.216,0.315,0.432,0.569], th: [[1,2,3],[2,2,5],[2,3,8],[3,4,10],[3,5,12],[4,7,13],[4,8,15],[6,11,17],[7,14,19],[9,18,21]],   nc: [14,14,14,14,17,21,25,33,40,46] },
    { size: 'Ø10" (250 mm)', mm: 'Ø250', faceMm: 'Ø390', an: 0.545, cfm: [218,273,327,382,436,491,545,654,764,873],   pt: [0.048,0.074,0.106,0.143,0.185,0.232,0.285,0.405,0.546,0.707], th: [[1,2,5],[2,2,6],[2,3,8],[3,4,10],[3,6,13],[4,8,13],[5,9,14],[6,15,20],[8,16,21],[10,19,22]],  nc: [14,14,14,14,15,20,23,28,34,37] },
    { size: 'Ø12" (300 mm)', mm: 'Ø300', faceMm: 'Ø450', an: 0.785, cfm: [314,393,471,550,628,707,785,942,1100,1257], pt: [0.047,0.073,0.104,0.141,0.184,0.233,0.287,0.411,0.558,0.727], th: [[2,4,9],[2,6,11],[3,7,13],[4,8,14],[5,9,15],[6,10,17],[7,11,18],[9,13,19],[12,15,21],[14,18,22]], nc: [14,14,14,14,17,20,22,28,33,37] },
    { size: 'Ø14" (350 mm)', mm: 'Ø350', faceMm: 'Ø500', an: 1.070, cfm: [428,535,641,748,855,962,1069,1283,1497,1710],pt:[0.051,0.080,0.116,0.159,0.209,0.265,0.328,0.476,0.651,0.854], th: [[4,7,14],[5,9,16],[6,10,17],[7,12,18],[9,13,20],[10,14,21],[11,15,21],[14,18,23],[17,20,24],[20,22,25]], nc: [14,14,16,20,24,28,36,43,49,54] },
    { size: 'Ø16" (400 mm)', mm: 'Ø400', faceMm: 'Ø550', an: 1.400, cfm: [559,698,838,977,1117,1257,1396,1676,1955,2234],pt:[0.058,0.090,0.130,0.177,0.232,0.293,0.362,0.522,0.711,0.929], th: [[6,8,12],[7,10,16],[9,12,18],[10,14,21],[12,15,23],[13,17,25],[14,19,26],[17,22,29],[20,25,31],[22,28,33]], nc: [14,14,14,14,15,19,25,30,35,41] }
  ];

  // 8) Jet Nozzle JND (12 jet nozzel.pdf p. 8 — 1 Element, Throw ft @ 50 FPM)
  const AND_JET = [
    { size: 'Ø200 mm (8")',  mm: 'Ø200', faceMm: '300×300', an: 0.349, cfm: [200,300,400,500,600],                                 pt: [0.07,0.14,0.24,0.36,0.50],                                 th: [[19],[28],[37],[46],[55]],                                                     nc: [23,31,37,41,45] },
    { size: 'Ø250 mm (10")', mm: 'Ø250', faceMm: '350×350', an: 0.545, cfm: [300,400,500,600,700,800,900,1000],                    pt: [0.05,0.08,0.12,0.17,0.22,0.29,0.35,0.43],                  th: [[22],[29],[37],[44],[51],[59],[66],[73]],                                      nc: [22,27,32,35,38,41,43,46] },
    { size: 'Ø300 mm (12")', mm: 'Ø300', faceMm: '400×400', an: 0.785, cfm: [300,400,500,600,700,800,900,1000,1200,1400],          pt: [0.02,0.04,0.06,0.08,0.11,0.14,0.17,0.21,0.29,0.38],        th: [[18],[24],[29],[36],[42],[48],[54],[61],[73],[85]],                            nc: [14,21,26,29,32,35,37,39,43,46] },
    { size: 'Ø350 mm (14")', mm: 'Ø350', faceMm: '450×450', an: 1.070, cfm: [400,500,600,700,800,900,1000,1200,1400,1600,1800,2000],pt:[0.02,0.03,0.04,0.05,0.07,0.09,0.11,0.12,0.16,0.21,0.26,0.31],th: [[22],[27],[33],[38],[44],[49],[55],[66],[77],[88],[99],[110]],                 nc: [15,20,23,25,28,30,33,35,39,41,44,46] }
  ];

  // 9) Ball Jet Nozzle BJN (13 ball jet.pdf p. 5 Table 1 @ 0.25 m/s end vel, m3/h->CFM, Pa->in.WG, Throw m)
  const AND_BALLJET = [
    { size: 'Ø160 mm', mm: 'Ø160', faceMm: 'Ø198', an: 0.005*10.7639, cfm: [100,125,160,200,250].map(x=>x/1.699),   pt: [18.5,22.8,56,82,116].map(x=>x/249.09), thM: [[10.7],[13.5],[17.4],[22.2],[27.3]], nc: [26,30,34,39,43] },
    { size: 'Ø200 mm', mm: 'Ø200', faceMm: 'Ø260', an: 0.009*10.7639, cfm: [160,200,250,320,400].map(x=>x/1.699),   pt: [10,21,54,82,116].map(x=>x/249.09),     thM: [[12.7],[16.0],[20.0],[25.7],[32.2]], nc: [30,33,38,41,45] },
    { size: 'Ø250 mm', mm: 'Ø250', faceMm: 'Ø303', an: 0.0145*10.7639,cfm: [250,320,400,500,630].map(x=>x/1.699),   pt: [11,22,55,81,116].map(x=>x/249.09),     thM: [[12.9],[16.9],[25.2],[31.5],[37.5]], nc: [29,34,39,42,46] },
    { size: 'Ø315 mm', mm: 'Ø315', faceMm: 'Ø382', an: 0.023*10.7639, cfm: [400,500,630,800,1000].map(x=>x/1.699),  pt: [12.8,21,46,68,94].map(x=>x/249.09),    thM: [[16.0],[20.0],[25.0],[30.2],[37.0]], nc: [26,34,38,42,46] },
    { size: 'Ø400 mm', mm: 'Ø400', faceMm: 'Ø487', an: 0.0415*10.7639,cfm: [630,800,1000,1250,1600].map(x=>x/1.699),pt: [8,17,31,58,80].map(x=>x/249.09),       thM: [[17.6],[22.2],[28.4],[34.0],[40.0]], nc: [32,36,39,43,46] }
  ];

  // 10a) Airfoil External Louver LAF 1 (10 Louver.pdf p. 10)
  const AND_LOUVER_V = [200,300,400,500,600,700,800,900,1000,1200,1400];
  const AND_LOUVER_PT_IN  = [0.007,0.017,0.029,0.047,0.065,0.094,0.121,0.150,0.184,0.269,0.371];
  const AND_LOUVER_PT_EXH = [0.005,0.011,0.019,0.031,0.044,0.063,0.081,0.101,0.123,0.180,0.249];
  const AND_LOUVER_SIZES = [
    { size: '12×12"', mm: '300×300', faceMm: '364×364', ae: 0.300 },
    { size: '16×16"', mm: '400×400', faceMm: '464×464', ae: 0.567 },
    { size: '20×20"', mm: '500×500', faceMm: '564×564', ae: 0.930 },
    { size: '24×24"', mm: '600×600', faceMm: '664×664', ae: 1.380 },
    { size: '30×24"', mm: '750×600', faceMm: '814×664', ae: 1.740 },
    { size: '30×30"', mm: '750×750', faceMm: '814×814', ae: 2.230 },
    { size: '36×30"', mm: '900×750', faceMm: '964×814', ae: 2.680 },
    { size: '36×36"', mm: '900×900', faceMm: '964×964', ae: 3.270 },
    { size: '48×36"', mm: '1200×900',faceMm: '1264×964',ae: 4.400 },
    { size: '48×48"', mm: '1200×1200',faceMm:'1264×1264',ae: 5.950 },
    { size: '60×48"', mm: '1500×1200',faceMm:'1564×1264',ae: 7.450 },
    { size: '72×60"', mm: '1800×1500',faceMm:'1864×1564',ae: 11.20 }
  ];
  // 10b) Door Transfer Grille TGV (10 Louver.pdf p. 14)
  const AND_TGV_V  = [300,400,450,500,550,600,650,700,750,800];
  const AND_TGV_PS = [0.021,0.035,0.044,0.053,0.065,0.076,0.089,0.103,0.115,0.125];
  const AND_TGV_SIZES = [
    { size: '12×6"',  mm: '300×150', faceMm: '362×212', ae: 0.18 },
    { size: '16×6"',  mm: '400×150', faceMm: '462×212', ae: 0.25 },
    { size: '18×8"',  mm: '450×200', faceMm: '512×262', ae: 0.40 },
    { size: '24×8"',  mm: '600×200', faceMm: '662×262', ae: 0.55 },
    { size: '24×10"', mm: '600×250', faceMm: '662×312', ae: 0.70 },
    { size: '24×12"', mm: '600×300', faceMm: '662×362', ae: 0.86 },
    { size: '24×16"', mm: '600×400', faceMm: '662×462', ae: 1.18 },
    { size: '24×24"', mm: '600×600', faceMm: '662×662', ae: 1.78 },
    { size: '30×24"', mm: '750×600', faceMm: '812×662', ae: 2.28 },
    { size: '30×30"', mm: '750×750', faceMm: '812×812', ae: 2.88 }
  ];

  // 11) Sand Trap Louver SSL / ASL (11 sand trap Louver.pdf pp. 8-10 — max free area vel 600 FPM; 0.151 in.WG @ 600 FPM)
  const AND_SAND = [
    { size: '16×16" (Neck 300×300)',   mm: '300×300',   faceMm: '406×406',   ae: 0.31 },
    { size: '24×24" (Neck 500×500)',   mm: '500×500',   faceMm: '610×610',   ae: 0.79 },
    { size: '28×28" (Neck 600×600)',   mm: '600×600',   faceMm: '711×711',   ae: 1.27 },
    { size: '36×36" (Neck 800×800)',   mm: '800×800',   faceMm: '914×914',   ae: 2.13 },
    { size: '40×40" (Neck 900×900)',   mm: '900×900',   faceMm: '1016×1016', ae: 2.87 },
    { size: '48×48" (Neck 1100×1100)', mm: '1100×1100', faceMm: '1219×1219', ae: 4.43 },
    { size: '52×52" (Neck 1200×1200)', mm: '1200×1200', faceMm: '1321×1321', ae: 5.12 },
    { size: '60×60" (Neck 1400×1400)', mm: '1400×1400', faceMm: '1524×1524', ae: 6.94 },
    { size: '68×68" (Neck 1600×1600)', mm: '1600×1600', faceMm: '1727×1727', ae: 9.62 },
    { size: '76×76" (Neck 1800×1800)', mm: '1800×1800', faceMm: '1930×1930', ae: 11.82 },
    { size: '84×84" (Neck 2000×2000)', mm: '2000×2000', faceMm: '2134×2134', ae: 13.92 },
    { size: '92×92" (Neck 2200×2200)', mm: '2200×2200', faceMm: '2337×2337', ae: 16.87 },
    { size: '100×100" (Neck 2400×2400)',mm:'2400×2400', faceMm: '2540×2540', ae: 19.72 }
  ];

  let outTab = 'square';
  let outOverrideIdx = null;
  let lastOutSummary = '';

  function interpArray(xs, ys, x) {
    const n = xs.length;
    if (x <= xs[0]) return { val: ys[0] * Math.max(0.1, x / xs[0]), below: true, above: false };
    if (x >= xs[n - 1]) {
      const slope = (ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2]);
      return { val: ys[n - 1] + slope * (x - xs[n - 1]), below: false, above: true };
    }
    for (let i = 0; i < n - 1; i++) {
      if (x >= xs[i] && x <= xs[i + 1]) {
        const t = (x - xs[i]) / (xs[i + 1] - xs[i]);
        return { val: ys[i] + t * (ys[i + 1] - ys[i]), below: false, above: false };
      }
    }
    return { val: ys[n - 1], below: false, above: false };
  }

  function evalOutletRow(row, cfmLookup, mult, minNcFloor, ptArrOverride, thArrOverride) {
    const ptArr = ptArrOverride || row.pt;
    const thSrc = thArrOverride || row.th || row.thM || null;
    const ptR = interpArray(row.cfm, ptArr, cfmLookup);
    const ncR = interpArray(row.cfm, row.nc, cfmLookup);
    let ptVal = ptR.val;
    if (ptR.below) ptVal = ptArr[0] * Math.pow(cfmLookup / row.cfm[0], 2);
    else if (ptR.above) ptVal = ptArr[ptArr.length - 1] * Math.pow(cfmLookup / row.cfm[row.cfm.length - 1], 2);

    let ncVal = ncR.val;
    if (ncR.below) ncVal = Math.min(row.nc[0], minNcFloor);
    else if (ncR.above) ncVal = row.nc[row.nc.length - 1] + 50 * Math.log10(cfmLookup / row.cfm[row.cfm.length - 1]);

    let thArr = null;
    if (thSrc) {
      const dim = thSrc[0].length;
      thArr = [];
      for (let d = 0; d < dim; d++) {
        const col = thSrc.map(r => r[d]);
        const r = interpArray(row.cfm, col, cfmLookup);
        thArr.push(Math.max(0.3, r.val * mult));
      }
    }
    const vn = row.an ? (cfmLookup / row.an) : (row.ak ? (cfmLookup / row.ak) : 0);
    return { vn, pt: Math.max(0.002, ptVal), nc: ncVal, th: thArr, overMax: cfmLookup > row.cfm[row.cfm.length - 1] };
  }

  function getOutletLiveSvg(type, row, extra) {
    if (type === 'square') {
      const { way, isSupply } = extra;
      const arrows = [];
      if (isSupply) {
        if (['4','3','2','1'].includes(way)) arrows.push('<path d="M188 100 L216 100" stroke="var(--primary)" stroke-width="2.5"/><polygon points="220,100 212,95 212,105" fill="var(--primary)"/>');
        if (['4','3','2'].includes(way)) arrows.push('<path d="M52 100 L24 100" stroke="var(--primary)" stroke-width="2.5"/><polygon points="20,100 28,95 28,105" fill="var(--primary)"/>');
        if (['4','3'].includes(way)) arrows.push('<path d="M120 32 L120 12" stroke="var(--primary)" stroke-width="2.5"/><polygon points="120,8 115,16 125,16" fill="var(--primary)"/>');
        if (way === '4') arrows.push('<path d="M120 168 L120 188" stroke="var(--primary)" stroke-width="2.5"/><polygon points="120,192 115,184 125,184" fill="var(--primary)"/>');
      } else {
        arrows.push('<text x="120" y="192" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--info)">سحب راجع (Return Air)</text>');
      }
      return `<div style="margin:8px 0;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;"><svg viewBox="0 0 560 205" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <defs><linearGradient id="sqF" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="var(--surface)"/><stop offset="100%" stop-color="var(--surface-2)"/></linearGradient><linearGradient id="sqB" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="var(--surface-2)"/><stop offset="100%" stop-color="var(--border)"/></linearGradient></defs>
        <rect x="52" y="32" width="136" height="136" rx="4" fill="url(#sqF)" stroke="var(--text-muted)" stroke-width="2"/>
        <rect x="64" y="44" width="112" height="112" fill="url(#sqB)" stroke="var(--text-muted)" stroke-width="1.3"/>
        <rect x="77" y="57" width="86" height="86" fill="url(#sqF)" stroke="var(--text-muted)" stroke-width="1.3"/>
        <rect x="90" y="70" width="60" height="60" fill="url(#sqB)" stroke="var(--text-muted)" stroke-width="1.3"/>
        <rect x="103" y="83" width="34" height="34" fill="url(#sqF)" stroke="var(--text-muted)" stroke-width="1.2"/>
        <line x1="52" y1="32" x2="103" y2="83" stroke="var(--text-muted)" stroke-width="1" opacity="0.7"/><line x1="188" y1="32" x2="137" y2="83" stroke="var(--text-muted)" stroke-width="1" opacity="0.7"/>
        <line x1="52" y1="168" x2="103" y2="117" stroke="var(--text-muted)" stroke-width="1" opacity="0.7"/><line x1="188" y1="168" x2="137" y2="117" stroke="var(--text-muted)" stroke-width="1" opacity="0.7"/>
        ${arrows.join('')}
        <text x="120" y="24" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">منظور أمامي (${isSupply ? way + '-Way' : 'Return'})</text>
        <text x="395" y="24" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">قطاع جانبي — أبعاد الأندلسية (SCD 1/2)</text>
        <line x1="330" y1="44" x2="460" y2="44" stroke="var(--primary)" stroke-width="1.5"/><text x="395" y="39" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">Neck: ${row.size} (${row.mm} mm)</text>
        <path d="M330 50 L330 96 L285 132 L265 132 L265 138 L302 138 M460 50 L460 96 L505 132 L525 132 L525 138 L488 138" fill="none" stroke="var(--text-muted)" stroke-width="2.5"/>
        <path d="M348 86 L320 132 M368 86 L348 132 M388 86 L378 132 M402 86 L412 132 M422 86 L442 132 M442 86 L470 132" stroke="var(--text-muted)" stroke-width="2"/>
        <line x1="250" y1="138" x2="540" y2="138" stroke="var(--border)" stroke-width="1.5" stroke-dasharray="4,3"/>
        <line x1="265" y1="162" x2="525" y2="162" stroke="var(--accent)" stroke-width="1.8"/><text x="395" y="182" text-anchor="middle" font-size="11" font-weight="800" fill="var(--accent)">Face Size: ${row.faceMm} mm (Neck + 148 mm)</text>
      </svg></div>`;
    }
    if (type === 'round') {
      return `<div style="margin:8px 0;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;"><svg viewBox="0 0 560 205" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <defs><radialGradient id="rndC" cx="42%" cy="38%" r="60%"><stop offset="0%" stop-color="var(--surface)"/><stop offset="70%" stop-color="var(--surface-2)"/><stop offset="100%" stop-color="var(--border)"/></radialGradient></defs>
        <text x="120" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">منظور أمامي (توزيع 360°)</text>
        <circle cx="120" cy="105" r="68" fill="url(#rndC)" stroke="var(--text-muted)" stroke-width="2"/><circle cx="120" cy="105" r="53" fill="none" stroke="var(--text-muted)" stroke-width="2.2"/><circle cx="120" cy="105" r="39" fill="url(#rndC)" stroke="var(--text-muted)" stroke-width="2"/><circle cx="120" cy="105" r="25" fill="none" stroke="var(--text-muted)" stroke-width="1.8"/><circle cx="120" cy="105" r="12" fill="var(--surface)" stroke="var(--text-muted)" stroke-width="1.5"/>
        <path d="M192 105 L212 105 M48 105 L28 105 M120 33 L120 15 M120 177 L120 194" stroke="var(--primary)" stroke-width="2.2"/>
        <text x="395" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">قطاع جانبي — أبعاد الدائري (الأندلسية)</text>
        <line x1="335" y1="44" x2="455" y2="44" stroke="var(--primary)" stroke-width="1.5"/><text x="395" y="39" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">Neck: ${row.size} (${row.mm} mm)</text>
        <path d="M335 50 L335 90 L275 130 L262 130 L262 136 L286 136 M455 50 L455 90 L515 130 L528 130 L528 136 L504 136" fill="none" stroke="var(--text-muted)" stroke-width="2.5"/>
        <path d="M352 92 L310 134 M370 96 L338 134 M388 100 L368 134 M402 100 L422 134 M420 96 L452 134 M438 92 L480 134" stroke="var(--text-muted)" stroke-width="2"/><line x1="376" y1="134" x2="414" y2="134" stroke="var(--text-muted)" stroke-width="2.5"/>
        <line x1="250" y1="136" x2="540" y2="136" stroke="var(--border)" stroke-width="1.5" stroke-dasharray="4,3"/>
        <line x1="262" y1="162" x2="528" y2="162" stroke="var(--accent)" stroke-width="1.8"/><text x="395" y="182" text-anchor="middle" font-size="11" font-weight="800" fill="var(--accent)">Face Size: ${row.faceMm} mm (Neck + 125 mm)</text>
      </svg></div>`;
    }
    if (type === 'swirl') {
      let blades = '';
      for (let i = 0; i < 16; i++) {
        const a = (i * 22.5) * Math.PI / 180;
        const x1 = 120 + Math.cos(a) * 20, y1 = 104 + Math.sin(a) * 20;
        const x2 = 120 + Math.cos(a + 0.28) * 56, y2 = 104 + Math.sin(a + 0.28) * 56;
        blades += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--text)" stroke-width="3.2" stroke-linecap="round"/>`;
      }
      return `<div style="margin:8px 0;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;"><svg viewBox="0 0 560 198" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <text x="120" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">منظور أمامي — Swirl Vortex</text>
        <rect x="52" y="36" width="136" height="136" rx="6" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/>
        ${blades}<circle cx="120" cy="104" r="14" fill="var(--surface)" stroke="var(--text-muted)" stroke-width="1.5"/>
        <text x="395" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">قطاع Plenum Box — AND-GI-SQSW</text>
        <rect x="315" y="48" width="160" height="86" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/>
        <rect x="475" y="66" width="32" height="44" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="2"/>
        <text x="492" y="58" text-anchor="middle" font-size="10" font-weight="800" fill="var(--primary)">Spigot ${row.spigot}</text>
        <rect x="292" y="134" width="206" height="12" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/>
        <text x="395" y="168" text-anchor="middle" font-size="11" font-weight="800" fill="var(--accent)">Face: ${row.faceMm} mm · Listed: ${row.size}</text>
      </svg></div>`;
    }
    if (type === 'slot') {
      const n = row.slots || 2;
      let slotBars = '';
      const totalH = n * 16 + 16;
      const y0 = 100 - totalH / 2;
      for (let i = 0; i < n; i++) {
        slotBars += `<rect x="44" y="${y0 + 8 + i * 16}" width="212" height="9" rx="2" fill="var(--text)"/>`;
      }
      return `<div style="margin:8px 0;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;"><svg viewBox="0 0 560 185" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <text x="150" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">منظور أمامي — Linear Slot (${n} Slots)</text>
        <rect x="30" y="${y0}" width="240" height="${totalH}" rx="4" fill="var(--surface)" stroke="var(--text-muted)" stroke-width="2"/>
        ${slotBars}
        <text x="150" y="170" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--primary)">الطول L = ${extra.lenM} m · عرض الفتحة ${extra.slotW}"</text>
        <text x="420" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">قطاع Plenum + Deflector (SL50)</text>
        <rect x="360" y="44" width="120" height="72" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/>
        <rect x="342" y="116" width="156" height="16" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/>
        <path d="M370 132 L330 156 M470 132 L510 156" stroke="var(--primary)" stroke-width="2.2" stroke-dasharray="4,2"/>
        <text x="420" y="170" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--accent)">Plenum 24G معزول داخلياً (صوت + حرارة)</text>
      </svg></div>`;
    }
    if (type === 'bar') {
      let bars = '';
      for (let i = 0; i < 7; i++) bars += `<line x1="40" y1="${58 + i * 12}" x2="260" y2="${58 + i * 12}" stroke="var(--text-muted)" stroke-width="3"/>`;
      return `<div style="margin:8px 0;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;"><svg viewBox="0 0 560 185" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <text x="150" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">منظور أمامي — Linear Bar Grille (0°)</text>
        <rect x="30" y="46" width="240" height="96" rx="4" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2.2"/>
        ${bars}
        <text x="415" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">أبعاد LBG 0° (الأندلسية)</text>
        <rect x="330" y="64" width="170" height="58" rx="6" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="2"/>
        <text x="415" y="88" text-anchor="middle" font-size="12" font-weight="800" fill="var(--primary)">Neck: ${row.mm} mm × ${extra.lenM} m</text>
        <text x="415" y="108" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--accent)">Face Width: ${row.faceMm} mm (Neck + 64mm)</text>
        <text x="280" y="168" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-muted)">ريش ألومنيوم مسحوب بمسافة 13mm · أقصى طول قطعة واحدة 1.8m</text>
      </svg></div>`;
    }
    if (type === 'disc') {
      return `<div style="margin:8px 0;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;"><svg viewBox="0 0 560 185" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <defs><radialGradient id="dvG" cx="40%" cy="35%" r="60%"><stop offset="0%" stop-color="var(--surface)"/><stop offset="100%" stop-color="var(--surface-2)"/></radialGradient></defs>
        <text x="120" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">منظور أمامي — Disc Valve</text>
        <circle cx="120" cy="100" r="60" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/><circle cx="120" cy="100" r="46" fill="var(--text-muted)"/><circle cx="120" cy="100" r="36" fill="url(#dvG)" stroke="var(--text-muted)" stroke-width="1.8"/>
        <text x="390" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">قطاع جانبي — معايرة باللف (Fully Open)</text>
        <rect x="330" y="42" width="120" height="58" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/>
        <line x1="390" y1="42" x2="390" y2="128" stroke="var(--text-muted)" stroke-width="2.5"/>
        <polygon points="340,128 440,128 425,116 355,116" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/>
        <text x="390" y="158" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">Neck: ${row.mm} mm · Face: ${row.faceMm} mm</text>
      </svg></div>`;
    }
    if (type === 'jet' || type === 'balljet') {
      return `<div style="margin:8px 0;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;"><svg viewBox="0 0 560 185" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <defs><radialGradient id="jetG" cx="40%" cy="35%" r="60%"><stop offset="0%" stop-color="var(--surface)"/><stop offset="100%" stop-color="var(--border)"/></radialGradient></defs>
        <text x="125" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">${type === 'balljet' ? 'Ball Jet Nozzle (BJN)' : 'Jet Nozzle (JND)'}</text>
        <circle cx="125" cy="100" r="60" fill="url(#jetG)" stroke="var(--text-muted)" stroke-width="2"/><circle cx="125" cy="100" r="36" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/><circle cx="125" cy="100" r="18" fill="var(--text)"/>
        <text x="395" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">قذف بعيد للقاعات العالية (±30°)</text>
        <polygon points="290,74 345,86 345,114 290,126" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2"/>
        <path d="M350 100 L520 100 M350 92 L515 74 M350 108 L515 126" stroke="var(--primary)" stroke-width="2" stroke-dasharray="5,3"/>
        <text x="395" y="158" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">Neck: ${row.size} · Face: ${row.faceMm} mm</text>
      </svg></div>`;
    }
    if (type === 'louver' || type === 'sandtrap') {
      let blades = '';
      if (type === 'sandtrap') {
        for (let i = 0; i < 6; i++) blades += `<rect x="${56 + i * 24}" y="46" width="12" height="102" fill="var(--border)" stroke="var(--text-muted)" stroke-width="1.2"/>`;
      } else {
        for (let i = 0; i < 7; i++) blades += `<line x1="46" y1="${56 + i * 14}" x2="214" y2="${56 + i * 14}" stroke="var(--text-muted)" stroke-width="3.2"/>`;
      }
      return `<div style="margin:8px 0;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;"><svg viewBox="0 0 560 185" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <text x="130" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">${type === 'sandtrap' ? 'Sand Trap Louver (قنوات رأسية)' : 'External Louver / Transfer Grille'}</text>
        <rect x="40" y="40" width="180" height="114" rx="4" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2.2"/>
        ${blades}
        <rect x="270" y="54" width="250" height="82" rx="8" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="1.8"/>
        <text x="395" y="80" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--primary)">${row.size}</text>
        <text x="395" y="102" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text)">Effective Free Area: ${row.ae} ft²</text>
        <text x="395" y="122" text-anchor="middle" font-size="10" fill="var(--text-muted)">${type === 'sandtrap' ? 'كفاءة فصل رمال 80–90% · سرعة ≤ 600 FPM' : 'شبك طيور 12×12mm · سرعة Intake ≤ 500 FPM'}</text>
      </svg></div>`;
    }
    // Register SG1 / SG2
    const deg = extra.defDeg || '0';
    return `<div style="margin:8px 0;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;"><svg viewBox="0 0 560 190" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
      <text x="135" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">جريلة حائطية (Register SG1 / SG2)</text>
      <rect x="45" y="42" width="180" height="106" rx="4" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="2.2"/>
      <path d="M58 56 H212 M58 70 H212 M58 84 H212 M58 98 H212 M58 112 H212 M58 126 H212 M58 138 H212" stroke="var(--text-muted)" stroke-width="2.5"/>
      <text x="135" y="168" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--primary)">Neck: ${row.size} · Face: ${row.faceMm} mm</text>
      <text x="405" y="22" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text-muted)">نمط الانتشار عند زاوية ${deg}°</text>
      <rect x="295" y="72" width="18" height="46" fill="#64748b"/>
      <polygon points="313,86 520,${deg==='45'?'40':deg==='22.5'?'60':'76'} 520,${deg==='45'?'150':deg==='22.5'?'130':'114'} 313,104" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="1.8" stroke-dasharray="4,2"/>
      <text x="415" y="100" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">Throw ≈ ¾ المسافة للحائط</text>
      <text x="415" y="168" text-anchor="middle" font-size="10" fill="var(--text-muted)">0° رمي طويل · 22.5° متوازن · 45° انتشار عريض</text>
    </svg></div>`;
  }

  function getActiveOutletDataset(cfmEach) {
    if (outTab === 'square') {
      const mode = document.getElementById('outSqMode').value;
      if (mode === 'return') return { rows: AND_SQ_RET, lookupFlow: cfmEach, mult: 1.0, minNcFloor: 14, floorTxt: '<15', isSupply: false, thUnit: 'ft3', label: 'دفيوزر مربع راجع (SCD 1/2 Return)', extra: { way: '4', isSupply: false } };
      const way = document.getElementById('outSqWay').value;
      const mult = way === '3' ? 1.15 : way === '2' ? 1.25 : way === '1' ? 1.45 : 1.0;
      return { rows: AND_SQ_SUP, lookupFlow: cfmEach, mult, minNcFloor: 14, floorTxt: '<15', isSupply: true, thUnit: 'ft3', label: `دفيوزر مربع إمداد (SCD 1/2 · ${way}-Way)`, extra: { way, isSupply: true } };
    }
    if (outTab === 'round') {
      return { rows: AND_RND, lookupFlow: cfmEach, mult: 1.0, minNcFloor: 19, floorTxt: '<20', isSupply: true, thUnit: 'ft2', label: 'دفيوزر دائري (Round Ceiling Diffuser)', extra: {} };
    }
    if (outTab === 'swirl') {
      return { rows: AND_SWIRL, lookupFlow: cfmEach, mult: 1.0, minNcFloor: 19, floorTxt: '<20', isSupply: true, thUnit: 'ft2', label: 'دفيوزر دوامي (Swirl AND-GI-SQSW)', extra: {} };
    }
    if (outTab === 'slot') {
      const lenM = Math.max(0.3, parseFloat(document.getElementById('outSlotLen').value) || 1.2);
      const slotW = document.getElementById('outSlotW').value || '1';
      const lenFt = lenM * 3.28084;
      return { rows: AND_SLOT_DATA[slotW] || AND_SLOT_DATA['1'], lookupFlow: cfmEach / lenFt, mult: 1.0, minNcFloor: 14, floorTxt: '<15', isSupply: true, thUnit: 'ft3', label: `لينيار سلوت (SL50 · ${slotW}" × ${lenM}m)`, extra: { lenM, slotW, cfmPerFt: cfmEach / lenFt } };
    }
    if (outTab === 'bar') {
      const lenM = Math.max(0.3, parseFloat(document.getElementById('outBarLen').value) || 1.0);
      return { rows: AND_BAR, lookupFlow: cfmEach / lenM, mult: 1.0, minNcFloor: 14, floorTxt: '<15', isSupply: true, thUnit: 'm3', label: `لينيار بار جريل (LBG 0° · طول ${lenM}m)`, extra: { lenM, cfmPerM: cfmEach / lenM } };
    }
    if (outTab === 'register') {
      const deg = document.getElementById('outRegDef').value || '0';
      const thMult = deg === '22.5' ? 0.82 : deg === '45' ? 0.55 : 1.0;
      const ncAdd = deg === '22.5' ? 2 : deg === '45' ? 5 : 0;
      const tpArr = AND_REG_TP[deg] || AND_REG_TP['0'];
      return { rows: AND_REG, lookupFlow: cfmEach, mult: thMult, ncAdd, minNcFloor: 14, floorTxt: '<15', isSupply: true, thUnit: 'ft3', ptArrOverride: tpArr, useTh0: true, label: `جريلة حائطية (Register SG1/SG2 · ${deg}°)`, extra: { defDeg: deg, ncAdd } };
    }
    if (outTab === 'disc') {
      const mod = document.getElementById('outDiscModel').value || 'adv';
      if (mod === 'pdv') return { rows: AND_DISC_PDV, lookupFlow: cfmEach, mult: 1.0, minNcFloor: 14, floorTxt: '<15', isSupply: true, thUnit: 'ft3', label: 'ديسك فالف بلاستيك (AND-GI-PDV)', extra: {} };
      return { rows: AND_DISC_ADV, lookupFlow: cfmEach, mult: 1.0, minNcFloor: 14, floorTxt: '<15', isSupply: false, thUnit: 'none', label: 'ديسك فالف ألومنيوم طرد (AND-GI-ADV)', extra: {} };
    }
    if (outTab === 'jet') {
      return { rows: AND_JET, lookupFlow: cfmEach, mult: 1.0, minNcFloor: 14, floorTxt: '<15', isSupply: true, thUnit: 'ft1', label: 'جيت نوزل — Jet Nozzle (AND-GI-JND)', extra: {} };
    }
    if (outTab === 'balljet') {
      return { rows: AND_BALLJET, lookupFlow: cfmEach, mult: 1.0, minNcFloor: 20, floorTxt: '<25', isSupply: true, thUnit: 'm1', label: 'بول جيت نوزل — Ball Jet (AND-GI-BJN)', extra: {} };
    }
    if (outTab === 'louver') {
      const lMode = document.getElementById('outLouverMode').value || 'intake';
      const bird = document.getElementById('outBirdScreen').value === '1';
      if (lMode === 'transfer') {
        const rows = AND_TGV_SIZES.map(s => ({ ...s, an: s.ae, cfm: AND_TGV_V.map(v => v * s.ae), pt: AND_TGV_PS, nc: AND_TGV_V.map(v => v <= 450 ? 14 : Math.min(40, Math.round(14 + (v-450)*0.05))) }));
        return { rows, lookupFlow: cfmEach, mult: 1.0, maxVelRule: 500, minNcFloor: 14, floorTxt: '<15', isSupply: false, thUnit: 'none', label: 'جريلة باب (Transfer Grille TGV)', extra: { lMode } };
      }
      const basePt = lMode === 'intake' ? AND_LOUVER_PT_IN : AND_LOUVER_PT_EXH;
      const ptMult = bird ? 1.10 : 1.0;
      const rows = AND_LOUVER_SIZES.map(s => ({ ...s, an: s.ae, cfm: AND_LOUVER_V.map(v => v * s.ae), pt: basePt.map(p => p * ptMult), nc: AND_LOUVER_V.map(v => v <= 500 ? 18 : Math.round(18 + (v-500)*0.03)) }));
      return { rows, lookupFlow: cfmEach, mult: 1.0, maxVelRule: lMode === 'intake' ? 500 : 800, minNcFloor: 18, floorTxt: '<20', isSupply: false, thUnit: 'none', label: `لوفر خارجي Airfoil (${lMode === 'intake' ? 'Intake ≤500 FPM' : 'Exhaust ≤800 FPM'})`, extra: { lMode, bird } };
    }
    // sandtrap
    const sV = [200,300,400,500,600,700,800];
    const sPt = sV.map(v => 0.151 * Math.pow(v / 600, 2));
    const rows = AND_SAND.map(s => ({ ...s, an: s.ae, cfm: sV.map(v => v * s.ae), pt: sPt, nc: sV.map(v => v <= 600 ? 22 : 34) }));
    return { rows, lookupFlow: cfmEach, mult: 1.0, maxVelRule: 600, minNcFloor: 20, floorTxt: '<22', isSupply: false, thUnit: 'none', label: 'لوفر مصيدة رمال (Sand Trap SSL/ASL · ≤600 FPM)', extra: {} };
  }

  function calcOutlets() {
    const wrap = document.getElementById('outOutputWrap');
    if (!wrap) return;

    const rawFlow = parseFloat(document.getElementById('outFlow').value);
    const unit = document.getElementById('outUnit').value;
    const qty = Math.max(1, parseInt(document.getElementById('outQty').value, 10) || 1);
    const spaceKey = document.getElementById('outSpace').value;
    const sp = OUT_SPACE_NC[spaceKey] || OUT_SPACE_NC.office;
    const maxNc = Math.max(15, Math.min(60, parseFloat(document.getElementById('outMaxNc').value) || sp.def));
    const targetThrowM = parseFloat(document.getElementById('outTargetThrow').value);

    const hintEl = document.getElementById('outNcRangeHint');
    if (hintEl) {
      if (maxNc > sp.max) hintEl.innerHTML = `<span style="color:var(--danger);font-weight:700;">⚠️ أعلى من نطاق ASHRAE (<bdi dir="ltr">NC ${sp.min}–${sp.max}</bdi>)</span>`;
      else if (maxNc < sp.min) hintEl.innerHTML = `<span style="color:var(--info);font-weight:700;">ℹ️ أهدأ من المعتاد (نطاق ASHRAE: <bdi dir="ltr">NC ${sp.min}–${sp.max}</bdi>)</span>`;
      else hintEl.innerHTML = `✅ ضمن نطاق ASHRAE: <bdi dir="ltr">NC ${sp.min}–${sp.max}</bdi>`;
    }

    if (isNaN(rawFlow) || rawFlow <= 0) {
      wrap.innerHTML = `<div class="layer-box" style="text-align:center;color:var(--text-muted);font-size:13px;">أدخل كمية الهواء لحساب مقاس المخرج من كتالوج الأندلسية.</div>`;
      lastOutSummary = '';
      return;
    }

    const totalCfm = unit === 'cfm' ? rawFlow : (unit === 'ls' ? rawFlow * 2.11888 : rawFlow / 1.699);
    const cfmEach = totalCfm / qty;
    const ds = getActiveOutletDataset(cfmEach);

    const evals = ds.rows.map((r, idx) => {
      const res = evalOutletRow(r, ds.lookupFlow, ds.mult, ds.minNcFloor, ds.ptArrOverride, ds.useTh0 ? r.th0 : null);
      if (ds.ncAdd) res.nc += ds.ncAdd;
      return { idx, row: r, res };
    });

    let recIdx = ds.maxVelRule
      ? evals.findIndex(e => e.res.vn <= ds.maxVelRule + 5)
      : evals.findIndex(e => !e.res.overMax && e.res.nc <= maxNc + 0.4);
    let needMoreOutlets = false;
    if (recIdx === -1) { recIdx = evals.length - 1; needMoreOutlets = true; }

    const sel = document.getElementById('outManualSize');
    const chosenIdx = (outOverrideIdx !== null && outOverrideIdx >= 0 && outOverrideIdx < ds.rows.length) ? outOverrideIdx : recIdx;
    sel.innerHTML = ds.rows.map((r, i) => `<option value="${i}">${r.size}${r.mm && !r.size.includes(r.mm) ? ` (${r.mm} mm)` : ''}${i === recIdx ? ' ★ الموصى به' : ''}</option>`).join('');
    sel.value = String(chosenIdx);

    const rec = evals[recIdx];
    const cur = evals[chosenIdx];
    const isAudit = chosenIdx !== recIdx;

    const fmtNc = (v) => v <= ds.minNcFloor + 0.5 ? ds.floorTxt : `NC ${Math.round(v)}`;
    const ptPa = cur.res.pt * 249.09;
    const ncExceed = cur.res.nc > maxNc + 0.4;
    const ncDiff = Math.round(cur.res.nc - maxNc);

    let throwHtml = '— (راجع بدون Throw)';
    let throwTxt = 'N/A';
    let throwCheckHtml = '';
    if (cur.res.th) {
      let tMaxM = 0;
      if (ds.thUnit === 'm3') {
        const [m1, m2, m3] = cur.res.th;
        tMaxM = m3;
        throwHtml = `<bdi dir="ltr">${m1.toFixed(1)}–${m2.toFixed(1)}–${m3.toFixed(1)} m</bdi><span style="font-size:11px;color:var(--text-muted);display:block;" class="ltr">(@ 0.75 / 0.50 / 0.25 m/s)</span>`;
        throwTxt = `${m1.toFixed(1)}-${m2.toFixed(1)}-${m3.toFixed(1)} m`;
      } else if (ds.thUnit === 'ft3') {
        const [t1, t2, t3] = cur.res.th;
        const m1 = (t1*0.3048).toFixed(1), m2 = (t2*0.3048).toFixed(1), m3 = (t3*0.3048).toFixed(1);
        tMaxM = t3 * 0.3048;
        throwHtml = `<bdi dir="ltr">${m1}–${m2}–${m3} m</bdi><span style="font-size:11px;color:var(--text-muted);display:block;" class="ltr">(${Math.round(t1)}-${Math.round(t2)}-${Math.round(t3)} ft @ 150/100/50 FPM)</span>`;
        throwTxt = `${m1}-${m2}-${m3} m (${Math.round(t1)}-${Math.round(t2)}-${Math.round(t3)} ft)`;
      } else if (ds.thUnit === 'ft1') {
        const t1 = cur.res.th[0];
        tMaxM = t1 * 0.3048;
        throwHtml = `<bdi dir="ltr">${tMaxM.toFixed(1)} m</bdi><span style="font-size:11px;color:var(--text-muted);display:block;" class="ltr">(${Math.round(t1)} ft @ 50 FPM)</span>`;
        throwTxt = `${tMaxM.toFixed(1)} m (${Math.round(t1)} ft)`;
      } else if (ds.thUnit === 'm1') {
        const m1 = cur.res.th[0];
        tMaxM = m1;
        throwHtml = `<bdi dir="ltr">${m1.toFixed(1)} m</bdi><span style="font-size:11px;color:var(--text-muted);display:block;" class="ltr">(${Math.round(m1/0.3048)} ft @ 0.25 m/s)</span>`;
        throwTxt = `${m1.toFixed(1)} m (${Math.round(m1/0.3048)} ft)`;
      } else {
        const [t1, t2] = cur.res.th;
        const m1 = (t1*0.3048).toFixed(1), m2 = (t2*0.3048).toFixed(1);
        tMaxM = t2 * 0.3048;
        throwHtml = `<bdi dir="ltr">${m1}–${m2} m</bdi><span style="font-size:11px;color:var(--text-muted);display:block;" class="ltr">(${Math.round(t1)}-${Math.round(t2)} ft)</span>`;
        throwTxt = `${m1}-${m2} m (${Math.round(t1)}-${Math.round(t2)} ft)`;
      }
      if (!isNaN(targetThrowM) && targetThrowM > 0) {
        const refL = outTab === 'register' ? targetThrowM * 0.75 : targetThrowM;
        const refNote = outTab === 'register' ? ` (قاعدة ¾ الحائط = ${refL.toFixed(1)} m)` : '';
        if (tMaxM > refL * 1.25) throwCheckHtml = `<div class="warn-box">💨 <strong>تنبيه Draft / Overthrow:</strong> أقصى Throw (<bdi dir="ltr">${tMaxM.toFixed(1)} m</bdi>) أكبر من المستهدف (<bdi dir="ltr">${refL.toFixed(1)} m</bdi>)${refNote}.</div>`;
        else if (tMaxM < refL * 0.65) throwCheckHtml = `<div class="warn-box">⚠️ <strong>تنبيه رمي قصير (Stagnation):</strong> أقصى Throw (<bdi dir="ltr">${tMaxM.toFixed(1)} m</bdi>) أقصر من المستهدف (<bdi dir="ltr">${refL.toFixed(1)} m</bdi>)${refNote}.</div>`;
        else throwCheckHtml = `<div class="layer-box" style="font-size:12.5px;border:1px solid rgba(21,128,61,0.25);background:var(--success-soft);">✅ <strong>فحص الـ Throw ممتاز:</strong> <bdi dir="ltr">${tMaxM.toFixed(1)} m</bdi> متوافق مع المستهدف (<bdi dir="ltr">${refL.toFixed(1)} m</bdi>)${refNote}.</div>`;
      }
    }

    let auditBanner = '';
    if (isAudit) {
      const verdict = ncExceed
        ? `🔴 <strong>غير مطابق للصوت:</strong> المقاس المختار يعطي <strong>${fmtNc(cur.res.nc)}</strong> (أعلى من المسموح بـ <bdi dir="ltr">+${ncDiff} dB</bdi>) — هيسبب ضوضاء واضحة!`
        : (cur.res.overMax
          ? `🔴 <strong>أعلى من سعة الكتالوج:</strong> التدفق يتجاوز أقصى سعة للمقاس ده.`
          : `✅ <strong>المقاس المختار آمن صوتياً</strong> (${fmtNc(cur.res.nc)} ≤ NC ${maxNc})، لكنه ${chosenIdx > recIdx ? 'أكبر من المطلوب اقتصادياً' : 'أصغر'}.`);
      auditBanner = `<div class="${(ncExceed || cur.res.overMax) ? 'warn-box' : 'layer-box'}" style="font-size:12.5px;line-height:1.55;">
        <strong>🔍 وضع مراجعة مقاس الموقع (مقارنة بالموصى به ${rec.row.size}):</strong><br>
        ${verdict}<br>• الموصى به من الكتالوج: <strong>${rec.row.size}</strong> (${fmtNc(rec.res.nc)} · <bdi dir="ltr">Pt ${rec.res.pt.toFixed(3)} in.WG</bdi>)
      </div>`;
    } else if (needMoreOutlets) {
      auditBanner = `<div class="warn-box">⚠️ <strong>التدفق كبير على المخرج الواحد تحت NC ${maxNc}:</strong> حتى أكبر مقاس (${cur.row.size}) يعطي <strong>${fmtNc(cur.res.nc)}</strong> — يُنصح بزيادة عدد المخارج أو الطول.</div>`;
    }

    const ptHighWarn = cur.res.pt > 0.12
      ? `<div class="warn-box" style="background:var(--accent-soft);border-color:var(--accent);color:var(--text);">⚡ <strong>تنبيه فقد ضغط مرتفع (<bdi dir="ltr">Pt = ${cur.res.pt.toFixed(3)} &gt; 0.12 in.WG</bdi>):</strong> يُنصح بتجربة مقاس أكبر نمرة (<strong>أكبر ▶</strong>) لتقليل التحميل على الماكينة وخفض الصوت.</div>`
      : '';

    const liveSvgHtml = getOutletLiveSvg(outTab, cur.row, ds.extra);
    const headerTitle = isAudit ? `مراجعة مقاس يدوي — ${ds.label}` : `المقاس الموصى به — ${ds.label}`;

    // Secondary spec cell varies cleanly by outlet type
    let specLbl = 'مقاس الوجه (Face Size)', specVal = cur.row.faceMm ? `${cur.row.faceMm} mm` : '—';
    if (outTab === 'swirl') { specLbl = 'الوجه · Spigot البلينم'; specVal = `${cur.row.faceMm} · ${cur.row.spigot}`; }
    else if (outTab === 'slot') { specLbl = 'التدفق لكل قدم طولي'; specVal = `${Math.round(ds.extra.cfmPerFt)} CFM/ft (L=${ds.extra.lenM}m)`; }
    else if (outTab === 'bar') {
      const catFv = interpArray(cur.row.cfm, [2.0,2.5,3.0,3.5,4.0,4.5,5.0], ds.lookupFlow).val;
      specLbl = 'عرض الوجه · Face Vel (الكتالوج)';
      specVal = `${cur.row.faceMm} mm · ${catFv.toFixed(1)} m/s`;
    }
    else if (outTab === 'louver' || outTab === 'sandtrap') { specLbl = 'المساحة الفعالة (Free Area)'; specVal = `${cur.row.ae} ft² (${(cur.row.ae/10.7639).toFixed(2)} m²)`; }
    else if (outTab === 'register' && cur.row.alt) { specLbl = 'مقاسات مكافئة (الكتالوج)'; specVal = cur.row.alt; }

    setBidiHtml(wrap, `
      ${liveSvgHtml}
      <div class="calc-result" style="${(ncExceed || cur.res.overMax) ? 'border-color:var(--danger);background:var(--danger-soft);' : ''}">
        <div style="font-size:12px;color:${(ncExceed || cur.res.overMax) ? 'var(--danger)' : 'var(--primary)'};font-weight:800;">${headerTitle}${qty > 1 ? ` (${qty} مخارج · ${Math.round(cfmEach)} CFM للمخرج)` : ''}</div>
        <div class="calc-main-val ltr" style="${(ncExceed || cur.res.overMax) ? 'color:var(--danger);' : ''}">${cur.row.size}${cur.row.mm && !cur.row.size.includes(cur.row.mm) ? ` <span style="font-size:14px;font-weight:700;">(${cur.row.mm} mm)</span>` : ''}</div>
        <div class="calc-sub-grid">
          <div class="calc-mini" style="${ncExceed ? 'border-color:var(--danger);' : 'border-color:var(--primary);'}">
            <span>مستوى الصوت (${ds.ncAdd ? `شامل +${ds.ncAdd} dB @ ${ds.extra.defDeg}° · ` : ''}حد NC ${maxNc})</span>
            <strong class="ltr" style="color:${ncExceed ? 'var(--danger)' : 'var(--primary)'};">${fmtNc(cur.res.nc)} ${ncExceed ? `(⚠️ +${ncDiff})` : '✅'}</strong>
          </div>
          <div class="calc-mini">
            <span>فقد الضغط (${ds.isSupply ? 'Pt' : 'Ps'})</span>
            <strong class="ltr">${cur.res.pt.toFixed(3)} in.WG (${Math.round(ptPa)} Pa)</strong>
          </div>
          <div class="calc-mini">
            <span>السرعة (${outTab === 'register' ? 'Core Vel' : 'Neck/Eff Vel'})</span>
            <strong class="ltr">${Math.round(cur.res.vn)} FPM (${(cur.res.vn * 0.00508).toFixed(2)} m/s)</strong>
          </div>
          <div class="calc-mini">
            <span>${specLbl}</span>
            <strong class="ltr">${specVal}</strong>
          </div>
          <div class="calc-mini" style="grid-column:1/-1;">
            <span>مدى الرمي (Throw)</span>
            <strong>${throwHtml}</strong>
          </div>
        </div>
      </div>
      ${auditBanner}
      ${ptHighWarn}
      ${throwCheckHtml}
      <div class="layer-box" style="font-size:12px;color:var(--text-muted);line-height:1.55;">
        • التدفق لكل مخرج: <strong class="ltr" style="color:var(--text);">${Math.round(cfmEach).toLocaleString()} CFM (${(cfmEach*0.47195).toFixed(1)} L/s · ${Math.round(cfmEach*1.699).toLocaleString()} m³/h)</strong>
      </div>`);

    lastOutSummary = `اختيار مخرج هواء (كتالوج الأندلسية)\nالنوع: ${ds.label}\nالتدفق: ${Math.round(totalCfm)} CFM (${qty} مخرج × ${Math.round(cfmEach)} CFM) | الفراغ: ${sp.name} (حد NC ${maxNc})\nالمقاس ${isAudit ? 'المختار للمراجعة' : 'الموصى به'}: ${cur.row.size}\nالصوت: ${fmtNc(cur.res.nc)}${ncExceed ? (needMoreOutlets && !isAudit ? ` [⚠️ أعلى من المسموح بـ +${ncDiff} dB — يُنصح بزيادة عدد المخارج]` : ` [⚠️ أعلى من المسموح بـ +${ncDiff} dB — الموصى به ${rec.row.size}]`) : ' (مطابق)'}\nفقد الضغط: ${cur.res.pt.toFixed(3)} in.WG (${Math.round(ptPa)} Pa) | السرعة: ${Math.round(cur.res.vn)} FPM\nThrow: ${throwTxt}`;
    updateCalcStickyBar();
  }

  function syncOutletTypeUi() {
    outTab = document.getElementById('outType').value || 'square';
    document.getElementById('outSqOpts').style.display = outTab === 'square' ? 'grid' : 'none';
    document.getElementById('outSlotOpts').style.display = outTab === 'slot' ? 'grid' : 'none';
    document.getElementById('outBarOpts').style.display = outTab === 'bar' ? 'block' : 'none';
    document.getElementById('outRegOpts').style.display = outTab === 'register' ? 'block' : 'none';
    document.getElementById('outDiscOpts').style.display = outTab === 'disc' ? 'block' : 'none';
    document.getElementById('outLouverOpts').style.display = outTab === 'louver' ? 'grid' : 'none';
  }
  document.getElementById('outType').addEventListener('change', () => {
    outOverrideIdx = null;
    syncOutletTypeUi();
    calcOutlets();
  });

  document.getElementById('outSpace').addEventListener('change', () => {
    const sp = OUT_SPACE_NC[document.getElementById('outSpace').value] || OUT_SPACE_NC.office;
    const ncEl = document.getElementById('outMaxNc');
    ncEl.value = sp.def;
    persistSingleCalcInput(ncEl);
    outOverrideIdx = null;
    calcOutlets();
  });

  document.getElementById('outSqMode').addEventListener('change', () => {
    document.getElementById('outSqWayWrap').style.display = document.getElementById('outSqMode').value === 'supply' ? 'block' : 'none';
    outOverrideIdx = null;
    calcOutlets();
  });

  let prevOutUnit = (document.getElementById('outUnit') && document.getElementById('outUnit').value) || 'cfm';
  let outFlowAnchor = { unit: prevOutUnit, val: null };
  const outFlowEl = document.getElementById('outFlow');
  const outUnitEl = document.getElementById('outUnit');
  if (outFlowEl) {
    const onFlow = () => {
      const v = parseFloat(outFlowEl.value);
      const u = (outUnitEl && outUnitEl.value) || 'cfm';
      outFlowAnchor = { unit: u, val: (!isNaN(v) && v > 0) ? v : null };
      outOverrideIdx = null;
      calcOutlets();
    };
    outFlowEl.addEventListener('input', onFlow);
    outFlowEl.addEventListener('change', onFlow);
  }
  if (outUnitEl) {
    outUnitEl.addEventListener('change', () => {
      const newUnit = outUnitEl.value || 'cfm';
      if (newUnit !== prevOutUnit && outFlowEl) {
        const curVal = parseFloat(outFlowEl.value);
        if (outFlowAnchor.val !== null && newUnit === outFlowAnchor.unit) {
          outFlowEl.value = outFlowAnchor.val;
        } else if (!isNaN(curVal) && curVal > 0) {
          if (outFlowAnchor.val === null) outFlowAnchor = { unit: prevOutUnit, val: curVal };
          const cfm = prevOutUnit === 'cfm' ? curVal : (prevOutUnit === 'ls' ? curVal * 2.11888 : curVal / 1.69901);
          if (newUnit === 'cfm') outFlowEl.value = Math.round(cfm);
          else if (newUnit === 'ls') outFlowEl.value = Math.round(cfm / 2.11888);
          else outFlowEl.value = Math.round(cfm * 1.69901);
        }
        prevOutUnit = newUnit;
        if (typeof persistSingleCalcInput === 'function') persistSingleCalcInput(outFlowEl);
      }
      outOverrideIdx = null;
      calcOutlets();
    });
  }
  ['outQty','outSqWay','outSlotLen','outSlotW','outBarLen','outRegDef','outDiscModel','outLouverMode','outBirdScreen','outMaxNc','outTargetThrow'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => { outOverrideIdx = null; calcOutlets(); });
      el.addEventListener('change', () => { outOverrideIdx = null; calcOutlets(); });
    }
  });

  document.getElementById('outManualSize').addEventListener('change', (e) => {
    outOverrideIdx = parseInt(e.target.value, 10);
    calcOutlets();
  });
  document.getElementById('btnOutSmaller').addEventListener('click', () => {
    const cur = parseInt(document.getElementById('outManualSize').value, 10) || 0;
    if (cur > 0) { outOverrideIdx = cur - 1; calcOutlets(); }
  });
  document.getElementById('btnOutLarger').addEventListener('click', () => {
    const ds = getActiveOutletDataset(100);
    const cur = parseInt(document.getElementById('outManualSize').value, 10) || 0;
    if (cur < ds.rows.length - 1) { outOverrideIdx = cur + 1; calcOutlets(); }
  });
  document.getElementById('btnOutAuto').addEventListener('click', () => {
    outOverrideIdx = null;
    calcOutlets();
  });
  document.getElementById('btnCopyOutlets').addEventListener('click', () => lastOutSummary && copyText(lastOutSummary, 'تم نسخ اختيار مخرج الهواء 📋'));
  document.getElementById('btnSaveOutlets').addEventListener('click', () => lastOutSummary && openPickProjectModal('حفظ اختيار مخرج الهواء', 'calc', lastOutSummary));






  document.getElementById('loadArea').addEventListener('input', calcLoad);
  document.getElementById('loadType').addEventListener('change', calcLoad);
  document.getElementById('btnCopyLoad').addEventListener('click', () => lastLoadSummary && copyText(lastLoadSummary, 'تم نسخ الحمل الحراري 📋'));
  document.getElementById('btnSaveLoad').addEventListener('click', () => lastLoadSummary && openPickProjectModal('حفظ الحمل الحراري في مشروع', 'calc', lastLoadSummary));


  /* ==================== V3.2.2 CALC INPUT PERSISTENCE & STICKY RESULT BAR ==================== */
  const CALC_INPUTS_KEY = 'mep_calc_inputs_v1';
  const DEFAULT_CALC_INPUTS = {};

  function captureDefaultCalcInputs() {
    document.querySelectorAll('#tab-calc input[id], #tab-calc select[id]').forEach(el => {
      DEFAULT_CALC_INPUTS[el.id] = el.type === 'checkbox' ? el.checked : el.value;
    });
  }

  const DEFAULT_HW_COUNTS = JSON.parse(JSON.stringify(hwCounts));
  const DEFAULT_DFU_COUNTS = JSON.parse(JSON.stringify(dfuCounts));

  function persistFixtureCounts() {
    try {
      const saved = JSON.parse(localStorage.getItem(CALC_INPUTS_KEY) || '{}');
      saved._hwCounts = hwCounts;
      saved._dfuCounts = dfuCounts;
      saved._etPipes = etPipes;
      try { localStorage.setItem(CALC_INPUTS_KEY, JSON.stringify(saved)); } catch (e) {}
    } catch (e) {}
  }

  function restoreCalcInputs() {
    try {
      const saved = JSON.parse(localStorage.getItem(CALC_INPUTS_KEY) || '{}');
      if (saved._hwCounts && typeof saved._hwCounts === 'object') {
        Object.keys(hwCounts).forEach(k => delete hwCounts[k]);
        Object.assign(hwCounts, saved._hwCounts);
      }
      if (saved._dfuCounts && typeof saved._dfuCounts === 'object') {
        Object.keys(dfuCounts).forEach(k => delete dfuCounts[k]);
        Object.assign(dfuCounts, saved._dfuCounts);
      }
      if (Array.isArray(saved._etPipes)) {
        etPipes = saved._etPipes;
        renderEtPipeList();
      }
      Object.keys(saved).forEach(id => {
        if (id.startsWith('_') || id === 'vVrpSearch' || id === 'vExhSearch' || id === 'outManualSize') return;
        const el = document.getElementById(id);
        if (!el || !el.closest('#tab-calc')) return;
        if (el.type === 'checkbox') el.checked = !!saved[id];
        else el.value = saved[id];
      });
    } catch (e) {}
  }

  function persistSingleCalcInput(el) {
    if (!el || !el.id || !el.closest('#tab-calc') || el.id === 'vVrpSearch' || el.id === 'vExhSearch' || el.id === 'outManualSize') return;
    try {
      const saved = JSON.parse(localStorage.getItem(CALC_INPUTS_KEY) || '{}');
      saved[el.id] = el.type === 'checkbox' ? el.checked : el.value;
      localStorage.setItem(CALC_INPUTS_KEY, JSON.stringify(saved));
    } catch (e) {}
  }

  const calcTabEl = document.getElementById('tab-calc');
  calcTabEl.addEventListener('input', (e) => { persistSingleCalcInput(e.target); setTimeout(updateCalcStickyBar, 30); });
  calcTabEl.addEventListener('change', (e) => { persistSingleCalcInput(e.target); setTimeout(updateCalcStickyBar, 30); });

  document.getElementById('btnResetActiveCalc').addEventListener('click', () => {
    const activePane = document.querySelector('#tab-calc .calc-pane:not([style*="display: none"]):not([style*="display:none"])');
    if (!activePane) return;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(CALC_INPUTS_KEY) || '{}'); } catch (e) {}
    try {
      activePane.querySelectorAll('input[id], select[id]').forEach(el => {
        if (Object.prototype.hasOwnProperty.call(DEFAULT_CALC_INPUTS, el.id)) {
          if (el.type === 'checkbox') el.checked = !!DEFAULT_CALC_INPUTS[el.id];
          else el.value = DEFAULT_CALC_INPUTS[el.id];
        }
        delete saved[el.id];
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
      if (activePane.id === 'calc-hotwater') {
        Object.keys(hwCounts).forEach(k => delete hwCounts[k]);
        Object.assign(hwCounts, JSON.parse(JSON.stringify(DEFAULT_HW_COUNTS)));
        delete saved._hwCounts;
        renderHwFixtures(); calcHotWater();
      }
      if (activePane.id === 'calc-drainage') {
        Object.keys(dfuCounts).forEach(k => delete dfuCounts[k]);
        Object.assign(dfuCounts, JSON.parse(JSON.stringify(DEFAULT_DFU_COUNTS)));
        delete saved._dfuCounts;
        renderDfuFixtures(); calcDrainage();
      }
      if (activePane.id === 'calc-exptank') {
        etPipes = [];
        delete saved._etPipes;
        renderEtPipeList(); calcExpTank();
      }
      if (activePane.id === 'calc-duct') {
        ductOverrideW = null; ductOverrideDia = null;
        calcDuct();
      }
      if (activePane.id === 'calc-vent') {
        document.getElementById('vVrpSearch').value = '';
        document.getElementById('vExhSearch').value = '';
        populateGroupedSelect(document.getElementById('vVrpPreset'), VENT_VRP_PRESETS, '', 'office', document.getElementById('vVrpMatchInfo'));
        populateGroupedSelect(document.getElementById('vExhPreset'), VENT_EXH_PRESETS, '', 'locker_std', document.getElementById('vExhMatchInfo'));
        applyVrpPreset(); applyExhPreset(); calcVent();
      }
      if (activePane.id === 'calc-water') { waterOverrideIdx = null; }
      if (activePane.id === 'calc-drainage') { slChain = []; renderSlChain(); syncSlUi(); syncVntUi(); }
      if (activePane.id === 'calc-booster') { bpAnchor = { mode: bpMode, val: null }; }
      if (activePane.id === 'calc-chw') { chwAnchor = { mode: chwMode, val: null }; }
      if (activePane.id === 'calc-hangers') { populateHngPlumbDias(); syncHngUi(true); calcHangers(); }
      if (activePane.id === 'calc-outlets') { prevOutUnit = (document.getElementById('outUnit') && document.getElementById('outUnit').value) || 'cfm'; outFlowAnchor = { unit: prevOutUnit, val: null }; }
      if (activePane.id === 'calc-outlets') {
        outOverrideIdx = null;
        syncOutletTypeUi();
        document.getElementById('outSqWayWrap').style.display = document.getElementById('outSqMode').value === 'supply' ? 'block' : 'none';
        calcOutlets();
      }
      localStorage.setItem(CALC_INPUTS_KEY, JSON.stringify(saved));
    } catch (e) {}
    showToast('تم إرجاع مدخلات الحاسبة للقيم الافتراضية ↺');
    setTimeout(updateCalcStickyBar, 50);
  });


  /* ==================== CALC 19: HANGERS & SUPPORTS (MTO + SVG) ==================== */
  let hngSys = 'duct';
  let lastHngCopyText = '';
  let lastHngXlsxData = { items: [], meta: {} };

  const HNG_ROD_META = {
    'M8':  { anchor: 'أكمون M8×30',  bit: '10 mm', loadKg: 122 },
    'M10': { anchor: 'أكمون M10×40', bit: '12 mm', loadKg: 308 },
    'M12': { anchor: 'أكمون M12×50', bit: '15–16 mm', loadKg: 567 },
    'M16': { anchor: 'أكمون M16×65', bit: '20 mm', loadKg: 907 }
  };

  function populateHngPlumbDias() {
    const t = document.getElementById('hngPlumbType').value;
    const sel = document.getElementById('hngPlumbDia');
    const prev = sel.value;
    const opts = (t === 'drain_ipc' || t === 'drain_kessel')
      ? [['50','Ø 50 mm (2")'],['75','Ø 75 mm (3")'],['110','Ø 110 mm (4")'],['160','Ø 160 mm (6")'],['200','Ø 200 mm (8")']]
      : [['20','Ø 20 mm (½")'],['25','Ø 25 mm (¾")'],['32','Ø 32 mm (1")'],['40','Ø 40 mm (1¼")'],['50','Ø 50 mm (1½")'],['63','Ø 63 mm (2")'],['75','Ø 75 mm (2½")'],['90','Ø 90 mm (3")'],['110','Ø 110 mm (4")']];
    sel.innerHTML = opts.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('');
    if (opts.some(o => o[0] === prev)) sel.value = prev;
    else sel.value = (t === 'drain_ipc' || t === 'drain_kessel') ? '110' : '32';
  }

  function getRecommendedHngSpec() {
    if (hngSys === 'duct') {
      const std = document.getElementById('hngDuctStd').value;
      const prof = document.getElementById('hngDuctProfile').value;
      const W = Math.max(150, parseFloat(document.getElementById('hngDuctW').value) || 800);
      const H = Math.max(150, parseFloat(document.getElementById('hngDuctH').value) || 400);
      const ins = parseFloat(document.getElementById('hngDuctIns').value) || 0;
      const halfP = W + H;
      const maxDim = Math.max(W, H);
      if (prof === 'round') {
        const sp = std === 'smacna' ? 3.0 : 2.5;
        const rod = W <= 900 ? 'M8' : (W <= 1520 ? 'M10' : 'M12');
        const rodsPerHng = W <= 460 ? 1 : 2;
        return { maxSp: sp, rod, rodsPerHng, profileTxt: W <= 460 ? 'أفيز دائري / U-Bolt (تيش واحد)' : 'حزام / U-Bolt (تيشين)', trapezeLenM: 0, isDoubleC: false, label: `دكت دائري Ø${W}mm` };
      }
      // Rectangular duct
      let sp = 2.5, rod = 'M10', angleTxt = '35×35×3 mm', cChanTxt = 'C-Channel 41×41×2.0 mm', isDoubleC = false;
      if (std === 'eg') {
        // Egyptian Code — Eng. Waleed Mohamed p.65 (by Max Side)
        if (maxDim <= 500)      { sp = 3.0; rod = 'M8';  angleTxt = '25×25×3 mm'; }
        else if (maxDim <= 750) { sp = 2.5; rod = 'M10'; angleTxt = '35×35×2.5 mm'; }
        else if (maxDim <= 1000){ sp = 2.5; rod = 'M10'; angleTxt = '35×35×3 mm'; }
        else if (maxDim <= 1500){ sp = 2.0; rod = 'M12'; angleTxt = '40×40×3 mm'; }
        else                    { sp = 1.5; rod = 'M12'; angleTxt = '50×50×5 mm'; }
      } else {
        // SMACNA Table 5-1M (by P/2 = W+H)
        if (halfP <= 1830)      { sp = 2.4; rod = 'M8';  angleTxt = '30×30×3 mm'; }
        else if (halfP <= 2440) { sp = 2.4; rod = 'M10'; angleTxt = '40×40×4 mm'; }
        else if (halfP <= 3050) { sp = 2.4; rod = 'M10'; angleTxt = '40×40×4 mm'; }
        else if (halfP <= 4270) { sp = 1.5; rod = 'M10'; angleTxt = '50×50×5 mm'; }
        else                    { sp = 1.2; rod = 'M12'; angleTxt = '50×50×5 mm'; }
      }
      if (W <= 750)       { cChanTxt = 'C-Channel 41×21×1.5 mm'; isDoubleC = false; }
      else if (W <= 1500) { cChanTxt = 'C-Channel 41×41×2.0 mm'; isDoubleC = false; }
      else                { cChanTxt = 'Double C-Channel 41×41 (Back-to-Back ×2)'; isDoubleC = true; }
      const trapezeLenM = +((W + 2 * ins + 100) / 1000).toFixed(2);
      const profileTxt = prof === 'cchan' ? cChanTxt : `زاوية حديد ${angleTxt}`;
      return { maxSp: sp, rod, rodsPerHng: 2, profileTxt, trapezeLenM, isDoubleC: (prof === 'cchan' && isDoubleC), isCChan: prof === 'cchan', halfP, ins, W, H, label: `دكت ${W}×${H}mm` };
    }
    if (hngSys === 'fire') {
      const d = parseFloat(document.getElementById('hngFireDia').value) || 4;
      const mode = document.getElementById('hngFireMode').value;
      const codeSp = d <= 1.25 ? 3.66 : 4.57;
      const sp = mode === 'site3' ? 3.0 : codeSp;
      const rod = d <= 4 ? 'M10' : (d <= 8 ? 'M12' : 'M16');
      const hType = d <= 2 ? 'Pear Hanger (كمثرى) معتمد UL/FM' : 'Clevis Hanger ثقيل معتمد UL/FM';
      return { maxSp: sp, codeSp, rod, rodsPerHng: 1, profileTxt: hType, trapezeLenM: 0, isDoubleC: false, label: `حريق ${d}" Black Steel` };
    }
    if (hngSys === 'chw') {
      const d = parseFloat(document.getElementById('hngChwDia').value) || 4;
      const ins = parseFloat(document.getElementById('hngChwIns').value) || 40;
      const mode = document.getElementById('hngChwMode').value;
      const insType = document.getElementById('hngChwInsert').value;
      const CHW_MAP = {
        1:   { od:33.4,  mss:2.1, site:2.0, rod:'M10' },
        1.5: { od:48.3,  mss:2.7, site:2.5, rod:'M10' },
        2:   { od:60.3,  mss:3.0, site:2.5, rod:'M10' },
        2.5: { od:73.0,  mss:3.4, site:3.0, rod:'M12' },
        3:   { od:88.9,  mss:3.7, site:3.0, rod:'M12' },
        4:   { od:114.3, mss:4.3, site:3.0, rod:'M12' },
        6:   { od:168.3, mss:5.2, site:3.5, rod:'M16' },
        8:   { od:219.1, mss:5.8, site:4.0, rod:'M16' }
      };
      const row = CHW_MAP[d] || CHW_MAP[4];
      const sp = mode === 'site' ? row.site : row.mss;
      const insOd = Math.round(row.od + 2 * ins);
      // Nearest nominal hanger size for insulated OD
      const HNG_SIZES = [[60,'2"'],[76,'2½"'],[89,'3"'],[115,'4"'],[142,'5"'],[169,'6"'],[220,'8"'],[274,'10"'],[325,'12"'],[360,'14"']];
      const hngNom = (HNG_SIZES.find(x => insOd <= x[0]) || [360,'14"'])[1];
      const insName = insType === 'pir' ? 'كرسي فوم مضغوط PIR/PUF' : (insType === 'armafix' ? 'كرسي مطاط Armafix' : 'كرسي خشب صلب معالج');
      return { maxSp: sp, codeSp: row.mss, rod: row.rod, rodsPerHng: 1, profileTxt: `Clevis مقاس ${hngNom} (على العزل OD ${insOd}mm) + ${insName} + سادل صاج`, trapezeLenM: 0, isDoubleC: false, insOd, hngNom, insName, ins, d, label: `تشيلد ${d}" (عزل ${ins}mm)` };
    }
    // Plumbing (Drainage uPVC/Kessel PP & PPR Cold/Hot)
    const pType = document.getElementById('hngPlumbType').value;
    const dia = Number(document.getElementById('hngPlumbDia').value) || 110;
    if (pType === 'drain_ipc' || pType === 'drain_kessel') {
      const ipcMap = { 50:0.8, 75:1.0, 110:1.2, 160:1.2, 200:1.2 };
      const kesMap = { 50:0.5, 75:0.8, 110:1.1, 160:1.6, 200:2.0 };
      const sp = pType === 'drain_ipc' ? (ipcMap[dia] || 1.2) : (kesMap[dia] || 1.1);
      const rod = dia <= 75 ? 'M8' : (dia <= 110 ? 'M10' : 'M12');
      const hType = dia <= 110 ? 'أفيز بكوتش (Rubber-lined Clamp)' : 'أفيز بكوتش ثقيل / Clevis';
      return { maxSp: sp, rod, rodsPerHng: 1, profileTxt: hType, trapezeLenM: 0, isDoubleC: false, pType, dia, label: `صرف Ø${dia}mm` };
    } else {
      const coldMap = { 20:0.65, 25:0.75, 32:0.9, 40:1.1, 50:1.2, 63:1.2, 75:1.2, 90:1.2, 110:1.2 };
      const hotMap  = { 20:0.55, 25:0.65, 32:0.8, 40:0.95, 50:1.05, 63:1.15, 75:1.2, 90:1.2, 110:1.2 };
      const sp = pType === 'ppr_hot' ? (hotMap[dia] || 1.0) : (coldMap[dia] || 1.1);
      const rod = dia <= 63 ? 'M8' : 'M10';
      return { maxSp: sp, rod, rodsPerHng: 1, profileTxt: 'أفيز بكوتش (ثابت عند القطع + منزلق للتمدد)', trapezeLenM: 0, isDoubleC: false, pType, dia, label: `تغذية PPR Ø${dia}mm (${pType === 'ppr_hot' ? 'ساخن' : 'بارد'})` };
    }
  }

  function syncHngUi(autoSp = true) {
    document.getElementById('hngBoxDuct').style.display  = hngSys === 'duct'  ? 'block' : 'none';
    document.getElementById('hngBoxFire').style.display  = hngSys === 'fire'  ? 'block' : 'none';
    document.getElementById('hngBoxChw').style.display   = hngSys === 'chw'   ? 'block' : 'none';
    document.getElementById('hngBoxPlumb').style.display = hngSys === 'plumb' ? 'block' : 'none';
    if (hngSys === 'duct') {
      const prof = document.getElementById('hngDuctProfile').value;
      document.getElementById('hngDuctHGrp').style.display = prof === 'round' ? 'none' : 'block';
      document.getElementById('hngBarLenGrp').style.display = prof === 'round' ? 'none' : 'block';
      document.getElementById('hngDuctWLbl').textContent = prof === 'round' ? 'قطر الدكت الدائري Ø (mm)' : 'عرض الدكت W (mm)';
    }
    if (autoSp) {
      const rec = getRecommendedHngSpec();
      document.getElementById('hngMaxSp').value = rec.maxSp;
    }
  }

  function calcHangers() {
    const resEl = document.getElementById('hngRes');
    if (!resEl) return;
    const rec = getRecommendedHngSpec();
    const L = Math.max(0.5, parseFloat(document.getElementById('hngLen').value) || 10);
    const maxSp = Math.max(0.3, parseFloat(document.getElementById('hngMaxSp').value) || rec.maxSp);
    const edgeCm = Math.max(0, parseFloat(document.getElementById('hngEdge').value) || 0);
    const edgeM = Math.min(edgeCm / 100, L / 2.2);
    const dropM = Math.max(0.1, parseFloat(document.getElementById('hngDrop').value) || 0.6);
    const rodBarLen = parseFloat(document.getElementById('hngRodBar').value) || 3;
    const waste = parseFloat(document.getElementById('hngWaste').value) || 1.1;

    // MEP Ghost Auto-Equalizer formula
    const netLen = Math.max(0, L - 2 * edgeM);
    const spans = netLen > 0.01 ? Math.ceil(netLen / maxSp) : 0;
    const hngCount = spans + 1;
    const actualSpM = spans > 0 ? netLen / spans : 0;
    const actualSpCm = Math.round(actualSpM * 100);
    const isOverCode = maxSp > rec.maxSp + 0.01;

    // MTO / PR Hardware counts
    const totalRodsCount = hngCount * rec.rodsPerHng;
    const rodTotalM = +(totalRodsCount * dropM * waste).toFixed(1);
    const rodBars = Math.ceil(rodTotalM / rodBarLen);
    const anchorsCount = totalRodsCount;
    const nutsCount = totalRodsCount * 2;
    const washersCount = totalRodsCount * 2;
    const rodMeta = HNG_ROD_META[rec.rod] || HNG_ROD_META['M10'];

    let trapezeMtoHtml = '', trapezeCopyLine = '';
    let trapTotM = 0, trapBarsNeeded = 0, trapBarLen = 3;
    if (rec.trapezeLenM > 0) {
      const barLen = parseFloat(document.getElementById('hngBarLen').value) || 3;
      const mult = rec.isDoubleC ? 2 : 1;
      const totTrapezeM = +(hngCount * rec.trapezeLenM * mult * waste).toFixed(1);
      const barsNeeded = Math.ceil(totTrapezeM / barLen);
      trapTotM = totTrapezeM; trapBarsNeeded = barsNeeded; trapBarLen = barLen;
      trapezeMtoHtml = `<div class="calc-mini"><span>إجمالي ${rec.isCChan ? 'C-Channel' : 'الزاوية'} (طول الواحدة ${rec.trapezeLenM}م${mult===2?' ×2 Double':''})</span><strong>${totTrapezeM} m (${barsNeeded} عود × ${barLen}m)</strong></div>`;
      trapezeCopyLine = `• الترابيز (${rec.profileTxt}): ${hngCount} قطعة × ${rec.trapezeLenM}م${mult===2?' × 2 (Double)':''} = ${totTrapezeM} م (${barsNeeded} عود ${barLen}م)\n`;
      if (rec.isCChan) {
        trapezeMtoHtml += `<div class="calc-mini"><span>صواميل سوستة + ورد مربعة (Spring Nuts)</span><strong>${totalRodsCount} طقم (${rec.rod})</strong></div>`;
        trapezeCopyLine += `• Spring Nuts + ورد مربعة (${rec.rod}): ${totalRodsCount} طقم\n`;
      }
    }

    let chwExtraHtml = '', chwCopyLine = '';
    if (hngSys === 'chw') {
      chwExtraHtml = `
        <div class="calc-mini"><span>كراسي عازلة (${rec.insName} · سمك ${rec.ins}mm)</span><strong>${hngCount} كرسي + ${hngCount} سادل صاج</strong></div>
        <div class="calc-mini"><span>مقاس الهانجر على العزل (OD ${rec.insOd}mm)</span><strong>Clevis ${rec.hngNom} (بدل ${rec.d}")</strong></div>`;
      chwCopyLine = `• كراسي عازلة (${rec.insName} سمك ${rec.ins}mm): ${hngCount} كرسي + ${hngCount} سادل صاج مجلفن\n• مقاس الهانجر على العزل (OD ${rec.insOd}mm): Clevis ${rec.hngNom}\n`;
    }

    // Build dynamic Side Elevation SVG (MEP Ghost style, direction:ltr, theme-aware)
    const svgW = 660, svgH = 205;
    const x0 = 98, x1 = 636, runPx = x1 - x0;
    const ceilY = 30, pipeY = 122, pipeH = hngSys === 'duct' ? 32 : 18;
    const drawCount = Math.min(hngCount, 15);
    const compressed = hngCount > 15;
    let rodsSvg = '';
    const ptsX = [];
    for (let i = 0; i < drawCount; i++) {
      let frac = 0.5;
      if (drawCount > 1) {
        const startFrac = edgeM / L;
        const endFrac = (L - edgeM) / L;
        frac = startFrac + (i / (drawCount - 1)) * (endFrac - startFrac);
      }
      const px = +(x0 + frac * runPx).toFixed(1);
      ptsX.push(px);
      rodsSvg += `<line x1="${px}" y1="${ceilY}" x2="${px}" y2="${pipeY + pipeH + 4}" stroke="var(--primary)" stroke-width="2.2"/>`;
      rodsSvg += `<rect x="${px-3.5}" y="${ceilY-2}" width="7" height="5" rx="1" fill="var(--accent)"/>`;
      if (hngSys === 'duct' && rec.trapezeLenM > 0) {
        rodsSvg += `<rect x="${px-6}" y="${pipeY + pipeH}" width="12" height="${rec.isDoubleC ? 7 : 4}" rx="1" fill="var(--text)"/>`;
      } else {
        rodsSvg += `<circle cx="${px}" cy="${pipeY + pipeH/2}" r="${hngSys==='chw'?11:8}" fill="none" stroke="var(--accent)" stroke-width="2"/>`;
      }
    }

    // Dimension callout between first two hangers
    let spDimSvg = '';
    if (ptsX.length >= 2) {
      const a = ptsX[0], b = ptsX[1], mid = +((a + b) / 2).toFixed(1);
      const dy = 74;
      spDimSvg = `<line x1="${a}" y1="${dy}" x2="${b}" y2="${dy}" stroke="var(--danger)" stroke-width="1.5"/>
        <line x1="${a}" y1="${dy-5}" x2="${a}" y2="${dy+5}" stroke="var(--danger)" stroke-width="1.5"/>
        <line x1="${b}" y1="${dy-5}" x2="${b}" y2="${dy+5}" stroke="var(--danger)" stroke-width="1.5"/>
        <rect x="${Math.max(x0 + 4, Math.min(544, mid - 46))}" y="${dy - 21}" width="92" height="17" rx="4" fill="var(--surface-2)"/>
        <text x="${Math.max(x0 + 50, Math.min(590, mid))}" y="${dy - 9}" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10.5" font-weight="800" fill="var(--danger)">كل ${actualSpCm} سم</text>`;
    }

    const LRI = '\u2066', PDI = '\u2069';
    const isoLtr = s => `${LRI}${s}${PDI}`;
    const svgAnchor = rodMeta.anchor.replace(/(M\d+×\d+)/, m => isoLtr(m));
    const svgBit = isoLtr(rodMeta.bit);
    const svgRecLabel = rec.label.replace(/(?:PPR\s*)?(?:Ø?\d+(?:×\d+)?\s*mm|\d+(?:\.\d+)?"(?:\s*Black Steel)?)/g, m => isoLtr(m));

    const svgHtml = `<svg viewBox="0 0 ${svgW} ${svgH}" style="direction:ltr;width:100%;height:auto;" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="${svgW}" height="${svgH}" rx="10" fill="var(--surface-2)"/>
      <!-- Concrete Slab Ceiling -->
      <rect x="14" y="14" width="632" height="16" fill="var(--border)" fill-opacity="0.5"/>
      <line x1="14" y1="${ceilY}" x2="646" y2="${ceilY}" stroke="var(--text)" stroke-width="2.2"/>
      <text x="636" y="25" text-anchor="start" direction="rtl" unicode-bidi="isolate" font-size="10" font-weight="800" fill="var(--text)">سقف خرساني (${svgAnchor} · بنطة ${svgBit})</text>
      <!-- Duct / Pipe Run -->
      ${hngSys === 'chw' ? `<rect x="${x0}" y="${pipeY-5}" width="${runPx}" height="${pipeH+10}" rx="5" fill="var(--info)" fill-opacity="0.22" stroke="var(--info)" stroke-width="1.2" stroke-dasharray="4,2"/>` : ''}
      <!-- Hangers & Rods (drawn behind pipe & label pill for crisp readability) -->
      ${rodsSvg}
      ${spDimSvg}
      <rect x="${x0}" y="${pipeY}" width="${runPx}" height="${pipeH}" rx="${hngSys==='duct'?2:6}" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/>
      <rect x="${(x0+x1)/2 - 148}" y="${pipeY + pipeH/2 - 8}" width="296" height="16" rx="4" fill="var(--surface)" fill-opacity="0.92"/>
      <text x="${(x0+x1)/2}" y="${pipeY + pipeH/2 + 4}" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11" font-weight="800" fill="var(--text)">${svgRecLabel} · ${isoLtr(`L = ${L} m`)} (${hngCount} تحميلة${compressed?' · عرض تمثيلي':''})</text>
      <!-- Drop Height pill -->
      <rect x="12" y="${(ceilY + pipeY)/2 - 9}" width="74" height="17" rx="4" fill="var(--surface-2)" fill-opacity="0.94" stroke="var(--border)" stroke-width="0.8"/>
      <text x="49" y="${(ceilY + pipeY)/2 + 3}" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10" font-weight="800" fill="var(--primary)">سقوط ${isoLtr(`${dropM} m`)}</text>
      <!-- Total Run Dimension -->
      <line x1="${x0}" y1="182" x2="${x1}" y2="182" stroke="var(--text-muted)" stroke-width="1.3"/>
      <line x1="${x0}" y1="176" x2="${x0}" y2="188" stroke="var(--text-muted)" stroke-width="1.3"/>
      <line x1="${x1}" y1="176" x2="${x1}" y2="188" stroke="var(--text-muted)" stroke-width="1.3"/>
      <text x="${(x0+x1)/2}" y="197" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10.5" font-weight="800" fill="var(--text-muted)">إجمالي المسار ${isoLtr(`L = ${L} m`)} | بداية/نهاية = ${edgeCm} سم | ${spans} مسافات متساوية × ${actualSpCm} سم</text>
    </svg>`;

    const notes = [];
    if (isOverCode) notes.push(`⚠️ تنبيه كود: المسافة المُدخلة (${maxSp}م) أكبر من الحد الموصى به (${rec.maxSp}م) — راجع اعتماد الاستشاري.`);
    if (hngSys === 'duct') {
      notes.push('SMACNA: أول تحميلة خلال ≤ 60 سم من أي كوع (Elbow) و≤ 30 سم من وصلة الفلكسبل/الكانفاس، ولا تسمح للتيش بعصر العزل.');
      if (rec.isDoubleC) notes.push('تم تفعيل Double C-Channel 41×41 (ضهر في ضهر) أوتوماتيك لأن عرض الدكت أكبر من 1500 mm — وتم ضرب أمتار الـ C-Channel × 2 في الحصر.');
    } else if (hngSys === 'fire') {
      notes.push('NFPA 13 / FM 2-0: ممنوع تيش M8 نهائياً في الحريق (الحد الأدنى M10 / 3/8"). ابعد الهانجر ≥ 30 سم عن أي رشاش قائم (Upright Sprinkler).');
    } else if (hngSys === 'chw') {
      notes.push('MSS SP-58: مقاس الهانجر محسوب على القطر الخارجي للعزل لمنع الجسر الحراري، ويجب لف حاجز البخار (Alu-Tape) بتداخل 5 سم على جانبي الكرسي.');
    } else {
      notes.push(rec.pType && rec.pType.startsWith('ppr')
        ? 'في خطوط الـ PPR المعلقة الطويلة (خاصة الساخن 60°C): فرّق بين أفيز ثابت (Fixed) جنب القطع ومنزلق (Sliding) للتمدد، أو استخدم قشرة صاج مجلفن.'
        : 'في مواسير الصرف Push-Fit (كيسيل): ركّب أفيزين قبل وبعد كل قطعة/راس (Fixed Points) دون قرص عنيف يسبب بيضاوية في الجوان.');
    }
    notes.push(`تذكير PR مهم: اطلب مع الأكمون (${rodMeta.anchor}) أداة التثبيت الخاصة بيه (Setting Tool ${rec.rod}) وبنطة هيلتي مقاس ${rodMeta.bit}.`);

    const hngRows = [
      { item: 'تحاميل / هناجر (Hangers)', spec: hngSys === 'chw' ? `Clevis ${rec.hngNom} (على العزل OD ${rec.insOd}mm)` : rec.profileTxt, unit: 'عدد', qty: hngCount, note: `مسافة كل ${actualSpCm} سم · بداية/نهاية ${edgeCm} سم` }
    ];
    if (rec.trapezeLenM > 0 && trapTotM > 0) {
      hngRows.push({
        item: rec.isDoubleC ? 'ترابيز Double C-Channel (ضهر في ضهر ×2)' : (rec.isCChan ? 'ترابيز C-Channel' : 'ترابيز زاوية حديد مجلفن'),
        spec: `${rec.profileTxt} · طول القطعة ${rec.trapezeLenM}م`,
        unit: 'متر طولي',
        qty: trapTotM,
        note: `${trapBarsNeeded} عود × ${trapBarLen}م (شامل الهالك)`
      });
      if (rec.isCChan) {
        hngRows.push({
          item: `صواميل سوستة + ورد مربعة (Spring Nuts ${rec.rod})`,
          spec: rec.rod,
          unit: 'طقم',
          qty: totalRodsCount,
          note: 'لتثبيت التيش داخل مجرى الـ C-Channel'
        });
      }
    }
    if (hngSys === 'chw') {
      hngRows.push({
        item: `كراسي عازلة (${rec.insName}) + سادل صاج مجلفن`,
        spec: `سمك عزل ${rec.ins}mm · OD ${rec.insOd}mm`,
        unit: 'طقم',
        qty: hngCount,
        note: 'منع الجسر الحراري + لف Alu-Tape بتداخل 5 سم'
      });
    }
    hngRows.push(
      { item: `تيش مجلفن (Threaded Rod ${rec.rod})`, spec: `${rec.rod} · طول سقوط ${dropM}م × ${rec.rodsPerHng} تيش/تحميلة`, unit: 'متر طولي', qty: Number(rodTotalM), note: `${rodBars} سيخ × ${rodBarLen}م (شامل الهالك)` },
      { item: `أكمون تثبيت (${rodMeta.anchor})`, spec: rodMeta.anchor, unit: 'قطعة', qty: anchorsCount, note: `يلزم Setting Tool ${rec.rod} + بنطة هيلتي ${rodMeta.bit}` },
      { item: `صواميل مجلفنة (Hex Nuts ${rec.rod})`, spec: rec.rod, unit: 'قطعة', qty: nutsCount, note: 'صامولة + كونترا صامولة لكل نقطة' },
      { item: `ورد مجلفنة (Washers ${rec.rod})`, spec: rec.rod, unit: 'قطعة', qty: washersCount, note: 'وردة عريضة أسفل وأعلى التحميلة' }
    );
    lastHngXlsxData = {
      items: hngRows,
      meta: {
        title: `حصر ومشتريات التحاميل — ${rec.label}`,
        subtitle: `طول المسار: ${L} م  |  عدد التحاميل: ${hngCount} (كل ${actualSpCm} سم)`,
        date: new Date().toISOString().slice(0, 10)
      }
    };

    lastHngCopyText = `حصر تحاميل (${rec.label}) — طول المسار ${L}م:\n` +
      `• عدد التحاميل: ${hngCount} تحميلة (بمسافة متساوية كل ${actualSpCm} سم · بداية/نهاية ${edgeCm} سم)\n` +
      `• نوع التحميلة: ${rec.profileTxt}\n` +
      trapezeCopyLine + chwCopyLine +
      `• تيش مجلفن ${rec.rod}: ${rodTotalM} م (${rodBars} سيخ × ${rodBarLen}م · شامل الهالك)\n` +
      `• ${rodMeta.anchor}: ${anchorsCount} قطعة + Setting Tool ${rec.rod} + بنطة هيلتي ${rodMeta.bit}\n` +
      `• صواميل وورد (${rec.rod}): ${nutsCount} صامولة + ${washersCount} وردة`;

    setBidiHtml(resEl, `<div class="calc-result">
      <div style="font-size:12px;color:var(--text-muted);font-weight:700;">توزيع التحاميل المتساوي (${rec.label})</div>
      <div class="calc-main-val" style="color:${isOverCode ? 'var(--danger)' : 'var(--primary)'};">${hngCount} تحميلة · كل ${actualSpCm} سم</div>
      <div class="svg-wrap" style="margin:8px 0;">${svgHtml}</div>
      <div style="font-size:12px;font-weight:800;color:var(--primary);margin:6px 0 4px;">📦 حصر الخامات الجاهز للـ PR / MTO:</div>
      <div class="calc-sub-grid">
        <div class="calc-mini"><span>نوع ومقاس التحميلة</span><strong>${rec.profileTxt}</strong></div>
        <div class="calc-mini"><span>تيش مجلفن ${rec.rod} (${rec.rodsPerHng} تيش/تحميلة)</span><strong>${rodTotalM} m (${rodBars} سيخ × ${rodBarLen}m)</strong></div>
        <div class="calc-mini"><span>${rodMeta.anchor} + بنطة هيلتي</span><strong>${anchorsCount} أكمون · بنطة ${rodMeta.bit}</strong></div>
        <div class="calc-mini"><span>صواميل وورد (${rec.rod})</span><strong>${nutsCount} صامولة + ${washersCount} وردة</strong></div>
        ${trapezeMtoHtml}
        ${chwExtraHtml}
      </div>
      <div style="margin-top:8px;font-size:11.5px;color:var(--text-muted);line-height:1.6;">
        ${notes.map(n => `<div>• ${n}</div>`).join('')}
      </div>
    </div>`);
    if (typeof updateCalcStickyBar === 'function') setTimeout(updateCalcStickyBar, 30);
  }

  document.querySelectorAll('[data-hngsys]').forEach(b => b.addEventListener('click', () => {
    hngSys = b.dataset.hngsys;
    document.querySelectorAll('[data-hngsys]').forEach(x => x.classList.toggle('active', x.dataset.hngsys === hngSys));
    syncHngUi(true);
    calcHangers();
  }));
  ['hngDuctStd','hngDuctProfile','hngDuctW','hngDuctH','hngDuctIns','hngFireDia','hngFireMode','hngChwDia','hngChwIns','hngChwInsert','hngChwMode','hngPlumbDia'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.addEventListener('change', () => { syncHngUi(true); calcHangers(); }); el.addEventListener('input', () => { syncHngUi(true); calcHangers(); }); }
  });
  document.getElementById('hngPlumbType').addEventListener('change', () => { populateHngPlumbDias(); syncHngUi(true); calcHangers(); });
  ['hngLen','hngMaxSp','hngEdge','hngDrop','hngRodBar','hngWaste','hngBarLen'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.addEventListener('input', calcHangers); el.addEventListener('change', calcHangers); }
  });
  document.getElementById('btnCopyHng').addEventListener('click', () => copyText(lastHngCopyText || 'لا توجد نتائج للنسخ'));
  if (document.getElementById('btnExportHngXlsx')) {
    document.getElementById('btnExportHngXlsx').addEventListener('click', async () => {
      if (!lastHngXlsxData.items.length) { showToast('احسب التحاميل أولاً'); return; }
      const bytes = MEP.buildHangersMtoXlsxBytes(lastHngXlsxData.items, lastHngXlsxData.meta);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const filename = `MEP_Go_Hangers_PR_${new Date().toISOString().slice(0,10)}.xlsx`;
      await shareOrDownloadFile(blob, filename, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'حصر ومشتريات التحاميل (Hangers PR)', 'ملف إكسل حصر التحاميل من MEP Go — by Tefa', false);
    });
  }
  document.getElementById('btnSaveHng').addEventListener('click', () => {
    openPickProjectModal({ title: 'حفظ حصر التحاميل في مشروع', type: 'تحاميل', summary: lastHngCopyText });
  });

  function updateCalcStickyBar() {
    const bar = document.getElementById('calcStickyBar');
    const valEl = document.getElementById('calcStickyVal');
    if (!bar || !valEl) return;
    const isCalcOpen = document.getElementById('tab-calc').classList.contains('active');
    if (!isCalcOpen) { bar.classList.remove('show'); return; }
    const activePane = Array.from(document.querySelectorAll('#tab-calc .calc-pane')).find(p => getComputedStyle(p).display !== 'none');
    if (!activePane) { bar.classList.remove('show'); return; }
    const resBox = activePane.querySelector('.calc-result');
    if (!resBox) { bar.classList.remove('show'); return; }
    const rect = resBox.getBoundingClientRect();
    const isBelowFold = rect.top > window.innerHeight - 95;
    if (!isBelowFold) { bar.classList.remove('show'); return; }
    const mainVal = resBox.querySelector('.calc-main-val');
    const firstDiv = resBox.querySelector('div');
    const labelTxt = (firstDiv && firstDiv !== mainVal ? firstDiv.textContent : 'النتيجة').replace(/\s+/g, ' ').trim();
    const numTxt = (mainVal ? mainVal.textContent : resBox.textContent).replace(/\s+/g, ' ').trim();
    if (!numTxt) { bar.classList.remove('show'); return; }
    const isLtrMain = !!(mainVal && mainVal.classList.contains('ltr'));
    valEl.textContent = '';
    const lblEl = document.createElement('span');
    lblEl.className = 'calc-sticky-lbl';
    lblEl.innerHTML = formatBidiText ? formatBidiText(labelTxt) : esc(labelTxt);
    const numEl = document.createElement('span');
    numEl.className = 'calc-sticky-num' + (isLtrMain ? ' ltr' : '');
    if (isLtrMain) numEl.textContent = numTxt;
    else numEl.innerHTML = formatBidiText ? formatBidiText(numTxt) : esc(numTxt);
    valEl.appendChild(lblEl);
    valEl.appendChild(numEl);
    bar.classList.add('show');
  }

  document.getElementById('btnStickyScroll').addEventListener('click', () => {
    const activePane = Array.from(document.querySelectorAll('#tab-calc .calc-pane')).find(p => getComputedStyle(p).display !== 'none');
    const resBox = activePane && activePane.querySelector('.calc-result');
    if (resBox) resBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  window.addEventListener('scroll', updateCalcStickyBar, { passive: true });
  window.addEventListener('resize', updateCalcStickyBar, { passive: true });


  MEP.selectCalc = selectCalc;
  MEP.renderDwMto = renderDwMto;
  MEP.updateCalcStickyBar = updateCalcStickyBar;
  MEP.initCalcs = function() {
    populateUnits(); populateHngPlumbDias(); initChwDropdown(); renderHwFixtures(); renderDfuFixtures();
    captureDefaultCalcInputs(); restoreCalcInputs();
    renderHwFixtures(); renderDfuFixtures();
    syncDuctUi(); calcLoad(); calcChw(); calcWater(); calcBooster();
    calcHotWater(); calcStorm(); syncGasFireUi(); calcFireTank(); calcFirePipe();
    syncDomTankUi(); calcDrainage(); calcDuctWt(); renderDwMto(); calcExpTank(); calcGenVent(); syncExhUnitsUi(); calcVent(); syncOutletTypeUi(); calcOutlets(); syncHngUi(true); calcHangers();
    renderCalcNav();
    setTimeout(updateCalcStickyBar, 100);
  };

  /* ==================== BOOTSTRAP & PWA SERVICE WORKER ==================== */
  MEP.bootstrapCore();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})(window.MEP);
