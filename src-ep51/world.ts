import * as THREE from "three";
import {V3,mat,box,cyl,sph,tubeBetween,signTex,noiseTex,bumpTex,woodTex,canvasTex,envCube,rnd,blobShadow,clamp,lerp,smooth} from "./lib";

// Dunia Ep.51: Nagari Unggan di cekungan perbukitan, rumah gadang bergonjong,
// alat tenun ATBM berfungsi (lungsin tegang, torak berpindah tangan, sisir
// menghantam pakan, kain motif terbentuk + menjuntai), motor, lapak pasar,
// booth pameran, ilustrasi motif Seribu Bukit + peta kiriman.
// Render: bump/roughness beda material, soft shadow PCF, ACES (Ep51.tsx),
// fog, envMap, translucency daun (emissive tipis), AO kontak blob.
export const woodM=(c=0x7a4e2a)=>new THREE.MeshLambertMaterial({map:woodTex("#8a5a33"),color:c,bumpMap:bumpTex(2600,3),bumpScale:0.6});
export const darkWoodM=(c=0x5d4028)=>new THREE.MeshLambertMaterial({map:woodTex("#6d4c2f"),color:c,bumpMap:bumpTex(3000,3),bumpScale:0.7});

// Tekstur songket: dasar marun tua, motif bukit emas (zigzag bertingkat),
// pinggiran emas. Satu aksen warna episode ini.
export const songketTex=(base="#6e1423",gold="#e8b64c")=>canvasTex(512,512,(c,w,h)=>{
  c.fillStyle=base;c.fillRect(0,0,w,h);
  const r=rnd(51);
  for(let i=0;i<2600;i++){c.fillStyle=i%2?"#7d1a2c":"#5f101e";c.globalAlpha=0.25;
    c.fillRect(r()*w,r()*h,3,1);}
  c.globalAlpha=1;
  // baris motif bukit: segitiga bertumpuk + titik emas
  for(let row=0;row<4;row++){
    const y0=52+row*118;
    for(let col=0;col<4;col++){
      const cx=64+col*128;
      c.strokeStyle=gold;c.lineWidth=5;
      for(let tier=0;tier<3;tier++){
        const tw=92-tier*26,ty=y0+64-tier*22;
        c.beginPath();c.moveTo(cx-tw/2,ty);c.lineTo(cx,ty-30);c.lineTo(cx+tw/2,ty);c.stroke();
      }
      c.fillStyle=gold;c.beginPath();c.arc(cx,y0-6,6,0,7);c.fill();
      c.beginPath();c.moveTo(cx-52,y0+78);c.lineTo(cx+52,y0+78);c.stroke();
    }
  }
  c.fillStyle=gold;c.fillRect(0,0,w,10);c.fillRect(0,h-10,w,10);
  c.fillRect(0,0,10,h);c.fillRect(w-10,0,10,h);
},1,1);
export const songketM=()=>new THREE.MeshLambertMaterial({map:songketTex(),bumpMap:bumpTex(1800,4),bumpScale:0.35,side:THREE.DoubleSide});
const warpTex=()=>canvasTex(256,256,(c,w,h)=>{
  c.fillStyle="#8c2434";c.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=6){c.fillStyle=x%12?"#a03a48":"#701c2a";c.fillRect(x,0,3,h);}
  for(let y=0;y<h;y+=4){c.fillStyle="rgba(232,182,76,0.10)";c.fillRect(0,y,w,1);}
},3,2);

