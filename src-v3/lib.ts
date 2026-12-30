import * as THREE from "three";
export const V3 = (x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth=(t:number)=>{t=clamp(t);return t*t*(3-2*t);};
export const phase=(u:number,a:number,b:number)=>smooth((u-a)/(b-a));
export const mixV=(a:THREE.Vector3,b:THREE.Vector3,t:number)=>a.clone().lerp(b,smooth(t));
// deterministic pseudo random
export const rnd=(seed:number)=>{let s=seed*9301+49297;return()=>{s=(s*9301+49297)%233280;return s/233280;};};

export function canvasTex(w:number,h:number,draw:(c:CanvasRenderingContext2D,w:number,h:number)=>void,repX=1,repY=1){
  const cv=document.createElement("canvas");cv.width=w;cv.height=h;
  const c=cv.getContext("2d")!;draw(c,w,h);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repX,repY);t.anisotropy=4;return t;
}
const texCache=new Map<string,THREE.Texture>();
export const noiseTex=(base:string,speck:string,n=2600,rep=6)=>{
  const key=`n${base}${speck}${n}${rep}`;const hit=texCache.get(key);if(hit)return hit;
  const t=canvasTex(256,256,(c,w,h)=>{
  c.fillStyle=base;c.fillRect(0,0,w,h);const r=rnd(base.length*7+n);
  for(let i=0;i<n;i++){c.fillStyle=speck;c.globalAlpha=0.08+r()*0.25;const s=1+r()*3;c.fillRect(r()*w,r()*h,s,s);}
  c.globalAlpha=1;
},rep,rep);texCache.set(key,t);return t;};
export const bumpTex=(n=3200,rep=6)=>{
  const key=`b${n}${rep}`;const hit=texCache.get(key);if(hit)return hit;
  const t=canvasTex(256,256,(c,w,h)=>{
  c.fillStyle="#808080";c.fillRect(0,0,w,h);const r=rnd(n);
  for(let i=0;i<n;i++){const g=90+Math.floor(r()*90);c.fillStyle=`rgb(${g},${g},${g})`;const s=1+r()*4;c.fillRect(r()*w,r()*h,s,s);}
},rep,rep);texCache.set(key,t);return t;};
export const pavingTex=()=>canvasTex(256,256,(c,w,h)=>{
  c.fillStyle="#b8a88f";c.fillRect(0,0,w,h);const r=rnd(41);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){c.fillStyle=["#c2b096","#ab9a7d","#bfae94","#a89478"][(x+y)%4];
    c.fillRect(x*64+2,y*64+2,60,60);}
  for(let i=0;i<1800;i++){c.fillStyle="#8a7a5f";c.globalAlpha=.15;c.fillRect(r()*w,r()*h,2,2);}
},10,2);
export const woodTex=(base="#8a5a33")=>canvasTex(256,128,(c,w,h)=>{
  c.fillStyle=base;c.fillRect(0,0,w,h);const r=rnd(7);
  for(let i=0;i<46;i++){c.strokeStyle=i%2?"#6f4525":"#a06a3c";c.globalAlpha=.5;c.lineWidth=1+r()*2;
    c.beginPath();const y=r()*h;c.moveTo(0,y);c.bezierCurveTo(w*.3,y+4-r()*8,w*.7,y-4+r()*8,w,y);c.stroke();}
  c.globalAlpha=1;
},1,1);
export const batikTex=(base:string,accent:string)=>canvasTex(256,256,(c,w,h)=>{
  c.fillStyle=base;c.fillRect(0,0,w,h);c.strokeStyle=accent;c.fillStyle=accent;
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){const cx=x*64+32,cy=y*64+32;
    c.globalAlpha=.85;c.beginPath();c.arc(cx,cy,17,0,7);c.stroke();
    c.beginPath();c.arc(cx,cy,7,0,7);c.fill();
    c.beginPath();c.moveTo(cx,cy-26);c.lineTo(cx+9,cy-12);c.lineTo(cx-9,cy-12);c.closePath();c.fill();
    c.beginPath();c.moveTo(cx,cy+26);c.lineTo(cx+9,cy+12);c.lineTo(cx-9,cy+12);c.closePath();c.fill();}
  c.globalAlpha=1;
},2,2);
export const pageTex=(title="")=>canvasTex(256,320,(c,w,h)=>{
  c.fillStyle="#fff6df";c.fillRect(0,0,w,h);c.fillStyle="#3a3a3a";
  if(title){c.font="bold 30px sans-serif";c.textAlign="center";
    title.split(" ").forEach((word,i)=>c.fillText(word,w/2,58+i*36));}
  c.fillStyle="#8b8578";const r=rnd(9);
  for(let y=title?150:44;y<h-34;y+=17){const len=w-56-r()*46;c.fillRect(28,y,len,6);}
});
export const signTex=(text:string,bg:string,fg="#ffffff",sub="")=>canvasTex(1024,256,(c,w,h)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=fg;c.lineWidth=10;c.strokeRect(14,14,w-28,h-28);
  c.fillStyle=fg;c.textAlign="center";c.font=`bold ${sub?92:112}px sans-serif`;
  c.fillText(text,w/2,sub?118:h/2+40);
  if(sub){c.font="bold 58px sans-serif";c.fillText(sub,w/2,202);}
});
// Lambert untuk mayoritas permukaan (jauh lebih ringan di swiftshader daripada PBR);
// PBR hanya cat becak/krom/kaca/genangan.
export const mat=(color:number,_rough=0.85,extra:Partial<THREE.MeshLambertMaterialParameters>={})=>
  new THREE.MeshLambertMaterial({color,...extra});
