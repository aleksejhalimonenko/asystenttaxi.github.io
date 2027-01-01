// ==========================================================================
// AURIS — SCRIPT.JS  (iOS 18 design rewrite, logic preserved)
// ==========================================================================

// ── DOM ────────────────────────────────────────────────
const DOM = {
  appContent:  document.getElementById('appContent'),
  pageContent: document.getElementById('pageContent'),
  skelScreen:  document.getElementById('skelScreen'),
  errorCard:   document.getElementById('errorCard'),
  errorMsg:    document.getElementById('errorMsg'),
  headerTitle: document.getElementById('headerTitle'),
  headerSub:   document.getElementById('headerSub'),
  tabs:        document.querySelectorAll('.tab'),
};

// ── CONSTANTS ──────────────────────────────────────────
const TITLE_MAP = {
  home:       'Главная',
  fuel:       'Топливо',
  service:    'Сервис',
  addfuel:    'Добавить запись',
  addservice: 'Добавить сервис',
  settings:   'Настройки',
  tco:        'Расходы',
};

const GAS_BASE_URL = 'https://script.google.com/macros/s/AKfycbwrKqSXxg0nNnTF0tvqWFRYyPiJ9yQyORsnsPz35iYpwMmNI8BSkHnF20iHePZbQIDf/exec';


// ── UTILS ──────────────────────────────────────────────
function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function parseCustomDate(ds) {
  if (!ds) return new Date(NaN);
  const p = ds.trim().split('.');
  if (p.length !== 3) return new Date(NaN);
  return new Date(parseInt(p[2]), parseInt(p[1]) - 1, parseInt(p[0]));
}

function formatDate(ds) {
  if (!ds) return '—';
  const m = { '01':'ЯНВ','02':'ФЕВ','03':'МАР','04':'АПР','05':'МАЯ','06':'ИЮН',
               '07':'ИЮЛ','08':'АВГ','09':'СЕН','10':'ОКТ','11':'НОЯ','12':'ДЕК' };
  try {
    const [d, mo, y] = ds.split('.');
    return `${d} ${m[mo] || mo} ${y}`;
  } catch { return ds; }
}

function getWeekStart(date, weeksBack = 0) {
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1) - weeksBack * 7;
  const ws = new Date(date); ws.setDate(diff); ws.setHours(0,0,0,0);
  return ws;
}

function isDateInRange(ds, s, e) {
  if (!ds) return false;
  try {
    const [d, m, y] = ds.split('.');
    const dt = new Date(+y, +m-1, +d); dt.setHours(23,59,59,999);
    return dt >= s && dt <= e;
  } catch { return false; }
}



// SVG chevron helper
function fillsWord(n) {
  var a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return 'заправок';
  if (b > 1 && b < 5) return 'заправки';
  if (b === 1) return 'заправка';
  return 'заправок';
}
// Единый парсинг чисел: запятые, пробелы, строки вида «327 284 км.»
function _num(v){ if(v===null||v===undefined||v==='') return NaN;
  var t=String(v).replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
  var m=t.match(/-?\d+(\.\d+)?/); return m?parseFloat(m[0]):NaN; }
function _fetchT(url,opts,ms){ ms=ms||20000;
  if(typeof AbortController==='undefined') return fetch(url,opts);
  var c=new AbortController(); var t=setTimeout(function(){c.abort();},ms);
  var o=Object.assign({},opts||{},{signal:c.signal});
  return fetch(url,o).finally(function(){clearTimeout(t);}); }
function _invalidate(pages){ pages.forEach(function(pg){ try{localStorage.removeItem('cache_v2_'+pg);}catch(e){} });
  if(pages.indexOf('fuel')>=0) window._fuelAllData=null; }
function _pctLbl(v,total){ if(!(v>0)||!(total>0)) return '0%';
  var pc=v/total*100; return pc<0.5?'<1%':Math.round(pc)+'%'; }
const CHV = `<svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="1 1 7 7 1 13"/></svg>`;


function _emptyState(text, hint) {
  return '<div class="empty-state"><div class="empty-state-title">' + text + '</div>' +
    (hint ? '<div class="empty-state-hint">' + hint + '</div>' : '') + '</div>';
}

// ── UI STATE ───────────────────────────────────────────
function showSkeleton() {
  var pg = getQueryParam('page') || 'home';
  var seg = '<div class="skel skel-seg"></div>';
  var hero = '<div class="skel skel-hero"></div>';
  var trio = '<div class="skel-trio"><div class="skel skel-mini"></div><div class="skel skel-mini"></div><div class="skel skel-mini"></div></div>';
  var card = '<div class="skel skel-card"></div>';
  var rows = '<div class="skel-group"><div class="skel skel-row"></div><div class="skel skel-row"></div><div class="skel skel-row"></div></div>';
  var shapes = {
    fuel: seg + hero + trio + card + rows,
    service: seg + rows + hero + trio + card,
    tco: seg + hero + trio + card + rows,
    settings: rows + rows,
    home: hero + trio + rows
  };
  DOM.skelScreen.innerHTML = shapes[pg] || shapes.home;
  DOM.skelScreen.classList.remove('hidden');
  DOM.pageContent.style.opacity = '0';
  DOM.errorCard.style.display = 'none';
}

function hideSkeleton() {
  DOM.skelScreen.classList.add('hidden');
  DOM.pageContent.style.opacity = '1';
}

function showError(msg) {
  DOM.skelScreen.classList.add('hidden');
  DOM.errorCard.style.display = 'flex';
  DOM.errorMsg.textContent = msg;
}

// ── ACTION SHEET "Добавить" ───────────────────────────
function showAddSheet(e) {
  if (e) e.preventDefault();
  document.getElementById('addSheetOverlay').classList.add('visible');
  document.getElementById('addSheet').classList.add('visible');
}
function hideAddSheet() {
  document.getElementById('addSheetOverlay').classList.remove('visible');
  document.getElementById('addSheet').classList.remove('visible');
}
// Закрытие по Escape (десктоп)
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') hideAddSheet();
});

function setActiveTab(page) {
  const p = page || 'home';
  DOM.tabs.forEach(t => t.classList.remove('active'));
  // Для форм добавления подсвечиваем родительский раздел
  const tabPage = p === 'addfuel' ? 'fuel' : p === 'addservice' ? 'service' : p;
  const active = document.querySelector(`.tab[data-page="${tabPage}"]`);
  if (active) active.classList.add('active');

  DOM.headerTitle.textContent = TITLE_MAP[p] || p;
  document.body.classList.toggle('form-page', p === 'addfuel' || p === 'addservice');
}

// ── LOAD DATA ──────────────────────────────────────────
// TTL для каждой страницы (в миллисекундах)
const CACHE_TTL = {
  home:     30 * 60 * 1000,   // 30 мин
  fuel:     60 * 60 * 1000,   // 1 час
  service:  120 * 60 * 1000,  // 2 часа
  tco:      60 * 60 * 1000,   // 1 час
  settings: 24 * 60 * 60 * 1000, // 24 часа
  addfuel:    0,                 // не кэшируем форму
  addservice: 0,                 // не кэшируем форму
};

// Читает кэш и проверяет TTL. Возвращает {data, stale} или null.
function readCache(page) {
  try {
    const raw = localStorage.getItem(`cache_v2_${page}`);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    // Старый формат (без обёртки) — считаем протухшим
    if (!entry._cachedAt) return { data: entry, stale: true };
    const ttl = CACHE_TTL[page] ?? 60 * 60 * 1000;
    const age = Date.now() - entry._cachedAt;
    return { data: entry._data, stale: age > ttl };
  } catch(e) { return null; }
}

// Сохраняет данные в кэш с меткой времени.
function writeCache(page, data) {
  if ((CACHE_TTL[page] ?? 1) === 0) return; // addfuel не кэшируем
  localStorage.setItem(`cache_v2_${page}`, JSON.stringify({
    _cachedAt: Date.now(),
    _data: data,
  }));
}

async function loadData() {
  const page = getQueryParam('page') || 'home';
  setActiveTab(page);


  // Статические формы не требуют данных от GAS — рендерим сразу
  if ((CACHE_TTL[page] ?? 1) === 0) {
    hideSkeleton();
    const homeCache = readCache('home');
    renderByPage(page, homeCache ? homeCache.data : {});
    return;
  }

  const cached = readCache(page);

  if (cached) {
    // Есть кэш — показываем мгновенно
    hideSkeleton();
    renderByPage(page, cached.data);

    if (!cached.stale) return; // свежий — больше ничего не делаем

    // Кэш протух — тихо обновляем в фоне
    try {
      const res = await _fetchT(`${GAS_BASE_URL}?page=${page}`);
      if (!res.ok) return; // ошибка сети — оставляем кэш
      const fresh = await res.json();
      const freshStr = JSON.stringify(fresh);
      // Обновляем только если данные реально изменились
      if (freshStr !== JSON.stringify(cached.data)) {
        writeCache(page, fresh);
        renderByPage(page, fresh);
        _showRefreshToast();
        // Если обновилось топливо — обновляем данные на главной
        if (page === 'fuel' && document.getElementById('homeLastFuelVal')) {
          _populateHomeFromFuelCache();
        }
      } else {
        writeCache(page, fresh); // обновляем _cachedAt даже если данные те же
      }
    } catch(e) { /* тихо игнорируем — кэш остаётся */ }

  } else {
    // Нет кэша — грузим с показом скелетона
    showSkeleton();
    try {
      const res = await _fetchT(`${GAS_BASE_URL}?page=${page}`);
      if (!res.ok) throw new Error(`Ошибка ${res.status}`);
      const data = await res.json();
      writeCache(page, data);
      hideSkeleton();
      renderByPage(page, data);
    } catch(err) {
      showError('Не удалось загрузить данные. Проверьте интернет и нажмите «Повторить».');
    }
  }
}

// Тост "данные обновлены" — появляется на 2 сек в нижней части экрана
function _showRefreshToast() {
  var t = document.getElementById('refresh-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'refresh-toast';
    t.className = 'refresh-toast';
    document.getElementById('app').appendChild(t);
  }
  t.textContent = '↻ Данные обновлены';
  t.classList.add('visible');
  clearTimeout(t._timer);
  t._timer = setTimeout(function(){ t.classList.remove('visible'); }, 2000);
}

function renderByPage(page, data) {
  DOM.errorCard.style.display = 'none';
  const map = {
    home:       renderHome,
    fuel:       renderFuel,
    addfuel:    renderAddFuel,
    addservice: renderAddService,
    service:    renderService,
    settings:   renderSettings,
  tco: renderTCO,   // <-- новая страница
  };
  DOM.pageContent.innerHTML = '';
  if ((page==='fuel'||page==='service') && !Array.isArray(data)) {
    DOM.pageContent.innerHTML = '<div class="error-card" style="display:flex">' +
      '<p class="error-title">Ошибка загрузки</p>' +
      '<p class="error-sub">Сервер вернул неожиданные данные.</p>' +
      '<button class="ios-btn-primary" onclick="localStorage.removeItem(\'cache_v2_' + page + '\');loadData()">Повторить</button></div>';
    return;
  }
  (map[page] || renderPlaceholder)(data);
}

// ── HOME ───────────────────────────────────────────────
// ── HOME LAYOUT ───────────────────────────────────────
const HOME_LAYOUT_DEFAULTS = {
  reminders: [
    {id:'oil',   label:'Масло',        enabled:true},
    {id:'diag',  label:'Диагностика',  enabled:true},
    {id:'insur', label:'Страховка',    enabled:true},
    {id:'gbo',   label:'ГБО',          enabled:true},
    {id:'kpp',   label:'КПП',          enabled:true},
  ],
  minicards: [
    {id:'to',        label:'До ТО',             enabled:true},
    {id:'fuel_week', label:'Топливо / нед.',     enabled:true},
    {id:'total',     label:'Всего расходов',     enabled:true},
    {id:'last_fuel', label:'Последняя заправка', enabled:true},
  ],
  sections: [
    {id:'spark', label:'Тренд расхода газа', enabled:true},
    {id:'quick', label:'Быстрый доступ',     enabled:true},
  ]
};
function getHomeLayout() {
  try {
    const s = localStorage.getItem('home_layout');
    if (!s) return JSON.parse(JSON.stringify(HOME_LAYOUT_DEFAULTS));
    const p = JSON.parse(s);
    ['reminders','minicards','sections'].forEach(function(g){
      if (!p[g]) p[g] = JSON.parse(JSON.stringify(HOME_LAYOUT_DEFAULTS[g]));
    });
    return p;
  } catch(e) { return JSON.parse(JSON.stringify(HOME_LAYOUT_DEFAULTS)); }
}
function saveHomeLayout(l) { localStorage.setItem('home_layout', JSON.stringify(l)); }

// ── TCO LAYOUT ─────────────────────────────────────────────────────────────────
var TCO_LAYOUT_DEFAULTS = [
  {id:'cards',     label:'Итого и цифры',        enabled:true},
  {id:'chart',     label:'Расходы по месяцам',   enabled:true},
  {id:'dist',      label:'Куда уходят деньги',   enabled:true},
  {id:'cushion',   label:'Финансовая подушка',   enabled:true},
];
function getTcoLayout() {
  try {
    var s = localStorage.getItem('tco_layout');
    if (!s) return JSON.parse(JSON.stringify(TCO_LAYOUT_DEFAULTS));
    var saved = JSON.parse(s).filter(function(x){
      return TCO_LAYOUT_DEFAULTS.some(function(def){ return def.id === x.id; });
    });
    TCO_LAYOUT_DEFAULTS.forEach(function(def) {
      if (!saved.find(function(x){ return x.id === def.id; })) saved.push(JSON.parse(JSON.stringify(def)));
    });
    return saved;
  } catch(e) { return JSON.parse(JSON.stringify(TCO_LAYOUT_DEFAULTS)); }
}
function saveTcoLayout(l) { localStorage.setItem('tco_layout', JSON.stringify(l)); }

