import * as THREE from "three";
import {V3,mat,box,cyl,sph,signTex,canvasTex,clamp,lerp,smooth,phase,blobShadow,Limb,batikTex} from "./lib";
import {Person,Pose} from "./people";
import {Village,Loom,clothPiece,clothStack,yarnBasket,yarnSkein,motorbike,setWheels,
  marketStall,expoBooth,parcelCrate,hammerProp,sawProp,phoneProp,woodM,darkWoodM,songketM} from "./world";
import {beatLocal} from "./timing";
import {LIP_OPEN,LIP_W} from "./lipsync";

const fwd=(r:number)=>V3(Math.sin(r),0,Math.cos(r));
const side=(r:number)=>V3(Math.cos(r),0,-Math.sin(r));
const at=(x:number,y:number,z:number,r:number,f:number,s:number)=>{
  const fv=fwd(r),sv=side(r);return V3(x+fv.x*f+sv.x*s,y,z+fv.z*f+sv.z*s);};
const eyeAt=(f:number,off=0)=>((f+off)%127<4?0.12:1);
const heading=(dx:number,dz:number)=>Math.atan2(dx,dz);
const camEase=(u:number)=>0.52*u+0.48*smooth(u);
const lerpAngle=(a:number,b:number,t:number)=>{
  let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return a+d*t;};
const mix3=(a:THREE.Vector3,b:THREE.Vector3,t:number)=>a.clone().lerp(b,smooth(t));

// Kamera selalu hidup: az/dist/h/tx/ty berubah tiap beat, easing tidak berhenti
// di ujung (camEase linear+smooth), arah bergantian push/pull/arc/track/crane.
export const CAM:[string,number,number,number,number,number,number,number,number,number,number][]=[
 ["track-push rendah tenun",28,8,6.7,6.1,1.15,1.4,-0.3,0.0,1.0,1.05],
 ["arc-pull kain bentang",-30,-8,6.0,6.6,1.7,1.95,-0.1,0.05,1.05,1.05],
 ["track pan jalan bukit",24,4,6.6,6.1,1.5,1.35,-0.35,0.25,1.0,0.98],
 ["push OTS belajar",-24,-4,6.4,5.8,1.85,1.6,-0.1,0.1,1.0,1.02],
 ["track-in pulang",30,10,6.7,6.1,1.6,1.45,0.35,-0.05,1.0,1.0],
 ["crane-pull wide terisolasi",-16,8,6.6,9.0,1.6,3.0,0.0,0.0,1.05,1.2],
 ["arc kiri alat bekas",22,-8,6.6,6.1,1.7,1.5,0.05,-0.1,0.98,1.0],
 ["push samping gergaji",32,12,6.6,5.95,1.45,1.32,0.1,-0.1,0.95,0.98],
 ["push OTS lungsin",-22,-2,6.3,5.7,1.85,1.6,0.0,0.05,1.0,1.02],
 ["orbit CU torak sisir",34,52,5.6,5.25,1.5,1.38,-0.05,0.0,0.95,0.95],
 ["track lapak Halaban",16,-10,6.8,6.3,1.7,1.55,-0.4,0.2,1.0,1.0],
 ["arc ejekan",-28,-6,6.1,6.6,1.6,1.85,0.1,-0.05,1.02,1.05],
 ["track motor jatuh",26,6,6.8,6.2,1.3,1.45,-0.4,0.15,0.9,0.95],
 ["push rendah benang jatuh",-20,0,6.5,5.9,1.15,1.35,-0.15,0.05,0.85,0.92],
 ["pull arc desakan ibu",14,-12,6.1,6.9,1.6,2.0,-0.05,0.1,1.0,1.05],
 ["track lateral tiga alat",-18,4,6.9,6.4,1.75,1.6,-0.5,0.4,1.0,1.0],
 ["pan ilustrasi motif",12,30,6.6,6.1,1.9,1.72,-0.3,0.25,1.2,1.25],
 ["crane tilt bukit kain",20,-8,6.8,7.6,1.7,2.6,0.0,-0.1,1.05,1.3],
 ["orbit CU benang emas",26,42,5.7,5.3,1.55,1.42,0.05,0.0,0.95,0.98],
 ["arc bahan baju",24,4,6.5,6.0,1.65,1.5,0.15,-0.05,1.02,1.02],
 ["track-in pembeli",30,10,6.8,6.1,1.7,1.5,0.4,0.0,1.0,1.02],
 ["arc salaman binaan",-24,-4,6.4,5.9,1.7,1.55,-0.1,0.05,1.05,1.05],
 ["pull alat baru",16,-10,6.2,7.2,1.6,2.05,-0.05,0.1,0.98,1.05],
 ["crane-pull pameran",-14,8,6.8,8.6,1.9,2.9,0.0,0.0,1.1,1.2],
 ["push tilt peta kiriman",-14,8,6.7,6.1,1.6,2.1,-0.05,0.15,1.15,1.35],
 ["push OTS melatih",-20,2,6.5,5.9,1.85,1.62,-0.15,0.05,1.0,1.02],
 ["track lateral instruktur",22,2,6.9,6.4,1.7,1.55,0.45,-0.35,1.0,1.0],
 ["arc amplop upah",26,6,6.4,5.9,1.65,1.5,0.1,-0.05,1.02,1.05],
 ["pull tiga alat sinkron",-16,6,6.3,7.3,1.6,2.1,0.0,0.0,0.98,1.05],
 ["crane-pull papan nama",-12,10,7.0,9.0,2.0,3.1,0.0,0.0,1.08,1.18],
 ["arc salaman bangga",20,-4,6.5,6.0,1.65,1.52,0.0,0.0,1.02,1.05],
 ["crane wide bukit motif",14,-10,8.2,9.4,2.0,3.2,0.0,0.0,1.15,1.35],
 ["push arc penutup kain",12,30,7.6,7.0,1.65,1.55,-0.05,0.0,1.08,1.12],
];

