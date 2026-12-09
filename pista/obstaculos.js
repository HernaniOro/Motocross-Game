'use strict';

/* --------------------------------------------------------------- obstáculos
   Perfis inspirados nos elementos clássicos: tabletop (topo plano), double
   (rampa + vão + rampa de pouso), step-up (sobe pra um platô), whoops
   (ondas curtas), rollers (ondas largas e arredondadas), rhythm (sequência)
   e booter (salto grande antes da chegada).                                */
// rampa de inclinação quase constante: sobe reto e arredonda só nas pontas
function sramp(t){
  t=clamp(t,0,1);const e=0.22,k=1/(1-e);
  if(t<e)return t*t*k/(2*e);
  if(t>1-e){const r=1-t;return 1-r*r*k/(2*e);}
  return (t-e/2)*k;
}
const up  =(u,a,b)=>sramp((u-a)/(b-a));
const down=(u,a,b)=>1-sramp((u-a)/(b-a));

const PROFILES={
  // rampa curta e íngreme, topo plano, descida de pouso bem longa
  tabletop:{len:52,f:(u,L)=>4.6*up(u,0,8.5)*down(u,22,52)},
  // exige velocidade: quem vem devagar encaixa na face de subida
  double  :{len:58,f:(u,L)=>{
      if(u<9)  return 4.4*up(u,0,9);
      if(u<11) return 4.4*down(u,9,11);
      if(u<26) return 0;
      if(u<33) return 4.2*up(u,26,33);
      return 4.2*down(u,33,58);
    }},
  stepup  :{len:52,f:(u,L)=>4.4*up(u,0,10)*down(u,30,52)},
  // ondas curtas: equilíbrio, não salto
  whoops  :{len:36,f:(u,L)=>0.55*(0.5-0.5*Math.cos(u/6.2*TAU))*smoothstep(0,4,u)*(1-smoothstep(L-4,L,u))},
  // ondas largas e sequência ritmada: saltam de verdade
  rollers :{len:46,f:(u,L)=>1.6*(0.5-0.5*Math.cos(u/11.5*TAU))*smoothstep(0,6,u)*(1-smoothstep(L-6,L,u))},
  rhythm  :{len:56,f:(u,L)=>2.5*(0.5-0.5*Math.cos(u/18*TAU))*smoothstep(0,7,u)*(1-smoothstep(L-7,L,u))},
  // salto grande antes da chegada
  booter  :{len:62,f:(u,L)=>6.5*up(u,0,12)*down(u,16,62)}
};
const NAMES={tabletop:'TABLETOP',double:'DOUBLE',stepup:'STEP-UP',whoops:'WHOOPS',rollers:'ROLLERS',rhythm:'RHYTHM',booter:'BOOTER'};

/* ------------------------------------------------------- geração da pista */
function buildTrackData(){
  const pts=[],N=13;
  const ph=[rnd()*TAU,rnd()*TAU,rnd()*TAU];
  for(let i=0;i<N;i++){
    const a=i/N*TAU;
    const r=142+36*Math.sin(a*2+ph[0])+20*Math.cos(a*3+ph[1])+10*Math.sin(a*5+ph[2]);
    pts.push(new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r));
  }
  const curve=new THREE.CatmullRomCurve3(pts,true,'catmullrom',0.5);
  const sp=curve.getSpacedPoints(SAMP);
  P=sp.slice(0,SAMP).map(p=>({x:p.x,z:p.z}));
  totalLen=curve.getLength(); dsm=totalLen/SAMP;

  T=new Array(SAMP); K=new Array(SAMP); bankSide=new Array(SAMP);
  for(let i=0;i<SAMP;i++){
    const a=P[(i-1+SAMP)%SAMP],b=P[(i+1)%SAMP];
    let tx=b.x-a.x,tz=b.z-a.z;const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
    T[i]={x:tx,z:tz,rx:-tz,rz:tx};
  }
  for(let i=0;i<SAMP;i++){
    const t1=T[(i-2+SAMP)%SAMP],t2=T[(i+2)%SAMP];
    const cy=t1.z*t2.x-t1.x*t2.z;
    const ang=Math.atan2(cy,t1.x*t2.x+t1.z*t2.z);
    K[i]=Math.abs(ang)/(4*dsm);
    bankSide[i]=cy<0?-1:1;
  }

  // altura base da pista: terreno suavizado ao longo da linha central
  const raw=P.map(p=>baseH(p.x,p.z));
  baseLine=new Array(SAMP);
  const WIN=46;
  for(let i=0;i<SAMP;i++){
    let s=0;for(let j=-WIN;j<=WIN;j++)s+=raw[(i+j+SAMP*2)%SAMP];
    baseLine[i]=s/(WIN*2+1);
  }

  // ---- posiciona obstáculos nos trechos retos ----
  features=[];
  const order=['tabletop','whoops','double','rollers','tabletop','rhythm','stepup','double','whoops','tabletop'];
  let oi=0,i=Math.round(SAMP*0.055);
  const guard=Math.round(30/dsm);
  while(i<SAMP-guard*2){
    const type=order[oi%order.length];
    const L=PROFILES[type].len, nS=Math.round(L/dsm);
    let straight=0;
    for(let j=0;j<nS;j++) straight=Math.max(straight,K[(i+j)%SAMP]);
    const needs=(type==='whoops'||type==='rollers'||type==='rhythm')?0.030:0.020;
    if(straight<needs){
      features.push({i0:i,s0:i*dsm,len:L,type:type});
      oi++;
      i+=nS+Math.round((16+rnd()*22)/dsm);
    } else {
      i+=Math.round(6/dsm);
    }
  }
  // booter perto da chegada, se houver reta
  const bi=SAMP-Math.round(58/dsm);
  let ok=true,bn=Math.round(PROFILES.booter.len/dsm);
  for(let j=0;j<bn;j++) if(K[(bi+j)%SAMP]>0.021) ok=false;
  if(ok) features.push({i0:bi,s0:bi*dsm,len:PROFILES.booter.len,type:'booter'});

  featH=new Float32Array(SAMP);
  const busy=new Uint8Array(SAMP);
  for(const f of features){
    const n=Math.round(f.len/dsm);
    for(let j=0;j<=n;j++){
      const idx=(f.i0+j)%SAMP;
      featH[idx]+=PROFILES[f.type].f(j*dsm,f.len);
      busy[idx]=1;
    }
    for(let j=-8;j<n+8;j++) busy[(f.i0+j+SAMP)%SAMP]=1;
  }

  // ---- berms nas curvas (fora dos obstáculos) ----
  const rawBank=new Float32Array(SAMP);
  for(let i2=0;i2<SAMP;i2++) rawBank[i2]=busy[i2]?0:clamp((K[i2]-0.009)/0.028,0,1);
  bank=new Float32Array(SAMP);
  const BW=22;
  for(let i2=0;i2<SAMP;i2++){
    let s=0;for(let j=-BW;j<=BW;j++)s+=rawBank[(i2+j+SAMP*2)%SAMP];
    bank[i2]=s/(BW*2+1);
  }
}

