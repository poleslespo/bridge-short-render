// Dunia Ep.48: jalan kota Yogyakarta + Tugu Pal Putih + becak pustaka.
// 12 teknik render: bump aspal/paving/kayu, roughness per material (aspal
// kasar, cat becak mengkilap envMap, kaca), soft shadow + AO kontak,
// translucency daun, fog latar, ACES (di komponen), displacement tajuk/batu,
// genangan kecil bening + caustics ringan di tepi jalan (habis hujan pagi).
import * as THREE from "three";
import { mat, mesh, canvasTex, matTex, noiseBump, bumpTex, skyEnvTex, tube, limbBetween, V3 } from "./people";

export const BOOK_COLORS = ["#c0392b","#2471a3","#229954","#d4ac0d","#7d3c98","#ca6f1e","#148f77","#b03a5b","#2e5e8c","#935116"];
const hash=(i:number,k:number)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v);};

export function asphaltTex(){return canvasTex("aspal",256,256,(c,w,h)=>{
  c.fillStyle="#4a4d52";c.fillRect(0,0,w,h);
  for(let i=0;i<2600;i++){const g=55+hash(i,3)*70;c.fillStyle=`rgb(${g},${g},${g+6})`;c.fillRect(hash(i,5)*w,hash(i,7)*h,2,2);}
  for(let i=0;i<26;i++){c.fillStyle="rgba(30,32,36,0.35)";c.beginPath();c.ellipse(hash(i,11)*w,hash(i,13)*h,14+hash(i,17)*30,6+hash(i,19)*12,hash(i,23)*3,0,7);c.fill();}
},10,10);}
export function pavingTex(){return canvasTex("paving",256,256,(c,w,h)=>{
  c.fillStyle="#b8a894";c.fillRect(0,0,w,h);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){const v=168+hash(x*4+y,29)*34;
    c.fillStyle=`rgb(${v},${v-14},${v-38})`;c.fillRect(x*64+3,y*64+3,58,58);}
  for(let i=0;i<900;i++){c.fillStyle="rgba(90,76,58,0.25)";c.fillRect(hash(i,31)*w,hash(i,37)*h,2,2);}
},12,3);}
export function woodTex(){return canvasTex("kayu-rak",256,128,(c,w,h)=>{
  c.fillStyle="#9a6a3c";c.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=4){c.fillStyle=`rgba(${110+Math.abs(Math.sin(y*0.4))*70},${70+Math.abs(Math.sin(y*0.4))*40},34,0.55)`;c.fillRect(0,y,w,2);}
},2,1);}
export function pageTex(){return canvasTex("halaman",256,256,(c,w,h)=>{
  c.fillStyle="#fdf6e0";c.fillRect(0,0,w,h);
  c.fillStyle="#8a7a5a";for(let y=34;y<h-24;y+=17){c.fillRect(26,y,w-52-(y%51),5);}
  c.fillStyle="#c0392b";c.fillRect(26,14,110,9);
});}
export function signTex(){return canvasTex("papan-becak",512,128,(c,w,h)=>{
  c.fillStyle="#14532d";c.fillRect(0,0,w,h);
  c.strokeStyle="#f5c542";c.lineWidth=8;c.strokeRect(8,8,w-16,h-16);
  c.fillStyle="#ffffff";c.font="bold 52px sans-serif";c.textAlign="center";
  c.fillText("BECAK PUSTAKA",w/2,58);
  c.fillStyle="#f5c542";c.font="bold 34px sans-serif";
  c.fillText("AYO MEMBACA - GRATIS",w/2,104);
});}
export function aoDisc(r:number){const t=canvasTex("ao48",128,128,(c)=>{
  const g=c.createRadialGradient(64,64,4,64,64,62);
  g.addColorStop(0,"rgba(15,18,22,0.50)");g.addColorStop(0.65,"rgba(15,18,22,0.24)");g.addColorStop(1,"rgba(15,18,22,0)");
  c.fillStyle=g;c.fillRect(0,0,128,128);});
  const m=new THREE.Mesh(new THREE.CircleGeometry(r,24),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.position.y=0.012;return m;}

export function tree(x:number,z:number,s=1,seed=1){
  const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);
  const trunk=mesh(new THREE.CylinderGeometry(0.13,0.22,2.1,10),mat("#6b4a2e",0.95,{bumpMap:noiseBump("kulit-kayu",3,3,700,2400),bumpScale:0.3}),0,1.05,0);
  g.add(trunk);
  for(const [bx,bz,tilt] of [[-0.5,0.1,0.7],[0.55,-0.1,-0.65],[0.1,0.45,0.3]] as const){
    const br=tube(0.055,mat("#6b4a2e",0.95));limbBetween(br,V3(0,1.9,0),V3(bx,2.7,bz));g.add(br);}
  const greens=["#2e7d32","#388e3c","#43a047","#66bb6a"];
  for(let i=0;i<9;i++){
    const r=0.62+hash(i,seed)*0.5;
    const geo=new THREE.IcosahedronGeometry(r,1);
    const pa=geo.attributes.position as THREE.BufferAttribute;const v=new THREE.Vector3();
    for(let j=0;j<pa.count;j++){v.fromBufferAttribute(pa,j);
      const n=hash(Math.round(v.x*20)+seed*7,Math.round((v.y+v.z)*20));
      const d=1+(n-0.5)*0.34;pa.setXYZ(j,v.x*d,v.y*d*0.86,v.z*d);}
    geo.computeVertexNormals();
    const leaf=mesh(geo,mat(greens[i%4],0.9,{flatShading:true,emissive:new THREE.Color(greens[i%4]),emissiveIntensity:0.10}),
      (hash(i,seed+2)-0.5)*1.9,2.95+hash(i,seed+4)*0.95,(hash(i,seed+6)-0.5)*1.5);
    g.add(leaf);}
  const ao=aoDisc(1.25);g.add(ao);
  return g;
}
export function cloud(x:number,y:number,z:number,s=1){
  const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);
  const m=mat("#ffffff",1,{emissive:new THREE.Color("#dfeef8"),emissiveIntensity:0.35});
  for(const [cx,cy,r] of [[0,0,0.85],[-0.8,-0.12,0.6],[0.85,-0.1,0.65],[0.25,0.32,0.6]] as const){
    const b=mesh(new THREE.SphereGeometry(r,16,12),m,cx,cy,0,false);b.scale.y=0.62;g.add(b);}
  return g;
}
export function ruko(x:number,z:number,w:number,h:number,color:string,roof:string,seed=1){
  const g=new THREE.Group();g.position.set(x,0,z);
  const body=mesh(new THREE.BoxGeometry(w,h,2.6),mat(color,0.88,{bumpMap:noiseBump("dinding",4,3,500,2600),bumpScale:0.14}),0,h/2,0,false,true);
  g.add(body);
  const roofM=mesh(new THREE.CylinderGeometry(0.01,1,1,4,1),mat(roof,0.8),0,h+0.55,0);
  roofM.scale.set(w*0.78,1.1,2.1);roofM.rotation.y=Math.PI/4;g.add(roofM);
  const glass=mat("#9fd4e8",0.12,{metalness:0.35,envMap:skyEnvTex(),envMapIntensity:1.1});
  const frame=mat("#5a4632",0.8);
  for(let i=0;i<Math.floor(w/1.15);i++){
    const wx=-w/2+0.75+i*1.15;
    g.add(mesh(new THREE.BoxGeometry(0.78,1.05,0.06),frame,wx,h-1.05,1.32,false));
    g.add(mesh(new THREE.BoxGeometry(0.66,0.93,0.07),glass,wx,h-1.05,1.33,false));
    g.add(mesh(new THREE.BoxGeometry(0.86,1.5,0.06),frame,wx,0.95,1.32,false));
    g.add(mesh(new THREE.BoxGeometry(0.74,1.38,0.07),mat(BOOK_COLORS[(i+seed)%10],0.6),wx,0.95,1.33,false));
  }
  const awn=mesh(new THREE.BoxGeometry(w*0.94,0.07,1.05),matTex(canvasTex("kanopi"+seed,128,64,(c,ww,hh)=>{
    for(let i=0;i<8;i++){c.fillStyle=i%2?"#f4f1e6":BOOK_COLORS[seed%10];c.fillRect(i*16,0,16,hh);}}),0.85),0,1.95,1.75);
  awn.rotation.x=0.32;g.add(awn);
  return g;
}
export function tugu(x:number,z:number){
  // Tugu Pal Putih: obelisk putih meruncing di atas alas bertingkat + pagar
  const g=new THREE.Group();g.position.set(x,0,z);
  const white=mat("#f2efe6",0.55,{bumpMap:noiseBump("batu-putih",3,5,500,2200),bumpScale:0.10});
  const gold=mat("#d4a017",0.3,{metalness:0.75,envMap:skyEnvTex(),envMapIntensity:0.9});
  g.add(mesh(new THREE.CylinderGeometry(1.55,1.75,0.35,8),mat("#8f8a7c",0.9),0,0.17,0,false,true));
  g.add(mesh(new THREE.CylinderGeometry(1.05,1.3,0.5,8),white,0,0.6,0));
  g.add(mesh(new THREE.CylinderGeometry(0.62,0.92,0.55,8),white,0,1.12,0));
  const shaft=mesh(new THREE.CylinderGeometry(0.10,0.46,4.6,8),white,0,3.7,0);g.add(shaft);
  g.add(mesh(new THREE.SphereGeometry(0.17,14,10),gold,0,6.12,0));
  const tip=mesh(new THREE.ConeGeometry(0.13,0.55,8),gold,0,6.45,0);g.add(tip);
  const fenceM=mat("#2f4a3a",0.5,{metalness:0.5});
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2;
    g.add(mesh(new THREE.CylinderGeometry(0.03,0.03,0.85,6),fenceM,Math.cos(a)*2.15,0.42,Math.sin(a)*2.15,false));}
  const rail=mesh(new THREE.TorusGeometry(2.15,0.028,6,48),fenceM,0,0.82,0,false);
  rail.rotation.x=Math.PI/2;g.add(rail);
  g.add(aoDisc(2.4));
  return g;
}
export function lampPost(x:number,z:number){
  const g=new THREE.Group();g.position.set(x,0,z);
  const m=mat("#33523f",0.45,{metalness:0.55});
  g.add(mesh(new THREE.CylinderGeometry(0.05,0.07,3.4,8),m,0,1.7,0));
  const arm=tube(0.035,m);limbBetween(arm,V3(0,3.35,0),V3(0,3.62,0.85));g.add(arm);
  g.add(mesh(new THREE.SphereGeometry(0.14,12,10),mat("#fff3c4",0.3,{emissive:new THREE.Color("#ffe9a8"),emissiveIntensity:0.5}),0,3.55,0.9,false));
  return g;
}
export function book(w=0.30,h=0.42,d=0.055,color="#2471a3"){
  const g=new THREE.Group();
  const cover=mesh(new THREE.BoxGeometry(w,h,d),mat(color,0.55),0,0,0);
  const pages=mesh(new THREE.BoxGeometry(w*0.94,h*0.94,d*0.72),matTex(pageTex(),0.9),w*0.02,0,0,false);
  const spine=mesh(new THREE.BoxGeometry(0.035,h,d*1.06),mat(color,0.5),-w/2+0.017,0,0,false);
  g.add(cover,pages,spine);return g;
}
export function openBook(s=1,color="#c0392b"){
  const g=new THREE.Group();g.scale.setScalar(s);
  for(const sx of [-1,1]){
    const pg=mesh(new THREE.BoxGeometry(0.30,0.42,0.018),matTex(pageTex(),0.92),sx*0.145,0,0.012,false);
    pg.rotation.y=sx*-0.30;g.add(pg);
    const cv=mesh(new THREE.BoxGeometry(0.315,0.44,0.012),mat(color,0.55),sx*0.15,0,-0.006,false);
    cv.rotation.y=sx*-0.30;g.add(cv);}
  return g;
}
export function bookStack(n:number,seed=1){
  const g=new THREE.Group();let y=0;
  for(let i=0;i<n;i++){const h=0.05+hash(i,seed)*0.035;
    const b=book(0.34+hash(i,seed+2)*0.1,h,0.46,BOOK_COLORS[(i+seed)%10]);
    b.rotation.x=Math.PI/2;b.rotation.z=(hash(i,seed+4)-0.5)*0.35;
    b.position.y=y+h/2;y+=h+0.004;g.add(b);}
  return g;
}
export function donationBox(){
  const g=new THREE.Group();
  const card=mat("#b98a54",0.95,{bumpMap:noiseBump("kardus",3,2,400,2200),bumpScale:0.12});
  const box=mesh(new THREE.BoxGeometry(0.78,0.5,0.58),card,0,0.25,0);g.add(box);
  for(const sx of [-1,1]){const flap=mesh(new THREE.BoxGeometry(0.38,0.03,0.58),card,sx*0.52,0.56,0);
    flap.rotation.z=sx*-0.7;g.add(flap);}
  for(let i=0;i<7;i++){const b=book(0.26,0.38,0.05,BOOK_COLORS[i%10]);
    b.position.set(-0.26+i*0.085,0.62,(hash(i,7)-0.5)*0.2);
    b.rotation.z=(hash(i,9)-0.5)*0.3;b.rotation.y=(hash(i,11)-0.5)*0.4;g.add(b);}
  g.add(aoDisc(0.62));return g;
}
export interface BecakParts{group:THREE.Group;wheels:THREE.Group[];rack:THREE.Group;electric:THREE.Group;pedals:THREE.Group;sign:THREE.Mesh}
export function becak():BecakParts{
  const g=new THREE.Group();
  const paint=mat("#14663c",0.28,{metalness:0.25,envMap:skyEnvTex(),envMapIntensity:0.85});
  const paint2=mat("#f0b429",0.32,{metalness:0.2,envMap:skyEnvTex(),envMapIntensity:0.7});
  const steel=mat("#9aa0a6",0.3,{metalness:0.8,envMap:skyEnvTex(),envMapIntensity:0.8});
  const rubber=mat("#22252a",0.92,{bumpMap:noiseBump("ban",6,2,500,2600),bumpScale:0.2});
  const wheels:THREE.Group[]=[];
  const mkWheel=(x:number,z:number,r:number)=>{
    const wg=new THREE.Group();wg.position.set(x,r,z);
    const tire=mesh(new THREE.TorusGeometry(r,r*0.13,10,28),rubber,0,0,0);wg.add(tire);
    for(let i=0;i<6;i++){const sp=tube(0.011,steel);
      const a=i/6*Math.PI;limbBetween(sp,V3(Math.cos(a)*r*0.92,Math.sin(a)*r*0.92,0),V3(-Math.cos(a)*r*0.92,-Math.sin(a)*r*0.92,0));wg.add(sp);}
    wg.add(mesh(new THREE.CylinderGeometry(0.05,0.05,0.09,10),steel,0,0,0));
    wg.children[wg.children.length-1].rotation.x=Math.PI/2;
    wg.rotation.y=Math.PI/2;g.add(wg);wheels.push(wg);return wg;};
  // becak Jogja: penumpang di depan, pengayuh di belakang
  mkWheel(-0.78,0.78,0.34);mkWheel(0.78,0.78,0.34);mkWheel(0,-0.95,0.36);
  const frame=(a:[number,number,number],b:[number,number,number],r=0.032,m=paint)=>{
    const t=tube(r,m);limbBetween(t,V3(...a),V3(...b));g.add(t);};
  frame([-0.78,0.34,0.78],[0.78,0.34,0.78],0.035,steel);
  frame([-0.7,0.36,0.78],[-0.55,0.78,0.55]);frame([0.7,0.36,0.78],[0.55,0.78,0.55]);
  frame([-0.55,0.78,0.55],[0,0.62,-0.2]);frame([0.55,0.78,0.55],[0,0.62,-0.2]);
  frame([0,0.62,-0.2],[0,0.36,-0.95]);frame([0,0.62,-0.2],[0,1.02,-0.55]);
  frame([0,1.02,-0.55],[-0.34,1.06,-0.62],0.026,steel);frame([0,1.02,-0.55],[0.34,1.06,-0.62],0.026,steel);
  // jok penumpang + sandaran
  const seatM=mat("#7a2e35",0.65,{bumpMap:noiseBump("jok",4,2,400,2400),bumpScale:0.1});
  g.add(mesh(new THREE.BoxGeometry(1.24,0.16,0.62),seatM,0,0.80,0.72));
  const back=mesh(new THREE.BoxGeometry(1.24,0.72,0.14),seatM,0,1.22,0.40);back.rotation.x=0.10;g.add(back);
  g.add(mesh(new THREE.BoxGeometry(1.34,0.38,0.1),paint,0,0.46,1.08));
  for(const sx of [-1,1])g.add(mesh(new THREE.BoxGeometry(0.1,0.30,0.72),paint,sx*0.66,0.88,0.72));
  // atap kanopi melengkung
  
  for(const sx of [-1,1]){frame([sx*0.66,1.1,0.42],[sx*0.66,1.98,0.48],0.022,steel);
    frame([sx*0.66,1.1,1.02],[sx*0.66,1.92,0.95],0.022,steel);}
  // sadel + pedal pengayuh
  g.add(mesh(new THREE.BoxGeometry(0.34,0.09,0.4),mat("#4a3423",0.6),0,1.06,-0.78));
  frame([0,0.62,-0.2],[0,1.02,-0.78],0.03);
  const pedals=new THREE.Group();pedals.position.set(0,0.40,-0.38);g.add(pedals);
  for(const sx of [-1,1]){const cr=tube(0.018,steel);
    limbBetween(cr,V3(sx*0.06,0,0),V3(sx*0.20,sx*0.17,0));pedals.add(cr);
    pedals.add(mesh(new THREE.BoxGeometry(0.16,0.035,0.11),rubber,sx*0.22,sx*0.19,0,false));}
  // rak buku di belakang sandaran jok (menghadap pengayuh/pembaca di samping)
  const rack=new THREE.Group();rack.position.set(0,0,0.24);g.add(rack);
  const wood=matTex(woodTex(),0.8,{bumpMap:bumpTex("serat-rak",256,128,(c,w,h)=>{c.fillStyle="#808080";c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=3){const v=85+Math.floor(70*Math.abs(Math.sin(y*0.5)));c.fillStyle=`rgb(${v},${v},${v})`;c.fillRect(0,y,w,2);}},2,1),bumpScale:0.15});
  for(let s=0;s<3;s++){const y=0.72+s*0.44;
    rack.add(mesh(new THREE.BoxGeometry(1.3,0.05,0.30),wood,0,y,0));
    let x=-0.58;
    for(let i=0;i<11;i++){const bw=0.055+hash(i,s*3+1)*0.05,bh=0.30+hash(i,s*5+2)*0.10;
      if(x+bw>0.6)break;
      const b=book(bh,bw,0.22,BOOK_COLORS[(i+s*3)%10]);
      b.rotation.z=Math.PI/2;b.position.set(x+bw/2,y+0.025+bh/2,0);
      if(i===10)b.rotation.x=0.18;
      rack.add(b);x+=bw+0.012;}}
  for(const sx of [-1,1])rack.add(mesh(new THREE.BoxGeometry(0.05,1.36,0.30),wood,sx*0.65,1.32,0));
  rack.add(mesh(new THREE.BoxGeometry(1.36,0.06,0.32),wood,0,2.02,0));
  // papan nama di atap depan rak
  const sign=mesh(new THREE.BoxGeometry(1.34,0.34,0.05),matTex(signTex(),0.5),0,2.14,0.30);
  sign.rotation.x=-0.08;g.add(sign);
  // bagian listrik (beat 27+): baterai, hub motor, kabel
  const electric=new THREE.Group();electric.visible=false;g.add(electric);
  electric.add(mesh(new THREE.BoxGeometry(0.52,0.34,0.62),mat("#263238",0.4,{metalness:0.4}),0,0.42,-0.62));
  electric.add(mesh(new THREE.BoxGeometry(0.54,0.07,0.64),paint2,0,0.62,-0.62,false));
  const hub=mesh(new THREE.CylinderGeometry(0.13,0.13,0.16,16),steel,0,0.36,-0.95);
  hub.rotation.z=Math.PI/2;electric.add(hub);
  const cable=tube(0.02,mat("#111111",0.7));
  limbBetween(cable,V3(0.2,0.55,-0.62),V3(0.05,0.40,-0.92));electric.add(cable);
  const ao=aoDisc(1.35);ao.scale.set(1,1.25,1);g.add(ao);
  return {group:g,wheels,rack,electric,pedals,sign};
}
export function streetZone(){
  const g=new THREE.Group();
  const road=mesh(new THREE.PlaneGeometry(46,26),matTex(asphaltTex(),0.94,{bumpMap:noiseBump("aspal-b",10,10,1400,3200),bumpScale:0.22}),0,0,2,false,true);
  road.rotation.x=-Math.PI/2;g.add(road);
  const walk=mesh(new THREE.BoxGeometry(46,0.14,4.6),matTex(pavingTex(),0.9,{bumpMap:noiseBump("paving-b",12,3,900,2600),bumpScale:0.16}),0,0.07,-3.4,false,true);
  g.add(walk);
  const curb=mesh(new THREE.BoxGeometry(46,0.16,0.28),mat("#8f8a7c",0.9),0,0.08,-1.05,false,true);g.add(curb);
  // marka jalan
  for(let i=-6;i<7;i++)g.add(mesh(new THREE.BoxGeometry(1.5,0.012,0.16),mat("#f4f1e6",0.7),i*3.1,0.008,3.4,false));
  // genangan bening habis hujan + caustics ringan
  const puddle=mesh(new THREE.CircleGeometry(1.05,26),mat("#7fb8d8",0.06,{transparent:true,opacity:0.55,metalness:0.1,envMap:skyEnvTex(),envMapIntensity:1.4}),-2.9,0.014,2.2,false);
  puddle.rotation.x=-Math.PI/2;puddle.scale.set(1.5,0.75,1);g.add(puddle);
  const caust=mesh(new THREE.CircleGeometry(0.95,26),new THREE.MeshBasicMaterial({map:canvasTex("caust48",256,256,(c,w,h)=>{
    c.clearRect(0,0,w,h);c.strokeStyle="rgba(230,248,255,0.8)";c.lineWidth=2;
    for(let i=0;i<34;i++){c.beginPath();const cx=hash(i,3)*w,cy=hash(i,5)*h,r=8+hash(i,7)*24;
      for(let a=0;a<=6;a++){const t=a/6*Math.PI*2,rr=r*(0.72+hash(i*7+a,11)*0.5);
        const px=cx+Math.cos(t)*rr,py=cy+Math.sin(t)*rr*0.62;a===0?c.moveTo(px,py):c.lineTo(px,py);}
      c.closePath();c.stroke();}}),transparent:true,opacity:0.5,depthWrite:false}),-2.9,0.02,2.2,false);
  caust.rotation.x=-Math.PI/2;caust.scale.set(1.5,0.75,1);g.add(caust);
  // deretan ruko + pohon + lampu (3 lapis kedalaman)
  const cols=["#f2d8a7","#cfe3d8","#f4c9b8","#d7e3f2","#efe6c8","#e3d2e8"];
  for(let i=0;i<6;i++)g.add(ruko(-11+i*4.6,-7.6,4.3,3.6+hash(i,3)*1.3,cols[i],BOOK_COLORS[(i*3)%10],i+1));
  for(const [x,z,s] of [[-5.6,-2.6,1.05],[5.9,-2.7,1.15],[-9.5,-3.0,0.9],[10.2,-3.0,0.95]] as const)
    g.add(tree(x,z,s,Math.abs(x)*3));
  g.add(lampPost(-3.4,-1.5));g.add(lampPost(4.2,-1.5));
  const tg=tugu(7.6,-6.2);tg.scale.setScalar(0.92);g.add(tg);
  for(const [x,y,z,s] of [[-7,7.6,-13,1.5],[2,8.6,-15,1.9],[10,7.2,-12,1.3]] as const)g.add(cloud(x,y,z,s));
  // pot tanaman trotoar
  for(const x of [-2.2,2.6]){const pot=new THREE.Group();pot.position.set(x,0.14,-2.2);
    pot.add(mesh(new THREE.CylinderGeometry(0.34,0.26,0.5,14),mat("#b0623a",0.85),0,0.25,0));
    for(let i=0;i<5;i++){const b=mesh(new THREE.IcosahedronGeometry(0.24+hash(i,x)*0.14,1),
      mat(["#388e3c","#43a047","#66bb6a"][i%3],0.9,{flatShading:true,emissive:new THREE.Color("#2e7d32"),emissiveIntensity:0.08}),
      (hash(i,3)-0.5)*0.5,0.68+hash(i,5)*0.3,(hash(i,7)-0.5)*0.5);pot.add(b);}
    g.add(pot);}
  return g;
}
export function homeZone(){
  const g=new THREE.Group();
  const yard=mesh(new THREE.PlaneGeometry(40,24),matTex(pavingTex(),0.92),0,0,2,false,true);
  yard.rotation.x=-Math.PI/2;g.add(yard);
  const house=new THREE.Group();house.position.set(-1.5,0,-5.2);
  house.add(mesh(new THREE.BoxGeometry(6.4,3.1,3.4),mat("#f2e3c2",0.9,{bumpMap:noiseBump("dinding",4,3,500,2600),bumpScale:0.12}),0,1.55,0,false,true));
  const roof=mesh(new THREE.CylinderGeometry(0.01,1,1,4,1),mat("#a03d2a",0.85),0,3.85,0);
  roof.scale.set(5.4,1.5,3.2);roof.rotation.y=Math.PI/4;house.add(roof);
  house.add(mesh(new THREE.BoxGeometry(0.95,2.0,0.08),mat("#6b4a2e",0.8),-1.4,1.0,1.72,false));
  const glass=mat("#9fd4e8",0.12,{metalness:0.35,envMap:skyEnvTex(),envMapIntensity:1.1});
  for(const wx of [0.6,2.2]){house.add(mesh(new THREE.BoxGeometry(1.05,1.1,0.07),mat("#5a4632",0.8),wx,1.85,1.72,false));
    house.add(mesh(new THREE.BoxGeometry(0.92,0.97,0.08),glass,wx,1.85,1.73,false));}
  house.add(mesh(new THREE.BoxGeometry(6.8,0.12,1.5),mat("#c98a4b",0.85),0,2.42,2.2));
  g.add(house);
  g.add(tree(4.6,-3.4,1.1,17));g.add(tree(-6.2,-2.8,0.95,23));
  g.add(cloud(-4,7.4,-12,1.5));g.add(cloud(6,8.4,-14,1.8));
  // pagar bambu + kursi santai + meja teh
  for(let i=0;i<14;i++)g.add(mesh(new THREE.CylinderGeometry(0.035,0.035,1.05,6),mat("#c9a86a",0.9),-6.5+i*1.0,0.52,-0.9,false));
  const rail=mesh(new THREE.CylinderGeometry(0.03,0.03,13.4,6),mat("#b8935a",0.9),0,0.92,-0.9,false);
  rail.rotation.z=Math.PI/2;g.add(rail);
  return g;
}
export function libraryZone(){
  const g=new THREE.Group();
  const plaza=mesh(new THREE.PlaneGeometry(42,26),matTex(pavingTex(),0.9),0,0,3,false,true);
  plaza.rotation.x=-Math.PI/2;g.add(plaza);
  const lib=new THREE.Group();lib.position.set(0,0,-6.4);
  const stone=mat("#e8e2d2",0.7,{bumpMap:noiseBump("batu-putih",4,3,500,2200),bumpScale:0.1});
  lib.add(mesh(new THREE.BoxGeometry(11,5.6,3.2),mat("#d9cdb2",0.85),0,2.8,0,false,true));
  for(let i=0;i<6;i++){const x=-4.4+i*1.76;
    lib.add(mesh(new THREE.CylinderGeometry(0.30,0.34,4.6,14),stone,x,2.55,1.95));
    lib.add(mesh(new THREE.BoxGeometry(0.82,0.3,0.82),stone,x,4.98,1.95,false));}
  lib.add(mesh(new THREE.BoxGeometry(11.6,0.55,3.9),stone,0,5.35,0.7));
  const ped=mesh(new THREE.CylinderGeometry(0.01,1,1,3,1),mat("#8a6a42",0.8),0,6.25,0.7);
  ped.scale.set(6.4,1.25,2.1);ped.rotation.y=Math.PI;ped.rotation.z=0;lib.add(ped);
  const glass=mat("#7fb8d8",0.1,{metalness:0.4,envMap:skyEnvTex(),envMapIntensity:1.2});
  lib.add(mesh(new THREE.BoxGeometry(2.0,3.4,0.1),glass,0,1.95,1.66,false));
  for(const wx of [-3.4,3.4])lib.add(mesh(new THREE.BoxGeometry(1.7,2.6,0.1),glass,wx,2.3,1.66,false));
  for(let s=0;s<4;s++)lib.add(mesh(new THREE.BoxGeometry(7.5-s*0.0,0.18,0.62),stone,0,0.09+s*0.18,2.6+s*0.0+ (3-s)*0.55,false,true));
  g.add(lib);
  g.add(tree(-6.8,-2.6,1.05,31));g.add(tree(6.8,-2.6,1.1,37));
  g.add(lampPost(-3.6,-0.6));g.add(lampPost(3.6,-0.6));
  g.add(cloud(-6,8.2,-13,1.6));g.add(cloud(7,7.4,-12,1.3));
  return g;
}
export function illustrationZone(){
  // Panel ilustrasi 3D: buku raksasa terbuka, halamannya jadi jalan kota mini,
  // becak mini melintas menghampiri pembaca (perpustakaan yang datang).
  const g=new THREE.Group();
  const floor=mesh(new THREE.PlaneGeometry(44,28),mat("#0f4c5c",0.85),0,-0.02,2,false,true);
  floor.rotation.x=-Math.PI/2;g.add(floor);
  const giant=new THREE.Group();giant.position.set(0,0,-1.6);g.add(giant);
  for(const sx of [-1,1]){
    const cover=mesh(new THREE.BoxGeometry(3.1,0.16,4.3),mat("#8e2f22",0.5),sx*1.52,0.10,0,false,true);
    cover.rotation.z=sx*-0.055;giant.add(cover);
    const page=mesh(new THREE.BoxGeometry(2.92,0.10,4.1),matTex(pageTex(),0.92),sx*1.46,0.24,0,false,true);
    page.rotation.z=sx*-0.055;giant.add(page);}
  // jalan mini di atas halaman kanan
  const road=mesh(new THREE.BoxGeometry(1.15,0.05,3.9),matTex(asphaltTex(),0.9),1.45,0.33,0,false,true);
  giant.add(road);
  for(let i=0;i<5;i++)giant.add(mesh(new THREE.BoxGeometry(0.09,0.02,0.42),mat("#f4f1e6",0.7),1.45,0.37,-1.6+i*0.8,false));
  // rumah mini di halaman kiri
  for(let i=0;i<3;i++){const hx=-2.2+i*0.15,hz=-1.5+i*1.35;
    const hse=new THREE.Group();hse.position.set(hx,0.30,hz);hse.scale.setScalar(0.42);
    hse.add(mesh(new THREE.BoxGeometry(1.5,1.25,1.3),mat(["#f2d8a7","#cfe3d8","#f4c9b8"][i],0.85),0,0.62,0));
    const rf=mesh(new THREE.CylinderGeometry(0.01,1,1,4,1),mat(BOOK_COLORS[i*3],0.8),0,1.55,0);
    rf.scale.set(1.25,0.62,1.1);rf.rotation.y=Math.PI/4;hse.add(rf);giant.add(hse);}
  for(const [x,z] of [[-0.7,-1.8],[-0.75,0.4],[-0.7,1.9],[2.55,-1.6],[2.55,1.7]] as const){
    const t=tree(x,z,0.20,Math.abs(x*10+z));t.position.set(x,0.30,z);giant.add(t);}
  g.add(cloud(-5,6.4,-9,1.2));g.add(cloud(5.5,7.2,-10,1.4));
  return {group:g,giant};
}
