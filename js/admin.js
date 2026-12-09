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
    var novedades = [];
    var pendientesAnteriores = null;
    var avisosActivos = false;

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
        var busqueda = $('#adminBuscar') ? $('#adminBuscar').value.toLowerCase().trim() : '';
        var visibles = mensajes.filter(function (m) {
            if (filtro && m.estado !== filtro) return false;
            if (!busqueda) return true;
            return [m.codigo, m.tipo, m.categoria, m.mensaje, m.contacto]
                .join(' ').toLowerCase().indexOf(busqueda) !== -1;
        });
        destino.innerHTML = visibles.length
            ? visibles.map(pintarMensaje).join('')
            : '<div class="ceut-vacio"><i class="fas fa-inbox"></i>' + ((filtro || busqueda) ? 'No hay mensajes con esos filtros.' : 'Todavía no hay mensajes.') + '</div>';
        var c = $('#adminMensajesCount');
        if (c) c.textContent = visibles.length + ' mensaje(s)';
    }

    function cargarMensajes() {
        return api.todosLosMensajes(token).then(function (datos) {
            mensajes = datos || [];
            filtrarMensajes();
            var pendientes = mensajes.filter(function (m) { return m.estado === 'pendiente'; }).length;
            var badge = $('#adminPendientes');
            if (badge) badge.textContent = pendientes + ' pendiente(s)';
            pendientesAnteriores = pendientes;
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
        html += '<button type="button" class="admin-btn ceut-peligro" data-accion="borrar"><i class="fas fa-trash"></i> Eliminar</button>';
        html += '</div>';
        html += '<div class="admin-editor" style="display:none">';
        html += '<input class="ceut-input edit-materia" value="' + escapar(t.materia) + '" placeholder="Materia">';
        html += '<input class="ceut-input edit-tutor" value="' + escapar(t.tutor) + '" placeholder="Tutor">';
        html += '<input class="ceut-input edit-horario" value="' + escapar(t.horario) + '" placeholder="Horario">';
        html += '<div class="admin-item-acciones"><button type="button" class="admin-btn ceut-primario" data-accion="guardar-edit"><i class="fas fa-check"></i> Guardar</button>';
        html += '<button type="button" class="admin-btn" data-accion="cancelar"><i class="fas fa-xmark"></i> Cancelar</button></div></div></div>';
        return html;
    }

    function filtrarTutorias() {
        var destino = $('#adminTutorias');
        if (!destino) return;
        var busqueda = $('#adminBuscarTutoria') ? $('#adminBuscarTutoria').value.toLowerCase().trim() : '';
        var visibles = tutorias.filter(function (t) {
            return !busqueda || [t.materia, t.tutor, t.horario].join(' ').toLowerCase().indexOf(busqueda) !== -1;
        });
        destino.innerHTML = visibles.length
            ? visibles.map(pintarTutoria).join('')
            : '<div class="ceut-vacio"><i class="fas fa-mug-hot"></i>' + (busqueda ? 'No hay tutorías con ese filtro.' : 'Todavía no hay tutorías cargadas.') + '</div>';
    }

    function cargarTutorias() {
        return api.todasLasTutorias(token).then(function (datos) {
            tutorias = datos || [];
            filtrarTutorias();
        }).catch(manejarError);
    }

    /* ---------- Novedades ---------- */
    function pintarNovedad(n) {
        var img = n.imagen_url
            ? '<img class="admin-novedad-img" src="' + escapar(n.imagen_url) + '" alt="" />'
            : '<div class="admin-novedad-sin"><i class="fas fa-newspaper"></i></div>';
        var html = '<div class="admin-fila" data-id="' + escapar(n.id) + '">';
        html += img;
        html += '<div style="flex:1; min-width:180px"><strong>' + escapar(n.titulo) + '</strong>';
        html += '<small>' + escapar(n.tag || 'Novedad') + ' · ' + (n.formato === 'vertical' ? 'Vertical' : 'Horizontal') + ' · orden ' + escapar(n.orden || 0) + (n.activa ? '' : ' · <b>Borrador</b>') + '</small>';
        html += '<div class="ceut-tutor-nombre" style="margin-top:4px">' + escapar(n.resumen || '') + '</div></div>';
        html += '<div class="admin-item-acciones">';
        html += '<button type="button" class="admin-btn" data-accion="editar"><i class="fas fa-pen"></i> Editar</button>';
        html += '<button type="button" class="admin-btn" data-accion="activa"><i class="fas ' + (n.activa ? 'fa-eye-slash' : 'fa-eye') + '"></i> ' + (n.activa ? 'Desactivar' : 'Publicar') + '</button>';
        html += '<button type="button" class="admin-btn ceut-peligro" data-accion="borrar"><i class="fas fa-trash"></i> Eliminar</button>';
        html += '</div></div>';
        return html;
    }

    function cargarNovedades() {
        return api.todasLasNovedades(token).then(function (datos) {
            novedades = datos || [];
            var destino = $('#adminNovedades');
            if (destino) destino.innerHTML = novedades.length
                ? novedades.map(pintarNovedad).join('')
                : '<div class="ceut-vacio"><i class="fas fa-newspaper"></i>Todavía no hay novedades cargadas.</div>';
        }).catch(manejarError);
    }

    function limpiarFormNovedad() {
        var form = $('#adminNovedadForm');
        if (!form) return;
        form.reset();
        $('#nId').value = '';
        $('#nOrden').value = '0';
        $('#nFormato').value = 'horizontal';
        $('#nActiva').checked = true;
        $('#nGuardar').innerHTML = '<i class="fas fa-plus"></i> Agregar novedad';
        $('#nCancelar').style.display = 'none';
    }

    function recargarTodo() {
        limpiarError();
        return Promise.all([cargarMensajes(), cargarTutorias(), cargarNovedades()]);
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
    var buscarMensajes = $('#adminBuscar');
    if (buscarMensajes) buscarMensajes.addEventListener('input', filtrarMensajes);
    var buscarTutorias = $('#adminBuscarTutoria');
    if (buscarTutorias) buscarTutorias.addEventListener('input', filtrarTutorias);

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
            if (accion === 'borrar') {
                if (!window.confirm('¿Eliminar esta tutoría?')) return;
                api.borrarTutoria(id, token)
                    .then(function () { notificar('Tutoría eliminada.'); recargarTodo(); }).catch(manejarError);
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

    /* ---------- Eventos de novedades ---------- */
    var formNovedad = $('#adminNovedadForm');
    if (formNovedad) {
        formNovedad.addEventListener('submit', function (e) {
            e.preventDefault();
            var titulo = $('#nTitulo').value.trim();
            var resumen = $('#nResumen').value.trim();
            var contenido = $('#nContenido').value.trim();
            if (titulo.length < 3 || !resumen || !contenido) { error('Completá título, resumen y contenido.'); return; }

            var id = $('#nId').value;
            var actual = novedades.find(function (n) { return String(n.id) === String(id); });
            var archivo = $('#nImagen').files[0];
            var datos = {
                titulo: titulo,
                resumen: resumen,
                contenido: contenido,
                tag: $('#nTag').value.trim(),
                formato: $('#nFormato').value,
                orden: parseInt($('#nOrden').value, 10) || 0,
                activa: $('#nActiva').checked
            };

            function guardar(imagenUrl) {
                if (imagenUrl) datos.imagen_url = imagenUrl;
                var promesa = id ? api.actualizarNovedad(id, datos, token) : api.guardarNovedad(datos, token);
                promesa.then(function () {
                    notificar(id ? 'Novedad actualizada.' : 'Novedad publicada.');
                    limpiarFormNovedad();
                    recargarTodo();
                }).catch(manejarError);
            }

            if (archivo) {
                notificar('Subiendo imagen…');
                api.subirImagen(archivo, token).then(guardar).catch(manejarError);
            } else {
                guardar(actual ? actual.imagen_url : null);
            }
        });
    }

    var cancelarNovedad = $('#nCancelar');
    if (cancelarNovedad) cancelarNovedad.addEventListener('click', limpiarFormNovedad);

    var listaNovedades = $('#adminNovedades');
    if (listaNovedades) {
        listaNovedades.addEventListener('click', function (e) {
            var boton = e.target.closest('button[data-accion]');
            if (!boton) return;
            var fila = boton.closest('.admin-fila');
            var id = fila && fila.dataset.id;
            var n = novedades.find(function (x) { return String(x.id) === String(id); });
            if (!n) return;
            var accion = boton.dataset.accion;

            if (accion === 'editar') {
                $('#nId').value = n.id;
                $('#nTitulo').value = n.titulo || '';
                $('#nTag').value = n.tag || '';
                $('#nResumen').value = n.resumen || '';
                $('#nContenido').value = n.contenido || '';
                $('#nOrden').value = n.orden || 0;
                $('#nFormato').value = n.formato || 'horizontal';
                $('#nActiva').checked = !!n.activa;
                $('#nGuardar').innerHTML = '<i class="fas fa-check"></i> Guardar cambios';
                $('#nCancelar').style.display = '';
                $('#adminNovedadForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            if (accion === 'activa') {
                api.actualizarNovedad(id, { activa: !n.activa }, token)
                    .then(function () { notificar('Novedad actualizada.'); recargarTodo(); }).catch(manejarError);
                return;
            }
            if (accion === 'borrar') {
                if (!window.confirm('¿Eliminar esta novedad?')) return;
                api.borrarNovedad(id, token)
                    .then(function () { notificar('Novedad eliminada.'); recargarTodo(); }).catch(manejarError);
            }
        });
    }

    /* ---------- Avisos de nuevos mensajes ---------- */
    function actualizarPendientes() {
        if (!token) return;
        api.contarPendientes(token).then(function (n) {
            var badge = $('#adminPendientes');
            if (badge) badge.textContent = n + ' pendiente(s)';
            if (pendientesAnteriores !== null && n > pendientesAnteriores && avisosActivos &&
                'Notification' in window && Notification.permission === 'granted') {
                try {
                    new Notification('Nuevo mensaje para el Centro de Estudiantes', {
                        body: 'Hay ' + n + ' mensaje(s) pendiente(s) de revisión.'
                    });
                } catch (e) { /* notificaciones no disponibles */ }
            }
            pendientesAnteriores = n;
        }).catch(function () { /* silencioso: es solo un chequeo periódico */ });
    }

    var btnAvisos = $('#adminAvisos');
    if (btnAvisos) {
        btnAvisos.addEventListener('click', function () {
            if (!('Notification' in window)) { notificar('Este navegador no admite avisos.'); return; }
            Notification.requestPermission().then(function (permiso) {
                if (permiso === 'granted') {
                    avisosActivos = true;
                    btnAvisos.innerHTML = '<i class="fas fa-bell"></i> Avisos activados';
                    notificar('Te avisaremos cuando lleguen nuevos mensajes.');
                } else {
                    notificar('Permiso denegado: no se pueden enviar avisos.');
                }
            });
        });
    }
    window.setInterval(actualizarPendientes, 30000);

    if (token) { sesionActiva(true); recargarTodo(); }
    else sesionActiva(false);
})();
