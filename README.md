# Tarefas PWA: Progressive Web App

Atividade **Modelos de Distribuição**, MBA em Engenharia de Software (Faculdade Impacta), disciplina *Intelligent Web Development*.

**Grupo:** Nicoli Ferreira e Matheus Mendes

> **Atividade:** escolher uma das abordagens apresentadas, implementá-la com um framework web (ou sem nenhum) e explicar a abordagem.
>
> **Abordagem escolhida:** Progressive Web App (PWA), implementada em **HTML, CSS e JavaScript puros, sem framework**.

---

## 1. A abordagem: o que é um PWA

Na definição da aula, PWAs são *"aplicações baseadas em SPA que utilizam uma série de serviços do browser para otimizar a experiência do usuário"*.

Um PWA não é uma tecnologia nova nem um framework. É uma forma de **distribuir uma aplicação web** para que ela se comporte como um aplicativo instalado:

| Característica | Como o PWA consegue |
|---|---|
| **Instalável** (ícone na tela inicial, janela própria) | Web App Manifest |
| **Funciona offline ou com rede ruim** | Service Worker + Cache Storage |
| **Carrega rápido** em visitas seguintes | Arquivos servidos do cache local |
| **Sempre atualizado**, sem loja de apps | Nova versão publicada no servidor e detectada pelo Service Worker |
| **Um único código** para desktop, Android e iOS | Roda no navegador |
| **Seguro** | Service Worker só funciona em HTTPS (ou `localhost`) |

O termo **progressive** vem de *progressive enhancement*: a base é uma aplicação web comum que funciona em qualquer navegador. Os recursos extras (offline, instalação) só são **acrescentados** quando o navegador os suporta. Neste projeto, por exemplo, se `serviceWorker` não existir no navegador, o app continua funcionando como uma SPA normal (veja [js/pwa.js](js/pwa.js)).

### 1.1 O diagrama da aula

```
        Web App padrão                       Com Progressive Enhancement
 ┌──────────────────────────┐        ┌───────────────────────────────────────┐
 │           App            │        │   App ──► Service Worker ◄──► Cache   │
 └────────────┬─────────────┘        └──────────────┬────────────────────────┘
              │ requisições diretas                 │ o SW age como proxy de rede
              ▼                                     ▼
        ┌──────────────────────────────────────────────────┐
        │                    Web Server                    │
        └──────────────────────────────────────────────────┘
```

- **Web app padrão:** toda requisição vai direto ao servidor. Sem rede, nada funciona.
- **PWA:** o **Service Worker** é um script que o navegador executa em segundo plano, separado da página. Ele **intercepta todas as requisições** do app (evento `fetch`) e decide, para cada uma, se responde com o **cache** ou se busca no **servidor**. É o "proxy de rede" do diagrama.

```mermaid
sequenceDiagram
    participant App as App (SPA)
    participant SW as Service Worker
    participant C as Cache Storage
    participant S as Web Server

    App->>SW: fetch("css/styles.css")
    SW->>C: está no cache?
    C-->>SW: sim
    SW-->>App: resposta do cache (sem tocar na rede)

    App->>SW: fetch("data/dicas.json")
    SW->>S: tenta a rede primeiro
    alt online
        S-->>SW: dados atualizados
        SW->>C: guarda uma cópia
        SW-->>App: dados da rede
    else offline
        SW->>C: busca a cópia salva
        C-->>SW: dados anteriores
        SW-->>App: dados do cache
    end
```

### 1.2 Comparação com outros modelos de distribuição

| | Site tradicional / SPA | **PWA** | App nativo (loja) |
|---|---|---|---|
| Instalação | Não tem | Opcional, direto do navegador | Obrigatória, pela loja |
| Funciona offline | Não | **Sim** | Sim |
| Atualização | Imediata | Imediata (o SW detecta a versão nova) | Depende de o usuário atualizar |
| Código | Um (web) | **Um (web)** | Um por plataforma (ou framework cross-platform) |
| Acesso ao hardware | Limitado | Limitado (melhorando: notificações, câmera, geolocalização) | Completo |
| Descoberta | Buscadores, links | **Buscadores, links** | Loja de apps |
| Taxas da loja | Não | **Não** | Sim |

**Quando escolher PWA:** apps de conteúdo, produtividade, e-commerce, ferramentas internas, quando se quer alcançar muitos dispositivos com um código só e sem depender de loja.

**Limitações:** no iOS/Safari o suporte é mais restrito (por exemplo, não há o botão automático de instalação; o usuário usa *Compartilhar → Adicionar à Tela de Início*); o acesso a recursos do sistema operacional é menor que no app nativo; o cache precisa de uma boa estratégia de versionamento para o usuário não ficar com arquivos velhos.

---

## 2. A implementação

**Tarefas PWA** é uma lista de tarefas *offline-first* com três telas:

- **Tarefas:** adicionar, concluir e remover tarefas. Os dados ficam no `localStorage`, ou seja, no próprio dispositivo.
- **Dicas:** conteúdo carregado do servidor (`data/dicas.json`), que continua disponível offline graças ao cache.
- **Sobre o PWA:** mostra ao vivo se a página está controlada pelo Service Worker, se o app está instalado e quais arquivos estão em cada cache.

### 2.1 Por que sem framework

O objetivo da atividade é entender o modelo de distribuição. Em JavaScript puro, cada peça do diagrama aparece no código sem camadas escondidas. Com React, Angular ou Vue, o mesmo resultado sairia de plugins (Workbox, `@angular/pwa`, `vite-plugin-pwa`) que geram o Service Worker automaticamente.

### 2.2 Os três pilares no código

