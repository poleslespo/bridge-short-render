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
  const main=new THREE.Mesh(new THREE.TubeGeometry(curve,14,0.085,7),m);
  main.castShadow=true;main.receiveShadow=true;g.add(main);
  for(let i=0;i<5;i++){
    const t=0.12+i*0.19;const p=curve.getPoint(t);
    const dir=V3((r()-0.5)*0.7,(i%2?1:-0.35)*(0.22+r()*0.2),(r()-0.5)*0.55);
    const c2=new THREE.CatmullRomCurve3([p,p.clone().add(dir.clone().multiplyScalar(0.55)).add(V3(0,0.05,0)),p.clone().add(dir)]);
    const br=new THREE.Mesh(new THREE.TubeGeometry(c2,8,0.042-i*0.004,6),m);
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
  g.add(cyl(0.24,0.30,0.06,m,0,0.03,0,16));
  const b=blobShadow(0.42,0.3);g.add(b);return g;
}
export function setLamp(g:THREE.Group,on:number){
  g.traverse(o=>{const mm=(o as THREE.Mesh).material as THREE.MeshStandardMaterial;
    if(o.name==="shade"&&mm)mm.emissiveIntensity=on*0.85;
    if(o.name==="bulb"&&mm)mm.emissiveIntensity=on*2.2;
});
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
  const paint=new THREE.MeshStandardMaterial({color:0x1f7a8c,roughness:0.30,metalness:0.25,envMap:envCube(),envMapIntensity:0.9});
  const paint2=new THREE.MeshStandardMaterial({color:0x18606f,roughness:0.38,metalness:0.2,envMap:envCube(),envMapIntensity:0.7});
  const glass=new THREE.MeshStandardMaterial({color:0x9fd4ee,roughness:0.08,metalness:0.4,envMap:envCube(),envMapIntensity:1.2});
  const chrome=new THREE.MeshStandardMaterial({color:0xd8dee2,roughness:0.22,metalness:0.85,envMap:envCube()});
  // sasis + bak terbuka berdinding (belakang, z negatif) + kabin (depan)
  g.add(box(1.18,0.34,3.1,paint,0,0.58,-0.15));                 // bodi bawah memanjang
  g.add(box(1.22,0.10,3.16,paint2,0,0.40,-0.15));                // lis bawah
  for(const sx of[1,-1])g.add(box(0.07,0.46,1.55,paint,sx*0.56,0.96,-0.95)); // dinding bak samping
  g.add(box(1.18,0.46,0.07,paint,0,0.96,-1.72));                 // tailgate
  g.add(box(1.18,0.46,0.07,paint,0,0.96,-0.20));                 // dinding bak depan
  g.add(box(1.06,0.05,1.46,woodM(0x6d4c2f),0,0.76,-0.96));       // lantai bak kayu
  // kabin dengan kap mesin miring terpisah
  g.add(box(1.14,0.58,1.05,paint,0,1.06,0.78));
  const hood=box(1.10,0.30,0.72,paint,0,0.86,1.58);hood.rotation.x=0.10;g.add(hood);
  const shield=box(1.0,0.46,0.05,glass,0,1.18,1.32);shield.rotation.x=-0.18;g.add(shield);
  g.add(box(0.05,0.40,0.82,glass,0.585,1.16,0.80));g.add(box(0.05,0.40,0.82,glass,-0.585,1.16,0.80));
  g.add(box(1.16,0.07,1.12,paint2,0,1.39,0.78));                 // atap kabin
  for(const sx of[1,-1]){ // garis pintu + gagang + spion
    g.add(box(0.02,0.52,0.03,paint2,sx*0.585,0.92,1.22));
    g.add(box(0.03,0.035,0.16,chrome,sx*0.60,1.02,0.55));
    g.add(box(0.16,0.03,0.03,paint2,sx*0.66,1.22,1.28));
    g.add(box(0.04,0.17,0.11,paint2,sx*0.75,1.20,1.28));
  }
  // muka: grille krom, lampu bulat, bumper
  g.add(box(0.78,0.30,0.06,chrome,0,0.72,1.95));
  for(let i=0;i<4;i++)g.add(box(0.70,0.035,0.02,mat(0x333a40,0.6),0,0.62+i*0.07,1.99));
  const lampM=new THREE.MeshStandardMaterial({color:0xfff3cf,emissive:0xffd98a,emissiveIntensity:0.55,roughness:0.25});
  for(const sx of[1,-1]){
    const hl=cyl(0.11,0.11,0.05,lampM,sx*0.47,0.80,1.96,16);hl.rotation.x=Math.PI/2;g.add(hl);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.115,0.018,8,20),chrome);
    ring.position.set(sx*0.47,0.80,1.99);g.add(ring);
    g.add(box(0.16,0.07,0.04,mat(0xe8862e,0.5),sx*0.47,0.58,1.97)); // sein
    g.add(box(0.14,0.09,0.04,mat(0xc0392b,0.5),sx*0.48,0.82,-1.77)); // lampu belakang
  }
  g.add(box(1.24,0.16,0.14,chrome,0,0.38,1.98));
  g.add(box(1.24,0.14,0.12,chrome,0,0.40,-1.80));
  const tyre=mat(0x1c1c1e,0.95),hub=new THREE.MeshStandardMaterial({color:0xd8dee2,roughness:0.25,metalness:0.85});
  for(const [x,z] of[[0.60,1.28],[-0.60,1.28],[0.60,-1.22],[-0.60,-1.22]] as const){
    const wg=new THREE.Group();wg.name="wheel";wg.position.set(x,0.36,z);
    const w=cyl(0.36,0.36,0.20,tyre,0,0,0,22);w.rotation.z=Math.PI/2;wg.add(w);
    const hb=cyl(0.17,0.17,0.22,hub,0,0,0,16);hb.rotation.z=Math.PI/2;wg.add(hb);
    for(let i=0;i<5;i++){const sp=box(0.23,0.055,0.05,hub,0,0,0);sp.rotation.x=i*Math.PI/5;wg.add(sp);}
    g.add(wg);
    const arch=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.055,8,18,Math.PI),paint2);
    arch.position.set(x*1.01,0.40,z);arch.rotation.y=Math.PI/2;g.add(arch);
  }
  const b=blobShadow(1.6,0.3);b.scale.set(0.85,2.1,1);g.add(b);return g;
}
export function hammerProp(){
  const g=new THREE.Group();
  g.add(cyl(0.022,0.026,0.34,woodM(0xa97c50),0,0,0,9));
  g.add(box(0.20,0.07,0.07,new THREE.MeshStandardMaterial({color:0x8a9299,roughness:0.35,metalness:0.8}),0,0.19,0));
  return g;
}
export function pedestal(){
  const g=new THREE.Group();
  g.add(cyl(0.34,0.42,0.72,woodM(0x7a5a3a),0,0.36,0,14));
  g.add(cyl(0.44,0.44,0.07,woodM(0x96714a),0,0.76,0,16));
  const b=blobShadow(0.55,0.3);g.add(b);return g;
}
// Hutan penuh beat 3/29: pohon rapat berlapis, pakis, serasah, sulur, batang tumbang
export function forestSet(){
  const g=new THREE.Group();const r=rnd(1234);
  const litter=new THREE.Mesh(new THREE.PlaneGeometry(26,18),
    new THREE.MeshLambertMaterial({map:noiseTex("#6d7d42","#4c5c30",3400,12)}));
  litter.rotation.x=-Math.PI/2;litter.position.set(0,0.03,-1);litter.receiveShadow=true;g.add(litter);
  const trail=new THREE.Mesh(new THREE.PlaneGeometry(2.0,14),
    new THREE.MeshLambertMaterial({map:noiseTex("#8a7150","#6d5638",3000,8)}));
  trail.rotation.x=-Math.PI/2;trail.rotation.z=0.12;trail.position.set(0.2,0.045,1.5);trail.receiveShadow=true;g.add(trail);
  const greens=[0x2f6b34,0x3e7d3a,0x4c9040,0x35703a,0x5da24c];
  const trunkM=rootM(0x5d4630);
  const spots:[number,number,number][]=[];
  for(let i=0;i<16;i++){const x=-7.5+i*1.0+(r()-0.5)*0.5;spots.push([x,-4.6-r()*2.2,1.25+r()*0.5]);}
  for(let i=0;i<10;i++){const side=i%2?1:-1;spots.push([side*(3.4+r()*2.6),-2.6+r()*4.6,1.05+r()*0.45]);}
  spots.push([-2.9,2.9,0.95],[3.1,3.2,1.0],[-4.4,1.2,1.15],[4.6,0.8,1.1]);
  for(const [x,z,sc] of spots){
    const t=new THREE.Group();
    const trunk=cyl(0.14*sc,0.24*sc,3.4*sc,trunkM,0,1.7*sc,0,10);t.add(trunk);
    for(let i=0;i<7;i++){
      const lm=new THREE.MeshLambertMaterial({color:greens[Math.floor(r()*5)],emissive:0x16300f,emissiveIntensity:0.32});
      t.add(sph((0.55+r()*0.45)*sc,lm,(r()-0.5)*1.5*sc,(3.1+r()*1.1)*sc,(r()-0.5)*1.3*sc,1,0.82,1));
    }
    // akar banir di pangkal
    for(let i=0;i<4;i++){const a=i*Math.PI/2+r()*0.5;
      const c=new THREE.CatmullRomCurve3([V3(0,0.55*sc,0),V3(Math.sin(a)*0.4*sc,0.16*sc,Math.cos(a)*0.4*sc),V3(Math.sin(a)*0.75*sc,0.02,Math.cos(a)*0.75*sc)]);
      const tube=new THREE.Mesh(new THREE.TubeGeometry(c,8,0.05*sc,6),trunkM);tube.castShadow=true;t.add(tube);}
    t.position.set(x,0,z);t.name="forestTree";g.add(t);
  }
  // pakis & semak daun berlapis (bukan bola)
  for(let i=0;i<42;i++){
    const x=(r()-0.5)*11,z=-3.6+r()*7.4;if(Math.abs(x)<1.35&&z>-1.6)continue;
    const fern=new THREE.Group();
    for(let j=0;j<6;j++){const a=j/6*Math.PI*2;
      const leaf=sph(0.20,new THREE.MeshLambertMaterial({color:greens[j%5],emissive:0x16300f,emissiveIntensity:0.3}),
        Math.sin(a)*0.17,0.16,Math.cos(a)*0.17,0.45,0.28,1.15);
      leaf.rotation.y=a;leaf.rotation.x=0.5;fern.add(leaf);}
    fern.position.set(x,0,z);fern.scale.setScalar(0.8+r()*0.9);g.add(fern);
  }
  for(let i=0;i<64;i++){ // daun jatuh serasah cokelat
    const leaf=sph(0.09+r()*0.07,mat(i%3?0x8a6d42:0xa97c50,1),(r()-0.5)*9,0.055,-3+r()*6.5,1,0.16,0.7);
    leaf.rotation.y=r()*3;g.add(leaf);
  }
  for(let i=0;i<7;i++){ // batu berlumut
    const geo=new THREE.IcosahedronGeometry(0.16+r()*0.22,1);const pos=geo.attributes.position;
    for(let v=0;v<pos.count;v++){const f=0.8+r()*0.45;pos.setXYZ(v,pos.getX(v)*f,pos.getY(v)*f*0.65,pos.getZ(v)*f);}
    geo.computeVertexNormals();
    const rock=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:0x8b9484}));
    rock.position.set((r()<0.5?-1:1)*(1.9+r()*3.2),0.10,-2.6+r()*5.4);rock.castShadow=true;rock.receiveShadow=true;g.add(rock);
  }
  // sulur gantung dari tajuk belakang
  for(let i=0;i<9;i++){
    const x=-5.4+i*1.35,z=-3.9-r()*0.8;
    const c=new THREE.CatmullRomCurve3([V3(x,4.3,z),V3(x+0.22,3.2,z+0.1),V3(x-0.08,2.15+r()*0.6,z+0.16)]);
    const vine=new THREE.Mesh(new THREE.TubeGeometry(c,10,0.028,6),
      new THREE.MeshLambertMaterial({color:0x3e7d3a,emissive:0x16300f,emissiveIntensity:0.3}));
    vine.name="vine";g.add(vine);
    g.add(sph(0.13,new THREE.MeshLambertMaterial({color:0x4c9040}),x-0.08,2.1,z+0.16,1,0.7,1));
  }
  return g;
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
  house=new THREE.Group();
  neighbors=new THREE.Group();
  clouds:THREE.Group[]=[];
  canopies:THREE.Group[]=[];
  flags:THREE.Mesh[]=[];
  bushRow=new THREE.Group();
  updateAmbient(frame:number){
    this.clouds.forEach((c,i)=>{c.position.x=c.userData.x0+((frame*0.0016*(1+i*0.3)+i*7)%9)-4.5;});
    this.canopies.forEach((t,i)=>{t.rotation.z=Math.sin(frame*0.021+i*1.7)*0.008;});
    this.flags.forEach((f,i)=>{f.rotation.y=Math.sin(frame*0.14+i*0.9)*0.35;});
  }
  constructor(){
    // tanah halaman bertekstur bump + jalan tanah
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(70,70),
      new THREE.MeshLambertMaterial({map:noiseTex("#8a9a55","#6d7d42",3000,16)}));
    ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;this.group.add(ground);
    const yard=new THREE.Mesh(new THREE.PlaneGeometry(15,11),
      new THREE.MeshLambertMaterial({map:noiseTex("#96754e","#6d5638",3400,10)}));
    yard.rotation.x=-Math.PI/2;yard.position.set(0,0.012,0.6);yard.receiveShadow=true;this.group.add(yard);
    const path=new THREE.Mesh(new THREE.PlaneGeometry(3.2,16),
      new THREE.MeshLambertMaterial({map:noiseTex("#a8895f","#7d6547",3000,8)}));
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
      cl.traverse(o=>{o.castShadow=false;});cl.position.set(cx,cy,cz);cl.userData.x0=cx;
      this.clouds.push(cl);this.group.add(cl);
    }
    // rumah/bengkel utama belakang: dinding, atap prisma, jendela, pintu, teras
    const house=this.house;
    const wallM=new THREE.MeshLambertMaterial({color:0xf5e7c8});
    house.add(box(7.6,2.9,3.4,wallM,0,1.45,0));
    const roofM=new THREE.MeshLambertMaterial({color:0xbf5a36});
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
      h.position.set(hx,0,hz);h.rotation.y=ry;this.neighbors.add(h);
    }
    this.group.add(this.neighbors);
    // bendera segitiga warna-warni di teras (hidup berkibar, muncul bersama Rumah Akar)
    const flagCols=[0xe85d3d,0xf2c14e,0x2e7d6b,0x4a7591,0xe86a92];
    for(let i=0;i<13;i++){
      const shape=new THREE.Shape();shape.moveTo(-0.14,0);shape.lineTo(0.14,0);shape.lineTo(0,-0.30);shape.closePath();
      const flag=new THREE.Mesh(new THREE.ShapeGeometry(shape),
        new THREE.MeshLambertMaterial({color:flagCols[i%5],side:THREE.DoubleSide}));
      flag.position.set(-3.9+i*0.62,2.78,-3.55+Math.sin(i/12*Math.PI)*-0.14);
      flag.name="flag";this.flags.push(flag);this.group.add(flag);
    }
    const rope=tubeBetween(V3(-4.05,2.80,-3.55),V3(3.6,2.80,-3.62),0.012,mat(0x6d5c48,1));
    rope.name="flag";this.group.add(rope);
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
    for(const [tx,tz,ts,sd] of trees){const tr=tree(tx,tz,ts,sd);this.canopies.push(tr);this.group.add(tr);}
    // semak + rumput kecil foreground + batu displacement
    const r=rnd(77);
    for(let i=0;i<64;i++){
      const gx=(r()-0.5)*13,gz=2.2+r()*3.4;if(Math.abs(gx-2.6)<1.7)continue;
      const tuft=new THREE.Mesh(new THREE.ConeGeometry(0.09+r()*0.06,0.20+r()*0.14,7),
        new THREE.MeshLambertMaterial({color:i%2?0x5da24c:0x4c9040,emissive:0x16300f,emissiveIntensity:0.3}));
      tuft.position.set(gx,0.15,gz);tuft.castShadow=true;this.group.add(tuft);
    }
    for(let i=0;i<9;i++){
      const geo=new THREE.IcosahedronGeometry(0.07+r()*0.09,1);
      const pos=geo.attributes.position;
      for(let v=0;v<pos.count;v++){const f=0.82+r()*0.4;pos.setXYZ(v,pos.getX(v)*f,pos.getY(v)*f*0.7,pos.getZ(v)*f);}
      geo.computeVertexNormals();
      const rock=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:0xa39a8a}));
      rock.position.set((r()<0.5?-1:1)*(2.6+r()*3.6),0.05,-2+r()*6);rock.castShadow=true;rock.receiveShadow=true;this.group.add(rock);
    }
    const bushGreens=[0x3e7d3a,0x4c9040,0x35703a,0x5da24c,0x2f6b34];
    for(let i=0;i<8;i++){
      const bx=-4.2+i*1.15;const bush=new THREE.Group();
      for(let j=0;j<13;j++){
        const a=j/13*Math.PI*2,rr=0.13+(j%4)*0.085;
        const leaf=new THREE.Mesh(new THREE.IcosahedronGeometry(0.13+((j*7)%3)*0.04,0),
          new THREE.MeshLambertMaterial({color:bushGreens[(i+j)%5],emissive:0x16300f,emissiveIntensity:0.22,flatShading:true}));
        leaf.position.set(Math.sin(a)*rr,0.22+((j*5)%4)*0.09,Math.cos(a)*rr*0.8);
        leaf.scale.set(1.15,0.72,1);leaf.rotation.set(j*0.7,j*1.3,0);leaf.castShadow=true;bush.add(leaf);
      }
      const topLeaf=new THREE.Mesh(new THREE.IcosahedronGeometry(0.24,0),
        new THREE.MeshLambertMaterial({color:bushGreens[i%5],emissive:0x16300f,emissiveIntensity:0.22,flatShading:true}));
      topLeaf.position.set(0,0.40,0);topLeaf.scale.set(1.25,0.62,1);topLeaf.castShadow=true;bush.add(topLeaf);
      for(let j=0;j<4;j++)bush.add(sph(0.045,mat([0xe86a92,0xf2c14e,0xe85d3d,0xf5e7c8][j],0.7),
        -0.28+j*0.19,0.50+((j*3)%2)*0.10,0.24));
      bush.position.set(bx,0,-3.80);bush.scale.set(1,0.88,1);this.bushRow.add(bush);
    }
    this.group.add(this.bushRow);
    // foreground hidup: petak rumput, pot tanaman, akar pajangan, bangku kayu, kerikil
    for(let i=0;i<22;i++){
      const gx=(r()-0.5)*12,gz=0.8+r()*5.0;if(Math.abs(gx-2.6)<1.8)continue;
      const patch=cyl(0.32+r()*0.42,0.38+r()*0.42,0.03,
        new THREE.MeshLambertMaterial({map:noiseTex(i%2?"#7d8f52":"#8a9a5c","#66784a",1800,3)}),gx,0.028,gz,11);
      patch.castShadow=false;this.group.add(patch);
    }
    for(const [px,pz] of[[-3.3,1.9],[3.6,1.6],[-3.7,-0.6],[3.9,-1.1],[-2.9,3.4],[3.2,3.6]] as const){
      const pot=new THREE.Group();
      pot.add(cyl(0.24,0.17,0.34,mat(0xb05a36,0.9),0,0.17,0,13));
      pot.add(cyl(0.26,0.26,0.06,mat(0x9a4e30,0.9),0,0.35,0,13));
      for(let j=0;j<7;j++){const a=j/7*Math.PI*2;
        const leaf=sph(0.16,new THREE.MeshLambertMaterial({color:bushGreens[j%5],emissive:0x16300f,emissiveIntensity:0.3}),
          Math.sin(a)*0.15,0.52,Math.cos(a)*0.15,0.5,0.35,1.1);
        leaf.rotation.y=a;leaf.rotation.x=0.55;pot.add(leaf);}
      pot.add(sph(0.05,mat(0xe86a92,0.7),0.1,0.62,0.08),sph(0.05,mat(0xf2c14e,0.7),-0.12,0.58,-0.05));
      pot.position.set(px,0,pz);this.group.add(pot);
    }
    for(const [px,pz,ry] of[[-3.1,0.6,0.7],[3.4,0.4,-0.5],[-2.6,-2.2,1.9]] as const){
      const rp=rootPiece(0.9,px*10+pz,true);rp.position.set(px,0.10,pz);rp.rotation.y=ry;this.group.add(rp);
    }
    const benchFg=new THREE.Group();
    benchFg.add(box(1.5,0.08,0.42,woodM(0x8a6844),0,0.46,0));
    benchFg.add(box(1.5,0.08,0.10,woodM(0x8a6844),0,0.82,-0.20));
    for(const sx of[1,-1]){benchFg.add(box(0.08,0.46,0.38,woodM(),sx*0.62,0.23,0));
      benchFg.add(box(0.08,0.44,0.08,woodM(),sx*0.62,0.68,-0.20));}
    benchFg.position.set(-3.45,0,2.9);benchFg.rotation.y=0.5;this.group.add(benchFg);
    for(let i=0;i<6;i++){
      const slab=cyl(0.42,0.46,0.05,new THREE.MeshLambertMaterial({color:0xb8a888}),2.35-i*0.12,0.035,3.6-i*1.05,9);
      this.group.add(slab);
    }
    this.group.traverse(o=>{if((o as THREE.Mesh).isMesh){o.receiveShadow=true;o.castShadow=false;}});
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
  g.add(box(0.20,0.055,0.13,new THREE.MeshStandardMaterial({map:noiseTex("#c9b18a","#8a6d4a",2600,2),roughness:1}),0,0,0));
  return g;
}