function renderHome(data) {
  if (!data || typeof data !== 'object') return;
  // Шапка главной: только «Главная» и шестерёнка, без дублей названия и пробега
  if (DOM.headerSub) DOM.headerSub.style.display = 'none';

  const urgency = function(km) {
    if (!km) return 'accent';
    const s = String(km).toLowerCase();
    if (s.includes('просроч') || s.includes('overdue')) return 'red';
    const v = parseInt(km);
    if (isNaN(v) || v <= 0) return 'red';
    if (v < 1000) return 'red';
    if (v < 3000) return 'orange';
    return 'green';
  };

  // Нормализует значение из БД: если "Просрочено" — возвращает {val:'!', unit:'', overdue:true}
  const normalizeRem = function(raw) {
    if (!raw) return {val:'—', unit:' км', overdue:false};
    const s = String(raw).toLowerCase();
    if (s.includes('просроч') || s.includes('overdue') || parseInt(raw) < 0) {
      return {val:'!', unit:'', overdue:true};
    }
    return {val:String(raw), unit:' км', overdue:false};
  };
  const normalizeRemDays = function(raw) {
    if (!raw) return {val:'—', unit:' дней', overdue:false};
    const s = String(raw).toLowerCase();
    if (s.includes('просроч') || s.includes('overdue') || parseInt(raw) < 0) {
      return {val:'!', unit:'', overdue:true};
    }
    return {val:String(raw), unit:' дн.', overdue:false};
  };

  // Шаг 2 GAS: числовые двойники, старые поля — запасной вариант
  const pickNum = function(num, old) { return (num !== null && num !== undefined) ? num : old; };
  const oilKm  = pickNum(data.nextOilChangeKm, data.nextOilChange);
  const diagKm = pickNum(data.nextDiagnosticKm, data.nextDiagnostic);
  const insur  = pickNum(data.insuranceDaysLeft, data.insuranceEnds);
  const gboKm  = pickNum(data.gasServiceDueKm, data.gasServiceDue);
  const kppKm  = pickNum(data.nextGearboxOilChangeKm, data.nextGearboxOilChange);

  const layout = getHomeLayout();

  // ── Reminder data map ──────────────────────────────
  const _oil  = normalizeRem(oilKm);
  const _diag = normalizeRem(diagKm);
  const _insur = normalizeRemDays(insur);
  const _gbo  = normalizeRem(gboKm);
  const _kpp  = normalizeRem(kppKm);

  const REM = {
    oil:   {val: _oil.val,  unit: _oil.unit,  overdue: _oil.overdue,  name:'Масло двигателя', iconBg:'var(--orange-bg)', iconClr:'var(--orange)',       cls: _oil.overdue  ? 'red' : urgency(oilKm),
      svg:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.7l5.7 5.7a8 8 0 1 1-11.4 0z"/></svg>'},
    diag:  {val: _diag.val, unit: _diag.unit, overdue: _diag.overdue, name:'Диагностика', iconBg:'var(--red-bg)', iconClr:'var(--red)', cls: _diag.overdue ? 'red' : urgency(diagKm),
      svg:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>'},
    insur: {val: _insur.val,unit: _insur.unit,overdue: _insur.overdue,name:'Страховка', iconBg:'var(--green-bg)', iconClr:'var(--green)',   cls: _insur.overdue ? 'red' : (insur && parseInt(insur)<30?'red':insur && parseInt(insur)<60?'orange':'green'),
      svg:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'},
    gbo:   {val: _gbo.val,  unit: _gbo.unit,  overdue: _gbo.overdue,  name:'Обслуживание газа', iconBg:'var(--accent-bg)', iconClr:'var(--accent)',         cls: _gbo.overdue  ? 'red' : urgency(gboKm),
      svg:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 11h1a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0v-7l-3-3"/><path d="M4 20v-14a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14"/><path d="M3 20l12 0"/><path d="M18 7v1a1 1 0 0 0 1 1h1"/><path d="M4 11l10 0"/></svg>'},
    kpp:   {val: _kpp.val,  unit: _kpp.unit,  overdue: _kpp.overdue,  name:'Масло КПП', iconBg:'var(--red-bg)', iconClr:'var(--red)',         cls: _kpp.overdue  ? 'red' : urgency(kppKm),
      svg:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg>'},
  };

  // ── Mini-card map ──────────────────────────────────
  const MINI = {
    to:        '<div class="mini"><div class="mini-lbl"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg> До ТО</div><div class="mini-val">'+(_diag.overdue ? 'Просрочено' : (diagKm !== null && diagKm !== undefined && diagKm !== '' ? Number(diagKm).toLocaleString('ru') : '—'))+(_diag.overdue ? '' : '<span class="u"> км</span>')+'</div><div class="mini-sub">следующая диагностика</div></div>',
    fuel_week: '<div class="mini"><div class="mini-lbl"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--orange)" stroke-width="2.5" stroke-linecap="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg> Топливо / нед.</div><div class="mini-val">'+(data.weeklyFuelCost||'—')+'<span class="u"> zł</span></div><div class="mini-sub">'+(data.weeklyFuelPeriod||'текущая неделя')+'</div></div>',
    total:     '<div class="mini"><div class="mini-lbl"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--green)" stroke-width="2.5" stroke-linecap="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6"/></svg> Всего расходов</div><div class="mini-val">'+(data.totalCostNum!==null&&data.totalCostNum!==undefined?Number(data.totalCostNum).toFixed(2).replace('.',','):(data.totalCost!==undefined?String(data.totalCost).replace(/\s*zł\s*$/i,''):'—'))+'<span class="u"> zł</span></div><div class="mini-sub">за всё время</div></div>',
    last_fuel: '<div class="mini" onclick="location.href=\'?page=fuel\'" style="cursor:pointer"><div class="mini-lbl"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--orange)" stroke-width="2.5" stroke-linecap="round"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/></svg> Последняя заправка</div><div class="mini-val" id="homeLastFuelVal">—</div><div class="mini-sub" id="homeLastFuelSub">загрузка…</div></div>',
  };

  // ── Build sections ─────────────────────────────────
  const activeRem  = layout.reminders.filter(function(r){return r.enabled;});
  const activeMini = layout.minicards.filter(function(m){return m.enabled;});
  const secMap     = {};
  layout.sections.forEach(function(s){secMap[s.id]=s.enabled;});

  let remHTML = '';
  if (activeRem.length) {
    function makeRing(pct, color, overdue) {
      var r = 22, cx = 28, cy = 28;
      var circ = 2 * Math.PI * r;
      var filled = overdue ? circ * 0.04 : circ * (pct / 100);
      var gap = circ - filled;
      return '<svg width="56" height="56" viewBox="0 0 56 56">' +
        '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="rgba(0,0,0,0.07)" stroke-width="4"/>' +
        '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="'+color+'" stroke-width="4"' +
          ' stroke-linecap="round"' +
          ' stroke-dasharray="'+filled.toFixed(1)+' '+gap.toFixed(1)+'"' +
          ' transform="rotate(-90 '+cx+' '+cy+')">' +
          (overdue ? '<animate attributeName="opacity" values="1;0.2;1" dur="1.4s" repeatCount="indefinite"/>' : '') +
        '</circle>' +
      '</svg>';
    }

    var remOrder = ['oil','gbo','insur','kpp','diag'];
    var orderedRem = activeRem.slice().sort(function(a,b){
      var ia = remOrder.indexOf(a.id), ib = remOrder.indexOf(b.id);
      return (ia<0?99:ia) - (ib<0?99:ib);
    });
    remHTML = '<div class="slbl">Сроки обслуживания</div><div class="group">';
    orderedRem.forEach(function(r) {
      var d = REM[r.id]; if (!d) return;
      var clr = d.cls === 'red' ? 'var(--red)' : d.cls === 'orange' ? 'var(--orange)' : 'var(--green)';
      var iconBg = d.overdue ? 'var(--red-bg)' : d.iconBg;
      var iconClr = d.overdue ? 'var(--red)' : d.iconClr;
      var numVal = parseInt(String(d.val).replace(/\s/g,''), 10);
      var valText = isNaN(numVal) ? d.val : numVal.toLocaleString('ru');
      var valHTML = d.overdue
        ? '<span style="color:var(--red);font-weight:700">Просрочено</span>'
        : '<b style="color:'+clr+'">' + valText + d.unit + '</b>';
      remHTML +=
        '<div class="row">' +
          '<div class="rem-row-icon" style="background:'+iconBg+';color:'+iconClr+'">' + d.svg + '</div>' +
          '<div class="row-body"><div class="row-title">' + d.name + '</div></div>' +
          '<div class="row-right">' + valHTML + '</div>' +
        '</div>';
    });
    remHTML += '</div>';
  }

  let miniHTML = '';
  if (activeMini.length) {
    miniHTML = '<div class="mini-grid">';
    activeMini.forEach(function(m){ miniHTML += (MINI[m.id]||''); });
    miniHTML += '</div>';
  }

  const sparkHTML = secMap['spark'] !== false ? `
    <div class="slbl">Расход газа</div>
    <div class="group" style="padding:16px">
      <div style="display:flex;align-items:baseline;justify-content:space-between">
        <span style="font-size:13px;color:#6e6e76">по месяцам</span>
        <span style="font-size:13px;color:#6e6e76" id="homeSparkAvg"></span>
      </div>
      <div id="homeSparkSel" style="margin-top:10px;font-size:15px"></div>
      <div id="homeSparkBars"></div>
      <div id="homeSparkEmpty" style="display:none;text-align:center;padding:20px 0;font-size:13px;color:var(--text2)">Нет данных о расходе</div>
    </div>` : '';

  const quickHTML = secMap['quick'] !== false ? `
    <div class="slbl">Последнее</div>
    <div class="group">
      <div class="row" onclick="location.href='?page=fuel'" style="cursor:pointer;gap:12px">
        <div class="row-icon" style="background:transparent;color:var(--orange)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 22V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14"/><path d="M17 12h1a2 2 0 0 1 2 2v1a2 2 0 0 0 4 0V9l-3-3"/><path d="M3 22h18"/><path d="M7 14h4"/></svg></div>
        <div class="row-body" style="min-width:0"><div class="row-title" id="homeLastFuelTitle" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">загрузка…</div><div class="row-sub" id="homeLastFuelSub2" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div></div>
        <div class="home-last-right"><b id="homeLastFuelAmount">—</b><span id="homeLastFuelCons"></span></div>
      </div>
      <div class="row" id="homeLastServiceRow" onclick="location.href='?page=service'" style="cursor:pointer;gap:12px">
        <div class="row-icon" id="homeLastServiceIcon" style="background:transparent;color:var(--accent)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></div>
        <div class="row-body" style="min-width:0"><div class="row-title" id="homeLastServiceTitle" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">загрузка…</div><div class="row-sub" id="homeLastServiceSub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div></div>
        <div class="home-last-right"><b id="homeLastServiceAmount">—</b></div>
      </div>
    </div>` : '';

  const heroKm = data.endKm ? Number(data.endKm).toLocaleString('ru') : '—';
  const heroDist = data.distance ? `${Number(data.distance).toLocaleString('ru')} км` : '—';

  var _cs = {};
  try { _cs = JSON.parse(localStorage.getItem('car_settings') || '{}'); } catch(e) {}
  var _oilInterval = parseFloat(_cs.oilInterval) || 10000;
  var _oilRemain = parseFloat(String(oilKm == null ? '' : oilKm).replace(/\s/g,'').replace(',','.'));
  var _oilOverdue = _oil.overdue || (!isNaN(_oilRemain) && _oilRemain <= 0);
  var _endKmNum = parseFloat(data.endKm);
  var _oilNext = NaN, _oilLast = parseFloat(_cs.oilLast);
  if (!isNaN(_endKmNum) && !isNaN(_oilRemain)) _oilNext = _endKmNum + _oilRemain;
  else if (!isNaN(_oilLast)) _oilNext = _oilLast + _oilInterval;
  if (isNaN(_oilLast) && !isNaN(_oilNext)) _oilLast = _oilNext - _oilInterval;
  var _oilPct = 0;
  if (!isNaN(_endKmNum) && !isNaN(_oilLast) && _oilInterval > 0) {
    _oilPct = Math.max(0, Math.min(100, (_endKmNum - _oilLast) / _oilInterval * 100));
  }
  if (_oilOverdue) _oilPct = 100;
  var _oilClr = _oilOverdue ? 'var(--red)' : 'var(--orange)';
  var _oilLbl = _oilOverdue ? 'масло просрочено'
    : (!isNaN(_oilRemain) ? 'масло через ' + Math.round(_oilRemain).toLocaleString('ru') + ' км' : '');
  var _oilCaps = (!isNaN(_oilLast) && !isNaN(_oilNext))
    ? '<div class="hero-oil-caps"><span>прошлая замена ' + Math.round(_oilLast).toLocaleString('ru') + '</span><span>следующая ' + Math.round(_oilNext).toLocaleString('ru') + '</span></div>'
    : '';
  const heroHTML =
    '<div class="hero">' +
      '<div class="hero-top"><span class="hero-lbl">ПРОБЕГ</span>' +
      (_oilLbl ? '<span class="hero-oil-lbl" style="color:' + _oilClr + '">' + _oilLbl + '</span>' : '') + '</div>' +
      '<div class="hero-val">' + heroKm + '<span class="hero-unit"> км</span></div>' +
      '<div class="hero-sub" id="heroMonthDelta">' + heroDist + ' владения</div>' +
      '<div class="hero-oil-track"><div class="hero-oil-fill" style="width:' + _oilPct.toFixed(1) + '%;background:' + _oilClr + '"></div></div>' +
      _oilCaps +
    '</div>';

  const weekHTML =
    '<div class="week-card" id="weekCard" onclick="location.href=\'?page=fuel\'">' +
      '<div class="week-top"><span class="week-lbl" id="weekLbl">НЕДЕЛЯ</span><span class="week-tag" id="weekTag"></span></div>' +
      '<div class="week-grid">' +
        '<div class="week-col"><div class="week-val" id="weekKmVal">—<span class="week-u"> км</span></div><div class="week-sub" id="weekKmSub">загрузка…</div></div>' +
        '<div class="week-div"></div>' +
        '<div class="week-col"><div class="week-val" id="weekFuelVal">—<span class="week-u"> zł</span></div><div class="week-sub" id="weekFuelSub">загрузка…</div></div>' +
      '</div>' +
    '</div>';

  const widgetsHTML =
    '<div class="hw-grid">' +

      '<div class="hw" id="hw-km-week" onclick="location.href=\'?page=fuel\'">' +
        '<div class="hw-top">' +
          '<div class="hw-icon accent"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>' +
          '<div class="hw-lbl">Расход газа</div>' +
        '</div>' +
        '<div class="hw-val accent" id="hwKmWeekVal">—<span class="hw-u"> л/100</span></div>' +
        '<div class="hw-sub" id="hwKmWeekSub">загрузка…</div>' +
      '</div>' +

      '<div class="hw" id="hw-fuel-month" onclick="location.href=\'?page=fuel\'">' +
        '<div class="hw-top">' +
          '<div class="hw-icon orange"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 22V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14"/><path d="M17 12h1a2 2 0 0 1 2 2v1a2 2 0 0 0 4 0V9l-3-3"/><path d="M3 22h18"/><path d="M7 14h4"/><path d="M7 10h4"/></svg></div>' +
          '<div class="hw-lbl" id="hwFuelMonthLbl">Топливо · месяц</div>' +
        '</div>' +
        '<div class="hw-val orange" id="hwFuelMonthVal">—<span class="hw-u"> zł</span></div>' +
        '<div class="hw-sub" id="hwFuelMonthSub">загрузка…</div>' +
      '</div>' +

      '<div class="hw" id="hw-range" onclick="location.href=\'?page=fuel\'">' +
        '<div class="hw-top">' +
          '<div class="hw-icon green"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 11l19-9-9 19-2-8-8-2z"/></svg></div>' +
          '<div class="hw-lbl">Запас хода</div>' +
        '</div>' +
        '<div class="hw-val green" id="hwRangeVal">—<span class="hw-u"> км</span></div>' +
        '<div class="hw-sub" id="hwRangeSub">загрузка…</div>' +
      '</div>' +

      '<div class="hw" id="hw-km-cost" onclick="location.href=\'?page=fuel\'">' +
        '<div class="hw-top">' +
          '<div class="hw-icon orange hw-icon-cost"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6"/></svg></div>' +
          '<div class="hw-lbl">Стоимость 1 км</div>' +
        '</div>' +
        '<div class="hw-val orange" id="hwKmCostVal">—<span class="hw-u"> zł</span></div>' +
        '<div class="hw-sub" id="hwKmCostSub">загрузка…</div>' +
      '</div>' +

    '</div>';

  DOM.pageContent.innerHTML =
    '<div class="anim">' +
    heroHTML +
    weekHTML +
    widgetsHTML +
    remHTML + sparkHTML + quickHTML +
    '</div>';

  _populateHomeFromFuelCache();

  // Если кэша топлива нет — грузим в фоне и сразу заполняем блоки
  var _fc = readCache('fuel');
  if (!_fc || _fc.stale) _loadFuelForHome();
  var _sc = readCache('service');
  if (!_sc || _sc.stale) _loadServiceForHome();

}

// Фоновая загрузка топлива для главной страницы
async function _loadFuelForHome() {
  try {
    const res = await _fetchT(GAS_BASE_URL + '?page=fuel');
    if (!res.ok) return;
    const data = await res.json();
    if (!Array.isArray(data) || !data.length) return;
    writeCache('fuel', data);
    // Заполняем блоки если ещё на главной
    if ((getQueryParam('page')||'home') === 'home') {
      _populateHomeFromFuelCache();
    }
  } catch(e) { /* тихо */ }
}

async function _loadServiceForHome() {
  try {
    const res = await _fetchT(GAS_BASE_URL + '?page=service');
    if (!res.ok) return;
    const data = await res.json();
    if (!Array.isArray(data)) return;
    writeCache('service', data);
    if ((getQueryParam('page')||'home') === 'home') _populateHomeFromFuelCache();
  } catch(e) {}
}
// ── HOME HELPERS ──────────────────────────────────────────────
function n(val) {
  if (val === null || val === undefined || val === '') return NaN;
  return parseFloat(String(val).replace(',', '.'));
}

function _populateHomeFromFuelCache() {
  try {
    const cached = readCache('fuel');
    if (!cached) return;
    const fuelData = cached.data;
    if (!Array.isArray(fuelData) || !fuelData.length) return;

    const sorted = [...fuelData].sort((a,b) => parseCustomDate(b.date) - parseCustomDate(a.date));

    // ── 0. Последняя заправка ────────────────────────────────────────────
    var lfTitle = document.getElementById('homeLastFuelTitle');
    var lfSub = document.getElementById('homeLastFuelSub2');
    if (lfTitle && sorted[0]) {
      var lf = sorted[0];
      var lfType = (lf.fuelType||'').toLowerCase().includes('газ') ? 'газ' : 'бензин';
      lfTitle.textContent = 'Заправка ' + lfType;
      var lfDate = String(lf.date||'').split('.').slice(0,2).join('.');
      if (lfSub) lfSub.textContent = [lfDate, lf.fuelAmount ? String(lf.fuelAmount).replace('.',',') + ' л' : '', lf.distance ? Math.round(parseFloat(lf.distance)).toLocaleString('ru') + ' км' : ''].filter(Boolean).join(' · ');
      var lfAmt = document.getElementById('homeLastFuelAmount');
      if (lfAmt) lfAmt.textContent = lf.totalCost ? String(lf.totalCost).replace('.',',') + ' zł' : '—';
      var lfCons = document.getElementById('homeLastFuelCons');
      if (lfCons) lfCons.textContent = lf.fuelConsumption ? String(lf.fuelConsumption).replace('.',',') + ' л/100' : '';
    }

    // ── 1. Hero: прирост пробега за последний месяц ──────────────────────
    const now = new Date();
    const monthAgo = new Date(); monthAgo.setMonth(monthAgo.getMonth() - 1);
    const withKm = fuelData.filter(e => parseFloat(e.mileage) > 0)
      .sort((a,b) => parseCustomDate(a.date) - parseCustomDate(b.date));
    if (withKm.length >= 2) {
      const recent = withKm.filter(e => parseCustomDate(e.date) >= monthAgo);
      if (recent.length >= 1) {
        const before = withKm.filter(e => parseCustomDate(e.date) < monthAgo);
        const fromKm  = before.length ? parseFloat(before[before.length-1].mileage) : parseFloat(withKm[0].mileage);
        const toKm    = parseFloat(recent[recent.length-1].mileage);
        const delta   = Math.round(toKm - fromKm);
        if (delta > 0) {
          const sub = document.getElementById('heroMonthDelta');
          if (sub) {
            var prevTxt = sub.textContent || '';
            var own = prevTxt.indexOf('владения')>=0 ? prevTxt.split('·').pop().trim() : '';
            sub.textContent = '+' + delta.toLocaleString('ru') + ' км/мес' + (own ? ' · ' + own : '');
          }
        }
      }
    }

    // ── 2. Карточка «Неделя»: км по одометру + деньги с разбивкой ────────
    const week = _calcWeek(fuelData);
    const weekKmVal = document.getElementById('weekKmVal');
    if (weekKmVal && week) {
      document.getElementById('weekLbl').textContent = 'НЕДЕЛЯ · ' + week.rangeLbl;
      document.getElementById('weekTag').textContent = week.current ? 'текущая' : 'прошлая';
      weekKmVal.innerHTML = week.km.toLocaleString('ru') + '<span class="week-u"> км</span>';
      document.getElementById('weekKmSub').innerHTML =
        'проехал за неделю<br>' + week.fromKm.toLocaleString('ru') + ' → ' + week.toKm.toLocaleString('ru');
      document.getElementById('weekFuelVal').innerHTML =
        _fmtZl(week.cost) + '<span class="week-u"> zł</span>';
      document.getElementById('weekFuelSub').innerHTML =
        'топливо: газ ' + _fmtZl(week.gas) + ' zł<br>бензин ' + _fmtZl(week.petrol) + ' zł';
    } else if (weekKmVal) {
      weekKmVal.innerHTML = '—<span class="week-u"> км</span>';
      document.getElementById('weekKmSub').textContent = 'нет данных';
      document.getElementById('weekFuelSub').textContent = 'нет данных';
    }

    // ── 3. Виджет: Топливо за месяц ──────────────────────────────────────
    const monthFuel = _calcMonthlyFuelCost(fuelData);
    const hwMonthVal = document.getElementById('hwFuelMonthVal');
    if (hwMonthVal && monthFuel) {
      document.getElementById('hwFuelMonthLbl').textContent = 'Топливо · ' + monthFuel.monthLbl;
      hwMonthVal.innerHTML = _fmtZl(monthFuel.cost) + '<span class="hw-u"> zł</span>';
      document.getElementById('hwFuelMonthSub').textContent =
        'газ ' + _fmtZl(monthFuel.gas) + ' · бензин ' + _fmtZl(monthFuel.petrol);
    } else if (hwMonthVal) {
      hwMonthVal.innerHTML = '—<span class="hw-u"> zł</span>';
      document.getElementById('hwFuelMonthSub').textContent = 'нет данных';
    }

    // ── 4. Виджет: Запас хода ────────────────────────────────────────────
    const TANK = 34;
    const gasData = fuelData.filter(e => (e.fuelType||'').toLowerCase().includes('газ') && parseFloat(e.fuelConsumption) > 0)
      .sort((a,b) => parseCustomDate(a.date) - parseCustomDate(b.date));
    const hwRangeVal = document.getElementById('hwRangeVal');
    const hwRangeSub = document.getElementById('hwRangeSub');
    if (hwRangeVal && gasData.length >= 1) {
      const last5 = gasData.slice(-5);
      const avgCons = last5.reduce((s,e) => s + parseFloat(e.fuelConsumption), 0) / last5.length;
      const rangeKm = Math.round((TANK / avgCons) * 100);
      hwRangeVal.innerHTML = rangeKm.toLocaleString('ru') + '<span class="hw-u"> км</span>';
      if (hwRangeSub) hwRangeSub.textContent = `полный бак ${TANK} л`;
    } else if (hwRangeVal) {
      hwRangeVal.innerHTML = '—<span class="hw-u"> км</span>';
      if (hwRangeSub) hwRangeSub.textContent = 'нет данных газа';
    }

    // Расход газа в первой мини-карточке (среднее последних 5 газовых)
    const hwKmVal = document.getElementById('hwKmWeekVal');
    const hwKmSub = document.getElementById('hwKmWeekSub');
    if (hwKmVal && gasData.length >= 1) {
      var last5c = gasData.slice(-5);
      var avgConsHome = last5c.reduce((s,e) => s + parseFloat(e.fuelConsumption), 0) / last5c.length;
      hwKmVal.innerHTML = avgConsHome.toFixed(2).replace('.', ',') + '<span class="hw-u"> л/100</span>';
      if (hwKmSub) hwKmSub.textContent = 'последние 5 заправок';
    }

    // ── 5. Виджет: Стоимость 1 км ────────────────────────────────────────
    const last = sorted[0];
    const hwCostVal = document.getElementById('hwKmCostVal');
    const hwCostSub = document.getElementById('hwKmCostSub');
    if (hwCostVal && last) {
      const isGas = (last.fuelType||'').toLowerCase().includes('газ');
      // Найти последние 5 заправок того же типа
      const sameType = sorted.filter(e => {
        const t = (e.fuelType||'').toLowerCase();
        return isGas ? t.includes('газ') : (!t.includes('газ') && parseFloat(e.fuelConsumption) >= 4.0);
      }).slice(0, 5);
      if (sameType.length >= 1) {
        const avgPrice = sameType.reduce((s,e) => s + (parseFloat(e.pricePerLiter)||0), 0) / sameType.filter(e => parseFloat(e.pricePerLiter) > 0).length;
        const avgCons2 = sameType.reduce((s,e) => s + (parseFloat(e.fuelConsumption)||0), 0) / sameType.filter(e => parseFloat(e.fuelConsumption) > 0).length;
        if (avgPrice > 0 && avgCons2 > 0) {
          const costPer1km = (avgCons2 / 100 * avgPrice).toFixed(3).replace('.', ',');
          hwCostVal.innerHTML = costPer1km + '<span class="hw-u"> zł</span>';
          const hwCostCard = document.getElementById('hw-km-cost');
          if (hwCostCard) {
            const iconWrap = hwCostCard.querySelector('.hw-icon-cost');
            if (iconWrap) {
              iconWrap.className = 'hw-icon hw-icon-cost ' + (isGas ? 'orange' : 'red');
            }
            const val = hwCostCard.querySelector('.hw-val');
            if (val) val.className = 'hw-val ' + (isGas ? 'orange' : 'red');
          }
          if (hwCostSub) hwCostSub.textContent = isGas ? 'режим ГБО' : 'чистый бензин';
        }
      }
    }

    _drawHomeSparkline(fuelData, window._homeSparkMode || 'gas');

    // ── 6. Последнее обслуживание ────────────────────────────────────────
    const svcCache = readCache('service');
    if (svcCache && Array.isArray(svcCache.data) && svcCache.data.length) {
      const lastSvc = [...svcCache.data].sort((a,b) => parseCustomDate(b.date) - parseCustomDate(a.date))[0];
      if (lastSvc) {
        var svcTitle = document.getElementById('homeLastServiceTitle');
        var svcSub = document.getElementById('homeLastServiceSub');
        var svcAmt = document.getElementById('homeLastServiceAmount');
        const kmNum = parseFloat(String(lastSvc.mileage||'').replace(/\s/g,''));
        const km = isNaN(kmNum) ? '' : Math.round(kmNum).toLocaleString('ru') + ' км';
        const svcDate = String(lastSvc.date||'').split('.').slice(0,2).join('.');
        if (svcTitle) svcTitle.textContent = lastSvc.description || lastSvc.type || 'Обслуживание';
        if (svcSub) svcSub.textContent = [svcDate, km].filter(Boolean).join(' · ');
        if (svcAmt) svcAmt.textContent = lastSvc.total ? String(lastSvc.total).replace('.',',') + ' zł' : '—';
      }
    }
  } catch(err) { console.warn('home cache:', err); }
}

// Формат денег: 1 220,59
function _fmtZl(v) {
  return Number(v || 0).toLocaleString('ru', {minimumFractionDigits: 2, maximumFractionDigits: 2});
}

// Неделя (текущая, если пустая — прошлая): км по одометру, не суммой distance.
// Бензиновая заправка с большим distance неделю не ломает.
function _calcWeek(fuelData) {
  const months = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
  const sorted = [...fuelData]
    .filter(e => parseFloat(e.mileage) > 0 && !isNaN(parseCustomDate(e.date)))
    .sort((a,b) => parseCustomDate(a.date) - parseCustomDate(b.date) || parseFloat(a.mileage) - parseFloat(b.mileage));
  for (let back = 0; back <= 1; back++) {
    const ws = getWeekStart(new Date(), back);
    const we = new Date(ws); we.setDate(ws.getDate()+6); we.setHours(23,59,59,999);
    const fills = sorted.filter(e => isDateInRange(e.date, ws, we));
    if (!fills.length) continue;
    const before = sorted.filter(e => parseCustomDate(e.date) < ws);
    const toKm = Math.round(parseFloat(fills[fills.length-1].mileage));
    const fromKm = before.length
      ? Math.round(parseFloat(before[before.length-1].mileage))
      : Math.round(parseFloat(fills[0].mileage) - (parseFloat(fills[0].distance) || 0));
    let gas = 0, petrol = 0;
    fills.forEach(e => {
      if ((e.fuelType||'').toLowerCase().includes('газ')) gas += parseFloat(e.totalCost) || 0;
      else petrol += parseFloat(e.totalCost) || 0;
    });
    return {
      current: back === 0,
      rangeLbl: (ws.getDate() + ' ' + months[ws.getMonth()] + ' — ' + we.getDate() + ' ' + months[we.getMonth()]).toUpperCase(),
      km: Math.max(0, toKm - fromKm), fromKm, toKm,
      cost: gas + petrol, gas, petrol
    };
  }
  return null;
}

// Топливо за месяц: текущий, если заправок ещё нет — прошлый с честной подписью
function _calcMonthlyFuelCost(fuelData) {
  const months = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
  const now = new Date();
  for (let back = 0; back <= 1; back++) {
    const m = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const fills = fuelData.filter(e => {
      const d = parseCustomDate(e.date);
      return !isNaN(d) && d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth();
    });
    if (!fills.length) continue;
    let gas = 0, petrol = 0;
    fills.forEach(e => {
      if ((e.fuelType||'').toLowerCase().includes('газ')) gas += parseFloat(e.totalCost) || 0;
      else petrol += parseFloat(e.totalCost) || 0;
    });
    return { monthLbl: months[m.getMonth()], cost: gas + petrol, gas, petrol };
  }
  return null;
}

function _drawHomeSparkline(fuelData, mode) {
  mode = mode || 'gas';
  var barsEl = document.getElementById('homeSparkBars');
  var emptyEl = document.getElementById('homeSparkEmpty');
  var avgEl = document.getElementById('homeSparkAvg');
  if (!barsEl) return;
  var filtered = fuelData.filter(function(e) {
    var t = (e.fuelType||'').toLowerCase();
    return mode === 'petrol'
      ? ((t.includes('бензин') || t.includes('petrol')) && n(e.fuelConsumption) >= 4.0)
      : (t.includes('газ') && n(e.fuelConsumption) > 0);
  });
  if (!filtered.length) {
    barsEl.innerHTML = '';
    if (emptyEl) emptyEl.style.display = 'block';
    if (avgEl) avgEl.textContent = '';
    return;
  }
  if (emptyEl) emptyEl.style.display = 'none';
  var byMonth = {};
  filtered.forEach(function(e) {
    var d = parseCustomDate(e.date);
    if (isNaN(d)) return;
    var key = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
    if (!byMonth[key]) byMonth[key] = {sum:0, cnt:0, date:d};
    byMonth[key].sum += n(e.fuelConsumption);
    byMonth[key].cnt++;
  });
  var keys = Object.keys(byMonth).sort().slice(-6);
  // Километры, литры и сумма месяца — по всем заправкам этого типа, не только с расходом
  var totals = {};
  fuelData.forEach(function(e) {
    var t = (e.fuelType||'').toLowerCase();
    var isType = mode === 'petrol' ? (t.includes('бензин') || t.includes('petrol')) : t.includes('газ');
    if (!isType) return;
    var d = parseCustomDate(e.date);
    if (isNaN(d)) return;
    var key = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
    if (!totals[key]) totals[key] = {km:0, liters:0, cost:0};
    totals[key].km += n(e.distance) || 0;
    totals[key].liters += n(e.fuelAmount) || 0;
    totals[key].cost += n(e.totalCost) || 0;
  });
  var months = keys.map(function(k) {
    var tt = totals[k] || {km:0, liters:0, cost:0};
    return {key:k, avg: byMonth[k].sum / byMonth[k].cnt, date: byMonth[k].date,
            km: tt.km, liters: tt.liters, cost: tt.cost};
  });
  var totalAvg = months.reduce(function(s,m){return s+m.avg;},0) / months.length;
  if (avgEl) avgEl.textContent = 'среднее за ' + months.length + ' мес. ' + totalAvg.toFixed(2).replace('.', ',') + ' л/100';
  var maxV = Math.max.apply(null, months.map(function(m){return m.avg;}));
  var now = new Date();
  var nowKey = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0');
  var names = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
  var fullNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  var selIdx = months.findIndex(function(m){return m.key === nowKey;});
  if (selIdx < 0) selIdx = months.length - 1;
  var selEl = document.getElementById('homeSparkSel');
  function drawSpark() {
    var bars = months.map(function(m, i) {
      var h = Math.max(12, Math.round(m.avg / maxV * 100));
      var clr = i === selIdx ? '#ff9500' : '#ffd9a0';
      return '<div class="home-bar-col" data-spark-idx="' + i + '" style="cursor:pointer"><div class="home-bar" style="height:' + h + '%;background:' + clr + ';transition:background .15s"></div></div>';
    }).join('');
    var labels = months.map(function(m, i) {
      var st = i === selIdx ? ' style="color:#ff9500;font-weight:700;cursor:pointer"' : ' style="cursor:pointer"';
      return '<div class="home-bar-lbl" data-spark-idx="' + i + '"' + st + '>' + names[m.date.getMonth()] + '</div>';
    }).join('');
    barsEl.innerHTML = '<div class="home-bars">' + bars + '</div><div class="home-bar-labels">' + labels + '</div>';
    barsEl.querySelectorAll('[data-spark-idx]').forEach(function(el) {
      el.addEventListener('click', function() {
        selIdx = parseInt(el.getAttribute('data-spark-idx'), 10);
        drawSpark();
      });
    });
    if (selEl && months[selIdx]) {
      var m = months[selIdx];
      selEl.innerHTML = '<b>' + fullNames[m.date.getMonth()] + ' ' + m.date.getFullYear() + '</b> · ' +
        m.avg.toFixed(2).replace('.', ',') + ' л/100' +
        ' <span style="color:#6e6e76;font-size:13px">· ' + Math.round(m.km).toLocaleString('ru') + ' км · ' +
        Math.round(m.liters).toLocaleString('ru') + ' л · ' + Math.round(m.cost).toLocaleString('ru') + ' zł</span>';
    }
  }
  drawSpark();
}

// ── ТОПЛИВО: лёгкий раздел, один период на все карточки ──
function _fFmt(n, dec) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  var parts = Number(n).toFixed(dec || 0).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  return parts.join(',');
}
function _fAvg(rows, field) {
  var vals = rows.map(function(e){ return parseFloat(e[field]); }).filter(function(v){ return v > 0; });
  return vals.length ? vals.reduce(function(a,b){ return a+b; }, 0) / vals.length : null;
}
function _fSum(rows, field) {
  return rows.reduce(function(a,e){ return a + (parseFloat(e[field]) || 0); }, 0);
}
function _fIsGas(e) { return (e.fuelType || '').toLowerCase().includes('газ'); }
function _fIsPetrol(e) { var t = (e.fuelType || '').toLowerCase(); return t.includes('бензин') || t.includes('petrol'); }

function _fuelWeeksData(allData, monthKey) {
  var parts = monthKey.split('-'), yr = parseInt(parts[0]), mo = parseInt(parts[1]);
  var weeks = {}, order = [];
  allData.forEach(function(e) {
    var d = parseCustomDate(e.date);
    if (isNaN(d.getTime()) || d.getFullYear() !== yr || d.getMonth() + 1 !== mo) return;
    var mon = _getWeekKeyMonday(d);
    var wkey = mon.getFullYear() + '-' + String(mon.getMonth()+1).padStart(2,'0') + '-' + String(mon.getDate()).padStart(2,'0');
    if (!weeks[wkey]) { weeks[wkey] = {key:wkey, km:0, cost:0, fills:0, minDay:d.getDate(), maxDay:d.getDate()}; order.push(wkey); }
    weeks[wkey].km += parseFloat(e.distance) || 0;
    weeks[wkey].cost += parseFloat(e.totalCost) || 0;
    weeks[wkey].fills++;
    weeks[wkey].minDay = Math.min(weeks[wkey].minDay, d.getDate());
    weeks[wkey].maxDay = Math.max(weeks[wkey].maxDay, d.getDate());
  });
  order.sort();
  return order.map(function(k, i) {
    var w = weeks[k];
    w.num = i + 1;
    w.range = w.minDay === w.maxDay ? String(w.minDay) : w.minDay + '–' + w.maxDay;
    return w;
  });
}

function _fuelWeeksHTML(allData, monthKey) {
  var RU = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
  var parts = monthKey.split('-'), yr = parseInt(parts[0]), mo = parseInt(parts[1]);
  var title = RU[mo-1].charAt(0).toUpperCase() + RU[mo-1].slice(1) + ' ' + yr + ' — по неделям';
  var weeks = _fuelWeeksData(allData, monthKey);
  if (!weeks.length) {
    return '<div class="fuel-weeks-head"><span>' + title + '</span>' +
      '<button class="fuel-weeks-close" id="fuelWeeksClose" aria-label="Закрыть">×</button></div>' +
      _emptyState('Нет данных о пробеге');
  }
  var today = new Date(); today.setHours(0,0,0,0);
  var curMon = _getWeekKeyMonday(today);
  var curKey = curMon.getFullYear() + '-' + String(curMon.getMonth()+1).padStart(2,'0') + '-' + String(curMon.getDate()).padStart(2,'0');
  var selKey = window._fuelSelWeek;
  if (!weeks.some(function(w){ return w.key === selKey; })) {
    var curW = weeks.filter(function(w){ return w.key === curKey; })[0];
    selKey = curW ? curW.key : weeks[weeks.length - 1].key;
    window._fuelSelWeek = selKey;
  }
  var maxKm = Math.max.apply(null, weeks.map(function(w){ return w.km; })) || 1;
  var cols = weeks.map(function(w) {
    var isCur = w.key === curKey, isSel = w.key === selKey;
    var h = Math.max(8, Math.round(w.km / maxKm * 76));
    var bg = isCur ? '#30d158' : isSel ? '#0a84ff' : 'rgba(10,132,255,.14)';
    var vClr = isCur ? '#30d158' : isSel ? '#0a84ff' : '#6e6e76';
    return '<div class="fuel-week-col2" data-wkey="' + w.key + '">' +
      '<div class="fuel-week-val" style="color:' + vClr + ';font-weight:' + (isCur || isSel ? 700 : 400) + '">' + _fFmt(Math.round(w.km)) + ' км</div>' +
      '<div class="fuel-week-bar" style="height:' + h + '%;background:' + bg + '"></div>' +
      '<div class="fuel-week-lbl' + (isCur ? ' cur' : '') + '">' + w.num + ' нед.<br><span>' + w.range + '</span></div>' +
    '</div>';
  }).join('');
  var sel = weeks.filter(function(w){ return w.key === selKey; })[0] || weeks[0];
  var perKm = sel.km > 0 && sel.cost > 0 ? _fFmt(sel.cost / sel.km, 2) + ' zł/км' : '—';
  var info =
    '<div class="fuel-week-info">' +
      '<b>' + sel.num + ' нед. · ' + sel.range + '</b>' +
      '<div class="fuel-info-row"><span>Пробег</span><b>' + _fFmt(Math.round(sel.km)) + ' км</b></div>' +
      '<div class="fuel-info-row"><span>Топливо</span><b style="color:#ff9500">' + _fFmt(Math.round(sel.cost)) + ' zł</b></div>' +
      '<div class="fuel-info-row"><span>Заправок</span><b>' + sel.fills + '</b></div>' +
      '<div class="fuel-info-row fuel-info-total"><span>Стоимость километра</span><b>' + perKm + '</b></div>' +
    '</div>';
  return '<div class="fuel-weeks-head"><span>' + title + '</span>' +
    '<button class="fuel-weeks-close" id="fuelWeeksClose" aria-label="Закрыть">×</button></div>' +
    '<div class="fuel-weeks">' + cols + '</div>' + info;
}

function _bindFuelWeeks() {
  var close = document.getElementById('fuelWeeksClose');
  if (close) close.addEventListener('click', function() {
    window._fuelWeeksOpen = false;
    var box = document.getElementById('fuelWeeksBox');
    if (box) box.innerHTML = '';
    document.querySelectorAll('.fuel-month-col').forEach(function(c){ c.classList.remove('sel'); });
    var lbl = document.querySelectorAll('.fuel-month-lbl');
    lbl.forEach(function(c){ c.classList.remove('sel'); });
  });
  document.querySelectorAll('.fuel-week-col2').forEach(function(col) {
    col.addEventListener('click', function() {
      window._fuelSelWeek = col.dataset.wkey;
      var box = document.getElementById('fuelWeeksBox');
      if (box && window._fuelSelMonth) {
        box.innerHTML = _fuelWeeksHTML(window._fuelAllData || [], window._fuelSelMonth);
        _bindFuelWeeks();
      }
    });
  });
}

function renderFuel(data) {
  if (!Array.isArray(data)) return;
  window._fuelAllData = data;
  var all = data;
  var years = [...new Set(all.map(function(e){ var d = parseCustomDate(e.date); return isNaN(d) ? null : d.getFullYear(); }).filter(Boolean))].sort(function(a,b){ return b - a; });
  var year = window._fuelYear || localStorage.getItem('fuel_year') || 'all';
  if (year !== 'all' && years.indexOf(parseInt(year)) < 0) year = 'all';
  var period = year === 'all' ? all : all.filter(function(e){ return parseCustomDate(e.date).getFullYear() === parseInt(year); });
  var chartYear = year === 'all' ? new Date().getFullYear() : parseInt(year);

  var segHTML = '<div class="ios-seg period-seg" id="fuelYearSeg">' +
    '<div class="ios-seg-btn' + (year === 'all' ? ' active' : '') + '" data-fyear="all">За всё время</div>' +
    years.map(function(y){ return '<div class="ios-seg-btn' + (year == y ? ' active' : '') + '" data-fyear="' + y + '">' + y + '</div>'; }).join('') + '</div>';

  var gas = period.filter(_fIsGas), petrol = period.filter(_fIsPetrol);
  var totalCost = _fSum(period, 'totalCost');
  var gasCost = _fSum(gas, 'totalCost'), petrolCost = _fSum(petrol, 'totalCost');
  var gasLiters = _fSum(gas, 'fuelAmount'), petrolLiters = _fSum(petrol, 'fuelAmount');

  var gasCons = gas.filter(function(e){ return parseFloat(e.fuelConsumption) > 0; });
  var avgGasCons = _fAvg(gasCons, 'fuelConsumption');
  var avgGasPrice = _fAvg(gas, 'pricePerLiter');
  var petrolPure = petrol.filter(function(e){ return parseFloat(e.fuelConsumption) >= 4; });
  var petrolExtra = petrol.filter(function(e){ var c = parseFloat(e.fuelConsumption); return c > 0 && c < 4; });
  var avgPetrolCons = _fAvg(petrolPure, 'fuelConsumption');
  var avgPetrolPrice = _fAvg(petrolPure, 'pricePerLiter');
  var avgExtraCons = _fAvg(petrolExtra, 'fuelConsumption');
  var avgExtraPrice = _fAvg(petrolExtra, 'pricePerLiter');

  var costGbo100 = (avgGasCons && avgGasPrice)
    ? avgGasCons * avgGasPrice + ((avgExtraCons && avgExtraPrice) ? avgExtraCons * avgExtraPrice : 0) : null;
  var costPetrol100 = (avgPetrolCons && avgPetrolPrice) ? avgPetrolCons * avgPetrolPrice : null;
  var savings = (costGbo100 !== null && costPetrol100 !== null) ? costPetrol100 - costGbo100 : null;
  var savingsPct = (savings !== null && costPetrol100) ? Math.round(Math.abs(savings) / costPetrol100 * 100) : null;
  var perKm = costGbo100 !== null ? costGbo100 / 100 : null;
  var rangeKm = avgGasCons ? Math.round(34 / avgGasCons * 100) : null;

  // Пробег по месяцам выбранного года
  var RU = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
  var months = [];
  for (var m = 1; m <= 12; m++) months.push({m:m, km:0, cost:0, fills:0});
  all.forEach(function(e) {
    var d = parseCustomDate(e.date);
    if (isNaN(d.getTime()) || d.getFullYear() !== chartYear) return;
    var mo = months[d.getMonth()];
    mo.km += parseFloat(e.distance) || 0;
    mo.cost += parseFloat(e.totalCost) || 0;
    mo.fills++;
  });
  var yearKm = months.reduce(function(a,x){ return a + x.km; }, 0);
  var yearCost = months.reduce(function(a,x){ return a + x.cost; }, 0);
  var activeMonths = months.filter(function(x){ return x.km > 0; }).length;
  var avgMonthKm = activeMonths ? yearKm / activeMonths : 0;
  var maxMonthKm = Math.max.apply(null, months.map(function(x){ return x.km; })) || 1;

  var now = new Date();
  var defMonth = chartYear === now.getFullYear() ? now.getMonth() + 1 : 12;
  if (!window._fuelSelMonth || parseInt(window._fuelSelMonth.split('-')[0]) !== chartYear) {
    window._fuelSelMonth = chartYear + '-' + String(defMonth).padStart(2, '0');
    window._fuelSelWeek = null;
    window._fuelWeeksOpen = true;
  }
  var selMonthNum = parseInt(window._fuelSelMonth.split('-')[1]);

  var barsHTML = months.map(function(x) {
    var isSel = window._fuelWeeksOpen && x.m === selMonthNum;
    var h = Math.max(4, Math.round(x.km / maxMonthKm * 78));
    return '<div class="fuel-month-col' + (isSel ? ' sel' : '') + '" data-month="' + x.m + '">' +
      '<div class="fuel-month-val">' + (x.km > 0 ? _fFmt(Math.round(x.km)) : '') + '</div>' +
      '<div class="fuel-month-bar" style="height:' + h + '%;background:' + (isSel ? '#ff9500' : x.km > 0 ? '#ffd9a0' : 'rgba(120,120,128,.12)') + '"></div>' +
    '</div>';
  }).join('');
  var labelsHTML = months.map(function(x) {
    var isSel = window._fuelWeeksOpen && x.m === selMonthNum;
    return '<div class="fuel-month-lbl' + (isSel ? ' sel' : '') + '">' + RU[x.m - 1] + '</div>';
  }).join('');

  if (DOM.headerSub) {
    DOM.headerSub.style.display = '';
    DOM.headerSub.textContent = period.length + ' ' + fillsWord(period.length) + (year === 'all' ? '' : ' · ' + year);
  }

  var histType = window._fuelHistType || 'all';
  DOM.pageContent.innerHTML =
    '<div class="anim">' +
      segHTML +
      '<div class="hero">' +
        '<div class="hero-lbl">' + (year === 'all' ? 'ВСЕГО НА ТОПЛИВО · ЗА ВСЁ ВРЕМЯ' : 'ТОПЛИВО · ' + year + ' ГОД') + '</div>' +
        '<div class="hero-val">' + _fFmt(Math.round(totalCost)) + '<span class="hero-unit"> zł</span></div>' +
        '<div class="hero-sub"><span style="color:#ff9500">●</span> газ ' + _fFmt(Math.round(gasCost)) + ' zł · ' + _fFmt(Math.round(gasLiters)) + ' л' +
          ' &nbsp; <span style="color:#ff6482">●</span> бензин ' + _fFmt(Math.round(petrolCost)) + ' zł · ' + _fFmt(Math.round(petrolLiters)) + ' л</div>' +
      '</div>' +

      '<div class="mini-grid mini-grid-3">' +
        '<div class="mini"><div class="mini-val">' + (avgGasCons ? _fFmt(avgGasCons, 1) : '—') + '</div><div class="mini-sub">газ л/100</div></div>' +
        '<div class="mini"><div class="mini-val">' + (perKm !== null ? _fFmt(perKm, 2) + '<span class="u"> zł</span>' : '—') + '</div><div class="mini-sub">за 1 км</div></div>' +
        '<div class="mini"><div class="mini-val">' + (rangeKm ? _fFmt(rangeKm) + '<span class="u"> км</span>' : '—') + '</div><div class="mini-sub">запас хода</div></div>' +
      '</div>' +

      '<div class="group fuel-months-card">' +
        '<div class="fuel-months-head"><span>Пробег по месяцам · ' + chartYear + '</span><span class="fuel-months-year">график за ' + chartYear + ' год</span></div>' +
        '<div class="fuel-year-stats">' +
          '<div><div class="fuel-stat-lbl">Итого</div><div class="fuel-stat-val">' + _fFmt(Math.round(yearKm)) + '<span> км</span></div></div>' +
          '<div><div class="fuel-stat-lbl">Среднее/мес</div><div class="fuel-stat-val">' + _fFmt(Math.round(avgMonthKm)) + '<span> км</span></div></div>' +
          '<div><div class="fuel-stat-lbl">Топливо за ' + chartYear + '</div><div class="fuel-stat-val" style="color:#ff9500">' + _fFmt(Math.round(yearCost)) + '<span> zł</span></div></div>' +
        '</div>' +
        '<div class="fuel-months">' + barsHTML + '</div>' +
        '<div class="fuel-month-labels">' + labelsHTML + '</div>' +
        '<div id="fuelWeeksBox">' + (window._fuelWeeksOpen ? _fuelWeeksHTML(all, window._fuelSelMonth) : '') + '</div>' +
      '</div>' +

      '<div class="slbl">Газ против бензина · тот же период сверху</div>' +
      '<div class="group fuel-gvsb">' +
        '<div class="fuel-gvsb-row"><span>Режим ГБО<br><span class="fuel-gvsb-sub">газ ' + (avgGasCons ? _fFmt(avgGasCons, 1) : '—') + ' л/100' +
          (avgExtraCons ? ' · доп. бензин ' + _fFmt(avgExtraCons, 2) + ' л/100' : '') + '</span></span>' +
          '<span class="fuel-gvsb-val"><b>' + (costGbo100 !== null ? _fFmt(costGbo100, 2) : '—') + '</b> <span>zł/100 км</span></span></div>' +
        '<div class="fuel-gvsb-row"><span>Чистый бензин<br><span class="fuel-gvsb-sub">' + (avgPetrolCons ? _fFmt(avgPetrolCons, 1) : '—') + ' л/100</span></span>' +
          '<span class="fuel-gvsb-val"><b>' + (costPetrol100 !== null ? _fFmt(costPetrol100, 2) : '—') + '</b> <span>zł/100 км</span></span></div>' +
        (savings !== null
          ? '<div class="fuel-gvsb-row last"><span style="color:' + (savings >= 0 ? '#30d158' : '#ff3b30') + ';font-weight:600">' + (savings >= 0 ? 'Экономия на ГБО' : 'ГБО дороже бензина') + '</span>' +
            '<span class="fuel-gvsb-val" style="color:' + (savings >= 0 ? '#30d158' : '#ff3b30') + '"><b>' + (savings >= 0 ? '+' : '−') + _fFmt(Math.abs(savings), 2) + ' zł</b> <span>/100 км · ' + savingsPct + '%</span></span></div>'
          : '<div class="fuel-gvsb-row last"><span class="fuel-gvsb-sub">Недостаточно данных за выбранный период</span></div>') +
      '</div>' +

      '<div class="fuel-hist-head"><span>История заправок · тот же период</span>' +
        '<span class="fuel-hist-types" id="fuelHistTypes">' +
          '<span data-htype="all" class="' + (histType === 'all' ? 'active' : '') + '">Все типы</span>' +
          '<span data-htype="gas" class="' + (histType === 'gas' ? 'active' : '') + '">Газ</span>' +
          '<span data-htype="petrol" class="' + (histType === 'petrol' ? 'active' : '') + '">Бензин</span>' +
        '</span></div>' +
      '<div class="search-wrap fuel-search">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text2)" stroke-width="2.5" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
        '<input type="text" id="historySearch" placeholder="Поиск по дате… напр. 03.2025" oninput="_applyHistoryFilters()">' +
        '<svg id="historySearchClear" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text2)" stroke-width="2.5" stroke-linecap="round" style="cursor:pointer;display:none" onclick="document.getElementById(\'historySearch\').value=\'\';_applyHistoryFilters()"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
      '</div>' +
      '<div class="group fuel-hist" id="historyList"></div>' +
      '<div id="fuelHistMore"></div>' +
    '</div>';

  window._fuelSorted = period.slice().sort(function(a,b){ return parseCustomDate(b.date) - parseCustomDate(a.date); });
  window._fuelRawData = all;
  if (!window._fuelHistShown) window._fuelHistShown = 20;

  document.querySelectorAll('#fuelYearSeg .ios-seg-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      window._fuelYear = this.dataset.fyear; try{localStorage.setItem('fuel_year',window._fuelYear);}catch(e){}
      window._fuelHistShown = 20;
      window._fuelSelMonth = null;
      window._fuelSelWeek = null;
      window._fuelWeeksOpen = true;
      renderFuel(window._fuelAllData);
    });
  });
  document.querySelectorAll('.fuel-month-col').forEach(function(col) {
    col.addEventListener('click', function() {
      var m = parseInt(col.dataset.month);
      window._fuelSelMonth = chartYear + '-' + String(m).padStart(2, '0');
      window._fuelSelWeek = null;
      window._fuelWeeksOpen = true;
      document.querySelectorAll('.fuel-month-col').forEach(function(c, i) {
        var sel = i + 1 === m;
        c.classList.toggle('sel', sel);
        var bar = c.querySelector('.fuel-month-bar');
        if (bar) bar.style.background = sel ? '#ff9500' : (months[i].km > 0 ? '#ffd9a0' : 'rgba(120,120,128,.12)');
      });
      document.querySelectorAll('.fuel-month-lbl').forEach(function(c, i) {
        c.classList.toggle('sel', i + 1 === m);
      });
      var box = document.getElementById('fuelWeeksBox');
      if (box) { box.innerHTML = _fuelWeeksHTML(all, window._fuelSelMonth); _bindFuelWeeks(); }
    });
  });
  document.querySelectorAll('#fuelHistTypes span').forEach(function(el) {
    el.addEventListener('click', function() {
      window._fuelHistType = el.dataset.htype;
      window._fuelHistShown = 20;
      document.querySelectorAll('#fuelHistTypes span').forEach(function(x){ x.classList.toggle('active', x === el); });
      _applyHistoryFilters();
    });
  });
  _bindFuelWeeks();
  _applyHistoryFilters();
}

// ── SVG FUEL CHART (like Auris iOS v4) ─────────────────






function _getWeekKeyMonday(date) {
  // Возвращает дату понедельника недели (пн–вс) для заданной даты
  var d = new Date(date);
  var day = d.getDay(); // 0=вс, 1=пн...
  var diff = (day === 0) ? -6 : 1 - day; // сдвиг до понедельника
  d.setDate(d.getDate() + diff);
  d.setHours(0,0,0,0);
  return d;
}







function _applyHistoryFilters() {
  var list = (window._fuelSorted || []).slice();
  var type = window._fuelHistType || 'all';
  if (type === 'gas') list = list.filter(_fIsGas);
  else if (type === 'petrol') list = list.filter(_fIsPetrol);
  var q = ((document.getElementById('historySearch') || {}).value || '').trim().toLowerCase();
  var clearBtn = document.getElementById('historySearchClear');
  if (clearBtn) clearBtn.style.display = q ? 'block' : 'none';
  if (window._fuelSearchQ !== q) { window._fuelSearchQ = q; window._fuelHistShown = 20; }
  if (q) list = list.filter(function(e) {
    return String(e.date || '').toLowerCase().includes(q) ||
      String(e.fuelType || '').toLowerCase().includes(q) ||
      String(e.comment || '').toLowerCase().includes(q) ||
      String(e.mileage || '').includes(q);
  });
  var shown = window._fuelHistShown || 20;
  var el = document.getElementById('historyList');
  if (el) el.innerHTML = list.length ? buildFillRows(list.slice(0, shown))
    : _emptyState('Нет заправок за выбранный период','Выбери другой период сверху');
  var more = document.getElementById('fuelHistMore');
  if (more) {
    more.innerHTML = list.length > shown
      ? '<button class="fuel-more-btn" id="fuelMoreBtn">Показать ещё · осталось ' + (list.length - shown) + '</button>' : '';
    var btn = document.getElementById('fuelMoreBtn');
    if (btn) btn.addEventListener('click', function() {
      window._fuelHistShown = shown + 20;
      _applyHistoryFilters();
    });
  }
}
function buildFillRows(data) {
  if (!data || data.length === 0) {
    return _emptyState('Нет заправок за выбранный период','Выбери другой период сверху');
  }
  // Группировка по месяцам если больше одного
  const monthGroups = {}, monthOrder = [];
  data.forEach(r => {
    const d = parseCustomDate(r.date);
    const mk = isNaN(d.getTime()) ? '—' : `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    const label = isNaN(d.getTime()) ? '—' : d.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}).replace(/^./,c=>c.toUpperCase());
    if (!monthGroups[mk]) { monthGroups[mk]={label,rows:[]}; monthOrder.push(mk); }
    monthGroups[mk].rows.push(r);
  });
  if (monthOrder.length > 1) {
    let html = '';
    monthOrder.forEach(mk => {
      const g = monthGroups[mk];
      const cnt = g.rows.length;
      const tot = g.rows.reduce((s,r)=>s+(parseFloat(r.totalCost)||0),0);
      html += `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 16px 4px;border-bottom:.5px solid var(--sep)"><span style="font-size:14px;font-weight:600;color:var(--text)">${g.label}</span><span style="font-size:12px;color:var(--text2)">${cnt} шт · ${_fFmt(Math.round(tot))} zł </span></div>`;
      html += buildFillRowsFlat(g.rows);
    });
    return html;
  }
  return buildFillRowsFlat(data);
}

