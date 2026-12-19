// Shared enhancements loaded on every page: floating Get Estimate button + mobile services dropdown.
(function () {
    var root = new URL('..', document.currentScript.src).href;

    function init() {
        // Floating CTA - skipped on pages that already have their own sticky bar
        if (!document.querySelector('.sticky-cta') && !document.body.hasAttribute('data-no-fab')) {
            var target = document.querySelector('#contact, #quote, #reserve, #rfp');
            var href = target ? '#' + target.id : root + '#contact';
            var fab = document.createElement('div');
            fab.className = 'bh-fab';
            fab.innerHTML = '<a class="bh-fab-call" href="tel:3607100409" aria-label="Call Bell &amp; Hammer">&#9742;</a>' +
                '<a class="bh-fab-cta" href="' + href + '">Get Estimate</a>';
            document.body.appendChild(fab);
            var update = function () {
                var show = window.scrollY > 500;
                if (target) {
                    var r = target.getBoundingClientRect();
                    if (r.top < window.innerHeight && r.bottom > 0) show = false;
                }
                fab.classList.toggle('visible', show);
            };
            window.addEventListener('scroll', update, { passive: true });
            update();
        }
        footerExtras();
        jobberForms();
        tapeMeasure();
        chalkLines();
        levelBubbles();
        if (isSpanish()) loadTranslator();
    }

    // ── Jobber request forms: loading message, direct-link fallback, and what happens next ──
    function jobberForms() {
        document.querySelectorAll('iframe[src*="getjobber.com"]').forEach(function (frame) {
            if (frame.dataset.bhWrapped) return;
            frame.dataset.bhWrapped = '1';
            var direct = frame.src.replace('/embedded_new', '/new');
            var box = document.createElement('div');
            box.className = 'bh-jobber';
            frame.parentNode.insertBefore(box, frame);
            box.appendChild(frame);
            var loading = document.createElement('div');
            loading.className = 'bh-jobber-loading';
            loading.setAttribute('role', 'status');
            loading.innerHTML = '<span class="bh-jobber-spin" aria-hidden="true"></span>Loading the request form&hellip;';
            box.appendChild(loading);
            frame.addEventListener('load', function () { box.classList.add('loaded'); });
            var after = document.createElement('div');
            after.className = 'bh-form-after';
            after.innerHTML =
                '<p class="bh-form-fallback">Form not loading? <a href="' + direct + '" target="_blank" rel="noopener">Open it in a new tab</a> or call <a href="tel:3607100409">(360) 710-0409</a>.</p>' +
                (/rentals/.test(location.pathname) ? '' : '<div class="bh-next"><div class="bh-next-title">What happens next</div><ol>' +
                '<li><strong>We review your request</strong> and reach out to talk through the project.</li>' +
                '<li><strong>We schedule a site visit</strong> if the project needs one, so nothing is priced blind.</li>' +
                '<li><strong>You get a written estimate</strong> with the scope spelled out. No obligation.</li>' +
                '</ol></div>');
            box.parentNode.insertBefore(after, box.nextSibling);
        });
    }

    var reduceMotion =window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ── Tape-measure reading bar: pulls out across the top as you scroll ──
    function tapeMeasure() {
        if (document.querySelector('.bh-tape')) return;
        var tape = document.createElement('div');
        tape.className = 'bh-tape';
        tape.setAttribute('aria-hidden', 'true');
        tape.innerHTML = '<div class="bh-tape-blade"></div>';
        document.body.appendChild(tape);
        var blade = tape.firstChild, queued = false;
        function update() {
            queued = false;
            var max = document.documentElement.scrollHeight - window.innerHeight;
            var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
            blade.style.width = (p * 100) + '%';
            tape.classList.toggle('out', p > 0.005);
        }
        function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
        window.addEventListener('scroll', queue, { passive: true });
        window.addEventListener('resize', queue);
        update();
    }

    // ── Chalk-line snap at the top of each section that follows another ──
    function chalkLines() {
        var sections = Array.prototype.filter.call(document.querySelectorAll('section.section'), function (s) {
            var prev = s.previousElementSibling;
            return prev && prev.matches('section.section');
        });
        if (!sections.length) return;
        var lines = sections.map(function (s) {
            var line = document.createElement('div');
            line.className = 'bh-chalk';
            line.setAttribute('aria-hidden', 'true');
            var dust = '';
            for (var i = 0; i < 26; i++) {
                var x = (Math.random() * 100).toFixed(1);
                var dx = ((Math.random() - 0.5) * 24).toFixed(1);
                var dy = (-6 - Math.random() * 16).toFixed(1);
                var size = (1 + Math.random() * 2).toFixed(1);
                var delay = (0.32 + Math.random() * 0.12).toFixed(2);
                dust += '<i style="left:' + x + '%;width:' + size + 'px;height:' + size + 'px;--dx:' + dx + 'px;--dy:' + dy + 'px;animation-delay:' + delay + 's"></i>';
            }
            line.innerHTML = '<span class="bh-chalk-line"></span>' + dust;
            s.insertBefore(line, s.firstChild);
            return line;
        });
        if (reduceMotion || !('IntersectionObserver' in window)) {
            lines.forEach(function (l) { l.classList.add('snapped', 'still'); });
            return;
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (!e.isIntersecting) return;
                e.target.classList.add('snapped');
                io.unobserve(e.target);
            });
        }, { rootMargin: '0px 0px -18% 0px' });
        lines.forEach(function (l) { io.observe(l); });
    }

    // ── Level vial on service cards: bubble settles to center on hover (or on scroll for touch screens) ──
    function levelBubbles() {
        var cards = document.querySelectorAll('.service-card');
        if (!cards.length) return;
        cards.forEach(function (c) {
            if (c.querySelector('.bh-level')) return;
            var v = document.createElement('span');
            v.className = 'bh-level';
            v.setAttribute('aria-hidden', 'true');
            v.innerHTML = '<span class="bh-level-bubble"></span>';
            c.appendChild(v);
        });
        if (window.matchMedia('(hover: hover)').matches || !('IntersectionObserver' in window)) return;
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) { e.target.classList.toggle('bh-leveled', e.isIntersecting); });
        }, { rootMargin: '-35% 0px -35% 0px' });
        cards.forEach(function (c) { io.observe(c); });
    }

    // ── Cursor spotlight on cards: a soft gold light follows the pointer (mouse/trackpad only) ──
    function spotlights() {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        document.querySelectorAll('.service-card, .review-card, .tier').forEach(function (c) {
            if (c.querySelector('.bh-glow')) return;
            c.classList.add('bh-spot');
            var g = document.createElement('span');
            g.className = 'bh-glow';
            g.setAttribute('aria-hidden', 'true');
            c.insertBefore(g, c.firstChild);
            c.addEventListener('pointermove', function (e) {
                var r = c.getBoundingClientRect();
                c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
                c.style.setProperty('--my', (e.clientY - r.top) + 'px');
            });
        });
    }

    // ── Español: Google's page translator, remembered across pages by its own googtrans cookie ──
    function isSpanish() { return /(^|;\s*)googtrans=\/en\/es/.test(document.cookie); }

    function setSpanish(on) {
        var host = location.hostname.replace(/^www\./, '');
        var value = on ? '/en/es' : '';
        var expiry = on ? '' : '; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        // Google reads/writes the cookie on both the host and the bare domain, so set and clear both
        document.cookie = 'googtrans=' + value + '; path=/' + expiry;
        document.cookie = 'googtrans=' + value + '; path=/; domain=.' + host + expiry;
        location.reload();
    }

    function loadTranslator() {
        // Keep the company name, phone and email exactly as written
        var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        var hits = [], n;
        while ((n = walker.nextNode())) {
            if (/Bell & Hammer|\(360\) 710-0409|admin@bellnhammer\.biz/.test(n.nodeValue) && !n.parentNode.closest('script,style,.notranslate')) hits.push(n);
        }
        hits.forEach(function (node) {
            var span = document.createElement('span');
            span.innerHTML = node.nodeValue.replace(/&/g, '&amp;').replace(/</g, '&lt;')
                .replace(/(Bell &amp; Hammer|\(360\) 710-0409|admin@bellnhammer\.biz)/g, '<span class="notranslate">$1</span>');
            node.parentNode.replaceChild(span, node);
        });
        document.querySelectorAll('.nav-logo, a[href^="tel:"], a[href^="mailto:"], .fn-email').forEach(function (el) { el.classList.add('notranslate'); });
        var holder = document.createElement('div');
        holder.id = 'bh-gt';
        holder.style.display = 'none';
        document.body.appendChild(holder);
        window.bhTranslateInit = function () {
            new window.google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'es', autoDisplay: false }, 'bh-gt');
        };
        var s = document.createElement('script');
        s.src = 'https://translate.google.com/translate_a/element.js?cb=bhTranslateInit';
        document.body.appendChild(s);
    }

    // ── Footer: shop motto + language switch ──
    function footerExtras() {
        var bottom = document.querySelector('.footer-bottom');
        if (!bottom || document.querySelector('.bh-lang')) return;
        var row = document.createElement('div');
        row.className = 'bh-footer-extra';
        var spanish = isSpanish();
        row.innerHTML = '<span class="bh-motto">Measure twice, cut once, call back the same day.</span>' +
            '<button type="button" class="bh-lang notranslate" lang="' + (spanish ? 'en' : 'es') + '">' +
            (spanish ? 'View in English' : 'Ver en Español') + '</button>';
        bottom.parentNode.insertBefore(row, bottom);
        row.querySelector('.bh-lang').addEventListener('click', function () { setSpanish(!spanish); });
    }

    // Capture phase so this runs before each page's own "close menu on link click" handler
    document.addEventListener('click', function (e) {
        var t = e.target.closest && e.target.closest('.dd-toggle');
        var collapsed = window.matchMedia('(max-width: 1280px)').matches ||
            (document.documentElement.classList.contains('translated-ltr') && window.matchMedia('(max-width: 1500px)').matches);
        if (!t || !collapsed) return;
        e.preventDefault();
        e.stopPropagation();
        t.parentNode.classList.toggle('dd-open');
    }, true);

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
