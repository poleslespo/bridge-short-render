import * as THREE from "three";
import {V3,mat,box,cyl,sph,signTex,canvasTex,clamp,lerp,smooth,phase,blobShadow} from "./lib";
import {Person,Pose} from "./people";
import {Yard,rootPiece,rootPile,faceStatue,animalStatue,rootTable,rootChair,rootLamp,setLamp,
  workbench,crate,pickup,phoneProp,sandBlock,forestSet,hammerProp,pedestal} from "./world";
import {beatLocal} from "./timing";
import {LIP_OPEN,LIP_W} from "./lipsync";

const fwd=(r:number)=>V3(Math.sin(r),0,Math.cos(r));
const side=(r:number)=>V3(Math.cos(r),0,-Math.sin(r));
const at=(x:number,y:number,z:number,r:number,f:number,s:number)=>{
  const fv=fwd(r),sv=side(r);return V3(x+fv.x*f+sv.x*s,y,z+fv.z*f+sv.z*s);};
const eyeAt=(f:number,off=0)=>((f+off)%127<4?0.12:1);
const heading=(dx:number,dz:number)=>Math.atan2(dx,dz);
// easing kamera: kecepatan tidak pernah nol (bukan smoothstep berhenti di ujung)
const camEase=(u:number)=>0.52*u+0.48*smooth(u);

// Peta kamera v2: tiap beat jenis+arah beda dari tetangga, jarak sedang
// (tokoh 45-60% tinggi frame: dist 4.3-5.3; CU benda 3.9-4.3; wide 8-9.2).
// [jenis, az0,az1, dist0,dist1, h0,h1, tx0,tx1, ty0,ty1]
export const CAM:[string,number,number,number,number,number,number,number,number,number,number][]=[
 ["track-push rendah",34,12,6.25,5.55,1.15,1.4,-0.55,0.1,1.08,1.12],      //1 ikuti pikul masuk
 ["arc-pull",-34,-6,5.15,5.85,1.7,1.95,-0.2,0.1,1.05,1.0],               //2 perkenalan orbit
 ["push rendah hutan",-16,18,6.05,5.15,1.05,1.35,-0.35,0.0,0.8,0.95],    //3 masuk hutan jongkok
 ["track pan kanan",30,8,5.75,5.35,1.6,1.4,-0.6,0.45,1.0,1.0],           //4 bawa pulang
 ["crane-up pull",-26,-2,5.25,6.05,1.35,2.25,0.0,0.15,0.95,1.15],        //5 tumpukan tumbuh
 ["arc kiri",24,-8,5.85,5.35,1.75,1.5,0.1,-0.1,1.0,1.0],                 //6 warga mengelilingi
 ["push samping",-38,-14,5.85,5.15,1.45,1.3,0.25,-0.2,0.95,1.0],         //7 kayu bakar
 ["orbit CU lekuk",20,52,4.95,4.60,1.55,1.45,0.0,0.0,1.15,1.2],         //8 periksa lekuk
 ["push OTS amplas",-24,-4,5.65,5.00,1.85,1.6,0.05,0.15,1.0,1.05],      //9 amplas
 ["pan ilustrasi",14,34,5.95,5.45,1.9,1.7,-0.35,0.35,1.25,1.3],          //10 lingkaran tahun
 ["arc-pull wajah",-30,-4,5.15,5.90,1.5,1.8,0.1,0.2,1.05,1.1],          //11 patung wajah
 ["track rendah anak",26,2,5.75,5.25,1.05,1.3,0.45,0.0,0.85,0.9],        //12 patung binatang
 ["pull arc furnitur",-18,10,5.15,5.95,1.6,1.9,0.0,0.15,0.95,1.0],       //13 meja kursi lampu
 ["crane-up patung",32,8,5.55,6.05,1.4,2.5,0.15,0.25,1.0,1.35],          //14 patung besar
 ["tilt-up papan",-22,-4,6.35,5.80,1.2,1.95,0.0,0.0,1.05,1.38],         //15 pasang papan
 ["track lateral pajangan",16,-14,5.85,5.55,1.7,1.55,-0.65,0.65,1.0,1.0],//16 berjejer
 ["pull arc ragu",-12,16,5.15,6.15,1.55,1.95,-0.15,0.2,1.0,1.0],         //17 diragukan
 ["track-in pengunjung",36,12,6.05,5.25,1.7,1.5,0.6,0.0,1.0,1.05],       //18 memesan
 ["orbit handphone",-34,-2,5.55,5.10,1.8,1.6,0.1,-0.05,1.1,1.15],       //19 media sosial
 ["track pickup",22,-8,6.55,5.95,1.6,1.5,-0.35,0.45,1.02,1.05],           //20 muat+jalan
 ["push tilt globe",-16,8,6.05,5.35,1.6,2.15,0.0,0.2,1.2,1.45],          //21 ekspor
 ["arc CU lampu",30,4,5.35,4.90,1.6,1.45,0.15,0.05,1.05,1.1],           //22 pembeli asing
 ["track pekerja",-30,-2,5.95,5.45,1.75,1.55,-0.5,0.45,1.0,1.0],         //23 pengejek kerja
 ["pull arc bengkel",18,-10,5.35,6.25,1.6,2.05,0.0,0.1,0.95,1.05],       //24 puluhan pekerja
 ["push OTS belajar",-22,2,5.65,5.05,1.85,1.6,0.0,0.1,1.0,1.05],         //25 belajar memoles
 ["crane-pull wisata",-14,14,7.10,9.10,2.2,3.15,0.0,0.0,1.05,1.15],        //26 wisata wide
 ["arc tilt Gumitir",20,-12,9.10,8.40,2.9,3.4,0.0,-0.2,1.15,1.5],        //27 kaki gunung
 ["track antre",-32,-6,6.05,5.35,1.7,1.5,0.55,-0.1,1.0,1.0],            //28 dicari orang
 ["push rendah tumbang",28,2,5.95,5.15,1.1,1.4,0.1,-0.15,0.85,1.0],      //29 kayu tumbang
 ["push CU hidup lagi",-18,6,5.55,4.85,1.7,1.5,0.0,0.15,1.05,1.1],       //30 amplas->lampu
 ["arc salaman",24,-4,5.75,5.25,1.65,1.5,0.0,0.0,1.05,1.05],             //31 salaman
 ["crane-pull kampung",-16,12,6.00,9.30,2.0,3.2,0.0,0.0,1.0,1.15],       //32 rezeki wide
 ["push arc penutup",14,36,5.95,5.35,1.55,1.45,0.0,0.0,1.08,1.15],       //33 ornamen
];

