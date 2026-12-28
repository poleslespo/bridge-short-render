// Ep.47 Udang Air Tawar Cisayong — 3D sungguhan, aksi berfase sebab-akibat.
// KAMERA SELALU HIDUP (aturan Rangga 28 Des 18.26):
// peta kamera per beat — azimuth 3/4 kiri/kanan, over-shoulder, low/high
// angle ringan, side profile pungut/tanam, ECU prop/karung/tangan/sampah,
// wide establishing maks 3 (beat 5/23/33), skala berganti tiap beat
// (medium 45-60%, CU maks ~65% kepala utuh, wide 36-42%), gerakan bermakna
// (dolly/push reveal, pan aliran sungai, tilt sampah/mata air, arc kecil
// saat kerja, track samping menyusuri sungai). Hard cut antar beat, sumbu
// dijaga, kamera tidak goyang/filler. Audio/naskah/caption tidak diubah.
import * as THREE from "three";
import { Person, Pose, lerp, seg, pulse, mat, mesh, V3, canvasTex, clothTex, matTex, limbBetween, tube, clamp01, ease, noiseBump, bumpTex, skyEnvTex } from "./people";
// ===== V3 RENDER "12 kata Ngertive" (padanan teknik three.js, bukan prompt AI) =====
// 1 displacement geometri 2 bump mapping 3 roughness/metalness per material
// 4 gelombang air 5 air bening transparan 6 soft shadow PCFSoft
// 7 caustics dasar sungai 8 translucency daun (emissive lembut)
// 9 pantulan langit (envmap gradien) 10 kabut volumetrik padanan (fog+mist)
// 11 buih emissive halus 12 ACES tone mapping + AO kontak.
// Kamera/aksi/naskah/audio/caption/lip-sync TIDAK diubah dari V2.
const hash2=(x:number,y:number)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
// geser vertex sepanjang arah dari pusat dgn noise hash posisi (deterministik,
// vertex duplikat di posisi sama dapat geseran sama -> tidak sobek)
function displace(geo:THREE.BufferGeometry,amp:number,freq=3,seedOff=0){
  const pa=geo.attributes.position as THREE.BufferAttribute; const v=new THREE.Vector3();
  for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i);
    const n=hash2(Math.round(v.x*freq*10)/10+seedOff,Math.round((v.y+v.z)*freq*10)/10-seedOff)
      +0.5*hash2(Math.round(v.z*freq*23)/10-seedOff,Math.round(v.x*freq*23)/10+seedOff);
    const d=(n/1.5-0.5)*2*amp; const len=v.length()||1;
    pa.setXYZ(i,v.x+v.x/len*d,v.y+v.y/len*d,v.z+v.z/len*d);}
  geo.computeVertexNormals(); return geo;
}
const rockBump=()=>noiseBump("batu-kali",3,3,1100,3200);
// batu kali bervolume tidak polos (1) + bump retak (2); basah=mengkilap (3)
function rock(r:number,x:number,y:number,z:number,sy=0.68,wet=false,seedOff=0){
  const geo=displace(new THREE.IcosahedronGeometry(r,1),r*0.20,2.2/r,seedOff);
  const m=mesh(geo,mat(wet?"#6f6a62":"#8a8178",wet?0.30:0.92,
    {flatShading:true,bumpMap:rockBump(),bumpScale:0.35,
     ...(wet?{envMap:skyEnvTex(),envMapIntensity:0.7}:{})}),x,y,z);
  m.scale.y=sy; m.rotation.y=seedOff*1.7; return m;
}
function pebbleTex(){return canvasTex("dasar-sungai",256,256,(c,w,h)=>{
  c.fillStyle="#5d6a5e";c.fillRect(0,0,w,h);
  const cols=["#8a8178","#6f675e","#9c938a","#7d7469","#a89a86","#5f7263"];
  for(let i=0;i<420;i++){c.fillStyle=cols[i%6];c.beginPath();
    c.ellipse(hash2(i,3)*w,hash2(i,7)*h,5+hash2(i,11)*13,4+hash2(i,13)*8,hash2(i,17)*3,0,7);c.fill();
    c.fillStyle="rgba(255,255,255,0.16)";c.beginPath();
    c.ellipse(hash2(i,3)*w-2,hash2(i,7)*h-2,3+hash2(i,11)*6,2+hash2(i,13)*4,0,0,7);c.fill();}
},7,2);}
function causticTex(){return canvasTex("caustics",256,256,(c,w,h)=>{
  c.clearRect(0,0,w,h);c.strokeStyle="rgba(210,240,255,0.85)";c.lineWidth=2;
  for(let i=0;i<46;i++){c.beginPath();
    const cx=hash2(i,21)*w,cy=hash2(i,23)*h,r=9+hash2(i,29)*26;
    for(let a=0;a<=6;a++){const t=a/6*Math.PI*2,rr=r*(0.72+hash2(i*7+a,31)*0.55);
      const px=cx+Math.cos(t)*rr,py=cy+Math.sin(t)*rr*0.62;
      a===0?c.moveTo(px,py):c.lineTo(px,py);}
    c.closePath();c.stroke();}
},6,2);}
function foamTex(){return canvasTex("buih",128,128,(c,w,h)=>{
  c.clearRect(0,0,w,h);
  for(let i=0;i<70;i++){const x=14+hash2(i,41)*(w-28),y=20+hash2(i,43)*(h-40),r=3+hash2(i,47)*11;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,"rgba(255,255,255,0.85)");g.addColorStop(1,"rgba(255,255,255,0)");
    c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill();}
});}
function aoTex(){return canvasTex("ao-kontak",128,128,(c,w,h)=>{
  const g=c.createRadialGradient(64,64,4,64,64,62);
  g.addColorStop(0,"rgba(20,26,16,0.55)");g.addColorStop(0.65,"rgba(20,26,16,0.28)");g.addColorStop(1,"rgba(20,26,16,0)");
  c.fillStyle=g;c.fillRect(0,0,w,h);});}
function mistTex(){return canvasTex("kabut",64,128,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,"rgba(238,246,250,0)");g.addColorStop(0.45,"rgba(238,246,250,0.85)");
  g.addColorStop(0.8,"rgba(238,246,250,0.45)");g.addColorStop(1,"rgba(238,246,250,0)");
  c.fillStyle=g;c.fillRect(0,0,w,h);});}
const woodBump=()=>bumpTex("serat-kayu",256,256,(c,w,h)=>{c.fillStyle="#808080";c.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=3){const g=85+Math.floor(75*Math.abs(Math.sin(y*0.5+Math.sin(y*0.07)*3)));
    c.fillStyle=`rgb(${g},${g},${g})`;c.fillRect(0,y,w,2);}},2,1);
import { house, tree, bush, certificate, phone, bag, simpleChair, motor, moneyStack } from "./world";
import { beatLocal } from "./timing";
import { LIP_OPEN, LIP_W } from "./lipsync";

