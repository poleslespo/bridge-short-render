import * as THREE from "three";
import {V3,mat,box,cyl,sph,tubeBetween,canvasTex,noiseTex,bumpTex,woodTex,signTex,rnd,clamp,lerp,smooth,phase,envCube,blobShadow} from "./lib";
import {Person,heroOpts,Pose} from "./people";
import {beatLocal} from "./timing";
import {LIP_OPEN,LIP_W} from "./lipsync";

// Ep.49 Karang Kupang — render: bump batu/tanah, roughness beda (PBR palu/air/trofi),
// soft shadow PCF, AO blob kontak, translucency daun (emissive), envMap, fog, ACES (di Ep49.tsx)
const rockM=new THREE.MeshStandardMaterial({map:noiseTex("#e8e2d4","#b8ad96",3200,3),bumpMap:bumpTex(4200,3),bumpScale:2.2,roughness:0.96});
const rockM2=new THREE.MeshStandardMaterial({map:noiseTex("#d8cfba","#a89a7e",3200,3),bumpMap:bumpTex(4200,3),bumpScale:2.4,roughness:0.98});
const soilM=new THREE.MeshStandardMaterial({map:noiseTex("#7d5a36","#573d22",3600,8),bumpMap:bumpTex(3600,8),bumpScale:1.6,roughness:1});
const dryM=new THREE.MeshStandardMaterial({map:noiseTex("#cbb489","#a68d5c",3600,14),bumpMap:bumpTex(3000,14),bumpScale:1.4,roughness:1});
const leafM=new THREE.MeshLambertMaterial({color:0x3f9142,emissive:0x1c4d1e,emissiveIntensity:0.22});
const leafM2=new THREE.MeshLambertMaterial({color:0x63b04b,emissive:0x2a5d1e,emissiveIntensity:0.22});
const leafM3=new THREE.MeshLambertMaterial({color:0x2c7038,emissive:0x143d1a,emissiveIntensity:0.2});
const woodM=new THREE.MeshLambertMaterial({map:woodTex("#7d5636"),bumpMap:bumpTex(1400,2),bumpScale:0.8});
const metalM=new THREE.MeshStandardMaterial({color:0x8a929c,roughness:0.32,metalness:0.85,envMap:envCube(),envMapIntensity:0.7});
const waterM=new THREE.MeshStandardMaterial({color:0x3f9fd8,roughness:0.08,metalness:0.1,transparent:true,opacity:0.82,envMap:envCube(),envMapIntensity:1.1});
const goldM=new THREE.MeshStandardMaterial({color:0xf2c14e,roughness:0.22,metalness:0.9,envMap:envCube(),envMapIntensity:1.2});

function rock(s=0.3,seed=1,m:THREE.Material=rockM){
  const r=rnd(seed);const g=new THREE.DodecahedronGeometry(s,0);
  const p=g.attributes.position as THREE.BufferAttribute;
  for(let i=0;i<p.count;i++){const f=1+(r()-0.5)*0.42;p.setXYZ(i,p.getX(i)*f,p.getY(i)*f*0.78,p.getZ(i)*f);}
  g.computeVertexNormals();
  const o=new THREE.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;return o;
}
function lontar(x:number,z:number,s=1,seed=3){
  const g=new THREE.Group();g.position.set(x,0,z);const r=rnd(seed);
  const trunk=cyl(0.09*s,0.15*s,3.4*s,woodM,0,1.7*s,0,9);trunk.rotation.z=0.06;g.add(trunk);
  for(let i=0;i<11;i++){const a=i/11*Math.PI*2+r()*0.3;
    const frond=tubeBetween(V3(0.2*s,3.4*s,0),V3(Math.cos(a)*1.5*s,(3.95-Math.abs(Math.sin(a))*0.35)*s,Math.sin(a)*1.5*s),0.035*s,i%2?leafM3:leafM,6);
    g.add(frond);
    const tip=sph(0.16*s,i%2?leafM:leafM2,Math.cos(a)*1.45*s,3.72*s,Math.sin(a)*1.45*s,1.6,0.35,0.7);tip.rotation.y=-a;g.add(tip);}
  g.add(sph(0.14*s,mat(0x6e5636),0.24*s,3.28*s,0.1*s));
  return g;
}
function house(x:number,z:number,rot=0,wall=0xf3ead8,roof=0xb84a32){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;
  g.add(box(2.4,1.5,1.9,new THREE.MeshLambertMaterial({map:noiseTex("#f3ead8","#d8cbb2",1200,2)}),0,0.75,0));
  const rf=new THREE.Mesh(new THREE.ConeGeometry(1.95,0.85,4),mat(roof,0.85));
  rf.position.y=1.92;rf.rotation.y=Math.PI/4;rf.scale.set(1.15,1,0.95);rf.castShadow=true;g.add(rf);
  g.add(box(0.5,0.95,0.06,woodM,-0.45,0.48,0.96));
  g.add(box(0.55,0.55,0.06,new THREE.MeshStandardMaterial({color:0x9fd4e8,roughness:0.1,metalness:0.2,envMap:envCube()}),0.55,0.9,0.96));
  g.add(box(2.7,0.08,0.7,woodM,0,1.28,1.15));
  return g;
}
function plant(kind:number,s=1){
  const g=new THREE.Group();
  if(kind===0){ // bayam daun lebar
    for(let i=0;i<9;i++){const a=i/9*Math.PI*2;const lf=sph(0.085*s,i%2?leafM:leafM2,Math.cos(a)*0.10*s,(0.10+(i%3)*0.055)*s,Math.sin(a)*0.10*s,1.15,0.72,0.85);lf.rotation.y=-a;g.add(lf);}
    g.add(sph(0.10*s,leafM2,0,0.24*s,0,1,0.85,1));
  }else if(kind===1){ // brokoli
    g.add(cyl(0.035*s,0.05*s,0.22*s,leafM2,0,0.11*s,0,8));
    g.add(sph(0.16*s,leafM3,0,0.32*s,0,1,0.85,1));
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2;g.add(sph(0.085*s,leafM,Math.cos(a)*0.12*s,0.26*s,Math.sin(a)*0.12*s));}
  }else if(kind===2){ // terong ungu
    g.add(cyl(0.03*s,0.045*s,0.5*s,leafM3,0,0.25*s,0,8));
    for(let i=0;i<7;i++){const a=i/7*Math.PI*2;g.add(sph(0.095*s,i%2?leafM:leafM2,Math.cos(a)*0.14*s,(0.40+(i%3)*0.06)*s,Math.sin(a)*0.14*s,1.1,0.75,0.85));}
    for(const sx of[1,-1]){const t=sph(0.07*s,new THREE.MeshStandardMaterial({color:0x5b2a86,roughness:0.25,envMap:envCube()}),sx*0.17*s,0.30*s,0.08*s,0.8,1.7,0.8);t.rotation.z=sx*0.25;g.add(t);}
  }else{ // cabai merah
    g.add(cyl(0.028*s,0.042*s,0.46*s,leafM3,0,0.23*s,0,8));
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2;g.add(sph(0.085*s,i%2?leafM2:leafM,Math.cos(a)*0.13*s,(0.36+(i%3)*0.06)*s,Math.sin(a)*0.13*s,1.1,0.75,0.85));}
    const r=rnd(kind*7+3);for(let i=0;i<7;i++){const a=r()*Math.PI*2;
      const c=new THREE.Mesh(new THREE.ConeGeometry(0.028*s,0.13*s,8),new THREE.MeshStandardMaterial({color:0xd92b1f,roughness:0.3,envMap:envCube()}));
      c.position.set(Math.cos(a)*0.18*s,0.36*s,Math.sin(a)*0.18*s);c.rotation.x=Math.PI;c.castShadow=true;g.add(c);}
  }
  return g;
}
function animal(kind:string){
  const g=new THREE.Group();
  if(kind==="ayam"||kind==="itik"){
    const bodyC=kind==="ayam"?0xf5efe2:0x8a6a4a;
    g.add(sph(0.17,mat(bodyC),0,0.24,0,1,0.9,1.25));
    const headG=new THREE.Group();headG.position.set(0,0.38,0.20);g.add(headG);g.userData.head=headG;
    headG.add(sph(0.095,mat(bodyC),0,0.06,0.03));
    const beak=new THREE.Mesh(new THREE.ConeGeometry(0.045,0.14,8),mat(0xf2a03c));
    beak.rotation.x=Math.PI/2;beak.position.set(0,0.04,0.16);beak.castShadow=true;headG.add(beak);
    if(kind==="ayam")headG.add(sph(0.045,mat(0xd92b1f),0,0.16,0.02,0.6,1,1));
    const tail=sph(0.12,mat(kind==="ayam"?0xc96a3a:0x6e5636),0,0.34,-0.20,0.7,1.1,0.5);tail.rotation.x=-0.6;g.add(tail);
    for(const sx of[1,-1])g.add(cyl(0.014,0.014,0.16,mat(0xf2a03c),sx*0.07,0.08,0,6));
  }else{
    const goat=kind==="kambing";const bodyC=goat?0xe8e0d0:0x9a6a44;const sc=goat?0.75:1.15;
    g.add(sph(0.34*sc,mat(bodyC),0,0.62*sc,0,0.82,0.88,1.35));
    const headG=new THREE.Group();headG.position.set(0,0.82*sc,0.46*sc);g.add(headG);g.userData.head=headG;
    headG.add(sph(0.17*sc,mat(bodyC),0,0,0.08*sc,0.8,0.95,1.15));
    headG.add(sph(0.09*sc,mat(goat?0xd8cbb2:0xe8c8b0),0,-0.07*sc,0.24*sc,0.9,0.8,0.9));
    for(const sx of[1,-1]){
      headG.add(sph(0.035*sc,mat(0x201812),sx*0.11*sc,0.05*sc,0.16*sc));
      if(goat){const horn=tubeBetween(V3(sx*0.07,0.14,0),V3(sx*0.13,0.34,-0.14),0.022,mat(0xb8a888));headG.add(horn);}
      else{const horn=tubeBetween(V3(sx*0.13,0.10,0),V3(sx*0.30,0.20,-0.02),0.03,mat(0xe8e0d0));headG.add(horn);}
      headG.add(sph(0.07*sc,mat(bodyC),sx*0.17*sc,0.02*sc,-0.02*sc,1.2,0.5,0.7));
    }
    for(const sx of[1,-1])for(const sz of[1,-1])
      g.add(cyl(0.045*sc,0.038*sc,0.55*sc,mat(bodyC),sx*0.17*sc,0.28*sc,sz*0.30*sc,8));
    const tail=tubeBetween(V3(0,0.72*sc,-0.45*sc),V3(0.06,0.30*sc,-0.52*sc),0.025*sc,mat(bodyC));g.add(tail);g.userData.tail=tail;
  }
  const blob=blobShadow(0.35,0.22);g.add(blob);
  return g;
}