export class Scene3d{
  root=new THREE.Group();
  private yard=new Yard();
  private forest=forestSet();
  private hero=new Person({skin:0xe8b088,shirt:0x2e7d6b,pants:0x4a4238,hat:"cap",hatColor:0x5a3d24});
  private wargaA=new Person({skin:0xdb9c72,shirt:0x8c5a2e,pants:0x37474f,hat:"peci"});
  private wargaB=new Person({skin:0xf0bd96,shirt:0xa85d72,skirt:0x5a6b8c,hat:"hijab",hatColor:0xf3e6cf});
  private pekerja=new Person({skin:0xc98a5e,shirt:0xd9a441,pants:0x3d4a3a,hat:"bucket",hatColor:0x6b5a43});
  private pekerja2=new Person({skin:0xe8b088,shirt:0x4a7591,pants:0x333a44,hat:"hair",hatColor:0x1d1d22});
  private tamu=new Person({skin:0xf0bd96,shirt:0x7d5ba6,pants:0x2c3e50,hat:"hair",hatColor:0x2c2018,glasses:true});
  private tamuB=new Person({skin:0xe8b088,shirt:0xc2744a,skirt:0x37474f,hat:"bun",hatColor:0x3a2c20});
  private anak=new Person({skin:0xf2c49b,shirt:0xd94f3d,pants:0x2e5d8c,hat:"hair",hatColor:0x2c2018,scale:0.62});
  private cast:Person[];
  private carry=rootPiece(1.25,3);
  private carry2=rootPiece(1.0,8);
  private pile=rootPile(9,9);
  private pileSmall=rootPile(4,14);
  private firewood=new THREE.Group();
  private bench=workbench(); private bench2=workbench();
  private benchRoot=rootPiece(1.15,17);
  private benchRoot2=rootPiece(0.8,23,true);
  private sand=sandBlock(); private sand2=sandBlock();
  private face=faceStatue(1.55); private faceBig=faceStatue(2.15);
  private animal=animalStatue();
  private table=rootTable(); private chair=rootChair(); private lamp=rootLamp();
  private ornaments=new THREE.Group();
  private crateA=crate("BALI"); private crateB=crate("YOGYA");
  private truck=pickup();
  private phone=phoneProp();
  private smallOrn=rootPiece(0.55,61,true);
  private fallen=new THREE.Group();
  private illust=new THREE.Group(); private illustMap=new THREE.Group();
  private hammer=hammerProp();
  private pedestal=pedestal();
  private signPosts=new THREE.Group();
  private birds=new THREE.Group();
  private dust:THREE.Mesh[]=[];
  private dirt:THREE.Mesh[]=[];
  private frame=0;
  private hemi!:THREE.HemisphereLight;
  private sun!:THREE.DirectionalLight;
  constructor(){
    this.cast=[this.hero,this.wargaA,this.wargaB,this.pekerja,this.pekerja2,this.tamu,this.tamuB,this.anak];
    const hemi=new THREE.HemisphereLight(0xcfe8ff,0x8a7a5c,0.95);this.hemi=hemi;
    const sun=new THREE.DirectionalLight(0xfff2d8,2.3);
    sun.position.set(7,11,6);sun.castShadow=true;this.sun=sun;
    sun.shadow.mapSize.set(512,512);
    sun.shadow.camera.left=-11;sun.shadow.camera.right=11;
    sun.shadow.camera.top=11;sun.shadow.camera.bottom=-11;
    sun.shadow.camera.far=34;sun.shadow.bias=-0.0006;sun.shadow.radius=4;
    this.root.add(hemi,sun,sun.target,this.yard.group,this.forest);
    for(const p of this.cast)this.root.add(p.group);
    for(let i=0;i<12;i++){
      const log=cyl(0.09,0.10,0.95,mat(0x9a7a52,0.95),0,0,0,10);
      log.rotation.z=Math.PI/2;log.rotation.y=(i%3-1)*0.14;
      log.position.set((i%3-1)*0.24,0.11+Math.floor(i/3)*0.19,(i%2)*0.12-0.06);
      this.firewood.add(log);
    }
    const fb=blobShadow(0.65,0.3);this.firewood.add(fb);
    for(let i=0;i<5;i++){
      const o=i%2?rootPiece(0.5,70+i,true):faceStatue(0.62);
      o.position.set(-1.1+i*0.55,0.02,0);o.rotation.y=(i-2)*0.22;this.ornaments.add(o);
    }
    const trunk=cyl(0.24,0.30,3.4,mat(0x7a5a3a,0.95),0,0.30,0,12);
    trunk.rotation.z=Math.PI/2;trunk.rotation.y=0.35;this.fallen.add(trunk);
    const stump=cyl(0.34,0.42,0.55,mat(0x8a6844,0.95),-1.55,0.28,-0.4,12);this.fallen.add(stump);
    const fr=rootPile(5,33);fr.position.set(1.25,0,0.55);this.fallen.add(fr);
    // tiang papan nama beat 15 (papan = yard.sign dipindah ke sini saat diangkat)
    for(const sx of[1,-1]){
      const post=cyl(0.055,0.065,2.15,mat(0x6d4c2f,0.9),sx*1.32,1.07,0,10);this.signPosts.add(post);
    }
    this.buildIllustRoot();
    this.buildIllustMap();
    // burung latar (hidup halus, bukan sparkle)
    for(let i=0;i<3;i++){
      const b=new THREE.Group();b.name="bird";
      b.add(sph(0.09,mat(0x78909c,0.8),0,0,0,1.5,0.8,0.8));
      for(const sx of[1,-1]){
        const wing=box(0.34,0.02,0.13,mat(0x546e7a,0.8),sx*0.20,0.03,0);
        wing.name=sx>0?"wingR":"wingL";b.add(wing);
      }
      b.add(sph(0.055,mat(0x37474f,0.8),0.15,0.04,0));
      this.birds.add(b);
    }
    const dustM=mat(0xd8bd8f,1);
    for(let i=0;i<16;i++){const d=sph(0.017,dustM);d.castShadow=false;this.dust.push(d);this.root.add(d);}
    const dirtM=mat(0x5d4630,1);
    for(let i=0;i<12;i++){const d=sph(0.028,dirtM);d.castShadow=false;this.dirt.push(d);this.root.add(d);}
    const props=[this.carry,this.carry2,this.pile,this.pileSmall,this.firewood,this.bench,this.bench2,
      this.benchRoot,this.benchRoot2,this.sand,this.sand2,this.face,this.faceBig,this.animal,this.table,
      this.chair,this.lamp,this.ornaments,this.crateA,this.crateB,this.truck,this.phone,this.smallOrn,
      this.fallen,this.illust,this.illustMap,this.hammer,this.pedestal,this.signPosts,this.birds];
    for(const p of props)this.root.add(p);
  }
  private panel(){
    const tex=canvasTex(64,256,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);
      gr.addColorStop(0,"#2a6d6a");gr.addColorStop(1,"#17494b");c.fillStyle=gr;c.fillRect(0,0,w,h);});
    const p=new THREE.Mesh(new THREE.PlaneGeometry(11,6.4),
      new THREE.MeshStandardMaterial({map:tex,roughness:0.95}));
    p.position.set(0,2.8,-2.4);p.receiveShadow=true;return p;
  }
  private illustFloor(g:THREE.Group){
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(12,8),
      new THREE.MeshStandardMaterial({color:0x1d5a58,roughness:0.95}));
    floor.rotation.x=-Math.PI/2;floor.position.set(0,0.04,0.6);floor.receiveShadow=true;g.add(floor);
  }
  private buildIllustRoot(){
    this.illust.add(this.panel());this.illustFloor(this.illust);
    const label=new THREE.MeshStandardMaterial({map:signTex("ILUSTRASI","#0d4a4f"),roughness:0.8});
    this.illust.add(box(1.7,0.42,0.06,label,0,3.55,-2.28));
    const ringsTex=canvasTex(512,512,(c,w,h)=>{
      c.fillStyle="#c9a06a";c.fillRect(0,0,w,h);
      for(let i=13;i>0;i--){c.strokeStyle=i%2?"#a67c48":"#8a6238";c.lineWidth=7;
        c.beginPath();c.arc(w/2,h/2,i*18,0,7);c.stroke();}
      c.fillStyle="#6d4c2f";c.beginPath();c.arc(w/2,h/2,15,0,7);c.fill();
    });
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(0.92,0.92,0.40,36),
      [mat(0x8a6844,0.9),new THREE.MeshStandardMaterial({map:ringsTex,roughness:0.8}),mat(0x8a6844,0.9)]);
    disc.rotation.x=Math.PI/2;disc.position.set(-0.55,1.72,-0.9);disc.castShadow=true;
    disc.name="disc";this.illust.add(disc);
    // penunjuk lingkaran tahun bergerak mengelilingi disc
    const pointer=sph(0.055,mat(0xc0392b,0.5));pointer.name="ringPointer";this.illust.add(pointer);
    const rough=rootPiece(1.55,91,false);rough.position.set(0.55,0.95,-0.7);rough.rotation.z=0.5;
    const smoothP=rootPiece(1.55,91,true);smoothP.position.set(1.35,1.55,-0.7);smoothP.rotation.z=0.5;
    smoothP.name="smoothHalf";this.illust.add(rough,smoothP);
    const sb=sandBlock();sb.scale.setScalar(2.2);sb.position.set(0.95,1.45,-0.35);sb.rotation.z=0.5;
    sb.name="illustSand";this.illust.add(sb);
    const b=blobShadow(1.9,0.28);b.position.set(0.2,0.012,-0.7);this.illust.add(b);
  }
  private buildIllustMap(){
    this.illustMap.add(this.panel());this.illustFloor(this.illustMap);
    const label=new THREE.MeshStandardMaterial({map:signTex("ILUSTRASI","#0d4a4f"),roughness:0.8});
    this.illustMap.add(box(1.7,0.42,0.06,label,0,3.55,-2.28));
    const globe=new THREE.Group();globe.name="globe";
    globe.add(sph(1.15,new THREE.MeshStandardMaterial({color:0x3d7db5,roughness:0.45}),0,0,0));
    const landM=mat(0x5da24c,0.9);
    const blobs:[number,number,number,number][]=[[0.45,0.5,0.95,0.40],[-0.68,0.28,0.86,0.47],[0.12,-0.5,1.0,0.34],
      [-0.3,-0.68,0.86,0.28],[0.86,-0.12,0.70,0.32],[-0.9,-0.3,0.64,0.28]];
    for(const [x,y,z,s] of blobs)globe.add(sph(s,landM,x,y,z,1,0.8,0.45));
    globe.scale.setScalar(0.66);globe.position.set(0.22,1.62,-1.05);this.illustMap.add(globe);
    const pin=(x:number,y:number,text:string,col:string,name:string)=>{
      const g=new THREE.Group();g.name=name;
      g.add(sph(0.11,mat(0xc0392b,0.5),0,0.16,0));
      const tip=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.22,10),mat(0xc0392b,0.5));
      tip.rotation.x=Math.PI;g.add(tip);
      const lab=new THREE.MeshStandardMaterial({map:signTex(text,col),roughness:0.8});
      g.add(box(0.92,0.26,0.04,lab,0,0.48,0));
      g.position.set(x,y,-0.5);return g;
    };
    this.illustMap.add(pin(-0.52,0.72,"SIDOMULYO","#5d4028","pinA"));
    this.illustMap.add(pin(0.52,2.52,"BELGIA","#2471a3","pinB"));
    this.illustMap.add(pin(0.92,1.50,"CINA","#b03a2e","pinC"));
    // titik rute ekspor muncul berurutan mengikuti peti
    for(let i=0;i<14;i++){
      const t=i/13;
      const dot=sph(0.038,mat(0xf2c14e,0.5),lerp(-0.82,0.92,t),0.98+Math.sin(t*Math.PI)*1.55+t*0.95,-0.42);
      dot.name="routeDot";dot.userData.t=t;this.illustMap.add(dot);
    }
    const fly=crate("AKAR");fly.scale.setScalar(0.58);fly.name="flyCrate";
    this.illustMap.add(fly);
    const b=blobShadow(1.6,0.28);b.position.set(0,0.012,-1.0);this.illustMap.add(b);
  }
  // ---------- pose helpers ----------
  private base(p:Person,x:number,z:number,rotY:number,over:Partial<Pose>={}):Pose{
    return {x,z,rotY,hipY:0.80,lean:0.04,
      handA:at(x,0.84,z,rotY,0.06,0.36),handB:at(x,0.84,z,rotY,0.06,-0.36),
      footA:at(x,0.02,z,rotY,0.02,0.15),footB:at(x,0.02,z,rotY,-0.02,-0.15),
      mouth:p===this.hero?LIP_OPEN[this.frame]??0:0,
      mouthW:p===this.hero?LIP_W[this.frame]??1:1,
      eye:eyeAt(this.frame,p===this.hero?0:37),...over};
  }
  private stand(p:Person,x:number,z:number,rotY:number,over:Partial<Pose>={}){
    p.group.visible=true;p.pose(this.base(p,x,z,rotY,over));}
  private walk(p:Person,x:number,z:number,rotY:number,dist:number,over:Partial<Pose>={}){
    const s=Math.sin(dist*7.4),c=Math.cos(dist*7.4);
    this.stand(p,x,z,rotY,{footA:at(x,0.02+Math.max(0,c)*0.075,z,rotY,s*0.25,0.14),
      footB:at(x,0.02+Math.max(0,-c)*0.075,z,rotY,-s*0.25,-0.14),
      hipY:0.795+Math.abs(c)*0.018,
      handA:at(x,0.84,z,rotY,-s*0.20,0.36),handB:at(x,0.84,z,rotY,s*0.20,-0.36),...over});
  }
  // jalan dari A ke B pada fase u[a,b], sesudahnya pose berdiri menghadap faceRot
  private walkTo(p:Person,x0:number,z0:number,x1:number,z1:number,u:number,a:number,b:number,
      faceRot:number,over:Partial<Pose>={},walkOver:Partial<Pose>={}){
    const t=phase(u,a,b);
    const x=lerp(x0,x1,t),z=lerp(z0,z1,t);
    const total=Math.hypot(x1-x0,z1-z0);
    if(t<1)this.walk(p,x,z,heading(x1-x0,z1-z0),t*total,walkOver);
    else this.stand(p,x1,z1,faceRot,over);
    return {x,z,t};
  }
  private hideAll(){
    for(const p of this.cast)p.group.visible=false;
    for(const o of[this.carry,this.carry2,this.pile,this.pileSmall,this.firewood,this.bench,this.bench2,
      this.benchRoot,this.benchRoot2,this.sand,this.sand2,this.face,this.faceBig,this.animal,this.table,
      this.chair,this.lamp,this.ornaments,this.crateA,this.crateB,this.truck,this.phone,this.smallOrn,
      this.fallen,this.illust,this.illustMap,this.hammer,this.pedestal,this.signPosts,this.birds])o.visible=false;
    for(const d of this.dust)d.visible=false;
    for(const d of this.dirt)d.visible=false;
    setLamp(this.lamp,0);
    this.carry.scale.setScalar(1.25);this.pile.scale.setScalar(1);
    this.face.scale.setScalar(1);this.animal.scale.setScalar(1);this.smallOrn.scale.setScalar(0.55);this.crateA.scale.setScalar(1);this.crateB.scale.setScalar(1);this.truck.scale.setScalar(1);this.signPosts.scale.set(1,1,1);
  }
  private place(o:THREE.Object3D,x:number,y:number,z:number,ry=0){
    o.visible=true;o.position.set(x,y,z);o.rotation.set(0,ry,0);return o;}
  private carryPose(x:number,z:number,rotY:number,dist:number|null){
    const bob=dist!==null?Math.abs(Math.cos(dist*7.4))*0.02:0;
    const shoulder=at(x,1.50+bob,z,rotY,0.02,0.30);
    const over:Partial<Pose>={handA:shoulder,handB:at(x,0.80,z,rotY,0.10,-0.38),lean:0.10};
    if(dist!==null)this.walk(this.hero,x,z,rotY,dist,over);
    else this.stand(this.hero,x,z,rotY,over);
    this.carry.visible=true;
    this.carry.position.copy(at(x,1.42+bob,z,rotY,-0.20,0.20));
    this.carry.rotation.set(0.12,rotY+1.35,0.10);
  }
  // amplas: tangan+blok menempel permukaan akar di meja, badan condong mengikuti ayunan,
  // akar berputar sedikit tiap ayunan (hasil berubah), debu jatuh dari titik kontak
  private sandPose(p:Person,x:number,z:number,rotY:number,benchX:number,benchZ:number,u:number,
      block:THREE.Object3D,root:THREE.Object3D,speed=3){
    const sweep=Math.sin(u*Math.PI*2*speed)*0.24;
    const hand=V3(benchX+sweep,1.14,benchZ+0.05);
    const handB=V3(benchX-0.42,1.03,benchZ+0.18);
    this.stand(p,x,z,rotY,{handA:hand,handB,lean:0.20+sweep*0.18,headPitch:0.30});
    block.visible=true;block.position.copy(hand);block.position.y-=0.05;block.rotation.set(0,rotY,0);
    root.rotation.y=0.4+Math.floor(u*speed*2)*0.14;
    return hand;
  }
  private dustAt(c:THREE.Vector3,u:number){
    this.dust.forEach((d,i)=>{
      const ph=(u*3+i/16)%1;
      d.visible=true;
      d.position.set(c.x+Math.sin(i*2.4)*0.15*ph,c.y-0.06-ph*0.36,c.z+Math.cos(i*1.9)*0.12*ph);
      d.scale.setScalar(1-ph*0.5);
    });
  }
  private dirtFall(c:THREE.Vector3,u:number){
    this.dirt.forEach((d,i)=>{
      const ph=(u*2.2+i/12)%1;
      d.visible=ph<0.8;
      d.position.set(c.x+Math.sin(i*3.1)*0.13,c.y-ph*ph*0.85,c.z+Math.cos(i*2.3)*0.11);
    });
  }
  private applaud(p:Person,x:number,z:number,rotY:number,u:number){
    const clap=Math.abs(Math.sin(u*Math.PI*7))*0.16;
    this.stand(p,x,z,rotY,{
      handA:at(x,1.18,z,rotY,0.42,0.05+clap),handB:at(x,1.18,z,rotY,0.42,-0.05-clap),brow:0.5});
  }
  update(frame:number,cam:THREE.PerspectiveCamera){
    this.frame=frame;
    const {beat,u}=beatLocal(frame);
    this.hideAll();
    this.yard.updateAmbient(frame);
    const forestBeat=beat===3||beat===29;
    this.forest.visible=forestBeat;
    this.hemi.intensity=forestBeat?1.25:0.95;this.sun.intensity=forestBeat?2.7:2.3;
    this.yard.house.visible=!forestBeat;
    this.yard.neighbors.visible=!forestBeat;
    this.yard.bushRow.visible=!forestBeat;
    this.yard.sign.visible=beat>=16&&!forestBeat;
    if(beat>=16){this.yard.sign.position.set(-0.6,3.05,-4.62);this.yard.sign.scale.setScalar(1);}
    this.yard.flags.forEach(f=>f.visible=beat>=15&&!forestBeat);
    const H=this.hero,A=this.wargaA,B=this.wargaB,P=this.pekerja,P2=this.pekerja2,
      T=this.tamu,TB=this.tamuB,K=this.anak;
    switch(beat){
      case 1:{ // hook: hero pikul akar masuk, taruh di tumpukan; tetangga maju menunjuk+geleng
        this.place(this.pile,0.95,0,-1.15,0.4);
        const drop=phase(u,0.72,0.95);
        if(u<0.72){const x=lerp(-1.35,0.05,phase(u,0,0.72));this.carryPose(x,0.45,1.25,x+1.35);}
        else{this.stand(H,0.05,0.45,0.9,{handA:at(0.05,lerp(1.5,1.05,drop),0.45,0.9,lerp(0.1,0.62,drop),0.18),
            handB:at(0.05,lerp(0.85,1.0,drop),0.45,0.9,lerp(0.1,0.58,drop),-0.18),lean:0.1+drop*0.18});
          this.carry.visible=true;
          this.carry.position.set(lerp(0.05,0.75,drop),lerp(1.42,0.78,drop),lerp(0.55,-0.75,drop));
          this.carry.rotation.set(0.12,2.2,0.1);}
        const ax=lerp(1.05,0.74,phase(u,0.1,0.55));
        const shake=Math.sin(u*Math.PI*6)*0.22*(1-phase(u,0.7,1));
        if(u<0.55)this.walk(A,ax,0.55,-0.85,1.05-ax,{handA:at(ax,1.28,0.55,-0.85,0.52,0.16)});
        else this.stand(A,0.74,0.55,-0.85,{handA:at(0.74,1.28,0.55,-0.85,0.52,0.16),brow:-0.7,headYaw:shake});
        this.walkTo(B,1.15,-0.15,0.88,0.02,u,0.15,0.6,-0.95,
          {handA:at(0.88,1.12,0.02,-0.95,0.45,0.14),brow:-0.6,headYaw:-shake});
        break;}
      case 2:{ // perkenalan: hero jalan ke patung wajah, sentuh, presentasi; warga masuk bawa akar kecil
        this.place(this.pile,0.95,0,-1.2,0.4);
        this.place(this.face,-0.85,0,-1.05,0.45);
        const hx=lerp(0.55,-0.28,phase(u,0,0.45));
        if(u<0.45)this.walk(H,hx,0.35,heading(-0.83,-0.15),0.55-hx);
        else this.stand(H,-0.28,0.35,0.55,{handA:at(-0.28,1.30,0.35,0.55,0.55,0.20),brow:0.3});
        this.walkTo(A,1.2,0.9,0.78,0.72,u,0.1,0.6,-0.7,
          {handA:at(0.78,1.02,0.72,-0.7,0.42,0.16),handB:at(0.78,1.02,0.72,-0.7,0.42,-0.16)});
        this.carry2.visible=true;
        const put=phase(u,0.6,0.9);
        this.carry2.position.set(lerp(0.55,0.72,put),lerp(1.02,0.55,put),lerp(0.95,0.05,put));
        this.carry2.rotation.set(0.3,0.8,0.4);
        this.walkTo(B,-1.25,0.85,-0.92,0.62,u,0.2,0.7,0.75,{brow:0.4});
        break;}
      case 3:{ // hutan penuh: jalan di jalan setapak, jongkok cabut akar dari tanah, pikul
        this.place(this.fallen,0.55,0,-1.7,0.15);
        const walkT=phase(u,0,0.34),bend=phase(u,0.4,0.62)*(1-phase(u,0.82,0.98));
        const hx=lerp(-1.15,-0.25,walkT),hz=lerp(1.15,0.45,walkT);
        if(u<0.34)this.walk(H,hx,hz,heading(0.9,-0.7),walkT*1.15);
        else if(u<0.82)this.stand(H,hx,hz,0.85,{hipY:0.80-bend*0.30,lean:0.14+bend*0.52,
          handA:at(hx,0.88-bend*0.52,hz,0.85,0.34+bend*0.30,0.15),
          handB:at(hx,0.88-bend*0.48,hz,0.85,0.30+bend*0.26,-0.15),headPitch:bend*0.42});
        else this.carryPose(hx,hz,0.85,null);
        const lift=phase(u,0.55,0.85);
        this.carry.visible=u>0.4;
        if(u>0.4&&u<0.82){
          this.carry.position.set(lerp(0.28,hx+0.48,lift),lerp(0.18,0.98,lift),lerp(0.72,0.88,lift));
          this.carry.rotation.set(0.2,0.8,0.3);
          if(lift>0.05&&lift<0.95)this.dirtFall(this.carry.position,u);
        }
        break;}
      case 4:{ // bawa pulang dua akar, satu ditaruh ke tumpukan, lanjut jalan
        this.place(this.pile,1.05,0,-1.15,0.4);
        const x=lerp(-1.25,0.55,u);
        this.carryPose(x,0.5,1.3,x+1.25);
        const drop=phase(u,0.62,0.85);
        this.carry2.visible=true;
        this.carry2.position.copy(at(x,lerp(0.72,0.62,drop),0.5,1.3,lerp(0.12,0.75,drop),lerp(-0.42,-0.1,drop)));
        if(drop>0)this.carry2.position.lerp(V3(0.85,0.72,-0.85),drop);
        this.carry2.rotation.set(0.4,1.9,0.9);
        this.walkTo(B,0.95,1.05,0.72,1.25,u,0.2,0.55,-0.6,{brow:0.6,
          handA:at(0.72,1.15,1.25,-0.6,0.45,0.14)});
        break;}
      case 5:{ // tumpukan tumbuh: hero taruh akar, ambil lagi dari tanah, taruh lebih tinggi; pile membesar
        this.place(this.pile,0.55,0,-0.85,0.4);
        this.pile.scale.setScalar(lerp(0.82,1.14,phase(u,0.15,0.9)));
        const cyc=u<0.5?phase(u,0.05,0.45):phase(u,0.55,0.95);
        const lift=Math.sin(cyc*Math.PI);
        const hx=lerp(-0.62,-0.30,lift);
        this.stand(H,hx,0.45,0.85,{handA:at(hx,lerp(0.95,1.72,lift),0.45,0.85,lerp(0.32,0.72,lift),0.13),
          handB:at(hx,lerp(0.90,1.58,lift),0.45,0.85,lerp(0.28,0.64,lift),-0.13),
          lean:0.16-lift*0.06,headPitch:0.18-lift*0.34});
        const prop=u<0.5?this.carry:this.carry2;
        prop.visible=true;
        prop.position.set(lerp(-0.28,0.42,lift),lerp(0.95,1.42,lift),lerp(0.62,-0.55,lift));
        prop.rotation.set(0.15,0.9,0.3);
        if(u>=0.5){this.carry.visible=true;this.carry.position.set(0.42,1.42,-0.55);this.carry.rotation.set(0.15,0.9,0.3);}
        const bx=lerp(0.85,1.02,phase(u,0.3,0.8));
        this.stand(B,bx,0.72,-0.75,{brow:0.85,handA:at(bx,1.42,0.72,-0.75,0.30,0.34),
          handB:at(bx,1.42,0.72,-0.75,0.30,-0.34)});
        break;}
      case 6:{ // warga mengelilingi tumpukan: A colek akar, B angkat bahu, hero datang menambah
        this.place(this.pile,0.35,0,-0.85,0.4);
        const aPos=this.walkTo(A,-1.15,0.75,-0.55,0.35,u,0,0.45,0.95,
          {handA:at(-0.55,1.02,0.35,0.95,0.62,0.14),lean:0.22,brow:0.8});
        void aPos;
        const shrug=Math.sin(phase(u,0.35,0.95)*Math.PI);
        this.walkTo(B,-0.35,1.15,-0.85,0.95,u,0.1,0.5,0.85,
          {handA:at(-0.85,1.30+shrug*0.22,0.95,0.85,0.28,0.44),handB:at(-0.85,1.30+shrug*0.22,0.95,0.85,0.28,-0.44),
           brow:0.8,hipY:0.80+shrug*0.03});
        const hx=lerp(1.3,0.82,phase(u,0.25,0.8));
        if(u<0.8)this.carryPose(hx,0.55,-1.2,1.3-hx);
        else{this.stand(H,0.82,0.55,-0.95,{handA:at(0.82,1.25,0.55,-0.95,0.6,0.15),lean:0.18});
          this.carry.visible=true;this.carry.position.set(0.45,0.95,-0.55);this.carry.rotation.set(0.15,2.0,0.25);}
        break;}
      case 7:{ // kayu bakar: A angkut log ke tumpukan bakar, hero geleng ambil akar dari pile lalu pergi
        this.place(this.firewood,0.78,0,-0.85,0.3);
        this.place(this.pileSmall,-0.95,0,-1.05,0.7);
        const ax=lerp(-0.75,0.18,phase(u,0,0.55));
        if(u<0.55)this.walk(A,ax,0.55,1.25,ax+0.75,{
          handA:at(ax,1.0,0.55,1.25,0.45,0.24),handB:at(ax,1.0,0.55,1.25,0.45,-0.24),lean:0.14});
        else this.stand(A,0.18,0.55,0.9,{handA:at(0.18,1.22,0.55,0.9,0.58,0.15),brow:-0.5});
        this.carry2.visible=true;
        const put=phase(u,0.5,0.72);
        this.carry2.position.set(lerp(-0.25,0.68,put),lerp(1.02,0.78,put),lerp(0.72,-0.62,put));
        this.carry2.rotation.set(0,1.4,Math.PI/2.2);
        const shake=Math.sin(u*Math.PI*6)*0.2*phase(u,0.45,0.7)*(1-phase(u,0.85,1));
        const hx=lerp(-0.55,-0.88,phase(u,0.55,0.95));
        if(u<0.55)this.stand(H,-0.55,0.72,0.75,{headYaw:shake});
        else this.carryPose(hx,0.72,heading(-0.33,0.25),phase(u,0.55,0.95)*0.42);
        break;}
      case 8:{ // CU lekuk: hero putar akar perlahan, jari menelusur lekuk, patung wajah di latar
        this.place(this.face,0.85,0,-1.35,0.35);
        const rot=lerp(-0.5,1.15,u);
        const trace=Math.sin(u*Math.PI*2)*0.16;
        this.stand(H,-0.30,0.30,0.35,{handA:at(-0.30,1.34+trace*0.4,0.30,0.35,0.50,0.22),
          handB:at(-0.30,1.10,0.30,0.35,0.50,-0.24),headPitch:0.24,lean:0.14});
        this.carry.visible=true;this.carry.scale.setScalar(1.02);
        this.carry.position.set(0.22,1.26,0.72);this.carry.rotation.set(0.3,rot,0.45);
        this.place(this.pileSmall,-1.05,0,-1.2,0.5);
        break;}
      case 9:{ // amplas: ayunan kena akar, debu jatuh, akar diputar, tiup debu di akhir
        this.place(this.bench,0.32,0,-0.42,0.12);
        this.place(this.benchRoot,0.32,0.98,-0.42,0.4);
        if(u<0.82){const hand=this.sandPose(H,-0.58,0.32,1.08,0.32,-0.42,u,this.sand,this.benchRoot);
          this.dustAt(hand,u);}
        else{const blow=phase(u,0.82,1);
          this.stand(H,-0.58,0.32,1.08,{handA:at(-0.58,1.06,0.32,1.08,0.55,0.18),
            handB:at(-0.58,1.02,0.32,1.08,0.5,-0.18),lean:0.26,headPitch:0.34});
          this.dustAt(V3(0.32+blow*0.3,1.12,-0.35),u);}
        this.place(this.pileSmall,1.05,0,-1.3,0.6);
        break;}
      case 10:{ // ilustrasi lingkaran tahun: disc berputar, penunjuk mengelilingi, amplas menghaluskan
        this.illust.visible=true;
        const disc=this.illust.getObjectByName("disc");if(disc){disc.quaternion.setFromAxisAngle(V3(0,0,1),u*1.5).multiply(new THREE.Quaternion().setFromAxisAngle(V3(1,0,0),Math.PI/2));}
        const ptr=this.illust.getObjectByName("ringPointer");
        if(ptr){const a=u*Math.PI*2.2;ptr.position.set(-0.55+Math.cos(a)*0.58,1.72+Math.sin(a)*0.58,-0.42);}
        const sb=this.illust.getObjectByName("illustSand");
        if(sb)sb.position.x=0.95+Math.sin(u*Math.PI*6)*0.24;
        const sh=this.illust.getObjectByName("smoothHalf");
        if(sh)sh.scale.setScalar(lerp(0.82,1.12,phase(u,0.2,0.95)));
        const hx=lerp(-0.95,-0.45,phase(u,0.1,0.8));
        if(u<0.8)this.walk(H,hx,0.18,1.15,hx+0.95,{handA:at(hx,1.48,0.18,1.15,0.58,0.15)});
        else this.stand(H,-0.45,0.18,0.7,{handA:at(-0.45,1.52,0.18,0.7,0.58,0.15),headYaw:0.2});
        break;}
      case 11:{ // wajah: hero amplas pipi patung, mundur, A maju menyentuh wajah kagum
        this.place(this.face,0.42,0,-0.85,0.35);
        this.face.rotation.y=lerp(0.05,0.42,phase(u,0.3,0.8));
        if(u<0.45){const sweep=Math.sin(u*Math.PI*8)*0.13;
          this.stand(H,-0.42,0.28,0.85,{handA:at(-0.42,1.32+sweep,0.28,0.85,0.62,0.16),
            handB:at(-0.42,1.05,0.28,0.85,0.45,-0.16),lean:0.2,headPitch:0.18});
          this.sand.visible=true;this.sand.position.set(0.18,1.34+sweep,-0.28);this.sand.rotation.set(0,0.85,0.4);
          this.dustAt(V3(0.18,1.3,-0.25),u);}
        else this.walkTo(H,-0.42,0.28,-0.78,0.72,u,0.45,0.75,0.8,
          {handA:at(-0.78,1.32,0.72,0.8,0.55,0.18)});
        this.walkTo(A,1.2,0.85,0.88,0.42,u,0.35,0.8,-0.85,
          {handA:at(0.88,1.38,0.42,-0.85,0.52,0.14),brow:0.9,lean:0.14});
        break;}
      case 12:{ // binatang: hero geser patung ke posisi, anak mengelilingi lalu mengelus kepala
        const slide=phase(u,0,0.4);
        this.place(this.animal,lerp(-0.15,0.35,slide),0,-0.8,lerp(-0.7,-0.3,slide));
        if(u<0.4)this.stand(H,-0.72,0.25,0.9,{handA:at(-0.72,0.95,0.25,0.9,0.62,0.18),
          handB:at(-0.72,0.90,0.25,0.9,0.62,-0.18),lean:0.3});
        else this.walkTo(H,-0.72,0.25,-0.88,0.78,u,0.4,0.7,0.75,
          {handA:at(-0.88,1.15,0.78,0.75,0.5,0.16)});
        const kt=phase(u,0.15,0.75);
        const kx=lerp(1.15,0.95,kt),kz=lerp(0.95,0.05,kt);
        if(u<0.75)this.walk(K,kx,kz,heading(-0.2,-0.9),kt*0.95);
        else this.stand(K,0.95,0.05,-1.25,{handA:at(0.95,0.78,0.05,-1.25,0.44,0.12),brow:0.6,lean:0.16});
        break;}
      case 13:{ // furnitur: hero bawa kursi taruh, TB duduk, hero nyalakan lampu, TB sentuh meja
        this.place(this.table,0.05,0,-1.05,0.3);
        this.place(this.lamp,0.82,0,-0.85,0.15);setLamp(this.lamp,phase(u,0.55,0.8));
        const chT=phase(u,0,0.4);
        this.place(this.chair,lerp(-0.85,0.52,chT),lerp(0.42,0,chT),lerp(0.35,-0.38,chT),-0.5);
        if(u<0.4){const hx=lerp(-1.05,-0.05,chT);
          this.walk(H,hx,0.55,1.25,chT*1.0,{handA:at(hx,1.02,0.55,1.25,0.5,0.26),
            handB:at(hx,1.02,0.55,1.25,0.5,-0.26),lean:0.16});}
        else this.walkTo(H,-0.05,0.55,-0.62,0.72,u,0.4,0.7,0.7,
          {handA:at(-0.62,1.32,0.72,0.7,0.55,0.2),handB:at(-0.62,1.32,0.72,0.7,0.55,-0.2)});
        const sit=phase(u,0.45,0.72);
        if(u<0.45)this.walkTo(TB,1.2,0.85,0.78,0.05,u,0.1,0.45,-0.9,{});
        else this.stand(TB,0.56,-0.30,-0.55,{hipY:lerp(0.80,0.52,sit),lean:0.1,
          footA:at(0.56,0.02,-0.30,-0.55,0.42,0.15),footB:at(0.56,0.02,-0.30,-0.55,0.42,-0.15),
          handA:at(0.56,lerp(0.85,0.82,sit),-0.30,-0.55,lerp(0.2,0.52,sit),0.2),brow:0.6});
        break;}
      case 14:{ // patung besar: hero+pekerja gotong ornamen taruh di samping, tamu memotret
        this.place(this.faceBig,0.62,0,-1.25,0.3);
        this.place(this.ornaments,-0.75,0.02,-0.85,0.15);
        const carryT=phase(u,0.05,0.62);
        const gx=lerp(-0.85,-0.05,carryT);
        const liftY=Math.sin(Math.min(1,carryT)*Math.PI)*0.25;
        this.smallOrn.visible=true;this.smallOrn.scale.setScalar(1.5);
        this.smallOrn.position.set(gx+0.35,0.95+liftY,0.28);
        this.smallOrn.rotation.set(0.3,0.7,0.4);
        if(u<0.62){
          this.walk(H,gx,0.55,1.3,carryT*0.8,{handA:at(gx,1.05+liftY,0.55,1.3,0.5,0.22),
            handB:at(gx,1.05+liftY,0.55,1.3,0.5,-0.22),lean:0.14});
          this.walk(P,gx+0.72,0.30,-1.85,carryT*0.8,{handA:at(gx+0.72,1.05+liftY,0.30,-1.85,0.5,0.22),
            handB:at(gx+0.72,1.05+liftY,0.30,-1.85,0.5,-0.22),lean:0.14});
        }else{
          const put=phase(u,0.62,0.85);
          this.smallOrn.position.set(lerp(0.30,0.05,put),lerp(0.95,0.55,put),lerp(0.28,-0.72,put));
          this.stand(H,-0.05,0.55,0.7,{handA:at(-0.05,lerp(1.1,1.55,put),0.55,0.7,0.5,0.2),headPitch:-0.2*put});
          this.stand(P,0.67,0.30,-0.6,{handA:at(0.67,1.2,0.30,-0.6,0.45,0.18)});
        }
        this.walkTo(T,1.25,0.95,0.95,0.78,u,0.2,0.6,-0.8,
          {handA:at(0.95,1.42,0.78,-0.8,0.42,0.10),handB:at(0.95,1.38,0.78,-0.8,0.42,-0.10),
           headPitch:-0.3,brow:0.7});
        this.phone.visible=false;
        this.phone.position.copy(at(0.95,1.52,0.78,-0.8,0.48,0));
        this.phone.rotation.set(-0.15,-0.8,Math.PI/2);
        break;}
      case 15:{ // bangun Rumah Akar: angkat papan ke tiang, tangan nempel tepi bawah, pekerja memaku
        this.place(this.signPosts,0,0,-0.95,0);
        this.signPosts.scale.set(0.72,1,1);
        this.yard.sign.visible=true;
        this.yard.sign.scale.setScalar(0.72);
        const lift=phase(u,0.08,0.62);
        const boardY=lerp(0.72,2.02,lift);
        this.yard.sign.position.set(0,boardY,-0.95);
        const handY=boardY-0.26;
        this.hero.pose(this.base(H,-0.72,-0.18,2.85,{
          handA:V3(-0.92,handY,-0.86),handB:V3(-0.58,handY-0.04,-0.88),
          lean:0.12,headPitch:-0.30*lift,hipY:0.80+lift*0.05}));
        H.group.visible=true;
        if(u<0.62){
          this.pekerja.pose(this.base(P,0.72,-0.18,-2.85,{
            handA:V3(0.92,handY,-0.86),handB:V3(0.58,handY-0.04,-0.88),
            lean:0.12,headPitch:-0.30*lift,hipY:0.80+lift*0.05}));
          P.group.visible=true;
        }else{
          const nail=Math.abs(Math.sin(u*Math.PI*9));
          this.stand(P,0.72,-0.18,-2.85,{handA:V3(0.94,1.70+nail*0.15,-0.84),
            handB:V3(0.82,1.58,-0.88),headPitch:-0.28});
          this.hammer.visible=true;
          this.hammer.position.set(0.94,1.78+nail*0.15,-0.82);
          this.hammer.rotation.set(-0.7+nail*0.7,0,0.3);
        }
        this.place(this.pile,-1.05,0,-0.35,0.4);this.pile.scale.setScalar(0.72);
        this.walkTo(K,1.15,0.85,0.92,0.62,u,0.3,0.75,-0.7,{brow:0.6,
          handA:at(0.92,0.95,0.62,-0.7,0.4,0.25),handB:at(0.92,0.95,0.62,-0.7,0.4,-0.25)});
        break;}
      case 16:{ // pajangan berjejer: hero jalan menyusuri, luruskan tiap karya; pekerja taruh ornamen ujung
        this.place(this.face,-1.15,0,-1.35,0.45);
        this.place(this.animal,-0.25,0,-1.4,-0.3);
        this.place(this.table,0.62,0,-1.4,0.2);
        this.place(this.lamp,1.18,0,-1.3,0.1);setLamp(this.lamp,phase(u,0.5,0.75));
        const hx=lerp(-1.05,0.95,u);
        const touch=Math.sin(u*Math.PI*6)>0.55;
        this.walk(H,hx,0.55,1.35,hx+1.05,{
          handA:at(hx,touch?1.25:0.92,0.55,1.35,touch?0.62:0.25,0.20),lean:touch?0.18:0.06});
        this.face.rotation.y=0.45+phase(u,0.12,0.3)*0.25;
        this.animal.rotation.y=-0.3+phase(u,0.4,0.58)*0.3;
        const px=lerp(1.3,0.95,phase(u,0.35,0.8));
        if(u<0.8)this.walk(P,px,0.95,-1.2,1.3-px,{
          handA:at(px,1.0,0.95,-1.2,0.45,0.24),handB:at(px,1.0,0.95,-1.2,0.45,-0.24)});
        else this.stand(P,0.95,0.95,-0.9,{handA:at(0.95,0.85,0.95,-0.9,0.55,0.18),lean:0.24});
        this.smallOrn.visible=true;
        const put=phase(u,0.78,0.95);
        this.smallOrn.position.set(lerp(0.62,0.72,put),lerp(1.0,0.42,put),lerp(0.72,-0.85,put));
        this.smallOrn.rotation.set(0.3,0.7,0.4);
        break;}
      case 17:{ // diragukan: warga geleng lalu pergi, hero tetap amplas, B menoleh balik
        this.place(this.bench,0.55,0,-0.55,0.1);
        this.place(this.benchRoot,0.55,0.98,-0.55,0.4);
        const hand=this.sandPose(H,-0.35,0.28,1.08,0.55,-0.55,u,this.sand,this.benchRoot,3.6);
        this.dustAt(hand,u);
        const shake=Math.sin(u*Math.PI*7)*0.26*(1-phase(u,0.55,0.8));
        this.walkTo(A,-0.85,0.75,-1.3,1.15,u,0.45,0.95,0.9,
          {headYaw:shake,brow:-0.6,handA:at(-1.3,1.05,1.15,0.9,0.35,0.4),handB:at(-1.3,1.05,1.15,0.9,0.35,-0.4)},
          {headYaw:shake,brow:-0.6});
        this.walkTo(B,-1.05,0.15,-1.35,0.55,u,0.5,1.0,0.95,
          {headYaw:-shake+phase(u,0.8,1)*0.7,brow:-0.4},{headYaw:-shake,brow:-0.5});
        break;}
      case 18:{ // pengunjung datang, periksa ornamen, pesan: serah terima ornamen
        this.place(this.face,-0.95,0,-1.25,0.45);
        this.place(this.ornaments,0.85,0.02,-0.95,-0.15);
        this.walkTo(T,1.3,1.0,0.72,0.62,u,0,0.42,-1.05,{brow:0.5,
          handA:at(0.72,1.05,0.62,-1.05,0.55,0.12)});
        this.walkTo(TB,1.25,0.35,0.95,0.18,u,0.1,0.55,-0.95,
          {handA:at(0.95,0.95,0.18,-0.95,0.5,0.14),lean:0.16,brow:0.5});
        const give=phase(u,0.55,0.85);
        this.walkTo(H,-0.95,0.65,-0.38,0.62,u,0.15,0.55,1.0,
          {handA:at(-0.38,1.08,0.62,1.0,lerp(0.3,0.75,give),0.08)});
        this.smallOrn.visible=true;
        this.smallOrn.position.set(lerp(-0.02,0.38,give),1.14,0.80);
        this.smallOrn.rotation.set(0.3,lerp(0.2,1.4,give),0.4);
        break;}
      case 19:{ // kabar menyebar: B mengelilingi patung merekam HP, A+P mendekat lihat layar
        this.place(this.face,0.55,0,-1.15,0.35);
        const bt=phase(u,0,0.85);
        const bx=lerp(-0.75,0.05,bt),bz=lerp(0.75,0.55,bt);
        if(u<0.85)this.walk(B,bx,bz,heading(0.8,-0.2),bt*0.85,{
          handA:at(bx,1.30,bz,1.32,0.45,0.10),handB:at(bx,1.26,bz,1.32,0.45,-0.10),headPitch:0.22});
        else this.stand(B,0.05,0.55,0.85,{handA:at(0.05,1.32,0.55,0.85,0.45,0.10),
          handB:at(0.05,1.28,0.55,0.85,0.45,-0.10),headPitch:0.22});
        this.phone.visible=true;
        const pr=u<0.85?1.32:0.85;
        this.phone.position.copy(at(bx,1.40,bz,pr,0.50,0));
        this.phone.rotation.set(-0.2,pr,0);
        this.walkTo(A,1.2,0.9,0.82,0.85,u,0.15,0.6,-0.75,{lean:0.18,brow:0.7,
          handA:at(0.82,1.28,0.85,-0.75,0.5,0.14)});
        this.walkTo(P,-1.2,0.35,-0.85,0.55,u,0.25,0.7,0.85,{brow:0.6});
        this.stand(H,-0.55,-0.15,0.6,{handA:at(-0.55,1.3,-0.15,0.6,0.5,0.3),
          handB:at(-0.55,1.3,-0.15,0.6,0.5,-0.3)});
        break;}
      case 20:{ // muat pickup: dua peti naik ke bak, tailgate ditutup, truk jalan roda berputar
        const drive=phase(u,0.72,1);
        const truckX=lerp(0.30,1.25,drive),truckZ=-1.05;this.truck.scale.setScalar(0.82);
        this.place(this.truck,truckX,0,truckZ,Math.PI/2-0.18);
        this.truck.traverse(o=>{if(o.name==="wheel")o.rotation.x=drive*2.6;});
        // peti A dibawa pekerja ke bak
        const loadA=phase(u,0.05,0.45);
        const px=lerp(-1.05,0.05,loadA);
        if(u<0.45)this.walk(P,px,0.55,1.3,loadA*1.1,{
          handA:at(px,1.02,0.55,1.3,0.48,0.30),handB:at(px,1.02,0.55,1.3,0.48,-0.30),lean:0.14});
        else this.walkTo(P,0.05,0.55,-0.35,0.85,u,0.45,0.75,0.9,
          {handA:at(-0.35,1.25,0.85,0.9,0.5,0.2)});
        this.crateA.visible=true;this.crateA.scale.setScalar(0.85);
        if(u<0.45)this.crateA.position.copy(at(px,0.60,0.55,1.3,0.62,0));
        else this.crateA.position.set(truckX-0.48,0.92,truckZ+0.15);
        this.crateA.rotation.y=1.3;
        // peti B dibawa hero
        const loadB=phase(u,0.3,0.68);
        const hx=lerp(-1.15,-0.15,loadB);
        if(u<0.68)this.walk(H,hx,1.0,1.3,loadB*1.0,{
          handA:at(hx,1.02,1.0,1.3,0.48,0.30),handB:at(hx,1.02,1.0,1.3,0.48,-0.30),lean:0.14});
        else this.stand(H,-0.15,1.0,0.95,{handA:at(-0.15,1.35,1.0,0.95,0.5,0.32),
          handB:at(-0.15,1.35,1.0,0.95,0.5,-0.32),brow:0.4});
        this.crateB.visible=true;this.crateB.scale.setScalar(0.85);
        if(u<0.68)this.crateB.position.copy(at(hx,0.60,1.0,1.3,0.62,0));
        else this.crateB.position.set(truckX+0.22,0.92,truckZ+0.08);
        this.crateB.rotation.y=1.3;
        break;}
      case 21:{ // ilustrasi ekspor: globe berputar, peti meluncur busur, rute+pin muncul berurutan
        this.illustMap.visible=true;
        const globe=this.illustMap.getObjectByName("globe");
        if(globe)globe.rotation.y=u*1.1;
        const fly=this.illustMap.getObjectByName("flyCrate");
        if(fly){fly.position.set(lerp(-0.82,0.92,u),0.98+Math.sin(u*Math.PI)*1.55+u*0.95,-0.38);
          fly.rotation.set(0,u*2.6,Math.sin(u*Math.PI)*0.3);}
        this.illustMap.traverse(o=>{
          if(o.name==="routeDot")o.visible=u>=o.userData.t;
          if(o.name==="pinB")o.scale.setScalar(0.65+phase(u,0.55,0.8)*0.5);
          if(o.name==="pinC")o.scale.setScalar(0.65+phase(u,0.75,0.98)*0.5);
        });
        const hx=lerp(-0.95,-0.55,phase(u,0.1,0.75));
        if(u<0.75)this.walk(H,hx,0.18,1.2,hx+0.95,{handA:at(hx,1.55,0.18,1.2,0.55,0.15),headPitch:-0.15});
        else this.stand(H,-0.55,0.18,0.75,{handA:at(-0.55,1.68,0.18,0.75,0.55,0.15),headPitch:-0.2});
        break;}
      case 22:{ // pembeli luar negeri: angkat lampu, putar periksa, jempol, hero kemas peti
        this.place(this.lamp,0.15,0,-0.95,0.15);setLamp(this.lamp,phase(u,0.15,0.45));
        this.place(this.crateA,0.85,0,-0.75,-0.3);
        this.walkTo(T,1.2,0.85,0.68,0.55,u,0,0.4,-0.95,
          {handA:at(0.68,1.52,0.55,-0.95,0.38,0.28),brow:0.65,headYaw:Math.sin(u*Math.PI*3)*0.18});
        const pack=phase(u,0.35,0.8);
        this.stand(H,-0.55,0.55,0.85,{hipY:0.80-pack*0.14,lean:0.12+pack*0.3,
          handA:at(-0.55,lerp(1.15,0.78,pack),0.55,0.85,lerp(0.45,0.72,pack),0.2),
          handB:at(-0.55,lerp(1.1,0.74,pack),0.55,0.85,lerp(0.42,0.68,pack),-0.2)});
        this.smallOrn.visible=true;
        this.smallOrn.position.set(lerp(-0.05,0.78,pack),lerp(0.95,0.72,pack),lerp(0.35,-0.62,pack));
        this.smallOrn.rotation.set(0.3,u*1.8,0.4);
        break;}
      case 23:{ // pengejek ikut kerja: A amplas, B antar akar ke meja, hero bimbing lalu mundur
        this.place(this.bench,-0.55,0,-0.55,0.12);
        this.place(this.bench2,0.72,0,-0.55,-0.12);
        this.place(this.benchRoot,-0.55,0.98,-0.55,0.4);
        this.place(this.benchRoot2,0.72,0.98,-0.55,0.9);
        const h1=this.sandPose(A,-1.02,0.25,1.08,-0.55,-0.55,u,this.sand,this.benchRoot);
        this.dustAt(h1,u);
        const bx=lerp(1.25,0.35,phase(u,0.05,0.5));
        if(u<0.5){this.walk(B,bx,0.75,-1.35,1.25-bx,{
            handA:at(bx,1.0,0.75,-1.35,0.45,0.24),handB:at(bx,1.0,0.75,-1.35,0.45,-0.24)});
          this.carry2.visible=true;this.carry2.position.copy(at(bx,0.95,0.75,-1.35,0.55,0));
          this.carry2.rotation.set(0.3,0.5,0.4);}
        else{const h2=this.sandPose(B,0.30,0.25,1.08,0.72,-0.55,u+0.37,this.sand2,this.benchRoot2);
          void h2;}
        const hx=lerp(-0.35,0.95,phase(u,0.45,0.9));
        if(u<0.45)this.stand(H,-0.35,0.85,0.55,{handA:at(-0.35,1.18,0.85,0.55,0.58,0.14),lean:0.18});
        else this.walk(H,hx,0.95,1.35,hx+0.35,{handA:at(hx,1.32,0.95,1.35,0.5,0.2)});
        break;}
      case 24:{ // puluhan pekerja: amplas, kemas peti, jual ke tamu, angkut peti latar
        this.place(this.bench,-0.78,0,-0.85,0.15);
        this.place(this.benchRoot,-0.78,0.98,-0.85,0.4);
        const h1=this.sandPose(P,-1.08,0.05,1.08,-0.78,-0.85,u,this.sand,this.benchRoot);
        this.dustAt(h1,u);
        this.place(this.crateA,0.18,0,-0.85,0.25);
        const pack=Math.sin(phase(u,0.05,0.95)*Math.PI*2);
        this.stand(P2,-0.28,0.42,0.75,{hipY:0.80-Math.max(0,pack)*0.16,lean:0.12+Math.max(0,pack)*0.3,
          handA:at(-0.28,1.02-Math.max(0,pack)*0.32,0.42,0.75,0.42+Math.max(0,pack)*0.24,0.18),
          handB:at(-0.28,1.02-Math.max(0,pack)*0.32,0.42,0.75,0.42+Math.max(0,pack)*0.24,-0.18)});
        this.smallOrn.visible=true;
        const putT=(u*1.0)%1;
        this.smallOrn.position.set(lerp(-0.02,0.18,Math.min(1,putT*1.6)),lerp(0.95,0.70,Math.min(1,putT*1.6)),lerp(0.55,-0.72,Math.min(1,putT*1.6)));
        this.smallOrn.rotation.set(0.3,0.7,0.4);
        this.walkTo(H,0.55,0.95,0.78,0.78,u,0.1,0.5,-0.7,
          {handA:at(0.78,1.12,0.78,-0.7,0.55,0.12)});
        this.walkTo(T,1.3,0.95,1.05,0.82,u,0.2,0.65,-1.0,{brow:0.55,
          handA:at(1.05,1.08,0.82,-1.0,0.55,0.12)});
        const ax=lerp(-1.35,1.15,phase(u,0.15,0.95));
        this.walk(A,ax,-0.15,1.45,ax+1.35,{
          handA:at(ax,1.0,-0.15,1.45,0.45,0.26),handB:at(ax,1.0,-0.15,1.45,0.45,-0.26)});
        this.crateB.visible=true;
        this.crateB.position.copy(at(ax,0.60,-0.15,1.45,0.60,0));this.crateB.rotation.y=1.45;
        break;}
      case 25:{ // belajar memoles: hero contohkan ayunan, TB meniru, anak amplas akar kecil
        this.place(this.bench,0.38,0,-0.5,0.1);
        this.place(this.benchRoot,0.38,0.98,-0.5,0.4);
        this.place(this.bench2,-0.95,0,-0.75,0.2);
        this.place(this.benchRoot2,-0.95,0.98,-0.75,0.9);
        if(u<0.4){const hand=this.sandPose(H,-0.18,0.28,1.08,0.38,-0.5,u*1.6,this.sand,this.benchRoot,2);
          this.dustAt(hand,u);
          this.stand(TB,0.92,0.55,-0.85,{lean:0.18,brow:0.5,headPitch:0.25});}
        else{this.walkTo(H,-0.18,0.28,-0.62,0.72,u,0.4,0.65,0.8,
            {handA:at(-0.62,1.28,0.72,0.8,0.52,0.16)});
          const hand=this.sandPose(TB,0.02,0.28,1.08,0.38,-0.5,u,this.sand,this.benchRoot,3);
          this.dustAt(hand,u);}
        const kh=this.sandPose(K,-1.02,0.05,1.05,-0.95,-0.75,u+0.3,this.sand2,this.benchRoot2,2.4);
        void kh;
        break;}
      case 26:{ // wisata edukasi wide: rombongan jalan tur berhenti di karya, hero memandu
        this.place(this.face,-2.2,0,-1.6,0.45);this.place(this.animal,-0.8,0,-1.7,-0.3);
        this.place(this.table,0.6,0,-1.7,0.2);this.place(this.lamp,1.7,0,-1.6,0.1);
        setLamp(this.lamp,0.85);this.place(this.ornaments,2.6,0.02,-0.9,-0.3);
        const hx=lerp(-1.3,0.9,phase(u,0,0.9));
        this.walk(H,hx,0.75,1.35,hx+1.3,{handA:at(hx,1.38,0.75,1.35,0.52,0.34),
          handB:at(hx,1.30,0.75,1.35,0.45,-0.3)});
        this.walkTo(T,0.2,1.3,1.35,1.0,u,0.1,0.85,1.2,{brow:0.5});
        this.walkTo(TB,-0.6,0.95,0.55,0.8,u,0.2,0.9,1.15,{});
        this.walkTo(K,0.4,1.35,-0.55,0.55,u,0.05,0.55,heading(-0.95,-0.8),
          {handA:at(-0.55,0.78,0.55,-2.25,0.44,0.12),brow:0.6});
        this.walkTo(A,-1.9,0.6,-1.15,0.75,u,0.15,0.8,1.1,{});
        this.walkTo(B,2.1,0.7,1.95,0.85,u,0.25,0.85,-0.9,{});
        this.birds.visible=true;this.updateBirds(u);
        break;}
      case 27:{ // kaki Gunung Gumitir wide: rombongan jalan ke titik pandang, hero tunjuk gunung, burung lewat
        this.place(this.faceBig,2.0,0,-1.9,0.3);
        this.place(this.pile,-2.1,0,-1.7,0.4);this.pile.scale.setScalar(0.9);
        this.walkTo(H,-0.9,1.0,-0.35,0.8,u,0,0.45,0.25,
          {handA:at(-0.35,1.68,0.8,0.25,0.45,0.30),headPitch:-0.22});
        this.walkTo(A,0.35,1.05,0.55,0.7,u,0.1,0.55,-0.25,{headPitch:-0.2,brow:0.5});
        this.walkTo(B,1.15,0.85,1.25,0.55,u,0.2,0.65,-0.5,{headPitch:-0.18});
        this.walkTo(P,-1.6,0.75,-1.25,0.65,u,0.05,0.5,0.5,{});
        this.birds.visible=true;this.updateBirds(u);
        break;}
      case 28:{ // akar dicari: antre pengunjung maju, hero serahkan akar, tumpukan menyusut
        this.place(this.pile,0.85,0,-1.15,0.4);
        this.pile.scale.setScalar(lerp(1.05,0.78,phase(u,0.2,0.95)));
        const hx=lerp(-1.15,-0.35,phase(u,0,0.5));
        if(u<0.5)this.carryPose(hx,0.55,1.25,hx+1.15);
        else{const give=phase(u,0.55,0.85);
          this.stand(H,-0.35,0.55,1.0,{handA:at(-0.35,1.12,0.55,1.0,lerp(0.3,0.72,give),0.14),
            handB:at(-0.35,1.05,0.55,1.0,lerp(0.28,0.66,give),-0.14)});
          this.carry.visible=true;
          this.carry.position.set(lerp(-0.02,0.42,give),1.14,0.78);
          this.carry.rotation.set(0.25,0.9,0.35);}
        this.walkTo(T,1.25,0.9,0.78,0.72,u,0.1,0.55,-1.05,{brow:0.6,
          handA:at(0.78,1.10,0.72,-1.05,0.55,0.14),handB:at(0.78,1.05,0.72,-1.05,0.52,-0.14)});
        this.walkTo(TB,1.3,0.3,1.02,0.32,u,0.25,0.7,-0.95,{brow:0.6});
        this.walkTo(K,0.55,1.25,0.28,1.02,u,0.15,0.6,-0.7,{});
        break;}
      case 29:{ // bahan tumbang: hero+pekerja angkat akar dari batang tumbang, gotong jalan
        this.place(this.fallen,0.35,0,-1.6,0.12);
        const lift=phase(u,0.15,0.5);
        if(u<0.55){
          this.stand(H,-0.72,0.35,0.9,{hipY:0.80-(1-lift)*0.20,lean:0.42-lift*0.24,
            handA:at(-0.72,lerp(0.60,1.22,lift),0.35,0.9,0.58,0.16),
            handB:at(-0.72,lerp(0.56,1.14,lift),0.35,0.9,0.54,-0.16)});
          this.stand(P,0.78,0.30,-0.95,{hipY:0.80-(1-lift)*0.20,lean:0.42-lift*0.24,
            handA:at(0.78,lerp(0.60,1.22,lift),0.30,-0.95,0.58,0.16),
            handB:at(0.78,lerp(0.56,1.14,lift),0.30,-0.95,0.54,-0.16)});
          this.carry.visible=true;
          this.carry.position.set(0.02,lerp(0.42,1.24,lift),0.72);
          this.carry.rotation.set(0.2,1.45,0.25);
          if(lift>0.05&&lift<0.9)this.dirtFall(this.carry.position,u);
        }else{
          const wt=phase(u,0.55,1);
          const gx=lerp(0.02,-0.55,wt),gz=lerp(0.72,1.05,wt);
          this.carry.visible=true;this.carry.position.set(gx,1.24,gz);
          this.carry.rotation.set(0.2,1.45+wt*0.5,0.25);
          this.walk(H,gx-0.72,gz-0.35,heading(-0.57,0.33),wt*0.65,{
            handA:at(gx-0.72,1.22,gz-0.35,-1.05,0.55,0.16),handB:at(gx-0.72,1.14,gz-0.35,-1.05,0.52,-0.16),lean:0.16});
          this.walk(P,gx+0.72,gz-0.40,heading(-0.57,0.33),wt*0.65,{
            handA:at(gx+0.72,1.22,gz-0.40,-1.05,0.55,0.16),handB:at(gx+0.72,1.14,gz-0.40,-1.05,0.52,-0.16),lean:0.16});
        }
        break;}
      case 30:{ // menghidupkan kembali: amplas kasar->halus, lampu menyala, B tepuk tangan
        this.place(this.bench,0.30,0,-0.5,0.12);
        this.place(this.benchRoot,0.30,0.98,-0.5,0.4);
        const hand=this.sandPose(H,-0.60,0.30,1.08,0.30,-0.5,u,this.sand,this.benchRoot,3.4);
        this.dustAt(hand,u);
        this.place(this.lamp,1.0,0,-0.85,0.15);
        setLamp(this.lamp,phase(u,0.5,0.85));
        this.walkTo(B,1.25,0.75,0.92,0.62,u,0.1,0.5,-0.9,{brow:0.7});
        if(u>=0.5)this.applaud(B,0.92,0.62,-0.9,u);
        break;}
      case 31:{ // salaman: A maju, tangan bertemu persis di tengah, pompa; B+P tepuk tangan
        this.place(this.face,1.05,0,-1.35,0.25);
        const meet=phase(u,0.35,0.6);
        const pump=meet>0&&meet<1?0:Math.sin(u*Math.PI*8)*0.045*phase(u,0.6,0.75);
        const handPos=V3(0.02,1.10+pump,0.72);
        this.walkTo(H,-0.95,0.62,-0.48,0.62,u,0,0.4,1.05,
          {handA:handPos.clone(),lean:0.12});
        this.walkTo(A,0.95,0.62,0.52,0.62,u,0.05,0.45,-1.05,
          {handA:handPos.clone(),brow:0.45,lean:0.12});
        this.applaud(B,-1.0,0.95,0.7,u);
        this.applaud(P,1.05,0.95,-0.7,u+0.2);
        break;}
      case 32:{ // rezeki sekampung wide: semua bekerja/angkut/jual bersamaan
        this.place(this.face,-2.3,0,-1.7,0.45);this.place(this.animal,-0.85,0,-1.8,-0.3);
        this.place(this.table,0.55,0,-1.8,0.2);this.place(this.lamp,1.65,0,-1.7,0.1);
        setLamp(this.lamp,0.9);this.place(this.crateA,2.55,0,-1.0,-0.3);
        this.place(this.bench,-1.55,0,-0.75,0.15);
        this.place(this.benchRoot,-1.55,0.98,-0.75,0.4);
        const h1=this.sandPose(P,-1.85,0.0,1.08,-1.55,-0.75,u,this.sand,this.benchRoot);
        this.dustAt(h1,u);
        const ax=lerp(-1.2,1.9,phase(u,0.05,0.95));
        this.walk(A,ax,0.15,1.45,ax+1.2,{
          handA:at(ax,1.0,0.15,1.45,0.45,0.26),handB:at(ax,1.0,0.15,1.45,0.45,-0.26)});
        this.crateB.visible=true;
        this.crateB.position.copy(at(ax,0.60,0.15,1.45,0.60,0));this.crateB.rotation.y=1.45;
        const hx=lerp(-0.4,0.45,phase(u,0.1,0.7));
        if(u<0.7)this.walk(H,hx,0.95,1.3,hx+0.4,{
          handA:at(hx,1.35,0.95,1.3,0.45,0.28),handB:at(hx,1.30,0.95,1.3,0.45,-0.28)});
        else this.stand(H,0.45,0.95,0.35,{handA:at(0.45,1.62,0.95,0.35,0.42,0.34),
          handB:at(0.45,1.62,0.95,0.35,0.42,-0.34)});
        this.smallOrn.visible=true;
        this.smallOrn.position.set(hx+0.18,1.55,1.22);
        this.smallOrn.rotation.set(0.3,u*2.4,0.4);
        this.walkTo(B,-2.2,0.8,-1.35,0.95,u,0.1,0.7,0.95,{});
        this.walkTo(T,2.2,0.85,1.55,0.95,u,0.15,0.75,-0.95,{brow:0.55});
        this.walkTo(K,0.9,1.35,0.15,1.2,u,0.05,0.6,-1.1,{});
        this.birds.visible=true;this.updateBirds(u);
        break;}
      default:{ // 33 penutup: hero persembahkan ornamen, taruh di pedestal, rombongan merapat
        this.place(this.face,-0.92,0,-1.45,0.45);this.face.scale.setScalar(0.9);
        this.place(this.lamp,0.95,0,-1.25,0.15);setLamp(this.lamp,0.95);
        this.place(this.pedestal,0.08,0,-0.38,0);
        const put=phase(u,0.55,0.88);
        this.stand(H,-0.42,0.5,0.55,{handA:at(-0.42,lerp(1.36,1.02,put),0.5,0.55,lerp(0.58,0.72,put),0.16),
          handB:at(-0.42,lerp(1.28,0.98,put),0.5,0.55,lerp(0.58,0.70,put),-0.16),lean:0.08+put*0.14});
        this.smallOrn.visible=true;this.smallOrn.scale.setScalar(1.0);
        this.smallOrn.position.set(lerp(0.02,0.08,put),lerp(1.46,0.98,put),lerp(0.92,-0.36,put));
        this.smallOrn.rotation.set(0.3,lerp(0,1.7,u),0.4);
        this.walkTo(A,1.15,0.55,0.80,0.42,u,0.1,0.6,-0.65,{brow:0.45});
        this.walkTo(B,-1.15,0.65,-0.88,0.5,u,0.15,0.65,0.7,{});
        this.walkTo(K,0.75,1.1,0.55,0.9,u,0.2,0.7,-0.75,{brow:0.55});
        break;}
    }
    // kamera selalu hidup: ease tanpa berhenti, target ikut alur
    const c=CAM[beat-1];const e=camEase(u);
    const az=lerp(c[1],c[2],e)*Math.PI/180,dist=lerp(c[3],c[4],e),h=lerp(c[5],c[6],e);
    const tx=lerp(c[7],c[8],e),ty=lerp(c[9],c[10],e),tz=0;
    cam.position.set(tx+Math.sin(az)*dist,h,tz+Math.cos(az)*dist);
    cam.lookAt(tx,ty,tz);
    cam.updateProjectionMatrix();
  }
  private updateBirds(u:number){
    this.birds.children.forEach((b,i)=>{
      const t=(u*0.9+i*0.16)%1;
      b.position.set(lerp(-6,6,t),4.7+i*0.5+Math.sin(t*Math.PI*6+i)*0.16,-10-i*1.4);b.scale.setScalar(2.3);
      b.rotation.y=Math.PI/2;
      const flap=Math.sin((this.frame+i*9)*0.55)*0.65;
      b.traverse(o=>{
        if(o.name==="wingR")o.rotation.z=flap;
        if(o.name==="wingL")o.rotation.z=-flap;
      });
    });
  }
}
