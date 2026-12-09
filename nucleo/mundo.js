'use strict';

/* =========================================================================
   DIRT LINE — motocross 3D
   Terreno em heightmap + pista spline com obstáculos reais de motocross.
   ========================================================================= */

const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
// three r128 não faz gestão de cor: um hex sRGB entra no shader como se fosse linear
// e o resultado sai lavado. Converter tudo é o que devolve saturação e profundidade.
function linearizar(raiz){
  raiz.traverse(o=>{
    const ms=Array.isArray(o.material)?o.material:[o.material];
    ms.forEach(m=>{
      if(!m)return;
      if(m.color&&!m.userData.lin){m.color.convertSRGBToLinear();}
      if(m.emissive&&!m.userData.lin){m.emissive.convertSRGBToLinear();}
      m.userData.lin=true;
    });
  });
}
const lerp=(a,b,t)=>a+(b-a)*t;
const smoothstep=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const TAU=Math.PI*2;
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

// ---- mundo ----
const WORLD=520, HALF=WORLD/2, GRID=320, CELL=WORLD/(GRID-1);
const SAMP=1700;                 // amostras da linha central
const HW=4.7;                    // meia largura da pista
const BLEND=5.4;                 // transição pista -> terreno
const GRAV=18, LAUNCH=0.95, MAXSPD=33, GEARSPD=MAXSPD/6;
const LAUNCH_KNEE=9, LAUNCH_MAX=12.4;
// comprime o impulso no topo: mais velocidade não vira salto infinito
function softCap(v){return v<=LAUNCH_KNEE?v:LAUNCH_MAX-(LAUNCH_MAX-LAUNCH_KNEE)*Math.exp(-(v-LAUNCH_KNEE)/(LAUNCH_MAX-LAUNCH_KNEE));}

let H=new Float32Array(GRID*GRID);      // altura
let M=new Float32Array(GRID*GRID);      // máscara de pista (1 = terra batida)
let LAT=new Float32Array(GRID*GRID);    // afastamento lateral do eixo da pista
let seed=Math.floor(Math.random()*9000)+1000;
let rnd=mulberry32(seed);

// dados da pista
let P=[],T=[],K=[],featH=[],bank=[],bankSide=[],baseLine=[];
let totalLen=0, dsm=0, features=[];

