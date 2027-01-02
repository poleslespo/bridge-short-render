import * as THREE from "three";
import {V3,mat,box,cyl,sph,Limb,blobShadow,batikTex,clamp} from "./lib";

export interface PersonOpts{
  skin?:number; shirt?:number; shirtTex?:THREE.Texture; pants?:number; skirt?:number;
  hat?: "cap"|"peci"|"hijab"|"bun"|"bucket"|"hair"|"bald"|"none"; hatColor?:number;
  scale?:number; apron?:boolean; backpack?:number; glasses?:boolean; scarf?:number;
}
export interface Pose{
  x:number;z:number;rotY:number;hipY?:number;lean?:number;
  handA:THREE.Vector3;handB:THREE.Vector3;footA:THREE.Vector3;footB:THREE.Vector3;
  headYaw?:number;headPitch?:number;mouth?:number;mouthW?:number;brow?:number;eye?:number;
}
// Tokoh 3D geometri: kepala bola, torso kapsul bermotif wrap, lengan/kaki tabung
// bersendi (bahu-siku-tangan, pinggul-lutut-kaki). Tangan/kaki = target dunia,
// siku/lutut hasil IK sederhana ke luar/depan -> tangan tidak pernah menyilang.
export class Person{
  group=new THREE.Group();
  private torso:THREE.Mesh; private headG=new THREE.Group();
  private mouthOpen:THREE.Mesh; private mouthSmile:THREE.Mesh;
  private browA:THREE.Mesh; private browB:THREE.Mesh;
  private eyeA:THREE.Mesh; private eyeB:THREE.Mesh;
  private upperA:Limb;private foreA:Limb;private upperB:Limb;private foreB:Limb;
  private thighA:Limb;private shinA:Limb;private thighB:Limb;private shinB:Limb;
  private handAm:THREE.Mesh;private handBm:THREE.Mesh;
  private shoeA:THREE.Mesh;private shoeB:THREE.Mesh;
  private skirtM:THREE.Mesh|null=null; private hipsM:THREE.Mesh;
  scaleF:number;
  constructor(o:PersonOpts={}){
    const skin=mat(o.skin??0xf2c49b,0.65);
    const shirtM=o.shirtTex?new THREE.MeshLambertMaterial({map:o.shirtTex,bumpMap:o.shirtTex,bumpScale:0.4})
      :mat(o.shirt??0x2e7d6b,0.9);
    const pantsM=mat(o.pants??0x4a4238,0.92);
    this.scaleF=o.scale??1;
    this.torso=new THREE.Mesh(new THREE.CapsuleGeometry(0.215,0.34,6,16),shirtM);
    this.torso.castShadow=true;this.torso.scale.set(1,1,0.86);this.group.add(this.torso);
    this.hipsM=sph(0.20,pantsM,0,0,0,1.05,0.72,0.88);this.group.add(this.hipsM);
    if(o.skirt!==undefined){this.skirtM=cyl(0.19,0.27,0.52,mat(o.skirt,0.92),0,0,0,18);this.group.add(this.skirtM);}
    if(o.apron){const ap=box(0.34,0.46,0.03,mat(0xe8e0cc,0.95),0,0,0.20);ap.name="apron";this.group.add(ap);}
    if(o.backpack!==undefined){
      const bp=box(0.36,0.48,0.24,mat(o.backpack,0.95),0,0,-0.30);bp.name="backpack";bp.userData.dy=0.28;this.group.add(bp);
      const flap=box(0.38,0.14,0.26,mat(0x6b5a43,0.95),0,0.26,-0.30);flap.name="backpack";flap.userData.dy=0.54;this.group.add(flap);
    }
    // head
    const head=sph(0.265,skin,0,0,0,0.96,1.05,0.98);this.headG.add(head);
    const nose=sph(0.032,skin,0,-0.02,0.255);this.headG.add(nose);
    const eyeM=mat(0x201812,0.35);
    this.eyeA=sph(0.030,eyeM,0.096,0.045,0.242,0.85,1.25,0.5);
    this.eyeB=sph(0.030,eyeM,-0.096,0.045,0.242,0.85,1.25,0.5);
    this.headG.add(this.eyeA,this.eyeB);
    const browM=mat(0x2c2018,0.8);
    this.browA=box(0.085,0.016,0.02,browM,0.096,0.125,0.245);
    this.browB=box(0.085,0.016,0.02,browM,-0.096,0.125,0.245);
    this.headG.add(this.browA,this.browB);
    const cheekM=new THREE.MeshLambertMaterial({color:0xf2a08c,transparent:true,opacity:0.55});
    this.headG.add(sph(0.045,cheekM,0.155,-0.055,0.205,1,0.7,0.35),sph(0.045,cheekM,-0.155,-0.055,0.205,1,0.7,0.35));
    // mulut: senyum arc (tertutup) <-> elips terbuka (envelope RMS hero saja)
    this.mouthSmile=new THREE.Mesh(new THREE.TorusGeometry(0.058,0.012,8,18,Math.PI),mat(0x7a3b2e,0.6));
    this.mouthSmile.position.set(0,-0.085,0.248);this.mouthSmile.rotation.z=Math.PI;this.headG.add(this.mouthSmile);
    this.mouthOpen=sph(0.06,mat(0x6e2a24,0.55),0,-0.115,0.245,1,0.2,0.35);this.headG.add(this.mouthOpen);
    if(o.glasses){
      const gm=mat(0x222222,0.4);
      for(const sx of[1,-1]){const ring=new THREE.Mesh(new THREE.TorusGeometry(0.062,0.008,8,22),gm);
        ring.position.set(sx*0.096,0.045,0.252);this.headG.add(ring);}
      this.headG.add(box(0.07,0.01,0.01,gm,0,0.06,0.252));
    }
    const hat=o.hat??"hair";const hc=mat(o.hatColor??0x3a2c20,0.9);
    if(hat==="cap"){
      const dome=sph(0.272,hc,0,0.115,-0.02,0.98,0.60,1.0);this.headG.add(dome);
      const brim=cyl(0.18,0.20,0.025,hc,0,0.115,0.255,18);brim.scale.set(0.9,1,0.58);this.headG.add(brim);
    }else if(hat==="peci"){
      this.headG.add(cyl(0.235,0.25,0.17,mat(0x1d1d22,0.85),0,0.21,-0.01,20));
    }else if(hat==="hijab"){
      const hm=mat(o.hatColor??0xe8e3d5,0.95);
      const dome=sph(0.295,hm,0,0.03,-0.035,1,1.08,1);this.headG.add(dome);
      const drape=cyl(0.26,0.315,0.38,hm,0,-0.28,-0.05,18);this.headG.add(drape);
      // lubang wajah: bola kulit sedikit di depan menimpa dome
      const face=sph(0.245,skin,0,-0.01,0.055,0.92,1.02,0.92);this.headG.add(face);
      this.headG.children.forEach(ch=>{if(ch!==dome&&ch!==drape&&ch!==face)ch.position.z+=0.045;});
    }else if(hat==="bun"){
      this.headG.add(sph(0.268,hc,0,0.085,-0.055,0.98,0.82,0.98));
      this.headG.add(sph(0.11,hc,0,0.20,-0.22));
      const face=sph(0.248,skin,0,-0.02,0.05,0.93,1.0,0.93);this.headG.add(face);
      this.headG.children.forEach((ch,i)=>{if(i<9)ch.position.z+=0.04;});
    }else if(hat==="bucket"){
      this.headG.add(cyl(0.24,0.27,0.16,hc,0,0.20,0,18));
      this.headG.add(cyl(0.36,0.38,0.03,hc,0,0.13,0,20));
    }else if(hat==="hair"){
      const cap=sph(0.268,hc,0,0.095,-0.04,0.98,0.78,0.99);this.headG.add(cap);
      const face=sph(0.25,skin,0,-0.035,0.045,0.93,0.98,0.93);this.headG.add(face);
      this.headG.children.forEach((ch,i)=>{if(i<9)ch.position.z+=0.035;});
    }else if(hat==="bald"){
      this.headG.add(sph(0.27,mat(0xd8d2c8,0.95),0,-0.02,-0.09,1,0.9,0.95));
      const face=sph(0.252,skin,0,0,0.04,0.94,1.02,0.94);this.headG.add(face);
      this.headG.children.forEach((ch,i)=>{if(i<9)ch.position.z+=0.03;});
    }
    if(o.scarf!==undefined){const sc=new THREE.Mesh(new THREE.TorusGeometry(0.19,0.055,10,20),mat(o.scarf,0.95));
      sc.rotation.x=Math.PI/2.15;sc.position.set(0,-0.30,0.02);sc.castShadow=true;this.headG.add(sc);}
    this.group.add(this.headG);
    this.upperA=new Limb(0.062,shirtM);this.upperB=new Limb(0.062,shirtM);
    this.foreA=new Limb(0.047,skin);this.foreB=new Limb(0.047,skin);
    this.thighA=new Limb(0.075,pantsM);this.thighB=new Limb(0.075,pantsM);
    this.shinA=new Limb(0.058,pantsM);this.shinB=new Limb(0.058,pantsM);
    for(const l of[this.upperA,this.foreA,this.upperB,this.foreB,this.thighA,this.shinA,this.thighB,this.shinB])
      this.group.add(l.mesh);
    this.handAm=sph(0.058,skin);this.handBm=sph(0.058,skin);
    this.shoeA=sph(0.075,mat(0x33291f,0.8),0,0,0,0.85,0.5,1.55);
    this.shoeB=sph(0.075,mat(0x33291f,0.8),0,0,0,0.85,0.5,1.55);
    this.group.add(this.handAm,this.handBm,this.shoeA,this.shoeB);
    const blob=blobShadow(0.42,0.24);blob.position.y=0.012;this.group.add(blob);
    this.group.scale.setScalar(this.scaleF);
  }
  private toLocal(wx:number,wy:number,wz:number,p:Pose){
    const dx=(wx-p.x)/this.scaleF,dz=(wz-p.z)/this.scaleF;
    const c=Math.cos(p.rotY),s=Math.sin(p.rotY);
    return V3(dx*c-dz*s,wy/this.scaleF,dx*s+dz*c);
  }
  pose(p:Pose){
    const hipY=p.hipY??0.80,lean=p.lean??0.04;
    this.group.position.set(p.x,0,p.z);this.group.rotation.y=p.rotY;
    this.hipsM.position.set(0,hipY,0);
    this.torso.position.set(0,hipY+0.30,lean*0.30);this.torso.rotation.x=lean;
    if(this.skirtM)this.skirtM.position.set(0,hipY-0.20,0.01);
    this.group.children.forEach(ch=>{if(ch.name==="apron")ch.position.set(0,hipY+0.24,0.20);
      if(ch.name==="backpack")ch.position.y=hipY+(ch.userData.dy??0.28);});
    this.headG.position.set(0,hipY+0.82,lean*0.62);
    this.headG.rotation.set(p.headPitch??0,p.headYaw??0,0);
    const mouth=clamp(p.mouth??0,0,0.6);
    this.mouthOpen.visible=mouth>0.035;this.mouthSmile.visible=mouth<=0.035;
    this.mouthOpen.scale.set(0.85*(p.mouthW??1),0.18+mouth*1.15,0.35);
    const brow=p.brow??0;
    this.browA.position.y=0.125+brow*0.03;this.browB.position.y=0.125+brow*0.03;
    this.browA.rotation.z=-brow*0.35;this.browB.rotation.z=brow*0.35;
    const eye=p.eye??1;this.eyeA.scale.y=1.25*eye;this.eyeB.scale.y=1.25*eye;
    const shY=hipY+0.50,shZ=lean*0.55;
    const arm=(side:number,handW:THREE.Vector3,upper:Limb,fore:Limb,handM:THREE.Mesh)=>{
      const sh=V3(side*0.245,shY,shZ);
      let hand=this.toLocal(handW.x,handW.y,handW.z,p);
      const L1=0.40,L2=0.42;
      const reach=hand.clone().sub(sh);let d=reach.length();
      if(d>L1+L2-0.02){hand=sh.clone().add(reach.multiplyScalar((L1+L2-0.02)/d));d=L1+L2-0.02;}
      // siku IK dua tulang, pole keluar-turun-belakang: tidak menyilang torso
      const dir=hand.clone().sub(sh).divideScalar(Math.max(d,0.001));
      const a=(L1*L1-L2*L2+d*d)/(2*Math.max(d,0.001));
      const h=Math.sqrt(Math.max(0,L1*L1-a*a));
      const pole=V3(side*0.55,-1,-0.35).normalize();
      const perp=pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
      const elbow=sh.clone().add(dir.multiplyScalar(a)).add(perp.multiplyScalar(h));
      upper.set(sh,elbow);fore.set(elbow,hand);handM.position.copy(hand);
    };
    arm(1,p.handA,this.upperA,this.foreA,this.handAm);
    arm(-1,p.handB,this.upperB,this.foreB,this.handBm);
    const leg=(side:number,footW:THREE.Vector3,thigh:Limb,shin:Limb,shoe:THREE.Mesh)=>{
      const hip=V3(side*0.115,hipY-0.03,0);
      let foot=this.toLocal(footW.x,footW.y,footW.z,p);
      const L1=0.42,L2=0.44;
      const reach=foot.clone().sub(hip);let d=reach.length();
      if(d>L1+L2-0.02){foot=hip.clone().add(reach.multiplyScalar((L1+L2-0.02)/d));d=L1+L2-0.02;}
      const dir=foot.clone().sub(hip).divideScalar(Math.max(d,0.001));
      const a=(L1*L1-L2*L2+d*d)/(2*Math.max(d,0.001));
      const h=Math.sqrt(Math.max(0,L1*L1-a*a));
      const pole=V3(side*0.22,0.05,1).normalize();
      const perp=pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
      const knee=hip.clone().add(dir.multiplyScalar(a)).add(perp.multiplyScalar(h));
      thigh.set(hip,knee);shin.set(knee,foot);
      shoe.position.set(foot.x,foot.y+0.035,foot.z+0.045);
    };
    leg(1,p.footA,this.thighA,this.shinA,this.shoeA);
    leg(-1,p.footB,this.thighB,this.shinB,this.shoeB);
  }
}
export const heroOpts=():PersonOpts=>({
  skin:0xe8b088,shirtTex:batikTex("#7a4a21","#e8c87a"),pants:0x3d4a3a,
  hat:"cap",hatColor:0x5a3d24});
