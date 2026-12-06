/*
 * Service Worker
 * --------------
 * Roda em uma thread separada da página e funciona como um PROXY DE REDE
 * entre a aplicação e o servidor (lado direito do diagrama da aula):
 *
 *   App  --fetch-->  Service Worker  --(cache ou rede)-->  Web Server
 *
 * Estratégias usadas:
 *   - App shell (HTML, CSS, JS, ícones): cache-first, pré-carregado no "install".
 *   - Dados (data/*.json): network-first, com o cache como reserva offline.
 *   - Navegação sem rede e sem cache: página offline.html.
 */

// Ao mudar qualquer arquivo do app shell, troque a versão: o navegador
// instala o novo SW e o evento "activate" apaga os caches antigos.
const VERSAO = 'v1';
const CACHE_SHELL = `shell-${VERSAO}`;
const CACHE_DADOS = `dados-${VERSAO}`;

const APP_SHELL = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/tarefas.js',
  './js/pwa.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

// 1) INSTALL: baixa e guarda o app shell no Cache Storage.
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE_SHELL).then((cache) => cache.addAll(APP_SHELL))
  );
});

// 2) ACTIVATE: remove caches de versões anteriores e assume o controle das páginas.
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(
        nomes
          .filter((nome) => nome !== CACHE_SHELL && nome !== CACHE_DADOS)
          .map((nome) => caches.delete(nome))
      ))
      .then(() => self.clients.claim())
  );
});

// A página pede para ativar uma nova versão que está esperando (botão "Atualizar").
self.addEventListener('message', (evento) => {
  if (evento.data === 'SKIP_WAITING') self.skipWaiting();
});

// 3) FETCH: toda requisição da página passa por aqui.
self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // deixa a rede tratar terceiros

  if (url.pathname.includes('/data/')) {
    evento.respondWith(networkFirst(request));
  } else if (request.mode === 'navigate') {
    evento.respondWith(navegacao(request));
  } else {
    evento.respondWith(cacheFirst(request));
  }
});

// Cache-first: responde do cache; se não houver, busca na rede e guarda.
async function cacheFirst(request) {
  const emCache = await caches.match(request);
  if (emCache) return emCache;

  const resposta = await fetch(request);
  if (resposta.ok) {
    const cache = await caches.open(CACHE_SHELL);
    cache.put(request, resposta.clone());
  }
  return resposta;
}

// Network-first: tenta a rede para ter dados atualizados; offline, usa o cache.
async function networkFirst(request) {
  const cache = await caches.open(CACHE_DADOS);
  try {
    const resposta = await fetch(request);
    if (resposta.ok) cache.put(request, resposta.clone());
    return resposta;
  } catch (erro) {
    const emCache = await cache.match(request);
    if (emCache) return emCache;
    throw erro;
  }
}

// Navegação: a SPA tem uma única página; sem rede, servimos o index do cache
// e, em último caso, a página offline.
async function navegacao(request) {
  try {
    return await fetch(request);
  } catch {
    return (await caches.match('./index.html')) || caches.match('./offline.html');
  }
}