function buildFillRowsFlat(data) {
  if (!data || data.length === 0) return '';
  var PUMP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 22V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14"/><path d="M17 12h1a2 2 0 0 1 2 2v1a2 2 0 0 0 4 0V9l-3-3"/><path d="M3 22h18"/><path d="M7 14h4"/></svg>';
  var MON = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  var curYear = new Date().getFullYear();
  return data.map(function(r) {
    var isGas = _fIsGas(r);
    var d = parseCustomDate(r.date);
    var dateLbl = isNaN(d.getTime()) ? (r.date || '—')
      : d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== curYear ? ' ' + d.getFullYear() : '');
    var meta = [isGas ? 'газ' : 'бензин'];
    if (parseFloat(r.fuelAmount) > 0) meta.push(_fFmt(parseFloat(r.fuelAmount), 2) + ' л');
    if (parseFloat(r.distance) > 0) meta.push('проехал ' + _fFmt(Math.round(parseFloat(r.distance))) + ' км');
    var mileage = parseFloat(String(r.mileage || '').replace(/\s/g, ''));
    if (mileage > 0) meta.push('одометр ' + _fFmt(Math.round(mileage)) + ' км');
    var cons = parseFloat(r.fuelConsumption);
    return '<div class="fuel-hist-row">' +
      '<span class="fuel-hist-ico" style="color:' + (isGas ? '#ff9500' : '#ff6482') + '">' + PUMP + '</span>' +
      '<span class="fuel-hist-body"><span class="fuel-hist-date">' + dateLbl + '</span>' +
      '<span class="fuel-hist-meta">' + meta.join(' · ') + '</span></span>' +
      '<span class="home-last-right"><b>' + _fFmt(parseFloat(r.totalCost) || 0, 2) + ' zł</b>' +
      (cons > 0 ? '<span>' + _fFmt(cons, 2) + ' л/100</span>' : '') + '</span>' +
    '</div>';
  }).join('');
}

