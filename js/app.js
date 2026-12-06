// SPA: uma única página HTML, e cada "tela" é renderizada pelo JavaScript
// conforme o hash da URL (#/, #/dicas, #/sobre). Não há recarga da página.

import * as tarefas from './tarefas.js';
import { registrarServiceWorker, configurarInstalacao, monitorarConexao, diagnostico } from './pwa.js';

const app = document.getElementById('app');

const escapar = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Tela: Tarefas ----------
function telaTarefas() {
  const lista = tarefas.listar();
  const pendentes = lista.filter((t) => !t.concluida).length;

  app.innerHTML = `
    <h1>Minhas tarefas</h1>
    <form id="form-tarefa" class="form-tarefa">
      <label for="nova-tarefa" class="sr-only">Nova tarefa</label>
      <input id="nova-tarefa" name="titulo" placeholder="O que precisa ser feito?" autocomplete="off" required maxlength="120">
      <button type="submit">Adicionar</button>
    </form>

    ${lista.length === 0
      ? '<p class="vazio">Nenhuma tarefa ainda. Adicione a primeira acima: ela fica salva no dispositivo, mesmo offline.</p>'
      : `<ul class="lista">
          ${lista.map((t) => `
            <li class="${t.concluida ? 'concluida' : ''}">
              <label>
                <input type="checkbox" data-acao="alternar" data-id="${t.id}" ${t.concluida ? 'checked' : ''}>
                <span>${escapar(t.titulo)}</span>
              </label>
              <button type="button" class="remover" data-acao="remover" data-id="${t.id}" aria-label="Remover ${escapar(t.titulo)}">×</button>
            </li>`).join('')}
        </ul>
        <div class="resumo">
          <span>${pendentes} pendente(s) de ${lista.length}</span>
          <button type="button" class="link" data-acao="limpar">Limpar concluídas</button>
        </div>`}
  `;

  app.querySelector('#form-tarefa').addEventListener('submit', (e) => {
    e.preventDefault();
    const titulo = e.target.titulo.value.trim();
    if (!titulo) return;
    tarefas.adicionar(titulo);
    telaTarefas();
    app.querySelector('#nova-tarefa').focus();
  });

  app.querySelectorAll('[data-acao]').forEach((el) => {
    const { acao, id } = el.dataset;
    const evento = acao === 'alternar' ? 'change' : 'click';
    el.addEventListener(evento, () => {
      if (acao === 'alternar') tarefas.alternar(id);
      if (acao === 'remover') tarefas.remover(id);
      if (acao === 'limpar') tarefas.limparConcluidas();
      telaTarefas();
    });
  });
}

// ---------- Tela: Dicas (dados vindos do servidor) ----------
async function telaDicas() {
  app.innerHTML = '<h1>Dicas de produtividade</h1><p class="vazio">Carregando…</p>';
  try {
    // Esta requisição é interceptada pelo Service Worker (estratégia network-first).
    const resposta = await fetch('data/dicas.json');
    if (!resposta.ok) throw new Error(resposta.status);
    const { atualizadoEm, dicas } = await resposta.json();

    app.innerHTML = `
      <h1>Dicas de produtividade</h1>
      <p class="nota">Conteúdo buscado em <code>data/dicas.json</code> (atualizado em ${escapar(atualizadoEm)}).
        ${navigator.onLine ? '' : '<strong>Você está offline: exibindo a cópia em cache.</strong>'}</p>
      <div class="cartoes">
        ${dicas.map((d) => `<article class="cartao"><h2>${escapar(d.titulo)}</h2><p>${escapar(d.texto)}</p></article>`).join('')}
      </div>`;
  } catch {
    app.innerHTML = `
      <h1>Dicas de produtividade</h1>
      <p class="vazio">Não foi possível carregar as dicas. Abra esta tela uma vez com internet para que elas fiquem disponíveis offline.</p>`;
  }
}

// ---------- Tela: Sobre o PWA (diagnóstico) ----------
async function telaSobre() {
  const d = await diagnostico();
  const sim = (v) => (v ? '<span class="ok">sim</span>' : '<span class="nao">não</span>');

  app.innerHTML = `
    <h1>Sobre este PWA</h1>
    <p>Este app é uma SPA que usa serviços do navegador para melhorar a experiência:
      <strong>Web App Manifest</strong> (instalação), <strong>Service Worker</strong> (proxy de rede)
      e <strong>Cache Storage</strong> (funcionamento offline).</p>

    <h2>Estado atual</h2>
    <table class="tabela">
      <tr><th>Navegador suporta Service Worker</th><td>${sim(d.suporteSW)}</td></tr>
      <tr><th>Página controlada pelo Service Worker</th><td>${sim(d.controlado)}</td></tr>
      <tr><th>Rodando como app instalado</th><td>${sim(d.instalado)}</td></tr>
      <tr><th>Conexão</th><td>${navigator.onLine ? 'online' : 'offline'}</td></tr>
    </table>

    <h2>Conteúdo do cache</h2>
    ${d.caches.length === 0
      ? '<p class="vazio">Nenhum cache criado ainda. Recarregue a página após o primeiro acesso.</p>'
      : d.caches.map((c) => `
          <details class="cache">
            <summary><code>${escapar(c.nome)}</code> · ${c.itens.length} arquivo(s)</summary>
            <ul>${c.itens.map((i) => `<li><code>${escapar(i)}</code></li>`).join('')}</ul>
          </details>`).join('')}

    <h2>Teste você mesmo</h2>
    <ol>
      <li>Abra o DevTools → <em>Application</em> → <em>Service Workers</em> e marque <em>Offline</em>.</li>
      <li>Recarregue a página: o app abre normalmente, servido pelo cache.</li>
      <li>Adicione tarefas e veja a tela de Dicas: tudo funciona sem rede.</li>
    </ol>
  `;
}

// ---------- Roteador ----------
const rotas = {
  '/': telaTarefas,
  '/dicas': telaDicas,
  '/sobre': telaSobre,
};

function navegar() {
  const caminho = location.hash.replace(/^#/, '') || '/';
  const tela = rotas[caminho] ?? telaTarefas;

  document.querySelectorAll('.abas a').forEach((a) => {
    if (a.dataset.rota === caminho) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });

  tela();
}

window.addEventListener('hashchange', () => {
  navegar();
  app.focus();
});

navegar();
monitorarConexao();
configurarInstalacao();
registrarServiceWorker();
