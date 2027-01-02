import * as THREE from "three";
import {V3,mat,box,cyl,sph,tubeBetween,canvasTex,noiseTex,bumpTex,woodTex,signTex,rnd,clamp,lerp,smooth,phase,envCube,blobShadow} from "./lib";
import {Person,heroOpts,Pose} from "./people";
import {beatLocal} from "./timing";
import {LIP_OPEN,LIP_W} from "./lipsync";

// Ep.49 Karang Kupang — render: bump batu/tanah, roughness beda (PBR palu/air/trofi),
// soft shadow PCF, AO blob kontak, translucency daun (emissive), envMap, fog, ACES (di Ep49.tsx)
const rockM=new THREE.MeshStandardMaterial({map:noiseTex("#d9d0bc","#aca084",3200,3),bumpMap:bumpTex(4200,3),bumpScale:2.2,roughness:0.96});
const rockM2=new THREE.MeshStandardMaterial({map:noiseTex("#c9bda2","#9a8a6e",3200,3),bumpMap:bumpTex(4200,3),bumpScale:2.4,roughness:0.98});
const soilM=new THREE.MeshStandardMaterial({map:noiseTex("#7d5a36","#573d22",3600,8),bumpMap:bumpTex(3600,8),bumpScale:1.6,roughness:1});
const dryM=new THREE.MeshStandardMaterial({map:noiseTex("#bfa67c","#9a8258",3600,14),bumpMap:bumpTex(3000,14),bumpScale:1.4,roughness:1});
const leafM=new THREE.MeshLambertMaterial({color:0x3f9142,emissive:0x1c4d1e,emissiveIntensity:0.13});
const leafM2=new THREE.MeshLambertMaterial({color:0x63b04b,emissive:0x2a5d1e,emissiveIntensity:0.13});
const leafM3=new THREE.MeshLambertMaterial({color:0x2c7038,emissive:0x143d1a,emissiveIntensity:0.2});
const woodM=new THREE.MeshLambertMaterial({map:woodTex("#7d5636"),bumpMap:bumpTex(1400,2),bumpScale:0.8});
const metalM=new THREE.MeshStandardMaterial({color:0x8a929c,roughness:0.32,metalness:0.85,envMap:envCube(),envMapIntensity:0.7});
const waterM=new THREE.MeshStandardMaterial({color:0x3f9fd8,roughness:0.08,metalness:0.1,transparent:true,opacity:0.82,envMap:envCube(),envMapIntensity:1.1});
const goldM=new THREE.MeshStandardMaterial({color:0xf2c14e,roughness:0.22,metalness:0.9,envMap:envCube(),envMapIntensity:1.2});

const fenceM=new THREE.MeshStandardMaterial({map:noiseTex("#9a8a72","#6e5f4a",3200,3),bumpMap:bumpTex(4200,3),bumpScale:2.4,roughness:0.98});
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
 [{p:[2.5,1.65,4.8],t:[0.2,0.85,0]},{p:[1.6,1.4,4.0],t:[0.25,0.8,0]}],    //10 CU palu in
 [{p:[-2.6,1.7,5.0],t:[0,0.8,0]},{p:[-3.8,2.4,6.8],t:[0,0.85,0]}],        //11 out
 [{p:[0.9,1.6,6.3],t:[0.15,0.95,-0.3]},{p:[-0.6,1.45,5.5],t:[0.2,0.95,-0.3]}], //12 panel arc in
 [{p:[2.4,1.3,4.6],t:[0,0.6,0]},{p:[3.4,1.9,6.0],t:[0,0.75,0]}],          //13 out
 [{p:[-3.6,1.7,3.4],t:[-0.2,0.85,-1.1]},{p:[2.7,2.0,4.8],t:[0.5,0.9,-1.2]}], //14 track samping pagar
 [{p:[2.6,1.8,5.2],t:[0,0.85,0.2]},{p:[3.3,2.25,6.2],t:[0,0.8,0]}],       //15 out
 [{p:[-3.5,2.1,5.8],t:[-1.05,0.75,1.45]},{p:[-2.3,1.75,4.7],t:[-1.0,0.8,1.5]}], //16 in kompos
 [{p:[3.0,2.6,6.4],t:[0,0.8,0]},{p:[1.9,1.9,4.8],t:[0,0.95,0]}],          //17 high in
 [{p:[-3.2,2.1,6.0],t:[0,1.0,0]},{p:[-2.0,1.7,4.5],t:[0,1.05,0]}],        //18 in bor
 [{p:[2.9,1.4,5.1],t:[-0.55,0.65,0.45]},{p:[0.6,1.12,4.3],t:[0.55,0.7,0.45]}], //19 low arc mengikuti hero
 [{p:[4.8,3.6,9.0],t:[0,0.6,-1]},{p:[3.0,2.4,6.4],t:[0,0.8,-0.3]}],       //20 wide in hijau
 [{p:[-2.6,1.8,5.0],t:[0,0.95,0]},{p:[-1.6,1.55,3.9],t:[0,1.0,0]}],       //21 in
 [{p:[2.0,1.45,4.0],t:[0.15,0.85,0]},{p:[2.9,1.9,5.6],t:[0,0.9,0]}],      //22 out
 [{p:[-4.2,2.2,6.9],t:[0,0.75,0.5]},{p:[3.2,1.85,6.0],t:[0.2,0.8,0.6]}],  //23 arc ternak foreground
 [{p:[2.3,1.85,5.4],t:[-0.4,0.8,1.1]},{p:[3.5,2.35,6.7],t:[-0.5,0.8,1.2]}], //24 out kompos
 [{p:[-2.6,2.05,6.0],t:[0.55,0.9,1.0]},{p:[-1.5,1.75,5.0],t:[0.65,0.95,1.1]}], //25 in crates
 [{p:[4.2,3.6,9.2],t:[-0.3,0.6,-0.8]},{p:[3.0,2.6,6.8],t:[-0.1,0.75,-0.3]}], //26 wide in
 [{p:[3.3,2.25,6.4],t:[0.25,0.9,0.2]},{p:[2.2,1.85,5.1],t:[0.3,0.95,0.2]}], //27 in latih
 [{p:[-3.0,2.0,5.8],t:[0,0.9,0]},{p:[-4.2,2.7,7.6],t:[0,0.85,-0.3]}],     //28 out praktik
 [{p:[2.1,1.65,4.5],t:[0,1.05,0]},{p:[1.25,1.45,3.5],t:[0,1.1,0]}],       //29 CU trofi in
 [{p:[-2.5,1.8,5.0],t:[0,0.95,0]},{p:[-3.6,2.4,6.8],t:[0,0.9,0]}],        //30 out juri
 [{p:[4.4,3.2,8.4],t:[0,0.65,-0.8]},{p:[2.9,2.3,6.2],t:[0,0.8,-0.2]}],    //31 wide in
 [{p:[1.35,1.55,3.7],t:[0,1.1,0]},{p:[0.75,1.45,3.15],t:[0,1.12,0]}],      //32 CU in
 [{p:[2.8,2.1,5.6],t:[0,0.9,0]},{p:[4.6,3.3,8.8],t:[0,0.7,-0.6]}],        //33 pull back penutup
];

