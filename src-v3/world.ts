import * as THREE from "three";
import {V3,mat,box,cyl,sph,tubeBetween,canvasTex,noiseTex,bumpTex,pavingTex,woodTex,signTex,pageTex,rnd,blobShadow,envCube} from "./lib";

const BOOK_COLORS=[0xc0392b,0x2471a3,0x229954,0xd4ac0d,0x7d3c98,0xca6f1e,0x148f77,0xb03a5b,0x2e5e8c,0x935116];
export function closedBook(color:number,title="",w=0.24,h=0.34,d=0.045){
  const coverM=title?new THREE.MeshStandardMaterial({map:canvasTex(256,360,(c,cw,ch)=>{
    c.fillStyle="#"+color.toString(16).padStart(6,"0");c.fillRect(0,0,cw,ch);
    c.strokeStyle="#ffffff";c.lineWidth=8;c.strokeRect(16,16,cw-32,ch-32);
    c.fillStyle="#ffffff";c.textAlign="center";c.font="bold 44px sans-serif";
    title.split(" ").forEach((word,i)=>c.fillText(word,cw/2,120+i*54));
  }),roughness:0.75}):mat(color,0.75);
  const pages=mat(0xfff3d6,0.95),spine=mat(color,0.7);
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),[pages,spine,pages,spine,coverM,spine]);
  m.castShadow=true;m.receiveShadow=true;
  const g=new THREE.Group();g.add(m);return g;
}
export function openBook(color=0xc0392b,title="",scale=1){
  const g=new THREE.Group();
  const cover=box(0.54,0.014,0.38,mat(color,0.7),0,-0.028,0);g.add(cover);
  g.add(box(0.51,0.04,0.355,mat(0xfff6df,0.95),0,-0.002,0));
  const pageM=new THREE.MeshStandardMaterial({map:pageTex(title),roughness:0.95});
  const pageEdge=mat(0xfff3d6,0.95);
  for(const s of[1,-1]){
    const pivot=new THREE.Group();pivot.position.set(0,0,0);pivot.rotation.z=s*0.10;
    const page=new THREE.Mesh(new THREE.BoxGeometry(0.255,0.018,0.35),
      [pageEdge,pageEdge,pageM,pageEdge,pageEdge,pageEdge]);
    page.position.set(s*0.128,0.022,0);page.castShadow=true;
    pivot.add(page);g.add(pivot);
  }
  const spine=cyl(0.016,0.016,0.36,mat(color,0.7),0,-0.005,0,10);spine.rotation.x=Math.PI/2;g.add(spine);
  g.scale.setScalar(scale);return g;
}
export function bookStack(n=3,seed=1){
  const g=new THREE.Group();const r=rnd(seed);
  for(let i=0;i<n;i++){const b=closedBook(BOOK_COLORS[Math.floor(r()*10)],"",0.30,0.045,0.22);
    // closedBook w=x,h=y: untuk tumpukan rebah, putar agar sampul di atas
    b.rotation.x=0;b.position.set((r()-0.5)*0.03,i*0.048,(r()-0.5)*0.03);b.rotation.y=(r()-0.5)*0.16;g.add(b);}
  return g;
}