// ── FUEL HELPERS ───────────────────────────────────────




// ── ADD FUEL ───────────────────────────────────────────
// Лёгкая светлая форма по прототипу. Отправка в Apps Script не меняется:
// те же поля mileage / fuelType / fuelAmount / fuelCost / distance / comment.
function _prevFuelFill(type) {
  try {
    var cached = readCache('fuel');
    var list = cached && Array.isArray(cached.data) ? cached.data : null;
    if (!list) return null;
    var isGas = type === 'газ';
    var same = list.filter(function(e) {
      var t = (e.fuelType || '').toLowerCase();
      var eGas = t.includes('газ');
      var ePetrol = t.includes('бензин') || t.includes('petrol');
      return isGas ? eGas : ePetrol;
    }).filter(function(e) { return parseFloat(e.mileage) > 0; });
    if (!same.length) return null;
    same.sort(function(a, b) {
      var d = parseCustomDate(b.date) - parseCustomDate(a.date);
      return d !== 0 ? d : parseFloat(b.mileage) - parseFloat(a.mileage);
    });
    return same[0];
  } catch(e) { return null; }
}

function setFuelType(type) {
  var hidden = document.getElementById('fuelType');
  if (hidden) hidden.value = type;
  document.querySelectorAll('.fuel-type-seg .ios-seg-btn').forEach(function(b) {
    b.classList.toggle('active', b.dataset.type === type);
  });
  updateFuelFormHints();
}

function updateFuelFormHints() {
  var mileageEl = document.getElementById('fuelMileage');
  var amountEl  = document.getElementById('fuelAmount');
  var costEl    = document.getElementById('fuelCost');
  var typeEl    = document.getElementById('fuelType');
  var priceEl   = document.getElementById('fuelPriceVal');
  var hintEl    = document.getElementById('fuelHint');
  var distEl    = document.getElementById('fuelDistance');
  if (!mileageEl || !hintEl) return;

  var mileage = parseFloat(String(mileageEl.value).replace(',', '.'));
  var liters  = parseFloat(String(amountEl.value).replace(',', '.'));
  var cost    = parseFloat(String(costEl.value).replace(',', '.'));
  var type    = (typeEl && typeEl.value) || 'газ';

  // Цена за литр — только показ, считается сама
  if (priceEl) {
    priceEl.textContent = (liters > 0 && cost > 0)
      ? (cost / liters).toFixed(2).replace('.', ',') + ' zł · посчиталась сама'
      : 'посчитается сама';
  }

  var prev = _prevFuelFill(type);
  if (!prev) {
    if (distEl) distEl.value = '';
    hintEl.style.display = 'none';
    return;
  }
  var prevKm = parseFloat(prev.mileage);
  hintEl.style.display = 'block';
  if (!(mileage > 0)) {
    if (distEl) distEl.value = '';
    hintEl.innerHTML = 'Прошлая заправка (' + type + ') на <b>' +
      Math.round(prevKm).toLocaleString('ru') + ' км</b> · введи пробег — посчитаю расстояние и расход';
    return;
  }
  var dist = Math.round(mileage - prevKm);
  if (dist <= 0) {
    if (distEl) distEl.value = '';
    hintEl.innerHTML = 'Пробег не больше прошлой заправки (' +
      Math.round(prevKm).toLocaleString('ru') + ' км) — проверь цифру';
    return;
  }
  if (distEl) distEl.value = dist;
  if (liters > 0) {
    var cons = (liters / dist * 100).toFixed(2).replace('.', ',');
    hintEl.innerHTML = 'Прошло <b>' + dist.toLocaleString('ru') +
      ' км</b> с прошлой заправки · расход выйдет <b>' + cons + ' л/100</b>';
  } else {
    hintEl.innerHTML = 'Прошло <b>' + dist.toLocaleString('ru') +
      ' км</b> с прошлой заправки · введи литры — посчитаю расход';
  }
}

function renderAddFuel(data) {
  var lastKm = data && data.endKm ? data.endKm : '';
  if (!lastKm) {
    try {
      var fc = readCache('fuel');
      if (fc && Array.isArray(fc.data) && fc.data.length) {
        var kms = fc.data.map(function(e) { return parseFloat(e.mileage) || 0; });
        var mx = Math.max.apply(null, kms);
        if (mx > 0) lastKm = mx;
      }
    } catch(e) {}
  }
  window._lastKnownKm = lastKm;

  // Шапка по прототипу: серая подпись над заголовком, крестик справа вместо шестерёнки
  if (DOM.headerTitle) DOM.headerTitle.textContent = 'Заправка';
  if (DOM.headerSub) {
    DOM.headerSub.textContent = 'Новая запись';
    var hdr = document.getElementById('iosHeader');
    var top = hdr && hdr.querySelector('.ios-hdr-top');
    if (hdr && top && DOM.headerSub.parentNode === hdr) {
      hdr.insertBefore(DOM.headerSub, top);
      DOM.headerSub.style.paddingBottom = '2px';
    }
  }
  var gear = document.querySelector('.hdr-gear');
  if (gear) {
    gear.href = '?page=fuel';
    gear.title = 'Закрыть';
    gear.setAttribute('aria-label', 'Закрыть');
    gear.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  }

  var now = new Date();
  var today = now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0');

  DOM.pageContent.innerHTML = `
    <div class="anim fuel-form">

      <div class="ios-seg fuel-type-seg">
        <button type="button" class="ios-seg-btn active" data-type="газ" onclick="setFuelType('газ')"><span class="fuel-dot gas"></span>Газ</button>
        <button type="button" class="ios-seg-btn" data-type="бензин" onclick="setFuelType('бензин')"><span class="fuel-dot petrol"></span>Бензин</button>
      </div>
      <input type="hidden" id="fuelType" value="газ">
      <input type="hidden" id="fuelDistance" value="">
      <input type="hidden" id="fuelComment" value="">

      <div class="form-group-box">
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="fuelMileage">Пробег</label>
          <span class="fuel-val"><input class="form-inp fuel-inp" type="number" inputmode="numeric" id="fuelMileage" placeholder="0" value="${lastKm}" min="0" oninput="updateFuelFormHints()"><span class="fuel-unit">км</span></span>
        </div>
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="fuelAmount">Литры</label>
          <span class="fuel-val"><input class="form-inp fuel-inp" type="text" inputmode="decimal" id="fuelAmount" placeholder="0,00" min="0.01" oninput="updateFuelFormHints()"><span class="fuel-unit">л</span></span>
        </div>
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="fuelCost">Сумма</label>
          <span class="fuel-val"><input class="form-inp fuel-inp" type="text" inputmode="decimal" id="fuelCost" placeholder="0,00" min="0.01" oninput="updateFuelFormHints()"><span class="fuel-unit">zł</span></span>
        </div>
        <div class="form-row">
          <span class="form-lbl fuel-lbl">Цена за литр</span>
          <span class="fuel-price" id="fuelPriceVal">посчитается сама</span>
        </div>
      </div>

      <div class="form-group-box fuel-form-gap">
        <div class="form-row">
          <label class="form-lbl" for="fuelFullTank">До полного бака<br><span style="font-size:11px;color:#6e6e76;font-weight:400">пока не сохраняется в таблицу</span></label>
          <input type="checkbox" class="ios-toggle" id="fuelFullTank" checked>
        </div>
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="fuelDate">Дата<br><span style="font-size:11px;color:#6e6e76;font-weight:400">пока не сохраняется в таблицу</span></label>
          <input class="form-inp fuel-date" type="date" id="fuelDate" value="${today}">
        </div>
      </div>

      <div class="fuel-hint" id="fuelHint" style="display:none"></div>

      <div id="formMessage" style="display:none"></div>
      <div class="form-actions">
        <a class="fuel-cancel" href="?page=fuel">Отмена</a>
        <button class="ios-btn-primary" id="submitFuelBtn" onclick="submitFuel(event)">Сохранить заправку</button>
      </div>

    </div>
  `;

  updateFuelFormHints();

  // Если кэша топлива нет — тихо подгружаем список заправок только для подсказки
  var fc2 = null;
  try { fc2 = readCache('fuel'); } catch(e) {}
  if (!fc2 || !Array.isArray(fc2.data) || !fc2.data.length) {
    fetch(GAS_BASE_URL + '?page=fuel')
      .then(function(r) { return r.ok ? r.json() : null; })
      .then(function(fresh) {
        if (!Array.isArray(fresh) || !fresh.length) return;
        writeCache('fuel', fresh);
        var kmEl = document.getElementById('fuelMileage');
        if (kmEl && !kmEl.value) {
          var kms = fresh.map(function(e) { return parseFloat(e.mileage) || 0; });
          var mx = Math.max.apply(null, kms);
          if (mx > 0) { kmEl.value = mx; window._lastKnownKm = mx; }
        }
        updateFuelFormHints();
      })
      .catch(function() {});
  }
}

const GAS_POST_URL = 'https://script.google.com/macros/s/AKfycbwrKqSXxg0nNnTF0tvqWFRYyPiJ9yQyORsnsPz35iYpwMmNI8BSkHnF20iHePZbQIDf/exec';

async function submitFuel(e) {
  e.preventDefault();
  const btn = document.getElementById('submitFuelBtn');
  const msg = document.getElementById('formMessage');

  // ── Валидация ──────────────────────────────────────
  const mileageVal  = _num(document.getElementById('fuelMileage').value);
  const fuelTypeVal = document.getElementById('fuelType').value.trim();
  const amountVal   = _num(document.getElementById('fuelAmount').value);
  const costVal     = _num(document.getElementById('fuelCost').value);
  const distVal     = parseFloat(document.getElementById('fuelDistance').value) || 0;
  const commentVal  = (document.getElementById('fuelComment')?.value || '').trim();

  const errors = [];
  if (!fuelTypeVal)                         errors.push('выберите тип топлива');
  if (isNaN(mileageVal) || mileageVal <= 0) errors.push('введите корректный пробег');
  if (isNaN(amountVal)  || amountVal  <= 0) errors.push('объём > 0');
  if (isNaN(costVal)    || costVal    <= 0) errors.push('стоимость > 0');
  if (distVal < 0)                          errors.push('расстояние не может быть отрицательным');
  var _prev = _prevFuelFill(fuelTypeVal);
  if (_prev && mileageVal > 0 && mileageVal <= parseFloat(_prev.mileage))
    errors.push('пробег должен быть больше прошлой заправки (' + Math.round(parseFloat(_prev.mileage)).toLocaleString('ru') + ' км)');

  if (errors.length) {
    msg.style.display = 'block';
    msg.className = 'form-message error';
    msg.textContent = '✕ ' + errors.join(', ');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Отправка...';
  msg.style.display = 'none';

  const params = new URLSearchParams({
    mileage:    mileageVal,
    fuelType:   fuelTypeVal,
    fuelAmount: amountVal,
    fuelCost:   costVal,
    distance:   distVal || '',
    comment:    commentVal,
  });

  try {
    const res = await _fetchT(GAS_POST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: params.toString()
    });
    if (!res.ok) throw new Error('Ошибка сети: ' + res.status);
    const result = await res.json();

    msg.style.display = 'block';
    msg.className = 'form-message ' + (result.success ? 'success' : 'error');
    msg.textContent = (result.success ? '✓ ' : '✕ ') + result.message;

    if (result.success) {
      // Пробег оставляем (последний известный), остальное чистим
      document.getElementById('fuelMileage').value  = window._lastKnownKm || '';
      setFuelType('газ');
      document.getElementById('fuelAmount').value   = '';
      document.getElementById('fuelCost').value     = '';
      document.getElementById('fuelDistance').value = '';
      if (document.getElementById('fuelComment'))
        document.getElementById('fuelComment').value = '';
      // Инвалидируем кэш — при следующем открытии fuel/home данные обновятся
      _invalidate(['fuel','tco','home']);
      updateFuelFormHints();
    }
  } catch(err) {
    msg.style.display = 'block';
    msg.className = 'form-message error';
    msg.textContent = '✕ ' + err.message;
  }

  btn.disabled = false;
  btn.textContent = 'Сохранить заправку';
}

// ── SERVICE ────────────────────────────────────────────


// ── ADD SERVICE ───────────────────────────────────────
// Лёгкая светлая форма по прототипу. Отправка в Apps Script не меняется:
// action/type/description/mileage/date/delivery/partsCost/workCost/total.
// «Сумма» пишется в workCost, детали и доставка — 0, итог тот же.
var SVC_CATS = ['Масло','Фильтры','ГБО','Тормоза','КПП','Электрика','Кузов','Шины','Запчасти','Прочее'];

function _svcIntervalFor(cat) {
  var c = {};
  try { c = JSON.parse(localStorage.getItem('car_settings') || '{}'); } catch(e) {}
  if (cat === 'Масло') return parseFloat(c.oilInterval) || 10000;
  if (cat === 'ГБО')   return parseFloat(c.gboInterval) || '';
  if (cat === 'КПП')   return parseFloat(c.kppInterval) || '';
  return '';
}

function _kmPerMonth() {
  try {
    var cached = readCache('fuel');
    var list = cached && Array.isArray(cached.data) ? cached.data : null;
    if (!list) return null;
    var pts = list.filter(function(e) {
      return parseFloat(e.mileage) > 0 && !isNaN(parseCustomDate(e.date));
    }).sort(function(a, b) { return parseCustomDate(a.date) - parseCustomDate(b.date); });
    if (pts.length < 2) return null;
    var last = pts[pts.length - 1];
    var lastDate = parseCustomDate(last.date);
    var cutoff = new Date(lastDate); cutoff.setMonth(cutoff.getMonth() - 6);
    var recent = pts.filter(function(e) { return parseCustomDate(e.date) >= cutoff; });
    var from = recent.length >= 2 ? recent[0] : pts[0];
    var months = (lastDate - parseCustomDate(from.date)) / (30.44 * 24 * 3600 * 1000);
    var km = parseFloat(last.mileage) - parseFloat(from.mileage);
    if (months < 1 || km <= 0) return null;
    return km / months;
  } catch(e) { return null; }
}

function setSvcCat(cat) {
  var hidden = document.getElementById('svcType');
  if (hidden) hidden.value = cat;
  document.querySelectorAll('#svcFormChips .chip').forEach(function(ch) {
    ch.classList.toggle('active', ch.dataset.cat === cat);
  });
  var iv = document.getElementById('svcNextInterval');
  if (iv) iv.value = _svcIntervalFor(cat);
  updateSvcHints();
}