// Peta gerak kamera v2: nol dua beat berurutan sama; semua arc/track + dolly, bukan zoom diam.
export const CAMMOVE=["pull-back+arc kanan","push-in+track kiri","pull-back crane naik","track menyusul teman","push-in low 3/4","pull-back arc kiri","wide push-in crane turun","low pull-back tilt naik","push-in arc kanan","CU push-in arc kiri","pull-back track mundur","arc panel tilt turun","pull-back low arc","track samping pagar","pull-back crane naik","push-in arc kiri","high push-in tilt turun","push-in arc bor","low arc tetes","wide push-in menyapu bedengan","push-in track keranjang","pull-back arc petik","arc lebar ternak","pull-back track kompos","push-in arc peti","wide pull-back crane","push-in arc kelas","pull-back low praktik","CU push-in trofi","pull-back arc juri","wide push-in warga","CU push-in tekad","pull-back crane penutup"];
export class Scene3d{
  root=new THREE.Group();
  hero=new Person(heroOpts());
  ayah=new Person({skin:0xb87a52,shirtTex:undefined,shirt:0x6e5578,pants:0x3d3630,hat:"cap",hatColor:0x666666,scale:0.97});
  wargaA=new Person({skin:0xd89a6a,shirt:0xa84a3c,pants:0x2e4053,hat:"bucket",hatColor:0x8a7a4a});
  wargaB=new Person({skin:0xe8b088,shirt:0x4a7a96,skirt:0x7a5a72,hat:"bun",hatColor:0x2c2018,scale:0.94});
  teman=new Person({skin:0xf0c09a,shirt:0xf2f2f2,pants:0x222831,hat:"hair",hatColor:0x1d1d22,backpack:0x2471a3});
  mudaA=new Person({skin:0xc98a5e,shirt:0xc98a4a,pants:0x3d4a3a,hat:"cap",hatColor:0xc0392b,scale:0.95});
  mudaB=new Person({skin:0xe0a878,shirt:0x4a8a7a,skirt:0xb89a4a,hat:"bun",hatColor:0x2c2018,scale:0.92});
  juri=new Person({skin:0xf0c09a,shirt:0x5e4a78,skirt:0x2e4053,hat:"bun",hatColor:0x3a2c20,scale:0.95,glasses:true});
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
  private lontars:THREE.Group[]=[]; private tufts:THREE.Mesh[]=[];
  private panelPlants:THREE.Group[]=[]; private panelRoots:THREE.Mesh[]=[];
  private panelDrops:THREE.Mesh[]=[]; private panelMarker!:THREE.Mesh;
  private soilBits:THREE.Mesh[]=[]; private feedBits:THREE.Mesh[]=[]; private vegBits:THREE.Group[]=[];
  private bucket=new THREE.Group(); private pouch=new THREE.Group();
  private loadCrate=new THREE.Group(); private pool!:THREE.Mesh;
  private seedlings:THREE.Group[]=[]; private birds:THREE.Group[]=[];
  private fgDry=new THREE.Group(); private fgGreen=new THREE.Group();
  private handful!:THREE.Mesh; private soilMound!:THREE.Mesh; private rubble=new THREE.Group();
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
    const tuftM=mat(0xa8945e);const rt=rnd(9);
    for(let i=0;i<46;i++){const x=-6.5+rt()*13,z=-4.5+rt()*8;
      const tuft=new THREE.Mesh(new THREE.ConeGeometry(0.11,0.26,7),tuftM);
      tuft.position.set(x,0.11,z);tuft.rotation.z=(rt()-0.5)*0.5;tuft.castShadow=true;this.tufts.push(tuft);this.root.add(tuft);}
    // bukit kering latar + langit awan + matahari
    for(const [x,z,s,c] of [[-11,-17,7,0xb59a6e],[9,-19,9,0xa89068],[0,-24,12,0x9db3c4]] as const){
      const h=sph(s,mat(c),x,-s*0.55,z,1.5,0.62,1);h.castShadow=false;this.root.add(h);}
    this.sun.position.set(11.5,9.8,-22);this.sun.scale.setScalar(0.8);this.root.add(this.sun);
    const cloudM=new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x888888,emissiveIntensity:0.25});
    for(let i=0;i<6;i++){const cl=new THREE.Group();const r=rnd(i*3+1);
      for(let j=0;j<4;j++)cl.add(sph(0.7+r()*0.7,cloudM,j*0.9-1.3,r()*0.3,0,1.3,0.55,0.8));
      cl.position.set(-14+i*5.5,8.6+(i%3)*0.8,-19-i);cl.scale.setScalar(0.82);cl.userData.bx=cl.position.x;this.clouds.add(cl);}
    this.root.add(this.clouds);
    // lontar + rumah + papan kebun
    for(const [lx,lz,ls,ld] of [[-4.6,-3.6,1.15,3],[5.0,-4.4,1.0,7],[-7.5,-7,1.3,11],[8,-8,1.25,13]] as const){const lo=lontar(lx,lz,ls,ld);this.lontars.push(lo);this.root.add(lo);}
    this.root.add(house(-5.6,-6.5,0.35),house(6.2,-7.5,-0.3,0xf3ead8,0x3a6ea8));
    const sign=new THREE.Group();sign.position.set(-2.5,0,-2.2);sign.rotation.y=0.3;
    sign.add(cyl(0.045,0.045,1.25,woodM,-0.55,0.62,0,8),cyl(0.045,0.045,1.25,woodM,0.55,0.62,0,8));
    const signSide=mat(0x2e7d32);
    const board=new THREE.Mesh(new THREE.BoxGeometry(1.7,0.52,0.06),
      [signSide,signSide,signSide,signSide,new THREE.MeshLambertMaterial({map:signTex("KEBUN ORGANIK","#2e7d32","#ffffff","PENFUI TIMUR")}),signSide]);
    board.position.set(0,1.15,0);board.castShadow=true;
    sign.add(board);this.root.add(sign);
    // hamparan batu karang lapangan
    const rr=rnd(21);
    for(let i=0;i<90;i++){
      const x=-7+rr()*14,z=-5.5+rr()*7.1;
      if(Math.abs(x)<1.3&&z>-1.6&&z<1.6)continue;
      const rk=rock(0.10+rr()*0.30,i*3+1,i%3?rockM:rockM2);
      rk.position.set(x,0.05+rr()*0.08,z);rk.rotation.set(rr()*3,rr()*3,rr()*3);
      this.fieldRocks.add(rk);
    }
    this.root.add(this.fieldRocks);
    this.bigRock.position.set(0.55,0.26,0.55);this.root.add(this.bigRock);
    this.pryRock.position.set(0.5,0.22,0.5);this.root.add(this.pryRock);
    // pagar batu besar (muncul beat14)
    for(let i=0;i<12;i++){const rk=rock(0.36+(i%3)*0.05,100+i,fenceM);
      rk.position.set(-3.3+i*0.6,0.24,-2.35);rk.rotation.y=i*0.7;this.fence.add(rk);
      const rk2=rock(0.30,130+i,fenceM);rk2.position.set(-3.0+i*0.6,0.62,-2.37);this.fence.add(rk2);
      const rk3=rock(0.24,160+i,fenceM);rk3.position.set(-3.25+i*0.6,0.94,-2.36);this.fence.add(rk3);}
    for(let i=0;i<5;i++)this.fence.add(cyl(0.05,0.06,1.35,woodM,-3.3+i*1.65,0.67,-2.18,8));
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
    for(let i=0;i<4;i++){const pl=plant(i%4,0.8);pl.position.set(-1.0+i*0.62,2.25,0);this.panel.add(pl);this.panelPlants.push(pl);
      const root=tubeBetween(V3(-1.0+i*0.62,2.18,0.1),V3(-1.08+i*0.62,1.66,0.12),0.018,mat(0xe8d8ae));
      this.panel.add(root);this.panelRoots.push(root);} // akar tumbuh
    for(let i=0;i<10;i++){const d=sph(0.035,waterM,-1.1+(i%5)*0.5,2.0,0.28,0.8,1.6,0.8);
      this.panelDrops.push(d);this.panel.add(d);} // air meresap turun
    this.panelMarker=box(0.22,0.07,0.08,mat(0xc0392b),1.38,2.16,0.10);this.panel.add(this.panelMarker);
    const ruler=box(0.09,1.55,0.05,new THREE.MeshLambertMaterial({map:signTex("40 cm","#f2c14e","#3a2c10")}),1.38,1.45,0.05);
    this.panel.add(ruler);
    this.root.add(this.panel);
    // peti sayur hotel
    for(let i=0;i<2;i++){const cr=new THREE.Group();cr.position.set(0.82,0.24+i*0.5,1.95);cr.rotation.y=0.15*i;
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
    // --- prop aksi v2 ---
    this.bucket.add(cyl(0.20,0.15,0.32,metalM,0,0,0,14));
    const bh=new THREE.Mesh(new THREE.TorusGeometry(0.19,0.016,8,20,Math.PI),metalM);
    bh.position.y=0.16;bh.castShadow=true;this.bucket.add(bh);this.root.add(this.bucket);
    this.pouch.add(sph(0.15,new THREE.MeshLambertMaterial({map:noiseTex("#8a6f45","#654a2a",900,1)}),0,-0.06,0,1,1.15,0.9));
    this.pouch.add(cyl(0.05,0.09,0.12,mat(0x654a2a),0,0.13,0,10));this.root.add(this.pouch);
    this.loadCrate.add(box(0.95,0.44,0.65,woodM,0,0,0));
    for(let k=0;k<4;k++)this.loadCrate.add(sph(0.15,k%2?leafM2:leafM,-0.32+k*0.22,0.28,(k%2?0.12:-0.12),1.1,0.6,1.1));
    this.root.add(this.loadCrate);
    this.pool=new THREE.Mesh(new THREE.CircleGeometry(0.62,24),waterM);
    this.pool.rotation.x=-Math.PI/2;this.pool.position.set(0.9,0.025,-0.6);this.root.add(this.pool);
    for(let i=0;i<18;i++){const b=sph(0.035,soilM,0,0,0);this.soilBits.push(b);this.root.add(b);}
    for(let i=0;i<16;i++){const b=sph(0.028,mat(0xf2c14e),0,0,0);this.feedBits.push(b);this.root.add(b);}
    for(let i=0;i<3;i++){const vg=plant(i+1,0.55);this.vegBits.push(vg);this.root.add(vg);}
    for(let i=0;i<2;i++){const sd=plant(0,0.6);this.seedlings.push(sd);this.root.add(sd);}
    this.handful=sph(0.11,soilM,0,0,0,1.15,0.75,1);this.root.add(this.handful);
    this.soilMound=sph(0.34,soilM,0,0,0,1.3,0.5,1);this.root.add(this.soilMound);
    for(let i=0;i<9;i++){const rk=rock(0.09+(i%3)*0.035,400+i,rockM2);
      rk.position.set(0.55+Math.cos(i*2.4)*0.42,0.06,0.55+Math.sin(i*2.4)*0.42);this.rubble.add(rk);}
    this.root.add(this.rubble);
    // foreground berlapis (paralaks kamera): kering dulu, hijau sesudah irigasi
    for(const [fx,fz,fs] of [[-3.0,2.1,0.2],[3.1,2.0,0.24],[-3.4,1.5,0.16],[3.5,1.4,0.18]] as const){
      const rk=rock(fs,500+fx*10);rk.position.set(fx,fs*0.4,fz);this.fgDry.add(rk);
      const tf=new THREE.Mesh(new THREE.ConeGeometry(0.13,0.5,7),mat(0xb8a05c));
      tf.position.set(fx+0.45,0.22,fz+0.15);tf.rotation.z=0.25;this.fgDry.add(tf);}
    for(const [fx,fz] of [[-3.05,2.05],[3.15,1.95]] as const){
      const pl=plant(0,1.55);pl.position.set(fx,0,fz);this.fgGreen.add(pl);
      const rk=rock(0.3,520+fx*10);rk.position.set(fx+0.7,0.12,fz+0.2);this.fgGreen.add(rk);}
    this.root.add(this.fgDry,this.fgGreen);
    // burung latar melintas
    for(let i=0;i<3;i++){const bd=new THREE.Group();
      const w1=tubeBetween(V3(0,0,0),V3(-0.34,0.13,0),0.025,mat(0x3a4a5a));w1.name="w1";
      const w2=tubeBetween(V3(0,0,0),V3(0.34,0.13,0),0.025,mat(0x3a4a5a));w2.name="w2";
      bd.add(w1,w2);this.birds.push(bd);this.root.add(bd);}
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
  private walk(p:Person,x:number,z:number,rotY:number,hA:[number,number,number],hB:[number,number,number],
    u:number,steps:number,opt:Partial<Pose>={}){
    const s=Math.sin(u*Math.PI*2*steps),fx=Math.sin(rotY),fz=Math.cos(rotY),px=Math.cos(rotY),pz=-Math.sin(rotY);
    this.pose(p,x,z,rotY,hA,hB,{hipY:0.80+Math.abs(Math.cos(u*Math.PI*2*steps))*0.028,
      footA:V3(x+px*0.16+fx*s*0.25,0.02+Math.max(0,s)*0.08,z+pz*0.16+fz*s*0.25),
      footB:V3(x-px*0.16-fx*s*0.25,0.02+Math.max(0,-s)*0.08,z-pz*0.16-fz*s*0.25),...opt});
  }
  private hideAll(){
    for(const p of[this.ayah,this.wargaA,this.wargaB,this.teman,this.mudaA,this.mudaB,this.juri])
      p.group.visible=false;
    for(const o of[this.palu,this.linggis,this.scroll,this.sack,this.basket,this.trophy,this.rig,this.splash,this.panel,this.crates,this.compost,this.carryRock,this.bucket,this.pouch,this.loadCrate,this.handful,this.soilMound])
      o.visible=false;
    for(const o of[...this.soilBits,...this.feedBits,...this.vegBits,...this.seedlings])o.visible=false;
    this.pool.visible=false;
    for(const k in this.animals)this.animals[k].visible=false;
    for(const c of this.chips)c.visible=false;
  }
  update(frame:number,cam:THREE.PerspectiveCamera){
    const {beat,u}=beatLocal(frame);
    const t=frame/30;
    // keadaan dunia bertahap
    const bedGrow=beat<15?0:beat===15?phase(u,0.2,0.9)*0.25:beat<19?0.3:beat===19?lerp(0.3,0.58,smooth(u)):beat===20?lerp(0.58,1,smooth(u)):1;
    this.beds.visible=beat>=15;
    this.plants.forEach((pl,i)=>{const g=clamp(bedGrow*1.5-(i%7)*0.07,0.05,1);
      pl.scale.setScalar(Math.max(0.05,g*1.08));
      pl.rotation.z=Math.sin(t*1.7+i*1.9)*0.05;pl.rotation.x=Math.cos(t*1.3+i)*0.035;});
    this.lontars.forEach((lo,i)=>{lo.rotation.z=Math.sin(t*0.85+i*1.7)*0.022;lo.rotation.x=Math.cos(t*0.6+i)*0.014;});
    this.tufts.forEach((tf,i)=>{tf.rotation.z=Math.sin(t*2.1+i*2.3)*0.10;});
    this.fgDry.visible=beat<19;this.fgGreen.visible=beat>=19;
    this.fgGreen.children.forEach((c,i)=>{c.rotation.z=Math.sin(t*1.8+i*2.1)*0.04;});
    this.rubble.visible=[1,8,10,11,13].includes(beat);
    this.rubble.scale.setScalar(beat===1?0.45+u*0.55:beat===10?1+u*0.5:1.45);
    this.birds.forEach((bd,i)=>{const bx=-10+((t*0.55+i*6.5)%20);
      bd.visible=false;bd.position.set(bx,5.6+i*0.55+Math.sin(t*1.4+i*2)*0.22,-13-i*1.5);
      const flap=Math.sin(t*7+i*2.4)*0.55;
      bd.children.forEach(w=>{w.rotation.z=(w.name==="w1"?1:-1)*flap;});});
    this.fence.visible=beat>=14;
    this.fieldRocks.visible=beat<20||beat===30||beat===31;
    this.drip.visible=beat>=19;
    this.bigRock.visible=[1,8,10].includes(beat);
    this.pryRock.visible=[11,13].includes(beat);
    this.clouds.children.forEach((c,i)=>{c.position.x=c.userData.bx+Math.sin(t*0.07+i*1.3)*1.5;});
    if(this.drip.visible)this.droplets.forEach((d,i)=>{
      const ph=((t*1.45+i*0.37)%1);d.position.y=0.33-ph*0.15;d.scale.y=1.2+ph*0.9;});
    this.hideAll();
    const mouth=LIP_OPEN[Math.min(frame,LIP_OPEN.length-1)]??0;
    const mouthW=LIP_W[Math.min(frame,LIP_W.length-1)]??1;
    const H={mouth,mouthW};
    const P=(a:number,b:number)=>phase(u,a,b);
    const P2=(v:number,a:number,b:number)=>phase(v,a,b);
    switch(beat){
      case 1:{ // HOOK: dua hantaman palu, batu retak bergeser, warga kaget mundur
        const v=(u*2)%1, lift=P2(v,0,0.45)*(1-P2(v,0.55,0.68));
        const hit=P2(v,0.68,0.74)*(1-P2(v,0.88,1));
        const strikes=Math.floor(u*2)+P2(v,0.68,0.74);
        this.pose(this.hero,-0.25,0.1,0.5,[-0.02,0.86+lift*0.72,0.55],[-0.38,0.78+lift*0.55,0.45],
          {lean:0.3-lift*0.22,...H,headPitch:0.16-lift*0.12});
        this.palu.visible=true;this.palu.position.set(-0.02,0.84+lift*0.72,0.55);
        this.palu.rotation.order="YXZ";this.palu.rotation.set(lerp(1.18,-0.95,lift),1.02,0);
        this.bigRock.rotation.z=strikes*0.07;this.bigRock.position.x=0.55+strikes*0.045;
        this.chips.forEach((c,i)=>{c.visible=hit>0.02;const a=i/8*Math.PI*2+strikes;
          c.position.set(0.55+Math.cos(a)*0.42*hit,0.52+hit*0.5-Math.abs(Math.sin(a))*0.18,0.55+Math.sin(a)*0.42*hit);});
        const back=P(0.35,0.6);
        this.wargaA.group.visible=true;
        this.pose(this.wargaA,-1.22-back*0.25,-0.7-back*0.25,0.9,
          [-0.68-back*0.18,1.38,-0.25-back*0.2],[-1.48-back*0.25,0.9,-0.75-back*0.25],{brow:0.85,lean:-0.08*back});
        this.wargaB.group.visible=true;
        this.pose(this.wargaB,0.98+back*0.18,-0.9-back*0.2,-0.8,
          [0.84+back*0.14,1.42,-0.35-back*0.15],[1.2+back*0.18,0.92,-0.7-back*0.2],{brow:0.8,lean:-0.08*back});
        break;}
      case 2:{ // jalan masuk memperkenalkan diri, menunjuk papan lalu hamparan karang
        const w=smooth(u),hx=lerp(-1.25,0.3,w),hz=lerp(1.05,0.1,w);
        const point=P(0.35,0.55)*(1-P(0.78,0.95));
        this.walk(this.hero,hx,hz,lerp(0.95,0.25,w),
          [hx+0.42+point*0.35,1.25+point*0.35,hz+0.35-point*0.3],[hx-0.42,0.92,hz+0.3],u,3,
          {...H,brow:0.3,headYaw:point*0.5});
        break;}
      case 3:{ // wisuda: jalan berdua, ijazah diangkat, teman bertepuk tangan
        const w=smooth(u),hx=lerp(-0.92,-0.45,w);
        const raise=P(0.3,0.6);
        this.walk(this.hero,hx,0.15,0.4,[hx+0.5,1.05+raise*0.55,0.5],[hx-0.4,0.92,0.45],u,2.5,{...H});
        this.scroll.visible=true;this.scroll.position.set(hx+0.66,1.08+raise*0.55,0.53);this.scroll.rotation.y=0.4;
        this.teman.group.visible=true;
        const tx=lerp(1.38,1.05,w),clap=Math.abs(Math.sin(u*Math.PI*6))*0.15*P(0.35,0.5);
        this.walk(this.teman,tx,-0.35,-0.5,[tx-0.28+clap,1.32,0.08],[tx+0.28-clap,1.32,0.08],u,2.5,
          {headPitch:Math.sin(u*Math.PI*6)*0.06*P(0.35,0.5)});
        break;}
      case 4:{ // teman mengejar kantor, hero berbelok ke lahan lalu berlutut menyentuh karang
        const w=smooth(u);
        this.teman.group.visible=true;
        const tx=lerp(0.7,2.7,w),tz=lerp(0.5,-2.3,w);
        const sw=Math.sin(u*Math.PI*10)*0.16;
        this.walk(this.teman,tx,tz,2.55,[tx-0.32,0.95+sw*0.4,tz-0.2],[tx+0.28,0.95-sw*0.4,tz+0.18],u,4.5,
          {headYaw:P(0.55,0.75)*0.7});
        const hx=lerp(-1.15,-0.25,P(0,0.62)),kneel=P(0.68,0.9);
        this.walk(this.hero,hx,0.5,-0.35,[hx+0.42,1.0-kneel*0.5,0.85],[hx-0.4,0.92-kneel*0.25,0.8],u,3,
          {...H,lean:0.08+kneel*0.28,hipY:0.80-kneel*0.32,headPitch:kneel*0.3});
        break;}
      case 5:{ // ayah maju menentang, hero mundur selangkah lalu tegak mengepal di dada
        const adv=P(0.05,0.5),wag=Math.sin(u*Math.PI*7)*0.09*(1-P(0.7,0.95));
        this.ayah.group.visible=true;
        const ax=lerp(-1.5,-0.95,adv);
        this.walk(this.ayah,ax,-0.3,0.78,[ax+0.66,1.36+wag,0.34],[ax-0.38,0.88,-0.15],u,2,
          {brow:-0.85,lean:0.1});
        const firm=P(0.55,0.85),hx=lerp(0.5,0.85,P(0.1,0.45));
        this.pose(this.hero,hx,0.18,-0.7,
          [hx-0.3+firm*0.12,0.82+firm*0.42,0.52],[hx+0.32,0.82+firm*0.1,0.48],
          {...H,headPitch:0.3-firm*0.34,lean:0.14-firm*0.14,brow:firm*0.4});
        break;}
      case 6:{ // gadai: ijazah berpindah ke warga, kantong uang kembali ke hero lalu disimpan
        const give=P(0.15,0.45),pay=P(0.5,0.8),store=P(0.82,1);
        this.pose(this.hero,-0.85,0.12,0.85,[-0.15+give*0.35,1.16,0.42],[-1.18,0.92,0.38],{...H});
        this.scroll.visible=true;
        this.scroll.position.set(lerp(-0.15,0.58,give),1.18+Math.sin(give*Math.PI)*0.1,0.44);
        this.scroll.rotation.y=0.25;
        this.wargaA.group.visible=true;
        this.pose(this.wargaA,1.25,-0.22,-0.85,[0.6,1.14,0.32],[1.58,0.92,0.05],{headPitch:P(0.45,0.6)*0.25*(1-P(0.75,0.9))});
        this.pouch.visible=pay>0.02;
        this.pouch.position.set(lerp(0.62,-0.55,pay),1.14+Math.sin(pay*Math.PI)*0.12-store*0.42,0.5+store*0.05);
        this.pouch.rotation.z=Math.sin(pay*Math.PI)*0.35; // menjuntai dari genggaman
        break;}
      case 7:{ // menyusuri lahan seribu meter, berhenti menunjuk batas lalu mengangkat batu kecil
        const w=P(0,0.68),hx=lerp(-1.22,0.45,w);
        const lift=P(0.74,0.95);
        this.walk(this.hero,hx,0.65,1.3,[hx+0.4,0.98-lift*0.25,0.32],[hx-0.08,0.95-lift*0.2,0.95],u,4,
          {...H,lean:lift*0.3,hipY:0.80-lift*0.18,headPitch:lift*0.25});
        this.carryRock.visible=lift>0.03;this.carryRock.scale.setScalar(0.7);
        this.carryRock.position.set(hx+0.32,0.24+lift*0.62,0.55);
        break;}
      case 8:{ // berlutut menggali tanah tipis, gundukan tumbuh, segenggam tanah diangkat
        const dig=Math.sin(u*Math.PI*6)*0.14*(1-P(0.72,0.9));
        const show=P(0.74,0.95);
        this.pose(this.hero,-0.15,0.18,0.62,[0.52,0.4+dig+show*0.75,0.66],[-0.42,0.62,0.52],
          {...H,hipY:0.48,lean:0.36-show*0.14,headPitch:0.32-show*0.22,
           footA:V3(0.22,0.02,0.46),footB:V3(-0.44,0.02,-0.16)});
        this.soilMound.visible=true;this.soilMound.position.set(0.64,0.05,0.72);
        this.soilMound.scale.set(0.4+P(0.1,0.7)*0.9,0.25+P(0.1,0.7)*0.4,0.4+P(0.1,0.7)*0.7);
        this.handful.visible=show>0.03;this.handful.position.set(0.52,0.48+show*0.78,0.68);
        break;}
      case 9:{ // warga heran menunjuk lahan, hero mengambil palu dan mengangkatnya menjawab
        const shrug=Math.sin(u*Math.PI*3)*0.08;
        this.wargaA.group.visible=true;this.wargaB.group.visible=true;
        this.pose(this.wargaA,-1.55,-0.45,0.8,[-0.9,1.48+shrug,0.02],[-2.05,1.42-shrug,-0.5],
          {brow:0.85,headYaw:Math.sin(u*Math.PI*2)*0.3});
        this.pose(this.wargaB,1.62,-0.55,-0.75,[1.12,1.45-shrug,-0.08],[2.12,1.4+shrug,-0.55],
          {brow:0.85,headYaw:-Math.sin(u*Math.PI*2)*0.3});
        const grab=P(0.45,0.8);
        this.pose(this.hero,0,0.3,0.15,[0.48,0.62+grab*0.95,0.62],[-0.5,0.85+grab*0.3,0.6],
          {...H,brow:0.45,lean:0.3-grab*0.28,hipY:0.66+grab*0.14});
        this.palu.visible=true;this.palu.position.set(0.48,0.6+grab*0.95,0.62);
        this.palu.rotation.order="YXZ";this.palu.rotation.set(0.9-grab*1.7,0.35,0);
        break;}
      case 10:{ // tiga hantaman berurutan, serpihan menumpuk, batu bergeser tiap kena
        const v=(u*3)%1,lift=P2(v,0,0.45)*(1-P2(v,0.55,0.68));
        const hit=P2(v,0.68,0.74)*(1-P2(v,0.88,1));
        const strikes=Math.floor(u*3)+P2(v,0.68,0.74);
        const step=P(0.33,0.45)*0.18+P(0.66,0.78)*0.18;
        this.pose(this.hero,-0.32+step,0.05,0.55,[-0.02+step,0.86+lift*0.72,0.54],[-0.42+step,0.78+lift*0.55,0.44],
          {lean:0.3-lift*0.22,...H,headPitch:0.16-lift*0.12});
        this.palu.visible=true;this.palu.position.set(-0.02+step,0.84+lift*0.72,0.54);
        this.palu.rotation.order="YXZ";this.palu.rotation.set(lerp(1.18,-0.95,lift),1.02,0);
        this.bigRock.rotation.z=0.14+strikes*0.06;this.bigRock.position.x=0.64+strikes*0.04;
        this.chips.forEach((c,i)=>{c.visible=hit>0.02;const a=i/8*Math.PI*2+strikes*1.3;
          c.position.set(0.62+Math.cos(a)*0.44*hit,0.54+hit*0.52,0.55+Math.sin(a)*0.44*hit);});
        break;}
      case 11:{ // linggis mencungkil: batu terangkat, terguling ke samping, hero melangkah mundur
        const pry=P(0.12,0.5),roll=P(0.52,0.82);
        const hx=-0.55-roll*0.22;
        this.pose(this.hero,hx,0.12,0.7,[-0.14-roll*0.15,1.02+pry*0.3-roll*0.18,0.5],[-0.52-roll*0.2,0.9+pry*0.22-roll*0.1,0.44],
          {lean:0.28-pry*0.17+roll*0.08,...H});
        this.linggis.visible=true;this.linggis.position.set(0.16,0.58-pry*0.08+roll*0.12,0.52);
        this.linggis.rotation.set(0.78-pry*0.45+roll*0.3,0,0.18);
        this.pryRock.position.set(0.5+roll*0.85,0.22+pry*0.22-roll*0.1,0.5+roll*0.3);
        this.pryRock.rotation.z=pry*0.3+roll*1.5;
        break;}
      case 12:{ // ILUSTRASI hidup: marker turun 40cm, air meresap, akar+tanaman tumbuh, hero menelusur
        this.panel.visible=true;this.panel.position.set(0.62,0.1,-1.05);this.panel.scale.setScalar(0.7);
        const trace=P(0.08,0.6),grow=P(0.35,0.95);
        this.panelMarker.position.y=lerp(2.16,0.78,trace);
        this.panelPlants.forEach((pl,i)=>{const g=0.45+grow*0.75;pl.scale.setScalar(g);
          pl.rotation.z=Math.sin(t*1.9+i*2)*0.06;});
        this.panelRoots.forEach((r,i)=>{r.scale.y=0.35+grow*0.85;});
        this.panelDrops.forEach((d,i)=>{const ph=((t*0.55+i*0.19)%1);
          d.position.y=2.05-ph*1.15;d.position.x=-1.1+(i%5)*0.5+Math.sin(ph*5+i)*0.05;
          d.visible=ph<0.92;});
        this.pose(this.hero,-0.88,0.4,0.68,[-0.28,1.72-trace*0.75,0.5],[-1.2,0.92,0.62],
          {...H,brow:0.3,headPitch:trace*0.22,headYaw:0.35});
        break;}
      case 13:{ // gali lebih dalam: linggis mengungkit, batu-batu baru bermunculan menumpuk
        const v=(u*3)%1,lever=P2(v,0.1,0.55)*(1-P2(v,0.75,1));
        this.pose(this.hero,-0.42,0.12,0.6,[0.1,0.68+lever*0.34,0.56],[-0.56,0.82+lever*0.2,0.46],
          {...H,hipY:0.6,lean:0.38-lever*0.16,headPitch:0.32,
           footA:V3(-0.18,0.02,-0.14),footB:V3(-0.68,0.02,0.3)});
        this.linggis.visible=true;this.linggis.position.set(0.15,0.48+lever*0.2,0.56);
        this.linggis.rotation.set(0.62-lever*0.4,0,0.15);
        this.pryRock.position.set(0.95,0.14+P(0.3,0.9)*0.3,0.72);
        this.pryRock.rotation.z=1.8+P(0.3,0.9)*0.7;
        this.soilMound.visible=true;this.soilMound.position.set(0.35,0.04,0.95);
        const mg=0.5+P(0.1,0.9)*0.8;this.soilMound.scale.set(mg,mg*0.45,mg*0.8);
        break;}
      case 14:{ // memikul batu berjalan ke pagar, meletakkannya di lapis atas, menepuknya
        const w=P(0.05,0.62),place=P(0.66,0.88);
        const hx=lerp(-1.15,0.55,w),hz=lerp(0.85,-1.25,w);
        this.walk(this.hero,hx,hz,lerp(0.5,2.75,w),
          [hx+0.48,hz<-0.6?1.02+place*0.28:1.02,hz-0.18],[hx+0.18,1.0+place*0.22,hz-0.4],u,3.5,
          {...H,lean:0.16-place*0.05,headPitch:0.12});
        this.carryRock.visible=true;this.carryRock.scale.setScalar(1);
        this.carryRock.position.set(lerp(hx+0.55,0.72,place),1.06+place*0.12,lerp(hz-0.26,-2.3,place));
        this.carryRock.rotation.y=place*0.8;
        break;}
      case 15:{ // menuang karung: aliran tanah jatuh ke bedengan, gundukan tumbuh, karung mengempis
        const pour=P(0.18,0.72),shake=Math.sin(u*Math.PI*10)*0.07*P(0.3,0.5)*(1-P(0.78,0.95));
        const setDown=P(0.8,1);
        this.pose(this.hero,-0.38,0.85,0.18,[0.16,1.28+pour*0.3-setDown*0.55,0.5],[-0.56,1.06-setDown*0.2,0.62],
          {...H,lean:0.18+setDown*0.15});
        this.sack.visible=true;
        const ss=0.74-pour*0.16;this.sack.scale.set(ss,ss*(1-pour*0.18),ss);
        this.sack.position.set(0.12,1.05+pour*0.34-setDown*0.72,0.4);
        this.sack.rotation.set(pour*2.0-setDown*1.7+shake,0,0.3);
        this.soilBits.forEach((b,i)=>{const ph=((t*1.7+i*0.23)%1);
          b.visible=pour>0.08&&setDown<0.4;
          b.position.set(0.3+Math.sin(i*7)*0.09,1.42-ph*1.05,0.18+Math.cos(i*5)*0.09);});
        this.soilMound.visible=true;this.soilMound.position.set(0.32,0.24,-0.05);
        const mg=0.25+pour*1.05;this.soilMound.scale.set(mg,mg*0.42,mg*0.8);
        break;}
      case 16:{ // mengaduk kompos melingkar, gundukan berpindah sisi, hero mengelilingi
        this.compost.visible=true;
        const ang=lerp(-1.15,-0.35,P(0.05,0.9));
        const hx=-1.25+Math.sin(ang)*0.78,hz=1.95+Math.cos(ang)*0.72;
        const stir=Math.sin(u*Math.PI*6)*0.16;
        this.walk(this.hero,hx,hz,ang+2.6,[hx+0.35,0.82+stir,hz-0.42],[hx-0.3,0.98-stir*0.6,hz-0.3],u,2,
          {...H,lean:0.3,headPitch:0.24});
        this.linggis.visible=true;this.linggis.position.set(hx+0.12,0.52+stir,hz-0.42);
        this.linggis.rotation.set(0.72+stir*0.8,0,0.3+Math.cos(u*Math.PI*6)*0.18);
        this.compost.scale.setScalar(0.78);this.compost.rotation.y=P(0.1,0.9)*0.9;
        this.compost.position.x=-1.25+P(0.1,0.9)*0.22;
        this.soilBits.forEach((b,i)=>{const ph=((t*1.3+i*0.31)%1);
          b.visible=i<9;b.position.set(-1.1+Math.sin(i*6+ph*3)*0.4,0.45+Math.sin(ph*Math.PI)*0.4,1.8+Math.cos(i*4)*0.3);});
        break;}
      case 17:{ // musim kering: mengangkat ember kosong, menuang tak ada air, menyeka keringat, menatap langit
        const lift=P(0.12,0.42),tilt=P(0.45,0.68),wipe=P(0.72,0.95);
        this.pose(this.hero,0,0.35,0.22,
          [0.52,0.75+lift*0.45+wipe*0.55,0.6],[-0.5,0.88+wipe*0.2,0.55],
          {...H,headPitch:0.18-wipe*0.42,brow:-0.3+wipe*0.2,lean:0.1-wipe*0.08});
        this.bucket.visible=true;
        this.bucket.position.set(0.58,0.55+lift*0.5+wipe*0.15,0.66);
        this.bucket.rotation.z=tilt*1.9*(1-wipe);
        this.sack.visible=true;this.sack.scale.setScalar(0.8);
        this.sack.position.set(-0.9,0.3,0.85);this.sack.rotation.set(0,0,0.18);
        break;}
      case 18:{ // bor berputar, air menyembur, hero mundur terkejut lalu berlutut menyentuh genangan
        this.rig.visible=true;this.splash.visible=true;
        this.drill.rotation.y=t*11;this.rig.position.x=0.9+Math.sin(t*31)*0.006;
        const burst=P(0.32,0.55),touch=P(0.72,0.95);
        this.splash.children.forEach((d,i)=>{const a=i/14*Math.PI*2;
          const ph=((t*1.9+i*0.23)%1);
          d.position.set(Math.cos(a)*0.5*ph*burst,0.08+burst*(1.3*ph-1.0*ph*ph),Math.sin(a)*0.5*ph*burst);
          d.visible=burst>0.05;});
        this.pool.visible=burst>0.05;
        this.pool.scale.setScalar(0.3+burst*1.15);
        const hx=lerp(-0.55,-1.0,P(0.35,0.55))+touch*0.45;
        this.pose(this.hero,hx,0.5,0.95,
          [hx+0.72,1.18+burst*0.5-touch*0.75,0.12],[hx-0.34,0.92+burst*0.42-touch*0.3,0.78],
          {...H,brow:0.55,hipY:0.8-touch*0.3,lean:touch*0.3,headPitch:touch*0.3});
        break;}
      case 19:{ // menyusuri bedengan memeriksa tetesan, tangan menyentuh daun tiap langkah
        const w=smooth(u),hx=lerp(-1.05,0.75,w);
        const check=Math.sin(u*Math.PI*5)*0.14;
        this.walk(this.hero,hx,0.48,1.15,[hx+0.42,0.78+check,0.95],[hx-0.3,0.92,0.85],u,3.5,
          {...H,lean:0.26,headPitch:0.3,hipY:0.74});
        this.pool.visible=true;this.pool.position.set(1.55,0.025,1.5);this.pool.scale.setScalar(0.75);
        break;}
      case 20:{ // berjalan di antara bedengan yang menghijau, menyentuh tanaman yang tumbuh
        const w=smooth(u),hx=lerp(-1.5,1.35,w);
        const touch=Math.sin(u*Math.PI*4)*0.16;
        this.walk(this.hero,hx,0.55,1.45,[hx+0.4,0.95+touch,0.12],[hx-0.05,1.0-touch,0.92],u,4,
          {...H,lean:0.12,headPitch:0.14});
        break;}
      case 21:{ // mengangkat keranjang dua puluh sayur, berjalan mendekat, menunjukkan isinya
        const w=smooth(u),hz=lerp(1.05,0.35,w),lift=P(0.15,0.45);
        this.walk(this.hero,0,hz,0.18,[0.44,0.82+lift*0.34,hz+0.42],[-0.44,0.82+lift*0.34,hz+0.42],u,2.5,
          {...H,brow:0.35,headPitch:-lift*0.08});
        this.basket.visible=true;this.basket.position.set(0,0.74+lift*0.36,hz+0.5);
        this.basket.rotation.y=Math.sin(u*Math.PI*2)*0.3*lift;
        break;}
      case 22:{ // memetik tiga sayur berurutan, tiap petikan meluncur masuk keranjang
        this.basket.visible=true;this.basket.position.set(-0.68,0.2,1.15);
        const cyc3=Math.min(2.99,u*3),idx=Math.floor(cyc3),v=cyc3-idx;
        const reach=P2(v,0.05,0.4),carry=P2(v,0.45,0.85);
        const tx=[0.55,0.85,0.35][idx],tz=[0.3,0.62,0.18][idx];
        const hx=-0.15+idx*0.14;
        this.pose(this.hero,hx,0.55,0.5,
          [lerp(hx+0.3,tx,reach)*(1-carry)+(-0.68)*carry,0.95+reach*0.22+Math.sin(carry*Math.PI)*0.35,
           lerp(0.95,tz,reach)*(1-carry)+1.15*carry],
          [hx-0.42,0.92,1.05],{...H,lean:0.22,headPitch:0.2});
        this.vegBits.forEach((vg,i)=>{
          if(i<idx){vg.visible=true;vg.position.set(-0.82+i*0.16,0.42,1.12);vg.scale.setScalar(0.8);}
          else if(i===idx){vg.visible=reach>0.55;
            vg.position.set(lerp(tx,-0.68,carry),0.98+Math.sin(carry*Math.PI)*0.4-carry*0.5,lerp(tz,1.15,carry));}
          else vg.visible=false;});
        break;}
      case 23:{ // ternak foreground hidup: ayam mematuk mengikuti pakan, itik ke genangan,
                    // kambing merumput berjalan, sapi melangkah menunduk
        const w=smooth(u);
        this.pool.visible=true;this.pool.position.set(-1.7,0.025,1.9);this.pool.scale.setScalar(0.9);
        const ayam=this.animals.ayam,itik=this.animals.itik,kambing=this.animals.kambing,sapi=this.animals.sapi;
        ayam.visible=itik.visible=kambing.visible=sapi.visible=true;
        ayam.scale.setScalar(1.2);itik.scale.setScalar(1.2);
        kambing.scale.setScalar(1.15);sapi.scale.setScalar(1.15);
        ayam.position.set(lerp(-1.62,-0.55,w),0,lerp(1.6,1.95,w));ayam.rotation.y=1.25;
        (ayam.userData.head as THREE.Group).rotation.x=Math.max(0,Math.sin(t*3.4))*0.65;
        itik.position.set(lerp(-0.5,-1.45,w),0,lerp(2.1,1.95,w));itik.rotation.y=-1.2+Math.sin(t*5)*0.14;
        (itik.userData.head as THREE.Group).rotation.x=Math.max(0,Math.sin(t*2.6+2))*0.5;
        kambing.position.set(lerp(0.95,1.35,w),0,lerp(1.65,1.35,w));kambing.rotation.y=-0.95;
        (kambing.userData.head as THREE.Group).rotation.x=0.42+Math.sin(t*0.9)*0.24;
        sapi.position.set(lerp(2.1,1.82,w),0,lerp(0.3,0.75,w));sapi.rotation.y=-1.15;
        (sapi.userData.head as THREE.Group).rotation.x=0.3+Math.sin(t*0.7+1)*0.2;
        const scatter=Math.sin(u*Math.PI*4)*0.2;
        this.pose(this.hero,0.05,0.55,0.3,[0.55+scatter,1.05,1.05],[-0.38,0.95,0.95],{...H,lean:0.14});
        this.bucket.visible=true;this.bucket.position.set(-0.42,0.78,1.02);
        this.feedBits.forEach((b,i)=>{const ph=((t*1.15+i*0.29)%1);
          b.visible=true;
          b.position.set(lerp(0.55,-1.15,ph)+Math.sin(i*8)*0.3*ph,1.05+Math.sin(ph*Math.PI)*0.45-ph*0.95,
            lerp(1.05,1.8,ph)+Math.cos(i*6)*0.25*ph);});
        break;}
      case 24:{ // membawa keranjang kotoran ke kompos, menuangnya, gundukan bertambah
        this.compost.visible=true;
        const w=P(0.05,0.5),pour=P(0.55,0.85);
        const hx=lerp(0.85,-0.35,w),hz=lerp(0.9,1.15,w);
        this.walk(this.hero,hx,hz,lerp(-0.4,0.65,w),
          [hx+0.4,1.0+pour*0.3,hz+0.35],[hx-0.4,0.96+pour*0.24,hz+0.35],u,3,{...H,lean:0.14+pour*0.12});
        this.basket.visible=true;this.basket.position.set(hx,0.92+pour*0.32,hz+0.44);
        this.basket.rotation.x=pour*1.7;
        this.soilBits.forEach((b,i)=>{const ph=((t*1.8+i*0.27)%1);
          b.visible=pour>0.1;b.position.set(hx+0.15+Math.sin(i*7)*0.12,1.35-ph*0.85,hz+0.55+Math.cos(i*5)*0.12);});
        this.compost.scale.setScalar(0.72+pour*0.22);
        break;}
      case 25:{ // mengangkat peti sayur ke tumpukan, warga menyambut mengarahkan
        this.crates.visible=true;this.wargaB.group.visible=true;
        const lift=P(0.18,0.62),w=P(0.3,0.72);
        const hx=lerp(-0.55,0.25,w),hz=lerp(1.25,1.45,w);
        this.walk(this.hero,hx,hz,lerp(0.5,0.95,w),
          [hx+0.48,0.72+lift*0.85,hz+0.3],[hx-0.05,0.68+lift*0.8,hz+0.62],u,2.5,
          {...H,lean:0.22-lift*0.1,hipY:0.68+lift*0.12});
        this.loadCrate.visible=true;
        this.loadCrate.position.set(lerp(hx+0.22,0.82,w),0.5+lift*0.78,lerp(hz+0.46,1.95,w));
        this.loadCrate.rotation.y=w*0.15;
        const guide=P(0.4,0.7);
        this.pose(this.wargaB,1.68,1.15,-0.85,[1.32,0.95+guide*0.45,1.55],[1.98,0.92,1.4],
          {headPitch:guide*0.15});
        break;}
      case 26:{ // lahan meluas: hero menyusuri bedengan tangan terbuka, warga masuk dari dua sisi
        const w=smooth(u),hx=lerp(-1.05,1.15,w);
        const open=P(0.25,0.6);
        this.walk(this.hero,hx,1.0,1.35,
          [hx+0.35,1.0+open*0.5,0.55],[hx-0.1,1.0+open*0.5,1.5],u,3.5,{...H,brow:0.35,headPitch:-open*0.1});
        this.mudaA.group.visible=true;this.wargaB.group.visible=true;
        const ax=lerp(-3.0,-2.15,w);
        this.walk(this.mudaA,ax,0.2,1.1,[ax+0.4,0.95,0.0],[ax-0.05,0.95,0.45],u,3,{});
        const bx=lerp(3.1,2.3,w);
        this.walk(this.wargaB,bx,0.3,-1.15,[bx-0.4,0.95,0.1],[bx+0.05,0.95,0.55],u,3,{});
        break;}
      case 27:{ // mengajar: menunjuk tanaman, murid mencatat, satu mengangkat tangan, hero menunjuknya
        this.mudaA.group.visible=true;this.mudaB.group.visible=true;this.wargaB.group.visible=true;
        const point=P(0.08,0.35),ask=P(0.55,0.8);
        this.pose(this.hero,-1.0,0.25,0.85,
          [-0.25,1.25+point*0.3-ask*0.1,0.5],[-1.38,0.95,0.55],
          {...H,headYaw:0.3-ask*0.35});
        const note=Math.sin(u*Math.PI*5)*0.05;
        this.pose(this.mudaA,0.8,-0.45,-0.55,[0.48,0.95+note,-0.12],[1.08,0.92,-0.18],
          {headPitch:0.32*(1-ask)-ask*0.05});
        this.pose(this.mudaB,1.62,0.4,-0.72,[1.32,0.9-ask*0.75,0.6],[1.92,0.9,0.52],
          {headPitch:0.3*(1-ask),brow:ask*0.5});
        this.pose(this.wargaB,0.5,0.85,-0.6,[0.26,0.92+note,1.08],[0.78,0.9,1.1],{headPitch:0.28});
        break;}
      case 28:{ // praktik: dua murid menggali lalu menanam bibit yang tumbuh, hero membimbing berlutut
        this.mudaA.group.visible=true;this.mudaB.group.visible=true;
        const digA=Math.sin(u*Math.PI*6)*0.13*(1-P(0.55,0.75));
        const digB=Math.sin(u*Math.PI*6+1.7)*0.13*(1-P(0.6,0.8));
        const plantA=P(0.58,0.85),plantB=P(0.64,0.9);
        this.pose(this.mudaA,-1.2,0.85,0.4,[-0.72,0.5+digA+plantA*0.12,0.4],[-1.5,0.68,0.95],
          {hipY:0.5,lean:0.36,headPitch:0.32,footA:V3(-0.92,0.02,0.5),footB:V3(-1.52,0.02,1.02)});
        this.pose(this.mudaB,0.85,0.9,-0.35,[0.45,0.5+digB+plantB*0.12,0.48],[1.15,0.68,1.0],
          {hipY:0.5,lean:0.36,headPitch:0.32,footA:V3(1.12,0.02,0.56),footB:V3(0.6,0.02,1.08)});
        this.seedlings.forEach((sd,i)=>{const g=i===0?plantA:plantB;
          sd.visible=g>0.03;sd.position.set(i===0?-0.68:0.42,0.24,i===0?0.36:0.44);
          sd.scale.setScalar(0.3+g*0.95);sd.rotation.z=Math.sin(t*2+i*3)*0.05;});
        const guide=P(0.2,0.55);
        this.pose(this.hero,lerp(-0.1,0.35,guide),-0.35,0.25,
          [lerp(0.35,0.72,guide),1.2-guide*0.55,0.05],[-0.45,0.95,-0.1],
          {...H,hipY:0.8-guide*0.22,lean:guide*0.3,headPitch:guide*0.3});
        break;}
      case 29:{ // trofi diangkat makin tinggi sambil maju, warga bertepuk tangan mendekat
        const raise=P(0.12,0.55),w=smooth(u),hz=lerp(0.75,0.2,w);
        this.walk(this.hero,0,hz,0.14,[0.17,1.18+raise*0.6,hz+0.42],[-0.17,1.18+raise*0.6,hz+0.42],u,2,
          {...H,brow:0.5,headPitch:-raise*0.14});
        this.trophy.visible=true;this.trophy.scale.setScalar(0.85);
        this.trophy.position.set(0.1,1.2+raise*0.6,hz+0.46);this.trophy.rotation.y=Math.sin(u*Math.PI*2)*0.35*raise;
        this.wargaA.group.visible=true;this.wargaB.group.visible=true;
        const clap=Math.abs(Math.sin(u*Math.PI*7))*0.16;
        const ax=lerp(-2.1,-1.55,w),bx=lerp(2.1,1.55,w);
        this.walk(this.wargaA,ax,-0.3,0.8,[ax+0.3+clap,1.32,0.12],[ax+0.62-clap,1.32,0.12],u,2.5,{brow:0.4});
        this.walk(this.wargaB,bx,-0.3,-0.8,[bx-0.62+clap,1.3,0.12],[bx-0.3-clap,1.3,0.12],u,2.5,{brow:0.4});
        break;}
      case 30:{ // juri masuk, berlutut menyentuh batu bertanah berbibit, berdiri menunjuk lahan
        this.juri.group.visible=true;
        const w=P(0.05,0.42),kneel=P(0.48,0.68)*(1-P(0.82,0.97));
        const jx=lerp(2.3,1.15,w);
        this.walk(this.juri,jx,-0.15,-0.85,[jx-0.55,1.0-kneel*0.42,0.3],[jx+0.3,0.92-kneel*0.2,0.12],u,2.5,
          {brow:0.4,hipY:0.8-kneel*0.3,lean:kneel*0.32,headPitch:kneel*0.3});
        this.carryRock.visible=true;this.carryRock.scale.setScalar(1.45);
        this.carryRock.position.set(0.35,0.3,0.62);
        this.seedlings[0].visible=true;this.seedlings[0].position.set(0.35,0.62,0.62);
        this.seedlings[0].scale.setScalar(1.15);this.seedlings[0].rotation.z=Math.sin(t*2)*0.05;
        const present=P(0.5,0.8);
        this.pose(this.hero,-0.8,0.25,0.7,[-0.18,0.95+present*0.35,0.62],[-1.1,0.92,0.55],{...H});
        break;}
      case 31:{ // warga yang dulu menertawakan masuk, bersalaman, menerima keranjang sayur
        this.wargaA.group.visible=true;this.wargaB.group.visible=true;this.mudaA.group.visible=true;
        const w=smooth(u),shake=P(0.5,0.72),give=P(0.72,0.95);
        const ax=lerp(-2.6,-1.35,w);
        this.walk(this.wargaA,ax,0.55,0.85,[ax+0.55,0.95+shake*0.18,0.9],[ax-0.3,0.9,0.85],u,3,{brow:0.25});
        this.pose(this.hero,-0.45,0.8,0.3,
          [-0.95,0.98+shake*0.16-give*0.05,1.12],[0.02,0.95,1.15],{...H});
        this.basket.visible=true;
        this.basket.position.set(lerp(-0.45,0.98,give),0.9+Math.sin(give*Math.PI)*0.18,1.22);
        const bx=lerp(2.45,1.45,w);
        this.walk(this.wargaB,bx,0.6,-0.8,[bx-0.5,0.95+give*0.1,0.95],[bx+0.32,0.9,0.9],u,3,{brow:0.25});
        const mx=lerp(1.75,0.98,w);
        this.walk(this.mudaA,mx,1.25,-0.45,[mx-0.4,0.95,1.55],[mx+0.35,0.95,1.52],u,2.5,{});
        break;}
      case 32:{ // tekad: melangkah mendekat, kepalan naik lalu terbuka menunjuk tanaman
        const w=smooth(u),hz=lerp(0.95,0.15,w),fist=P(0.2,0.5),open=P(0.65,0.9);
        this.walk(this.hero,0,hz,0.1,
          [0.48,1.1+fist*0.6-open*0.25,hz+0.42],[-0.46,0.92,hz+0.38],u,2.5,
          {...H,brow:0.5,headPitch:-fist*0.1+open*0.12});
        this.seedlings[0].visible=open>0.05;
        this.seedlings[0].position.set(0.85,0.24,0.75);this.seedlings[0].scale.setScalar(0.4+open*0.8);
        break;}
      default:{ // 33 panen bersama berjalan mendekat: hero keranjang, warga peti, murid sayur
        this.wargaB.group.visible=true;this.mudaA.group.visible=true;this.mudaB.group.visible=true;
        const w=smooth(u),hz=lerp(0.15,1.0,w);
        this.walk(this.hero,-0.55,hz,0.3,[-0.12,1.02,hz+0.42],[-0.98,0.98,hz+0.4],u,3,{...H,brow:0.35});
        this.basket.visible=true;this.basket.position.set(-0.55,0.9,hz+0.5);
        const bx=lerp(0.75,0.85,w);
        this.walk(this.wargaB,bx,hz-0.1,-0.2,[bx-0.42,0.98,hz+0.3],[bx+0.4,0.98,hz+0.3],u,3,{});
        this.loadCrate.visible=true;this.loadCrate.scale.setScalar(0.85);
        this.loadCrate.position.set(bx,0.88,hz+0.42);
        const ax=lerp(1.8,1.62,w);
        this.walk(this.mudaA,ax,hz-0.55,-0.5,[ax-0.35,1.32,hz-0.2],[ax+0.35,0.92,hz-0.25],u,3,{});
        const cx=lerp(-1.85,-1.62,w);
        this.walk(this.mudaB,cx,hz-0.5,0.6,[cx+0.38,0.94,hz-0.12],[cx-0.32,1.3,hz-0.18],u,3,{});
        break;}
    }
    if(beat!==30&&beat!==7)this.carryRock.scale.setScalar(1);
    if(beat!==25)this.loadCrate.scale.setScalar(beat===33?0.85:1);
    if(beat!==24&&beat!==16)this.compost.scale.setScalar(1);
    if(beat!==22&&beat!==24)this.basket.rotation.set(0,beat===21?this.basket.rotation.y:0,0);
    // kamera v2: dolly push/pull BESAR + arc/track lateral + crane/tilt.
    // Easing berlantai kecepatan (0.22u) -> tidak pernah berhenti di ujung beat.
    // Jarak diperkecil (aktor 45-60%) tapi rasio travel diperbesar -> paralaks nyata.
    const [c0,c1]=CAMS[beat-1];
    const e=0.22*u+0.78*smooth(u);
    const t0=V3(...c0.t),t1=V3(...c1.t);
    const d0=V3(...c0.p).distanceTo(t0),d1=V3(...c1.p).distanceTo(t1);
    const zoomIn=d1<d0;
    const wide=Math.max(d0,d1)>7.4, cu=Math.min(d0,d1)<4.0;
    const sd=Math.max(3.3,Math.min(8.4,d0*(zoomIn?1.16:0.90)*(wide?0.94:1)));
    const ed=Math.max(3.15,Math.min(8.8,d1*(zoomIn?(cu?0.94:0.87):1.13)*(wide?0.96:1)));
    const dir0=V3(...c0.p).sub(t0).normalize(),dir1=V3(...c1.p).sub(t1).normalize();
    const pos0=t0.clone().add(dir0.multiplyScalar(sd));
    const pos1=t1.clone().add(dir1.multiplyScalar(ed));
    const pos=pos0.lerp(pos1,e);
    const viewDir=t0.clone().lerp(t1,e).sub(pos).normalize();
    const perp=V3(-viewDir.z,0,viewDir.x).normalize();
    const arcSign=beat%2===1?1:-1;
    const arcAmp=0.40+(beat%3)*0.13;
    // track lateral menyapu + lengkung arc di tengah beat
    pos.add(perp.multiplyScalar(arcSign*(lerp(-arcAmp*0.38,arcAmp*0.38,e)+Math.sin(u*Math.PI)*arcAmp*0.5)));
    pos.y+=Math.sin(u*Math.PI)*(beat%3===0?0.38:beat%3===1?-0.16:0.22);
    pos.y=Math.max(0.72,pos.y);
    const tgt=t0.lerp(t1,e);
    tgt.x+=Math.sin(u*Math.PI)*arcSign*0.16;
    tgt.y+=Math.sin(u*Math.PI)*(beat%3===0?-0.08:0.06);
    cam.fov=46;
    cam.position.copy(pos);
    cam.lookAt(tgt);
  }
}
