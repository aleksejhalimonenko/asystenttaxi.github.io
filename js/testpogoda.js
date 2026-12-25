(function () {
    'use strict';

    // Топливо · Auris — плагин Lampa, версия 2.0.0 (25.12.2026)
    // Изменения v2: защита от двойной загрузки, стандартный старт по appready,
    // кэш сводки на 15 минут, честные ошибки с кнопкой «Повторить»,
    // фокус пульта возвращается туда, откуда открыли, данные экранируются,
    // расчёты по датам (а не по порядку строк), средний расход взвешен по км.

    if (window.auris_fuel_plugin) return;
    window.auris_fuel_plugin = true;

    var GAS_URL = 'https://script.google.com/macros/s/AKfycbwbmbhFKSKTcZx1zQZcYYs8xeNKxCZKRqFNpRSrcS4VvEaSyKNfIQtymnFw0YkL-V6L/exec';
    var CACHE_KEY = 'auris_fuel_cache_v2';
    var CACHE_TTL = 15 * 60 * 1000;

    function startPlugin() {

        var style = '<style id="auris-fuel-styles">' +
            '.sfm{padding:16px 12px;min-width:260px}' +
            '.sfm-title{font-size:1rem;opacity:.5;margin-bottom:12px;text-align:center}' +
            '.sfm-block{background:rgba(255,255,255,.07);border-radius:10px;padding:10px 14px;margin-bottom:8px}' +
            '.sfm-block-title{font-size:.75rem;opacity:.45;margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em}' +
            '.sfm-row{display:flex;justify-content:space-between;align-items:center;padding:3px 0}' +
            '.sfm-row span:first-child{opacity:.6;font-size:.85rem}' +
            '.sfm-row span:last-child{font-weight:bold;color:var(--main-color)}' +
            '.sfm-big{font-size:1.4rem;font-weight:bold;color:var(--main-color);text-align:center;padding:4px 0}' +
            '.sfm-period{font-size:.75rem;opacity:.4;text-align:center;margin-top:-4px;margin-bottom:6px}' +
            '.sfm-loader{text-align:center;padding:30px 0;font-size:2rem;animation:sfm-spin 1s linear infinite;display:inline-block}' +
            '.sfm-loader-wrap{text-align:center;padding:20px 0}' +
            '.sfm-err{text-align:center;padding:20px;opacity:.7}' +
            '.sfm-updated{font-size:.72rem;opacity:.4;text-align:center;margin-top:4px}' +
            '@keyframes sfm-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}' +
            '</style>';
        if (!$('#auris-fuel-styles').length) $('head').append(style);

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

        function buildContent(homeData, fuelAnalysis) {
            var html = '';

            if (homeData && homeData.hasFuelData) {
                html += '<div class="sfm-block">' +
                    '<div class="sfm-block-title">⛽ Топливо за неделю</div>' +
                    '<div class="sfm-big">' + fmtMoney(homeData.weeklyFuelCost) + ' zł</div>' +
                    '<div class="sfm-period">' + esc(homeData.weeklyFuelPeriod || '') + '</div>';
                if (fuelAnalysis && fuelAnalysis.week.liters > 0) {
                    html += '<div class="sfm-row"><span>Заправлено</span><span>' + fmtLiters(fuelAnalysis.week.liters) + ' л</span></div>';
                    html += '<div class="sfm-row"><span>Заправок</span><span>' + fuelAnalysis.week.count + ' раз</span></div>';
                }
                html += '</div>';
            }

            if (fuelAnalysis && fuelAnalysis.month.cost > 0) {
                html += '<div class="sfm-block">' +
                    '<div class="sfm-block-title">📅 Текущий месяц</div>' +
                    '<div class="sfm-row"><span>Потрачено</span><span>' + fmtMoney(fuelAnalysis.month.cost) + ' zł</span></div>' +
                    '<div class="sfm-row"><span>Заправлено</span><span>' + fmtLiters(fuelAnalysis.month.liters) + ' л</span></div>' +
                    '<div class="sfm-row"><span>Заправок</span><span>' + fuelAnalysis.month.count + ' раз</span></div>' +
                    '</div>';
            }

            if (fuelAnalysis && (fuelAnalysis.avgConsGas || fuelAnalysis.avgConsPetrol)) {
                html += '<div class="sfm-block">' +
                    '<div class="sfm-block-title">📊 Средний расход (посл. 5 заправок)</div>';
                if (fuelAnalysis.avgConsGas) {
                    html += '<div class="sfm-row"><span>Газ</span><span>' + esc(fuelAnalysis.avgConsGas) + ' л/100км</span></div>';
                }
                if (fuelAnalysis.avgConsPetrol) {
                    html += '<div class="sfm-row"><span>Бензин</span><span>' + esc(fuelAnalysis.avgConsPetrol) + ' л/100км</span></div>';
                }
                html += '</div>';
            }

            if (fuelAnalysis && fuelAnalysis.lastFill) {
                var lf = fuelAnalysis.lastFill;
                html += '<div class="sfm-block">' +
                    '<div class="sfm-block-title">🕐 Последняя заправка</div>' +
                    '<div class="sfm-row"><span>Дата</span><span>' + esc(lf.date || '—') + '</span></div>' +
                    '<div class="sfm-row"><span>Тип</span><span>' + esc(lf.fuelType || '—') + '</span></div>' +
                    '<div class="sfm-row"><span>Объём</span><span>' + fmtLiters(lf.fuelAmount) + ' л</span></div>' +
                    '<div class="sfm-row"><span>Сумма</span><span>' + fmtMoney(lf.totalCost) + ' zł</span></div>';
                if (parseFloat(lf.fuelConsumption) > 0) {
                    html += '<div class="sfm-row"><span>Расход</span><span>' +
                        esc(String(lf.fuelConsumption).replace('.', ',')) + ' л/100км</span></div>';
                }
                html += '</div>';
            }

            if (homeData && homeData.endKm) {
                html += '<div class="sfm-block">' +
                    '<div class="sfm-block-title">🚗 Пробег</div>' +
                    '<div class="sfm-row"><span>Текущий</span><span>' + esc(homeData.endKm) + ' км</span></div>';
                if (homeData.distance) {
                    html += '<div class="sfm-row"><span>За период</span><span>' + esc(homeData.distance) + ' км</span></div>';
                }
                html += '</div>';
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
                '<div class="navigation-tabs__item selector sfm-retry" style="margin-top:16px;width:100%;justify-content:center;display:none">' +
                    '<span>Повторить</span>' +
                '</div>' +
                '<div class="navigation-tabs__item selector sfm-close" style="margin-top:8px;width:100%;justify-content:center">' +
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
                size: 'medium',
                onBack: close
            });

            Lampa.Controller.add('auris_fuel_modal', {
                toggle: function () { Lampa.Controller.collectionSet(html); },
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
                        body.append('<div class="sfm-updated">Обновлено в ' + hh + ':' + mm + '</div>');
                    }
                    if (errorText) {
                        body.append('<div class="sfm-updated">' + esc(errorText) + '</div>');
                    }
                } else {
                    body.html('<div class="sfm-err">' + esc(errorText || 'Нет данных') + '</div>');
                }
                html.find('.sfm-retry').toggle(!!errorText);
                Lampa.Controller.collectionSet(html);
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
