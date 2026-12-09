const CACHE_NAME = 'ceut-feti-v11';
const urlsToCache = [
    './',
    './index.html',
    './campus.html',
    './academico.html',
    './servicios.html',
    './ayuda.html',
    './admin.html',
    './chatbot.js',
    './chatbot.css',
    './css/theme.css',
    './css/campus.css',
    './css/novedades.css',
    './js/campus.js',
    './js/config.js',
    './js/novedades.js',
    './js/admin.js',
    './js/effects.js',
    './manifest.json',
    'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => Promise.all(urlsToCache.map(url =>
                fetch(url, { cache: 'reload' })
                    .then(response => { if (response && response.ok) return cache.put(url, response); })
                    .catch(() => {})
            )))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cache => {
                    if (cache !== CACHE_NAME) return caches.delete(cache);
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    // Nunca cachear la API de Supabase ni la configuración:
    // las respuestas y tutorías deben leerse siempre del servidor.
    const url = new URL(event.request.url);
    if (url.hostname.endsWith('.supabase.co') || url.pathname.endsWith('/config.js')) {
        return;
    }

    // No interceptar requests de Google Forms/Sheets (enlaces que quedan en otras páginas).
    if (event.request.url.includes('docs.google.com')) {
        return;
    }

    event.respondWith(
        caches.match(event.request)
            .then(response => {
                if (response) return response;
                return fetch(event.request)
                    .then(response => {
                        if (!response || response.status !== 200 || response.type !== 'basic') {
                            return response;
                        }
                        const responseToCache = response.clone();
                        caches.open(CACHE_NAME)
                            .then(cache => cache.put(event.request, responseToCache));
                        return response;
                    })
                    .catch(() => {
                        if (event.request.mode === 'navigate') {
                            return caches.match('./index.html');
                        }
                    });
            })
    );
});
