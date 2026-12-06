// Persistência das tarefas no localStorage: os dados ficam no próprio
// dispositivo, então a lista funciona sem nenhuma chamada ao servidor.

const CHAVE = 'tarefas-pwa';

export function listar() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) ?? [];
  } catch {
    return [];
  }
}

function salvar(tarefas) {
  localStorage.setItem(CHAVE, JSON.stringify(tarefas));
}

export function adicionar(titulo) {
  const tarefas = listar();
  tarefas.unshift({ id: crypto.randomUUID(), titulo, concluida: false });
  salvar(tarefas);
}

export function alternar(id) {
  salvar(listar().map((t) => (t.id === id ? { ...t, concluida: !t.concluida } : t)));
}

export function remover(id) {
  salvar(listar().filter((t) => t.id !== id));
}

export function limparConcluidas() {
  salvar(listar().filter((t) => !t.concluida));
}
