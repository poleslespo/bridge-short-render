import * as THREE from "three";
import {V3,mat,box,cyl,sph,tubeBetween,signTex,pageTex,canvasTex,clamp,lerp,smooth,phase,mixV,blobShadow} from "./lib";
import {Person,heroOpts,Pose} from "./people";
import {Street,Becak,openBook,closedBook,bookStack} from "./world";
import {beatLocal} from "./timing";
import {LIP_OPEN,LIP_W} from "./lipsync";

const fwd=(r:number)=>V3(Math.sin(r),0,Math.cos(r));
const side=(r:number)=>V3(Math.cos(r),0,-Math.sin(r));
const at=(x:number,y:number,z:number,r:number,f:number,s:number)=>{
  const fv=fwd(r),sv=side(r);return V3(x+fv.x*f+sv.x*s,y,z+fv.z*f+sv.z*s);};
const eyeAt=(f:number,off=0)=>((f+off)%127<4?0.12:1);

// Kamera SELALU aktif: [az0,az1,dist0,dist1,h0,h1] tiap beat |Δaz|>=12, |Δdist|>=0.45,
// push/pull bergantian, smoothstep. Framing sedang aktor 45-60%, CU maks ~65%, wide beat 11/29/32.
export const CAM:[number,number,number,number,number,number][]=[
 [38,18,6.10,5.40,1.68,1.38],   //1 push arc
 [-24,-6,5.00,5.60,1.48,1.68],   //2 pull
 [-16,-32,6.30,5.60,1.78,1.48],   //3 push track
 [44,30,5.90,5.30,1.58,1.38],   //4 push side
 [44,28,5.70,6.30,1.48,1.78],   //5 pull track side
 [14,2,5.00,4.30,1.58,1.33],   //6 push CU baca
 [-18,2,5.40,6.10,1.58,1.78],   //7 pull reveal ibu
 [26,10,6.00,5.30,1.68,1.43],   //8 push serah buku
 [-30,-12,5.60,6.20,1.58,1.78],   //9 pull
 [-56,-40,5.90,5.20,1.48,1.32],   //10 push rak dari belakang
 [30,12,8.30,7.50,2.38,2.08],   //11 wide pull->push track
 [-16,4,7.00,6.30,1.78,1.53],   //12 push warga heran
 [14,32,5.70,5.10,1.53,1.38],   //13 push mari baca
 [-62,-46,5.10,4.45,1.58,1.42],   //14 push CU rak label dari belakang
 [44,30,6.10,5.50,1.68,1.48],   //15 track push
 [-22,-4,5.40,6.10,1.58,1.78],   //16 pull pedagang baca
 [18,36,5.90,5.30,1.63,1.43],   //17 push pinjam pulang
 [-28,-10,6.00,5.40,1.68,1.48],   //18 push stack
 [12,30,5.50,6.10,1.48,1.73],   //19 pull tanpa ribet
 [-14,6,7.70,7.00,1.88,1.68],   //20 push tiga pembaca
 [24,8,5.80,5.10,1.68,1.43],   //21 push buku mahal
 [-20,0,6.10,6.80,1.78,2.08],   //22 pull gedung
 [14,30,6.95,6.15,1.78,1.58],   //23 push ilustrasi buku
 [-26,-8,6.20,5.50,1.73,1.53],   //24 push koleksi
 [-58,-42,6.00,5.30,1.50,1.34],   //25 push ganti buku rak dari belakang
 [10,28,5.60,5.00,1.58,1.38],   //26 push buku baru
 [-18,0,5.90,5.30,1.63,1.43],   //27 push listrik
 [44,30,6.30,5.60,1.73,1.53],   //28 track listrik
 [22,6,8.50,7.70,2.48,2.18],   //29 wide tugu
 [-24,-6,6.10,5.40,1.68,1.48],   //30 push bergantian
 [14,2,4.60,4.05,1.53,1.38],   //31 push CU target
 [34,16,8.10,7.40,2.28,1.98],   //32 wide track
 [20,38,6.00,5.30,1.68,1.43],   //33 push penutup
];

