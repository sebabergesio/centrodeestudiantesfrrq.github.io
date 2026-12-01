/* ============================================================
   effects.js · capa futurista compartida
   Fondo, progreso, ticker, carruseles, órbitas, reveal y tilt.
   No modifica el contenido existente: solo agrega elementos.
   ============================================================ */
(function () {
    'use strict';

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    var NEWS = [
        'Calendario de finales',
        'Nuevos cursos gratuitos',
        'Buzón de quejas y sugerencias anónimas',
        'Psicóloga disponible',
        'Licencias estudiantiles',
        'Canales de WhatsApp por año'
    ];

    /* ---- Clase de página ---- */
    var page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '');
    document.body.classList.add('page-' + page);

    /* ---- Barra de progreso de scroll ---- */
    if (!document.querySelector('.fx-progress')) {
        var progress = document.createElement('div');
        progress.className = 'fx-progress';
        progress.setAttribute('aria-hidden', 'true');
        document.body.appendChild(progress);
        var ticking = false;
        function updateProgress() {
            var max = document.documentElement.scrollHeight - window.innerHeight;
            var pct = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
            progress.style.width = pct.toFixed(2) + '%';
            ticking = false;
        }
        window.addEventListener('scroll', function () {
            if (!ticking) { ticking = true; requestAnimationFrame(updateProgress); }
        }, { passive: true });
        updateProgress();
    }

    /* ---- Fondo animado ---- */
    if (!document.querySelector('.fx-layer')) {
        var layer = document.createElement('div');
        layer.className = 'fx-layer';
        layer.setAttribute('aria-hidden', 'true');
        layer.innerHTML = '<span class="fx-orb fx-orb--one"></span><span class="fx-orb fx-orb--two"></span>';
        document.body.insertBefore(layer, document.body.firstChild);
    }

    /* ---- Órbitas decorativas en las cabeceras ---- */
    var header = document.querySelector('.page-header');
    if (header && !header.querySelector('.fx-orbit')) {
        var orbit = document.createElement('div');
        orbit.className = 'fx-orbit fx-orbit--header';
        orbit.setAttribute('aria-hidden', 'true');
        orbit.innerHTML = '<span></span><span></span><i class="fas fa-atom"></i>';
        header.appendChild(orbit);
    }

    /* ---- Revelado al scrollear ---- */
    var targets = document.querySelectorAll(
        '.card-asym, .card-white, .curso-card, .faq-item, .logo-item, .section-title, .telegram-section, .contacto-rapido, .licencias-section'
    );
    Array.prototype.forEach.call(targets, function (el, i) {
        el.classList.add('reveal');
        el.style.transitionDelay = (Math.min(i % 6, 5) * 60) + 'ms';
    });
    if ('IntersectionObserver' in window && !reduce) {
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
        Array.prototype.forEach.call(targets, function (el) { io.observe(el); });
    } else {
        Array.prototype.forEach.call(targets, function (el) { el.classList.add('is-visible'); });
    }
    requestAnimationFrame(function () {
        Array.prototype.forEach.call(targets, function (el) {
            if (el.getBoundingClientRect().top < window.innerHeight * 0.95) el.classList.add('is-visible');
        });
    });

    /* ---- Tilt 3D en las cards ---- */
    if (finePointer && !reduce) {
        Array.prototype.forEach.call(document.querySelectorAll('.card-asym, .card-white, .curso-card'), function (card) {
            var frame = null;
            card.addEventListener('mousemove', function (e) {
                if (frame) return;
                frame = requestAnimationFrame(function () {
                    var r = card.getBoundingClientRect();
                    var x = (e.clientX - r.left) / r.width - 0.5;
                    var y = (e.clientY - r.top) / r.height - 0.5;
                    card.style.setProperty('--tilt-x', (-y * 5).toFixed(2) + 'deg');
                    card.style.setProperty('--tilt-y', (x * 5).toFixed(2) + 'deg');
                    frame = null;
                });
            });
            card.addEventListener('mouseleave', function () {
                card.style.setProperty('--tilt-x', '0deg');
                card.style.setProperty('--tilt-y', '0deg');
            });
        });
    }

    /* ---- Ticker de novedades (en TODAS las páginas) ---- */
    if (!document.querySelector('.fx-ticker')) {
        var anchor = document.querySelector('.hero') || header;
        var list = document.querySelector('.hero-side ul');
        var texts = list
            ? Array.prototype.map.call(list.querySelectorAll('li'), function (li) { return li.textContent.trim(); })
            : NEWS;
        if (anchor && texts.length) {
            var ticker = document.createElement('div');
            ticker.className = 'fx-ticker';
            ticker.setAttribute('aria-hidden', 'true');
            var track = document.createElement('div');
            track.className = 'fx-ticker-track';
            texts.concat(texts).forEach(function (text) {
                var item = document.createElement('span');
                item.className = 'fx-ticker-item';
                item.textContent = text;
                track.appendChild(item);
            });
            ticker.appendChild(track);
            anchor.parentNode.insertBefore(ticker, anchor.nextSibling);
        }
    }

    /* ---- Carruseles ---- */
    var SLIDES = {
        campus: [
            ['Participación', 'Buzón de quejas', 'Enviá tu opinión de forma anónima y consultá las respuestas.', 'fa-comment-dots', 'https://docs.google.com/forms/d/e/1FAIpQLSe1qVreliO0O-VEeY2p8Hpz-jT7tFPw4RzKQaYjfTTI9MawNA/viewform'],
            ['Formación', 'Cursos gratuitos', 'Capacitación online con y sin certificación.', 'fa-graduation-cap', 'https://lab.fundacionypf.org/tec'],
            ['Orientación', 'Tutorías', 'Consultá la planilla de tutorías actualizada.', 'fa-chalkboard-user', 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR6ngqTuRbxC-RfJ9QWp0rNC4oAvkLE-1aAWh5ewM_8LBriF58wffQOxZY1VGtRuUpbuQqEP1IDG4II/pubhtml']
        ],
        academico: [
            ['Trámites', 'Licencias estudiantiles', 'Descargá la ordenanza y conocé todos los pasos.', 'fa-file-contract', 'archivos/Ord 1705 Licencias Estudiantiles.pdf'],
            ['Calendario', 'Fechas de finales', 'Consultá el calendario académico oficial.', 'fa-calendar-days', 'academico.html#calendario'],
            ['Formularios', 'Solicitudes online', 'Equivalencias, inasistencias y más trámites.', 'fa-file-pdf', 'academico.html']
        ],
        servicios: [
            ['Biblioteca', 'Libros digitales', 'eLibro, WeLibrary y catálogo KOHA.', 'fa-book-open', 'https://elibro.net/es/lc/utnfrrq/inicio'],
            ['Bienestar', 'Psicóloga disponible', 'Contención y orientación para estudiantes.', 'fa-heartbeat', 'ayuda.html'],
            ['Campus', 'Recursos online', 'Cursos y tutorías en un solo lugar.', 'fa-laptop', 'campus.html']
        ],
        ayuda: [
            ['Consultas', 'Preguntas frecuentes', 'Respuestas a las dudas más comunes.', 'fa-circle-question', 'ayuda.html#faq'],
            ['Contacto', 'Escribinos', 'WhatsApp, email o teléfono.', 'fa-headset', 'https://wa.me/543482211788'],
            ['Académico', 'Trámites y licencias', 'Todo lo que necesitás para gestionar.', 'fa-file-invoice', 'academico.html']
        ]
    };

    if (SLIDES[page] && header && !document.querySelector('.fx-slider--compact')) {
        var wrap = document.createElement('section');
        wrap.className = 'section fx-compact-wrap';
        wrap.setAttribute('aria-label', 'Accesos destacados');
        var inner = document.createElement('div');
        inner.className = 'container';
        var title = document.createElement('h2');
        title.className = 'section-title';
        title.innerHTML = '<i class="fas fa-bolt"></i> Accesos destacados';
        var slider = document.createElement('div');
        slider.className = 'fx-slider fx-slider--compact';
        slider.setAttribute('data-fx-slider', '');
        var track = document.createElement('div');
        track.className = 'fx-slider-track';
        SLIDES[page].forEach(function (s, i) {
            var slide = document.createElement('article');
            slide.className = 'fx-slide fx-slide--compact';
            slide.innerHTML =
                '<div class="fx-slide-copy">' +
                    '<span class="fx-slide-tag">' + s[0] + '</span>' +
                    '<h3>' + s[1] + '</h3>' +
                    '<p>' + s[2] + '</p>' +
                    '<a class="btn-primary" href="' + s[4] + '"' +
                        (s[4].charAt(0) === 'h' ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
                        'Ver más <i class="fas fa-arrow-right"></i></a>' +
                '</div>' +
                '<div class="fx-slide-visual" aria-hidden="true">' +
                    '<span class="fx-slide-ring"></span><span class="fx-slide-ring"></span>' +
                    '<i class="fas ' + s[3] + '"></i>' +
                '</div>';
            track.appendChild(slide);
        });
        slider.appendChild(track);
        var prev = document.createElement('button');
        prev.type = 'button';
        prev.className = 'fx-slider-btn prev';
        prev.setAttribute('aria-label', 'Anterior');
        prev.innerHTML = '<i class="fas fa-chevron-left"></i>';
        var next = document.createElement('button');
        next.type = 'button';
        next.className = 'fx-slider-btn next';
        next.setAttribute('aria-label', 'Siguiente');
        next.innerHTML = '<i class="fas fa-chevron-right"></i>';
        var dots = document.createElement('div');
        dots.className = 'fx-dots';
        slider.appendChild(prev);
        slider.appendChild(next);
        slider.appendChild(dots);
        inner.appendChild(title);
        inner.appendChild(slider);
        wrap.appendChild(inner);
        var tickerEl = document.querySelector('.fx-ticker');
        var before = tickerEl || header;
        before.parentNode.insertBefore(wrap, before.nextSibling);
    }

    function initSlider(root) {
        var track = root.querySelector('.fx-slider-track');
        var slides = track ? Array.prototype.slice.call(track.children) : [];
        var dotsBox = root.querySelector('.fx-dots');
        var prev = root.querySelector('.fx-slider-btn.prev');
        var next = root.querySelector('.fx-slider-btn.next');
        if (!slides.length || !dotsBox || !prev || !next || root.dataset.fxReady) return;
        root.dataset.fxReady = '1';

        var index = 0;
        var timer = null;

        slides.forEach(function (_, i) {
            var dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'fx-dot' + (i === 0 ? ' active' : '');
            dot.setAttribute('aria-label', 'Ir a la novedad ' + (i + 1));
            dot.addEventListener('click', function () { go(i); start(); });
            dotsBox.appendChild(dot);
        });
        var dots = Array.prototype.slice.call(dotsBox.children);

        function go(i) {
            index = (i + slides.length) % slides.length;
            track.style.transform = 'translateX(-' + (index * 100) + '%)';
            dots.forEach(function (dot, j) { dot.classList.toggle('active', j === index); });
        }
        function stop() { if (timer) { clearInterval(timer); timer = null; } }
        function start() {
            if (reduce) return;
            stop();
            timer = setInterval(function () { go(index + 1); }, 6000);
        }

        prev.addEventListener('click', function () { go(index - 1); start(); });
        next.addEventListener('click', function () { go(index + 1); start(); });
        root.addEventListener('mouseenter', stop);
        root.addEventListener('mouseleave', start);
        root.addEventListener('focusin', stop);
        root.addEventListener('focusout', start);
        root.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight') { go(index + 1); start(); }
            if (e.key === 'ArrowLeft') { go(index - 1); start(); }
        });
        root.tabIndex = 0;

        var touchX = null;
        root.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; stop(); }, { passive: true });
        root.addEventListener('touchend', function (e) {
            if (touchX !== null) {
                var dx = e.changedTouches[0].clientX - touchX;
                if (Math.abs(dx) > 45) go(index + (dx < 0 ? 1 : -1));
                touchX = null;
            }
            start();
        }, { passive: true });

        start();
    }

    Array.prototype.forEach.call(document.querySelectorAll('[data-fx-slider]'), initSlider);
})();
