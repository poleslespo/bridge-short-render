// Ep.47 Udang Cisayong — ROMBAK TOTAL v2 (30 Des 2026).
// v1 ditolak Rangga: "jaringnya ngambang kayak dipegang setan, jelek semua".
// Akar cacat v1: prop ditaruh koordinat kira-kira + target tangan melebihi
// jangkauan IK -> tangan ter-clamp jauh dari prop.
// v2 dari nol, sistem GRIP: posisi prop ditentukan dulu (air/meja/tanah/
// diangkat), tangan di-IK PERSIS ke titik genggam prop (world->lokal tokoh).
// Jaring digenggam DUA tangan di gagang, lingkaran masuk air (riak+tetes),
// udang muncul di jaring hanya setelah diangkat dari air.
// Kamera SELALU aktif tiap beat: arc 14-26deg + dolly 0,35-0,65 + tinggi
// berubah, smoothstep, look ikut bergerak. Nol diam/shake/filler.
// Pendukung mulut tertutup nol bounce/gasp; hero lip-sync envelope RMS.
// Framing sedang 45-60%, CU maks ~63%, wide 3 beat, nol hero kepotong.
import * as THREE from "three";
import { Person, Pose, lerp, seg, pulse, mat, mesh, V3, canvasTex, clothTex, matTex, limbBetween, tube, clamp01, noiseBump, bumpTex, skyEnvTex } from "./people";
import { house, tree, bush, certificate, bag, motor, moneyStack } from "./world";
import { beatLocal } from "./timing";
import { LIP_OPEN, LIP_W } from "./lipsync";
const ZX=[0,30,60,90,120];
const hash2=(x:number,y:number)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
function displace(geo:THREE.BufferGeometry,amp:number,freq=3,so=0){
 const pa=geo.attributes.position as THREE.BufferAttribute,v=new THREE.Vector3();
 for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i);
  const n=hash2(Math.round(v.x*freq*10)/10+so,Math.round((v.y+v.z)*freq*10)/10-so)+0.5*hash2(Math.round(v.z*freq*23)/10-so,Math.round(v.x*freq*23)/10+so);
  const d=(n/1.5-0.5)*2*amp,len=v.length()||1;pa.setXYZ(i,v.x+v.x/len*d,v.y+v.y/len*d,v.z+v.z/len*d);}
 geo.computeVertexNormals();return geo;}
function rock(r:number,x:number,y:number,z:number,sy=0.68,wet=false,so=0){
 const m=mesh(displace(new THREE.IcosahedronGeometry(r,1),r*0.2,2.2/r,so),
  mat(wet?"#6f6a62":"#8a8178",wet?0.3:0.92,{flatShading:true,bumpMap:noiseBump("batu",3,3,1100,3200),bumpScale:0.35,...(wet?{envMap:skyEnvTex(),envMapIntensity:0.7}:{})}),x,y,z);
 m.scale.y=sy;m.rotation.y=so*1.7;return m;}
const pebbleTex=()=>canvasTex("dasar-kolam",256,256,(c,w,h)=>{c.fillStyle="#5d6a5e";c.fillRect(0,0,w,h);
 const cols=["#8a8178","#6f675e","#9c938a","#7d7469","#a89a86","#5f7263"];
 for(let i=0;i<420;i++){c.fillStyle=cols[i%6];c.beginPath();c.ellipse(hash2(i,3)*w,hash2(i,7)*h,5+hash2(i,11)*13,4+hash2(i,13)*8,hash2(i,17)*3,0,7);c.fill();}},7,2);
const causticTex=()=>canvasTex("caustics",256,256,(c,w,h)=>{c.clearRect(0,0,w,h);c.strokeStyle="rgba(210,240,255,0.85)";c.lineWidth=2;
 for(let i=0;i<46;i++){c.beginPath();const cx=hash2(i,21)*w,cy=hash2(i,23)*h,r=9+hash2(i,29)*26;
  for(let a=0;a<=6;a++){const t=a/6*Math.PI*2,rr=r*(0.72+hash2(i*7+a,31)*0.55),px=cx+Math.cos(t)*rr,py=cy+Math.sin(t)*rr*0.62;
   a===0?c.moveTo(px,py):c.lineTo(px,py);}c.closePath();c.stroke();}},6,2);
const foamTex=()=>canvasTex("buih",128,128,(c,w,h)=>{c.clearRect(0,0,w,h);
 for(let i=0;i<70;i++){const x=14+hash2(i,41)*(w-28),y=20+hash2(i,43)*(h-40),r=3+hash2(i,47)*11;
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,"rgba(255,255,255,0.85)");g.addColorStop(1,"rgba(255,255,255,0)");
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill();}});
const aoTex=()=>canvasTex("ao-kontak",128,128,(c,w,h)=>{const g=c.createRadialGradient(64,64,4,64,64,62);
 g.addColorStop(0,"rgba(20,26,16,0.55)");g.addColorStop(0.65,"rgba(20,26,16,0.28)");g.addColorStop(1,"rgba(20,26,16,0)");
 c.fillStyle=g;c.fillRect(0,0,w,h);});
const mistTex=()=>canvasTex("kabut",64,128,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);
 g.addColorStop(0,"rgba(238,246,250,0)");g.addColorStop(0.45,"rgba(238,246,250,0.85)");g.addColorStop(0.8,"rgba(238,246,250,0.45)");g.addColorStop(1,"rgba(238,246,250,0)");
 c.fillStyle=g;c.fillRect(0,0,w,h);});
const woodBump=()=>bumpTex("serat-kayu",256,256,(c,w,h)=>{c.fillStyle="#808080";c.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=3){const g=85+Math.floor(75*Math.abs(Math.sin(y*0.5+Math.sin(y*0.07)*3)));c.fillStyle=`rgb(${g},${g},${g})`;c.fillRect(0,y,w,2);}},2,1);
const blob=(r:number,color:string,x:number,y:number,z:number,sy=0.85)=>{const b=mesh(new THREE.SphereGeometry(r,14,10),mat(color,0.95),x,y,z);b.scale.y=sy;return b;};

// ---- PROP dengan titik genggam ----
// Udang galah: origin tanah bawah badan, kepala +x, kaki di y=0, capit biru panjang.
function shrimpProp(sc=1,tint="#6a9a5e"){
 const g=new THREE.Group();
 const shell=mat(tint,0.32,{envMap:skyEnvTex(),envMapIntensity:0.55,bumpMap:noiseBump("cangkang",4,2,900,2400),bumpScale:0.14});
 const shell2=mat("#4e7d46",0.36,{envMap:skyEnvTex(),envMapIntensity:0.45});
 const clawM=mat("#2e6b9e",0.28,{envMap:skyEnvTex(),envMapIntensity:0.75});
 for(let i=0;i<6;i++){const t=i/5,s=mesh(new THREE.SphereGeometry(0.095-t*0.034,16,12),i%2?shell2:shell,0.26-i*0.10,0.15+Math.sin(t*Math.PI)*0.045-t*0.045,0);
  s.scale.set(1.05,0.92,0.82);s.rotation.z=0.15-t*0.32;g.add(s);}
 const head=mesh(new THREE.SphereGeometry(0.105,16,12),shell,0.36,0.17,0);head.scale.set(1.25,0.95,0.85);g.add(head);
 const ros=mesh(new THREE.ConeGeometry(0.024,0.22,8),shell2,0.53,0.21,0,false);ros.rotation.z=-Math.PI/2+0.18;g.add(ros);
 for(const sz of[-1,1]){
  const stalk=tube(0.011,shell2);limbBetween(stalk,V3(0.42,0.22,sz*0.045),V3(0.50,0.30,sz*0.085));g.add(stalk);
  g.add(mesh(new THREE.SphereGeometry(0.024,10,8),mat("#1c1c22",0.18,{envMap:skyEnvTex(),envMapIntensity:1.2}),0.51,0.31,sz*0.09,false));
  let prev=V3(0.46,0.20,sz*0.035);
  for(let i=1;i<=5;i++){const p=V3(0.46-i*0.18,0.20+Math.sin(i*0.7)*0.06+i*0.016,sz*(0.035+i*0.05));
   const a=tube(0.0065-i*0.0007,mat("#c9b088",0.6));limbBetween(a,prev,p);g.add(a);prev=p;}
  const a1=tube(0.024,clawM);limbBetween(a1,V3(0.34,0.11,sz*0.08),V3(0.66,0.065,sz*0.18));g.add(a1);
  const a2=tube(0.019,clawM);limbBetween(a2,V3(0.66,0.065,sz*0.18),V3(0.94,0.085,sz*0.24));g.add(a2);
  const palm=mesh(new THREE.SphereGeometry(0.05,12,10),clawM,1.0,0.09,sz*0.25,false);palm.scale.set(1.7,0.75,0.7);palm.rotation.y=-sz*0.25;g.add(palm);
  for(const fo of[-0.026,0.026]){const f=mesh(new THREE.ConeGeometry(0.015,0.16,8),clawM,1.15,0.09,sz*0.25+fo,false);
   f.rotation.z=-Math.PI/2;f.rotation.y=fo*4;g.add(f);}
  for(let i=0;i<4;i++){const leg=tube(0.009,shell2);limbBetween(leg,V3(0.27-i*0.10,0.09,sz*0.065),V3(0.31-i*0.12,0,sz*0.16));g.add(leg);}}
 for(let i=-2;i<=2;i++){const fan=mesh(new THREE.SphereGeometry(0.078,12,8),shell2,-0.31,0.09,i*0.05,false);
  fan.scale.set(1.25,0.28,0.55);fan.rotation.y=i*0.3;g.add(fan);}
 g.scale.setScalar(sc);return g;}
function fishProp(sc=1,color="#c8a24a"){
 const g=new THREE.Group(),m=mat(color,0.28,{metalness:0.35,envMap:skyEnvTex(),envMapIntensity:0.8,bumpMap:noiseBump("sisik",6,3,1200,2600),bumpScale:0.12});
 const body=mesh(new THREE.SphereGeometry(0.16,18,12),m,0,0.16,0);body.scale.set(1.65,0.85,0.42);g.add(body);
 const tail=mesh(new THREE.ConeGeometry(0.13,0.24,10),m,-0.33,0.16,0,false);tail.scale.z=0.25;tail.rotation.z=Math.PI/2;g.add(tail);
 const fin=mesh(new THREE.ConeGeometry(0.09,0.16,8),m,-0.02,0.32,0,false);fin.scale.z=0.22;g.add(fin);
 for(const sz of[-1,1])g.add(mesh(new THREE.SphereGeometry(0.022,10,8),mat("#1c1c22",0.2),0.19,0.20,sz*0.058,false));
 g.scale.setScalar(sc);return g;}
// JARING: origin grip belakang, gagang +Y, grip depan y=0.30 (lilitan merah
// penanda genggaman), lingkaran y=1.05 r=0.32, kantong menjulur -Z.
const NET_HOOP=1.05,NET_GRIP2=0.30;
function netProp(){
 const g=new THREE.Group(),wood=mat("#7a5a34",0.88,{bumpMap:woodBump(),bumpScale:0.18});
 g.add(mesh(new THREE.CylinderGeometry(0.023,0.027,0.94,10),wood,0,0.47,0));
 for(const gy of[0.01,NET_GRIP2])g.add(mesh(new THREE.CylinderGeometry(0.033,0.033,0.12,10),mat("#a62b2b",0.9),0,gy,0,false));
 g.add(mesh(new THREE.TorusGeometry(0.32,0.024,10,32),wood,0,NET_HOOP,0));
 for(const sx of[-1,1]){const s=tube(0.014,wood);limbBetween(s,V3(0,0.90,0),V3(sx*0.27,NET_HOOP-0.17,0));g.add(s);}
 const netM=new THREE.MeshStandardMaterial({map:canvasTex("jaring2",128,128,(c,w,h)=>{c.clearRect(0,0,w,h);
   c.strokeStyle="rgba(245,245,235,0.95)";c.lineWidth=2.5;
   for(let i=-8;i<16;i++){c.beginPath();c.moveTo(i*16,0);c.lineTo(i*16+h,h);c.stroke();
    c.beginPath();c.moveTo(i*16+h,0);c.lineTo(i*16,h);c.stroke();}},3,3),
  transparent:true,opacity:0.82,side:THREE.DoubleSide,roughness:0.7,depthWrite:false});
 const bagM=mesh(new THREE.ConeGeometry(0.315,0.46,24,4,true),netM,0,NET_HOOP,-0.23,false);
 bagM.rotation.x=-Math.PI/2;g.add(bagM);return g;}