type Cam={p:[number,number,number];t:[number,number,number]};
// kamera SELALU hidup: tiap beat zoom in/out bergantian + angle berubah
const CAMS:Cam[][]=[
 [{p:[1.6,1.7,4.6],t:[0,0.9,0]},{p:[2.6,2.1,6.2],t:[0,0.8,0]}],           //1 zoom out reveal
 [{p:[-2.8,1.9,5.4],t:[0,1.0,0]},{p:[-1.7,1.6,4.2],t:[0,1.05,0]}],        //2 zoom in
 [{p:[2.4,1.8,4.8],t:[0,1.0,0]},{p:[3.4,2.2,6.0],t:[0,0.95,0]}],          //3 out
 [{p:[-3.6,2.3,6.4],t:[0,0.9,-0.5]},{p:[-2.2,1.8,4.9],t:[0.2,1.0,0]}],    //4 in track
 [{p:[2.0,1.6,4.4],t:[0,1.0,0]},{p:[1.2,1.45,3.5],t:[0,1.05,0]}],         //5 CU in
 [{p:[-2.4,1.9,5.2],t:[0,0.95,0]},{p:[-3.4,2.3,6.6],t:[0,0.9,0]}],        //6 out
 [{p:[4.6,3.4,8.6],t:[0,0.6,-1]},{p:[3.2,2.6,6.8],t:[0,0.7,-0.5]}],       //7 wide in
 [{p:[1.5,1.1,3.8],t:[0,0.55,0]},{p:[2.5,1.6,5.2],t:[0,0.7,0]}],          //8 low out
 [{p:[-3.0,2.0,5.8],t:[0,0.95,0]},{p:[-1.9,1.65,4.3],t:[0,1.0,0]}],       //9 in
 [{p:[2.2,1.5,4.2],t:[0.2,0.8,0]},{p:[1.3,1.25,3.4],t:[0.25,0.75,0]}],    //10 CU palu in
 [{p:[-2.6,1.7,5.0],t:[0,0.8,0]},{p:[-3.8,2.4,6.8],t:[0,0.85,0]}],        //11 out
 [{p:[0.5,1.5,5.0],t:[-0.25,0.9,0]},{p:[-0.5,1.35,4.3],t:[-0.2,0.9,0]}],         //12 panel arc in
 [{p:[2.4,1.3,4.6],t:[0,0.6,0]},{p:[3.4,1.9,6.0],t:[0,0.75,0]}],          //13 out
 [{p:[-2.8,1.9,5.4],t:[0,0.9,0]},{p:[-1.8,1.6,4.2],t:[0.2,0.95,0]}],      //14 in
 [{p:[2.6,1.8,5.2],t:[0,0.85,0]},{p:[3.8,2.5,7.0],t:[0,0.8,-0.3]}],       //15 out
 [{p:[-2.2,1.6,4.6],t:[0,0.85,0]},{p:[-1.3,1.4,3.6],t:[0,0.9,0]}],        //16 in
 [{p:[3.0,2.6,6.4],t:[0,0.8,0]},{p:[1.9,1.9,4.8],t:[0,0.95,0]}],          //17 high in
 [{p:[-3.2,2.1,6.0],t:[0,1.0,0]},{p:[-2.0,1.7,4.5],t:[0,1.05,0]}],        //18 in bor
 [{p:[1.7,1.15,3.9],t:[0.2,0.55,0]},{p:[2.7,1.6,5.4],t:[0,0.75,0]}],      //19 low out tetes
 [{p:[4.8,3.6,9.0],t:[0,0.6,-1]},{p:[3.0,2.4,6.4],t:[0,0.8,-0.3]}],       //20 wide in hijau
 [{p:[-2.6,1.8,5.0],t:[0,0.95,0]},{p:[-1.6,1.55,3.9],t:[0,1.0,0]}],       //21 in
 [{p:[2.0,1.45,4.0],t:[0.15,0.85,0]},{p:[2.9,1.9,5.6],t:[0,0.9,0]}],      //22 out
 [{p:[-3.6,2.4,7.4],t:[0.2,0.8,0]},{p:[-2.5,1.95,5.7],t:[0.2,0.9,0]}],    //23 in ternak
 [{p:[2.7,1.9,5.4],t:[0,0.9,0]},{p:[3.9,2.6,7.2],t:[0,0.8,-0.3]}],        //24 out
 [{p:[-2.9,2.0,5.6],t:[0,0.95,0]},{p:[-1.8,1.65,4.3],t:[0,1.0,0]}],       //25 in crates
 [{p:[5.0,3.8,9.4],t:[0,0.6,-1.2]},{p:[3.4,2.7,7.0],t:[0,0.75,-0.5]}],    //26 wide in
 [{p:[3.2,2.2,6.2],t:[0,0.9,0]},{p:[2.0,1.75,4.7],t:[0,1.0,0]}],          //27 in latih
 [{p:[-3.0,2.0,5.8],t:[0,0.9,0]},{p:[-4.2,2.7,7.6],t:[0,0.85,-0.3]}],     //28 out praktik
 [{p:[2.1,1.65,4.5],t:[0,1.05,0]},{p:[1.25,1.45,3.5],t:[0,1.1,0]}],       //29 CU trofi in
 [{p:[-2.5,1.8,5.0],t:[0,0.95,0]},{p:[-3.6,2.4,6.8],t:[0,0.9,0]}],        //30 out juri
 [{p:[4.4,3.2,8.4],t:[0,0.65,-0.8]},{p:[2.9,2.3,6.2],t:[0,0.8,-0.2]}],    //31 wide in
 [{p:[1.35,1.55,3.7],t:[0,1.1,0]},{p:[0.75,1.45,3.15],t:[0,1.12,0]}],      //32 CU in
 [{p:[2.8,2.1,5.6],t:[0,0.9,0]},{p:[4.6,3.3,8.8],t:[0,0.7,-0.6]}],        //33 pull back penutup
];

