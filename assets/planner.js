// Project planner: ballpark cost estimator + timeline visualizer. Renders into #estimator and #timeline.
(function () {
    // [low, high] dollars per unit for Standard / Mid-Range / Premium finishes.
    // Set deliberately toward the LOW end of typical Kitsap County pricing (owner's call, Dec 2026):
    // the calculator is a starting point, and the written estimate after a site visit sets the real price.
    var COST = {
        bath:     { label: 'Bathroom Remodel', unit: 'sq ft of bathroom', size: 50, min: 20, max: 200, tiers: [[200, 300], [300, 425], [425, 600]] },
        kitchen:  { label: 'Kitchen Remodel', unit: 'sq ft of kitchen', size: 150, min: 60, max: 500, tiers: [[100, 150], [150, 225], [225, 350]] },
        addition: { label: 'Home Addition / ADU', unit: 'sq ft of new space', size: 400, min: 100, max: 1500, tiers: [[200, 275], [275, 350], [350, 475]] },
        deck:     { label: 'Deck', unit: 'sq ft of deck', size: 300, min: 50, max: 1500, tiers: [[30, 40], [40, 55], [55, 80]] },
        fence:    { label: 'Fence', unit: 'linear ft of fence', size: 150, min: 20, max: 1500, tiers: [[25, 35], [35, 50], [50, 70]] },
        roof:     { label: 'Roof Replacement', unit: 'sq ft of roof', size: 2000, min: 500, max: 6000, tiers: [[5, 7], [7, 10], [10, 15]] },
        siding:   { label: 'Siding', unit: 'sq ft of wall', size: 1800, min: 300, max: 6000, tiers: [[7, 10], [10, 15], [15, 22]] },
        flooring: { label: 'Flooring', unit: 'sq ft of floor', size: 500, min: 50, max: 4000, tiers: [[5, 8], [8, 12], [12, 18]] },
        paint:    { label: 'Interior Paint', unit: 'sq ft of floor area', size: 1200, min: 100, max: 5000, tiers: [[2.5, 4], [4, 5.5], [5.5, 8]] },
        windows:  { label: 'Window Replacement', unit: 'windows', size: 8, min: 1, max: 40, tiers: [[600, 900], [900, 1300], [1300, 2000]] }
    };
    var TIERS = ['Standard', 'Mid-Range', 'Premium'];

    // Phases in working days [min, max]; addition phases are in weeks
    var TIMELINE = {
        bath: { label: 'Bathroom Remodel', unit: 'days', phases: [['Demo & haul-off', 1, 2], ['Framing & prep', 2, 3], ['Waterproofing & tile', 5, 8], ['Vanity, glass & trim', 3, 4], ['Paint, punch & walkthrough', 1, 2]] },
        kitchen: { label: 'Kitchen Remodel', unit: 'days', phases: [['Demo & haul-off', 2, 4], ['Framing, drywall & texture', 5, 7], ['Cabinet installation', 3, 5], ['Countertop template & install', 7, 10], ['Backsplash & flooring', 4, 6], ['Paint, trim & punch list', 3, 5]] },
        deck: { label: 'Deck Build', unit: 'days', phases: [['Layout & footings', 2, 3], ['Framing', 3, 5], ['Decking', 2, 3], ['Railings & stairs', 2, 3], ['Cleanup & walkthrough', 1, 1]] },
        fence: { label: 'Fence Install', unit: 'days', phases: [['Layout & locates', 1, 1], ['Set posts', 1, 2], ['Rails & boards', 2, 3], ['Gates & hardware', 1, 1]] },
        roof: { label: 'Roof Replacement', unit: 'days', phases: [['Material delivery & protection', 1, 1], ['Tear-off', 1, 2], ['Deck repair & underlayment', 1, 2], ['Roofing install', 2, 4], ['Flashing, vents & cleanup', 1, 1]] },
        addition: { label: 'Addition / ADU', unit: 'weeks', phases: [['Design & engineering', 3, 6], ['Permitting', 4, 8], ['Foundation', 2, 3], ['Framing & dry-in', 3, 5], ['Rough inspections & insulation', 1, 2], ['Drywall, finishes & trim', 3, 5], ['Final inspection & punch', 1, 1]] }
    };

    // Deep links for ads: /calculator?project=bath&size=60&finish=premium (also works on /#planner).
    // Every param is optional; utm_campaign is reported to Google with each calculator event.
    var Q = new URLSearchParams(location.search);
    var ALIAS = { bathroom: 'bath', bathrooms: 'bath', kitchens: 'kitchen', adu: 'addition', additions: 'addition', decks: 'deck',
        fences: 'fence', fencing: 'fence', roofing: 'roof', window: 'windows', floor: 'flooring', painting: 'paint' };
    var qProject = (Q.get('project') || '').toLowerCase();
    qProject = ALIAS[qProject] || qProject;
    var qTier = { standard: 0, mid: 1, 'mid-range': 1, midrange: 1, premium: 2, luxury: 2 }[(Q.get('finish') || Q.get('tier') || '').toLowerCase()];
    var qSize = parseInt(Q.get('size'), 10);
    var campaign = Q.get('utm_campaign') || '';
    var tracked = false;
    function track(name, extra) {
        if (typeof gtag !== 'function') return;
        var p = { event_category: 'calculator', campaign: campaign || '(none)' };
        for (var k in extra) p[k] = extra[k];
        gtag('event', name, p);
    }

    function money(n) { return '$' + (Math.round(n / 500) * 500).toLocaleString('en-US'); }
    function opts(map) { return Object.keys(map).map(function (k) { return '<option value="' + k + '">' + map[k].label + '</option>'; }).join(''); }
    function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }

    var est = document.getElementById('estimator');
    if (est) {
        est.appendChild(el('<div class="pl-card">' +
            '<div class="pl-row"><label class="pl-field"><span>Project</span><select id="plType">' + opts(COST) + '</select></label>' +
            '<label class="pl-field"><span id="plUnit">Size</span><input id="plSize" type="number" inputmode="numeric"></label></div>' +
            '<input id="plRange" type="range" aria-label="Project size">' +
            '<div class="pl-field"><span>Finish Level</span><div class="pl-tiers" role="radiogroup">' +
            TIERS.map(function (t, i) { return '<button type="button" role="radio" data-t="' + i + '"' + (i === 1 ? ' class="on" aria-checked="true"' : ' aria-checked="false"') + '>' + t + '</button>'; }).join('') +
            '</div></div>' +
            '<div class="pl-out"><span>Starting Ballpark</span><strong id="plOut">\u2014</strong><small id="plPer"></small></div>' +
            '<p class="pl-note"><strong>Starting point, not a quote.</strong> These ranges sit at the lower end of typical Kitsap County pricing so you have a place to start. Your actual price comes from a free, written estimate after we see the space, and it can be higher depending on site conditions, structural or water damage, material selections, permits, engineering and access. Appliances, fixtures and owner-selected materials are not included. Nothing here is an offer or a bid.</p>' +
            '<a href="#quote-form" class="btn btn-rust pl-cta">Request a Detailed Estimate</a></div>'));
        var type = est.querySelector('#plType'), size = est.querySelector('#plSize'), range = est.querySelector('#plRange'),
            unit = est.querySelector('#plUnit'), out = est.querySelector('#plOut'), per = est.querySelector('#plPer'), tier = 1;
        var calc = function () {
            var c = COST[type.value], n = Math.max(0, +size.value || 0), r = c.tiers[tier];
            out.textContent = n ? money(n * r[0]) + ' \u2013 ' + money(n * r[1]) : '\u2014';
            per.textContent = TIERS[tier] + ' \u00b7 ' + '$' + r[0].toLocaleString() + '\u2013$' + r[1].toLocaleString() + ' per ' + c.unit.replace(/^sq ft of .*/, 'sq ft').replace(/^linear ft.*/, 'linear ft').replace(/^windows$/, 'window');
        };
        var setType = function () {
            var c = COST[type.value];
            unit.textContent = 'Size (' + c.unit + ')';
            range.min = c.min; range.max = c.max; range.step = c.max > 100 ? 10 : 1;
            size.value = range.value = c.size;
            calc();
        };
        type.addEventListener('change', setType);
        range.addEventListener('input', function () { size.value = range.value; calc(); });
        size.addEventListener('input', function () { range.value = size.value; calc(); });
        var tierBtns = est.querySelectorAll('.pl-tiers button');
        var setTier = function (t) {
            tier = t;
            tierBtns.forEach(function (x, i) { x.classList.toggle('on', i === t); x.setAttribute('aria-checked', i === t); });
            calc();
        };
        tierBtns.forEach(function (b) { b.addEventListener('click', function () { setTier(+b.dataset.t); }); });
        // First real interaction counts as "used" once per visit
        est.addEventListener('change', function () { if (!tracked) { tracked = true; track('calculator_used', { project: type.value }); } });
        est.addEventListener('click', function (e) {
            if (e.target.closest('.pl-tiers button') && !tracked) { tracked = true; track('calculator_used', { project: type.value }); }
            if (e.target.closest('.pl-cta')) track('calculator_quote_click', { project: type.value, finish: TIERS[tier], size: size.value });
        });

        if (COST[qProject]) type.value = qProject;
        setType();
        if (qSize > 0) { size.value = range.value = qSize; calc(); }
        if (qTier !== undefined) setTier(qTier);
    }

    var tl = document.getElementById('timeline');
    if (tl) {
        tl.appendChild(el('<div class="pl-card"><label class="pl-field"><span>Project</span><select id="tlType">' + opts(TIMELINE) + '</select></label>' +
            '<div class="tl-total"><span>Typical Duration</span><strong id="tlTotal"></strong></div><div class="tl-chart" id="tlChart"></div>' +
            '<p class="pl-note">Durations are typical working time once work starts. Permit review, custom-order materials and weather can extend the schedule \u2014 your written estimate includes a project-specific timeline.</p></div>'));
        var tt = tl.querySelector('#tlType'), chart = tl.querySelector('#tlChart'), total = tl.querySelector('#tlTotal');
        var draw = function () {
            var p = TIMELINE[tt.value], lo = 0, hi = 0, start = 0;
            p.phases.forEach(function (ph) { lo += ph[1]; hi += ph[2]; });
            var span = p.phases.reduce(function (s, ph) { return s + (ph[1] + ph[2]) / 2; }, 0);
            var fmt = function (a, b) {
                if (p.unit === 'weeks') return a === b ? a + ' wk' : a + '\u2013' + b + ' wks';
                return a === b ? a + (a === 1 ? ' day' : ' days') : a + '\u2013' + b + ' days';
            };
            total.textContent = p.unit === 'weeks' ? Math.round(lo / 4.3) + '\u2013' + Math.round(hi / 4.3) + ' months' :
                (hi >= 10 ? Math.max(1, Math.round(lo / 5)) + '\u2013' + Math.round(hi / 5) + ' weeks' : fmt(lo, hi));
            chart.innerHTML = p.phases.map(function (ph, i) {
                var mid = (ph[1] + ph[2]) / 2, left = start / span * 100, w = mid / span * 100;
                start += mid;
                return '<div class="tl-row" style="--d:' + (i * 70) + 'ms"><div class="tl-name">' + ph[0] + '<em>' + fmt(ph[1], ph[2]) + '</em></div>' +
                    '<div class="tl-track"><div class="tl-bar" style="left:' + left + '%;width:' + w + '%"></div></div></div>';
            }).join('');
        };
        tt.addEventListener('change', draw);
        if (TIMELINE[qProject]) tt.value = qProject;
        draw();
    }

    // Arriving from a calculator link: jump straight to the planner
    var planner = document.getElementById('planner');
    var deepLink = /^\/calculator\/?$/.test(location.pathname) || location.hash === '#planner' || COST[qProject];
    if (planner && deepLink) {
        track('calculator_view', { project: qProject || '(none)' });
        planner.querySelectorAll('.reveal').forEach(function (r) { r.classList.add('visible', 'in'); });
        // Lazy images above the planner grow as they load, so keep it pinned until the page settles
        // or the visitor scrolls on their own.
        var pinned = true, stop = function () { pinned = false; };
        ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, stop, { once: true, passive: true }); });
        var pin = function () { if (pinned) window.scrollTo({ top: planner.getBoundingClientRect().top + window.pageYOffset, behavior: 'instant' }); };
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
        pin();
        window.addEventListener('load', pin);
        document.addEventListener('load', function (e) { if (e.target.tagName === 'IMG') pin(); }, true);
        [250, 700, 1500, 2500, 3500].forEach(function (ms) { setTimeout(pin, ms); });
        setTimeout(stop, 10000);
    }
})();
