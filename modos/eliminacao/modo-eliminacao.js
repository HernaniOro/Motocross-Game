'use strict';

/* -------------------------------------------------------- modo Eliminação */
// Voltas = motos − 1. Cada vez que o líder fecha uma volta, o último colocado sai; quem sai
// assiste com a câmera no líder. Vence quem sobra. Na sala online só o anfitrião decide quem
// sai e manda a lista inteira das saídas (mensagem 'elim'), repetida para o convidado que perdeu
// uma. A mesma mensagem leva a melhor volta de cada moto e o tempo do vencedor, para o resultado
// sair igual em todas as telas; cada convidado conta ao anfitrião a sua melhor volta ('volta').
const ELIM={fora:[],envioT:0};            // fora: idx das motos, na ordem em que saíram
const ELIM_REENVIO=1;                     // segundos entre os reenvios da lista na sala

function elimMotos(){
  const humanos=NET.ligado&&NET.host?NET.conns.length+1:RACE.nHuman;
  return Math.min(humanos+RACE.nAI,7);
}
function elimNota(){
  const n=elimMotos(),e=el('elimNota');
  e.classList.remove('erro');
  e.textContent=NET.ligado&&!NET.host
    ? 'Na sala, o anfitrião escolhe as motos. Cada vez que o líder fecha uma volta, o último colocado sai.'
    : n<2
    ? 'Eliminação precisa de pelo menos 2 motos: escolha adversários ou 2 jogadores.'
    : n+' motos: '+(n-1)+(n>2?' voltas':' volta')+'. Cada vez que o líder fecha uma volta, o último colocado sai.';
}
function elimNaCorrida(){return riders.filter(r=>!r.fora);}
function elimLider(){
  return elimNaCorrida().reduce((a,b)=>!a||b.raceProgress>a.raceProgress?b:a,null);
}
function elimUltimo(){
  return elimNaCorrida().reduce((a,b)=>!a||b.raceProgress<a.raceProgress?b:a,null);
}
// tempoDoVencedor: o do anfitrião, quando a saída vem da sala
function elimTirar(rd,tempoDoVencedor){
  if(rd.fora)return;
  ELIM.fora.push(rd.idx);
  rd.fora=true;rd.foraOrdem=ELIM.fora.length;
  rd.place=riders.length-rd.foraOrdem+1;
  rd.speed=0;rd.throttle=0;rd.brake=0;
  rd.mesh.root.visible=rd.mesh.shadow.visible=false;
  rd.cam.ready=false;rd.cam.fpOn=false;   // a câmera corta para o líder em vez de voar até ele
  flash(rd.local&&humans.length<2?'VOCÊ FOI ELIMINADO':rd.name+' ELIMINADO',rd.local?'#D23B22':'#F2D024');
  const restam=elimNaCorrida();
  if(restam.length>1)return;
  if(typeof tempoDoVencedor==='number')restam[0].raceT=tempoDoVencedor;
  finishRider(restam[0]);
}
function elimEnviar(){
  const v=riders.find(r=>r.finished);
  netEnviar({t:'elim',f:ELIM.fora,m:riders.map(r=>r.best),fim:v?v.finishT:null});
}

registrarModo({
  id:'eliminacao',nome:'Eliminação',
  voltas(){return Math.max(1,riders.length-1);},
  podeLargar(){
    if(elimMotos()>=2)return true;
    elimNota();el('elimNota').classList.add('erro');
    return false;
  },
  preparar(){ELIM.fora=[];ELIM.envioT=0;},
  voltaCompleta(rd){
    if(NET.ligado&&!NET.host&&rd===S)netEnviar({t:'volta',i:S.idx,b:S.best});
    return false;
  },
  corridaAcabou(){return elimNaCorrida().length<=1;},
  quadro(dt){
    if(NET.ligado&&!NET.host)return;
    let saiu=false;
    for(;;){
      const restam=elimNaCorrida();
      // voltas fechadas pelo líder; quem voltou de ré pela linha não desfaz uma saída já feita
      const fechadas=Math.max.apply(null,restam.map(r=>r.crossings-1));
      if(restam.length<2||fechadas<=ELIM.fora.length)break;
      elimTirar(elimUltimo());saiu=true;
    }
    if(!NET.ligado)return;
    ELIM.envioT+=dt;
    if(saiu||ELIM.envioT>=ELIM_REENVIO){ELIM.envioT=0;elimEnviar();}
  },
  rede(d,c){
    if(NET.host){                         // a melhor volta de um convidado, contada por ele mesmo
      const rd=riders[d.i];
      if(d.t==='volta'&&rd&&rd.remoto&&c.enviarIdx===d.i&&typeof d.b==='number')rd.best=d.b;
      return;
    }
    if(d.t!=='elim'||!Array.isArray(d.f))return;
    if(RACE.state!=='running')return;     // lista de uma corrida que já acabou
    if(Array.isArray(d.m))riders.forEach(r=>{if(r.remoto&&typeof d.m[r.idx]==='number')r.best=d.m[r.idx];});
    d.f.forEach(i=>{if(riders[i])elimTirar(riders[i],d.fim);});
  },
  camera(h){return h.fora?(elimLider()||h):h;},
  painel(){
    const lider=elimLider(),ultimo=elimUltimo();
    // na contagem todos estão empatados e, com o vencedor decidido, ninguém mais sai
    const ninguem=RACE.state!=='running'||elimNaCorrida().length<2;
    humans.forEach(h=>{
      if(h.hud&&h.fora)h.hud.lap.textContent='FORA · vendo '+lider.name;
    });
    const sozinho=humans.length<2&&S,fora=sozinho&&S.fora;
    if(sozinho){
      if(fora){                           // quem assiste acompanha a volta do líder
        const voltas=voltasDoModo();
        $pos.textContent=ORD[S.place]+' · fora';
        $lap.textContent=clamp(lider.crossings,1,voltas)+'/'+voltas;
      }
      const $p=el('elimProx');
      $p.textContent=ninguem?'-':ultimo.name;
      $p.className=!ninguem&&ultimo===S?'eu':'';
    }
    const $a=el('elimAviso');
    $a.classList.toggle('on',!!fora);
    if(fora)$a.textContent='Eliminado · câmera em '+lider.name;
  },
  sair(){el('elimAviso').classList.remove('on');},
  resultado(lista){
    let html='<tr><th></th><th>Piloto</th><th>Saída</th><th>Melhor volta</th></tr>';
    lista.forEach((r,i)=>{
      html+='<tr'+(r.human?' class="me"':'')+'><td>'+(i+1)+'º</td><td>'+r.name+'</td><td>'+
        (r.fora?'saiu na volta '+r.foraOrdem:'venceu em '+fmt(r.finishT))+'</td><td>'+fmt(r.best)+'</td></tr>';
    });
    return html;
  }
});