function updateSvcTotal() {
  var w=_num((document.getElementById('svcWorkCost')||{}).value)||0;
  var pa=_num((document.getElementById('svcPartsCost')||{}).value)||0;
  var d=_num((document.getElementById('svcDelivery')||{}).value)||0;
  var el=document.getElementById('svcTotalLbl');
  if(el) el.textContent=_fFmt(w+pa+d,2)+' zł';
}
function updateSvcHints() {
  var hintEl = document.getElementById('svcHint');
  var rowEl  = document.getElementById('svcNextRow');
  var remEl  = document.getElementById('svcRemind');
  var ivEl   = document.getElementById('svcNextInterval');
  var kmEl   = document.getElementById('svcMileage');
  if (!hintEl || !ivEl || !kmEl) return;
  var remind = !remEl || remEl.checked;
  if (rowEl) rowEl.style.display = remind ? 'flex' : 'none';
  var interval = parseFloat(String(ivEl.value).replace(',', '.'));
  var mileage  = parseFloat(String(kmEl.value).replace(/\s/g, '').replace(',', '.'));
  var pace = _kmPerMonth();
  if (!remind || !(interval > 0) || !(mileage > 0) || !pace) {
    hintEl.style.display = 'none';
    return;
  }
  var nextKm = Math.round(mileage + interval);
  var months = interval / pace;
  var monthsTxt = months < 1.5 ? 'примерно через месяц'
    : 'примерно через ' + Math.round(months) + ' мес.';
  hintEl.style.display = 'block';
  hintEl.innerHTML = 'Следующая замена на <b>' + nextKm.toLocaleString('ru') +
    ' км</b> · ' + monthsTxt + ' при твоём темпе ~' +
    Math.round(pace).toLocaleString('ru') + ' км/мес';
}

function renderAddService(data) {
  var lastKm = data && data.endKm ? data.endKm : '';
  if (!lastKm) {
    try {
      var fc = readCache('fuel');
      if (fc && Array.isArray(fc.data) && fc.data.length) {
        var kms = fc.data.map(function(e) { return parseFloat(e.mileage) || 0; });
        var mx = Math.max.apply(null, kms);
        if (mx > 0) lastKm = mx;
      }
    } catch(e) {}
  }
  var cur = 'zł';
  var now = new Date();
  var today = now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0');

  // Шапка по прототипу: серая подпись над заголовком, крестик справа
  if (DOM.headerTitle) DOM.headerTitle.textContent = 'Обслуживание';
  if (DOM.headerSub) {
    DOM.headerSub.textContent = 'Новая запись';
    var hdr = document.getElementById('iosHeader');
    var top = hdr && hdr.querySelector('.ios-hdr-top');
    if (hdr && top && DOM.headerSub.parentNode === hdr) {
      hdr.insertBefore(DOM.headerSub, top);
      DOM.headerSub.style.paddingBottom = '2px';
    }
  }
  var gear = document.querySelector('.hdr-gear');
  if (gear) {
    gear.href = '?page=service';
    gear.title = 'Закрыть';
    gear.setAttribute('aria-label', 'Закрыть');
    gear.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  }

  var chips = SVC_CATS.map(function(cat, i) {
    return '<button type="button" class="chip' + (i === 0 ? ' active' : '') +
      '" data-cat="' + cat + '" onclick="setSvcCat(\'' + cat + '\')">' + cat + '</button>';
  }).join('');

  DOM.pageContent.innerHTML = `
    <div class="anim fuel-form svc-form">

      <div class="form-section-label">Что делали</div>
      <div class="chips svc-form-chips" id="svcFormChips">${chips}</div>
      <input type="hidden" id="svcType" value="Масло">

      <span id="svcTotal" style="display:none"></span>

      <div class="form-group-box">
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="svcDesc">Описание</label>
          <input class="form-inp svc-desc" type="text" id="svcDesc" placeholder="Что именно делали">
        </div>
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="svcMileage">Пробег</label>
          <span class="fuel-val"><input class="form-inp fuel-inp" type="number" inputmode="numeric" id="svcMileage" placeholder="0" value="${lastKm}" min="0" oninput="updateSvcHints()"><span class="fuel-unit">км</span></span>
        </div>
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="svcWorkCost">Работа</label>
          <span class="fuel-val"><input class="form-inp fuel-inp" type="text" inputmode="decimal" id="svcWorkCost" placeholder="0,00" oninput="updateSvcTotal()"><span class="fuel-unit">${cur}</span></span>
        </div>
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="svcPartsCost">Запчасти</label>
          <span class="fuel-val"><input class="form-inp fuel-inp" type="text" inputmode="decimal" id="svcPartsCost" placeholder="0,00" oninput="updateSvcTotal()"><span class="fuel-unit">${cur}</span></span>
        </div>
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="svcDelivery">Доставка</label>
          <span class="fuel-val"><input class="form-inp fuel-inp" type="text" inputmode="decimal" id="svcDelivery" placeholder="0,00" oninput="updateSvcTotal()"><span class="fuel-unit">${cur}</span></span>
        </div>
        <div class="form-row">
          <span class="form-lbl fuel-lbl">Итого</span>
          <span class="fuel-price" id="svcTotalLbl">0,00 ${cur}</span>
        </div>
        <div class="form-row">
          <label class="form-lbl fuel-lbl" for="svcDate">Дата</label>
          <input class="form-inp fuel-date" type="date" id="svcDate" value="${today}">
        </div>
      </div>

      <div class="form-group-box fuel-form-gap">
        <div class="form-row">
          <label class="form-lbl" for="svcRemind">Напомнить о следующем<br><span style="font-size:11px;color:#6e6e76;font-weight:400">пока не сохраняется в таблицу</span></label>
          <input type="checkbox" class="ios-toggle" id="svcRemind" checked onchange="updateSvcHints()">
        </div>
        <div class="form-row" id="svcNextRow">
          <label class="form-lbl fuel-lbl" for="svcNextInterval">Следующая замена через</label>
          <span class="fuel-val"><input class="form-inp fuel-inp" type="number" inputmode="numeric" id="svcNextInterval" placeholder="—" value="10000" min="0" oninput="updateSvcHints()"><span class="fuel-unit">км</span></span>
        </div>
      </div>

      <div class="fuel-hint" id="svcHint" style="display:none"></div>

      <div id="svcFormMessage" style="display:none"></div>
      <div class="form-actions">
        <a class="fuel-cancel" href="?page=service">Отмена</a>
        <button class="ios-btn-primary" id="submitSvcBtn" onclick="submitService(event)">Сохранить обслуживание</button>
      </div>

    </div>
  `;

  setSvcCat('Масло');

  // Если кэша топлива нет — тихо подгружаем только для темпа км/мес и пробега
  var fc2 = null;
  try { fc2 = readCache('fuel'); } catch(e) {}
  if (!fc2 || !Array.isArray(fc2.data) || !fc2.data.length) {
    fetch(GAS_BASE_URL + '?page=fuel')
      .then(function(r) { return r.ok ? r.json() : null; })
      .then(function(fresh) {
        if (!Array.isArray(fresh) || !fresh.length) return;
        writeCache('fuel', fresh);
        var kmEl = document.getElementById('svcMileage');
        if (kmEl && !kmEl.value) {
          var kms = fresh.map(function(e) { return parseFloat(e.mileage) || 0; });
          var mx = Math.max.apply(null, kms);
          if (mx > 0) kmEl.value = mx;
        }
        updateSvcHints();
      })
      .catch(function() {});
  }
}

async function submitService(e) {
  e.preventDefault();
  const btn = document.getElementById('submitSvcBtn');
  const msg = document.getElementById('svcFormMessage');

  const typeVal  = document.getElementById('svcType').value.trim();
  const dateVal  = document.getElementById('svcDate').value;
  const descVal  = document.getElementById('svcDesc').value.trim();
  const kmRaw    = document.getElementById('svcMileage').value.trim();
  const mileage  = kmRaw ? kmRaw.replace(/\s/g,'').replace('км','').trim() : '';
  const parts    = _num(document.getElementById('svcPartsCost').value);
  const delivery = _num(document.getElementById('svcDelivery').value);
  const work     = _num(document.getElementById('svcWorkCost').value);
  const total    = (work||0) + (parts||0) + (delivery||0);

  let dateFormatted = '';
  if (dateVal) {
    const [y,m,d] = dateVal.split('-');
    dateFormatted = d+'.'+m+'.'+y;
  }

  const errors = [];
  if (!typeVal)       errors.push('выберите тип работ');
  if (!descVal)       errors.push('введите описание');
  if (!dateFormatted) errors.push('укажите дату');
  if (!mileage || !(_num(mileage) > 0)) errors.push('введите пробег');
  [['работа',work],['запчасти',parts],['доставка',delivery]].forEach(function(x){
    if (!isNaN(x[1]) && x[1] < 0) errors.push(x[0] + ' не может быть отрицательной');
  });
  if (!((work||0) + (parts||0) + (delivery||0) > 0)) errors.push('сумма должна быть больше 0');

  if (errors.length) {
    msg.style.display = 'block';
    msg.className = 'form-message error';
    msg.textContent = '\u2715 ' + errors.join(', ');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Отправка...';
  msg.style.display = 'none';

  const params = new URLSearchParams({
    action:      'addService',
    type:        typeVal,
    description: descVal,
    mileage:     mileage,
    date:        dateFormatted,
    delivery:    delivery||0,
    partsCost:   parts||0,
    workCost:    work||0,
    total:       total,
  });

  try {
    const res = await _fetchT(GAS_POST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: params.toString()
    });
    if (!res.ok) throw new Error('\u041e\u0448\u0438\u0431\u043a\u0430 \u0441\u0435\u0442\u0438: ' + res.status);
    const result = await res.json();

    msg.style.display = 'block';
    msg.className = 'form-message ' + (result.success ? 'success' : 'error');
    msg.textContent = (result.success ? '\u2713 ' : '\u2715 ') + result.message;

    if (result.success) {
      setSvcCat('Масло');
      document.getElementById('svcDesc').value      = '';
      document.getElementById('svcPartsCost').value = '';
      document.getElementById('svcDelivery').value  = '';
      document.getElementById('svcWorkCost').value  = '';
      updateSvcTotal();
      document.getElementById('svcTotal').textContent = '0';
      _invalidate(['service','tco','home']);
    }
  } catch(err) {
    msg.style.display = 'block';
    msg.className = 'form-message error';
    msg.textContent = '\u2715 ' + err.message;
  }

  btn.disabled = false;
  btn.textContent = 'Сохранить обслуживание';
}


// ── GAS vs BENZIN CARD UPDATE ─────────────────────────────────────────────────



// ── SERVICE: один период на все карточки, сроки всегда текущие ──
function _svcEsc(s) {
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function _svcWord(n, forms) {
  var a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}
var SVC_CATS_ALL = [
  {key:'to',      lbl:'Плановое ТО', color:'#0a84ff', path:'<path d="M12 2.7l5.7 5.7a8 8 0 1 1-11.4 0z"/>'},
  {key:'repair',  lbl:'Ремонт',      color:'#ff9500', path:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'},
  {key:'tires',   lbl:'Шины',        color:'#30d158', path:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>'},
  {key:'parts',   lbl:'Запчасти',    color:'#af52de', path:'<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>'},
  {key:'other',   lbl:'Прочее',      color:'#6e6e76', path:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>'}
];
function _svcCatKey(type) {
  var t = (type || '').toLowerCase();
  if (t.includes('переобув') || t.includes('шин') || t.includes('резин')) return 'tires';
  if (t.includes('покупка') || t.includes('запча') || t.includes('расходник')) return 'parts';
  if (t.includes('ремонт') || t.includes('тормоз') || t.includes('электрик') || t.includes('кузов')) return 'repair';
  if (t.includes('плановое') || t.includes('обслуживание') || t === 'то' || t.includes('масло') ||
      t.includes('фильтр') || t.includes('гбо') || t.includes('газ') || t.includes('кпп')) return 'to';
  return 'other';
}
function _svcCat(key) {
  return SVC_CATS_ALL.filter(function(c){ return c.key === key; })[0] || SVC_CATS_ALL[4];
}
function _svcShortTitle(s) {
  var txt = String(s.description || s.type || 'Обслуживание').replace(/\s+/g, ' ').trim();
  var cut = txt.split(/\s*[:;]\s*|\s+—\s+|\s+-\s+|\s*\(/)[0].trim();
  if (cut.length >= 12) txt = cut;
  if (txt.length > 44) {
    var short = txt.slice(0, 44);
    var sp = short.lastIndexOf(' ');
    txt = (sp > 20 ? short.slice(0, sp) : short).trim() + '…';
  }
  return txt || 'Обслуживание';
}

function renderService(data) {
  if (!Array.isArray(data)) return;
  window._svcData = data;
  window._activeSvcYear = window._activeSvcYear || localStorage.getItem('svc_year') || 'all';
  window._activeSvcCat = window._activeSvcCat || 'all';
  if (!SVC_CATS_ALL.some(function(c){ return c.key === window._activeSvcCat; }) && window._activeSvcCat !== 'all') {
    window._activeSvcCat = 'all';
  }
  var ccy = 'zł';
  window._svcCcy = ccy;

  var yearsSet = {};
  data.forEach(function(i){ var d = parseCustomDate(i.date); if (!isNaN(d.getTime()) && d.getFullYear() > 2000) yearsSet[d.getFullYear()] = 1; });
  var years = Object.keys(yearsSet).map(Number).sort(function(a,b){ return b - a; });
  var year = window._activeSvcYear;
  if (year !== 'all' && years.indexOf(parseInt(year)) < 0) year = window._activeSvcYear = 'all';
  var period = year === 'all' ? data.slice()
    : data.filter(function(i){ return parseCustomDate(i.date).getFullYear() === parseInt(year); });
  var chartYear = year === 'all' ? new Date().getFullYear() : parseInt(year);

  var segHTML = '<div class="ios-seg period-seg" id="svcYearSeg">' +
    '<div class="ios-seg-btn' + (year === 'all' ? ' active' : '') + '" data-year="all">За всё время</div>' +
    years.map(function(y){ return '<div class="ios-seg-btn' + (year == y ? ' active' : '') + '" data-year="' + y + '">' + y + '</div>'; }).join('') + '</div>';

  if (DOM.headerSub) {
    DOM.headerSub.style.display = '';
    DOM.headerSub.textContent = period.length + ' ' + _svcWord(period.length, ['запись','записи','записей']) +
      (year === 'all' ? '' : ' · ' + year);
  }

  // Ближайшие сроки: всегда текущие, просроченные первыми
  var home = {};
  try { var hc = readCache('home'); home = (hc && hc.data) ? hc.data : {}; } catch(e) {}
  var dlDefs = [
    {name:'Масло КПП', raw:(home.nextGearboxOilChangeKm!==null&&home.nextGearboxOilChangeKm!==undefined?home.nextGearboxOilChangeKm:home.nextGearboxOilChange), unit:'км', clr:'#ff3b30', path:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'},
    {name:'Диагностика', raw:(home.nextDiagnosticKm!==null&&home.nextDiagnosticKm!==undefined?home.nextDiagnosticKm:home.nextDiagnostic), unit:'км', clr:'#ff3b30', path:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>'},
    {name:'Масло двигателя', raw:(home.nextOilChangeKm!==null&&home.nextOilChangeKm!==undefined?home.nextOilChangeKm:home.nextOilChange), unit:'км', clr:'#ff9500', path:'<path d="M12 2.7l5.7 5.7a8 8 0 1 1-11.4 0z"/>', warnBelow:2000},
    {name:'Обслуживание газа', raw:(home.gasServiceDueKm!==null&&home.gasServiceDueKm!==undefined?home.gasServiceDueKm:home.gasServiceDue), unit:'км', clr:'#0a84ff', path:'<path d="M3 22V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14"/><path d="M3 22h18"/>'},
    {name:'Страховка', raw:(home.insuranceDaysLeft!==null&&home.insuranceDaysLeft!==undefined?home.insuranceDaysLeft:home.insuranceEnds), unit:'days', clr:'#30d158', path:'<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z"/>'}
  ];
  var dlRows = dlDefs.map(function(d, idx) {
    if (d.raw === undefined || d.raw === null || d.raw === '') return null;
    var n = parseFloat(String(d.raw).replace(/\s/g, ''));
    var over = isNaN(n) || n < 0 || String(d.raw).toLowerCase().includes('просроч');
    var val;
    if (over) val = '<span style="color:#ff3b30;font-weight:600">Просрочено</span>';
    else if (d.unit === 'days') val = '<span style="color:#6e6e76">' + _fFmt(Math.round(n)) + ' ' + _svcWord(Math.round(n), ['день','дня','дней']) + '</span>';
    else if (n < 1000) val = '<span style="color:#ff3b30;font-weight:600">' + _fFmt(Math.round(n)) + ' км</span>';
    else if (n < 3000) val = '<span style="color:#ff9500;font-weight:600">' + _fFmt(Math.round(n)) + ' км</span>';
    else val = '<span style="color:#6e6e76">' + _fFmt(Math.round(n)) + ' км</span>';
    return {over:over, idx:idx, html:
      '<div class="row"><div class="rem-row-icon" style="color:' + (over ? '#ff3b30' : d.clr) + '">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' + d.path + '</svg></div>' +
      '<div class="row-body"><div class="row-title">' + d.name + '</div></div>' +
      '<div class="row-right">' + val + '</div></div>'};
  }).filter(Boolean).sort(function(a,b){ return (b.over - a.over) || (a.idx - b.idx); });
  var deadlinesHTML = dlRows.length
    ? '<div class="slbl">Ближайшие сроки · всегда текущие</div><div class="group svc-deadlines" id="svcDeadlines">' +
      dlRows.map(function(r){ return r.html; }).join('') + '</div>'
    : '<div class="slbl">Ближайшие сроки · всегда текущие</div><div class="group svc-deadlines" id="svcDeadlines">' +
      '<div class="empty-state"><div class="empty-state-title">Загружаю сроки…</div></div></div>';

  // Итого и три цифры за период
  var total = period.reduce(function(s,i){ return s + (parseFloat(i.total) || 0); }, 0);
  var count = period.length;
  var paidCount = period.filter(function(i){ return (parseFloat(i.total)||0) > 0; }).length;
  var avgCost = paidCount ? total / paidCount : 0;
  var now = new Date(), curYear = now.getFullYear(), curMonth = now.getMonth() + 1;
  var monthsSpan;
  var _monthsWithData = {};
  period.forEach(function(i){ var d=parseCustomDate(i.date); if(!isNaN(d.getTime())) _monthsWithData[d.getFullYear()+'-'+d.getMonth()]=1; });
  if (year === 'all') {
    var _ds = period.map(function(i){ return parseCustomDate(i.date); }).filter(function(d){ return !isNaN(d.getTime()); });
    if (_ds.length) {
      var _mn = new Date(Math.min.apply(null,_ds)), _mx = new Date(Math.max.apply(null,_ds));
      monthsSpan = Math.max(1, (_mx.getFullYear()-_mn.getFullYear())*12 + (_mx.getMonth()-_mn.getMonth()) + 1);
    } else monthsSpan = 1;
  } else if (parseInt(year) === curYear) monthsSpan = Math.max(1, curMonth);
  else {
    var _yds = period.map(function(i){ return parseCustomDate(i.date); }).filter(function(d){ return !isNaN(d.getTime()); });
    var _firstM = _yds.length ? Math.min.apply(null,_yds.map(function(d){return d.getMonth();})) : 0;
    monthsSpan = Math.max(1, 12 - _firstM);
  }
  var perMonth = total / monthsSpan;

  var gaps = [], withKm = period.filter(function(i){ return _num(i.mileage) > 0; })
    .sort(function(a,b){ return _num(a.mileage) - _num(b.mileage); });
  for (var gi = 1; gi < withKm.length; gi++) {
    var g = _num(withKm[gi].mileage) - _num(withKm[gi-1].mileage);
    if (g > 0 && g < 50000) gaps.push(g);
  }
  var avgGap = gaps.length ? Math.round(gaps.reduce(function(s,v){ return s + v; }, 0) / gaps.length) : null;

  var MON = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  var lastSub = count + ' ' + _svcWord(count, ['запись','записи','записей']);
  if (count) {
    var lastDate = period.reduce(function(l,i){ var d = parseCustomDate(i.date); return (!isNaN(d.getTime()) && d > l) ? d : l; }, new Date(0));
    if (lastDate.getTime() > 0) {
      lastSub += ' · последний ' + lastDate.getDate() + ' ' + MON[lastDate.getMonth()] +
        (lastDate.getFullYear() !== curYear ? ' ' + lastDate.getFullYear() : '');
      if (year === 'all' || parseInt(year) === curYear) {
        var diff = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) -
          new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate())) / 86400000);
        if (diff === 0) lastSub += ', сегодня';
        else if (diff > 0) lastSub += ', ' + diff + ' ' + _svcWord(diff, ['день','дня','дней']) + ' назад';
      }
    }
  }

  // Расходы по месяцам года периода
  var RU = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
  var months = [];
  for (var m = 1; m <= 12; m++) months.push({m:m, total:0, count:0});
  data.forEach(function(i) {
    var d = parseCustomDate(i.date);
    if (isNaN(d.getTime()) || d.getFullYear() !== chartYear) return;
    months[d.getMonth()].total += parseFloat(i.total) || 0;
    months[d.getMonth()].count++;
  });
  var maxMonth = Math.max.apply(null, months.map(function(x){ return x.total; })) || 1;
  if (!window._svcSelMonth || window._svcSelMonthYear !== chartYear) {
    var defM = chartYear === curYear ? curMonth : 12;
    var withData = months.filter(function(x){ return x.total > 0 || x.count > 0; });
    if (withData.length && (chartYear !== curYear || !months[curMonth-1].count)) {
      defM = withData[withData.length - 1].m;
    }
    window._svcSelMonth = defM;
    window._svcSelMonthYear = chartYear;
  }
  var selM = window._svcSelMonth;
  var barsHTML = months.map(function(x) {
    var isSel = x.m === selM;
    var h = Math.max(3, Math.round(x.total / maxMonth * 100));
    return '<div class="svc-month-col' + (isSel ? ' sel' : '') + '" data-month="' + x.m + '">' +
      '<div class="svc-month-bar" style="height:' + h + '%;background:' + (isSel ? '#0a84ff' : x.total > 0 ? 'rgba(10,132,255,.18)' : 'rgba(120,120,128,.12)') + '"></div></div>';
  }).join('');
  var labelsHTML = months.map(function(x) {
    return '<div class="svc-month-lbl' + (x.m === selM ? ' sel' : '') + '">' + RU[x.m - 1] + '</div>';
  }).join('');
  var selMonthData = months[selM - 1];

  // Категории за период
  var catSums = {}, catTotal = 0;
  period.forEach(function(i) {
    var c = parseFloat(i.total) || 0;
    if (!c) return;
    var k = _svcCatKey(i.type);
    catSums[k] = (catSums[k] || 0) + c;
    catTotal += c;
  });
  var catsHTML = SVC_CATS_ALL.filter(function(c){ return catSums[c.key] > 0; }).map(function(c) {
    var pct = catTotal > 0 ? catSums[c.key] / catTotal * 100 : 0;
    return '<div class="svc-cat-row"><div class="svc-cat-top"><span>' + c.lbl + '</span>' +
      '<span><b>' + _fFmt(Math.round(catSums[c.key])) + ' ' + ccy + '</b> <span class="svc-cat-pct">' + _pctLbl(catSums[c.key], catTotal) + '</span></span></div>' +
      '<div class="svc-cat-track"><div class="svc-cat-fill" style="width:' + Math.max(1,Math.round(pct)) + '%;background:' + c.color + '"></div></div></div>';
  }).join('');

  var cat = window._activeSvcCat;
  var histTypes = [{key:'all', lbl:'Все типы'}].concat(SVC_CATS_ALL.map(function(c){ return {key:c.key, lbl:c.lbl}; }));
  var histTypesHTML = histTypes.map(function(t) {
    return '<span data-scat="' + t.key + '" class="' + (cat === t.key ? 'active' : '') + '">' + t.lbl + '</span>';
  }).join('');

  DOM.pageContent.innerHTML =
    '<div class="anim">' +
      segHTML +
      deadlinesHTML +
      '<div class="hero">' +
        '<div class="hero-lbl">' + (year === 'all' ? 'ВСЕГО НА ОБСЛУЖИВАНИЕ · ЗА ВСЁ ВРЕМЯ' : 'ОБСЛУЖИВАНИЕ · ' + year + ' ГОД') + '</div>' +
        '<div class="hero-val">' + _fFmt(Math.round(total)) + '<span class="hero-unit"> ' + ccy + '</span></div>' +
        '<div class="hero-sub">' + lastSub + '</div>' +
      '</div>' +
      '<div class="mini-grid mini-grid-3">' +
        '<div class="mini"><div class="mini-val">' + _fFmt(Math.round(avgCost)) + '<span class="u"> ' + ccy + '</span></div><div class="mini-sub">средний чек, платные записи</div></div>' +
        '<div class="mini"><div class="mini-val">' + _fFmt(Math.round(perMonth)) + '<span class="u"> ' + ccy + '</span></div><div class="mini-sub">в месяц</div></div>' +
        '<div class="mini"><div class="mini-val">' + (avgGap ? _fFmt(avgGap) : '—') + '</div><div class="mini-sub">км между записями</div></div>' +
      '</div>' +
      '<div class="group svc-months-card">' +
        '<div class="fuel-months-head"><span>Расходы по месяцам · ' + chartYear + '</span><span class="fuel-months-year">график за ' + chartYear + ' год</span></div>' +
        '<div class="svc-sel-month" id="svcSelMonth"><b>' + RU[selM - 1] + '</b> · ' + _fFmt(Math.round(selMonthData.total)) + ' ' + ccy +
          ' <span>на обслуживание</span></div>' +
        '<div class="svc-months">' + barsHTML + '</div>' +
        '<div class="svc-month-labels">' + labelsHTML + '</div>' +
      '</div>' +
      (catsHTML ? '<div class="slbl">Куда уходят деньги · тот же период</div>' +
        '<div class="group svc-cats">' + catsHTML + '</div>' : '') +
      '<div class="fuel-hist-head"><span>История · тот же период</span>' +
        '<span class="fuel-hist-types svc-hist-types" id="svcHistTypes">' + histTypesHTML + '</span></div>' +
      '<div class="search-wrap fuel-search">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text2)" stroke-width="2.5" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
        '<input type="text" id="svcSearch" placeholder="Поиск по описанию, типу…" oninput="_applySvcFilters()">' +
        '<svg id="svcSearchClear" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text2)" stroke-width="2.5" stroke-linecap="round" style="cursor:pointer;display:none" onclick="document.getElementById(\'svcSearch\').value=\'\';_applySvcFilters()"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
      '</div>' +
      '<div class="group fuel-hist" id="svcTimeline"></div>' +
      '<div id="svcHistMore"></div>' +
    '</div>';

  if (!window._svcHistShown) window._svcHistShown = 20;

  document.querySelectorAll('#svcYearSeg .ios-seg-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      window._activeSvcYear = this.dataset.year; try{localStorage.setItem('svc_year',window._activeSvcYear);}catch(e){}
      window._svcHistShown = 20;
      window._svcSelMonth = null;
      window._svcSelMonthYear = null;
      renderService(window._svcData);
    });
  });
  document.querySelectorAll('.svc-month-col').forEach(function(col) {
    col.addEventListener('click', function() {
      var mm = parseInt(col.dataset.month);
      window._svcSelMonth = mm;
      document.querySelectorAll('.svc-month-col').forEach(function(c, i) {
        var sel = i + 1 === mm;
        c.classList.toggle('sel', sel);
        var bar = c.querySelector('.svc-month-bar');
        if (bar) bar.style.background = sel ? '#0a84ff' : (months[i].total > 0 ? 'rgba(10,132,255,.18)' : 'rgba(120,120,128,.12)');
      });
      document.querySelectorAll('.svc-month-lbl').forEach(function(c, i) {
        c.classList.toggle('sel', i + 1 === mm);
      });
      var el = document.getElementById('svcSelMonth');
      if (el) el.innerHTML = '<b>' + RU[mm - 1] + '</b> · ' + _fFmt(Math.round(months[mm - 1].total)) + ' ' + ccy +
        ' <span>на обслуживание</span>';
    });
  });
  document.querySelectorAll('#svcHistTypes span').forEach(function(el) {
    el.addEventListener('click', function() {
      window._activeSvcCat = el.dataset.scat;
      window._svcHistShown = 20;
      document.querySelectorAll('#svcHistTypes span').forEach(function(x){ x.classList.toggle('active', x === el); });
      _applySvcFilters();
    });
  });
  _applySvcFilters();
  var _hc = readCache('home');
  if (!_hc || _hc.stale || !dlRows.length) {
    _fetchT(GAS_BASE_URL + '?page=home').then(function(r){ return r.ok ? r.json() : null; })
      .then(function(fresh){
        if (!fresh || typeof fresh !== 'object') return;
        writeCache('home', fresh);
        if ((getQueryParam('page')||'') === 'service') renderService(window._svcData);
      }).catch(function(){});
  }
}

