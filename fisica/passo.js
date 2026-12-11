'use strict';

/* ------------------------------------------------------------------- passo */
// A física anda em passos fixos de 1/120 s, qualquer que seja o tempo do quadro.
// É isto que faz o guidão, a aceleração e os saltos serem iguais a 30 ou a 144 fps.
const PASSO=1/120;
let acc=0;
function passoDeFisica(dt,pilotos){
  acc+=dt;
  let guard=0;
  while(acc>PASSO&&guard<8){
    for(let i=0;i<pilotos.length;i++)if(!pilotos[i].remoto&&!pilotos[i].fora)physics(pilotos[i],PASSO);
    contatoEntreMotos(pilotos,PASSO);
    acc-=PASSO;guard++;
  }
  if(guard>=8)acc=0;
}
