(function(MEP) {
  'use strict';
  const { KB_FOLDERS, QA_FOLDERS, SVG_EYE, SVG_EYE_OFF, SEED_STATE } = MEP;

  function parseChatExperienceBlock(raw) {
    const clean = String(raw || '').replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim();
    const res = { title: '', discipline: '', tag: '', projectContext: '', lesson: '', journal: '', checklist: '' };
    const mapDisc = (v) => {
      const s = v.toLowerCase();
      if (s.includes('تكييف') || s.includes('hvac')) return 'تكييف';
      if (s.includes('سباك') || s.includes('صحي') || s.includes('plumb')) return 'سباكة';
      if (s.includes('حريق') || s.includes('fire')) return 'حريق';
      if (s.includes('bim') || s.includes('revit') || s.includes('ريفيت')) return 'BIM & Revit';
      if (s.includes('مكتب') || s.includes('عام') || s.includes('tech')) return 'مكتب فني وعام';
      return '';
    };
    const mapTag = (v) => {
      if (v.includes('كود')) return 'كود';
      if (v.includes('مشروع') || v.includes('استشاري')) return 'اشتراط مشروع خاص';
      if (v.includes('تنفيذ') || v.includes('خبرة')) return 'خبرة تنفيذية';
      return '';
    };
    const fieldRe = /^(النوع|العنوان|التخصص|التصنيف|المشروع|الدرس|الوصف|Checklist)\s*[:：]\s*(.*)$/;
    let activeKey = null;
    clean.split(/\r?\n/).forEach(line => {
      const normLine = line.trim().replace(/^[-*•📌💡📝✅\s]+/, '').replace(/\*\*/g, '');
      const m = normLine.match(fieldRe);
      if (m) {
        activeKey = m[1];
        const val = m[2].trim();
        if (!val || val === '-' || val === '—') return;
        if (activeKey === 'العنوان') res.title = val;
        else if (activeKey === 'التخصص') res.discipline = mapDisc(val);
        else if (activeKey === 'التصنيف') res.tag = mapTag(val);
        else if (activeKey === 'المشروع') res.projectContext = val;
        else if (activeKey === 'الدرس') res.lesson = val;
        else if (activeKey === 'الوصف') res.journal = val;
        else if (activeKey === 'Checklist') res.checklist = val;
      } else if (activeKey === 'الوصف' && line.trim()) {
        res.journal = res.journal ? (res.journal + '\n' + line.trim()) : line.trim();
      } else if (activeKey === 'الدرس' && line.trim()) {
        res.lesson = res.lesson ? (res.lesson + ' ' + line.trim()) : line.trim();
      }
    });
    return res;
  }
  /* ==================== STORAGE ENGINE ==================== */
  const DB_NAME = 'mep_field_companion_db_v11';
  const STORE_NAME = 'app_state';
  let state = JSON.parse(JSON.stringify(SEED_STATE));
  let dbInstance = null;

  function openDB() {
    return new Promise((resolve) => {
      try {
        if (!window.indexedDB) return resolve(null);
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
        };
        req.onsuccess = (e) => { dbInstance = e.target.result; resolve(dbInstance); };
        req.onerror = () => resolve(null);
      } catch (err) { resolve(null); }
    });
  }

    function parseTimeToSec(str) {
    const s = String(str || '').trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) return Number(s);
    const parts = s.split(':').map(Number);
    if (parts.some(isNaN)) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }
  function detectSourceMeta(src) {
    const rawUrl = (src.url || '').trim();
    const low = rawUrl.toLowerCase();
    if (!rawUrl) return { icon: '📘', defLabel: 'مرجع كود', cls: 'is-text', isLink: false, isYt: false };
    if (low.includes('youtube.com') || low.includes('youtu.be')) return { icon: '🎬', defLabel: 'فيديو يوتيوب', cls: 'is-yt', isLink: true, isYt: true };
    if (low.includes('drive.google.com') || low.endsWith('.pdf')) return { icon: '📄', defLabel: 'ملف Drive / PDF', cls: '', isLink: true, isYt: false };
    return { icon: '🔗', defLabel: 'رابط مرجعي', cls: '', isLink: true, isYt: false };
  }
  function buildSourceHref(url, timeStr) {
    let href = (url || '').trim();
    if (!href) return '';
    if (!/^https?:\/\//i.test(href)) href = 'https://' + href;
    const sec = parseTimeToSec(timeStr);
    if (sec !== null && sec > 0) {
      try {
        const u = new URL(href);
        const host = u.hostname.toLowerCase();
        if (host.includes('youtube.com') || host.includes('youtu.be')) {
          u.searchParams.set('t', sec + 's');
          return u.toString();
        }
      } catch (e) {}
    }
    return href;
  }
  function renderSourcesChipsHtml(sources) {
    if (!Array.isArray(sources) || !sources.length) return '';
    return `<div class="src-chips-wrap">${sources.map((s) => {
      const meta = detectSourceMeta(s);
      const lbl = (s.label || '').trim() || meta.defLabel;
      const tBadge = (meta.isYt && (s.time || '').trim()) ? `<span class="src-time-tag ltr">${esc(s.time.trim())}</span>` : '';
      if (!meta.isLink) return `<span class="src-chip is-text">${meta.icon} ${esc(lbl)}</span>`;
      const href = buildSourceHref(s.url, s.time);
      return `<a class="src-chip ${meta.cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer" data-srcurl="${esc(href)}">${meta.icon} ${esc(lbl)} ${tBadge}</a>`;
    }).join('')}</div>`;
  }
  function bindSourcesChips(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('[data-srcurl]').forEach(a => a.addEventListener('click', (ev) => {
      if (!navigator.onLine) {
        ev.preventDefault();
        copyText(a.dataset.srcurl, 'أنت أوفلاين حالياً — تم نسخ الرابط للمراجعة عند توفر الشبكة 📋');
      }
    }));
  }
  function mountSourcesEditor(wrapId, btnId, arr) {
    function draw() {
      const w = document.getElementById(wrapId);
      if (!w) return;
      w.innerHTML = arr.map((r, i) => `<div class="src-editor-row">
        <input type="text" data-srcl="${i}" value="${esc(r.label || '')}" placeholder="الاسم / جدول الكود (اختياري)">
        <input type="url" class="ltr" data-srcu="${i}" value="${esc(r.url || '')}" placeholder="رابط يوتيوب / Drive (اختياري)">
        <input type="text" class="ltr" data-srct="${i}" value="${esc(r.time || '')}" placeholder="mm:ss">
        <button class="icon-btn" style="width:32px;height:32px;flex-shrink:0;" data-srcd="${i}">✕</button>
      </div>`).join('');
      w.querySelectorAll('[data-srcl]').forEach(inp => inp.addEventListener('input', () => arr[inp.dataset.srcl].label = inp.value));
      w.querySelectorAll('[data-srcu]').forEach(inp => inp.addEventListener('input', () => arr[inp.dataset.srcu].url = inp.value));
      w.querySelectorAll('[data-srct]').forEach(inp => inp.addEventListener('input', () => arr[inp.dataset.srct].time = inp.value));
      w.querySelectorAll('[data-srcd]').forEach(b => b.addEventListener('click', () => { arr.splice(Number(b.dataset.srcd), 1); draw(); }));
    }
    draw();
    const btn = document.getElementById(btnId);
    if (btn) btn.addEventListener('click', () => { arr.push({ label: '', url: '', time: '' }); draw(); });
  }

  function getCardDiscs(k) {
    if (Array.isArray(k.disciplines) && k.disciplines.length) return k.disciplines;
    const d = k.discipline === 'عام' ? 'مكتب فني وعام' : (k.discipline || 'مكتب فني وعام');
    return [d];
  }

  function migrateState(parsed) {
    const base = JSON.parse(JSON.stringify(SEED_STATE));
    const merged = Object.assign(base, parsed);
    if (Array.isArray(merged.knowledgeCards)) {
      merged.knowledgeCards = merged.knowledgeCards.map(k => {
        const discs = getCardDiscs(k);
        return {
          ...k,
          context: k.context || (k.type === 'أكواد' ? 'أكواد ومعايير' : (k.type === 'مذكرات' ? 'تصميم ومكتب فني' : 'تنفيذ وموقع')),
          discipline: discs[0],
          disciplines: discs,
          pinned: !!k.pinned,
          sources: Array.isArray(k.sources) ? k.sources : []
        };
      });
      // Inject new V1.6 seed cards if missing without overwriting user edits
      const exSmacna = merged.knowledgeCards.find(k => k.id === 'kb-duct-smacna');
      const seedSmacna = SEED_STATE.knowledgeCards.find(k => k.id === 'kb-duct-smacna');
      if (exSmacna && seedSmacna) {
        if (!String(exSmacna.details || '').includes('SMACNA Table 4-1M')) {
          exSmacna.details = seedSmacna.details + (exSmacna.details ? '\n\n--- ملاحظاتك السابقة ---\n' + exSmacna.details : '');
        }
        if (!Array.isArray(exSmacna.sources) || !exSmacna.sources.length) {
          exSmacna.sources = JSON.parse(JSON.stringify(seedSmacna.sources || []));
        }
      }
      const existingVentKb = merged.knowledgeCards.find(k => k.id === 'kb-vent-codes');
      const seedVentKb = SEED_STATE.knowledgeCards.find(k => k.id === 'kb-vent-codes');
      if (existingVentKb && seedVentKb && (!Array.isArray(existingVentKb.quickPoints) || existingVentKb.svgType !== 'vent_pack')) {
        Object.assign(existingVentKb, JSON.parse(JSON.stringify(seedVentKb)));
        delete existingVentKb.body;
      }
      ['kb-vent-codes', 'kb-duct-fittings-esp', 'kb-canvas-flex', 'kb-welding-rods', 'kb-fire-sprinklers', 'kb-fire-pipes-drain-fdc', 'kb-fire-hangers', 'kb-chw-insulation', 'kb-hvac-piping-ref', 'kb-sanitary-slopes', 'kb-external-chlorination'].forEach(sid => {
        if (!merged.knowledgeCards.some(k => k.id === sid)) {
          const seedCard = SEED_STATE.knowledgeCards.find(k => k.id === sid);
          if (seedCard) merged.knowledgeCards.push(JSON.parse(JSON.stringify(seedCard)));
        }
      });
    }
    if (Array.isArray(merged.experienceLogs)) {
      merged.experienceLogs = merged.experienceLogs.map(e => ({
        ...e,
        promotedIds: Array.isArray(e.promotedIds) ? e.promotedIds : (e.promotedTo ? ['chk-hvac'] : []),
        sources: Array.isArray(e.sources) ? e.sources : []
      }));
    }
    
      const chkHvac = Array.isArray(merged.checklists) && merged.checklists.find(c => c.id === 'chk-hvac');
      const seedHvac = SEED_STATE.checklists.find(c => c.id === 'chk-hvac');
      if (chkHvac && seedHvac) {
        const h11Item = chkHvac.items.find(it => it.id === 'h11');
        const seedH11 = seedHvac.items.find(it => it.id === 'h11');
        if (h11Item && seedH11 && h11Item.text.includes('مسافة 1.5D مستقيمة')) {
          h11Item.text = seedH11.text;
        }
        ['h12', 'h13'].forEach(hid => {
          if (!chkHvac.items.some(it => it.id === hid)) {
            const sit = seedHvac.items.find(it => it.id === hid);
            if (sit) chkHvac.items.push(JSON.parse(JSON.stringify(sit)));
          }
        });
      }
    if (!Array.isArray(merged.tests) || !merged.tests.length) {
      merged.tests = JSON.parse(JSON.stringify(SEED_STATE.tests));
    } else {
      SEED_STATE.tests.forEach(seedT => {
        if (!merged.tests.some(t => t.id === seedT.id)) merged.tests.push(JSON.parse(JSON.stringify(seedT)));
      });
    }
    if (Array.isArray(merged.checklists)) {
      merged.checklists = merged.checklists.map(c => ({ ...c, folder: c.folder || c.discipline || 'تكييف' }));
      SEED_STATE.checklists.forEach(seedChk => {
        const existingChk = merged.checklists.find(c => c.id === seedChk.id);
        if (!existingChk) {
          merged.checklists.push(JSON.parse(JSON.stringify(seedChk)));
        } else if (Array.isArray(seedChk.items)) {
          if (!Array.isArray(existingChk.items)) existingChk.items = [];
          seedChk.items.forEach(sItem => {
            const exists = existingChk.items.some(it => (sItem.id && it.id === sItem.id) || (it.text && sItem.text && it.text.trim() === sItem.text.trim()));
            if (!exists) existingChk.items.push(JSON.parse(JSON.stringify(sItem)));
          });
        }
      });
    }
    if (!merged.timerState) merged.timerState = { testId: null, presetMin: 30, remainingMs: 30 * 60 * 1000, endTs: null };
    if (!Array.isArray(merged.ductMtoItems)) merged.ductMtoItems = [];
    if (typeof merged.unsavedChanges !== 'number') merged.unsavedChanges = 0;
    if (typeof merged.backupSnoozeUntil !== 'number') merged.backupSnoozeUntil = 0;
    merged.version = 4;
    return merged;
  }

  async function loadState() {
    const db = await openDB();
    if (db) {
      try {
        const saved = await new Promise((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get('main');
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        });
        if (saved && saved.version) { state = migrateState(saved); return; }
      } catch (e) {}
    }
    try {
      const ls = localStorage.getItem(DB_NAME);
      if (ls) {
        const parsed = JSON.parse(ls);
        if (parsed && parsed.version) state = migrateState(parsed);
      }
    } catch (e) {}
  }

  function saveState(opts) {
    if (!opts || !opts.silentChange) {
      state.unsavedChanges = (state.unsavedChanges || 0) + 1;
    }
    if (dbInstance) {
      try { dbInstance.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put(state, 'main'); } catch (e) {}
    }
    try { localStorage.setItem(DB_NAME, JSON.stringify(state)); } catch (e) {}
    updateBackupIndicator();
  }

  /* ==================== HELPERS, AUDIO, ICS, MODAL STACK, LIGHTBOX ==================== */
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function copyText(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(msg || 'تم النسخ ✅')).catch(() => fallbackCopy(text, msg));
    } else fallbackCopy(text, msg);
  }
  function fallbackCopy(text, msg) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); showToast(msg || 'تم النسخ ✅'); }
    catch (e) { showToast('تعذر النسخ تلقائياً'); }
    document.body.removeChild(ta);
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const maxW = 1100;
          let w = img.width, h = img.height;
          if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));
  }

  function splitTopLevelSpecRules(rawStr) {
    const s = String(rawStr == null ? '' : rawStr).trim();
    if (!s) return [];
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '(') { depth++; continue; }
      if (ch === ')') { if (depth > 0) depth--; continue; }
      if (depth === 0 && (ch === '·' || ch === '|')) {
        if (i > 0 && i + 1 < s.length && /\s/.test(s[i - 1]) && /\s/.test(s[i + 1])) {
          const piece = s.slice(start, i).trim();
          if (piece) parts.push(piece);
          let j = i + 1;
          while (j < s.length && /\s/.test(s[j])) j++;
          start = j;
          i = j - 1;
        }
      }
    }
    const tail = s.slice(start).trim();
    if (tail) parts.push(tail);
    return parts;
  }

  const BIDI_AR_RE = /[\u0600-\u06FF]/;
  const BIDI_TECH_ANY_RE = /[A-Za-z0-9\u00BC-\u00BE\u2150-\u215E\u00B0"<>≤≥±→]/;
  const BIDI_TECH_RUN_RE = /https?:\/\/[^\s<>"')]+|(?:[<>≤≥±~≈+\-−×Ø@][ \t]*){0,2}[A-Za-z0-9\u00BC-\u00BE\u2150-\u215E]+(?:(?:[.,:\/×–\-→=+°%²³"'−~≈±<>≤≥Ø@·]+|[ \t]+(?:[+\-−×Ø≤≥<>±→~≈][ \t]*)?)[A-Za-z0-9\u00BC-\u00BE\u2150-\u215E]+)*(?:"|'|°[CF]?|%|²|³|×)?(?:°م|[ \t]*(?:م\/ث|م²|م³|سم|مم|م)(?![\u0600-\u06FF]))?/g;

  function formatBidiInlineChunk(rawChunk) {
    const s = String(rawChunk || '');
    if (!s) return '';
    if (!BIDI_AR_RE.test(s) && !s.includes('\u2190') && !/\s[·|]\s/.test(s) && BIDI_TECH_ANY_RE.test(s)) {
      const mWrap = s.match(/^([\s\u2022•▪▸►\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]*)(.*?)(\s*)$/u);
      if (mWrap && mWrap[2]) {
        return esc(mWrap[1]) + `<bdi dir="ltr" class="bidi-ltr">${esc(mWrap[2])}</bdi>` + esc(mWrap[3]);
      }
    }
    // Split on top-level balanced parentheses first
    let out = '';
    let i = 0;
    let plainStart = 0;

    const processPlain = (seg) => {
      if (!seg) return '';
      if (!BIDI_AR_RE.test(seg) && BIDI_TECH_ANY_RE.test(seg) && !/\s[·|]\s/.test(seg)) {
        const mLead = seg.match(/^(\s*)(.*?)(\s*)$/);
        if (mLead && mLead[2]) {
          return esc(mLead[1]) + `<bdi dir="ltr" class="bidi-ltr">${esc(mLead[2])}</bdi>` + esc(mLead[3]);
        }
      }
      let res = '';
      let lastIdx = 0;
      BIDI_TECH_RUN_RE.lastIndex = 0;
      let m;
      while ((m = BIDI_TECH_RUN_RE.exec(seg)) !== null) {
        let tok = m[0];
        let start = m.index;
        let trail = '';
        // Strip trailing Arabic prose units (م/ث, م², م³, سم, مم, م) so Arabic reading order stays natural;
        // only keep °م attached to temperature digits so ° does not detach onto the wrong token.
        if (!/°م$/.test(tok)) {
          const mArUnit = tok.match(/(\s*(?:م\/ث|م²|م³|سم|مم|م))$/);
          if (mArUnit) {
            trail = mArUnit[1] + trail;
            tok = tok.slice(0, tok.length - mArUnit[1].length);
          }
        }
        const mTrim = tok.match(/([.,:;!?\-–\s]+)$/);
        if (mTrim) {
          trail = mTrim[1] + trail;
          tok = tok.slice(0, tok.length - mTrim[1].length);
        }
        if (!tok || !BIDI_TECH_ANY_RE.test(tok)) continue;
        // Skip single plain English/punctuation noise? Keep all digits, fractions, operators, Latin words >=1 char
        res += esc(seg.slice(lastIdx, start));
        res += `<bdi dir="ltr" class="bidi-ltr">${esc(tok)}</bdi>` + esc(trail);
        lastIdx = start + m[0].length;
      }
      res += esc(seg.slice(lastIdx));
      return res;
    };

    while (i < s.length) {
      if (s[i] === '(') {
        let depth = 1;
        let j = i + 1;
        while (j < s.length && depth > 0) {
          if (s[j] === '(') depth++;
          else if (s[j] === ')') depth--;
          j++;
        }
        if (depth === 0) {
          if (i > plainStart) out += processPlain(s.slice(plainStart, i));
          const inner = s.slice(i + 1, j - 1);
          if (!BIDI_AR_RE.test(inner) && !inner.includes('\u2190') && BIDI_TECH_ANY_RE.test(inner)) {
            out += `<bdi dir="ltr" class="bidi-ltr">${esc('(' + inner + ')')}</bdi>`;
          } else {
            out += esc('(') + formatBidiLine(inner) + esc(')');
          }
          i = j;
          plainStart = j;
          continue;
        }
      }
      i++;
    }
    if (plainStart < s.length) out += processPlain(s.slice(plainStart));
    return out;
  }

  function formatBidiLine(line) {
    if (!line) return '';
    // Crucial Arrow Rule: keep RTL ← outside <bdi> while isolating each side separately (respecting parens)
    let out = '';
    let depth = 0;
    let start = 0;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '(') depth++;
      else if (line[i] === ')' && depth > 0) depth--;
      else if (depth === 0 && line[i] === '\u2190') {
        let lEnd = i;
        while (lEnd > start && /\s/.test(line[lEnd - 1])) lEnd--;
        let rStart = i + 1;
        while (rStart < line.length && /\s/.test(line[rStart])) rStart++;
        out += formatBidiInlineChunk(line.slice(start, lEnd));
        out += esc(line.slice(lEnd, rStart));
        start = rStart;
        i = rStart - 1;
      }
    }
    out += formatBidiInlineChunk(line.slice(start));
    return out;
  }

  function formatBidiText(rawStr) {
    const s = String(rawStr == null ? '' : rawStr);
    if (!s) return '';
    const parts = s.split(/(\r?\n)/);
    let out = '';
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 1) out += parts[i];
      else out += formatBidiLine(parts[i]);
    }
    return out;
  }

  function renderSpecValueHtml(rawVal) {
    const parts = splitTopLevelSpecRules(rawVal);
    if (parts.length >= 2) {
      return {
        isPills: true,
        html: `<span class="spec-pills" dir="rtl">${parts.map(p => `<span class="spec-pill" dir="rtl">${formatBidiText(p)}</span>`).join('')}</span>`
      };
    }
    return { isPills: false, html: formatBidiText(rawVal) };
  }

  const BIDI_VOID_TAGS = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
  const BIDI_PROT_TAGS = new Set(['svg','script','style','option','textarea','bdi']);
  function decodeBasicEntities(s) {
    return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  }
  function formatBidiHtml(htmlStr) {
    const src = String(htmlStr == null ? '' : htmlStr);
    if (!src) return '';
    const tagRe = /<(\/?)([a-zA-Z0-9]+)([^>]*)>/g;
    const stack = [];
    let out = '';
    let last = 0;
    let m;
    while ((m = tagRe.exec(src)) !== null) {
      if (m.index > last) {
        const txt = src.slice(last, m.index);
        if (stack.some(x => x.prot) || !txt.trim()) {
          out += txt;
        } else {
          out += formatBidiText(decodeBasicEntities(txt));
        }
      }
      out += m[0];
      const isClose = m[1] === '/';
      const tag = m[2].toLowerCase();
      const attrs = m[3] || '';
      const selfClose = /\/\s*$/.test(attrs) || BIDI_VOID_TAGS.has(tag);
      if (isClose) {
        for (let k = stack.length - 1; k >= 0; k--) {
          if (stack[k].tag === tag) { stack.length = k; break; }
        }
      } else if (!selfClose) {
        const hasLtrCls = /\bclass\s*=\s*["'][^"']*\b(?:ltr|en-inline|bidi-ltr)\b/i.test(attrs);
        const isProt = BIDI_PROT_TAGS.has(tag) || hasLtrCls;
        stack.push({ tag, prot: isProt });
      }
      last = tagRe.lastIndex;
    }
    if (last < src.length) {
      const tail = src.slice(last);
      if (stack.some(x => x.prot) || !tail.trim()) out += tail;
      else out += formatBidiText(decodeBasicEntities(tail));
    }
    return out;
  }

  function playAlarmBeep() {
    try {
      if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 400]);
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [0, 0.35, 0.7].forEach(offset => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime + offset);
        gain.gain.setValueAtTime(0.25, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.25);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.26);
      });
    } catch (e) {}
  }

  function downloadIcsReminder(title, minutesFromNow, description) {
    const start = new Date(Date.now() + Math.max(1, minutesFromNow) * 60 * 1000);
    const end = new Date(start.getTime() + 10 * 60 * 1000);
    const fmt = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MEP Go by Tefa//AR',
      'BEGIN:VEVENT', 'UID:mep-' + Date.now() + '@fieldcompanion',
      'DTSTAMP:' + fmt(new Date()), 'DTSTART:' + fmt(start), 'DTEND:' + fmt(end),
      'SUMMARY:⏱️ انتهاء ' + title,
      'DESCRIPTION:' + (description || 'مراجعة قراءة عداد الاختبار في الموقع'),
      'BEGIN:VALARM', 'TRIGGER:-PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:انتهاء زمن الاختبار', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'MEP_Test_Reminder.ics'; a.click();
    URL.revokeObjectURL(url);
    showToast('تم إنشاء ملف التذكير (.ics) — افتحه لحفظ المنبه بالتقويم 🔔');
  }

  let modalStack = [];
  let currentModalMeta = null;

  function openModal(title, html, meta) {
    const wasOpen = document.getElementById('modalBackdrop').classList.contains('open');
    if (meta && meta.pushFromCurrent && currentModalMeta) {
      modalStack.push(currentModalMeta);
    } else if (!meta || !meta.isRestore) {
      modalStack = [];
    }
    currentModalMeta = meta && meta.reopen ? meta : null;
    document.getElementById('modalTitle').innerHTML = formatBidiText(title);
    document.getElementById('modalContent').innerHTML = html;
    document.getElementById('btnModalBack').style.display = modalStack.length ? 'inline-flex' : 'none';
    document.getElementById('modalBackdrop').classList.add('open');
  }

  function popModalOrClose() {
    if (modalStack.length) { modalStack.pop().reopen(true); }
    else closeAllModals();
  }
  function closeAllModals() {
    modalStack = []; currentModalMeta = null;
    document.getElementById('modalBackdrop').classList.remove('open');
  }

  let currentTab = 'home';
  let lastBackExitTs = 0;
  function pushNavGuard(tag) {
    try { history.pushState({ mepNav: tag || true }, ''); } catch (e) {}
  }

  window.addEventListener('popstate', () => {
    if (document.getElementById('lightbox').classList.contains('open')) {
      document.getElementById('lightbox').classList.remove('open');
      pushNavGuard('lb');
      return;
    }
    if (document.getElementById('modalBackdrop').classList.contains('open')) {
      popModalOrClose();
      pushNavGuard('modal');
      return;
    }
    if (currentTab === 'projects' && openProjectId) {
      openProjectId = null; renderProjects(); pushNavGuard('proj'); return;
    }
    if (currentTab === 'qa' && (openChkId || openTestId)) {
      openChkId = null; openTestId = null; renderQA(); pushNavGuard('qa-sub'); return;
    }
    if (currentTab === 'qa' && qaFolder) {
      qaFolder = null; renderQA(); pushNavGuard('qa-root'); return;
    }
    if (currentTab === 'library' && activeKbFolder) {
      activeKbFolder = null; renderLibrary(); pushNavGuard('kb-root'); return;
    }
    if (currentTab !== 'home') {
      switchTab('home', true); pushNavGuard('home'); return;
    }
    const now = Date.now();
    if (now - lastBackExitTs < 2200) return;
    lastBackExitTs = now;
    showToast('اسحب مرة تانية للخروج من التطبيق');
    pushNavGuard('exit-guard');
  });

  document.getElementById('btnModalBack').addEventListener('click', popModalOrClose);
  document.getElementById('btnCloseModal').addEventListener('click', closeAllModals);
  document.getElementById('modalBackdrop').addEventListener('click', (e) => { if (e.target.id === 'modalBackdrop') closeAllModals(); });

  function confirmAction(message, onConfirm) {
    openModal('تأكيد العملية', `
      <p style="font-size:14px;margin-bottom:14px;">${esc(message)}</p>
      <div class="btn-row">
        <button class="btn btn-danger" id="btnConfYes" style="flex:1;">نعم، تأكيد</button>
        <button class="btn btn-outline" id="btnConfNo" style="flex:1;">إلغاء</button>
      </div>
    `, { pushFromCurrent: !!currentModalMeta });
    document.getElementById('btnConfYes').addEventListener('click', onConfirm);
    document.getElementById('btnConfNo').addEventListener('click', popModalOrClose);
  }

  function openLightboxHtml(innerHtml) {
    document.getElementById('lightboxInner').innerHTML = innerHtml;
    document.getElementById('lightbox').classList.add('open');
  }
  document.getElementById('btnCloseLightbox').addEventListener('click', () => document.getElementById('lightbox').classList.remove('open'));
  document.getElementById('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') document.getElementById('lightbox').classList.remove('open'); });

  let storagePersistedStatus = null;
  async function requestPersistentStorage() {
    try {
      if (navigator.storage && navigator.storage.persisted) {
        let ok = await navigator.storage.persisted();
        if (!ok && navigator.storage.persist) {
          ok = await navigator.storage.persist();
        }
        storagePersistedStatus = !!ok;
      }
    } catch (e) { storagePersistedStatus = false; }
  }

  function updateBackupIndicator() {
    const dot = document.getElementById('backupDot');
    const daysSince = state.lastBackupAt ? (Date.now() - state.lastBackupAt) / (24 * 60 * 60 * 1000) : 999;
    const hasChanges = (state.unsavedChanges || 0) > 0;
    const needsDot = !state.lastBackupAt || (daysSince > 7 && hasChanges);
    if (dot) dot.classList.toggle('show', needsDot);
    renderBackupBanner();
  }

  function renderBackupBanner() {
    const wrap = document.getElementById('backupBannerWrap');
    if (!wrap) return;
    const now = Date.now();
    const snoozed = state.backupSnoozeUntil && now < state.backupSnoozeUntil;
    const daysSince = state.lastBackupAt ? Math.floor((now - state.lastBackupAt) / (24 * 60 * 60 * 1000)) : null;
    const changes = state.unsavedChanges || 0;
    const showBanner = !snoozed && changes > 0 && (daysSince === null || daysSince >= 7 || changes >= 10);
    if (!showBanner) { wrap.innerHTML = ''; return; }
    const msg = daysSince === null
      ? `عندك <strong>${changes}</strong> تعديل جديد ولم تأخذ نسخة احتياطية بعد. احفظ نسخة على درايف أو واتساب في 3 ثواني.`
      : `مر <strong>${daysSince} يوم</strong> من آخر نسخة احتياطية وعندك <strong>${changes}</strong> تعديل جديد.`;
    wrap.innerHTML = `
      <div class="backup-banner">
        <div class="backup-banner-head">
          <span>🛡️ تذكير حماية بياناتك (Backup)</span>
          <button class="btn btn-soft btn-sm" id="btnSnoozeBackup" style="padding:3px 9px;font-size:11px;">تأجيل 3 أيام</button>
        </div>
        <div class="backup-banner-sub">${msg}</div>
        <div class="btn-row" style="margin-top:2px;">
          <button class="btn btn-primary btn-sm" id="btnQuickBackupShare" style="flex:1;">📤 حفظ ومشاركة (Drive / WhatsApp)</button>
        </div>
      </div>`;
    document.getElementById('btnSnoozeBackup').addEventListener('click', () => {
      state.backupSnoozeUntil = Date.now() + 3 * 24 * 60 * 60 * 1000;
      saveState({ silentChange: true });
      showToast('تم تأجيل التذكير 3 أيام');
    });
    document.getElementById('btnQuickBackupShare').addEventListener('click', () => exportAndShareBackup(true));
  }

  async function shareOrDownloadFile(blob, filename, mimeType, shareTitle, shareText, preferShare) {
    if (preferShare && navigator.share && typeof File !== 'undefined') {
      try {
        const file = new File([blob], filename, { type: mimeType });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ title: shareTitle, text: shareText, files: [file] });
          return 'shared';
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return 'cancelled';
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }

  async function exportAndShareBackup(preferShare) {
    const snapshot = JSON.parse(JSON.stringify(state));
    snapshot.lastBackupAt = Date.now();
    snapshot.unsavedChanges = 0;
    const filename = `MEP_Field_Backup_${new Date().toISOString().slice(0,10)}.json`;
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const res = await shareOrDownloadFile(
      blob, filename, 'application/json',
      'نسخة احتياطية — MEP Go — by Tefa',
      'ملف النسخة الاحتياطية لبيانات ومشاريع MEP Go — by Tefa',
      preferShare
    );
    if (res !== 'cancelled') {
      state.lastBackupAt = snapshot.lastBackupAt;
      state.unsavedChanges = 0;
      state.backupSnoozeUntil = 0;
      saveState({ silentChange: true });
      showToast(res === 'shared' ? 'تمت مشاركة النسخة الاحتياطية بنجاح ✅' : 'تم تنزيل ملف النسخة الاحتياطية ✅');
    }
    return res;
  }

  /* ---- Smart Merge Engine (Device Sync without Data Loss) ---- */
  function computeSmartMerge(currentState, incomingRaw) {
    const inc = migrateState(incomingRaw);
    const out = JSON.parse(JSON.stringify(currentState));
    const stats = { addedKb: 0, updatedKb: 0, addedExp: 0, updatedExp: 0, addedProj: 0, mergedProjEntries: 0, addedMto: 0 };

    const mergeById = (curArr, incArr, addKey, updKey) => {
      const map = new Map(curArr.map((x, idx) => [x.id, idx]));
      incArr.forEach(item => {
        if (!item || !item.id) return;
        if (!map.has(item.id)) {
          curArr.unshift(JSON.parse(JSON.stringify(item)));
          map.set(item.id, 0);
          stats[addKey]++;
        } else {
          const curIdx = curArr.findIndex(x => x.id === item.id);
          const curItem = curArr[curIdx];
          const curTs = curItem.updatedAt || 0;
          const incTs = item.updatedAt || 0;
          if (incTs > curTs) {
            curArr[curIdx] = JSON.parse(JSON.stringify(item));
            stats[updKey]++;
          }
        }
      });
    };

    mergeById(out.knowledgeCards, inc.knowledgeCards || [], 'addedKb', 'updatedKb');
    mergeById(out.experienceLogs, inc.experienceLogs || [], 'addedExp', 'updatedExp');

    // Deep merge Projects (preserve sub-entries savedCalcs, savedTests, notes by id)
    (inc.projects || []).forEach(incProj => {
      if (!incProj || !incProj.id) return;
      const normName = (s) => String(s || '').trim().toLowerCase();
      const curProj = out.projects.find(p => p.id === incProj.id || (normName(p.name) && normName(p.name) === normName(incProj.name)));
      if (!curProj) {
        out.projects.unshift(JSON.parse(JSON.stringify(incProj)));
        stats.addedProj++;
      } else {
        ['savedCalcs', 'savedTests', 'notes'].forEach(arrName => {
          const curSub = Array.isArray(curProj[arrName]) ? curProj[arrName] : (curProj[arrName] = []);
          const existingIds = new Set(curSub.map(e => e.id));
          (incProj[arrName] || []).forEach(entry => {
            if (entry && entry.id && !existingIds.has(entry.id)) {
              curSub.unshift(JSON.parse(JSON.stringify(entry)));
              existingIds.add(entry.id);
              stats.mergedProjEntries++;
            }
          });
        });
      }
    });

    // Merge Checklists & Tests (add any custom items not present)
    (inc.checklists || []).forEach(incChk => {
      const curChk = out.checklists.find(c => c.id === incChk.id);
      if (!curChk) out.checklists.push(JSON.parse(JSON.stringify(incChk)));
      else {
        const ids = new Set((curChk.items || []).map(i => i.id));
        (incChk.items || []).forEach(it => { if (it && it.id && !ids.has(it.id)) curChk.items.push(JSON.parse(JSON.stringify(it))); });
      }
    });

    // Merge Duct MTO items if current empty or distinct
    if (Array.isArray(inc.ductMtoItems) && inc.ductMtoItems.length) {
      if (!Array.isArray(out.ductMtoItems)) out.ductMtoItems = [];
      const curKeys = new Set(out.ductMtoItems.map(x => `${x.dimLabel}|${x.lM}|${x.gauge}|${x.grossKg}`));
      inc.ductMtoItems.forEach(x => {
        const k = `${x.dimLabel}|${x.lM}|${x.gauge}|${x.grossKg}`;
        if (!curKeys.has(k)) { out.ductMtoItems.push(JSON.parse(JSON.stringify(x))); curKeys.add(k); stats.addedMto++; }
      });
    }

    // Union favorites
    const favSet = new Set([...(out.favCalcs || []), ...(inc.favCalcs || [])]);
    out.favCalcs = Array.from(favSet);
    return { mergedState: migrateState(out), stats };
  }

  /* ---- Native Offline OOXML (.xlsx) Generator (Zero External Libs, ZIP Store + CRC32 + Formulas + Cached Values) ---- */
  function xmlEsc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  const CRC32_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32Bytes(u8) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = CRC32_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZipStore(entries) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    entries.forEach(ent => {
      const nameBytes = enc.encode(ent.name);
      const dataBytes = typeof ent.content === 'string' ? enc.encode(ent.content) : ent.content;
      const crc = crc32Bytes(dataBytes);
      const size = dataBytes.length;

      const lh = new Uint8Array(30 + nameBytes.length);
      const lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true);
      lhv.setUint16(6, 0x0800, true); // UTF-8
      lhv.setUint16(8, 0, true); // STORE
      lhv.setUint16(10, 0, true);
      lhv.setUint16(12, 0x5421, true);
      lhv.setUint32(14, crc, true);
      lhv.setUint32(18, size, true);
      lhv.setUint32(22, size, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      parts.push(lh, dataBytes);

      const ch = new Uint8Array(46 + nameBytes.length);
      const chv = new DataView(ch.buffer);
      chv.setUint32(0, 0x02014b50, true);
      chv.setUint16(4, 20, true);
      chv.setUint16(6, 20, true);
      chv.setUint16(8, 0x0800, true);
      chv.setUint16(10, 0, true);
      chv.setUint16(12, 0, true);
      chv.setUint16(14, 0x5421, true);
      chv.setUint32(16, crc, true);
      chv.setUint32(20, size, true);
      chv.setUint32(24, size, true);
      chv.setUint16(28, nameBytes.length, true);
      chv.setUint16(30, 0, true);
      chv.setUint16(32, 0, true);
      chv.setUint16(34, 0, true);
      chv.setUint16(36, 0, true);
      chv.setUint32(38, 0, true);
      chv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);

      offset += lh.length + size;
    });

    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + cdSize + 22;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    parts.forEach(p => { out.set(p, pos); pos += p.length; });
    central.forEach(c => { out.set(c, pos); pos += c.length; });
    out.set(eocd, pos);
    return out;
  }

  function buildDuctMtoXlsxBytes(items, meta) {
    const title = (meta && meta.title) || 'حصر كميات الصاج المجلفن والعزل الحراري (Duct MTO)';
    const dateStr = (meta && meta.date) || new Date().toISOString().slice(0, 10);
    const cellStr = (ref, val, s) => `<c r="${ref}" t="inlineStr" s="${s}"><is><t>${xmlEsc(val)}</t></is></c>`;
    const cellNum = (ref, val, s) => `<c r="${ref}" s="${s}"><v>${Number(val).toFixed(2)}</v></c>`;
    const cellInt = (ref, val, s) => `<c r="${ref}" s="${s}"><v>${Math.round(Number(val))}</v></c>`;
    const cellFormula = (ref, formula, cachedVal, s) => `<c r="${ref}" s="${s}"><f>${xmlEsc(formula)}</f><v>${Number(cachedVal).toFixed(2)}</v></c>`;

    const rows = [];
    // Row 1: Title Banner (merged A1:H1)
    rows.push(`<row r="1" ht="28" customHeight="1">${cellStr('A1', title, 1)}</row>`);
    // Row 2: Subtitle / Date / Standard (merged A2:H2)
    rows.push(`<row r="2" ht="20" customHeight="1">${cellStr('A2', `التاريخ: ${dateStr}  |  المرجع: ASHRAE / SMACNA  |  عدد المقاطع: ${items.length}  |  MEP Go — by Tefa V3.2.3`, 2)}</row>`);
    // Row 3: Blank spacer
    rows.push(`<row r="3" ht="8" customHeight="1"/>`);
    // Row 4: Table Header
    const headers = ['م', 'مقاس الدكت (W×H)', 'الطول (m)', 'التخانة (Gauge)', 'مساحة الصاج (m²)', 'مساحة العزل (m²)', 'الوزن الصافي (kg)', 'الوزن بالهالك (kg)'];
    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    rows.push(`<row r="4" ht="24" customHeight="1">${headers.map((h, idx) => cellStr(cols[idx] + '4', h, 3)).join('')}</row>`);

    // Data Rows (5 .. 4 + items.length)
    let sumL = 0, sumArea = 0, sumIns = 0, sumNet = 0, sumGross = 0;
    items.forEach((it, idx) => {
      const r = 5 + idx;
      const isAlt = idx % 2 === 1;
      const sText = isAlt ? 5 : 4;
      const sNum = isAlt ? 7 : 6;
      sumL += Number(it.lM) || 0;
      sumArea += Number(it.ductArea) || 0;
      sumIns += Number(it.insArea) || 0;
      sumNet += Number(it.netKg) || 0;
      sumGross += Number(it.grossKg) || 0;
      rows.push(`<row r="${r}" ht="20" customHeight="1">` +
        cellInt('A' + r, idx + 1, sText) +
        cellStr('B' + r, it.dimLabel, sText) +
        cellNum('C' + r, it.lM, sNum) +
        cellStr('D' + r, `${it.gauge}G`, sText) +
        cellNum('E' + r, it.ductArea, sNum) +
        cellNum('F' + r, it.insArea, sNum) +
        cellNum('G' + r, it.netKg, sNum) +
        cellNum('H' + r, it.grossKg, sNum) +
        `</row>`);
    });

    // Total Row with live SUM formulas + cached values
    const lastDataRow = 4 + items.length;
    const totRow = lastDataRow + 1;
    rows.push(`<row r="${totRow}" ht="26" customHeight="1">` +
      cellStr('A' + totRow, `الإجمالي (${items.length} مقاطع) — TOTAL`, 8) +
      `<c r="B${totRow}" s="8"/>` +
      cellFormula('C' + totRow, `SUM(C5:C${lastDataRow})`, sumL, 9) +
      cellStr('D' + totRow, '—', 8) +
      cellFormula('E' + totRow, `SUM(E5:E${lastDataRow})`, sumArea, 9) +
      cellFormula('F' + totRow, `SUM(F5:F${lastDataRow})`, sumIns, 9) +
      cellFormula('G' + totRow, `SUM(G5:G${lastDataRow})`, sumNet, 9) +
      cellFormula('H' + totRow, `SUM(H5:H${lastDataRow})`, sumGross, 9) +
      `</row>`);

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>
    <col min="1" max="1" width="7" customWidth="1"/>
    <col min="2" max="2" width="22" customWidth="1"/>
    <col min="3" max="3" width="13" customWidth="1"/>
    <col min="4" max="4" width="15" customWidth="1"/>
    <col min="5" max="5" width="18" customWidth="1"/>
    <col min="6" max="6" width="18" customWidth="1"/>
    <col min="7" max="7" width="18" customWidth="1"/>
    <col min="8" max="8" width="19" customWidth="1"/>
  </cols>
  <sheetData>${rows.join('')}</sheetData>
  <mergeCells count="3"><mergeCell ref="A1:H1"/><mergeCell ref="A2:H2"/><mergeCell ref="A${totRow}:B${totRow}"/></mergeCells>
  <pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.25" footer="0.25"/>
  <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>
  <fonts count="5">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF334155"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F766E"/><name val="Calibri"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFCCFBF1"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom></border>
    <border><left style="thin"><color rgb="FF0F766E"/></left><right style="thin"><color rgb="FF0F766E"/></right><top style="medium"><color rgb="FF0F766E"/></top><bottom style="medium"><color rgb="FF0F766E"/></bottom></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="10">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="4" fillId="5" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Duct_MTO" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

    const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    return buildZipStore([
      { name: '[Content_Types].xml', content: contentTypes },
      { name: '_rels/.rels', content: rootRels },
      { name: 'xl/workbook.xml', content: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', content: wbRels },
      { name: 'xl/styles.xml', content: stylesXml },
      { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
    ]);
  }


  function buildHangersMtoXlsxBytes(items, meta) {
    const title = (meta && meta.title) || 'حصر ومشتريات التحاميل والمثبّتات (Hangers PR / MTO)';
    const dateStr = (meta && meta.date) || new Date().toISOString().slice(0, 10);
    const subInfo = (meta && meta.subtitle) || 'MEP Go — by Tefa V3.2.3';
    const cellStr = (ref, val, s) => `<c r="${ref}" t="inlineStr" s="${s}"><is><t>${xmlEsc(val)}</t></is></c>`;
    const cellNum = (ref, val, s) => `<c r="${ref}" s="${s}"><v>${Number(val).toFixed(2)}</v></c>`;
    const cellInt = (ref, val, s) => `<c r="${ref}" s="${s}"><v>${Math.round(Number(val))}</v></c>`;

    const rows = [];
    rows.push(`<row r="1" ht="28" customHeight="1">${cellStr('A1', title, 1)}</row>`);
    rows.push(`<row r="2" ht="20" customHeight="1">${cellStr('A2', `التاريخ: ${dateStr}  |  ${subInfo}  |  MEP Go — by Tefa V3.2.3`, 2)}</row>`);
    rows.push(`<row r="3" ht="8" customHeight="1"/>`);

    const headers = ['م', 'البند / الخامة (Item)', 'المواصفة والمقاس (Spec)', 'الوحدة (Unit)', 'الكمية (Qty)', 'ملاحظات تنفيذية (Notes)'];
    const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
    rows.push(`<row r="4" ht="24" customHeight="1">${headers.map((h, idx) => cellStr(cols[idx] + '4', h, 3)).join('')}</row>`);

    items.forEach((it, idx) => {
      const r = 5 + idx;
      const isAlt = idx % 2 === 1;
      const sText = isAlt ? 5 : 4;
      const sNum = isAlt ? 7 : 6;
      const isIntQty = Number.isInteger(Number(it.qty));
      rows.push(`<row r="${r}" ht="21" customHeight="1">` +
        cellInt('A' + r, idx + 1, sText) +
        cellStr('B' + r, it.item, sText) +
        cellStr('C' + r, it.spec, sText) +
        cellStr('D' + r, it.unit, sText) +
        (isIntQty ? cellInt('E' + r, it.qty, sNum) : cellNum('E' + r, it.qty, sNum)) +
        cellStr('F' + r, it.note || '', sText) +
        `</row>`);
    });

    const totRow = 5 + items.length;
    rows.push(`<row r="${totRow}" ht="24" customHeight="1">` +
      cellStr('A' + totRow, `إجمالي بنود طلب الشراء (${items.length} بنود PR) — جاهز للمشتريات والتسعير`, 8) +
      `<c r="B${totRow}" s="8"/><c r="C${totRow}" s="8"/><c r="D${totRow}" s="8"/><c r="E${totRow}" s="8"/><c r="F${totRow}" s="8"/>` +
      `</row>`);

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView tabSelected="1" rightToLeft="1" workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>
    <col min="1" max="1" width="6" customWidth="1"/>
    <col min="2" max="2" width="26" customWidth="1"/>
    <col min="3" max="3" width="32" customWidth="1"/>
    <col min="4" max="4" width="12" customWidth="1"/>
    <col min="5" max="5" width="14" customWidth="1"/>
    <col min="6" max="6" width="38" customWidth="1"/>
  </cols>
  <sheetData>${rows.join('')}</sheetData>
  <mergeCells count="3">
    <mergeCell ref="A1:F1"/>
    <mergeCell ref="A2:F2"/>
    <mergeCell ref="A${totRow}:F${totRow}"/>
  </mergeCells>
</worksheet>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="5">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF334155"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F766E"/><name val="Calibri"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE6F4F2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="9">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="2" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="2" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;
    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Hangers_PR_MTO" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;
    const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    return buildZipStore([
      { name: '[Content_Types].xml', content: contentTypes },
      { name: '_rels/.rels', content: rootRels },
      { name: 'xl/workbook.xml', content: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', content: wbRels },
      { name: 'xl/styles.xml', content: stylesXml },
      { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
    ]);
  }

  /* ---- Dedicated A4 PDF Print Sheet Engine ---- */
  function triggerA4Print(reportTitle, bodyHtml) {
    const sheet = document.getElementById('printSheet');
    const prevTitle = document.title;
    sheet.innerHTML = bodyHtml;
    document.title = String(reportTitle || 'MEP_Report').replace(/[\\/:*?"<>|]+/g, '_');
    const cleanup = () => {
      document.title = prevTitle;
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => { window.print(); }, 80);
  }

  function printProjectReportPdf(proj) {
    const today = new Date().toISOString().slice(0, 10);
    const hidePrivateNotes = !!state.privacyMode;
    const calcsHtml = proj.savedCalcs.length
      ? `<table class="ps-table"><thead><tr><th style="width:90px;">التاريخ</th><th>تفاصيل الحساب والنتائج</th></tr></thead><tbody>${proj.savedCalcs.map(c => `<tr><td class="ltr">${esc(c.date)}</td><td style="white-space:pre-wrap;">${formatBidiText(c.text)}</td></tr>`).join('')}</tbody></table>`
      : '<div class="ps-card-body" style="color:#64748b;">لا توجد حسابات محفوظة في هذا المشروع.</div>';
    const testsHtml = proj.savedTests.length
      ? `<table class="ps-table"><thead><tr><th style="width:90px;">التاريخ</th><th>تفاصيل جلسة الاستلام / الاختبار</th></tr></thead><tbody>${proj.savedTests.map(t => `<tr><td class="ltr">${esc(t.date)}</td><td style="white-space:pre-wrap;">${formatBidiText(t.text)}</td></tr>`).join('')}</tbody></table>`
      : '<div class="ps-card-body" style="color:#64748b;">لا توجد اختبارات أو جلسات فحص مسجلة.</div>';
    const notesSection = hidePrivateNotes
      ? `<div class="ps-section"><div class="ps-sec-title">📝 ملاحظات المشروع</div><div class="ps-card"><div class="ps-card-body" style="color:#64748b;">تم إخفاء الملاحظات الخاصة تلقائياً لأن وضع الخصوصية (Privacy Mode) مفعّل.</div></div></div>`
      : `<div class="ps-section"><div class="ps-sec-title">📝 قرارات الاستشاري وملاحظات المشروع (${proj.notes.length})</div>${proj.notes.length ? proj.notes.map(n => `<div class="ps-card"><div class="ps-card-head"><span>ملاحظة مشروع</span><span class="ps-badge ltr">${esc(n.date)}</span></div><div class="ps-card-body">${formatBidiText(n.text)}</div></div>`).join('') : '<div class="ps-card-body" style="color:#64748b;">لا توجد ملاحظات مسجلة.</div>'}</div>`;

    const htmlBody = `
      <div class="ps-header">
        <div>
          <div class="ps-brand">MEP GO — BY TEFA · TECHNICAL REPORT</div>
          <div class="ps-title">تقرير مشروع: ${formatBidiText(proj.name)}</div>
        </div>
        <div class="ps-meta">
          <div>تاريخ التقرير: <strong class="ltr">${today}</strong></div>
          <div>تاريخ إنشاء المشروع: <strong class="ltr">${esc(proj.createdAt)}</strong></div>
        </div>
      </div>
      <div class="ps-kpi-row">
        <div class="ps-kpi"><span>الحسابات المحفوظة</span><strong>${proj.savedCalcs.length}</strong></div>
        <div class="ps-kpi"><span>جلسات الفحص والاختبار</span><strong>${proj.savedTests.length}</strong></div>
        <div class="ps-kpi"><span>ملاحظات المشروع</span><strong>${hidePrivateNotes ? 'مخفية' : proj.notes.length}</strong></div>
      </div>
      <div class="ps-section"><div class="ps-sec-title">📐 نتائج الحاسبات الهندسية (${proj.savedCalcs.length})</div>${calcsHtml}</div>
      <div class="ps-section"><div class="ps-sec-title">✅ جلسات الفحص والاختبارات الميدانية (${proj.savedTests.length})</div>${testsHtml}</div>
      ${notesSection}
      <div class="ps-footer">
        <span>تم التوليد أوفلاين عبر MEP Go — by Tefa (V3.2.3)</span>
        <span>حسابات وملاحظات ميدانية للمراجعة الهندسية</span>
      </div>`;
    triggerA4Print(`MEP_Project_${proj.name}_${today}`, htmlBody);
  }

  function printExperienceArchivePdf() {
    if (state.privacyMode) { showToast('وضع الخصوصية مفعّل — أوقفه أولاً لتصدير أرشيف خبراتك الخاصة 🔒'); return; }
    const today = new Date().toISOString().slice(0, 10);
    const list = state.experienceLogs.filter(e => {
      if (expFilter === 'الكل') return true;
      if (expFilter === 'مسودات تحتاج ترتيب') return e.isDraft;
      if (expFilter === 'مُرقّى للـ Checklist') return e.promotedIds && e.promotedIds.length > 0;
      return e.tag === expFilter;
    });
    if (!list.length) { showToast('لا توجد خبرات في الفلتر الحالي لتصديرها'); return; }
    const cardsHtml = list.map((e, i) => `
      <div class="ps-card">
        <div class="ps-card-head">
          <span>${i + 1}. ${formatBidiText(e.title)}</span>
          <span><span class="ps-badge">${esc(e.discipline)}</span> <span class="ps-badge">${esc(e.isDraft ? 'مسودة' : e.tag)}</span> <span class="ps-badge ltr">${esc(e.date)}</span></span>
        </div>
        ${e.lesson ? `<div class="ps-card-body"><strong>الخلاصة الهندسية:</strong> ${formatBidiText(e.lesson)}</div>` : ''}
        ${e.journal ? `<div class="ps-card-body" style="margin-top:4px;color:#475569;"><strong>تفاصيل الموقف:</strong> ${formatBidiText(e.journal)}</div>` : ''}
      </div>`).join('');
    const htmlBody = `
      <div class="ps-header">
        <div>
          <div class="ps-brand">MEP GO — BY TEFA · EXPERIENCE ARCHIVE</div>
          <div class="ps-title">أرشيف الخبرات والمواقف الميدانية</div>
        </div>
        <div class="ps-meta">
          <div>تاريخ التصدير: <strong class="ltr">${today}</strong></div>
          <div>الفلتر: <strong>${esc(expFilter)}</strong> (${list.length} موقف)</div>
        </div>
      </div>
      ${cardsHtml}
      <div class="ps-footer">
        <span>تم التوليد أوفلاين عبر MEP Go — by Tefa (V3.2.3)</span>
        <span>سجل خبرات هندسية شخصية</span>
      </div>`;
    triggerA4Print(`MEP_Experience_Archive_${today}`, htmlBody);
  }

  function printTestCertificatePdf(t, reportText, loc, timerInfo) {
    const today = new Date().toISOString().slice(0, 10);
    const nowTime = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    const lines = String(reportText || '').split('\n').filter(l => l.trim() && !l.trim().startsWith('*تقرير'));
    const rowsHtml = lines.map(l => {
      const idx = l.indexOf(':');
      if (idx > 0 && idx < 40) {
        return `<tr><td style="width:36%;font-weight:700;background:#f8fafc;">${formatBidiText(l.slice(0, idx).trim())}</td><td>${formatBidiText(l.slice(idx + 1).trim())}</td></tr>`;
      }
      return `<tr><td colspan="2">${formatBidiText(l.trim())}</td></tr>`;
    }).join('');
    const htmlBody = `
      <div class="ps-header">
        <div>
          <div class="ps-brand">MEP GO — BY TEFA · SITE TEST CERTIFICATE</div>
          <div class="ps-title">محضر اختبار موقع: ${formatBidiText(t.title)}</div>
        </div>
        <div class="ps-meta">
          <div>التاريخ: ${today} · ${nowTime}</div>
          <div>المشروع / المنطقة: ${formatBidiText(loc || 'غير محدد')}</div>
          ${timerInfo ? `<div>المؤقت: ${formatBidiText(timerInfo)}</div>` : ''}
        </div>
      </div>
      <div class="ps-section">
        <div class="ps-sec-title">📋 بيانات وقراءات الاختبار الميداني</div>
        <table class="ps-table">
          <thead><tr><th>البند</th><th>القيمة / القراءة والنتيجة</th></tr></thead>
          <tbody>${rowsHtml || `<tr><td colspan="2">${formatBidiText(t.summary || '')}</td></tr>`}</tbody>
        </table>
      </div>
      <div class="ps-section" style="margin-top:24px;">
        <div class="ps-sec-title">✍️ الاعتماد والتوقيعات (Sign-Off)</div>
        <table class="ps-table">
          <thead><tr><th style="width:33%;">مهندس التنفيذ / المقاول</th><th style="width:33%;">مهندس الجودة (QA/QC)</th><th style="width:34%;">استشاري المشروع</th></tr></thead>
          <tbody>
            <tr style="height:64px;"><td>الاسم:<br><br>التوقيع:</td><td>الاسم:<br><br>التوقيع:</td><td>الاسم:<br><br>التوقيع:</td></tr>
          </tbody>
        </table>
      </div>
      <div class="ps-footer">
        <span>تم التوليد أوفلاين عبر MEP Go — by Tefa (V3.2.3)</span>
        <span>${today}</span>
      </div>`;
    triggerA4Print(`MEP_Test_Certificate_${t.title}_${today}`, htmlBody);
  }

  function getApproxSizeKB() {
    try { return (new Blob([JSON.stringify(state)]).size / 1024).toFixed(1); }
    catch (e) { return (JSON.stringify(state).length / 1024).toFixed(1); }
  }

  /* ==================== SVG DIAGRAMS ==================== */
  function getPlumbingWallSvg() {
    return `<svg viewBox="0 0 700 325" style="direction:ltr;" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="رسم مناسيب السباكة القياسية">
      <rect x="0" y="0" width="700" height="325" rx="12" fill="var(--surface-2)"/>

      <!-- Floor FFL ±0.00 -->
      <line x1="20" y1="285" x2="680" y2="285" stroke="var(--text)" stroke-width="2.5"/>
      <text x="678" y="308" text-anchor="end" font-size="11.5" font-weight="800" fill="var(--text)">وش التشطيب ±0.00 FFL</text>
      <g font-size="10.5" font-weight="700" fill="var(--text-muted)">
        <circle cx="30" cy="304" r="4.5" fill="var(--danger)"/><text x="40" y="308" text-anchor="start">ساخن</text>
        <circle cx="82" cy="304" r="4.5" fill="var(--info)"/><text x="92" y="308" text-anchor="start">بارد</text>
        <circle cx="132" cy="304" r="4.5" fill="var(--text-muted)"/><text x="142" y="308" text-anchor="start">صرف</text>
      </g>

      <!-- Architectural Benchmark (الشرب +1.00m) -->
      <line x1="20" y1="175" x2="680" y2="175" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="6,4"/>
      <rect x="278" y="156" width="144" height="17" rx="5" fill="var(--surface-2)"/>
      <text x="350" y="168" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--accent)">الشرب المعماري +1.00m</text>

      <!-- 1) Rain Shower & Shower Mixer -->
      <rect x="26" y="20" width="112" height="265" rx="6" fill="none" stroke="var(--border)" stroke-dasharray="3,3"/>
      <line x1="82" y1="45" x2="82" y2="57" stroke="var(--primary)" stroke-width="3"/>
      <ellipse cx="82" cy="60" rx="19" ry="5" fill="var(--primary)"/>
      <text x="82" y="35" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">رين شاور 210–220</text>
      <circle cx="74" cy="166" r="5" fill="var(--danger)"/>
      <circle cx="90" cy="166" r="5" fill="var(--info)"/>
      <text x="82" y="152" text-anchor="middle" font-size="11" font-weight="800" fill="var(--text)">شاور 100–110</text>

      <!-- 2) Wall-Hung WC -->
      <rect x="156" y="232" width="76" height="26" rx="8" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/>
      <circle cx="180" cy="259" r="4" fill="var(--accent)"/>
      <circle cx="208" cy="259" r="4" fill="var(--accent)"/>
      <text x="194" y="222" text-anchor="middle" font-size="11" font-weight="800" fill="var(--text)">قاعدة 41–42</text>
      <text x="194" y="276" text-anchor="middle" font-size="10" font-weight="700" fill="var(--accent)">مسامير 32–35</text>

      <!-- 3) Shattaf -->
      <circle cx="272" cy="222" r="5.5" fill="var(--primary)"/>
      <text x="272" y="208" text-anchor="middle" font-size="11" font-weight="800" fill="var(--primary)">شطاف 60</text>

      <!-- 4) Basin / Vanity -->
      <path d="M320 202 h76 v12 q0 14 -38 14 q-38 0 -38 -14 z" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/>
      <circle cx="348" cy="231" r="4.5" fill="var(--danger)"/>
      <circle cx="368" cy="231" r="4.5" fill="var(--info)"/>
      <circle cx="358" cy="242" r="5" fill="var(--text-muted)"/>
      <text x="358" y="193" text-anchor="middle" font-size="11" font-weight="800" fill="var(--text)">حوض 80</text>
      <text x="358" y="260" text-anchor="middle" font-size="10" font-weight="700" fill="var(--text-muted)">تغذية 50 / صرف 45</text>
      <text x="358" y="274" text-anchor="middle" font-size="10" font-weight="800" fill="var(--danger)">Vanity: 55–60 / 50–55</text>

      <!-- 5) Washing Machine (Side Outlets!) -->
      <rect x="436" y="218" width="60" height="67" rx="6" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/>
      <circle cx="466" cy="254" r="16" fill="none" stroke="var(--border)" stroke-width="1.8"/>
      <text x="466" y="232" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text)">غسالة</text>
      <circle cx="511" cy="222" r="4.5" fill="var(--info)"/>
      <circle cx="511" cy="236" r="5" fill="var(--text-muted)"/>
      <line x1="496" y1="229" x2="504" y2="229" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="2,2"/>
      <text x="480" y="196" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text)">60–75 سم</text>
      <text x="480" y="210" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--danger)">المخارج على الجنب</text>

      <!-- 6) Water Heater -->
      <rect x="578" y="48" width="64" height="66" rx="12" fill="var(--surface)" stroke="var(--primary)" stroke-width="2"/>
      <text x="610" y="85" text-anchor="middle" font-size="12" font-weight="800" fill="var(--primary)">سخان</text>
      <circle cx="598" cy="126" r="4.5" fill="var(--danger)"/>
      <circle cx="622" cy="126" r="4.5" fill="var(--info)"/>
      <text x="610" y="143" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--text)">140–150 سم</text>
      <text x="610" y="34" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10.5" font-weight="800" fill="var(--danger)">خلوص \u2066≥ 40–50\u2069 سم</text>
    </svg>`;
  }

  function getVentSvgPack(which) {
    const key = which || 'fan_install';
    if (key === 'fan_install') {
      return `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <rect x="4" y="4" width="632" height="242" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
        <text x="320" y="26" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="13" font-weight="800" fill="var(--primary)">قواعد تركيب المروحة (\u2066Fan Installation\u2069 — مسافة \u20662.5D–3D\u2069)</text>
        <!-- Left Straight Duct (Inlet) -->
        <rect x="52" y="96" width="150" height="58" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="2"/>
        <text x="127" y="129" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="12" font-weight="700" fill="var(--text)">دكت مستقيم \u20662.5D–3D\u2069</text>
        <!-- Left Canvas -->
        <rect x="202" y="94" width="18" height="62" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2" stroke-dasharray="3,2"/>
        <text x="211" y="84" text-anchor="middle" font-size="10" font-weight="700" fill="var(--accent)">Canvas</text>
        <!-- Fan Body -->
        <rect x="220" y="86" width="90" height="78" rx="10" fill="var(--surface-2)" stroke="var(--primary)" stroke-width="2.5"/>
        <circle cx="265" cy="125" r="24" fill="var(--surface)" stroke="var(--primary)" stroke-width="2"/>
        <path d="M265 103 L271 125 L265 147 L259 125 Z M243 125 L265 119 L287 125 L265 131 Z" fill="var(--primary)" opacity="0.85"/>
        <text x="265" y="180" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11" font-weight="800" fill="var(--text)">المروحة (\u2066Fan\u2069)</text>
        <!-- Right Canvas -->
        <rect x="310" y="94" width="18" height="62" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2" stroke-dasharray="3,2"/>
        <text x="319" y="84" text-anchor="middle" font-size="10" font-weight="700" fill="var(--accent)">Canvas</text>
        <!-- Right Straight Duct (Outlet) -->
        <rect x="328" y="96" width="135" height="58" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="2"/>
        <text x="395" y="129" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="12" font-weight="700" fill="var(--text)">مستقيم \u20662.5D–3D\u2069</text>
        <!-- Diverging Transition <= 7 deg -->
        <polygon points="463,96 565,78 565,172 463,154" fill="var(--info-soft)" stroke="var(--info)" stroke-width="2"/>
        <text x="516" y="120" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11" font-weight="800" fill="var(--info)">توسيع \u2066≤ 7°\u2069</text>
        <text x="516" y="137" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10" fill="var(--text-muted)">تضييق \u2066≤ 15°\u2069</text>
        <!-- Airflow arrows -->
        <path d="M20 125 L46 125 M572 125 L612 125" stroke="var(--primary)" stroke-width="2.5"/>
        <polygon points="48,125 40,120 40,130" fill="var(--primary)"/>
        <polygon points="616,125 606,119 606,131" fill="var(--primary)"/>
        <!-- Bottom notes -->
        <rect x="24" y="198" width="592" height="36" rx="8" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1"/>
        <text x="320" y="220" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11" font-weight="700" fill="var(--danger)">🚫 ممنوع تركيب كوع مباشر على الفلانشة (حد أدنى مطلق \u20661.5D\u2069 في الأماكن الضيقة) · وصلة \u2066Canvas\u2069 بعرض \u206610–15 cm\u2069</text>
      </svg>`;
    }
    if (key === 'kitchen_hood') {
      return `<svg viewBox="0 0 640 270" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <rect x="4" y="4" width="632" height="262" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
        <text x="320" y="25" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="13" font-weight="800" fill="var(--primary)">هود المطبخ التجاري (\u2066ASHRAE 154 — Wall-Mounted\u2069)</text>
        <!-- Wall on right -->
        <rect x="520" y="42" width="18" height="196" fill="var(--border)"/>
        <text x="565" y="145" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-muted)">حائط</text>
        <!-- Floor -->
        <line x1="28" y1="238" x2="538" y2="238" stroke="var(--text)" stroke-width="2"/>
        <!-- Grease Duct + Collar -->
        <rect x="415" y="40" width="46" height="40" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2"/>
        <text x="348" y="57" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--danger)">Grease Duct (1800–2200 FPM)</text>
        <text x="348" y="72" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10" fill="var(--text-muted)">\u2066Collar ≤ 900 FPM\u2069 · صاج أسود \u20661.5–2mm\u2069</text>
        <!-- Canopy Hood -->
        <polygon points="335,126 520,126 520,80 390,80" fill="var(--surface-2)" stroke="var(--primary)" stroke-width="2.5"/>
        <text x="445" y="108" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11.5" font-weight="800" fill="var(--primary)">هود \u2066SS 304 (1.2mm)\u2069</text>
        <!-- Cooking Equipment -->
        <rect x="385" y="182" width="135" height="56" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
        <text x="452" y="214" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11.5" font-weight="700" fill="var(--text)">معدات الطهي (\u2066Cooking\u2069)</text>
        <!-- Overhang 30 cm dimension -->
        <line x1="335" y1="138" x2="385" y2="138" stroke="var(--danger)" stroke-width="2"/>
        <line x1="335" y1="130" x2="335" y2="182" stroke="var(--danger)" stroke-width="1.2" stroke-dasharray="3,3"/>
        <text x="360" y="153" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--danger)">Overhang 30cm</text>
        <text x="360" y="166" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="9.5" fill="var(--text-muted)">(أجناب \u206615–30cm\u2069)</text>
        <!-- Height 1.95-2.0m dimension -->
        <line x1="286" y1="126" x2="286" y2="238" stroke="var(--primary)" stroke-width="1.8"/>
        <line x1="278" y1="126" x2="294" y2="126" stroke="var(--primary)" stroke-width="1.8"/>
        <line x1="278" y1="238" x2="294" y2="238" stroke="var(--primary)" stroke-width="1.8"/>
        <text x="234" y="186" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11" font-weight="800" fill="var(--primary)">ارتفاع \u20661.95–2.0 m\u2069</text>
        <!-- Makeup Air Diffuser behind chef -->
        <rect x="85" y="48" width="110" height="24" rx="4" fill="var(--info-soft)" stroke="var(--info)" stroke-width="2"/>
        <text x="140" y="64" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--info)">Makeup Air 85–90%</text>
        <path d="M140 74 L140 124 M110 74 L95 118 M170 74 L185 118" stroke="var(--info)" stroke-width="1.8" stroke-dasharray="4,3"/>
        <text x="140" y="146" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--info)">دفيوزر تعويض خلف الشيف</text>
        <text x="140" y="162" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="9.5" fill="var(--text-muted)">(\u2066Double Hood\u2069 لو المطبخ مكيف)</text>
      </svg>`;
    }
    if (key === 'garage_split') {
      return `<svg viewBox="0 0 640 270" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
        <rect x="4" y="4" width="632" height="262" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
        <text x="320" y="25" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="13" font-weight="800" fill="var(--primary)">قطاع تهوية وسحب دخان الجراج (الكود المصري — تقسيم \u2066⅔ / ⅓\u2069)</text>
        <!-- Ceiling & Floor -->
        <line x1="28" y1="48" x2="612" y2="48" stroke="var(--text)" stroke-width="2.5"/>
        <line x1="28" y1="226" x2="612" y2="226" stroke="var(--text)" stroke-width="2.5"/>
        <!-- Fresh Air Supply Left -->
        <rect x="38" y="62" width="130" height="36" rx="6" fill="var(--info-soft)" stroke="var(--info)" stroke-width="2"/>
        <text x="103" y="84" text-anchor="middle" font-size="11" font-weight="800" fill="var(--info)">Fresh Air (85%)</text>
        <path d="M174 80 L250 80" stroke="var(--info)" stroke-width="2.5" stroke-dasharray="5,3"/>
        <polygon points="256,80 245,74 245,86" fill="var(--info)"/>
        <text x="103" y="114" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="9.5" fill="var(--text-muted)">مأخذ \u2066FA ≥ 60cm\u2069 و\u2066≥ 9m\u2069 عن العوادم</text>
        <!-- Car Silhouette -->
        <rect x="215" y="184" width="120" height="32" rx="8" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="1.8"/>
        <path d="M235 184 L252 162 L305 162 L320 184 Z" fill="var(--surface-2)" stroke="var(--text-muted)" stroke-width="1.8"/>
        <circle cx="242" cy="218" r="8" fill="var(--text)"/>
        <circle cx="308" cy="218" r="8" fill="var(--text)"/>
        <text x="275" y="204" text-anchor="middle" font-size="10" font-weight="700" fill="var(--text-muted)">CO ≤ 50 ppm</text>
        <!-- Vertical Exhaust Riser on Right -->
        <rect x="520" y="54" width="38" height="156" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2"/>
        <!-- High 2/3 Grille -->
        <rect x="445" y="64" width="75" height="32" rx="4" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2"/>
        <text x="482" y="84" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10.5" font-weight="800" fill="var(--danger)">⅔ علوي \u2066≥2.2m\u2069</text>
        <!-- Low 1/3 Grille + Motorized Damper -->
        <rect x="445" y="176" width="75" height="32" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
        <text x="482" y="196" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10.5" font-weight="800" fill="var(--accent)">⅓ سفلي \u20660.30m\u2069</text>
        <!-- Motorized Smoke Damper Badge -->
        <rect x="415" y="132" width="102" height="30" rx="6" fill="var(--danger)" opacity="0.92"/>
        <text x="466" y="145" text-anchor="middle" font-size="9.5" font-weight="800" fill="#ffffff">Motorized Damper</text>
        <text x="466" y="157" text-anchor="middle" font-size="8.8" fill="#ffffff">يقفل الـ ⅓ عند الحريق</text>
        <!-- Bottom Bar -->
        <text x="320" y="250" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10.5" font-weight="700" fill="var(--primary)">غرف الكهرباء والطلمبات \u2066+12 Pa\u2069 · سلالم الهروب \u2066+35 Pa\u2069 · مراوح \u2066Fire-Rated 2hrs @ 300–400°C\u2069</text>
      </svg>`;
    }
    // fan_types: 5 Fan Types Comparison
    return `<svg viewBox="0 0 640 285" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;width:100%;height:auto;display:block;font-family:system-ui,sans-serif;">
      <rect x="4" y="4" width="632" height="277" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
      <text x="320" y="25" text-anchor="middle" font-size="13" font-weight="800" fill="var(--primary)">مقارنة أنواع المراوح (اتجاه الهواء والاستخدام في الموقع)</text>
      <!-- 1. Centrifugal -->
      <rect x="18" y="40" width="194" height="106" rx="10" fill="var(--surface-2)" stroke="var(--primary)" stroke-width="1.5"/>
      <text x="115" y="58" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11.5" font-weight="800" fill="var(--primary)">\u20661. Centrifugal\u2069 (طرد مركزي)</text>
      <circle cx="115" cy="92" r="20" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="2"/>
      <path d="M72 92 L95 92 M115 72 L115 58" stroke="var(--danger)" stroke-width="2"/>
      <text x="115" y="126" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="9.5" fill="var(--text)">خروج \u206690°\u2069 · ضغط \u2066ESP\u2069 عالي</text>
      <text x="115" y="139" text-anchor="middle" font-size="9" fill="var(--text-muted)">دكتات طويلة / مطابخ / AHU</text>
      <!-- 2. Axial -->
      <rect x="223" y="40" width="194" height="106" rx="10" fill="var(--surface-2)" stroke="var(--info)" stroke-width="1.5"/>
      <text x="320" y="58" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11.5" font-weight="800" fill="var(--info)">\u20662. Axial\u2069 (محورية)</text>
      <rect x="290" y="74" width="60" height="36" rx="4" fill="var(--info-soft)" stroke="var(--info)" stroke-width="2"/>
      <path d="M262 92 L378 92" stroke="var(--info)" stroke-width="2.2"/>
      <polygon points="382,92 373,87 373,97" fill="var(--info)"/>
      <text x="320" y="126" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="9.5" fill="var(--text)">سريان مستقيم · \u2066CFM\u2069 عالي جداً</text>
      <text x="320" y="139" text-anchor="middle" font-size="9" fill="var(--text-muted)">جراجات / سحب دخان / أنفاق</text>
      <!-- 3. Inline Duct -->
      <rect x="428" y="40" width="194" height="106" rx="10" fill="var(--surface-2)" stroke="var(--accent)" stroke-width="1.5"/>
      <text x="525" y="58" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11.5" font-weight="800" fill="var(--accent)">\u20663. Inline\u2069 (داخل الدكت)</text>
      <rect x="485" y="76" width="80" height="32" rx="14" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
      <path d="M460 92 L590 92" stroke="var(--accent)" stroke-width="2"/>
      <text x="525" y="126" text-anchor="middle" font-size="9.5" fill="var(--text)">مدمجة فوق السقف الساقط</text>
      <text x="525" y="139" text-anchor="middle" font-size="9" fill="var(--text-muted)">حمامات / مخازن / مكاتب صغيرة</text>
      <!-- 4. Roof Exhaust -->
      <rect x="70" y="158" width="235" height="108" rx="10" fill="var(--surface-2)" stroke="var(--danger)" stroke-width="1.5"/>
      <text x="187" y="176" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11.5" font-weight="800" fill="var(--danger)">\u20664. Roof Exhaust\u2069 (سطح — طرد لأعلى)</text>
      <polygon points="150,214 224,214 208,190 166,190" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2"/>
      <path d="M187 228 L187 182" stroke="var(--danger)" stroke-width="2.2"/>
      <text x="187" y="242" text-anchor="middle" font-size="9.5" fill="var(--text)">توضع في نهاية الدكت على السطح</text>
      <text x="187" y="256" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="9" fill="var(--text-muted)">تحافظ على الدكت بضغط سالب (\u2066ASHRAE 62.1\u2069)</text>
      <!-- 5. Jet Fan -->
      <rect x="335" y="158" width="235" height="108" rx="10" fill="var(--surface-2)" stroke="var(--success)" stroke-width="1.5"/>
      <text x="452" y="176" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="11.5" font-weight="800" fill="var(--success)">\u20665. Jet Fan\u2069 (نفاثة بدون دكتات)</text>
      <rect x="408" y="192" width="88" height="24" rx="12" fill="var(--success-soft)" stroke="var(--success)" stroke-width="2"/>
      <path d="M385 204 L520 204" stroke="var(--success)" stroke-width="2.2" stroke-dasharray="4,2"/>
      <text x="452" y="242" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="9.5" fill="var(--text)">دفع الهواء نحو رايزر السحب (\u2066Push-Pull\u2069)</text>
      <text x="452" y="256" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="9" fill="var(--text-muted)">مسموحة لدور بدروم واحد فقط + دراسة \u2066CFD\u2069</text>
    </svg>`;
  }
  function getDuctSupportSvg(wMm, hMm, spacingM, rodMm) {
    const w = wMm || 800, h = hMm || 350, sp = spacingM || '2.4', rod = rodMm || '9.5';
    return `<svg viewBox="0 0 500 200" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;" role="img" aria-label="رسم قطاع دكت التكييف والتحميلة">
      <rect x="0" y="0" width="500" height="200" rx="10" fill="var(--surface-2)"/>
      <rect x="30" y="16" width="440" height="14" fill="var(--border)"/>
      <text x="250" y="27" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10.5" font-weight="700" fill="var(--text-muted)">سقف خرساني (\u2066Concrete Slab\u2069)</text>
      <line x1="75" y1="30" x2="75" y2="148" stroke="var(--accent)" stroke-width="2.5"/>
      <line x1="205" y1="30" x2="205" y2="148" stroke="var(--accent)" stroke-width="2.5"/>
      <rect x="85" y="72" width="110" height="66" rx="4" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="2.5"/>
      <line x1="65" y1="144" x2="215" y2="144" stroke="var(--text)" stroke-width="4"/>
      <text x="140" y="102" text-anchor="middle" font-size="12" font-weight="800" fill="var(--primary)">${w} × ${h} mm</text>
      <text x="140" y="119" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10.5" fill="var(--text-muted)">تيش \u2066Ø ${rod} mm\u2069</text>
      <text x="140" y="168" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">قطاع عرضي (زاوية تحميل)</text>
      <rect x="255" y="78" width="205" height="54" rx="3" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="2"/>
      <line x1="285" y1="30" x2="285" y2="138" stroke="var(--accent)" stroke-width="2.5"/>
      <line x1="425" y1="30" x2="425" y2="138" stroke="var(--accent)" stroke-width="2.5"/>
      <line x1="285" y1="54" x2="425" y2="54" stroke="var(--danger)" stroke-width="1.8"/>
      <polygon points="285,54 293,50 293,58" fill="var(--danger)"/>
      <polygon points="425,54 417,50 417,58" fill="var(--danger)"/>
      <text x="355" y="48" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="12" font-weight="800" fill="var(--danger)">المسافة \u2066≤ ${sp} m\u2069</text>
      <text x="355" y="109" text-anchor="middle" font-size="11" font-weight="700" fill="var(--primary)">مسار الدكت الأفقي</text>
      <text x="355" y="168" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">مسافة التحاميل (SMACNA)</text>
    </svg>`;
  }

  function getRoundDuctSvg(diaMm, spacingM) {
    const d = diaMm || 450, sp = spacingM || '1.8';
    return `<svg viewBox="0 0 500 200" xmlns="http://www.w3.org/2000/svg" style="direction:ltr;" role="img" aria-label="رسم قطاع دكت دائري وتحميلة">
      <rect x="0" y="0" width="500" height="200" rx="10" fill="var(--surface-2)"/>
      <rect x="30" y="16" width="440" height="14" fill="var(--border)"/>
      <text x="250" y="27" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="10.5" font-weight="700" fill="var(--text-muted)">سقف خرساني (\u2066Concrete Slab\u2069)</text>
      <line x1="140" y1="30" x2="140" y2="66" stroke="var(--accent)" stroke-width="3"/>
      <circle cx="140" cy="106" r="40" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="2.5"/>
      <circle cx="140" cy="106" r="43" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6,3"/>
      <text x="140" y="110" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--primary)">Ø ${d} mm</text>
      <text x="140" y="170" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">قطاع دائري (Clevis / Strap)</text>
      <rect x="255" y="78" width="205" height="54" rx="26" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="2"/>
      <line x1="290" y1="30" x2="290" y2="136" stroke="var(--accent)" stroke-width="2.5"/>
      <line x1="425" y1="30" x2="425" y2="136" stroke="var(--accent)" stroke-width="2.5"/>
      <line x1="290" y1="54" x2="425" y2="54" stroke="var(--danger)" stroke-width="1.8"/>
      <polygon points="290,54 298,50 298,58" fill="var(--danger)"/>
      <polygon points="425,54 417,50 417,58" fill="var(--danger)"/>
      <text x="358" y="48" text-anchor="middle" direction="rtl" unicode-bidi="isolate" font-size="12" font-weight="800" fill="var(--danger)">المسافة \u2066≤ ${sp} m\u2069</text>
      <text x="358" y="109" text-anchor="middle" font-size="11" font-weight="700" fill="var(--primary)">مسار الدكت الدائري</text>
      <text x="358" y="170" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">مسافة التحاميل (SMACNA)</text>
    </svg>`;
  }

  /* ==================== NAVIGATION & TOP BAR ==================== */
  function switchTab(tabId, fromPop) {
    if (!fromPop && tabId !== currentTab) pushNavGuard('tab-' + tabId);
    currentTab = tabId;
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const panel = document.getElementById('tab-' + tabId);
    const nav = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
    if (panel) panel.classList.add('active');
    if (nav) nav.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'instant' }); setTimeout(() => MEP.updateCalcStickyBar && MEP.updateCalcStickyBar(), 40);
    if (tabId === 'home') renderHome();
    if (tabId === 'library') renderLibrary();
    if (tabId === 'qa') renderQA();
    if (tabId === 'projects') renderProjects();
  }
  document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.getElementById('btnTheme').textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }
  document.getElementById('btnTheme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(); saveState({ silentChange: true });
    showToast(state.theme === 'dark' ? 'تم تفعيل الوضع الليلي 🌙' : 'تم تفعيل وضع النهار للموقع ☀️');
  });

  function applyPrivacy() {
    const btn = document.getElementById('btnPrivacy');
    btn.classList.toggle('privacy-on', state.privacyMode);
    btn.innerHTML = state.privacyMode ? SVG_EYE_OFF : SVG_EYE;
  }
  document.getElementById('btnPrivacy').addEventListener('click', () => {
    state.privacyMode = !state.privacyMode;
    applyPrivacy(); saveState({ silentChange: true }); renderLibrary();
    if (currentModalMeta && currentModalMeta.reopen) currentModalMeta.reopen(true);
    showToast(state.privacyMode ? 'وضع الخصوصية مُفعّل: ملاحظاتك الشخصية مخفية' : 'إظهار ملاحظاتك الشخصية في الموسوعة');
  });

  /* ==================== HOME TAB & GLOBAL SEARCH ==================== */
  let tipIndex = 0;
  function getAllTips() {
    const baseTips = [
      { code: 'DIN 1988-2', text: 'في اختبار ضغط البولي PPR: الهبوط المسموح في الاختبار الرئيسي (120 دقيقة) هو 0.2 bar فقط.', target: { kind: 'kb', id: 'kb-ppr-test' } },
      { code: 'SMACNA', text: 'يجب تركيب تحميلة للدكت الصاج على مسافة لا تزيد عن 0.61 متر (2 قدم) من كل كوع.', target: { kind: 'kb', id: 'kb-duct-smacna' } },
      { code: 'NFPA 13', text: 'الاختبار الهيدروستاتيكي لشبكة الرشاشات يكون عند 200 psi (13.8 bar) لمدة ساعتين بدون تسريب.', target: { kind: 'kb', id: 'kb-fire-hydro' } }
    ];
    const expTips = state.experienceLogs.filter(e => e.lesson).map(e => ({
      code: '💡 من واقع خبرتك · ' + e.tag, text: e.lesson, target: { kind: 'exp', id: e.id }
    }));
    return expTips.concat(baseTips);
  }

  function isLastVisitedValid() {
    const lv = state.lastVisited;
    if (!lv) return false;
    if (lv.type === 'kb') return state.knowledgeCards.some(x => x.id === lv.id);
    if (lv.type === 'exp') return state.experienceLogs.some(x => x.id === lv.id);
    if (lv.type === 'chk') return state.checklists.some(x => x.id === lv.id);
    if (lv.type === 'test') return state.tests.some(x => x.id === lv.id);
    return false;
  }

  function renderHome() {
    const cont = document.getElementById('continueWrap');
    if (state.lastVisited && !isLastVisitedValid()) { state.lastVisited = null; saveState({ silentChange: true }); }
    if (state.lastVisited) {
      cont.innerHTML = `<div class="card" id="btnContinueCard" style="cursor:pointer;border-right:4px solid var(--primary);">
        <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;">أكمل من حيث توقفت ↩</div>
        <div style="font-size:14.5px;font-weight:800;margin-top:2px;">${formatBidiText(state.lastVisited.label)}</div>
      </div>`;
      document.getElementById('btnContinueCard').addEventListener('click', () => {
        const lv = state.lastVisited;
        if (lv.type === 'kb') openKbDetail(lv.id);
        else if (lv.type === 'exp') openExpDetail(lv.id);
        else if (lv.type === 'chk') openQaChecklist(lv.id);
        else if (lv.type === 'test') openQaTest(lv.id);
      });
    } else cont.innerHTML = '';

    const tips = getAllTips();
    const t = tips[tipIndex % tips.length];
    document.getElementById('tipContent').innerHTML = `<span class="badge badge-accent" style="margin-bottom:6px;">${formatBidiText(t.code)}</span><p style="font-size:13.5px;">${formatBidiText(t.text)}</p>`;
    document.getElementById('btnOpenTipSource').onclick = () => { if (t.target.kind === 'kb') openKbDetail(t.target.id); else openExpDetail(t.target.id); };

    const drafts = state.experienceLogs.filter(e => e.isDraft).length;
    document.getElementById('homeStats').innerHTML = `
      <div class="calc-mini"><span>بطاقات الموسوعة</span><strong>${state.knowledgeCards.length} بطاقة</strong></div>
      <div class="calc-mini"><span>أرشيف خبراتي</span><strong>${state.experienceLogs.length} موقف ${drafts ? `(${drafts} مسودة)` : ''}</strong></div>
      <div class="calc-mini"><span>قوائم واختبارات</span><strong>${state.checklists.length + state.tests.length} أداة</strong></div>
      <div class="calc-mini"><span>حجم البيانات المحلي</span><strong class="ltr">${getApproxSizeKB()} KB</strong></div>`;
  }

  document.getElementById('btnNextTip').addEventListener('click', () => { tipIndex++; renderHome(); });
  document.getElementById('qaQuickDraft').addEventListener('click', () => openExpFormModal(null, true));
  document.getElementById('qaPlumbing').addEventListener('click', () => openKbDetail('kb-plumbing-heights'));
  document.getElementById('qaPprTest').addEventListener('click', () => openQaTest('test-ppr'));
  document.getElementById('qaDuctCalc').addEventListener('click', () => { switchTab('calc'); MEP.selectCalc('duct'); });

  const searchInput = document.getElementById('globalSearch');
  const clearSearchBtn = document.getElementById('btnClearSearch');
  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    clearSearchBtn.classList.toggle('show', q.length > 0);
    const resWrap = document.getElementById('searchResultsWrap');
    const defWrap = document.getElementById('homeDefaultWrap');
    if (!q) { resWrap.style.display = 'none'; defWrap.style.display = 'block'; return; }
    defWrap.style.display = 'none'; resWrap.style.display = 'block';

    const hits = [];
    state.knowledgeCards.forEach(k => {
      let score = 0;
      if (k.title.toLowerCase().includes(q)) score += 10;
      if ((k.keywords || '').toLowerCase().includes(q)) score += 8;
      if ((getCardDiscs(k).join(' ') + ' ' + k.context).toLowerCase().includes(q)) score += 5;
      if (k.quickPoints.some(p => (p.label + ' ' + p.value).toLowerCase().includes(q))) score += 4;
      if ((k.details || '').toLowerCase().includes(q)) score += 2;
      if (Array.isArray(k.warnings) && k.warnings.some(w => w.toLowerCase().includes(q))) score += 3;
      if (Array.isArray(k.sources) && k.sources.some(s => (s.label || '').toLowerCase().includes(q))) score += 4;
      if (score > 0) hits.push({ score, kind: 'kb', item: k });
    });
    state.experienceLogs.forEach(e => {
      let score = 0;
      if (e.title.toLowerCase().includes(q)) score += 10;
      if ((e.lesson || '').toLowerCase().includes(q)) score += 9;
      if ((e.tag + ' ' + e.discipline).toLowerCase().includes(q)) score += 5;
      if ((e.journal || '').toLowerCase().includes(q)) score += 1;
      if (Array.isArray(e.sources) && e.sources.some(s => (s.label || '').toLowerCase().includes(q))) score += 3;
      if (score > 0) hits.push({ score, kind: 'exp', item: e });
    });
    state.checklists.forEach(c => {
      let score = 0;
      if ((c.title + ' ' + (c.enTag || '')).toLowerCase().includes(q)) score += 9;
      if (c.folder.toLowerCase().includes(q)) score += 4;
      if (c.items.some(i => i.text.toLowerCase().includes(q))) score += 5;
      if (score > 0) hits.push({ score, kind: 'chk', item: c });
    });
    state.tests.forEach(t => {
      let score = 0;
      if ((t.title + ' ' + (t.enTag || '')).toLowerCase().includes(q)) score += 9;
      if ((t.folder + ' ' + t.summary).toLowerCase().includes(q)) score += 5;
      if (score > 0) hits.push({ score, kind: 'test', item: t });
    });
    [
      { id: 'units', title: 'محول الوحدات الهندسية (MEP)', keys: 'محول وحدات cfm l/s tr kw bar psi' },
      { id: 'duct', title: 'حاسبة مقاس الدكت والفلكسيبل وتحاميل SMACNA', keys: 'مقاس دكت فلكسيبل حاسبة duct sizer flex flexible smacna huebscher' },
      { id: 'load', title: 'حاسبة تقدير الحمل الحراري السريع', keys: 'حمل حراري تبريد تكييف cooling load tr حصان' },
      { id: 'hotwater', title: 'حاسبة سخان المياه المركزي (ASHRAE)', keys: 'سخان مركزي مياه ساخنة hot water ashrae gph' },
      { id: 'storm', title: 'حاسبة صرف الأمطار (IPC 2021)', keys: 'امطار مطر storm water roof drain ipc' },
      { id: 'gasfire', title: 'حاسبة إطفاء الغازات (FM-200 / Novec / CO2 / Aerosol)', keys: 'حريق غازات fm200 fm-200 novec co2 aerosol nfpa 2001' },
      { id: 'firetank', title: 'حاسبة خزان وطلمبة الحريق (NFPA 13/20)', keys: 'خزان حريق طلمبة حريق jockey fire tank pump nfpa' },
      { id: 'firepipe', title: 'حاسبة أقطار مواسير الحريق والرشاشات (NFPA 13)', keys: 'اقطار مواسير حريق رشاشات جدول pipe schedule main drain hangers sprinkler nfpa 13' },
      { id: 'domtank', title: 'حاسبة خزانات المياه وطلمبة النقل', keys: 'خزان مياه ارضي علوي نقل transfer pump domestic tank' },
      { id: 'drainage', title: 'حاسبة الصرف الصحي والبيارة ومصيدة الشحوم', keys: 'صرف صحي dfu بيارة غاطس sump sewage مصيدة شحوم grease trap' },
      { id: 'ductwt', title: 'حاسبة وزن الصاج ومساحة العزل (MTO)', keys: 'وزن صاج دكت عزل duct weight insulation gauge mto' },
      { id: 'exptank', title: 'حاسبة خزان التمدد وحجم مياه الشيلر', keys: 'خزان تمدد expansion tank system water volume شيلر' },
      { id: 'genvent', title: 'حاسبة تهوية غرف المولدات والمحولات', keys: 'تهوية مولد محول generator transformer ventilation louver' },
      { id: 'chw', title: 'حاسبة مواسير التشيلد ووتر (CHW · Sch 40)', keys: 'تشيلد ووتر مواسير مياه مثلجة chilled water pipe gpm tr sch 40' },
      { id: 'water', title: 'حاسبة مواسير التغذية بالمياه (IPC WSFU)', keys: 'تغذية مياه صحي سباكة بولي wsfu ipc ppr pipe sizing' },
      { id: 'booster', title: 'حاسبة طلمبة الرفع والخزان المضغوط (Booster & Vessel)', keys: 'طلمبة رفع بوستر مضخة ضغط خزان مضغوط بالونة booster pump pressure vessel tdh prv head' }
    ].forEach(calc => {
      if ((calc.title + ' ' + calc.keys).toLowerCase().includes(q)) hits.push({ score: 8, kind: 'calc', item: calc });
    });

    hits.sort((a, b) => b.score - a.score);
    if (!hits.length) {
      resWrap.innerHTML = `<div class="card empty-state">لا توجد نتائج مطابقة لـ "<strong>${esc(q)}</strong>"<div class="btn-row" style="justify-content:center;"><button class="btn btn-primary btn-sm" id="btnAddFromSearch">+ أضفها في الموسوعة</button></div></div>`;
      document.getElementById('btnAddFromSearch').addEventListener('click', () => openKbFormModal(null, q));
      return;
    }

    resWrap.innerHTML = `<div class="section-head"><span>نتائج البحث الشامل (${hits.length})</span></div>` +
      hits.map(h => {
        if (h.kind === 'kb') return `<div class="item-card" data-sact="kb|${h.item.id}"><div class="item-meta"><span class="badge badge-primary">📚 موسوعة</span><span class="badge badge-muted">${esc(h.item.discipline)}</span></div><div class="item-title">${formatBidiText(h.item.title)}</div></div>`;
        if (h.kind === 'exp') return `<div class="item-card" data-sact="exp|${h.item.id}"><div class="item-meta"><span class="badge badge-accent">🧠 من خبراتي</span><span class="badge badge-muted">${esc(h.item.tag)}</span></div><div class="item-title">${formatBidiText(h.item.title)}</div><div class="item-snippet">${formatBidiText(h.item.lesson || 'مسودة...')}</div></div>`;
        if (h.kind === 'chk') return `<div class="item-card" data-sact="chk|${h.item.id}"><div class="item-meta"><span class="badge badge-success">✅ قائمة فحص</span><span class="badge badge-muted">${esc(h.item.folder)}</span></div><div class="item-title">${formatBidiText(h.item.title)}</div></div>`;
        if (h.kind === 'test') return `<div class="item-card" data-sact="test|${h.item.id}"><div class="item-meta"><span class="badge badge-info">⏱️ اختبار تسليم</span><span class="badge badge-muted">${esc(h.item.folder)}</span></div><div class="item-title">${formatBidiText(h.item.title)}</div></div>`;
        return `<div class="item-card" data-sact="calc|${h.item.id}"><div class="item-meta"><span class="badge badge-primary">🧮 حاسبة</span></div><div class="item-title">${formatBidiText(h.item.title)}</div></div>`;
      }).join('');

    resWrap.querySelectorAll('[data-sact]').forEach(el => el.addEventListener('click', () => {
      const [kind, id] = el.dataset.sact.split('|');
      if (kind === 'kb') openKbDetail(id);
      else if (kind === 'exp') openExpDetail(id);
      else if (kind === 'chk') openQaChecklist(id);
      else if (kind === 'test') openQaTest(id);
      else if (kind === 'calc') { switchTab('calc'); MEP.selectCalc(id); }
    }));
  });
  clearSearchBtn.addEventListener('click', () => { searchInput.value = ''; searchInput.dispatchEvent(new Event('input')); });

  /* ==================== LIBRARY & EXPERIENCE ==================== */
  let libSub = 'encyclopedia';
  let activeKbFolder = null;
  let kbContextFilter = 'الكل';
  let kbLocalQuery = '';
  let expFilter = 'الكل';

  document.querySelectorAll('[data-libsub]').forEach(btn => {
    btn.addEventListener('click', () => {
      libSub = btn.dataset.libsub;
      document.querySelectorAll('[data-libsub]').forEach(b => b.classList.toggle('active', b.dataset.libsub === libSub));
      document.getElementById('lib-encyclopedia').style.display = libSub === 'encyclopedia' ? 'block' : 'none';
      document.getElementById('lib-experience').style.display = libSub === 'experience' ? 'block' : 'none';
      renderLibrary();
    });
  });

  function updateDraftBadge() {
    const el = document.getElementById('btnExpSubTab');
    if (!el) return;
    const dCount = state.experienceLogs.filter(e => e.isDraft).length;
    el.textContent = dCount ? `🧠 أرشيف خبراتي (${dCount} مسودة)` : '🧠 أرشيف خبراتي';
  }

  function renderLibrary() {
    updateDraftBadge();
    if (libSub === 'encyclopedia') renderKbView();
    else renderExpList();
  }

  function renderKbView() {
    const wrap = document.getElementById('lib-encyclopedia');
    if (!activeKbFolder) {
      wrap.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-size:13px;font-weight:800;color:var(--text-muted);">اختر فولدر التخصص</span>
          <button class="btn btn-primary btn-sm" id="btnAddKbRoot">+ إضافة بطاقة</button>
        </div>
        <div class="folder-grid">
          ${KB_FOLDERS.map(f => {
            const count = state.knowledgeCards.filter(k => getCardDiscs(k).includes(f.id)).length;
            return `<button class="folder-card" data-kbfolder="${f.id}">
              <div class="folder-top"><div class="folder-ico" style="background:${f.bg};color:${f.color};">${f.icon}</div><span class="badge badge-muted">${count} بطاقة</span></div>
              <div><div class="folder-name">${esc(f.name)}</div><div class="folder-sub en-inline">${esc(f.en)}</div></div>
            </button>`;
          }).join('')}
        </div>`;
      document.getElementById('btnAddKbRoot').addEventListener('click', () => openKbFormModal(null));
      wrap.querySelectorAll('[data-kbfolder]').forEach(b => b.addEventListener('click', () => {
        activeKbFolder = b.dataset.kbfolder; kbContextFilter = 'الكل'; kbLocalQuery = ''; renderKbView();
      }));
      return;
    }

    const fObj = KB_FOLDERS.find(x => x.id === activeKbFolder);
    const contexts = ['الكل', 'تصميم ومكتب فني', 'تنفيذ وموقع', 'أكواد ومعايير'];
    wrap.innerHTML = `
      <div class="breadcrumb" style="justify-content:space-between;">
        <div style="display:flex;align-items:center;gap:6px;">
          <button class="crumb-btn" id="btnKbBackRoot">← الفولدرات</button>
          <span>${fObj ? fObj.icon + ' ' + esc(fObj.name) : esc(activeKbFolder)}</span>
        </div>
        <button class="btn btn-primary btn-sm" id="btnAddKbInFolder">+ بطاقة هنا</button>
      </div>
      <div class="search-box" style="margin-bottom:8px;">
        <span class="search-icon">🔍</span>
        <input type="text" id="kbLocalSearch" value="${esc(kbLocalQuery)}" placeholder="ابحث داخل فولدر ${esc(fObj ? fObj.name : activeKbFolder)}...">
      </div>
      <div class="pills-row" id="kbCtxPills">
        ${contexts.map(c => `<button class="pill ${kbContextFilter === c ? 'active' : ''}" data-kbctx="${c}">${c}</button>`).join('')}
      </div>
      <div id="kbFolderList"></div>`;

    function renderKbFolderItemsOnly() {
      let list = state.knowledgeCards.filter(k => getCardDiscs(k).includes(activeKbFolder));
      if (kbContextFilter !== 'الكل') list = list.filter(k => k.context === kbContextFilter);
      if (kbLocalQuery.trim()) {
        const q = kbLocalQuery.trim().toLowerCase();
        list = list.filter(k => (k.title + ' ' + (k.keywords || '') + ' ' + (k.details || '')).toLowerCase().includes(q));
      }
      list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
      const box = document.getElementById('kbFolderList');
      if (!box) return;
      if (!list.length) { box.innerHTML = `<div class="card empty-state">لا توجد بطاقات مطابقة هنا. اضغط "+ بطاقة هنا".</div>`; return; }
      box.innerHTML = list.map(k => {
        const linkedCount = state.experienceLogs.filter(e => e.linkedKbId === k.id).length;
        return `<div class="item-card ${k.pinned ? 'pinned' : ''}" data-openkb="${k.id}">
          <div class="item-meta">
            ${k.pinned ? '<span class="badge badge-accent">📌 مثبّت</span>' : ''}
            <span class="badge badge-primary">${esc(k.context || 'تنفيذ وموقع')}</span>
            ${k.svgType ? '<span class="badge badge-info">📐 SVG</span>' : ''}
            ${(linkedCount && !state.privacyMode) ? `<span class="badge badge-accent">💡 ${linkedCount} من خبرتك</span>` : ''}
            ${(k.sources && k.sources.length) ? `<span class="badge badge-info">🔗 ${k.sources.length}</span>` : ''}
          </div>
          <div class="item-title">${formatBidiText(k.title)}</div>
          <div class="item-snippet">${formatBidiText(k.quickPoints[0] ? k.quickPoints[0].label + ': ' + k.quickPoints[0].value : (k.details || '').slice(0, 90))}</div>
        </div>`;
      }).join('');
      box.querySelectorAll('[data-openkb]').forEach(el => el.addEventListener('click', () => openKbDetail(el.dataset.openkb)));
    }

    renderKbFolderItemsOnly();
    document.getElementById('btnKbBackRoot').addEventListener('click', () => { activeKbFolder = null; renderKbView(); });
    document.getElementById('btnAddKbInFolder').addEventListener('click', () => openKbFormModal(null, '', activeKbFolder));
    const lsInp = document.getElementById('kbLocalSearch');
    lsInp.addEventListener('input', () => { kbLocalQuery = lsInp.value; renderKbFolderItemsOnly(); });
    wrap.querySelectorAll('[data-kbctx]').forEach(b => b.addEventListener('click', () => {
      kbContextFilter = b.dataset.kbctx;
      wrap.querySelectorAll('[data-kbctx]').forEach(x => x.classList.toggle('active', x.dataset.kbctx === kbContextFilter));
      renderKbFolderItemsOnly();
    }));
  }

  function openKbDetail(id, activeLayer, isRestore, pushFromCurrent) {
    const k = state.knowledgeCards.find(x => x.id === id);
    if (!k) return;
    state.lastVisited = { type: 'kb', id: k.id, label: '📚 ' + k.title };
    saveState({ silentChange: true });

    const layer = activeLayer || 'site';
    const linkedExps = state.experienceLogs.filter(e => e.linkedKbId === k.id);
    let activeVentSvgKey = 'fan_install';
    const isVentPack = k.svgType === 'vent_pack';
    const svgRaw = k.svgType === 'plumbing_wall' ? getPlumbingWallSvg()
      : k.svgType === 'duct_support' ? getDuctSupportSvg(800, 350, '2.4', '9.5')
      : isVentPack ? getVentSvgPack(activeVentSvgKey) : '';
    const ventTabsHtml = isVentPack ? `<div class="seg-control" id="kbVentSvgTabs" style="margin-bottom:8px;flex-wrap:wrap;gap:4px;">
      <button type="button" class="seg-btn active" data-vsvg="fan_install">تركيب المروحة</button>
      <button type="button" class="seg-btn" data-vsvg="kitchen_hood">هود المطبخ</button>
      <button type="button" class="seg-btn" data-vsvg="garage_split">قطاع الجراج</button>
      <button type="button" class="seg-btn" data-vsvg="fan_types">أنواع المراوح</button>
    </div>` : '';
    const svgHtml = svgRaw ? `${ventTabsHtml}<div class="svg-wrap" id="kbSvgZoom"><div id="kbSvgInner">${svgRaw}</div><div class="zoom-hint">🔍 اضغط على الرسم للتكبير</div></div>` : '';

    const siteHtml = `${svgHtml}
      <div class="layer-box">
        <div style="font-size:12px;font-weight:800;color:var(--primary);margin-bottom:8px;">⚡ الأرقام والقياسات السريعة</div>
        <ul class="kv-list">${k.quickPoints.map(p => { const sv = renderSpecValueHtml(p.value); return `<li><span>${formatBidiText(p.label)}</span><span class="kv-val${sv.isPills ? ' kv-val-pills' : ''}">${sv.html}</span></li>`; }).join('') || '<li><span>لا توجد نقاط سريعة بعد</span></li>'}</ul>
      </div>
      ${k.warnings && k.warnings.length ? `<div class="warn-box"><strong>⚠️ أخطاء شائعة وأسباب رفض:</strong>${k.warnings.map(w => `<div>• ${formatBidiText(w)}</div>`).join('')}</div>` : ''}`;

    const studyHtml = `
      <div class="layer-box" style="white-space:pre-wrap;font-size:13.5px;">${formatBidiText(k.details || 'لا توجد تفاصيل إضافية بعد.')}</div>
      ${k.photos && k.photos.length ? `<div class="photo-grid">${k.photos.map((src, i) => `<div class="photo-thumb"><img src="${src}" data-zoomimg="${i}" alt="صورة توضيحية"></div>`).join('')}</div>` : ''}`;

    const expLinkHtml = (linkedExps.length && !state.privacyMode) ? `
      <div class="exp-link-box">
        <div class="exp-link-head">💡 من واقع خبرتك (${linkedExps.length} موقف مرتبط)</div>
        ${linkedExps.map(e => `<div style="background:var(--surface);padding:8px 10px;border-radius:9px;margin-top:6px;cursor:pointer;" data-jumpexp="${e.id}">
          <div style="font-size:12.5px;font-weight:800;">${formatBidiText(e.title)} <span class="badge badge-muted">${esc(e.tag)}</span></div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">${formatBidiText(e.lesson || 'اضغط لعرض التفاصيل')}</div>
        </div>`).join('')}
      </div>` : '';

    const linkedQaChk = state.checklists.find(c => c.id === k.linkedQaId);
    const linkedQaTest = state.tests.find(t => t.id === k.linkedQaId);
    const crossLinkBtn = linkedQaChk ? `<button class="btn btn-primary btn-sm" id="btnJumpQa">✅ افتح قائمة الاستلام</button>`
      : linkedQaTest ? `<button class="btn btn-primary btn-sm" id="btnJumpQa">⏱️ افتح الاختبار والمؤقت</button>` : '';

    openModal(k.title, `
      <div class="item-meta">
        ${getCardDiscs(k).map(d => `<span class="badge badge-primary">${esc(d)}</span>`).join('')}
        <span class="badge badge-muted">${esc(k.context || 'تنفيذ وموقع')}</span>
        ${k.pinned ? '<span class="badge badge-accent">📌 مثبّت</span>' : ''}
      </div>
      <div class="seg-control">
        <button class="seg-btn ${layer === 'site' ? 'active' : ''}" id="btnLayerSite">⚡ وضع الموقع (5 ثواني)</button>
        <button class="seg-btn ${layer === 'study' ? 'active' : ''}" id="btnLayerStudy">📖 التفاصيل والشرح</button>
      </div>
      ${layer === 'site' ? siteHtml : studyHtml}
      ${renderSourcesChipsHtml(k.sources)}
      ${expLinkHtml}
      <div class="btn-row">
        ${crossLinkBtn}
        <button class="btn btn-outline btn-sm" id="btnPinKb">${k.pinned ? 'إلغاء التثبيت' : '📌 تثبيت فوق'}</button>
        <button class="btn btn-soft btn-sm" id="btnEditKb">✏️ تعديل</button>
        <button class="btn btn-accent btn-sm" id="btnAddLinkedExp">+ اربط موقف</button>
        <button class="btn btn-danger btn-sm" id="btnDelKb">🗑️ حذف</button>
      </div>
    `, { isRestore: !!isRestore, pushFromCurrent: !!pushFromCurrent, reopen: (rest) => openKbDetail(id, layer, rest) });

    bindSourcesChips(document.getElementById('modalContent'));
    document.getElementById('btnLayerSite').addEventListener('click', () => openKbDetail(id, 'site', true));
    document.getElementById('btnLayerStudy').addEventListener('click', () => openKbDetail(id, 'study', true));
    if (document.getElementById('kbSvgZoom')) {
      document.getElementById('kbSvgZoom').addEventListener('click', () => openLightboxHtml(isVentPack ? getVentSvgPack(activeVentSvgKey) : svgRaw));
    }
    if (isVentPack) {
      document.querySelectorAll('#kbVentSvgTabs [data-vsvg]').forEach(btn => btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        document.querySelectorAll('#kbVentSvgTabs [data-vsvg]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeVentSvgKey = btn.dataset.vsvg;
        const inner = document.getElementById('kbSvgInner');
        if (inner) inner.innerHTML = getVentSvgPack(activeVentSvgKey);
      }));
    }
    document.querySelectorAll('[data-zoomimg]').forEach(img => img.addEventListener('click', () => openLightboxHtml(`<img src="${img.src}" alt="تكبير الصورة">`)));
    if (document.getElementById('btnJumpQa')) {
      document.getElementById('btnJumpQa').addEventListener('click', () => {
        closeAllModals();
        if (linkedQaChk) openQaChecklist(linkedQaChk.id);
        else if (linkedQaTest) openQaTest(linkedQaTest.id);
      });
    }
    document.getElementById('btnPinKb').addEventListener('click', () => {
      k.pinned = !k.pinned; saveState(); openKbDetail(id, layer, true); renderLibrary();
      showToast(k.pinned ? 'تم التثبيت في أعلى الفولدر 📌' : 'تم إلغاء التثبيت');
    });
    document.getElementById('btnEditKb').addEventListener('click', () => openKbFormModal(k));
    document.getElementById('btnAddLinkedExp').addEventListener('click', () => openExpFormModal(null, false, k.id));
    document.getElementById('btnDelKb').addEventListener('click', () => {
      confirmAction(`هل أنت متأكد من حذف بطاقة "${k.title}"؟`, () => {
        state.knowledgeCards = state.knowledgeCards.filter(x => x.id !== k.id);
        saveState(); closeAllModals(); renderLibrary(); showToast('تم حذف البطاقة');
      });
    });
    document.querySelectorAll('[data-jumpexp]').forEach(el => el.addEventListener('click', () => openExpDetail(el.dataset.jumpexp, false, true)));
  }

  function openKbFormModal(existing, prefillTitle, defaultDisc) {
    const isEdit = !!existing;
    let tempPhotos = existing ? [...(existing.photos || [])] : [];
    let srcRows = existing && Array.isArray(existing.sources) ? existing.sources.map(s => ({ ...s })) : [];
    let kvRows = existing && existing.quickPoints.length ? existing.quickPoints.map(p => ({ ...p })) : [{ label: '', value: '' }];
    const warnText = existing ? (existing.warnings || []).join('\n') : '';

    openModal(isEdit ? 'تعديل بطاقة موسوعة' : 'إضافة بطاقة موسوعة جديدة', `
      <div class="form-group"><label>عنوان الموضوع *</label><input type="text" id="fKbTitle" class="form-control" value="${esc(existing ? existing.title : (prefillTitle || ''))}" placeholder="مثال: ميول مواسير الصرف"></div>
      <div class="form-group">
        <label>فولدرات التخصص (يمكن اختيار أكثر من فولدر بدون تكرار)</label>
        <div class="multi-chk-grid" id="fKbDiscsWrap">
          ${KB_FOLDERS.map(f => {
            const checked = existing ? getCardDiscs(existing).includes(f.id) : (defaultDisc ? defaultDisc === f.id : f.id === 'تكييف');
            return `<label class="multi-chk-lbl"><input type="checkbox" value="${f.id}" ${checked ? 'checked' : ''}> ${f.icon} ${f.name}</label>`;
          }).join('')}
        </div>
      </div>
      <div class="form-group"><label>السياق</label><select id="fKbCtx" class="form-control">${['تنفيذ وموقع','تصميم ومكتب فني','أكواد ومعايير'].map(c => `<option ${existing && existing.context === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="form-group"><label>كلمات بحث (عامي + إنجليزي)</label><input type="text" id="fKbKeys" class="form-control" value="${esc(existing ? existing.keywords : '')}" placeholder="مثال: صرف ميول slope pvc"></div>
      <div class="form-group"><label>القياسات والأرقام السريعة</label><div id="kvEditorWrap"></div><button class="btn btn-outline btn-sm" id="btnAddKvRow" style="margin-top:4px;">+ إضافة سطر قياس</button></div>
      <div class="form-group"><label>أخطاء شائعة / أسباب رفض (سطر لكل نقطة)</label><textarea id="fKbWarn" class="form-control" style="min-height:60px;">${esc(warnText)}</textarea></div>
      <div class="form-group"><label>التفاصيل والشرح ونص الكود</label><textarea id="fKbDetails" class="form-control">${esc(existing ? existing.details : '')}</textarea></div>
      <div class="form-group"><label>المصادر والروابط المرجعية (اختياري — يوتيوب بوقت mm:ss / Drive / كود)</label><div id="kbSrcEditorWrap"></div><button class="btn btn-outline btn-sm" id="btnAddKbSrc" style="margin-top:4px;">+ إضافة مصدر / رابط</button></div>
      <div class="form-group"><label>صور تفاصيل / اسكتشات (تُضغط تلقائياً ~150KB)</label><input type="file" id="fKbPhoto" accept="image/*" class="form-control"><div class="photo-grid" id="fKbPhotoPreview"></div></div>
      <div class="btn-row"><button class="btn btn-primary" id="btnSaveKbForm" style="flex:1;">💾 حفظ البطاقة</button></div>
    `, { pushFromCurrent: !!currentModalMeta });

    function renderKvRows() {
      const w = document.getElementById('kvEditorWrap');
      w.innerHTML = kvRows.map((r, i) => `<div class="kv-editor-row"><input type="text" data-kvl="${i}" value="${esc(r.label)}" placeholder="البيان"><input type="text" data-kvv="${i}" value="${esc(r.value)}" placeholder="القيمة"><button class="icon-btn" style="width:32px;height:32px;flex-shrink:0;" data-kvdel="${i}">✕</button></div>`).join('');
      w.querySelectorAll('[data-kvl]').forEach(inp => inp.addEventListener('input', () => kvRows[inp.dataset.kvl].label = inp.value));
      w.querySelectorAll('[data-kvv]').forEach(inp => inp.addEventListener('input', () => kvRows[inp.dataset.kvv].value = inp.value));
      w.querySelectorAll('[data-kvdel]').forEach(b => b.addEventListener('click', () => { kvRows.splice(Number(b.dataset.kvdel), 1); renderKvRows(); }));
    }
    renderKvRows();
    document.getElementById('btnAddKvRow').addEventListener('click', () => { kvRows.push({ label: '', value: '' }); renderKvRows(); });
    mountSourcesEditor('kbSrcEditorWrap', 'btnAddKbSrc', srcRows);

    function renderPreviews() {
      const wrap = document.getElementById('fKbPhotoPreview');
      wrap.innerHTML = tempPhotos.map((src, i) => `<div class="photo-thumb"><img src="${src}" alt="مرفق"><button class="photo-del" data-pdel="${i}">✕</button></div>`).join('');
      wrap.querySelectorAll('[data-pdel]').forEach(b => b.addEventListener('click', () => { tempPhotos.splice(Number(b.dataset.pdel), 1); renderPreviews(); }));
    }
    renderPreviews();

    document.getElementById('fKbPhoto').addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try { tempPhotos.push(await compressImage(file)); renderPreviews(); showToast('تم ضغط الصورة وإضافتها ✅'); }
      catch (err) { showToast('تعذر قراءة الصورة'); }
    });

    document.getElementById('btnSaveKbForm').addEventListener('click', () => {
      const title = document.getElementById('fKbTitle').value.trim();
      if (!title) return showToast('اكتب عنوان الموضوع أولاً');
      const quickPoints = kvRows.filter(r => r.label.trim() || r.value.trim()).map(r => ({ label: r.label.trim(), value: r.value.trim() || '✓' }));
      const warnings = document.getElementById('fKbWarn').value.split('\n').map(l => l.trim()).filter(Boolean);
      const pickedDiscs = Array.from(document.querySelectorAll('#fKbDiscsWrap input:checked')).map(i => i.value);
      if (!pickedDiscs.length) return showToast('اختر فولدر تخصص واحد على الأقل');
      const cardObj = {
        id: existing ? existing.id : ('kb-' + Date.now()), title,
        discipline: pickedDiscs[0],
        disciplines: pickedDiscs,
        context: document.getElementById('fKbCtx').value,
        pinned: existing ? !!existing.pinned : false,
        linkedQaId: existing ? existing.linkedQaId : null,
        keywords: document.getElementById('fKbKeys').value.trim(),
        quickPoints, warnings,
        details: document.getElementById('fKbDetails').value.trim(),
        svgType: existing ? existing.svgType : null, photos: tempPhotos,
        sources: srcRows.filter(s => (s.label || '').trim() || (s.url || '').trim()).map(s => ({ label: (s.label || '').trim(), url: (s.url || '').trim(), time: (s.time || '').trim() }))
      };
      cardObj.updatedAt = Date.now();
            if (isEdit) state.knowledgeCards[state.knowledgeCards.findIndex(x => x.id === existing.id)] = cardObj;
      else state.knowledgeCards.unshift(cardObj);
      saveState(); closeAllModals(); renderLibrary(); showToast('تم حفظ البطاقة في الموسوعة ✅');
    });
  }

  /* ---- Experience Archive ---- */
  function renderExpList() {
    const filters = ['الكل', 'مسودات تحتاج ترتيب', 'خبرة تنفيذية', 'كود', 'اشتراط مشروع خاص', 'مُرقّى للـ Checklist'];
    const wrapF = document.getElementById('expFilters');
    wrapF.innerHTML = filters.map(f => `<button class="pill ${expFilter === f ? 'active' : ''}" data-ef="${f}">${f}</button>`).join('');
    wrapF.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { expFilter = b.dataset.ef; renderExpList(); }));

    const list = state.experienceLogs.filter(e => {
      if (expFilter === 'الكل') return true;
      if (expFilter === 'مسودات تحتاج ترتيب') return e.isDraft;
      if (expFilter === 'مُرقّى للـ Checklist') return e.promotedIds && e.promotedIds.length > 0;
      return e.tag === expFilter;
    });

    const wrap = document.getElementById('expList');
    if (!list.length) { wrap.innerHTML = `<div class="card empty-state">لا توجد مواقف مسجلة في هذا الفلتر بعد.</div>`; return; }
    wrap.innerHTML = list.map(e => {
      const kb = state.knowledgeCards.find(k => k.id === e.linkedKbId);
      const hasPromoted = e.promotedIds && e.promotedIds.length > 0;
      return `<div class="item-card" data-exp="${e.id}">
        <div class="item-meta">
          ${e.isDraft ? '<span class="badge badge-danger">⏳ مسودة تحتاج ترتيب</span>' : `<span class="badge badge-accent">${esc(e.tag)}</span>`}
          <span class="badge badge-primary">${esc(e.discipline)}</span>
          <span class="badge badge-muted ltr">${esc(e.date)}</span>
          ${hasPromoted ? '<span class="badge badge-success">✅ مُرقّى للـ Checklist</span>' : ''}
          ${(e.sources && e.sources.length) ? `<span class="badge badge-info">🔗 ${e.sources.length}</span>` : ''}
        </div>
        <div class="item-title">${formatBidiText(e.title)}</div>
        <div class="item-snippet">${formatBidiText(e.lesson || (e.journal || '').slice(0, 100))}</div>
        ${kb ? `<div style="font-size:11.5px;color:var(--primary);margin-top:5px;font-weight:700;">🔗 مربوط بـ: ${formatBidiText(kb.title)}</div>` : ''}
      </div>`;
    }).join('');
    wrap.querySelectorAll('[data-exp]').forEach(el => el.addEventListener('click', () => openExpDetail(el.dataset.exp)));
  }

  document.getElementById('btnExpDraft').addEventListener('click', () => openExpFormModal(null, true));
  document.getElementById('btnExpFull').addEventListener('click', () => openExpFormModal(null, false));
  document.getElementById('btnPrintExpPdf').addEventListener('click', printExperienceArchivePdf);

  function openExpDetail(id, isRestore, pushFromCurrent) {
    const e = state.experienceLogs.find(x => x.id === id);
    if (!e) return;
    if (!e.promotedIds) e.promotedIds = [];
    state.lastVisited = { type: 'exp', id: e.id, label: '🧠 ' + e.title };
    saveState({ silentChange: true });

    const kb = state.knowledgeCards.find(k => k.id === e.linkedKbId);
    openModal(e.title, `
      <div class="item-meta">
        ${e.isDraft ? '<span class="badge badge-danger">⏳ مسودة تحتاج ترتيب</span>' : `<span class="badge badge-accent">${esc(e.tag)}</span>`}
        <span class="badge badge-primary">${esc(e.discipline)}</span>
        <span class="badge badge-muted ltr">${esc(e.date)}</span>
        ${e.projectContext ? `<span class="badge badge-info">📍 ${esc(e.projectContext)}</span>` : ''}
        ${e.promotedIds.length ? '<span class="badge badge-success">✅ مُرقّى للـ Checklist</span>' : ''}
      </div>
      ${e.isDraft ? `<div style="margin:8px 0;"><button class="btn btn-primary btn-sm" id="btnCompleteDraft">✨ استكمال وترتيب المسودة الآن</button></div>` : ''}
      <div class="layer-box" style="border-right:3px solid var(--accent);">
        <div style="font-size:11.5px;font-weight:800;color:var(--accent);margin-bottom:4px;">💡 الدرس المستفاد (في سطر)</div>
        <div style="font-size:14px;font-weight:700;">${formatBidiText(e.lesson || 'لم يُكتب درس مختصر بعد — يمكنك استخلاصه بزر النسخ الذكي للـ AI.')}</div>
      </div>
      ${kb ? `<div style="margin-top:10px;"><button class="btn btn-soft btn-sm" id="btnOpenLinkedKb">🔗 فتح بطاقة الموسوعة: ${formatBidiText(kb.title)}</button></div>` : ''}
      ${renderSourcesChipsHtml(e.sources)}
      <div style="margin-top:12px;">
        <button class="btn btn-outline btn-sm" id="btnToggleJournal">📖 عرض القصة الكاملة / Journal ▾</button>
        <div class="journal-collapse" id="journalBody" style="display:none;">${formatBidiText(e.journal || 'لا توجد تفاصيل إضافية.')}</div>
      </div>
      ${e.photos && e.photos.length ? `<div class="photo-grid">${e.photos.map((src, i) => `<div class="photo-thumb"><img src="${src}" data-ezoom="${i}" alt="صورة الموقف"></div>`).join('')}</div>` : ''}
      <div class="btn-row" style="margin-top:14px;">
        <button class="btn btn-accent btn-sm" id="btnSmartAiCopy">✨ نسخ للـ AI</button>
        <button class="btn btn-primary btn-sm" id="btnPromoteExp">⬆️ ترقية لبند استلام</button>
        <button class="btn btn-outline btn-sm" id="btnEditExp">✏️ تعديل</button>
        <button class="btn btn-danger btn-sm" id="btnDelExp">🗑️ حذف</button>
      </div>
    `, { isRestore: !!isRestore, pushFromCurrent: !!pushFromCurrent, reopen: (rest) => openExpDetail(id, rest) });

    bindSourcesChips(document.getElementById('modalContent'));
    if (document.getElementById('btnCompleteDraft')) document.getElementById('btnCompleteDraft').addEventListener('click', () => openExpFormModal(e, false));
    if (kb) document.getElementById('btnOpenLinkedKb').addEventListener('click', () => openKbDetail(kb.id, 'site', false, true));
    document.querySelectorAll('[data-ezoom]').forEach(img => img.addEventListener('click', () => openLightboxHtml(`<img src="${img.src}" alt="تكبير الصورة">`)));
    document.getElementById('btnToggleJournal').addEventListener('click', () => {
      const jb = document.getElementById('journalBody');
      const open = jb.style.display === 'block';
      jb.style.display = open ? 'none' : 'block';
      document.getElementById('btnToggleJournal').textContent = open ? '📖 عرض القصة الكاملة / Journal ▾' : 'إخفاء الـ Journal ▴';
    });
    document.getElementById('btnSmartAiCopy').addEventListener('click', () => {
      const promptText = `أنت مساعد هندسي MEP. اقرأ الموقف الميداني التالي واستخلص منه بدقة:\n1) "الدرس المستفاد" في سطر واحد مختصر وقابل للتطبيق.\n2) التصنيف الأنسب: [كود] أم [خبرة تنفيذية] أم [اشتراط مشروع خاص].\n3) صياغة بند جاهز لإضافته في قائمة استلام المقاول (Checklist).\n\nعنوان الموقف: ${e.title}\nالتخصص: ${e.discipline}\nالتفاصيل (Journal):\n${e.journal || e.lesson}`;
      copyText(promptText, 'تم نسخ الموقف + أمر الاستخلاص للـ AI ✨');
    });
    document.getElementById('btnPromoteExp').addEventListener('click', () => openPromotePickerModal(e));
    document.getElementById('btnEditExp').addEventListener('click', () => openExpFormModal(e, false));
    document.getElementById('btnDelExp').addEventListener('click', () => {
      confirmAction(`هل أنت متأكد من حذف موقف "${e.title}" من أرشيف خبراتك؟`, () => {
        state.experienceLogs = state.experienceLogs.filter(x => x.id !== e.id);
        saveState(); closeAllModals(); renderLibrary(); showToast('تم حذف الموقف من الأرشيف');
      });
    });
  }

  function openPromotePickerModal(exp) {
    openModal('⬆️ ترقية لبند استلام (بدون مسح الأصل)', `
      <div class="layer-box" style="font-size:13px;margin-bottom:10px;">${formatBidiText(exp.lesson || exp.title)}</div>
      <div class="form-group"><label>اختر قائمة الاستلام المستهدفة</label>
        <select id="promoTargetChk" class="form-control">${state.checklists.map(c => `<option value="${c.id}">${esc(c.folder)} — ${esc(c.title)}</option>`).join('')}</select>
      </div>
      <button class="btn btn-primary" id="btnDoPromote" style="width:100%;">إضافة البند للقائمة</button>
    `, { pushFromCurrent: true });

    document.getElementById('btnDoPromote').addEventListener('click', () => {
      const cid = document.getElementById('promoTargetChk').value;
      const chk = state.checklists.find(c => c.id === cid);
      if (exp.promotedIds.includes(cid)) { showToast('هذا الموقف مُضاف بالفعل في هذه القائمة ⚠️'); return; }
      chk.items.push({ id: 'promo-' + Date.now(), sourceExpId: exp.id, text: `💡 [من خبرتك] ${exp.lesson || exp.title}`, status: null, note: '' });
      exp.promotedIds.push(cid);
      saveState(); popModalOrClose();
      showToast(`تمت الترقية إلى "${chk.title}" مع بقاء الأصل في أرشيفك ✅`);
    });
  }

  function openExpFormModal(existing, isQuickDraft, defaultKbId) {
    const isEdit = !!existing;
    let tempPhotos = existing ? [...(existing.photos || [])] : [];
    const today = new Date().toISOString().slice(0, 10);
    let expSrcRows = existing && Array.isArray(existing.sources) ? existing.sources.map(s => ({ ...s })) : [];

    openModal(isQuickDraft ? '⚡ مسودة خبرة سريعة (10 ثواني)' : (isEdit ? 'تعديل موقف من خبرتي' : '📝 تسجيل موقف + Journal'), `
      ${!isQuickDraft ? `
        <div style="margin-bottom:10px;">
          <button type="button" class="btn btn-soft btn-sm" id="btnToggleSmartPaste" style="width:100%;">📋 لصق ذكي من شات «خبراتي في الموقع»</button>
          <div id="smartPasteBox" style="display:none;margin-top:8px;padding:10px;border:1.5px dashed var(--primary);border-radius:10px;background:var(--surface-2);">
            <textarea id="fSmartPasteTxt" class="form-control" rows="4" placeholder="الصق البلوك المنسوخ من شات خبراتي في الموقع هنا (العنوان / التخصص / التصنيف / المشروع / الدرس / الوصف)..."></textarea>
            <button type="button" class="btn btn-primary btn-sm" id="btnApplySmartPaste" style="width:100%;margin-top:6px;">⚡ توزيع تلقائي في الخانات</button>
          </div>
          <div id="smartPasteChkHint" style="display:none;margin-top:6px;padding:7px 10px;border-radius:8px;background:var(--success-soft);color:var(--success);font-size:12px;font-weight:700;"></div>
        </div>` : ''}
      <div class="form-group"><label>عنوان سريع للموقف *</label><input type="text" id="fExpTitle" class="form-control" value="${esc(existing ? existing.title : '')}" placeholder="مثال: تعارض ماسورة صرف مع كمرة ساقطة"></div>
      <div class="grid-2">
        <div class="form-group"><label>التخصص</label><select id="fExpDisc" class="form-control">${KB_FOLDERS.map(f => `<option value="${f.id}" ${existing && existing.discipline === f.id ? 'selected' : ''}>${f.icon} ${f.name}</option>`).join('')}</select></div>
        ${!isQuickDraft ? `<div class="form-group"><label>نوع الخبرة</label><select id="fExpTag" class="form-control">${['خبرة تنفيذية','كود','اشتراط مشروع خاص'].map(t => `<option ${existing && existing.tag === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}
      </div>
      ${!isQuickDraft ? `
        <div class="grid-2">
          <div class="form-group"><label>المشروع / السياق (اختياري)</label><input type="text" id="fExpProj" class="form-control" value="${esc(existing ? existing.projectContext : '')}" placeholder="مثال: مشروع عتال / الدور الثاني"></div>
          <div class="form-group"><label>ربط ببطاقة في الموسوعة</label><select id="fExpKb" class="form-control"><option value="">— بدون ربط —</option>${state.knowledgeCards.map(k => `<option value="${k.id}" ${(existing && existing.linkedKbId === k.id) || defaultKbId === k.id ? 'selected' : ''}>${esc(k.title)}</option>`).join('')}</select></div>
        </div>
        <div class="form-group"><label>الدرس المستفاد في سطر</label><input type="text" id="fExpLesson" class="form-control" value="${esc(existing ? existing.lesson : '')}" placeholder="قاعدة قصيرة تفتكرها للمستقبل..."></div>
      ` : ''}
      <div class="form-group"><label>${isQuickDraft ? 'ملحوظة سريعة (ترتبها بالليل براحتك)' : 'القصة الكاملة / Journal (مفتوحة بدون حد كلمات)'}</label><textarea id="fExpJournal" class="form-control" style="min-height:${isQuickDraft ? '75px' : '130px'};" placeholder="احكي الموقف والتفاصيل والسياق براحتك...">${esc(existing ? existing.journal : '')}</textarea></div>
      ${!isQuickDraft ? `<div class="form-group"><label>مصادر / روابط شرح (اختياري — يوتيوب بوقت mm:ss / Drive)</label><div id="expSrcEditorWrap"></div><button class="btn btn-outline btn-sm" id="btnAddExpSrc" style="margin-top:4px;">+ إضافة مصدر / رابط</button></div>` : ''}
      <div class="form-group"><label>صورة من الموقع (تُضغط تلقائياً)</label><input type="file" id="fExpPhoto" accept="image/*" class="form-control"><div class="photo-grid" id="fExpPhotoPreview"></div></div>
      <div class="btn-row"><button class="btn btn-primary" id="btnSaveExp" style="flex:1;">${isQuickDraft ? '⚡ حفظ كمسودة سريعة' : '💾 حفظ في أرشيف خبراتي'}</button></div>
    `, { pushFromCurrent: !!currentModalMeta });

    function renderPreviews() {
      const wrap = document.getElementById('fExpPhotoPreview');
      wrap.innerHTML = tempPhotos.map((src, i) => `<div class="photo-thumb"><img src="${src}" alt="مرفق"><button class="photo-del" data-epdel="${i}">✕</button></div>`).join('');
      wrap.querySelectorAll('[data-epdel]').forEach(b => b.addEventListener('click', () => { tempPhotos.splice(Number(b.dataset.epdel), 1); renderPreviews(); }));
    }
    renderPreviews();

    if (!isQuickDraft) {
      mountSourcesEditor('expSrcEditorWrap', 'btnAddExpSrc', expSrcRows);
      const spBtn = document.getElementById('btnToggleSmartPaste');
      const spBox = document.getElementById('smartPasteBox');
      const spTxt = document.getElementById('fSmartPasteTxt');
      const applySp = (rawTxt) => {
        const parsed = parseChatExperienceBlock(rawTxt);
        if (!parsed.title && !parsed.lesson && !parsed.journal) {
          showToast('لم يتم التعرف على صيغة البلوك — الصق النص هنا واضغط توزيع');
          spBox.style.display = 'block';
          return false;
        }
        if (parsed.title) document.getElementById('fExpTitle').value = parsed.title;
        if (parsed.discipline) document.getElementById('fExpDisc').value = parsed.discipline;
        if (parsed.tag) document.getElementById('fExpTag').value = parsed.tag;
        if (parsed.projectContext) document.getElementById('fExpProj').value = parsed.projectContext;
        if (parsed.lesson) document.getElementById('fExpLesson').value = parsed.lesson;
        if (parsed.journal) document.getElementById('fExpJournal').value = parsed.journal;
        const chkHint = document.getElementById('smartPasteChkHint');
        if (chkHint) {
          if (parsed.checklist) { chkHint.textContent = '✅ مقترح للـ Checklist بعد الحفظ: ' + parsed.checklist; chkHint.style.display = 'block'; }
          else { chkHint.style.display = 'none'; }
        }
        spBox.style.display = 'none';
        showToast('تم توزيع بيانات الموقف تلقائياً ✅');
        return true;
      };
      spBtn.addEventListener('click', async () => {
        if (navigator.clipboard && navigator.clipboard.readText) {
          try {
            const clip = (await navigator.clipboard.readText() || '').trim();
            if (clip && (clip.includes('العنوان:') || clip.includes('الدرس:') || clip.includes('الوصف:'))) {
              if (applySp(clip)) return;
            }
          } catch (e) {}
        }
        spBox.style.display = spBox.style.display === 'none' ? 'block' : 'none';
        if (spBox.style.display === 'block') spTxt.focus();
      });
      document.getElementById('btnApplySmartPaste').addEventListener('click', () => applySp(spTxt.value));
    }
    document.getElementById('fExpPhoto').addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try { tempPhotos.push(await compressImage(file)); renderPreviews(); showToast('تم ضغط الصورة ✅'); }
      catch (err) { showToast('تعذر قراءة الصورة'); }
    });

    document.getElementById('btnSaveExp').addEventListener('click', () => {
      const title = document.getElementById('fExpTitle').value.trim();
      if (!title) return showToast('اكتب عنواناً للموقف أولاً');
      const obj = {
        id: existing ? existing.id : ('exp-' + Date.now()), title,
        discipline: document.getElementById('fExpDisc').value,
        tag: isQuickDraft ? 'خبرة تنفيذية' : document.getElementById('fExpTag').value,
        projectContext: isQuickDraft ? '' : document.getElementById('fExpProj').value.trim(),
        date: existing ? existing.date : today, isDraft: isQuickDraft ? true : false,
        lesson: isQuickDraft ? '' : document.getElementById('fExpLesson').value.trim(),
        journal: document.getElementById('fExpJournal').value.trim(),
        linkedKbId: isQuickDraft ? '' : document.getElementById('fExpKb').value,
        promotedIds: existing ? (existing.promotedIds || []) : [], photos: tempPhotos,
        sources: isQuickDraft ? (existing && Array.isArray(existing.sources) ? existing.sources : []) : expSrcRows.filter(s => (s.label || '').trim() || (s.url || '').trim()).map(s => ({ label: (s.label || '').trim(), url: (s.url || '').trim(), time: (s.time || '').trim() }))
      };
      obj.updatedAt = Date.now();
      if (isEdit) state.experienceLogs[state.experienceLogs.findIndex(x => x.id === existing.id)] = obj;
      else state.experienceLogs.unshift(obj);
      saveState(); closeAllModals(); renderHome(); renderLibrary();
      showToast(isQuickDraft ? 'تم حفظ المسودة السريعة ⚡' : 'تم الحفظ في أرشيف خبراتي ✅');
    });
  }

  /* ==================== CHECKLISTS & TESTS ==================== */
  let qaFolder = null;
  let qaFolderSub = 'checklists';
  let openChkId = null;
  let openTestId = null;
  let testDraftInputs = { loc: '', pprWork: '6', pprEnd: '' };
  let timerIntervalRef = null;
  let qaLocalQuery = '';

  function getTS() {
    if (!state.timerState) state.timerState = { testId: null, presetMin: 30, remainingMs: 30 * 60 * 1000, endTs: null };
    return state.timerState;
  }
  function stopTimerLoop() { if (timerIntervalRef) { clearInterval(timerIntervalRef); timerIntervalRef = null; } }
  function getTimerRemainingMs() {
    const ts = getTS();
    return ts.endTs ? Math.max(0, ts.endTs - Date.now()) : ts.remainingMs;
  }
  function formatMs(ms) {
    const totalSec = Math.ceil(ms / 1000);
    return `${String(Math.floor(totalSec / 60)).padStart(2,'0')}:${String(totalSec % 60).padStart(2,'0')}`;
  }

  function syncGlobalTimerBar() {
    const bar = document.getElementById('globalTimerBar');
    const ts = getTS();
    if (!ts.endTs || !ts.testId) { bar.classList.remove('show'); return; }
    const rem = getTimerRemainingMs();
    const tObj = state.tests.find(x => x.id === ts.testId);
    const tName = tObj ? tObj.title : 'اختبار موقع';
    document.getElementById('globalTimerText').textContent = `⏱️ ${tName} · اضغط للفتح`;
    document.getElementById('globalTimerClock').textContent = formatMs(rem);
    bar.classList.add('show');
    const disp = document.getElementById('tDisplay');
    if (disp && openTestId === ts.testId) disp.textContent = formatMs(rem);
    if (rem <= 0) {
      ts.endTs = null; ts.remainingMs = 0; stopTimerLoop(); saveState();
      bar.classList.remove('show');
      const st = document.getElementById('tStatus'); if (st) st.textContent = 'انتهى الوقت ✓';
      playAlarmBeep();
      showToast(`⏱️ انتهى زمن "${tName}"! راجع قراءة العداد الآن`);
    }
  }

  function ensureGlobalTimerLoop() {
    stopTimerLoop();
    if (getTS().endTs) { syncGlobalTimerBar(); timerIntervalRef = setInterval(syncGlobalTimerBar, 500); }
    else syncGlobalTimerBar();
  }
  document.getElementById('globalTimerBar').addEventListener('click', () => { if (getTS().testId) openQaTest(getTS().testId); });

  function openQaChecklist(chkId) {
    const c = state.checklists.find(x => x.id === chkId); if (!c) return;
    qaFolder = c.folder; qaFolderSub = 'checklists'; openChkId = c.id; openTestId = null;
    state.lastVisited = { type: 'chk', id: c.id, label: '✅ ' + c.title }; saveState({ silentChange: true }); switchTab('qa');
  }

  function openQaTest(testId) {
    const t = state.tests.find(x => x.id === testId); if (!t) return;
    qaFolder = t.folder; qaFolderSub = 'tests'; openTestId = t.id; openChkId = null;
    if (getTS().testId !== t.id) {
      stopTimerLoop();
      const defMin = t.timerPresets && t.timerPresets[0] ? t.timerPresets[0].min : 30;
      state.timerState = { testId: t.id, presetMin: defMin, remainingMs: defMin * 60 * 1000, endTs: null };
    }
    state.lastVisited = { type: 'test', id: t.id, label: '⏱️ ' + t.title }; saveState({ silentChange: true }); switchTab('qa');
  }

  function renderQA() {
    const root = document.getElementById('qaRootView');

    if (openChkId) {
      const chk = state.checklists.find(c => c.id === openChkId);
      if (!chk) { openChkId = null; renderQA(); return; }
      const done = chk.items.filter(i => i.status).length;
      const fails = chk.items.filter(i => i.status === 'fail');
      const pct = chk.items.length ? Math.round((done / chk.items.length) * 100) : 0;
      const passLbl = chk.isShopMode ? '✓ متوفر' : '✓ مطابق';
      const failLbl = chk.isShopMode ? '! تعارض/RFI' : '✕ ملاحظة';
      const shopDecision = chk.isShopMode ? `<div style="margin-top:8px;"><span class="badge ${fails.length ? 'badge-danger' : (done === chk.items.length ? 'badge-success' : 'badge-info')}" style="white-space:normal;line-height:1.5;padding:6px 10px;">
        ${fails.length ? `⚠️ يوجد ${fails.length} بند به تعارض/نقص — قيّم الحل بالـ Coordination أو رفع RFI.` : (done === chk.items.length ? '✅ جاهز لإصدار الـ Shop Drawing بدون معوقات.' : '⏳ استكمل مراجعة الـ 11 خطوة قبل بدء الرسم.')}
      </span></div>` : '';

      root.innerHTML = `
        <div class="breadcrumb"><button class="crumb-btn" id="btnQaBackFolder">← ${esc(chk.folder)}</button><span>${formatBidiText(chk.title)}</span></div>
        <div class="card">
          <div class="card-title"><span>${formatBidiText(chk.title)} ${chk.enTag ? `<span class="badge badge-muted en-inline">${esc(chk.enTag)}</span>` : ''}</span><span class="badge badge-primary">${done} / ${chk.items.length} (${pct}%)</span></div>
          <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
          ${shopDecision}
          <div class="btn-row">
            <button class="btn btn-primary btn-sm" id="btnCopyWaChk">📋 نسخ التقرير</button>
            <button class="btn btn-accent btn-sm" id="btnCopySnagsOnly">⚠️ نسخ المرفوضات فقط</button>
            <button class="btn btn-soft btn-sm" id="btnSaveChkProj">💾 حفظ في مشروع</button>
            ${chk.linkedKbId ? `<button class="btn btn-accent btn-sm" id="btnChkOpenKb">📖 شرح الكود</button>` : ''}
            <button class="btn btn-outline btn-sm" id="btnResetChk">🔄 تصفير</button>
            <button class="btn btn-outline btn-sm" id="btnEditChkMeta">✏️</button>
            <button class="btn btn-danger btn-sm" id="btnDelChkFull">🗑️</button>
          </div>
        </div>
        ${chk.items.map((item, idx) => `
          <div class="chk-item">
            <div class="chk-row">
              <div class="chk-text">${formatBidiText(item.text)}</div>
              <div class="chk-btns">
                <button class="chk-state ${item.status === 'pass' ? 'pass' : ''}" data-setst="${item.id}|pass">${passLbl}</button>
                <button class="chk-state ${item.status === 'fail' ? 'fail' : ''}" data-setst="${item.id}|fail">${failLbl}</button>
                <button class="chk-state" data-delitem="${idx}" title="حذف البند">🗑️</button>
              </div>
            </div>
            ${item.status === 'fail' ? `<input type="text" class="snag-input" data-snag="${item.id}" value="${esc(item.note)}" placeholder="${chk.isShopMode ? 'اكتب تفاصيل التعارض أو صياغة الـ RFI...' : 'اكتب تفاصيل الملاحظة للمقاول...'}">` : ''}
          </div>`).join('')}
        <div class="card" style="display:flex;gap:6px;margin-top:10px;">
          <input type="text" id="newChkItemInput" class="form-control" placeholder="+ إضافة بند جديد لهذه القائمة...">
          <button class="btn btn-primary btn-sm" id="btnAddChkItem">إضافة</button>
        </div>`;

      document.getElementById('btnQaBackFolder').addEventListener('click', () => { openChkId = null; renderQA(); });
      if (document.getElementById('btnChkOpenKb')) document.getElementById('btnChkOpenKb').addEventListener('click', () => openKbDetail(chk.linkedKbId));
      root.querySelectorAll('[data-setst]').forEach(b => b.addEventListener('click', () => {
        const [itemId, st] = b.dataset.setst.split('|');
        const it = chk.items.find(x => x.id === itemId);
        it.status = it.status === st ? null : st; saveState(); renderQA();
      }));
      root.querySelectorAll('[data-snag]').forEach(inp => inp.addEventListener('input', () => {
        chk.items.find(x => x.id === inp.dataset.snag).note = inp.value; saveState();
      }));
      root.querySelectorAll('[data-delitem]').forEach(b => b.addEventListener('click', () => {
        const idx = Number(b.dataset.delitem);
        const targetItem = chk.items[idx];
        confirmAction(`حذف البند "${targetItem.text}"؟`, () => {
          if (targetItem.sourceExpId) {
            const exp = state.experienceLogs.find(e => e.id === targetItem.sourceExpId);
            if (exp && Array.isArray(exp.promotedIds)) exp.promotedIds = exp.promotedIds.filter(cid => cid !== chk.id);
          }
          chk.items.splice(idx, 1); saveState(); closeAllModals(); renderQA(); showToast('تم حذف البند');
        });
      }));
      document.getElementById('btnEditChkMeta').addEventListener('click', () => {
        openModal('تعديل اسم القائمة', `<div class="form-group"><label>عنوان القائمة</label><input type="text" id="fEditChkT" class="form-control" value="${esc(chk.title)}"></div><button class="btn btn-primary" id="btnSaveChkMeta" style="width:100%;">حفظ التعديل</button>`);
        document.getElementById('btnSaveChkMeta').addEventListener('click', () => {
          const nt = document.getElementById('fEditChkT').value.trim(); if (!nt) return;
          chk.title = nt; saveState(); closeAllModals(); renderQA(); showToast('تم تعديل الاسم ✅');
        });
      });
      document.getElementById('btnDelChkFull').addEventListener('click', () => {
        confirmAction(`هل أنت متأكد من حذف قائمة "${chk.title}" بالكامل؟`, () => {
          state.checklists = state.checklists.filter(c => c.id !== chk.id);
          openChkId = null; saveState(); closeAllModals(); renderQA(); showToast('تم حذف القائمة');
        });
      });
      const addChkItemFn = () => {
        const val = document.getElementById('newChkItemInput').value.trim(); if (!val) return;
        chk.items.push({ id: 'ci-' + Date.now(), text: val, status: null, note: '' });
        saveState(); renderQA(); showToast('تمت إضافة البند ✅');
      };
      document.getElementById('btnAddChkItem').addEventListener('click', addChkItemFn);
      document.getElementById('newChkItemInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') addChkItemFn(); });
      document.getElementById('btnCopyWaChk').addEventListener('click', () => {
        const passes = chk.items.filter(i => i.status === 'pass').length;
        let msg = `*${chk.title}*\nالتاريخ: ${new Date().toISOString().slice(0,10)}\nالمكتمل: ${passes} / ${chk.items.length}\n`;
        if (fails.length) msg += `\n*${chk.isShopMode ? 'بنود تتطلب Coordination / RFI' : 'ملاحظات مطلوبة للتعديل (Snags)'}:*\n` + fails.map((f, i) => `${i+1}. ${f.text}${f.note ? `\n   ← ${f.note}` : ''}`).join('\n');
        else msg += `\n✅ لا توجد ملاحظات مسجلة.`;
        copyText(msg, 'تم نسخ التقرير جاهزاً للواتساب 📋');
      });
      document.getElementById('btnCopySnagsOnly').addEventListener('click', () => {
        const fails = chk.items.filter(i => i.status === 'fail');
        if (!fails.length) { showToast('لا توجد بنود مرفوضة حالياً ✅'); return; }
        const heading = chk.isShopMode ? 'بنود تتطلب Coordination / RFI' : 'قائمة ملاحظات ومرفوضات للتعديل (Snag List)';
        let msg = `*⚠️ ${heading} — ${chk.title}*\nالتاريخ: ${new Date().toISOString().slice(0,10)}\nعدد الملاحظات: ${fails.length}\n\n` +
          fails.map((f, i) => `${i+1}. ❌ ${f.text}${f.note ? ' — *ملاحظة:* ' + f.note : ''}`).join('\n');
        copyText(msg, `تم نسخ ${fails.length} ملاحظة مرفوضة للواتساب ⚠️`);
      });
      document.getElementById('btnSaveChkProj').addEventListener('click', () => {
        openPickProjectModal('حفظ جلسة المراجعة في مشروع', 'test', `${chk.title} — مطابق: ${chk.items.filter(i=>i.status==='pass').length}/${chk.items.length} | ملاحظات: ${fails.length}`);
      });
      document.getElementById('btnResetChk').addEventListener('click', () => {
        confirmAction('تصفير جميع علامات الصح والملاحظات في هذه القائمة؟', () => {
          chk.items.forEach(i => { i.status = null; i.note = ''; });
          saveState(); closeAllModals(); renderQA(); showToast('تم تصفير القائمة 🔄');
        });
      });
      return;
    }

    if (openTestId) {
      const t = state.tests.find(x => x.id === openTestId);
      if (!t) { openTestId = null; renderQA(); return; }
      const ts = getTS();
      const timerHtml = t.hasTimer ? `
        <div class="card">
          <div class="card-title"><span>⏱️ مؤقت الاختبار <span class="en-inline">(Timestamp)</span></span><span class="badge badge-primary" id="tStatus">${ts.endTs ? 'جاري الاختبار...' : 'جاهز'}</span></div>
          <div class="timer-display ltr" id="tDisplay">${formatMs(getTimerRemainingMs())}</div>
          <div class="pills-row" style="justify-content:center;">${(t.timerPresets || [{ label: '30 د', min: 30 }]).map(p => `<button class="pill ${ts.presetMin === p.min ? 'active' : ''}" data-tpreset="${p.min}">${esc(p.label)}</button>`).join('')}</div>
          <div class="btn-row" style="justify-content:center;">
            <button class="btn btn-primary" id="btnTStart">▶ بدء</button>
            <button class="btn btn-outline" id="btnTPause">⏸ إيقاف مؤقت</button>
            <button class="btn btn-danger" id="btnTReset">↺ تصفير</button>
            <button class="btn btn-accent btn-sm" id="btnTIcs">🔔 تذكير بالتقويم (.ics)</button>
          </div>
          <div style="font-size:11px;color:var(--text-muted);text-align:center;margin-top:6px;">يظهر فوق في كل التابات وينبهك بالصوت والاهتزاز، أو اضغط (.ics) لمنبه الموبايل وهو مقفول.</div>
        </div>` : '';

      let bodyHtml = '';
      if (t.mode === 'ppr') {
        bodyHtml = `
          <div class="card">
            <div class="card-title"><span>حاسبة وتقييم الكبس <span class="en-inline">DIN 1988-2</span></span></div>
            <div class="grid-2">
              <div class="form-group"><label>ضغط التشغيل المسموح <span class="en-inline">(bar)</span></label><input type="number" id="pprWorkBar" class="form-control ltr" value="${esc(testDraftInputs.pprWork)}" step="0.5"></div>
              <div class="form-group"><label>الضغط المقاس بعد الاختبار <span class="en-inline">(bar)</span></label><input type="number" id="pprEndBar" class="form-control ltr" value="${esc(testDraftInputs.pprEnd)}" placeholder="مثال: 8.9" step="0.1"></div>
            </div>
            <div id="pprEvalBox" class="layer-box"></div>
            <div class="btn-row">
              <button class="btn btn-soft btn-sm" id="btnSaveTestProj">💾 حفظ في مشروع</button>
              <button class="btn btn-outline btn-sm" id="btnCopyTestWa">📋 نسخ للواتساب</button><button class="btn btn-primary btn-sm" id="btnPrintTestPdf">📄 محضر اختبار PDF</button>
              ${t.linkedKbId ? `<button class="btn btn-accent btn-sm" id="btnTestOpenKb">📖 شرح الكود</button>` : ''}
            </div>
          </div>`;
      } else if (t.mode === 'fire_hydro' || t.mode === 'chw_hydro') {
        const isFire = t.mode === 'fire_hydro';
        const unit = isFire ? 'psi' : 'bar';
        const defP = isFire ? '200' : '10';
        const stdTag = isFire ? 'NFPA 13' : 'CHW Hydrostatic';
        const reqLabel = isFire ? '200 psi (13.8 bar)' : '1.5× WP (min 10 bar)';
        const durLabel = isFire ? 'ساعتان (120 دقيقة)' : '2–4 ساعات (أو 24 ساعة استشاري)';
        bodyHtml = `<div class="card">
          <div class="card-title"><span>معايير الاختبار <span class="en-inline">${stdTag}</span></span></div>
          <ul class="kv-list"><li><span>ضغط الاختبار المطلوب</span><span class="kv-val ltr">${reqLabel}</span></li><li><span>المدة المطلوبة</span><span class="kv-val">${formatBidiText(durLabel)}</span></li><li><span>معيار القبول</span><span class="kv-val">${formatBidiText('صفر هبوط / صفر تسريب (قبل العزل/الطلاء)')}</span></li></ul>
          <div class="grid-2" style="margin-top:10px;">
            <div class="form-group"><label>ضغط البداية (${unit})</label><input type="number" step="0.1" id="testStartP" class="form-control ltr" value="${defP}"></div>
            <div class="form-group"><label>قراءة النهاية (${unit} — اختياري)</label><input type="number" step="0.1" id="testEndP" class="form-control ltr" placeholder="مثال: ${defP}"></div>
          </div>
          <div id="testHydroVerdict"></div>
          <div class="btn-row"><button class="btn btn-soft btn-sm" id="btnSaveTestProj">💾 حفظ في مشروع</button><button class="btn btn-outline btn-sm" id="btnCopyTestWa">📋 نسخ للواتساب</button><button class="btn btn-primary btn-sm" id="btnPrintTestPdf">📄 محضر اختبار PDF</button>${t.linkedKbId ? `<button class="btn btn-accent btn-sm" id="btnTestOpenKb">📖 شرح الكود</button>` : ''}</div>
        </div>`;
      } else if (t.mode === 'drain_flood' || t.mode === 'duct_smoke') {
        const isDrain = t.mode === 'drain_flood';
        const stdTag = isDrain ? 'IPC 312.2' : 'Smoke / Light';
        const rowsHtml = isDrain
          ? '<li><span>ارتفاع عمود المياه (Head)</span><span class="kv-val ltr">≥ 3.0 m (10 ft)</span></li><li><span>المدة المطلوبة</span><span class="kv-val">15 دقيقة على الأقل</span></li><li><span>معيار القبول</span><span class="kv-val">ثبات المنسوب تماماً · صفر ترشيح عند الجوانات</span></li>'
          : '<li><span>السيلانت على الفلنجات والوصلات</span><span class="kv-val">مكتمل قبل العزل</span></li><li><span>اختبار الضوء (Light Test)</span><span class="kv-val">صفر تسريب ضوء</span></li><li><span>اختبار الدخان (Smoke Test)</span><span class="kv-val">صفر تسريب دخان</span></li>';
        bodyHtml = `<div class="card">
          <div class="card-title"><span>معايير الاختبار <span class="en-inline">${stdTag}</span></span></div>
          <ul class="kv-list">${rowsHtml}</ul>
          <div class="test-verdict-row">
            <button type="button" class="test-verdict-btn" id="btnTestPass">✅ ناجح — بدون تسريب</button>
            <button type="button" class="test-verdict-btn" id="btnTestFail">❌ يوجد ملاحظة / تسريب</button>
          </div>
          <div class="form-group" style="margin-top:8px;margin-bottom:0;"><input type="text" id="testQuickNote" class="form-control" placeholder="ملاحظة ميدانية سريعة (اختياري — تظهر في تقرير الواتساب)..."></div>
          <div class="btn-row"><button class="btn btn-soft btn-sm" id="btnSaveTestProj">💾 حفظ في مشروع</button><button class="btn btn-outline btn-sm" id="btnCopyTestWa">📋 نسخ للواتساب</button><button class="btn btn-primary btn-sm" id="btnPrintTestPdf">📄 محضر اختبار PDF</button>${t.linkedKbId ? `<button class="btn btn-accent btn-sm" id="btnTestOpenKb">📖 شرح الكود</button>` : ''}</div>
        </div>`;
      } else {
        bodyHtml = `<div class="card"><div class="card-title"><span>معايير وخطوات الاختبار</span></div><div class="layer-box" style="white-space:pre-wrap;font-size:13.5px;">${formatBidiText(t.criteria || t.summary)}</div><div class="btn-row"><button class="btn btn-soft btn-sm" id="btnSaveTestProj">💾 حفظ في مشروع</button><button class="btn btn-outline btn-sm" id="btnCopyTestWa">📋 نسخ للواتساب</button><button class="btn btn-primary btn-sm" id="btnPrintTestPdf">📄 محضر اختبار PDF</button></div></div>`;
      }

      root.innerHTML = `
        <div class="breadcrumb" style="justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:6px;"><button class="crumb-btn" id="btnQaBackFolderT">← ${esc(t.folder)}</button><span>${formatBidiText(t.title)}</span></div>
          <div style="display:flex;gap:4px;"><button class="btn btn-outline btn-sm" id="btnEditTestMeta">✏️</button><button class="btn btn-danger btn-sm" id="btnDelTestFull">🗑️</button></div>
        </div>
        <div class="card" style="padding:10px 12px;">
          <div class="form-group" style="margin-bottom:0;"><label>المشروع / الدور / المنطقة (اختياري — يظهر في تقرير الواتساب)</label><input type="text" id="testLocInput" class="form-control" value="${esc(testDraftInputs.loc)}" placeholder="مثال: مشروع عتال 47 — حمام الدور الثاني"></div>
        </div>
        ${timerHtml}${bodyHtml}`;

      document.getElementById('btnQaBackFolderT').addEventListener('click', () => { openTestId = null; renderQA(); });
      document.getElementById('testLocInput').addEventListener('input', (e) => { testDraftInputs.loc = e.target.value; });
      if (document.getElementById('btnTestOpenKb')) document.getElementById('btnTestOpenKb').addEventListener('click', () => openKbDetail(t.linkedKbId));

      document.getElementById('btnEditTestMeta').addEventListener('click', () => {
        openModal('تعديل اسم الاختبار', `<div class="form-group"><label>اسم الاختبار</label><input type="text" id="fEditTestT" class="form-control" value="${esc(t.title)}"></div><button class="btn btn-primary" id="btnSaveTestMeta" style="width:100%;">حفظ التعديل</button>`);
        document.getElementById('btnSaveTestMeta').addEventListener('click', () => {
          const nt = document.getElementById('fEditTestT').value.trim(); if (!nt) return;
          t.title = nt; saveState(); closeAllModals(); renderQA(); showToast('تم التعديل ✅');
        });
      });
      document.getElementById('btnDelTestFull').addEventListener('click', () => {
        confirmAction(`هل أنت متأكد من حذف اختبار "${t.title}"؟`, () => {
          state.tests = state.tests.filter(x => x.id !== t.id);
          if (getTS().testId === t.id) { stopTimerLoop(); state.timerState.endTs = null; state.timerState.testId = null; syncGlobalTimerBar(); }
          openTestId = null; saveState(); closeAllModals(); renderQA(); showToast('تم حذف الاختبار');
        });
      });

      if (t.hasTimer) {
        ensureGlobalTimerLoop();
        root.querySelectorAll('[data-tpreset]').forEach(b => b.addEventListener('click', () => {
          stopTimerLoop(); ts.presetMin = Number(b.dataset.tpreset); ts.remainingMs = ts.presetMin * 60 * 1000; ts.endTs = null; saveState(); syncGlobalTimerBar(); renderQA();
        }));
        document.getElementById('btnTStart').addEventListener('click', () => {
          if (ts.endTs) return;
          if (ts.remainingMs <= 0) ts.remainingMs = ts.presetMin * 60 * 1000;
          ts.endTs = Date.now() + ts.remainingMs; saveState();
          document.getElementById('tStatus').textContent = 'جاري الاختبار...'; ensureGlobalTimerLoop();
        });
        document.getElementById('btnTPause').addEventListener('click', () => {
          if (!ts.endTs) return;
          ts.remainingMs = getTimerRemainingMs(); ts.endTs = null; stopTimerLoop(); saveState(); syncGlobalTimerBar();
          document.getElementById('tStatus').textContent = 'متوقف مؤقتاً';
        });
        document.getElementById('btnTReset').addEventListener('click', () => {
          stopTimerLoop(); ts.endTs = null; ts.remainingMs = ts.presetMin * 60 * 1000; saveState(); syncGlobalTimerBar();
          document.getElementById('tStatus').textContent = 'جاهز'; document.getElementById('tDisplay').textContent = formatMs(ts.remainingMs);
        });
        document.getElementById('btnTIcs').addEventListener('click', () => {
          const mins = Math.max(1, Math.ceil(getTimerRemainingMs() / 60000));
          const loc = (document.getElementById('testLocInput')?.value || '').trim();
          downloadIcsReminder(t.title, mins, loc ? `الموقع: ${loc}` : t.summary);
        });
      }

      if (t.mode === 'ppr') {
        const evalPpr = () => {
          testDraftInputs.pprWork = document.getElementById('pprWorkBar').value;
          testDraftInputs.pprEnd = document.getElementById('pprEndBar').value;
          const w = parseFloat(testDraftInputs.pprWork) || 0;
          const req = +(w * 1.5).toFixed(2);
          const endV = parseFloat(testDraftInputs.pprEnd);
          let resHtml = '';
          if (w > 0 && !isNaN(endV)) {
            const drop = +(req - endV).toFixed(2);
            const isRise = drop < 0;
            const ok = drop <= 0.2 && drop >= 0;
            const prelimOk = drop <= 0.6 && drop >= 0;
            const bg = isRise ? 'var(--accent-soft)' : (ok ? 'var(--success-soft)' : 'var(--danger-soft)');
            const fg = isRise ? 'var(--accent)' : (ok ? 'var(--success)' : 'var(--danger)');
            const msg = isRise
              ? formatBidiText(`ارتفاع ضغط (+${Math.abs(drop)} bar) — غالباً تمدد حراري من الشمس/الحرارة؛ تأكد من العداد`)
              : (ok ? formatBidiText('✅ ناجح للاختبار الرئيسي (≤ 0.2 bar)') : (prelimOk ? formatBidiText('⚠️ مقبول للتمهيدي (≤ 0.6 bar) فقط') : '❌ راسب — افحص اللحامات'));
            resHtml = `<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:${bg};color:${fg};font-weight:700;font-size:13px;">${isRise ? '⚠️ ' : `الهبوط: <span class="ltr">${drop} bar</span> — `}${msg}</div>`;
          }
          document.getElementById('pprEvalBox').innerHTML = w <= 0 ? 'أدخل ضغط التشغيل' : `
            <div style="display:flex;justify-content:space-between;font-size:13.5px;font-weight:800;"><span>ضغط الاختبار المطلوب (<bdi dir="ltr" class="bidi-ltr">1.5×</bdi>):</span><span class="ltr" style="color:var(--primary);">${req} bar</span></div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">${formatBidiText('التمهيدي: 30 د (تعويض عند 10 و20 د) ثم 30 د ≤ 0.6 bar | الرئيسي: 120 د ≤ 0.2 bar')}</div>${resHtml}`;
        };
        document.getElementById('pprWorkBar').addEventListener('input', evalPpr);
        document.getElementById('pprEndBar').addEventListener('input', evalPpr);
        evalPpr();
      }

      let quickTestStatus = null;
      if (t.mode === 'fire_hydro' || t.mode === 'chw_hydro') {
        const unit = t.mode === 'fire_hydro' ? 'psi' : 'bar';
        const evalHydro = () => {
          const s = parseFloat(document.getElementById('testStartP').value);
          const eRaw = document.getElementById('testEndP').value.trim();
          const eV = parseFloat(eRaw);
          const box = document.getElementById('testHydroVerdict');
          if (eRaw === '' || isNaN(s) || isNaN(eV)) { box.innerHTML = ''; return; }
          const drop = +(s - eV).toFixed(2);
          if (drop < 0) box.innerHTML = `<div class="warn-box" style="margin-top:8px;">${formatBidiText(`⚠️ ارتفاع ضغط (+${Math.abs(drop)} ${unit}) — يُرجح تمدد حراري، يُراجع العداد.`)}</div>`;
          else if (drop === 0) box.innerHTML = `<div class="layer-box" style="margin-top:8px;border-color:var(--success);color:var(--success);font-weight:800;font-size:13px;">${formatBidiText(`✅ ناجح — صفر هبوط / صفر تسريب (${eV} ${unit})`)}</div>`;
          else box.innerHTML = `<div class="warn-box" style="margin-top:8px;border-color:var(--danger);color:var(--danger);">${formatBidiText(`❌ راسب — هبوط مقاس ${drop} ${unit}، يلزم فحص الوصلات واللحامات وإعادة الاختبار.`)}</div>`;
        };
        document.getElementById('testStartP').addEventListener('input', evalHydro);
        document.getElementById('testEndP').addEventListener('input', evalHydro);
      } else if (t.mode === 'drain_flood' || t.mode === 'duct_smoke') {
        const bPass = document.getElementById('btnTestPass');
        const bFail = document.getElementById('btnTestFail');
        const syncBtns = () => {
          bPass.classList.toggle('active-pass', quickTestStatus === 'pass');
          bFail.classList.toggle('active-fail', quickTestStatus === 'fail');
        };
        bPass.addEventListener('click', () => { quickTestStatus = quickTestStatus === 'pass' ? null : 'pass'; syncBtns(); });
        bFail.addEventListener('click', () => { quickTestStatus = quickTestStatus === 'fail' ? null : 'fail'; syncBtns(); });
      }

      function buildTestReportText() {
        const loc = (document.getElementById('testLocInput')?.value || '').trim();
        const header = `*تقرير اختبار موقع — ${t.title}*\nالتاريخ: ${new Date().toISOString().slice(0,10)}` + (loc ? `\nالمشروع / المكان: ${loc}` : '');
        if (t.mode === 'ppr') {
          const w = parseFloat(document.getElementById('pprWorkBar').value) || 0;
          const req = +(w * 1.5).toFixed(2);
          const endRaw = document.getElementById('pprEndBar').value.trim();
          const endV = parseFloat(endRaw);
          let lines = `\nضغط التشغيل المسموح: ${w} bar\nضغط الاختبار المطلوب (1.5×): ${req} bar`;
          if (endRaw !== '' && !isNaN(endV)) {
            const drop = +(req - endV).toFixed(2);
            const verdict = drop < 0 ? `⚠️ ارتفاع ضغط (+${Math.abs(drop)} bar) — يرجح تمدد حراري، يراجع العداد` : (drop <= 0.2 ? '✅ ناجح — مطابق للاختبار الرئيسي (≤ 0.2 bar)' : (drop <= 0.6 ? '⚠️ مقبول للاختبار التمهيدي فقط (≤ 0.6 bar)' : '❌ راسب — يوجد هبوط زائد، يلزم فحص اللحامات'));
            lines += `\nالقراءة الفعلية بعد الاختبار: ${endV} bar\nقيمة الهبوط المقاسة: ${drop} bar\nالنتيجة: ${verdict}`;
          }
          return header + lines;
        }
        if (t.mode === 'fire_hydro' || t.mode === 'chw_hydro') {
          const unit = t.mode === 'fire_hydro' ? 'psi' : 'bar';
          const s = parseFloat(document.getElementById('testStartP').value);
          const eRaw = document.getElementById('testEndP').value.trim();
          const eV = parseFloat(eRaw);
          let lines = `\nضغط البداية: ${isNaN(s) ? '-' : s} ${unit}`;
          if (eRaw !== '' && !isNaN(eV) && !isNaN(s)) {
            const drop = +(s - eV).toFixed(2);
            const verdict = drop < 0 ? `⚠️ ارتفاع ضغط (+${Math.abs(drop)} ${unit}) — تمدد حراري` : (drop === 0 ? '✅ ناجح — صفر هبوط / صفر تسريب' : `❌ راسب — هبوط ${drop} ${unit}`);
            lines += `\nقراءة النهاية: ${eV} ${unit}\nالهبوط المقاس: ${drop} ${unit}\nالنتيجة: ${verdict}`;
          } else lines += `\n${t.summary}`;
          return header + lines;
        }
        if (t.mode === 'drain_flood' || t.mode === 'duct_smoke') {
          const note = (document.getElementById('testQuickNote')?.value || '').trim();
          const stLine = quickTestStatus === 'pass' ? '\nالنتيجة: ✅ ناجح — بدون تسريب' : (quickTestStatus === 'fail' ? '\nالنتيجة: ❌ يوجد ملاحظة / تسريب' : '');
          return header + `\n${t.summary}` + stLine + (note ? `\nملاحظة: ${note}` : '');
        }
        return header + `\n${t.summary}`;
      }

      document.getElementById('btnSaveTestProj').addEventListener('click', () => {
        const loc = (document.getElementById('testLocInput')?.value || '').trim();
        let txt = `${t.title}` + (loc ? ` (${loc})` : '');
        if (t.mode === 'ppr') {
          const w = parseFloat(document.getElementById('pprWorkBar').value) || 0;
          const req = +(w * 1.5).toFixed(2);
          const endRaw = document.getElementById('pprEndBar').value.trim();
          const endV = parseFloat(endRaw);
          if (endRaw !== '' && !isNaN(endV)) {
            const drop = +(req - endV).toFixed(2);
            const ok = drop < 0 ? 'تمدد حراري ⚠️' : (drop <= 0.2 ? 'ناجح ✅' : (drop <= 0.6 ? 'تمهيدي ⚠️' : 'راسب ❌'));
            txt += ` — تشغيل ${w} / مطلوب ${req} / قراءة ${endV} bar (هبوط ${drop} bar — ${ok})`;
          } else txt += ` — تشغيل ${w} / مطلوب ${req} bar`;
        } else if (t.mode === 'fire_hydro' || t.mode === 'chw_hydro') {
          const unit = t.mode === 'fire_hydro' ? 'psi' : 'bar';
          const s = parseFloat(document.getElementById('testStartP').value);
          const eRaw = document.getElementById('testEndP').value.trim();
          const eV = parseFloat(eRaw);
          if (eRaw !== '' && !isNaN(eV) && !isNaN(s)) {
            const drop = +(s - eV).toFixed(2);
            const ok = drop < 0 ? 'تمدد حراري ⚠️' : (drop === 0 ? 'ناجح ✅' : 'راسب ❌');
            txt += ` — بداية ${s} / نهاية ${eV} ${unit} (هبوط ${drop} ${unit} — ${ok})`;
          } else txt += ` — ${t.summary}`;
        } else if (t.mode === 'drain_flood' || t.mode === 'duct_smoke') {
          const note = (document.getElementById('testQuickNote')?.value || '').trim();
          const st = quickTestStatus === 'pass' ? 'ناجح ✅' : (quickTestStatus === 'fail' ? 'ملاحظة/تسريب ❌' : t.summary);
          txt += ` — ${st}` + (note ? ` (${note})` : '');
        } else txt += ` — ${t.summary}`;
        openPickProjectModal('حفظ نتيجة الاختبار في مشروع', 'test', txt);
      });
      document.getElementById('btnCopyTestWa').addEventListener('click', () => copyText(buildTestReportText(), 'تم نسخ تقرير الاختبار بالتفاصيل للواتساب 📋'));
      if (document.getElementById('btnPrintTestPdf')) {
        document.getElementById('btnPrintTestPdf').addEventListener('click', () => {
          const loc = (document.getElementById('testLocInput')?.value || '').trim();
          const timerInfo = t.hasTimer ? `${getTS().presetMin || 60} دقيقة (المتبقي: ${formatMs(getTimerRemainingMs())})` : '';
          printTestCertificatePdf(t, buildTestReportText(), loc, timerInfo);
        });
      }
      return;
    }

    if (qaFolder) {
      const fObj = QA_FOLDERS.find(x => x.id === qaFolder);
      const allChks = state.checklists.filter(c => c.folder === qaFolder);
      const allTsts = state.tests.filter(t => t.folder === qaFolder);

      root.innerHTML = `
        <div class="breadcrumb" style="justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:6px;"><button class="crumb-btn" id="btnQaRootBack">← الفولدرات</button><span>${fObj ? fObj.icon + ' ' + esc(fObj.name) : esc(qaFolder)}</span></div>
          <button class="btn btn-primary btn-sm" id="btnNewQaItem">${qaFolderSub === 'checklists' ? '+ قائمة جديدة' : '+ اختبار جديد'}</button>
        </div>
        <div class="search-box" style="margin-bottom:8px;"><span class="search-icon">🔍</span><input type="text" id="qaLocalSearch" value="${esc(qaLocalQuery)}" placeholder="ابحث داخل فولدر ${esc(fObj ? fObj.name : qaFolder)}..."></div>
        <div class="seg-control">
          <button class="seg-btn ${qaFolderSub === 'checklists' ? 'active' : ''}" data-qfsub="checklists">✅ قوائم الاستلام (${allChks.length})</button>
          <button class="seg-btn ${qaFolderSub === 'tests' ? 'active' : ''}" data-qfsub="tests">⏱️ اختبارات التسليم (${allTsts.length})</button>
        </div>
        <div id="qaCardsWrap"></div>`;

      function renderQaCardsOnly() {
        const q = qaLocalQuery.trim().toLowerCase();
        const box = document.getElementById('qaCardsWrap'); if (!box) return;
        if (qaFolderSub === 'checklists') {
          const chks = q ? allChks.filter(c => (c.title + ' ' + (c.enTag || '')).toLowerCase().includes(q)) : allChks;
          box.innerHTML = !chks.length ? '<div class="card empty-state">لا توجد قوائم مطابقة هنا. اضغط "+ قائمة جديدة".</div>'
            : chks.map(c => `<div class="item-card" data-openchk="${c.id}"><div class="item-meta"><span class="badge badge-success">✅ ${c.items.length} بند</span>${c.enTag ? `<span class="badge badge-muted en-inline">${esc(c.enTag)}</span>` : ''}</div><div class="item-title">${formatBidiText(c.title)}</div><div class="item-snippet">اضغط لفتح القائمة وتوثيق الاستلام</div></div>`).join('');
          box.querySelectorAll('[data-openchk]').forEach(el => el.addEventListener('click', () => openQaChecklist(el.dataset.openchk)));
        } else {
          const tsts = q ? allTsts.filter(t => (t.title + ' ' + (t.enTag || '') + ' ' + t.summary).toLowerCase().includes(q)) : allTsts;
          box.innerHTML = !tsts.length ? '<div class="card empty-state">لا توجد اختبارات مطابقة هنا. اضغط "+ اختبار جديد".</div>'
            : tsts.map(t => `<div class="item-card" data-opentest="${t.id}"><div class="item-meta">${t.hasTimer ? '<span class="badge badge-info">⏱️ مؤقت مدمج</span>' : ''}${t.enTag ? `<span class="badge badge-muted en-inline">${esc(t.enTag)}</span>` : ''}</div><div class="item-title">${formatBidiText(t.title)}</div><div class="item-snippet">${formatBidiText(t.summary)}</div></div>`).join('');
          box.querySelectorAll('[data-opentest]').forEach(el => el.addEventListener('click', () => openQaTest(el.dataset.opentest)));
        }
      }

      renderQaCardsOnly();
      document.getElementById('btnQaRootBack').addEventListener('click', () => { qaFolder = null; qaLocalQuery = ''; renderQA(); });
      document.getElementById('btnNewQaItem').addEventListener('click', () => qaFolderSub === 'checklists' ? openNewChecklistModal(qaFolder) : openNewTestModal(qaFolder));
      const qaS = document.getElementById('qaLocalSearch');
      qaS.addEventListener('input', () => { qaLocalQuery = qaS.value; renderQaCardsOnly(); });
      root.querySelectorAll('[data-qfsub]').forEach(b => b.addEventListener('click', () => {
        qaFolderSub = b.dataset.qfsub;
        document.getElementById('btnNewQaItem').textContent = qaFolderSub === 'checklists' ? '+ قائمة جديدة' : '+ اختبار جديد';
        root.querySelectorAll('[data-qfsub]').forEach(x => x.classList.toggle('active', x.dataset.qfsub === qaFolderSub));
        renderQaCardsOnly();
      }));
      return;
    }

    root.innerHTML = `
      <div class="section-head" style="margin-top:0;"><span>قوائم الاستلام والمراجعة واختبارات التسليم</span></div>
      <div class="folder-grid">
        ${QA_FOLDERS.map(f => {
          const cCount = state.checklists.filter(c => c.folder === f.id).length;
          const tCount = state.tests.filter(t => t.folder === f.id).length;
          return `<button class="folder-card" data-qaf="${f.id}">
            <div class="folder-top"><div class="folder-ico" style="background:${f.bg};color:${f.color};">${f.icon}</div><span class="badge badge-muted">${cCount} قائمة · ${tCount} اختبار</span></div>
            <div><div class="folder-name">${esc(f.name)}</div><div class="folder-sub en-inline">${esc(f.en)}</div></div>
          </button>`;
        }).join('')}
      </div>`;
    root.querySelectorAll('[data-qaf]').forEach(b => b.addEventListener('click', () => { qaFolder = b.dataset.qaf; qaFolderSub = 'checklists'; renderQA(); }));
  }

  function openNewChecklistModal(folderName) {
    openModal(`إنشاء قائمة فحص جديدة (${folderName})`, `
      <div class="form-group"><label>عنوان القائمة *</label><input type="text" id="fNewChkTitle" class="form-control" placeholder="مثال: استلام وحدات FCU"></div>
      <div class="form-group"><label>البنود (سطر لكل بند)</label><textarea id="fNewChkItems" class="form-control" placeholder="التأكد من مطابقة الموديل والقدرة\nمراجعة العزل وصرف الكوندنسيت"></textarea></div>
      <button class="btn btn-primary" id="btnCreateChk" style="width:100%;">إنشاء القائمة</button>
    `);
    document.getElementById('btnCreateChk').addEventListener('click', () => {
      const title = document.getElementById('fNewChkTitle').value.trim(); if (!title) return showToast('اكتب عنوان القائمة');
      const items = document.getElementById('fNewChkItems').value.split('\n').map(l => l.trim()).filter(Boolean).map((txt, i) => ({ id: 'ci-' + Date.now() + '-' + i, text: txt, status: null, note: '' }));
      state.checklists.push({ id: 'chk-' + Date.now(), title, enTag: '', folder: folderName, linkedKbId: null, items });
      saveState(); closeAllModals(); renderQA(); showToast('تم إنشاء القائمة ✅');
    });
  }

  function openNewTestModal(folderName) {
    openModal(`إنشاء اختبار تسليم جديد (${folderName})`, `
      <div class="form-group"><label>اسم الاختبار *</label><input type="text" id="fNewTTitle" class="form-control" placeholder="مثال: اختبار غسيل مواسير Chilled Water"></div>
      <div class="form-group"><label>ملخص قصير</label><input type="text" id="fNewTSum" class="form-control" placeholder="مثال: غسيل كيميائي وفحص نقاء المياه قبل التشغيل"></div>
      <div class="form-group"><label>معايير القبول وخطوات الاختبار</label><textarea id="fNewTCrit" class="form-control" placeholder="1. فحص الفلاتر\n2. قياس الـ TDS..."></textarea></div>
      <div class="grid-2">
        <div class="form-group"><label>هل يحتاج مؤقت مدمج؟</label><select id="fNewTHasT" class="form-control"><option value="1">نعم — أضف مؤقت</option><option value="0">لا</option></select></div>
        <div class="form-group"><label>مدة المؤقت (دقيقة)</label><input type="number" id="fNewTMin" class="form-control ltr" value="30" min="1"></div>
      </div>
      <button class="btn btn-primary" id="btnCreateTest" style="width:100%;">إنشاء الاختبار</button>
    `);
    document.getElementById('btnCreateTest').addEventListener('click', () => {
      const title = document.getElementById('fNewTTitle').value.trim(); if (!title) return showToast('اكتب اسم الاختبار');
      const hasTimer = document.getElementById('fNewTHasT').value === '1';
      const mins = Math.max(1, parseInt(document.getElementById('fNewTMin').value, 10) || 30);
      state.tests.push({
        id: 'test-' + Date.now(), title, enTag: 'Custom Test', folder: folderName,
        hasTimer, timerPresets: hasTimer ? [{ label: `${mins} دقيقة`, min: mins }, { label: '60 دقيقة', min: 60 }] : [],
        linkedKbId: null, mode: 'custom',
        summary: document.getElementById('fNewTSum').value.trim() || 'اختبار ميداني مخصص',
        criteria: document.getElementById('fNewTCrit').value.trim()
      });
      saveState(); closeAllModals(); renderQA(); showToast('تم إنشاء الاختبار ✅');
    });
  }

  /* ==================== MY PROJECTS ==================== */
  let openProjectId = null;

  function renderProjects() {
    const listWrap = document.getElementById('projectsList');
    const detWrap = document.getElementById('projectDetail');
    if (openProjectId) {
      const p = state.projects.find(x => x.id === openProjectId);
      if (!p) { openProjectId = null; renderProjects(); return; }
      listWrap.style.display = 'none'; detWrap.style.display = 'block';
      const renderRow = (arrName, item, idx) => `<li><div style="flex:1;"><div>${formatBidiText(item.text)}</div><div style="font-size:11px;color:var(--text-muted);margin-top:2px;" class="ltr">${esc(item.date)}</div></div><div style="display:flex;gap:4px;flex-shrink:0;">${arrName === 'notes' ? `<button class="chk-state" data-pedit="${idx}" title="تعديل">✏️</button>` : ''}<button class="chk-state" data-pcopy="${arrName}|${idx}" title="نسخ">📋</button><button class="chk-state" data-pdel="${arrName}|${idx}" title="حذف">🗑️</button></div></li>`;

      detWrap.innerHTML = `
        <button class="btn btn-outline btn-sm" id="btnBackProj" style="margin-bottom:10px;">← كل المشاريع</button>
        <div class="card"><div class="card-title"><span>📁 ${formatBidiText(p.name)}</span><div style="display:flex;gap:6px;"><button class="btn btn-outline btn-sm" id="btnEditProjName" title="تعديل اسم المشروع">✏️</button><button class="btn btn-primary btn-sm" id="btnPrintProjPdf">🖨️ PDF</button><button class="btn btn-danger btn-sm" id="btnDelProj">حذف</button></div></div><div style="font-size:12px;color:var(--text-muted);">تاريخ الإنشاء: <span class="ltr">${esc(p.createdAt)}</span></div></div>
        <div class="card"><div class="card-title"><span>📐 نتائج الحاسبات المحفوظة (${p.savedCalcs.length})</span></div>${p.savedCalcs.length ? `<ul class="kv-list">${p.savedCalcs.map((c, i) => renderRow('savedCalcs', c, i)).join('')}</ul>` : '<div style="font-size:12.5px;color:var(--text-muted);">احفظ أي نتيجة من الحاسبات لتظهر هنا.</div>'}</div>
        <div class="card"><div class="card-title"><span>✅ جلسات الفحص والاختبارات (${p.savedTests.length})</span></div>${p.savedTests.length ? `<ul class="kv-list">${p.savedTests.map((t, i) => renderRow('savedTests', t, i)).join('')}</ul>` : '<div style="font-size:12.5px;color:var(--text-muted);">احفظ أي جلسة استلام أو اختبار لتظهر هنا.</div>'}</div>
        <div class="card"><div class="card-title"><span>📝 قرارات استشاري وملاحظات المشروع (${p.notes.length})</span></div><div style="display:flex;gap:6px;margin-bottom:10px;"><input type="text" id="newProjNote" class="form-control" placeholder="سجّل قرار استشاري أو ملاحظة خاصة بالمشروع..."><button class="btn btn-primary btn-sm" id="btnAddProjNote">إضافة</button></div>${p.notes.length ? `<ul class="kv-list">${p.notes.map((n, i) => renderRow('notes', n, i)).join('')}</ul>` : ''}</div>`;

      document.getElementById('btnBackProj').addEventListener('click', () => { openProjectId = null; renderProjects(); });
      document.getElementById('btnPrintProjPdf').addEventListener('click', () => printProjectReportPdf(p));
      document.getElementById('btnEditProjName').addEventListener('click', () => {
        openModal('تعديل اسم المشروع', `<div class="form-group"><label>اسم المشروع *</label><input type="text" id="fEditProjName" class="form-control" value="${esc(p.name)}"></div><button class="btn btn-primary" id="btnSaveProjName" style="width:100%;">حفظ الاسم</button>`);
        document.getElementById('btnSaveProjName').addEventListener('click', () => {
          const nm = document.getElementById('fEditProjName').value.trim(); if (!nm) return showToast('اكتب اسم المشروع');
          p.name = nm; saveState(); closeAllModals(); renderProjects(); showToast('تم تعديل اسم المشروع ✅');
        });
      });
      detWrap.querySelectorAll('[data-pedit]').forEach(b => b.addEventListener('click', () => {
        const idx = Number(b.dataset.pedit);
        const curNote = p.notes[idx]; if (!curNote) return;
        openModal('تعديل ملاحظة المشروع', `<div class="form-group"><label>نص الملاحظة</label><textarea id="fEditProjNote" class="form-control" rows="4">${esc(curNote.text)}</textarea></div><button class="btn btn-primary" id="btnSaveProjNoteEdit" style="width:100%;">حفظ التعديل</button>`);
        document.getElementById('btnSaveProjNoteEdit').addEventListener('click', () => {
          const txt = document.getElementById('fEditProjNote').value.trim(); if (!txt) return showToast('اكتب نص الملاحظة');
          curNote.text = txt; curNote.date = new Date().toISOString().slice(0,10);
          saveState(); closeAllModals(); renderProjects(); showToast('تم تعديل الملاحظة ✅');
        });
      }));
      document.getElementById('btnDelProj').addEventListener('click', () => {
        confirmAction(`هل أنت متأكد من حذف مشروع "${p.name}" بكل ما بداخله؟`, () => {
          state.projects = state.projects.filter(x => x.id !== p.id);
          openProjectId = null; saveState(); closeAllModals(); renderProjects(); showToast('تم حذف المشروع');
        });
      });
      const addProjNoteFn = () => {
        const val = document.getElementById('newProjNote').value.trim(); if (!val) return;
        p.notes.unshift({ id: 'pn-' + Date.now(), date: new Date().toISOString().slice(0,10), text: val });
        saveState(); renderProjects(); showToast('تمت إضافة الملاحظة ✅');
      };
      document.getElementById('btnAddProjNote').addEventListener('click', addProjNoteFn);
      document.getElementById('newProjNote').addEventListener('keydown', (e) => { if (e.key === 'Enter') addProjNoteFn(); });
      detWrap.querySelectorAll('[data-pcopy]').forEach(b => b.addEventListener('click', () => {
        const [arr, idx] = b.dataset.pcopy.split('|'); copyText(p[arr][Number(idx)].text, 'تم النسخ 📋');
      }));
      detWrap.querySelectorAll('[data-pdel]').forEach(b => b.addEventListener('click', () => {
        const [arr, idx] = b.dataset.pdel.split('|');
        confirmAction('حذف هذا العنصر من المشروع؟', () => { p[arr].splice(Number(idx), 1); saveState(); closeAllModals(); renderProjects(); showToast('تم الحذف'); });
      }));
      return;
    }

    detWrap.style.display = 'none'; listWrap.style.display = 'block';
    if (!state.projects.length) { listWrap.innerHTML = `<div class="card empty-state">لا توجد مشاريع بعد. اضغط "+ مشروع جديد".</div>`; return; }
    listWrap.innerHTML = state.projects.map(p => `<div class="item-card" data-openproj="${p.id}"><div class="item-title">📁 ${formatBidiText(p.name)}</div><div class="item-meta" style="margin-top:6px;margin-bottom:0;"><span class="badge badge-primary">${p.savedCalcs.length} حاسبة</span><span class="badge badge-success">${p.savedTests.length} فحص/اختبار</span><span class="badge badge-muted">${p.notes.length} ملاحظة</span></div></div>`).join('');
    listWrap.querySelectorAll('[data-openproj]').forEach(el => el.addEventListener('click', () => { openProjectId = el.dataset.openproj; renderProjects(); }));
  }

  document.getElementById('btnNewProject').addEventListener('click', () => {
    openModal('إنشاء مشروع جديد', `<div class="form-group"><label>اسم المشروع *</label><input type="text" id="fProjName" class="form-control" placeholder="مثال: مشروع عتال 47 / تسيباس"></div><button class="btn btn-primary" id="btnCreateProj" style="width:100%;">إنشاء الفولدر</button>`);
    document.getElementById('btnCreateProj').addEventListener('click', () => {
      const name = document.getElementById('fProjName').value.trim(); if (!name) return showToast('اكتب اسم المشروع');
      state.projects.unshift({ id: 'proj-' + Date.now(), name, createdAt: new Date().toISOString().slice(0,10), savedCalcs: [], savedTests: [], notes: [] });
      saveState(); closeAllModals(); renderProjects(); showToast('تم إنشاء المشروع ✅');
    });
  });

  function openPickProjectModal(title, targetType, text) {
    if (!state.projects.length) state.projects.push({ id: 'proj-' + Date.now(), name: 'مشروع افتراضي', createdAt: new Date().toISOString().slice(0,10), savedCalcs: [], savedTests: [], notes: [] });
    let lastProjId = '';
    try { lastProjId = localStorage.getItem('mep_last_proj_id_v1') || ''; } catch (e) {}
    const defaultProjId = state.projects.some(p => p.id === lastProjId) ? lastProjId : state.projects[0].id;
    const optsHtml = state.projects.map(p => `<option value="${p.id}"${p.id === defaultProjId ? ' selected' : ''}>${esc(p.name)}</option>`).join('') + '<option value="__NEW__">➕ إنشاء مشروع جديد...</option>';

    openModal(title, `
      <div class="layer-box" style="font-size:13px;margin-bottom:12px;">${formatBidiText(text)}</div>
      <div class="form-group">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <label style="margin:0;">اختر المشروع</label>
          <button type="button" class="btn btn-outline btn-sm" id="btnToggleInlineNewProj" style="padding:4px 10px;font-size:12px;">+ مشروع جديد</button>
        </div>
        <select id="pickProjSel" class="form-control">${optsHtml}</select>
      </div>
      <div id="newProjInlineWrap" class="form-group" style="display:none;background:var(--primary-soft);padding:10px;border-radius:10px;border:1px solid rgba(15,118,110,0.25);">
        <label style="color:var(--primary);font-weight:800;">اسم المشروع الجديد *</label>
        <input type="text" id="pickNewProjName" class="form-control" placeholder="مثال: مول العاصمة / تسيباس التجمع">
      </div>
      <button class="btn btn-primary" id="btnConfirmSaveProj" style="width:100%;">💾 حفظ الآن</button>
    `);

    const selEl = document.getElementById('pickProjSel');
    const wrapEl = document.getElementById('newProjInlineWrap');
    const nameEl = document.getElementById('pickNewProjName');
    const btnToggle = document.getElementById('btnToggleInlineNewProj');
    const btnSave = document.getElementById('btnConfirmSaveProj');
    let creatingNew = false;

    const setCreatingNew = (flag) => {
      creatingNew = flag;
      wrapEl.style.display = flag ? 'block' : 'none';
      btnToggle.textContent = flag ? '✕ إلغاء الجديد' : '+ مشروع جديد';
      btnSave.textContent = flag ? '💾 إنشاء وحفظ الآن' : '💾 حفظ الآن';
      if (flag) {
        if (selEl.value !== '__NEW__') selEl.value = '__NEW__';
        setTimeout(() => nameEl.focus(), 30);
      } else if (selEl.value === '__NEW__') {
        selEl.value = defaultProjId;
      }
    };

    btnToggle.addEventListener('click', () => setCreatingNew(!creatingNew));
    selEl.addEventListener('change', () => {
      if (selEl.value === '__NEW__') setCreatingNew(true);
      else setCreatingNew(false);
    });

    btnSave.addEventListener('click', () => {
      let proj;
      if (creatingNew || selEl.value === '__NEW__') {
        const newName = nameEl.value.trim();
        if (!newName) { showToast('اكتب اسم المشروع الجديد أولاً'); nameEl.focus(); return; }
        proj = { id: 'proj-' + Date.now(), name: newName, createdAt: new Date().toISOString().slice(0,10), savedCalcs: [], savedTests: [], notes: [] };
        state.projects.unshift(proj);
      } else {
        proj = state.projects.find(p => p.id === selEl.value) || state.projects[0];
      }
      const entry = { id: 'sv-' + Date.now(), date: new Date().toISOString().slice(0,10), text };
      if (targetType === 'calc') proj.savedCalcs.unshift(entry);
      else proj.savedTests.unshift(entry);
      try { localStorage.setItem('mep_last_proj_id_v1', proj.id); } catch (e) {}
      saveState();
      if (typeof renderProjects === 'function') renderProjects();
      closeAllModals();
      showToast(creatingNew ? `تم إنشاء "${proj.name}" وحفظ النتيجة ✅` : `تم الحفظ في "${proj.name}" ✅`);
    });
  }

  /* ==================== SETTINGS & BACKUP ==================== */
  document.getElementById('btnSettings').addEventListener('click', () => {
    const sizeKB = getApproxSizeKB();
    const lastB = state.lastBackupAt ? new Date(state.lastBackupAt).toLocaleDateString('ar-EG') : 'لم يتم أخذ نسخة احتياطية بعد';
    const persistBadge = storagePersistedStatus === true
      ? '<span class="storage-pill ok">🛡️ محمي ضد المسح التلقائي</span>'
      : '<span class="storage-pill warn">⚠️ تخزين متصفح عادي (يُنصح بـ Backup أسبوعي)</span>';
    openModal('⚙️ الإعدادات والنسخ الاحتياطي', `
      <div class="layer-box">
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;"><span>المساحة المستخدمة حالياً:</span><strong class="ltr">${sizeKB} KB</strong></div>
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;"><span>آخر نسخة احتياطية (Backup):</span><strong>${esc(lastB)}</strong></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;"><span>حالة التخزين المحلي:</span>${persistBadge}</div>
      </div>
      <div class="btn-row" style="margin-top:14px;">
        <button class="btn btn-primary" id="btnShareJson" style="flex:1;">📤 حفظ ومشاركة (Drive / WhatsApp)</button>
        <button class="btn btn-outline" id="btnExportJson">⬇️ تنزيل JSON</button>
      </div>
      <div class="form-group" style="margin-top:14px;">
        <label>⬆️ استيراد نسخة احتياطية سابقة (JSON)</label>
        <select id="importModeSel" class="form-control" style="margin-bottom:8px;">
          <option value="merge" selected>🔀 دمج ذكي (Smart Merge — يجمع الجديد بدون مسح الحالي)</option>
          <option value="replace">♻️ استبدال كامل (Replace — يمسح الحالي ويسترجع الملف)</option>
        </select>
        <input type="file" id="inputImportJson" accept=".json" class="form-control">
      </div>
      <div style="border-top:1px solid var(--border);margin-top:14px;padding-top:12px;"><button class="btn btn-danger btn-sm" id="btnResetFactory">إعادة ضبط البيانات الافتراضية</button></div>
    `);

    document.getElementById('btnShareJson').addEventListener('click', async () => {
      const r = await exportAndShareBackup(true);
      if (r !== 'cancelled') closeAllModals();
    });
    document.getElementById('btnExportJson').addEventListener('click', async () => {
      await exportAndShareBackup(false);
      closeAllModals();
    });

    document.getElementById('inputImportJson').addEventListener('change', (e) => {
      const file = e.target.files[0]; if (!file) return;
      const mode = document.getElementById('importModeSel').value;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (!parsed.knowledgeCards || !parsed.projects) throw new Error('Invalid');
          if (mode === 'merge') {
            const { mergedState, stats } = computeSmartMerge(state, parsed);
            const summary = `ملخص الدمج الذكي: إضافة ${stats.addedProj} مشروع جديد، دمج ${stats.mergedProjEntries} سجل جوه المشاريع، إضافة ${stats.addedExp} خبرة (${stats.updatedExp} تحديث)، إضافة ${stats.addedKb} بطاقة معرفة (${stats.updatedKb} تحديث)، و${stats.addedMto} مقطع صاج بدون مسح بياناتك الحالية. متابعة؟`;
            confirmAction(summary, () => {
              state = mergedState;
              saveState({ silentChange: true }); applyTheme(); applyPrivacy(); ensureGlobalTimerLoop();
              renderHome(); renderLibrary(); renderQA(); renderProjects(); MEP.renderDwMto && MEP.renderDwMto();
              closeAllModals(); showToast('تم الدمج الذكي لبياناتك بنجاح ✅');
            });
          } else {
            confirmAction('الاستبدال الكامل سيمسح بياناتك الحالية ويستبدلها بملف النسخة الاحتياطية. هل تريد المتابعة؟', () => {
              state = migrateState(parsed);
              saveState({ silentChange: true }); applyTheme(); applyPrivacy(); ensureGlobalTimerLoop();
              renderHome(); renderLibrary(); renderQA(); renderProjects(); MEP.renderDwMto && MEP.renderDwMto();
              closeAllModals(); showToast('تم استعادة بياناتك بالكامل ✅');
            });
          }
        } catch (err) { showToast('ملف النسخة الاحتياطية غير صالح ❌'); }
      };
      reader.readAsText(file);
    });

    document.getElementById('btnResetFactory').addEventListener('click', () => {
      confirmAction('هل أنت متأكد من مسح كل التعديلات والعودة للبيانات الافتراضية؟ يُنصح بأخذ Backup أولاً.', () => {
        state = JSON.parse(JSON.stringify(SEED_STATE));
        activeKbFolder = null; qaFolder = null; openChkId = null; openTestId = null; openProjectId = null;
        saveState({ silentChange: true }); applyTheme(); applyPrivacy(); ensureGlobalTimerLoop();
        renderHome(); renderLibrary(); renderQA(); renderProjects(); MEP.renderDwMto && MEP.renderDwMto();
        closeAllModals(); showToast('تمت استعادة البيانات الافتراضية');
      });
    });
  });


  /* ==================== EXPOSE CORE CONTRACT ON window.MEP ==================== */
  MEP.getState = () => state;
  MEP.saveState = saveState;
  MEP.esc = esc;
  MEP.formatBidiText = formatBidiText;
  MEP.renderSpecValueHtml = renderSpecValueHtml;
  MEP.formatBidiHtml = formatBidiHtml;
  MEP.showToast = showToast;
  MEP.copyText = copyText;
  MEP.openModal = openModal;
  MEP.openPickProjectModal = openPickProjectModal;
  MEP.openKbDetail = openKbDetail;
  MEP.openLightboxHtml = openLightboxHtml;
  MEP.buildDuctMtoXlsxBytes = buildDuctMtoXlsxBytes;
  MEP.buildHangersMtoXlsxBytes = buildHangersMtoXlsxBytes;
  MEP.shareOrDownloadFile = shareOrDownloadFile;
  MEP.parseChatExperienceBlock = parseChatExperienceBlock;
  MEP.getDuctSupportSvg = getDuctSupportSvg;
  MEP.getRoundDuctSvg = getRoundDuctSvg;

  MEP.bootstrapCore = async function() {
    try { history.replaceState({ mepRoot: true }, ''); history.pushState({ mepGuard: true }, ''); } catch (e) {}
    await loadState();
    await requestPersistentStorage();
    applyTheme(); applyPrivacy(); updateBackupIndicator();
    ensureGlobalTimerLoop();
    renderHome(); renderLibrary(); renderQA();
    if (typeof MEP.initCalcs === 'function') MEP.initCalcs();
    renderProjects();
  };
})(window.MEP);