function _applySvcFilters() {
  var q = ((document.getElementById('svcSearch') || {}).value || '').trim().toLowerCase();
  var clearBtn = document.getElementById('svcSearchClear');
  if (clearBtn) clearBtn.style.display = q ? 'block' : 'none';
  if (window._svcSearchQ !== q) { window._svcSearchQ = q; window._svcHistShown = 20; }
  var data = window._svcData || [], list = data.slice();
  var year = window._activeSvcYear || 'all';
  if (year !== 'all') list = list.filter(function(s){ return parseCustomDate(s.date).getFullYear() === parseInt(year); });
  var cat = window._activeSvcCat || 'all';
  if (cat !== 'all') list = list.filter(function(s){ return _svcCatKey(s.type) === cat; });
  if (q) list = list.filter(function(s) {
    return (s.description || '').toLowerCase().includes(q) ||
           (s.type || '').toLowerCase().includes(q) ||
           (s.date || '').includes(q);
  });
  list.sort(function(a,b){ return parseCustomDate(b.date) - parseCustomDate(a.date); });
  var shown = window._svcHistShown || 20;
  var ccy = window._svcCcy || 'zł';
  var MON = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  var curYear = new Date().getFullYear();
  var rows = list.slice(0, shown).map(function(s) {
    var c = _svcCat(_svcCatKey(s.type));
    var d = parseCustomDate(s.date);
    var dateLbl = isNaN(d.getTime()) ? (s.date || '—')
      : d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== curYear ? ' ' + d.getFullYear() : '');
    var kmN = _num(s.mileage);
    var meta = [dateLbl];
    if (kmN > 0) meta.push(_fFmt(Math.round(kmN)) + ' км');
    meta.push(c.lbl);
    var sum = parseFloat(s.total);
    return '<div class="fuel-hist-row">' +
      '<span class="fuel-hist-ico" style="color:' + c.color + '">' +
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' + c.path + '</svg></span>' +
      '<span class="fuel-hist-body"><span class="fuel-hist-date svc-hist-title">' + _svcEsc(_svcShortTitle(s)) + '</span>' +
      '<span class="fuel-hist-meta">' + _svcEsc(meta.join(' · ')) + '</span></span>' +
      '<b class="svc-hist-sum">' + (sum > 0 ? _fFmt(sum, 2) + ' ' + ccy : '—') + '</b>' +
    '</div>';
  }).join('');
  var el = document.getElementById('svcTimeline');
  if (el) el.innerHTML = rows || _emptyState('Нет записей за выбранный период','Выбери другой период сверху');
  var more = document.getElementById('svcHistMore');
  if (more) {
    more.innerHTML = list.length > shown
      ? '<button class="fuel-more-btn" id="svcMoreBtn">Показать ещё</button>' : '';
    var btn = document.getElementById('svcMoreBtn');
    if (btn) btn.addEventListener('click', function() {
      window._svcHistShown = shown + 20;
      _applySvcFilters();
    });
  }
}


// ── SETTINGS ───────────────────────────────────────────
function renderSettings(data) {
  const count  = Array.isArray(data) ? data.length : (data ? Object.keys(data).length : 0);
  const layout = getHomeLayout();

  // Цвета для layout-editor
  const COLORS = {
    oil:'#ff9500',diag:'#007aff',insur:'#ff3b30',gbo:'#34c759',kpp:'#5856d6',
    to:'#007aff',fuel_week:'#ff9500',total:'#34c759',last_fuel:'#ff6b00',
    spark:'#007aff',quick:'#34c759'
  };

  // Данные из кэша главной — для "осталось X км/дн"
  var home = {};
  try { const _hc = readCache('home'); home = (_hc && _hc.data) ? _hc.data : {}; } catch(e){}

  // Данные авто из кэша настроек
  var c = {};
  try { c = JSON.parse(localStorage.getItem('car_settings') || '{}'); } catch(e){}

  // ── Helpers ─────────────────────────────────────────

  // Цветной кружок с SVG (как в layout editor)
  function accIcon(color, svgPath) {
    return '<div style="width:34px;height:34px;display:flex;align-items:center;justify-content:center;flex-shrink:0">' +
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="' + color + '" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + svgPath + '</svg></div>';
  }

  // Бейдж "осталось" — зелёный/оранжевый/красный
  function badge(val, unit) {
    if (!val && val !== 0) return '';
    var n = parseInt(val);
    var cls = n < 1000 ? 'red' : n < 3000 ? 'orange' : 'green';
    return ' <span class="acc-badge acc-badge-' + cls + '">' + val + unit + '</span>';
  }

  // Бейдж для дней страховки
  function badgeDays(val) {
    if (!val && val !== 0) return '';
    var n = parseInt(val);
    var cls = n < 30 ? 'red' : n < 60 ? 'orange' : 'green';
    return ' <span class="acc-badge acc-badge-' + cls + '">' + val + ' дн.</span>';
  }

  // Инпут — текст слева
  function inp(id, label, type, placeholder, val) {
    return '<div class="form-row">' +
      '<label class="form-lbl">' + label + '</label>' +
      '<input class="form-inp cs-inp" id="' + id + '" type="' + (type||'text') + '" ' +
      'placeholder="' + placeholder + '" value="' + (val||'') + '">' +
      '</div>';
  }

  // Инпут с кнопкой копирования
  function inpCopy(id, label, placeholder, val) {
    return '<div class="form-row cs-copy-row">' +
      '<label class="form-lbl" style="flex-shrink:0">' + label + '</label>' +
      '<div class="cs-copy-wrap">' +
        '<input class="form-inp cs-inp cs-copy-inp" id="' + id + '" type="text" ' +
        'placeholder="' + placeholder + '" value="' + (val||'') + '" readonly>' +
        '<button class="cs-copy-btn" onclick="_copyField(\'' + id + '\')" title="Скопировать">' +
          _copyIcon() +
        '</button>' +
      '</div></div>';
  }

  // Select
  function sel(id, label, options, selected) {
    var opts = options.map(function(o){
      return '<option value="' + o + '"' + (selected===o?' selected':'') + '>' + o + '</option>';
    }).join('');
    return '<div class="form-row"><label class="form-lbl">' + label + '</label>' +
      '<select class="cs-inp form-select" id="' + id + '">' + opts + '</select></div>';
  }

  // Аккордеон
  function acc(id, iconHtml, title, subHtml, fields) {
    return '<div class="acc-section" id="acc-' + id + '">' +
      '<div class="acc-header" onclick="_accToggle(\'' + id + '\')">' +
        iconHtml +
        '<div class="acc-title-wrap">' +
          '<div class="acc-title">' + title + '</div>' +
          '<div class="acc-sub" id="acc-sub-' + id + '">' + subHtml + '</div>' +
        '</div>' +
        '<svg class="acc-chevron" id="acc-chv-' + id + '" width="16" height="16" viewBox="0 0 24 24" ' +
        'fill="none" stroke="var(--text3)" stroke-width="2.5" stroke-linecap="round">' +
        '<polyline points="6 9 12 15 18 9"/></svg>' +
      '</div>' +
      '<div class="acc-body" id="acc-body-' + id + '" style="display:none">' +
        '<div class="form-group-box" style="margin:0">' + fields + '</div>' +
      '</div></div>';
  }

  // ── Иконки для секций ────────────────────────────────
  var ICONS = {
    car:  accIcon('#007aff', '<rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 4v4h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>'),
    docs: accIcon('#5856d6', '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>'),
    oil:  accIcon('#ff9500', '<path d="M3 3h18v4H3z"/><path d="M3 7l2 14h14l2-14"/><path d="M12 11v6"/><path d="M9 11v6"/><path d="M15 11v6"/>'),
    kpp:  accIcon('#ff6b00', '<circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path d="M4.93 4.93a10 10 0 0 0 0 14.14"/>'),
    diag: accIcon('#34c759', '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'),
    gbo:  accIcon('#30b0c7', '<path d="M14 11h1a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0v-7l-3-3"/><path d="M4 20v-14a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14"/><path d="M3 20l12 0"/><path d="M4 11l10 0"/>'),
    cur:  accIcon('#ff3b30', '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6"/>'),
  };

  // ── Умные подзаголовки ───────────────────────────────
  function subCar() {
    return c.carName || '';
  }
  function subDocs() {
    var parts = [];
    if (c.insuranceEnd) parts.push('страховка до ' + c.insuranceEnd);
    if (home.insuranceEnds) parts.push('осталось ' + home.insuranceEnds + ' дн.');
    return parts.join(' · ');
  }
  function subOil() {
    var parts = [];
    if (c.oilLast) parts.push('замена ' + Number(c.oilLast).toLocaleString('ru') + ' км');
    if (home.nextOilChange) parts.push('осталось ' + (function(v){var n=parseFloat(String(v).replace(/\s/g,''));return isNaN(n)?'':Math.round(n).toLocaleString('ru')+' км';})(home.nextOilChange));
    return parts.join(' · ');
  }
  function subKpp() {
    var parts = [];
    if (c.kppLast) parts.push('замена ' + Number(c.kppLast).toLocaleString('ru') + ' км');
    if (home.nextGearboxOilChange) parts.push((function(v){var n=parseFloat(String(v).replace(/\s/g,''));return isNaN(n)?'Просрочено':'осталось '+Math.round(n).toLocaleString('ru')+' км';})(home.nextGearboxOilChange));
    return parts.join(' · ');
  }
  function subDiag() {
    var parts = [];
    if (c.diagLast) parts.push('диагн. ' + Number(c.diagLast).toLocaleString('ru') + ' км');
    if (home.nextDiagnostic) parts.push((function(v){var n=parseFloat(String(v).replace(/\s/g,''));return isNaN(n)?'Просрочено':'осталось '+Math.round(n).toLocaleString('ru')+' км';})(home.nextDiagnostic));
    return parts.join(' · ');
  }
  function subGbo() {
    var parts = [];
    if (c.gboDate) parts.push('установлена ' + c.gboDate);
    if (home.gasServiceDue) parts.push('до обсл. ' + Number(home.gasServiceDue).toLocaleString('ru') + ' км');
    return parts.join(' · ');
  }
  function subCur() {
    return (c.currency||'PLN') + ' → ' + (c.currency2||'UAH');
  }

  // ── Layout drag-group builder ────────────────────────
  function buildGroup(title, items, gid, showReset) {
    var h = (title
      ? '<div class="layout-group-header"><div class="slbl">' + title + '</div>' +
        (showReset ? '<button class="layout-reset-btn" onclick="_layoutReset()">Сбросить всё</button>' : '') +
        '</div>'
      : '') +
      '<div class="layout-group-wrap"><div id="' + gid + '">';
    items.forEach(function(item) {
      var clr = COLORS[item.id] || '#8e8e93';
      h += '<div class="layout-item" data-id="' + item.id + '">' +

        '<div class="layout-item-icon">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="' + clr + '" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="5"/></svg>' +
        '</div>' +
        '<div class="layout-item-name">' + item.label + '</div>' +
        '<label style="position:relative;display:inline-block;width:51px;height:31px;flex-shrink:0">' +
          '<input type="checkbox" class="ios-toggle layout-toggle" data-id="' + item.id + '" data-gid="' + gid + '"' + (item.enabled ? ' checked' : '') + '>' +
        '</label></div>';
    });
    return h + '</div></div>';
  }

  // ── DOM ──────────────────────────────────────────────
  DOM.pageContent.innerHTML =
    '<div class="anim">' +
    '<div class="slbl">Данные автомобиля</div>' +
    '<div class="acc-list">' +

    acc('car',  ICONS.car,  'Автомобиль',          subCar(),
      inp('cs_carName',      'Название',              'text',   'Toyota Auris', c.carName) +
      inp('cs_purchaseDate', 'Дата покупки',           'text',   '16.05.2024',   c.purchaseDate) +
      inp('cs_startMileage', 'Пробег при покупке, км', 'number', '150000',       c.startMileage)) +

    acc('docs', ICONS.docs, 'Документы',            subDocs(),
      inpCopy('cs_vin',         'VIN-код',               'JTDKW923900…',  c.vin) +
      inpCopy('cs_regNum',      'Рег. номера',             'WN 12345',      c.regNum) +
      inpCopy('cs_insuranceNum','Номер полиса',            '№',             c.insuranceNum) +
      inp('cs_insuranceEnd', 'Страховка до',           'text',   '16.05.2026',    c.insuranceEnd)) +

    acc('oil',  ICONS.oil,  'Масло двигателя',      subOil(),
      inp('cs_oilLast',     'Последняя замена, км', 'number', '281664', c.oilLast) +
      inp('cs_oilInterval', 'Интервал, км',          'number', '12000',  c.oilInterval)) +

    acc('kpp',  ICONS.kpp,  'Масло КПП / АКПП',     subKpp(),
      inp('cs_kppLast',     'Последняя замена, км', 'number', '232078', c.kppLast) +
      inp('cs_kppInterval', 'Интервал, км',          'number', '80000',  c.kppInterval)) +

    acc('diag', ICONS.diag, 'Плановая диагностика', subDiag(),
      inp('cs_diagLast',     'Последняя, км', 'number', '283000', c.diagLast) +
      inp('cs_diagInterval', 'Интервал, км',  'number', '10000',  c.diagInterval)) +

    acc('gbo',  ICONS.gbo,  'ГБО',                  subGbo(),
      inp('cs_gboDate',     'Дата установки',      'text',   '14.06.2024', c.gboDate) +
      inp('cs_gboLast',     'Последнее обсл., км', 'number', '285250',     c.gboLast) +
      inp('cs_gboInterval', 'Интервал, км',         'number', '10000',      c.gboInterval)) +

    acc('cur',  ICONS.cur,  'Валюта',               'везде zł, без конвертации',
      '<div class="form-row"><span class="form-lbl">Валюта журнала</span>' +
      '<span style="color:#6e6e76">zł во всех разделах, суммы не пересчитываются</span></div>' +
      '<input type="hidden" id="cs_currency" value="PLN">' +
      '<input type="hidden" id="cs_currency2" value="' + (c.currency2 || 'UAH') + '">') +

    '</div>' +
    '<div id="csMsg" class="cs-msg"></div>' +
    '<button class="ios-btn-primary" id="csSaveBtn" disabled style="opacity:.5" onclick="saveCarSettings()">' +
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="vertical-align:-3px;margin-right:6px">' +
        '<polyline points="20 6 9 17 4 12"/>' +
      '</svg>Применить изменения</button>' +

    '<div class="layout-group-header" style="margin-top:28px;margin-bottom:4px">' +
      '<div class="slbl" style="margin:0">Настройка главной страницы</div>' +
      '<button class="layout-reset-btn" onclick="_layoutReset()">Сбросить всё</button>' +
    '</div>' +
    '<p class="settings-hint">Тоггл — скрыть или показать блок на главной. Порядок блоков фиксированный.</p>' +
    buildGroup('Ближайшие сроки', layout.reminders, 'lg-reminders', false) +
    buildGroup('Секции',          layout.sections,   'lg-sections',   false) +

    '<div class="layout-group-header" style="margin-top:28px;margin-bottom:4px">' +
      '<div class="slbl" style="margin:0">Настройка раздела Расходы</div>' +
      '<button class="layout-reset-btn" onclick="_tcoLayoutReset()">Сбросить всё</button>' +
    '</div>' +
    '<p class="settings-hint">Тоггл — скрыть или показать блок в расходах. Порядок блоков фиксированный.</p>' +
    buildGroup('', getTcoLayout(), 'lg-tco', false) +

    '<div class="slbl" style="margin-top:24px">О приложении</div>' +
    '<div class="group">' +
      '<div class="row"><div class="row-body"><div class="row-title">Версия</div></div><div class="row-right"><div class="row-val">' + ((document.querySelector('script[src*="script.js"]')||{}).src||'').split('v=')[1] + '</div></div></div>' +
      (function(){ var svc=readCache('service'); var n=svc&&Array.isArray(svc.data)?svc.data.length:'—'; return '<div class="row"><div class="row-body"><div class="row-title">Записей обслуживания</div></div><div class="row-right"><div class="row-val">'+n+'</div></div></div>'; })() +
      '<div class="row" style="cursor:pointer" onclick="_clearCacheConfirm(event)"><div class="row-body"><div class="row-title" style="color:var(--red)">Очистить кэш</div><div class="row-sub">Данные перезагрузятся при следующем открытии</div></div></div>' +
    '</div></div>';

  // Layout toggles
  document.querySelectorAll('.layout-toggle').forEach(function(chk) {
    chk.addEventListener('change', function() {
      var id=this.dataset.id, gid=this.dataset.gid;
      var key=gid==='lg-reminders'?'reminders':gid==='lg-minicards'?'minicards':'sections';
      var lay=getHomeLayout();
      var it=lay[key].find(function(x){return x.id===id;});
      if(it) it.enabled=this.checked;
      saveHomeLayout(lay);
    });
  });
  // Layout toggles — home + TCO unified
  document.querySelectorAll('.layout-toggle').forEach(function(chk) {
    chk.addEventListener('change', function() {
      var id = this.dataset.id, gid = this.dataset.gid;
      if (gid === 'lg-tco') {
        var lay = getTcoLayout();
        var it = lay.find(function(x){ return x.id === id; });
        if (it) it.enabled = this.checked;
        saveTcoLayout(lay);
      } else {
        var key = gid === 'lg-reminders' ? 'reminders' : gid === 'lg-minicards' ? 'minicards' : 'sections';
        var lay = getHomeLayout();
        var it = lay[key].find(function(x){ return x.id === id; });
        if (it) it.enabled = this.checked;
        saveHomeLayout(lay);
      }
    });
  });


  _loadCarSettingsFromSheet();
}

