'use strict';

// céu equiretangular com nuvens — serve de fundo e de mapa de reflexo
/* -------------------------------------------------------------------- clima */
const CLIMAS=[
  {nome:'Manhã',sol:[58,40,-44],luz:0xFFF2DC,int:1.22,
   hemiC:0xBBD6F4,hemiG:0x6A4C30,hemiI:0.66,fog:0xC9CED0,fogD:0.0030,nuvens:1.1,disco:1,
   ceu:['#2A5FA0','#5588C2','#8FB6D8','#C2D2DE','#DDD6C4','#CBBBA0','#AE9370','#8B7454','#61503B']},
  {nome:'Sol alto',sol:[40,88,-30],luz:0xFFF7E8,int:1.62,
   hemiC:0x9EC4EC,hemiG:0x64472A,hemiI:0.48,fog:0xC6BCA8,fogD:0.0021,nuvens:0.55,disco:1,
   ceu:['#17458A','#3A73BA','#79ABD8','#B4CBDE','#D9CFB6','#C3B394','#A98C64','#87704E','#5F4E39']},
  {nome:'Fim de tarde',sol:[64,24,-40],luz:0xFFC888,int:1.9,
   hemiC:0xA08FB0,hemiG:0x7A4E28,hemiI:0.70,fog:0xD0A87A,fogD:0.0026,nuvens:1.3,disco:1.5,
   ceu:['#1E3D74','#3B5E96','#7B7FA4','#C79C7E','#E8B478','#DDA061','#B87C48','#8E5F38','#5E4230']},
  {nome:'Nublado',sol:[40,70,-40],luz:0xD6D8D6,int:0.62,
   hemiC:0xC2C7CA,hemiG:0x6E6656,hemiI:0.95,fog:0xB6B8B4,fogD:0.0036,nuvens:2.6,disco:0,
   ceu:['#7C8794','#8D97A2','#9DA6AE','#AEB4B8','#BCBDB8','#B4B1A8','#A29B8C','#8B8374','#6B655A']}
];
let skyCanvas=null,climaAtual=1;

