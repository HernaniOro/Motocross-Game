'use strict';

/* --------------------------------------------------------------------- HUD */
const el=id=>document.getElementById(id);
const $kmh=el('kmh'),$cur=el('curTime'),$best=el('bestTime'),$lap=el('lapNum'),
      $pos=el('posNum'),$airbox=el('airbox'),$airT=el('airT'),$toast=el('toast'),
      $bars=el('gearbar').children,$plate=el('plate');
function fmt(t){
  if(t===null||t===undefined)return '--:--.--';
  const m=Math.floor(t/60),s=t-m*60;
  return m+':'+(s<10?'0':'')+s.toFixed(2);
}
const ORD=['','1º','2º','3º','4º','5º','6º','7º'];
let toastT=0;
function flash(txt,color){
  $toast.textContent=txt;$toast.style.color=color||'#F4F0E6';
  $toast.classList.add('on');toastT=1.5;
}

// painéis compactos: um por jogador (usados na tela dividida)
function layoutHUD(){
  const box=el('phuds');
  box.innerHTML='';
  const split=humans.length>1;
  document.body.classList.toggle('split',split);
  humans.forEach(r=>{r.hud=null;});
  if(!split)return;                       // com um jogador só, o HUD grande dá conta
  humans.forEach((r,i)=>{
    const d=document.createElement('div');
    d.className='phud';
    d.style.top=(i===0)?'12px':'calc(50% + 12px)';
    d.innerHTML='<span class="tag" style="background:#'+r.color.toString(16).padStart(6,'0')+
      '">'+r.name+'</span><span class="big" data-k="pos">1º</span>'+
      '<span data-k="lap">V1/'+voltasDoModo()+'</span>'+
      '<span data-k="time">0:00.00</span>'+
      '<span class="big" data-k="spd">0</span><span style="opacity:.5">km/h</span>';
    box.appendChild(d);
    r.hud={pos:d.querySelector('[data-k=pos]'),lap:d.querySelector('[data-k=lap]'),
           time:d.querySelector('[data-k=time]'),spd:d.querySelector('[data-k=spd]')};
  });
}

function updateHUD(dt){
  const split=humans.length>1,voltas=voltasDoModo();
  humans.forEach(r=>{
    if(!r.hud)return;
    r.hud.pos.textContent=r.finished?(ORD[r.place]||r.place+'º'):(ORD[r.place]||'-');
    r.hud.lap.textContent='V'+clamp(Math.max(1,r.crossings),1,voltas)+'/'+voltas;
    r.hud.time.textContent=fmt(r.raceT);
    r.hud.spd.textContent=Math.round(Math.abs(r.speed)*3.6);
  });
  if(!split&&S){
    $kmh.textContent=Math.round(Math.abs(S.speed)*3.6);
    $cur.textContent=fmt(S.lapT);
    $best.textContent=fmt(S.best);
    $lap.textContent=Math.max(1,S.crossings)+'/'+voltas;
    $pos.textContent=(ORD[S.place]||'-')+' de '+riders.length;
    const g=clamp(Math.floor(Math.abs(S.speed)/GEARSPD),0,5);
    $plate.style.setProperty('--v',clamp(Math.abs(S.speed)/MAXSPD,0,1).toFixed(3));
    for(let i=0;i<6;i++)$bars[i].className=i<=g?'on':'';
    if(!S.grounded&&S.airTime>0.25){
      $airbox.classList.add('on');$airT.textContent=S.airTime.toFixed(1)+'s';
    } else $airbox.classList.remove('on');
  }
  modo.painel(dt);
  if(toastT>0){toastT-=dt;if(toastT<=0)$toast.classList.remove('on');}
}

function showResults(){
  running=false;
  const arr=positions();
  if(modo.fim)modo.fim(arr);
  const tela=modo.resultado(arr);
  pintarResultado(typeof tela==='string'?{tabela:tela}:tela);
}
// tela: o que resultado() de um modo devolve (ver modos/modos.js)
function pintarResultado(tela){
  el('resTitulo').textContent=tela.titulo||'Resultado';
  el('resSub').textContent=tela.sub||'Corrida encerrada.';
  el('resTable').innerHTML=tela.tabela;
  el('resTable').hidden=!tela.tabela;
  el('resExtra').innerHTML=tela.extra||'';
  el('resAgain').hidden=tela.seguir===null;
  el('resAgain').textContent=tela.seguir||'Correr de novo';
  el('resRecorde').hidden=!RACE.novoRecorde||!!tela.semRecorde;
  el('results').classList.toggle('largo',!!(tela.tabela&&tela.extra));
  el('results').classList.add('on');
}

// minimapa
const mapC=el('map'),mx=mapC.getContext('2d');
let mapBg=null,mapScale=1;
function buildMapPath(){
  mapScale=264/(WORLD*0.80);
  const path=new Path2D();
  for(let i=0;i<=SAMP;i+=4){
    const p=P[i%SAMP];
    const x=132+p.x*mapScale,y=132+p.z*mapScale;
    if(i===0)path.moveTo(x,y);else path.lineTo(x,y);
  }
  path.closePath();
  mapBg=document.createElement('canvas');mapBg.width=264;mapBg.height=264;
  const g=mapBg.getContext('2d');
  g.lineJoin='round';g.lineCap='round';
  g.strokeStyle='rgba(8,6,5,.85)';g.lineWidth=15;g.stroke(path);
  g.strokeStyle='rgba(244,240,230,.28)';g.lineWidth=12;g.stroke(path);
  g.strokeStyle='#A5642E';g.lineWidth=8;g.stroke(path);
  g.strokeStyle='rgba(255,214,150,.5)';g.lineWidth=1.5;g.setLineDash([5,6]);g.stroke(path);g.setLineDash([]);
  g.fillStyle='#F2D024';g.strokeStyle='#14100e';g.lineWidth=1.5;
  features.forEach(f=>{
    const p=P[f.i0];g.beginPath();g.arc(132+p.x*mapScale,132+p.z*mapScale,4.5,0,TAU);g.fill();g.stroke();
  });
  const p0=P[0],sx=132+p0.x*mapScale-6,sy=132+p0.z*mapScale-6;
  g.fillStyle='#F4F0E6';g.fillRect(sx,sy,12,12);
  g.fillStyle='#14100e';
  for(let a=0;a<3;a++)for(let b=0;b<3;b++)if((a+b)%2===0)g.fillRect(sx+a*4,sy+b*4,4,4);
}
function drawMap(){
  if(humans.length>1)return;
  const s=mapScale;
  mx.clearRect(0,0,264,264);
  if(mapBg)mx.drawImage(mapBg,0,0);
  if(modo.mapa)modo.mapa(mx,s);
  riders.forEach(r=>{
    if(r.fora)return;
    const bx=132+r.pos.x*s,by=132+r.pos.z*s;
    if(r.human){
      mx.save();mx.translate(bx,by);mx.rotate(-r.yaw+Math.PI);
      mx.fillStyle='#'+r.color.toString(16).padStart(6,'0');
      mx.beginPath();mx.moveTo(0,-10);mx.lineTo(7,8);mx.lineTo(0,4);mx.lineTo(-7,8);
      mx.closePath();mx.fill();mx.lineJoin='round';mx.strokeStyle='#F4F0E6';mx.lineWidth=1.5;mx.stroke();mx.restore();
    } else {
      mx.fillStyle='rgba(244,240,230,.75)';
      mx.beginPath();mx.arc(bx,by,3.6,0,TAU);mx.fill();mx.strokeStyle='rgba(8,6,5,.8)';mx.lineWidth=1;mx.stroke();
    }
  });
}

