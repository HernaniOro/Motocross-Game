// Prova que cada jornada percebe quando o que ela vigia é quebrado: aplica uma
// quebra deliberada numa cópia do jogo, roda só aquela jornada e exige falha.
// Uso: npm run quebrar [numero-da-jornada | banco]
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const raiz = path.resolve(__dirname, '..', '..');
const { copiarJogo, arquivosJs } = require('./copiar-jogo');

const QUEBRAS = [
  { jornada: '01', o_que: 'raio da pista 36 → 30 (traçado muda)',
    de: 'const r=142+36*Math.sin(a*2+ph[0])', para: 'const r=142+30*Math.sin(a*2+ph[0])' },
  { jornada: '02', o_que: 'luz ambiente do clima Nublado 0.95 → 2.4',
    de: 'hemiC:0xC2C7CA,hemiG:0x6E6656,hemiI:0.95', para: 'hemiC:0xC2C7CA,hemiG:0x6E6656,hemiI:2.4' },
  { jornada: '03', o_que: 'velocidade máxima 33 → 33.5',
    de: 'MAXSPD=33,', para: 'MAXSPD=33.5,' },
  { jornada: '03', o_que: 'cruzar a linha de novo depois de passar por ela na contramão vira volta',
    de: 'if(nula)return;', para: '' },
  { jornada: '04', o_que: 'câmera longe 9.8 m → 13 m',
    de: 'near?5.9:9.8', para: 'near?5.9:13' },
  { jornada: '05', o_que: 'P2 também acelera com a tecla W',
    de: "{u:['ArrowUp'],d:['ArrowDown']", para: "{u:['ArrowUp','KeyW'],d:['ArrowDown']" },
  { jornada: '06', o_que: 'sala aceita 4 conexões em vez de 3',
    de: 'if(NET.conns.length>=3){c.close();return;}', para: 'if(NET.conns.length>=4){c.close();return;}' },
  { jornada: '06', o_que: 'no convidado, o jogador 1 volta a ser a moto do anfitrião',
    de: 'S=humans[0];', para: 'S=riders[0];' },
  { jornada: '06', o_que: 'convidado transmite a moto do anfitrião em vez da sua',
    de: '  if(!NET.ligado||!S)return;', para: '  const S=riders[0];\n  if(!NET.ligado||!S)return;' },
  { jornada: '06', o_que: 'R do convidado põe na pista a moto do anfitrião',
    de: "if(e.code==='KeyR'&&S)respawn(S);", para: "if(e.code==='KeyR'&&S)respawn(riders[0]);" },
  { jornada: '06', o_que: 'C do convidado troca a câmera da moto do anfitrião',
    de: "if(e.code==='KeyC'&&S)trocarCamera(S,true);", para: "if(e.code==='KeyC'&&S)trocarCamera(riders[0],true);" },
  { jornada: '06', o_que: 'moto que vem pela rede deixa de empurrar a moto deste computador',
    de: 'if((a.remoto&&b.remoto)||foraDoContato(b))continue;', para: 'if(a.remoto||b.remoto||foraDoContato(b))continue;' },
  { jornada: '07', o_que: 'botão direito do toque vira esquerdo',
    de: "bindTouch('tR','r')", para: "bindTouch('tR','l')" },
  { jornada: '08', o_que: 'menu deixa de baixar CPUs de 5 para 4 com 2 jogadores',
    de: 'if(v===2&&RACE.nAI>4)RACE.nAI=4;', para: '' },
  { jornada: '09', o_que: 'loop só desiste no 6º erro seguido, não no 4º',
    de: 'else if(errStreak>=4){', para: 'else if(errStreak>=6){' },
  { jornada: '10', o_que: 'público deixa de depender da distância até a reta de largada',
    de: 'AUD.publico.gain.gain.setTargetAtTime(0.04+0.5*Math.pow(clamp(1-dl/170,0,1),1.5),t,0.2);',
    para: 'AUD.publico.gain.gain.setTargetAtTime(0.54,t,0.2);' },
  { jornada: '11', o_que: 'tempo igual ao recorde passa a valer como novo recorde',
    de: 'antigo<=tempo', para: 'antigo<tempo' },
  { jornada: '11', o_que: 'tempo pior passa a substituir o recorde guardado',
    de: "if(typeof antigo==='number'&&antigo<=tempo)return false;", para: '' },
  { jornada: '11', o_que: 'volta com passagem de ré pela linha passa a valer como recorde',
    de: 'if(nula)return;', para: '' },
  { jornada: '11', o_que: 'salvo de versão mais nova passa a ser sobrescrito',
    de: '||salvoMaisNovo())', para: ')' },
  { jornada: '11', o_que: 'salvo de outra versão passa a ser lido',
    de: 'o.v===VERSAO_SALVO&&', para: '' },
  { jornada: '11', o_que: 'falha do armazenamento deixa de ser engolida na leitura',
    de: '}catch(e){}\n  return salvoVazio();', para: '}catch(e){throw e;}\n  return salvoVazio();' },
  { jornada: '11', o_que: 'linha das opções da corrida some do menu',
    de: 'e.hidden=e.dataset.modos.split', para: 'e.hidden=true;e.dataset.modos.split' },
  { jornada: '12', o_que: 'zona morta do analógico 0,12 → 0',
    de: 'zonaMorta:0.12', para: 'zonaMorta:0' },
  { jornada: '12', o_que: 'gatilho leve vira gás todo (pressed em vez do valor)',
    de: 'function gatilho(b){return b?b.value:0;}', para: 'function gatilho(b){return b?Math.max(b.value,b.pressed?1:0):0;}' },
  { jornada: 'banco', o_que: 'raio de curva parado 6,2 m → 6 m',
    de: 'raioBase:6.2,', para: 'raioBase:6,' },
  { jornada: 'banco', o_que: 'guidão chega a 90% em 0,3 s em vez de 0,12 s',
    de: 'tempoDoGuidao:0.12/Math.LN10', para: 'tempoDoGuidao:0.3/Math.LN10' },
  { jornada: 'banco', o_que: 'atrito e arrasto voltam a empurrar para trás a moto parada ou de ré',
    de: 'function resistir(v,dv){return v>0?Math.max(0,v-dv):Math.min(0,v+dv);}', para: 'function resistir(v,dv){return v-dv;}' },
  { jornada: 'banco', o_que: 'as motos deixam de se encostar (o passo não chama o contato)',
    de: '    contatoEntreMotos(pilotos,PASSO);\n', para: '' },
  { jornada: 'banco', o_que: 'encostar de lado deixa de tirar velocidade',
    de: 'perdaNoToque:0.05,', para: 'perdaNoToque:0,' },
  { jornada: 'banco', o_que: 'bater por trás só derruba acima de 35 km/h de diferença',
    de: 'diferencaQueDerruba:25/3.6,', para: 'diferencaQueDerruba:35/3.6,' },
  { jornada: 'banco', o_que: 'bater por trás já derruba com 15 km/h de diferença',
    de: 'diferencaQueDerruba:25/3.6,', para: 'diferencaQueDerruba:15/3.6,' },
  { jornada: 'banco', o_que: 'queda por contato já vale 2 s depois da largada',
    de: 'semQuedaNaLargada:3,', para: 'semQuedaNaLargada:2,' },
  { jornada: 'banco', o_que: 'moto que vem pela rede é empurrada como as daqui',
    de: 'parteB=b.remoto?0:(a.remoto?1:0.5)', para: 'parteB=0.5' },
  { jornada: '13', o_que: 'contra o relógio larga com 3 CPUs',
    de: 'pilotos(){return {humanos:1,cpus:0};}', para: 'pilotos(){return {humanos:1,cpus:3};}' },
  { jornada: '13', o_que: 'painel do modo deixa de trocar posição por fantasma e recorde',
    de: 'document.body.dataset.modo=modo.id;', para: '' },
  { jornada: '13', o_que: 'sinal da diferença para o fantasma invertido',
    de: 'return S.lapT-tempoDoFantasmaEm(RELOGIO.fant,S.progress);',
    para: 'return tempoDoFantasmaEm(RELOGIO.fant,S.progress)-S.lapT;' },
  { jornada: '13', o_que: 'fantasma no minimapa anda 1 s adiantado',
    de: 'poseDoFantasma(RELOGIO.fant,S.lapT,RELOGIO.pos,null)', para: 'poseDoFantasma(RELOGIO.fant,S.lapT+1,RELOGIO.pos,null)' },
  { jornada: '13', o_que: 'volta mais lenta passa a trocar o fantasma',
    de: '(!atual||tempo<atual.t)', para: '(true)' },
  { jornada: '13', o_que: 'fantasma guardado deixa de ser lido ao recarregar',
    de: 'return fantasmaValido(f)?f:null;', para: 'return null;' },
  { jornada: '13', o_que: 'fantasmas guardados passam de 40 pistas',
    de: '  antigos().slice(0,-FANT_PISTAS).forEach(k=>{delete fs[k];});\n', para: '' },
  { jornada: '13', o_que: 'sem armazenamento o fantasma não vale nem na sessão',
    de: '  fantasmasDaSessao[codigo]=f;\n', para: '' },
  { jornada: '13', o_que: 'Pista do dia usa o dia em UTC, não o local',
    de: 'd.getDate()', para: 'd.getUTCDate()' },
  { jornada: '13', o_que: 'texto copiado da Pista do dia sai sem o tempo',
    de: "'Pista do dia '+c+': '+fmt(t)", para: "'Pista do dia '+c" },
  { jornada: '13', o_que: 'contra o relógio pode ser escolhido dentro de uma sala',
    de: 'if(NET.ligado&&m.soLocal){', para: 'if(false){' },
  { jornada: '14', o_que: 'sai o líder em vez do último colocado',
    de: 'elimTirar(elimUltimo());', para: 'elimTirar(elimLider());' },
  { jornada: '14', o_que: 'voltas = motos, sem o menos 1',
    de: 'voltas(){return Math.max(1,riders.length-1);}', para: 'voltas(){return riders.length;}' },
  { jornada: '14', o_que: 'resultado põe na frente quem saiu primeiro',
    de: 'b.foraOrdem-a.foraOrdem', para: 'a.foraOrdem-b.foraOrdem' },
  { jornada: '14', o_que: 'câmera de quem saiu fica na moto dele',
    de: 'camera(h){return h.fora?(elimLider()||h):h;}', para: 'camera(h){return h;}' },
  { jornada: '14', o_que: 'quem saiu continua no minimapa',
    de: '    if(r.fora)return;\n    const bx=132', para: '    const bx=132' },
  { jornada: '14', o_que: 'tecla R põe de volta na pista quem saiu',
    de: '  if(rd.fora)return;\n  const i=rd.lastIdx;', para: '  const i=rd.lastIdx;' },
  { jornada: '14', o_que: 'eliminação larga com uma moto só',
    de: 'if(elimMotos()>=2)return true;', para: 'if(elimMotos()>=1)return true;' },
  { jornada: '14', o_que: 'modo do anfitrião não chega ao convidado',
    de: "if(NET.ligado&&NET.host)netEnviar({t:'modo',id:modo.id});", para: '' },
  { jornada: '14', o_que: 'anfitrião não avisa as saídas à sala',
    de: 'if(saiu||ELIM.envioT>=ELIM_REENVIO){ELIM.envioT=0;elimEnviar();}', para: '' },
  { jornada: '14', o_que: 'resultado do convidado sem as melhores voltas que o anfitrião manda',
    de: "if(r.remoto&&typeof d.m[r.idx]==='number')r.best=d.m[r.idx];", para: '' },
  { jornada: '14', o_que: 'resultado do convidado com o tempo dele, não o do anfitrião',
    de: "if(typeof tempoDoVencedor==='number')restam[0].raceT=tempoDoVencedor;", para: '' },
  { jornada: '15', teste: 'pontos:', o_que: '7º lugar passa a valer 13 pontos',
    de: 'PONTOS_CAMP=[25,22,20,18,16,15,14]', para: 'PONTOS_CAMP=[25,22,20,18,16,15,13]' },
  { jornada: '15', teste: 'desempate:', o_que: 'desempate deixa de contar vitórias e 2ºs lugares',
    de: 'for(let k=0;k<a.col.length;k++)if(a.col[k]!==b.col[k])return b.col[k]-a.col[k];', para: '' },
  { jornada: '15', teste: 'desempate:', o_que: 'desempate deixa de olhar os pontos da última etapa',
    de: 'if(a.ult!==b.ult)return b.ult-a.ult;', para: '' },
  { jornada: '15', teste: 'desempate:', o_que: 'desempate deixa de olhar a última corrida',
    de: 'if(a.ultPos!==b.ultPos)return a.ultPos-b.ultPos;', para: '' },
  { jornada: '15', teste: 'código do campeonato:', o_que: 'o código passa a sortear outras etapas',
    de: '(cod^0x43414D50)', para: '(cod^0x43414D51)' },
  { jornada: '15', teste: 'salvo de campeonato', o_que: 'salvo com etapa além do fim passa a ser aceito',
    de: 'campInteiro(o.etapa,0,o.etapas-1)', para: 'campInteiro(o.etapa,0,99)' },
  { jornada: '15', teste: '3 etapas:', o_que: 'etapa concluída deixa de ser salva',
    de: "if(!CAMP.online)gravarProgresso('campeonato',CAMP.prox?campParaSalvar():null);", para: '' },
  { jornada: '15', teste: '3 etapas:', o_que: 'campeonato encerrado continua no salvo',
    de: "CAMP.prox?campParaSalvar():null", para: 'campParaSalvar()' },
  { jornada: '15', teste: '2 baterias', o_que: 'a 1ª bateria já conta como etapa concluída',
    de: 'if(campProxima()){', para: 'campProxima();{' },
  { jornada: '15', teste: 'online: o anfitrião', o_que: 'convidado pontua sozinho, sem esperar a ordem oficial',
    de: 'if(campConvidado())return;\n    pontuarCorrida', para: 'pontuarCorrida' },
  { jornada: '15', teste: 'online: o anfitrião', o_que: 'anfitrião deixa de esperar os convidados',
    de: '>=CAMP_ESPERA;', para: '>=0;' },
  { jornada: '15', teste: 'online: o anfitrião', o_que: 'anfitrião espera para sempre quem não chega',
    de: 'return RACE.since-Math.max.apply(null,humans.map(h=>h.finishT))>=CAMP_ESPERA;', para: 'return false;' },
  { jornada: '15', teste: 'online: o anfitrião', o_que: 'anfitrião deixa de ver o convidado cruzar a linha',
    de: 'else if(rd.net.naUltima&&this.voltaCompleta(rd))finishRider(rd);', para: '' },
  { jornada: '15', teste: 'online: o anfitrião', o_que: 'a largada do campeonato volta a ser a mensagem go da corrida',
    de: "return {t:'etapa',cod:CAMP.cod", para: "return {t:'go',cod:CAMP.cod" },
  { jornada: '15', teste: 'menu:', o_que: 'código inválido passa a largar um campeonato',
    de: "if(!campInteiro(cod,1,99999999)){campNota(CAMP_COD_INVALIDO,'#D23B22');return;}", para: '' },
  { jornada: '15', teste: 'menu:', o_que: 'código inválido digitado é trocado por um sorteado',
    de: 'CAMP.opc.cod===null)CAMP.opc.cod=Math', para: '!CAMP.opc.cod)CAMP.opc.cod=Math' },
  { jornada: '15', teste: 'armazenamento bloqueado', o_que: 'sem o salvo o campeonato deixa de continuar na mesma sessão',
    de: 'if(CAMP.ativo&&CAMP.online===online)return {etapa:CAMP.retomar,etapas:CAMP.etapas,salvo:null};', para: '' },
  { jornada: '15', teste: 'online: o anfitrião', o_que: 'convidado deixa de ver os outros cruzarem a linha',
    de: 'if(rd.finished||!rd.net||', para: 'if(!NET.host||rd.finished||!rd.net||' },
  { jornada: '15', teste: 'online: a contagem', o_que: 'convidado começa a contagem inteira depois de montar a pista',
    de: '    RACE.t=Math.max(0,RACE.t-(performance.now()-chegou)/1000);\n', para: '' },
  { jornada: '15', teste: 'online: quem cruza', o_que: 'chegada nos segundos finais deixa de contar',
    de: "(RACE.state!=='running'&&RACE.state!=='ending'))return;", para: "RACE.state!=='running')return;" },
  { jornada: '15', teste: 'online: um estado que sobrou', o_que: 'estado que sobrou da corrida anterior volta a valer como chegada',
    de: 'else if(rd.net.naUltima&&this.voltaCompleta(rd))', para: 'if(this.voltaCompleta(rd))' },
  { jornada: '15', teste: 'online: o anfitrião', o_que: 'a espera do anfitrião deixa de ser conferida a cada quadro',
    de: 'quadro(){encerrarSeAcabou();},', para: '' },
  { jornada: '15', teste: 'online: quem entra depois', o_que: 'quem entra depois passa a largar no campeonato',
    de: 'if(NET.meuIdx>=o.nHuman){', para: 'if(false){' },
  { jornada: '15', teste: 'online: o anfitrião', o_que: 'o menu do convidado volta a descrever um campeonato só dele',
    de: 'if(campConvidado())campNota(', para: 'if(false)campNota(' },
  { jornada: '15', teste: 'online: a contagem', o_que: 'trocar de modo no menu do anfitrião deixa de avisar a sala',
    de: 'escolherModo(v);netModo();refreshMenu();});', para: 'escolherModo(v);refreshMenu();});' },
];