function tree(x:number,z:number,s=1,seed=3){
  const g=new THREE.Group();g.position.set(x,0,z);
  const trunkM=new THREE.MeshLambertMaterial({map:woodTex("#6b4a2f"),bumpMap:bumpTex(1600,2),bumpScale:0.8});
  g.add(cyl(0.13*s,0.20*s,1.9*s,trunkM,0,0.95*s,0,10));
  g.add(tubeBetween(V3(0,1.55*s,0),V3(0.34*s,2.62*s,0.10*s),0.055*s,trunkM));
  g.add(tubeBetween(V3(0,1.70*s,0),V3(-0.32*s,2.70*s,-0.08*s),0.05*s,trunkM));
  // tajuk: gumpalan icosahedron terdisplacement, daun tembus cahaya (emissive hijau)
  const r=rnd(seed);const greens=[0x3a6b3c,0x47784a,0x527f4e,0x406f42];
  const leafGeo=new THREE.IcosahedronGeometry(0.42,1);
  const pos=leafGeo.attributes.position as THREE.BufferAttribute;
  for(let i=0;i<pos.count;i++){const f=1+(r()-0.5)*0.35;
    pos.setXYZ(i,pos.getX(i)*f,pos.getY(i)*f,pos.getZ(i)*f);}
  leafGeo.computeVertexNormals();
  const leafM=new THREE.MeshLambertMaterial({color:0xffffff,
    emissive:0x1d3d1a,emissiveIntensity:0.12});
  const inst=new THREE.InstancedMesh(leafGeo,leafM,26);
  const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();
  for(let i=0;i<26;i++){
    const a=r()*Math.PI*2,rad=(0.15+r()*0.58)*s,yy=(2.45+r()*0.95)*s;
    e.set(r()*3,r()*3,r()*3);q.setFromEuler(e);
    const sc=(0.55+r()*0.65)*s;
    m4.compose(V3(Math.cos(a)*rad,yy,Math.sin(a)*rad*0.8),q,V3(sc,sc*0.85,sc));
    inst.setMatrixAt(i,m4);inst.setColorAt(i,new THREE.Color(greens[i%4]));
  }
  inst.castShadow=true;g.add(inst);return g;
}
function building(x:number,w:number,h:number,color:number,roof:number,sign="",signBg="#7a3b2e"){
  const g=new THREE.Group();g.position.set(x,0,-5.6);
  const wallM=new THREE.MeshLambertMaterial({map:noiseTex("#"+color.toString(16).padStart(6,"0"),"#000000",900,2),
    bumpMap:bumpTex(1200,2),bumpScale:0.35});
  g.add(box(w,h,2.6,wallM,0,h/2,0));
  // atap pelana: dua bidang miring bertemu bubungan mendatar sepanjang X
  for(const s of[1,-1]){const slab=box(w+0.35,0.09,1.85,mat(roof,0.92,{emissive:roof,emissiveIntensity:0.34}),0,h+0.34,s*0.68);
    slab.rotation.x=s*-0.40;slab.castShadow=true;g.add(slab);}
  g.add(box(w+0.35,0.10,0.22,mat(roof,0.92),0,h+0.68,0)); // bubungan
  const winM=new THREE.MeshStandardMaterial({color:0x9fd4e8,roughness:0.15,metalness:0.35,envMap:envCube(),envMapIntensity:1.2});
  const frameM=mat(0xf5efe0,0.8);
  const cols=Math.max(2,Math.floor(w/1.1));
  for(let i=0;i<cols;i++){const wx=-w/2+ (i+0.5)*(w/cols);
    g.add(box(0.62,0.85,0.06,frameM,wx,h*0.62,1.31));
    g.add(box(0.5,0.73,0.07,winM,wx,h*0.62,1.32));}
  g.add(box(0.85,1.7,0.08,mat(0x5a3d24,0.85),0,0.85,1.32));
  const awn=box(w*0.9,0.05,0.70,mat(roof,0.92),0,2.05,1.58);awn.rotation.x=0.22;g.add(awn);
  for(const sx of[1,-1])g.add(tubeBetween(V3(sx*w*0.40,1.52,1.30),V3(sx*w*0.40,1.98,1.86),0.022,mat(0x5a4a38,0.9)));
  if(sign){const sm=new THREE.MeshStandardMaterial({map:signTex(sign,signBg),roughness:0.8});
    g.add(box(Math.min(w*0.92,3.4),0.62,0.08,sm,0,h-0.55,1.36));}
  return g;
}
export class Street{
  group=new THREE.Group(); door:THREE.Mesh; flag:THREE.Mesh; puddle:THREE.Mesh;
  constructor(){
    const g=this.group;
    // jalan aspal (bump+roughness) + trotoar paving dua sisi + tanah belakang
    const asphalt=new THREE.MeshLambertMaterial({map:noiseTex("#4c4c52","#2e2e33",3600,14),
      bumpMap:bumpTex(4200,14),bumpScale:0.9});
    const road=new THREE.Mesh(new THREE.PlaneGeometry(44,5.4),asphalt);
    road.rotation.x=-Math.PI/2;road.position.set(0,0,0.1);road.receiveShadow=true;g.add(road);
    const paveM=new THREE.MeshLambertMaterial({map:pavingTex(),bumpMap:bumpTex(2000,8),bumpScale:0.5});
    for(const [z,d] of[[4.60,4.0],[-3.35,1.5]] as const){
      const sw=new THREE.Mesh(new THREE.PlaneGeometry(44,d),paveM);
      sw.rotation.x=-Math.PI/2;sw.position.set(0,0.045,z);sw.receiveShadow=true;g.add(sw);
      g.add(box(44,0.09,0.14,mat(0x9a8d76,0.95),0,0.045,z+(z>0?-d/2:d/2)));
    }
    const grass=new THREE.Mesh(new THREE.PlaneGeometry(44,7),
      new THREE.MeshLambertMaterial({map:noiseTex("#5d8f46","#3f6b2e",3000,12)}));
    grass.rotation.x=-Math.PI/2;grass.position.set(0,-0.01,-7.6);grass.receiveShadow=true;g.add(grass);
    // marka jalan putus-putus
    const markM=mat(0xf5f0dc,0.85);
    for(let x=-20;x<21;x+=2.2)g.add(box(1.15,0.012,0.13,markM,x,0.008,-1.55));
    // genangan reflektif + caustics samar (foreground)
    const pudM=new THREE.MeshStandardMaterial({color:0x8fc8e8,roughness:0.05,metalness:0.55,envMap:envCube(),envMapIntensity:1.6,transparent:true,opacity:0.9});
    this.puddle=new THREE.Mesh(new THREE.CircleGeometry(0.62,26),pudM);
    this.puddle.rotation.x=-Math.PI/2;this.puddle.position.set(3.6,0.012,2.15);this.puddle.scale.set(1.15,0.55,1);g.add(this.puddle);
    const caus=new THREE.Mesh(new THREE.RingGeometry(0.34,0.55,26),
      new THREE.MeshBasicMaterial({color:0xdff4ff,transparent:true,opacity:0.35,depthWrite:false}));
    caus.rotation.x=-Math.PI/2;caus.position.set(3.6,0.02,2.15);caus.scale.set(1.15,0.55,1);g.add(caus);
    // deretan bangunan variatif
    g.add(building(-12.5,4.4,3.6,0xf2d8a7,0x9c5f45,"WARUNG KOPI","#6d4c2f"));
    g.add(building(-8.6,3.6,3.1,0xdcebc8,0x84543c));           // rumah hero
    g.add(building(-1.8,4.6,4.1,0xf6e3c5,0x92503c,"TOKO BUKU","#24506e"));
    g.add(building(2.2,3.8,3.4,0xcfe4f2,0x6f5a44,"PASAR","#2e6b46"));
    g.add(building(12.6,4.6,3.9,0xf2cfc0,0x8f5741,"KANTOR POS","#7a3b2e"));
    // sekolah: gerbang + papan
    const sch=new THREE.Group();sch.position.set(-5.0,0,-4.4);
    sch.add(building(0,4.8,3.8,0xfff2cf,0x9c5f45,"SEKOLAH","#24506e"));
    sch.children[0].position.z=-1.2;
    for(const sx of[1,-1]){sch.add(box(0.34,2.3,0.34,mat(0xe8dcc0,0.9),sx*1.5,1.15,0.9));
      sch.add(box(0.48,0.14,0.48,mat(0x9c5f45,0.88),sx*1.5,2.37,0.9));}
    const gateSign=new THREE.MeshStandardMaterial({map:signTex("SEKOLAH DASAR","#24506e"),roughness:0.8});
    sch.add(box(3.3,0.55,0.08,gateSign,0,2.55,0.9));
    for(let i=0;i<9;i++)sch.add(cyl(0.025,0.025,1.15,mat(0x3a5a78,0.5),-1.3+i*0.325,0.58,0.9,8));
    sch.add(box(2.9,0.06,0.05,mat(0x3a5a78,0.5),0,1.12,0.9));
    g.add(sch);
    // perpustakaan gedung megah (x=8.2): kolom, tangga, papan
    const lib=new THREE.Group();lib.position.set(8.2,0,-5.4);
    const libWall=new THREE.MeshLambertMaterial({map:noiseTex("#f4ecd8","#cbbfa2",800,2),bumpMap:bumpTex(900,2),bumpScale:0.3});
    lib.add(box(5.6,4.6,2.8,libWall,0,2.3,0));
    for(const s of[1,-1]){const slab=box(6.0,0.10,2.0,mat(0x8c6a4a,0.92),0,4.92,s*0.78);
      slab.rotation.x=s*-0.34;slab.castShadow=true;lib.add(slab);}
    lib.add(box(6.0,0.11,0.24,mat(0x7d5f42,0.92),0,5.24,0));
    for(let i=0;i<5;i++){const cx=-2.2+i*1.1;
      lib.add(cyl(0.17,0.20,3.5,mat(0xfbf6e8,0.75),cx,1.95,1.75,14));
      lib.add(box(0.46,0.18,0.46,mat(0xe8dcc0,0.85),cx,3.78,1.75));}
    lib.add(box(5.9,0.35,1.1,mat(0xe8dcc0,0.9),0,3.95,1.55));
    const libSign=new THREE.MeshStandardMaterial({map:signTex("PERPUSTAKAAN","#5a4632"),roughness:0.8});
    lib.add(box(4.4,0.7,0.09,libSign,0,4.35,1.48));
    lib.add(box(1.3,2.5,0.1,mat(0x4a3421,0.7),0,1.25,1.42));
    for(let i=0;i<3;i++)lib.add(box(3.4-i*0.5,0.14,0.55,mat(0xd8cbb0,0.95),0,0.07+i*0.14,2.15-i*0.28));
    g.add(lib);
    // pintu rumah hero (bisa membuka)
    this.door=box(0.85,1.7,0.07,mat(0x6d4a2a,0.85),-8.6,0.85,-4.24);g.add(this.door);
    // Tugu Pal Putih: obelisk putih berundak + ujung emas, latar tengah-kiri
    const tugu=new THREE.Group();tugu.position.set(-2.2,0,-12.5);tugu.scale.setScalar(1.18);
    const white=new THREE.MeshLambertMaterial({map:noiseTex("#f7f4ec","#d8d2c2",600,2)});
    tugu.add(box(3.4,0.5,3.4,mat(0xb9ac92,0.95),0,0.25,0));
    tugu.add(box(2.5,0.5,2.5,white,0,0.75,0));
    tugu.add(cyl(0.85,1.15,0.9,white,0,1.45,0,8));
    tugu.add(cyl(0.16,0.62,6.4,white,0,5.1,0,8));
    tugu.add(cyl(0.02,0.20,0.85,new THREE.MeshStandardMaterial({color:0xe8b83a,roughness:0.3,metalness:0.8,envMap:envCube(),envMapIntensity:1.4}),0,8.7,0,8));
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2;
      tugu.add(cyl(0.035,0.035,0.75,mat(0x3a3a3a,0.6),Math.cos(a)*2.1,0.38,Math.sin(a)*2.1,8));}
    g.add(tugu);
    // pohon sepanjang trotoar jauh + planter foreground rendah
    const treeX=[-11,-6.8,-3.2,0.6,4.6,6.2,11,14];
    treeX.forEach((x,i)=>g.add(tree(x,-3.55,0.98+(i%3)*0.12,i*3+2)));
    // tiang lampu + tiang listrik + kabel
    const poleM=mat(0x3c4148,0.55);
    for(const x of[-9.5,-2.5,3.5,9.5]){
      g.add(cyl(0.05,0.07,3.6,poleM,x,1.8,-2.75,10));
      g.add(tubeBetween(V3(x,3.55,-2.75),V3(x,3.75,-2.05),0.035,poleM));
      g.add(sph(0.11,new THREE.MeshStandardMaterial({color:0xfff2c0,roughness:0.3,emissive:0xffe9a8,emissiveIntensity:0.25}),x,3.72,-2.0));
    }
    for(const x of[-13,-6,1,8,15]){
      g.add(cyl(0.07,0.09,5.2,mat(0x5a4a38,0.95),x,2.6,-4.1,10));
      g.add(box(1.5,0.09,0.09,mat(0x5a4a38,0.95),x,4.95,-4.1));
    }
    const wirePts:number[]=[];
    for(const zoff of[-0.6,0,0.6])for(let i=0;i<4;i++){
      const x0=-13+i*7,x1=x0+7;
      for(let s=0;s<8;s++){const t0=s/8,t1=(s+1)/8;
        const sag=(t:number)=>4.95-Math.sin(t*Math.PI)*0.42;
        wirePts.push(x0+(x1-x0)*t0,sag(t0),-4.1+zoff,x0+(x1-x0)*t1,sag(t1),-4.1+zoff);}
    }
    const wireGeo=new THREE.BufferGeometry();
    wireGeo.setAttribute("position",new THREE.Float32BufferAttribute(wirePts,3));
    g.add(new THREE.LineSegments(wireGeo,new THREE.LineBasicMaterial({color:0x222222})));
    // lapak pasar (x=4.2): meja, peti sayur, payung bertiang ke tanah
    const stall=new THREE.Group();stall.position.set(4.2,0,-3.15);
    const woodM=new THREE.MeshLambertMaterial({map:woodTex(),bumpMap:bumpTex(1400,2),bumpScale:0.6});
    stall.add(box(2.0,0.09,0.95,woodM,0,0.86,0));
    for(const [lx,lz] of[[-0.9,-0.4],[0.9,-0.4],[-0.9,0.4],[0.9,0.4]] as const)
      stall.add(box(0.09,0.86,0.09,woodM,lx,0.43,lz));
    const veg=[0xe67e22,0x27ae60,0xc0392b,0xf1c40f];
    for(let i=0;i<4;i++){const cx=-0.72+i*0.48;
      stall.add(box(0.42,0.20,0.6,woodM,cx,1.0,0));
      for(let j=0;j<5;j++)stall.add(sph(0.085,mat(veg[i],0.7),cx-0.13+(j%3)*0.13,1.14,-0.16+Math.floor(j/3)*0.3));}
    stall.add(cyl(0.035,0.045,2.5,mat(0x6b4a2f,0.9),0.75,1.25,-0.25,10));
    const umb=new THREE.Mesh(new THREE.ConeGeometry(1.55,0.5,14,1,true),
      new THREE.MeshStandardMaterial({color:0xb85a4a,roughness:0.9,side:THREE.DoubleSide}));
    umb.position.set(0.75,2.62,-0.25);umb.castShadow=true;stall.add(umb);
    stall.add(cyl(0.30,0.24,0.4,woodM,-1.25,0.2,0.35,12));
    g.add(stall);
    // bendera merah putih di sekolah
    g.add(cyl(0.03,0.04,4.4,mat(0xd8d8d8,0.4),-3.1,2.2,-3.6,10));
    const flagTex=canvasTex(128,86,(c,w,h)=>{c.fillStyle="#d92323";c.fillRect(0,0,w,h/2);
      c.fillStyle="#ffffff";c.fillRect(0,h/2,w,h/2);});
    const flagGeo=new THREE.PlaneGeometry(0.82,0.55,10,4);
    const fp=flagGeo.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<fp.count;i++){const x=fp.getX(i);fp.setZ(i,Math.sin((x+0.52)*5.2)*0.07*((x+0.52)/1.05));}
    flagGeo.computeVertexNormals();
    this.flag=new THREE.Mesh(flagGeo,new THREE.MeshStandardMaterial({map:flagTex,side:THREE.DoubleSide,roughness:0.9}));
    this.flag.position.set(-2.66,4.05,-3.6);this.flag.castShadow=true;g.add(this.flag);
    // awan gumpalan + bukit jauh
    const cloudM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true});
    const r=rnd(23);
    for(let i=0;i<7;i++){const cl=new THREE.Group();cl.position.set(-16+i*5.2,8.6+r()*2.2,-17-r()*5);
      for(let j=0;j<5;j++)cl.add(sph(0.9+r()*0.8,cloudM,(j-2)*0.85,r()*0.4,0,1.25,0.62,0.9));
      cl.traverse(o=>{o.castShadow=false;});g.add(cl);}
    for(const [x,s] of[[-13,7],[10,9]] as const){
      const hill=new THREE.Mesh(new THREE.ConeGeometry(s,s*0.42,20),
        new THREE.MeshStandardMaterial({color:0x7fa8c9,roughness:1,flatShading:true}));
      hill.position.set(x,s*0.2,-24);g.add(hill);
    }
  }
}

