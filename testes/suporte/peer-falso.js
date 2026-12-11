// Substitui o PeerJS no navegador. Nada sai da máquina: cada mensagem passa
// por __relEnviar, que o Playwright encaminha à outra página (ver relay.js).
(function () {
  class Emissor {
    constructor() { this._h = {}; }
    on(n, f) { (this._h[n] = this._h[n] || []).push(f); return this; }
    emit(n, ...a) { (this._h[n] || []).slice().forEach(f => f(...a)); }
  }
  const conexoes = {};
  let contador = 0;

  class Conn extends Emissor {
    constructor(id, peer, remoto) {
      super();
      this.id = id; this.peer = remoto; this.open = false; this._de = peer;
      conexoes[id] = this;
    }
    send(d) {
      if (!this.open) throw new Error('conexão fechada');
      window.__relEnviar({ k: 'dados', conn: this.id, de: this._de.id, d: JSON.parse(JSON.stringify(d)) });
    }
    close() {
      if (this._fechada) return;
      this._fechada = true; this.open = false;
      window.__relEnviar({ k: 'fechar', conn: this.id, de: this._de.id });
      this.emit('close');
    }
  }

  window.Peer = class Peer extends Emissor {
    constructor(id) {
      super();
      this.id = id || null; this.destroyed = false;
      window.__peer = this;
      window.__relEnviar({ k: 'registrar', id: this.id });
    }
    connect(destino) {
      const c = new Conn(this.id + '>' + destino + '#' + (++contador), this, destino);
      window.__relEnviar({ k: 'conectar', conn: c.id, de: this.id, para: destino });
      return c;
    }
    destroy() {
      this.destroyed = true;
      Object.values(conexoes).forEach(c => { if (c._de === this) c.close(); });
      window.__relEnviar({ k: 'sair', id: this.id });
    }
  };

  window.__relReceber = m => {
    const peer = window.__peer;
    if (m.k === 'aberto') { peer.id = m.id; peer.emit('open', m.id); }
    else if (m.k === 'erro') peer.emit('error', { type: m.tipo });
    else if (m.k === 'aberta') { const c = conexoes[m.conn]; if (!c._fechada) { c.open = true; c.emit('open'); } }
    else if (m.k === 'entrada') {
      const c = new Conn(m.conn, peer, m.de);
      peer.emit('connection', c);
      // a conexão abre depois deste retorno, como no PeerJS, mas numa ida e volta pelo relay:
      // assim relay.quieto() espera por ela (um setTimeout aqui ele não enxergaria)
      window.__relEnviar({ k: 'abrir', conn: c.id });
    }
    else if (m.k === 'dados') { const c = conexoes[m.conn]; if (c && c.open) c.emit('data', m.d); }
    else if (m.k === 'fechar') {
      const c = conexoes[m.conn];
      if (c && !c._fechada) { c._fechada = true; c.open = false; c.emit('close'); }
    }
  };
})();