// ---------- ALAT TENUN ATBM ----------
// Sumbu: penenun duduk di selatan (z+0.78) menghadap utara (-z, rotY=PI).
// Lungsin tegang sejajar y=0.80 dari beam belakang z=-0.58 ke fell z=+0.30.
// Kain jadi dari fell ke beam depan z=+0.50 lalu menjuntai ke bawah.
// Torak meluncur x -0.62..+0.62 di z=0.16; sisir bergerak z 0.02..0.29
// menghantam benang pakan persis di fell tiap baris.
export class Loom{
  group=new THREE.Group();
  shuttle=new THREE.Group();
  reed=new THREE.Group();
  private clothTop:THREE.Mesh;
  private drape:THREE.Mesh;
  private clothTex:THREE.Texture;
  private warp:THREE.Mesh;
  goldThread:THREE.Mesh;
  constructor(){
    const frame=woodM(0x8a6844),dark=darkWoodM();
    // rangka samping + kaki
    for(const sx of[1,-1]){
      this.group.add(box(0.09,0.86,0.09,frame,sx*0.68,0.43,0.52));
      this.group.add(box(0.09,0.98,0.09,frame,sx*0.68,0.49,-0.58));
      this.group.add(box(0.09,0.09,1.24,frame,sx*0.68,0.84,-0.03));
      this.group.add(box(0.09,0.09,1.24,dark,sx*0.68,0.14,-0.03));
      // tiang penyangga sisir gantung
      this.group.add(box(0.06,0.62,0.06,frame,sx*0.68,1.16,-0.10));
    }
    this.group.add(box(1.45,0.08,0.08,frame,0,1.46,-0.10)); // palang atas gantungan sisir
    // beam belakang (gulungan lungsin) + beam depan (gulungan kain)
    const backBeam=cyl(0.11,0.11,1.30,dark,0,0.80,-0.58,16);backBeam.rotation.z=Math.PI/2;this.group.add(backBeam);
    const warpRoll=cyl(0.135,0.135,1.12,new THREE.MeshLambertMaterial({map:warpTex()}),0,0.80,-0.58,18);
    warpRoll.rotation.z=Math.PI/2;this.group.add(warpRoll);
    const frontBeam=cyl(0.09,0.09,1.30,dark,0,0.76,0.50,16);frontBeam.rotation.z=Math.PI/2;this.group.add(frontBeam);
    const clothRoll=cyl(0.115,0.115,1.12,songketM(),0,0.76,0.50,18);
    clothRoll.rotation.z=Math.PI/2;this.group.add(clothRoll);
    // lembar lungsin tegang sejajar
    this.warp=new THREE.Mesh(new THREE.PlaneGeometry(1.12,0.90),
      new THREE.MeshLambertMaterial({map:warpTex(),side:THREE.DoubleSide}));
    this.warp.rotation.x=-Math.PI/2;this.warp.position.set(0,0.80,-0.14);
    this.warp.receiveShadow=true;this.group.add(this.warp);
    // benang lungsin tepi (tabung tipis, tegang lurus)
    for(const sx of[1,-1])
      this.group.add(tubeBetween(V3(sx*0.56,0.805,-0.58),V3(sx*0.56,0.805,0.30),0.008,mat(0xe8d9b0,0.7)));
    // kain jadi di atas (motif terbentuk baris demi baris: offset tekstur maju)
    this.clothTex=songketTex();this.clothTex.repeat.set(1,0.55);
    this.clothTop=new THREE.Mesh(new THREE.PlaneGeometry(1.12,0.24),
      new THREE.MeshLambertMaterial({map:this.clothTex,side:THREE.DoubleSide}));
    this.clothTop.rotation.x=-Math.PI/2;this.clothTop.position.set(0,0.805,0.41);
    this.group.add(this.clothTop);
    // kain menjuntai gravitasi dari beam depan (panjang tumbuh dgn baris)
    const drapeTex=songketTex();
    this.drape=new THREE.Mesh(new THREE.PlaneGeometry(1.12,1,12,8),
      new THREE.MeshLambertMaterial({map:drapeTex,side:THREE.DoubleSide}));
    const pos=this.drape.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){ // gelombang juntai halus
      const x=pos.getX(i),y=pos.getY(i);
      pos.setZ(i,Math.sin(x*9)*0.018*(0.5-y));
    }
    this.drape.geometry.computeVertexNormals();
    this.drape.position.set(0,0.55,0.585);this.drape.castShadow=true;
    this.group.add(this.drape);
    // sisir/reed: rangka gantung + gigi sisir rapat + pegangan
    const reedFrame=woodM(0xa97c50);
    this.reed.add(box(1.34,0.07,0.06,reedFrame,0,0.30,0));
    this.reed.add(box(1.34,0.09,0.07,reedFrame,0,-0.02,0));
    const teethTex=canvasTex(256,64,(c,w,h)=>{c.fillStyle="#c9b18a";c.fillRect(0,0,w,h);
      for(let x=0;x<w;x+=5){c.fillStyle="#8a6d4a";c.fillRect(x,0,2,h);}},4,1);
    const teeth=new THREE.Mesh(new THREE.PlaneGeometry(1.16,0.26),
      new THREE.MeshLambertMaterial({map:teethTex,side:THREE.DoubleSide,transparent:true,opacity:0.92}));
    teeth.position.set(0,0.14,0);this.reed.add(teeth);
    for(const sx of[1,-1]){
      this.reed.add(box(0.06,0.40,0.06,reedFrame,sx*0.65,0.14,0));
      // tali gantungan ke palang atas
      this.reed.add(tubeBetween(V3(sx*0.60,0.34,0),V3(sx*0.60,0.66,0.10),0.011,mat(0x6d5c48,1)));
    }
    this.reed.position.set(0,0.78,0.02);
    this.group.add(this.reed);
    // torak/shuttle: perahu kayu runcing + gulungan benang emas di tengah
    const shuttleBody=new THREE.Mesh(new THREE.CapsuleGeometry(0.035,0.30,4,10),darkWoodM(0x6d4c2f));
    shuttleBody.rotation.z=Math.PI/2;shuttleBody.scale.set(1,1,0.72);shuttleBody.castShadow=true;
    this.shuttle.add(shuttleBody);
    const bobbin=cyl(0.026,0.026,0.16,new THREE.MeshStandardMaterial({color:0xe8b64c,roughness:0.35,metalness:0.55,envMap:envCube()}),0,0.012,0,12);
    bobbin.rotation.z=Math.PI/2;bobbin.name="bobbin";this.shuttle.add(bobbin);
    for(const sx of[1,-1]){
      const tip=new THREE.Mesh(new THREE.ConeGeometry(0.02,0.09,10),
        new THREE.MeshStandardMaterial({color:0xd8dee2,roughness:0.25,metalness:0.85}));
      tip.rotation.z=sx>0?-Math.PI/2:Math.PI/2;tip.position.x=sx*0.21;this.shuttle.add(tip);
    }
    this.shuttle.position.set(-0.62,0.825,0.16);
    this.group.add(this.shuttle);
    // benang emas dari torak ke tepi fell (diupdate per frame di beats via Limb)
    this.goldThread=new THREE.Mesh(new THREE.CylinderGeometry(0.006,0.006,1,6),
      new THREE.MeshStandardMaterial({color:0xe8b64c,roughness:0.3,metalness:0.6,emissive:0x664d12,emissiveIntensity:0.5}));
    this.group.add(this.goldThread);
    // bangku penenun + injakan kaki
    this.group.add(box(1.05,0.07,0.34,frame,0,0.50,0.86));
    for(const sx of[1,-1])this.group.add(box(0.08,0.50,0.30,dark,sx*0.44,0.25,0.86));
    for(const sx of[1,-1]){
      const treadle=box(0.30,0.035,0.16,frame,sx*0.20,0.10,0.42);
      treadle.name=sx>0?"treadleR":"treadleL";this.group.add(treadle);
    }
    const b=blobShadow(1.05,0.30);b.scale.set(1,1.15,1);b.position.z=0.1;this.group.add(b);
  }
  // Siklus menenun: rows = baris motif kumulatif (float).
  // p 0..0.42 torak meluncur; 0.42..0.58 tangan menangkap + sisir mundur;
  // 0.58..0.78 sisir menghantam fell (kontak persis z=0.29); 0.78..1 sisir kembali.
  weave(rows:number){
    const row=Math.floor(rows),p=rows-row;
    const dir=row%2===0?1:-1;
    const pass=smooth(clamp(p/0.42));
    const sx=dir>0?lerp(-0.62,0.62,pass):lerp(0.62,-0.62,pass);
    this.shuttle.position.set(sx,0.825,0.16);
    const bob=this.shuttle.getObjectByName("bobbin");
    if(bob)bob.rotation.x=rows*Math.PI*4; // gulungan berputar saat benang ditarik
    let reedZ=0.02;
    if(p>0.52&&p<=0.72)reedZ=lerp(0.02,0.29,smooth((p-0.52)/0.20));
    else if(p>0.72&&p<=0.80)reedZ=0.29;
    else if(p>0.80)reedZ=lerp(0.29,0.02,smooth((p-0.80)/0.20));
    this.reed.position.z=reedZ;
    this.reed.rotation.x=(reedZ-0.02)*0.35;
    // motif maju baris demi baris + juntai memanjang
    this.clothTex.offset.y=-(rows*0.055)%1;
    const drapeLen=clamp(0.34+rows*0.012,0.34,0.62);
    this.drape.scale.y=drapeLen;
    this.drape.position.y=0.80-drapeLen/2;
    // injakan bergantian mengikuti baris
    const tl=this.group.getObjectByName("treadleL"),tr=this.group.getObjectByName("treadleR");
    const press=p<0.5?0:1;
    if(tl)tl.position.y=press?0.13:0.07;
    if(tr)tr.position.y=press?0.07:0.13;
    return {sx,dir,p,reedZ,catchSide:dir>0?1:-1};
  }
  idle(rows=6){
    const st=this.weave(rows);
    this.shuttle.position.set(0.62,0.825,0.16);
    this.reed.position.z=0.02;this.reed.rotation.x=0;
    return st;
  }
}

