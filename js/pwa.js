// Recursos "progressivos": só são ativados se o navegador os suportar.
// Num navegador sem Service Worker, o app continua funcionando como uma SPA comum.

export function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', async () => {
    const registro = await navigator.serviceWorker.register('./sw.js');

    // Uma nova versão do SW foi instalada e está esperando: oferece atualização.
    const avisar = (sw) => {
      const aviso = document.getElementById('aviso-atualizacao');
      aviso.hidden = false;
      document.getElementById('btn-atualizar').onclick = () => sw.postMessage('SKIP_WAITING');
    };

    if (registro.waiting && navigator.serviceWorker.controller) avisar(registro.waiting);

    registro.addEventListener('updatefound', () => {
      const novo = registro.installing;
      novo.addEventListener('statechange', () => {
        if (novo.state === 'installed' && navigator.serviceWorker.controller) avisar(novo);
      });
    });

    // Quando o novo SW assume o controle, recarrega para usar os arquivos novos.
    let recarregando = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (recarregando) return;
      recarregando = true;
      window.location.reload();
    });
  });
}

// Botão "Instalar app" (Chrome/Edge/Android disparam beforeinstallprompt).
export function configurarInstalacao() {
  const botao = document.getElementById('btn-instalar');
  let pedido = null;

  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault();
    pedido = evento;
    botao.hidden = false;
  });

  botao.addEventListener('click', async () => {
    if (!pedido) return;
    pedido.prompt();
    await pedido.userChoice;
    pedido = null;
    botao.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    botao.hidden = true;
  });
}

// Indicador online/offline no topo da página.
export function monitorarConexao() {
  const status = document.getElementById('status-rede');
  const atualizar = () => {
    const online = navigator.onLine;
    status.textContent = online ? 'online' : 'offline';
    status.classList.toggle('offline', !online);
  };
  window.addEventListener('online', atualizar);
  window.addEventListener('offline', atualizar);
  atualizar();
}

// Informações exibidas na página "Sobre o PWA".
export async function diagnostico() {
  const suporteSW = 'serviceWorker' in navigator;
  const controlado = suporteSW && Boolean(navigator.serviceWorker.controller);
  const instalado = window.matchMedia('(display-mode: standalone)').matches;

  let caches_ = [];
  if ('caches' in window) {
    const nomes = await caches.keys();
    caches_ = await Promise.all(nomes.map(async (nome) => {
      const cache = await caches.open(nome);
      const itens = await cache.keys();
      return { nome, itens: itens.map((r) => new URL(r.url).pathname) };
    }));
  }

  return { suporteSW, controlado, instalado, caches: caches_ };
}
