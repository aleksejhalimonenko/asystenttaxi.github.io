(function () {
    'use strict';

    // Топливо · Auris — плагин Lampa, версия 3.0.0 (25.12.2026)
    // Изменения v2: защита от двойной загрузки, стандартный старт по appready,
    // кэш сводки на 15 минут, честные ошибки с кнопкой «Повторить»,
    // фокус пульта возвращается туда, откуда открыли, данные экранируются,
    // расчёты по датам (а не по порядку строк), средний расход взвешен по км.
    // v2.1: тёмный дашборд — главная цифра недели, плитки, запас хода, сроки ТО.

    if (window.auris_fuel_plugin) return;
    window.auris_fuel_plugin = true;

    var GAS_URL = 'https://script.google.com/macros/s/AKfycbwbmbhFKSKTcZx1zQZcYYs8xeNKxCZKRqFNpRSrcS4VvEaSyKNfIQtymnFw0YkL-V6L/exec';
    var CACHE_KEY = 'auris_fuel_cache_v2';
    var CACHE_TTL = 15 * 60 * 1000;

    function startPlugin() {

        $('#auris-fuel-styles,#auris-fuel-styles-v21,#auris-fuel-styles-v22,#auris-fuel-styles-v23,#auris-fuel-styles-v24,#auris-fuel-styles-v241,#auris-fuel-styles-v25').remove();
        // Liquid Glass как в последних iOS: стекло градиентами и бликами,
        // без настоящего размытия — приставка не тормозит.
        var style = '<style id="auris-fuel-styles-v30">' +
            '.sfm{padding:12px;color:#fff;border-radius:26px;background:' +
                'radial-gradient(420px 240px at 10% -10%,rgba(245,158,11,.50),rgba(245,158,11,0) 60%),' +
                'radial-gradient(420px 280px at 105% 12%,rgba(56,189,248,.42),rgba(56,189,248,0) 60%),' +
                'radial-gradient(380px 260px at 50% 118%,rgba(168,85,247,.32),rgba(168,85,247,0) 60%),' +
                'linear-gradient(160deg,#161b28,#0b0e16)}' +
            '.afd-icon{width:1.05em;height:1.05em;vertical-align:-.16em;margin-right:.38em}' +
            '.afd-chip{display:inline-flex;align-items:center;justify-content:center;width:23px;height:23px;border-radius:8px;color:#fff;margin-right:8px;vertical-align:-6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 4px 10px rgba(0,0,0,.30)}' +
            '.afd-chip .afd-icon{width:14px;height:14px;margin:0;vertical-align:0}' +
            '.afd-hero{background:linear-gradient(150deg,rgba(245,158,11,.42),rgba(249,115,22,.16) 55%,rgba(255,255,255,.07));border:1px solid rgba(255,255,255,.24);box-shadow:inset 0 1px 0 rgba(255,255,255,.38),0 12px 30px rgba(0,0,0,.35);border-radius:22px;padding:11px 16px;margin-bottom:8px;color:#fff}' +
            '.afd-hero-label{font-size:.7rem;font-weight:700;letter-spacing:.09em;color:rgba(255,255,255,.78);text-transform:uppercase}' +
            '.afd-hero-value{font-size:1.85rem;font-weight:800;letter-spacing:-.02em;line-height:1.08}' +
            '.afd-hero-sub{font-size:.8rem;font-weight:600;color:rgba(255,255,255,.75)}' +
            '.afd-tiles{display:flex;flex-wrap:wrap;justify-content:space-between}' +
            '.afd-tile{width:calc(50% - 4px);box-sizing:border-box;background:linear-gradient(160deg,rgba(255,255,255,.15),rgba(255,255,255,.05));border:1px solid rgba(255,255,255,.20);box-shadow:inset 0 1px 0 rgba(255,255,255,.32),0 10px 26px rgba(0,0,0,.30);border-radius:20px;padding:9px 13px;margin-bottom:8px}' +
            '.afd-tile-label{display:flex;align-items:center;font-size:.68rem;font-weight:700;color:rgba(255,255,255,.72);letter-spacing:.07em;text-transform:uppercase;margin-bottom:3px}' +
            '.afd-tile-value{font-size:1.18rem;font-weight:750;letter-spacing:-.01em;line-height:1.15}' +
            '.afd-tile-value small{font-size:.72rem;color:rgba(255,255,255,.6);font-weight:600}' +
            '.afd-tile-sub{font-size:.74rem;color:rgba(255,255,255,.62);margin-top:2px}' +
            '.afd-bar{height:5px;background:rgba(255,255,255,.16);border-radius:3px;margin-top:6px;overflow:hidden}' +
            '.afd-bar-fill{height:5px;border-radius:3px}' +
            '.afd-row{display:flex;justify-content:space-between;align-items:center;background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.05));border:1px solid rgba(255,255,255,.19);box-shadow:inset 0 1px 0 rgba(255,255,255,.30),0 10px 26px rgba(0,0,0,.28);border-radius:20px;padding:9px 14px;margin-bottom:8px;font-size:.83rem}' +
            '.afd-row b{white-space:nowrap;margin-left:12px}' +
            '.afd-service{display:flex;flex-wrap:wrap;background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.05));border:1px solid rgba(255,255,255,.19);box-shadow:inset 0 1px 0 rgba(255,255,255,.30),0 10px 26px rgba(0,0,0,.28);border-radius:20px;padding:5px 14px;margin-bottom:4px;font-size:.8rem}' +
            '.afd-service-row{display:flex;justify-content:space-between;align-items:center;width:50%;box-sizing:border-box;padding:5px 12px 5px 0;border-bottom:1px solid rgba(255,255,255,.08)}' +
            '.afd-service-row span:first-child{color:rgba(255,255,255,.88)}' +
            '.afd-warn{color:#fbbf24;font-weight:700}' +
            '.afd-bad{color:#ff6b6b;font-weight:700}' +
            '.afd-close{display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,rgba(255,255,255,.30),rgba(255,255,255,.12));border:1px solid rgba(255,255,255,.42);box-shadow:inset 0 1px 0 rgba(255,255,255,.55),0 10px 26px rgba(0,0,0,.32);color:#fff;font-weight:700;border-radius:999px;padding:11px 0;font-size:.95rem;text-align:center}' +
            '.afd-close.focus{background:linear-gradient(160deg,rgba(255,255,255,.48),rgba(255,255,255,.20));animation:afd-glow 2.2s ease-in-out infinite}' +
            '@keyframes afd-glow{0%,100%{box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 0 0 0 rgba(245,158,11,0),0 10px 26px rgba(0,0,0,.32)}50%{box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 0 0 6px rgba(245,158,11,.30),0 10px 26px rgba(0,0,0,.32)}}' +
            '.sfm-retry{border-radius:999px;color:#fff;font-weight:700;padding:10px 0}' +
            '.sfm-retry.focus{background:rgba(255,255,255,.35);animation:afd-glow 2.2s ease-in-out infinite}' +
            '.sfm-loader{text-align:center;padding:30px 0;font-size:2rem;animation:sfm-spin 1s linear infinite;display:inline-block}' +
            '.sfm-loader-wrap{text-align:center;padding:20px 0}' +
            '.sfm-err{text-align:center;padding:20px;color:rgba(255,255,255,.75)}' +
            '.sfm-updated{font-size:.72rem;color:rgba(255,255,255,.5);text-align:center;margin-top:4px}' +
            '@media (max-height:850px){' +
                '.sfm{padding:10px}' +
                '.afd-hero{padding:9px 14px;margin-bottom:6px}' +
                '.afd-hero-value{font-size:1.55rem}' +
                '.afd-tile{padding:7px 11px;margin-bottom:6px}' +
                '.afd-tile-value{font-size:1.05rem}' +
                '.afd-tile-label{font-size:.62rem}' +
                '.afd-chip{width:20px;height:20px;border-radius:7px;margin-right:6px}' +
                '.afd-row{padding:7px 12px;margin-bottom:6px}' +
                '.afd-service{padding:3px 12px;font-size:.76rem}' +
                '.afd-service-row{padding:4px 10px 4px 0}' +
                '.afd-close{padding:9px 0}' +
            '}' +
            '@media (max-height:650px){' +
                '.afd-hero-value{font-size:1.35rem}' +
                '.afd-tile-value{font-size:.95rem}' +
                '.afd-hero-sub,.afd-tile-sub{display:none}' +
            '}' +
            '@keyframes sfm-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}' +
            '</style>';
        if (!$('#auris-fuel-styles-v30').length) $('head').append(style);

        function esc(value) {
            return String(value === null || value === undefined ? '' : value)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }

        function fmtMoney(value) {
            var n = parseFloat(value);
            if (isNaN(n)) return esc(value);
            return n.toFixed(2).replace('.', ',');
        }

        function fmtLiters(value) {
            var n = parseFloat(value);
            if (isNaN(n)) return esc(value);
            return n.toFixed(2).replace('.', ',');
        }

        function fetchPage(page, callback) {
            var net = new Lampa.Reguest();
            net.timeout(12000);
            net.silent(GAS_URL + '?page=' + page, function (data) {
                callback(null, data);
            }, function () {
                callback('error', null);
            });
        }

        // Даты: дд.мм.гггг и гггг-мм-дд
        function parseDate(str) {
            if (!str) return null;
            var s = String(str).trim();
            var parts = s.split('.');
            if (parts.length === 3) {
                return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
            }
            parts = s.split('-');
            if (parts.length === 3 && parts[0].length === 4) {
                return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
            }
            return null;
        }

        function getWeekStart() {
            var d = new Date();
            var day = d.getDay();
            var diff = d.getDate() - day + (day === 0 ? -6 : 1);
            var w = new Date(d);
            w.setDate(diff);
            w.setHours(0, 0, 0, 0);
            return w;
        }

        function getMonthStart() {
            var d = new Date();
            return new Date(d.getFullYear(), d.getMonth(), 1);
        }

        function isGas(entry) {
            return !!(entry.fuelType && entry.fuelType.toString().toLowerCase().indexOf('газ') !== -1);
        }

        // Средний расход по последним 5 заправкам, взвешенный по километрам,
        // если дистанция известна; иначе простое среднее.
        function avgConsumption(entries) {
            if (!entries.length) return null;
            var last = entries.slice(-5);
            var weighted = 0, distance = 0, sum = 0;
            last.forEach(function (e) {
                var cons = parseFloat(e.fuelConsumption);
                var dist = parseFloat(e.distance);
                sum += cons;
                if (dist > 0) { weighted += cons * dist; distance += dist; }
            });
            var avg = distance > 0 ? weighted / distance : sum / last.length;
            return avg.toFixed(1).replace('.', ',');
        }

        function analyzeFuel(fuelData) {
            var result = {
                lastFill: null,
                week:  { cost: 0, liters: 0, count: 0 },
                month: { cost: 0, liters: 0, count: 0 },
                avgConsGas: null,
                avgConsPetrol: null
            };
            if (!Array.isArray(fuelData) || !fuelData.length) return result;

            var now = new Date();
            var weekStart = getWeekStart();
            var monthStart = getMonthStart();

            // Сортируем по дате: порядок строк в таблице больше не важен,
            // будущие записи в текущую неделю/месяц не попадают.
            var dated = [];
            fuelData.forEach(function (entry) {
                var d = parseDate(entry.date);
                if (d && !isNaN(d.getTime())) dated.push({ entry: entry, date: d });
            });
            dated.sort(function (a, b) { return a.date - b.date; });
            if (dated.length) result.lastFill = dated[dated.length - 1].entry;

            dated.forEach(function (item) {
                if (item.date > now) return;
                var cost = parseFloat(item.entry.totalCost) || 0;
                var liters = parseFloat(item.entry.fuelAmount) || 0;
                if (item.date >= weekStart) {
                    result.week.cost += cost;
                    result.week.liters += liters;
                    result.week.count++;
                }
                if (item.date >= monthStart) {
                    result.month.cost += cost;
                    result.month.liters += liters;
                    result.month.count++;
                }
            });

            var gasEntries = [], petrolEntries = [];
            dated.forEach(function (item) {
                if (!(parseFloat(item.entry.fuelConsumption) > 0)) return;
                if (isGas(item.entry)) gasEntries.push(item.entry);
                else petrolEntries.push(item.entry);
            });
            result.avgConsGas = avgConsumption(gasEntries);
            result.avgConsPetrol = avgConsumption(petrolEntries);

            return result;
        }

        function fmtKm(value) {
            var n = parseFloat(value);
            if (isNaN(n)) return esc(value);
            return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        }

        function plural(n, one, few, many) {
            var mod10 = n % 10, mod100 = n % 100;
            if (mod10 === 1 && mod100 !== 11) return one;
            if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
            return many;
        }


        // Векторные иконки Lucide (ISC-лицензия, бесплатные), вшиты в файл:
        // ничего не грузится снаружи, на телевизоре выглядят одинаково везде.
        var ICON_PATHS = {
            fuel: '<path d="M3 22h12"/><path d="M4 9h10"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
            calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
            route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
            flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
            droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
            receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M13 16H8"/>',
            wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
            cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.2 2.2M16.9 16.9l2.2 2.2M19.1 4.9l-2.2 2.2M7.1 16.9l-2.2 2.2"/>',
            activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
            shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.8 17 5 19 5a1 1 0 0 1 1 1z"/>',
            gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>'
        };

        function icon(name, chip) {
            var svg = '<svg class="afd-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
                'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                (ICON_PATHS[name] || '') + '</svg>';
            if (!chip) return svg;
            return '<span class="afd-chip" style="background:linear-gradient(150deg,' + chip + ')">' + svg + '</span>';
        }

        // Срок ТО: число = осталось км, строка «Просрочено» = уже пора
        function serviceRow(label, value) {
            if (value === null || value === undefined || value === '') return '';
            var n = parseFloat(value);
            var right, cls = '';
            if (isNaN(n)) { right = esc(value); cls = 'afd-bad'; }
            else {
                right = 'через ' + fmtKm(n) + ' км';
                if (n <= 0) { right = 'просрочено'; cls = 'afd-bad'; }
                else if (n <= 1500) cls = 'afd-warn';
            }
            return '<div class="afd-service-row"><span>' + label + '</span>' +
                '<span class="' + cls + '">' + right + '</span></div>';
        }

        function buildContent(homeData, fuelAnalysis) {
            var html = '';
            var week = fuelAnalysis ? fuelAnalysis.week : null;
            var month = fuelAnalysis ? fuelAnalysis.month : null;

            // Главная цифра — топливо за неделю
            if (homeData && homeData.hasFuelData) {
                html += '<div class="afd-hero">' +
                    '<div class="afd-hero-label">' + icon('fuel') + 'Топливо за неделю</div>' +
                    '<div class="afd-hero-value">' + fmtMoney(homeData.weeklyFuelCost) + ' zł</div>';
                var sub = [];
                if (week && week.liters > 0) sub.push(fmtLiters(week.liters) + ' л');
                if (week && week.count > 0) sub.push(week.count + ' ' + plural(week.count, 'заправка', 'заправки', 'заправок'));
                if (homeData.weeklyFuelPeriod) sub.push(esc(homeData.weeklyFuelPeriod));
                if (sub.length) html += '<div class="afd-hero-sub">' + sub.join(' · ') + '</div>';
                html += '</div>';
            }

            // Плитки: месяц, запас хода, расход газа и бензина
            var tiles = '';
            if (month && month.cost > 0) {
                tiles += '<div class="afd-tile"><div class="afd-tile-label">' + icon('calendar', '#f43f5e,#e11d48') + 'Текущий месяц</div>' +
                    '<div class="afd-tile-value">' + fmtMoney(month.cost) + ' <small>zł</small></div>' +
                    '<div class="afd-tile-sub">' + fmtLiters(month.liters) + ' л · ' + month.count + ' ' +
                    plural(month.count, 'заправка', 'заправки', 'заправок') + '</div></div>';
            }
            var avgGas = fuelAnalysis ? parseFloat(String(fuelAnalysis.avgConsGas || '').replace(',', '.')) : NaN;
            if (avgGas > 0) {
                var range = Math.round(34 / avgGas * 100);
                tiles += '<div class="afd-tile"><div class="afd-tile-label">' + icon('route', '#22c55e,#15803d') + 'Запас хода</div>' +
                    '<div class="afd-tile-value">≈ ' + fmtKm(range) + ' <small>км</small></div>' +
                    '<div class="afd-tile-sub">полный бак газа 34 л</div></div>';
            }
            function consTile(label, value, color) {
                if (!value) return '';
                var n = parseFloat(String(value).replace(',', '.'));
                var width = isNaN(n) ? 0 : Math.min(100, Math.round(n / 15 * 100));
                return '<div class="afd-tile"><div class="afd-tile-label">' + label + '</div>' +
                    '<div class="afd-tile-value">' + esc(value) + ' <small>л/100км</small></div>' +
                    '<div class="afd-bar"><div class="afd-bar-fill" style="width:' + width + '%;background:' + color + '"></div></div></div>';
            }
            if (fuelAnalysis) {
                tiles += consTile(icon('flame', '#f59e0b,#ea580c') + 'Газ · ср. расход', fuelAnalysis.avgConsGas, '#f59e0b');
                tiles += consTile(icon('droplet', '#38bdf8,#2563eb') + 'Бензин · ср. расход', fuelAnalysis.avgConsPetrol, '#38bdf8');
            }
            if (tiles) html += '<div class="afd-tiles">' + tiles + '</div>';

            // Последняя заправка одной строкой
            if (fuelAnalysis && fuelAnalysis.lastFill) {
                var lf = fuelAnalysis.lastFill;
                html += '<div class="afd-row"><span>' + icon('receipt', '#f59e0b,#ea580c') + 'Последняя: ' + esc(lf.date || '—') +
                    ' · ' + esc(lf.fuelType || '—') + ' · ' + fmtLiters(lf.fuelAmount) + ' л</span>' +
                    '<b>' + fmtMoney(lf.totalCost) + ' zł</b></div>';
            }

            // Сроки ТО и пробег — сервер их уже отдаёт
            if (homeData) {
                var service = serviceRow(icon('wrench', '#a78bfa,#7c3aed') + 'Масло', homeData.nextOilChange) +
                    serviceRow(icon('flame', '#f59e0b,#ea580c') + 'Газовое ТО', homeData.gasServiceDue) +
                    serviceRow(icon('cog', '#94a3b8,#475569') + 'Масло КПП', homeData.nextGearboxOilChange) +
                    serviceRow(icon('activity', '#fb7185,#e11d48') + 'Диагностика', homeData.nextDiagnostic);
                var insurance = parseFloat(homeData.insuranceEnds);
                if (!isNaN(insurance)) {
                    var insCls = insurance <= 30 ? 'afd-warn' : '';
                    service += '<div class="afd-service-row"><span>' + icon('shield', '#34d399,#059669') + 'Страховка</span>' +
                        '<span class="' + insCls + '">ещё ' + fmtKm(insurance) + ' ' +
                        plural(Math.round(insurance), 'день', 'дня', 'дней') + '</span></div>';
                }
                if (homeData.endKm) {
                    service += '<div class="afd-service-row"><span>' + icon('gauge', '#38bdf8,#2563eb') + 'Пробег</span>' +
                        '<span><b>' + fmtKm(homeData.endKm) + ' км</b></span></div>';
                }
                if (service) html += '<div class="afd-service">' + service + '</div>';
            }

            return html;
        }

        function readCache() {
            try {
                var cache = Lampa.Storage.get(CACHE_KEY, null);
                if (cache && cache.ts && (Date.now() - cache.ts) < CACHE_TTL) return cache;
            } catch (e) {}
            return null;
        }

        function writeCache(homeData, analysis) {
            try {
                Lampa.Storage.set(CACHE_KEY, {
                    ts: Date.now(),
                    home: homeData,
                    analysis: analysis
                });
            } catch (e) {}
        }

        function showModal() {
            // Куда вернуть фокус пульта после закрытия
            var backController = 'content';
            try {
                var enabled = Lampa.Controller.enabled();
                if (enabled && enabled.name) backController = enabled.name;
            } catch (e) {}

            var closed = false;
            var html = $('<div class="sfm">' +
                '<div class="sfm-body"></div>' +
                '<div class="navigation-tabs__item selector sfm-retry" style="margin-top:6px;width:100%;justify-content:center;display:none">' +
                    '<span>Повторить</span>' +
                '</div>' +
                '<div class="navigation-tabs__item selector sfm-close afd-close" style="margin-top:8px;width:100%;justify-content:center">' +
                    '<span>Закрыть</span>' +
                '</div>' +
            '</div>');

            function close() {
                if (closed) return;
                closed = true;
                Lampa.Modal.close();
                Lampa.Controller.toggle(backController);
            }

            Lampa.Modal.open({
                title: 'Топливо · Auris',
                html: html,
                size: 'large',
                select: html.find('.sfm-close'),
                onBack: close
            });

            Lampa.Controller.add('auris_fuel_modal', {
                toggle: function () {
                    Lampa.Controller.collectionSet(html);
                    Lampa.Controller.collectionFocus(html.find('.sfm-close'), html);
                },
                up: function () { if (Lampa.Navigator) Lampa.Navigator.move('up'); },
                down: function () { if (Lampa.Navigator) Lampa.Navigator.move('down'); },
                left: function () { if (Lampa.Navigator) Lampa.Navigator.move('left'); },
                right: function () { if (Lampa.Navigator) Lampa.Navigator.move('right'); },
                back: close
            });
            Lampa.Controller.toggle('auris_fuel_modal');

            html.find('.sfm-close').on('click hover:enter', close);
            html.find('.sfm-retry').on('click hover:enter', function () { load(true); });

            function render(homeData, analysis, updatedTs, errorText) {
                if (closed) return;
                var body = html.find('.sfm-body');
                var content = buildContent(homeData, analysis);
                if (content) {
                    body.html(content);
                    if (updatedTs) {
                        var t = new Date(updatedTs);
                        var hh = ('0' + t.getHours()).slice(-2);
                        var mm = ('0' + t.getMinutes()).slice(-2);
                        var label = body.find('.afd-hero-label');
                        if (label.length) label.append(' · обновлено ' + hh + ':' + mm);
                        else body.append('<div class="sfm-updated">Обновлено в ' + hh + ':' + mm + '</div>');
                    }
                    if (errorText) {
                        body.append('<div class="sfm-updated">' + esc(errorText) + '</div>');
                    }
                } else {
                    body.html('<div class="sfm-err">' + esc(errorText || 'Нет данных') + '</div>');
                }
                html.find('.sfm-retry').toggle(!!errorText);
                Lampa.Controller.collectionSet(html);
                Lampa.Controller.collectionFocus(html.find('.sfm-close'), html);
            }

            function load(force) {
                var cache = force ? null : readCache();
                if (cache) {
                    // Сразу показываем кэш, свежие данные подтянутся следом
                    render(cache.home, cache.analysis, cache.ts, null);
                } else if (!force) {
                    html.find('.sfm-body').html(
                        '<div class="sfm-title">Загружаем данные...</div>' +
                        '<div class="sfm-loader-wrap"><span class="sfm-loader">⌛</span></div>');
                }

                var homeData = null, fuelData = null, homeErr = false, fuelErr = false, pending = 2;

                function tryRender() {
                    pending--;
                    if (pending > 0 || closed) return;
                    var analysis = fuelData ? analyzeFuel(fuelData) : (cache ? cache.analysis : null);
                    var home = homeData || (cache ? cache.home : null);
                    var errorText = null;
                    if (homeErr && fuelErr) errorText = 'Не удалось загрузить данные. Проверь интернет.';
                    else if (homeErr || fuelErr) errorText = 'Часть данных не загрузилась.';
                    if (!homeErr && !fuelErr) writeCache(home, analysis);
                    render(home, analysis, Date.now(), errorText);
                }

                fetchPage('home', function (err, data) {
                    if (!err && data) homeData = data; else homeErr = true;
                    tryRender();
                });
                fetchPage('fuel', function (err, data) {
                    if (!err && Array.isArray(data)) fuelData = data; else fuelErr = true;
                    tryRender();
                });
            }

            load(false);
        }

        function renderButton() {
            if ($('.auris-fuel-button').length > 0) return;
            var head = $('.head__actions');
            if (!head.length) return;
            var btn = $('<div class="head__action auris-fuel-button selector" title="Топливо">' +
                '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M3 22V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14"/>' +
                '<path d="M17 12h1a2 2 0 0 1 2 2v1a2 2 0 0 0 4 0V9l-3-3"/>' +
                '<path d="M3 22h18"/><path d="M7 14h4"/><path d="M7 10h4"/>' +
                '</svg>' +
            '</div>');
            btn.on('click hover:enter', function () { showModal(); });
            head.prepend(btn);
        }

        Lampa.Listener.follow('layout', function (e) {
            if (e.type === 'complete') renderButton();
        });
        renderButton();
    }

    // Стандартный старт: сразу, если приложение готово, иначе по событию ready
    if (window.appready) {
        startPlugin();
    } else if (window.Lampa && Lampa.Listener) {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') startPlugin();
        });
    }
})();
