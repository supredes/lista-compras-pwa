const CACHE_NAME = "lista-compras-cache-v3";
const URLS_TO_CACHE = [
  './',
  './index.html',
  './css/styles.css',
  './js/app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Instalação
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(URLS_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

// Ativação
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch
self.addEventListener('fetch', (event) => {
  const { request } = event;
  
  // Ignora requisições não-GET
  if (request.method !== 'GET') return;
  
  // Para dados da API (se houver no futuro)
  if (request.url.includes('/api/')) {
    event.respondWith(networkFirst(request));
    return;
  }
  
  // Para arquivos estáticos
  event.respondWith(cacheFirst(request));
});

// Estratégia: Cache First
async function cacheFirst(request) {
  const cachedResponse = await caches.match(request);
  
  if (cachedResponse) {
    // Atualiza o cache em background
    updateCache(request);
    return cachedResponse;
  }
  
  // Se não estiver em cache, busca na rede
  return fetch(request)
    .then((response) => {
      // Clona a resposta para salvar no cache
      const responseToCache = response.clone();
      caches.open(CACHE_NAME)
        .then((cache) => cache.put(request, responseToCache));
      return response;
    })
    .catch(() => {
      // Fallback para página offline
      if (request.headers.get('Accept').includes('text/html')) {
        return caches.match('./index.html');
      }
    });
}

// Estratégia: Network First (para dados dinâmicos)
async function networkFirst(request) {
  try {
    const response = await fetch(request);
    
    // Atualiza o cache com a nova resposta
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
    
    return response;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    return cachedResponse || new Response('Offline', { 
      status: 503, 
      statusText: 'Service Unavailable' 
    });
  }
}

// Atualiza cache em background
async function updateCache(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    cache.put(request, response);
  } catch (error) {
    // Falha silenciosa - mantém a versão em cache
  }
}