function buildSky(ci){
  const C=CLIMAS[ci];
  const W=2048,H=1024,HOR=H*0.5;
  const cv=skyCanvas||document.createElement('canvas');
  cv.width=W;cv.height=H;skyCanvas=cv;
  const ctx=cv.getContext('2d');

  const g=ctx.createLinearGradient(0,0,0,H);
  const stops=[0,.14,.30,.42,.485,.52,.68,.86,1];
  C.ceu.forEach((c,i)=>g.addColorStop(stops[i],c));
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);

  // sol na direção exata da luz do preset
  if(C.disco>0){
    const L=Math.hypot(C.sol[0],C.sol[1],C.sol[2]);
    const dx=C.sol[0]/L,dy=C.sol[1]/L,dz=C.sol[2]/L;
    let phi=Math.atan2(dz,-dx);if(phi<0)phi+=TAU;
    const sx=phi/TAU*W, sy=Math.acos(clamp(dy,-1,1))/Math.PI*H;
    const R=340*C.disco;
    const halo=ctx.createRadialGradient(sx,sy,2,sx,sy,R);
    halo.addColorStop(0,'rgba(255,248,228,.95)');
    halo.addColorStop(.07,'rgba(255,240,203,.5)');
    halo.addColorStop(.34,'rgba(255,232,190,.16)');
    halo.addColorStop(1,'rgba(255,230,188,0)');
    ctx.fillStyle=halo;ctx.beginPath();ctx.arc(sx,sy,R,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,253,244,1)';
    ctx.beginPath();ctx.arc(sx,sy,24,0,Math.PI*2);ctx.fill();
  }

  // nuvens em duas escalas, densidade conforme o clima
  const nn=Math.round(150*C.nuvens);
  for(let n=0;n<nn;n++){
    const grande=n<nn*0.28;
    const cxp=Math.random()*W, cyp=(grande?20:80)+Math.random()*(grande?260:300);
    const w=(grande?200:60)+Math.random()*(grande?320:180), h=w*(0.2+Math.random()*0.22);
    const rg=ctx.createRadialGradient(cxp,cyp,1,cxp,cyp,w);
    const al=(0.05+Math.random()*(grande?0.28:0.4))*(C.nuvens>2?1.25:1);
    const cor=C.nuvens>2?'238,238,236':'255,253,247';
    rg.addColorStop(0,'rgba('+cor+','+al+')');
    rg.addColorStop(.5,'rgba('+cor+','+(al*0.45)+')');
    rg.addColorStop(1,'rgba('+cor+',0)');
    ctx.fillStyle=rg;ctx.save();ctx.translate(cxp,cyp);ctx.scale(1,h/w);
    ctx.beginPath();ctx.arc(0,0,w,0,Math.PI*2);ctx.fill();ctx.restore();
  }

  // serras em seis camadas, cada uma mais lavada que a da frente
  function serra(baseY,amp,cor,fase,detalhe){
    ctx.beginPath();ctx.moveTo(0,H);
    for(let x=0;x<=W;x+=2){
      let y=baseY,a=amp,f=0.0016;
      for(let o=0;o<detalhe;o++){
        y-=Math.sin(x*f+fase*(o+1.7))*a+Math.sin(x*f*1.7+fase*o)*a*0.4;
        a*=0.52;f*=2.15;
      }
      ctx.lineTo(x,y);
    }
    ctx.lineTo(W,H);ctx.closePath();ctx.fillStyle=cor;ctx.fill();
  }
  const nub=C.nuvens>2;
  serra(HOR+1, 30,nub?'rgba(176,182,188,.60)':'rgba(166,180,196,.60)',0.3,5);
  serra(HOR+4, 24,nub?'rgba(158,164,168,.72)':'rgba(150,164,180,.72)',1.4,5);
  serra(HOR+7, 18,nub?'rgba(136,142,142,.82)':'rgba(126,140,150,.82)',2.6,5);
  serra(HOR+10,13,nub?'rgba(110,116,112,.90)':'rgba(100,112,106,.90)',4.0,6);
  serra(HOR+13, 8,nub?'rgba(86,92,86,.95)':'rgba(76,86,72,.95)',5.5,6);
  // véu de neblina no vale entre as serras
  const veu=ctx.createLinearGradient(0,HOR-24,0,HOR+26);
  veu.addColorStop(0,'rgba(228,226,218,0)');
  veu.addColorStop(.65,'rgba(228,226,218,'+(nub?0.5:0.34)+')');
  veu.addColorStop(1,'rgba(228,226,218,0)');
  ctx.fillStyle=veu;ctx.fillRect(0,HOR-24,W,50);
  // linha de mata rente ao horizonte
  ctx.fillStyle=nub?'rgba(54,62,50,.96)':'rgba(44,56,38,.96)';
  for(let x=0;x<W;x+=3){
    const alt=4+Math.random()*11+Math.sin(x*0.011)*4+Math.sin(x*0.047)*3;
    ctx.beginPath();
    ctx.moveTo(x-2.6,HOR+20);ctx.lineTo(x,HOR+20-alt);ctx.lineTo(x+2.6,HOR+20);
    ctx.closePath();ctx.fill();
  }
  ctx.fillStyle=nub?'rgba(48,54,44,1)':'rgba(38,48,34,1)';
  ctx.fillRect(0,HOR+18,W,H-HOR-18);

  // fundo do próprio renderizador: fica no infinito, não tem paralaxe,
  // não depende de ordem de desenho e nenhum objeto consegue passar na frente
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.mapping=THREE.EquirectangularReflectionMapping;
  if(scene.background&&scene.background.dispose)scene.background.dispose();
  scene.background=tex;
}

function applyClima(ci){
  climaAtual=clamp(ci,0,CLIMAS.length-1);
  const C=CLIMAS[climaAtual];
  buildSky(climaAtual);
  makeEnv();
  sun.color.setHex(C.luz);sun.intensity=C.int*LUZ;
  hemi.color.setHex(C.hemiC);hemi.groundColor.setHex(C.hemiG);hemi.intensity=C.hemiI*LUZ;
  scene.fog.color.setHex(C.fog);scene.fog.density=C.fogD;
  if(typeof el==='function'&&document.getElementById('optClima'))refreshMenu();
}

