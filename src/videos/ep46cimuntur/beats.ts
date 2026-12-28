// Ep.46 Karung Sungai Cimuntur — 3D sungguhan, aksi berfase sebab-akibat.
// V2 KAMERA (keluhan Rangga 28 Des: view/angle dimainkan biar hidup):
// peta kamera per beat — azimuth 3/4 kiri/kanan, over-shoulder, low/high
// angle ringan, side profile pungut/tanam, ECU prop/karung/tangan/sampah,
// wide establishing maks 3 (beat 5/23/33), skala berganti tiap beat
// (medium 45-60%, CU maks ~65% kepala utuh, wide 36-42%), gerakan bermakna
// (dolly/push reveal, pan aliran sungai, tilt sampah/mata air, arc kecil
// saat kerja, track samping menyusuri sungai). Hard cut antar beat, sumbu
// dijaga, kamera tidak goyang/filler. Audio/naskah/caption tidak diubah.
import * as THREE from "three";
import { Person, Pose, lerp, seg, pulse, mat, mesh, V3, canvasTex, matTex, limbBetween, tube, clamp01, ease, noiseBump, bumpTex, skyEnvTex } from "./people";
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
import { house, tree, bush, certificate, phone, bag, simpleChair } from "./world";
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
function ecoChair(){
  const g=new THREE.Group(); const cols=["#3a9ad9","#e86a2a","#7ac74f","#f0c94a","#d63a2e"];
  for(let r=0;r<3;r++)for(let i=0;i<4;i++){const b=bottleProp(cols[(r+i)%5]);b.position.set(-0.30+i*0.20,0.02+r*0.15,-0.18);b.rotation.z=Math.PI/2;g.add(b);}
  for(let r=0;r<3;r++)for(let i=0;i<4;i++){const b=bottleProp(cols[(r+i+2)%5]);b.position.set(-0.30+i*0.20,0.50+r*0.15,-0.30);b.rotation.z=Math.PI/2;g.add(b);}
  const seat=mesh(new THREE.BoxGeometry(0.85,0.05,0.55),mat("#966f42",0.9),0,0.48,-0.05);g.add(seat);
  return g;
}

