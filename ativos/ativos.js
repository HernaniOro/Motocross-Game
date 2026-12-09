'use strict';

/* Carregador de modelos glTF (.glb) e texturas KTX2.
   Os arquivos ficam embutidos em ativos/dados/*.js (base64), gerados por `npm run ativos`:
   o Chrome não deixa fetch/XHR lerem arquivos locais, e o jogo abre por duplo clique (file://).
   Um <script> comum não tem essa trava. Cada ativo tem de 1 a 3 arquivos, um por nível de qualidade
   (0 alta, 1 média, 2 baixa); com menos arquivos que níveis, vale o último. */
const ATIVOS_DADOS={};           // nome do arquivo -> base64, preenchido pelos scripts de dados

const Ativos=(function(){
  const manifesto=(typeof ATIVOS_MANIFESTO!=='undefined')?ATIVOS_MANIFESTO:{ativos:{},obrigatorios:[]};
  const pendentes=new Map();     // arquivo -> Promise<ArrayBuffer>
  const prontos=new Map();       // "id@nivel" -> Promise<ativo>
  const ouvintes=[];
  let nivel=0,pasta='ativos/dados/',ktx2=null,gltf=null;

  function carregarScript(src){
    return new Promise(function(ok,falha){
      const s=document.createElement('script');
      s.src=src;s.onload=ok;
      s.onerror=function(){falha(new Error('não foi possível carregar '+src));};
      document.head.appendChild(s);
    });
  }
  function base64(b64){
    const bin=atob(b64),u=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    return u.buffer;
  }

  // os bytes de um arquivo; só baixa o script de dados na primeira vez
  function bytes(arquivo){
    if(!pendentes.has(arquivo)){
      pendentes.set(arquivo,(ATIVOS_DADOS[arquivo]?Promise.resolve():carregarScript(pasta+arquivo+'.js'))
        .then(function(){
          if(!ATIVOS_DADOS[arquivo])throw new Error('o script de dados não trouxe '+arquivo);
          return base64(ATIVOS_DADOS[arquivo]);
        }));
    }
    return pendentes.get(arquivo);
  }

  // O KTX2Loader busca o transcodificador (JS + WASM) por fetch, que o file:// bloqueia:
  // aqui ele vem de render/vendor/basis.js e o worker nasce de um Blob.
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
      this.transcoderBinary=base64(BASIS_EMBUTIDO.wasm);
      this.workerPool.setWorkerCreator(()=>{
        const w=new Worker(this.workerSourceURL);
        const bin=this.transcoderBinary.slice(0);
        w.postMessage({type:'init',config:this.workerConfig,transcoderBinary:bin},[bin]);
        return w;
      });
    });
    return this.transcoderPending;
  }
  function leitorKTX2(){
    if(!ktx2){
      ktx2=new THREE.KTX2Loader();
      ktx2.init=iniciarTranscodificador;
      ktx2.detectSupport(renderer);
    }
    return ktx2;
  }
  function leitorGLTF(){
    if(!gltf){gltf=new THREE.GLTFLoader();gltf.setKTX2Loader(leitorKTX2());}
    return gltf;
  }

  function arquivoDoNivel(def,n){return def.arquivos[Math.min(n,def.arquivos.length-1)];}
  function definicao(id){
    const d=manifesto.ativos[id];
    if(!d)throw new Error('ativo desconhecido: '+id);
    return d;
  }

  // decodifica os bytes de um arquivo no nível pedido: glb -> {scene, animations...}; ktx2 -> Texture
  function decodificar(def,arquivo){
    return bytes(arquivo).then(function(buf){
      return new Promise(function(ok,falha){
        if(def.tipo==='glb')leitorGLTF().parse(buf,'',ok,falha);
        else leitorKTX2().parse(buf,ok,falha);
      });
    });
  }

  return {
    get nivel(){return nivel;},
    // aponta para os scripts de dados de outra pasta (usado pelos testes)
    usarPasta(p){pasta=p;},
    declarar(m){
      Object.assign(manifesto.ativos,m.ativos||{});
      (m.obrigatorios||[]).forEach(function(i){if(manifesto.obrigatorios.indexOf(i)<0)manifesto.obrigatorios.push(i);});
    },
    // troca o nível de qualidade: quem usa ativos pede de novo e troca os seus (aoMudarNivel)
    definirNivel(n){
      n=Math.max(0,Math.min(2,n|0));
      if(n===nivel)return;
      nivel=n;
      ouvintes.slice().forEach(function(f){f(n);});
    },
    aoMudarNivel(f){ouvintes.push(f);},
    pegar(id){
      const def=definicao(id),arq=arquivoDoNivel(def,nivel),chave=id+'@'+arq;
      if(!prontos.has(chave))prontos.set(chave,decodificar(def,arq));
      return prontos.get(chave);
    },
    // carrega os ativos de uma lista e avisa o progresso (0..1): baixar e decodificar pesam metade cada um
    carregar(ids,aoProgresso){
      const lista=ids||manifesto.obrigatorios;
      const defs=lista.map(function(i){return definicao(i);});
      const peso=defs.map(function(d){return d.bytes[Math.min(nivel,d.bytes.length-1)];});
      const total=peso.reduce(function(a,b){return a+b;},0)*2;
      let feito=0;
      const avancar=function(b){feito+=b;if(aoProgresso)aoProgresso(total?Math.min(1,feito/total):1);};
      if(!lista.length){if(aoProgresso)aoProgresso(1);return Promise.resolve([]);}
      if(aoProgresso)aoProgresso(0);
      return Promise.all(lista.map(function(id,i){
        const def=defs[i],arq=arquivoDoNivel(def,nivel);
        return bytes(arq).then(function(){
          avancar(peso[i]);
          return this.pegar(id);
        }.bind(this)).then(function(ativo){avancar(peso[i]);return ativo;});
      }.bind(this)));
    },
  };
})();
