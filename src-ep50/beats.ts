import * as THREE from "three";
import {V3,mat,box,cyl,sph,signTex,canvasTex,clamp,lerp,smooth,phase,blobShadow} from "./lib";
import {Person,Pose} from "./people";
import {Yard,rootPiece,rootPile,faceStatue,animalStatue,rootTable,rootChair,rootLamp,setLamp,
  workbench,crate,pickup,phoneProp,sandBlock,polishedM,rootM} from "./world";
import {beatLocal} from "./timing";
import {LIP_OPEN,LIP_W} from "./lipsync";

const fwd=(r:number)=>V3(Math.sin(r),0,Math.cos(r));
const side=(r:number)=>V3(Math.cos(r),0,-Math.sin(r));
const at=(x:number,y:number,z:number,r:number,f:number,s:number)=>{
  const fv=fwd(r),sv=side(r);return V3(x+fv.x*f+sv.x*s,y,z+fv.z*f+sv.z*s);};
const eyeAt=(f:number,off=0)=>((f+off)%127<4?0.12:1);

// Kamera SELALU hidup: [az0,az1,dist0,dist1,h0,h1,targetY] push/pull bergantian,
// arc |Δaz|>=14, |Δdist|>=0.5, smoothstep. Framing sedang 45-60%, CU ~65%,
// wide beat 26/27/32 saja.
export const CAM:[number,number,number,number,number,number,number][]=[
 [36,18,7.25,6.55,1.75,1.45,1.05],   //1 push arc hook pikul akar
 [-26,-8,6.25,6.95,1.5,1.75,1],    //2 pull perkenalan
 [-14,-32,7.45,6.75,1.85,1.55,0.95], //3 push hutan
 [42,26,7.05,6.35,1.6,1.4,1],      //4 push track pulang
 [30,14,6.85,7.55,1.55,1.85,0.95],   //5 pull tumpukan tumbuh
 [-18,-2,6.65,5.95,1.6,1.4,0.95],    //6 push warga heran
 [22,38,6.95,6.25,1.65,1.45,0.95],   //7 push kayu bakar
 [-30,-12,5.95,5.30,1.55,1.38,1.1], //8 push CU periksa lekuk
 [18,34,6.55,5.85,1.6,1.4,1],      //9 push amplas
 [-24,-6,7.35,6.65,1.8,1.55,1.15],   //10 push ilustrasi penampang
 [28,12,6.75,6.05,1.65,1.45,1.05],   //11 push patung wajah
 [-34,-16,6.95,6.25,1.6,1.42,0.9],   //12 push patung binatang
 [16,32,7.15,6.45,1.7,1.5,0.95],     //13 push meja kursi lampu
 [-20,-4,7.45,6.75,1.9,1.65,1.15],   //14 push patung besar
 [24,8,7.65,6.95,1.95,1.7,1.35],     //15 push pasang papan
 [-38,-20,7.05,6.35,1.65,1.45,1],  //16 push pajangan berjejer
 [12,28,6.55,7.25,1.55,1.8,0.95],    //17 pull ragu
 [-16,2,7.05,6.35,1.65,1.45,1],    //18 push pengunjung pesan
 [34,18,6.65,5.95,1.6,1.42,1.05],    //19 push handphone
 [-28,-10,7.55,6.85,1.8,1.55,0.95],  //20 push muat peti pickup
 [20,4,7.45,6.75,1.9,1.65,1.25],     //21 push ilustrasi peta ekspor
 [-22,-4,6.75,6.05,1.6,1.42,1],    //22 push pembeli lampu
 [30,14,7.25,6.55,1.7,1.5,0.95],     //23 push pengejek ikut kerja
 [-14,4,7.85,7.05,1.85,1.6,0.95],    //24 push puluhan pekerja
 [26,10,6.55,5.90,1.55,1.38,0.95],  //25 push belajar memoles
 [-18,0,9.70,8.90,2.5,2.2,1.1],      //26 wide wisata
 [16,32,9.90,9.10,2.6,2.3,1.2],      //27 wide Gumitir
 [-30,-12,7.05,6.35,1.65,1.45,0.95], //28 push akar dicari
 [38,22,7.35,6.65,1.8,1.55,0.9],     //29 push kayu tumbang
 [-18,0,6.35,5.65,1.55,1.38,1],    //30 push amplas->lampu nyala
 [24,8,6.85,6.15,1.6,1.42,1.05],     //31 push salaman
 [-16,2,9.60,8.80,2.45,2.15,1.1],    //32 wide rezeki sekampung
 [18,34,6.65,5.85,1.6,1.4,1.05],     //33 push penutup ornamen
];

