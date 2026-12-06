// Servidor estático mínimo (só módulos nativos do Node) para rodar o PWA localmente.
// Service Workers exigem HTTPS, mas "localhost" é tratado como origem segura.
// Uso: node server.js   →   http://localhost:8080

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORTA = Number(process.env.PORT) || 8080;
const RAIZ = __dirname;

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

http.createServer((req, res) => {
  let caminho = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (caminho.endsWith('/')) caminho += 'index.html';

  const arquivo = path.normalize(path.join(RAIZ, caminho));
  if (!arquivo.startsWith(RAIZ + path.sep)) {
    res.writeHead(403).end('Proibido');
    return;
  }

  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado');
      return;
    }
    res.writeHead(200, {
      'Content-Type': TIPOS[path.extname(arquivo)] ?? 'application/octet-stream',
      // Sem cache HTTP: quem faz o cache é o Service Worker. Isso também garante
      // que o navegador sempre veja a versão mais nova do sw.js.
      'Cache-Control': 'no-cache',
    });
    res.end(conteudo);
  });
}).listen(PORTA, () => {
  console.log(`Tarefas PWA rodando em http://localhost:${PORTA}`);
});
