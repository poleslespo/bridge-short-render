import * as THREE from "three";
import {V3,mat,box,cyl,sph,tubeBetween,signTex,noiseTex,bumpTex,woodTex,canvasTex,envCube,rnd,blobShadow} from "./lib";

// RENDER realistis: bump tanah/kayu, roughness beda (PBR lampu/krom/kaca),
// soft shadow PCF, ACES (di Ep50.tsx), fog, envMap, translucency daun
// (emissive tipis), AO kontak blob, displacement batu.
export const woodM=(c=0x7a4e2a)=>new THREE.MeshLambertMaterial({map:woodTex("#8a5a33"),color:c,bumpMap:bumpTex(2600,3),bumpScale:0.6});
export const rootM=(c=0x8a6844)=>new THREE.MeshLambertMaterial({map:woodTex("#96714a"),color:c,bumpMap:bumpTex(3400,2),bumpScale:0.9});
export const polishedM=()=>new THREE.MeshLambertMaterial({map:woodTex("#a9743f"),color:0xd09a5e,bumpMap:bumpTex(1400,2),bumpScale:0.25,emissive:0x2a1808,emissiveIntensity:0.35});

// Akar bercabang: tabung melengkung TubeGeometry + cabang-cabang kecil
export function rootPiece(scale=1,seed=3,polished=false){
  const g=new THREE.Group();const r=rnd(seed*17+5);const m=polished?polishedM():rootM();
  const pts=[V3(-0.55,0,0),V3(-0.30,0.10+r()*0.08,0.06),V3(0,0.02,-0.05),V3(0.30,0.12,0.05),V3(0.58,0.02,0)];
  const curve=new THREE.CatmullRomCurve3(pts);
  const main=new THREE.Mesh(new THREE.TubeGeometry(curve,20,0.085,9),m);
  main.castShadow=true;main.receiveShadow=true;g.add(main);
  for(let i=0;i<5;i++){
    const t=0.12+i*0.19;const p=curve.getPoint(t);
    const dir=V3((r()-0.5)*0.7,(i%2?1:-0.35)*(0.22+r()*0.2),(r()-0.5)*0.55);
    const c2=new THREE.CatmullRomCurve3([p,p.clone().add(dir.clone().multiplyScalar(0.55)).add(V3(0,0.05,0)),p.clone().add(dir)]);
    const br=new THREE.Mesh(new THREE.TubeGeometry(c2,10,0.042-i*0.004,7),m);
    br.castShadow=true;g.add(br);
  }
  g.scale.setScalar(scale);return g;
}
export function rootPile(n=7,seed=9){
  const g=new THREE.Group();const r=rnd(seed);
  for(let i=0;i<n;i++){
    const p=rootPiece(0.95+r()*0.5,seed+i);
    const layer=Math.floor(i/3);
    p.position.set((r()-0.5)*0.9,0.10+layer*0.30,(r()-0.5)*0.7);
    p.rotation.y=r()*Math.PI;p.rotation.z=(r()-0.5)*0.25;g.add(p);
  }
  const b=blobShadow(1.05,0.30);g.add(b);return g;
}
// Patung wajah dari akar: bonggol tegak + wajah + rambut akar melengkung
export function faceStatue(h=1.5,polished=true){
  const g=new THREE.Group();const m=polished?polishedM():rootM();
  const trunk=cyl(0.20,0.30,h*0.72,m,0,h*0.36,0,12);g.add(trunk);
  const face=sph(0.30,m,0,h*0.80,0.05,0.92,1.08,0.9);g.add(face);
  const eyeM=mat(0x2c1c10,0.5);
  g.add(sph(0.045,eyeM,0.11,h*0.84,0.30),sph(0.045,eyeM,-0.11,h*0.84,0.30));
  g.add(sph(0.05,m,0,h*0.76,0.33,0.7,1.2,0.7)); // hidung
  const mouth=new THREE.Mesh(new THREE.TorusGeometry(0.09,0.02,8,18,Math.PI),eyeM);
  mouth.position.set(0,h*0.68,0.30);mouth.rotation.z=Math.PI;g.add(mouth);
  for(let i=0;i<6;i++){ // rambut akar
    const a=-0.9+i*0.36;
    const c=new THREE.CatmullRomCurve3([V3(Math.sin(a)*0.24,h*0.98,0),V3(Math.sin(a)*0.42,h*1.10,-0.06),V3(Math.sin(a)*0.5,h*0.86,-0.12)]);
    const t=new THREE.Mesh(new THREE.TubeGeometry(c,10,0.035,7),m);t.castShadow=true;g.add(t);
  }
  for(const s of[1,-1]){ // kaki akar menyebar
    const c=new THREE.CatmullRomCurve3([V3(s*0.1,0.18,0),V3(s*0.42,0.05,0.15),V3(s*0.62,0.02,0.3)]);
    const t=new THREE.Mesh(new THREE.TubeGeometry(c,10,0.05,7),m);t.castShadow=true;g.add(t);
  }
  const b=blobShadow(0.55,0.3);g.add(b);return g;
}
export function animalStatue(){
  const g=new THREE.Group();const m=polishedM();
  const body=sph(0.42,m,0,0.62,0,1.25,0.82,0.78);g.add(body);
  const head=sph(0.27,m,0.52,0.88,0,1,0.95,0.85);g.add(head);
  g.add(sph(0.13,m,0.78,0.78,0,1.1,0.75,0.8)); // moncong
  const eyeM=mat(0x2c1c10,0.5);
  g.add(sph(0.04,eyeM,0.66,0.98,0.19),sph(0.04,eyeM,0.66,0.98,-0.19));
  for(const s of[1,-1]){ // telinga + tanduk akar
    g.add(sph(0.10,m,0.42,1.12,s*0.18,0.6,1.15,0.35));
    const c=new THREE.CatmullRomCurve3([V3(0.48,1.08,s*0.1),V3(0.36,1.34,s*0.2),V3(0.18,1.42,s*0.24)]);
    const t=new THREE.Mesh(new THREE.TubeGeometry(c,10,0.032,7),m);t.castShadow=true;g.add(t);
  }
  for(const [x,z] of[[0.34,0.2],[0.34,-0.2],[-0.34,0.2],[-0.34,-0.2]] as const)
    g.add(cyl(0.055,0.07,0.52,m,x,0.26,z,9));
  const tail=new THREE.CatmullRomCurve3([V3(-0.52,0.78,0),V3(-0.72,0.55,0.05),V3(-0.68,0.28,0.1)]);
  const tm=new THREE.Mesh(new THREE.TubeGeometry(tail,10,0.035,7),m);tm.castShadow=true;g.add(tm);
  const b=blobShadow(0.75,0.3);g.add(b);return g;
}
export function rootTable(){
  const g=new THREE.Group();const m=polishedM();
  const top=cyl(0.52,0.52,0.07,m,0,0.78,0,22);g.add(top);
  const leg=rootPiece(1.15,21,true);leg.rotation.z=Math.PI/2.25;leg.position.y=0.38;g.add(leg);
  const leg2=rootPiece(1.0,22,true);leg2.rotation.z=-Math.PI/2.4;leg2.rotation.y=1.2;leg2.position.y=0.36;g.add(leg2);
  const b=blobShadow(0.6,0.3);g.add(b);return g;
}
export function rootChair(){
  const g=new THREE.Group();const m=polishedM();
  g.add(box(0.56,0.07,0.52,m,0,0.48,0));
  const back=rootPiece(1.05,31,true);back.position.set(0,0.92,-0.26);back.rotation.z=0.25;g.add(back);
  for(const [x,z] of[[0.23,0.2],[0.23,-0.2],[-0.23,0.2],[-0.23,-0.2]] as const)
    g.add(cyl(0.04,0.055,0.48,m,x,0.24,z,9));
  const b=blobShadow(0.45,0.3);g.add(b);return g;
}
export function rootLamp(){
  const g=new THREE.Group();const m=polishedM();
  const stem=rootPiece(0.95,41,true);stem.rotation.z=Math.PI/2.1;stem.position.y=0.42;g.add(stem);
  const shade=new THREE.Mesh(new THREE.CylinderGeometry(0.20,0.30,0.34,18,1,true),
    new THREE.MeshStandardMaterial({color:0xf7d9a0,roughness:0.7,side:THREE.DoubleSide,
      emissive:0xffb84d,emissiveIntensity:0.0,transparent:true,opacity:0.96}));
  shade.position.y=0.98;shade.castShadow=true;shade.name="shade";g.add(shade);
  const bulb=sph(0.075,new THREE.MeshStandardMaterial({color:0xfff3cf,emissive:0xffc46b,emissiveIntensity:0,roughness:0.3}),0,0.92,0);
  bulb.name="bulb";g.add(bulb);
  const light=new THREE.PointLight(0xffc46b,0,4.5,1.6);light.position.y=0.95;light.name="lampLight";g.add(light);
  g.add(cyl(0.24,0.30,0.06,m,0,0.03,0,16));
  const b=blobShadow(0.42,0.3);g.add(b);return g;
}
export function setLamp(g:THREE.Group,on:number){
  g.traverse(o=>{const mm=(o as THREE.Mesh).material as THREE.MeshStandardMaterial;
    if(o.name==="shade"&&mm)mm.emissiveIntensity=on*0.85;
    if(o.name==="bulb"&&mm)mm.emissiveIntensity=on*2.2;
    if(o.name==="lampLight")(o as THREE.PointLight).intensity=on*6;});
}
export function workbench(){
  const g=new THREE.Group();const m=woodM(0x9a7648);
  g.add(box(1.7,0.09,0.75,m,0,0.82,0));
  for(const [x,z] of[[0.76,0.3],[0.76,-0.3],[-0.76,0.3],[-0.76,-0.3]] as const)
    g.add(box(0.09,0.82,0.09,m,x,0.41,z));
  g.add(box(1.55,0.06,0.6,m,0,0.18,0));
  const b=blobShadow(1.0,0.28);g.add(b);return g;
}
export function crate(label:string){
  const g=new THREE.Group();const m=woodM(0xb08a58);
  g.add(box(0.78,0.58,0.58,m,0,0.29,0));
  for(const y of[0.08,0.5])g.add(box(0.82,0.09,0.62,woodM(0x8a6844),0,y,0));
  const lab=new THREE.MeshStandardMaterial({map:signTex(label,"#6d4c2f"),roughness:0.85});
  g.add(box(0.62,0.20,0.02,lab,0,0.30,0.305));
  const rp=rootPiece(0.62,55,true);rp.position.y=0.62;rp.rotation.y=0.5;g.add(rp);
  return g;
}
export function pickup(){
  const g=new THREE.Group();
  const paint=new THREE.MeshStandardMaterial({color:0x2e6f8e,roughness:0.32,metalness:0.25,envMap:envCube(),envMapIntensity:0.8});
  const glass=new THREE.MeshStandardMaterial({color:0xbfe0f2,roughness:0.08,metalness:0.4,envMap:envCube(),envMapIntensity:1.2});
  g.add(box(1.15,0.55,2.5,paint,0,0.62,-0.35));            // bak+body
  g.add(box(1.10,0.62,0.95,paint,0,1.12,0.95));             // kabin
  g.add(box(1.0,0.42,0.06,glass,0,1.20,1.44));
  g.add(box(0.06,0.40,0.8,glass,0.56,1.20,0.95));g.add(box(0.06,0.40,0.8,glass,-0.56,1.20,0.95));
  g.add(box(1.16,0.18,0.3,paint,0,0.55,1.55));
  const tyre=mat(0x222222,0.95),hub=new THREE.MeshStandardMaterial({color:0xd8dee2,roughness:0.25,metalness:0.85});
  for(const [x,z] of[[0.58,1.05],[-0.58,1.05],[0.58,-1.05],[-0.58,-1.05]] as const){
    const w=cyl(0.34,0.34,0.16,tyre,x,0.34,z,20);w.rotation.z=Math.PI/2;g.add(w);
    const hb=cyl(0.15,0.15,0.18,hub,x,0.34,z,14);hb.rotation.z=Math.PI/2;g.add(hb);
  }
  const b=blobShadow(1.5,0.3);b.scale.set(0.8,1.7,1);g.add(b);return g;
}
function tree(x:number,z:number,s=1,seed=1){
  const g=new THREE.Group();const r=rnd(seed*31);
  const trunk=cyl(0.13*s,0.20*s,1.9*s,rootM(0x6d4c2f),0,0.95*s,0,10);g.add(trunk);
  const greens=[0x3e7d3a,0x4c9040,0x35703a,0x5da24c];
  for(let i=0;i<6;i++){
    const lm=new THREE.MeshLambertMaterial({color:greens[i%4],emissive:0x1d3d16,emissiveIntensity:0.35});
    const blob=sph((0.62+r()*0.35)*s,lm,(r()-0.5)*1.1*s,(2.05+r()*0.75)*s,(r()-0.5)*1.1*s,1,0.85,1);
    g.add(blob);
  }
  g.position.set(x,0,z);return g;
}
export class Yard{
  group=new THREE.Group();
  sign=new THREE.Group();
  constructor(){
    // tanah halaman bertekstur bump + jalan tanah
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(70,70),
      new THREE.MeshLambertMaterial({map:noiseTex("#8a9a55","#6d7d42",3000,16),bumpMap:bumpTex(3600,16),bumpScale:0.5}));
    ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;this.group.add(ground);
    const yard=new THREE.Mesh(new THREE.PlaneGeometry(15,11),
      new THREE.MeshLambertMaterial({map:noiseTex("#b39a72","#8f7a56",3200,10),bumpMap:bumpTex(3600,10),bumpScale:0.6}));
    yard.rotation.x=-Math.PI/2;yard.position.set(0,0.012,0.6);yard.receiveShadow=true;this.group.add(yard);
    const path=new THREE.Mesh(new THREE.PlaneGeometry(3.2,16),
      new THREE.MeshLambertMaterial({map:noiseTex("#a8895f","#7d6547",3000,8),bumpMap:bumpTex(3200,8),bumpScale:0.6}));
    path.rotation.x=-Math.PI/2;path.position.set(2.6,0.02,4.5);path.rotation.z=0.16;path.receiveShadow=true;this.group.add(path);
    // Gunung Gumitir latar + bukit lapis
    const mtnM=new THREE.MeshLambertMaterial({color:0x5d84a8});
    const mtn=new THREE.Mesh(new THREE.ConeGeometry(17,9.5,7),mtnM);
    mtn.position.set(-9,4.2,-30);this.group.add(mtn);
    const mtn2=new THREE.Mesh(new THREE.ConeGeometry(13,7,7),new THREE.MeshLambertMaterial({color:0x6d97b5}));
    mtn2.position.set(11,3.1,-28);this.group.add(mtn2);
    const hill=new THREE.Mesh(new THREE.SphereGeometry(15,20,12),new THREE.MeshLambertMaterial({color:0x6f9a5c}));
    hill.scale.set(1.5,0.30,0.7);hill.position.set(0,-0.6,-19);this.group.add(hill);
    // awan gumpalan
    const cloudM=mat(0xffffff,1);
    for(const [cx,cy,cz] of[[-7,8.5,-22],[5,9.5,-25],[11,7.8,-20]] as const){
      const cl=new THREE.Group();
      cl.add(sph(1.3,cloudM,0,0,0,1.4,0.55,0.8),sph(0.95,cloudM,1.1,0.18,0,1.3,0.6,0.8),sph(0.85,cloudM,-1.1,0.1,0,1.25,0.55,0.8));
      cl.traverse(o=>{o.castShadow=false;});cl.position.set(cx,cy,cz);this.group.add(cl);
    }
    // rumah/bengkel utama belakang: dinding, atap prisma, jendela, pintu, teras
    const house=new THREE.Group();
    const wallM=new THREE.MeshLambertMaterial({color:0xf5e7c8,bumpMap:bumpTex(1800,4),bumpScale:0.25});
    house.add(box(7.6,2.9,3.4,wallM,0,1.45,0));
    const roofM=new THREE.MeshLambertMaterial({color:0xbf5a36,bumpMap:bumpTex(2400,6),bumpScale:0.45});
    for(const s of[1,-1]){
      const slope=box(8.3,0.13,2.45,roofM,0,3.52,s*0.92);
      slope.rotation.x=s*0.60;house.add(slope);
    }
    house.add(box(8.35,0.16,0.24,roofM,0,4.18,0)); // bubungan
    for(const s of[1,-1]){ // segitiga gable ujung
      const shape=new THREE.Shape();shape.moveTo(-1.7,0);shape.lineTo(1.7,0);shape.lineTo(0,1.28);shape.closePath();
      const gable=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:0.12,bevelEnabled:false}),wallM);
      gable.rotation.y=Math.PI/2;gable.position.set(s*3.74,2.9,0);gable.castShadow=true;house.add(gable);
    }
    const glassM=new THREE.MeshStandardMaterial({color:0x9fc8e0,roughness:0.12,metalness:0.3,envMap:envCube(),envMapIntensity:1});
    for(const wx of[-2.6,-0.9,1.6,3.0]){
      house.add(box(0.85,1.05,0.07,woodM(0x6d4c2f),wx,1.75,1.72));
      house.add(box(0.72,0.92,0.05,glassM,wx,1.75,1.76));
    }
    house.add(box(0.95,2.0,0.08,woodM(0x5d4028),0.35,1.0,1.72));
    house.add(box(7.8,0.14,1.5,woodM(0x8a6844),0,2.62,2.35)); // kanopi teras
    for(const px of[-3.5,3.5])house.add(cyl(0.07,0.07,2.6,woodM(),px,1.3,3.0,10));
    house.position.set(-0.6,0,-6.4);this.group.add(house);
    // papan nama RUMAH AKAR (muncul beat 15)
    const signM=new THREE.MeshStandardMaterial({map:signTex("RUMAH AKAR","#5d4028","#ffe9b8","SIDOMULYO · JEMBER"),roughness:0.8});
    this.sign.add(box(3.1,0.78,0.09,signM,0,0,0));
    this.sign.add(box(3.3,0.12,0.12,woodM(),0,0.45,0));
    this.sign.position.set(-0.6,3.05,-4.62);this.group.add(this.sign);
    // rumah tetangga kiri-kanan latar
    for(const [hx,hz,ry,col] of[[-8.2,-4.6,0.5,0xe8d8b8],[7.9,-5.2,-0.45,0xdfe8d8]] as const){
      const h=new THREE.Group();
      h.add(box(3.4,2.2,2.6,mat(col,0.95),0,1.1,0));
      for(const s of[1,-1]){const slope=box(3.9,0.11,1.85,roofM,0,2.62,s*0.68);slope.rotation.x=s*0.60;h.add(slope);}
      h.add(box(3.95,0.13,0.2,roofM,0,3.12,0));
      h.add(box(0.7,0.85,0.06,glassM,-0.7,1.35,1.32));h.add(box(0.75,1.6,0.07,woodM(),0.65,0.8,1.32));
      h.position.set(hx,0,hz);h.rotation.y=ry;this.group.add(h);
    }
    // pagar bambu + pohon lapis depan/belakang
    const fenceM=woodM(0xa8895a);
    for(let i=0;i<15;i++){
      const fx=-7+i*1.0;if(fx>1.4&&fx<4.2)continue;
      this.group.add(cyl(0.045,0.045,0.95,fenceM,fx,0.48,7.4,8));
    }
    this.group.add(tubeBetween(V3(-7,0.78,7.4),V3(1.4,0.78,7.4),0.035,fenceM));
    this.group.add(tubeBetween(V3(4.2,0.78,7.4),V3(7.2,0.78,7.4),0.035,fenceM));
    const trees:[number,number,number,number][]=[[-5.6,-2.6,1.2,1],[5.4,-2.9,1.1,2],[-4.6,2.6,0.9,3],
      [5.2,1.9,0.85,4],[-7.6,0.4,1.3,5],[7.8,0.0,1.25,6],[-3.4,-8.6,1.4,7],[3.8,-8.8,1.3,8]];
    for(const [tx,tz,ts,sd] of trees)this.group.add(tree(tx,tz,ts,sd));
    // semak + rumput kecil foreground + batu displacement
    const r=rnd(77);
    for(let i=0;i<26;i++){
      const gx=(r()-0.5)*13,gz=2.2+r()*3.4;if(Math.abs(gx-2.6)<1.7)continue;
      const tuft=new THREE.Mesh(new THREE.ConeGeometry(0.10+r()*0.08,0.30+r()*0.22,7),
        new THREE.MeshLambertMaterial({color:i%2?0x5da24c:0x4c9040,emissive:0x16300f,emissiveIntensity:0.3}));
      tuft.position.set(gx,0.15,gz);tuft.castShadow=true;this.group.add(tuft);
    }
    for(let i=0;i<9;i++){
      const geo=new THREE.IcosahedronGeometry(0.07+r()*0.09,1);
      const pos=geo.attributes.position;
      for(let v=0;v<pos.count;v++){const f=0.82+r()*0.4;pos.setXYZ(v,pos.getX(v)*f,pos.getY(v)*f*0.7,pos.getZ(v)*f);}
      geo.computeVertexNormals();
      const rock=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:0xa39a8a,bumpMap:bumpTex(2000,2),bumpScale:0.7}));
      rock.position.set((r()<0.5?-1:1)*(2.6+r()*3.6),0.05,-2+r()*6);rock.castShadow=true;rock.receiveShadow=true;this.group.add(rock);
    }
    for(let i=0;i<8;i++){
      const bx=-4.2+i*1.15;
      const bush=sph(0.34,new THREE.MeshLambertMaterial({color:i%2?0x4c9040:0x3e7d3a,emissive:0x16300f,emissiveIntensity:0.3}),bx,0.30,-3.55,1.25,0.8,1);
      this.group.add(bush);
      for(let j=0;j<3;j++)this.group.add(sph(0.05,mat([0xe86a92,0xf2c14e,0xe85d3d][j],0.7),bx-0.2+j*0.2,0.52,-3.3));
    }
    for(let i=0;i<6;i++){
      const slab=cyl(0.42,0.46,0.05,new THREE.MeshLambertMaterial({color:0xb8a888,bumpMap:bumpTex(1600,2),bumpScale:0.4}),2.35-i*0.12,0.035,3.6-i*1.05,9);
      this.group.add(slab);
    }
    this.group.traverse(o=>{if((o as THREE.Mesh).isMesh)o.receiveShadow=true;});
  }
}
export function phoneProp(){
  const g=new THREE.Group();
  const body=new THREE.MeshStandardMaterial({color:0x22262c,roughness:0.35,metalness:0.4,envMap:envCube(),envMapIntensity:0.7});
  g.add(box(0.17,0.34,0.025,body,0,0,0));
  const scrTex=canvasTex(128,256,(c,w,h)=>{
    c.fillStyle="#fdf6e3";c.fillRect(0,0,w,h);
    c.fillStyle="#5d4028";c.font="bold 21px sans-serif";c.textAlign="center";
    c.fillText("RUMAH",w/2,44);c.fillText("AKAR",w/2,70);
    c.strokeStyle="#7a4e2a";c.lineWidth=7;c.beginPath();
    c.moveTo(24,210);c.bezierCurveTo(50,150,78,190,104,128);c.stroke();
    c.beginPath();c.moveTo(64,168);c.lineTo(38,128);c.moveTo(78,182);c.lineTo(104,150);c.stroke();
    c.fillStyle="#b03a2e";c.beginPath();c.arc(100,52,15,0,7);c.fill();
    c.fillStyle="#fff";c.font="bold 19px sans-serif";c.fillText("♥",100,59);
  });
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(0.15,0.31),
    new THREE.MeshStandardMaterial({map:scrTex,roughness:0.25,emissive:0xffffff,emissiveMap:scrTex,emissiveIntensity:0.35}));
  scr.position.z=0.014;g.add(scr);return g;
}
export function sandBlock(){
  const g=new THREE.Group();
  g.add(box(0.20,0.055,0.13,new THREE.MeshStandardMaterial({map:noiseTex("#c9b18a","#8a6d4a",2600,2),roughness:1,bumpMap:bumpTex(3400,2),bumpScale:0.8}),0,0,0));
  return g;
}