// Ember: origin puncak pegangan, badan menggantung di bawah. Tanah y=0.53.
function bucketProp(color="#2e6da4"){
 const g=new THREE.Group(),m=mat(color,0.42,{envMap:skyEnvTex(),envMapIntensity:0.5,bumpMap:noiseBump("ember",4,2,600,2000),bumpScale:0.08});
 g.add(mesh(new THREE.CylinderGeometry(0.20,0.155,0.34,18,1,true),mat(color,0.42,{side:THREE.DoubleSide}),0,-0.36,0));
 g.add(mesh(new THREE.CylinderGeometry(0.155,0.155,0.03,18),m,0,-0.515,0,false));
 const rim=mesh(new THREE.TorusGeometry(0.20,0.018,8,24),m,0,-0.19,0,false);rim.rotation.x=Math.PI/2;g.add(rim);
 const water=mesh(new THREE.CircleGeometry(0.185,20),mat("#3a8ab8",0.12,{transparent:true,opacity:0.85,envMap:skyEnvTex(),envMapIntensity:0.9}),0,-0.23,0,false);
 water.rotation.x=-Math.PI/2;g.add(water);
 g.add(mesh(new THREE.TorusGeometry(0.19,0.013,6,20,Math.PI),mat("#5a6169",0.4,{metalness:0.6}),0,-0.19,0,false));
 return g;}
function crateProp(){
 const g=new THREE.Group(),m=mat("#2e7d6b",0.6,{bumpMap:noiseBump("krat",5,3,700,2200),bumpScale:0.12});
 g.add(mesh(new THREE.BoxGeometry(0.78,0.05,0.52),m,0,0.025,0));
 for(const sz of[-1,1])for(let i=0;i<3;i++)g.add(mesh(new THREE.BoxGeometry(0.78,0.07,0.035),m,0,0.11+i*0.13,sz*0.245,false));
 for(const sx of[-1,1])for(let i=0;i<3;i++)g.add(mesh(new THREE.BoxGeometry(0.035,0.07,0.52),m,sx*0.375,0.11+i*0.13,0,false));
 for(let i=0;i<5;i++){const s=shrimpProp(0.40,i%2?"#8aa87a":"#7a9a6a");
  s.position.set(-0.24+(i%3)*0.24,0.33,-0.12+Math.floor(i/3)*0.24);s.rotation.y=i*1.25;g.add(s);}
 return g;}
function scaleProp(){
 const g=new THREE.Group(),steel=mat("#aeb6bf",0.28,{metalness:0.8,envMap:skyEnvTex(),envMapIntensity:0.9});
 g.add(mesh(new THREE.BoxGeometry(0.42,0.09,0.34),mat("#b84a3a",0.55),0,0.045,0));
 g.add(mesh(new THREE.CylinderGeometry(0.028,0.028,0.52,10),steel,0,0.34,0,false));
 const dial=mesh(new THREE.CylinderGeometry(0.16,0.16,0.05,24),mat("#f6f2e8",0.5),0,0.52,0.02,false);dial.rotation.x=Math.PI/2;g.add(dial);
 const needle=mesh(new THREE.BoxGeometry(0.016,0.13,0.012),mat("#d63a2e",0.5),0.03,0.55,0.055,false);needle.rotation.z=-0.7;g.add(needle);
 g.add(mesh(new THREE.CylinderGeometry(0.30,0.20,0.07,22,1,true),mat("#c8ccd2",0.3,{metalness:0.75,side:THREE.DoubleSide}),0,0.78,0,false));
 return g;}
function plateShrimp(){
 const g=new THREE.Group();
 g.add(mesh(new THREE.CylinderGeometry(0.34,0.22,0.05,24),mat("#f6f2e8",0.35,{envMap:skyEnvTex(),envMapIntensity:0.6}),0,0.025,0,false));
 for(let i=0;i<4;i++){const s=shrimpProp(0.38,"#e87a4a");
  s.position.set(-0.10+(i%2)*0.20,0.05,-0.10+Math.floor(i/2)*0.20);s.rotation.y=i*1.5;g.add(s);}
 g.add(blob(0.09,"#4c9440",0.16,0.07,0.14,0.5));return g;}
function bookProp(){
 const g=new THREE.Group();
 g.add(mesh(new THREE.BoxGeometry(0.38,0.05,0.50),mat("#31517d",0.8),0,0.025,0,false));
 g.add(mesh(new THREE.BoxGeometry(0.35,0.04,0.47),mat("#f6f2e8",0.9),0.01,0.045,0,false));
 for(let i=0;i<5;i++)g.add(mesh(new THREE.BoxGeometry(0.26,0.006,0.03),mat("#9a8f7a",0.9),0.01,0.068,-0.16+i*0.08,false));
 return g;}
// Kantong benih: origin simpul, badan menggantung di bawah (dasar y=-0.62).
function seedBag(){
 const g=new THREE.Group(),bagM=mat("#bfe0ea",0.18,{transparent:true,opacity:0.5,envMap:skyEnvTex(),envMapIntensity:0.9,side:THREE.DoubleSide});
 const b=mesh(new THREE.SphereGeometry(0.24,18,14),bagM,0,-0.34,0,false);b.scale.set(1,1.15,0.8);g.add(b);
 const water=mesh(new THREE.SphereGeometry(0.215,16,12),mat("#3a8ab8",0.15,{transparent:true,opacity:0.62}),0,-0.38,0,false);
 water.scale.set(1,1.05,0.75);g.add(water);
 for(let i=0;i<9;i++){const s=shrimpProp(0.15,"#9ab88a");
  s.position.set(Math.cos(i*2.4)*0.11,-0.50+(i%3)*0.11,Math.sin(i*2.4)*0.07);s.rotation.y=i*1.7;g.add(s);}
 g.add(mesh(new THREE.ConeGeometry(0.07,0.16,10),bagM,0,-0.02,0,false));
 const tie=mesh(new THREE.TorusGeometry(0.045,0.016,6,14),mat("#d63a2e",0.8),0,-0.09,0,false);tie.rotation.x=Math.PI/2;g.add(tie);
 return g;}
function sackProp(color="#e8e0cc"){
 const g=new THREE.Group();
 const body=mesh(new THREE.CylinderGeometry(0.21,0.26,0.52,16,3,true),mat(color,1,{side:THREE.DoubleSide,bumpMap:noiseBump("karung",5,3,500,4200),bumpScale:0.16}),0,0.26,0);
 body.scale.z=0.82;g.add(body);
 const bottom=mesh(new THREE.CylinderGeometry(0.26,0.24,0.05,16),mat(color,0.95),0,0.025,0);bottom.scale.z=0.82;g.add(bottom);
 const rim=mesh(new THREE.TorusGeometry(0.21,0.028,8,20),mat("#c9b088",0.9),0,0.52,0,false);rim.rotation.x=Math.PI/2;rim.scale.set(1,0.82,1);g.add(rim);
 const cols=["#3a9ad9","#e86a2a","#f0c94a","#d63a2e","#7ac74f"];
 for(let i=0;i<6;i++)g.add(blob(0.075,cols[i%5],Math.cos(i*2.2)*0.11,0.50+(i%3)*0.03,Math.sin(i*2.2)*0.08,0.8));
 return g;}
function tableProp(w=1.5,h=0.74){
 const g=new THREE.Group(),wood=mat("#966f42",0.82,{bumpMap:woodBump(),bumpScale:0.2});
 g.add(mesh(new THREE.BoxGeometry(w,0.06,0.68),wood,0,h-0.03,0,true,true));
 for(const sx of[-1,1])for(const sz of[-0.27,0.27])
  g.add(mesh(new THREE.BoxGeometry(0.07,h-0.06,0.07),mat("#6b4a2e",0.9),sx*(w/2-0.08),(h-0.06)/2,sz));
 return g;}
function trophyProp(){
 const g=new THREE.Group(),gold=mat("#e8c95a",0.24,{metalness:0.85,envMap:skyEnvTex(),envMapIntensity:1.2});
 g.add(mesh(new THREE.CylinderGeometry(0.16,0.09,0.26,16,1,true),mat("#e8c95a",0.3,{metalness:0.75,side:THREE.DoubleSide}),0,0.42,0,false));
 g.add(mesh(new THREE.CylinderGeometry(0.035,0.035,0.16,10),gold,0,0.22,0,false));
 g.add(mesh(new THREE.BoxGeometry(0.24,0.07,0.24),mat("#5d4630",0.8),0,0.035,0,false));
 for(const sx of[-1,1]){const h=mesh(new THREE.TorusGeometry(0.09,0.018,6,16,Math.PI),gold,sx*0.16,0.44,0,false);
  h.rotation.z=sx*Math.PI/2;g.add(h);}
 return g;}
function aeratorProp(){
 const g=new THREE.Group(),m=mat("#e8b13c",0.5,{bumpMap:noiseBump("kincir",4,2,600,2000),bumpScale:0.1});
 g.add(mesh(new THREE.BoxGeometry(0.95,0.10,0.42),mat("#5a6169",0.45,{metalness:0.5}),0,0.16,0,false));
 for(const sx of[-0.34,0.34]){const fl=mesh(new THREE.CylinderGeometry(0.11,0.11,0.62,12),mat("#31517d",0.55),sx,0.10,0,false);
  fl.rotation.x=Math.PI/2;g.add(fl);}
 const wheel=new THREE.Group();wheel.position.set(0,0.30,0);
 for(let i=0;i<6;i++){const holder=new THREE.Group();holder.rotation.x=i*Math.PI/3;
  const paddle=mesh(new THREE.BoxGeometry(0.70,0.16,0.03),m,0,0.20,0,false);holder.add(paddle);wheel.add(holder);}
 g.add(wheel);(g as any).wheel=wheel;return g;}

