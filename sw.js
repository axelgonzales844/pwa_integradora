// ==========================================
// 01. CONFIGURACIÓN DE LA CACHÉ
// ==========================================

const CACHE_NAME = 'punhuato-pwa-v7';

const CACHE_PREFIX = 'punhuato-pwa-';

const urlsToCache = [
    './',
    './index.html',
    './css/style.css',
    './js/firebase.js',
    './js/auth.js',
    './js/app.js',
    './manifest.json',
    './images/toreros_192x192.png',
    './images/toreros_512x512.png'
];


// ==========================================
// 02. INSTALACIÓN DEL SERVICE WORKER
// ==========================================

self.addEventListener('install', event => {

    console.log('[SW] Instalando nueva versión...');

    event.waitUntil(

        caches.open(CACHE_NAME)

            .then(cache => {

                console.log('[SW] Guardando archivos en caché');

                return cache.addAll(urlsToCache);

            })

            .then(() => {

                console.log('[SW] Archivos guardados correctamente');

                return self.skipWaiting();

            })

    );

});


// ==========================================
// 03. ACTIVACIÓN Y LIMPIEZA DE CACHÉ
// ==========================================

self.addEventListener('activate', event => {

    console.log('[SW] Activando nueva versión...');

    event.waitUntil(

        caches.keys()

            .then(cacheNames => {

                return Promise.all(

                    cacheNames

                        .filter(cacheName =>

                            cacheName.startsWith(CACHE_PREFIX) &&
                            cacheName !== CACHE_NAME

                        )

                        .map(cacheName => {

                            console.log(
                                '[SW] Eliminando caché antigua:',
                                cacheName
                            );

                            return caches.delete(cacheName);

                        })

                );

            })

            .then(() => {

                console.log('[SW] Nueva versión activada');

                return self.clients.claim();

            })

    );

});


// ==========================================
// 04. ESTRATEGIA NETWORK FIRST
// Primero internet, después caché
// ==========================================

async function networkFirst(request) {

    const cache = await caches.open(CACHE_NAME);

    try {

        const response = await fetch(request, {
            cache: 'no-cache'
        });

        if (response.ok) {

            try {

                await cache.put(
                    request,
                    response.clone()
                );

            } catch (error) {

                console.warn(
                    '[SW] No se pudo actualizar la caché:',
                    error
                );

            }

        }

        return response;

    } catch (error) {

        const cachedResponse = await cache.match(request);

        if (cachedResponse) {

            return cachedResponse;

        }

        if (request.mode === 'navigate') {

            const fallback = await cache.match('./index.html');

            if (fallback) {

                return fallback;

            }

        }

        return offlineResponse();

    }

}


// ==========================================
// 05. ESTRATEGIA CACHE FIRST
// Primero caché, después internet
// ==========================================

async function cacheFirst(request) {

    const cache = await caches.open(CACHE_NAME);

    const cachedResponse = await cache.match(request);

    if (cachedResponse) {

        return cachedResponse;

    }

    try {

        const response = await fetch(request);

        if (response.ok) {

            try {

                await cache.put(
                    request,
                    response.clone()
                );

            } catch (error) {

                console.warn(
                    '[SW] No se pudo guardar el recurso:',
                    error
                );

            }

        }

        return response;

    } catch (error) {

        return offlineResponse();

    }

}


// ==========================================
// 06. RESPUESTA SIN CONEXIÓN
// ==========================================

function offlineResponse() {

    return new Response(
        'Recurso no disponible sin conexión.',
        {
            status: 503,
            statusText: 'Service Unavailable',
            headers: {
                'Content-Type': 'text/plain; charset=utf-8'
            }
        }
    );

}


// ==========================================
// 07. INTERCEPTAR PETICIONES
// ==========================================

self.addEventListener('fetch', event => {

    const request = event.request;

    const url = new URL(request.url);


    // Ignorar métodos diferentes de GET

    if (request.method !== 'GET') {

        return;

    }


    // No interceptar solicitudes externas.
    // Firebase gestiona sus propias conexiones.
    // No almacenar respuestas de autenticación.

    if (url.origin !== self.location.origin) {

        return;

    }


    // Ignorar recursos fuera del alcance de la PWA

    if (!url.href.startsWith(self.registration.scope)) {

        return;

    }


    // Páginas HTML: primero internet

    if (request.mode === 'navigate') {

        event.respondWith(
            networkFirst(request)
        );

        return;

    }


    // CSS, JavaScript y manifiesto:
    // buscar siempre la versión más reciente.

    if (
        url.pathname.endsWith('.html') ||
        url.pathname.endsWith('.css') ||
        url.pathname.endsWith('.js') ||
        url.pathname.endsWith('.json')
    ) {

        event.respondWith(
            networkFirst(request)
        );

        return;

    }


    // Imágenes: utilizar caché para cargar más rápido.

    if (request.destination === 'image') {

        event.respondWith(
            cacheFirst(request)
        );

        return;

    }


    // Otros recursos locales

    event.respondWith(
        networkFirst(request)
    );

});


// ==========================================
// 08. ACTIVACIÓN MANUAL DE ACTUALIZACIONES
// ==========================================

self.addEventListener('message', event => {

    if (
        event.data &&
        event.data.type === 'SKIP_WAITING'
    ) {

        event.waitUntil(self.skipWaiting());

    }

});



