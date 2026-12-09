'use strict';

/* -------------------------------------------------------------------- loop */
let last=performance.now(),acc=0,ctxLost=false,errStreak=0,lastErr='';
let fpsT=0,fpsN=0,fps=0,diagOn=false,lowFpsT=0;

// se algum valor virar NaN/Infinity a câmera some e a tela fica preta: recupera na hora
function sanityCheck(force){
  let fixed=false;
  riders.forEach(rd=>{
    const bad=!isFinite(rd.pos.x)||!isFinite(rd.pos.y)||!isFinite(rd.pos.z)||
              !isFinite(rd.speed)||!isFinite(rd.yaw)||!isFinite(rd.pitch)||
              !isFinite(rd.cam.pos.x)||!isFinite(rd.cam.pos.y);
    if(!bad&&!force)return;
    rd.speed=0;rd.vy=0;rd.pitch=0;rd.roll=0;rd.squash=0;rd.shake=0;
    respawn(rd);rd.cam.ready=false;
    fixed=true;
  });
  if(fixed)acc=0;
  return fixed;
}

function updateDiag(){
  if(!diagOn)return;
  const info=renderer.info.render;
  let ctx='ok';
  try{const g=renderer.getContext();if(!g||g.isContextLost())ctx='PERDIDO';}catch(e){ctx='?';}
  el('diag').textContent=
    'fps '+fps+'  |  '+(quality===2?'sem sombra':'sombra '+sun.shadow.mapSize.x)+'\n'+
    'draws '+info.calls+'  tris '+(info.triangles/1000).toFixed(0)+'k\n'+
    'contexto '+ctx+'  dpr '+renderer.getPixelRatio().toFixed(2)+'\n'+
    'pilotos '+riders.length+(S?('  vel '+(S.speed*3.6).toFixed(0)+' km/h'):'')+'\n'+
    (lastErr?('ultimo erro: '+lastErr):'sem erros');
}

function frame(now){
  requestAnimationFrame(frame);
  if(ctxLost)return;
  let dt=(now-last)/1000;last=now;
  if(!(dt>0))dt=1/60;
  if(dt>0.1)dt=0.1;
  fpsN++;fpsT+=dt;
  if(fpsT>=0.5){
    fps=Math.round(fpsN/fpsT);fpsN=0;fpsT=0;updateDiag();
    // engasgo sustentado: baixa a qualidade sozinho antes de travar
    if(running&&fps>0&&fps<38&&quality<2){
      lowFpsT+=0.5;
      if(lowFpsT>=2.5){lowFpsT=0;setQuality(quality+1);flash('QUALIDADE REDUZIDA','#F2D024');}
    } else lowFpsT=0;
  }
  try{
    if(running){
      sanityCheck(false);
      updateRace(dt);
      readInput();
      for(let i=0;i<riders.length;i++){
        const r=riders[i];
        if(r.human||r.remoto||RACE.state==='countdown')continue;
        if(RACE.since<r.reaction)continue;      // tempo de reação da CPU
        aiControl(r,dt);
      }
      acc+=dt;
      let guard=0;
      while(acc>1/120&&guard<8){
        for(let i=0;i<riders.length;i++)if(!riders[i].remoto)physics(riders[i],1/120);
        acc-=1/120;guard++;
      }
      for(let i=0;i<riders.length;i++)if(riders[i].remoto)interpolaRemoto(riders[i],dt);
      netTick(dt);
      if(guard>=8)acc=0;
      for(let i=0;i<riders.length;i++)updateVisual(riders[i],dt);
      updateDust(dt);updateRoost(dt);
      sunTrack();
      for(let i=0;i<humans.length;i++)updateCamera(humans[i],cams[i],dt);
      updateHUD(dt);
      drawMap();
      engineSound(dt);
    }
    renderScene();
    errStreak=0;
  }catch(err){
    errStreak++;
    lastErr=(err&&err.message)?err.message:String(err);
    console.error('[DIRT LINE]',err);
    if(errStreak===1){sanityCheck(true);}
    else if(errStreak>=4){
      running=false;
      showFault('O loop do jogo travou. Seu progresso desta volta se perde, mas dá pra continuar.',lastErr);
    }
  }
}

