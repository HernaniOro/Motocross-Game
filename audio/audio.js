'use strict';

/* ------------------------------------------------------------------- áudio */
let AC=null,eng=null,muted=false;
function initAudio(){
  if(AC)return;
  try{
    AC=new (window.AudioContext||window.webkitAudioContext)();
    const master=AC.createGain();master.gain.value=0.0;master.connect(AC.destination);
    const o1=AC.createOscillator();o1.type='sawtooth';
    const o2=AC.createOscillator();o2.type='square';o2.detune.value=-14;
    const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900;lp.Q.value=3.4;
    const g2=AC.createGain();g2.gain.value=0.35;
    o1.connect(lp);o2.connect(g2);g2.connect(lp);lp.connect(master);
    o1.start();o2.start();
    eng={o1:o1,o2:o2,lp:lp,master:master};
  }catch(e){AC=null;}
}
function engineSound(dt){
  if(!eng||muted||!S)return;
  const g=S.gated?0:Math.floor(clamp(S.speed,0,MAXSPD)/GEARSPD);
  const rpm=S.gated?S.revs:clamp((S.speed-g*GEARSPD)/GEARSPD,0,1);
  const f=72+rpm*205+g*11+(S.grounded?0:24);
  eng.o1.frequency.setTargetAtTime(f,AC.currentTime,0.04);
  eng.o2.frequency.setTargetAtTime(f*0.5,AC.currentTime,0.04);
  eng.lp.frequency.setTargetAtTime(520+rpm*1700+S.speed*22,AC.currentTime,0.06);
  const vol=(0.035+0.05*(S.throttle?1:0.35)+0.02*rpm)*(S.crashed?0.2:1);
  eng.master.gain.setTargetAtTime(running?vol:0,AC.currentTime,0.08);
}
function thud(v){
  if(!AC||muted)return;
  const n=AC.createBufferSource();
  const buf=AC.createBuffer(1,2048,AC.sampleRate);
  const d=buf.getChannelData(0);
  for(let i=0;i<2048;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/2048,3);
  n.buffer=buf;
  const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=380;
  const g=AC.createGain();g.gain.value=clamp(v/16,0,1)*0.5;
  n.connect(f);f.connect(g);g.connect(AC.destination);n.start();
}

