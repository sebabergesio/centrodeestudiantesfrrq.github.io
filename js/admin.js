/* ============================================================
   admin.js · Panel del Centro de Estudiantes
   Requiere js/config.js y js/campus.js (expone window.CEUT).
   El token se guarda solo en sessionStorage.
   ============================================================ */
(function () {
    'use strict';

    var api = window.CEUT;
    if (!api) return;

    var TOKEN_KEY = 'ceut_admin_token';
    var token = sessionStorage.getItem(TOKEN_KEY) || '';
    var mensajes = [];
    var tutorias = [];

    function $(sel) { return document.querySelector(sel); }
    function escapar(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function fecha(v) {
        if (!v) return '';
        var d = new Date(v);
        return isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat('es-AR', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        }).format(d);
    }

    var alerta = $('#adminError');
    function error(mensaje) {
        if (!alerta) return;
        alerta.textContent = mensaje;
        alerta.classList.add('is-visible');
    }
    function limpiarError() {
        if (!alerta) return;
        alerta.textContent = '';
        alerta.classList.remove('is-visible');
    }
    function notificar(mensaje) {
        var estado = $('#adminStatus');
        if (estado) estado.textContent = mensaje || '';
    }

    function sesionActiva(activa) {
        var login = $('#adminLogin');
        var panel = $('#adminPanel');
        if (login) login.style.display = activa ? 'none' : '';
        if (panel) panel.style.display = activa ? '' : 'none';
        if (activa) {
            var aviso = $('#adminDemoNotice');
            if (aviso && api.esDemo()) aviso.classList.add('is-visible');
        }
    }

    function manejarError(err) {
        if (/401|jwt|expired|invalid/i.test(err.message)) {
            sessionStorage.removeItem(TOKEN_KEY);
            token = '';
            sesionActiva(false);
            error('La sesión venció. Ingresá nuevamente.');
        } else {
            error(err.message);
        }
    }

    /* ---------- Mensajes ---------- */
    function pintarMensaje(m) {
        var estado = api.estados[m.estado] || m.estado;
        var html = '<div class="admin-item" data-id="' + escapar(m.id) + '">';
        html += '<div class="admin-item-cab"><div><strong>' + escapar(m.tipo) + ' · ' + escapar(m.categoria) + '</strong>';
        html += '<div class="ceut-mensaje-fecha">' + escapar(fecha(m.fecha || m.created_at)) + ' · ' + escapar(m.codigo || ticketCorto(m.id)) + '</div></div>';
        html += '<span class="ceut-estado" data-estado="' + escapar(m.estado) + '">' + escapar(estado) + '</span></div>';
        html += '<p class="ceut-mensaje-texto">' + escapar(m.mensaje) + '</p>';
        if (m.contacto) html += '<p class="ceut-tutor-nombre"><i class="fas fa-address-card"></i> Contacto: ' + escapar(m.contacto) + '</p>';

        html += '<div class="admin-editor">';
        html += '<textarea class="ceut-textarea admin-respuesta" placeholder="Escribí la respuesta…">' + escapar(m.respuesta || '') + '</textarea>';
        html += '<div class="admin-item-acciones">';
        html += '<button type="button" class="admin-btn ceut-primario" data-accion="guardar"><i class="fas fa-paper-plane"></i> Guardar y responder</button>';
        html += '<button type="button" class="admin-btn" data-accion="revision"><i class="fas fa-eye"></i> Marcar en revisión</button>';
        html += '<button type="button" class="admin-btn ceut-peligro" data-accion="borrar"><i class="fas fa-trash"></i> Eliminar</button>';
        html += '</div></div></div>';
        return html;
    }

    function ticketCorto(id) { return '#' + String(id).slice(-6); }

    function filtrarMensajes() {
        var destino = $('#adminMensajes');
        if (!destino) return;
        var filtro = $('#adminFiltroEstado') ? $('#adminFiltroEstado').value : '';
        var visibles = mensajes.filter(function (m) { return !filtro || m.estado === filtro; });
        destino.innerHTML = visibles.length
            ? visibles.map(pintarMensaje).join('')
            : '<div class="ceut-vacio"><i class="fas fa-inbox"></i>No hay mensajes en este estado.</div>';
        var c = $('#adminMensajesCount');
        if (c) c.textContent = visibles.length + ' mensaje(s)';
    }

    function cargarMensajes() {
        return api.todosLosMensajes(token).then(function (datos) {
            mensajes = datos || [];
            filtrarMensajes();
        }).catch(manejarError);
    }

    /* ---------- Tutorías ---------- */
    function pintarTutoria(t) {
        var html = '<div class="admin-fila" data-id="' + escapar(t.id) + '">';
        html += '<div><strong>' + escapar(t.materia) + '</strong><small><i class="fas fa-chalkboard-user"></i> ' + escapar(t.tutor) +
            ' &nbsp;·&nbsp; <i class="fas fa-clock"></i> ' + escapar(t.horario) + '</small>' +
            (t.activa ? '' : ' <span class="ceut-chip">Inactiva</span>') + '</div>';
        html += '<div class="admin-item-acciones">';
        html += '<button type="button" class="admin-btn" data-accion="editar"><i class="fas fa-pen"></i> Editar</button>';
        html += '<button type="button" class="admin-btn" data-accion="activa"><i class="fas ' + (t.activa ? 'fa-eye-slash' : 'fa-eye') + '"></i> ' + (t.activa ? 'Desactivar' : 'Activar') + '</button>';
        html += '</div>';
        html += '<div class="admin-editor" style="display:none">';
        html += '<input class="ceut-input edit-materia" value="' + escapar(t.materia) + '" placeholder="Materia">';
        html += '<input class="ceut-input edit-tutor" value="' + escapar(t.tutor) + '" placeholder="Tutor">';
        html += '<input class="ceut-input edit-horario" value="' + escapar(t.horario) + '" placeholder="Horario">';
        html += '<div class="admin-item-acciones"><button type="button" class="admin-btn ceut-primario" data-accion="guardar-edit"><i class="fas fa-check"></i> Guardar</button>';
        html += '<button type="button" class="admin-btn" data-accion="cancelar"><i class="fas fa-xmark"></i> Cancelar</button></div></div></div>';
        return html;
    }

    function cargarTutorias() {
        return api.todasLasTutorias(token).then(function (datos) {
            tutorias = datos || [];
            var destino = $('#adminTutorias');
            if (destino) destino.innerHTML = tutorias.length
                ? tutorias.map(pintarTutoria).join('')
                : '<div class="ceut-vacio"><i class="fas fa-mug-hot"></i>Todavía no hay tutorías cargadas.</div>';
        }).catch(manejarError);
    }

    function recargarTodo() {
        limpiarError();
        return Promise.all([cargarMensajes(), cargarTutorias()]);
    }

    /* ---------- Eventos ---------- */
    var loginForm = $('#adminLoginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();
            limpiarError();
            var email = $('#adminEmail').value.trim();
            var password = $('#adminPassword').value;
            if (!email || !password) { error('Ingresá email y contraseña.'); return; }
            api.login(email, password).then(function (datos) {
                token = datos.access_token;
                sessionStorage.setItem(TOKEN_KEY, token);
                sesionActiva(true);
                notificar('Sesión iniciada.');
                recargarTodo();
            }).catch(function (err) { error(err.message); });
        });
    }

    var logout = $('#adminLogout');
    if (logout) {
        logout.addEventListener('click', function () {
            sessionStorage.removeItem(TOKEN_KEY);
            token = '';
            sesionActiva(false);
            notificar('Sesión cerrada.');
        });
    }

    var filtroEstado = $('#adminFiltroEstado');
    if (filtroEstado) filtroEstado.addEventListener('input', filtrarMensajes);

    var listaMensajes = $('#adminMensajes');
    if (listaMensajes) {
        listaMensajes.addEventListener('click', function (e) {
            var boton = e.target.closest('button[data-accion]');
            if (!boton) return;
            var item = boton.closest('.admin-item');
            var id = item && item.dataset.id;
            var mensaje = mensajes.find(function (m) { return String(m.id) === String(id); });
            if (!mensaje) return;
            var accion = boton.dataset.accion;
            var respuesta = $('.admin-respuesta', item).value.trim();

            if (accion === 'borrar') {
                if (!window.confirm('¿Eliminar este mensaje permanentemente?')) return;
                api.borrarMensaje(id, token).then(function () { notificar('Mensaje eliminado.'); recargarTodo(); }).catch(manejarError);
                return;
            }
            if (accion === 'revision' && !respuesta) {
                api.responderMensaje(id, { respuesta: '', estado: 'en_revision' }, token)
                    .then(function () { notificar('Marcado en revisión.'); recargarTodo(); }).catch(manejarError);
                return;
            }
            if (accion === 'guardar' || accion === 'revision') {
                if (!respuesta) { error('Escribí una respuesta antes de guardar.'); return; }
                api.responderMensaje(id, { respuesta: respuesta, estado: 'respondido' }, token)
                    .then(function () { notificar('Respuesta publicada.'); recargarTodo(); }).catch(manejarError);
            }
        });
    }

    var listaTutorias = $('#adminTutorias');
    if (listaTutorias) {
        listaTutorias.addEventListener('click', function (e) {
            var boton = e.target.closest('button[data-accion]');
            if (!boton) return;
            var fila = boton.closest('.admin-fila');
            var id = fila && fila.dataset.id;
            var t = tutorias.find(function (x) { return String(x.id) === String(id); });
            if (!t) return;
            var accion = boton.dataset.accion;
            var editor = $('.admin-editor', fila);

            if (accion === 'editar') {
                editor.style.display = editor.style.display === 'none' ? 'grid' : 'none';
                return;
            }
            if (accion === 'cancelar') { editor.style.display = 'none'; return; }
            if (accion === 'activa') {
                api.actualizarTutoria(id, { activa: !t.activa }, token)
                    .then(function () { notificar('Tutoría actualizada.'); recargarTodo(); }).catch(manejarError);
                return;
            }
            if (accion === 'guardar-edit') {
                var datos = {
                    materia: $('.edit-materia', fila).value.trim(),
                    tutor: $('.edit-tutor', fila).value.trim(),
                    horario: $('.edit-horario', fila).value.trim()
                };
                if (!datos.materia || !datos.tutor || !datos.horario) { error('Completá los tres campos.'); return; }
                api.actualizarTutoria(id, datos, token)
                    .then(function () { notificar('Tutoría actualizada.'); recargarTodo(); }).catch(manejarError);
            }
        });
    }

    var formTutoria = $('#adminTutoriaForm');
    if (formTutoria) {
        formTutoria.addEventListener('submit', function (e) {
            e.preventDefault();
            var datos = {
                materia: $('#tMateria').value.trim(),
                tutor: $('#tTutor').value.trim(),
                horario: $('#tHorario').value.trim()
            };
            if (!datos.materia || !datos.tutor || !datos.horario) { error('Completá materia, tutor y horario.'); return; }
            api.guardarTutoria(datos, token).then(function () {
                formTutoria.reset();
                notificar('Tutoría agregada.');
                recargarTodo();
            }).catch(manejarError);
        });
    }

    if (token) { sesionActiva(true); recargarTodo(); }
    else sesionActiva(false);
})();