const so = process.argv[2];
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'dirt-line-quebrar-'));
let falhou = false;
for (const [n, q] of QUEBRAS.entries()) {
  if (so && q.jornada !== so) continue;
  const dir = path.join(pasta, String(n));
  fs.mkdirSync(dir);
  copiarJogo(dir);
  const alvos = arquivosJs(dir).filter(f => fs.readFileSync(f, 'utf8').includes(q.de));
  if (alvos.length !== 1 || fs.readFileSync(alvos[0], 'utf8').split(q.de).length !== 2) {
    console.log(q.jornada, 'ERRO: trecho a quebrar não é único'); falhou = true; continue;
  }
  fs.writeFileSync(alvos[0], fs.readFileSync(alvos[0], 'utf8').replace(q.de, q.para));
  const copia = path.join(dir, 'index.html');
  // uma quebra pode dizer qual teste da jornada a percebe, para não rodar os outros
  const filtro = q.teste ? ['-g', q.teste] : [];
  const r = spawnSync('npx', ['playwright', 'test', 'testes/' + q.jornada, '--reporter=line', '--workers=1', ...filtro], {
    cwd: raiz, env: Object.assign({}, process.env, { DIRT_LINE_HTML: copia }), encoding: 'utf8',
  });
  const linhas = (r.stdout + r.stderr).split('\n');
  const motivo = linhas.find(l => /Error:|Expected|Timeout/.test(l)) || '';
  // um filtro que não acha teste nenhum também sai com erro, e não prova nada
  if (/No tests found/.test(r.stdout + r.stderr)) {
    console.log(q.jornada, 'ERRO: nenhum teste rodou para', q.o_que); falhou = true; continue;
  }
  const ok = r.status !== 0;
  console.log((ok ? 'FALHOU como devia' : 'NÃO FALHOU').padEnd(18), q.jornada, q.o_que, '|', motivo.trim().slice(0, 110));
  if (!ok) falhou = true;
}
fs.rmSync(pasta, { recursive: true, force: true });
process.exit(falhou ? 1 : 0);