export class Scene3d{
  root=new THREE.Group();
  private yard=new Yard();
  private hero=new Person({skin:0xe8b088,shirt:0x2e7d6b,pants:0x4a4238,hat:"cap",hatColor:0x5a3d24});
  private wargaA=new Person({skin:0xdb9c72,shirt:0x8c5a2e,pants:0x37474f,hat:"peci"});
  private wargaB=new Person({skin:0xf0bd96,shirt:0xa85d72,skirt:0x5a6b8c,hat:"hijab",hatColor:0xf3e6cf});
  private pekerja=new Person({skin:0xc98a5e,shirt:0xd9a441,pants:0x3d4a3a,hat:"bucket",hatColor:0x6b5a43});
  private pekerja2=new Person({skin:0xe8b088,shirt:0x4a7591,pants:0x333a44,hat:"hair",hatColor:0x1d1d22});
  private tamu=new Person({skin:0xf0bd96,shirt:0x7d5ba6,pants:0x2c3e50,hat:"hair",hatColor:0x2c2018,glasses:true});
  private tamuB=new Person({skin:0xe8b088,shirt:0xc2744a,skirt:0x37474f,hat:"bun",hatColor:0x3a2c20});
  private anak=new Person({skin:0xf2c49b,shirt:0xd94f3d,pants:0x2e5d8c,hat:"hair",hatColor:0x2c2018,scale:0.62});
  private cast:Person[];
  // props
  private carry=rootPiece(1.25,3);            // akar dipikul/dibawa hero
  private carry2=rootPiece(1.0,8);
  private pile=rootPile(8,9);
  private pileSmall=rootPile(4,14);
  private firewood=new THREE.Group();
  private bench=workbench(); private bench2=workbench();
  private benchRoot=rootPiece(1.15,17);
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
  private dust:THREE.Mesh[]=[];
  private frame=0;
  constructor(){
    this.cast=[this.hero,this.wargaA,this.wargaB,this.pekerja,this.pekerja2,this.tamu,this.tamuB,this.anak];
    const hemi=new THREE.HemisphereLight(0xcfe8ff,0x8a7a5c,0.95);
    const sun=new THREE.DirectionalLight(0xfff2d8,2.3);
    sun.position.set(7,11,6);sun.castShadow=true;
    sun.shadow.mapSize.set(512,512);
    sun.shadow.camera.left=-11;sun.shadow.camera.right=11;
    sun.shadow.camera.top=11;sun.shadow.camera.bottom=-11;
    sun.shadow.camera.far=34;sun.shadow.bias=-0.0006;sun.shadow.radius=4;
    this.root.add(hemi,sun,sun.target,this.yard.group);
    for(const p of this.cast)this.root.add(p.group);
    // tumpukan kayu bakar
    for(let i=0;i<9;i++){
      const log=cyl(0.09,0.10,0.95,rootM(0x9a7a52),0,0,0,10);
      log.rotation.z=Math.PI/2;log.rotation.y=(i%3-1)*0.14;
      log.position.set((i%3-1)*0.24,0.11+Math.floor(i/3)*0.19,(i%2)*0.12-0.06);
      this.firewood.add(log);
    }
    // ornamen kecil berjejer
    for(let i=0;i<5;i++){
      const o=i%2?rootPiece(0.5,70+i,true):faceStatue(0.62);
      o.position.set(-1.1+i*0.55,0.02,0);o.rotation.y=(i-2)*0.22;this.ornaments.add(o);
    }
    // pohon tumbang di hutan
    const trunk=cyl(0.24,0.30,3.4,rootM(0x7a5a3a),0,0.30,0,12);
    trunk.rotation.z=Math.PI/2;trunk.rotation.y=0.35;this.fallen.add(trunk);
    const stump=cyl(0.34,0.42,0.55,rootM(0x8a6844),-1.9,0.28,-0.5,12);this.fallen.add(stump);
    const fr=rootPile(5,33);fr.position.set(1.5,0,0.7);this.fallen.add(fr);
    // ILUSTRASI 1 (beat 10): penampang akar lingkaran tahun + separuh kasar/halus
    this.buildIllustRoot();
    // ILUSTRASI 2 (beat 21): peta ekspor peti meluncur Sidomulyo->Belgia/Cina
    this.buildIllustMap();
    // debu amplas (partikel kayu kecil, bukan sparkle)
    const dustM=mat(0xd8bd8f,1);
    for(let i=0;i<14;i++){const d=sph(0.016,dustM);d.castShadow=false;this.dust.push(d);this.root.add(d);}
    const props=[this.carry,this.carry2,this.pile,this.pileSmall,this.firewood,this.bench,this.bench2,
      this.benchRoot,this.sand,this.sand2,this.face,this.faceBig,this.animal,this.table,this.chair,
      this.lamp,this.ornaments,this.crateA,this.crateB,this.truck,this.phone,this.smallOrn,
      this.fallen,this.illust,this.illustMap];
    for(const p of props)this.root.add(p);
  }
  private panel(){
    const tex=canvasTex(64,256,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);
      gr.addColorStop(0,"#2a6d6a");gr.addColorStop(1,"#17494b");c.fillStyle=gr;c.fillRect(0,0,w,h);});
    const p=new THREE.Mesh(new THREE.PlaneGeometry(11,6.4),
      new THREE.MeshStandardMaterial({map:tex,roughness:0.95}));
    p.position.set(0,2.8,-2.4);p.receiveShadow=true;return p;
  }
  private buildIllustRoot(){
    this.illust.add(this.panel());
    const label=new THREE.MeshStandardMaterial({map:signTex("ILUSTRASI","#0d4a4f"),roughness:0.8});
    this.illust.add(box(1.7,0.42,0.06,label,0,3.55,-2.28));
    // penampang batang: silinder + lingkaran tahun di muka
    const ringsTex=canvasTex(512,512,(c,w,h)=>{
      c.fillStyle="#c9a06a";c.fillRect(0,0,w,h);
      for(let i=13;i>0;i--){c.strokeStyle=i%2?"#a67c48":"#8a6238";c.lineWidth=7;
        c.beginPath();c.arc(w/2,h/2,i*18,0,7);c.stroke();}
      c.fillStyle="#6d4c2f";c.beginPath();c.arc(w/2,h/2,15,0,7);c.fill();
    });
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.05,0.42,36),
      [rootM(),new THREE.MeshStandardMaterial({map:ringsTex,roughness:0.8}),rootM()]);
    disc.rotation.x=Math.PI/2;disc.position.set(-0.62,1.78,-0.9);disc.castShadow=true;
    disc.name="disc";this.illust.add(disc);
    // akar melengkung besar separuh kasar -> separuh mengkilap (dua potong menyambung)
    const rough=rootPiece(1.7,91,false);rough.position.set(0.72,1.02,-0.7);rough.rotation.z=0.5;
    const smoothP=rootPiece(1.7,91,true);smoothP.position.set(1.62,1.68,-0.7);smoothP.rotation.z=0.5;
    smoothP.name="smoothHalf";this.illust.add(rough,smoothP);
    const sb=sandBlock();sb.scale.setScalar(2.2);sb.position.set(1.05,1.55,-0.35);sb.rotation.z=0.5;
    sb.name="illustSand";this.illust.add(sb);
    const b=blobShadow(1.9,0.28);b.position.set(0.2,0.012,-0.7);this.illust.add(b);
  }
  private buildIllustMap(){
    this.illustMap.add(this.panel());
    const label=new THREE.MeshStandardMaterial({map:signTex("ILUSTRASI","#0d4a4f"),roughness:0.8});
    this.illustMap.add(box(1.7,0.42,0.06,label,0,3.55,-2.28));
    // bola dunia sederhana: bola biru + benua hijau gumpalan
    const globe=new THREE.Group();globe.name="globe";
    globe.add(sph(1.25,new THREE.MeshStandardMaterial({color:0x3d7db5,roughness:0.45}),0,0,0));
    const landM=mat(0x5da24c,0.9);
    const blobs:[number,number,number,number][]=[[0.5,0.55,1.05,0.42],[-0.75,0.3,0.95,0.5],[0.15,-0.55,1.12,0.36],
      [-0.35,-0.75,0.95,0.3],[0.95,-0.15,0.78,0.34],[-1.0,-0.35,0.72,0.3]];
    for(const [x,y,z,s] of blobs)globe.add(sph(s,landM,x,y,z,1,0.8,0.45));
    globe.scale.setScalar(0.82);globe.position.set(0.15,1.80,-1.1);this.illustMap.add(globe);
    // pin lokasi + label kota (prop peta, bukan label atas)
    const pin=(x:number,y:number,text:string,col:string)=>{
      const g=new THREE.Group();
      const head=sph(0.11,mat(0xc0392b,0.5),0,0.16,0);g.add(head);
      const tip=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.22,10),mat(0xc0392b,0.5));
      tip.rotation.x=Math.PI;tip.position.y=0.0;g.add(tip);
      const lab=new THREE.MeshStandardMaterial({map:signTex(text,col),roughness:0.8});
      g.add(box(0.92,0.26,0.04,lab,0,0.48,0));
      g.position.set(x,y,-0.55);return g;
    };
    this.illustMap.add(pin(-1.35,0.95,"SIDOMULYO","#5d4028"));
    this.illustMap.add(pin(1.15,2.85,"BELGIA","#2471a3"));
    this.illustMap.add(pin(1.62,1.70,"CINA","#b03a2e"));
    // peti kecil yang meluncur di busur (digerakkan di update)
    const fly=crate("AKAR");fly.scale.setScalar(0.62);fly.name="flyCrate";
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
      hipY:0.795+Math.abs(c)*0.018,...over});
  }
  private hideAll(){
    for(const p of this.cast)p.group.visible=false;
    for(const o of[this.carry,this.carry2,this.pile,this.pileSmall,this.firewood,this.bench,this.bench2,
      this.benchRoot,this.sand,this.sand2,this.face,this.faceBig,this.animal,this.table,this.chair,
      this.lamp,this.ornaments,this.crateA,this.crateB,this.truck,this.phone,this.smallOrn,
      this.fallen,this.illust,this.illustMap])o.visible=false;
    for(const d of this.dust)d.visible=false;
    setLamp(this.lamp,0);
  }
  private place(o:THREE.Object3D,x:number,y:number,z:number,ry=0){
    o.visible=true;o.position.set(x,y,z);o.rotation.set(0,ry,0);return o;}
  // hero memikul akar di bahu: tangan A menggenggam ujung akar di bahu
  private carryPose(x:number,z:number,rotY:number,dist:number|null,u:number){
    const bob=dist!==null?Math.abs(Math.cos(dist*7.4))*0.02:0;
    const shoulder=at(x,1.52+bob,z,rotY,0.02,0.30);
    const over:Partial<Pose>={handA:shoulder,handB:at(x,0.80,z,rotY,0.10,-0.38),lean:0.10};
    if(dist!==null)this.walk(this.hero,x,z,rotY,dist,over);
    else this.stand(this.hero,x,z,rotY,over);
    this.carry.visible=true;
    this.carry.position.copy(at(x,1.44+bob,z,rotY,-0.20,0.20));
    this.carry.rotation.set(0.12,rotY+1.35,0.10);
  }
  // mengampelas di meja: tangan A + blok amplas bergerak sepanjang akar di meja
  private sandPose(p:Person,x:number,z:number,rotY:number,benchX:number,benchZ:number,u:number,block:THREE.Object3D){
    const sweep=Math.sin(u*Math.PI*6)*0.26;
    const hand=V3(benchX+sweep,1.13,benchZ+0.06);
    const handB=V3(benchX-0.44,1.02,benchZ+0.20);
    this.stand(p,x,z,rotY,{handA:hand,handB,lean:0.22,headPitch:0.28});
    block.visible=true;block.position.copy(hand).y-=0.045;block.rotation.set(0,rotY,0);
    return hand;
  }
  private dustAt(c:THREE.Vector3,u:number){
    this.dust.forEach((d,i)=>{
      const ph=(u*3+i/14)%1;
      d.visible=true;
      d.position.set(c.x+Math.sin(i*2.4)*0.16*ph,c.y-0.05-ph*0.34,c.z+Math.cos(i*1.9)*0.13*ph);
      d.scale.setScalar(1-ph*0.5);
    });
  }
  update(frame:number,cam:THREE.PerspectiveCamera){
    this.frame=frame;
    const {beat,u}=beatLocal(frame);
    this.hideAll();
    this.yard.sign.visible=beat>=15;
    if(beat!==15)this.yard.sign.position.y=3.05;
    const H=this.hero,A=this.wargaA,B=this.wargaB,P=this.pekerja,P2=this.pekerja2,
      T=this.tamu,TB=this.tamuB,K=this.anak;
    let tx=0,tz=0;
    switch(beat){
      case 1:{ // hook: hero pikul akar busuk, tetangga menunjuk+geleng
        const x=lerp(-1.7,0.1,u),z=0.4;
        this.carryPose(x,z,1.25,x+1.7,u);
        this.place(this.pile,2.0,0,-1.4,0.4);
        this.stand(A,1.75,1.15,-0.7,{handA:at(1.75,1.30,1.15,-0.7,0.55,0.18),brow:-0.7,headYaw:0.2});
        this.stand(B,2.04,0.55,-0.95,{handA:at(2.04,1.15,0.55,-0.95,0.45,0.15),
          handB:at(2.04,1.02,0.55,-0.95,0.30,-0.1),brow:-0.6});
        tx=0.2;break;}
      case 2:{ // perkenalan di halaman
        this.stand(H,-0.7,0.3,0.35,{handA:at(-0.7,1.05,0.3,0.35,0.42,0.25)});
        this.place(this.pile,1.35,0,-0.9,0.4);
        this.place(this.face,-1.5,0,-1.2,0.5);
        this.stand(A,1.65,0.9,-0.6,{});this.stand(B,-1.6,0.9,0.55,{});
        break;}
      case 3:{ // hutan: hero jongkok mengambil akar
        this.place(this.fallen,0.7,0,-1.6,0.2);
        const bend=phase(u,0.15,0.5)*(1-phase(u,0.75,0.95));
        const hx=lerp(-1.5,-0.35,phase(u,0,0.3));
        if(u<0.3)this.walk(H,hx,0.5,1.1,hx+1.5,{});
        else this.stand(H,hx,0.5,0.9,{hipY:0.80-bend*0.30,lean:0.15+bend*0.5,
          handA:at(hx,0.85-bend*0.55,0.5,0.9,0.35+bend*0.3,0.15),
          handB:at(hx,0.85-bend*0.5,0.5,0.9,0.3+bend*0.25,-0.15),headPitch:bend*0.4});
        this.carry.visible=u>0.62;
        if(u>0.62){const lift=phase(u,0.62,0.95);
          this.carry.position.set(lerp(0.25,hx+0.35,lift),lerp(0.22,1.05,lift),0.75);
          this.carry.rotation.set(0.2,0.8,0.3);}
        tx=-0.2;break;}
      case 4:{ // bawa pulang dua akar
        const x=lerp(-2.0,0.6,u);
        this.carryPose(x,0.5,1.3,x+2.0,u);
        this.carry2.visible=true;
        this.carry2.position.copy(at(x,0.72,0.5,1.3,0.12,-0.42));
        this.carry2.rotation.set(0.4,1.9,0.9);
        this.place(this.pile,2.2,0,-1.2,0.4);
        tx=0;break;}
      case 5:{ // tumpukan makin tinggi: hero menaruh akar ke puncak
        this.place(this.pile,0.85,0,-0.7,0.4);
        const lift=phase(u,0.1,0.55);
        this.stand(H,-0.85,0.55,0.85,{handA:at(-0.85,lerp(1.0,1.75,lift),0.55,0.85,lerp(0.3,0.75,lift),0.12),
          handB:at(-0.85,lerp(0.95,1.6,lift),0.55,0.85,lerp(0.25,0.65,lift),-0.12),lean:0.12,headPitch:-0.15*lift});
        this.carry.visible=true;
        this.carry.position.set(lerp(-0.35,0.45,lift),lerp(1.05,1.38,lift),lerp(0.75,-0.2,lift));
        this.carry.rotation.set(0.15,0.9,0.3);
        this.stand(B,1.84,0.8,-0.7,{brow:0.7});
        break;}
      case 6:{ // warga heran menatap tumpukan
        this.place(this.pile,0.55,0,-0.8,0.4);
        this.stand(A,-1.15,0.75,0.75,{handA:at(-1.15,1.35,0.75,0.75,0.55,0.15),brow:0.8,headYaw:0.15});
        this.stand(B,-1.55,0.05,0.9,{handA:at(-1.6,1.5,0.35,0.9,0.25,0.42),
          handB:at(-1.6,1.5,0.35,0.9,0.25,-0.42),brow:0.8}); // angkat bahu heran
        this.stand(H,1.72,0.5,-0.8,{});
        break;}
      case 7:{ // cuma kayu bakar: warga menunjuk tumpukan kayu bakar
        this.place(this.firewood,1.55,0,-0.7,0.3);
        this.place(this.pileSmall,-1.9,0,-1.1,0.7);
        this.stand(A,0.15,0.7,0.65,{handA:at(0.15,1.15,0.7,0.65,0.6,0.15),brow:-0.5});
        this.carryPose(-1.0,0.75,0.5,null,u);
        break;}
      case 8:{ // CU hero memutar akar memeriksa lekuk
        const rot=lerp(-0.4,0.9,u);
        this.stand(H,-0.55,0.35,0.3,{handA:at(-0.55,1.28,0.35,0.3,0.48,0.20),
          handB:at(-0.55,1.12,0.35,0.3,0.48,-0.22),headPitch:0.22,lean:0.14});
        this.carry.visible=true;
        this.carry.position.set(-0.12,1.30,0.85);this.carry.scale.setScalar(1.08);this.carry.rotation.set(0.3,rot,0.45);
        this.place(this.pileSmall,-2.2,0,-1.3,0.5);
        tx=-0.1;break;}
      case 9:{ // mengampelas di meja kerja
        this.place(this.bench,0.45,0,-0.35,0.15);
        this.place(this.benchRoot,0.45,0.95,-0.35,0.4);
        const hand=this.sandPose(H,-0.5,0.35,1.05,0.45,-0.35,u,this.sand);
        this.dustAt(hand,u);
        this.place(this.pileSmall,2.2,0,-1.4,0.6);
        break;}
      case 10:{ // ILUSTRASI penampang + kasar->halus, hero menunjuk
        this.illust.visible=true;
        const disc=this.illust.getObjectByName("disc");if(disc)disc.rotation.z=u*0.9;
        const sb=this.illust.getObjectByName("illustSand");
        if(sb)sb.position.x=1.05+Math.sin(u*Math.PI*5)*0.22;
        this.stand(H,-1.02,0.15,0.65,{handA:at(-1.22,1.45,0.15,0.65,0.6,0.15),headYaw:0.2});
        tx=0.1;break;}
      case 11:{ // patung wajah terungkap
        const rise=phase(u,0.05,0.4);
        this.place(this.face,0.75,(1-rise)*-0.0,-0.75,0.35);
        this.face.scale.setScalar(0.85+rise*0.15);
        this.stand(H,-0.95,0.5,0.7,{handA:at(-0.95,1.35,0.5,0.7,0.55,0.18)});
        this.stand(A,1.62,0.85,-0.75,{brow:0.9,handA:at(1.8,1.45,0.65,-0.75,0.3,0.35),
          handB:at(1.8,1.45,0.65,-0.75,0.3,-0.35)});
        break;}
      case 12:{ // patung binatang, anak menyentuh
        this.place(this.animal,0.45,0,-0.7,-0.35);
        this.stand(H,-1.15,0.55,0.75,{handA:at(-1.15,1.0,0.55,0.75,0.5,0.15)});
        const kx=lerp(2.3,1.12,phase(u,0.1,0.5));
        if(u<0.5)this.walk(K,kx,0.75,-1.15,2.3-kx,{});
        else this.stand(K,kx,0.75,-1.15,{handA:at(kx,0.72,0.75,-1.15,0.42,0.12),brow:0.6});
        break;}
      case 13:{ // meja kursi lampu
        this.place(this.table,0.30,0,-0.95,0.3);
        this.place(this.chair,1.02,0,-0.8,-0.4);
        this.place(this.lamp,1.38,0,-0.5,0.2);setLamp(this.lamp,phase(u,0.35,0.6));
        this.stand(H,-0.95,0.8,0.45,{handA:at(-0.15,1.3,0.95,0.15,0.5,0.42),
          handB:at(-0.15,1.3,0.95,0.15,0.5,-0.42)});
        this.stand(TB,1.85,0.85,-0.8,{brow:0.6});
        break;}
      case 14:{ // patung besar + ornamen kecil
        this.place(this.faceBig,1.02,0,-1.15,0.3);
        this.place(this.ornaments,-0.95,0.02,-0.55,0.15);
        this.stand(H,-0.35,0.85,0.25,{handA:at(-0.35,1.65,0.85,0.25,0.45,0.3),headPitch:-0.2});
        this.stand(T,2.08,0.75,-0.85,{headPitch:-0.35,brow:0.7});
        break;}
      case 15:{ // membangun Rumah Akar: hero+pekerja mengangkat papan
        const lift=phase(u,0.15,0.7);
        this.yard.sign.visible=true;
        this.yard.sign.position.y=lerp(1.55,3.05,lift);
        this.stand(H,-1.75,0.7,0.45,{handA:at(-1.75,lerp(1.2,1.95,lift),0.7,0.45,0.4,0.2),
          handB:at(-1.75,lerp(1.15,1.9,lift),0.7,0.45,0.4,-0.2),headPitch:-0.25*lift});
        this.stand(P,0.75,0.7,-0.35,{handA:at(0.75,lerp(1.2,1.95,lift),0.7,-0.35,0.4,0.2),
          handB:at(0.75,lerp(1.15,1.9,lift),0.7,-0.35,0.4,-0.2),headPitch:-0.25*lift});
        this.place(this.pile,2.5,0,-1.5,0.4);
        tx=-0.4;break;}
      case 16:{ // karya dipajang berjejer, hero menata
        this.place(this.face,-2.3,0,-1.5,0.45);
        this.place(this.animal,-0.55,0,-1.45,-0.3);
        this.place(this.table,1.15,0,-1.5,0.2);
        this.place(this.lamp,2.5,0,-1.45,0.1);setLamp(this.lamp,0.8);
        const hx=lerp(-1.6,1.7,u);
        this.walk(H,hx,0.75,1.35,hx+1.6,{handA:at(hx,1.25,0.75,1.35,0.45,0.25)});
        tx=0;break;}
      case 17:{ // masih diragukan: warga geleng, hero tetap mengamplas
        this.place(this.bench,0.95,0,-0.5,0.1);
        this.place(this.benchRoot,0.95,0.95,-0.5,0.4);
        const hand=this.sandPose(H,0.05,0.3,1.05,0.95,-0.5,u,this.sand);
        this.dustAt(hand,u);
        const shake=Math.sin(u*Math.PI*7)*0.28;
        this.stand(A,-1.12,0.8,0.8,{headYaw:shake,brow:-0.6,
          handA:at(-1.12,1.05,0.8,0.8,0.35,0.4),handB:at(-1.12,1.05,0.8,0.8,0.35,-0.4)});
        this.stand(B,-1.58,0.15,0.95,{headYaw:-shake,brow:-0.5});
        break;}
      case 18:{ // pengunjung datang memesan, serah ornamen
        this.place(this.face,-1.55,0,-1.3,0.45);
        this.place(this.ornaments,1.55,0.02,-0.9,-0.15);
        const txp=lerp(2.9,1.15,phase(u,0,0.45));
        if(u<0.45)this.walk(T,txp,0.85,-1.2,2.9-txp,{});
        else this.stand(T,txp,0.85,-1.0,{handA:at(txp,1.05,0.85,-1.0,0.55,0.12),brow:0.5});
        const give=phase(u,0.55,0.85);
        this.stand(H,-0.35,0.7,0.95,{handA:at(-0.35,1.08,0.7,0.95,lerp(0.3,0.72,give),0.1)});
        this.smallOrn.visible=true;
        this.smallOrn.position.set(lerp(0.25,0.72,give),1.14,0.95);
        this.smallOrn.rotation.set(0.3,0.7,0.4);
        break;}
      case 19:{ // kabar menyebar lewat handphone
        this.stand(B,-0.55,0.55,0.35,{handA:at(-0.55,1.22,0.55,0.35,0.42,0.10),
          handB:at(-0.55,1.18,0.55,0.35,0.42,-0.10),headPitch:0.3});
        this.phone.visible=true;
        this.phone.position.copy(at(-0.55,1.30,0.55,0.35,0.46,0));
        this.phone.rotation.set(-0.25,0.35,0);
        this.stand(A,0.85,0.75,-0.35,{lean:0.16,headYaw:-0.25,brow:0.6});
        this.stand(P,1.56,0.35,-0.7,{brow:0.6});
        this.stand(H,-1.38,0.2,0.7,{});
        this.place(this.face,2.6,0,-1.5,0.2);
        tx=0.2;break;}
      case 20:{ // peti dimuat ke pickup Bali/Yogya
        this.place(this.truck,2.05,0,-1.15,-0.5);
        this.place(this.crateB,-1.9,0,-0.9,0.3);
        const lift=phase(u,0.15,0.8);
        const px=lerp(-0.9,0.95,lift);
        this.walk(P,px,0.75,1.3,px+0.9,{
          handA:at(px,1.02,0.75,1.3,0.48,0.30),handB:at(px,1.02,0.75,1.3,0.48,-0.30),lean:0.14});
        this.crateA.visible=true;
        this.crateA.position.copy(at(px,0.62,0.75,1.3,0.62,0));
        this.crateA.rotation.y=1.3;
        this.stand(H,-1.5,0.7,0.8,{handA:at(-1.96,1.3,0.7,0.8,0.5,0.2)});
        tx=0.3;break;}
      case 21:{ // ILUSTRASI peta ekspor
        this.illustMap.visible=true;
        const globe=this.illustMap.getObjectByName("globe");
        if(globe)globe.rotation.y=u*0.85;
        const fly=this.illustMap.getObjectByName("flyCrate");
        if(fly){const t=u;
          fly.position.set(lerp(-1.35,1.35,t),0.95+Math.sin(t*Math.PI)*1.75+t*1.15,-0.45);
          fly.rotation.set(0,t*2.4,Math.sin(t*Math.PI)*0.35);}
        this.stand(H,-1.08,0.15,0.7,{handA:at(-1.3,1.5,0.15,0.7,0.55,0.15),headYaw:0.2});
        tx=0.1;break;}
      case 22:{ // pembeli menerima lampu, jempol naik
        this.place(this.lamp,0.62,0,-0.65,0.15);setLamp(this.lamp,phase(u,0.2,0.5));
        this.place(this.crateA,1.72,0,-0.85,-0.3);
        this.stand(T,1.28,0.75,-0.85,{handA:at(1.56,1.45,0.75,-0.85,0.35,0.30),brow:0.6});
        this.stand(H,-0.75,0.65,0.75,{handA:at(-0.75,1.25,0.65,0.75,0.55,0.18)});
        break;}
      case 23:{ // pengejek ikut bekerja mengamplas
        this.place(this.bench,-0.62,0,-0.45,0.12);
        this.place(this.bench2,1.02,0,-0.45,-0.12);
        this.place(this.benchRoot,-0.62,0.95,-0.45,0.4);
        const h1=this.sandPose(A,-1.38,0.3,1.05,-0.62,-0.45,u,this.sand);
        this.dustAt(h1,u);
        this.sandPose(B,0.28,0.3,1.05,1.02,-0.45,u+0.37,this.sand2);
        this.stand(H,1.62,0.7,-0.8,{handA:at(2.08,1.3,0.7,-0.8,0.45,0.2)});
        break;}
      case 24:{ // puluhan pekerja: amplas, kemas, jual
        this.place(this.bench,-1.22,0,-0.7,0.15);
        this.place(this.benchRoot,-1.22,0.95,-0.7,0.4);
        const h1=this.sandPose(P,-1.85,0.15,1.05,-1.22,-0.7,u,this.sand);
        this.dustAt(h1,u);
        this.place(this.crateA,0.32,0,-0.75,0.25);
        this.place(this.crateB,1.12,0,-0.95,-0.2);
        const pack=phase(u,0.1,0.5)*(1-phase(u,0.7,0.95));
        this.stand(P2,-0.15,0.55,0.7,{hipY:0.80-pack*0.22,lean:0.1+pack*0.35,
          handA:at(-0.15,1.0-pack*0.35,0.55,0.7,0.4+pack*0.25,0.18),
          handB:at(-0.15,1.0-pack*0.35,0.55,0.7,0.4+pack*0.25,-0.18)});
        this.place(this.ornaments,1.85,0.02,-0.4,-0.3);
        this.stand(H,1.42,0.85,-0.55,{handA:at(1.85,1.15,0.85,-0.55,0.5,0.15)});
        this.stand(T,2.05,0.9,-1.0,{brow:0.5});
        tx=0.2;break;}
      case 25:{ // pengunjung+anak belajar memoles
        this.place(this.bench,0.55,0,-0.4,0.1);
        this.place(this.benchRoot,0.55,0.95,-0.4,0.4);
        const hand=this.sandPose(TB,-0.4,0.3,1.05,0.55,-0.4,u,this.sand);
        this.dustAt(hand,u);
        this.stand(K,1.15,0.75,-0.5,{handA:at(1.15,0.85,0.75,-0.5,0.4,0.12),brow:0.6,lean:0.15});
        this.stand(H,-1.3,0.65,0.75,{handA:at(-1.3,1.3,0.65,0.75,0.5,0.18)});
        break;}
      case 26:{ // wide wisata edukasi
        this.place(this.face,-3.1,0,-1.6,0.45);this.place(this.animal,-1.15,0,-1.7,-0.3);
        this.place(this.table,0.85,0,-1.7,0.2);this.place(this.lamp,2.35,0,-1.6,0.1);
        setLamp(this.lamp,0.8);this.place(this.ornaments,3.6,0.02,-0.9,-0.3);
        this.stand(H,-0.4,0.9,0.3,{handA:at(-0.4,1.35,0.9,0.3,0.5,0.4),
          handB:at(-0.4,1.35,0.9,0.3,0.5,-0.4)});
        this.stand(T,1.7,0.8,-0.6,{});this.stand(TB,2.16,0.5,-0.85,{});
        this.stand(K,-1.6,0.7,0.6,{});this.stand(A,-2.48,0.4,0.8,{});
        break;}
      case 27:{ // wide kaki Gunung Gumitir
        this.place(this.faceBig,2.7,0,-1.9,0.3);
        this.place(this.pile,-2.9,0,-1.7,0.4);
        this.stand(H,-0.55,0.85,0.3,{handA:at(-0.55,1.6,0.85,0.3,0.45,0.3),headPitch:-0.18});
        this.stand(A,0.75,0.65,-0.3,{});this.stand(B,1.7,0.45,-0.6,{});
        this.stand(P,-1.85,0.55,0.55,{});
        tx=-0.2;break;}
      case 28:{ // akar kini dicari orang: antre pengunjung
        this.place(this.pile,1.55,0,-1.15,0.4);
        const x=lerp(-1.9,-0.85,u);
        this.carryPose(x,0.65,1.25,x+2.2,u);
        this.stand(T,1.15,0.85,-0.75,{handA:at(1.15,1.3,0.85,-0.75,0.55,0.15),brow:0.6});
        this.stand(TB,1.72,0.7,-0.9,{brow:0.6});
        this.stand(K,0.25,1.05,-0.55,{});
        break;}
      case 29:{ // bahan kayu tumbang di hutan
        this.place(this.fallen,0.55,0,-1.5,0.15);
        const lift=phase(u,0.35,0.8);
        this.stand(H,-0.85,0.6,0.85,{hipY:0.80-(1-lift)*0.16,lean:0.35-lift*0.2,
          handA:at(-0.85,lerp(0.62,1.25,lift),0.6,0.85,0.55,0.15),
          handB:at(-0.85,lerp(0.58,1.15,lift),0.6,0.85,0.5,-0.15)});
        this.carry.visible=true;
        this.carry.position.set(lerp(-0.05,0.05,lift),lerp(0.35,1.28,lift),1.05);
        this.carry.rotation.set(0.25,0.9,0.35);
        break;}
      case 30:{ // menghidupkan kembali: amplas lalu lampu menyala
        this.place(this.bench,0.5,0,-0.4,0.12);
        this.place(this.benchRoot,0.5,0.95,-0.4,0.4);
        const hand=this.sandPose(H,-0.45,0.35,1.05,0.5,-0.4,u,this.sand);
        this.dustAt(hand,u);
        this.place(this.lamp,1.42,0,-0.7,0.15);
        setLamp(this.lamp,phase(u,0.55,0.85));
        this.stand(B,1.95,0.65,-0.9,{brow:0.7});
        break;}
      case 31:{ // salaman pengejek lama
        this.place(this.face,2.35,0,-1.4,0.25);
        const shake=Math.sin(u*Math.PI*8)*0.05;
        this.stand(H,-0.42,0.6,1.05,{handA:at(-0.75,1.08+shake,0.6,1.05,0.62,0.05)});
        this.stand(A,0.52,0.6,-1.05,{handA:at(0.85,1.08-shake,0.6,-1.05,0.62,0.05),brow:0.4});
        this.stand(B,-1.68,0.5,0.7,{});this.stand(P,1.76,0.45,-0.7,{});
        break;}
      case 32:{ // wide rezeki sekampung
        this.place(this.face,-3.2,0,-1.7,0.45);this.place(this.animal,-1.2,0,-1.8,-0.3);
        this.place(this.table,0.8,0,-1.8,0.2);this.place(this.lamp,2.3,0,-1.7,0.1);
        setLamp(this.lamp,0.9);this.place(this.crateA,3.55,0,-1.0,-0.3);
        this.stand(H,-0.35,0.95,0.25,{handA:at(-0.35,1.55,0.95,0.25,0.4,0.42),
          handB:at(-0.35,1.55,0.95,0.25,0.4,-0.42)});
        this.smallOrn.visible=true;this.smallOrn.position.set(-0.35,1.72,1.35);
        this.smallOrn.rotation.set(0.3,u*2.2,0.4);
        this.stand(A,-1.76,0.7,0.6,{});this.stand(B,-2.56,0.35,0.85,{});
        this.stand(P,1.35,0.75,-0.5,{});this.stand(T,2.0,0.6,-0.8,{});
        this.stand(K,0.65,1.15,-0.35,{});
        break;}
      default:{ // 33 penutup: ornamen dipersembahkan
        this.place(this.face,-2.35,0,-1.35,0.45);
        this.place(this.lamp,2.3,0,-1.2,0.15);setLamp(this.lamp,0.9);
        this.stand(H,-0.45,0.55,0.35,{handA:at(-0.45,1.32,0.55,0.35,0.55,0.16),
          handB:at(-0.45,1.24,0.55,0.35,0.55,-0.16),lean:0.08});
        this.smallOrn.visible=true;
        this.smallOrn.position.set(0.02,1.42,1.02);
        this.smallOrn.rotation.set(0.3,lerp(0,1.6,u),0.4);
        this.stand(A,1.25,0.7,-0.55,{});this.stand(B,-1.72,0.65,0.65,{});
        this.stand(K,1.72,0.85,-0.8,{});
        tx=-0.15;break;}
    }
    // kamera hidup smoothstep arc+push/pull
    const c=CAM[beat-1];const e=smooth(u);
    const az=lerp(c[0],c[1],e)*Math.PI/180,dist=lerp(c[2],c[3],e),h=lerp(c[4],c[5],e);
    cam.position.set(tx+Math.sin(az)*dist,h,tz+Math.cos(az)*dist);
    cam.lookAt(tx,c[6],tz);
    cam.updateProjectionMatrix();
  }
}
