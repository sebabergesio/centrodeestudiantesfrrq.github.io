/* ============================================================
   campus.js · Buzón de quejas, respuestas y tutorías
   Usa la API REST de Supabase. Si config.js no está completo,
   funciona en MODO DEMO con localStorage.
   ============================================================ */
(function () {
    'use strict';

    var CFG = window.CEUT_CONFIG || {};
    var URL_BASE = String(CFG.supabaseUrl || '').replace(/\/+$/, '');
    var KEY = String(CFG.supabaseKey || '');
    var DEMO = !URL_BASE || !KEY || /TU-PROYECTO|TU-PUBLISHABLE/i.test(URL_BASE + KEY);

    var TIPOS = ['Queja', 'Propuesta', 'Sugerencia', 'Consulta'];
    var CATEGORIAS = ['Tutorías', 'Académico', 'Docentes', 'Consultas', 'Otros'];
    var ESTADOS = {
        pendiente: 'Pendiente',
        en_revision: 'En revisión',
        respondido: 'Respondido'
    };

    var LS_MENSAJES = 'ceut_demo_mensajes';
    var LS_TUTORIAS = 'ceut_demo_tutorias';

    /* ---------- Utilidades ---------- */
    function $(sel, root) { return (root || document).querySelector(sel); }
    function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

    function escapar(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function fecha(value) {
        if (!value) return '';
        var d = new Date(value);
        if (isNaN(d.getTime())) return '';
        try {
            return new Intl.DateTimeFormat('es-AR', {
                day: '2-digit', month: 'short', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
            }).format(d);
        } catch (e) {
            return d.toLocaleString();
        }
    }

    function ticket(fila) {
        if (!fila) return 'CEUT-DEMO';
        if (fila.codigo) return fila.codigo;
        var n = String(fila.id || '').replace(/\D/g, '').slice(-6);
        return 'CEUT-' + (n || 'DEMO');
    }

    function generarCodigo() {
        return 'CEUT-' + String(Date.now()).slice(-6) + String(Math.floor(Math.random() * 90) + 10);
    }

    function demoLeer(clave) {
        try { return JSON.parse(localStorage.getItem(clave) || '[]'); }
        catch (e) { return []; }
    }
    function demoGuardar(clave, datos) {
        try { localStorage.setItem(clave, JSON.stringify(datos)); }
        catch (e) { /* almacenamiento lleno o bloqueado */ }
    }

    /* ---------- Capa de datos ---------- */
    function request(ruta, opciones) {
        opciones = opciones || {};
        var headers = {
            apikey: KEY,
            Authorization: 'Bearer ' + (opciones.token || KEY),
            Accept: 'application/json'
        };
        if (opciones.body !== undefined) headers['Content-Type'] = 'application/json';
        if (opciones.prefer) headers['Prefer'] = opciones.prefer;

        return fetch(URL_BASE + ruta, {
            method: opciones.method || 'GET',
            headers: headers,
            body: opciones.body !== undefined ? JSON.stringify(opciones.body) : undefined
        }).then(function (res) {
            if (!res.ok) {
                return res.text().then(function (texto) {
                    var mensaje = texto;
                    try {
                        var json = JSON.parse(texto);
                        mensaje = json.message || json.msg || json.error_description || texto;
                    } catch (e) { /* texto plano */ }
                    throw new Error(mensaje || ('Error HTTP ' + res.status));
                });
            }
            if (res.status === 204) return null;
            return res.text().then(function (texto) {
                if (!texto) return null;
                try { return JSON.parse(texto); }
                catch (e) { return null; }
            });
        });
    }

    var api = {
        esDemo: function () { return DEMO; },
        tipos: TIPOS,
        categorias: CATEGORIAS,
        estados: ESTADOS,

        /* Público: solo mensajes ya publicados por el centro */
        mensajesPublicos: function () {
            if (DEMO) {
                var datos = demoLeer(LS_MENSAJES)
                    .filter(function (m) { return m.estado !== 'pendiente'; })
                    .sort(function (a, b) { return new Date(b.fecha || b.created_at) - new Date(a.fecha || a.created_at); });
                return Promise.resolve(datos);
            }
            return request('/rest/v1/mensajes_publicos?select=*&order=created_at.desc&limit=100');
        },

        /* Público: tutorías activas */
        tutorias: function () {
            if (DEMO) {
                return Promise.resolve(demoLeer(LS_TUTORIAS).filter(function (t) { return t.activa !== false; }));
            }
            return request('/rest/v1/tutorias?select=id,materia,tutor,horario&activa=eq.true&order=materia.asc,horario.asc');
        },

        /* Público: enviar mensaje nuevo (siempre queda pendiente) */
        enviarMensaje: function (datos) {
            if (DEMO) {
                var fila = {
                    id: 'D' + Date.now(),
                    codigo: datos.codigo,
                    fecha: new Date().toISOString(),
                    tipo: datos.tipo,
                    categoria: datos.categoria,
                    mensaje: datos.mensaje,
                    contacto: datos.contacto || null,
                    estado: 'pendiente',
                    respuesta: null
                };
                var datosLocales = demoLeer(LS_MENSAJES);
                datosLocales.push(fila);
                demoGuardar(LS_MENSAJES, datosLocales);
                return Promise.resolve([fila]);
            }
            return request('/rest/v1/mensajes', {
                method: 'POST',
                body: {
                    codigo: datos.codigo,
                    tipo: datos.tipo,
                    categoria: datos.categoria,
                    mensaje: datos.mensaje,
                    contacto: datos.contacto || null
                }
            }).then(function () {
                return [{ id: null, codigo: datos.codigo }];
            });
        },

        /* Consulta privada: solo el mensaje que coincida con código + contacto */
        consultarMensaje: function (codigo, contacto) {
            if (DEMO) {
                var encontrado = demoLeer(LS_MENSAJES).find(function (m) {
                    return m.codigo && m.codigo.toLowerCase() === codigo.toLowerCase()
                        && m.contacto && m.contacto.toLowerCase() === contacto.toLowerCase();
                });
                return Promise.resolve(encontrado || null);
            }
            return request('/rest/v1/rpc/consultar_mensaje', {
                method: 'POST',
                body: { p_codigo: codigo, p_email: contacto }
            }).then(function (datos) { return Array.isArray(datos) ? datos[0] : datos; });
        },

        /* ---------- Administración ---------- */
        login: function (email, password) {
            if (DEMO) {
                return Promise.resolve({ access_token: 'demo', user: { email: email } });
            }
            return fetch(URL_BASE + '/auth/v1/token?grant_type=password', {
                method: 'POST',
                headers: { apikey: KEY, 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, password: password })
            }).then(function (res) {
                if (!res.ok) {
                    return res.text().then(function (texto) {
                        var mensaje = 'No se pudo iniciar sesión. Revisá email y contraseña.';
                        try {
                            var json = JSON.parse(texto);
                            if (json.msg || json.message || json.error_description) mensaje = json.msg || json.message || json.error_description;
                        } catch (e) { /* texto plano */ }
                        throw new Error(mensaje);
                    });
                }
                return res.json();
            });
        },

        todosLosMensajes: function (token) {
            if (DEMO) {
                return Promise.resolve(demoLeer(LS_MENSAJES).sort(function (a, b) {
                    return new Date(b.fecha || b.created_at) - new Date(a.fecha || a.created_at);
                }));
            }
            return request('/rest/v1/mensajes?select=*&order=created_at.desc&limit=300', { token: token });
        },

        responderMensaje: function (id, datos, token) {
            if (DEMO) {
                var datosLocales = demoLeer(LS_MENSAJES);
                var fila = datosLocales.find(function (m) { return String(m.id) === String(id); });
                if (fila) {
                    fila.respuesta = datos.respuesta;
                    fila.estado = datos.estado;
                }
                demoGuardar(LS_MENSAJES, datosLocales);
                return Promise.resolve([fila]);
            }
            return request('/rest/v1/mensajes?id=eq.' + encodeURIComponent(id), {
                method: 'PATCH',
                token: token,
                prefer: 'return=representation',
                body: { respuesta: datos.respuesta, estado: datos.estado }
            });
        },

        borrarMensaje: function (id, token) {
            if (DEMO) {
                demoGuardar(LS_MENSAJES, demoLeer(LS_MENSAJES).filter(function (m) { return String(m.id) !== String(id); }));
                return Promise.resolve(null);
            }
            return request('/rest/v1/mensajes?id=eq.' + encodeURIComponent(id), { method: 'DELETE', token: token });
        },

        todasLasTutorias: function (token) {
            if (DEMO) return Promise.resolve(demoLeer(LS_TUTORIAS));
            return request('/rest/v1/tutorias?select=*&order=materia.asc,horario.asc', { token: token });
        },

        guardarTutoria: function (datos, token) {
            if (DEMO) {
                var lista = demoLeer(LS_TUTORIAS);
                var fila = {
                    id: 'T' + Date.now(),
                    materia: datos.materia,
                    tutor: datos.tutor,
                    horario: datos.horario,
                    activa: datos.activa !== false
                };
                lista.push(fila);
                demoGuardar(LS_TUTORIAS, lista);
                return Promise.resolve([fila]);
            }
            return request('/rest/v1/tutorias', {
                method: 'POST', token: token, prefer: 'return=representation', body: datos
            });
        },

        actualizarTutoria: function (id, datos, token) {
            if (DEMO) {
                var lista = demoLeer(LS_TUTORIAS);
                var fila = lista.find(function (t) { return String(t.id) === String(id); });
                if (fila) Object.keys(datos).forEach(function (k) { fila[k] = datos[k]; });
                demoGuardar(LS_TUTORIAS, lista);
                return Promise.resolve([fila]);
            }
            return request('/rest/v1/tutorias?id=eq.' + encodeURIComponent(id), {
                method: 'PATCH', token: token, prefer: 'return=representation', body: datos
            });
        },

        borrarTutoria: function (id, token) {
            if (DEMO) {
                demoGuardar(LS_TUTORIAS, demoLeer(LS_TUTORIAS).filter(function (t) { return String(t.id) !== String(id); }));
                return Promise.resolve(null);
            }
            return request('/rest/v1/tutorias?id=eq.' + encodeURIComponent(id), { method: 'DELETE', token: token });
        },

        contarPendientes: function (token) {
            if (DEMO) {
                return Promise.resolve(demoLeer(LS_MENSAJES).filter(function (m) { return m.estado === 'pendiente'; }).length);
            }
            return request('/rest/v1/mensajes?select=id&estado=eq.pendiente', { token: token })
                .then(function (datos) { return datos.length; });
        },

        /* ---------- Novedades ---------- */
        novedadesPublicas: function () {
            if (DEMO) return Promise.resolve(demoLeer('ceut_demo_novedades').filter(function (n) { return n.activa !== false; }));
            return request('/rest/v1/novedades?select=*&activa=eq.true&order=orden.asc,created_at.desc');
        },

        todasLasNovedades: function (token) {
            if (DEMO) return Promise.resolve(demoLeer('ceut_demo_novedades'));
            return request('/rest/v1/novedades?select=*&order=orden.asc,created_at.desc', { token: token });
        },

        guardarNovedad: function (datos, token) {
            if (DEMO) {
                var lista = demoLeer('ceut_demo_novedades');
                var fila = Object.assign({ id: 'N' + Date.now(), created_at: new Date().toISOString() }, datos);
                lista.push(fila);
                demoGuardar('ceut_demo_novedades', lista);
                return Promise.resolve([fila]);
            }
            return request('/rest/v1/novedades', { method: 'POST', token: token, prefer: 'return=representation', body: datos });
        },

        actualizarNovedad: function (id, datos, token) {
            if (DEMO) {
                var lista = demoLeer('ceut_demo_novedades');
                var fila = lista.find(function (n) { return String(n.id) === String(id); });
                if (fila) Object.keys(datos).forEach(function (k) { fila[k] = datos[k]; });
                demoGuardar('ceut_demo_novedades', lista);
                return Promise.resolve([fila]);
            }
            return request('/rest/v1/novedades?id=eq.' + encodeURIComponent(id), {
                method: 'PATCH', token: token, prefer: 'return=representation', body: datos
            });
        },

        borrarNovedad: function (id, token) {
            if (DEMO) {
                demoGuardar('ceut_demo_novedades', demoLeer('ceut_demo_novedades').filter(function (n) { return String(n.id) !== String(id); }));
                return Promise.resolve(null);
            }
            return request('/rest/v1/novedades?id=eq.' + encodeURIComponent(id), { method: 'DELETE', token: token });
        },

        subirImagen: function (archivo, token) {
            if (DEMO) return Promise.resolve(URL.createObjectURL(archivo));
            var extension = (archivo.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
            var nombre = 'nov-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + extension;
            return fetch(URL_BASE + '/storage/v1/object/novedades/' + nombre, {
                method: 'POST',
                headers: {
                    apikey: KEY,
                    Authorization: 'Bearer ' + (token || KEY),
                    'Content-Type': archivo.type || 'image/jpeg'
                },
                body: archivo
            }).then(function (res) {
                if (!res.ok) return res.text().then(function (t) { throw new Error(t); });
                return URL_BASE + '/storage/v1/object/public/novedades/' + encodeURIComponent(nombre);
            });
        }
    };

    window.CEUT = api;

    /* ---------- Interfaz pública (campus.html) ---------- */
    var form = $('#quejaForm');
    if (!form) return;

    var aviso = $('#ceutDemoNotice');
    if (aviso && DEMO) aviso.classList.add('is-visible');

    var campoMensaje = $('#qMensaje', form);
    var contador = $('#qContador', form);
    var status = $('#qStatus', form);
    var boton = $('#qEnviar', form);
    var confirmacion = $('#qConfirmacion');
    var ticketEl = $('#qTicket');

    function actualizarContador() {
        var n = campoMensaje.value.length;
        if (contador) {
            contador.textContent = n + ' / 2000 caracteres';
            contador.classList.toggle('ceut-limite', n > 2000);
        }
    }
    if (campoMensaje) campoMensaje.addEventListener('input', actualizarContador);
    actualizarContador();

    function marcar(campo, invalido) {
        if (campo) campo.classList.toggle('ceut-invalido', !!invalido);
    }

    function enviar(evento) {
        evento.preventDefault();
        if (status) { status.textContent = ''; status.className = 'ceut-estado-envio'; }

        var tipo = $('#qTipo', form).value;
        var categoria = $('#qCategoria', form).value;
        var mensaje = campoMensaje.value.trim();
        var contacto = $('#qContacto', form).value.trim();
        var error = $('#qError', form);

        var invalidoTipo = !tipo;
        var invalidoCategoria = !categoria;
        var invalidoMensaje = mensaje.length < 10 || mensaje.length > 2000;
        marcar($('#qTipo', form), invalidoTipo);
        marcar($('#qCategoria', form), invalidoCategoria);
        marcar(campoMensaje, invalidoMensaje);

        if (invalidoTipo || invalidoCategoria || invalidoMensaje) {
            if (error) error.textContent = 'Completá el tipo, la categoría y un mensaje de entre 10 y 2000 caracteres.';
            return;
        }
        if (error) error.textContent = '';
        if (boton) boton.disabled = true;
        if (status) status.textContent = 'Enviando…';

        var codigo = generarCodigo();
        api.enviarMensaje({ tipo: tipo, categoria: categoria, mensaje: mensaje, contacto: contacto, codigo: codigo })
            .then(function (respuesta) {
                var fila = Array.isArray(respuesta) ? respuesta[0] : respuesta;
                if (confirmacion) {
                    if (ticketEl) ticketEl.textContent = ticket(fila);
                    confirmacion.classList.add('is-visible');
                }
                form.reset();
                actualizarContador();
                if (status) {
                    status.textContent = 'Enviado. El centro lo revisará en forma semanal.';
                    status.className = 'ceut-estado-envio ceut-ok';
                }
            })
            .catch(function (err) {
                if (status) {
                    status.textContent = 'No se pudo enviar: ' + err.message;
                    status.className = 'ceut-estado-envio ceut-error';
                }
            })
            .then(function () { if (boton) boton.disabled = false; });
    }
    form.addEventListener('submit', enviar);

    /* ---------- Listado de respuestas ---------- */
    var respuestasLista = $('#respuestasLista');
    var respuestasCount = $('#respuestasCount');
    var todosLosMensajes = [];

    function pintarMensaje(m) {
        var estado = ESTADOS[m.estado] || m.estado || 'Pendiente';
        var html = '<article class="ceut-mensaje">';
        html += '<div class="ceut-mensaje-cab"><div class="ceut-mensaje-tags">';
        html += '<span class="ceut-chip ceut-chip-naranja"><i class="fas fa-tag"></i>' + escapar(m.tipo) + '</span>';
        html += '<span class="ceut-chip"><i class="fas fa-folder-open"></i>' + escapar(m.categoria) + '</span>';
        html += '</div><div><span class="ceut-estado" data-estado="' + escapar(m.estado) + '">' + escapar(estado) + '</span>';
        html += '<div class="ceut-mensaje-fecha">Centro de Estudiante</div>';
        if (m.fecha || m.created_at) html += '<div class="ceut-mensaje-fecha">' + escapar(fecha(m.fecha || m.created_at)) + '</div>';
        html += '</div></div>';
        html += '<p class="ceut-mensaje-texto">' + escapar(m.mensaje) + '</p>';
        if (m.respuesta) {
            html += '<div class="ceut-respuesta"><strong><i class="fas fa-circle-check"></i> Respuesta del Centro de Estudiantes</strong>';
            html += '<p>' + escapar(m.respuesta) + '</p></div>';
        }
        return html + '</article>';
    }

    function filtrarRespuestas() {
        if (!respuestasLista) return;
        var busqueda = ($('#fBuscar') ? $('#fBuscar').value : '').toLowerCase().trim();
        var tipo = $('#fTipoRespuesta') ? $('#fTipoRespuesta').value : '';
        var categoria = $('#fCategoriaRespuesta') ? $('#fCategoriaRespuesta').value : '';
        var visibles = todosLosMensajes.filter(function (m) {
            if (tipo && m.tipo !== tipo) return false;
            if (categoria && m.categoria !== categoria) return false;
            if (busqueda && (String(m.mensaje) + ' ' + String(m.respuesta || '')).toLowerCase().indexOf(busqueda) === -1) return false;
            return true;
        });
        respuestasLista.innerHTML = visibles.length
            ? visibles.map(pintarMensaje).join('')
            : '<div class="ceut-vacio"><i class="fas fa-inbox"></i>No hay respuestas publicadas con estos filtros.</div>';
        if (respuestasCount) respuestasCount.textContent = visibles.length + ' publicado(s)';
    }

    function cargarRespuestas() {
        return api.mensajesPublicos().then(function (datos) {
            todosLosMensajes = datos || [];
            filtrarRespuestas();
        }).catch(function (err) {
            if (respuestasLista) respuestasLista.innerHTML = '<div class="ceut-vacio"><i class="fas fa-triangle-exclamation"></i>No se pudieron cargar las respuestas: ' + escapar(err.message) + '</div>';
        });
    }

    ['#fBuscar', '#fTipoRespuesta', '#fCategoriaRespuesta'].forEach(function (sel) {
        var el = $(sel);
        if (el) el.addEventListener('input', filtrarRespuestas);
    });

    /* ---------- Listado de tutorías ---------- */
    var tutoriasLista = $('#tutoriasLista');
    var tutoriasCount = $('#tutoriasCount');
    var todasLasTutorias = [];

    function pintarTutoria(t) {
        return '<article class="ceut-tutor">' +
            '<div class="ceut-tutor-icono"><i class="fas fa-user-tie"></i></div>' +
            '<div><h4>' + escapar(t.materia) + '</h4>' +
            '<div class="ceut-tutor-nombre"><i class="fas fa-chalkboard-user"></i> ' + escapar(t.tutor) + '</div>' +
            '<div class="ceut-tutor-horario"><i class="fas fa-clock"></i> ' + escapar(t.horario) + '</div>' +
            '</div></article>';
    }

    function filtrarTutorias() {
        if (!tutoriasLista) return;
        var materia = $('#fMateriaTutoria') ? $('#fMateriaTutoria').value : '';
        var visibles = todasLasTutorias.filter(function (t) { return !materia || t.materia === materia; });
        tutoriasLista.innerHTML = visibles.length
            ? visibles.map(pintarTutoria).join('')
            : '<div class="ceut-vacio"><i class="fas fa-mug-hot"></i>No hay tutorías cargadas por ahora.</div>';
        if (tutoriasCount) tutoriasCount.textContent = visibles.length + ' tutoría(s)';
    }

    function cargarTutorias() {
        return api.tutorias().then(function (datos) {
            todasLasTutorias = datos || [];
            var filtro = $('#fMateriaTutoria');
            if (filtro && filtro.options.length <= 1) {
                var materias = [];
                todasLasTutorias.forEach(function (t) {
                    if (materias.indexOf(t.materia) === -1) materias.push(t.materia);
                });
                materias.sort().forEach(function (m) {
                    var option = document.createElement('option');
                    option.value = m; option.textContent = m;
                    filtro.appendChild(option);
                });
            }
            filtrarTutorias();
        }).catch(function (err) {
            if (tutoriasLista) tutoriasLista.innerHTML = '<div class="ceut-vacio"><i class="fas fa-triangle-exclamation"></i>No se pudieron cargar las tutorías: ' + escapar(err.message) + '</div>';
        });
    }

    var filtroMateria = $('#fMateriaTutoria');
    if (filtroMateria) filtroMateria.addEventListener('input', filtrarTutorias);

    /* Recargar al entrar a cada pestaña */
    $$('.tab-btn-campus').forEach(function (btn) {
        btn.addEventListener('click', function () {
            if (btn.dataset.tab === 'tab-quejas') cargarRespuestas();
            if (btn.dataset.tab === 'tab-tutorias') cargarTutorias();
        });
    });

    /* ---------- Seguimiento privado ---------- */
    var formSeguimiento = $('#seguimientoForm');
    if (formSeguimiento) {
        formSeguimiento.addEventListener('submit', function (e) {
            e.preventDefault();
            var codigo = $('#sCodigo').value.trim();
            var contacto = $('#sContacto').value.trim();
            var estado = $('#sEstado');
            var resultado = $('#sResultado');

            if (!codigo || !contacto) {
                estado.textContent = 'Completá el código y el contacto.';
                estado.className = 'ceut-estado-envio ceut-error';
                return;
            }
            estado.textContent = 'Buscando…';
            estado.className = 'ceut-estado-envio';
            resultado.innerHTML = '';

            api.consultarMensaje(codigo, contacto).then(function (fila) {
                if (!fila) {
                    estado.textContent = '';
                    resultado.innerHTML = '<div class="ceut-vacio"><i class="fas fa-magnifying-glass"></i>No encontramos un mensaje con ese código y contacto.</div>';
                    return;
                }
                estado.textContent = 'Encontrado.';
                estado.className = 'ceut-estado-envio ceut-ok';
                resultado.innerHTML = pintarMensaje(fila);
            }).catch(function (err) {
                estado.textContent = 'No se pudo consultar: ' + err.message;
                estado.className = 'ceut-estado-envio ceut-error';
            });
        });
    }

    cargarRespuestas();
    cargarTutorias();
})();