// ── РАСХОДЫ: лёгкий раздел, один период на все карточки ─────────────────────
// Источник данных: GAS ?page=tco (totalCost, totalDistance, costPerKm,
// categories, byYear, monthlyByYear, lastInsuranceCost, avgServicePerYear)
// + заправки из кэша fuel (поля date, distance, mileage, fuelType,
// fuelConsumption, pricePerLiter); если кэша нет — один фоновый запрос
// GAS ?page=fuel, как было раньше. Новых эндпоинтов не добавляется.

function _tcoYearKm(year) {
  var fc = readCache('fuel');
  if (!fc || !fc.data || !Array.isArray(fc.data)) return 0;
  var fills = fc.data.filter(function(e){
    var d = parseCustomDate(e.date);
    return !isNaN(d.getTime()) && d.getFullYear() === year;
  });
  var km = fills.reduce(function(s,e){ return s + (parseFloat(e.distance) || 0); }, 0);
  if (km < 500) {
    var withM = fills.filter(function(e){ return parseFloat(String(e.mileage || '').replace(/\s/g,'')) > 0; });
    if (withM.length >= 2) {
      withM.sort(function(a,b){ return parseCustomDate(a.date) - parseCustomDate(b.date); });
      var km1 = parseFloat(String(withM[0].mileage).replace(/\s/g,''));
      var km2 = parseFloat(String(withM[withM.length-1].mileage).replace(/\s/g,''));
      if (km2 > km1) km = km2 - km1;
    }
  }
  return Math.round(km);
}

function renderTCO(data) {
  if (!data || !data.success) {
    DOM.pageContent.innerHTML =
      '<div class="error-card">'+
        '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--red)" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'+
        '<p class="error-title">Ошибка загрузки</p>'+
        '<p class="error-sub">'+((data&&data.error)||'Нет данных')+'</p>'+
        '<button class="ios-btn-primary" onclick="loadData()">Повторить</button>'+
      '</div>';
    return;
  }
  if (!data.byYear || Object.keys(data.byYear).length === 0) {
    if (!window._tcoEmptyRetried) {
      window._tcoEmptyRetried = true;
      localStorage.removeItem('cache_v2_tco');
      loadData();
      return;
    }
    DOM.pageContent.innerHTML = '<div class="error-card" style="display:flex">' +
      '<p class="error-title">Нет данных о расходах</p>' +
      '<p class="error-sub">Сервер вернул пустой список лет.</p>' +
      '<button class="ios-btn-primary" onclick="window._tcoEmptyRetried=false;localStorage.removeItem(\'cache_v2_tco\');loadData()">Повторить</button></div>';
    return;
  }
  window._tcoEmptyRetried = false;
  window._tcoData = data;
  window._activeTcoYear = window._activeTcoYear || localStorage.getItem('tco_year') || 'all';
  var ccy = 'zł';
  window._tcoCcy = ccy;

  var years = Object.keys(data.byYear||{}).map(Number).sort(function(a,b){return b-a;});
  if (window._activeTcoYear !== 'all' && years.indexOf(parseInt(window._activeTcoYear)) < 0) {
    window._activeTcoYear = 'all';
  }
  var seg = '<div class="ios-seg period-seg" id="tcoYearSeg">'+
    '<div class="ios-seg-btn'+(window._activeTcoYear==='all'?' active':'')+'" data-year="all">За всё время</div>'+
    years.map(function(y){
      return '<div class="ios-seg-btn'+(window._activeTcoYear==y?' active':'')+'" data-year="'+y+'">'+y+'</div>';
    }).join('')+'</div>';

  DOM.pageContent.innerHTML =
    '<div class="anim">'+ seg +
    '<div id="tcoStatsArea"></div>'+
    '<div id="tcoSavingsArea">'+_buildSavingsCard(data, ccy)+'</div>'+
    '</div>';

  document.querySelectorAll('#tcoYearSeg .ios-seg-btn').forEach(function(btn){
    btn.addEventListener('click', function(){
      window._activeTcoYear = this.dataset.year; try{localStorage.setItem('tco_year',window._activeTcoYear);}catch(e){}
      window._tcoSelMonth = null;
      window._tcoSelMonthYear = null;
      document.querySelectorAll('#tcoYearSeg .ios-seg-btn').forEach(function(c){
        c.classList.toggle('active', c === btn);
      });
      _updateTcoStats();
    });
  });

  _updateTcoStats();
  _initCushionSeg();

  // Нет кэша заправок — подгружаем фоново один раз и пересчитываем
  // пробег года и подушку по реальному пробегу (как было раньше).
  if (!readCache('fuel') && !window._tcoFuelFetching) {
    window._tcoFuelFetching = true;
    fetch(GAS_BASE_URL + '?page=fuel')
      .then(function(r){ return r.json(); })
      .then(function(fuelData){
        window._tcoFuelFetching = false;
        if (!Array.isArray(fuelData) || !fuelData.length) return;
        writeCache('fuel', fuelData);
        if (!document.getElementById('tcoStatsArea')) return;
        _updateTcoStats();
        _cushionRedraw();
      })
      .catch(function(){ window._tcoFuelFetching = false; });
  }
}

function _updateTcoStats() {
  var data = window._tcoData || {};
  var ccy = window._tcoCcy || 'zł';
  var yearSel = window._activeTcoYear || 'all';
  var byYear = data.byYear || {};
  var now = new Date(), curYear = now.getFullYear(), curMonth = now.getMonth() + 1;

  var cat, total;
  if (yearSel === 'all') {
    cat = data.categories || {};
    total = data.totalCost || 0;
  } else {
    var yd = byYear[yearSel] || {};
    cat = {
      fuel: yd.fuel || 0, service: yd.service || 0, tuning: yd.tuning || 0,
      insurance: yd.insurance || 0, taxes: yd.taxes || 0,
      penalties: yd.penalties || 0, other: yd.other || 0
    };
    total = yd.total || 0;
  }

  var chartYear = yearSel === 'all' ? curYear : parseInt(yearSel);
  var periodKm = yearSel === 'all' ? Math.round(data.totalDistance || 0) : _tcoYearKm(chartYear);
  if (DOM.headerSub) {
    DOM.headerSub.style.display = '';
    DOM.headerSub.textContent = yearSel === 'all'
      ? _fFmt(periodKm) + ' км владения'
      : (periodKm > 0 ? _fFmt(periodKm) + ' км за ' + chartYear + ' год' : chartYear + ' год');
  }

  var monthsOwned = Math.max(1, Object.keys(data.monthlyByYear || {}).length ||
    Object.keys(byYear).length * 12);
  var monthsSpan;
  if (yearSel === 'all') monthsSpan = monthsOwned;
  else if (chartYear === curYear) monthsSpan = Math.max(1, curMonth);
  else {
    var _fm = 12;
    for (var _mi = 1; _mi <= 12; _mi++) {
      if ((data.monthlyByYear || {})[chartYear + '-' + String(_mi).padStart(2,'0')] > 0) { _fm = _mi; break; }
    }
    monthsSpan = Math.max(1, 13 - _fm);
  }
  var perMonth = total / monthsSpan;
  var perWeek = perMonth * 12 / 52;
  var costPerKm = periodKm > 0 && total > 0 ? total / periodKm : parseFloat(data.costPerKm) || null;

  // Серая строка итого: месяцы владения или тренд одной строкой + текущий месяц
  var MON = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
  var curMonthVal = (data.monthlyByYear || {})[curYear + '-' + String(curMonth).padStart(2,'0')] || 0;
  var subParts = [];
  if (yearSel === 'all') {
    subParts.push(monthsOwned + ' ' + _svcWord(monthsOwned, ['месяц','месяца','месяцев']) + ' владения');
  } else {
    var monthsCmp = chartYear === curYear ? curMonth : 12;
    var cur = 0, prev = 0;
    for (var m = 1; m <= monthsCmp; m++) {
      var k = String(m).padStart(2,'0');
      cur += (data.monthlyByYear || {})[chartYear + '-' + k] || 0;
      prev += (data.monthlyByYear || {})[(chartYear - 1) + '-' + k] || 0;
    }
    if (prev > 0 && cur > 0) {
      var pc = Math.round((cur - prev) / prev * 100);
      subParts.push(pc === 0 ? 'как в ' + (chartYear - 1) + ' году'
        : 'на ' + Math.abs(pc) + '% ' + (pc > 0 ? 'больше' : 'меньше') + ', чем в ' + (chartYear - 1) +
          (chartYear === curYear ? ' за тот же период' : ''));
    }
  }
  if (yearSel === 'all' || chartYear === curYear) {
    subParts.push(MON[curMonth - 1] + ' пока ' + _fFmt(Math.round(curMonthVal)) + ' ' + ccy);
  }

  // Расходы по месяцам года периода, кликабельные столбики
  var RU = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
  var months = [];
  for (var mm = 1; mm <= 12; mm++) {
    months.push({m: mm, total: (data.monthlyByYear || {})[chartYear + '-' + String(mm).padStart(2,'0')] || 0});
  }
  var maxMonth = Math.max.apply(null, months.map(function(x){ return x.total; })) || 1;
  if (!window._tcoSelMonth || window._tcoSelMonthYear !== chartYear) {
    var defM = chartYear === curYear ? curMonth : 12;
    if (chartYear !== curYear) {
      var withData = months.filter(function(x){ return x.total > 0; });
      if (withData.length) defM = withData[withData.length - 1].m;
    }
    window._tcoSelMonth = defM;
    window._tcoSelMonthYear = chartYear;
  }
  var selM = window._tcoSelMonth;
  var barsHTML = months.map(function(x){
    var isSel = x.m === selM;
    var h = Math.max(3, Math.round(x.total / maxMonth * 100));
    return '<div class="svc-month-col' + (isSel ? ' sel' : '') + '" data-month="' + x.m + '">' +
      '<div class="svc-month-bar" style="height:' + h + '%;background:' +
      (isSel ? '#0a84ff' : x.total > 0 ? 'rgba(10,132,255,.18)' : 'rgba(120,120,128,.12)') + '"></div></div>';
  }).join('');
  var labelsHTML = months.map(function(x){
    return '<div class="svc-month-lbl' + (x.m === selM ? ' sel' : '') + '">' + RU[x.m - 1] + '</div>';
  }).join('');

  // Категории по размеру, полоски 4px
  var cats = [
    {name:'Топливо', value: cat.fuel || 0, color:'#ff9500'},
    {name:'Страховка', value: cat.insurance || 0, color:'#30d158'},
    {name:'Сервис', value: cat.service || 0, color:'#0a84ff'},
    {name:'Тюнинг', value: cat.tuning || 0, color:'#af52de'},
    {name:'Налоги', value: cat.taxes || 0, color:'#30b0c7'},
    {name:'Штрафы', value: cat.penalties || 0, color:'#ff3b30'},
    {name:'Прочее', value: cat.other || 0, color:'#6e6e76'}
  ].filter(function(c){ return c.value > 0.5; })
   .sort(function(a,b){ return b.value - a.value; });
  var catsHTML = cats.map(function(c){
    var pct = total > 0 ? c.value / total * 100 : 0;
    return '<div class="svc-cat-row"><div class="svc-cat-top"><span>' + c.name + '</span>' +
      '<span><b>' + _fFmt(Math.round(c.value)) + ' ' + ccy + '</b> <span class="svc-cat-pct">' + _pctLbl(c.value, total) + '</span></span></div>' +
      '<div class="svc-cat-track"><div class="svc-cat-fill" style="width:' + Math.max(1, Math.round(pct)) + '%;background:' + c.color + '"></div></div></div>';
  }).join('');

  var layout = getTcoLayout();
  var isOn = function(id){
    var item = layout.find(function(x){ return x.id === id; });
    return !item || item.enabled;
  };

  var html = '';
  if (isOn('cards')) {
    html +=
      '<div class="hero">' +
        '<div class="hero-lbl">' + (yearSel === 'all' ? 'ИТОГО · ЗА ВСЁ ВРЕМЯ' : 'ИТОГО · ' + chartYear + ' ГОД') + '</div>' +
        '<div class="hero-val">' + _fFmt(Math.round(total)) + '<span class="hero-unit"> ' + ccy + '</span></div>' +
        (subParts.length ? '<div class="hero-sub">' + subParts.join(' · ') + '</div>' : '') +
      '</div>' +
      '<div class="mini-grid mini-grid-3">' +
        '<div class="mini"><div class="mini-val">' + (costPerKm ? _fFmt(costPerKm, 2) : '—') + '</div><div class="mini-sub">' + ccy + ' за 1 км</div></div>' +
        '<div class="mini"><div class="mini-val">' + _fFmt(Math.round(perMonth)) + '<span class="u"> ' + ccy + '</span></div><div class="mini-sub">в месяц</div></div>' +
        '<div class="mini"><div class="mini-val">' + _fFmt(Math.round(perWeek)) + '<span class="u"> ' + ccy + '</span></div><div class="mini-sub">в неделю</div></div>' +
      '</div>';
  }
  if (isOn('chart')) {
    html +=
      '<div class="group svc-months-card">' +
        '<div class="fuel-months-head"><span>Расходы по месяцам · ' + chartYear + '</span><span class="fuel-months-year">график за ' + chartYear + ' год</span></div>' +
        '<div class="svc-sel-month" id="tcoSelMonth"><b>' + RU[selM - 1] + '</b> · ' +
          _fFmt(Math.round(months[selM - 1].total)) + ' ' + ccy + ' <span>все расходы месяца</span></div>' +
        '<div class="svc-months">' + barsHTML + '</div>' +
        '<div class="svc-month-labels">' + labelsHTML + '</div>' +
      '</div>';
  }
  if (isOn('dist') && catsHTML) {
    html += '<div class="slbl">Куда уходят деньги · тот же период</div>' +
      '<div class="group svc-cats">' + catsHTML + '</div>';
  }

  var el = document.getElementById('tcoStatsArea');
  if (!el) return;
  el.innerHTML = html;

  el.querySelectorAll('.svc-month-col').forEach(function(col){
    col.addEventListener('click', function(){
      var mSel = parseInt(col.dataset.month);
      window._tcoSelMonth = mSel;
      el.querySelectorAll('.svc-month-col').forEach(function(c, i){
        var sel = i + 1 === mSel;
        c.classList.toggle('sel', sel);
        var bar = c.querySelector('.svc-month-bar');
        if (bar) bar.style.background = sel ? '#0a84ff'
          : (months[i].total > 0 ? 'rgba(10,132,255,.18)' : 'rgba(120,120,128,.12)');
      });
      el.querySelectorAll('.svc-month-lbl').forEach(function(c, i){
        c.classList.toggle('sel', i + 1 === mSel);
      });
      var selEl = document.getElementById('tcoSelMonth');
      if (selEl) selEl.innerHTML = '<b>' + RU[mSel - 1] + '</b> · ' +
        _fFmt(Math.round(months[mSel - 1].total)) + ' ' + ccy + ' <span>все расходы месяца</span>';
    });
  });
}

// ── ФИНАНСОВАЯ ПОДУШКА ───────────────────────────────────────────────────────
// «Минимум»: (lastInsuranceCost + avgServicePerYear) из GAS ?page=tco,
// делённые на срок. «По пробегу»: реальный пробег периода = сумма поля
// distance заправок из кэша fuel за период; топливо = км × ставка из
// последних 5 газовых заправок (+ доп. бензин < 4 л/100), сервис/тюнинг/
// налоги = км × (среднее за 2 полных года из byYear / среднегодовой пробег
// из журнала), страховка фикс lastInsuranceCost, делённая на срок.

var CUSHION_PERIODS = [
  {id:'week',    label:'Неделя'},
  {id:'month',   label:'Месяц'},
  {id:'quarter', label:'Квартал'},
  {id:'half',    label:'Полгода'},
  {id:'year',    label:'Год'}
];

function _cushionRates(tcoData) {
  var fuelPerKm = 0, avgYearKm = 50000;
  try {
    var fc = readCache('fuel');
    if (fc && fc.data && Array.isArray(fc.data)) {
      var fd = fc.data, THRESHOLD = 4.0;
      var gasD = fd.filter(function(e){
        return (e.fuelType||'').toLowerCase().includes('газ') && parseFloat(e.fuelConsumption) > 0;
      });
      var extraD = fd.filter(function(e){
        var t = (e.fuelType||'').toLowerCase(), c = parseFloat(e.fuelConsumption);
        return (t.includes('бензин') || t.includes('petrol')) && c > 0 && c < THRESHOLD;
      });
      var l5g = gasD.slice(-5), l5e = extraD.slice(-5);
      var avgGC = l5g.length ? l5g.reduce(function(s,e){return s+parseFloat(e.fuelConsumption);},0)/l5g.length : null;
      var avgGP = (function(){
        var p = l5g.filter(function(e){ return parseFloat(e.pricePerLiter) > 0; });
        return p.length ? p.reduce(function(s,e){ return s + (parseFloat(e.pricePerLiter)||0); },0)/p.length : null;
      })();
      var avgEC = l5e.length ? l5e.reduce(function(s,e){return s+parseFloat(e.fuelConsumption);},0)/l5e.length : 0;
      var avgEP = (function(){
        var p = l5e.filter(function(e){ return parseFloat(e.pricePerLiter) > 0; });
        return p.length ? p.reduce(function(s,e){ return s + (parseFloat(e.pricePerLiter)||0); },0)/p.length : 0;
      })();
      if (avgGC && avgGP) fuelPerKm = (avgGC * avgGP + avgEC * avgEP) / 100;

      var allDist = fd.reduce(function(s,e){ return s + (parseFloat(e.distance)||0); }, 0);
      var firstDate = fd.reduce(function(mn,e){
        var d = parseCustomDate(e.date); return (!mn || d < mn) ? d : mn;
      }, null);
      var lastDate = fd.reduce(function(mx,e){
        var d = parseCustomDate(e.date); return (!mx || d > mx) ? d : mx;
      }, null);
      if (firstDate && lastDate) {
        var months = (lastDate - firstDate) / (1000*60*60*24*30.4);
        if (months > 1) {
          var withM = fd.filter(function(e){
            return parseFloat(String(e.mileage||'').replace(/\s/g,'')) > 0;
          });
          if (withM.length >= 2) {
            withM.sort(function(a,b){ return parseCustomDate(a.date) - parseCustomDate(b.date); });
            var kmFirst = parseFloat(String(withM[0].mileage).replace(/\s/g,''));
            var kmLast = parseFloat(String(withM[withM.length-1].mileage).replace(/\s/g,''));
            var odomDist = kmLast - kmFirst;
            avgYearKm = Math.round((odomDist > allDist * 1.5 && odomDist > 5000
              ? odomDist : allDist > 0 ? allDist : odomDist) / months * 12);
          } else if (allDist > 0) {
            avgYearKm = Math.round(allDist / months * 12);
          }
          if (avgYearKm < 5000) avgYearKm = 50000;
        }
      }
    }
  } catch(e) {}

  var byYear = tcoData.byYear || {};
  var curYear = new Date().getFullYear();
  var fullYears = Object.keys(byYear).map(Number)
    .filter(function(y){ return y < curYear; }).sort().slice(-2);
  var avgSvc = 0, avgTun = 0, avgTax = 0;
  if (fullYears.length) {
    fullYears.forEach(function(y){
      var yd = byYear[y] || {};
      avgSvc += yd.service || 0;
      avgTun += yd.tuning || 0;
      avgTax += (yd.taxes||0) + (yd.penalties||0) + (yd.other||0);
    });
    avgSvc /= fullYears.length;
    avgTun /= fullYears.length;
    avgTax /= fullYears.length;
  }
  return {
    fuelPerKm: fuelPerKm,
    svcPerKm: avgYearKm > 0 ? avgSvc / avgYearKm : 0,
    tuningPerKm: avgYearKm > 0 ? avgTun / avgYearKm : 0,
    taxesPerKm: avgYearKm > 0 ? avgTax / avgYearKm : 0,
    insPerYear: tcoData.lastInsuranceCost || 0
  };
}