export class Scene3d{
  root=new THREE.Group();
  private village=new Village();
  private hero=new Person({skin:0xe8b088,shirtTex:batikTex("#6e1423","#e8b64c"),skirt:0x3d2c2c,hat:"hijab",hatColor:0xf3e6cf});
  private suami=new Person({skin:0xc98a5e,shirt:0x8c5a2e,pants:0x37474f,hat:"peci"});
  private wargaA=new Person({skin:0xf0bd96,shirt:0xa85d72,skirt:0x5a6b8c,hat:"hijab",hatColor:0xe8c8d0});
  private ibuB=new Person({skin:0xdb9c72,shirt:0x3e7d6b,skirt:0x6d4c2f,hat:"bun",hatColor:0x2c2018});
  private ibuC=new Person({skin:0xe8b088,shirt:0x4a7591,skirt:0x37474f,hat:"hijab",hatColor:0xd8e2ea});
  private tamu=new Person({skin:0xf0bd96,shirt:0x7d5ba6,skirt:0x2c3e50,hat:"bun",hatColor:0x2c2018,glasses:true});
  private tamuB=new Person({skin:0xc98a5e,shirt:0xd9d2c0,pants:0x333a44,hat:"hair",hatColor:0x1d1d22});
  private anak=new Person({skin:0xf2c49b,shirt:0xd94f3d,pants:0x2e5d8c,hat:"hair",hatColor:0x2c2018,scale:0.68});
  private cast:Person[];
  private loom1=new Loom(); private loom2=new Loom(); private loom3=new Loom();
  private cloth=clothPiece(0.98,1.3); private cloth2=clothPiece(0.85,1.1);
  private stack=clothStack(5); private stack2=clothStack(4);
  private basket=yarnBasket(); private basket2=yarnBasket();
  private skein1=yarnSkein(0xe8b64c); private skein2=yarnSkein(0xa03a48); private skein3=yarnSkein(0x3d6b8c);
  private bike=motorbike();
  private stallH=marketStall("HALABAN"); private stallS=marketStall("SILUNGKANG");
  private booth=expoBooth();
  private crateA=parcelCrate("UNGGAN"); private crateB=parcelCrate("TENUN UNGGAN");
  private phone=phoneProp(); private hammer=hammerProp(); private saw=sawProp();
  private workPlank=new THREE.Group();
  private envelope=new THREE.Group();
  private illustMotif=new THREE.Group(); private illustMap=new THREE.Group();
  private birds=new THREE.Group();
  private dust:THREE.Mesh[]=[];
  private goldLine=new Limb(0.008,new THREE.MeshStandardMaterial({color:0xe8b64c,roughness:0.3,metalness:0.6,emissive:0x664d12,emissiveIntensity:0.6}));
  private frame=0;
  private hemi!:THREE.HemisphereLight;
  private sun!:THREE.DirectionalLight;
  constructor(){
    this.cast=[this.hero,this.suami,this.wargaA,this.ibuB,this.ibuC,this.tamu,this.tamuB,this.anak];
    const hemi=new THREE.HemisphereLight(0xcfe8ff,0x8a7a5c,0.95);this.hemi=hemi;
    const sun=new THREE.DirectionalLight(0xfff2d8,2.3);
    sun.position.set(7,11,6);sun.castShadow=true;this.sun=sun;
    sun.shadow.mapSize.set(512,512);
    sun.shadow.camera.left=-11;sun.shadow.camera.right=11;
    sun.shadow.camera.top=11;sun.shadow.camera.bottom=-11;
    sun.shadow.camera.far=34;sun.shadow.bias=-0.0006;sun.shadow.radius=4;
    this.root.add(hemi,sun,sun.target,this.village.group);
    for(const p of this.cast)this.root.add(p.group);
    // papan kerja suami: dua kuda-kuda + papan panjang
    for(const sx of[1,-1]){
      this.workPlank.add(box(0.08,0.62,0.5,darkWoodM(),sx*0.62,0.31,0));
    }
    const plank=box(1.7,0.07,0.34,woodM(0xb08a58),0,0.66,0);plank.name="plank";
    this.workPlank.add(plank);
    this.workPlank.add(blobShadow(0.95,0.28));
    // amplop upah
    this.envelope.add(box(0.34,0.22,0.015,mat(0xfdf6e3,0.9),0,0,0));
    this.envelope.add(box(0.34,0.05,0.017,mat(0xe8b64c,0.8),0,0.085,0));
    this.buildIllustMotif();this.buildIllustMap();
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
    const props=[this.loom1.group,this.loom2.group,this.loom3.group,this.cloth,this.cloth2,
      this.stack,this.stack2,this.basket,this.basket2,this.skein1,this.skein2,this.skein3,
      this.bike,this.stallH,this.stallS,this.booth,this.crateA,this.crateB,this.phone,
      this.hammer,this.saw,this.workPlank,this.envelope,this.illustMotif,this.illustMap,this.birds];
    for(const p of props)this.root.add(p);
    this.root.add(this.goldLine.mesh);this.goldLine.mesh.visible=false;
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
  // Ilustrasi motif: bukit lapis -> garis emas menelusur kontur -> kain motif terbentuk
  private buildIllustMotif(){
    const g=this.illustMotif;
    g.add(this.panel());this.illustFloor(g);
    const label=new THREE.MeshStandardMaterial({map:signTex("ILUSTRASI","#0d4a4f"),roughness:0.8});
    g.add(box(1.7,0.42,0.06,label,-1.05,3.55,-2.28));
    const hillCols=[0x5d84a8,0x5f8a5c,0x4c7a4c];
    [[-0.95,1.55,1.05,0],[-0.25,1.75,1.25,1],[0.5,1.5,0.95,2]].forEach(([hx,hy,hr,ci],i)=>{
      const hill=new THREE.Mesh(new THREE.ConeGeometry(hr,1.7,24),
        new THREE.MeshLambertMaterial({color:hillCols[ci]}));
      hill.position.set(hx,hy,-1.55-i*0.12);hill.name="illustHill";hill.castShadow=true;g.add(hill);
    });
    for(let i=0;i<22;i++){
      const t=i/21;
      const dot=sph(0.035,new THREE.MeshStandardMaterial({color:0xe8b64c,roughness:0.3,metalness:0.6,emissive:0x664d12,emissiveIntensity:0.7}),
        lerp(-1.55,0.95,t),2.02+Math.abs(Math.sin(t*Math.PI*3))*0.55,-1.28);
      dot.name="goldDot";dot.userData.t=t;g.add(dot);
    }
    const clothI=clothPiece(1.35,1.5);clothI.name="illustCloth";
    clothI.position.set(0.85,1.05,-0.85);g.add(clothI);
    const shuttleBig=new THREE.Group();shuttleBig.name="illustShuttle";
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.05,0.42,4,10),darkWoodM(0x6d4c2f));
    body.rotation.z=Math.PI/2;shuttleBig.add(body);
    const bob=cyl(0.038,0.038,0.22,new THREE.MeshStandardMaterial({color:0xe8b64c,roughness:0.35,metalness:0.55}),0,0.02,0,12);
    bob.rotation.z=Math.PI/2;shuttleBig.add(bob);
    g.add(shuttleBig);
    const b=blobShadow(1.7,0.28);b.position.set(0,0.012,-1.0);g.add(b);
  }
  // Ilustrasi peta: pulau Sumatra miring, pin kota, rute titik, paket bergerak
  private buildIllustMap(){
    const g=this.illustMap;
    g.add(this.panel());this.illustFloor(g);
    const label=new THREE.MeshStandardMaterial({map:signTex("ILUSTRASI","#0d4a4f"),roughness:0.8});
    g.add(box(1.7,0.42,0.06,label,-1.05,3.55,-2.28));
    const landM=new THREE.MeshLambertMaterial({color:0x5da24c});
    // rantai blob diagonal = Sumatra
    for(let i=0;i<7;i++){
      const t=i/6;
      const blob=sph(0.42-t*0.10,landM,lerp(-1.25,0.55,t),lerp(2.55,0.95,t),-1.45,1.25,0.9,0.42);
      g.add(blob);
    }
    const sea=sph(0.5,new THREE.MeshStandardMaterial({color:0x3d7db5,roughness:0.4}),1.25,1.0,-1.5,1.5,1.1,0.35);
    g.add(sea);
    const pin=(x:number,y:number,text:string,col:string,name:string)=>{
      const pg=new THREE.Group();pg.name=name;
      pg.add(sph(0.10,mat(0xc0392b,0.5),0,0.15,0));
      const tip=new THREE.Mesh(new THREE.ConeGeometry(0.065,0.20,10),mat(0xc0392b,0.5));
      tip.rotation.x=Math.PI;pg.add(tip);
      const lab=new THREE.MeshStandardMaterial({map:signTex(text,col),roughness:0.8});
      pg.add(box(0.88,0.25,0.04,lab,0,0.45,0));
      pg.position.set(x,y,-1.05);return pg;
    };
    g.add(pin(-0.35,1.55,"UNGGAN","#6e1423","pinA"));
    g.add(pin(-0.85,2.05,"PADANG","#2471a3","pinB"));
    g.add(pin(-1.30,2.75,"MEDAN","#2471a3","pinC"));
    g.add(pin(0.95,2.55,"BATAM","#1a7a6b","pinD"));
    g.add(pin(1.15,1.35,"JAKARTA","#b03a2e","pinE"));
    for(let i=0;i<16;i++){
      const t=i/15;
      const dot=sph(0.036,mat(0xf2c14e,0.5),lerp(-0.35,1.15,t),1.72+Math.sin(t*Math.PI)*0.85-t*0.25,-0.95);
      dot.name="routeDot";dot.userData.t=t;g.add(dot);
    }
    const fly=parcelCrate("UNGGAN");fly.scale.setScalar(0.55);fly.name="flyCrate";
    g.add(fly);
    const b=blobShadow(1.6,0.28);b.position.set(0,0.012,-1.1);g.add(b);
  }
  // ---------- pose helpers ----------
  private base(p:Person,x:number,z:number,rotY:number,over:Partial<Pose>={}):Pose{
    return {x,z,rotY,hipY:0.80,lean:0.04,
      handA:at(x,0.84,z,rotY,0.06,0.36),handB:at(x,0.84,z,rotY,0.06,-0.36),
      footA:at(x,0.005,z,rotY,0.02,0.15),footB:at(x,0.005,z,rotY,-0.02,-0.15),
      mouth:p===this.hero?LIP_OPEN[this.frame]??0:0,
      mouthW:p===this.hero?LIP_W[this.frame]??1:1,
      eye:eyeAt(this.frame,p===this.hero?0:37),...over};
  }
  private stand(p:Person,x:number,z:number,rotY:number,over:Partial<Pose>={}){
    p.group.visible=true;p.pose(this.base(p,x,z,rotY,over));}
  private walk(p:Person,x:number,z:number,rotY:number,dist:number,over:Partial<Pose>={}){
    const s=Math.sin(dist*7.4),c=Math.cos(dist*7.4);
    this.stand(p,x,z,rotY,{footA:at(x,0.005+Math.max(0,c)*0.07,z,rotY,s*0.24,0.14),
      footB:at(x,0.005+Math.max(0,-c)*0.07,z,rotY,-s*0.24,-0.14),
      hipY:0.795+Math.abs(c)*0.016,
      handA:at(x,0.84,z,rotY,-s*0.19,0.36),handB:at(x,0.84,z,rotY,s*0.19,-0.36),...over});
  }
  private walkTo(p:Person,x0:number,z0:number,x1:number,z1:number,u:number,a:number,b:number,
      faceRot:number,over:Partial<Pose>={},walkOver:Partial<Pose>={}){
    const t=phase(u,a,b);
    const x=lerp(x0,x1,t),z=lerp(z0,z1,t);
    const total=Math.hypot(x1-x0,z1-z0);
    const rot=lerpAngle(heading(x1-x0,z1-z0),faceRot,phase(t,0.7,1));
    if(t<1){
      const k=phase(t,0.78,1);
      const s=Math.sin(t*total*7.4);
      const swingA=at(x,0.84,z,rot,-s*0.19,0.36),swingB=at(x,0.84,z,rot,s*0.19,-0.36);
      const merged:Partial<Pose>={...walkOver};
      if(over.handA)merged.handA=mix3(walkOver.handA??swingA,over.handA,k);
      if(over.handB)merged.handB=mix3(walkOver.handB??swingB,over.handB,k);
      if(over.lean!==undefined)merged.lean=lerp(walkOver.lean??0.04,over.lean,k);
      if(over.hipY!==undefined)merged.hipY=lerp(0.795,over.hipY,k);
      if(over.headPitch!==undefined)merged.headPitch=lerp(0,over.headPitch,k);
      if(over.brow!==undefined)merged.brow=over.brow;
      this.walk(p,x,z,rot,t*total,merged);
    }else this.stand(p,x1,z1,faceRot,over);
    return {x,z,t,rot};
  }
  private hideAll(){
    for(const p of this.cast)p.group.visible=false;
    for(const o of[this.loom1.group,this.loom2.group,this.loom3.group,this.cloth,this.cloth2,
      this.stack,this.stack2,this.basket,this.basket2,this.skein1,this.skein2,this.skein3,
      this.bike,this.stallH,this.stallS,this.booth,this.crateA,this.crateB,this.phone,
      this.hammer,this.saw,this.workPlank,this.envelope,this.illustMotif,this.illustMap,this.birds])o.visible=false;
    for(const d of this.dust)d.visible=false;
    this.goldLine.mesh.visible=false;
    this.cloth.scale.setScalar(1);this.cloth2.scale.setScalar(1);
    this.stack.scale.setScalar(1);this.stack2.scale.setScalar(1);
    this.basket.scale.setScalar(1);this.basket2.scale.setScalar(1);
    this.crateA.scale.setScalar(0.85);this.crateB.scale.setScalar(0.85);
    this.bike.scale.setScalar(1);this.bike.rotation.set(0,0,0);
  }
  private place(o:THREE.Object3D,x:number,y:number,z:number,ry=0){
    o.visible=true;o.position.set(x,y,z);o.rotation.set(0,ry,0);return o;
  }
  // Menenun duduk: torak ditangkap tangan sisi tujuan (tanpa menyilang),
  // kedua tangan di pegangan sisir saat menghantam fell, kaki di injakan.
  // loom di (lx,lz) tanpa rotasi; penenun di (lx,lz+0.86) menghadap -z.
  // titik lokal alat -> dunia (putar ry mengelilingi pusat alat)
  loomPoint(lx:number,lz:number,ry:number,x:number,y:number,z:number){
    const c=Math.cos(ry),sn=Math.sin(ry);
    return V3(lx+x*c+z*sn,y,lz-x*sn+z*c);
  }
  private weavePose(p:Person,loom:Loom,lx:number,lz:number,rows:number,ry=-0.92){
    loom.group.visible=true;loom.group.position.set(lx,0,lz);loom.group.rotation.set(0,ry,0);
    const st=loom.weave(rows);
    const P=(x:number,y:number,z:number)=>this.loomPoint(lx,lz,ry,x,y,z);
    const shuttleW=P(st.sx,0.845,0.16);
    const grip=(sideSign:number)=>P(st.sx+sideSign*0.13,0.855,0.18);
    const reedHand=(sideSign:number)=>P(sideSign*0.60,0.82,st.reedZ+0.02);
    const waitHand=(sideSign:number)=>P(sideSign*0.68,0.86,0.16);
    const throwSide=-st.dir,catchSide=st.dir;
    let throwHand:THREE.Vector3,catchHand:THREE.Vector3;
    if(st.p<0.18){
      throwHand=mix3(grip(throwSide),reedHand(throwSide),phase(st.p,0.08,0.18));
      catchHand=waitHand(catchSide);
    }else if(st.p<0.42){
      throwHand=reedHand(throwSide);
      catchHand=mix3(waitHand(catchSide),grip(catchSide),phase(st.p,0.34,0.42));
    }else if(st.p<0.58){
      throwHand=reedHand(throwSide);
      catchHand=grip(catchSide);
    }else if(st.p<0.85){
      throwHand=reedHand(throwSide);
      catchHand=mix3(grip(catchSide),reedHand(catchSide),phase(st.p,0.58,0.66));
    }else{
      throwHand=reedHand(throwSide);
      catchHand=mix3(reedHand(catchSide),grip(catchSide),phase(st.p,0.85,0.97));
    }
    const handFor=(sideSign:number)=>sideSign<0
      ?(throwSide<0?throwHand:catchHand):(throwSide>0?throwHand:catchHand);
    const press=st.p<0.5?0:1;
    const seat=P(0,0,0.86);
    this.stand(p,seat.x,seat.z,Math.PI+ry,{
      hipY:0.56,lean:0.13+(st.reedZ-0.02)*0.22,headPitch:0.30,
      handA:handFor(-1),handB:handFor(1),
      footA:P(-0.20,press?0.16:0.10,0.44),
      footB:P(0.20,press?0.10:0.16,0.44)});
    if(loom===this.loom1){
      this.goldLine.mesh.visible=true;
      this.goldLine.set(shuttleW.clone().add(V3(0,-0.01,0)),
        P(throwSide*0.56,0.81,0.30));
    }
    return st;
  }
  private dustAt(c:THREE.Vector3,u:number,dirX=0){
    this.dust.forEach((d,i)=>{
      const ph=(u*3+i/16)%1;
      d.visible=true;
      d.position.set(c.x+Math.sin(i*2.4)*0.13*ph+dirX*ph,c.y-0.06-ph*0.34,c.z+Math.cos(i*1.9)*0.10*ph);
      d.scale.setScalar(1-ph*0.5);
    });
  }
  // pegang kain bentang dua tangan di sudut atas, kain menjuntai di depan aktor
  private holdCloth(p:Person,x:number,z:number,rotY:number,cloth:THREE.Group,
      cy=1.06,over:Partial<Pose>={}){
    const c=at(x,cy,z,rotY,0.52,0);
    cloth.visible=true;cloth.position.copy(c);cloth.rotation.set(0.06,rotY,0);
    const left=at(x,cy+0.60,z,rotY,0.52,0.44),right=at(x,cy+0.60,z,rotY,0.52,-0.44);
    this.stand(p,x,z,rotY,{handA:left,handB:right,lean:0.06,...over});
    return c;
  }
  update(frame:number,cam:THREE.PerspectiveCamera){
    this.frame=frame;
    const {beat,u}=beatLocal(frame);
    this.hideAll();
    this.village.updateAmbient(frame);
    const illustBeat=beat===17||beat===25;
    this.village.house.visible=!illustBeat;
    this.village.neighbors.visible=!illustBeat;
    this.village.bushRow.visible=!illustBeat;
    this.village.sign.visible=beat>=30&&!illustBeat;
    this.village.clothLine.visible=beat>=21&&!illustBeat;
    const H=this.hero,S=this.suami,A=this.wargaA,B=this.ibuB,C=this.ibuC,
      T=this.tamu,T2=this.tamuB,K=this.anak;
    switch(beat){
      case 1:{ // hook: hero menenun, tetangga menunjuk mengejek dari jarak aman
        this.weavePose(H,this.loom1,-0.15,-0.35,2+u*3);
        this.place(this.basket,0.62,0,0.55,0.4);
        this.walkTo(A,1.15,0.75,0.98,0.42,u,0.05,0.5,-0.75,
          {handA:at(0.98,1.32,0.42,-0.75,0.5,0.14),brow:-0.8,headPitch:0.08});
        this.walkTo(B,-1.40,0.55,-1.22,0.28,u,0.12,0.58,0.95,
          {handA:at(-1.22,1.22,0.28,0.95,0.46,0.14),brow:-0.7});
        break;}
      case 2:{ // perkenalan: hero+suami bentangkan kain, A bawa keranjang benang
        const lift=phase(u,0.1,0.55);
        const cy=lerp(0.82,1.08,lift);
        this.holdCloth(H,-0.42,0.30,0.35,this.cloth,cy,{brow:0.35,headPitch:-0.06*(lift)});
        this.walkTo(S,0.95,0.85,0.72,0.52,u,0.05,0.5,-0.55,
          {handA:V3(0.28,cy+0.58,0.62),brow:0.3,lean:0.08});
        const ap=this.walkTo(A,-1.50,0.70,-1.30,0.40,u,0.15,0.65,0.75,
          {handA:at(-1.30,0.92,0.40,0.75,0.4,0.2),handB:at(-1.30,0.92,0.40,0.75,0.4,-0.2),lean:0.1},
          {handA:at(lerp(-1.50,-1.30,phase(u,0.15,0.65)),0.92,lerp(0.70,0.40,phase(u,0.15,0.65)),0.6,0.4,0.2),
           handB:at(lerp(-1.50,-1.30,phase(u,0.15,0.65)),0.92,lerp(0.70,0.40,phase(u,0.15,0.65)),0.6,0.4,-0.2),lean:0.1});
        this.basket.visible=true;
        this.basket.position.copy(at(ap.x,0.52,ap.z,ap.rot,0.5,0));this.basket.rotation.y=ap.rot;
        break;}
      case 3:{ // berangkat belajar: jalan setapak bukit, hero bawa kain lipat, suami keranjang
        const hx=lerp(-1.15,0.55,phase(u,0,0.92)),hz=lerp(0.95,0.05,phase(u,0,0.92));
        this.walk(H,hx,hz,heading(1.7,-0.9),phase(u,0,0.92)*1.92,{
          handA:at(hx,1.02,hz,1.08,0.42,0.24),handB:at(hx,1.02,hz,1.08,0.42,-0.24),lean:0.09});
        this.cloth2.visible=true;this.cloth2.scale.setScalar(0.62);
        this.cloth2.position.copy(at(hx,0.98,hz,1.08,0.52,0));this.cloth2.rotation.set(1.15,1.08,0);
        const sx=lerp(-1.45,0.05,phase(u,0.08,1)),sz=lerp(1.65,0.95,phase(u,0.08,1));
        this.walk(S,sx,sz,heading(1.5,-0.7),phase(u,0.08,1)*1.65,{
          handA:at(sx,0.92,sz,1.15,0.42,0.22),handB:at(sx,0.92,sz,1.15,0.42,-0.22),lean:0.1});
        this.basket.visible=true;
        this.basket.position.copy(at(sx,0.52,sz,1.15,0.54,0));this.basket.rotation.y=1.15;
        this.birds.visible=true;this.updateBirds(u);
        break;}
      case 4:{ // Halaban: B menenun, hero belajar di samping ikut pegang sisir, A menenun belakang
        this.weavePose(B,this.loom2,0.55,-0.55,4+u*3);
        this.weavePose(A,this.loom3,-1.38,-1.15,7+u*3);
        // hero berdiri sisi kiri alat B, tangan kanan ikut pegangan sisir kiri
        const reedZ=this.loom2.group.position.z; // 0; sisir dunia dari weavePose B:
        const stP=(4+u*3)%1;
        let rz=0.02;
        if(stP>0.52&&stP<=0.72)rz=lerp(0.02,0.29,smooth((stP-0.52)/0.20));
        else if(stP>0.72&&stP<=0.80)rz=0.29;
        else if(stP>0.80)rz=lerp(0.29,0.02,smooth((stP-0.80)/0.20));
        void reedZ;
        this.walkTo(H,-0.95,0.95,-0.72,0.55,u,0,0.45,1.15,
          {handA:this.loomPoint(0.55,-0.55,-0.92,-0.60,0.84,rz+0.02),lean:0.18,headPitch:0.32,brow:0.5});
        this.place(this.basket,1.45,0,0.35,0.3);
        break;}
      case 5:{ // pulang ke Unggan: hero bawa keranjang, suami menyambut menerima tangan-ke-tangan
        const meet=phase(u,0.55,0.8);
        const hx=lerp(-1.2,-0.42,phase(u,0,0.8)),hz=lerp(0.7,0.28,phase(u,0,0.8));
        const hrot=lerpAngle(heading(0.78,-0.42),0.95,meet);
        if(u<0.8)this.walk(H,hx,hz,hrot,phase(u,0,0.8)*0.9,{
          handA:at(hx,0.94,hz,hrot,0.42,0.22),handB:at(hx,0.94,hz,hrot,0.42,-0.22),lean:0.1});
        else this.stand(H,-0.42,0.28,0.95,{handA:at(-0.42,1.15,0.28,0.95,0.45,0.18),brow:0.4});
        const basketPos=mix3(at(hx,0.54,hz,hrot,0.54,0),V3(0.28,0.62,0.18),meet);
        this.basket.visible=true;this.basket.position.copy(basketPos);this.basket.rotation.y=hrot;
        this.walkTo(S,1.15,0.85,0.78,0.38,u,0.1,0.6,-1.0,
          {handA:mix3(at(0.78,0.95,0.38,-1.0,0.42,0.2),basketPos.clone().add(V3(0.16,0.36,0.05)),meet),
           handB:mix3(at(0.78,0.95,0.38,-1.0,0.42,-0.2),basketPos.clone().add(V3(0.30,0.34,-0.08)),meet),
           lean:0.1,brow:0.4});
        break;}
      case 6:{ // Unggan terisolasi wide: jalan berliku, rumah gadang, bukit mengelilingi
        const hx=lerp(-1.5,0.9,phase(u,0,1)),hz=lerp(1.3,0.35,phase(u,0,1));
        this.walk(H,hx,hz,heading(2.4,-0.95),phase(u,0,1)*2.58,{
          handA:at(hx,0.94,hz,1.19,0.42,0.22),handB:at(hx,0.94,hz,1.19,0.42,-0.22),lean:0.09});
        this.basket.visible=true;
        this.basket.position.copy(at(hx,0.54,hz,1.19,0.54,0));this.basket.rotation.y=1.19;
        const sx=lerp(-1.9,0.35,phase(u,0.05,1)),sz=lerp(0.35,-0.35,phase(u,0.05,1));
        this.walk(S,sx,sz,heading(2.25,-0.7),phase(u,0.05,1)*2.36,{lean:0.08});
        this.birds.visible=true;this.updateBirds(u);
        break;}
      case 7:{ // beli alat bekas: hero periksa rangka+lungsin, penjual pegang sisi lain
        this.loom1.group.visible=true;this.loom1.group.position.set(-0.25,0,-0.45);this.loom1.group.rotation.y=-0.92;
        this.loom1.idle(3);
        this.walkTo(H,-1.25,0.75,-0.98,0.32,u,0,0.45,1.05,
          {handA:V3(-0.93,0.88,-0.30),lean:0.16,headPitch:0.28,brow:0.5});
        this.walkTo(T2,1.05,0.55,0.72,0.05,u,0.08,0.52,-1.05,
          {handA:V3(0.43,0.90,-0.42),lean:0.1,brow:0.3});
        const sp=this.walkTo(S,0.55,1.15,0.30,0.82,u,0.2,0.7,-0.35,
          {handA:at(0.30,0.92,0.82,-0.35,0.42,0.22),handB:at(0.30,0.92,0.82,-0.35,0.42,-0.22),lean:0.1},
          {handA:at(lerp(0.55,0.30,phase(u,0.2,0.7)),0.92,lerp(1.15,0.82,phase(u,0.2,0.7)),-0.5,0.42,0.22),
           handB:at(lerp(0.55,0.30,phase(u,0.2,0.7)),0.92,lerp(1.15,0.82,phase(u,0.2,0.7)),-0.5,0.42,-0.22),lean:0.1});
        this.basket.visible=true;
        this.basket.position.copy(at(sp.x,0.52,sp.z,sp.rot,0.54,0));this.basket.rotation.y=sp.rot;
        break;}
      case 8:{ // suami tukang kayu: gergaji papan (kontak), lalu palu paku rangka; hero pegang papan
        this.place(this.workPlank,0.15,0,-0.35,0.12);
        if(u<0.55){
          const sawX=lerp(-0.15,0.35,phase(u,0,0.55))+Math.sin(u*Math.PI*10)*0.09;
          this.stand(S,-0.55,0.42,0.85,{lean:0.24,headPitch:0.34,
            handA:V3(sawX-0.10,0.86,-0.30),handB:V3(-0.72,0.72,-0.12)});
          this.saw.visible=true;
          this.saw.position.set(sawX,0.78,-0.32);this.saw.rotation.set(0,0.12,-0.08);
          this.dustAt(V3(sawX+0.25,0.70,-0.32),u);
          this.stand(H,1.02,0.30,-1.15,{lean:0.16,headPitch:0.3,
            handA:V3(0.78,0.72,-0.42),handB:V3(0.92,0.72,-0.18),brow:0.4});
        }else{
          const swing=Math.sin((u-0.55)/0.45*Math.PI*5);
          const hammerY=0.92+Math.max(0,swing)*0.30;
          this.stand(S,-0.55,0.42,0.85,{lean:0.22,headPitch:0.34,
            handA:V3(-0.12,hammerY-0.18,-0.30),handB:V3(-0.30,0.72,-0.38)});
          this.hammer.visible=true;
          this.hammer.position.set(-0.10,hammerY,-0.32);
          this.hammer.rotation.set(0,0.2,-0.5-Math.max(0,swing)*0.7);
          if(swing<0.15)this.dustAt(V3(0.02,0.72,-0.34),u);
          this.stand(H,1.02,0.30,-1.15,{lean:0.16,headPitch:0.3,
            handA:V3(0.78,0.72,-0.42),handB:V3(0.92,0.72,-0.18),brow:0.4});
        }
        this.place(this.basket,-1.25,0,0.55,0.4);
        break;}
      case 9:{ // lungsin dibentang: hero menenun, suami putar beam belakang menjaga tegang
        this.weavePose(H,this.loom1,-0.30,-0.30,1+u*2.5);
        this.walkTo(S,1.15,-0.55,0.78,-0.72,u,0,0.45,-1.35,
          {handA:V3(0.38,0.86,-0.88),handB:V3(0.52,0.74,-0.80),lean:0.14,headPitch:0.24});
        this.place(this.basket,0.85,0,0.72,0.3);
        break;}
      case 10:{ // CU torak berpindah tangan + sisir menghantam pakan
        this.weavePose(H,this.loom1,-0.15,-0.25,6+u*4);
        this.place(this.basket,1.05,0,0.62,0.3);
        break;}
      case 11:{ // jual ke Halaban: lapak, serah kain ke pembeli, A bawa tumpukan
        this.place(this.stallH,-0.35,0,-1.05,0.08);
        const give=phase(u,0.35,0.7);
        const clothPos=mix3(V3(-0.28,1.12,0.28),V3(0.42,1.10,0.22),give);
        this.cloth2.visible=true;this.cloth2.scale.setScalar(0.78);
        this.cloth2.position.copy(clothPos);this.cloth2.rotation.set(0.1,lerp(0.5,-0.5,give),0);
        this.stand(H,-0.72,0.42,0.85,{lean:0.1,brow:0.4,
          handA:mix3(clothPos.clone().add(V3(-0.30,0.34,0.10)),at(-0.72,0.9,0.42,0.85,0.2,0.34),phase(u,0.78,1)),
          handB:mix3(clothPos.clone().add(V3(-0.34,0.30,-0.08)),at(-0.72,0.9,0.42,0.85,0.2,-0.34),phase(u,0.78,1))});
        this.walkTo(T,1.25,0.75,0.92,0.38,u,0.05,0.45,-0.95,
          {handA:clothPos.clone().add(V3(0.30,0.34,0.10)),handB:clothPos.clone().add(V3(0.34,0.30,-0.08)),
           lean:0.1,brow:0.55});
        const ap=this.walkTo(A,-1.40,0.85,-1.15,0.45,u,0.15,0.65,0.8,
          {handA:at(-1.15,0.98,0.45,0.8,0.44,0.24),handB:at(-1.15,0.98,0.45,0.8,0.44,-0.24),lean:0.1},
          {handA:at(lerp(-1.40,-1.15,phase(u,0.15,0.65)),0.98,lerp(0.85,0.45,phase(u,0.15,0.65)),0.6,0.44,0.24),
           handB:at(lerp(-1.40,-1.15,phase(u,0.15,0.65)),0.98,lerp(0.85,0.45,phase(u,0.15,0.65)),0.6,0.44,-0.24),lean:0.1});
        this.stack.visible=true;
        this.stack.position.copy(at(ap.x,0.72,ap.z,ap.rot,0.56,0));this.stack.rotation.y=ap.rot;
        break;}
      case 12:{ // ejekan: A+B menunjuk, hero turunkan kain lalu tegakkan kepala, suami di samping
        const dip=Math.sin(clamp(u)*Math.PI);
        this.holdCloth(H,-0.25,0.30,0.25,this.cloth,1.10-dip*0.22,
          {brow:-0.4+dip*0.5,headPitch:dip*0.22-0.05});
        this.walkTo(A,1.20,0.70,1.02,0.40,u,0.05,0.5,-0.8,
          {handA:at(1.02,1.34,0.40,-0.8,0.5,0.14),brow:-0.8});
        this.walkTo(B,1.45,-0.15,1.28,-0.35,u,0.12,0.58,-1.25,
          {handA:at(1.28,1.26,-0.35,-1.25,0.48,0.14),brow:-0.7});
        this.walkTo(S,-1.25,0.80,-1.02,0.52,u,0.1,0.55,0.75,{brow:-0.3,lean:0.06});
        this.place(this.basket,-1.05,0,1.05,0.4);
        break;}
      case 13:{ // jatuh motor beli benang: jalan, oleng, jatuh miring, hero turun berlutut
        const ride=phase(u,0,0.52),fall=phase(u,0.52,0.72);
        const bx=lerp(-1.45,0.15,ride),bz=lerp(1.05,0.30,ride);
        const brot=heading(1.6,-0.75);
        this.bike.visible=true;
        this.bike.position.set(bx,fall*0.04,bz);
        this.bike.rotation.set(0,brot,fall*0.88);
        setWheels(this.bike,ride*1.75);
        this.basket.visible=true;
        const basketRide=at(bx,0.92,bz,brot,-0.72,0);
        const basketGround=V3(0.72,0.02,0.78);
        this.basket.position.copy(mix3(basketRide,basketGround,fall));
        this.basket.rotation.set(fall*0.9,brot,fall*0.6);
        if(u<0.66){
          const leanSide=fall*0.35;
          this.stand(H,bx,bz,brot,{hipY:0.92-fall*0.25,lean:0.16,
            handA:at(bx,1.08-fall*0.2,bz,brot,0.42,0.34-leanSide),
            handB:at(bx,1.08-fall*0.2,bz,brot,0.42,-0.34-leanSide),
            footA:at(bx,0.44-fall*0.4,bz,brot,0.10,0.26),
            footB:at(bx,0.44-fall*0.4,bz,brot,0.10,-0.26),brow:fall*0.9});
        }else{
          const kneel=phase(u,0.66,0.88);
          this.stand(H,lerp(bx,0.42,kneel),lerp(bz,0.62,kneel),lerpAngle(brot,0.9,kneel),{
            hipY:0.80-kneel*0.30,lean:0.1+kneel*0.32,headPitch:kneel*0.35,brow:0.7,
            handA:mix3(at(bx,0.88,bz,brot,0.42,0.1),V3(0.62,0.30,0.72),kneel),
            footA:at(0.42,0.005,0.62,0.9,0.30*kneel,0.17),
            footB:at(0.42,0.005,0.62,0.9,0.24*kneel,-0.17)});
        }
        // gulungan benang tumpah menggelinding lalu berhenti
        const spill=phase(u,0.58,0.95);
        const skeins:[THREE.Group,THREE.Vector3,THREE.Vector3][]=[
          [this.skein1,V3(0.55,0.42,0.70),V3(1.05,0.10,1.02)],
          [this.skein2,V3(0.62,0.38,0.82),V3(0.88,0.10,0.42)],
          [this.skein3,V3(0.48,0.40,0.60),V3(1.25,0.10,0.66)]];
        for(const [sk,p0,p1] of skeins){
          sk.visible=u>0.55;sk.position.copy(mix3(p0,p1,spill));
          sk.rotation.set(spill*4.2,spill*2.1,0);
        }
        if(fall>0.1&&fall<0.95)this.dustAt(V3(bx+0.3,0.25,bz+0.3),u);
        break;}
      case 14:{ // benang ikut jatuh, tenun berhenti: pungut gulungan ke keranjang, alat diam
        this.loom1.group.visible=true;this.loom1.group.position.set(-0.85,0,-0.75);this.loom1.group.rotation.y=-0.92;
        this.loom1.idle(8);
        this.place(this.basket,0.55,0,0.62,0.4);
        const cyc=u<0.5?0:1,cu=cyc===0?phase(u,0.02,0.48):phase(u,0.52,0.98);
        const groundPos=cyc===0?V3(1.05,0.10,1.02):V3(0.88,0.10,0.42);
        const lift=Math.sin(cu*Math.PI);
        const prop=cyc===0?this.skein1:this.skein2;
        const other=cyc===0?this.skein2:this.skein1;
        const pc=cu<0.4?mix3(groundPos,V3(0.72,0.72,0.72),cu/0.4)
          :mix3(V3(0.72,0.72,0.72),V3(0.55,0.46,0.62),(cu-0.4)/0.6);
        prop.visible=true;prop.position.copy(pc);prop.rotation.set(cu*2.2,cu*1.4,0);
        other.visible=true;other.position.copy(cyc===0?V3(0.88,0.10,0.42):V3(0.52,0.46,0.58));
        this.skein3.visible=true;this.skein3.position.set(1.25,0.10,0.66);
        const rel=phase(cu,0.9,1);
        this.stand(H,0.28,0.42,1.0,{hipY:0.80-lift*0.16,lean:0.34-lift*0.18,headPitch:0.38-lift*0.2,brow:-0.3,
          handA:mix3(pc.clone().add(V3(0.05,0.08,0.04)),at(0.28,0.9,0.42,1.0,0.2,0.34),rel),
          footA:at(0.28,0.005,0.42,1.0,0.16,0.18),footB:at(0.28,0.005,0.42,1.0,-0.05,-0.18)});
        break;}
      case 15:{ // berhenti urusan keluarga, ibu-ibu mendesak kembali ke alat tenun
        this.loom1.group.visible=true;this.loom1.group.position.set(-0.95,0,-0.65);this.loom1.group.rotation.y=-0.92;
        this.loom1.idle(8);
        this.place(this.crateA,0.25,0,0.55,0.2);
        const fold=phase(u,0,0.45);
        this.cloth2.visible=true;this.cloth2.scale.setScalar(0.7);
        this.cloth2.position.copy(mix3(V3(-0.15,1.05,0.35),V3(0.25,0.52,0.55),fold));
        this.cloth2.rotation.set(lerp(0.1,-1.25,fold),0.3,0);
        const turn=phase(u,0.55,0.9);
        this.stand(H,-0.35,0.35,lerpAngle(0.55,-0.85,turn),{
          lean:0.12*(1-turn),headPitch:0.25*(1-turn),brow:-0.2+turn*0.6,
          handA:mix3(V3(-0.42,1.32,0.42),at(-0.35,1.05,0.35,-0.85,0.42,0.3),Math.max(fold,turn)),
          handB:mix3(V3(-0.05,1.30,0.30),at(-0.35,0.9,0.35,-0.85,0.2,-0.34),Math.max(fold,turn))});
        this.walkTo(A,1.30,0.85,1.05,0.48,u,0.15,0.6,-0.85,
          {handA:at(1.05,1.30,0.48,-0.85,0.5,0.14),brow:0.7});
        this.walkTo(B,1.50,0.05,1.28,-0.28,u,0.22,0.68,-1.3,
          {handA:at(1.28,1.24,-0.28,-1.3,0.48,0.14),brow:0.6});
        this.walkTo(C,-1.55,0.95,-1.32,0.62,u,0.28,0.72,0.85,
          {handA:at(-1.32,1.22,0.62,0.85,0.46,0.14),brow:0.6});
        break;}
      case 16:{ // hidup lagi bersama: tiga alat menenun, A menggulung benang
        this.weavePose(H,this.loom1,-0.15,-0.45,9+u*3);
        this.weavePose(B,this.loom2,-1.75,-1.05,5+u*3);
        this.weavePose(C,this.loom3,1.45,-1.05,12+u*3);
        const wind=u*Math.PI*6;
        this.stand(A,1.02,0.72,-0.65,{lean:0.12,headPitch:0.3,
          handA:V3(0.82+Math.cos(wind)*0.10,1.02+Math.sin(wind)*0.10,0.55),
          handB:V3(0.70,0.92,0.48)});
        this.skein1.visible=true;
        this.skein1.position.set(0.76,0.98,0.52);this.skein1.rotation.set(wind,0.4,0);
        this.place(this.basket,1.28,0,0.95,0.3);
        break;}
      case 17:{ // ilustrasi motif Seribu Bukit: garis emas menelusur bukit, kain terbentuk
        this.illustMotif.visible=true;
        const reveal=phase(u,0.05,0.9);
        this.illustMotif.traverse(o=>{
          if(o.name==="goldDot")o.visible=(o.userData.t as number)<=reveal;
          if(o.name==="illustHill")o.scale.setScalar(lerp(0.82,1.05,reveal));
        });
        const clothI=this.illustMotif.getObjectByName("illustCloth");
        if(clothI){clothI.scale.set(1,lerp(0.35,1,reveal),1);
          clothI.position.y=lerp(0.62,1.05,reveal);}
        const shuttleI=this.illustMotif.getObjectByName("illustShuttle");
        if(shuttleI){
          const row=Math.floor(u*4),p=(u*4)%1;
          const sx=row%2===0?lerp(0.28,1.42,smooth(clamp(p/0.6))):lerp(1.42,0.28,smooth(clamp(p/0.6)));
          shuttleI.position.set(sx,lerp(1.55,0.62,u),-0.62);
          shuttleI.rotation.y=row%2===0?0:Math.PI;
        }
        this.walkTo(H,-1.25,0.65,-0.92,0.25,u,0.05,0.55,0.95,
          {handA:V3(-0.35,1.85,-0.45),headPitch:-0.08,brow:0.5});
        break;}
      case 18:{ // garis bukit jadi motif: hero tunjuk bukit, B bentang kain di depan
        this.holdCloth(B,0.45,0.55,-0.35,this.cloth,0.95,{brow:0.45});
        this.walkTo(H,-1.15,0.75,-0.82,0.38,u,0,0.5,0.75,
          {handA:at(-0.82,1.72,0.38,0.75,0.52,0.16),headPitch:-0.14,brow:0.5});
        this.walkTo(S,1.50,0.85,1.32,0.55,u,0.15,0.62,-0.7,{brow:0.35});
        this.birds.visible=true;this.updateBirds(u);
        break;}
      case 19:{ // CU benang emas menyusuri motif, A menggulung benang emas
        this.weavePose(H,this.loom1,-0.25,-0.30,15+u*4);
        const wind=u*Math.PI*7;
        this.stand(A,1.05,0.62,-0.7,{lean:0.12,headPitch:0.3,
          handA:V3(0.85+Math.cos(wind)*0.10,1.04+Math.sin(wind)*0.10,0.46),
          handB:V3(0.73,0.94,0.40)});
        this.skein1.visible=true;
        this.skein1.position.set(0.79,1.0,0.44);this.skein1.rotation.set(wind,0.4,0);
        this.place(this.basket,1.30,0,0.88,0.3);
        break;}
      case 20:{ // bahan baju: pembeli tempel kain ke badan, hero ukur tepi kain
        const drape=phase(u,0.1,0.55);
        this.cloth.visible=true;
        this.cloth.position.copy(mix3(V3(0.15,1.05,0.35),V3(0.48,1.02,0.30),drape));
        this.cloth.rotation.set(0.08,lerp(0.4,-0.55,drape),0);
        this.cloth.scale.setScalar(0.88);
        this.walkTo(T,1.15,0.70,0.88,0.38,u,0.05,0.5,-0.85,
          {handA:V3(0.52,1.58,0.52),handB:V3(0.30,0.72,0.52),lean:0.05,brow:0.6,headPitch:0.12});
        this.stand(H,-0.62,0.35,0.95,{lean:0.12,headPitch:0.22,brow:0.45,
          handA:mix3(V3(-0.20,1.45,0.42),V3(0.02,1.02,0.48),phase(u,0.45,0.8)),
          handB:V3(-0.28,0.78,0.48)});
        this.walkTo(B,-1.50,0.80,-1.28,0.48,u,0.18,0.62,0.8,
          {handA:at(-1.12,0.98,0.48,0.8,0.44,0.24),handB:at(-1.12,0.98,0.48,0.8,0.44,-0.24),lean:0.1},
          {handA:at(lerp(-1.35,-1.12,phase(u,0.18,0.62)),0.98,lerp(0.80,0.48,phase(u,0.18,0.62)),0.6,0.44,0.24),
           handB:at(lerp(-1.35,-1.12,phase(u,0.18,0.62)),0.98,lerp(0.80,0.48,phase(u,0.18,0.62)),0.6,0.44,-0.24),lean:0.1});
        this.stack.visible=true;
        this.stack.position.copy(at(-1.28,0.72,0.48,0.8,0.56,0));this.stack.rotation.y=0.8;
        break;}
      case 21:{ // pembeli berdatangan: lapak Silungkang, antre lajur terpisah, serah kain
        this.place(this.stallS,-0.75,0,-1.10,0.06);
        const give=phase(u,0.4,0.72);
        const clothPos=mix3(V3(-0.30,1.12,0.25),V3(0.38,1.10,0.20),give);
        this.cloth2.visible=true;this.cloth2.scale.setScalar(0.78);
        this.cloth2.position.copy(clothPos);this.cloth2.rotation.set(0.1,lerp(0.5,-0.5,give),0);
        this.stand(H,-0.75,0.40,0.85,{lean:0.1,brow:0.45,
          handA:mix3(clothPos.clone().add(V3(-0.30,0.34,0.10)),at(-0.75,1.25,0.40,0.85,0.45,0.2),phase(u,0.82,1)),
          handB:mix3(clothPos.clone().add(V3(-0.34,0.30,-0.08)),at(-0.75,0.9,0.40,0.85,0.2,-0.34),phase(u,0.82,1))});
        this.walkTo(T,1.30,0.80,0.95,0.40,u,0.02,0.42,-0.95,
          {handA:clothPos.clone().add(V3(0.30,0.34,0.10)),handB:clothPos.clone().add(V3(0.34,0.30,-0.08)),brow:0.55});
        this.walkTo(T2,1.55,-0.25,1.32,-0.45,u,0.18,0.62,-1.25,{brow:0.4});
        this.walkTo(K,0.30,1.50,0.18,1.12,u,0.28,0.72,-0.35,{brow:0.55});
        break;}
      case 22:{ // 2012 dibina Semen Padang: salaman, keranjang benang + alat baru di belakang
        this.loom2.group.visible=true;this.loom2.group.position.set(-1.35,0,-1.15);this.loom2.group.rotation.y=-0.92;
        this.loom2.idle(10);
        const shake=phase(u,0.35,0.6);
        const shakeY=1.08+Math.sin(clamp((u-0.35)/0.4)*Math.PI*3)*0.035*shake*(1-phase(u,0.8,1));
        this.stand(H,-0.45,0.35,0.95,{lean:0.08,brow:0.5,
          handA:mix3(at(-0.45,0.9,0.35,0.95,0.2,0.34),V3(0.02,shakeY,0.30),shake)});
        this.walkTo(T2,1.15,0.75,0.72,0.38,u,0,0.4,-0.95,
          {handA:mix3(at(0.72,0.9,0.38,-0.95,0.2,0.34),V3(0.06,shakeY,0.32),shake),brow:0.45,lean:0.08});
        const ap=this.walkTo(A,-1.45,0.90,-1.18,0.55,u,0.2,0.68,0.8,
          {handA:at(-1.18,0.92,0.55,0.8,0.42,0.22),handB:at(-1.18,0.92,0.55,0.8,0.42,-0.22),lean:0.1},
          {handA:at(lerp(-1.45,-1.18,phase(u,0.2,0.68)),0.92,lerp(0.90,0.55,phase(u,0.2,0.68)),0.6,0.42,0.22),
           handB:at(lerp(-1.45,-1.18,phase(u,0.2,0.68)),0.92,lerp(0.90,0.55,phase(u,0.2,0.68)),0.6,0.42,-0.22),lean:0.1});
        this.basket.visible=true;
        this.basket.position.copy(at(ap.x,0.52,ap.z,ap.rot,0.54,0));this.basket.rotation.y=ap.rot;
        this.place(this.crateA,1.25,0,-0.55,-0.2);
        break;}
      case 23:{ // modal jadi alat+benang: suami+A gotong alat baru, hero periksa benang
        const carry=phase(u,0.05,0.75);
        const lx=lerp(1.55,0.55,carry),lz=lerp(0.55,-0.55,carry);
        this.loom2.group.visible=true;
        this.loom2.group.position.set(lx,lerp(0.22,0,phase(u,0.7,0.92)),lz);
        this.loom2.group.rotation.y=lerp(0.5,-0.92,carry);
        this.loom2.idle(4);
        const sPos={x:lx+1.0,z:lz+0.72},aPos={x:lx-1.0,z:lz+0.72};
        if(u<0.92){
          this.walk(S,sPos.x,sPos.z,heading(-1,-1.1),carry*1.5,{lean:0.14,
            handA:V3(lx+0.68,0.92,lz+0.30),handB:V3(lx+0.68,0.80,lz+0.05)});
          this.walk(A,aPos.x,aPos.z,heading(-1,-1.1),carry*1.5,{lean:0.14,
            handA:V3(lx-0.68,0.80,lz+0.05),handB:V3(lx-0.68,0.92,lz+0.30)});
        }else{
          this.stand(S,sPos.x,sPos.z,-0.9,{brow:0.4});
          this.stand(A,aPos.x,aPos.z,0.9,{brow:0.4});
        }
        this.place(this.basket,-0.95,0,0.62,0.35);
        this.walkTo(H,-1.35,0.95,-1.08,0.55,u,0,0.45,0.85,
          {handA:V3(-0.88,0.52,0.55),lean:0.24,headPitch:0.36,brow:0.5});
        this.place(this.stack,-1.55,0,-0.35,0.3);
        break;}
      case 24:{ // pameran Padang/Medan/Batam/Jakarta: booth, hero jelaskan kain ke pengunjung
        this.place(this.booth,0,0,-1.15,0);
        this.stand(H,-0.85,0.35,0.75,{lean:0.08,brow:0.5,
          handA:at(-0.85,1.45,0.35,0.75,0.5,0.18)});
        this.walkTo(T,0.95,0.85,0.62,0.42,u,0.05,0.5,-0.8,
          {handA:V3(0.18,1.18,-0.55),lean:0.12,headPitch:0.15,brow:0.6});
        this.walkTo(T2,1.55,0.15,1.30,-0.15,u,0.2,0.65,-1.1,{brow:0.45});
        this.walkTo(K,-1.40,0.95,-1.16,0.62,u,0.28,0.72,0.85,{brow:0.55});
        break;}
      case 25:{ // pesanan makin jauh: ilustrasi peta rute + paket bergerak
        this.illustMap.visible=true;this.illustMap.position.x=0.32;
        const t=phase(u,0.08,0.92);
        this.illustMap.traverse(o=>{
          if(o.name==="routeDot")o.visible=(o.userData.t as number)<=t;
        });
        const fly=this.illustMap.getObjectByName("flyCrate");
        if(fly)fly.position.set(lerp(-0.35,1.15,t),1.72+Math.sin(t*Math.PI)*0.85-t*0.25+0.12,-0.80);
        this.walkTo(H,-1.30,0.70,-0.98,0.28,u,0.05,0.55,0.95,
          {handA:V3(-0.08,1.80,-0.45),headPitch:-0.08,brow:0.5});
        break;}
      case 26:{ // melatih ibu-ibu+remaja: hero bimbing sisir B, C menenun, anak gulung benang
        this.weavePose(B,this.loom2,0.45,-0.45,8+u*3);
        this.weavePose(C,this.loom3,-1.45,-1.10,13+u*3);
        const stP=(8+u*3)%1;
        let rz=0.02;
        if(stP>0.52&&stP<=0.72)rz=lerp(0.02,0.29,smooth((stP-0.52)/0.20));
        else if(stP>0.72&&stP<=0.80)rz=0.29;
        else if(stP>0.80)rz=lerp(0.29,0.02,smooth((stP-0.80)/0.20));
        this.walkTo(H,-0.95,0.95,-0.72,0.58,u,0,0.42,1.15,
          {handA:this.loomPoint(0.45,-0.45,-0.92,-0.60,0.86,rz+0.02),lean:0.18,headPitch:0.30,brow:0.5});
        const wind=u*Math.PI*6;
        this.stand(K,1.22,0.72,-0.7,{lean:0.12,headPitch:0.3,
          handA:V3(1.16+Math.cos(wind)*0.09,0.92+Math.sin(wind)*0.09,0.55),
          handB:V3(1.05,0.84,0.50)});
        this.skein2.visible=true;
        this.skein2.position.set(1.10,0.88,0.53);this.skein2.rotation.set(wind,0.4,0);
        this.place(this.basket,1.45,0,0.95,0.3);
        break;}
      case 27:{ // instruktur banyak nagari: hero keliling periksa tiga alat, siswa menenun
        this.weavePose(B,this.loom2,-1.70,-1.05,6+u*3);
        this.weavePose(C,this.loom3,0.05,-0.95,11+u*3);
        this.weavePose(A,this.loom1,1.70,-1.05,16+u*3);
        const hx=lerp(-1.05,1.05,phase(u,0.05,0.95));
        const hz=0.55+Math.sin(u*Math.PI*2)*0.12;
        const checking=Math.sin(u*Math.PI*3)>0.55;
        this.walk(H,hx,hz,heading(2.1,0),phase(u,0.05,0.95)*2.1,{
          lean:checking?0.18:0.07,headPitch:checking?0.32:0.1,
          handA:checking?V3(hx+0.15,0.86,hz-0.62):at(hx,0.84,hz,Math.PI/2,0.06,0.36),brow:0.45});
        break;}
      case 28:{ // perempuan bantu ekonomi: hero serahkan amplop ke B, C pegang kain, A keranjang
        const give=phase(u,0.3,0.65);
        const envPos=mix3(V3(-0.18,1.08,0.38),V3(0.38,1.06,0.34),give);
        this.envelope.visible=true;this.envelope.position.copy(envPos);
        this.envelope.rotation.set(-0.15,lerp(0.6,-0.6,give),0);
        this.stand(H,-0.62,0.38,0.95,{lean:0.09,brow:0.5,
          handA:mix3(envPos.clone().add(V3(-0.14,-0.05,0.08)),at(-0.62,0.9,0.38,0.95,0.2,0.34),phase(u,0.75,1)),
          handB:mix3(envPos.clone().add(V3(-0.16,-0.07,-0.05)),at(-0.62,0.9,0.38,0.95,0.2,-0.34),phase(u,0.75,1))});
        this.walkTo(B,1.05,0.75,0.80,0.42,u,0.05,0.45,-0.95,
          {handA:envPos.clone().add(V3(0.14,-0.05,0.08)),handB:envPos.clone().add(V3(0.16,-0.07,-0.05)),
           lean:0.09,brow:0.65});
        this.holdCloth(C,-1.18,-0.15,0.65,this.cloth2,0.92,{brow:0.5});
        this.place(this.basket,1.35,0,0.85,0.3);
        break;}
      case 29:{ // sehelai demi sehelai: tiga alat sinkron offset, tumpukan kain tumbuh
        this.weavePose(H,this.loom1,0.05,-0.32,20+u*3.5);
        this.weavePose(B,this.loom2,-1.75,-1.20,9+u*3.5);
        this.weavePose(C,this.loom3,1.75,-1.20,14+u*3.5);
        this.place(this.stack,-1.05,0,0.78,0.25);
        this.stack.scale.setScalar(lerp(0.8,1.12,phase(u,0.1,0.95)));
        this.place(this.stack2,1.10,0,0.82,-0.2);
        this.stack2.scale.setScalar(lerp(0.75,1.05,phase(u,0.2,1)));
        break;}
      case 30:{ // Unggan dikenal: papan nama + jemuran kain, pengunjung foto, hero bentang kain
        this.cloth.visible=true;this.cloth.position.set(0.08,0.98,0.30);this.cloth.rotation.set(0.05,0.12,0);
        this.stand(H,-0.72,0.42,0.55,{handA:V3(-0.38,1.58,0.42),handB:V3(-0.16,1.60,0.46),brow:0.55,headPitch:-0.06});
        this.walkTo(T,1.05,0.95,0.82,0.62,u,0.05,0.5,-0.75,
          {handA:at(0.82,1.42,0.62,-0.75,0.45,0.16),handB:at(0.82,1.42,0.62,-0.75,0.45,-0.16),brow:0.6});
        this.phone.visible=true;
        this.phone.position.copy(at(0.82,1.46,0.62,-0.75,0.52,0));this.phone.rotation.y=-0.75+Math.PI;
        this.walkTo(S,-1.45,0.75,-1.20,0.45,u,0.12,0.58,0.8,{brow:0.45});
        this.walkTo(K,1.45,0.25,1.25,-0.02,u,0.2,0.65,-1.1,{brow:0.55});
        this.birds.visible=true;this.updateBirds(u);
        break;}
      case 31:{ // ejekan jadi kebanggaan: A salaman hero, B bentang kain, suami keranjang
        const shake=phase(u,0.35,0.6);
        const shakeY=1.08+Math.sin(clamp((u-0.35)/0.4)*Math.PI*3)*0.035*shake*(1-phase(u,0.8,1));
        this.stand(H,-0.48,0.35,0.95,{lean:0.08,brow:0.55,
          handA:mix3(at(-0.48,0.9,0.35,0.95,0.2,0.34),V3(0.0,shakeY,0.30),shake)});
        this.walkTo(A,1.10,0.75,0.70,0.40,u,0,0.42,-0.95,
          {handA:mix3(at(0.70,0.9,0.40,-0.95,0.2,0.34),V3(0.04,shakeY,0.32),shake),brow:0.6,lean:0.08});
        this.holdCloth(B,-1.35,-0.25,0.6,this.cloth2,1.0,{brow:0.5});
        this.place(this.basket,1.30,0,0.85,0.3);
        this.walkTo(S,1.55,0.95,1.32,0.68,u,0.18,0.62,-0.75,{brow:0.45});
        break;}
      case 32:{ // bukit pengisolasi jadi motif: wide, hero+B bentang kain besar, bukit latar
        const lift=phase(u,0.08,0.5);
        const cy=lerp(0.85,1.12,lift);
        this.cloth.visible=true;this.cloth.scale.setScalar(1.25);
        this.cloth.position.set(0.05,cy,0.30);this.cloth.rotation.set(0.05,0.08,0);
        this.stand(H,-0.72,0.42,0.55,{handA:V3(-0.52,cy+0.72,0.42),handB:V3(-0.30,cy+0.74,0.48),
          brow:0.55,headPitch:-0.08});
        this.stand(B,0.82,0.42,-0.45,{handA:V3(0.42,cy+0.74,0.48),handB:V3(0.64,cy+0.72,0.42),brow:0.5});
        this.walkTo(C,-1.55,0.85,-1.30,0.55,u,0.15,0.6,0.8,{brow:0.5});
        this.walkTo(S,1.60,0.85,1.38,0.58,u,0.2,0.65,-0.8,{brow:0.45});
        this.birds.visible=true;this.updateBirds(u);
        break;}
      default:{ // 33 penutup: hero+B+C pegang kain bersama di depan alat, rombongan merapat
        this.loom1.group.visible=true;this.loom1.group.position.set(-1.45,0,-1.05);this.loom1.group.rotation.y=-0.92;
        this.loom1.idle(24);
        const lift=phase(u,0.05,0.45);
        const cy=lerp(0.88,1.10,lift);
        this.cloth.visible=true;this.cloth.scale.setScalar(1.18);
        this.cloth.position.set(0.10,cy,0.28);this.cloth.rotation.set(0.05,0.10,0);
        this.stand(H,-0.68,0.40,0.55,{handA:V3(-0.46,cy+0.68,0.40),handB:V3(-0.24,cy+0.70,0.46),
          brow:0.6,headPitch:-0.06});
        this.stand(B,0.88,0.40,-0.45,{handA:V3(0.50,cy+0.70,0.46),handB:V3(0.70,cy+0.68,0.40),brow:0.55});
        this.walkTo(C,-1.50,0.95,-1.28,0.68,u,0.1,0.55,0.85,
          {handA:at(-1.28,1.28,0.68,0.85,0.48,0.14),lean:0.06,brow:0.55});
        this.walkTo(A,-1.65,-0.15,-1.45,-0.38,u,0.15,0.6,0.95,{brow:0.5});
        this.walkTo(S,1.65,0.85,1.42,0.58,u,0.2,0.65,-0.8,{brow:0.5});
        this.place(this.basket,1.15,0,1.05,0.3);
        break;}
    }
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