// Kain songket lipat/bentang untuk dibawa-dijual-dipajang
export function clothPiece(w=0.92,h=1.25){
  const g=new THREE.Group();
  const geo=new THREE.PlaneGeometry(w,h,14,10);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i);
    pos.setZ(i,Math.sin(x*7+1)*0.03*(0.6-y/h)+Math.sin(y*5)*0.012);
  }
  geo.computeVertexNormals();
  const cloth=new THREE.Mesh(geo,songketM());cloth.castShadow=true;g.add(cloth);
  const b=blobShadow(0.55,0.26);b.position.y=-h/2-0.02;g.add(b);
  return g;
}
export function clothStack(n=4){
  const g=new THREE.Group();
  const cols=["#6e1423","#274156","#5d4028","#3d5a3a","#7a2e4d"];
  for(let i=0;i<n;i++){
    const tex=songketTex(cols[i%cols.length]);
    const m=new THREE.MeshLambertMaterial({map:tex});
    const piece=box(0.62,0.075,0.46,m,(i%2?0.02:-0.02),0.04+i*0.078,0);
    piece.rotation.y=(i-1.5)*0.07;g.add(piece);
  }
  g.add(blobShadow(0.5,0.28));
  return g;
}
export function yarnBasket(){
  const g=new THREE.Group();
  const weaveTex=canvasTex(128,128,(c,w,h)=>{c.fillStyle="#a97c50";c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=12){c.fillStyle=y%24?"#8a6238":"#c09a68";c.fillRect(0,y,w,6);}
    for(let x=0;x<w;x+=12){c.fillStyle="rgba(109,76,47,0.55)";c.fillRect(x,0,5,h);}},3,1);
  const basket=cyl(0.30,0.23,0.34,new THREE.MeshLambertMaterial({map:weaveTex,side:THREE.DoubleSide}),0,0.17,0,16);
  g.add(basket);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(0.30,0.025,8,22),woodM(0x8a6844));
  rim.rotation.x=Math.PI/2;rim.position.y=0.34;g.add(rim);
  const cols=[0xe8b64c,0xa03a48,0x3d6b8c,0xe8d9b0,0x7a2e4d,0x4c7a4c];
  cols.forEach((col,i)=>{
    const a=i/6*Math.PI*2;
    const skein=sph(0.105,mat(col,0.95),Math.sin(a)*0.15,0.40,Math.cos(a)*0.15,1,0.78,1);
    g.add(skein);
    const wrap=new THREE.Mesh(new THREE.TorusGeometry(0.10,0.012,6,18),mat(col,0.9));
    wrap.position.copy(skein.position);wrap.rotation.set(1.1,a,0.4);g.add(wrap);
  });
  g.add(blobShadow(0.42,0.3));
  return g;
}
export function yarnSkein(color=0xe8b64c){
  const g=new THREE.Group();
  g.add(sph(0.11,mat(color,0.95),0,0,0,1,0.8,1));
  for(let i=0;i<3;i++){
    const wrap=new THREE.Mesh(new THREE.TorusGeometry(0.105,0.013,6,18),mat(color,0.9));
    wrap.rotation.set(1.1,i*1.05,0.4);g.add(wrap);
  }
  const tail=tubeBetween(V3(0.08,-0.03,0.05),V3(0.30,-0.10,0.16),0.008,mat(color,0.9));
  g.add(tail);
  return g;
}
// Motor bebek sederhana-detail: roda berputar (name wheel), stang, jok, keranjang benang
export function motorbike(){
  const g=new THREE.Group();
  const paint=new THREE.MeshStandardMaterial({color:0x8c2f39,roughness:0.32,metalness:0.25,envMap:envCube(),envMapIntensity:0.9});
  const black=mat(0x22262c,0.7);
  const chrome=new THREE.MeshStandardMaterial({color:0xd8dee2,roughness:0.22,metalness:0.85,envMap:envCube()});
  const tyre=mat(0x1c1c1e,0.95);
  for(const [wz,name] of[[0.62,"wheelF"],[-0.62,"wheelR"]] as const){
    const wg=new THREE.Group();wg.name=name;wg.position.set(0,0.34,wz);
    const tyreM=new THREE.Mesh(new THREE.TorusGeometry(0.27,0.075,10,24),tyre);
    tyreM.castShadow=true;wg.add(tyreM);
    const hub=cyl(0.07,0.07,0.07,chrome,0,0,0,12);hub.rotation.z=Math.PI/2;wg.add(hub);
    for(let i=0;i<6;i++){const sp=box(0.018,0.5,0.018,mat(0x9aa2a8,0.5),0,0,0);sp.rotation.x=i*Math.PI/6;wg.add(sp);}
    g.add(wg);
    const fender=new THREE.Mesh(new THREE.TorusGeometry(0.37,0.035,8,18,Math.PI*0.8),paint);
    fender.position.set(0,0.36,wz);fender.rotation.z=0.35;g.add(fender);
  }
  const body=box(0.26,0.28,0.85,paint,0,0.60,-0.05);body.rotation.x=0.06;g.add(body);
  const shield=box(0.34,0.52,0.10,paint,0,0.78,0.42);shield.rotation.x=-0.28;g.add(shield);
  g.add(box(0.32,0.10,0.78,black,0,0.86,-0.28)); // jok
  const tank=sph(0.20,paint,0,0.80,0.18,0.85,0.62,1.5);g.add(tank);
  const fork=tubeBetween(V3(0,0.34,0.62),V3(0,1.02,0.40),0.03,chrome);g.add(fork);
  const bar=tubeBetween(V3(-0.30,1.06,0.36),V3(0.30,1.06,0.36),0.022,chrome);g.add(bar);
  for(const sx of[1,-1]){
    g.add(tubeBetween(V3(sx*0.30,1.06,0.36),V3(sx*0.36,1.06,0.30),0.028,black)); // grip
    g.add(tubeBetween(V3(sx*0.22,1.06,0.36),V3(sx*0.30,1.22,0.34),0.012,chrome));
    g.add(box(0.13,0.09,0.02,chrome,sx*0.32,1.25,0.34)); // spion
    g.add(box(0.16,0.04,0.10,black,sx*0.24,0.42,0.02)); // pijakan kaki
  }
  const lamp=cyl(0.085,0.10,0.09,new THREE.MeshStandardMaterial({color:0xfff3cf,emissive:0xffd98a,emissiveIntensity:0.5,roughness:0.25}),0,0.98,0.48,14);
  lamp.rotation.x=Math.PI/2.3;g.add(lamp);
  const exhaust=cyl(0.045,0.055,0.62,chrome,0.17,0.34,-0.42,12);exhaust.rotation.x=Math.PI/2;g.add(exhaust);
  g.add(box(0.34,0.05,0.30,chrome,0,0.78,-0.72)); // rak belakang
  const b=blobShadow(0.95,0.3);b.scale.set(0.62,1.55,1);g.add(b);
  return g;
}
export function setWheels(g:THREE.Group,dist:number){
  g.traverse(o=>{if(o.name==="wheelF"||o.name==="wheelR")o.rotation.x=dist/0.34;});
}
// Lapak pasar: meja + tenda + tumpukan kain + papan nama tempat
export function marketStall(label:string){
  const g=new THREE.Group();
  const tableM=woodM(0x9a7648);
  g.add(box(1.9,0.08,0.85,tableM,0,0.82,0));
  for(const [x,z] of[[0.85,0.34],[0.85,-0.34],[-0.85,0.34],[-0.85,-0.34]] as const)
    g.add(box(0.08,0.82,0.08,darkWoodM(),x,0.41,z));
  for(const sx of[1,-1])g.add(cyl(0.035,0.035,2.3,darkWoodM(),sx*0.92,1.15,-0.30,9));
  const canopyTex=canvasTex(256,128,(c,w,h)=>{for(let x=0;x<8;x++){c.fillStyle=x%2?"#e8dcc0":"#a03a48";c.fillRect(x*32,0,32,h);}},2,1);
  const canopy=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.25),
    new THREE.MeshLambertMaterial({map:canopyTex,side:THREE.DoubleSide}));
  canopy.rotation.x=-Math.PI/2.6;canopy.position.set(0,2.28,0.05);canopy.castShadow=true;g.add(canopy);
  const signM=new THREE.MeshStandardMaterial({map:signTex(label,"#5d4028","#ffe9b8"),roughness:0.85});
  g.add(box(1.15,0.30,0.05,signM,0,1.92,0.42));
  const stack=clothStack(4);stack.position.set(-0.5,0.86,0);g.add(stack);
  const stack2=clothStack(3);stack2.position.set(0.48,0.86,0.05);g.add(stack2);
  const hang=clothPiece(0.55,0.85);hang.position.set(0.02,1.42,-0.34);g.add(hang);
  g.add(blobShadow(1.25,0.28));
  return g;
}
// Booth pameran: panel latar + kain gantung + meja pajang
export function expoBooth(){
  const g=new THREE.Group();
  const panelM=new THREE.MeshLambertMaterial({color:0xf0e6d2});
  g.add(box(3.4,2.5,0.10,panelM,0,1.25,-0.75));
  const signM=new THREE.MeshStandardMaterial({map:signTex("TENUN UNGGAN","#6e1423","#ffe9b8","SIJUNJUNG · SUMATERA BARAT"),roughness:0.8});
  g.add(box(2.5,0.55,0.06,signM,0,2.18,-0.68));
  for(const sx of[-1.05,0,1.05]){
    const hang=clothPiece(0.72,1.15);hang.position.set(sx,1.28,-0.62);g.add(hang);
    g.add(tubeBetween(V3(sx-0.42,1.90,-0.62),V3(sx+0.42,1.90,-0.62),0.018,darkWoodM()));
  }
  g.add(box(2.6,0.08,0.7,woodM(0x9a7648),0,0.80,-0.05));
  for(const [x,z] of[[1.18,0.22],[1.18,-0.32],[-1.18,0.22],[-1.18,-0.32]] as const)
    g.add(box(0.08,0.80,0.08,darkWoodM(),x,0.40,z));
  const stack=clothStack(4);stack.position.set(-0.75,0.84,-0.05);g.add(stack);
  const stack2=clothStack(3);stack2.position.set(0.72,0.84,-0.02);g.add(stack2);
  const basket=yarnBasket();basket.position.set(0.05,0.84,-0.05);basket.scale.setScalar(0.8);g.add(basket);
  g.add(blobShadow(1.7,0.26));
  return g;
}
export function parcelCrate(label:string){
  const g=new THREE.Group();
  const cardM=new THREE.MeshLambertMaterial({map:noiseTex("#b08a58","#8a6844",1600,2)});
  g.add(box(0.72,0.52,0.52,cardM,0,0.26,0));
  g.add(box(0.74,0.06,0.54,woodM(0x8a6844),0,0.53,0));
  const lab=new THREE.MeshStandardMaterial({map:signTex(label,"#6e1423","#ffe9b8"),roughness:0.85});
  g.add(box(0.56,0.20,0.02,lab,0,0.28,0.27));
  const cloth=clothPiece(0.5,0.34);cloth.position.set(0,0.62,0);cloth.rotation.x=-Math.PI/2.4;g.add(cloth);
  g.add(blobShadow(0.52,0.3));
  return g;
}
export function hammerProp(){
  const g=new THREE.Group();
  g.add(cyl(0.022,0.026,0.36,woodM(0xa97c50),0,0,0,9));
  g.add(box(0.21,0.07,0.07,new THREE.MeshStandardMaterial({color:0x8a9299,roughness:0.35,metalness:0.8}),0,0.20,0));
  return g;
}
export function sawProp(){
  const g=new THREE.Group();
  const bladeShape=new THREE.Shape();
  bladeShape.moveTo(0,0);bladeShape.lineTo(0.52,-0.03);bladeShape.lineTo(0.52,-0.13);bladeShape.lineTo(0,-0.16);bladeShape.closePath();
  const blade=new THREE.Mesh(new THREE.ExtrudeGeometry(bladeShape,{depth:0.008,bevelEnabled:false}),
    new THREE.MeshStandardMaterial({color:0xc8ced4,roughness:0.3,metalness:0.85,envMap:envCube()}));
  blade.castShadow=true;g.add(blade);
  g.add(box(0.13,0.20,0.045,darkWoodM(),-0.07,-0.07,0.004));
  return g;
}
export function phoneProp(){
  const g=new THREE.Group();
  const body=new THREE.MeshStandardMaterial({color:0x22262c,roughness:0.35,metalness:0.4,envMap:envCube(),envMapIntensity:0.7});
  g.add(box(0.17,0.34,0.025,body,0,0,0));
  const scrTex=canvasTex(128,256,(c,w,h)=>{
    c.fillStyle="#fdf6e3";c.fillRect(0,0,w,h);
    c.fillStyle="#6e1423";c.font="bold 20px sans-serif";c.textAlign="center";
    c.fillText("TENUN",w/2,42);c.fillText("UNGGAN",w/2,68);
    c.strokeStyle="#e8b64c";c.lineWidth=6;
    for(let tier=0;tier<3;tier++){const tw=84-tier*24,ty=196-tier*30;
      c.beginPath();c.moveTo(w/2-tw/2,ty);c.lineTo(w/2,ty-34);c.lineTo(w/2+tw/2,ty);c.stroke();}
    c.fillStyle="#b03a2e";c.beginPath();c.arc(100,52,15,0,7);c.fill();
    c.fillStyle="#fff";c.font="bold 19px sans-serif";c.fillText("♥",100,59);
  });
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(0.15,0.31),
    new THREE.MeshStandardMaterial({map:scrTex,roughness:0.25,emissive:0xffffff,emissiveMap:scrTex,emissiveIntensity:0.35}));
  scr.position.z=0.014;g.add(scr);return g;
}
function tree(x:number,z:number,s=1,seed=1){
  const g=new THREE.Group();const r=rnd(seed*31);
  const trunk=cyl(0.13*s,0.20*s,1.9*s,darkWoodM(0x6d4c2f),0,0.95*s,0,10);g.add(trunk);
  const greens=[0x3e7d3a,0x4c9040,0x35703a,0x5da24c];
  for(let i=0;i<6;i++){
    const lm=new THREE.MeshLambertMaterial({color:greens[i%4],emissive:0x1d3d16,emissiveIntensity:0.35});
    g.add(sph((0.62+r()*0.35)*s,lm,(r()-0.5)*1.1*s,(2.05+r()*0.75)*s,(r()-0.5)*1.1*s,1,0.85,1));
  }
  g.position.set(x,0,z);return g;
}
// Rumah gadang: badan panggung + atap gonjong melengkung naik di ujung
function rumahGadang(w=6.4){
  const g=new THREE.Group();
  const wallM=new THREE.MeshLambertMaterial({color:0xe8d3a8});
  const trimM=mat(0x6e1423,0.85);
  for(const px of[-w/2+0.4,-w/6,w/6,w/2-0.4])for(const pz of[1.1,-1.1])
    g.add(cyl(0.09,0.11,0.85,darkWoodM(),px,0.42,pz,9));
  g.add(box(w,1.9,2.7,wallM,0,1.80,0));
  g.add(box(w+0.15,0.16,2.85,trimM,0,0.92,0));
  g.add(box(w+0.15,0.14,2.85,trimM,0,2.72,0));
  const glassM=new THREE.MeshStandardMaterial({color:0x9fc8e0,roughness:0.12,metalness:0.3,envMap:envCube(),envMapIntensity:1});
  for(const wx of[-w/2+1.0,-w/6,0.55,w/2-1.0]){
    g.add(box(0.72,0.95,0.07,darkWoodM(),wx,1.95,1.37));
    g.add(box(0.60,0.83,0.05,glassM,wx,1.95,1.40));
  }
  g.add(box(0.85,1.65,0.08,darkWoodM(0x5d4028),-0.75,1.68,1.37));
  // atap gonjong: 3 segmen melengkung naik + ujung runcing ke atas
  const roofM=new THREE.MeshLambertMaterial({color:0x4a3a30});
  for(const s of[1,-1]){
    const mid=box(w*0.62,0.12,2.05,roofM,0,3.55,s*0.78);mid.rotation.x=s*0.62;g.add(mid);
    for(const e of[1,-1]){
      const tip=box(w*0.24,0.11,1.95,roofM,e*w*0.40,3.78,s*0.72);
      tip.rotation.x=s*0.62;tip.rotation.z=-e*0.22;g.add(tip);
      const horn=new THREE.Mesh(new THREE.ConeGeometry(0.11,0.55,8),roofM);
      horn.position.set(e*w*0.52,4.12,s*0.30);horn.rotation.z=-e*0.42;horn.castShadow=true;g.add(horn);
    }
  }
  g.add(box(w*0.66,0.15,0.22,roofM,0,4.12,0));
  return g;
}
export class Village{
  group=new THREE.Group();
  sign=new THREE.Group();
  house=new THREE.Group();
  neighbors=new THREE.Group();
  clouds:THREE.Group[]=[];
  canopies:THREE.Group[]=[];
  clothLine=new THREE.Group();
  bushRow=new THREE.Group();
  updateAmbient(frame:number){
    this.clouds.forEach((c,i)=>{c.position.x=c.userData.x0+((frame*0.0016*(1+i*0.3)+i*7)%9)-4.5;});
    this.canopies.forEach((t,i)=>{t.rotation.z=Math.sin(frame*0.021+i*1.7)*0.008;});
    this.clothLine.children.forEach((c,i)=>{
      if(c.name==="hangCloth")c.rotation.x=Math.sin(frame*0.045+i*1.9)*0.06;});
  }
  constructor(){
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(80,80),
      new THREE.MeshLambertMaterial({map:noiseTex("#7d9455","#5f7a42",3000,16)}));
    ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;this.group.add(ground);
    const yard=new THREE.Mesh(new THREE.PlaneGeometry(15,11),
      new THREE.MeshLambertMaterial({map:noiseTex("#96754e","#6d5638",3400,10)}));
    yard.rotation.x=-Math.PI/2;yard.position.set(0,0.012,0.6);yard.receiveShadow=true;this.group.add(yard);
    // jalan tanah berkelok menuruni bukit (foreground kanan)
    const path=new THREE.Mesh(new THREE.PlaneGeometry(2.6,18),
      new THREE.MeshLambertMaterial({map:noiseTex("#a8895f","#7d6547",3000,8)}));
    path.rotation.x=-Math.PI/2;path.position.set(3.1,0.02,3.5);path.rotation.z=0.22;path.receiveShadow=true;this.group.add(path);
    // cincin perbukitan Seribu Bukit: lapis jauh biru-hijau + lapis dekat hijau
    const hillCols=[0x5d84a8,0x6d97b5,0x5f8a5c,0x6f9a5c];
    const hills:[number,number,number,number,number][]=[
      [-13,-26,13,6.5,0],[2,-29,16,8,1],[15,-25,12,6,0],
      [-10,-19,10,4.2,2],[9,-20,11,4.8,3],[0,-22,12,5.2,2],
      [-17,-10,9,4.5,3],[17,-11,9,4.2,2],[-19,2,8,3.6,2],[19,1,8,3.8,3]];
    for(const [hx,hz,hr,hh,ci] of hills){
      const hill=new THREE.Mesh(new THREE.SphereGeometry(hr,20,12),
        new THREE.MeshLambertMaterial({color:hillCols[ci]}));
      hill.scale.set(1.35,hh/hr,0.72);hill.position.set(hx,-0.4,hz);this.group.add(hill);
    }
    const cloudM=mat(0xffffff,1);
    for(const [cx,cy,cz] of[[-7,8.5,-22],[5,9.5,-25],[11,7.8,-20]] as const){
      const cl=new THREE.Group();
      cl.add(sph(1.3,cloudM,0,0,0,1.4,0.55,0.8),sph(0.95,cloudM,1.1,0.18,0,1.3,0.6,0.8),sph(0.85,cloudM,-1.1,0.1,0,1.25,0.55,0.8));
      cl.traverse(o=>{o.castShadow=false;});cl.position.set(cx,cy,cz);cl.userData.x0=cx;
      this.clouds.push(cl);this.group.add(cl);
    }
    // rumah gadang utama + teras bengkel terbuka
    this.house=rumahGadang(6.6);
    this.house.position.set(-0.7,0,-6.6);this.group.add(this.house);
    const porch=new THREE.Group();
    porch.add(box(6.9,0.13,1.7,woodM(0x8a6844),0,2.62,0));
    for(const px of[-3.2,3.2])porch.add(cyl(0.07,0.07,2.6,woodM(),px,1.3,0.72,10));
    porch.position.set(-0.7,0,-4.35);this.group.add(porch);
    // papan nama TENUN UNGGAN (muncul beat akhir)
    const signM=new THREE.MeshStandardMaterial({map:signTex("TENUN UNGGAN","#6e1423","#ffe9b8","NAGARI UNGGAN · SIJUNJUNG"),roughness:0.8});
    this.sign.add(box(3.2,0.80,0.09,signM,0,0,0));
    this.sign.add(box(3.4,0.12,0.12,woodM(),0,0.46,0));
    this.sign.position.set(-0.7,3.02,-4.28);this.group.add(this.sign);
    // rumah tetangga bergonjong kecil
    for(const [hx,hz,ry] of[[-8.4,-4.8,0.5],[8.1,-5.4,-0.45]] as const){
      const h=rumahGadang(3.6);h.position.set(hx,0,hz);h.rotation.y=ry;this.neighbors.add(h);
    }
    this.group.add(this.neighbors);
    // jemuran/pajangan kain songket di teras (muncul bersama usaha berkembang)
    const line=tubeBetween(V3(-3.6,2.45,-3.55),V3(2.2,2.45,-3.62),0.012,mat(0x6d5c48,1));
    this.clothLine.add(line);
    for(let i=0;i<4;i++){
      const hang=clothPiece(0.78,1.05);
      hang.name="hangCloth";
      hang.position.set(-3.05+i*1.45,1.90,-3.58);
      this.clothLine.add(hang);
    }
    this.group.add(this.clothLine);
    // pagar bambu + pohon lapis
    const fenceM=woodM(0xa8895a);
    for(let i=0;i<15;i++){
      const fx=-7+i*1.0;if(fx>1.6&&fx<4.6)continue;
      this.group.add(cyl(0.045,0.045,0.95,fenceM,fx,0.48,7.4,8));
    }
    this.group.add(tubeBetween(V3(-7,0.78,7.4),V3(1.6,0.78,7.4),0.035,fenceM));
    this.group.add(tubeBetween(V3(4.6,0.78,7.4),V3(7.2,0.78,7.4),0.035,fenceM));
    const trees:[number,number,number,number][]=[[-5.6,-2.6,1.2,1],[5.4,-2.9,1.1,2],[-4.6,2.6,0.9,3],
      [5.6,1.9,0.85,4],[-7.6,0.4,1.3,5],[7.8,0.0,1.25,6],[-3.4,-9.2,1.4,7],[3.8,-9.4,1.3,8]];
    for(const [tx,tz,ts,sd] of trees){const tr=tree(tx,tz,ts,sd);this.canopies.push(tr);this.group.add(tr);}
    const r=rnd(77);
    for(let i=0;i<56;i++){
      const gx=(r()-0.5)*13,gz=2.2+r()*3.4;if(Math.abs(gx-3.1)<1.6)continue;
      const tuft=new THREE.Mesh(new THREE.ConeGeometry(0.065+r()*0.04,0.15+r()*0.10,7),
        new THREE.MeshLambertMaterial({color:i%2?0x4c7a3e:0x3e6b34,emissive:0x16300f,emissiveIntensity:0.3}));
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
    for(let i=0;i<22;i++){
      const gx=(r()-0.5)*12,gz=0.8+r()*5.0;if(Math.abs(gx-3.1)<1.7)continue;
      const patch=cyl(0.32+r()*0.42,0.38+r()*0.42,0.03,
        new THREE.MeshLambertMaterial({map:noiseTex(i%2?"#7d8f52":"#8a9a5c","#66784a",1800,3)}),gx,0.028,gz,11);
      patch.castShadow=false;this.group.add(patch);
    }
    for(const [px,pz] of[[-3.3,1.9],[3.9,1.6],[-3.7,-0.6],[4.1,-1.1],[-2.9,3.4],[3.5,3.8]] as const){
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
    const benchFg=new THREE.Group();
    benchFg.add(box(1.5,0.08,0.42,woodM(0x8a6844),0,0.46,0));
    benchFg.add(box(1.5,0.08,0.10,woodM(0x8a6844),0,0.82,-0.20));
    for(const sx of[1,-1]){benchFg.add(box(0.08,0.46,0.38,woodM(),sx*0.62,0.23,0));
      benchFg.add(box(0.08,0.44,0.08,woodM(),sx*0.62,0.68,-0.20));}
    benchFg.position.set(-3.45,0,2.9);benchFg.rotation.y=0.5;this.group.add(benchFg);
    this.group.traverse(o=>{if((o as THREE.Mesh).isMesh){o.receiveShadow=true;o.castShadow=false;}});
  }
}