const ZX = [0, 30, 60, 90, 120];
function blob(r:number,color:string,x:number,y:number,z:number,sy=0.85){
  const b=mesh(new THREE.SphereGeometry(r,14,10),mat(color,0.95),x,y,z); b.scale.y=sy; return b;
}
function sackProp(color="#e8e0cc",fill=0.6){
  const g=new THREE.Group();
  const body=mesh(new THREE.CylinderGeometry(0.21,0.26,0.52,16,3,true),mat(color,1.0,{side:THREE.DoubleSide,bumpMap:noiseBump("karung",5,3,500,4200),bumpScale:0.16}),0,0.26,0);
  body.scale.z=0.82; g.add(body);
  const bottom=mesh(new THREE.CylinderGeometry(0.26,0.24,0.05,16),mat(color,0.95),0,0.025,0); bottom.scale.z=0.82; g.add(bottom);
  const rim=mesh(new THREE.TorusGeometry(0.21,0.028,8,20),mat("#c9b088",0.9),0,0.52,0,false);
  rim.rotation.x=Math.PI/2; rim.scale.set(1,0.82,1); g.add(rim);
  const stripe=mesh(new THREE.CylinderGeometry(0.235,0.25,0.09,16,1,true),mat("#a8845c",0.95,{side:THREE.DoubleSide}),0,0.30,0,false);
  stripe.scale.z=0.83; g.add(stripe);
  const cols=["#3a9ad9","#e86a2a","#f0c94a","#d63a2e","#7ac74f"];
  for(let i=0;i<6;i++){const t=blob(0.075,cols[i%5],Math.cos(i*2.2)*0.11,0.44+fill*0.12+(i%3)*0.03,Math.sin(i*2.2)*0.08,0.8);g.add(t);}
  for(const sx of[-1,1]){const h=mesh(new THREE.TorusGeometry(0.09,0.018,6,14,Math.PI),mat("#8a6a42",0.9),sx*0.20,0.52,0,false);h.rotation.z=sx*0.4;g.add(h);}
  return g;
}
function bottleProp(color="#3a9ad9"){
  const g=new THREE.Group();
  const b=mesh(new THREE.CylinderGeometry(0.055,0.06,0.24,12),mat(color,0.16,{transparent:true,opacity:0.82,envMap:skyEnvTex(),envMapIntensity:0.9}),0,0.12,0,false);g.add(b);
  g.add(mesh(new THREE.CylinderGeometry(0.022,0.045,0.07,10),mat(color,0.4),0,0.275,0,false));
  g.add(mesh(new THREE.CylinderGeometry(0.026,0.026,0.035,10),mat("#d63a2e",0.6),0,0.325,0,false));
  const lab=mesh(new THREE.CylinderGeometry(0.062,0.062,0.08,12,1,true),mat("#f6f2e8",0.8,{side:THREE.DoubleSide}),0,0.12,0,false);g.add(lab);
  return g;
}
function trashBagProp(color="#2b2e33"){
  const g=new THREE.Group(); const b=blob(0.17,color,0,0.15,0,0.9); b.scale.x=1.15; g.add(b);
  g.add(mesh(new THREE.ConeGeometry(0.07,0.14,8),mat(color,0.9),0.03,0.34,0,false));
  return g;
}
function seedlingProp(){
  const g=new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.09,0.07,0.14,12),mat("#2b2e33",0.9),0,0.07,0,false));
  g.add(mesh(new THREE.CylinderGeometry(0.018,0.026,0.34,8),mat("#6b4a2e",0.95),0,0.30,0,false));
  const cols=["#3f8434","#4c9440","#5aa64a","#67b356"];
  for(let i=0;i<7;i++){const l=blob(0.11,cols[i%4],Math.cos(i*0.95)*0.12,0.48+(i%3)*0.07,Math.sin(i*0.95)*0.10,0.55);
    (l.material as THREE.MeshStandardMaterial).roughness=0.5;
    (l.material as THREE.MeshStandardMaterial).emissive=new THREE.Color(0x2e6b1e);
    (l.material as THREE.MeshStandardMaterial).emissiveIntensity=0.38;
    l.rotation.z=Math.cos(i)*0.5;g.add(l);}
  return g;
}
function youngTree(sc=1){
  const g=new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.045,0.075,0.9,10),mat("#6b4a2e",0.95,{bumpMap:noiseBump("kulit-muda",3,2,900,2000),bumpScale:0.3}),0,0.45,0));
  const cols=["#3f8434","#4c9440","#5aa64a","#67b356"];
  for(let i=0;i<10;i++){const a=i*2.4,r=0.16+(i%4)*0.10;
    const l=blob(0.24+(i%3)*0.06,cols[i%4],Math.cos(a)*r,1.05+(i%4)*0.16,Math.sin(a)*r*0.8,0.85);
    (l.material as THREE.MeshStandardMaterial).roughness=0.58;
    (l.material as THREE.MeshStandardMaterial).emissive=new THREE.Color(0x245c18);
    (l.material as THREE.MeshStandardMaterial).emissiveIntensity=0.26;
    g.add(l);}
  g.scale.setScalar(sc); return g;
}
function wateringCan(){
  const g=new THREE.Group(); const m=mat("#2e7d6b",0.38,{metalness:0.55,envMap:skyEnvTex(),envMapIntensity:0.8});
  g.add(mesh(new THREE.CylinderGeometry(0.14,0.16,0.26,14),m,0,0.13,0,false));
  const sp=tube(0.028,m); limbBetween(sp,V3(0.12,0.16,0),V3(0.38,0.30,0)); g.add(sp);
  g.add(mesh(new THREE.ConeGeometry(0.07,0.09,12),m,0.42,0.32,0,false));
  const h=mesh(new THREE.TorusGeometry(0.11,0.02,6,16,Math.PI),m,-0.05,0.27,0,false); g.add(h);
  return g;
}
function shovelProp(){
  const g=new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.022,0.022,0.85,8),mat("#8a6a42",0.9),0,0.42,0,false));
  const blade=mesh(new THREE.ConeGeometry(0.11,0.30,10),mat("#aeb6bf",0.28,{metalness:0.85,envMap:skyEnvTex(),envMapIntensity:1.0}),0,-0.10,0,false);
  blade.scale.z=0.35; blade.rotation.x=Math.PI; g.add(blade);
  const grip=mesh(new THREE.TorusGeometry(0.07,0.018,6,14,Math.PI),mat("#5d4630",0.9),0,0.85,0,false); g.add(grip);
  return g;
}
function benchProp(){
  const g=new THREE.Group(); const wood=mat("#8a6a42",0.85,{bumpMap:woodBump(),bumpScale:0.2});
  for(let i=0;i<3;i++)g.add(mesh(new THREE.BoxGeometry(1.5,0.05,0.13),wood,0,0.47,-0.16+i*0.16));
  for(let i=0;i<2;i++){const b=mesh(new THREE.BoxGeometry(1.5,0.12,0.04),wood,0,0.72+i*0.24,-0.26-i*0.03);b.rotation.x=-0.15;g.add(b);}
  for(const sx of[-0.65,0.65]){g.add(mesh(new THREE.BoxGeometry(0.07,0.47,0.07),mat("#5d4630",0.9),sx,0.235,0.18));g.add(mesh(new THREE.BoxGeometry(0.07,0.95,0.07),mat("#5d4630",0.9),sx,0.47,-0.24));}
  return g;
}
function tableProp(w=1.4){
  const g=new THREE.Group(); const wood=mat("#966f42",0.82,{bumpMap:woodBump(),bumpScale:0.2});
  g.add(mesh(new THREE.BoxGeometry(w,0.06,0.68),wood,0,0.74,0,true,true));
  for(const sx of[-1,1])for(const sz of[-0.27,0.27])g.add(mesh(new THREE.BoxGeometry(0.07,0.74,0.07),mat("#6b4a2e",0.9),sx*(w/2-0.08),0.37,sz));
  return g;
}
function trophyProp(){
  const g=new THREE.Group(); const gold=mat("#e8c95a",0.24,{metalness:0.85,envMap:skyEnvTex(),envMapIntensity:1.2});
  g.add(mesh(new THREE.CylinderGeometry(0.16,0.09,0.26,16,1,true),mat("#e8c95a",0.3,{metalness:0.75,side:THREE.DoubleSide}),0,0.42,0,false));
  g.add(mesh(new THREE.CylinderGeometry(0.035,0.035,0.16,10),gold,0,0.22,0,false));
  g.add(mesh(new THREE.BoxGeometry(0.24,0.07,0.24),mat("#5d4630",0.8),0,0.035,0,false));
  for(const sx of[-1,1]){const h=mesh(new THREE.TorusGeometry(0.09,0.018,6,16,Math.PI),gold,sx*0.16,0.44,0,false);h.rotation.z=sx*Math.PI/2;g.add(h);}
  return g;
}
function batProp(){
  const g=new THREE.Group(); const m=mat("#4a3428",0.9);
  const body=blob(0.11,"#5d4030",0,0,0,0.9); body.scale.z=1.3; g.add(body);
  g.add(blob(0.075,"#5d4030",0,0.05,0.13,1));
  for(const sx of[-1,1])g.add(mesh(new THREE.ConeGeometry(0.03,0.09,6),m,sx*0.05,0.14,0.12,false));
  return g;
}
// ===== Prop khas Ep.47: udang galah capit panjang, ikan, jaring, ember =====
function shrimpProp(sc=1, tint="#7a9a6a"){
  const g=new THREE.Group();
  const shell=mat(tint,0.32,{envMap:skyEnvTex(),envMapIntensity:0.55,bumpMap:noiseBump("cangkang-udang",4,2,900,2400),bumpScale:0.14});
  const shell2=mat("#5d7d52",0.36,{envMap:skyEnvTex(),envMapIntensity:0.45});
  const clawM=mat("#3e6b8a",0.30,{envMap:skyEnvTex(),envMapIntensity:0.7});
  // ruas badan melengkung (kepala di +x)
  for(let i=0;i<6;i++){
    const t=i/5, x=0.30-i*0.115, y=0.16+Math.sin(t*Math.PI)*0.055-t*0.05;
    const segm=mesh(new THREE.SphereGeometry(0.105-t*0.038,16,12),i%2?shell2:shell,x,y,0);
    segm.scale.set(1.05,0.92,0.82); segm.rotation.z=0.18-t*0.35; g.add(segm);
  }
  // kepala + rostrum bergerigi + mata tangkai
  const head=mesh(new THREE.SphereGeometry(0.115,16,12),shell,0.40,0.185,0); head.scale.set(1.25,0.95,0.85); g.add(head);
  const ros=mesh(new THREE.ConeGeometry(0.028,0.24,8),shell2,0.58,0.225,0,false); ros.rotation.z=-Math.PI/2+0.18; g.add(ros);
  for(const sz of[-1,1]){
    const stalk=tube(0.012,shell2); limbBetween(stalk,V3(0.46,0.24,sz*0.05),V3(0.55,0.32,sz*0.09)); g.add(stalk);
    g.add(mesh(new THREE.SphereGeometry(0.026,10,8),mat("#1c1c22",0.18,{envMap:skyEnvTex(),envMapIntensity:1.2}),0.56,0.33,sz*0.095,false));
    // antena panjang melengkung ke belakang
    let prev=V3(0.50,0.22,sz*0.04);
    for(let i=1;i<=5;i++){const p=V3(0.50-i*0.20,0.22+Math.sin(i*0.7)*0.07+i*0.018,sz*(0.04+i*0.055));
      const a=tube(0.007-i*0.0008,mat("#c9b088",0.6)); limbBetween(a,prev,p); g.add(a); prev=p;}
    // capit panjang khas galah: lengan biru + capit
    const arm1=tube(0.026,clawM); limbBetween(arm1,V3(0.38,0.12,sz*0.09),V3(0.72,0.07,sz*0.20)); g.add(arm1);
    const arm2=tube(0.021,clawM); limbBetween(arm2,V3(0.72,0.07,sz*0.20),V3(1.02,0.09,sz*0.26)); g.add(arm2);
    const palm=mesh(new THREE.SphereGeometry(0.055,12,10),clawM,1.08,0.095,sz*0.27,false); palm.scale.set(1.7,0.75,0.7); palm.rotation.y=-sz*0.25; g.add(palm);
    for(const fo of[-0.028,0.028]){const fing=mesh(new THREE.ConeGeometry(0.016,0.17,8),clawM,1.24,0.095,sz*0.27+fo,false);
      fing.rotation.z=-Math.PI/2; fing.rotation.y=fo*4; g.add(fing);}
    // kaki jalan
    for(let i=0;i<4;i++){const leg=tube(0.010,shell2);
      limbBetween(leg,V3(0.30-i*0.11,0.10,sz*0.07),V3(0.34-i*0.13,0.0,sz*0.17)); g.add(leg);}
  }
  // kipas ekor
  for(let i=-2;i<=2;i++){const fan=mesh(new THREE.SphereGeometry(0.085,12,8),shell2,-0.34,0.10,i*0.055,false);
    fan.scale.set(1.25,0.28,0.55); fan.rotation.y=i*0.30; g.add(fan);}
  g.scale.setScalar(sc); return g;
}
function fishProp(sc=1,color="#c8a24a"){
  const g=new THREE.Group(); const m=mat(color,0.28,{metalness:0.35,envMap:skyEnvTex(),envMapIntensity:0.8,bumpMap:noiseBump("sisik",6,3,1200,2600),bumpScale:0.12});
  const body=mesh(new THREE.SphereGeometry(0.16,18,12),m,0,0.16,0); body.scale.set(1.65,0.85,0.42); g.add(body);
  const tail=mesh(new THREE.ConeGeometry(0.13,0.24,10),m,-0.33,0.16,0,false); tail.scale.z=0.25; tail.rotation.z=Math.PI/2; g.add(tail);
  const fin=mesh(new THREE.ConeGeometry(0.09,0.16,8),m,-0.02,0.32,0,false); fin.scale.z=0.22; g.add(fin);
  for(const sz of[-1,1])g.add(mesh(new THREE.SphereGeometry(0.022,10,8),mat("#1c1c22",0.2),0.19,0.20,sz*0.058,false));
  g.scale.setScalar(sc); return g;
}
function netProp(){
  const g=new THREE.Group();
  const hoop=mesh(new THREE.TorusGeometry(0.34,0.022,8,28),mat("#8a6a42",0.85),0,0.34,0,false); g.add(hoop);
  const netM=new THREE.MeshStandardMaterial({map:canvasTex("jaring",128,128,(c,w,h)=>{
    c.clearRect(0,0,w,h);c.strokeStyle="rgba(240,240,230,0.9)";c.lineWidth=2;
    for(let i=-8;i<16;i++){c.beginPath();c.moveTo(i*16,0);c.lineTo(i*16+h,h);c.stroke();
      c.beginPath();c.moveTo(i*16+h,0);c.lineTo(i*16,h);c.stroke();}},3,3),
    transparent:true,opacity:0.75,side:THREE.DoubleSide,roughness:0.7,depthWrite:false});
  const bag=mesh(new THREE.ConeGeometry(0.33,0.55,20,4,true),netM,0,0.06,0,false); bag.rotation.x=Math.PI; g.add(bag);
  const handle=mesh(new THREE.CylinderGeometry(0.022,0.026,0.85,8),mat("#8a6a42",0.9),0,-0.55,0,false); g.add(handle);
  return g;
}
function bucketProp(color="#2e6da4"){
  const g=new THREE.Group(); const m=mat(color,0.42,{envMap:skyEnvTex(),envMapIntensity:0.5,bumpMap:noiseBump("ember",4,2,600,2000),bumpScale:0.08});
  g.add(mesh(new THREE.CylinderGeometry(0.20,0.155,0.34,18,1,true),mat(color,0.42,{side:THREE.DoubleSide}),0,0.17,0));
  g.add(mesh(new THREE.CylinderGeometry(0.155,0.155,0.03,18),m,0,0.015,0,false));
  const rim=mesh(new THREE.TorusGeometry(0.20,0.018,8,24),m,0,0.34,0,false); rim.rotation.x=Math.PI/2; g.add(rim);
  const water=mesh(new THREE.CircleGeometry(0.185,20),mat("#3a8ab8",0.12,{transparent:true,opacity:0.82,envMap:skyEnvTex(),envMapIntensity:0.9}),0,0.30,0,false);
  water.rotation.x=-Math.PI/2; g.add(water);
  const h=mesh(new THREE.TorusGeometry(0.19,0.013,6,20,Math.PI),mat("#5a6169",0.4,{metalness:0.6}),0,0.34,0,false); g.add(h);
  return g;
}
function crateProp(){
  const g=new THREE.Group(); const m=mat("#2e7d6b",0.6,{bumpMap:noiseBump("krat",5,3,700,2200),bumpScale:0.12});
  g.add(mesh(new THREE.BoxGeometry(0.78,0.05,0.52),m,0,0.025,0));
  for(const sz of[-1,1])for(let i=0;i<3;i++)g.add(mesh(new THREE.BoxGeometry(0.78,0.07,0.035),m,0,0.11+i*0.13,sz*0.245,false));
  for(const sx of[-1,1])for(let i=0;i<3;i++)g.add(mesh(new THREE.BoxGeometry(0.035,0.07,0.52),m,sx*0.375,0.11+i*0.13,0,false));
  for(let i=0;i<5;i++){const s=shrimpProp(0.42,i%2?"#8aa87a":"#7a9a6a");s.position.set(-0.24+(i%3)*0.24,0.34,-0.12+Math.floor(i/3)*0.24);s.rotation.y=i*1.25;g.add(s);}
  return g;
}
function scaleProp(){
  const g=new THREE.Group(); const steel=mat("#aeb6bf",0.28,{metalness:0.8,envMap:skyEnvTex(),envMapIntensity:0.9});
  g.add(mesh(new THREE.BoxGeometry(0.42,0.09,0.34),mat("#b84a3a",0.55),0,0.045,0));
  g.add(mesh(new THREE.CylinderGeometry(0.028,0.028,0.52,10),steel,0,0.34,0,false));
  const dial=mesh(new THREE.CylinderGeometry(0.16,0.16,0.05,24),mat("#f6f2e8",0.5),0,0.52,0.02,false); dial.rotation.x=Math.PI/2; g.add(dial);
  const needle=mesh(new THREE.BoxGeometry(0.016,0.13,0.012),mat("#d63a2e",0.5),0.03,0.55,0.055,false); needle.rotation.z=-0.7; g.add(needle);
  const pan=mesh(new THREE.CylinderGeometry(0.30,0.20,0.07,22,1,true),mat("#c8ccd2",0.3,{metalness:0.75,side:THREE.DoubleSide}),0,0.78,0,false); g.add(pan);
  return g;
}
function plateShrimp(){
  const g=new THREE.Group();
  const plate=mesh(new THREE.CylinderGeometry(0.34,0.22,0.05,24),mat("#f6f2e8",0.35,{envMap:skyEnvTex(),envMapIntensity:0.6}),0,0.025,0,false); g.add(plate);
  for(let i=0;i<4;i++){const s=shrimpProp(0.40,"#e87a4a");s.position.set(-0.10+(i%2)*0.20,0.06,-0.10+Math.floor(i/2)*0.20);s.rotation.y=i*1.5;g.add(s);}
  const garnish=blob(0.09,"#4c9440",0.16,0.08,0.14,0.5); g.add(garnish);
  return g;
}
function bookProp(){const g=new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.36,0.055,0.48),mat("#31517d",0.8),0,0.03,0,false));
  g.add(mesh(new THREE.BoxGeometry(0.33,0.045,0.45),mat("#f6f2e8",0.9),0.012,0.045,0,false));
  return g;}