export class Scene3d{
 root=new THREE.Group();
 hero:Person;ibu:Person;bapak:Person;teman:Person;teman2:Person;youth:Person;youth2:Person;official:Person;
 all:Person[];zones:THREE.Group[]=[];
 shrimps=[shrimpProp(0.62,"#5d8a52"),shrimpProp(0.55,"#6a9a5e"),shrimpProp(0.75,"#5d8a52"),shrimpProp(0.5,"#7aa86e"),shrimpProp(0.58,"#5d8a52"),shrimpProp(1.0,"#4e7d46")];
 fishes=[fishProp(1),fishProp(0.85,"#7ab8c8"),fishProp(0.75,"#e8b13c")];
 buckets=[bucketProp("#2e6da4"),bucketProp("#d63a2e"),bucketProp("#2e7d6b"),bucketProp("#e8b13c")];
 crates=[crateProp(),crateProp(),crateProp()];
 net=netProp();scaleP=scaleProp();plate=plateShrimp();plate2=plateShrimp();
 seed=seedBag();seed2=seedBag();book=bookProp();cert=certificate();trophy=trophyProp();
 table=tableProp(1.5,0.74);tableLow=tableProp(1.6,0.42);money=moneyStack(6);money2=moneyStack(3);
 bagP=bag("#31517d");motorP=motor("#c0392b");aerators=[aeratorProp(),aeratorProp()];sack=sackProp();
 drops:THREE.Mesh[]=[];bubbles:THREE.Mesh[]=[];ripples:THREE.Mesh[]=[];
 waterSurfs:{m:THREE.Mesh;amp:number;ph:number}[]=[];
 causticMats:THREE.MeshBasicMaterial[]=[];foamItems:{m:THREE.Mesh;bx:number;sp:number;ph:number}[]=[];
 pondShrimps:{g:THREE.Group;bx:number;bz:number;ph:number}[]=[];
 sun!:THREE.DirectionalLight;props:THREE.Object3D[]=[];
 constructor(){
  const sun=new THREE.DirectionalLight(0xfff2d8,2.6);
  sun.position.set(7,11,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:2,far:34});
  sun.shadow.bias=-0.0003;sun.shadow.normalBias=0.025;sun.shadow.radius=6;this.sun=sun;
  this.root.add(new THREE.HemisphereLight(0xbfe0f5,0x6a7a4e,0.9),sun,sun.target);
  const sky=new THREE.Mesh(new THREE.SphereGeometry(120,24,14),new THREE.ShaderMaterial({
   side:THREE.BackSide,depthWrite:false,fog:false,
   uniforms:{top:{value:new THREE.Color(0x4a90d9)},mid:{value:new THREE.Color(0x9ec9ec)},bot:{value:new THREE.Color(0xe6f2f8)}},
   vertexShader:"varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
   fragmentShader:"uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.75,h)):mix(bot,mid,smoothstep(-0.05,0.25,h)); gl_FragColor=vec4(c,1.0); }"}));
  sky.position.x=60;this.root.add(sky);
  this.buildZones();
  this.hero=new Person({hair:"rambut",shirt:"#1f8a4c",accent:"#f6f2e8",cloth:"stripes",pants:"#3c4a63",glasses:true});
  this.ibu=new Person({hair:"kerudung",hairColor:"#7d4a9e",shirt:"#b84a6e",accent:"#ffffff",cloth:"dots",pants:"#5a3a5e",scale:0.94});
  this.bapak=new Person({hair:"peci",shirt:"#7a5a34",accent:"#e8c98a",cloth:"batik",pants:"#4a4238",scale:0.96,belly:1.06});
  this.teman=new Person({hair:"rambut",shirt:"#31517d",accent:"#f0c94a",cloth:"stripes",pants:"#3c3a34",scale:0.98});
  this.teman2=new Person({hair:"kuncir",shirt:"#e87ab0",accent:"#ffffff",cloth:"dots",pants:"#31435c",scale:0.95});
  this.youth=new Person({hair:"rambut",shirt:"#e8b13c",accent:"#31517d",cloth:"plaid",pants:"#4a4238",scale:0.97});
  this.youth2=new Person({hair:"kerudung",hairColor:"#2e7d6b",shirt:"#f0c94a",accent:"#ffffff",cloth:"dots",pants:"#5a3a5e",scale:0.93});
  this.official=new Person({hair:"peci",shirt:"#31517d",accent:"#f6f2e8",cloth:"stripes",pants:"#2b2e33",scale:0.99,glasses:true});
  this.all=[this.hero,this.ibu,this.bapak,this.teman,this.teman2,this.youth,this.youth2,this.official];
  for(const p of this.all)this.root.add(p.group);
  for(let i=0;i<14;i++){const d=mesh(new THREE.SphereGeometry(0.022,8,6),mat("#7ac4e8",0.25,{transparent:true,opacity:0.88}),0,0,0,false);
   d.scale.y=1.7;this.drops.push(d);}
  for(let i=0;i<16;i++)this.bubbles.push(mesh(new THREE.SphereGeometry(0.02+(i%3)*0.012,10,8),
   mat("#dff4ff",0.1,{transparent:true,opacity:0.55,envMap:skyEnvTex(),envMapIntensity:1.1}),0,0,0,false));
  for(let i=0;i<6;i++){const r=mesh(new THREE.TorusGeometry(0.30,0.012,6,36),
   mat("#dff4ff",0.3,{transparent:true,opacity:0.7,emissive:0x9fd4f0,emissiveIntensity:0.35}),0,0,0,false);
   r.rotation.x=Math.PI/2;this.ripples.push(r);}
  this.props=[...this.shrimps,...this.fishes,...this.buckets,...this.crates,...this.drops,...this.bubbles,...this.ripples,
   this.net,this.scaleP,this.plate,this.plate2,this.seed,this.seed2,this.book,this.cert,this.trophy,
   this.table,this.tableLow,this.money,this.money2,this.bagP,this.motorP.group,...this.aerators,this.sack];
  for(const p of this.props)this.root.add(p);
 }
 private ground(zg:THREE.Group,color:string,accents:string[]){
  const geo=new THREE.PlaneGeometry(30,34,60,60);geo.rotateX(-Math.PI/2);
  const pa=geo.attributes.position as THREE.BufferAttribute;
  for(let i=0;i<pa.count;i++){const x=pa.getX(i),wz=pa.getZ(i)-4;
   const edge=Math.max(clamp01((Math.abs(x)-6.5)/5),clamp01((wz-3.4)/4),clamp01((-wz-9.5)/5));
   pa.setY(i,edge*(Math.sin(x*0.55+wz*0.4)*0.10+Math.sin(x*1.3-wz*0.9)*0.05));}
  geo.computeVertexNormals();
  zg.add(mesh(geo,matTex(canvasTex(`tanah47-${color}`,256,256,(c,w,h)=>{c.fillStyle=color;c.fillRect(0,0,w,h);
   for(let i=0;i<900;i++){c.fillStyle=accents[i%accents.length];c.fillRect((i*37)%w,(i*61)%h,4+(i%5),2+(i%3));}
   for(let i=0;i<18;i++){c.fillStyle="rgba(150,118,74,0.30)";c.beginPath();c.ellipse((i*53)%w,(i*71)%h,20+(i%4)*10,8+(i%3)*5,i,0,7);c.fill();}
  },10,10),0.96,{bumpMap:noiseBump("tanah",10,10,800,3000),bumpScale:0.18}),0,0,-4,false,true));
 }
 private waterSurf(w:number,d:number,amp:number,ph=0,color="#2e7fb4",op=0.78){
  const geo=new THREE.PlaneGeometry(w,d,56,24);geo.rotateX(-Math.PI/2);
  const m=mat(color,0.14,{transparent:true,opacity:op,envMap:skyEnvTex(),envMapIntensity:0.75,
   bumpMap:noiseBump("riak-air",8,3,500,2200),bumpScale:0.10,depthWrite:false});
  const o=mesh(geo,m,0,0,0,false,true);o.renderOrder=3;this.waterSurfs.push({m:o,amp,ph});return o;
 }
 private caustics(w:number,d:number){
  const m=new THREE.MeshBasicMaterial({map:causticTex(),transparent:true,opacity:0.30,blending:THREE.AdditiveBlending,depthWrite:false});
  this.causticMats.push(m);const geo=new THREE.PlaneGeometry(w,d);geo.rotateX(-Math.PI/2);
  const o=new THREE.Mesh(geo,m);o.renderOrder=2;return o;
 }
 private aoDisc(x:number,z:number,r:number,op=0.8){
  const geo=new THREE.PlaneGeometry(r*2,r*2);geo.rotateX(-Math.PI/2);
  const o=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:aoTex(),transparent:true,opacity:op,depthWrite:false}));
  o.position.set(x,0.021,z);o.renderOrder=1;return o;
 }
 private mist(z:number,y:number,h:number,op:number){
  const o=new THREE.Mesh(new THREE.PlaneGeometry(30,h),new THREE.MeshBasicMaterial({map:mistTex(),transparent:true,opacity:op,depthWrite:false}));
  o.position.set(0,y,z);o.renderOrder=4;return o;
 }
 private hills(zg:THREE.Group){
  const cols=["#5d9440","#6da34e","#4c8438"];
  [[-7,-13,5.2],[0,-15,6.5],[7.5,-13,5.0]].forEach(([x,z,r],i)=>{
   const h=mesh(displace(new THREE.SphereGeometry(r,30,20),r*0.055,0.55,i*3.1),
    mat(cols[i%3],0.9,{flatShading:true,bumpMap:noiseBump("bukit",6,4,900,2600),bumpScale:0.3}),x,-r*0.45,z,false);
   h.scale.set(1,0.62,0.55);zg.add(h);});
  zg.add(this.mist(-6.2,1.05,2.1,0.05),this.mist(-9.6,1.7,3.2,0.09));
  for(let i=0;i<5;i++){const cl=new THREE.Group();
   for(let j=0;j<4;j++){const b=blob(0.55+(j%2)*0.25,"#ffffff",j*0.55-0.8,(j%2)*0.18,0,0.55);
    (b.material as THREE.MeshStandardMaterial).emissive=new THREE.Color(0xffffff);
    (b.material as THREE.MeshStandardMaterial).emissiveIntensity=0.32;cl.add(b);}
   cl.position.set(-6+i*3.2,5.2+(i%2)*0.7,-11-(i%3));zg.add(cl);}
 }
 // Kolam: dasar kerikil + caustics + air bening berombak + pematang + buih tepi.
 // Kolam depan (cz=1.55) tempat jaring/tangan menyentuh air terbaca kamera.
 private pond(zg:THREE.Group,cx:number,cz:number,w:number,d:number,shrimpN=3){
  const bedGeo=new THREE.PlaneGeometry(w,d,24,12);bedGeo.rotateX(-Math.PI/2);
  const pa=bedGeo.attributes.position as THREE.BufferAttribute;
  for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i);
   pa.setY(i,-0.16+Math.sin(x*1.4+z*2.2)*0.02+(hash2(Math.round(x*8),Math.round(z*8))-0.5)*0.04);}
  bedGeo.computeVertexNormals();
  zg.add(mesh(bedGeo,matTex(pebbleTex(),0.55,{bumpMap:noiseBump("kerikil",8,2,1600,2400),bumpScale:0.3}),cx,0,cz,false,true));
  const caus=this.caustics(w*0.96,d*0.92);caus.position.set(cx,-0.06,cz);zg.add(caus);
  const water=this.waterSurf(w,d,0.016,cx);water.position.set(cx,0.05,cz);zg.add(water);
  const bankM=mat("#8a6a42",0.98,{bumpMap:noiseBump("pematang",10,2,1100,3200),bumpScale:0.30});
  const grassM=mat("#5d9440",0.95,{bumpMap:noiseBump("rumput-pematang",10,2,900,3000),bumpScale:0.22});
  const mkBank=(bw:number,bd:number,x:number,z:number)=>{
   const geo=new THREE.BoxGeometry(bw,0.24,bd,Math.max(4,Math.floor(bw*6)),1,4);
   const p2=geo.attributes.position as THREE.BufferAttribute;
   for(let i=0;i<p2.count;i++){if(p2.getY(i)>0.08){const x2=p2.getX(i),z2=p2.getZ(i);
    p2.setY(i,p2.getY(i)+Math.sin(x2*1.9+z2*3.0)*0.02+(hash2(Math.round(x2*6),Math.round(z2*6))-0.5)*0.03);}}
   geo.computeVertexNormals();
   zg.add(mesh(geo,bankM,x,0.02,z,false,true));
   zg.add(mesh(new THREE.BoxGeometry(bw,0.035,bd*0.92),grassM,x,0.155,z,false,true));};
  mkBank(w+0.9,0.55,cx,cz+d/2+0.24);mkBank(w+0.9,0.55,cx,cz-d/2-0.24);
  mkBank(0.55,d,cx-w/2-0.24,cz);mkBank(0.55,d,cx+w/2+0.24,cz);
  for(let i=0;i<10;i++){const x=cx-w/2+((i*1.37)%w),z=cz+(i%2?d/2-0.22:-d/2+0.22);
   const geo=new THREE.PlaneGeometry(0.5+(i%3)*0.22,0.16);geo.rotateX(-Math.PI/2);
   const fo=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:foamTex(),transparent:true,opacity:0.42,
    roughness:0.35,emissive:0xbfe4ff,emissiveIntensity:0.30,emissiveMap:foamTex(),depthWrite:false}));
   fo.position.set(x,0.075,z);fo.renderOrder=5;zg.add(fo);
   this.foamItems.push({m:fo,bx:x,sp:0.05+(i%4)*0.02,ph:i*1.37});}
  for(let i=0;i<shrimpN;i++){const s=shrimpProp(0.55+(i%2)*0.18,i%2?"#8aa87a":"#7a9a6a");
   const bx=cx-w/2+0.8+((i*1.93)%(w-1.6)),bz=cz-d/2+0.5+((i*0.83)%(d-1.0));
   s.position.set(bx,-0.13,bz);s.rotation.y=i*1.9;zg.add(s);
   this.pondShrimps.push({g:s,bx,bz,ph:i*2.1+cx});}
  // tanaman air tepi + batu + pipa inlet
  for(let i=0;i<7;i++){const x=cx-w/2+0.5+i*(w-1)/6;
   for(let j=0;j<3;j++){const blade=mesh(new THREE.ConeGeometry(0.04,0.36+(j%3)*0.10,6),
    mat(j%2?"#3f8434":"#5aa64a",0.55,{emissive:0x1e4d16,emissiveIntensity:0.30}),x+(j-1)*0.08,0.13,cz-d/2+0.14+(j%2)*0.12,false);
    blade.rotation.z=(j-1)*0.18;zg.add(blade);}}
  zg.add(rock(0.26,cx-w/2+0.45,0.02,cz+d/2-0.3,0.62,true,2.2),rock(0.2,cx+w/2-0.5,0.0,cz-d/2+0.35,0.62,true,4.1));
  const pipeM=mat("#c8ccd2",0.35,{metalness:0.6,envMap:skyEnvTex(),envMapIntensity:0.7});
  const pipe=tube(0.045,pipeM);limbBetween(pipe,V3(cx-w/2-0.5,0.55,cz-d/2-0.2),V3(cx-w/2+0.35,0.38,cz-d/2+0.35));zg.add(pipe);
 }
 private buildZones(){
  const mk=(i:number)=>{const g=new THREE.Group();g.position.x=ZX[i];this.root.add(g);this.zones.push(g);return g;};
  const put=(zg:THREE.Group,o:THREE.Object3D,x:number,z:number,ry=0)=>{o.position.set(x,0,z);o.rotation.y=ry;zg.add(o);zg.add(this.aoDisc(x,z+0.12,1.1));return o;};
  // Z0 kolam udang Cisayong: kolam depan + kolam belakang + gubuk + rumah
  {const zg=mk(0);this.ground(zg,"#6da34e",["#5d9440","#7db35c","#8fae56"]);this.hills(zg);
   this.pond(zg,0,1.55,8.6,1.8,4);
   this.pond(zg,-3.4,-2.6,5.6,2.4,3);this.pond(zg,3.6,-2.7,5.4,2.4,3);
   put(zg,house(3.0,2.4,2.7,"#f6ecd4","#b84a3a"),-4.6,-7.6,0.28);
   put(zg,house(3.2,2.6,2.8,"#cfe0ea","#31517d"),4.7,-7.8,-0.30);
   put(zg,tree(1.15),-4.4,-3.4);put(zg,tree(1.0),4.6,-3.3);put(zg,tree(0.9),-6.2,-0.8);put(zg,tree(0.95),6.3,-0.9);
   put(zg,bush(1.0),-2.4,-0.9);put(zg,bush(0.9),2.5,-0.95);
   const hut=new THREE.Group();
   for(const sx of[-0.7,0.7])for(const sz of[-0.5,0.5])hut.add(mesh(new THREE.CylinderGeometry(0.045,0.05,1.9,8),mat("#6b4a2e",0.9),sx,0.95,sz));
   const hroof=mesh(new THREE.ConeGeometry(1.35,0.65,4),mat("#a8845c",0.95,{flatShading:true,bumpMap:noiseBump("rumbia",6,3,1200,3000),bumpScale:0.3}),0,2.2,0);
   hroof.rotation.y=Math.PI/4;hut.add(hroof);
   hut.add(mesh(new THREE.BoxGeometry(1.7,0.08,1.25),mat("#966f42",0.9),0,0.55,0));
   put(zg,hut,-3.1,-1.1,0.25);
   for(let i=0;i<6;i++)zg.add(mesh(new THREE.CylinderGeometry(0.035,0.04,0.95,7),mat("#c9b06a",0.9),3.4,0.48,-1.3+i*0.42,false));
  }
  // Z1 tambak pesisir Cirebon: kolam depan + laut + perahu + pohon mati
  {const zg=mk(1);this.ground(zg,"#9aaa6a",["#8a9a5c","#a8b878","#b8a888"]);this.hills(zg);
   this.pond(zg,0,1.55,8.8,1.8,4);
   this.pond(zg,0,-2.4,8.8,2.6,3);
   const sea=this.waterSurf(30,7,0.03,3.3,"#2e6da4",0.85);sea.position.set(0,0.02,-9.5);zg.add(sea);
   zg.add(mesh(new THREE.BoxGeometry(30,0.05,1.6),mat("#e0d0a8",0.98,{bumpMap:noiseBump("pasir",12,2,900,3200),bumpScale:0.14}),0,0.02,-5.6,false,true));
   put(zg,house(3.4,2.5,3.0,"#f6d8b8","#2e7d6b"),-4.8,-4.6,0.3);
   put(zg,tree(1.05),4.8,-3.8);put(zg,tree(0.9),-6.3,-1.4);put(zg,bush(1.0),3.2,-1.1);
   const boat=new THREE.Group(),hullM=mat("#2e6da4",0.55,{bumpMap:woodBump(),bumpScale:0.15});
   const hull=mesh(new THREE.CylinderGeometry(0.42,0.16,2.4,12,1,false,0,Math.PI),hullM,0,0.35,0);
   hull.rotation.z=Math.PI/2;hull.rotation.y=Math.PI/2;boat.add(hull);
   boat.add(mesh(new THREE.CylinderGeometry(0.03,0.04,1.7,8),mat("#6b4a2e",0.9),0,1.1,0));
   const sail=mesh(new THREE.BoxGeometry(0.02,1.15,0.85),mat("#f6f2e8",0.9),0.05,1.15,0.42,false);sail.rotation.y=0.2;boat.add(sail);
   put(zg,boat,3.4,-8.2,0.5);boat.position.y=0.05;
   const dead=tree(0.8,10);dead.rotation.z=1.25;put(zg,dead,-3.9,-3.9,0.6);dead.position.y=0.25;
   // petak kering retak di tepi kolam depan (beat 9)
   const dry=mesh(new THREE.BoxGeometry(2.6,0.06,1.1),matTex(canvasTex("retak",256,128,(c,w,h)=>{c.fillStyle="#b8a078";c.fillRect(0,0,w,h);
    c.strokeStyle="#6b5636";c.lineWidth=3;for(let i=0;i<14;i++){c.beginPath();let x=hash2(i,3)*w,y=hash2(i,7)*h;c.moveTo(x,y);
     for(let j=0;j<4;j++){x+=(hash2(i,j)-0.5)*70;y+=(hash2(j,i)-0.5)*40;c.lineTo(x,y);}c.stroke();}}),0.98),-2.9,0.10,1.35,false,true);
   zg.add(dry);
  }
  // Z2 kampung: jalan + rumah + kolam ikan samping + pagar
  {const zg=mk(2);this.ground(zg,"#77a854",["#689a48","#86b862","#97c472"]);this.hills(zg);
   zg.add(mesh(new THREE.BoxGeometry(26,0.03,2.0),mat("#b8a888",0.98,{bumpMap:noiseBump("jalan",12,2,800,3000),bumpScale:0.14}),0,0.015,0.9,false,true));
   put(zg,house(4.2,2.9,3.2,"#f6ecd4","#b84a3a"),-0.6,-5.6,0.05);
   put(zg,house(2.8,2.3,2.6,"#cfe0ea","#2e7d6b"),-4.9,-5.0,0.3);
   put(zg,house(2.8,2.3,2.6,"#f6d8b8","#31517d"),4.6,-5.1,-0.3);
   this.pond(zg,3.1,-1.9,3.6,2.0,0);
   put(zg,tree(1.1),-3.4,-2.2);put(zg,tree(0.95),-5.6,-0.6);put(zg,bush(1.0),-1.9,-2.8);put(zg,bush(0.9),0.9,-3.0);
   for(let i=0;i<8;i++)zg.add(mesh(new THREE.CylinderGeometry(0.03,0.035,0.8,7),mat("#c9b06a",0.9),-3.5+i*1.0,0.4,-1.0,false));
   const rail=mesh(new THREE.CylinderGeometry(0.025,0.025,7.4,8),mat("#c9b06a",0.9),0,0.68,-1.0,false);
   rail.rotation.z=Math.PI/2;zg.add(rail);
  }
  // Z3 ILUSTRASI penampang kolam air tawar (panel teal)
  {const zg=mk(3);
   zg.add(mesh(new THREE.BoxGeometry(17,9,0.3),matTex(canvasTex("panel-teal",256,256,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,30,w/2,h/2,190);g.addColorStop(0,"#1d6b7a");g.addColorStop(1,"#0f4250");
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<160;i++){c.fillStyle="rgba(255,255,255,0.05)";c.beginPath();c.arc((i*53)%w,(i*71)%h,2+(i%3),0,7);c.fill();}})),0,2.6,-3.2,false));
   zg.add(mesh(new THREE.BoxGeometry(17,0.1,9),mat("#12505e",0.9),0,-0.05,0.5,false,true));
   const soil=mesh(new THREE.BoxGeometry(3.1,0.80,1.6,28,4,6),
    mat("#6b4a2e",0.98,{bumpMap:noiseBump("tanah-penampang",8,3,1400,3000),bumpScale:0.35}),0.55,0.40,-0.55,false,true);
   const pa=soil.geometry.attributes.position as THREE.BufferAttribute;
   for(let i=0;i<pa.count;i++){if(pa.getY(i)>0.33){const x=pa.getX(i);
    pa.setY(i,pa.getY(i)+Math.sin(x*2.1)*0.04+(hash2(Math.round(x*7),3)-0.5)*0.05);}}
   soil.geometry.computeVertexNormals();zg.add(soil);
   zg.add(mesh(new THREE.BoxGeometry(3.1,0.20,1.6),matTex(pebbleTex(),0.6),0.55,0.88,-0.55,false,true));
   const caus=this.caustics(3.0,1.45);caus.position.set(0.55,1.0,-0.55);zg.add(caus);
   const waterVol=mesh(new THREE.BoxGeometry(3.1,1.45,1.6),
    mat("#2e8ab8",0.12,{transparent:true,opacity:0.20,envMap:skyEnvTex(),envMapIntensity:0.9,depthWrite:false}),0.55,1.72,-0.55,false);
   waterVol.renderOrder=3;zg.add(waterVol);
   const surf=this.waterSurf(3.1,1.6,0.02,1.2);surf.position.set(0.55,2.46,-0.55);zg.add(surf);
   const glass=mesh(new THREE.BoxGeometry(3.2,2.6,0.045),
    mat("#dff4ff",0.08,{transparent:true,opacity:0.09,envMap:skyEnvTex(),envMapIntensity:1.2,depthWrite:false}),0.55,1.35,0.28,false);
   glass.renderOrder=6;zg.add(glass);
   const frameM=mat("#8a6a42",0.85,{bumpMap:woodBump(),bumpScale:0.2});
   for(const sx of[-1.08,2.18])zg.add(mesh(new THREE.BoxGeometry(0.14,2.75,0.14),frameM,sx,1.38,0.28));
   zg.add(mesh(new THREE.BoxGeometry(3.4,0.14,0.14),frameM,0.55,2.72,0.28));
   zg.add(mesh(new THREE.BoxGeometry(3.4,0.14,0.14),frameM,0.55,0.05,0.28));
   for(let i=0;i<6;i++){const x=-0.75+i*0.52;
    for(let j=0;j<4;j++){const blade=mesh(new THREE.ConeGeometry(0.035,0.80+(j%3)*0.2,6),
     mat(j%2?"#3f8434":"#5aa64a",0.55,{emissive:0x1e4d16,emissiveIntensity:0.30}),x+(j-1.5)*0.07,1.32,-0.92+(j%2)*0.25,false);
     blade.rotation.z=(j-1.5)*0.16;zg.add(blade);}}
   zg.add(rock(0.28,-0.65,0.98,-0.35,0.62,true,2.2),rock(0.2,1.85,0.96,-0.8,0.62,true,4.1),rock(0.16,1.25,0.94,-0.25,0.62,true,6.3));
   const pipeM=mat("#c8ccd2",0.3,{metalness:0.65,envMap:skyEnvTex(),envMapIntensity:0.8});
   const pipe=tube(0.07,pipeM);limbBetween(pipe,V3(-2.0,3.2,-0.55),V3(-0.82,2.92,-0.55));zg.add(pipe);
   zg.add(mesh(new THREE.CylinderGeometry(0.09,0.06,0.22,12),pipeM,-0.80,2.82,-0.55,false));
  }
  // Z4 restoran / rumah makan lesehan + panggung penghargaan
  {const zg=mk(4);this.ground(zg,"#77a854",["#689a48","#86b862","#97c472"]);this.hills(zg);
   put(zg,house(5.2,3.1,3.6,"#f6ecd4","#b84a3a"),0,-6.2,0.03);
   put(zg,house(2.8,2.3,2.6,"#cfe0ea","#31517d"),-5.0,-5.2,0.3);
   put(zg,house(2.8,2.3,2.6,"#f6d8b8","#2e7d6b"),5.1,-5.3,-0.3);
   put(zg,tree(1.1),-3.8,-2.6);put(zg,tree(1.0),3.9,-2.5);put(zg,bush(1.0),-2.2,-3.4);put(zg,bush(0.9),2.3,-3.5);
   zg.add(mesh(new THREE.BoxGeometry(9,0.03,4.6),mat("#c9b088",0.98,{bumpMap:noiseBump("halaman",10,4,800,3000),bumpScale:0.14}),0,0.015,0.2,false,true));
   for(const sx of[-2.3,2.3])for(const sz of[-2.4,0.4])zg.add(mesh(new THREE.CylinderGeometry(0.05,0.06,3.4,8),mat("#6b4a2e",0.9),sx,1.7,sz));
   const roof=mesh(new THREE.ConeGeometry(3.2,1.0,4),mat("#a8845c",0.95,{flatShading:true,bumpMap:noiseBump("rumbia",6,3,1200,3000),bumpScale:0.3}),0,3.85,-1.0);
   roof.rotation.y=Math.PI/4;roof.scale.set(1.2,1,0.8);zg.add(roof);
   zg.add(mesh(new THREE.BoxGeometry(4.6,0.035,2.8),matTex(clothTex("plaid","#c8a24a","#8a5a2b"),0.95),0,0.035,-0.5,false,true));
   const stage=mesh(new THREE.BoxGeometry(4.6,0.34,2.0),mat("#966f42",0.9,{bumpMap:woodBump(),bumpScale:0.2}),0,0.17,-3.3,true,true);zg.add(stage);
   zg.add(mesh(new THREE.BoxGeometry(4.4,0.03,1.85),mat("#a62b2b",0.95),0,0.355,-3.3,false,true));
   const banner=mesh(new THREE.BoxGeometry(3.6,0.85,0.06),matTex(canvasTex("spanduk",512,128,(c,w,h)=>{
    c.fillStyle="#1f8a4c";c.fillRect(0,0,w,h);c.fillStyle="#f6f2e8";
    c.font="bold 52px sans-serif";c.textAlign="center";c.fillText("KELOMPOK PEMBUDIDAYA",w/2,58);
    c.font="bold 40px sans-serif";c.fillStyle="#f0c94a";c.fillText("UDANG GALAH CISAYONG",w/2,106);})),0,2.45,-4.15,false);
   zg.add(banner);
  }
 }
 update(frame:number,cam:THREE.PerspectiveCamera){
  const {beat,u,lf}=beatLocal(frame),f=frame;
  const mouth=LIP_OPEN[f]??0,mouthW=LIP_W[f]??1,blink=f%97<4?1:0;
  for(const p of this.all)p.group.visible=false;
  for(const p of this.props)p.visible=false;
  for(const z of this.zones)z.visible=false;
  const show=(...ps:Person[])=>{for(const p of ps)p.group.visible=true;};
  const place=(o:THREE.Object3D,zone:number,x:number,y:number,z:number,ry=0,rx=0,rz=0)=>{
   o.visible=true;o.position.set(ZX[zone]+x,y,z);o.rotation.set(rx,ry,rz);return o;};
  // titik genggam prop -> koordinat zona (tangan di-IK persis ke sini)
  const grip=(o:THREE.Object3D,zone:number,lx:number,ly:number,lz:number)=>{
   o.updateMatrixWorld(true);const v=V3(lx,ly,lz).applyMatrix4(o.matrixWorld);
   return V3(v.x-ZX[zone],v.y,v.z);};
  const localPt=(p:Person,base:Pose,lx:number,ly:number,lz:number)=>{
   const ry=base.rotY??0,s=p.personScale,gy=(base.y??0)-(base.sit??0)*0.24;
   return V3((base.x??0)+(lx*Math.cos(ry)+lz*Math.sin(ry))*s,gy+ly*s,(base.z??0)+(-lx*Math.sin(ry)+lz*Math.cos(ry))*s);};
  type Hands={L?:THREE.Vector3;R?:THREE.Vector3};
  const P=(p:Person,zone:number,base:Pose,hands:Hands={})=>{
   const ry=base.rotY??0,s=p.personScale,gy=(base.y??0)-(base.sit??0)*0.24;
   const conv=(h:THREE.Vector3):[number,number,number]=>{
    const dx=h.x-(base.x??0),dy=h.y-gy,dz=h.z-(base.z??0);
    return [(dx*Math.cos(ry)-dz*Math.sin(ry))/s,dy/s,(dx*Math.sin(ry)+dz*Math.cos(ry))/s];};
   p.pose({mouth:p===this.hero?mouth:0,mouthW:p===this.hero?mouthW:1,blink,...base,
    x:ZX[zone]+(base.x??0),
    ...(hands.L?{handLTarget:conv(hands.L)}:{}),...(hands.R?{handRTarget:conv(hands.R)}:{})});};
  const walkP=(p:Person,zone:number,base:Pose,phase:number,hands:Hands={},amp=1)=>{
   const sw=Math.sin(phase)*0.52*amp;
   P(p,zone,{...base,y:(base.y??0)+Math.abs(Math.cos(phase))*0.024*amp,lean:base.lean??0.10,
    legL:[sw,Math.max(0.06,-Math.sin(phase-0.6))*0.65*amp],
    legR:[-sw,Math.max(0.06,Math.sin(phase-0.6))*0.65*amp],
    armL:base.armL??[-sw*0.75+0.1,0.22,0.5],armR:base.armR??[sw*0.75+0.1,0.22,0.5]},hands);};
  // KAMERA SELALU AKTIF: arc+dolly+tinggi, smoothstep, look ikut bergerak.
  const camShot=(zone:number,az0:number,az1:number,d0:number,d1:number,y0:number,y1:number,
    lx0:number,lx1:number,ly0:number,ly1:number,lz0=0.2,lz1?:number)=>{
   const e=u*u*(3-2*u),az=lerp(az0,az1,e)*Math.PI/180,D=lerp(d0,d1,e);
   const tx=ZX[zone]+lerp(lx0,lx1,e),ty=lerp(ly0,ly1,e),tz=lerp(lz0,lz1??lz0,e);
   cam.position.set(tx+Math.sin(az)*D,lerp(y0,y1,e),tz+Math.cos(az)*D);cam.lookAt(tx,ty,tz);};
  const KNEEL:Pose={y:-0.38,legL:[-0.30,1.80],legR:[-1.60,1.60]};
  const FLOOR:Pose={y:-0.38,legL:[-0.30,1.80],legR:[-0.30,1.80]};
  const CROUCH:Pose={y:-0.14,legL:[0.35,0.55],legR:[-0.45,1.05]};
  const hips=(p:Person,base:Pose):Hands=>({L:localPt(p,base,-0.32,0.80,0.04),R:localPt(p,base,0.32,0.80,0.04)});
  const laugh=(p:Person,zone:number,x:number,z:number,rotY:number)=>{
   // tertawa tanpa bounce: tunjuk + kepala mendongak, mulut tertutup senyum
   const base:Pose={x,z,rotY,expr:"senyum",headPitch:-0.26,headYaw:rotY>0?-0.28:0.28,armR:[-1.45,0.18,0.05]};
   P(p,zone,base,{L:localPt(p,base,-0.32,0.80,0.04)});};
  const ripple=(idx:number,zone:number,x:number,z:number,sc=1,y=0.07)=>{
   const t=(f*0.028+idx*0.37)%1,r=this.ripples[idx%this.ripples.length];
   place(r,zone,x,y,z);r.rotation.x=Math.PI/2;
   const s=sc*(0.55+t*1.15);r.scale.set(s,s,s);
   (r.material as THREE.MeshStandardMaterial).opacity=0.75*(1-t);};
  const drips=(start:number,n:number,zone:number,from:THREE.Vector3,spread=0.06)=>{
   for(let i=0;i<n;i++){const t=(f*0.045+i/n)%1;
    place(this.drops[(start+i)%this.drops.length],zone,
     from.x+Math.sin(i*2.4)*spread,from.y-t*Math.max(0.1,from.y-0.06),from.z+Math.cos(i*1.9)*spread);}};
  const stream=(start:number,n:number,zone:number,from:THREE.Vector3,vx:number,vz:number)=>{
   for(let i=0;i<n;i++){const t=(f*0.05+i/n)%1;
    place(this.drops[(start+i)%this.drops.length],zone,from.x+vx*t,from.y-1.5*t*t,from.z+vz*t);}};
  // JARING dua tangan: grip1 (tangan kiri) + lingkaran ditentukan, tangan
  // kanan menggenggam gagang di NET_GRIP2. Kantong menggantung ke bawah.
  const netHands=(zone:number,grip1:THREE.Vector3,hoopT:THREE.Vector3)=>{
   const dir=hoopT.clone().sub(grip1).normalize();
   const hoop=grip1.clone().addScaledVector(dir,NET_HOOP);
   let zAxis=V3(dir.x*dir.y,-1+dir.y*dir.y,dir.z*dir.y);
   if(zAxis.lengthSq()<0.01)zAxis=V3(0,0,-1).addScaledVector(dir,dir.z);
   zAxis.normalize();
   const xAxis=new THREE.Vector3().crossVectors(dir,zAxis).normalize();
   zAxis=new THREE.Vector3().crossVectors(xAxis,dir).normalize();
   this.net.visible=true;this.net.position.set(ZX[zone]+grip1.x,grip1.y,grip1.z);
   this.net.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis,dir,zAxis));
   const grip2=grip1.clone().addScaledVector(dir,NET_GRIP2);
   const bagTip=grip1.clone().addScaledVector(dir,NET_HOOP).addScaledVector(zAxis,-0.44);
   const inNet=grip1.clone().addScaledVector(dir,NET_HOOP-0.04).addScaledVector(zAxis,-0.20);
   return {hands:{L:grip1,R:grip2} as Hands,hoop,bagTip,inNet,dir};};
  const holdShrimp=(idx:number,zone:number,pos:THREE.Vector3,ry:number,sc:number)=>{
   const s=this.shrimps[idx];s.scale.setScalar(sc);place(s,zone,pos.x,pos.y,pos.z,ry);
   const rot=(lx:number,lz:number)=>V3(pos.x+(lx*Math.cos(ry)+lz*Math.sin(ry))*sc,pos.y+0.07*sc,pos.z+(-lx*Math.sin(ry)+lz*Math.cos(ry))*sc);
   return {L:rot(-0.18,0),R:rot(0.20,0)} as Hands;};
  const zoneOf:Record<number,number>={1:0,2:2,3:2,4:1,5:1,6:1,7:1,8:1,9:1,10:2,11:0,12:0,13:0,14:0,15:0,16:0,17:2,18:2,19:3,20:3,21:4,22:4,23:0,24:4,25:0,26:0,27:0,28:0,29:4,30:4,31:0,32:4,33:0};
  const zone=zoneOf[beat]??0;this.zones[zone].visible=true;
  this.sun.position.set(ZX[zone]+7,11,6);this.sun.target.position.set(ZX[zone],0,0);
  for(const ws of this.waterSurfs){
   let vis=true,node:THREE.Object3D|null=ws.m;
   while(node){if(!node.visible){vis=false;break;}node=node.parent;}
   if(!vis)continue;
   const pa=ws.m.geometry.attributes.position as THREE.BufferAttribute;
   for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i);
    pa.setY(i,Math.sin(x*1.35-f*0.13+z*2.2+ws.ph)*ws.amp+Math.sin(x*2.9-f*0.20-z*3.4+ws.ph)*ws.amp*0.55);}
   pa.needsUpdate=true;ws.m.geometry.computeVertexNormals();
   const bm=(ws.m.material as THREE.MeshStandardMaterial).bumpMap;if(bm)bm.offset.set(-f*0.004,0);}
  for(const cm of this.causticMats)if(cm.map)cm.map.offset.set(f*0.0035,Math.sin(f*0.02)*0.02);
  for(const fi of this.foamItems){fi.m.position.x=fi.bx+Math.sin(f*0.02*fi.sp*10+fi.ph)*0.16;
   (fi.m.material as THREE.MeshStandardMaterial).opacity=0.34+0.16*Math.sin(f*0.07+fi.ph);}
  for(const ps of this.pondShrimps){
   ps.g.position.x=ps.bx+Math.sin(f*0.011+ps.ph)*0.45;
   ps.g.position.z=ps.bz+Math.cos(f*0.009+ps.ph)*0.16;
   ps.g.rotation.y=-Math.cos(f*0.011+ps.ph)*1.1+ps.ph;}
  for(const a of this.aerators)if(a.visible)(a as any).wheel.rotation.x=f*0.22;
  const ph=lf*0.30;
  // siklus jaring standar: angkat (0) -> celup air (1) -> angkat
  const scoopCycle=(hx:number,hz:number,scoop:number)=>{
   const grip1=V3(lerp(hx+0.04,hx-0.12,scoop),lerp(0.68,0.92,scoop),lerp(hz-0.19,hz+0.14,scoop));
   const hoop=V3(lerp(hx+0.25,hx+0.22,scoop),lerp(0.79,0.20,scoop),lerp(hz+0.80,hz+0.81,scoop));
   return netHands(zone,grip1,hoop);};
  switch(beat){
  case 1:{show(this.hero,this.bapak,this.ibu);
   const lift=seg(u,0.15,0.6);
   const hands=holdShrimp(0,0,V3(-0.30,0.80+lift*0.22,0.50),-1.0,0.55);
   P(this.hero,0,{x:-0.48,z:0.05,rotY:0.28,expr:"serius",lean:0.08,headYaw:0.30,headPitch:0.12-lift*0.17},hands);
   place(this.buckets[0],0,-0.95,0.53,0.35);
   laugh(this.bapak,0,0.58,-0.28,-0.55);laugh(this.ibu,0,0.95,-0.78,-0.60);
   camShot(0,32,16,4.7,4.2,1.35,1.55,0.0,0.02,0.95,1.0,0.15);break;}
  case 2:{show(this.hero,this.ibu,this.bapak);
   const x=lerp(-1.35,-0.45,seg(u,0,0.6)),walking=u<0.6;
   const handR=V3(x,0.72,0.21);
   place(this.bagP,2,handR.x,handR.y,handR.z,0.2,0,Math.sin(f*0.18)*0.07);
   if(walking)walkP(this.hero,2,{x,z:0.55,rotY:1.15,expr:"senyum",headYaw:-0.2},ph,{R:handR});
   else{const base:Pose={x,z:0.55,rotY:0.25,expr:"senyum",armL:[-2.5+Math.sin(f*0.30)*0.28,0.35,0.25]};
    P(this.hero,2,base,{R:localPt(this.hero,base,0.36,0.72,0.05)});
    const hb=grip(this.bagP,2,0,0,0);place(this.bagP,2,hb.x,hb.y,hb.z,0.2);}
   P(this.ibu,2,{x:0.55,z:0.05,rotY:-0.5,expr:"senyum",armR:[-2.4+Math.sin(f*0.30+2)*0.28,0.35,0.25],armL:[0.2,0.3,0.5]});
   const bb:Pose={x:0.95,z:-0.45,rotY:-0.55,expr:"netral"};P(this.bapak,2,bb,hips(this.bapak,bb));
   camShot(2,-26,-10,3.8,4.3,1.70,1.55,-0.3,0.0,0.98,1.0,0.25);break;}
  case 3:{show(this.hero,this.teman);
   place(this.table,2,0.25,0,-0.15,0.06);
   place(this.book,2,0.05,0.74,0.02,0.3);
   place(this.buckets[0],2,0.68,1.27,-0.20);
   this.shrimps[1].scale.setScalar(0.5);place(this.shrimps[1],2,0.68,1.04,-0.20,0.7);
   P(this.hero,2,{x:-0.55,z:0.35,rotY:0.5,expr:"senyum",lean:0.22,headPitch:0.42,headYaw:0.25},
    {R:V3(0.12,0.84,0.10),L:V3(-0.30,0.76,0.12)});
   P(this.teman,2,{x:0.78,z:-0.38,rotY:-0.6,expr:"netral",headPitch:0.3},
    {L:V3(0.52,1.10,-0.08),R:localPt(this.teman,{x:0.78,z:-0.38,rotY:-0.6},0.32,0.80,0.04)});
   camShot(2,26,12,3.7,3.35,1.60,1.42,0.05,0.12,0.90,0.88,0.05);break;}
  case 4:{show(this.hero,this.bapak);
   const scoop=pulse(u,0.08,0.9),net=scoopCycle(-0.38,0.28,scoop);
   P(this.hero,1,{x:-0.38,z:0.28,rotY:0.30,expr:"serius",...CROUCH,y:lerp(-0.02,-0.10,scoop),
    lean:lerp(0.20,0.44,scoop),headPitch:lerp(0.15,0.42,scoop),headYaw:0.15},net.hands);
   if(scoop<0.55){this.shrimps[0].scale.setScalar(0.55);
    place(this.shrimps[0],1,net.inNet.x,net.inNet.y-0.05,net.inNet.z,-0.4);drips(0,5,1,net.bagTip);}
   else{this.shrimps[2].scale.setScalar(0.6);place(this.shrimps[2],1,-0.02,-0.03,1.28,-0.7);}
   if(net.hoop.y<0.42){ripple(0,1,net.hoop.x,net.hoop.z,1.15);ripple(1,1,net.hoop.x,net.hoop.z,0.8);}
   const bb:Pose={x:0.62,z:-0.05,rotY:-0.55,expr:"netral"};
   place(this.buckets[1],1,0.90,0.74,0.16);
   P(this.bapak,1,bb,{R:V3(0.90,0.74,0.16),L:localPt(this.bapak,bb,-0.32,0.80,0.04)});
   camShot(1,-30,-15,4.3,3.8,1.50,1.68,-0.10,-0.05,0.85,0.80,0.35);break;}
  case 5:{show(this.hero);
   const base:Pose={x:-0.45,z:0.30,rotY:0.35,expr:"serius",...KNEEL,lean:0.30,headPitch:0.42,headYaw:0.25};
   P(this.hero,1,base,{R:V3(-0.02,0.48,0.72),L:localPt(this.hero,base,0.115,0.38,0.34)});
   this.shrimps[2].scale.setScalar(0.85);place(this.shrimps[2],1,0.28,-0.03,1.32,-0.6);
   ripple(0,1,0.28,1.32,0.9);
   place(this.buckets[1],1,-1.0,0.53,0.30);
   camShot(1,24,40,4.6,5.2,2.0,1.75,-0.15,0.0,0.80,0.85,0.35);break;}
  case 6:{show(this.hero,this.bapak);
   const x=lerp(0.35,-1.05,seg(u,0.15,0.95));
   const handR=V3(x,0.72,0.79);
   place(this.bagP,1,handR.x,handR.y,handR.z,-0.2,0,Math.sin(f*0.18)*0.07);
   if(u<0.15)P(this.hero,1,{x,z:0.45,rotY:-0.4,expr:"serius",armR:[-0.5,0.3,0.6],armL:[0.2,0.3,0.5]});
   else walkP(this.hero,1,{x,z:0.45,rotY:-1.25,expr:"serius",headYaw:0.2},ph,{R:handR});
   P(this.bapak,1,{x:0.75,z:-0.10,rotY:-0.6,expr:"kaget",armR:[-2.2,0.3,0.2],armL:[0.2,0.3,0.5],headYaw:-0.3});
   camShot(1,16,32,4.1,3.65,1.45,1.60,0.25,-0.35,0.96,0.94,0.25);break;}
  case 7:{show(this.hero,this.teman);
   const give=seg(u,0.25,0.7);
   place(this.money,1,-0.02,0.94,0.45,0.4);
   P(this.hero,1,{x:-0.42,z:0.25,rotY:0.55,expr:"senyum",headYaw:0.3,armL:[-0.9,0.7,0.2]},
    {R:V3(lerp(0.02,0.08,give),0.92,0.45)});
   const tb:Pose={x:0.38,z:0.20,rotY:-0.6,expr:"senyum",headYaw:-0.3};
   P(this.teman,1,tb,{L:V3(-0.10,0.92,0.45),R:localPt(this.teman,tb,0.32,0.80,0.04)});
   place(this.buckets[2],1,-1.0,0.53,0.35);
   camShot(1,-22,-38,3.9,4.35,1.65,1.90,0.0,0.0,0.95,0.98,0.2);break;}
  case 8:{show(this.hero,this.youth,this.youth2);
   const scoop=pulse(u,0.05,0.85),net=scoopCycle(-0.62,0.28,scoop);
   P(this.hero,1,{x:-0.62,z:0.28,rotY:0.30,expr:"serius",...CROUCH,y:lerp(-0.02,-0.10,scoop),
    lean:lerp(0.20,0.44,scoop),headPitch:lerp(0.15,0.42,scoop)},net.hands);
   if(scoop<0.55){this.shrimps[0].scale.setScalar(0.55);
    place(this.shrimps[0],1,net.inNet.x,net.inNet.y-0.05,net.inNet.z,-0.4);drips(0,5,1,net.bagTip);}
   if(net.hoop.y<0.42)ripple(0,1,net.hoop.x,net.hoop.z,1.15);
   const jx=lerp(1.15,0.55,seg(u,0.1,0.9)),handR=V3(jx,0.72,-0.21);
   place(this.buckets[3],1,handR.x,handR.y,handR.z,0,0,Math.sin(f*0.18+2)*0.06);
   walkP(this.youth,1,{x:jx,z:-0.55,rotY:-1.25,expr:"serius"},ph+2,{R:handR});
   const jx2=lerp(1.3,0.95,seg(u,0.2,0.95));
   place(this.sack,1,jx2+0.02,1.00,-1.15,0.2,0,0.55);
   walkP(this.youth2,1,{x:jx2,z:-1.15,rotY:-1.25,expr:"netral",lean:0.16},ph+4,
    {R:grip(this.sack,1,0.20,0.42,0)});
   camShot(1,30,16,4.7,4.2,1.90,1.70,-0.20,-0.05,0.90,0.88,0.2);break;}
  case 9:{show(this.hero);
   const x=lerp(-1.0,-0.4,seg(u,0,0.55));
   if(u<0.55)walkP(this.hero,1,{x,z:0.40,rotY:1.15,expr:"sedih",headPitch:0.30},ph);
   else{const base:Pose={x,z:0.40,rotY:-0.35,expr:"sedih",headYaw:-0.45,headPitch:0.12};
    P(this.hero,1,base,{R:localPt(this.hero,base,0.17,1.60,0.30),L:localPt(this.hero,base,-0.32,0.80,0.04)});}
   place(this.buckets[1],1,-1.05,0.53,0.60);
   camShot(1,-34,-19,4.9,4.4,2.25,2.0,-0.20,-0.10,0.95,0.92,0.2);break;}
  case 10:{show(this.hero,this.ibu);
   const x=lerp(-1.45,0.05,seg(u,0,0.9)),handR=V3(x,0.72,0.41);
   place(this.bagP,2,handR.x,handR.y,handR.z,0.2,0,Math.sin(f*0.18)*0.07);
   walkP(this.hero,2,{x,z:0.75,rotY:1.30,expr:"lega",headYaw:-0.25},ph,{R:handR});
   P(this.ibu,2,{x:0.72,z:0.15,rotY:-0.55,expr:"senyum",armR:[-2.4+Math.sin(f*0.30)*0.28,0.35,0.25],armL:[0.2,0.3,0.5]});
   const jump=pulse(u,0.35,0.8);
   this.fishes[0].scale.setScalar(0.9);
   place(this.fishes[0],2,1.65,0.0+jump*0.45,-1.65,0.6,0,jump*0.7);
   this.fishes[1].scale.setScalar(0.8);place(this.fishes[1],2,2.3,-0.05,-2.1,2.2);
   if(jump>0.05)ripple(0,2,1.65,-1.65,0.9);
   camShot(2,24,38,4.3,3.85,1.52,1.42,-0.45,0.05,0.96,0.94,0.3);break;}
  case 11:{show(this.hero);
   const reach=pulse(u,0.1,0.85);
   const base:Pose={x:-0.42,z:0.30,rotY:0.25,expr:"serius",...KNEEL,lean:lerp(0.45,0.95,reach),
    headPitch:lerp(0.35,0.65,reach),headYaw:0.15};
   const handR=V3(lerp(-0.20,-0.12,reach),lerp(0.42,0.10,reach),lerp(0.62,0.78,reach));
   P(this.hero,0,base,{R:handR,L:localPt(this.hero,base,0.115,0.38,0.34)});
   if(reach>0.55){ripple(0,0,handR.x,0.82,0.85);ripple(1,0,handR.x,0.82,0.6);}
   const sx=lerp(0.30,0.05,seg(u,0.2,0.9));
   this.shrimps[1].scale.setScalar(0.62);place(this.shrimps[1],0,sx,-0.02,1.08,-2.6);
   place(this.buckets[0],0,-1.05,0.53,0.35);
   camShot(0,40,25,3.6,4.05,1.15,1.38,-0.15,-0.08,0.62,0.70,0.4);break;}
  case 12:{show(this.hero,this.bapak);
   const scoop=pulse(u,0.05,0.55),swing=seg(u,0.55,0.88);
   let grip1=V3(lerp(-0.34,-0.50,scoop),lerp(0.68,0.92,scoop),lerp(0.09,0.42,scoop));
   let hoop=V3(lerp(-0.13,-0.16,scoop),lerp(0.79,0.20,scoop),lerp(1.08,1.09,scoop));
   grip1=grip1.lerp(V3(-0.28,0.66,-0.05),swing);hoop=hoop.lerp(V3(0.42,0.82,0.62),swing);
   const net=netHands(0,grip1,hoop);
   P(this.hero,0,{x:-0.55,z:0.25,rotY:lerp(0.30,0.55,swing),expr:"serius",...CROUCH,
    y:lerp(-0.02,-0.10,scoop)*(1-swing),lean:lerp(0.20,0.44,scoop)*(1-swing)+0.15*swing,
    headPitch:lerp(0.15,0.42,scoop)*(1-swing)+0.25*swing,headYaw:0.15+0.25*swing},net.hands);
   place(this.crates[0],0,0.42,0,0.62,0.12);
   if(scoop<0.55&&swing<0.85){this.shrimps[0].scale.setScalar(0.55);
    place(this.shrimps[0],0,net.inNet.x,net.inNet.y-0.05,net.inNet.z,-0.4);
    if(scoop<0.4)drips(0,5,0,net.bagTip);}
   if(swing>=0.85){this.shrimps[3].scale.setScalar(0.5);place(this.shrimps[3],0,0.42,0.40,0.62,0.8);}
   if(net.hoop.y<0.42)ripple(0,0,net.hoop.x,net.hoop.z,1.15);
   const bb:Pose={x:0.82,z:-0.38,rotY:-0.6,expr:"serius",headYaw:-0.25};
   P(this.bapak,0,bb,hips(this.bapak,bb));
   camShot(0,-28,-43,4.0,3.55,1.60,1.45,0.0,0.08,0.85,0.82,0.3);break;}
  case 13:{show(this.hero,this.bapak);
   place(this.crates[0],0,-0.92,0,0.50,0.15);place(this.crates[1],0,-0.92,0.42,0.50,-0.08);
   place(this.money2,0,-0.03,0.90,0.50,0.4);
   P(this.hero,0,{x:-0.48,z:0.30,rotY:0.55,expr:"sedih",headPitch:0.42,headYaw:0.3},
    {R:V3(0.05,0.88,0.50),L:V3(-0.68,0.84,0.50)});
   const bb:Pose={x:0.42,z:0.10,rotY:-0.6,expr:"serius",headYaw:-0.3};
   P(this.bapak,0,bb,{L:V3(-0.11,0.88,0.50),R:localPt(this.bapak,bb,0.32,0.80,0.04)});
   camShot(0,20,35,3.5,3.95,1.45,1.62,-0.05,-0.02,0.90,0.92,0.2);break;}
  case 14:{show(this.hero);
   const lift=seg(u,0.2,0.65);
   const hands=holdShrimp(0,0,V3(-0.08,0.88+lift*0.24,0.52),-0.95,0.62);
   P(this.hero,0,{x:-0.25,z:0.15,rotY:0.20,expr:"sedih",lean:0.08,
    headPitch:lerp(0.34,-0.04,lift),headYaw:0.15},hands);
   place(this.crates[0],0,0.62,0,0.45,0.12);place(this.crates[1],0,0.62,0.42,0.45,-0.08);
   camShot(0,-18,-33,3.7,3.3,1.30,1.52,-0.12,-0.08,0.98,1.05,0.2);break;}
  case 15:{show(this.hero,this.teman);
   const pour=pulse(u,0.15,0.9);
   place(this.buckets[0],0,-0.28,1.00,0.52,0.7,0,pour*1.65);
   const lip=grip(this.buckets[0],0,0.20,-0.20,0);
   P(this.hero,0,{x:-0.45,z:0.28,rotY:0.35,expr:"senyum",lean:0.18+0.22*pour,headPitch:0.38,headYaw:0.2,
    legL:[0.12,0.25],legR:[-0.18,0.3]},
    {R:V3(-0.28,1.00,0.52),L:grip(this.buckets[0],0,-0.20,-0.19,0)});
   if(pour>0.35){stream(0,10,0,lip,0.25,0.55);ripple(0,0,lip.x+0.18,Math.max(0.85,lip.z+0.35),0.95);}
   for(let i=0;i<3;i++){if(u>0.35+i*0.18){this.shrimps[i+1].scale.setScalar(0.38);
    place(this.shrimps[i+1],0,0.15+i*0.32,-0.04,1.15+(i%2)*0.3,i*1.8);}}
   P(this.teman,0,{x:0.72,z:-0.30,rotY:-0.55,expr:"kaget",armR:[-1.0,0.3,0.15],armL:[0.2,0.3,0.5]});
   camShot(0,34,19,4.0,3.55,1.70,1.50,0.0,-0.02,0.85,0.82,0.3);break;}
  case 16:{show(this.hero);
   const count=Math.sin(u*Math.PI*4)*0.05;
   place(this.money,0,-0.18,0.78,0.62,0.35);
   const base:Pose={x:-0.45,z:0.30,rotY:0.35,expr:"serius",...KNEEL,lean:0.35,headPitch:0.52,headYaw:0.2};
   P(this.hero,0,base,{L:V3(-0.31,0.76,0.58),R:V3(-0.07+count,0.85,0.65)});
   place(this.sack,0,0.38,0,0.55,0.3);
   place(this.buckets[0],0,-1.02,0.53,0.40);
   camShot(0,-36,-21,3.4,3.9,1.35,1.60,-0.15,-0.05,0.70,0.78,0.3);break;}
  case 17:{show(this.hero);
   const mx=lerp(-1.6,1.0,seg(u,0,1));
   place(this.motorP.group,2,mx,0.02,0.65,0);
   this.motorP.wheels.forEach(w=>{w.rotation.z=-f*0.35;});
   this.seed.scale.setScalar(0.85);place(this.seed,2,mx-0.55,1.30,0.50,0.3);
   this.seed2.scale.setScalar(0.8);place(this.seed2,2,mx+0.20,0.97,0.65,-0.2);
   P(this.hero,2,{x:mx-0.05,y:0.42,z:0.65,rotY:Math.PI/2,expr:"serius",lean:0.18,sit:1,headYaw:0.15},
    {L:V3(mx+0.42,1.08,0.91),R:V3(mx+0.42,1.08,0.39)});
   camShot(2,14,38,4.4,3.95,1.40,1.32,mx*0.55,mx*0.55+0.1,0.95,0.95,0.45);break;}
  case 18:{show(this.hero,this.teman);
   this.seed.scale.setScalar(1);place(this.seed,2,-0.38,1.24,0.72,0.3);
   P(this.hero,2,{x:-0.62,z:0.40,rotY:0.55,expr:"kaget",lean:0.10,headYaw:0.35},
    {L:V3(-0.38,1.24,0.72),R:grip(this.seed,2,0,-0.58,0)});
   const shake=Math.sin(u*Math.PI*5)*0.20*(1-seg(u,0.7,1));
   const tb:Pose={x:0.50,z:0.15,rotY:-0.6,expr:"serius",headYaw:-0.3+shake};
   P(this.teman,2,tb,hips(this.teman,tb));
   place(this.motorP.group,2,-1.30,0.02,-0.20,0.35,0,0.07);
   camShot(2,-26,-11,3.9,3.45,1.55,1.72,-0.10,-0.05,0.95,0.98,0.25);break;}
  case 19:{show(this.hero);
   P(this.hero,3,{x:-1.0,z:0.75,rotY:0.55,expr:"senyum",armR:[-1.15+Math.sin(u*Math.PI*2.5)*0.15,0.35,0.25],
    armL:[-0.5,0.45,0.6],headYaw:0.42,headPitch:-0.02});
   const big=this.shrimps[5];big.scale.setScalar(1.05);
   place(big,3,lerp(-0.55,1.25,seg(u,0.1,0.95)),0.98,-0.35,-0.12);
   this.shrimps[1].scale.setScalar(0.6);place(this.shrimps[1],3,1.75,0.98,-0.85,2.6);
   for(let i=0;i<8;i++){const t=(f*0.06+i/8)%1;
    place(this.drops[i],3,-0.80+Math.sin(i*2.2)*0.03,2.72-t*0.26,-0.55+Math.cos(i*1.7)*0.03);}
   ripple(0,3,-0.80,-0.55,0.55,2.48);
   for(let i=0;i<14;i++){const t=(f*0.014+i*0.09)%1;
    place(this.bubbles[i],3,-0.7+((i*0.83)%2.6),1.05+t*1.35,-0.85+((i*0.37)%0.6));}
   camShot(3,20,5,4.6,4.1,1.95,1.80,0.10,0.18,1.35,1.32,0.1);break;}
  case 20:{show(this.hero);
   P(this.hero,3,{x:-0.85,z:0.85,rotY:0.65,expr:"kaget",armR:[-1.25,0.35,0.20],armL:[0.2,0.3,0.6],
    headYaw:0.45,headPitch:0.20});
   const crawl=seg(u,0,1),big=this.shrimps[5];big.scale.setScalar(1.3);
   place(big,3,lerp(-0.45,0.95,crawl),0.98+Math.sin(f*0.20)*0.008,-0.25,-0.08+Math.sin(u*7)*0.05);
   for(let i=0;i<12;i++){const t=(f*0.016+i*0.10)%1;
    place(this.bubbles[i],3,-0.6+((i*0.71)%2.5),1.05+t*1.35,-0.75+((i*0.41)%0.55));}
   this.shrimps[3].scale.setScalar(0.55);place(this.shrimps[3],3,1.85,0.98,-0.90,2.9);
   camShot(3,-14,3,4.2,3.8,1.55,1.38,-0.05,0.15,1.22,1.15,0.05);break;}
  case 21:{show(this.hero,this.official);
   const walkX=lerp(-1.35,-0.45,seg(u,0,0.7)),turn=seg(u,0.7,0.95);
   const cratePos=V3(lerp(walkX+0.48,-0.02,turn),lerp(0.55,0.58,turn),lerp(0.55,0.82,turn));
   place(this.crates[0],4,cratePos.x,cratePos.y,cratePos.z,lerp(Math.PI/2,0.15,turn));
   const hands:Hands={L:grip(this.crates[0],4,-0.40,0.30,0),R:grip(this.crates[0],4,0.40,0.30,0)};
   if(turn<0.5)walkP(this.hero,4,{x:walkX,z:0.55,rotY:1.20,expr:"senyum",headYaw:-0.2},ph,hands);
   else P(this.hero,4,{x:-0.45,z:0.55,rotY:0.50,expr:"senyum",headYaw:0.3},hands);
   const ob:Pose={x:0.72,z:0.10,rotY:-0.6,expr:"netral"};P(this.official,4,ob,hips(this.official,ob));
   place(this.table,4,1.05,0,-0.75,-0.12);place(this.plate,4,1.0,0.74,-0.75,0.4);
   camShot(4,30,15,4.35,3.85,1.60,1.72,-0.35,0.05,0.96,0.98,0.25);break;}
  case 22:{show(this.hero,this.official);
   place(this.table,4,0.25,0,-0.25,0.06);
   place(this.scaleP,4,0.15,0.74,-0.30,0.15);
   this.crates[0].scale.setScalar(0.85);place(this.crates[0],4,0.15,1.54,-0.30,0.15);
   P(this.hero,4,{x:-0.62,z:0.30,rotY:0.50,expr:"sedih",lean:0.14,headPitch:0.42,headYaw:0.3},
    {R:V3(-0.28,0.76,0.02),L:localPt(this.hero,{x:-0.62,z:0.30,rotY:0.50},-0.32,0.80,0.04)});
   const push=seg(u,0.3,0.8),moneyPos=V3(lerp(0.58,0.22,push),0.75,0.05);
   place(this.money2,4,moneyPos.x,moneyPos.y,moneyPos.z,0.4);
   const ob:Pose={x:0.78,z:0.05,rotY:-0.6,expr:"serius",lean:0.12,headPitch:0.3};
   P(this.official,4,ob,{L:V3(moneyPos.x+0.05,0.82,0.05),R:localPt(this.official,ob,0.32,0.80,0.04)});
   camShot(4,-32,-17,3.6,4.05,1.52,1.40,0.05,0.02,0.95,0.92,0.1);break;}
  case 23:{show(this.hero,this.bapak,this.ibu,this.teman);
   const scoop=pulse(u,0.1,0.85),net=scoopCycle(-0.55,0.28,scoop);
   P(this.hero,0,{x:-0.55,z:0.28,rotY:0.30,expr:"serius",...CROUCH,y:lerp(-0.02,-0.10,scoop),
    lean:lerp(0.20,0.44,scoop),headPitch:lerp(0.15,0.42,scoop)},net.hands);
   if(scoop<0.55){this.shrimps[0].scale.setScalar(0.55);
    place(this.shrimps[0],0,net.inNet.x,net.inNet.y-0.05,net.inNet.z,-0.4);drips(0,5,0,net.bagTip);}
   if(net.hoop.y<0.42)ripple(0,0,net.hoop.x,net.hoop.z,1.15);
   place(this.buckets[0],0,-1.12,0.53,0.40);
   laugh(this.bapak,0,0.45,-0.15,-0.62);laugh(this.ibu,0,0.85,-0.60,-0.65);laugh(this.teman,0,0.02,-0.78,-0.35);
   camShot(0,36,21,4.5,4.0,1.75,1.58,-0.05,0.0,0.95,0.92,0.2);break;}
  case 24:{show(this.hero,this.official);
   const stop=seg(u,0.25,0.65);
   place(this.crates[0],4,-0.95,0,0.55,0.15);place(this.crates[1],4,-0.95,0.42,0.55,-0.08);
   P(this.hero,4,{x:-0.52,z:0.35,rotY:0.55,expr:"serius",lean:0.05,headYaw:0.35},
    {R:V3(lerp(-0.05,0.10,stop),lerp(0.85,1.18,stop),0.62),L:V3(-0.70,0.86,0.55)});
   place(this.money,4,0.20,0.94,0.48,0.4);
   const ob:Pose={x:0.58,z:0.15,rotY:-0.6,expr:"kaget",lean:-0.05*stop,headYaw:-0.3};
   P(this.official,4,ob,{L:V3(0.20,0.92,0.48),R:localPt(this.official,ob,0.32,0.80,0.04)});
   camShot(4,-22,-38,3.8,3.4,1.45,1.62,-0.05,0.0,0.96,1.0,0.2);break;}
  case 25:{show(this.hero,this.teman);
   const scoop=pulse(u,0.05,0.55),swing=seg(u,0.55,0.88);
   let grip1=V3(lerp(-0.34,-0.50,scoop),lerp(0.68,0.92,scoop),lerp(0.09,0.42,scoop));
   let hoop=V3(lerp(-0.13,-0.16,scoop),lerp(0.79,0.20,scoop),lerp(1.08,1.09,scoop));
   grip1=grip1.lerp(V3(-0.24,0.66,-0.02),swing);hoop=hoop.lerp(V3(0.48,0.84,0.62),swing);
   const net=netHands(0,grip1,hoop);
   P(this.hero,0,{x:-0.55,z:0.25,rotY:lerp(0.30,0.55,swing),expr:"senyum",...CROUCH,
    y:lerp(-0.02,-0.10,scoop)*(1-swing),lean:lerp(0.20,0.44,scoop)*(1-swing)+0.15*swing,
    headPitch:lerp(0.15,0.42,scoop)*(1-swing)+0.22*swing,headYaw:0.15+0.25*swing},net.hands);
   place(this.crates[0],0,0.48,0,0.62,0.12);place(this.crates[1],0,0.48,0.42,0.62,-0.08);
   if(scoop<0.55&&swing<0.85){this.shrimps[0].scale.setScalar(0.55);
    place(this.shrimps[0],0,net.inNet.x,net.inNet.y-0.05,net.inNet.z,-0.4);
    if(scoop<0.4)drips(0,6,0,net.bagTip);}
   if(swing>=0.85){this.shrimps[3].scale.setScalar(0.5);place(this.shrimps[3],0,0.48,0.82,0.62,0.8);}
   if(net.hoop.y<0.42)ripple(0,0,net.hoop.x,net.hoop.z,1.15);
   P(this.teman,0,{x:1.02,z:0.02,rotY:-0.6,expr:"kaget",lean:0.14,headPitch:0.3},
    {L:V3(0.90,0.74,0.50),R:V3(0.92,0.70,0.78)});
   camShot(0,28,44,4.0,4.5,1.38,1.60,0.05,0.08,0.88,0.92,0.3);break;}
  case 26:{show(this.hero,this.bapak,this.ibu,this.youth);
   const hands=holdShrimp(0,0,V3(-0.38,0.90,0.50),-0.95,0.55);
   P(this.hero,0,{x:-0.62,z:0.30,rotY:0.50,expr:"senyum",lean:0.08,headYaw:0.35,headPitch:0.15},hands);
   const bb:Pose={x:0.35,z:0.32,rotY:-0.30,expr:"netral",...KNEEL,lean:0.70,headPitch:0.55,headYaw:-0.15};
   P(this.bapak,0,bb,{R:V3(0.60,0.10,0.80),L:localPt(this.bapak,bb,0.115,0.38,0.34)});
   ripple(0,0,0.60,0.84,0.85);
   place(this.buckets[1],0,1.0,0.74,-0.05);
   const ib:Pose={x:0.82,z:-0.38,rotY:-0.55,expr:"senyum"};
   P(this.ibu,0,ib,{R:V3(1.0,0.74,-0.05),L:localPt(this.ibu,ib,-0.30,0.76,0.04)});
   const yb:Pose={x:0.02,z:-0.72,rotY:-0.30,expr:"netral",...KNEEL,lean:0.25,headPitch:0.35};
   P(this.youth,0,yb,{L:localPt(this.youth,yb,-0.115,0.38,0.34),R:localPt(this.youth,yb,0.115,0.38,0.34)});
   camShot(0,-30,-15,4.4,3.9,1.72,1.55,0.0,0.05,0.94,0.92,0.2);break;}
  case 27:{show(this.hero,this.teman,this.teman2,this.youth,this.youth2,this.bapak);
   const raise=seg(u,0.35,0.75);
   P(this.hero,0,{x:-0.10,z:0.45,rotY:0.10,expr:"senyum",
    armR:[-0.4-raise*1.9+Math.sin(f*0.28)*0.18*raise,0.4,0.2],
    armL:[-0.4-raise*1.9+Math.cos(f*0.28)*0.18*raise,0.4,0.2],headPitch:-0.08*raise});
   const folks:[Person,number,number,number][]=[[this.teman,-0.95,0.05,0.45],[this.teman2,0.75,0.05,-0.45],
    [this.youth,-0.65,-0.65,0.3],[this.youth2,0.45,-0.70,-0.3],[this.bapak,1.15,-0.60,-0.5]];
   folks.forEach(([p,x,z,ry],i)=>P(p,0,{x,z,rotY:ry,expr:"senyum",
    armR:i%2?[0.2,0.3,0.6]:[-0.3-raise*1.8,0.4,0.2],armL:i%2?[-0.3-raise*1.8,0.4,0.2]:[0.2,0.3,0.6]}));
   place(this.buckets[0],0,-0.72,0.53,0.95);place(this.buckets[2],0,0.58,0.53,0.95);
   place(this.crates[0],0,-0.05,0,1.02,0.1);
   camShot(0,18,4,5.3,4.8,1.25,1.45,0.0,0.02,1.02,1.02,0.15);break;}
  case 28:{show(this.hero,this.youth);
   const x=lerp(-1.15,-0.40,seg(u,0,0.6));
   if(u<0.6)walkP(this.hero,0,{x,z:0.35,rotY:1.20,expr:"senyum",headYaw:-0.2},ph);
   else P(this.hero,0,{x,z:0.35,rotY:0.25,expr:"senyum",armR:[-1.15,0.35,0.1],armL:[0.2,0.3,0.5],headYaw:0.35});
   place(this.aerators[0],0,-1.6,0.06,-2.2,0.2);place(this.aerators[1],0,1.7,0.06,-2.5,-0.3);
   place(this.crates[0],0,0.55,0,0.55,0.12);place(this.crates[1],0,0.55,0.42,0.55,-0.08);
   place(this.crates[2],0,1.25,0,0.50,0.3);
   const jx=lerp(1.35,0.95,seg(u,0.1,0.9));
   place(this.crates[2],0,jx-0.48,0.55,-0.35,Math.PI/2);
   walkP(this.youth,0,{x:jx,z:-0.35,rotY:-1.25,expr:"senyum"},ph+2,
    {L:grip(this.crates[2],0,-0.40,0.30,0),R:grip(this.crates[2],0,0.40,0.30,0)});
   camShot(0,-26,-11,5.4,4.9,2.20,1.95,0.05,0.08,0.95,0.95,0.15);break;}
  case 29:{show(this.hero,this.official,this.ibu);
   const give=seg(u,0.35,0.75);
   place(this.money,4,-0.10,0.96,0.50,0.4);
   P(this.hero,4,{x:-0.55,z:0.30,rotY:0.55,expr:"senyum",headYaw:0.35},
    {R:V3(lerp(-0.16,-0.02,give),0.94,0.50),L:localPt(this.hero,{x:-0.55,z:0.30,rotY:0.55},-0.32,0.80,0.04)});
   const ob:Pose={x:0.35,z:0.15,rotY:-0.6,expr:"senyum",headYaw:-0.3};
   P(this.official,4,ob,{L:V3(-0.18,0.94,0.50),R:localPt(this.official,ob,0.32,0.80,0.04)});
   place(this.plate,4,0.92,0.88,-0.10,0.3);
   P(this.ibu,4,{x:0.92,z:-0.55,rotY:-0.35,expr:"senyum",lean:0.10,headPitch:0.25},
    {L:grip(this.plate,4,-0.32,0.04,0),R:grip(this.plate,4,0.32,0.04,0)});
   place(this.table,4,1.15,0,-1.05,-0.12);place(this.plate2,4,1.12,0.74,-1.05,1.8);
   place(this.crates[0],4,-1.15,0,0.60,0.15);place(this.crates[1],4,-1.15,0.42,0.60,-0.08);
   camShot(4,26,41,4.1,3.65,1.65,1.48,0.0,0.02,0.96,0.94,0.15);break;}
  case 30:{show(this.hero,this.official,this.teman2);
   const lift=seg(u,0.2,0.65);
   place(this.cert,4,-0.35,1.52+lift*0.30,-2.48,0.08);
   P(this.hero,4,{x:-0.35,y:0.37,z:-2.95,rotY:0.12,expr:"senyum",headPitch:-0.05},
    {L:grip(this.cert,4,-0.26,-0.18,0),R:grip(this.cert,4,0.26,-0.18,0)});
   const apart=0.17*Math.abs(Math.sin(f*0.35));
   const ob:Pose={x:0.55,y:0.37,z:-3.10,rotY:-0.45,expr:"senyum",headYaw:-0.3};
   P(this.official,4,ob,{L:localPt(this.official,ob,-0.05-apart,1.05,0.40),
    R:localPt(this.official,ob,0.05+apart,1.05,0.40)});
   place(this.table,4,1.25,0.37,-3.20,0.05);place(this.trophy,4,1.25,1.11,-3.20);
   P(this.teman2,4,{x:1.0,z:0.15,rotY:0.35,expr:"senyum",armR:[-1.7+Math.sin(f*0.30)*0.25,0.35,0.25],armL:[0.2,0.3,0.5]});
   camShot(4,-24,-9,3.9,3.5,1.50,1.70,-0.10,-0.05,1.22,1.28,-1.55);break;}
  case 31:{show(this.hero,this.youth,this.youth2,this.ibu);
   place(this.book,0,-0.38,0.92,0.62,0.4,-0.55);
   P(this.hero,0,{x:-0.72,z:0.35,rotY:0.55,expr:"senyum",lean:0.10,headYaw:0.35,
    armR:[-1.10+Math.sin(u*Math.PI*2.5)*0.18,0.35,0.3]},
    {L:grip(this.book,0,0,-0.02,0)});
   const yb:Pose={x:0.30,z:0.32,rotY:-0.30,expr:"senyum",...KNEEL,lean:0.70,headPitch:0.55};
   P(this.youth,0,yb,{R:V3(0.58,0.10,0.80),L:localPt(this.youth,yb,0.115,0.38,0.34)});
   ripple(0,0,0.58,0.84,0.85);
   place(this.buckets[3],0,1.02,0.74,-0.10);
   const y2:Pose={x:0.85,z:-0.42,rotY:-0.55,expr:"senyum"};
   P(this.youth2,0,y2,{R:V3(1.02,0.74,-0.10),L:localPt(this.youth2,y2,-0.30,0.76,0.04)});
   const ih=holdShrimp(1,0,V3(-0.05,0.86,-0.28),-0.9,0.45);
   P(this.ibu,0,{x:-0.05,z:-0.75,rotY:-0.25,expr:"senyum",headPitch:0.25},ih);
   camShot(0,33,18,4.5,4.0,1.68,1.52,-0.05,0.0,0.94,0.92,0.15);break;}
  case 32:{show(this.hero,this.teman,this.teman2,this.youth);
   const x=lerp(-1.10,-0.50,seg(u,0,0.7));
   if(u<0.7)walkP(this.hero,4,{x,z:0.65,rotY:1.20,expr:"senyum",armR:[-0.7,0.35,0.3],headYaw:-0.2},ph);
   else P(this.hero,4,{x,z:0.65,rotY:0.45,expr:"senyum",armR:[-1.10,0.35,0.2],armL:[0.2,0.3,0.5],headYaw:0.35});
   place(this.tableLow,4,0.55,0,-0.55,0.08);
   place(this.plate,4,0.35,0.42,-0.55,0.4);place(this.plate2,4,0.80,0.42,-0.60,1.8);
   P(this.teman,4,{x:0.30,z:-1.28,rotY:-0.10,expr:"senyum",...FLOOR,lean:0.16,headPitch:0.38},
    {L:V3(0.12,0.47,-0.84),R:V3(0.48,0.47,-0.84)});
   P(this.teman2,4,{x:0.92,z:-1.28,rotY:-0.20,expr:"senyum",...FLOOR,lean:0.16,headPitch:0.34},
    {L:V3(0.74,0.47,-0.84),R:V3(1.08,0.47,-0.84)});
   const yb:Pose={x:1.08,z:0.12,rotY:-0.65,expr:"kaget"};
   P(this.youth,4,yb,hips(this.youth,yb));
   place(this.crates[0],4,-1.25,0,0.60,0.2);
   camShot(4,-28,-13,4.65,4.15,1.85,1.62,0.05,0.08,0.85,0.86,-0.1);break;}
  case 33:{show(this.hero,this.teman,this.teman2,this.youth,this.ibu,this.bapak);
   const wave=seg(u,0.3,0.7);
   const hands=holdShrimp(0,0,V3(-0.10,1.0+wave*0.16,0.55),-0.95,0.58);
   P(this.hero,0,{x:-0.10,z:0.42,rotY:0.10,expr:"senyum",headPitch:-0.06*wave},hands);
   const folks:[Person,number,number,number,boolean][]=[[this.teman,-0.95,0.10,0.42,true],
    [this.teman2,0.78,0.10,-0.42,false],[this.youth,-0.68,-0.62,0.3,true],
    [this.ibu,0.48,-0.68,-0.3,false],[this.bapak,1.18,-0.58,-0.5,true]];
   folks.forEach(([p,x,z,ry,right],i)=>P(p,0,{x,z,rotY:ry,expr:"senyum",
    armR:right?[-0.3-wave*1.9+Math.sin(f*0.30+i)*0.20*wave,0.4,0.2]:[0.2,0.3,0.6],
    armL:right?[0.2,0.3,0.6]:[-0.3-wave*1.9+Math.cos(f*0.30+i)*0.20*wave,0.4,0.2]}));
   place(this.crates[0],0,-0.72,0,0.95,0.12);
   place(this.buckets[0],0,0.72,0.53,0.92);place(this.buckets[2],0,-1.30,0.53,0.85);
   camShot(0,-20,-5,4.2,4.7,1.70,2.0,0.0,0.02,1.0,1.02,0.15);break;}
  default:{show(this.hero);P(this.hero,zone,{expr:"netral"});
   camShot(zone,0,16,4.2,3.7,1.6,1.75,0,0,1.0,1.0,0.2);break;}
  }
 }
}