// ---------- BECAK PUSTAKA ----------
// Sumbu lokal: depan +X (penumpang), pengayuh di belakang -X. Roda menapak y=0.
export class Becak{
  group=new THREE.Group();
  private wheelF1:THREE.Group;private wheelF2:THREE.Group;private wheelR:THREE.Group;
  private crank:THREE.Group; rackGroup=new THREE.Group(); papanSide:THREE.Mesh;
  private papanFront:THREE.Mesh; electricG=new THREE.Group(); lamp:THREE.Mesh;
  pullBooks:THREE.Group[]=[]; // 4 buku berlabel di rak yang bisa ditarik keluar
  constructor(){
    const g=this.group;
    const paint=new THREE.MeshStandardMaterial({color:0x2e6f61,roughness:0.42,metalness:0.25,envMap:envCube(),envMapIntensity:1.1});
    const paint2=new THREE.MeshStandardMaterial({color:0xc79a52,roughness:0.5,metalness:0.15,envMap:envCube(),envMapIntensity:0.9});
    const chrome=new THREE.MeshStandardMaterial({color:0xaeb8be,roughness:0.35,metalness:0.7,envMap:envCube(),envMapIntensity:1.3});
    const woodM=new THREE.MeshLambertMaterial({map:woodTex("#7d5230"),bumpMap:bumpTex(1500,2),bumpScale:0.6});
    const vinyl=new THREE.MeshStandardMaterial({color:0x7a2e35,roughness:0.55,bumpMap:bumpTex(2200,3),bumpScale:0.35});
    // jok penumpang + sandaran
    g.add(box(0.58,0.14,1.06,vinyl,0.55,0.68,0));
    g.add(box(0.62,0.30,1.10,paint,0.55,0.47,0));
    const back=box(0.13,0.62,1.06,vinyl,0.22,1.02,0);back.rotation.z=0.10;g.add(back);
    // panel samping + papan nama (tidak kepotong: di tengah panel)
    for(const s of[1,-1]){
      g.add(box(1.22,0.52,0.05,paint,0.55,0.52,s*0.565));
      g.add(box(1.22,0.07,0.06,paint2,0.55,0.80,s*0.565));
    }
    const papanM=new THREE.MeshStandardMaterial({map:signTex("BECAK PUSTAKA","#fdf6e0","#14524a","GRATIS • BOLEH PINJAM"),roughness:0.6});
    this.papanSide=box(1.10,0.32,0.03,papanM,0.52,0.90,0.60);g.add(this.papanSide);
    const papanBack=box(1.10,0.32,0.03,papanM,0.52,0.90,-0.60);papanBack.rotation.y=Math.PI;g.add(papanBack);
    // pijakan kaki + papan depan
    g.add(box(0.42,0.06,1.02,mat(0x3a3a3a,0.8),1.02,0.27,0));
    g.add(box(0.06,0.42,1.02,paint,1.20,0.48,0));
    this.papanFront=box(0.03,0.30,0.88,papanM,1.24,0.50,0);g.add(this.papanFront);
    // sandaran lengan penumpang
    for(const s of[1,-1]){
      g.add(tubeBetween(V3(0.30,0.95,s*0.55),V3(0.92,0.95,s*0.55),0.028,chrome));
      g.add(tubeBetween(V3(0.92,0.95,s*0.55),V3(0.98,0.62,s*0.55),0.025,chrome));
    }
    // kanopi TERLIPAT rendah di belakang sandaran: gulungan kain + lengan pendek miring
    for(const s of[1,-1])
      g.add(tubeBetween(V3(0.20,0.82,s*0.52),V3(0.06,1.34,s*0.52),0.022,chrome));
    const canopy=cyl(0.085,0.085,0.98,new THREE.MeshStandardMaterial({color:0xe3d3ae,roughness:0.94,bumpMap:bumpTex(1800,3),bumpScale:0.4}),0.06,1.36,0,14);
    canopy.rotation.x=Math.PI/2;canopy.castShadow=true;g.add(canopy);
    for(const s of[1,-1]){const strap=new THREE.Mesh(new THREE.TorusGeometry(0.088,0.014,8,18),mat(0x6b5a43,0.9));
      strap.position.set(0.06,1.36,s*0.30);g.add(strap);}
    // rangka ke pengayuh
    g.add(tubeBetween(V3(0.30,0.45,0.30),V3(-0.72,0.42,0.10),0.035,paint));
    g.add(tubeBetween(V3(0.30,0.45,-0.30),V3(-0.72,0.42,-0.10),0.035,paint));
    g.add(tubeBetween(V3(-0.72,0.42,0),V3(-1.05,0.36,0),0.035,paint));
    g.add(tubeBetween(V3(-0.72,0.42,0),V3(-0.74,0.98,0),0.032,paint)); // tiang sadel
    g.add(box(0.30,0.07,0.24,vinyl,-0.74,1.02,0)); // sadel
    g.add(tubeBetween(V3(-0.48,0.40,0),V3(-0.26,1.12,0),0.032,paint)); // tiang setang nempel rangka
    g.add(tubeBetween(V3(-0.26,1.14,-0.30),V3(-0.26,1.14,0.30),0.026,chrome)); // setang
    for(const s of[1,-1]){const grip=cyl(0.035,0.035,0.14,mat(0x2b2b2b,0.8),-0.26,1.14,s*0.27,10);
      grip.rotation.x=Math.PI/2;g.add(grip);}
    // bel + lampu depan
    g.add(sph(0.045,chrome,-0.26,1.20,0.14,1,0.7,1));
    this.lamp=cyl(0.07,0.09,0.12,chrome,1.28,0.78,0,12);this.lamp.rotation.z=Math.PI/2;g.add(this.lamp);
    // roda: ban torus + jari-jari + hub; pusat y = jari-jari (menapak)
    const mkWheel=(r:number)=>{
      const w=new THREE.Group();
      const tire=new THREE.Mesh(new THREE.TorusGeometry(r-0.035,0.038,10,28),mat(0x232323,0.92));
      tire.castShadow=true;w.add(tire);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(r-0.075,0.016,8,28),chrome);w.add(rim);
      for(let i=0;i<6;i++){const a=i*Math.PI/3;
        w.add(tubeBetween(V3(Math.cos(a)*(r-0.08),Math.sin(a)*(r-0.08),0),
          V3(-Math.cos(a)*(r-0.08),-Math.sin(a)*(r-0.08),0),0.008,chrome,5));}
      const hub=cyl(0.045,0.045,0.09,chrome,0,0,0,10);hub.rotation.x=Math.PI/2;w.add(hub);
      return w;
    };
    this.wheelF1=mkWheel(0.36);this.wheelF1.position.set(0.80,0.36,0.60);
    this.wheelF2=mkWheel(0.36);this.wheelF2.position.set(0.80,0.36,-0.60);
    this.wheelR=mkWheel(0.38);this.wheelR.position.set(-1.06,0.38,0);
    g.add(this.wheelF1,this.wheelF2,this.wheelR);
    for(const s of[1,-1]){ // garpu roda depan + spatbor
      g.add(tubeBetween(V3(0.55,0.72,s*0.50),V3(0.80,0.36,s*0.60),0.026,paint));
      const fender=new THREE.Mesh(new THREE.TorusGeometry(0.40,0.035,8,18,Math.PI*0.85),paint2);
      fender.position.set(0.80,0.36,s*0.60);fender.rotation.z=Math.PI*0.08;fender.scale.set(1,1,1.6);
      fender.castShadow=true;g.add(fender);
    }
    const fenderR=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.035,8,18,Math.PI*0.8),paint2);
    fenderR.position.set(-1.06,0.38,0);fenderR.rotation.z=Math.PI*0.1;fenderR.scale.set(1,1,1.6);g.add(fenderR);
    // engkol pedal
    this.crank=new THREE.Group();this.crank.position.set(-0.72,0.42,0);
    for(const s of[1,-1]){
      this.crank.add(tubeBetween(V3(0,0,s*0.10),V3(0.17*s,0,s*0.16),0.02,chrome));
      this.crank.add(box(0.20,0.035,0.11,mat(0x2b2b2b,0.85),0.17*s,0,s*0.19));
    }
    g.add(this.crank);
    // RAK BUKU di belakang sandaran jok: dua papan, buku berdiri menapak papan
    const rack=this.rackGroup;
    for(const y of[0.82,1.14])rack.add(box(0.26,0.045,1.0,woodM,0.02,y,0));
    for(const s of[1,-1])rack.add(box(0.26,0.72,0.045,woodM,0.02,1.0,s*0.50));
    rack.add(box(0.04,0.72,1.0,woodM,0.145,1.0,0)); // punggung rak nempel sandaran
    const r=rnd(5);
    const labels=["CERITA ANAK","SEJARAH","PENDIDIKAN","ORANG SUKSES"];
    for(let shelf=0;shelf<2;shelf++){
      const baseY=shelf===0?0.845:1.165;let z=-0.44;
      let idx=0;
      while(z<0.40){
        const thick=0.038+r()*0.022,hgt=0.24+r()*0.05;
        const isPull=shelf===1&&idx%3===1&&this.pullBooks.length<4;
        const b=isPull?closedBook(BOOK_COLORS[this.pullBooks.length*2+1],labels[this.pullBooks.length],0.17,0.28,0.05)
          :closedBook(BOOK_COLORS[Math.floor(r()*10)],"",0.16,hgt,thick);
        // buku berdiri: sampul menghadap -X (pengayuh), alas tepat di papan rak
        b.rotation.y=-Math.PI/2;
        b.position.set(0.02,baseY+(isPull?0.14:hgt/2),z+thick/2);
        if(isPull)this.pullBooks.push(b);
        rack.add(b);z+=thick+0.006;idx++;
      }
    }
    // peti buku rebah di bawah rak
    rack.add(box(0.34,0.26,0.7,woodM,-0.02,0.42,0));
    const stack=bookStack(3,11);stack.position.set(-0.02,0.56,0);rack.add(stack);
    g.add(rack);
    // versi listrik: baterai di bawah sadel, hub motor, kabel
    this.electricG.add(box(0.42,0.26,0.30,new THREE.MeshStandardMaterial({color:0x2c3e50,roughness:0.45,metalness:0.3}),-0.72,0.68,0));
    const battSign=new THREE.MeshStandardMaterial({map:signTex("LISTRIK","#f2c230","#222222"),roughness:0.6});
    this.electricG.add(box(0.34,0.16,0.02,battSign,-0.72,0.68,0.16));
    const motor=cyl(0.11,0.11,0.13,mat(0x3a3f46,0.4),-1.06,0.38,0,14);motor.rotation.x=Math.PI/2;
    this.electricG.add(motor);
    this.electricG.add(tubeBetween(V3(-0.72,0.58,0.08),V3(-1.02,0.42,0.05),0.018,mat(0x1c1c1c,0.7)));
    this.electricG.visible=false;g.add(this.electricG);
    const blob=blobShadow(1.35,0.30);blob.scale.set(1.25,0.62,1);blob.position.set(0,0.012,0);g.add(blob);
  }
  setState(x:number,z:number,rotY:number,wheelAngle:number,opts:{rack?:boolean;papan?:boolean;electric?:boolean;pull?:number[]}={}){
    this.group.position.set(x,0,z);this.group.rotation.y=rotY;
    for(const w of[this.wheelF1,this.wheelF2,this.wheelR])w.rotation.z=-wheelAngle;
    this.crank.rotation.z=-wheelAngle*0.9;
    this.rackGroup.visible=opts.rack??true;
    this.papanSide.visible=opts.papan??true;this.papanFront.visible=opts.papan??true;
    this.electricG.visible=opts.electric??false;
    (this.lamp.material as THREE.MeshStandardMaterial).emissive=new THREE.Color(opts.electric?0xffedb0:0x000000);
    (this.lamp.material as THREE.MeshStandardMaterial).emissiveIntensity=opts.electric?0.9:0;
    // buku rak ditarik keluar ke arah -X oleh tangan hero (kontak punggung buku)
    this.pullBooks.forEach((b,i)=>{const p=opts.pull?.[i]??0;b.position.x=0.02-p*0.13;});
  }
  // titik lokal becak -> dunia
  toWorld(lx:number,ly:number,lz:number){
    const {x,z}=this.group.position;const rot=this.group.rotation.y;
    const c=Math.cos(rot),s=Math.sin(rot);
    return V3(x+lx*c+lz*s,ly,z-lx*s+lz*c);
  }
}
