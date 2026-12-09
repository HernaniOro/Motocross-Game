'use strict';

/* Carregador de modelos glTF (.glb) e texturas KTX2.
   Os arquivos ficam embutidos em ativos/dados/*.js (base64), gerados por `npm run ativos`:
   o Chrome não deixa fetch/XHR lerem arquivos locais, e o jogo abre por duplo clique (file://).
   Um <script> comum não tem essa trava. Cada ativo tem de 1 a 3 arquivos, um por nível de qualidade
   (0 alta, 1 média, 2 baixa); com menos arquivos que níveis, vale o último. */
const ATIVOS_DADOS={};           // nome do arquivo -> base64, preenchido pelos scripts de dados
const ativosPendentes=new Map(); // arquivo -> Promise<ArrayBuffer>
const ativosProntos=new Map();   // "id@arquivo" -> Promise<ativo>
let ativosNivel=0,ativosPasta='ativos/dados/',leitorKtx2=null,leitorGltf=null;

function carregarScript(src){
  return new Promise(function(ok,falha){
    const s=document.createElement('script');
    s.src=src;s.onload=ok;
    s.onerror=function(){falha(new Error('não foi possível carregar '+src));};
    document.head.appendChild(s);
  });
}
function base64ParaBuffer(b64){
  const bin=atob(b64),u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return u.buffer;
}

// os bytes de um arquivo; só baixa o script de dados na primeira vez
function bytesDoAtivo(arquivo){
  if(!ativosPendentes.has(arquivo)){
    ativosPendentes.set(arquivo,(ATIVOS_DADOS[arquivo]?Promise.resolve():carregarScript(ativosPasta+arquivo+'.js'))
      .then(function(){
        if(!ATIVOS_DADOS[arquivo])throw new Error('o script de dados não trouxe '+arquivo);
        return base64ParaBuffer(ATIVOS_DADOS[arquivo]);
      }));
  }
  return ativosPendentes.get(arquivo);
}

// O KTX2Loader busca o transcodificador (JS + WASM) por fetch, que o file:// bloqueia:
// aqui ele vem de render/vendor/basis.js e o worker nasce de um Blob. Substitui o init() do loader.
function iniciarTranscodificador(){
  if(this.transcoderPending)return this.transcoderPending;
  this.transcoderPending=carregarScript('render/vendor/basis.js').then(()=>{
    const K=THREE.KTX2Loader,fn=K.BasisWorker.toString();
    const corpo=[
      'let _EngineFormat = '+JSON.stringify(K.EngineFormat),
      'let _EngineType = '+JSON.stringify(K.EngineType),
      'let _TranscoderFormat = '+JSON.stringify(K.TranscoderFormat),
      'let _BasisFormat = '+JSON.stringify(K.BasisFormat),
      BASIS_EMBUTIDO.js,
      fn.substring(fn.indexOf('{')+1,fn.lastIndexOf('}'))
    ].join('\n');
    this.workerSourceURL=URL.createObjectURL(new Blob([corpo]));
    this.transcoderBinary=base64ParaBuffer(BASIS_EMBUTIDO.wasm);
    this.workerPool.setWorkerCreator(()=>{
      const w=new Worker(this.workerSourceURL);
      const bin=this.transcoderBinary.slice(0);
      w.postMessage({type:'init',config:this.workerConfig,transcoderBinary:bin},[bin]);
      return w;
    });
  });
  return this.transcoderPending;
}
function leitorDeKtx2(){
  if(!leitorKtx2){
    leitorKtx2=new THREE.KTX2Loader();
    leitorKtx2.init=iniciarTranscodificador;
    leitorKtx2.detectSupport(renderer);
  }
  return leitorKtx2;
}
function leitorDeGltf(){
  if(!leitorGltf){leitorGltf=new THREE.GLTFLoader();leitorGltf.setKTX2Loader(leitorDeKtx2());}
  return leitorGltf;
}

function arquivoDoNivel(def,n){return def.arquivos[Math.min(n,def.arquivos.length-1)];}
function definicaoDoAtivo(id){
  const d=ATIVOS_MANIFESTO.ativos[id];
  if(!d)throw new Error('ativo desconhecido: '+id);
  return d;
}

// decodifica os bytes de um arquivo: glb -> {scene, animations...}; ktx2 -> Texture
function decodificarAtivo(def,arquivo){
  return bytesDoAtivo(arquivo).then(function(buf){
    return new Promise(function(ok,falha){
      if(def.tipo==='glb')leitorDeGltf().parse(buf,'',ok,falha);
      else leitorDeKtx2().parse(buf,ok,falha);
    });
  });
}

const Ativos={
  get nivel(){return ativosNivel;},
  // aponta para os scripts de dados de outra pasta (usado pelos testes)
  usarPasta(p){ativosPasta=p;},
  declarar(m){
    Object.assign(ATIVOS_MANIFESTO.ativos,m.ativos||{});
    (m.obrigatorios||[]).forEach(function(i){
      if(ATIVOS_MANIFESTO.obrigatorios.indexOf(i)<0)ATIVOS_MANIFESTO.obrigatorios.push(i);
    });
  },
  // quem usa ativos pede de novo com pegar() depois de trocar o nível
  definirNivel(n){ativosNivel=clamp(n|0,0,2);},
  pegar(id){
    const def=definicaoDoAtivo(id),arq=arquivoDoNivel(def,ativosNivel),chave=id+'@'+arq;
    if(!ativosProntos.has(chave))ativosProntos.set(chave,decodificarAtivo(def,arq));
    return ativosProntos.get(chave);
  },
  // carrega os ativos de uma lista e avisa o progresso (0..1): baixar e decodificar pesam metade cada um
  carregar(ids,aoProgresso){
    const lista=ids||ATIVOS_MANIFESTO.obrigatorios;
    const defs=lista.map(definicaoDoAtivo);
    const peso=defs.map(function(d){return d.bytes[Math.min(ativosNivel,d.bytes.length-1)];});
    const total=peso.reduce(function(a,b){return a+b;},0)*2;
    let feito=0;
    const avancar=function(b){feito+=b;if(aoProgresso)aoProgresso(total?Math.min(1,feito/total):1);};
    if(!lista.length){if(aoProgresso)aoProgresso(1);return Promise.resolve([]);}
    if(aoProgresso)aoProgresso(0);
    return Promise.all(lista.map(function(id,i){
      return bytesDoAtivo(arquivoDoNivel(defs[i],ativosNivel)).then(function(){
        avancar(peso[i]);
        return Ativos.pegar(id);
      }).then(function(ativo){avancar(peso[i]);return ativo;});
    }));
  },
};
