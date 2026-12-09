# Configuración del buzón (Supabase + GitHub Pages)

## Estado actual (ya configurado)

- Proyecto Supabase: `ceut-feti` (organización `CEUT FETI`), región `East US (Ohio)`, plan Free.
- URL: `https://buwfxnrpiwgvzhcfaymz.supabase.co`
- `js/config.js` ya contiene la URL y la clave publishable.
- Base de datos creada con `supabase/schema.sql` y usuario del panel creado en Supabase Auth.
- Sitio publicado en `https://sebabergesio.github.io/centrodeestudiantesfrrq.github.io/`
  - Campus: `/campus.html`
  - Panel de gestión: `/admin.html`

Si borrás `js/config.js` o dejás los valores de ejemplo, la página vuelve al modo demostración: los mensajes y tutorías se guardan solo en el navegador.

---

La guía de abajo sirve para recrear el proyecto desde cero.

## 1. Crear el proyecto

1. Entrá a https://supabase.com y creá un proyecto (plan gratuito).
2. Esperá a que termine de aprovisionarse.
3. En **SQL Editor > New query**, pegá todo el contenido de `supabase/schema.sql` y hacé clic en **Run**.
4. En **Authentication > Users**, creá el usuario del panel: **Add user > Create new user**, con email y contraseña. Marcá **Auto Confirm User** (o confirmá el email desde la bandeja de entrada).
   - Ese email/contraseña son los que se usan en `admin.html`.

## 2. Conectar la página

1. En **Project Settings > API**, copiá:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **Publishable key / anon key** (`sb_publishable_...` o el JWT anon clásico)
2. Editá `js/config.js`:

```js
window.CEUT_CONFIG = {
    supabaseUrl: 'https://xxxx.supabase.co',
    supabaseKey: 'sb_publishable_xxxx'
};
```

3. Subí la carpeta a GitHub Pages. Si el sitio queda en `https://usuario.github.io/repositorio/`, las rutas ya son relativas, así que funciona sin cambios.

> Nunca pongas la clave **service_role** en el frontend: solo la clave publishable/anon, que es pública. La seguridad la garantizan las políticas RLS del SQL.

## 3. Uso

- **Campus > Quejas / Propuestas**: formulario propio; al enviar se genera un ticket.
- **Campus > Ver Respuestas**: solo se muestran los mensajes que el centro publicó (`en_revision` o `respondido`).
- **Campus > Seguí tu mensaje**: consulta privada por código + el email/WhatsApp usado al enviar (función `consultar_mensaje`).
- **Campus > Tutorías**: listado activo, filtrable por materia.
- **Panel > Novedades del inicio**: alta de noticias con foto; formatos sugeridos horizontal 1920 × 1080 o vertical 1080 × 1920. La imagen se adapta sola aunque sea más grande o más chica. Si se desmarca "Publicar en el inicio", la novedad queda como borrador (solo visible en el panel).
- **`admin.html`**: login con el usuario creado en el paso 1. Permite responder mensajes, marcarlos en revisión, eliminarlos y cargar/editar/activar tutorías.

Cuando se responde un mensaje, este pasa a `respondido` y aparece en "Ver Respuestas". Si se marca "En revisión", aparece sin respuesta todavía.

## 4. Datos y permisos (resumen)

| Acción | Visitante | Panel (logueado) |
|---|---|---|
| Enviar queja | Sí | Sí |
| Ver respuestas publicadas | Sí | Sí |
| Ver todas las quejas (incluido contacto) | No | Sí |
| Responder / borrar quejas | No | Sí |
| Ver tutorías activas | Sí | Sí |
| Cargar / editar tutorías | No | Sí |

El `service worker` (`sw.js`) excluye las llamadas a Supabase y a `config.js` de la caché para que los datos siempre se lean actualizados.