function seedBag(){
  const g=new THREE.Group();
  const bagM=mat("#bfe0ea",0.18,{transparent:true,opacity:0.55,envMap:skyEnvTex(),envMapIntensity:0.9,side:THREE.DoubleSide});
  const b=mesh(new THREE.SphereGeometry(0.24,18,14),bagM,0,0.26,0,false); b.scale.set(1,1.15,0.8); g.add(b);
  const water=mesh(new THREE.SphereGeometry(0.215,16,12),mat("#3a8ab8",0.15,{transparent:true,opacity:0.65}),0,0.22,0,false);
  water.scale.set(1,1.05,0.75); g.add(water);
  for(let i=0;i<9;i++){const s=shrimpProp(0.16,"#9ab88a");s.position.set(Math.cos(i*2.4)*0.11,0.14+(i%3)*0.11,Math.sin(i*2.4)*0.07);s.rotation.y=i*1.7;g.add(s);}
  const knot=mesh(new THREE.ConeGeometry(0.07,0.14,10),bagM,0,0.58,0,false); g.add(knot);
  return g;
}
function aeratorProp(){
  const g=new THREE.Group(); const m=mat("#e8b13c",0.5,{bumpMap:noiseBump("kincir",4,2,600,2000),bumpScale:0.1});
  const frame=mesh(new THREE.BoxGeometry(0.95,0.10,0.42),mat("#5a6169",0.45,{metalness:0.5}),0,0.16,0,false); g.add(frame);
  for(const sx of[-0.34,0.34]){const fl=mesh(new THREE.CylinderGeometry(0.11,0.11,0.62,12),mat("#31517d",0.55),sx,0.10,0,false);fl.rotation.x=Math.PI/2;g.add(fl);}
  return g;
}