export function box(w:number,h:number,d:number,m:THREE.Material,x=0,y=0,z=0){
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);
  o.castShadow=true;o.receiveShadow=true;return o;
}
export function cyl(rt:number,rb:number,h:number,m:THREE.Material,x=0,y=0,z=0,seg=14){
  const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),m);o.position.set(x,y,z);
  o.castShadow=true;o.receiveShadow=true;return o;
}
export function sph(r:number,m:THREE.Material,x=0,y=0,z=0,sx=1,sy=1,sz=1){
  const o=new THREE.Mesh(new THREE.SphereGeometry(r,20,16),m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);
  o.castShadow=true;o.receiveShadow=true;return o;
}
const UP=V3(0,1,0);
export function tubeBetween(a:THREE.Vector3,b:THREE.Vector3,r:number,m:THREE.Material,seg=10){
  const dir=b.clone().sub(a);const len=Math.max(0.001,dir.length());
  const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,seg),m);
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(UP,dir.normalize());
  o.castShadow=true;o.receiveShadow=true;return o;
}
// reusable limb: unit cylinder scaled per frame
export class Limb{
  mesh:THREE.Mesh;
  constructor(r:number,m:THREE.Material){this.mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r*0.88,1,10),m);
    this.mesh.castShadow=true;}
  set(a:THREE.Vector3,b:THREE.Vector3){
    const dir=b.clone().sub(a);const len=Math.max(0.001,dir.length());
    this.mesh.position.copy(a).add(b).multiplyScalar(0.5);
    this.mesh.scale.set(1,len,1);
    this.mesh.quaternion.setFromUnitVectors(UP,dir.normalize());
  }
}
export function blobShadow(r=0.4,opacity=0.26){
  const t=canvasTex(128,128,(c,w,h)=>{const g=c.createRadialGradient(64,64,4,64,64,62);
    g.addColorStop(0,"rgba(0,0,0,0.85)");g.addColorStop(1,"rgba(0,0,0,0)");c.fillStyle=g;c.fillRect(0,0,w,h);});
  const o=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),
    new THREE.MeshBasicMaterial({map:t,transparent:true,opacity,depthWrite:false}));
  o.rotation.x=-Math.PI/2;o.position.y=0.015;o.renderOrder=1;return o;
}
let envSingleton:THREE.CubeTexture|null=null;
export function envCube(){
  if(envSingleton)return envSingleton;
  const faces=["#bfe0f7","#8fc3ea","#ffffff","#7a6a55","#cfe8f8","#a8d2f0"].map(col=>{
    const cv=document.createElement("canvas");cv.width=cv.height=64;const c=cv.getContext("2d")!;
    const g=c.createLinearGradient(0,0,0,64);g.addColorStop(0,"#eaf6ff");g.addColorStop(0.55,col);g.addColorStop(1,"#6d5c48");
    c.fillStyle=g;c.fillRect(0,0,64,64);return cv;});
  const t=new THREE.CubeTexture(faces as any);t.needsUpdate=true;t.colorSpace=THREE.SRGBColorSpace;
  envSingleton=t;return t;
}
