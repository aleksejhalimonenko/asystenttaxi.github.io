(function () {
    'use strict';

    // Топливо · Auris — плагин Lampa, версия 3.2.5 (25.12.2026)
    // Изменения v2: защита от двойной загрузки, стандартный старт по appready,
    // кэш сводки на 15 минут, честные ошибки с кнопкой «Повторить»,
    // фокус пульта возвращается туда, откуда открыли, данные экранируются,
    // расчёты по датам (а не по порядку строк), средний расход взвешен по км.
    // v2.1: тёмный дашборд — главная цифра недели, плитки, запас хода, сроки ТО.

    if (window.auris_fuel_plugin) return;
    window.auris_fuel_plugin = true;

    var GAS_URL = 'https://script.google.com/macros/s/AKfycbwbmbhFKSKTcZx1zQZcYYs8xeNKxCZKRqFNpRSrcS4VvEaSyKNfIQtymnFw0YkL-V6L/exec';
    var EARN_URL = 'https://script.google.com/macros/s/AKfycbyYrnpla4XsnLUM4gLYSOw3QCDIZ_2kFabB9eBVpFzrkh143yHzpVYxnjj84BiiIZLt/exec';
    var CACHE_KEY = 'auris_fuel_cache_v3';
    var CACHE_TTL = 15 * 60 * 1000;

    function startPlugin() {

        $('#auris-fuel-styles,#auris-fuel-styles-v21,#auris-fuel-styles-v22,#auris-fuel-styles-v23,#auris-fuel-styles-v24,#auris-fuel-styles-v241,#auris-fuel-styles-v32,#auris-fuel-styles-v30,#auris-fuel-styles-v32').remove();
        var style = '<style id="auris-fuel-styles-v32">' +
            '.sfm{padding:2px;color:#eef1f8}' +
            '.afd-icon{width:1.05em;height:1.05em;vertical-align:-.16em;margin-right:.38em}' +
            '.sfm-title{font-size:1rem;opacity:.5;margin-bottom:12px;text-align:center}' +
            '.afd-hero{background:linear-gradient(120deg,#f59e0b,#f97316);border-radius:14px;padding:10px 16px;margin-bottom:7px;color:#1a1205}' +
            '.afd-hero-label{font-size:.72rem;font-weight:bold;letter-spacing:.08em;opacity:.75;text-transform:uppercase}' +
            '.afd-hero-value{font-size:1.75rem;font-weight:800;line-height:1.1}' +
            '.afd-hero-sub{font-size:.82rem;font-weight:600;opacity:.85}' +
            '.afd-earn{display:flex;margin-bottom:7px}' +
            '.afd-ecard{flex:1;background:rgba(34,197,94,.13);border:1px solid rgba(34,197,94,.40);border-radius:12px;padding:8px 12px;margin-right:7px}' +
            '.afd-ecard:last-child{margin-right:0}' +
            '.afd-elabel{font-size:.66rem;font-weight:bold;letter-spacing:.06em;color:#4ade80;text-transform:uppercase}' +
            '.afd-evalue{font-size:1.18rem;font-weight:800;color:#4ade80;line-height:1.15}' +
            '.afd-evalue small{font-size:.7rem;opacity:.7}' +
            '.afd-esub{font-size:.72rem;opacity:.6}' +
            '.afd-tiles{display:flex;flex-wrap:wrap;justify-content:space-between}' +
            '.afd-tile{flex:0 0 calc(50% - 4px);width:calc(50% - 4px);box-sizing:border-box;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.09);border-radius:12px;padding:8px 12px;margin-bottom:7px}' +
            '.afd-tile-label{font-size:.7rem;opacity:.55;letter-spacing:.06em;text-transform:uppercase;margin-bottom:4px}' +
            '.afd-tile-value{font-size:1.15rem;font-weight:750;line-height:1.15}' +
            '.afd-tile-value small{font-size:.72rem;opacity:.6;font-weight:600}' +
            '.afd-tile-sub{font-size:.74rem;opacity:.6;margin-top:2px}' +
            '.afd-bar{height:4px;background:rgba(255,255,255,.13);border-radius:2px;margin-top:5px;overflow:hidden}' +
            '.afd-bar-fill{height:4px;border-radius:2px}' +
            '.afd-row{display:flex;justify-content:space-between;align-items:center;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:8px 12px;margin-bottom:7px;font-size:.82rem}' +
            '.afd-row b{white-space:nowrap;margin-left:12px}' +
            '.afd-service{display:flex;flex-wrap:wrap;background:rgba(245,158,11,.13);border:1px solid rgba(245,158,11,.35);border-radius:12px;padding:8px 12px;margin-bottom:7px;font-size:.8rem}' +
            '.afd-service-row{display:flex;justify-content:space-between;align-items:center;width:50%;box-sizing:border-box;padding:3px 22px 3px 0}' +
            '.afd-service-row span:last-child{white-space:nowrap;margin-left:10px}' +
            '.afd-service-row span:first-child{opacity:.75}' +
            '.afd-warn{color:#fbbf24;font-weight:bold}' +
            '.afd-bad{color:#f87171;font-weight:bold}' +
            '.afd-close{display:flex;align-items:center;justify-content:center;background:#f59e0b;color:#1a1205;font-weight:bold;border-radius:12px;padding:10px 0;font-size:.95rem;text-align:center}' +
            '.afd-close.focus{background:#ffffff;color:#1a1205;animation:afd-glow 2.2s ease-in-out infinite}' +
            '@keyframes afd-glow{0%,100%{box-shadow:0 0 0 0 rgba(245,158,11,0)}50%{box-shadow:0 0 0 6px rgba(245,158,11,.35)}}' +
            '.sfm-retry.focus{background:#ffffff;color:#1a1205;animation:afd-glow 2.2s ease-in-out infinite}' +
            '.sfm-loader{text-align:center;padding:30px 0;font-size:2rem;animation:sfm-spin 1s linear infinite;display:inline-block}' +
            '.sfm-loader-wrap{text-align:center;padding:20px 0}' +
            '.sfm-err{text-align:center;padding:20px;opacity:.7}' +
            '.sfm-updated{font-size:.72rem;opacity:.4;text-align:center;margin-top:4px}' +
            '.afd-close-x{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.25);color:#fff;cursor:pointer}' +
            '.afd-close-x.focus{background:rgba(249,115,22,.35);border-color:#f97316;box-shadow:0 0 0 3px rgba(249,115,22,.45)}' +
            '@media (max-height:850px){' +
                '.afd-hero{padding:8px 14px;margin-bottom:6px}' +
                '.afd-hero-value{font-size:1.5rem}' +
                '.afd-tile{padding:7px 10px;margin-bottom:6px}' +
                '.afd-tile-value{font-size:1.05rem}' +
                '.afd-tile-label{font-size:.64rem}' +
                '.afd-row{padding:7px 10px;margin-bottom:6px}' +
                '.afd-service{padding:7px 10px;margin-bottom:6px;font-size:.76rem}' +
                '.afd-close{padding:8px 0}' +
            '}' +
            '@media (max-height:650px){' +
                '.afd-hero{padding:5px 14px;margin-bottom:5px}' +
                '.afd-hero-label{font-size:.62rem}' +
                '.afd-hero-value{font-size:1.15rem;line-height:1.02}' +
                '.afd-hero-sub{font-size:.7rem}' +
                '.afd-ecard{padding:5px 10px}' +
                '.afd-evalue{font-size:1rem}' +
                '.afd-esub{font-size:.66rem}' +
                '.afd-earn{margin-bottom:5px}' +
                '.afd-tile{padding:5px 10px;margin-bottom:5px}' +
                '.afd-tile-value{font-size:.92rem}' +
                '.afd-tile-label{font-size:.6rem}' +
                '.afd-tile-sub{display:none}' +
                '.afd-row{padding:5px 10px;margin-bottom:5px;font-size:.8rem}' +
                '.afd-service{padding:5px 10px;margin-bottom:2px;font-size:.72rem;line-height:1.35}' +
            '}' +
            '@keyframes sfm-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}' +
            '</style>';
        if (!$('#auris-fuel-styles-v32').length) $('head').append(style);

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

        function fetchUrl(url, callback) {
            var net = new Lampa.Reguest();
            net.timeout(12000);
            net.silent(url, function (data) {
                callback(null, data);
            }, function () {
                callback('error', null);
            });
        }

        function fetchPage(page, callback) {
            fetchUrl(GAS_URL + '?page=' + page, callback);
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
            gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
            banknote: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>'
        };

        function icon(name, color) {
            return '<svg class="afd-icon" viewBox="0 0 24 24" fill="none" stroke="' + (color || 'currentColor') + '" ' +
                'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                (ICON_PATHS[name] || '') + '</svg>';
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

        function buildContent(homeData, fuelAnalysis, earnings) {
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

            // Заработок, полный профит: неделя, месяц, год (проект EarningsBot Lampa)
            if (earnings && earnings.week && earnings.month && earnings.year) {
                function ecard(label, value, sub) {
                    return '<div class="afd-ecard"><div class="afd-elabel">' + label + '</div>' +
                        '<div class="afd-evalue">' + fmtKm(value) + ' <small>zł</small></div>' +
                        '<div class="afd-esub">' + sub + '</div></div>';
                }
                var monthNames = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
                var mk = String(earnings.month.key || '');
                var mNum = parseInt(mk.slice(5, 7), 10);
                var monthName = (mNum >= 1 && mNum <= 12) ? monthNames[mNum - 1] : 'месяц';
                var yearName = mk.slice(0, 4) || String(new Date().getFullYear());
                html += '<div class="afd-earn">' +
                    ecard(icon('banknote', '#4ade80') + 'Заработок · неделя', earnings.week.life, 'полный профит · прошлая неделя') +
                    ecard('Заработок · ' + monthName, earnings.month.life, 'полный профит') +
                    ecard('Заработок · ' + yearName + ' год', earnings.year.life, 'полный профит') +
                    '</div>';
            }

            // Плитки: месяц, запас хода, расход газа и бензина
            var tiles = '';
            if (month && month.cost > 0) {
                tiles += '<div class="afd-tile"><div class="afd-tile-label">' + icon('calendar', '#fb7185') + 'Текущий месяц</div>' +
                    '<div class="afd-tile-value">' + fmtMoney(month.cost) + ' <small>zł</small></div>' +
                    '<div class="afd-tile-sub">' + fmtLiters(month.liters) + ' л · ' + month.count + ' ' +
                    plural(month.count, 'заправка', 'заправки', 'заправок') + '</div></div>';
            }
            var avgGas = fuelAnalysis ? parseFloat(String(fuelAnalysis.avgConsGas || '').replace(',', '.')) : NaN;
            if (avgGas > 0) {
                var range = Math.round(34 / avgGas * 100);
                tiles += '<div class="afd-tile"><div class="afd-tile-label">' + icon('route', '#4ade80') + 'Запас хода</div>' +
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
                tiles += consTile(icon('flame', '#f59e0b') + 'Газ · ср. расход', fuelAnalysis.avgConsGas, '#f59e0b');
                tiles += consTile(icon('droplet', '#38bdf8') + 'Бензин · ср. расход', fuelAnalysis.avgConsPetrol, '#38bdf8');
            }
            if (tiles) html += '<div class="afd-tiles">' + tiles + '</div>';

            // Последняя заправка одной строкой
            if (fuelAnalysis && fuelAnalysis.lastFill) {
                var lf = fuelAnalysis.lastFill;
                html += '<div class="afd-row"><span>' + icon('receipt', '#f59e0b') + 'Последняя: ' + esc(lf.date || '—') +
                    ' · ' + esc(lf.fuelType || '—') + ' · ' + fmtLiters(lf.fuelAmount) + ' л</span>' +
                    '<b>' + fmtMoney(lf.totalCost) + ' zł</b></div>';
            }

            // Сроки ТО и пробег — сервер их уже отдаёт
            if (homeData) {
                var service = serviceRow(icon('wrench', '#a78bfa') + 'Масло', homeData.nextOilChange) +
                    serviceRow(icon('flame', '#f59e0b') + 'Газовое ТО', homeData.gasServiceDue) +
                    serviceRow(icon('cog', '#94a3b8') + 'Масло КПП', homeData.nextGearboxOilChange) +
                    serviceRow(icon('activity', '#fb7185') + 'Диагностика', homeData.nextDiagnostic);
                var insurance = parseFloat(homeData.insuranceEnds);
                if (!isNaN(insurance)) {
                    var insCls = insurance <= 30 ? 'afd-warn' : '';
                    service += '<div class="afd-service-row"><span>' + icon('shield', '#34d399') + 'Страховка</span>' +
                        '<span class="' + insCls + '">ещё ' + fmtKm(insurance) + ' ' +
                        plural(Math.round(insurance), 'день', 'дня', 'дней') + '</span></div>';
                }
                if (homeData.endKm) {
                    service += '<div class="afd-service-row"><span>' + icon('gauge', '#38bdf8') + 'Пробег</span>' +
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

        function writeCache(homeData, analysis, earnings) {
            try {
                Lampa.Storage.set(CACHE_KEY, {
                    ts: Date.now(),
                    home: homeData,
                    analysis: analysis,
                    earnings: earnings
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
                '<div style="text-align:center;margin-top:6px">' +
                    '<div class="selector sfm-close afd-close-x" title="Закрыть">' +
                        '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>' +
                    '</div>' +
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

            function render(homeData, analysis, earnings, updatedTs, errorText) {
                if (closed) return;
                var body = html.find('.sfm-body');
                var content = buildContent(homeData, analysis, earnings);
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
                    render(cache.home, cache.analysis, cache.earnings, cache.ts, null);
                } else if (!force) {
                    html.find('.sfm-body').html(
                        '<div class="sfm-title">Загружаем данные...</div>' +
                        '<div class="sfm-loader-wrap"><span class="sfm-loader">⌛</span></div>');
                }

                var homeData = null, fuelData = null, earnData = null, homeErr = false, fuelErr = false, pending = 3;

                function tryRender() {
                    pending--;
                    if (pending > 0 || closed) return;
                    var analysis = fuelData ? analyzeFuel(fuelData) : (cache ? cache.analysis : null);
                    var home = homeData || (cache ? cache.home : null);
                    var errorText = null;
                    if (homeErr && fuelErr) errorText = 'Не удалось загрузить данные. Проверь интернет.';
                    else if (homeErr || fuelErr) errorText = 'Часть данных не загрузилась.';
                    var earnings = earnData || (cache ? cache.earnings : null);
                    if (!homeErr && !fuelErr) writeCache(home, analysis, earnings);
                    render(home, analysis, earnings, Date.now(), errorText);
                }

                fetchPage('home', function (err, data) {
                    if (!err && data) homeData = data; else homeErr = true;
                    tryRender();
                });
                fetchPage('fuel', function (err, data) {
                    if (!err && Array.isArray(data)) fuelData = data; else fuelErr = true;
                    tryRender();
                });
                fetchUrl(EARN_URL, function (err, data) {
                    if (!err && data && !data.error) earnData = data;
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
