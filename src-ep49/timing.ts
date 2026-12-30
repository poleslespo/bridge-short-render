// Ep.49 timing Autonoe satu take, 118.35 dtk
export const FPS = 30;
export const TOTAL = 3550;
export const BEAT_START: number[] = [0,133,277,392,521,641,750,854,981,1095,1202,1303,1394,1484,1589,1679,1781,1893,2007,2114,2217,2300,2421,2519,2624,2720,2828,2927,3025,3123,3232,3340,3451];
export const BEAT_FRAMES: number[] = BEAT_START.map((st,i)=>(i+1<BEAT_START.length?BEAT_START[i+1]:TOTAL)-st);
export const beatAt=(f:number):number=>{let b=1;for(let i=0;i<BEAT_START.length;i++)if(f>=BEAT_START[i])b=i+1;return b;};
export const beatLocal=(f:number)=>{const beat=beatAt(f);const lf=f-BEAT_START[beat-1];const dur=BEAT_FRAMES[beat-1];return{beat,lf,dur,u:Math.max(0,Math.min(1,lf/Math.max(1,dur-1)))};};