export class Scene3d{
  root=new THREE.Group();
  private street=new Street(); private becak=new Becak();
  private hero=new Person(heroOpts());
  private ibu=new Person({skin:0xf0bd96,shirt:0xa85d72,skirt:0x5a6b8c,hat:"hijab",hatColor:0xf3e6cf});
  private anak=new Person({skin:0xf2c49b,shirt:0xd9a441,pants:0x8c3b2e,hat:"hair",hatColor:0x2c2018,scale:0.62});
  private penumpang=new Person({skin:0xf0bd96,shirt:0x4a7591,skirt:0x37474f,hat:"bun",hatColor:0x2c2018});
  private mahasiswa=new Person({skin:0xe8b088,shirt:0x55708f,pants:0x333a44,hat:"hair",hatColor:0x1d1d22,glasses:true,backpack:0xc0392b});
  private pedagang=new Person({skin:0xdb9c72,shirt:0x718c4e,skirt:0x6d4c2f,hat:"bun",hatColor:0x3a2c20,apron:true});
  private pemulung=new Person({skin:0xc98a5e,shirt:0x8a7a5c,pants:0x4c4438,hat:"bucket",hatColor:0x6b5a43,backpack:0xb8a888});
  private wargaA=new Person({skin:0xe8b088,shirt:0x3d7263,pants:0x4a4238,hat:"peci"});
  private wargaB=new Person({skin:0xf0bd96,shirt:0xc2744a,skirt:0x4a5d7a,hat:"hijab",hatColor:0xbcd6e8});
  private pelanggan=new Person({skin:0xdb9c72,shirt:0x6f5f84,pants:0x37474f,hat:"cap",hatColor:0x37474f});
  private petugas=new Person({skin:0xe8b088,shirt:0xe8e3d5,pants:0x2c3e50,hat:"cap",hatColor:0x2c3e50});
  private cast:Person[];
  private openA=openBook(0xc0392b); private openB=openBook(0x2471a3);
  private openC=openBook(0x229954); private openD=openBook(0xd4ac0d);
  private closedA=closedBook(0x2471a3,"BUKU BARU",0.26,0.36,0.05);
  private closedB=closedBook(0xc0392b,"",0.26,0.36,0.05);
  private stackA=bookStack(4,3); private stackB=bookStack(3,7);
  private shelfBoard:THREE.Group; private keyProp=new THREE.Group();
  private giant=new THREE.Group(); private giantPage:THREE.Group;
  private props:THREE.Object3D[]=[];
  private frame=0;
  constructor(){
    this.cast=[this.hero,this.ibu,this.anak,this.penumpang,this.mahasiswa,this.pedagang,
      this.pemulung,this.wargaA,this.wargaB,this.pelanggan,this.petugas];
    const hemi=new THREE.HemisphereLight(0xcfe8ff,0x8a7a5c,0.95);
    const sun=new THREE.DirectionalLight(0xfff2d8,2.3);
    sun.position.set(7,11,6);sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.camera.left=-11;sun.shadow.camera.right=11;
    sun.shadow.camera.top=11;sun.shadow.camera.bottom=-11;
    sun.shadow.camera.far=34;sun.shadow.bias=-0.0006;sun.shadow.radius=4;
    this.root.add(hemi,sun,sun.target);
    this.street.group.traverse(o=>{o.castShadow=false;});
    this.root.add(this.street.group,this.becak.group);
    for(const p of this.cast)this.root.add(p.group);
    // papan rak yang dipasang beat 10
    this.shelfBoard=new THREE.Group();
    const woodM=mat(0x8a5a33,0.88);
    this.shelfBoard.add(box(0.26,0.045,1.0,woodM,0,0,0));
    // kunci becak listrik di telapak tangan
    const chrome=new THREE.MeshStandardMaterial({color:0xd8dee2,roughness:0.25,metalness:0.85});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.045,0.011,8,18),chrome);ring.rotation.x=Math.PI/2;
    this.keyProp.add(ring,box(0.035,0.02,0.11,chrome,0,0,0.09));
    // ILUSTRASI beat 23: buku terbuka raksasa di stand kayu, panel teal, label ILUSTRASI
    const panelTex=canvasTex(64,256,(c,w,h)=>{const gr=c.createLinearGradient(0,0,0,h);
      gr.addColorStop(0,"#2a6d6a");gr.addColorStop(1,"#17494b");c.fillStyle=gr;c.fillRect(0,0,w,h);});
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(10,6),
      new THREE.MeshStandardMaterial({map:panelTex,roughness:0.95}));
    panel.position.set(0,2.7,-1.18);panel.receiveShadow=true;this.giant.add(panel);
    const label=new THREE.MeshStandardMaterial({map:signTex("ILUSTRASI","#0d4a4f"),roughness:0.8});
    this.giant.add(box(1.7,0.42,0.06,label,0,3.25,-1.08));
    // stand: dua kaki + palang, buku menapak palang
    for(const s of[1,-1]){
      this.giant.add(tubeBetween(V3(s*0.85,0,0.35),V3(s*0.62,1.02,-0.05),0.045,woodM));
      this.giant.add(tubeBetween(V3(s*0.85,0,-0.45),V3(s*0.62,1.02,-0.05),0.045,woodM));
    }
    this.giant.add(box(1.36,0.07,0.10,woodM,0,1.02,0.28));
    const bigBook=new THREE.Group();bigBook.position.set(0,1.58,-0.05);bigBook.rotation.x=0.52;
    bigBook.add(box(2.26,0.05,1.50,mat(0xb03a2e,0.65),0,-0.055,0));
    bigBook.add(box(2.18,0.07,1.44,mat(0xfff6df,0.95),0,-0.01,0));
    const pageM=new THREE.MeshStandardMaterial({map:pageTex("BECAK PUSTAKA"),roughness:0.95});
    const pageM2=new THREE.MeshStandardMaterial({map:pageTex("GRATIS"),roughness:0.95});
    for(const s of[1,-1]){
      const pivot=new THREE.Group();pivot.rotation.z=s*-0.10;
      const pg=box(1.07,0.03,1.42,s>0?pageM:pageM2,s*0.545,0.035,0);pivot.add(pg);bigBook.add(pivot);
    }
    // halaman yang berbalik mengelilingi punggung buku
    this.giantPage=new THREE.Group();
    const flip=box(1.06,0.02,1.40,pageM2,0.53,0.07,0);this.giantPage.add(flip);
    bigBook.add(this.giantPage);
    // mini becak + pembaca menempel di halaman kiri (ilustrasi di atas kertas)
    const mini=new THREE.Group();mini.position.set(-0.55,0.06,0.18);mini.rotation.x=-0.15;
    mini.add(box(0.52,0.20,0.30,mat(0x2e6f61,0.6),0,0.16,0));
    mini.add(box(0.30,0.24,0.28,mat(0xc79a52,0.6),-0.02,0.36,0));
    for(const [wx,wz] of[[0.20,0.17],[0.20,-0.17],[-0.30,0]] as const){
      const w=new THREE.Mesh(new THREE.TorusGeometry(0.09,0.022,8,18),mat(0x232323,0.9));
      w.position.set(wx,0.09,wz);mini.add(w);}
    for(let i=0;i<5;i++)mini.add(box(0.05,0.16,0.035,mat([0xc0392b,0x2471a3,0x229954,0xd4ac0d,0x7d3c98][i],0.7),-0.16+i*0.07,0.44,0.10));
    mini.add(sph(0.09,mat(0xf2c49b,0.65),0.42,0.34,0.05));
    mini.add(box(0.13,0.22,0.11,mat(0xc25e7a,0.85),0.42,0.15,0.05));
    bigBook.add(mini);
    this.giant.add(bigBook);
    const gblob=blobShadow(1.5,0.28);gblob.position.set(0,0.012,0);this.giant.add(gblob);
    this.props=[this.openA,this.openB,this.openC,this.openD,this.closedA,this.closedB,
      this.stackA,this.stackB,this.shelfBoard,this.keyProp,this.giant];
    for(const p of this.props)this.root.add(p);
  }
  // ---------- pose helpers (kontak nyata: tangan = titik genggam prop) ----------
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
    const feet={footA:at(x,0.02+Math.max(0,c)*0.075,z,rotY,s*0.25,0.14),
      footB:at(x,0.02+Math.max(0,-c)*0.075,z,rotY,-s*0.25,-0.14),hipY:0.795+Math.abs(c)*0.018};
    this.stand(p,x,z,rotY,{...feet,...over});
  }
  private read(p:Person,x:number,z:number,rotY:number,book:THREE.Group,over:Partial<Pose>={},hipY=0.80,bookY?:number){
    const cy=bookY??(hipY+0.44)*p.scaleF;
    book.scale.setScalar(p.scaleF<0.8?0.82:1);
    const c=at(x,cy,z,rotY,0.36,0);
    book.visible=true;book.position.copy(c);
    book.rotation.order="YXZ";book.rotation.set(0.40,rotY,0);
    this.stand(p,x,z,rotY,{hipY,lean:0.14,headPitch:0.34,
      handA:at(x,cy-0.075*p.scaleF,z,rotY,0.27*p.scaleF+0.03,0.24*(p.scaleF<0.8?0.82:1)),handB:at(x,cy-0.075*p.scaleF,z,rotY,0.27*p.scaleF+0.03,-0.24*(p.scaleF<0.8?0.82:1)),...over});
  }
  private carry(p:Person,x:number,z:number,rotY:number,stack:THREE.Group,over:Partial<Pose>={},cy=1.02){
    const c=at(x,cy,z,rotY,0.36,0);
    stack.visible=true;stack.position.copy(c);stack.rotation.set(0,rotY,0);
    this.stand(p,x,z,rotY,{lean:0.08,
      handA:at(x,cy-0.035,z,rotY,0.36,0.17),handB:at(x,cy-0.035,z,rotY,0.36,-0.17),...over});
  }
  private driver(wheel:number,over:Partial<Pose>={}){
    const b=this.becak,origin=b.toWorld(-0.74,0,0),rot=b.group.rotation.y+Math.PI/2;
    const a=-wheel*0.9;
    this.hero.group.visible=true;
    this.hero.pose(this.base(this.hero,origin.x,origin.z,rot,{
      hipY:1.10,lean:0.20,
      handA:b.toWorld(-0.26,1.15,-0.27),handB:b.toWorld(-0.26,1.15,0.27),
      footA:b.toWorld(-0.72+Math.cos(a)*0.17,0.46+Math.sin(a)*0.17,0.19),
      footB:b.toWorld(-0.72-Math.cos(a)*0.17,0.46-Math.sin(a)*0.17,-0.19),...over}));
  }
  private passenger(p:Person,book:THREE.Group|null,over:Partial<Pose>={}){
    const b=this.becak,origin=b.toWorld(0.52,0,0.04),rot=b.group.rotation.y+Math.PI/2;
    const feet={footA:b.toWorld(1.0,0.32,-0.18),footB:b.toWorld(1.0,0.32,0.18)};
    if(book){
      const c=b.toWorld(0.90,1.22,0.04);
      book.visible=true;book.position.copy(c);book.rotation.order="YXZ";book.rotation.set(0.40,rot,0);
      p.group.visible=true;
      p.pose(this.base(p,origin.x,origin.z,rot,{hipY:0.82,lean:0.13,headPitch:0.34,...feet,
        handA:b.toWorld(0.82,1.14,-0.20),handB:b.toWorld(0.82,1.14,0.28),...over}));
    }else{
      p.group.visible=true;
      p.pose(this.base(p,origin.x,origin.z,rot,{hipY:0.82,lean:0.05,...feet,
        handA:b.toWorld(0.72,0.97,-0.55),handB:b.toWorld(0.72,0.97,0.55),...over}));
    }
  }
  update(frame:number,camera:THREE.PerspectiveCamera){
    this.frame=frame;
    const {beat,u}=beatLocal(frame);
    for(const p of this.cast)p.group.visible=false;
    for(const p of this.props)p.visible=false;
    this.street.door.rotation.y=0;
    this.street.flag.rotation.y=Math.sin(frame*0.045)*0.10;
    const B=this.becak;
    let anchor=V3(0,1.02,0.3);
    const point=(x:number,y:number,z:number,r:number,f:number,s:number)=>at(x,y,z,r,f,s);
    switch(beat){
    case 1:{ // hook: penumpang baca, hero tunjuk rak lalu buka telapak
      B.setState(0,0.15,0,0.4);
      this.passenger(this.penumpang,this.openA);
      const hx=-0.36,hz=1.25,hr=0.25;
      const rackPt=B.toWorld(-0.05,1.30,0.30);
      const palm=point(hx,1.30,hz,hr,0.42,0.30);
      const handA=u<0.45?mixV(point(hx,0.9,hz,hr,0.1,0.36),rackPt,phase(u,0.05,0.4))
        :mixV(rackPt,palm,phase(u,0.5,0.85));
      this.stand(this.hero,hx,hz,hr,{handA,brow:0.5,headYaw:-0.15});
      anchor=V3(0.05,1.05,0.45);break;}
    case 2:{ // perkenalan hero, tangan dada -> gestur becak+papan
      B.setState(0.42,0.1,0,0.4);
      const hx=-0.92,hz=1.05,hr=0.15;
      const chest=point(hx,1.22,hz,hr,0.26,-0.05);
      const gest=point(hx,1.18,hz,hr,0.44,0.42);
      const handB=u<0.5?mixV(point(hx,0.9,hz,hr,0.1,-0.36),chest,phase(u,0.05,0.4))
        :mixV(chest,gest,phase(u,0.55,0.9));
      this.stand(this.hero,hx,hz,hr,{handB,brow:0.3});
      anchor=V3(-0.18,1.05,0.5);break;}
    case 3:{ // keluar rumah, pintu membuka, jalan ke trotoar
      B.setState(-12.6,0.6,0,0.2,{rack:false,papan:false});
      const t=phase(u,0.15,0.95);
      this.street.door.rotation.y=-phase(u,0.02,0.3)*1.15;
      this.street.door.position.x=-8.6+Math.sin(phase(u,0.02,0.3)*1.15)*0.42;
      const hx=lerp(-8.6,-7.75,t),hz=lerp(-3.85,-1.35,t);
      const hr=Math.atan2(0.7,2.3);
      this.closedB.visible=true;
      const bc=at(hx,0.92,hz,hr,0.30,-0.30);
      this.closedB.position.copy(bc);this.closedB.rotation.set(0.15,hr,0);
      this.walk(this.hero,hx,hz,hr,t*2.45,{
        handB:at(hx,0.78,hz,hr,0.30,-0.30),
        handA:at(hx,0.84+Math.sin(t*18)*0.05,hz,hr,0.06+Math.cos(t*18)*0.12,0.36)});
      anchor=V3(hx+0.15,1.0,hz+0.25);break;}
    case 4:{ // jalan ke becak, genggam setang, naik sadel
      B.setState(-6.9,0.15,0,0.2,{rack:false,papan:false});
      const t=phase(u,0.05,0.55);
      const hx=lerp(-8.15,-7.75,t),hz=lerp(1.35,0.85,t);
      if(u<0.62){
        this.walk(this.hero,hx,hz,0.5,t*0.65,{
          handA:mixV(at(hx,0.84,hz,0.5,0.06,0.36),B.toWorld(-0.26,1.15,-0.27),phase(u,0.45,0.62)),
          handB:mixV(at(hx,0.84,hz,0.5,0.06,-0.36),B.toWorld(-0.26,1.15,0.27),phase(u,0.45,0.62))});
      }else this.driver(0.2,{headYaw:0.25});
      anchor=V3(-7.35,1.0,0.45);break;}
    case 5:{ // mengayuh pelan, badan bergerak sehat (track)
      const x=lerp(-5.6,-3.4,smooth(u));
      B.setState(x,0.15,0,(x+5.6)/0.37,{rack:false,papan:false});
      this.driver((x+5.6)/0.37,{brow:0.3});
      anchor=V3(x-0.2,1.05,0.3);break;}
    case 6:{ // menanti penumpang sambil membaca di jok
      B.setState(0,0.15,0,0.4,{rack:false,papan:false});
      this.passenger(this.hero,this.openA,{headPitch:0.38});
      anchor=V3(0.22,1.08,0.3);break;}
    case 7:{ // ibu antar anak sekolah, berhenti melihat hero membaca
      B.setState(-3.6,0.15,0,0.4,{rack:false,papan:false});
      this.passenger(this.hero,this.openA,{headPitch:u>0.7?0.05:0.38,headYaw:u>0.7?0.5:0});
      const t=phase(u,0.05,0.62);
      const ix=lerp(-6.4,-4.80,t),iz=1.60,ir=Math.PI/2;
      const ax=ix-0.30,az=iz+0.48;
      const holdI=at(ix,0.92,iz,ir,0.05,-0.38);
      if(u<0.66){
        this.walk(this.ibu,ix,iz,ir,t*1.65,{handB:holdI,headYaw:0.15});
        this.walk(this.anak,ax,az,ir,t*1.65,{handA:holdI,
          handB:at(ax,0.55,az,ir,0.05,-0.24)});
      }else{
        this.stand(this.ibu,ix,iz,0.55,{handB:holdI,headYaw:-0.2,brow:0.6});
        this.stand(this.anak,ax,az,0.4,{handA:holdI});
      }
      anchor=V3(-4.35,1.02,0.85);break;}
    case 8:{ // ibu menyumbang tumpukan buku -> tangan hero
      B.setState(0.75,0.1,0,0.4,{rack:false,papan:false});
      const t=phase(u,0.35,0.72);
      const stackPos=mixV(V3(-0.62,1.06,1.35),V3(-0.18,1.04,1.25),t);
      this.stackA.visible=true;this.stackA.position.copy(stackPos);this.stackA.rotation.y=0.2;
      const gripI=(s:number)=>stackPos.clone().add(V3(-0.20,0.02,s*0.17));
      const gripH=(s:number)=>stackPos.clone().add(V3(0.20,0.0,s*0.17));
      this.stand(this.ibu,-1.12,1.35,Math.PI/2-0.15,{
        handA:u<0.78?gripI(1):at(-1.12,0.9,1.35,1.42,0.15,0.34),
        handB:u<0.78?gripI(-1):at(-1.12,0.9,1.35,1.42,0.15,-0.34),brow:0.4});
      this.stand(this.anak,-1.50,2.02,0.7,{});
      this.stand(this.hero,0.14,1.24,-Math.PI/2+0.15,{
        handA:gripH(-1),handB:gripH(1),lean:0.12,brow:0.6});
      anchor=V3(-0.45,1.05,0.95);break;}
    case 9:{ // bawa buku ke becak, bukan disimpan di rumah
      B.setState(-6.9,0.15,0,0.3,{rack:false,papan:false});
      const t=phase(u,0.05,0.9);
      const hx=lerp(-8.35,-7.55,t),hz=lerp(1.5,1.05,t),hr=1.05;
      this.carry(this.hero,hx,hz,hr,this.stackA,{
        footA:at(hx,0.02+Math.max(0,Math.cos(t*7))*0.07,hz,hr,Math.sin(t*7)*0.24,0.14),
        footB:at(hx,0.02+Math.max(0,-Math.cos(t*7))*0.07,hz,hr,-Math.sin(t*7)*0.24,-0.14),
        headYaw:u<0.35?-0.55:0.1});
      anchor=V3(-7.55,1.02,0.6);break;}
    case 10:{ // pasang papan rak (tangan pegang papan sampai masuk rangka)
      B.setState(0,0.15,0,0.3,{rack:true,papan:u>0.66});
      const t=phase(u,0.1,0.62);
      const boardPos=mixV(V3(-0.85,0.72,1.25),B.toWorld(0.02,1.14,0),t);
      this.shelfBoard.visible=u<0.66;
      this.shelfBoard.position.copy(boardPos);
      this.shelfBoard.rotation.y=lerp(0.35,0,t);
      const hx=-0.58,hz=1.10,hr=-0.35;
      const gripA=boardPos.clone().add(V3(0,0.02,0.42));
      const gripB=boardPos.clone().add(V3(0,0.02,-0.42));
      const press=B.toWorld(-0.10,1.20,0.30);
      this.stand(this.hero,hx,hz,hr,{hipY:0.52,lean:0.30,headPitch:0.3,
        footA:at(hx,0.02,hz,hr,0.30,0.18),footB:at(hx,0.03,hz,hr,-0.34,-0.16),
        handA:u<0.66?gripA:press,
        handB:u<0.66?gripB:B.toWorld(-0.10,1.20,-0.30)});
      anchor=V3(-0.15,1.0,0.45);break;}
    case 11:{ // perpustakaan keliling wide: becak jalan, penumpang baca
      const x=lerp(-1.7,0.9,smooth(u));
      B.setState(x,0.15,0,(x+1.7)/0.37);
      this.driver((x+1.7)/0.37);
      this.passenger(this.penumpang,this.openA);
      anchor=V3(x+0.1,1.05,0.3);break;}
    case 12:{ // orang heran menunjuk becak penuh buku
      B.setState(0.35,0.1,0,0.4);
      this.stand(this.hero,-0.55,1.2,0.2,{handA:point(-0.55,1.25,1.2,0.2,0.4,0.34),brow:0.3});
      const scratch=phase(u,0.45,0.8);
      this.stand(this.wargaA,-1.28,1.6,-0.5,{
        handA:point(-1.28,1.38,1.6,-0.5,0.44,0.10),brow:0.9,headPitch:-0.08});
      this.stand(this.wargaB,1.38,1.72,-0.85,{
        handB:mixV(point(1.38,1.35,1.72,-0.85,0.44,-0.08),V3(1.26,1.78,1.62),scratch),
        brow:0.9});
      this.stand(this.pelanggan,0.58,1.92,-0.35,{handA:point(0.58,1.1,1.92,-0.35,0.3,0.3),brow:0.7});
      anchor=V3(0.1,1.05,0.8);break;}
    case 13:{ // mari baca gratis: hero serahkan buku ke warga
      B.setState(0.65,0.1,0,0.4);
      const t=phase(u,0.4,0.75);
      const bookPos=mixV(V3(-0.28,1.18,1.28),V3(-0.62,1.12,1.45),t);
      this.closedA.visible=true;this.closedA.position.copy(bookPos);
      this.closedA.rotation.set(0.25,0.5,0);
      this.stand(this.hero,0.05,1.2,-0.75,{
        handA:bookPos.clone().add(V3(0.10,-0.16,0.05)),
        handB:u<0.4?bookPos.clone().add(V3(0.10,-0.16,-0.12))
          :point(0.05,1.42,1.2,-0.75,0.42,-0.38),brow:0.5});
      this.stand(this.wargaA,-1.05,1.55,0.95,{
        handA:u>0.55?bookPos.clone().add(V3(-0.10,-0.16,0.06)):point(-1.05,0.95,1.55,0.95,0.25,0.32),
        handB:u>0.55?bookPos.clone().add(V3(-0.10,-0.16,-0.08)):point(-1.05,0.95,1.55,0.95,0.25,-0.32)});
      anchor=V3(-0.4,1.05,0.85);break;}
    case 14:{ // ragam buku: tangan tarik 4 buku berlabel bergantian di rak
      const pull=[0,0,0,0];
      for(let i=0;i<4;i++){const a=0.08+i*0.21;
        pull[i]=phase(u,a,a+0.10)*(1-phase(u,a+0.15,a+0.20));}
      B.setState(0.35,0.1,0,0.4,{pull});
      const active=Math.min(3,Math.floor(clamp((u-0.08)/0.21,0,3.99)));
      const bookW=B.pullBooks[active].getWorldPosition(V3());
      const hx=-0.22,hz=1.02,hr=0.30;
      this.stand(this.hero,hx,hz,hr,{
        handA:bookW.clone().add(V3(-0.12,0.02,0.02)),
        handB:point(hx,0.88,hz,hr,0.08,-0.36),headYaw:0.3,brow:0.4});
      anchor=V3(0.05,1.15,0.45);break;}
    case 15:{ // penumpang baca sambil diantar keliling kota (track)
      const x=lerp(-2.6,-0.2,smooth(u));
      B.setState(x,0.15,0,(x+2.6)/0.37);
      this.driver((x+2.6)/0.37);
      this.passenger(this.penumpang,this.openA);
      anchor=V3(x+0.15,1.05,0.3);break;}
    case 16:{ // yang tidak naik pun boleh ikut membaca (pedagang)
      B.setState(-0.55,0.1,0,0.4);
      this.read(this.pedagang,0.72,1.55,-0.35,this.openB,{headPitch:0.36});
      this.stand(this.hero,-1.02,1.25,0.45,{
        handA:point(-1.02,1.28,1.25,0.45,0.44,0.36),brow:0.4});
      anchor=V3(-0.1,1.05,0.8);break;}
    case 17:{ // pinjam dibawa pulang: mahasiswa terima lalu jalan pergi
      B.setState(-0.75,0.1,0,0.4);
      const t=phase(u,0.42,0.95);
      const mx=lerp(0.02,1.75,t),mz=lerp(1.5,1.85,t),mr=lerp(-0.95,1.25,phase(u,0.4,0.58));
      const bookPos=u<0.42?mixV(V3(-0.72,1.16,1.22),V3(-0.38,1.14,1.42),phase(u,0.1,0.42))
        :at(mx,1.12,mz,mr,0.34,0);
      this.closedB.visible=true;this.closedB.position.copy(bookPos);
      this.closedB.rotation.set(0.2,mr,0);
      this.stand(this.hero,-1.02,1.2,0.85,{
        handA:u<0.5?bookPos.clone().add(V3(-0.08,-0.17,0.06)):point(-1.02,1.35,1.2,0.85,0.42,0.36),
        handB:u<0.5?bookPos.clone().add(V3(-0.08,-0.17,-0.08)):point(-1.02,0.9,1.2,0.85,0.08,-0.36)});
      const gripM={handA:bookPos.clone().add(V3(0.05,-0.17,0.10)),
        handB:bookPos.clone().add(V3(0.05,-0.17,-0.10))};
      if(u<0.45)this.stand(this.mahasiswa,mx,mz,mr,gripM);
      else this.walk(this.mahasiswa,mx,mz,mr,t*1.55,gripM);
      anchor=V3(lerp(-0.5,0.6,t),1.05,0.95);break;}
    case 18:{ // pinjam berapa pun: tumpukan 4 buku ke pemulung
      B.setState(0.8,0.1,0,0.4);
      const t=phase(u,0.35,0.7);
      const stackPos=mixV(V3(-0.02,1.05,1.28),V3(-0.48,1.03,1.45),t);
      this.stackA.visible=true;this.stackA.position.copy(stackPos);this.stackA.rotation.y=-0.2;
      this.stand(this.hero,0.28,1.24,-1.0,{
        handA:u<0.78?stackPos.clone().add(V3(0.20,0,0.16)):point(0.28,1.3,1.24,-1.0,0.42,0.36),
        handB:u<0.78?stackPos.clone().add(V3(0.20,0,-0.16)):point(0.28,0.9,1.24,-1.0,0.08,-0.36),brow:0.5});
      this.stand(this.pemulung,-0.98,1.52,1.05,{
        handA:stackPos.clone().add(V3(-0.20,-0.02,0.16)),
        handB:stackPos.clone().add(V3(-0.20,-0.02,-0.16)),lean:0.12,brow:0.6});
      anchor=V3(-0.35,1.05,0.9);break;}
    case 19:{ // tanpa kartu/denda/ribet: sapuan telapak "tidak"
      B.setState(0.7,0.1,0,0.4);
      const sweep=Math.sin(phase(u,0.15,0.85)*Math.PI*2)*0.22;
      this.stand(this.hero,-0.15,1.25,0.15,{
        handA:point(-0.15,1.32,1.25,0.15,0.46,0.18+sweep),
        handB:point(-0.15,1.32,1.25,0.15,0.46,-0.18+sweep),
        headYaw:Math.sin(phase(u,0.15,0.85)*Math.PI*2)*0.22,brow:0.4});
      this.read(this.wargaB,-1.22,1.65,0.55,this.openC,{});
      anchor=V3(-0.45,1.05,0.85);break;}
    case 20:{ // pembaca macam-macam: mahasiswa, pedagang, pemulung baca
      B.setState(-1.55,0.05,0,0.4);
      this.read(this.mahasiswa,-0.42,1.7,0.12,this.openA,{});
      this.read(this.pedagang,0.35,1.85,-0.08,this.openB,{});
      this.read(this.pemulung,1.10,1.7,-0.25,this.openC,{});
      const sweep=lerp(0.42,-0.42,phase(u,0.15,0.85));
      this.stand(this.hero,-1.18,1.35,0.35,{
        handA:point(-1.18,1.30,1.35,0.35,0.46,sweep),brow:0.5});
      anchor=V3(-0.02,1.05,0.9);break;}
    case 21:{ // buku mahal bagi orang kecil (depan perpustakaan)
      B.setState(6.55,0.1,0,0.4);
      const hx=7.55,hz=1.35,hr=0.1;
      this.closedB.visible=true;
      const bc=at(hx,1.14,hz,hr,0.36,0.12);
      this.closedB.position.copy(bc);this.closedB.rotation.set(0.2,hr,0);
      this.stand(this.hero,hx,hz,hr,{
        handA:bc.clone().add(V3(0.10,-0.18,0.04)),
        handB:point(hx,1.30,hz,hr,0.42,-0.40),brow:0.2,headPitch:0.18});
      this.stand(this.anak,8.35,1.7,-0.45,{
        handA:point(8.35,0.78,1.7,-0.45,0.30,0.20),
        handB:point(8.35,0.78,1.7,-0.45,0.30,-0.20),headPitch:-0.15,brow:0.5});
      anchor=V3(7.7,1.05,0.8);break;}
    case 22:{ // sungkan masuk gedung megah: ibu+anak mundur dari tangga
      B.setState(6.35,0.1,0,0.4);
      const t=phase(u,0.25,0.8);
      const ix=lerp(8.2,7.75,t),iz=lerp(-1.15,-0.15,t);
      this.walk(this.ibu,ix,iz,0.25,t*1.05,{
        handB:at(ix,0.92,iz,0.25,0.05,-0.38),headPitch:0.30,brow:-0.3});
      this.walk(this.anak,ix+0.55,iz+0.42,0.25,t*1.05,{
        handA:at(ix,0.92,iz,0.25,0.05,-0.38),headPitch:0.25});
      this.stand(this.hero,6.95,1.3,0.55,{
        handA:point(6.95,1.28,1.3,0.55,0.44,0.36),brow:0.3});
      anchor=V3(7.55,1.15,0.1);break;}
    case 23:{ // ilustrasi buku terbuka raksasa, halaman berbalik
      B.setState(-3.2,0.1,0,0.4);
      this.giant.visible=true;this.giant.position.set(0.35,0,-0.55);
      this.giant.rotation.y=0.06;
      const flip=phase(u,0.18,0.82);
      this.giantPage.rotation.z=flip*Math.PI*0.97;
      const hx=-0.55,hz=1.15,hr=0.55;
      this.stand(this.hero,hx,hz,hr,{
        handA:point(hx,1.42,hz,hr,0.50,0.22),brow:0.6,headYaw:0.25});
      this.stand(this.anak,1.32,1.25,-0.5,{
        handA:point(1.32,0.85,1.25,-0.5,0.34,0.16),brow:0.8,headPitch:-0.2});
      anchor=V3(0.18,1.35,0.1);break;}
    case 24:{ // koleksi tumbuh: warga serahkan buku, hero masukkan peti
      B.setState(0.55,0.1,0,0.4);
      const t=phase(u,0.15,0.55);
      const stackPos=u<0.6?mixV(V3(-0.72,1.05,1.48),V3(-0.32,1.04,1.32),t)
        :mixV(V3(-0.32,1.04,1.32),B.toWorld(-0.02,0.78,0),phase(u,0.62,0.92));
      this.stackB.visible=true;this.stackB.position.copy(stackPos);this.stackB.rotation.y=0.15;
      this.stand(this.wargaB,-1.22,1.52,1.0,{
        handA:u<0.6?stackPos.clone().add(V3(-0.20,0,0.16)):point(-1.22,0.9,1.52,1.0,0.1,0.34),
        handB:u<0.6?stackPos.clone().add(V3(-0.20,0,-0.16)):point(-1.22,0.9,1.52,1.0,0.1,-0.34)});
      this.stand(this.hero,0.02,1.28,-0.55,{
        handA:stackPos.clone().add(V3(0.18,-0.02,0.16)),
        handB:stackPos.clone().add(V3(0.18,-0.02,-0.16)),lean:0.14,brow:0.5});
      this.carry(this.pelanggan,1.34,1.85,-0.7,this.stackA,{},1.0);
      anchor=V3(-0.2,1.05,0.85);break;}
    case 25:{ // ganti buku rak: keluar tumpukan lama, masuk buku baru
      B.setState(0.45,0.1,0,0.4);
      const hx=-0.62,hz=1.08,hr=0.3;
      const out=phase(u,0.08,0.42),inn=phase(u,0.55,0.92);
      const oldPos=mixV(B.toWorld(-0.02,1.02,0.25),V3(-0.42,0.62,1.38),out);
      this.stackB.visible=true;this.stackB.position.copy(oldPos);
      const newPos=mixV(V3(-0.12,0.62,1.45),B.toWorld(-0.02,1.02,-0.25),inn);
      this.stackA.visible=u>0.45;this.stackA.position.copy(newPos);
      const active=u<0.5?oldPos:newPos;
      this.stand(this.hero,hx,hz,hr,{hipY:0.62,lean:0.26,headPitch:0.3,
        footA:at(hx,0.02,hz,hr,0.28,0.18),footB:at(hx,0.02,hz,hr,-0.30,-0.16),
        handA:active.clone().add(V3(-0.05,0.10,0.17)),
        handB:active.clone().add(V3(-0.05,0.10,-0.17))});
      anchor=V3(-0.10,1.0,0.5);break;}
    case 26:{ // beri tahu buku baru, pelanggan menerima
      B.setState(0.75,0.1,0,0.4);
      const t=phase(u,0.45,0.78);
      const bookPos=mixV(V3(-0.18,1.50,1.28),V3(-0.58,1.18,1.48),t);
      this.closedA.visible=true;this.closedA.position.copy(bookPos);
      this.closedA.rotation.set(0.1,0.35,0);
      this.stand(this.hero,0.10,1.24,-0.7,{
        handA:bookPos.clone().add(V3(0.08,-0.19,0.05)),
        handB:u<0.45?point(0.10,1.35,1.24,-0.7,0.42,-0.36)
          :bookPos.clone().add(V3(0.08,-0.19,-0.08)),brow:0.7});
      this.stand(this.pelanggan,-1.02,1.55,0.9,{
        handA:u>0.6?bookPos.clone().add(V3(-0.08,-0.19,0.06)):point(-1.02,0.95,1.55,0.9,0.25,0.32),
        handB:u>0.6?bookPos.clone().add(V3(-0.08,-0.19,-0.06)):point(-1.02,0.95,1.55,0.9,0.25,-0.32),brow:0.7});
      anchor=V3(-0.4,1.1,0.9);break;}
    case 27:{ // bantuan becak listrik: kunci diserahkan, hero sentuh baterai
      B.setState(0.45,0.1,0,0.4,{electric:true});
      const t=phase(u,0.3,0.62);
      const keyPos=mixV(V3(-0.68,1.12,1.48),V3(-0.38,1.10,1.32),t);
      this.keyProp.visible=true;this.keyProp.position.copy(keyPos);
      const batt=B.toWorld(-0.72,0.72,0.17);
      this.stand(this.petugas,-1.12,1.52,1.0,{
        handA:u<0.68?keyPos.clone().add(V3(-0.06,-0.05,0.05)):point(-1.12,0.92,1.52,1.0,0.12,0.34),
        handB:point(-1.12,0.92,1.52,1.0,0.12,-0.34),brow:0.4});
      this.stand(this.hero,-0.08,1.28,-0.65,{
        handA:u<0.72?keyPos.clone().add(V3(0.05,-0.06,0.02))
          :mixV(keyPos,batt,phase(u,0.72,0.95)),
        handB:point(-0.08,0.9,1.28,-0.65,0.08,-0.36),brow:0.8,lean:0.1});
      anchor=V3(-0.45,1.02,0.85);break;}
    case 28:{ // listrik: melaju lebih jauh, kaki di pijakan, penumpang baca
      const x=lerp(-3.0,0.4,smooth(u));
      B.setState(x,0.15,0,(x+3.0)/0.37,{electric:true});
      const origin=B.toWorld(-0.74,0,0),rot=Math.PI/2;
      this.hero.group.visible=true;
      this.hero.pose(this.base(this.hero,origin.x,origin.z,rot,{
        hipY:1.10,lean:0.16,
        handA:B.toWorld(-0.26,1.15,-0.27),handB:B.toWorld(-0.26,1.15,0.27),
        footA:B.toWorld(-0.62,0.34,-0.20),footB:B.toWorld(-0.62,0.34,0.20),brow:0.4}));
      this.passenger(this.penumpang,this.openA);
      anchor=V3(x+0.1,1.05,0.3);break;}
    case 29:{ // mangkal dekat Tugu Pal Putih (wide)
      B.setState(0.3,0.15,0,0.4,{electric:true});
      this.passenger(this.penumpang,this.openA);
      const wave=Math.sin(phase(u,0.1,0.9)*Math.PI*3)*0.16;
      this.stand(this.hero,-0.85,1.3,0.2,{
        handA:point(-0.85,1.72,1.3,0.2,0.22,0.42+wave),brow:0.6});
      this.read(this.anak,1.55,1.75,-0.4,this.openB,{});
      anchor=V3(0.15,1.25,0.35);break;}
    case 30:{ // anak, pedagang, penumpang bergantian buka halaman
      B.setState(-1.35,0.05,0,0.4,{electric:true});
      this.passenger(this.penumpang,this.openA);
      const lift=(a:number)=>phase(u,a,a+0.18)*(1-phase(u,a+0.24,a+0.34));
      const l1=lift(0.08),l2=lift(0.42);
      this.read(this.anak,0.35,1.7,0.05,this.openB,{
        handA:at(0.35,1.06+l1*0.22,1.7,0.05,0.34-l1*0.18,0.235-l1*0.30),headPitch:0.36-l1*0.2});
      this.read(this.pedagang,1.55,1.8,-0.15,this.openC,{
        handA:at(1.55,1.22+l2*0.22,1.8,-0.15,0.34-l2*0.18,0.235-l2*0.30),headPitch:0.36-l2*0.2});
      this.stand(this.hero,-2.05,1.3,0.4,{
        handA:point(-2.05,1.28,1.3,0.4,0.44,0.36),brow:0.5});
      anchor=V3(0.1,1.05,0.85);break;}
    case 31:{ // target umur seratus: CU hero, buku di dada, tunjuk ke depan
      B.setState(0.85,0.05,0,0.4,{electric:true});
      const hx=-0.55,hz=1.25,hr=0.12;
      this.closedB.visible=true;
      const bc=at(hx,1.16,hz,hr,0.34,-0.14);
      this.closedB.position.copy(bc);this.closedB.rotation.set(0.15,hr,0);
      const t=phase(u,0.35,0.75);
      this.stand(this.hero,hx,hz,hr,{
        handB:bc.clone().add(V3(-0.05,-0.18,-0.05)),
        handA:mixV(point(hx,1.22,hz,hr,0.28,0.18),point(hx,1.52,hz,hr,0.52,0.30),t),
        brow:0.6,headPitch:-0.06});
      anchor=V3(-0.35,1.12,0.7);break;}
    case 32:{ // perpustakaan berjalan wide, warga melambai
      const x=lerp(-2.2,0.8,smooth(u));
      B.setState(x,0.15,0,(x+2.2)/0.37,{electric:true});
      this.driver((x+2.2)/0.37);
      this.passenger(this.penumpang,this.openA);
      const wave=Math.sin(frame*0.22)*0.14;
      this.stand(this.wargaA,2.15,1.85,-0.6,{handA:point(2.15,1.7,1.85,-0.6,0.2,0.4+wave)});
      this.stand(this.anak,1.45,2.05,-0.4,{handA:point(1.45,1.25,2.05,-0.4,0.18,0.34+wave)});
      anchor=V3(x+0.35,1.1,0.45);break;}
    case 33:{ // penutup: becak berhenti, hero serahkan buku ke anak
      const x=lerp(-1.5,-0.35,phase(u,0.05,0.5));
      B.setState(x,0.15,0,(x+1.5)/0.37,{electric:true});
      if(u<0.55)this.driver((x+1.5)/0.37);
      else{
        const t=phase(u,0.45,0.8);
        const bookPos=mixV(B.toWorld(-0.05,1.25,0.35),V3(0.85,0.95,1.55),t);
        this.closedA.visible=true;this.closedA.position.copy(bookPos);
        this.closedA.rotation.set(0.2,0.4,0);
        this.stand(this.hero,0.05,1.3,-0.35,{
          handA:u<0.85?bookPos.clone().add(V3(-0.06,-0.18,0.05)):point(0.05,1.45,1.3,-0.35,0.4,0.38),
          handB:u<0.85?bookPos.clone().add(V3(-0.06,-0.18,-0.07)):point(0.05,0.9,1.3,-0.35,0.08,-0.36),
          brow:0.6,lean:0.14});
        this.stand(this.anak,1.3,1.7,-0.95,{
          handA:bookPos.clone().add(V3(0.10,-0.16,0.05)),
          handB:bookPos.clone().add(V3(0.10,-0.16,-0.07)),brow:0.8,headPitch:-0.1});
        this.passenger(this.penumpang,this.openB);
      }
      anchor=V3(0.25,1.05,0.7);break;}
    }
    // kamera: smoothstep az/dist/tinggi, target anchor (track bila anchor bergerak)
    const [az0,az1,d0,d1,h0,h1]=CAM[beat-1];
    const e=smooth(u);
    const az=lerp(az0,az1,e)*Math.PI/180,dist=lerp(d0,d1,e),h=lerp(h0,h1,e);
    camera.position.set(anchor.x+Math.sin(az)*dist,h,anchor.z+Math.cos(az)*dist);
    camera.lookAt(anchor.x,anchor.y,anchor.z);
    // matahari mengikuti anchor agar bayangan selalu dalam frustum shadow
    const sun=this.root.children[1] as THREE.DirectionalLight;
    sun.position.set(anchor.x+7,11,anchor.z+6);
    sun.target.position.set(anchor.x,0,anchor.z);
  }
}
