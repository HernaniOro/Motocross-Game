// Faz o papel do servidor de sinalização e da rede: encaminha as mensagens do
// PeerJS falso entre as páginas (e entre "fantasmas" que só existem aqui).
class Relay {
  constructor() {
    this.pontos = {};      // id -> { entregar(msg) }
    this.filas = new Map();
    this.pendentes = 0;
    this.anonimos = 0;
    this.conexoes = {};    // conn -> { a, b }
    this.recusadas = [];
  }

  anexar(page) {
    const ponto = {
      id: null,
      entregar: msg => page.evaluate(m => window.__relReceber(m), msg),
    };
    return page.exposeFunction('__relEnviar', msg => this._tratar(ponto, msg));
  }

  fantasma(nome) {
    const f = { id: null, recebidas: [], entregar: msg => { f.recebidas.push(msg); } };
    f.conectar = destino => {
      f.id = nome;
      this.pontos[nome] = f;
      const conn = nome + '>' + destino + '#1';
      return this._tratar(f, { k: 'conectar', conn, de: nome, para: destino }).then(() => conn);
    };
    f.enviar = (conn, d) => this._tratar(f, { k: 'dados', conn, d });
    return f;
  }

  _entregar(ponto, msg) {
    const anterior = this.filas.get(ponto) || Promise.resolve();
    this.pendentes++;
    const p = anterior.then(() => ponto.entregar(msg)).catch(() => {}).finally(() => { this.pendentes--; });
    this.filas.set(ponto, p);
  }

  async _tratar(origem, m) {
    this.pendentes++;
    try {
      if (m.k === 'registrar') {
        const id = m.id || 'conv-' + (++this.anonimos);
        if (this.pontos[id]) { this._entregar(origem, { k: 'erro', tipo: 'unavailable-id' }); return; }
        origem.id = id; this.pontos[id] = origem;
        this._entregar(origem, { k: 'aberto', id });
      } else if (m.k === 'sair') {
        delete this.pontos[m.id];
      } else if (m.k === 'conectar') {
        const destino = this.pontos[m.para];
        if (!destino) { this._entregar(origem, { k: 'erro', tipo: 'peer-unavailable' }); return; }
        this.conexoes[m.conn] = { a: origem, b: destino };
        this._entregar(origem, { k: 'aberta', conn: m.conn });
        this._entregar(destino, { k: 'entrada', conn: m.conn, de: m.de });
      } else if (m.k === 'abrir') {
        this._entregar(origem, { k: 'aberta', conn: m.conn });
      } else if (m.k === 'dados' || m.k === 'fechar') {
        const c = this.conexoes[m.conn];
        if (!c) return;
        const outro = c.a === origem ? c.b : c.a;
        this._entregar(outro, m);
        if (m.k === 'fechar') this.recusadas.push(m.conn);
      }
    } finally { this.pendentes--; }
  }

  async quieto() {
    for (let i = 0; i < 400; i++) {
      await Promise.all([...this.filas.values()]);
      await new Promise(r => setTimeout(r, 15));
      if (this.pendentes === 0) return;
    }
    throw new Error('a rede de teste não esvaziou');
  }
}

module.exports = { Relay };
