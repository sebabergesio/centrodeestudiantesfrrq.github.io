/* ============================================================
   novedades.js · Slider dinámico + modal de novedades (Inicio)
   ============================================================ */
(function () {
    'use strict';

    var api = window.CEUT;
    var slider = document.getElementById('novedadesSlider');
    if (!api || !slider) return;

    var track = document.getElementById('novedadesTrack');
    var dotsBox = document.getElementById('novDots');
    var prev = document.getElementById('novPrev');
    var next = document.getElementById('novNext');
    var modal = document.getElementById('novModal');

    var FALLBACK = [
        {
            titulo: 'Calendario de finales', tag: 'Académico',
            resumen: 'Consultá las fechas de exámenes finales y organizá tu cuatrimestre con el calendario oficial de la facultad.',
            contenido: 'En la sección Académico vas a encontrar el calendario oficial de exámenes finales, los formularios de solicitudes y las licencias estudiantiles. Recordá revisarlo antes de inscribirte.'
        },
        {
            titulo: 'Cursos gratuitos', tag: 'Campus',
            resumen: 'Accedé a cursos online con y sin certificación para potenciar tu formación profesional.',
            contenido: 'Desde Campus Virtual podés acceder a los cursos gratuitos y a los grupos de Telegram donde se comparten novedades y materiales.'
        },
        {
            titulo: 'Buzón de quejas y propuestas', tag: 'Participación',
            resumen: 'Enviá tu opinión de forma anónima y consultá el estado de las respuestas publicadas.',
            contenido: 'Tu opinión nos ayuda a mejorar. Podés enviar una queja, propuesta, sugerencia o consulta, y seguirla después con tu código de seguimiento y el contacto que hayas usado.'
        }
    ];

    var DATOS = [];
    var indice = 0;
    var timer = null;
    var ultimoFoco = null;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function $(id) { return document.getElementById(id); }
    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function fecha(v) {
        if (!v) return '';
        var d = new Date(v);
        if (isNaN(d.getTime())) return '';
        return new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: 'long', year: 'numeric' }).format(d);
    }

    function pintarSlide(n) {
        var media = n.imagen_url
            ? '<img src="' + esc(n.imagen_url) + '" alt="' + esc(n.titulo) + '" loading="lazy" />'
            : '<div class="nov-sin-imagen"><i class="fas fa-newspaper"></i></div>';
        var formato = n.formato === 'vertical' ? 'vertical' : 'horizontal';
        return '<article class="nov-slide nov-formato-' + formato + '" data-indice="' + DATOS.indexOf(n) + '" tabindex="0">' +
            '<div class="nov-slide-copy">' +
                '<span class="fx-slide-tag">' + esc(n.tag || 'Novedad') + '</span>' +
                '<h3>' + esc(n.titulo) + '</h3>' +
                '<p>' + esc(n.resumen) + '</p>' +
                '<span class="nov-slide-leer"><i class="fas fa-arrow-right"></i> Leer novedad completa</span>' +
            '</div>' +
            '<div class="nov-slide-media">' + media + '</div>' +
        '</article>';
    }

    function go(i) {
        if (!DATOS.length) return;
        indice = (i + DATOS.length) % DATOS.length;
        track.style.transform = 'translateX(-' + (indice * 100) + '%)';
        var dots = dotsBox.querySelectorAll('.fx-dot');
        for (var j = 0; j < dots.length; j++) dots[j].classList.toggle('active', j === indice);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function start() {
        stop();
        if (DATOS.length < 2) return;
        timer = setInterval(function () { go(indice + 1); }, reduce ? 12000 : 6000);
    }

    function abrir(i) {
        var n = DATOS[i];
        if (!n) return;
        ultimoFoco = document.activeElement;
        $('novModalTag').textContent = n.tag || 'Novedad';
        $('novModalTitle').textContent = n.titulo;
        $('novModalFecha').textContent = fecha(n.created_at);
        $('novModalContenido').textContent = n.contenido || n.resumen || '';
        $('novModalBanner').className = 'nov-modal-banner nov-formato-' + (n.formato === 'vertical' ? 'vertical' : 'horizontal');
        $('novModalBanner').innerHTML = n.imagen_url
            ? '<img src="' + esc(n.imagen_url) + '" alt="' + esc(n.titulo) + '" />'
            : '<i class="fas fa-newspaper"></i>';
        modal.hidden = false;
        document.body.style.overflow = 'hidden';
        var cerrar = modal.querySelector('.nov-modal-close');
        if (cerrar) cerrar.focus();
    }
    function cerrar() {
        if (modal.hidden) return;
        modal.hidden = true;
        document.body.style.overflow = '';
        if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
    }

    function render(lista) {
        DATOS = (lista && lista.length) ? lista : FALLBACK;
        track.innerHTML = DATOS.map(pintarSlide).join('');
        dotsBox.innerHTML = '';
        DATOS.forEach(function (_, i) {
            var dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'fx-dot' + (i === 0 ? ' active' : '');
            dot.setAttribute('aria-label', 'Ir a la novedad ' + (i + 1));
            dot.addEventListener('click', function () { go(i); start(); });
            dotsBox.appendChild(dot);
        });
        go(0);
        start();
    }

    track.addEventListener('click', function (e) {
        var slide = e.target.closest('.nov-slide');
        if (slide) abrir(parseInt(slide.dataset.indice, 10));
    });
    track.addEventListener('keydown', function (e) {
        var slide = e.target.closest('.nov-slide');
        if (slide && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            abrir(parseInt(slide.dataset.indice, 10));
        }
    });

    if (prev) prev.addEventListener('click', function () { go(indice - 1); start(); });
    if (next) next.addEventListener('click', function () { go(indice + 1); start(); });

    slider.addEventListener('mouseenter', stop);
    slider.addEventListener('mouseleave', start);
    slider.addEventListener('focusin', stop);
    slider.addEventListener('focusout', start);
    slider.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { go(indice + 1); start(); }
        if (e.key === 'ArrowLeft') { go(indice - 1); start(); }
    });

    var touchX = null;
    slider.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; stop(); }, { passive: true });
    slider.addEventListener('touchend', function (e) {
        if (touchX !== null) {
            var dx = e.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 45) go(indice + (dx < 0 ? 1 : -1));
            touchX = null;
        }
        start();
    }, { passive: true });

    modal.addEventListener('click', function (e) {
        if (e.target.closest('[data-close]')) cerrar();
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') cerrar();
    });

    api.novedadesPublicas().then(render).catch(function () { render(FALLBACK); });
})();