export class Scene3d{
  root=new THREE.Group();
  hero=new Person(heroOpts());
  ayah=new Person({skin:0xb87a52,shirtTex:undefined,shirt:0x7a4a8c,pants:0x3d3630,hat:"cap",hatColor:0x666666,scale:0.97});
  wargaA=new Person({skin:0xd89a6a,shirt:0xc0392b,pants:0x2e4053,hat:"bucket",hatColor:0x8a7a4a});
  wargaB=new Person({skin:0xe8b088,shirt:0x2471a3,skirt:0x7d3c98,hat:"bun",hatColor:0x2c2018,scale:0.94});
  teman=new Person({skin:0xf0c09a,shirt:0xf2f2f2,pants:0x222831,hat:"hair",hatColor:0x1d1d22,backpack:0x2471a3});
  mudaA=new Person({skin:0xc98a5e,shirt:0xf2a03c,pants:0x3d4a3a,hat:"cap",hatColor:0xc0392b,scale:0.95});
  mudaB=new Person({skin:0xe0a878,shirt:0x148f77,skirt:0xd4ac0d,hat:"bun",hatColor:0x2c2018,scale:0.92});
  juri=new Person({skin:0xf0c09a,shirt:0x5b2a86,skirt:0x2e4053,hat:"bun",hatColor:0x3a2c20,scale:0.95,glasses:true});
  private beds=new THREE.Group(); private plants:THREE.Group[]=[];
  private fence=new THREE.Group(); private fieldRocks=new THREE.Group();
  private palu=new THREE.Group(); private linggis=new THREE.Group();
  private scroll=new THREE.Group(); private sack=new THREE.Group();
  private basket=new THREE.Group(); private trophy=new THREE.Group();
  private rig=new THREE.Group(); private drill!:THREE.Mesh; private splash=new THREE.Group();
  private drip=new THREE.Group(); private droplets:THREE.Mesh[]=[];
  private panel=new THREE.Group(); private chips:THREE.Mesh[]=[];
  private crates=new THREE.Group(); private compost=new THREE.Group();
  private animals:Record<string,THREE.Group>={};
  private bigRock=rock(0.42,77); private pryRock=rock(0.36,78,rockM2);
  private carryRock=rock(0.26,79);
  private sun=new THREE.Mesh(new THREE.SphereGeometry(1.6,20,16),new THREE.MeshBasicMaterial({color:0xffe9a8}));
  private clouds=new THREE.Group();
  constructor(){
    const hemi=new THREE.HemisphereLight(0xcfe8ff,0x8a7a5c,1.05);this.root.add(hemi);
    const sunL=new THREE.DirectionalLight(0xfff2d8,2.6);sunL.position.set(6,10,5);
    sunL.castShadow=true;sunL.shadow.mapSize.set(2048,2048);
    sunL.shadow.camera.left=-9;sunL.shadow.camera.right=9;sunL.shadow.camera.top=9;sunL.shadow.camera.bottom=-9;
    sunL.shadow.radius=4;sunL.shadow.bias=-0.0004;this.root.add(sunL);
    // tanah kering + retakan
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(70,46),dryM);
    ground.rotation.x=-Math.PI/2;ground.position.z=-8;ground.receiveShadow=true;this.root.add(ground);
    const crackM=mat(0x9a7d52);
    const rc=rnd(5);
    for(let i=0;i<16;i++){const c=box(0.25+rc()*0.4,0.012,0.02,crackM,-6+rc()*12,0.008,-4+rc()*7);c.rotation.y=rc()*3;c.castShadow=false;this.root.add(c);}
    const tuftM=mat(0xb8a05c);const rt=rnd(9);
    for(let i=0;i<46;i++){const x=-6.5+rt()*13,z=-4.5+rt()*8;
      const tuft=new THREE.Mesh(new THREE.ConeGeometry(0.09,0.34,7),tuftM);
      tuft.position.set(x,0.15,z);tuft.rotation.z=(rt()-0.5)*0.5;tuft.castShadow=true;this.root.add(tuft);}
    // bukit kering latar + langit awan + matahari
    for(const [x,z,s,c] of [[-11,-17,7,0xb59a6e],[9,-19,9,0xa89068],[0,-24,12,0x9db3c4]] as const){
      const h=sph(s,mat(c),x,-s*0.55,z,1.5,0.62,1);h.castShadow=false;this.root.add(h);}
    this.sun.position.set(9,8.5,-20);this.root.add(this.sun);
    const cloudM=new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x888888,emissiveIntensity:0.25});
    for(let i=0;i<6;i++){const cl=new THREE.Group();const r=rnd(i*3+1);
      for(let j=0;j<4;j++)cl.add(sph(0.7+r()*0.7,cloudM,j*0.9-1.3,r()*0.3,0,1.3,0.55,0.8));
      cl.position.set(-14+i*5.5,7.5+(i%3),-18-i);this.clouds.add(cl);}
    this.root.add(this.clouds);
    // lontar + rumah + papan kebun
    this.root.add(lontar(-4.6,-3.6,1.15,3),lontar(5.0,-4.4,1.0,7),lontar(-7.5,-7,1.3,11),lontar(8,-8,1.25,13));
    this.root.add(house(-5.6,-6.5,0.35),house(6.2,-7.5,-0.3,0xf3ead8,0x3a6ea8));
    const sign=new THREE.Group();sign.position.set(-2.5,0,-2.2);sign.rotation.y=0.3;
    sign.add(cyl(0.045,0.045,1.25,woodM,-0.55,0.62,0,8),cyl(0.045,0.045,1.25,woodM,0.55,0.62,0,8));
    const board=box(1.7,0.52,0.06,new THREE.MeshLambertMaterial({map:signTex("KEBUN ORGANIK","#2e7d32","#ffffff","PENFUI TIMUR")}),0,1.15,0);
    sign.add(board);this.root.add(sign);
    // hamparan batu karang lapangan
    const rr=rnd(21);
    for(let i=0;i<90;i++){
      const x=-7+rr()*14,z=-5.5+rr()*8.5;
      if(Math.abs(x)<1.3&&z>-1.6&&z<1.6)continue;
      const rk=rock(0.10+rr()*0.30,i*3+1,i%3?rockM:rockM2);
      rk.position.set(x,0.05+rr()*0.08,z);rk.rotation.set(rr()*3,rr()*3,rr()*3);
      this.fieldRocks.add(rk);
    }
    this.root.add(this.fieldRocks);
    this.bigRock.position.set(0.55,0.26,0.55);this.root.add(this.bigRock);
    this.pryRock.position.set(0.5,0.22,0.5);this.root.add(this.pryRock);
    // pagar batu besar (muncul beat14)
    for(let i=0;i<12;i++){const rk=rock(0.30+(i%3)*0.05,100+i,i%2?rockM:rockM2);
      rk.position.set(-3.3+i*0.6,0.20,-2.9);rk.rotation.y=i*0.7;this.fence.add(rk);
      const rk2=rock(0.24,130+i,rockM2);rk2.position.set(-3.0+i*0.6,0.52,-2.92);this.fence.add(rk2);}
    this.root.add(this.fence);
    // bedengan + tanaman (tumbuh bertahap)
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      const x=-3.15+col*2.1,z=-1.9+row*1.55;
      const bed=box(1.8,0.22,1.05,soilM,x,0.11,z);this.beds.add(bed);
      const rim=box(1.9,0.07,1.15,woodM,x,0.035,z);this.beds.add(rim);
      for(let k=0;k<4;k++){const pl=plant((row+col+k)%4,0.95);
        pl.position.set(x-0.66+k*0.44,0.22,z+(k%2?0.22:-0.22));
        this.plants.push(pl);this.beds.add(pl);}
    }
    this.root.add(this.beds);
    // palu besar: gagang kayu + kepala besi (grip di tangan hero)
    const handle=cyl(0.032,0.038,0.85,woodM,0,0.42,0,10);this.palu.add(handle);
    this.palu.add(box(0.34,0.15,0.15,metalM,0,0.88,0));
    this.root.add(this.palu);
    // linggis besi panjang
    const bar=cyl(0.026,0.032,1.25,metalM,0,0.62,0,10);this.linggis.add(bar);
    const tip=new THREE.Mesh(new THREE.ConeGeometry(0.045,0.22,8),metalM);
    tip.position.y=-0.08;tip.rotation.x=Math.PI;tip.castShadow=true;this.linggis.add(tip);
    this.root.add(this.linggis);
    // ijazah gulungan + pita merah
    const paper=cyl(0.055,0.055,0.52,new THREE.MeshLambertMaterial({map:noiseTex("#fff6df","#e0d2ae",600,1)}),0,0,0,14);
    paper.rotation.z=Math.PI/2;this.scroll.add(paper);
    const ribbon=new THREE.Mesh(new THREE.TorusGeometry(0.058,0.016,8,18),mat(0xc0392b));
    ribbon.rotation.y=Math.PI/2;this.scroll.add(ribbon);
    this.root.add(this.scroll);
    // karung tanah
    const sackM=new THREE.MeshLambertMaterial({map:noiseTex("#b89a6a","#8a6f45",1600,2),bumpMap:bumpTex(1600,2),bumpScale:1});
    this.sack.add(sph(0.34,sackM,0,0,0,1,1.15,0.85));
    this.sack.add(cyl(0.13,0.20,0.22,sackM,0,0.42,0,12));
    this.root.add(this.sack);
    // keranjang sayur
    this.basket.add(cyl(0.30,0.22,0.34,new THREE.MeshLambertMaterial({map:woodTex("#a87c4a")}),0,0,0,14));
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2;this.basket.add(sph(0.13,i%2?leafM2:leafM,Math.cos(a)*0.14,0.22,Math.sin(a)*0.14,1.1,0.6,1.1));}
    this.basket.add(sph(0.07,mat(0xd92b1f),0.1,0.26,0.08));
    this.root.add(this.basket);
    // trofi
    const cup=cyl(0.20,0.11,0.34,goldM,0,0.30,0,18);this.trophy.add(cup);
    this.trophy.add(cyl(0.045,0.045,0.18,goldM,0,0.05,0,10));
    this.trophy.add(box(0.26,0.07,0.26,woodM,0,-0.07,0));
    for(const sx of[1,-1]){const h=new THREE.Mesh(new THREE.TorusGeometry(0.11,0.022,8,18,Math.PI),goldM);
      h.position.set(sx*0.20,0.32,0);h.rotation.z=sx>0?-Math.PI/2:Math.PI/2;h.castShadow=true;this.trophy.add(h);}
    this.root.add(this.trophy);
    // rig bor sumur tripod + mata bor + percikan air
    for(let i=0;i<3;i++){const a=i/3*Math.PI*2;
      this.rig.add(tubeBetween(V3(Math.cos(a)*0.85,0,Math.sin(a)*0.85),V3(0,2.3,0),0.045,metalM));}
    this.drill=cyl(0.07,0.10,1.7,metalM,0,0.85,0,12);this.rig.add(this.drill);
    this.rig.add(box(0.5,0.34,0.4,mat(0xc0392b),0.55,0.35,0.3));
    this.rig.position.set(0.9,0,-0.6);this.root.add(this.rig);
    for(let i=0;i<14;i++){const d=sph(0.045,waterM,0,0,0);this.splash.add(d);}
    this.splash.position.set(0.9,0.15,-0.6);this.root.add(this.splash);
    // irigasi tetes: selang hitam sepanjang bedengan + tetesan
    const hoseM=mat(0x222831,0.6);
    for(let row=0;row<3;row++){const z=-1.9+row*1.55;
      const hose=cyl(0.028,0.028,7.6,hoseM,0,0.34,z,8);hose.rotation.z=Math.PI/2;this.drip.add(hose);
      for(let k=0;k<8;k++){const d=sph(0.032,waterM,-3.3+k*0.95,0.30,z,0.8,1.5,0.8);
        this.droplets.push(d);this.drip.add(d);}}
    this.root.add(this.drip);
    // panel ilustrasi penampang tanah 40cm
    const panelBg=box(3.1,2.5,0.12,new THREE.MeshLambertMaterial({color:0x14586b,emissive:0x0a2e3a,emissiveIntensity:0.5}),0,1.45,-0.35);
    this.panel.add(panelBg);
    this.panel.add(box(2.5,1.62,0.34,new THREE.MeshStandardMaterial({map:noiseTex("#8a6a44","#654a2a",2400,4),roughness:1}),-0.1,1.12,-0.08));
    this.panel.add(box(2.5,0.42,0.5,soilM,-0.1,1.95,0));                 // tanah tipis atas
    this.panel.add(box(2.5,0.10,0.5,leafM2,-0.1,2.20,0));                // rumput/sayur atas
    const rp=rnd(31);
    for(let i=0;i<16;i++){const rk=rock(0.16+rp()*0.15,200+i,i%2?rockM:rockM2);
      rk.position.set(-1.25+rp()*2.3,0.55+rp()*1.05,0);this.panel.add(rk);} // batu karang bawah
    for(let i=0;i<4;i++){const pl=plant(i%4,0.8);pl.position.set(-1.0+i*0.62,2.25,0);this.panel.add(pl);
      this.panel.add(tubeBetween(V3(-1.0+i*0.62,2.18,0.1),V3(-1.05+i*0.62,1.78,0.12),0.016,mat(0xe8d8ae)));} // akar
    const ruler=box(0.09,1.55,0.05,new THREE.MeshLambertMaterial({map:signTex("40 cm","#f2c14e","#3a2c10")}),1.38,1.45,0.05);
    this.panel.add(ruler);
    this.root.add(this.panel);
    // peti sayur hotel
    for(let i=0;i<3;i++){const cr=new THREE.Group();cr.position.set(1.05,0.24+i*0.5,1.95);cr.rotation.y=0.15*i;
      cr.add(box(0.95,0.44,0.65,woodM,0,0,0));
      for(let k=0;k<4;k++)cr.add(sph(0.15,k%2?leafM2:leafM,-0.32+k*0.22,0.28,(k%2?0.12:-0.12),1.1,0.6,1.1));
      this.crates.add(cr);}
    this.root.add(this.crates);
    // gundukan kompos
    this.compost.add(sph(0.55,soilM,0,0.12,0,1.25,0.62,1));
    this.compost.add(sph(0.3,mat(0x8a6f45),0.35,0.28,0.15,1.1,0.6,1));
    this.compost.position.set(-1.25,0,1.95);this.root.add(this.compost);
    // serpihan batu beterbangan saat palu kena
    for(let i=0;i<8;i++){const c=rock(0.045,300+i,rockM2);this.chips.push(c);this.root.add(c);}
    this.root.add(this.carryRock);
    // ternak
    for(const k of["ayam","itik","kambing","sapi"]){const a=animal(k);this.animals[k]=a;this.root.add(a);}
    for(const p of[this.hero,this.ayah,this.wargaA,this.wargaB,this.teman,this.mudaA,this.mudaB,this.juri])
      this.root.add(p.group);
  }
  private pose(p:Person,x:number,z:number,rotY:number,hA:[number,number,number],hB:[number,number,number],
    opt:Partial<Pose>={}){
    const fA=opt.footA??V3(x+Math.cos(rotY)*0.16,0.02,z-Math.sin(rotY)*0.16);
    const fB=opt.footB??V3(x-Math.cos(rotY)*0.16,0.02,z+Math.sin(rotY)*0.16);
    p.pose({x,z,rotY,handA:V3(...hA),handB:V3(...hB),footA:fA,footB:fB,...opt});
  }
  private hideAll(){
    for(const p of[this.ayah,this.wargaA,this.wargaB,this.teman,this.mudaA,this.mudaB,this.juri])
      p.group.visible=false;
    for(const o of[this.palu,this.linggis,this.scroll,this.sack,this.basket,this.trophy,this.rig,this.splash,this.panel,this.crates,this.compost,this.carryRock])
      o.visible=false;
    for(const k in this.animals)this.animals[k].visible=false;
    for(const c of this.chips)c.visible=false;
  }
  update(frame:number,cam:THREE.PerspectiveCamera){
    const {beat,u}=beatLocal(frame);
    const t=frame/30;
    // keadaan dunia bertahap
    const bedGrow=beat<15?0:beat===15?phase(u,0.2,0.9)*0.25:beat<20?0.3:beat===20?lerp(0.3,1,smooth(u)):1;
    this.beds.visible=beat>=15;
    this.plants.forEach((pl,i)=>{const g=clamp(bedGrow*1.25-(i%5)*0.05,0.06,1);pl.scale.setScalar(Math.max(0.06,g*1.05));});
    this.fence.visible=beat>=14;
    this.fieldRocks.visible=beat<20||beat===30||beat===31;
    this.drip.visible=beat>=19;
    this.bigRock.visible=[1,8,10].includes(beat);
    this.pryRock.visible=[11,13].includes(beat);
    this.clouds.children.forEach((c,i)=>{c.position.x+=Math.sin(t*0.05+i)*0.0012;});
    if(this.drip.visible)this.droplets.forEach((d,i)=>{
      const ph=((t*0.9+i*0.37)%1);d.position.y=0.33-ph*0.14;d.scale.y=1.2+ph*0.8;});
    this.hideAll();
    const mouth=LIP_OPEN[Math.min(frame,LIP_OPEN.length-1)]??0;
    const mouthW=LIP_W[Math.min(frame,LIP_W.length-1)]??1;
    const H={mouth,mouthW};
    const swing=Math.sin(u*Math.PI*4); // ayunan palu/linggis berfase
    switch(beat){
      case 1:{ // hook palu menghantam karang, warga menunjuk
        const lift=phase(u,0,0.45)*(1-phase(u,0.55,0.8));
        this.pose(this.hero,-0.25,0.1,0.5,[-0.05,1.15+lift*0.55,0.55],[-0.35,0.95+lift*0.4,0.45],{lean:0.22-lift*0.18,...H});
        this.palu.visible=true;this.palu.position.set(-0.05,1.12+lift*0.55,0.55);
        this.palu.rotation.set(0.9-lift*1.15,0,0.25);
        this.wargaA.group.visible=true;
        this.pose(this.wargaA,-1.42,-0.7,0.9,[-0.85,1.35,-0.25],[-1.68,0.85,-0.75],{brow:0.7});
        this.wargaB.group.visible=true;
        this.pose(this.wargaB,1.5,-0.9,-0.8,[1.28,0.9,-0.7],[1.02,1.3,-0.35],{brow:0.6});
        const hit=phase(u,0.78,0.85)*(1-phase(u,0.9,1));
        this.chips.forEach((c,i)=>{c.visible=hit>0.02;const a=i/8*Math.PI*2;
          c.position.set(0.55+Math.cos(a)*0.35*hit,0.55+hit*0.4-Math.abs(Math.sin(a))*0.15,0.55+Math.sin(a)*0.35*hit);});
        break;}
      case 2:{ // perkenalan di kebun
        this.pose(this.hero,0,0,0.25,[0.55,1.55,0.35],[-0.4,0.85,0.2],{...H,brow:0.3});
        break;}
      case 3:{ // wisuda ijazah
        this.pose(this.hero,-0.5,0,0.4,[0.05,1.25,0.45],[-0.85,1.0,0.35],{...H});
        this.scroll.visible=true;this.scroll.position.set(0.05,1.28,0.48);this.scroll.rotation.y=0.4;
        this.teman.group.visible=true;
        this.pose(this.teman,1.15,-0.4,-0.5,[0.75,1.5,0.05],[1.45,0.9,-0.3],{});
        break;}
      case 4:{ // teman ke kantor, hero ke lahan
        const w=smooth(u);
        this.teman.group.visible=true;
        const tx=lerp(0.9,2.6,w),tz=lerp(0.3,-2.2,w);
        const step=Math.sin(u*Math.PI*8)*0.14;
        this.pose(this.teman,tx,tz,2.6,[tx-0.3,0.95+step*0.4,tz-0.25],[tx+0.25,0.95-step*0.4,tz+0.2],
          {footA:V3(tx+step,0.02,tz-0.25),footB:V3(tx-step,0.02,tz+0.25)});
        const hx=lerp(-0.9,-0.2,w);
        this.pose(this.hero,hx,0.35,-0.4,[hx+0.4,1.0,0.7],[hx-0.4,0.9,0.65],{...H,lean:0.1,
          footA:V3(hx+0.18,0.02,0.55),footB:V3(hx-0.18,0.02,0.15)});
        break;}
      case 5:{ // ayah menentang
        this.ayah.group.visible=true;
        const wag=Math.sin(u*Math.PI*6)*0.08;
        this.pose(this.ayah,-1.05,-0.3,0.75,[-0.35,1.5+wag,0.25],[-1.4,0.85,-0.2],{brow:-0.8});
        this.pose(this.hero,0.75,0.15,-0.7,[0.45,0.8,0.5],[1.05,0.8,0.45],{...H,headPitch:0.28,lean:0.12});
        break;}
      case 6:{ // gadai ijazah di meja
        this.pose(this.hero,-0.85,0.1,0.85,[-0.15,1.15,0.4],[-1.15,0.9,0.35],{...H});
        this.scroll.visible=true;
        const gx=lerp(-0.15,0.55,phase(u,0.25,0.75));
        this.scroll.position.set(gx,1.16,0.42);this.scroll.rotation.y=0.2;
        this.wargaA.group.visible=true;
        this.pose(this.wargaA,1.25,-0.25,-0.85,[0.62,1.12,0.3],[1.55,0.9,0.05],{});
        break;}
      case 7:{ // wide lahan karang seribu meter
        const w=smooth(u);const hx=lerp(-2.2,0.6,w);
        const step=Math.sin(u*Math.PI*10)*0.16;
        this.pose(this.hero,hx,0.6,1.35,[hx+0.35,0.95+step*0.35,0.35],[hx-0.1,0.95-step*0.35,0.9],{...H,
          footA:V3(hx+0.28,0.02,0.45),footB:V3(hx-0.28,0.02,0.78)});
        break;}
      case 8:{ // berlutut sentuh tanah tipis
        this.pose(this.hero,-0.35,0.15,0.65,[0.28,0.42,0.62],[-0.62,0.62,0.5],
          {...H,hipY:0.46,lean:0.34,headPitch:0.3,footA:V3(0.02,0.02,0.42),footB:V3(-0.62,0.02,-0.18)});
        break;}
      case 9:{ // warga heran
        this.wargaA.group.visible=true;this.wargaB.group.visible=true;
        const shrug=Math.sin(u*Math.PI*3)*0.07;
        this.pose(this.wargaA,-1.55,-0.5,0.8,[-0.95,1.45+shrug,-0.05],[-2.05,1.4-shrug,-0.55],{brow:0.85});
        this.pose(this.wargaB,1.6,-0.6,-0.75,[1.15,1.42-shrug,-0.15],[2.1,1.38+shrug,-0.6],{brow:0.85});
        this.pose(this.hero,0,0.25,0.1,[0.5,1.05,0.55],[-0.5,1.05,0.55],{...H,brow:0.4});
        break;}
      case 10:{ // palu + linggis tiap hari
        const lift=phase((u*2)%1,0,0.45)*(1-phase((u*2)%1,0.55,0.82));
        this.pose(this.hero,-0.3,0.05,0.55,[-0.02,1.18+lift*0.5,0.52],[-0.42,0.98+lift*0.35,0.42],{lean:0.24-lift*0.18,...H});
        this.palu.visible=true;this.palu.position.set(-0.02,1.15+lift*0.5,0.52);
        this.palu.rotation.set(0.95-lift*1.2,0,0.22);
        const hit=phase((u*2)%1,0.8,0.87)*(1-phase((u*2)%1,0.93,1));
        this.chips.forEach((c,i)=>{c.visible=hit>0.02;const a=i/8*Math.PI*2+0.4;
          c.position.set(0.55+Math.cos(a)*0.32*hit,0.58+hit*0.36,0.55+Math.sin(a)*0.32*hit);});
        break;}
      case 11:{ // linggis mencungkil batu, batu terangkat
        const pry=phase(u,0.15,0.55)*(1-phase(u,0.8,1)*0.4);
        this.pose(this.hero,-0.55,0.1,0.7,[-0.12,1.05+pry*0.28,0.5],[-0.5,0.92+pry*0.2,0.42],{lean:0.26-pry*0.16,...H});
        this.linggis.visible=true;this.linggis.position.set(0.18,0.62-pry*0.1,0.52);
        this.linggis.rotation.set(0.75-pry*0.42,0,0.18);
        this.pryRock.position.y=0.22+pry*0.20;this.pryRock.rotation.z=pry*0.35;
        break;}
      case 12:{ // ILUSTRASI penampang 40 cm
        this.panel.visible=true;this.panel.position.set(0.78,0.02,-1.05);this.panel.scale.setScalar(0.80);
        this.pose(this.hero,-1.02,0.35,0.65,[-0.38,1.45,0.55],[-1.32,0.9,0.6],{...H,brow:0.3});
        break;}
      case 13:{ // gali lebih dalam batu makin banyak
        const dig=Math.sin(u*Math.PI*5)*0.16;
        this.pose(this.hero,-0.4,0.1,0.6,[0.12,0.72+dig,0.55],[-0.55,0.85-dig*0.6,0.45],
          {...H,hipY:0.58,lean:0.36,headPitch:0.32,footA:V3(-0.08,0.02,-0.28),footB:V3(-0.78,0.02,0.3)});
        this.linggis.visible=true;this.linggis.position.set(0.16,0.5+dig,0.55);
        this.linggis.rotation.set(0.55+dig*0.8,0,0.15);
        break;}
      case 14:{ // susun batu jadi pagar
        const w=phase(u,0.1,0.8);const hx=lerp(-0.6,0.9,w),hz=lerp(0.5,-1.7,w);
        this.pose(this.hero,hx,hz,1.25,[hx+0.42,0.98,hz-0.28],[hx+0.05,0.98,hz-0.5],{...H,lean:0.18});
        this.carryRock.visible=true;
        this.carryRock.position.set(hx+0.28,1.0,hz-0.42);
        break;}
      case 15:{ // tuang karung tanah ke bedengan
        const pour=phase(u,0.2,0.7);
        this.pose(this.hero,-0.35,0.75,0.15,[0.18,1.25+pour*0.25,0.45],[-0.55,1.05,0.55],{...H,lean:0.16});
        this.sack.visible=true;this.sack.scale.setScalar(0.72);this.sack.position.set(0.10,1.02+pour*0.28,0.34);
        this.sack.rotation.set(pour*1.9,0,0.3);
        break;}
      case 16:{ // campur pupuk kompos
        this.compost.visible=true;
        const sh=Math.sin(u*Math.PI*4)*0.18;
        this.pose(this.hero,-0.55,0.55,0.75,[0.02,0.85+sh,0.95],[-0.62,1.0-sh*0.5,0.7],{...H,lean:0.28,headPitch:0.2});
        this.linggis.visible=true;this.linggis.position.set(-0.15,0.55+sh,0.95);
        this.linggis.rotation.set(0.7+sh*0.7,0,0.3);
        break;}
      case 17:{ // musim kering, lap keringat
        this.pose(this.hero,0,0.2,0.2,[0.34,1.78,0.42],[-0.48,0.85,0.45],{...H,headPitch:0.12,brow:-0.3});
        this.sack.visible=true;this.sack.scale.setScalar(0.85);this.sack.position.set(-0.85,0.30,0.75);this.sack.rotation.set(0,0,0.15);
        break;}
      case 18:{ // bor sumur 90 meter, air menyembur
        this.rig.visible=true;this.splash.visible=true;
        this.drill.rotation.y=t*9;
        const burst=phase(u,0.35,0.6);
        this.splash.children.forEach((d,i)=>{const a=i/14*Math.PI*2;
          const ph=((t*1.6+i*0.23)%1);
          d.position.set(Math.cos(a)*0.4*ph*burst,0.1+burst*(1.15*ph-0.9*ph*ph),Math.sin(a)*0.4*ph*burst);
          d.visible=burst>0.05;});
        this.pose(this.hero,-0.75,0.45,0.95,[-0.05,1.15,0.15],[-1.05,0.9,0.7],{...H,brow:0.5});
        break;}
      case 19:{ // irigasi tetes CU
        this.pose(this.hero,-0.22,0.85,0.55,[0.42,0.95,0.55],[-0.6,0.85,0.95],{...H,hipY:0.66,lean:0.3,headPitch:0.25,
          footA:V3(0.02,0.02,0.5),footB:V3(-0.58,0.02,1.05)});
        break;}
      case 20:{ // transformasi hijau wide
        const w=smooth(u);const hx=lerp(-1.6,1.2,w);
        const step=Math.sin(u*Math.PI*9)*0.15;
        this.pose(this.hero,hx,0.42,1.5,[hx+0.32,1.0+step*0.3,0.15],[hx-0.05,1.0-step*0.3,0.7],{...H,
          footA:V3(hx+0.26,0.02,0.3),footB:V3(hx-0.26,0.02,0.55)});
        break;}
      case 21:{ // keranjang dua puluh jenis sayur
        this.pose(this.hero,0,0.3,0.2,[0.42,1.02,0.72],[-0.42,1.02,0.72],{...H,brow:0.3});
        this.basket.visible=true;this.basket.position.set(0,0.92,0.78);
        break;}
      case 22:{ // petik terong cabai
        const pick=phase(u,0.2,0.55)*(1-phase(u,0.75,1));
        this.pose(this.hero,-0.12,0.7,0.5,[0.55,0.95+pick*0.3,0.35],[-0.4,0.9,0.85],{...H,lean:0.2,headPitch:0.18});
        this.basket.visible=true;this.basket.position.set(-0.62,0.20,1.08);
        break;}
      case 23:{ // ternak ayam itik kambing sapi
        const pos:Record<string,[number,number,number]>={ayam:[-1.55,1.75,0.6],itik:[-0.75,2.05,-0.4],kambing:[1.35,1.6,-0.7],sapi:[2.4,0.1,-0.95]};
        for(const k in pos){const a=this.animals[k];a.visible=true;
          a.position.set(pos[k][0],0,pos[k][1]);a.rotation.y=pos[k][2];
          const hd=a.userData.head as THREE.Group;
          if(hd)hd.rotation.x=(k==="ayam"||k==="itik")?Math.max(0,Math.sin(t*2.6+pos[k][0]*3))*0.55:Math.sin(t*0.7+pos[k][0])*0.14;}
        this.pose(this.hero,0.15,0.42,0.35,[0.62,1.0,0.85],[-0.32,1.05,0.8],{...H});
        this.basket.visible=true;this.basket.position.set(0.15,0.9,0.92);
        break;}
      case 24:{ // kotoran jadi pupuk lagi
        this.compost.visible=true;
        const w=phase(u,0.15,0.8);const hx=lerp(0.65,-0.35,w);
        this.pose(this.hero,hx,0.85,0.55,[hx+0.35,1.0,1.15],[hx-0.32,0.95,1.12],{...H,lean:0.14});
        this.basket.visible=true;this.basket.position.set(hx,0.92,1.22);
        break;}
      case 25:{ // peti sayur ke hotel
        this.crates.visible=true;
        const lift=phase(u,0.2,0.65);
        this.pose(this.hero,0.05,1.2,-0.5,[0.62,1.05+lift*0.35,1.7],[0.3,0.95+lift*0.3,1.9],{...H,lean:0.16});
        break;}
      case 26:{ // lahan meluas wide
        this.pose(this.hero,0,1.15,0.15,[0.85,1.45,1.45],[-0.85,1.45,1.45],{...H,brow:0.35});
        break;}
      case 27:{ // pelatihan petani muda
        this.pose(this.hero,-0.95,0.2,0.85,[-0.15,1.5,0.55],[-1.3,0.95,0.5],{...H});
        this.mudaA.group.visible=true;this.mudaB.group.visible=true;this.wargaB.group.visible=true;
        this.pose(this.mudaA,0.85,-0.5,-0.55,[0.45,0.9,-0.15],[1.05,0.9,-0.2],{});
        this.pose(this.mudaB,1.6,0.35,-0.7,[1.35,0.88,0.55],[1.9,0.88,0.5],{});
        this.pose(this.wargaB,0.55,0.75,-0.6,[0.3,0.9,1.0],[0.8,0.9,1.02],{});
        break;}
      case 28:{ // praktik tanam bibit
        this.mudaA.group.visible=true;this.mudaB.group.visible=true;
        const digA=Math.sin(u*Math.PI*4)*0.12,digB=Math.sin(u*Math.PI*4+1.6)*0.12;
        this.pose(this.mudaA,-1.15,0.75,0.4,[-0.7,0.55+digA,0.35],[-1.45,0.7,0.85],
          {hipY:0.5,lean:0.34,headPitch:0.3,footA:V3(-0.88,0.02,0.42),footB:V3(-1.48,0.02,0.95)});
        this.pose(this.mudaB,0.95,0.8,-0.35,[0.55,0.55+digB,0.42],[1.25,0.7,0.9],
          {hipY:0.5,lean:0.34,headPitch:0.3,footA:V3(1.22,0.02,0.48),footB:V3(0.68,0.02,1.0)});
        this.pose(this.hero,-0.05,-0.55,0.1,[0.45,1.25,-0.15],[-0.5,0.95,-0.2],{...H});
        break;}
      case 29:{ // trofi penghargaan
        const raise=phase(u,0.15,0.55);
        this.pose(this.hero,0,0.25,0.15,[0.20,1.18+raise*0.42,0.62],[-0.20,1.18+raise*0.42,0.62],{...H,brow:0.45});
        this.trophy.visible=true;this.trophy.scale.setScalar(0.8);this.trophy.position.set(0,1.24+raise*0.38,0.68);
        this.wargaA.group.visible=true;this.wargaB.group.visible=true;
        const clap=Math.abs(Math.sin(u*Math.PI*7))*0.16;
        this.pose(this.wargaA,-1.65,-0.4,0.8,[-1.28+clap,1.3,-0.02],[-1.62-clap,1.3,-0.02],{});
        this.pose(this.wargaB,1.65,-0.4,-0.8,[1.62+clap,1.28,-0.02],[1.28-clap,1.28,-0.02],{});
        break;}
      case 30:{ // juri: batu bertanah
        this.juri.group.visible=true;
        this.pose(this.juri,1.35,-0.35,-0.85,[0.72,1.05,0.25],[1.62,0.92,-0.05],{brow:0.4});
        this.pose(this.hero,-0.75,0.2,0.7,[-0.15,1.0,0.6],[-1.05,0.9,0.5],{...H});
        this.carryRock.visible=true;this.carryRock.position.set(0.35,0.28,0.55);
        this.carryRock.scale.setScalar(1.5);
        break;}
      case 31:{ // ditertawakan jadi contoh, warga tersenyum
        this.wargaA.group.visible=true;this.wargaB.group.visible=true;this.mudaA.group.visible=true;
        this.pose(this.wargaA,-2.0,0.5,0.7,[-1.55,1.15,0.85],[-2.3,0.9,0.75],{brow:0.25});
        this.pose(this.wargaB,2.0,0.5,-0.7,[1.7,0.9,0.8],[2.35,1.12,0.82],{brow:0.25});
        this.pose(this.mudaA,1.15,1.05,-0.4,[0.85,0.95,1.3],[1.42,0.95,1.3],{});
        this.pose(this.hero,-0.35,0.75,0.25,[0.12,1.05,1.1],[-0.78,1.0,1.05],{...H});
        this.basket.visible=true;this.basket.position.set(-0.35,0.92,1.18);
        break;}
      case 32:{ // CU tekad
        const fist=phase(u,0.2,0.5);
        this.pose(this.hero,0,0.2,0.12,[0.48,1.25+fist*0.42,0.55],[-0.45,0.9,0.5],{...H,brow:0.5});
        break;}
      default:{ // 33 penutup panen bersama
        this.wargaB.group.visible=true;this.mudaA.group.visible=true;this.mudaB.group.visible=true;
        this.pose(this.hero,-0.55,0.65,0.35,[-0.05,1.05,1.0],[-1.0,1.0,0.95],{...H,brow:0.3});
        this.basket.visible=true;this.basket.position.set(-0.55,0.92,1.08);
        this.pose(this.wargaB,0.85,0.55,-0.45,[0.55,0.95,0.9],[1.12,0.95,0.88],{});
        this.pose(this.mudaA,1.75,-0.25,-0.7,[1.42,1.3,0.12],[2.02,0.9,0.02],{});
        this.pose(this.mudaB,-1.85,-0.15,0.75,[-1.5,0.92,0.2],[-2.12,1.28,0.15],{});
        break;}
    }
    if(beat!==30)this.carryRock.scale.setScalar(1);
    // kamera: interpolasi halus antar ujung beat (selalu bergerak)
    const [c0,c1]=CAMS[beat-1];const e=smooth(u);
    cam.position.set(lerp(c0.p[0],c1.p[0],e),lerp(c0.p[1],c1.p[1],e),lerp(c0.p[2],c1.p[2],e));
    cam.lookAt(lerp(c0.t[0],c1.t[0],e),lerp(c0.t[1],c1.t[1],e),lerp(c0.t[2],c1.t[2],e));
  }
}