**1. SPA:** [index.html](index.html) + [js/app.js](js/app.js)
Há uma única página HTML. Um roteador simples observa o `hash` da URL (`#/`, `#/dicas`, `#/sobre`) e renderiza cada tela dentro de `<main id="app">`, sem recarregar a página.

**2. Web App Manifest:** [manifest.webmanifest](manifest.webmanifest)
JSON que descreve o app para o sistema operacional: nome, ícones (192, 512 e *maskable*), cores, `start_url` e `display: "standalone"` (abre em janela própria, sem barra do navegador). É o que torna o app **instalável**. Em [js/pwa.js](js/pwa.js), o evento `beforeinstallprompt` é capturado para mostrar um botão **"Instalar app"**.

**3. Service Worker:** [sw.js](sw.js)
Registrado em [js/pwa.js](js/pwa.js) com `navigator.serviceWorker.register('./sw.js')`. Ele tem um ciclo de vida próprio:

| Evento | O que faz neste projeto |
|---|---|
| `install` | Baixa e guarda no cache o **app shell**: HTML, CSS, JS e ícones. |
| `activate` | Apaga caches de versões antigas e assume o controle das páginas abertas (`clients.claim()`). |
| `fetch` | Intercepta cada requisição e aplica uma estratégia de cache (tabela abaixo). |
| `message` | Recebe `SKIP_WAITING` quando o usuário clica em **"Atualizar"**, ativando a nova versão. |

### 2.3 Estratégias de cache

| Recurso | Estratégia | Motivo |
|---|---|---|
| App shell (`.html`, `.css`, `.js`, ícones) | **Cache-first** | Muda pouco. Responder do cache deixa a abertura instantânea e funciona offline. |
| Dados (`data/*.json`) | **Network-first** | Deve estar atualizado quando há rede; o cache serve de reserva offline. |
| Navegação sem rede | **Fallback** | Serve o `index.html` do cache e, em último caso, [offline.html](offline.html). |

### 2.4 Atualização de versão

1. O desenvolvedor altera os arquivos e muda a constante `VERSAO` em [sw.js](sw.js) (por exemplo, de `v1` para `v2`).
2. Na próxima visita, o navegador percebe que o `sw.js` mudou e instala o novo Service Worker, que fica **esperando**.
3. O app mostra o aviso **"Nova versão disponível"**. Ao clicar em **Atualizar**, o novo SW é ativado, apaga os caches `v1` e a página recarrega com os arquivos novos.

Essa é uma das vantagens do PWA sobre o app de loja: a atualização chega a todos os usuários sem nenhuma etapa de publicação ou aprovação.

### 2.5 Estrutura do projeto

```
├── index.html             # página única da SPA
├── offline.html           # fallback quando não há rede nem cache
├── manifest.webmanifest   # Web App Manifest (instalação)
├── sw.js                  # Service Worker (proxy de rede + cache)
├── css/styles.css
├── js/
│   ├── app.js             # roteador da SPA e telas
│   ├── tarefas.js         # persistência no localStorage
│   └── pwa.js             # registro do SW, instalação, online/offline, atualização
├── data/dicas.json        # "API" servida pelo servidor (network-first)
├── icons/                 # ícones do app (SVG + PNGs)
├── scripts/gerar-icones.js  # gera os PNGs a partir do desenho do ícone
└── server.js              # servidor estático local, sem dependências
```

---

## 3. Como executar

Pré-requisito: [Node.js](https://nodejs.org/) 18 ou superior. O projeto não tem dependências, então não precisa de `npm install`.

```bash
npm start
# ou: node server.js
```

Acesse **http://localhost:8080** no Chrome ou Edge.

> Service Workers só funcionam em **HTTPS** ou em **`localhost`**. Abrir o `index.html` direto do disco (`file://`) não ativa os recursos de PWA.

Qualquer servidor estático também funciona, por exemplo `npx serve .` ou a extensão *Live Server* do VS Code.

### 3.1 Roteiro de teste

1. **Instalação:** clique em **"Instalar app"** (ou no ícone de instalação na barra de endereço). O app abre em janela própria e ganha um ícone no sistema.
2. **Cache:** abra o DevTools (F12) → **Application**. Em *Manifest* aparecem nome e ícones; em *Service Workers*, o `sw.js` ativo; em *Cache Storage*, os caches `shell-v1` e `dados-v1`.
3. **Offline:** visite a tela **Dicas** uma vez. Em *Application → Service Workers*, marque **Offline** (ou pare o servidor) e recarregue. O app abre normalmente, as tarefas continuam lá e as dicas aparecem com o aviso de cópia em cache. O indicador no topo muda para **offline**.
4. **Atualização:** com o app aberto, mude `VERSAO` para `'v2'` em `sw.js` e recarregue. Aparece o aviso **"Nova versão disponível"**.
5. **Auditoria:** o painel **Lighthouse** do DevTools verifica os critérios de PWA.

### 3.2 Publicação

Por ser um conjunto de arquivos estáticos, o app pode ser publicado em qualquer hospedagem com HTTPS, como GitHub Pages, Netlify ou Vercel. Todos os caminhos são relativos, então ele funciona também em subpastas (por exemplo, `usuario.github.io/intelligent-web-dev-pwa/`).

---

## 4. Referências

- MDN: [Progressive Web Apps](https://developer.mozilla.org/pt-BR/docs/Web/Progressive_web_apps)
- MDN: [Service Worker API](https://developer.mozilla.org/pt-BR/docs/Web/API/Service_Worker_API)
- MDN: [Web App Manifest](https://developer.mozilla.org/pt-BR/docs/Web/Manifest)
- web.dev: [Learn PWA](https://web.dev/learn/pwa/)
- Material de aula: *Conceitos Gerais Web*, Faculdade Impacta

## Licença

[MIT](LICENSE)