export class Scene3d{
  root=new THREE.Group();
  hero:Person; ibu:Person; bapak:Person; teman:Person; teman2:Person; youth:Person; youth2:Person; official:Person;
  all:Person[]; zones:THREE.Group[]=[];
  sacks=[sackProp("#e8e0cc",0.7),sackProp("#d8e4c8",0.5),sackProp("#f0d8b8",0.6),sackProp("#e8e0cc",0.4),sackProp("#cfe0ea",0.55),sackProp("#e8e0cc",0.8)];
  trash:THREE.Group[]=[]; seedlings:THREE.Group[]=[]; youngTrees:THREE.Group[]=[];
  ecoBottles:THREE.Group[]=[]; bats:{g:THREE.Group;wl:THREE.Mesh;wr:THREE.Mesh}[]=[];
  phoneP=phone(); cert=certificate(); cert2=certificate(); trophy=trophyProp();
  can=wateringCan(); shovel=shovelProp(); bench=benchProp(); table=tableProp(1.5); table2=tableProp(1.2);
  chairEco=ecoChair(); bagP=bag("#31517d"); plasticBag=trashBagProp("#3a3f46");
  book=mesh(new THREE.BoxGeometry(0.34,0.06,0.46),mat("#31517d",0.8),0,0,0,false);
  stick=mesh(new THREE.CylinderGeometry(0.02,0.02,0.55,8),mat("#8a6a42",0.9),0,0,0,false);
  drops:THREE.Mesh[]=[]; waterMats:THREE.MeshStandardMaterial[]=[];
  sun!:THREE.DirectionalLight;
  waterSurfs:{m:THREE.Mesh;amp:number;ph:number}[]=[];
  causticMats:THREE.MeshBasicMaterial[]=[];
  foamItems:{m:THREE.Mesh;bx:number;sp:number;ph:number}[]=[];
  props:THREE.Object3D[]=[];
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
    this.hero=new Person({hair:"rambut",shirt:"#1f8a4c",accent:"#f6f2e8",cloth:"stripes",pants:"#3c4a63"});
    this.ibu=new Person({hair:"kerudung",hairColor:"#7d4a9e",shirt:"#b84a6e",accent:"#ffffff",cloth:"dots",pants:"#5a3a5e",scale:0.94});
    this.bapak=new Person({hair:"peci",shirt:"#7a5a34",accent:"#e8c98a",cloth:"batik",pants:"#4a4238",scale:0.96,belly:1.06});
    this.teman=new Person({hair:"rambut",shirt:"#31517d",accent:"#f0c94a",cloth:"stripes",pants:"#3c3a34",scale:0.98});
    this.teman2=new Person({hair:"kuncir",shirt:"#e87ab0",accent:"#ffffff",cloth:"dots",pants:"#31435c",scale:0.95});
    this.youth=new Person({hair:"rambut",shirt:"#e8b13c",accent:"#31517d",cloth:"plaid",pants:"#4a4238",scale:0.97});
    this.youth2=new Person({hair:"kerudung",hairColor:"#2e7d6b",shirt:"#f0c94a",accent:"#ffffff",cloth:"dots",pants:"#5a3a5e",scale:0.93});
    this.official=new Person({hair:"peci",shirt:"#31517d",accent:"#f6f2e8",cloth:"stripes",pants:"#2b2e33",scale:0.99,glasses:true});
    this.all=[this.hero,this.ibu,this.bapak,this.teman,this.teman2,this.youth,this.youth2,this.official];
    for(const p of this.all)this.root.add(p.group);
    const tcols=["#3a9ad9","#e86a2a","#f0c94a","#d63a2e","#e8e4da"];
    for(let i=0;i<16;i++)this.trash.push(i%3===2?trashBagProp(i%2?"#2b2e33":"#5a6169"):bottleProp(tcols[i%5]));
    for(let i=0;i<8;i++)this.seedlings.push(seedlingProp());
    for(let i=0;i<7;i++)this.youngTrees.push(youngTree(0.9+(i%3)*0.18));
    for(let i=0;i<12;i++)this.ecoBottles.push(bottleProp(tcols[i%5]));
    for(let i=0;i<3;i++){
      const g=batProp(); const m=mat("#4a3428",0.9,{side:THREE.DoubleSide});
      const wl=mesh(new THREE.SphereGeometry(0.30,12,8),m,-0.30,0.04,0,false); wl.scale.set(1.15,0.10,0.45);
      const wr=mesh(new THREE.SphereGeometry(0.30,12,8),m,0.30,0.04,0,false); wr.scale.set(1.15,0.10,0.45);
      g.add(wl,wr); this.bats.push({g,wl,wr});
    }
    for(let i=0;i<10;i++){const d=mesh(new THREE.SphereGeometry(0.022,8,6),mat("#7ac4e8",0.25,{transparent:true,opacity:0.85}),0,0,0,false);d.scale.y=1.6;this.drops.push(d);}
    this.props=[...this.sacks,...this.trash,...this.seedlings,...this.youngTrees,...this.ecoBottles,
      ...this.bats.map(b=>b.g),...this.drops,this.phoneP,this.cert,this.cert2,this.trophy,this.can,
      this.shovel,this.bench,this.table,this.table2,this.chairEco,this.bagP,this.plasticBag,this.book,this.stick];
    for(const p of this.props)this.root.add(p);
  }
  private ground(zg:THREE.Group,color:string,accents:string[]){
    const geo=new THREE.PlaneGeometry(30,34,60,60); geo.rotateX(-Math.PI/2);
    const pa=geo.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<pa.count;i++){const x=pa.getX(i),wz=pa.getZ(i)-4;
      // rata di panggung aktor/rumah, bergundukan halus makin ke tepi
      const edge=Math.max(clamp01((Math.abs(x)-6.5)/5),clamp01((wz-3.2)/4),clamp01((-wz-9.5)/5));
      pa.setY(i,edge*(Math.sin(x*0.55+wz*0.4)*0.10+Math.sin(x*1.3-wz*0.9)*0.05));}
    geo.computeVertexNormals();
    const g=mesh(geo,matTex(canvasTex(`tanah46-${color}`,256,256,(c,w,h)=>{
      c.fillStyle=color;c.fillRect(0,0,w,h);
      for(let i=0;i<900;i++){c.fillStyle=accents[i%accents.length];c.fillRect((i*37)%w,(i*61)%h,4+(i%5),2+(i%3));}
      for(let i=0;i<18;i++){c.fillStyle="rgba(150,118,74,0.30)";c.beginPath();c.ellipse((i*53)%w,(i*71)%h,20+(i%4)*10,8+(i%3)*5,i,0,7);c.fill();}
    },10,10),0.96,{bumpMap:noiseBump("tanah",10,10,800,3000),bumpScale:0.18}),0,0,-4,false,true);
    zg.add(g);
  }
  // permukaan air berombak (4) + bening (5) + pantulan langit (9)
  private waterSurf(w:number,d:number,segX:number,segZ:number,amp:number,ph=0){
    const geo=new THREE.PlaneGeometry(w,d,segX,segZ); geo.rotateX(-Math.PI/2);
    const m=mat("#6a9a8a",0.15,{metalness:0.0,transparent:true,opacity:0.94,
      envMap:skyEnvTex(),envMapIntensity:0.28,
      bumpMap:noiseBump("riak-air",8,3,500,2200),bumpScale:0.10,depthWrite:false});
    this.waterMats.push(m);
    const o=mesh(geo,m,0,0,0,false,true); o.renderOrder=3;
    this.waterSurfs.push({m:o,amp,ph}); return o;
  }
  private caustics(w:number,d:number){
    const m=new THREE.MeshBasicMaterial({map:causticTex(),transparent:true,opacity:0.05,
      blending:THREE.AdditiveBlending,depthWrite:false});
    this.causticMats.push(m);
    const geo=new THREE.PlaneGeometry(w,d); geo.rotateX(-Math.PI/2);
    const o=new THREE.Mesh(geo,m); o.renderOrder=2; return o;
  }
  private aoDisc(x:number,z:number,r:number,op=0.85){
    const geo=new THREE.PlaneGeometry(r*2,r*2); geo.rotateX(-Math.PI/2);
    const o=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:aoTex(),transparent:true,
      opacity:op,depthWrite:false}));
    o.position.set(x,0.021,z); o.renderOrder=1; return o;
  }
  private mist(z:number,y:number,h:number,op:number){
    const o=new THREE.Mesh(new THREE.PlaneGeometry(30,h),
      new THREE.MeshBasicMaterial({map:mistTex(),transparent:true,opacity:op,depthWrite:false}));
    o.position.set(0,y,z); o.renderOrder=4; return o;
  }
  private hills(zg:THREE.Group,bare=false){
    const cols=bare?["#9a8a6a","#a89878","#8a7a5c"]:["#5d9440","#6da34e","#4c8438"];
    [[-7,-13,5.2],[0,-15,6.5],[7.5,-13,5.0]].forEach(([x,z,r],i)=>{
      const geo=displace(new THREE.SphereGeometry(r,30,20),r*0.055,0.55,i*3.1);
      const h=mesh(geo,mat(cols[i%3],bare?0.95:0.9,{flatShading:true,
        bumpMap:noiseBump(bare?"bukit-gundul":"bukit-hijau",6,4,bare?1500:900,2600),
        bumpScale:bare?0.5:0.3}),x,-r*0.45,z,false);
      h.scale.set(1,0.62,0.55); zg.add(h);
    });
    // kabut latar bukit (10): dua lapis mist di belakang sungai, tidak menutup tokoh
    zg.add(this.mist(-6.2,1.05,2.1,0.055),this.mist(-9.6,1.7,3.2,0.10));
    for(let i=0;i<5;i++){const cl=new THREE.Group();
      for(let j=0;j<4;j++){const b=blob(0.55+(j%2)*0.25,"#ffffff",j*0.55-0.8,(j%2)*0.18,0,0.55);
        (b.material as THREE.MeshStandardMaterial).emissive=new THREE.Color(0xffffff);
        (b.material as THREE.MeshStandardMaterial).emissiveIntensity=0.32; cl.add(b);}
      cl.position.set(-6+i*3.2,5.2+(i%2)*0.7,-11-(i%3)); zg.add(cl);}
  }
  private river(zg:THREE.Group){
    // dasar sungai berkerikil terlihat saat air jernih (5) + caustics (7)
    const bedGeo=new THREE.PlaneGeometry(26,3.7,52,8); bedGeo.rotateX(-Math.PI/2);
    {const pa=bedGeo.attributes.position as THREE.BufferAttribute;
     for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i);
       pa.setY(i,-0.10+Math.sin(x*1.1+z*2.0)*0.025+(hash2(Math.round(x*8),Math.round(z*8))-0.5)*0.05);}
     bedGeo.computeVertexNormals();}
    const bed=mesh(bedGeo,matTex(pebbleTex(),0.55,{bumpMap:noiseBump("kerikil-dasar",8,2,1600,2400),bumpScale:0.3}),0,0,-1.45,false,true);
    zg.add(bed);
    const caus=this.caustics(26,3.4); caus.position.set(0,-0.015,-1.45); zg.add(caus);
    // permukaan berombak mengalir (4), bening progresif (5), pantulan langit (9)
    const water=this.waterSurf(26,3.4,110,16,0.022); water.position.set(0,0.07,-1.45); zg.add(water);
    // tepian tanah bergundukan + bump (1+2), jalur tanah kasar matte (3)
    const bankGeo=(d:number)=>{const g2=new THREE.BoxGeometry(26,0.16,d,72,1,4);
      const pa=g2.attributes.position as THREE.BufferAttribute;
      for(let i=0;i<pa.count;i++){if(pa.getY(i)>0.05){const x=pa.getX(i),z=pa.getZ(i);
        pa.setY(i,pa.getY(i)+Math.sin(x*1.7+z*3.1)*0.022+(hash2(Math.round(x*6),Math.round(z*6))-0.5)*0.035);}}
      g2.computeVertexNormals(); return g2;};
    const bankF=mesh(bankGeo(1.1),mat("#a8845c",0.98,{bumpMap:noiseBump("tepi-tanah",12,2,1000,3200),bumpScale:0.28}),0,0.03,0.55,false,true); bankF.rotation.x=0.10; zg.add(bankF);
    const bankB=mesh(bankGeo(1.4),mat("#8a9a5c",0.98,{bumpMap:noiseBump("tepi-rumput",12,2,1000,3200),bumpScale:0.28}),0,0.10,-3.65,false,true); bankB.rotation.x=-0.12; zg.add(bankB);
    const path=mesh(new THREE.BoxGeometry(26,0.03,1.15),mat("#c9b088",0.98,{bumpMap:noiseBump("jalan-tanah",12,2,700,3000),bumpScale:0.16}),0,0.015,1.95,false,true); zg.add(path);
    for(let i=0;i<22;i++){ // batu tepian bervolume + rumput foreground
      const x=-6+((i*1.37)%12), z=i%2?-0.35:0.75;
      if(i%3===0){zg.add(rock(0.16+(i%4)*0.05,x,0.10,z,0.65,z<0,i*1.3)); zg.add(this.aoDisc(x,z,0.30,0.7));}
      else{const gr=new THREE.Group();for(let j=0;j<5;j++){const bl=mesh(new THREE.ConeGeometry(0.024,0.24,6),mat(j%2?"#4c9440":"#67b356",0.65,{emissive:0x1e4d16,emissiveIntensity:0.18}),(j-2)*0.04,0.12,0,false);bl.rotation.z=(j-2)*0.18;gr.add(bl);}gr.position.set(x,0.08,z+0.55);zg.add(gr);}
    }
    // batu jeram di tengah aliran + buih emissive halus mengalir (11), bukan sparkle
    const foamM=()=>new THREE.MeshStandardMaterial({map:foamTex(),transparent:true,opacity:0.5,
      roughness:0.35,emissive:0xbfe4ff,emissiveIntensity:0.35,emissiveMap:foamTex(),depthWrite:false});
    for(let i=0;i<7;i++){const x=-5.4+i*1.8+(i%2)*0.4,z=-1.15-(i%3)*0.55;
      zg.add(rock(0.20+(i%3)*0.07,x,0.02,z,0.62,true,i*2.7+5));}
    for(let i=0;i<16;i++){const x=-6+((i*1.53)%12),z=-2.5+(i%4)*0.62;
      const geo=new THREE.PlaneGeometry(0.55+(i%3)*0.28,0.20+(i%2)*0.10); geo.rotateX(-Math.PI/2);
      const fm=foamM(); const fo=new THREE.Mesh(geo,fm);
      fo.position.set(x,0.105,z); fo.renderOrder=5; zg.add(fo);
      this.foamItems.push({m:fo,bx:x,sp:0.10+(i%4)*0.035,ph:i*1.37});}
  }
  private buildZones(){
    const mk=(i:number)=>{const g=new THREE.Group();g.position.x=ZX[i];this.root.add(g);this.zones.push(g);return g;};
    const put=(zg:THREE.Group,o:THREE.Object3D,x:number,z:number,ry=0)=>{o.position.set(x,0,z);o.rotation.y=ry;zg.add(o);return o;};
    // Z0 tepian Sungai Cimuntur
    {const zg=mk(0);this.ground(zg,"#6da34e",["#5d9440","#7db35c","#8fae56"]);this.river(zg);this.hills(zg);
     put(zg,house(3.0,2.4,2.7,"#f6ecd4","#b84a3a"),-4.3,-6.8,0.28);
     put(zg,house(3.2,2.6,2.8,"#cfe0ea","#31517d"),4.4,-7.0,-0.30);
     put(zg,house(2.6,2.2,2.4,"#f6d8b8","#2e7d6b"),0.4,-7.6,0.08);
     put(zg,tree(1.15),-4.4,-4.4);put(zg,tree(1.0),4.5,-4.3);put(zg,tree(0.9),-6.2,-3.0);put(zg,tree(0.95),6.3,-3.1);
     put(zg,bush(1.1),-2.2,-3.6);put(zg,bush(1.0),2.3,-3.7);put(zg,bush(0.9),-1.9,1.15);put(zg,bush(0.85),2.0,1.2);
     // pagar bambu sisi
     for(const sx of[-3.4,3.4])for(let i=0;i<5;i++)zg.add(mesh(new THREE.CylinderGeometry(0.035,0.04,0.95,7),mat("#c9b06a",0.9),sx,0.48,-0.6+i*0.42,false));
    }
    // Z1 kampung + sekolah
    {const zg=mk(1);this.ground(zg,"#77a854",["#689a48","#86b862","#97c472"]);this.hills(zg);
     const road=mesh(new THREE.BoxGeometry(26,0.03,1.7),mat("#b8a888",0.98),0,0.015,1.35,false,true);zg.add(road);
     put(zg,house(4.4,2.8,3.2,"#f6ecd4","#b84a3a"),0,-6.4,0.04); // sekolah
     put(zg,house(2.8,2.3,2.6,"#cfe0ea","#2e7d6b"),-4.6,-5.9,0.3);
     put(zg,house(2.8,2.3,2.6,"#f6d8b8","#31517d"),4.7,-6.0,-0.3);
     put(zg,tree(1.1),-3.2,-2.2);put(zg,tree(1.0),3.4,-2.1);put(zg,bush(1.0),-2.0,-2.8);put(zg,bush(0.9),2.1,-2.9);
     const pole=new THREE.Group();pole.add(mesh(new THREE.CylinderGeometry(0.03,0.04,3.4,8),mat("#8a929c",0.5,{metalness:0.5}),0,1.7,0));
     const flagM=mesh(new THREE.BoxGeometry(0.85,0.26,0.02),mat("#d63a2e",0.85),0.45,3.18,0,false);pole.add(flagM);
     const flagW=mesh(new THREE.BoxGeometry(0.85,0.26,0.02),mat("#f6f2e8",0.85),0.45,2.92,0,false);pole.add(flagW);
     put(zg,pole,2.35,-2.55);
     for(let i=0;i<8;i++)zg.add(mesh(new THREE.CylinderGeometry(0.03,0.035,0.8,7),mat("#c9b06a",0.9),-3.5+i*1.0,0.4,-1.55,false));
    }
    // Z2 bukit gundul + mata air
    {const zg=mk(2);this.ground(zg,"#8a9a5c",["#7a8a4e","#9aaa6a","#a8a35c"]);this.hills(zg,true);
     const slopeGeo=new THREE.BoxGeometry(18,0.5,7,36,1,10);
     {const pa=slopeGeo.attributes.position as THREE.BufferAttribute;
      for(let i=0;i<pa.count;i++){if(pa.getY(i)>0.2){const x=pa.getX(i),z=pa.getZ(i);
        pa.setY(i,pa.getY(i)+Math.sin(x*1.2+z*1.8)*0.06+(hash2(Math.round(x*4),Math.round(z*4))-0.5)*0.09);}}
      slopeGeo.computeVertexNormals();}
     const slope=mesh(slopeGeo,mat("#c2a878",0.98,{bumpMap:noiseBump("lereng-gundul",8,4,1500,3000),bumpScale:0.4}),0,0.20,-8.6,false,true);slope.rotation.x=-0.18;zg.add(slope);
     // dasar kolam kerikil + caustics + permukaan bening berombak (4+5+7+9)
     const pondBedGeo=new THREE.CircleGeometry(1.32,28); pondBedGeo.rotateX(-Math.PI/2);
     const pondBed=mesh(pondBedGeo,matTex(pebbleTex(),0.55,{bumpMap:noiseBump("kerikil-dasar",8,2,1600,2400),bumpScale:0.3}),-1.55,-0.03,-0.85,false,true);
     pondBed.scale.set(1,1,0.72); zg.add(pondBed);
     const pondCaus=this.caustics(2.4,1.7); pondCaus.position.set(-1.55,0.005,-0.85); zg.add(pondCaus);
     const pond=this.waterSurf(2.55,1.85,36,24,0.010,2.1);
     (pond.material as THREE.MeshStandardMaterial).alphaMap=canvasTex("kolam-alpha",128,128,(c,w,h)=>{
       const g=c.createRadialGradient(64,64,10,64,64,63);
       g.addColorStop(0,"#ffffff");g.addColorStop(0.82,"#ffffff");g.addColorStop(1,"#000000");
       c.fillStyle=g;c.fillRect(0,0,w,h);});
     pond.position.set(-1.55,0.055,-0.85); zg.add(pond);
     for(let i=0;i<9;i++){const a=i*0.8;zg.add(rock(0.20+(i%3)*0.07,-1.55+Math.cos(a)*1.35,0.10,-0.85+Math.sin(a)*0.95,0.65,true,i*1.9+2));}
     // sinar pagi miring di mata air (padanan volumetric, 10) — jauh dari tokoh
     for(let i=0;i<2;i++){const shaft=new THREE.Mesh(new THREE.PlaneGeometry(0.85,3.4),
       new THREE.MeshBasicMaterial({map:mistTex(),transparent:true,opacity:0.045-i*0.015,
         blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
       shaft.position.set(-2.35+i*0.85,1.55,-1.15); shaft.rotation.z=0.52; shaft.renderOrder=4; zg.add(shaft);}
     for(const [x,z] of [[-3.2,-3.2],[2.9,-3.4],[4.3,-2.2],[-4.5,-1.8]] as const){
       zg.add(mesh(new THREE.CylinderGeometry(0.20,0.26,0.42,10),mat("#8a6a42",0.95),x,0.21,z));
       zg.add(mesh(new THREE.CylinderGeometry(0.19,0.19,0.03,10),mat("#c9b088",0.95),x,0.435,z,false));}
     put(zg,tree(0.95),-4.6,-4.0);put(zg,bush(0.9),3.6,-1.4);put(zg,bush(0.8),-3.4,0.6);
     const path=mesh(new THREE.BoxGeometry(14,0.03,1.1),mat("#c9b088",0.98),0,0.015,1.5,false,true);zg.add(path);
    }
    // Z3 halaman ecobrick
    {const zg=mk(3);this.ground(zg,"#6da34e",["#5d9440","#7db35c","#8fae56"]);this.hills(zg);
     put(zg,house(4.2,2.9,3.2,"#f6ecd4","#2e7d6b"),-0.4,-6.6,0.06);
     put(zg,house(2.7,2.2,2.5,"#f6d8b8","#b84a3a"),4.6,-6.1,-0.3);
     put(zg,tree(1.1),-3.6,-2.4);put(zg,tree(0.95),3.5,-2.2);put(zg,bush(1.0),-2.4,-3.2);put(zg,bush(0.9),2.6,-3.3);
     const yard=mesh(new THREE.BoxGeometry(7.5,0.03,3.4),mat("#c9b088",0.98),0,0.015,0.45,false,true);zg.add(yard);
    }
    // Z4 panggung penghargaan kampung
    {const zg=mk(4);this.ground(zg,"#77a854",["#689a48","#86b862","#97c472"]);this.hills(zg);
     put(zg,house(3.2,2.5,2.8,"#cfe0ea","#b84a3a"),-4.2,-4.8,0.28);
     put(zg,house(3.2,2.5,2.8,"#f6ecd4","#31517d"),4.3,-4.9,-0.28);
     put(zg,tree(1.1),-3.3,-2.6);put(zg,tree(1.05),3.4,-2.5);put(zg,bush(1.0),0,-3.4);
     const stage=mesh(new THREE.BoxGeometry(4.6,0.34,2.2),mat("#966f42",0.9),0,0.17,-0.9,true,true);zg.add(stage);
     const carpet=mesh(new THREE.BoxGeometry(4.4,0.03,2.0),mat("#a62b2b",0.95),0,0.355,-0.9,false,true);zg.add(carpet);
     for(const sx of[-2.15,2.15])zg.add(mesh(new THREE.CylinderGeometry(0.04,0.05,3.1,8),mat("#6b4a2e",0.9),sx,1.55,-1.85));
     const banner=mesh(new THREE.BoxGeometry(4.3,0.52,0.05),matTex(canvasTex("banner46",256,64,(c,w,h)=>{
       c.fillStyle="#1f8a4c";c.fillRect(0,0,w,h);c.fillStyle="#f0c94a";c.fillRect(0,h-10,w,10);
       c.fillStyle="#ffffff";for(let i=0;i<6;i++){c.beginPath();c.arc(28+i*40,26,11,0,7);c.fill();}
     })),0,2.92,-1.85,false);zg.add(banner);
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
    // camShot: interpolasi eased azimuth/jarak/tinggi/lookY antar awal-akhir
    // beat. az derajat (+ kamera kanan tokoh, - kiri), dist skala shot,
    // lookX dinamis utk track mengikuti tokoh. Target z=0.30 (tepian aktor).
    const camShot=(zone:number,az0:number,az1:number,d0:number,d1:number,
        y0:number,y1:number,ly0:number,ly1:number,lookX=0,lookZ=0.30)=>{
      const e=u*u*(3-2*u);
      const az=(az0+(az1-az0)*e)*Math.PI/180, D=(d0+(d1-d0)*e)+0.85;
      const tx=ZX[zone]+lookX, ty=(ly0+(ly1-ly0)*e)+0.12;
      cam.position.set(tx+Math.sin(az)*D,(y0+(y1-y0)*e)+0.02,lookZ+Math.cos(az)*D);
      cam.lookAt(tx,ty,lookZ);};
    const camTo=(zone:number,dist:number)=>camShot(zone,0,0,dist,dist,1.62,1.62,1.02,1.02);
    const zoneOf:Record<number,number>={1:0,2:1,3:1,4:0,5:2,6:1,7:0,8:0,9:0,10:0,11:2,12:2,13:1,14:0,15:0,16:0,17:3,18:3,19:0,20:2,21:0,22:0,23:0,24:0,25:1,26:1,27:4,28:4,29:4,30:0,31:0,32:0,33:0};
    const zone=zoneOf[beat]??0; this.zones[zone].visible=true;
    this.sun.position.set(ZX[zone]+7,11,6); this.sun.target.position.set(ZX[zone],0,0);
    // gelombang mengalir searah arus +x (4), deterministik per frame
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
    const ph=lf*0.30;
    // keadaan sungai: sampah berkurang + air jernih progresif antar beat
    const trashCount=beat<=4?16:beat<=10?13:beat<=16?9:beat<=19?5:beat<=24?3:1;
    const clearK=beat<=10?0:beat<=16?0.35:beat<=19?0.7:1;
    const murky=new THREE.Color(0x4e7358), clear=new THREE.Color(0x1e7fb4);
    for(const m of this.waterMats){m.color.copy(murky).lerp(clear,clearK);
      m.opacity=lerp(0.96,0.60,clearK); m.envMapIntensity=lerp(0.28,0.75,clearK);}
    for(const cm of this.causticMats)cm.opacity=0.04+0.34*clearK;
    for(const fi of this.foamItems){
      const span=12.4; let x=fi.bx+f*fi.sp*0.06; x=-6.2+((x+6.2)%span+span)%span;
      fi.m.position.x=x;
      (fi.m.material as THREE.MeshStandardMaterial).opacity=(0.38+0.45*clearK)*(0.75+0.25*Math.sin(f*0.07+fi.ph));
    }
    const layTrash=(zn:number,n:number,drift=0)=>{
      for(let i=0;i<n;i++){const x=-2.6+((i*1.31)%5.2)+drift*(i%3)*0.12;
        const z=-2.15+(i%4)*0.42; const o=prop(this.trash[i],zn,x,0.10,z,i*1.3,0,i%3===2?0:Math.PI/2.15);
        if(i%3!==2)o.rotation.set(0,i*1.3,Math.PI/2.15);}};
    const sackAt=(idx:number,zn:number,x:number,y:number,z:number,ry=0)=>prop(this.sacks[idx],zn,x,y,z,ry);
    // pose jongkok/berlutut kontak tanah sungguhan
    const kneel:Pose={y:-0.36,lean:0.38,legL:[-0.15,2.35],legR:[-1.5,1.5],headPitch:0.42};
    switch(beat){
      case 1:{show(this.hero,this.bapak,this.ibu);
        const x=lerp(-1.35,-0.35,seg(u,0,0.55));
        if(u<0.55){walk(this.hero,0,{x,z:0.55,rotY:1.25,expr:"serius",armR:[-0.25,0.42,0.35]},ph);sackAt(0,0,x+0.10,0.28,0.88);}
        else{P(this.hero,0,{x,z:0.55,rotY:0.12,expr:"serius",handRTarget:[0.48,0.72,0.30],armL:[0.15,0.25,0.4]});sackAt(0,0,x+0.48,0.14,0.85);}
        P(this.bapak,0,{x:0.95,z:-0.15,rotY:-0.55,expr:"kaget",armR:[-1.15,0.25,0.15],armL:[0.2,0.3,0.7],headYaw:-0.3});
        P(this.ibu,0,{x:1.55,z:-0.75,rotY:-0.6,expr:"kaget",armL:[-0.6,0.35,0.9],armR:[0.15,0.3,0.5]});
        layTrash(0,10);camShot(0,34,22,4.50,3.75,1.25,1.48,0.95,0.98,0.15);break;}
      case 2:{show(this.hero,this.ibu,this.bapak);
        const x=lerp(-1.5,-0.35,seg(u,0,0.6));
        if(u<0.6)walk(this.hero,1,{x,z:0.7,rotY:1.25,expr:"senyum"},ph);
        else P(this.hero,1,{x,z:0.7,rotY:0.12,expr:"senyum",armR:[-2.45+Math.sin(f*0.30)*0.30,0.35,0.25],armL:[0.15,0.22,0.3]});
        P(this.ibu,1,{x:0.85,z:0.1,rotY:-0.45,expr:"senyum",armR:[-0.5,0.25,0.6]});
        P(this.bapak,1,{x:1.45,z:-0.55,rotY:-0.55,expr:"netral",armL:[0.15,0.3,0.8],armR:[0.15,0.3,0.8]});
        sackAt(0,1,-1.15,0,0.95);camShot(1,-20,-10,3.90,3.45,1.72,1.62,1.00,1.02,-0.10);break;}
      case 3:{show(this.hero,this.teman,this.teman2);
        prop(this.bench,1,0.95,0,-0.55,0.1);
        P(this.teman,1,{x:0.62,z:-0.48,rotY:0.15,sit:1,expr:"senyum",headPitch:0.5,handLTarget:[-0.14,0.78,0.34],handRTarget:[0.14,0.78,0.34]});
        prop(this.phoneP,1,0.62,0.86,-0.12,0.15,-0.5);
        P(this.teman2,1,{x:1.28,z:-0.48,rotY:-0.1,sit:1,expr:"senyum",headPitch:0.45,handLTarget:[-0.14,0.78,0.34],handRTarget:[0.14,0.78,0.34]});
        const x=lerp(-1.55,0.35,seg(u,0.05,0.95));
        walk(this.hero,1,{x,z:0.85,rotY:1.3,expr:"serius",armR:[-0.25,0.42,0.35],headYaw:0.35},ph);
        sackAt(0,1,x+0.12,0.28,1.18);camShot(1,26,38,4.35,4.10,1.55,1.50,0.98,0.98,x*0.45+0.05);break;}
      case 4:{show(this.hero);
        layTrash(0,16,u*0.5);
        const x=lerp(-1.2,-0.55,seg(u,0,0.5));
        if(u<0.5)walk(this.hero,0,{x,z:0.45,rotY:1.2,expr:"sedih",headPitch:0.3},ph);
        else P(this.hero,0,{x,z:0.45,rotY:0.35,expr:"sedih",lean:0.22,armR:[-1.0,0.3,0.1],armL:[0.2,0.3,0.5],headPitch:0.38,headYaw:0.25});
        sackAt(0,0,-1.25,0,0.85);camShot(0,-28,-18,4.00,3.50,2.50,2.00,0.75,0.55,-0.30);break;}
      case 5:{show(this.hero);
        const x=lerp(-0.9,-0.25,seg(u,0,0.55));
        if(u<0.55)walk(this.hero,2,{x,z:0.55,rotY:1.2,expr:"sedih"},ph);
        else P(this.hero,2,{x,z:0.55,rotY:-0.25,expr:"sedih",armL:[-0.95+Math.sin(u*7)*0.22,0.35,0.1],armR:[0.2,0.3,0.5],headYaw:-0.45+Math.sin(u*5)*0.25,headPitch:0.18});
        prop(this.seedlings[0],2,0.75,0,0.35);sackAt(0,2,-1.35,0,0.9);
        camShot(2,30,18,5.00,4.65,2.20,1.95,1.00,0.98,0);break;}
      case 6:{show(this.hero,this.teman,this.teman2);
        const x=lerp(-0.5,1.15,seg(u,0.15,0.95));
        prop(this.bagP,1,x-0.34,0.95,0.65,0.2);
        if(u<0.15)P(this.hero,1,{x,z:0.65,rotY:0.2,expr:"serius",armR:[-0.4,0.3,0.5]});
        else walk(this.hero,1,{x,z:0.65,rotY:1.3,expr:"serius",armR:[-0.25,0.42,0.35]},ph);
        sackAt(0,1,x+0.14,0.28,0.98);
        P(this.teman,1,{x:-1.25,z:-0.3,rotY:0.5,expr:"kaget",armR:[-1.0,0.3,0.2]});
        P(this.teman2,1,{x:-0.72,z:-0.75,rotY:0.4,expr:"netral",armL:[-0.5,0.3,0.8]});
        camShot(1,24,36,4.10,3.80,1.50,1.48,0.98,0.98,x*0.45);break;}
      case 7:{show(this.hero);layTrash(0,9);
        // 3 siklus pungut: jongkok raih botol -> angkat -> masukkan karung
        const cyc=(u*3)%1, idx=Math.floor(u*3);
        const reach=pulse(cyc,0.05,0.55), lift=seg(cyc,0.45,0.8);
        P(this.hero,0,{x:-0.45,z:0.45,rotY:0.30,expr:"serius",y:-0.36*reach,lean:0.15+0.42*reach,
          legL:[-0.15-0.1*reach,0.1+2.2*reach],legR:[-0.1-1.4*reach,0.1+1.4*reach],headPitch:0.15+0.35*reach,
          handRTarget:[0.42,lerp(0.85,0.22,reach)+lift*0.55,0.42],handLTarget:[-0.45,0.72,0.30]});
        sackAt(0,0,0.28,0,0.80);
        const bx=lerp(-0.02,0.28,lift),by=lerp(0.16,0.62,lift);
        prop(this.trash[12],0,bx,by,0.88,idx,0,lerp(Math.PI/2.2,0.3,lift));
        camShot(0,42,30,2.80,2.55,1.15,1.05,0.62,0.60,-0.05);break;}
      case 8:{show(this.hero,this.ibu,this.bapak);layTrash(0,7);
        const x=lerp(-1.45,0.15,seg(u,0,0.9));
        walk(this.hero,0,{x,z:0.6,rotY:1.3,expr:"serius",armR:[-0.25,0.42,0.35],headPitch:0.18},ph);
        sackAt(0,0,x+0.12,0.28,0.93);
        P(this.ibu,0,{x:1.05,z:-0.25,rotY:-0.6,expr:"kaget",armR:[-1.15,0.25,0.12],headYaw:-0.3});
        P(this.bapak,0,{x:1.58,z:-0.8,rotY:-0.65,expr:"serius",armL:[-0.9,0.35,0.15],armR:[0.2,0.3,0.8]});
        camShot(0,30,20,3.90,3.65,1.45,1.52,0.98,0.98,x*0.45+0.20);break;}
      case 9:{show(this.hero,this.bapak,this.teman);layTrash(0,7);
        const reach=pulse(u,0.1,0.75);
        P(this.hero,0,{x:-0.75,z:0.5,rotY:0.3,expr:"serius",y:-0.34*reach,lean:0.15+0.4*reach,
          legL:[-0.15,0.1+2.2*reach],legR:[-0.1-1.4*reach,0.1+1.4*reach],headPitch:0.2+0.3*reach,
          handRTarget:[0.42,lerp(0.85,0.25,reach),0.42],handLTarget:[-0.45,0.72,0.3]});
        sackAt(0,0,-0.05,0,0.85);
        // warga mencemooh: tunjuk lalu lipat tangan, badan membelakangi sebagian (diam, mulut tertutup)
        const turn=seg(u,0.45,0.85);
        P(this.bapak,0,{x:0.75,z:0.05,rotY:lerp(-0.6,-2.2,turn),expr:"serius",
          armR:turn<0.5?[-1.15,0.25,0.12]:[0.35,0.55,1.5],armL:[0.35,0.55,1.5],headYaw:-0.2});
        P(this.teman,0,{x:1.35,z:-0.55,rotY:lerp(-0.6,-2.0,turn),expr:"netral",armL:[0.35,0.55,1.5],armR:[0.35,0.55,1.5]});
        camShot(0,36,26,4.00,3.70,1.72,1.62,0.98,0.95,0.05);break;}
      case 10:{show(this.hero);layTrash(0,8,u*0.4);
        const x=lerp(-1.6,1.05,seg(u,0,1));
        walk(this.hero,0,{x,z:0.55,rotY:1.32,expr:"serius",armR:[-0.25,0.42,0.35],headYaw:0.3},ph);
        sackAt(0,0,x+0.12,0.28,0.88);
        camShot(0,18,42,4.15,3.95,1.50,1.42,0.95,0.92,x*0.68);break;}
      case 11:{show(this.hero);
        const dig=pulse(u,0.05,0.5), plant=seg(u,0.5,0.85);
        P(this.hero,2,{x:-0.35,z:0.45,rotY:0.35,expr:"serius",...kneel,
          handRTarget:[0.40,0.30+dig*0.22,0.45],handLTarget:[-0.28,0.42,0.42]});
        prop(this.shovel,2,0.12,0.02+dig*0.20,0.95,0.2,0.5+dig*0.35,0.15);
        const sd=prop(this.seedlings[0],2,lerp(-0.95,0.28,plant),lerp(0,0.02,plant),0.92);
        sd.scale.setScalar(0.85+plant*0.3);
        prop(this.seedlings[1],2,-1.25,0,0.75);prop(this.seedlings[2],2,-1.5,0,1.05);
        sackAt(0,2,-1.05,0,-0.15);camShot(2,-40,-28,2.90,2.65,1.20,1.10,0.65,0.62,0.05);break;}
      case 12:{show(this.hero);
        const pour=seg(u,0.15,0.45)*(1-seg(u,0.8,1));
        P(this.hero,2,{x:-0.55,z:0.45,rotY:0.45,expr:"senyum",lean:0.18+pour*0.22,headPitch:0.35,
          handRTarget:[0.42,0.78,0.40],handLTarget:[-0.30,0.70,0.35],legL:[0.12,0.25],legR:[-0.18,0.3]});
        prop(this.can,2,-0.02,0.52,0.88,0.4,0,-pour*0.65);
        const sd=prop(this.seedlings[0],2,0.48,0,0.95);sd.scale.setScalar(1.05+seg(u,0.3,1)*0.45);
        if(pour>0.25)for(let i=0;i<10;i++){const t=((f*0.045+i*0.13)%1);
          prop(this.drops[i],2,0.30+t*0.20,0.78-t*0.62,0.95+(i%3-1)*0.05);}
        prop(this.seedlings[1],2,1.05,0,0.70);camShot(2,34,24,2.90,2.65,1.32,1.05,0.70,0.55,-0.15);break;}
      case 13:{show(this.hero,this.teman,this.teman2,this.youth);
        const gest=Math.sin(u*Math.PI*3)*0.18;
        P(this.hero,1,{x:-0.75,z:0.55,rotY:0.55,expr:"senyum",
          armR:[-1.05+gest,0.35,0.35],armL:[-0.55-gest,0.4,0.6],headYaw:0.35});
        prop(this.seedlings[0],1,-0.18,0.55,0.95);
        P(this.teman,1,{x:0.45,z:0.05,rotY:-0.55,expr:"netral",armL:[0.2,0.3,0.8],armR:[0.2,0.3,0.8],headYaw:-0.25});
        P(this.teman2,1,{x:1.05,z:-0.45,rotY:-0.6,expr:"senyum",armR:[-0.45,0.3,0.7]});
        P(this.youth,1,{x:0.05,z:-0.75,rotY:-0.35,expr:"netral",armL:[0.35,0.55,1.4],armR:[0.35,0.55,1.4]});
        camShot(1,-30,-18,4.05,3.75,1.68,1.60,1.00,1.00,0.10);break;}
      case 14:{show(this.hero,this.teman,this.teman2,this.youth);layTrash(0,8);
        P(this.bapak,0,{x:9,z:9}); // placeholder hidden below
        this.bapak.group.visible=false;
        const jx=lerp(1.9,0.75,seg(u,0.35,0.9)), jx2=lerp(2.3,1.35,seg(u,0.45,0.95));
        const reach=pulse(u,0.05,0.6);
        P(this.hero,0,{x:-0.70,z:0.5,rotY:0.3,expr:"senyum",y:-0.32*reach,lean:0.15+0.38*reach,
          legL:[-0.15,0.1+2.1*reach],legR:[-0.1-1.35*reach,0.1+1.35*reach],headPitch:0.2+0.25*reach,
          handRTarget:[0.42,lerp(0.85,0.28,reach),0.42],handLTarget:[-0.45,0.72,0.3]});
        sackAt(0,0,-0.15,0,0.88);
        if(u<0.9)walk(this.teman,0,{x:jx,z:0.35,rotY:-1.3,expr:"senyum",armR:[-0.25,0.42,0.35]},ph+2);
        else P(this.teman,0,{x:jx,z:0.35,rotY:-0.4,expr:"senyum",handRTarget:[0.45,0.72,0.3]});
        sackAt(1,0,jx-0.12,0.28,0.68);
        if(u<0.95)walk(this.youth,0,{x:jx2,z:-0.35,rotY:-1.3,expr:"senyum"},ph+4);
        else P(this.youth,0,{x:jx2,z:-0.35,rotY:-0.5,expr:"senyum"});
        prop(this.seedlings[1],0,jx2-0.35,0.55,0.0);
        P(this.teman2,0,{x:-1.65,z:-0.55,rotY:2.4,expr:"netral",armL:[0.35,0.55,1.4],armR:[0.35,0.55,1.4]});
        camShot(0,-26,-12,4.35,4.05,1.78,1.68,0.98,0.98,0.10);break;}
      case 15:{show(this.hero,this.teman,this.teman2,this.youth,this.youth2);layTrash(0,6);
        const raise=seg(u,0.35,0.75);
        P(this.hero,0,{x:-0.15,z:0.45,rotY:0.1,expr:"senyum",armR:[-0.4-raise*1.9+Math.sin(f*0.28)*0.20*raise,0.4,0.2],armL:[-0.4-raise*1.9+Math.cos(f*0.28)*0.20*raise,0.4,0.2],headPitch:-0.08*raise});
        P(this.teman,0,{x:-1.15,z:0.05,rotY:0.45,expr:"senyum",armR:[-0.3-raise*1.8,0.4,0.2],armL:[0.2,0.3,0.6]});
        P(this.teman2,0,{x:0.85,z:0.05,rotY:-0.45,expr:"senyum",armL:[-0.3-raise*1.8,0.4,0.2],armR:[0.2,0.3,0.6]});
        P(this.youth,0,{x:-0.75,z:-0.65,rotY:0.3,expr:"senyum",armR:[-0.3-raise*1.7,0.4,0.25]});
        P(this.youth2,0,{x:0.5,z:-0.7,rotY:-0.3,expr:"senyum",armL:[-0.3-raise*1.7,0.4,0.25]});
        sackAt(0,0,-0.75,0,0.95);sackAt(1,0,0.55,0,0.95);prop(this.seedlings[0],0,0.05,0,1.05);
        camShot(0,20,8,4.55,4.15,1.15,1.28,1.05,1.05,0);break;}
      case 16:{show(this.hero,this.teman,this.youth,this.youth2);layTrash(0,5);
        const reach=pulse(u,0.05,0.7);
        P(this.hero,0,{x:-0.85,z:0.5,rotY:0.3,expr:"serius",y:-0.34*reach,lean:0.15+0.4*reach,
          legL:[-0.15,0.1+2.2*reach],legR:[-0.1-1.4*reach,0.1+1.4*reach],headPitch:0.2+0.3*reach,
          handRTarget:[0.42,lerp(0.85,0.25,reach),0.42],handLTarget:[-0.45,0.72,0.3]});
        sackAt(0,0,-0.18,0,0.9);
        P(this.teman,0,{x:0.28,z:0.35,rotY:-0.2,expr:"serius",...kneel,handRTarget:[0.4,0.32,0.45],handLTarget:[-0.3,0.42,0.42]});
        prop(this.seedlings[1],0,0.72,0,0.92);
        P(this.youth,0,{x:1.08,z:0.45,rotY:-0.35,expr:"senyum",lean:0.25,handRTarget:[0.42,0.75,0.4]});
        prop(this.can,0,1.50,0.48,0.85,0.4,0,-0.5*pulse(u,0.2,0.9));
        const sd=prop(this.seedlings[2],0,1.68,0,0.95);sd.scale.setScalar(1.1);
        P(this.youth2,0,{x:-0.35,z:-0.7,rotY:0.25,expr:"senyum",handRTarget:[0.45,0.72,0.3]});
        sackAt(2,0,0.15,0,-0.35);
        camShot(0,-30,-16,4.70,4.40,1.92,1.80,0.95,0.92,0.05);break;}
      case 17:{show(this.hero,this.youth);
        prop(this.table,3,0.35,0,-0.35,0.08);
        for(let i=0;i<6;i++)prop(this.ecoBottles[i],3,-0.15+i*0.20,0.77,-0.42,i*0.4);
        sackAt(0,3,-1.05,0,0.75);sackAt(1,3,-1.55,0,0.25);
        const putB=seg(u,0.3,0.75);
        P(this.hero,3,{x:-0.55,z:0.55,rotY:0.45,expr:"senyum",lean:0.18,
          handRTarget:[lerp(0.35,0.72,putB),lerp(0.75,1.02,putB),0.38],armL:[0.2,0.3,0.6],headYaw:0.3,headPitch:0.25});
        prop(this.ecoBottles[6],3,lerp(-0.28,0.42,putB),lerp(0.82,1.10,putB),0.72,0.3,0,lerp(0.4,0,putB));
        P(this.youth,3,{x:1.25,z:0.35,rotY:-0.5,expr:"senyum",handLTarget:[-0.45,0.8,0.35],armR:[0.2,0.3,0.6]});
        prop(this.ecoBottles[7],3,0.82,0.72,0.68,0.2);
        camShot(3,28,20,3.35,3.05,1.58,1.48,0.85,0.82,0.15);break;}
      case 18:{show(this.hero,this.teman2);
        prop(this.table,3,-0.55,0,-0.3,0.08);
        const push=pulse(u,0.1,0.55), done=seg(u,0.6,0.9);
        P(this.hero,3,{x:-0.80,z:0.55,rotY:0.4,expr:"serius",lean:0.24,
          handLTarget:[-0.25,0.92,0.38],handRTarget:[0.30,1.18-push*0.28,0.38],headPitch:0.4,headYaw:0.2});
        prop(this.ecoBottles[0],3,-0.42,0.80,0.82,0.2);
        prop(this.stick,3,-0.40,1.22-push*0.28,0.84,0,0,0.12);
        for(let i=0;i<5;i++)prop(this.ecoBottles[i+1],3,-1.05+i*0.22,0.77,-0.38,i*0.5);
        const ch=prop(this.chairEco,3,0.80,0,0.25,-0.25);ch.scale.setScalar(0.75+done*0.25);
        prop(this.table2,3,1.55,0,-0.75,-0.15);
        P(this.teman2,3,{x:0.35,z:-0.75,rotY:-0.35,expr:"senyum",armR:[-0.7,0.3,0.4],armL:[0.2,0.3,0.6]});
        camShot(3,-34,-22,3.30,3.00,1.52,1.42,0.80,0.78,-0.05);break;}
      case 19:{show(this.hero,this.teman);layTrash(0,3,u*0.3);
        const scoop=pulse(u,0.15,0.8);
        P(this.hero,0,{x:-0.45,z:0.35,rotY:0.25,expr:"lega",y:-0.30*scoop,lean:0.12+0.42*scoop,
          legL:[-0.15,0.1+2.0*scoop],legR:[-0.1-1.3*scoop,0.1+1.3*scoop],headPitch:0.15+0.3*scoop,
          handLTarget:[-0.22,lerp(0.8,0.30,scoop),0.45],handRTarget:[0.22,lerp(0.8,0.30,scoop),0.45]});
        if(scoop>0.4)for(let i=0;i<6;i++){const t=((f*0.05+i*0.17)%1);
          prop(this.drops[i],0,-0.55+i*0.07,0.55-t*0.35,0.82);}
        P(this.teman,0,{x:0.75,z:0.1,rotY:-0.45,expr:"senyum",armR:[-0.85,0.3,0.2]});
        sackAt(0,0,-1.25,0,0.85);camShot(0,28,18,3.55,3.25,1.92,1.45,0.75,0.60,-0.10);break;}
      case 20:{show(this.hero,this.youth);
        const grow=seg(u,0.1,0.9);
        for(let i=0;i<6;i++){const x=-2.4+i*0.95,z=-2.6-(i%2)*0.9;
          const t=prop(this.youngTrees[i],2,x,0.55,z,i);t.scale.setScalar((0.35+grow*0.85)*(0.9+(i%3)*0.18));}
        const x=lerp(-1.2,-0.35,seg(u,0,0.55));
        if(u<0.55)walk(this.hero,2,{x,z:0.55,rotY:1.2,expr:"senyum"},ph);
        else P(this.hero,2,{x,z:0.55,rotY:-0.2,expr:"lega",armR:[-1.15,0.35,0.1],headYaw:0.4,headPitch:-0.15});
        P(this.youth,2,{x:0.85,z:0.2,rotY:-0.4,expr:"senyum",armL:[-1.0,0.35,0.15],headPitch:-0.12});
        prop(this.seedlings[0],2,-1.35,0,0.9);camShot(2,-32,-18,4.50,4.15,2.35,1.95,1.00,1.02,0);break;}
      case 21:{show(this.hero,this.teman2);layTrash(0,2);
        for(let i=0;i<3;i++){const bx=lerp(-2.4,2.4,seg(u,i*0.12,0.95));
          const by=2.45+Math.sin(u*9+i*2)*0.18-i*0.30;
          const bo=prop(this.bats[i].g,0,bx,by,-2.7-i*0.6,Math.PI/2);bo.scale.setScalar(1.6);
          const flap=Math.sin(f*0.55+i*1.7)*0.55;
          this.bats[i].wl.rotation.z=flap;this.bats[i].wr.rotation.z=-flap;}
        P(this.hero,0,{x:-0.5,z:0.5,rotY:0.25,expr:"kaget",armR:[-2.15,0.35,0.1],armL:[0.2,0.3,0.5],headPitch:-0.42,headYaw:lerp(-0.4,0.45,u)});
        P(this.teman2,0,{x:0.55,z:0.15,rotY:-0.3,expr:"kaget",armL:[-2.0,0.35,0.15],headPitch:-0.4,headYaw:lerp(-0.35,0.4,u)});
        sackAt(0,0,-1.2,0,0.9);camShot(0,22,34,4.35,4.15,0.95,1.05,1.45,1.65,lerp(-0.40,0.40,u));break;}
      case 22:{show(this.hero,this.ibu);layTrash(0,3);
        const putIn=seg(u,0.4,0.8);
        P(this.ibu,0,{x:0.75,z:0.35,rotY:-0.55,expr:"senyum",lean:0.10+putIn*0.18,
          handRTarget:[lerp(0.42,-0.55,putIn),lerp(0.85,0.72,putIn),0.38],armL:[0.2,0.3,0.6],headYaw:-0.3,headPitch:0.2});
        prop(this.plasticBag,0,lerp(1.22,0.28,putIn),lerp(0.62,0.52,putIn),0.78,0.4);
        sackAt(0,0,0.18,0,0.85);
        P(this.hero,0,{x:-0.65,z:0.45,rotY:0.5,expr:"senyum",handLTarget:[-0.45,0.72,0.32],armR:[-0.5,0.3,0.6],headYaw:0.35});
        camShot(0,-36,-24,3.55,3.25,1.62,1.52,0.90,0.85,0.10);break;}
      case 23:{show(this.hero,this.ibu,this.bapak,this.teman,this.youth);layTrash(0,3);
        const enter=seg(u,0.05,0.85);
        const hx=lerp(-2.0,-0.9,enter);
        walk(this.hero,0,{x:hx,z:0.55,rotY:1.3,expr:"senyum",armR:[-0.25,0.42,0.35]},ph);
        sackAt(0,0,hx+0.12,0.28,0.88);
        const ix=lerp(2.2,1.05,enter);walk(this.ibu,0,{x:ix,z:0.35,rotY:-1.3,expr:"senyum",armR:[-0.25,0.42,0.35]},ph+2);
        sackAt(1,0,ix-0.12,0.28,0.68);
        const bx=lerp(2.6,1.65,enter);walk(this.bapak,0,{x:bx,z:-0.35,rotY:-1.3,expr:"senyum",armL:[-0.25,0.42,0.35]},ph+4);
        sackAt(2,0,bx-0.35,0.28,-0.05);
        const tx=lerp(-2.5,-1.65,enter);walk(this.teman,0,{x:tx,z:-0.3,rotY:1.3,expr:"senyum"},ph+1);
        prop(this.seedlings[0],0,tx+0.35,0.55,0.05);
        const yx=lerp(0.4,0.15,enter);walk(this.youth,0,{x:yx,z:-0.75,rotY:-1.1,expr:"senyum",armR:[-0.25,0.42,0.35]},ph+3);
        sackAt(3,0,yx-0.1,0.28,-0.42);
        camShot(0,20,12,5.50,5.15,2.00,1.88,1.00,1.00,-0.45);break;}
      case 24:{show(this.hero,this.teman,this.teman2,this.youth,this.youth2);layTrash(0,2);
        const people=[this.hero,this.teman,this.teman2,this.youth,this.youth2];
        people.forEach((p,i)=>{
          const x=lerp(-1.75+i*0.82,-1.25+i*0.70,seg(u,0,1));
          walk(p,0,{x,z:0.55-(i%2)*0.55,rotY:1.3,expr:"senyum",armR:[-0.25,0.42,0.35]},ph+i*1.6);
          if(i%2===0)sackAt(i/2,0,x+0.12,0.28,0.88-(i%2)*0.55);
          else prop(this.seedlings[i],0,x+0.38,0.55,0.35-(i%2)*0.55);
        });
        camShot(0,34,22,4.60,4.40,1.55,1.50,0.98,0.98,lerp(-0.45,0.15,u));break;}
      case 25:{show(this.hero,this.official,this.ibu);
        const give=seg(u,0.35,0.75);
        P(this.hero,1,{x:-0.75,z:0.55,rotY:0.55,expr:"senyum",lean:0.12,
          handRTarget:[lerp(0.35,0.62,give),0.95,0.40],armL:[0.2,0.3,0.6],headYaw:0.35});
        prop(this.ecoBottles[0],1,lerp(-0.32,0.02,give),0.92,0.92,0.3);
        P(this.official,1,{x:0.65,z:0.25,rotY:-0.6,expr:"senyum",
          handLTarget:[lerp(-0.35,-0.58,give),0.95,0.40],armR:[0.2,0.3,0.6],headYaw:-0.3});
        P(this.ibu,1,{x:1.35,z:-0.5,rotY:-0.55,expr:"senyum",armR:[-0.5,0.3,0.7]});
        sackAt(0,1,-1.45,0,0.85);
        // kantong plastik diturunkan ke tanah, diganti botol ecobrick
        prop(this.plasticBag,1,0.15,lerp(0.55,0.02,give),1.05,0.5);
        camShot(1,-30,-16,3.90,3.50,1.68,1.60,1.00,1.00,0);break;}
      case 26:{show(this.hero,this.teman);
        prop(this.table,1,0.55,0,-0.45,0.08);
        const close=seg(u,0.1,0.45), leave=seg(u,0.5,0.95);
        prop(this.book,1,0.55,0.80,-0.40,lerp(0.5,0.05,close));
        const x=lerp(-0.15,-1.35,leave);
        if(u<0.5)P(this.hero,1,{x,z:0.35,rotY:0.35,expr:"serius",lean:0.25,
          handLTarget:[-0.25,0.88,0.42],handRTarget:[0.30,0.88,0.42],headPitch:0.4});
        else{walk(this.hero,1,{x,z:0.65,rotY:-1.3,expr:"serius",armR:[-0.25,0.42,0.35]},ph);sackAt(0,1,x-0.12,0.28,0.98);}
        if(u<0.5)sackAt(0,1,-0.85,0,0.85);
        P(this.teman,1,{x:1.35,z:-0.35,rotY:-0.5,expr:"kaget",armR:[-0.8,0.3,0.3]});
        camShot(1,-18,-38,3.95,3.75,1.55,1.48,0.98,0.95,x*0.45);break;}
      case 27:{show(this.hero,this.official,this.teman2);
        prop(this.table,4,1.15,0.34,-0.85,0.05);
        prop(this.trophy,4,0.95,1.11,-0.85);prop(this.cert2,4,1.42,1.11,-0.80,-0.2);
        const x=lerp(-1.7,-0.45,seg(u,0.05,0.7));
        if(u<0.7)walk(this.hero,4,{x,y:0.34,z:-0.55,rotY:1.25,expr:"senyum"},ph);
        else P(this.hero,4,{x,y:0.34,z:-0.55,rotY:0.35,expr:"senyum",handRTarget:[0.55,0.95,0.35],armL:[0.2,0.3,0.6]});
        P(this.official,4,{x:0.45,z:-0.75,rotY:-0.55,y:0.34,expr:"senyum",handLTarget:[-0.55,0.95,0.35],armR:[0.2,0.3,0.6]});
        P(this.teman2,4,{x:-1.35,y:0.34,z:-0.75,rotY:0.4,expr:"senyum",armR:[-0.6,0.3,0.5]});
        
        camShot(4,30,16,4.30,3.95,1.20,1.32,1.15,1.15,-0.10);break;}
      case 28:{show(this.hero,this.official);
        const lift=seg(u,0.15,0.55);
        P(this.hero,4,{x:-0.35,y:0.34,z:-0.55,rotY:0.15,expr:"senyum",
          handLTarget:[-0.42,0.85+lift*0.35,0.42],handRTarget:[0.42,0.85+lift*0.35,0.42],headPitch:-0.05});
        prop(this.cert,4,-0.35,0.95+lift*0.38,-0.05,0.08);
        P(this.official,4,{x:0.85,y:0.34,z:-0.85,rotY:-0.5,expr:"senyum",armR:[-0.7,0.3,0.35]});
        prop(this.trophy,4,1.25,0.34,-0.35);
        camShot(4,24,12,3.25,2.90,1.68,1.62,1.15,1.18,-0.20);break;}
      case 29:{show(this.hero,this.official,this.teman,this.teman2);
        const lift=seg(u,0.2,0.6);
        P(this.hero,4,{x:-0.4,y:0.34,z:-0.55,rotY:0.2,expr:"senyum",
          handRTarget:[0.45,0.85+lift*0.55+Math.sin(f*0.22)*0.05*lift,0.38],handLTarget:[-0.42,0.85,0.40]});
        prop(this.trophy,4,0.12,0.95+lift*0.55+Math.sin(f*0.22)*0.05*lift,-0.12,0.2);
        prop(this.cert,4,-0.85,1.05,-0.10,0.15);
        P(this.official,4,{x:0.85,y:0.34,z:-0.8,rotY:-0.55,expr:"senyum",armL:[-0.7,0.3,0.35]});
        P(this.teman,4,{x:-1.25,z:0.8,rotY:0.3,expr:"senyum",armR:[-1.6+Math.sin(f*0.30)*0.25,0.35,0.25]});
        P(this.teman2,4,{x:1.3,z:0.8,rotY:-0.3,expr:"senyum",armL:[-1.6+Math.cos(f*0.30)*0.25,0.35,0.25]});
        camShot(4,-26,-12,3.90,3.55,1.35,1.45,1.15,1.18,-0.10);break;}
      case 30:{show(this.hero,this.teman);layTrash(0,1);
        const lower=seg(u,0.1,0.5);
        P(this.hero,0,{x:-0.45,z:0.5,rotY:0.3,expr:"lega",
          handLTarget:[-0.45,lerp(1.05,0.72,lower),0.35],armR:[-1.05+Math.sin(u*6)*0.25,0.35,0.15],headYaw:0.35+Math.sin(u*4)*0.2,headPitch:-0.05});
        prop(this.cert,0,-0.95,lerp(0.95,0.62,lower),0.85,0.2);
        for(let i=0;i<4;i++){const t=prop(this.youngTrees[i],0,-2.6+i*1.7,0.15,-3.55,i);t.scale.setScalar(0.75);}
        P(this.teman,0,{x:0.75,z:0.1,rotY:-0.45,expr:"senyum",armR:[-0.8,0.3,0.25]});
        sackAt(0,0,-1.35,0,0.9);camShot(0,36,22,4.00,3.65,1.72,1.60,1.00,1.00,-0.30);break;}
      case 31:{show(this.hero,this.teman,this.teman2,this.youth,this.ibu);layTrash(0,1);
        const gest=Math.sin(u*Math.PI*2.5)*0.20;
        P(this.hero,0,{x:-0.85,z:0.5,rotY:0.55,expr:"senyum",
          armR:[-1.15+gest,0.35,0.3],armL:[-0.65-gest,0.4,0.55],headYaw:0.35});
        sackAt(0,0,-1.5,0,0.9);
        P(this.teman,0,{x:0.35,z:0.15,rotY:-0.55,expr:"senyum",armL:[0.2,0.3,0.8],armR:[0.2,0.3,0.8]});
        P(this.teman2,0,{x:0.95,z:-0.35,rotY:-0.6,expr:"senyum",armR:[-0.45,0.3,0.7]});
        P(this.youth,0,{x:-0.05,z:-0.7,rotY:-0.3,expr:"netral",armL:[0.2,0.3,0.8],armR:[0.2,0.3,0.8]});
        P(this.ibu,0,{x:1.5,z:-0.75,rotY:-0.65,expr:"senyum",armL:[-0.45,0.3,0.7]});
        camShot(0,-28,-14,4.45,4.15,1.62,1.55,1.00,1.00,-0.10);break;}
      case 32:{show(this.hero,this.teman,this.teman2,this.youth,this.ibu,this.bapak);layTrash(0,1);
        const people=[this.hero,this.teman,this.teman2,this.youth,this.ibu,this.bapak];
        people.forEach((p,i)=>{
          const x=lerp(-1.95+i*0.78,-1.45+i*0.66,seg(u,0,1));
          walk(p,0,{x,z:0.55-(i%2)*0.6,rotY:1.3,expr:"senyum",armR:[-0.25,0.42,0.35]},ph+i*1.4);
          if(i<4)sackAt(i,0,x+0.12,0.28,0.88-(i%2)*0.6);
          else prop(this.seedlings[i-4],0,x+0.38,0.55,0.35-(i%2)*0.6);
        });
        camShot(0,26,16,5.00,4.75,1.68,1.60,1.00,1.00,lerp(-0.75,-0.20,u));break;}
      case 33:{show(this.hero,this.teman,this.teman2,this.youth,this.ibu,this.bapak);
        for(let i=0;i<5;i++){const t=prop(this.youngTrees[i],0,-3.2+i*1.6,0.15,-3.6,i);t.scale.setScalar(0.85);}
        const wave=seg(u,0.3,0.7);
        P(this.hero,0,{x:-0.15,z:0.5,rotY:0.1,expr:"senyum",armR:[-0.4-wave*2.0,0.4,0.2],handLTarget:[-0.48,0.72,0.32]});
        sackAt(0,0,-0.68,0.14,0.82);
        P(this.teman,0,{x:-1.05,z:0.15,rotY:0.4,expr:"senyum",armR:[-0.3-wave*1.9,0.4,0.2]});
        sackAt(1,0,-1.45,0,0.75);
        P(this.teman2,0,{x:0.82,z:0.15,rotY:-0.4,expr:"senyum",armL:[-0.3-wave*1.9,0.4,0.2]});
        sackAt(2,0,1.28,0,0.75);
        P(this.youth,0,{x:-0.75,z:-0.65,rotY:0.3,expr:"senyum",armR:[-0.3-wave*1.8,0.4,0.25]});
        P(this.ibu,0,{x:0.55,z:-0.7,rotY:-0.3,expr:"senyum",armL:[-0.3-wave*1.8,0.4,0.25]});
        P(this.bapak,0,{x:1.42,z:-0.65,rotY:-0.5,expr:"senyum",armR:[-0.3-wave*1.7,0.4,0.25]});
        prop(this.seedlings[0],0,0.25,0,1.05);
        camShot(0,-22,-8,4.75,5.20,1.85,2.05,1.00,1.02,0);break;}
      default:{show(this.hero);P(this.hero,zone,{expr:"netral"});camTo(zone,4.0);break;}
    }
  }
}
