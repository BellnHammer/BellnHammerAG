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
        if (isSpanish()) loadTranslator();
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