function _cushionRange(type, offset) {
  var now = new Date(), from, to;
  if (type === 'week') {
    from = getWeekStart(now, -offset);
    to = new Date(from); to.setDate(to.getDate() + 6);
  } else if (type === 'month') {
    from = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    to = new Date(from.getFullYear(), from.getMonth() + 1, 0);
  } else if (type === 'quarter') {
    var totalQ = now.getFullYear() * 4 + Math.floor(now.getMonth() / 3) + offset;
    var qYear = Math.floor(totalQ / 4), qNum = totalQ % 4;
    from = new Date(qYear, qNum * 3, 1);
    to = new Date(qYear, qNum * 3 + 3, 0);
  } else if (type === 'half') {
    var totalH = now.getFullYear() * 2 + Math.floor(now.getMonth() / 6) + offset;
    var hYear = Math.floor(totalH / 2), hNum = totalH % 2;
    from = new Date(hYear, hNum * 6, 1);
    to = new Date(hYear, hNum * 6 + 6, 0);
  } else {
    var yr = now.getFullYear() + offset;
    from = new Date(yr, 0, 1);
    to = new Date(yr, 11, 31);
  }
  to.setHours(23, 59, 59, 999);
  return {from: from, to: to};
}

function _cushionPeriodLabel(type, offset) {
  var now = new Date();
  if (type === 'week') {
    var r = _cushionRange(type, offset);
    var mn = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
    if (r.from.getMonth() === r.to.getMonth()) {
      return r.from.getDate() + '–' + r.to.getDate() + ' ' + mn[r.to.getMonth()] + ' ' + r.to.getFullYear();
    }
    return r.from.getDate() + ' ' + mn[r.from.getMonth()] + ' – ' +
      r.to.getDate() + ' ' + mn[r.to.getMonth()] + ' ' + r.to.getFullYear();
  }
  if (type === 'month') {
    var d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    var months = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
    return months[d.getMonth()] + ' ' + d.getFullYear();
  }
  if (type === 'quarter') {
    var totalQ = now.getFullYear() * 4 + Math.floor(now.getMonth() / 3) + offset;
    return (totalQ % 4 + 1) + ' квартал ' + Math.floor(totalQ / 4);
  }
  if (type === 'half') {
    var totalH = now.getFullYear() * 2 + Math.floor(now.getMonth() / 6) + offset;
    return (totalH % 2 + 1) + ' полугодие ' + Math.floor(totalH / 2);
  }
  return (now.getFullYear() + offset) + ' год';
}

function _cushionKm(type, offset) {
  var km = 0;
  try {
    var fc = readCache('fuel');
    if (fc && fc.data && Array.isArray(fc.data)) {
      var r = _cushionRange(type, offset);
      km = fc.data
        .filter(function(e){ return isDateInRange(e.date, r.from, r.to); })
        .reduce(function(s,e){ return s + (parseFloat(e.distance) || 0); }, 0);
    }
  } catch(e) {}
  return Math.round(km);
}

function _cushionInsFixed(type, insPerYear) {
  if (type === 'week') return Math.round(insPerYear / 52);
  if (type === 'month') return Math.round(insPerYear / 12);
  if (type === 'quarter') return Math.round(insPerYear / 12 * 3);
  if (type === 'half') return Math.round(insPerYear / 12 * 6);
  return Math.round(insPerYear);
}

function _cushionRow(name, val, ccy, color) {
  return '<div class="cushion-row"><span>' +
    '<span class="cushion-dot" style="background:' + color + '"></span>' + name + '</span>' +
    '<b>' + _fFmt(Math.round(val)) + ' ' + ccy + '</b></div>';
}

function _buildCushionBody() {
  var data = window._tcoData || {};
  var ccy = window._tcoCcy || 'zł';
  var mode = window._cushionMode || 'mileage';
  var type = window._cushionType || 'week';
  var offset = window._cushionOffset || 0;
  var per = CUSHION_PERIODS.filter(function(p){ return p.id === type; })[0] || CUSHION_PERIODS[0];

  var segHTML = '<div class="ios-seg cushion-seg" id="cushionModeSeg">' +
    '<div class="ios-seg-btn' + (mode === 'min' ? ' active' : '') + '" data-cmode="min">Минимум</div>' +
    '<div class="ios-seg-btn' + (mode === 'mileage' ? ' active' : '') + '" data-cmode="mileage">По пробегу</div></div>' +
    '<div class="ios-seg cushion-seg" id="cushionPeriodSeg">' +
    CUSHION_PERIODS.map(function(p){
      return '<div class="ios-seg-btn' + (p.id === type ? ' active' : '') + '" data-ctype="' + p.id + '">' + p.label + '</div>';
    }).join('') + '</div>';

  if (mode === 'min') {
    var ins = data.lastInsuranceCost || 0;
    var svc = data.avgServicePerYear || 0;
    var yearTotal = ins + svc;
    var div = type === 'week' ? 52 : type === 'month' ? 12 : type === 'quarter' ? 4 : type === 'half' ? 2 : 1;
    var perLabel = {week:'откладывать каждую неделю', month:'откладывать каждый месяц',
      quarter:'откладывать каждый квартал', half:'откладывать каждые полгода', year:'откладывать раз в год'}[type];
    var noteYear = data.lastInsuranceYear || (new Date().getFullYear() - 1);
    return segHTML +
      '<div class="cushion-nav"><div class="cushion-nav-name">' + per.label.toLowerCase() + ' · минимум</div>' +
      '<div class="cushion-nav-sub">страховка и обслуживание, ровная сумма</div></div>' +
      '<div class="cushion-sums">' +
        '<div class="cushion-sum green"><div class="cushion-sum-val">' + _fFmt(Math.round(yearTotal / div)) + ' ' + ccy + '</div>' +
        '<div class="cushion-sum-lbl">' + perLabel + '</div></div>' +
        '<div class="cushion-sum blue"><div class="cushion-sum-val">' + _fFmt(Math.round(yearTotal)) + ' ' + ccy + '</div>' +
        '<div class="cushion-sum-lbl">за год, без топлива</div></div>' +
      '</div>' +
      '<div class="cushion-rows">' +
        (ins ? _cushionRow('Страховка · из ' + _fFmt(Math.round(ins)) + ' ' + ccy + '/год', ins / div, ccy, '#30d158') : '') +
        (svc ? _cushionRow('Обслуживание · из ' + _fFmt(Math.round(svc)) + ' ' + ccy + '/год', svc / div, ccy, '#0a84ff') : '') +
      '</div>' +
      '<div class="cushion-note">Страховка — последняя из таблицы, обслуживание — среднее за прошлые полные годы. ' +
      'Минимум без топлива и без тюнинга с налогами: они учитываются только в режиме «По пробегу». ' +
      'Подушка живёт своим сроком ниже, период сверху на неё не влияет.</div>';
  }

  var rates = _cushionRates(data);
  var km = _cushionKm(type, offset);
  var insFixed = _cushionInsFixed(type, rates.insPerYear);
  var fuelAmt = Math.round(km * rates.fuelPerKm);
  var svcAmt = Math.round(km * rates.svcPerKm);
  var tuningAmt = Math.round(km * rates.tuningPerKm);
  var taxesAmt = Math.round(km * rates.taxesPerKm);
  var withFuel = fuelAmt + svcAmt + tuningAmt + taxesAmt + insFixed;
  var noFuel = svcAmt + tuningAmt + taxesAmt + insFixed;

  return segHTML +
    '<div class="cushion-nav-row">' +
      '<button class="cushion-arrow" id="cushionPrev" aria-label="Раньше">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg></button>' +
      '<div class="cushion-nav"><div class="cushion-nav-name">' + _cushionPeriodLabel(type, offset) + '</div>' +
      '<div class="cushion-nav-sub">пробег из журнала: ' + _fFmt(km) + ' км</div></div>' +
      '<button class="cushion-arrow' + (offset >= 0 ? ' disabled' : '') + '" id="cushionNext" aria-label="Позже"' +
        (offset >= 0 ? ' disabled' : '') + '>' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg></button>' +
    '</div>' +
    (km === 0
      ? '<div class="empty-state"><div class="empty-state-title">Пробег за этот период 0 км — откладывать по пробегу нечего' +
        (insFixed > 0 ? ', одна страховка составила бы ' + _fFmt(insFixed) + ' ' + ccy : '') + '.</div></div>'
      : '<div class="cushion-sums">' +
          '<div class="cushion-sum orange"><div class="cushion-sum-val">' + _fFmt(withFuel) + ' ' + ccy + '</div>' +
          '<div class="cushion-sum-lbl">с топливом</div></div>' +
          '<div class="cushion-sum green"><div class="cushion-sum-val">' + _fFmt(noFuel) + ' ' + ccy + '</div>' +
          '<div class="cushion-sum-lbl">без топлива</div></div>' +
        '</div>' +
        '<div class="cushion-rows">' +
          (fuelAmt > 0 ? _cushionRow('Топливо · ' + _fFmt(km) + ' км', fuelAmt, ccy, '#ff9500') : '') +
          (svcAmt > 0 ? _cushionRow('Сервис', svcAmt, ccy, '#0a84ff') : '') +
          (tuningAmt > 0 ? _cushionRow('Тюнинг', tuningAmt, ccy, '#af52de') : '') +
          (taxesAmt > 0 ? _cushionRow('Налоги и штрафы', taxesAmt, ccy, '#30b0c7') : '') +
          (insFixed > 0 ? _cushionRow('Страховка · фикс', insFixed, ccy, '#30d158') : '') +
        '</div>') +
    '<div class="cushion-note">Пробег реальный, из журнала заправок за выбранный период' +
    (offset === 0 ? ' (период ещё не закончился — суммы пока)' : '') + '. ' +
    'Топливо — ставка последних 5 газовых заправок, сервис, тюнинг и налоги — среднее за прошлые полные годы. ' +
    'Страховка фикс ' + _fFmt(Math.round(rates.insPerYear)) + ' ' + ccy + '/год, делится на срок. ' +
    'Подушка живёт своим сроком, период сверху на неё не влияет.</div>';
}

function _cushionRedraw() {
  var body = document.getElementById('cushionBody');
  if (!body) return;
  body.innerHTML = _buildCushionBody();
  _initCushionSeg();
}

function _cushionSaveState() {
  try { localStorage.setItem('cushion_state', JSON.stringify({
    mode: window._cushionMode, type: window._cushionType })); } catch(e) {}
}
function _initCushionSeg() {
  if (!window._cushionMode) {
    try { var _cs = JSON.parse(localStorage.getItem('cushion_state') || '{}');
      window._cushionMode = _cs.mode; window._cushionType = _cs.type; } catch(e) {}
  }
  window._cushionMode = window._cushionMode || 'mileage';
  window._cushionType = window._cushionType || 'week';
  window._cushionOffset = window._cushionOffset || 0;
  document.querySelectorAll('#cushionModeSeg .ios-seg-btn').forEach(function(btn){
    btn.addEventListener('click', function(){
      window._cushionMode = btn.dataset.cmode; _cushionSaveState();
      _cushionRedraw();
    });
  });
  document.querySelectorAll('#cushionPeriodSeg .ios-seg-btn').forEach(function(btn){
    btn.addEventListener('click', function(){
      window._cushionType = btn.dataset.ctype; _cushionSaveState();
      window._cushionOffset = 0;
      _cushionRedraw();
    });
  });
  var prev = document.getElementById('cushionPrev');
  if (prev) prev.addEventListener('click', function(){
    window._cushionOffset = (window._cushionOffset || 0) - 1;
    _cushionRedraw();
  });
  var next = document.getElementById('cushionNext');
  if (next) next.addEventListener('click', function(){
    var n = (window._cushionOffset || 0) + 1;
    if (n > 0) return;
    window._cushionOffset = n;
    _cushionRedraw();
  });
}

function _buildSavingsCard(data, ccy) {
  var layout = getTcoLayout();
  var item = layout.find(function(x){ return x.id === 'cushion'; });
  if (item && !item.enabled) return '';
  if (!data.lastInsuranceCost && !data.avgServicePerYear) return '';
  return '<div class="slbl">Финансовая подушка · свой срок, не период сверху</div>' +
    '<div class="group cushion-card"><div id="cushionBody">' + _buildCushionBody() + '</div></div>';
}


// SVG иконка копирования (переиспользуется)
function _copyIcon() {
  return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/>' +
    '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
}





// ── Accordion toggle ────────────────────────────────────
function _accToggle(id) {
  var body = document.getElementById('acc-body-' + id);
  var chv  = document.getElementById('acc-chv-'  + id);
  var sec  = document.getElementById('acc-'      + id);
  if (!body) return;
  var open = body.style.display !== 'none';
  body.style.display = open ? 'none' : 'block';
  if (chv) chv.style.transform = open ? '' : 'rotate(180deg)';
  if (sec) sec.classList.toggle('acc-open', !open);
}

// ── Load settings from Sheet ────────────────────────────
window._settingsLoaded = false;
function _copyField(id) {
  var el = document.getElementById(id);
  if (!el || !el.value) return;
  var done = function(){ if (typeof _showRefreshToast === 'function') {
    var t=document.getElementById('refresh-toast'); } };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(el.value).catch(function(){ el.select(); document.execCommand('copy'); });
  } else { el.removeAttribute('readonly'); el.select(); document.execCommand('copy'); el.setAttribute('readonly',''); }
  var btn = el.parentNode && el.parentNode.querySelector('.cs-copy-btn');
  if (btn) { var old = btn.innerHTML; btn.innerHTML = '✓'; setTimeout(function(){ btn.innerHTML = old; }, 1200); }
}
async function _loadCarSettingsFromSheet() {
  try {
    var res = await _fetchT(GAS_BASE_URL + '?page=settings');
    if (!res.ok) return;
    var d = await res.json();
    if (d.error) return;
    window._settingsLoaded = true;
    var _sb = document.getElementById('csSaveBtn');
    if (_sb) { _sb.disabled = false; _sb.style.opacity = ''; }
    localStorage.setItem('car_settings', JSON.stringify(d));
    var map = {
      cs_carName:d.carName, cs_purchaseDate:d.purchaseDate, cs_startMileage:d.startMileage,
      cs_vin:d.vin, cs_regNum:d.regNum, cs_insuranceNum:d.insuranceNum, cs_insuranceEnd:d.insuranceEnd,
      cs_oilLast:d.oilLast, cs_oilInterval:d.oilInterval, cs_kppLast:d.kppLast, cs_kppInterval:d.kppInterval,
      cs_diagLast:d.diagLast, cs_diagInterval:d.diagInterval,
      cs_gboDate:d.gboDate, cs_gboLast:d.gboLast, cs_gboInterval:d.gboInterval,
      cs_currency:d.currency, cs_currency2:d.currency2,
    };
    Object.keys(map).forEach(function(id) {
      var el = document.getElementById(id);
      if (el && map[id] !== undefined && String(map[id]) !== '') el.value = map[id];
    });
    // Обновляем подзаголовки через единую функцию (с данными из home-кэша)
    _updateAccSubs();
  } catch(e) {}
}

// ── Save car settings → Google Sheets ──────────────────
async function saveCarSettings() {
  var btn = document.getElementById('csSaveBtn');
  var msg = document.getElementById('csMsg');
  if (!window._settingsLoaded) {
    if (msg) { msg.style.display='block'; msg.style.background='rgba(255,149,0,0.15)';
      msg.style.color='var(--orange)'; msg.textContent='Подождите: данные из таблицы ещё загружаются'; }
    return;
  }
  btn.disabled = true; btn.textContent = 'Сохранение…'; msg.style.display = 'none';
  var fields = {
    action:'updateCarSettings',
    carName:      document.getElementById('cs_carName').value.trim(),
    purchaseDate: document.getElementById('cs_purchaseDate').value.trim(),
    startMileage: document.getElementById('cs_startMileage').value.trim(),
    vin:          document.getElementById('cs_vin').value.trim(),
    regNum:       document.getElementById('cs_regNum').value.trim(),
    insuranceNum: document.getElementById('cs_insuranceNum').value.trim(),
    insuranceEnd: document.getElementById('cs_insuranceEnd').value.trim(),
    oilLast:      document.getElementById('cs_oilLast').value.trim(),
    oilInterval:  document.getElementById('cs_oilInterval').value.trim(),
    kppLast:      document.getElementById('cs_kppLast').value.trim(),
    kppInterval:  document.getElementById('cs_kppInterval').value.trim(),
    diagLast:     document.getElementById('cs_diagLast').value.trim(),
    diagInterval: document.getElementById('cs_diagInterval').value.trim(),
    gboDate:      document.getElementById('cs_gboDate').value.trim(),
    gboLast:      document.getElementById('cs_gboLast').value.trim(),
    gboInterval:  document.getElementById('cs_gboInterval').value.trim(),
    currency:     document.getElementById('cs_currency').value,
    currency2:    document.getElementById('cs_currency2').value,
  };
  var _numFields = ['startMileage','oilLast','oilInterval','kppLast','kppInterval','diagLast','diagInterval','gboLast','gboInterval'];
  for (var _i = 0; _i < _numFields.length; _i++) {
    var _v = fields[_numFields[_i]];
    if (_v !== '' && (!isFinite(_num(_v)) || _num(_v) < 0)) {
      if (msg) { msg.style.display='block'; msg.style.background='rgba(255,59,48,0.12)';
        msg.style.color='var(--red)'; msg.textContent='✕ Проверьте числовые поля: пробеги и интервалы'; }
      btn.disabled = false; btn.textContent = 'Применить изменения';
      return;
    }
    if (_v !== '') fields[_numFields[_i]] = String(_num(_v));
  }
  var _prevLocal = localStorage.getItem('car_settings');
  var local = Object.assign({}, fields); delete local.action;
  try {
    var res = await _fetchT(GAS_POST_URL, {
      method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},
      body: new URLSearchParams(fields).toString()
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var result = await res.json();
    var ok = result.success;
    var el = document.getElementById('csMsg');
    if (el) {
      el.style.display = 'block';
      el.style.background = ok ? 'rgba(52,199,89,0.15)' : 'rgba(255,59,48,0.12)';
      el.style.color      = ok ? 'var(--green)' : 'var(--red)';
      el.textContent      = ok ? '✓ Данные сохранены в таблицу' : '✕ ' + (result.message||'Ошибка');
    }
    if (ok) {
      localStorage.setItem('car_settings', JSON.stringify(local));
      _invalidate(['home','service','tco','settings']);
      _updateAccSubs();
    } else if (_prevLocal) localStorage.setItem('car_settings', _prevLocal);
  } catch(err) {
    var el = document.getElementById('csMsg');
    if (el) { el.style.display='block'; el.style.background='rgba(255,59,48,0.12)'; el.style.color='var(--red)'; el.textContent='✕ '+err.message; }
  }
  btn.disabled = false; btn.textContent = 'Применить изменения';
}

// ── Обновляет подзаголовки аккордеонов ─────────────────
function _updateAccSubs() {
  var c = {}, h = {};
  try { c = JSON.parse(localStorage.getItem('car_settings') || '{}'); } catch(e){}
  try { const _hc2 = readCache('home'); h = (_hc2 && _hc2.data) ? _hc2.data : {}; } catch(e){}
  function km(v) { if (!v) return ''; var n = parseFloat(String(v).replace(/\s/g,'')); return isNaN(n) ? '' : Math.round(n).toLocaleString('ru') + ' км'; }
  function sub(parts) { return parts.filter(Boolean).join(' · '); }
  var subs = {
    'acc-sub-car':  c.carName || '',
    'acc-sub-docs': sub([c.insuranceEnd?'страховка до '+c.insuranceEnd:'', h.insuranceEnds?'осталось '+h.insuranceEnds+' дн.':'']),
    'acc-sub-oil':  sub([c.oilLast?'замена '+km(c.oilLast):'', h.nextOilChange?'осталось '+km(h.nextOilChange)+'':'']),
    'acc-sub-kpp':  sub([c.kppLast?'замена '+km(c.kppLast):'', h.nextGearboxOilChange?(isNaN(parseFloat(String(h.nextGearboxOilChange).replace(/\s/g,'')))?'Просрочено':'осталось '+km(h.nextGearboxOilChange)):'']),
    'acc-sub-diag': sub([c.diagLast?'диагн. '+km(c.diagLast):'', h.nextDiagnostic?(isNaN(parseFloat(String(h.nextDiagnostic).replace(/\s/g,'')))?'Просрочено':'осталось '+km(h.nextDiagnostic)):'']),
    'acc-sub-gbo':  sub([c.gboDate?'установлена '+c.gboDate:'', h.gasServiceDue?'до обсл. '+km(h.gasServiceDue)+'':'']),
    'acc-sub-cur':  (c.currency||'PLN')+' → '+(c.currency2||'UAH'),
  };
  Object.keys(subs).forEach(function(id){
    var el=document.getElementById(id); if(el) el.innerHTML=subs[id];
  });
}


function _clearCacheConfirm(e) {
  var t = e.currentTarget.querySelector('.row-title');
  if (t && t.textContent === 'Уверены? Нажмите ещё раз') {
    _clearCache(e);
    return;
  }
  if (t) {
    t.style.color = 'var(--red)';
    t.textContent = 'Уверены? Нажмите ещё раз';
    setTimeout(function() {
      if (t) t.textContent = 'Очистить кэш';
    }, 3000);
  }
}

function _clearCache(e) {
  ['cache_v2_home','cache_v2_fuel','cache_v2_service','cache_v2_settings','cache_v2_tco','cache_v2_addfuel'].forEach(function(k){localStorage.removeItem(k);});
  var t = e.currentTarget.querySelector('.row-title');
  if (t){t.textContent='✓ Кэш очищен';setTimeout(function(){t.textContent='Очистить кэш';},1500);}
}

function _layoutReset() {
  saveHomeLayout(JSON.parse(JSON.stringify(HOME_LAYOUT_DEFAULTS)));
  loadData();
}

function _tcoLayoutReset() {
  saveTcoLayout(JSON.parse(JSON.stringify(TCO_LAYOUT_DEFAULTS)));
  localStorage.removeItem('cache_v2_tco');
  loadData();
}

// ── DRAG AND DROP — mouse + touch ──────────────────────



// ── PLACEHOLDER ────────────────────────────────────────
function renderPlaceholder() {
  DOM.pageContent.innerHTML = `<div class="empty-state" style="padding:60px 20px">Раздел в разработке</div>`;
}

// ── INIT ───────────────────────────────────────────────
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadData); else loadData();
window.addEventListener('popstate', loadData);
// Safari может вернуть главную из снимка (bfcache) со старым кодом и пустыми
// карточками расхода/стоимости — при таком возврате перезагружаемся начисто.
window.addEventListener('pageshow', function(e) { if (e.persisted) location.reload(); });