export class Scene3d{
  root=new THREE.Group();
  hero:Person; ibu:Person; bapak:Person; teman:Person; teman2:Person; youth:Person; youth2:Person; official:Person;
  all:Person[]; zones:THREE.Group[]=[];
  shrimps=[shrimpProp(0.58,"#5d8a52"),shrimpProp(0.52,"#6a9a5e"),shrimpProp(0.72,"#5d8a52"),shrimpProp(0.46,"#7aa86e"),shrimpProp(0.55,"#5d8a52"),shrimpProp(0.95,"#4e7d46")];
  fishes=[fishProp(1),fishProp(0.85,"#7ab8c8"),fishProp(0.75,"#e8b13c")];
  buckets=[bucketProp("#2e6da4"),bucketProp("#d63a2e"),bucketProp("#2e7d6b"),bucketProp("#e8b13c")];
  crates=[crateProp(),crateProp(),crateProp()];
  net=netProp(); scaleP=scaleProp(); plate=plateShrimp(); plate2=plateShrimp();
  seed=seedBag(); seed2=seedBag(); book=bookProp(); cert=certificate(); trophy=trophyProp();
  table=tableProp(1.5); table2=tableProp(1.2); bench=benchProp(); chair=simpleChair("#2e7d6b");
  money=moneyStack(5); bagP=bag("#31517d"); phoneP=phone();
  motorP=motor("#c0392b"); aerators=[aeratorProp(),aeratorProp()];
  sack=sackProp("#e8e0cc",0.6);
  drops:THREE.Mesh[]=[]; bubbles:THREE.Mesh[]=[];
  waterMats:THREE.MeshStandardMaterial[]=[]; waterSurfs:{m:THREE.Mesh;amp:number;ph:number}[]=[];
  causticMats:THREE.MeshBasicMaterial[]=[]; foamItems:{m:THREE.Mesh;bx:number;sp:number;ph:number}[]=[];
  pondShrimps:{g:THREE.Group;bx:number;bz:number;ph:number}[]=[];
  sun!:THREE.DirectionalLight; props:THREE.Object3D[]=[];
  constructor(){
    const sun=new THREE.DirectionalLight(0xfff2d8,2.6);
    sun.position.set(7,11,6); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:2,far:34});
    sun.shadow.bias=-0.0003; sun.shadow.normalBias=0.025; sun.shadow.radius=6;
    this.sun=sun;
    this.root.add(new THREE.HemisphereLight(0xbfe0f5,0x6a7a4e,0.90),sun,sun.target);
    const sky=new THREE.Mesh(new THREE.SphereGeometry(120,24,14),new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,fog:false,
      uniforms:{top:{value:new THREE.Color(0x4a90d9)},mid:{value:new THREE.Color(0x9ec9ec)},bot:{value:new THREE.Color(0xe6f2f8)}},
      vertexShader:"varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader:"uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.75,h)):mix(bot,mid,smoothstep(-0.05,0.25,h)); gl_FragColor=vec4(c,1.0); }",
    }));
    sky.position.x=60; this.root.add(sky);
    this.buildZones(); this.addContactAO();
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
    for(let i=0;i<12;i++){const d=mesh(new THREE.SphereGeometry(0.022,8,6),mat("#7ac4e8",0.25,{transparent:true,opacity:0.85}),0,0,0,false);d.scale.y=1.6;this.drops.push(d);}
    for(let i=0;i<16;i++){const b=mesh(new THREE.SphereGeometry(0.02+(i%3)*0.012,10,8),
      mat("#dff4ff",0.1,{transparent:true,opacity:0.55,envMap:skyEnvTex(),envMapIntensity:1.1}),0,0,0,false);this.bubbles.push(b);}
    this.props=[...this.shrimps,...this.fishes,...this.buckets,...this.crates,...this.drops,...this.bubbles,
      this.net,this.scaleP,this.plate,this.plate2,this.seed,this.seed2,this.book,this.cert,this.trophy,
      this.table,this.table2,this.bench,this.chair,this.money,this.bagP,this.phoneP,this.motorP.group,
      ...this.aerators,this.sack];
    for(const p of this.props)this.root.add(p);
  }
  private ground(zg:THREE.Group,color:string,accents:string[]){
    const geo=new THREE.PlaneGeometry(30,34,60,60); geo.rotateX(-Math.PI/2);
    const pa=geo.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<pa.count;i++){const x=pa.getX(i),wz=pa.getZ(i)-4;
      const edge=Math.max(clamp01((Math.abs(x)-6.5)/5),clamp01((wz-3.2)/4),clamp01((-wz-9.5)/5));
      pa.setY(i,edge*(Math.sin(x*0.55+wz*0.4)*0.10+Math.sin(x*1.3-wz*0.9)*0.05));}
    geo.computeVertexNormals();
    zg.add(mesh(geo,matTex(canvasTex(`tanah47-${color}`,256,256,(c,w,h)=>{
      c.fillStyle=color;c.fillRect(0,0,w,h);
      for(let i=0;i<900;i++){c.fillStyle=accents[i%accents.length];c.fillRect((i*37)%w,(i*61)%h,4+(i%5),2+(i%3));}
      for(let i=0;i<18;i++){c.fillStyle="rgba(150,118,74,0.30)";c.beginPath();c.ellipse((i*53)%w,(i*71)%h,20+(i%4)*10,8+(i%3)*5,i,0,7);c.fill();}
    },10,10),0.96,{bumpMap:noiseBump("tanah",10,10,800,3000),bumpScale:0.18}),0,0,-4,false,true));
  }
  private waterSurf(w:number,d:number,segX:number,segZ:number,amp:number,ph=0){
    const geo=new THREE.PlaneGeometry(w,d,segX,segZ); geo.rotateX(-Math.PI/2);
    const m=mat("#2e7fb4",0.14,{transparent:true,opacity:0.78,envMap:skyEnvTex(),envMapIntensity:0.75,
      bumpMap:noiseBump("riak-air",8,3,500,2200),bumpScale:0.10,depthWrite:false});
    this.waterMats.push(m);
    const o=mesh(geo,m,0,0,0,false,true); o.renderOrder=3;
    this.waterSurfs.push({m:o,amp,ph}); return o;
  }
  private caustics(w:number,d:number){
    const m=new THREE.MeshBasicMaterial({map:causticTex(),transparent:true,opacity:0.30,
      blending:THREE.AdditiveBlending,depthWrite:false});
    this.causticMats.push(m);
    const geo=new THREE.PlaneGeometry(w,d); geo.rotateX(-Math.PI/2);
    const o=new THREE.Mesh(geo,m); o.renderOrder=2; return o;
  }
  private aoDisc(x:number,z:number,r:number,op=0.85){
    const geo=new THREE.PlaneGeometry(r*2,r*2); geo.rotateX(-Math.PI/2);
    const o=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:aoTex(),transparent:true,opacity:op,depthWrite:false}));
    o.position.set(x,0.021,z); o.renderOrder=1; return o;
  }
  private mist(z:number,y:number,h:number,op:number){
    const o=new THREE.Mesh(new THREE.PlaneGeometry(30,h),
      new THREE.MeshBasicMaterial({map:mistTex(),transparent:true,opacity:op,depthWrite:false}));
    o.position.set(0,y,z); o.renderOrder=4; return o;
  }
  private hills(zg:THREE.Group){
    const cols=["#5d9440","#6da34e","#4c8438"];
    [[-7,-13,5.2],[0,-15,6.5],[7.5,-13,5.0]].forEach(([x,z,r],i)=>{
      const geo=displace(new THREE.SphereGeometry(r,30,20),r*0.055,0.55,i*3.1);
      const h=mesh(geo,mat(cols[i%3],0.9,{flatShading:true,bumpMap:noiseBump("bukit-hijau",6,4,900,2600),bumpScale:0.3}),x,-r*0.45,z,false);
      h.scale.set(1,0.62,0.55); zg.add(h);});
    zg.add(this.mist(-6.2,1.05,2.1,0.05),this.mist(-9.6,1.7,3.2,0.09));
    for(let i=0;i<5;i++){const cl=new THREE.Group();
      for(let j=0;j<4;j++){const b=blob(0.55+(j%2)*0.25,"#ffffff",j*0.55-0.8,(j%2)*0.18,0,0.55);
        (b.material as THREE.MeshStandardMaterial).emissive=new THREE.Color(0xffffff);
        (b.material as THREE.MeshStandardMaterial).emissiveIntensity=0.32; cl.add(b);}
      cl.position.set(-6+i*3.2,5.2+(i%2)*0.7,-11-(i%3)); zg.add(cl);}
  }
  // kolam persegi pematang tanah: dasar kerikil + caustics + air bening berombak + buih tepi
  private pond(zg:THREE.Group,cx:number,cz:number,w:number,d:number,shrimpN=3){
    const bedGeo=new THREE.PlaneGeometry(w,d,24,12); bedGeo.rotateX(-Math.PI/2);
    {const pa=bedGeo.attributes.position as THREE.BufferAttribute;
     for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i);
       pa.setY(i,-0.16+Math.sin(x*1.4+z*2.2)*0.02+(hash2(Math.round(x*8),Math.round(z*8))-0.5)*0.04);}
     bedGeo.computeVertexNormals();}
    zg.add(mesh(bedGeo,matTex(pebbleTex(),0.55,{bumpMap:noiseBump("kerikil-dasar",8,2,1600,2400),bumpScale:0.3}),cx,0,cz,false,true));
    const caus=this.caustics(w*0.96,d*0.92); caus.position.set(cx,-0.06,cz); zg.add(caus);
    const water=this.waterSurf(w,d,64,28,0.016,cx); water.position.set(cx,0.045,cz); zg.add(water);
    const bankM=mat("#8a6a42",0.98,{bumpMap:noiseBump("pematang",10,2,1100,3200),bumpScale:0.30});
    const grassM=mat("#5d9440",0.95,{bumpMap:noiseBump("rumput-pematang",10,2,900,3000),bumpScale:0.22});
    const mkBank=(bw:number,bd:number,x:number,z:number)=>{
      const geo=new THREE.BoxGeometry(bw,0.24,bd,Math.max(4,Math.floor(bw*6)),1,4);
      const pa=geo.attributes.position as THREE.BufferAttribute;
      for(let i=0;i<pa.count;i++){if(pa.getY(i)>0.08){const x2=pa.getX(i),z2=pa.getZ(i);
        pa.setY(i,pa.getY(i)+Math.sin(x2*1.9+z2*3.0)*0.02+(hash2(Math.round(x2*6),Math.round(z2*6))-0.5)*0.03);}}
      geo.computeVertexNormals();
      zg.add(mesh(geo,bankM,x,0.06,z,false,true));
      zg.add(mesh(new THREE.BoxGeometry(bw,0.035,bd*0.92),grassM,x,0.20,z,false,true));};
    mkBank(w+0.9,0.55,cx,cz+d/2+0.24); mkBank(w+0.9,0.55,cx,cz-d/2-0.24);
    mkBank(0.55,d,cx-w/2-0.24,cz); mkBank(0.55,d,cx+w/2+0.24,cz);
    // buih emissive halus di tepi + rumput foreground
    for(let i=0;i<10;i++){const x=cx-w/2+((i*1.37)%w),z=cz+(i%2?d/2-0.22:-d/2+0.22);
      const geo=new THREE.PlaneGeometry(0.5+(i%3)*0.22,0.16); geo.rotateX(-Math.PI/2);
      const fo=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:foamTex(),transparent:true,opacity:0.42,
        roughness:0.35,emissive:0xbfe4ff,emissiveIntensity:0.30,emissiveMap:foamTex(),depthWrite:false}));
      fo.position.set(x,0.075,z); fo.renderOrder=5; zg.add(fo);
      this.foamItems.push({m:fo,bx:x,sp:0.05+(i%4)*0.02,ph:i*1.37});}
    for(let i=0;i<shrimpN;i++){const s=shrimpProp(0.55+(i%2)*0.18,i%2?"#8aa87a":"#7a9a6a");
      const bx=cx-w/2+0.8+((i*1.93)%(w-1.6)),bz=cz-d/2+0.5+((i*0.83)%(d-1.0));
      s.position.set(bx,-0.13,bz); s.rotation.y=i*1.9; zg.add(s);
      this.pondShrimps.push({g:s,bx,bz,ph:i*2.1+cx});}
    // pipa inlet air + keran
    const pipeM=mat("#c8ccd2",0.35,{metalness:0.6,envMap:skyEnvTex(),envMapIntensity:0.7});
    const pipe=tube(0.045,pipeM); limbBetween(pipe,V3(cx-w/2-0.5,0.55,cz-d/2-0.2),V3(cx-w/2+0.35,0.38,cz-d/2+0.35)); zg.add(pipe);
  }
  private buildZones(){
    const mk=(i:number)=>{const g=new THREE.Group();g.position.x=ZX[i];this.root.add(g);this.zones.push(g);return g;};
    const put=(zg:THREE.Group,o:THREE.Object3D,x:number,z:number,ry=0)=>{o.position.set(x,0,z);o.rotation.y=ry;zg.add(o);return o;};
    // Z0 kolam udang Cisayong
    {const zg=mk(0);this.ground(zg,"#6da34e",["#5d9440","#7db35c","#8fae56"]);this.hills(zg);
     this.pond(zg,0,-2.15,8.6,2.9,5);
     this.pond(zg,-5.6,-5.6,5.4,2.6,3); this.pond(zg,5.4,-5.8,5.8,2.6,3);
     const path=mesh(new THREE.BoxGeometry(26,0.03,1.5),mat("#c9b088",0.98,{bumpMap:noiseBump("jalan-tanah",12,2,700,3000),bumpScale:0.16}),0,0.015,1.55,false,true);zg.add(path);
     put(zg,house(3.0,2.4,2.7,"#f6ecd4","#b84a3a"),-4.6,-8.6,0.28);
     put(zg,house(3.2,2.6,2.8,"#cfe0ea","#31517d"),4.7,-8.8,-0.30);
     put(zg,tree(1.15),-4.8,-3.6);put(zg,tree(1.0),4.9,-3.5);put(zg,tree(0.9),-6.4,-1.2);put(zg,tree(0.95),6.5,-1.3);
     put(zg,bush(1.0),-2.6,1.15);put(zg,bush(0.9),2.7,1.2);
     for(const sx of[-3.6,3.6])for(let i=0;i<5;i++)zg.add(mesh(new THREE.CylinderGeometry(0.035,0.04,0.95,7),mat("#c9b06a",0.9),sx,0.48,-0.2+i*0.42,false));
     // gubuk jaga kolam
     const hut=new THREE.Group();
     for(const sx of[-0.7,0.7])for(const sz of[-0.5,0.5])hut.add(mesh(new THREE.CylinderGeometry(0.045,0.05,1.9,8),mat("#6b4a2e",0.9),sx,0.95,sz));
     const hroof=mesh(new THREE.ConeGeometry(1.35,0.65,4),mat("#a8845c",0.95,{flatShading:true,bumpMap:noiseBump("atap-rumbia",6,3,1200,3000),bumpScale:0.3}),0,2.2,0);
     hroof.rotation.y=Math.PI/4; hut.add(hroof);
     hut.add(mesh(new THREE.BoxGeometry(1.7,0.08,1.25),mat("#966f42",0.9),0,0.55,0));
     put(zg,hut,-3.35,-0.55,0.25);
    }
    // Z1 tambak pesisir Cirebon + laut
    {const zg=mk(1);this.ground(zg,"#9aaa6a",["#8a9a5c","#a8b878","#b8a888"]);this.hills(zg);
     this.pond(zg,0,-2.3,8.8,3.0,4);
     const sea=this.waterSurf(30,7,60,20,0.03,3.3); sea.position.set(0,0.02,-9.5); zg.add(sea);
     const sand=mesh(new THREE.BoxGeometry(30,0.05,1.6),mat("#e0d0a8",0.98,{bumpMap:noiseBump("pasir",12,2,900,3200),bumpScale:0.14}),0,0.02,-6.2,false,true);zg.add(sand);
     const path=mesh(new THREE.BoxGeometry(26,0.03,1.5),mat("#c9b088",0.98),0,0.015,1.55,false,true);zg.add(path);
     put(zg,house(3.4,2.5,3.0,"#f6d8b8","#2e7d6b"),-4.8,-5.4,0.3);
     put(zg,tree(1.05),4.8,-4.2);put(zg,tree(0.9),-6.3,-2.0);put(zg,bush(1.0),3.2,-0.9);
     // perahu nelayan di laut belakang
     const boat=new THREE.Group(); const hullM=mat("#2e6da4",0.55,{bumpMap:woodBump(),bumpScale:0.15});
     const hull=mesh(new THREE.CylinderGeometry(0.42,0.16,2.4,12,1,false,0,Math.PI),hullM,0,0.35,0);
     hull.rotation.z=Math.PI/2; hull.rotation.y=Math.PI/2; boat.add(hull);
     boat.add(mesh(new THREE.CylinderGeometry(0.03,0.04,1.7,8),mat("#6b4a2e",0.9),0,1.1,0));
     const sail=mesh(new THREE.BoxGeometry(0.02,1.15,0.85),mat("#f6f2e8",0.9),0.05,1.15,0.42,false); sail.rotation.y=0.2; boat.add(sail);
     put(zg,boat,3.4,-8.6,0.5); boat.position.y=0.05;
     // tumpukan tambak rusak: pematang retak + pohon tumbang (beat 9)
     const dead=tree(0.8,10); dead.rotation.z=1.25; put(zg,dead,-3.9,-4.6,0.6); dead.position.y=0.25;
    }
    // Z2 kampung + rumah + kolam ikan kecil
    {const zg=mk(2);this.ground(zg,"#77a854",["#689a48","#86b862","#97c472"]);this.hills(zg);
     const road=mesh(new THREE.BoxGeometry(26,0.03,1.8),mat("#b8a888",0.98,{bumpMap:noiseBump("jalan",12,2,800,3000),bumpScale:0.14}),0,0.015,1.7,false,true);zg.add(road);
     put(zg,house(4.2,2.9,3.2,"#f6ecd4","#b84a3a"),-0.6,-6.2,0.05);
     put(zg,house(2.8,2.3,2.6,"#cfe0ea","#2e7d6b"),-4.9,-5.6,0.3);
     put(zg,house(2.8,2.3,2.6,"#f6d8b8","#31517d"),4.6,-5.7,-0.3);
     this.pond(zg,2.9,-2.5,3.6,2.0,0);
     put(zg,tree(1.1),-3.4,-2.4);put(zg,tree(0.95),-5.6,-0.8);put(zg,bush(1.0),-1.9,-3.0);put(zg,bush(0.9),0.9,-3.2);
     for(let i=0;i<8;i++)zg.add(mesh(new THREE.CylinderGeometry(0.03,0.035,0.8,7),mat("#c9b06a",0.9),-3.5+i*1.0,0.4,-1.15,false));
    }
    // Z3 ILUSTRASI penampang kolam air tawar (panel teal, tanpa label atas)
    {const zg=mk(3);
     const backdrop=mesh(new THREE.BoxGeometry(17,9,0.3),matTex(canvasTex("panel-teal",256,256,(c,w,h)=>{
       const g=c.createRadialGradient(w/2,h/2,30,w/2,h/2,190);
       g.addColorStop(0,"#1d6b7a");g.addColorStop(1,"#0f4250");c.fillStyle=g;c.fillRect(0,0,w,h);
       for(let i=0;i<160;i++){c.fillStyle="rgba(255,255,255,0.05)";c.beginPath();c.arc((i*53)%w,(i*71)%h,2+(i%3),0,7);c.fill();}
     })),0,2.6,-3.4,false); zg.add(backdrop);
     const floor=mesh(new THREE.BoxGeometry(17,0.1,9),mat("#12505e",0.9),0,-0.05,0.5,false,true); zg.add(floor);
     // bak penampang: tanah dasar berlapis + air bening + permukaan berombak
     const soilM=mat("#6b4a2e",0.98,{bumpMap:noiseBump("tanah-penampang",8,3,1400,3000),bumpScale:0.35});
     const soil=mesh(new THREE.BoxGeometry(3.7,0.85,1.7,28,4,6),soilM,0.85,0.42,-0.55,false,true);
     {const pa=soil.geometry.attributes.position as THREE.BufferAttribute;
      for(let i=0;i<pa.count;i++){if(pa.getY(i)>0.35){const x=pa.getX(i);
        pa.setY(i,pa.getY(i)+Math.sin(x*2.1)*0.045+(hash2(Math.round(x*7),3)-0.5)*0.05);}}
      soil.geometry.computeVertexNormals();}
     zg.add(soil);
     const gravel=mesh(new THREE.BoxGeometry(3.7,0.22,1.7),matTex(pebbleTex(),0.6),0.85,0.92,-0.55,false,true); zg.add(gravel);
     const caus=this.caustics(3.55,1.55); caus.position.set(0.85,1.05,-0.55); zg.add(caus);
     const waterVol=mesh(new THREE.BoxGeometry(3.7,1.55,1.7),
       mat("#2e8ab8",0.12,{transparent:true,opacity:0.20,envMap:skyEnvTex(),envMapIntensity:0.9,depthWrite:false}),0.55,1.82,-0.55,false);
     waterVol.position.x=0.85; waterVol.renderOrder=3; zg.add(waterVol);
     const surf=this.waterSurf(3.7,1.7,48,18,0.020,1.2); surf.position.set(0.85,2.62,-0.55); zg.add(surf);
     // dinding kaca depan + bingkai kayu
     const glass=mesh(new THREE.BoxGeometry(3.8,2.75,0.045),
       mat("#dff4ff",0.08,{transparent:true,opacity:0.09,envMap:skyEnvTex(),envMapIntensity:1.2,depthWrite:false}),0.55,1.42,0.33,false);
     glass.position.x=0.85; glass.renderOrder=6; zg.add(glass);
     const frameM=mat("#8a6a42",0.85,{bumpMap:woodBump(),bumpScale:0.2});
     for(const sx of[-1.08,2.78])zg.add(mesh(new THREE.BoxGeometry(0.14,2.9,0.14),frameM,sx,1.45,0.33));
     zg.add(mesh(new THREE.BoxGeometry(4.0,0.14,0.14),frameM,0.85,2.88,0.33));
     zg.add(mesh(new THREE.BoxGeometry(4.0,0.14,0.14),frameM,0.85,0.05,0.33));
     // tanaman air + batu di dasar
     for(let i=0;i<6;i++){const x=-0.75+i*0.66;
       for(let j=0;j<4;j++){const blade=mesh(new THREE.ConeGeometry(0.035,0.85+(j%3)*0.22,6),
         mat(j%2?"#3f8434":"#5aa64a",0.55,{emissive:0x1e4d16,emissiveIntensity:0.30}),x+(j-1.5)*0.07,1.35,-0.95+(j%2)*0.25,false);
         blade.rotation.z=(j-1.5)*0.16; zg.add(blade);}}
     zg.add(rock(0.30,-0.65,1.02,-0.35,0.62,true,2.2),rock(0.22,2.35,1.0,-0.8,0.62,true,4.1),rock(0.18,1.6,0.98,-0.25,0.62,true,6.3));
     // pipa air tawar masuk dari kiri atas
     const pipeM=mat("#c8ccd2",0.3,{metalness:0.65,envMap:skyEnvTex(),envMapIntensity:0.8});
     const pipe=tube(0.07,pipeM); limbBetween(pipe,V3(-2.2,3.35,-0.55),V3(-0.85,3.05,-0.55)); zg.add(pipe);
     const nozzle=mesh(new THREE.CylinderGeometry(0.09,0.06,0.22,12),pipeM,-0.82,2.95,-0.55,false); zg.add(nozzle);
    }
    // Z4 restoran / rumah makan lesehan + panggung
    {const zg=mk(4);this.ground(zg,"#77a854",["#689a48","#86b862","#97c472"]);this.hills(zg);
     put(zg,house(5.2,3.1,3.6,"#f6ecd4","#b84a3a"),0,-6.4,0.03);
     put(zg,house(2.8,2.3,2.6,"#cfe0ea","#31517d"),-5.0,-5.6,0.3);
     put(zg,house(2.8,2.3,2.6,"#f6d8b8","#2e7d6b"),5.1,-5.7,-0.3);
     put(zg,tree(1.1),-3.8,-2.8);put(zg,tree(1.0),3.9,-2.7);put(zg,bush(1.0),-2.2,-3.6);put(zg,bush(0.9),2.3,-3.7);
     const yard=mesh(new THREE.BoxGeometry(9,0.03,4.2),mat("#c9b088",0.98),0,0.015,0.35,false,true);zg.add(yard);
     // saung lesehan: tiang + atap + tikar
     for(const sx of[-2.3,2.3])for(const sz of[-2.6,-0.2])zg.add(mesh(new THREE.CylinderGeometry(0.05,0.06,2.9,8),mat("#6b4a2e",0.9),sx,1.45,sz));
     const roof=mesh(new THREE.ConeGeometry(3.1,1.0,4),mat("#a8845c",0.95,{flatShading:true,bumpMap:noiseBump("atap-rumbia",6,3,1200,3000),bumpScale:0.3}),0,3.15,-0.6);
     roof.rotation.y=Math.PI/4; roof.scale.set(1.15,1,0.75); roof.position.set(0,4.25,-2.2); zg.add(roof);
     const mat1=mesh(new THREE.BoxGeometry(4.4,0.035,2.6),matTex(clothTex("plaid","#c8a24a","#8a5a2b"),0.95),0,0.035,-0.3,false,true);zg.add(mat1);
     const stage=mesh(new THREE.BoxGeometry(4.6,0.34,2.0),mat("#966f42",0.9),0,0.17,-3.1,true,true);zg.add(stage);
     zg.add(mesh(new THREE.BoxGeometry(4.4,0.03,1.85),mat("#a62b2b",0.95),0,0.355,-3.1,false,true));
    }
  }
  private addContactAO(){
    for(const zg of this.zones){
      const kids=[...zg.children];
      for(const k of kids){
        if(!(k instanceof THREE.Group))continue;
        const bb=new THREE.Box3().setFromObject(k); const sz=new THREE.Vector3(); bb.getSize(sz);
        if(sz.y<1.1||sz.y>4.5)continue;
        const r=Math.min(2.3,Math.max(0.55,Math.max(sz.x,sz.z)*0.52));
        zg.add(this.aoDisc(k.position.x,k.position.z+0.12,r,0.8));
      }
    }
  }
  update(frame:number,cam:THREE.PerspectiveCamera){
    const {beat,u,lf}=beatLocal(frame); const f=frame;
    const mouth=LIP_OPEN[f]??0, mouthW=LIP_W[f]??1;
    const blink=f%97<4?1:0;
    for(const p of this.all)p.group.visible=false;
    for(const p of this.props)p.visible=false;
    for(const z of this.zones)z.visible=false;
    const show=(...ps:Person[])=>{for(const p of ps)p.group.visible=true;};
    const prop=(o:THREE.Object3D,zone:number,x:number,y:number,z:number,ry=0,rx=0,rz=0)=>{
      o.visible=true;o.position.set(ZX[zone]+x,y,z);o.rotation.set(rx,ry,rz);return o;};
    const P=(p:Person,zone:number,pose:Pose)=>{
      const isHero=p===this.hero;
      p.pose({mouth:isHero?mouth:0,mouthW:isHero?mouthW:1,blink,...pose,x:ZX[zone]+(pose.x??0)});};
    const walk=(p:Person,zone:number,pose:Pose,phase:number,amp=1)=>P(p,zone,p.walkPose(pose,phase,amp));
    // KAMERA SELALU HIDUP (aturan Rangga 28 Des): tiap beat azimuth berubah
    // >=10 derajat DAN jarak berubah >=0,30 (push-in/pull-back bergantian),
    // ease smoothstep, tanpa shake, hero tidak kepotong.
    const camShot=(zone:number,az0:number,az1:number,d0:number,d1:number,
        y0:number,y1:number,ly0:number,ly1:number,lookX=0,lookZ=0.30)=>{
      const e=u*u*(3-2*u);
      const az=(az0+(az1-az0)*e)*Math.PI/180, D=(d0+(d1-d0)*e)+0.85;
      const tx=ZX[zone]+lookX, ty=(ly0+(ly1-ly0)*e)+0.12;
      cam.position.set(tx+Math.sin(az)*D,(y0+(y1-y0)*e)+0.02,lookZ+Math.cos(az)*D);
      cam.lookAt(tx,ty,lookZ);};
    const zoneOf:Record<number,number>={1:0,2:2,3:2,4:1,5:1,6:1,7:1,8:1,9:1,10:2,11:0,12:0,13:0,14:0,15:0,16:0,17:2,18:2,19:3,20:3,21:4,22:4,23:0,24:4,25:0,26:0,27:0,28:0,29:4,30:4,31:0,32:4,33:0};
    const zone=zoneOf[beat]??0; this.zones[zone].visible=true;
    this.sun.position.set(ZX[zone]+7,11,6); this.sun.target.position.set(ZX[zone],0,0);
    for(const ws of this.waterSurfs){
      const pa=ws.m.geometry.attributes.position as THREE.BufferAttribute;
      for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i);
        pa.setY(i,Math.sin(x*1.35-f*0.13+z*2.2+ws.ph)*ws.amp
          +Math.sin(x*2.9-f*0.20-z*3.4+ws.ph)*ws.amp*0.55);}
      pa.needsUpdate=true; ws.m.geometry.computeVertexNormals();
      const bm=(ws.m.material as THREE.MeshStandardMaterial).bumpMap;
      if(bm)bm.offset.set(-f*0.004,0);
    }
    for(const cm of this.causticMats){if(cm.map)cm.map.offset.set(f*0.0035,Math.sin(f*0.02)*0.02);}
    for(const fi of this.foamItems){
      fi.m.position.x=fi.bx+Math.sin(f*0.02*fi.sp*10+fi.ph)*0.16;
      (fi.m.material as THREE.MeshStandardMaterial).opacity=0.34+0.16*Math.sin(f*0.07+fi.ph);
    }
    // udang kolam merayap pelan di dasar (terlihat lewat air bening)
    for(const ps of this.pondShrimps){
      ps.g.position.x=ps.bx+Math.sin(f*0.011+ps.ph)*0.45;
      ps.g.position.z=ps.bz+Math.cos(f*0.009+ps.ph)*0.16;
      ps.g.rotation.y=-Math.cos(f*0.011+ps.ph)*1.1+ps.ph;
    }
    const ph=lf*0.30;
    const kneel:Pose={y:-0.36,lean:0.38,legL:[-0.15,2.35],legR:[-1.5,1.5],headPitch:0.42};
    const laugh=(p:Person,zn:number,x:number,z:number,rotY:number,seed:number)=>{
      // tertawa: tunjuk + kepala mendongak + bahu berguncang kecil (mulut tetap tertutup)
      const bob=Math.abs(Math.sin(f*0.32+seed))*0.035;
      P(p,zn,{x,y:bob,z,rotY,expr:"senyum",headPitch:-0.28+Math.sin(f*0.32+seed)*0.08,headYaw:rotY>0?-0.25:0.25,
        armR:[-1.48+Math.sin(f*0.32+seed)*0.16,0.20,0.05],armL:[0.25,0.35,0.9]});};
    switch(beat){
      case 1:{show(this.hero,this.bapak,this.ibu); // hook: hero angkat udang, warga tertawa
        const lift=seg(u,0.15,0.6);
        P(this.hero,0,{x:-0.55,z:0.55,rotY:0.25,expr:"serius",lean:0.10,
          handRTarget:[0.48,0.72+lift*0.42,0.40],handLTarget:[-0.45,0.70,0.32],headYaw:0.30,headPitch:-0.05*lift});
        const hs=prop(this.shrimps[0],0,-0.12,0.78+lift*0.42,0.98,-0.9); hs.scale.setScalar(0.88);
        prop(this.buckets[0],0,-1.15,0,0.95);
        laugh(this.bapak,0,0.95,0.05,-0.60,0); laugh(this.ibu,0,1.58,-0.55,-0.65,2.1);
        camShot(0,34,20,4.55,3.90,1.28,1.50,0.98,1.00,0.10);break;}
      case 2:{show(this.hero,this.ibu,this.bapak);
        const x=lerp(-1.5,-0.35,seg(u,0,0.6));
        if(u<0.6)walk(this.hero,2,{x,z:0.7,rotY:1.25,expr:"senyum"},ph);
        else P(this.hero,2,{x,z:0.7,rotY:0.12,expr:"senyum",armR:[-2.45+Math.sin(f*0.30)*0.30,0.35,0.25],armL:[0.15,0.22,0.3]});
        P(this.ibu,2,{x:0.85,z:0.1,rotY:-0.45,expr:"senyum",armR:[-0.5,0.25,0.6]});
        P(this.bapak,2,{x:1.45,z:-0.55,rotY:-0.55,expr:"netral",armL:[0.15,0.3,0.8],armR:[0.15,0.3,0.8]});
        prop(this.buckets[0],2,-1.15,0,0.95);
        camShot(2,-24,-10,3.70,4.15,1.74,1.60,1.00,1.02,-0.10);break;}
      case 3:{show(this.hero,this.teman); // lulusan biologi: buku + udang di ember
        prop(this.table,2,0.55,0,-0.35,0.08);
        P(this.hero,2,{x:-0.55,z:0.55,rotY:0.45,expr:"senyum",lean:0.20,headPitch:0.38,headYaw:0.25,
          handLTarget:[-0.22,0.88,0.42],handRTarget:[0.34,0.92+Math.sin(u*9)*0.05,0.42]});
        prop(this.book,2,0.28,0.78,0.05,0.25);
        prop(this.buckets[0],2,0.85,0,0.75);
        prop(this.shrimps[1],2,0.85,0.30,0.75,0.7);
        P(this.teman,2,{x:1.45,z:-0.45,rotY:-0.55,expr:"netral",armL:[0.35,0.55,1.4],armR:[0.35,0.55,1.4]});
        camShot(2,28,14,3.55,3.05,1.66,1.44,0.88,0.82,0.05);break;}
      case 4:{show(this.hero,this.bapak); // 1987 kerja tambak Cirebon: jaring di pematang
        const scoop=pulse(u,0.1,0.85);
        P(this.hero,1,{x:-0.55,z:0.45,rotY:0.30,expr:"serius",lean:0.15+0.35*scoop,headPitch:0.25+0.25*scoop,
          handLTarget:[-0.30,0.78,0.42],handRTarget:[0.42,lerp(0.95,0.55,scoop),0.45],
          legL:[0.12,0.25],legR:[-0.18,0.3]});
        prop(this.net,1,0.18,lerp(0.72,0.18,scoop),0.95,0.2,lerp(0.25,0.85,scoop));
        prop(this.buckets[1],1,-1.20,0,0.90);
        P(this.bapak,1,{x:1.05,z:-0.25,rotY:-0.55,expr:"netral",armR:[-0.85,0.3,0.2],armL:[0.2,0.3,0.7]});
        camShot(1,-30,-16,4.20,3.75,1.50,1.66,0.95,0.95,-0.05);break;}
      case 5:{show(this.hero); // windu air payau: ECU udang di tepi tambak + laut
        const x=lerp(-1.15,-0.45,seg(u,0,0.55));
        if(u<0.55)walk(this.hero,1,{x,z:0.55,rotY:1.2,expr:"serius",headPitch:0.25},ph);
        else P(this.hero,1,{x,z:0.55,rotY:0.35,expr:"serius",lean:0.22,armR:[-1.0,0.3,0.1],armL:[0.2,0.3,0.5],headPitch:0.38,headYaw:0.25});
        prop(this.shrimps[2],1,0.35,0.10,0.95,-0.5);
        prop(this.buckets[1],1,-1.35,0,0.90);
        camShot(1,26,40,3.45,3.95,2.15,1.80,0.78,0.70,-0.15);break;}
      case 6:{show(this.hero,this.bapak); // berhenti, pergi bawa tas
        const x=lerp(0.55,-1.35,seg(u,0.2,0.95));
        if(u<0.2)P(this.hero,1,{x,z:0.6,rotY:-0.4,expr:"serius",armR:[-0.5,0.3,0.6]});
        else walk(this.hero,1,{x,z:0.6,rotY:-1.3,expr:"serius",armR:[-0.25,0.42,0.35]},ph);
        prop(this.bagP,1,x-0.05,0.92,0.30,0.3);
        P(this.bapak,1,{x:1.25,z:-0.3,rotY:-0.6,expr:"kaget",armR:[-1.05,0.3,0.15],headYaw:-0.3});
        camShot(1,18,34,4.05,3.60,1.48,1.58,0.98,0.96,x*0.45+0.1);break;}
      case 7:{show(this.hero,this.teman); // sewa lahan: bentang tangan ukur tambak + uang
        const spread=seg(u,0.2,0.7);
        P(this.hero,1,{x:-0.45,z:0.55,rotY:0.15,expr:"senyum",
          armL:[-0.5-spread*0.9,0.25+spread*0.75,0.25],armR:[-0.5-spread*0.9,0.25+spread*0.75,0.25],headYaw:Math.sin(u*6)*0.3});
        prop(this.money,1,0.42,0.78,0.95,0.3);
        P(this.teman,1,{x:1.05,z:0.15,rotY:-0.55,expr:"senyum",handLTarget:[-0.48,0.80,0.38],armR:[0.2,0.3,0.6]});
        prop(this.buckets[2],1,-1.25,0,0.90);
        camShot(1,-20,-34,3.80,4.30,1.72,1.95,1.00,1.00,0.05);break;}
      case 8:{show(this.hero,this.youth,this.youth2); // persaingan: tambak makin ramai pekerja
        const scoop=pulse(u,0.05,0.8);
        P(this.hero,1,{x:-0.95,z:0.5,rotY:0.3,expr:"serius",lean:0.15+0.35*scoop,headPitch:0.3+0.2*scoop,
          handRTarget:[0.42,lerp(0.95,0.55,scoop),0.45],handLTarget:[-0.35,0.75,0.4]});
        prop(this.net,1,-0.35,lerp(0.72,0.20,scoop),0.95,0.2,lerp(0.25,0.8,scoop));
        const jx=lerp(2.2,0.85,seg(u,0.1,0.9)), jx2=lerp(2.6,1.55,seg(u,0.2,0.95));
        walk(this.youth,1,{x:jx,z:0.35,rotY:-1.3,expr:"serius",armR:[-0.25,0.42,0.35]},ph+2);
        prop(this.buckets[3],1,jx-0.35,0.30,0.68);
        walk(this.youth2,1,{x:jx2,z:-0.45,rotY:-1.3,expr:"netral"},ph+4);
        prop(this.sack,1,jx2-0.30,0.28,-0.12);
        camShot(1,32,18,4.60,4.10,1.95,1.78,0.98,0.96,-0.28);break;}
      case 9:{show(this.hero); // pesisir rusak: hero pandang tambak + pohon tumbang
        const x=lerp(-0.95,-0.30,seg(u,0,0.55));
        if(u<0.55)walk(this.hero,1,{x,z:0.55,rotY:1.2,expr:"sedih",headPitch:0.28},ph);
        else P(this.hero,1,{x,z:0.55,rotY:-0.30,expr:"sedih",armL:[-0.95+Math.sin(u*7)*0.20,0.35,0.1],armR:[0.2,0.3,0.5],headYaw:-0.45+Math.sin(u*5)*0.25,headPitch:0.20});
        prop(this.buckets[1],1,-1.45,0,0.90);
        camShot(1,-34,-20,4.85,4.35,2.30,2.02,1.00,0.98,-0.10);break;}
      case 10:{show(this.hero,this.ibu); // pulang kampung, ikan di kolam kecil
        const x=lerp(-1.65,0.15,seg(u,0,0.9));
        walk(this.hero,2,{x,z:0.75,rotY:1.3,expr:"lega",armR:[-0.25,0.42,0.35]},ph);
        prop(this.bagP,2,x-0.05,0.92,0.45,0.3);
        P(this.ibu,2,{x:1.15,z:0.15,rotY:-0.55,expr:"senyum",armR:[-2.3+Math.sin(f*0.30)*0.28,0.35,0.25]});
        const jump=pulse(u,0.35,0.8);
        prop(this.fishes[0],2,2.55,0.02+jump*0.42,-1.55,0.6,0,jump*0.7);
        prop(this.fishes[1],2,3.25,-0.04,-2.15,2.2);
        camShot(2,24,38,4.25,3.80,1.52,1.44,0.98,0.96,x*0.40+0.02);break;}
      case 11:{show(this.hero); // ingin udang air tawar: berlutut di pematang, raih air
        const reach=pulse(u,0.1,0.85);
        P(this.hero,0,{x:-0.45,z:0.45,rotY:0.30,expr:"serius",...kneel,
          handRTarget:[0.42,lerp(0.55,0.24,reach),0.48],handLTarget:[-0.40,0.48,0.40],headPitch:0.30+0.20*reach});
        prop(this.shrimps[1],0,0.18,0.02,-0.20,-0.6);
        prop(this.buckets[0],0,-1.25,0,0.85);
        if(reach>0.5)for(let i=0;i<6;i++){const t=((f*0.05+i*0.17)%1);
          prop(this.drops[i],0,0.02+i*0.06,0.42-t*0.30,0.92);}
        camShot(0,42,28,2.95,3.40,1.18,1.34,0.62,0.70,-0.05);break;}
      case 12:{show(this.hero,this.bapak); // maklun: hero kerja, pemilik awasi
        const scoop=pulse(u,0.05,0.85);
        P(this.hero,0,{x:-0.65,z:0.5,rotY:0.3,expr:"serius",y:-0.30*scoop,lean:0.15+0.40*scoop,
          legL:[-0.15,0.1+2.1*scoop],legR:[-0.1-1.35*scoop,0.1+1.35*scoop],headPitch:0.25+0.25*scoop,
          handRTarget:[0.42,lerp(0.90,0.35,scoop),0.45],handLTarget:[-0.42,0.70,0.35]});
        prop(this.net,0,-0.05,lerp(0.68,0.16,scoop),0.98,0.2,lerp(0.25,0.85,scoop));
        prop(this.crates[0],0,0.55,0,0.95,0.15);
        P(this.bapak,0,{x:1.35,z:-0.35,rotY:-0.6,expr:"serius",armL:[0.35,0.55,1.5],armR:[0.35,0.55,1.5],headYaw:-0.25});
        camShot(0,-28,-42,3.90,3.45,1.62,1.48,0.92,0.88,0.05);break;}
      case 13:{show(this.hero,this.bapak); // panen dihargai murah: uang sedikit
        const give=seg(u,0.3,0.75);
        P(this.hero,0,{x:-0.65,z:0.55,rotY:0.55,expr:"sedih",lean:0.10,headPitch:0.35,headYaw:0.3,
          handRTarget:[lerp(0.35,0.60,give),0.88,0.40],armL:[0.2,0.3,0.6]});
        prop(this.money,0,lerp(-0.28,0.05,give),0.86,0.95,0.3);
        prop(this.crates[0],0,-1.25,0,0.90,0.2);
        P(this.bapak,0,{x:0.75,z:0.25,rotY:-0.6,expr:"serius",handLTarget:[-0.58,0.88,0.40],armR:[0.35,0.55,1.4],headYaw:-0.3});
        camShot(0,22,36,3.35,3.85,1.44,1.60,0.90,0.94,-0.05);break;}
      case 14:{show(this.hero); // sakit hati: pegang udang, pandang jauh
        const lift=seg(u,0.2,0.65);
        P(this.hero,0,{x:-0.35,z:0.55,rotY:0.20,expr:"sedih",lean:0.08,
          handLTarget:[-0.30,0.80+lift*0.25,0.42],handRTarget:[0.34,0.80+lift*0.25,0.42],
          headPitch:0.30-lift*0.38,headYaw:0.15});
        prop(this.shrimps[0],0,-0.35,0.88+lift*0.25,0.98,-0.3);
        prop(this.crates[0],0,0.75,0,0.90,0.15);
        camShot(0,-18,-32,3.15,2.70,1.30,1.52,0.95,1.02,-0.20);break;}
      case 15:{show(this.hero,this.teman); // 2003 mulai sendiri: tebar benih dari ember
        const pour=pulse(u,0.15,0.9);
        P(this.hero,0,{x:-0.55,z:0.45,rotY:0.35,expr:"senyum",lean:0.15+0.30*pour,headPitch:0.35,
          handRTarget:[0.44,0.80,0.42],handLTarget:[-0.28,0.72,0.38],legL:[0.12,0.25],legR:[-0.18,0.3]});
        prop(this.buckets[0],0,0.02,0.55,0.92,0.3,0,-pour*0.85);
        if(pour>0.3)for(let i=0;i<10;i++){const t=((f*0.045+i*0.13)%1);
          prop(this.drops[i],0,0.28+t*0.35,0.82-t*0.68,0.72+(i%3-1)*0.07);}
        for(let i=0;i<3;i++)prop(this.shrimps[i+1],0,0.55+i*0.35,0.02,-0.30-(i%2)*0.35,i*1.8);
        P(this.teman,0,{x:1.35,z:-0.4,rotY:-0.55,expr:"kaget",armR:[-0.9,0.3,0.2]});
        camShot(0,36,22,3.85,3.35,1.70,1.52,0.88,0.82,0.05);break;}
      case 16:{show(this.hero); // modal kecil kolam kecil: hitung uang + ukur kolam
        const count=Math.sin(u*Math.PI*4)*0.06;
        P(this.hero,0,{x:-0.55,z:0.55,rotY:0.30,expr:"serius",lean:0.18,headPitch:0.42,headYaw:0.2,
          handLTarget:[-0.25,0.86,0.42],handRTarget:[0.30,0.90+count,0.42]});
        prop(this.money,0,-0.55,0.92,0.98,0.2);
        prop(this.buckets[0],0,0.55,0,0.90);
        prop(this.sack,0,-1.35,0,0.85);
        camShot(0,-36,-22,3.05,3.55,1.42,1.66,0.85,0.92,-0.10);break;}
      case 17:{show(this.hero); // jemput benih naik motor 70 km
        const x=lerp(-1.85,1.15,seg(u,0,1));
        prop(this.motorP.group,2,x,0.02,0.65,0);
        this.motorP.wheels.forEach(w=>{w.rotation.z=-f*0.35;});
        P(this.hero,2,{x:x-0.12,y:0.62,z:0.65,rotY:Math.PI/2,expr:"serius",lean:0.22,sit:1,
          handLTarget:[-0.30,1.02,0.55],handRTarget:[0.30,1.02,0.55],headYaw:0.15});
        prop(this.seed,2,x-0.72,0.78,0.65,0.4);
        prop(this.seed2,2,x-0.72,0.78,0.30,-0.3);
        camShot(2,16,40,4.35,3.90,1.42,1.36,0.95,0.92,x*0.62);break;}
      case 18:{show(this.hero,this.teman); // penjual menolak antar
        const shake=Math.sin(u*Math.PI*5)*0.22*(1-seg(u,0.7,1));
        P(this.hero,2,{x:-0.70,z:0.55,rotY:0.55,expr:"kaget",lean:0.10,headYaw:0.35+shake*0.4,
          handLTarget:[-0.30,0.72,0.40],handRTarget:[0.38,0.80,0.42]});
        prop(this.seed,2,-0.22,0.42,0.98,0.3);
        P(this.teman,2,{x:0.80,z:0.25,rotY:-0.6,expr:"serius",headYaw:-0.3+shake,
          armL:[0.35,0.55,1.5],armR:[0.35,0.55,1.5]});
        prop(this.motorP.group,2,-1.75,0.02,0.15,0.35);
        camShot(2,-26,-12,3.75,3.30,1.58,1.70,0.98,1.00,-0.05);break;}
      case 19:{show(this.hero); // ILUSTRASI: penampang kolam air tawar, aliran masuk
        const gest=Math.sin(u*Math.PI*2.5)*0.16;
        P(this.hero,3,{x:-1.02,z:0.85,rotY:0.55,expr:"senyum",
          armR:[-1.10+gest,0.35,0.30],armL:[-0.45-gest,0.4,0.6],headYaw:0.40,headPitch:-0.05});
        const big=prop(this.shrimps[5],3,lerp(-0.35,1.45,seg(u,0.1,0.95)),1.06,-0.45,-0.15);
        big.scale.setScalar(1.05);
        for(let i=0;i<12;i++){const t=((f*0.022+i*0.11)%1);
          prop(this.drops[i],3,-0.82+Math.sin(i*2.2)*0.05,2.88-t*0.30,-0.55+Math.cos(i*1.7)*0.05);}
        for(let i=0;i<14;i++){const t=((f*0.014+i*0.09)%1);
          prop(this.bubbles[i],3,-0.7+((i*0.83)%3.1),1.12+t*1.42,-0.85+((i*0.37)%0.6));}
        prop(this.shrimps[1],3,2.25,1.04,-0.85,2.6);
        camShot(3,20,6,5.05,4.50,1.95,1.82,1.45,1.42,-0.22,0.10);break;}
      case 20:{show(this.hero); // ILUSTRASI ECU capit panjang merayap dasar
        P(this.hero,3,{x:-0.92,z:0.90,rotY:0.65,expr:"kaget",
          armR:[-1.25,0.35,0.20],armL:[0.2,0.3,0.6],headYaw:0.45,headPitch:0.18});
        const crawl=seg(u,0,1);
        const big=prop(this.shrimps[5],3,lerp(-0.15,1.35,crawl),1.06+Math.sin(f*0.20)*0.012,-0.30,-0.10+Math.sin(u*7)*0.06);
        big.scale.setScalar(1.25);
        for(let i=0;i<12;i++){const t=((f*0.016+i*0.10)%1);
          prop(this.bubbles[i],3,-0.6+((i*0.71)%2.9),1.12+t*1.42,-0.75+((i*0.41)%0.55));}
        prop(this.shrimps[3],3,2.35,1.04,-0.90,2.9);
        camShot(3,-14,4,4.35,3.80,1.55,1.38,1.28,1.22,lerp(-0.45,0.02,u),0.05);break;}
      case 21:{show(this.hero,this.official); // bawa panen ke restoran Pangandaran
        const x=lerp(-1.70,-0.35,seg(u,0,0.85));
        if(u<0.85)walk(this.hero,4,{x,z:0.65,rotY:1.25,expr:"senyum",armL:[-0.85,0.25,0.35],armR:[-0.85,0.25,0.35]},ph);
        else P(this.hero,4,{x,z:0.65,rotY:0.45,expr:"senyum",handLTarget:[-0.34,0.82,0.42],handRTarget:[0.34,0.82,0.42],headYaw:0.3});
        prop(this.crates[0],4,x+0.18,0.72,0.98,0.1);
        P(this.official,4,{x:0.95,z:0.25,rotY:-0.6,expr:"netral",armL:[0.35,0.55,1.4],armR:[0.35,0.55,1.4]});
        prop(this.table,4,1.35,0,-0.85,-0.12);
        prop(this.plate,4,1.30,0.78,-0.85,0.4);
        camShot(4,30,16,4.35,3.85,1.60,1.72,0.98,1.00,x*0.35+0.1);break;}
      case 22:{show(this.hero,this.official); // bobot susut harga ditekan: timbangan
        const shrink=seg(u,0.25,0.8);
        P(this.hero,4,{x:-0.80,z:0.55,rotY:0.50,expr:"sedih",lean:0.16,headPitch:0.38,headYaw:0.3,
          handRTarget:[0.42,0.85,0.40],armL:[0.2,0.3,0.6]});
        prop(this.table,4,0.35,0,-0.30,0.06);
        prop(this.scaleP,4,0.30,0.78,-0.32,0.15);
        const cr=prop(this.crates[0],4,0.30,1.58-shrink*0.10,-0.32,0.15);
        cr.scale.setScalar(1-shrink*0.28);
        P(this.official,4,{x:1.25,z:0.30,rotY:-0.6,expr:"serius",handLTarget:[-0.55,0.82,0.38],armR:[0.35,0.55,1.4]});
        prop(this.money,4,0.72,0.80,0.55,0.4);
        camShot(4,-32,-18,3.45,3.95,1.52,1.40,0.92,0.88,0.05);break;}
      case 23:{show(this.hero,this.bapak,this.ibu,this.teman); // warga menertawakan
        const reach=pulse(u,0.1,0.8);
        P(this.hero,0,{x:-0.85,z:0.5,rotY:0.3,expr:"serius",y:-0.32*reach,lean:0.15+0.38*reach,
          legL:[-0.15,0.1+2.1*reach],legR:[-0.1-1.35*reach,0.1+1.35*reach],headPitch:0.25+0.25*reach,
          handRTarget:[0.42,lerp(0.88,0.32,reach),0.45],handLTarget:[-0.42,0.70,0.35]});
        prop(this.net,0,-0.25,lerp(0.66,0.16,reach),0.98,0.2,lerp(0.25,0.85,reach));
        prop(this.buckets[0],0,-1.55,0,0.90);
        laugh(this.bapak,0,0.70,0.05,-0.62,0); laugh(this.ibu,0,1.35,-0.50,-0.65,2.0); laugh(this.teman,0,0.25,-0.75,-0.35,4.0);
        camShot(0,36,22,4.45,3.95,1.78,1.62,0.98,0.95,-0.05);break;}
      case 24:{show(this.hero,this.official); // tahan udang bila harga murah: telapak stop
        const stop=seg(u,0.25,0.65);
        P(this.hero,4,{x:-0.55,z:0.55,rotY:0.50,expr:"serius",lean:0.06,
          handRTarget:[lerp(0.35,0.62,stop),lerp(0.80,1.12,stop),0.48],handLTarget:[-0.42,0.72,0.35],headYaw:0.35});
        prop(this.crates[0],4,-1.20,0,0.90,0.15);
        P(this.official,4,{x:0.85,z:0.30,rotY:-0.6,expr:"kaget",lean:-0.06*stop,
          handLTarget:[-0.55,0.85,0.40],armR:[0.2,0.3,0.6],headYaw:-0.3});
        prop(this.money,4,0.35,0.82,0.80,0.4);
        camShot(4,-22,-38,3.65,3.15,1.46,1.62,0.98,1.02,-0.05);break;}
      case 25:{show(this.hero,this.teman); // kolam menghasilkan: panen jaring penuh
        const lift=seg(u,0.2,0.75);
        P(this.hero,0,{x:-0.60,z:0.45,rotY:0.35,expr:"senyum",lean:0.28-lift*0.18,headPitch:0.30-lift*0.22,
          handLTarget:[-0.32,0.72+lift*0.35,0.42],handRTarget:[0.44,0.78+lift*0.38,0.45],legL:[0.12,0.25],legR:[-0.18,0.3]});
        prop(this.net,0,0.08,lerp(0.18,0.78,lift),0.98,0.2,lerp(0.85,0.30,lift));
        for(let i=0;i<3;i++)prop(this.shrimps[i],0,-0.08+i*0.18,lerp(0.30,0.92,lift),0.98,i*1.6);
        prop(this.crates[0],0,0.85,0,0.92,0.15); prop(this.crates[1],0,0.85,0.42,0.92,-0.1);
        P(this.teman,0,{x:1.55,z:-0.35,rotY:-0.55,expr:"kaget",armR:[-1.0,0.3,0.2]});
        camShot(0,28,44,3.95,4.45,1.38,1.58,0.90,0.98,0.05);break;}
      case 26:{show(this.hero,this.bapak,this.ibu,this.youth); // yang menertawakan datang belajar
        const gest=Math.sin(u*Math.PI*3)*0.18;
        P(this.hero,0,{x:-0.80,z:0.55,rotY:0.55,expr:"senyum",
          armR:[-1.05+gest,0.35,0.35],armL:[-0.55-gest,0.4,0.6],headYaw:0.35});
        prop(this.shrimps[0],0,-0.22,0.72,0.98,-0.4);
        P(this.bapak,0,{x:0.45,z:0.10,rotY:-0.55,expr:"netral",...kneel,handRTarget:[0.40,0.34,0.45],handLTarget:[-0.32,0.44,0.42]});
        prop(this.buckets[1],0,0.95,0,0.80);
        P(this.ibu,0,{x:1.15,z:-0.45,rotY:-0.6,expr:"senyum",armR:[-0.5,0.3,0.7]});
        P(this.youth,0,{x:0.05,z:-0.75,rotY:-0.35,expr:"netral",armL:[0.2,0.3,0.8],armR:[0.2,0.3,0.8]});
        camShot(0,-30,-16,4.35,3.85,1.74,1.60,0.98,0.96,0.05);break;}
      case 27:{show(this.hero,this.teman,this.teman2,this.youth,this.youth2,this.bapak); // 30 warga kelompok
        const raise=seg(u,0.35,0.75);
        P(this.hero,0,{x:-0.15,z:0.45,rotY:0.1,expr:"senyum",armR:[-0.4-raise*1.9+Math.sin(f*0.28)*0.20*raise,0.4,0.2],armL:[-0.4-raise*1.9+Math.cos(f*0.28)*0.20*raise,0.4,0.2],headPitch:-0.08*raise});
        const folks:[Person,number,number,number][]=[[this.teman,-1.15,0.05,0.45],[this.teman2,0.85,0.05,-0.45],[this.youth,-0.75,-0.65,0.3],[this.youth2,0.50,-0.70,-0.3],[this.bapak,1.45,-0.60,-0.5]];
        folks.forEach(([p,x,z,ry],i)=>P(p,0,{x,z,rotY:ry,expr:"senyum",
          armR:i%2?[0.2,0.3,0.6]:[-0.3-raise*1.8,0.4,0.2],armL:i%2?[-0.3-raise*1.8,0.4,0.2]:[0.2,0.3,0.6]}));
        prop(this.buckets[0],0,-0.80,0,0.98);prop(this.buckets[2],0,0.62,0,0.98);prop(this.crates[0],0,0.02,0,1.10,0.1);
        camShot(0,20,6,4.85,4.30,1.18,1.34,1.05,1.05,0);break;}
      case 28:{show(this.hero,this.youth); // kolam 5 ha panen kuintal: wide + kincir + krat tumpuk
        const x=lerp(-1.25,-0.35,seg(u,0,0.6));
        if(u<0.6)walk(this.hero,0,{x,z:0.6,rotY:1.25,expr:"senyum",armR:[-0.25,0.42,0.35]},ph);
        else P(this.hero,0,{x,z:0.6,rotY:0.20,expr:"senyum",armR:[-1.15,0.35,0.1],headYaw:0.35});
        prop(this.aerators[0],0,-2.05,0.02,-1.15,0.2); prop(this.aerators[1],0,2.35,0.02,-1.95,-0.3);
        prop(this.crates[0],0,0.60,0,0.92,0.12);prop(this.crates[1],0,0.60,0.42,0.92,-0.08);prop(this.crates[2],0,1.35,0,0.88,0.3);
        P(this.youth,0,{x:1.85,z:0.30,rotY:-0.5,expr:"senyum",handLTarget:[-0.45,0.80,0.35],armR:[0.2,0.3,0.6]});
        camShot(0,-26,-12,5.35,4.80,2.25,2.00,1.00,0.98,0.10);break;}
      case 29:{show(this.hero,this.official,this.ibu); // kirim restoran Jakarta harga lebih baik
        const give=seg(u,0.35,0.75);
        P(this.hero,4,{x:-0.75,z:0.55,rotY:0.55,expr:"senyum",lean:0.10,
          handRTarget:[lerp(0.35,0.62,give),0.95,0.42],armL:[0.2,0.3,0.6],headYaw:0.35});
        prop(this.crates[0],4,-1.35,0,0.90,0.15);prop(this.crates[1],4,-1.35,0.42,0.90,-0.1);
        P(this.official,4,{x:0.65,z:0.30,rotY:-0.6,expr:"senyum",
          handLTarget:[lerp(-0.35,-0.58,give),0.95,0.42],armR:[0.2,0.3,0.6],headYaw:-0.3});
        prop(this.money,4,lerp(-0.05,0.18,give),0.92,0.98,0.3);
        P(this.ibu,4,{x:1.40,z:-0.45,rotY:-0.55,expr:"senyum",armR:[-0.55,0.3,0.7]});
        prop(this.table,4,1.45,0,-1.05,-0.12);prop(this.plate,4,1.42,0.78,-1.05,0.5);
        camShot(4,26,40,4.05,3.55,1.66,1.50,0.98,0.96,0);break;}
      case 30:{show(this.hero,this.official,this.teman2); // penghargaan kelompok berprestasi
        const lift=seg(u,0.2,0.65);
        P(this.hero,4,{x:-0.40,y:0.34,z:-2.85,rotY:0.15,expr:"senyum",
          handLTarget:[-0.42,0.85+lift*0.35,0.42],handRTarget:[0.42,0.85+lift*0.35,0.42],headPitch:-0.05});
        prop(this.cert,4,-0.40,1.28+lift*0.38,-2.42,0.08);
        P(this.official,4,{x:0.85,y:0.34,z:-3.05,rotY:-0.5,expr:"senyum",armR:[-0.7,0.3,0.35]});
        prop(this.table,4,1.35,0.34,-3.15,0.05);
        prop(this.trophy,4,1.35,1.12,-3.15);
        P(this.teman2,4,{x:1.65,z:0.35,rotY:0.35,expr:"senyum",armR:[-1.6+Math.sin(f*0.30)*0.25,0.35,0.25]});
        camShot(4,-24,-10,4.15,3.65,1.42,1.60,1.28,1.34,-0.15,-1.55);break;}
      case 31:{show(this.hero,this.youth,this.youth2,this.ibu); // berbagi ilmu lingkaran belajar
        const gest=Math.sin(u*Math.PI*2.5)*0.20;
        P(this.hero,0,{x:-0.85,z:0.5,rotY:0.55,expr:"senyum",
          armR:[-1.15+gest,0.35,0.3],armL:[-0.65-gest,0.4,0.55],headYaw:0.35});
        prop(this.book,0,-0.30,0.78,0.95,0.3);
        P(this.youth,0,{x:0.35,z:0.15,rotY:-0.55,expr:"senyum",...kneel,handRTarget:[0.40,0.34,0.45],handLTarget:[-0.32,0.44,0.42]});
        prop(this.buckets[3],0,0.88,0,0.82);
        P(this.youth2,0,{x:1.05,z:-0.40,rotY:-0.6,expr:"senyum",armR:[-0.5,0.3,0.7]});
        P(this.ibu,0,{x:-0.05,z:-0.75,rotY:-0.3,expr:"netral",armL:[0.2,0.3,0.8],armR:[0.2,0.3,0.8]});
        camShot(0,34,20,4.55,4.05,1.70,1.56,0.98,0.96,-0.05);break;}
      case 32:{show(this.hero,this.teman,this.teman2,this.youth); // studi banding kolam + rumah makan lesehan
        const x=lerp(-1.15,-0.45,seg(u,0,0.7));
        if(u<0.7)walk(this.hero,4,{x,z:0.75,rotY:1.25,expr:"senyum",armR:[-0.6,0.35,0.3]},ph);
        else P(this.hero,4,{x,z:0.75,rotY:0.45,expr:"senyum",armR:[-1.10,0.35,0.2],headYaw:0.35});
        prop(this.table,4,0.75,0,-0.55,0.08);prop(this.plate,4,0.55,0.78,-0.55,0.4);prop(this.plate2,4,1.05,0.78,-0.60,1.8);
        P(this.teman,4,{x:0.35,z:-1.35,rotY:-0.15,sit:1,expr:"senyum",headPitch:0.35,handLTarget:[-0.20,0.72,0.40],handRTarget:[0.20,0.72,0.40]});
        P(this.teman2,4,{x:1.25,z:-1.35,rotY:-0.25,sit:1,expr:"senyum",headPitch:0.30,handLTarget:[-0.20,0.72,0.40],handRTarget:[0.20,0.72,0.40]});
        P(this.youth,4,{x:1.75,z:0.25,rotY:-0.7,expr:"kaget",armL:[-0.9,0.3,0.2]});
        prop(this.crates[0],4,-1.65,0,0.85,0.2);
        camShot(4,-28,-14,4.65,4.10,1.85,1.66,0.95,0.92,0.05);break;}
      case 33:{show(this.hero,this.teman,this.teman2,this.youth,this.ibu,this.bapak); // payoff sekampung
        const wave=seg(u,0.3,0.7);
        P(this.hero,0,{x:-0.15,z:0.5,rotY:0.1,expr:"senyum",armR:[-0.4-wave*2.0,0.4,0.2],handLTarget:[-0.48,0.76,0.36]});
        prop(this.shrimps[0],0,-0.68,0.84,0.88,-0.4);
        prop(this.crates[0],0,-0.75,0,1.05,0.12);
        P(this.teman,0,{x:-1.10,z:0.12,rotY:0.4,expr:"senyum",armR:[-0.3-wave*1.9,0.4,0.2]});
        P(this.teman2,0,{x:0.85,z:0.12,rotY:-0.4,expr:"senyum",armL:[-0.3-wave*1.9,0.4,0.2]});
        P(this.youth,0,{x:-0.78,z:-0.68,rotY:0.3,expr:"senyum",armR:[-0.3-wave*1.8,0.4,0.25]});
        P(this.ibu,0,{x:0.55,z:-0.72,rotY:-0.3,expr:"senyum",armL:[-0.3-wave*1.8,0.4,0.25]});
        P(this.bapak,0,{x:1.45,z:-0.65,rotY:-0.5,expr:"senyum",armR:[-0.3-wave*1.7,0.4,0.25]});
        prop(this.buckets[0],0,1.30,0,0.90);prop(this.buckets[2],0,-1.55,0,0.88);
        camShot(0,-20,-6,4.55,5.15,1.80,2.05,1.02,1.04,0);break;}
      default:{show(this.hero);P(this.hero,zone,{expr:"netral"});camShot(zone,0,14,4.2,3.7,1.62,1.62,1.02,1.02);break;}
    }
  }
}
