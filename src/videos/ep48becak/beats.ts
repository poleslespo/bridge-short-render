// Ep.48 Becak Pustaka Yogyakarta — 3D sungguhan, kamera SELALU hidup:
// tiap beat zoom in/out bergantian + azimuth/angle dimainkan (3/4, low/high,
// OTS, side track, arc), ease smooth, hero tidak kepotong, tanpa shake.
// Ilustrasi pendukung beat 23: buku raksasa 3D, halaman jadi jalan, becak
// mini menghampiri pembaca. Lip-sync envelope hero saja; pendukung mulut 0.
import * as THREE from "three";
import { Person, Pose, lerp, seg, pulse, mat, mesh, clamp01 } from "./people";
import { streetZone, homeZone, libraryZone, illustrationZone, becak, BecakParts, openBook, book, bookStack, donationBox, aoDisc } from "./world";
import { beatLocal } from "./timing";
import { LIP_OPEN, LIP_W } from "./lipsync";

const ZX=[0,40,80,120];
export class Scene3d{
  root=new THREE.Group();
  hero:Person; ibu:Person; anak:Person; mhs:Person; pedagang:Person; pemulung:Person;
  penumpang:Person; warga1:Person; warga2:Person; petugas:Person;
  becak:BecakParts; becakMini:BecakParts;
  heroBook:THREE.Group; giveBook:THREE.Group; box1:THREE.Group; stack1:THREE.Group; stack2:THREE.Group;
  card:THREE.Mesh; chair:THREE.Group; pages:THREE.Group[]=[];
  constructor(){
    const sun=new THREE.DirectionalLight(0xfff2d8,2.9);
    sun.position.set(6,10,7);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:2,far:36});
    sun.shadow.bias=-0.0004;sun.shadow.radius=4;
    this.root.add(sun,new THREE.HemisphereLight(0xbfe0f5,0x8a7a5a,1.05));
    const fill=new THREE.DirectionalLight(0xd8ecff,0.5);fill.position.set(-7,5,6);this.root.add(fill);
    const street=streetZone();this.root.add(street);
    const home=homeZone();home.position.x=ZX[1];this.root.add(home);
    const lib=libraryZone();lib.position.x=ZX[2];this.root.add(lib);
    const ill=illustrationZone();ill.group.position.x=ZX[3];this.root.add(ill.group);
    // matahari khusus zona jauh supaya bayangan tetap jatuh benar
    for(const zx of ZX.slice(1)){const s2=sun.clone();s2.position.set(zx+6,10,7);
      s2.target.position.set(zx,0,0);this.root.add(s2,s2.target);}
    this.becak=becak();this.root.add(this.becak.group);
    this.becakMini=becak();this.becakMini.group.scale.setScalar(0.52);
    this.becakMini.group.position.set(ZX[3]+1.45,0.36,1.2);this.root.add(this.becakMini.group);
    const mk=(o:ConstructorParameters<typeof Person>[0])=>{const p=new Person(o);this.root.add(p.group);return p;};
    this.hero=mk({skin:"#e8b98a",shirt:"#c0392b",accent:"#f5c542",cloth:"stripes",pants:"#2c3e50",hair:"topi",hairColor:"#14532d",glasses:true,scale:0.98});
    this.ibu=mk({skin:"#f2c79b",shirt:"#7d3c98",accent:"#ffffff",cloth:"dots",pants:"#4a2c5a",hair:"kerudung",hairColor:"#148f77",scale:0.94});
    this.anak=mk({skin:"#f2c79b",shirt:"#f4f6f7",accent:"#c0392b",cloth:"stripes",pants:"#c0392b",hair:"rambut",scale:0.62});
    this.mhs=mk({skin:"#e8b98a",shirt:"#2471a3",accent:"#aed6f1",cloth:"plaid",pants:"#1b2631",hair:"rambut",scale:1.0});
    this.pedagang=mk({skin:"#d9a06b",shirt:"#ca6f1e",accent:"#f9e79f",cloth:"batik",pants:"#5d4037",hair:"kerudung",hairColor:"#935116",scale:0.93,belly:1.12});
    this.pemulung=mk({skin:"#c98d5a",shirt:"#616a6b",accent:"#aab7b8",cloth:"plaid",pants:"#424949",hair:"topi",hairColor:"#7e5109",scale:0.96});
    this.penumpang=mk({skin:"#f2c79b",shirt:"#148f77",accent:"#f9e79f",cloth:"dots",pants:"#14532d",hair:"kuncir",scale:0.95});
    this.warga1=mk({skin:"#e8b98a",shirt:"#2e86c1",accent:"#ffffff",cloth:"stripes",pants:"#283747",hair:"peci",scale:0.97});
    this.warga2=mk({skin:"#d9a06b",shirt:"#b7950b",accent:"#7d6608",cloth:"batik",pants:"#4d5656",hair:"rambut",scale:0.99,belly:1.15});
    this.petugas=mk({skin:"#e8b98a",shirt:"#1a5276",accent:"#f5c542",cloth:"stripes",pants:"#17202a",hair:"rambut",scale:1.0});
    this.heroBook=openBook(0.92,"#2471a3");this.root.add(this.heroBook);
    this.giveBook=book(0.32,0.44,0.06,"#229954");this.root.add(this.giveBook);
    this.box1=donationBox();this.root.add(this.box1);
    this.stack1=bookStack(6,3);this.root.add(this.stack1);
    this.stack2=bookStack(5,11);this.root.add(this.stack2);
    this.card=mesh(new THREE.BoxGeometry(0.30,0.19,0.015),mat("#ffffff",0.4),0,0,0,false);
    this.root.add(this.card);
    this.chair=new THREE.Group();
    const woodM=mat("#8a5a33",0.85);
    this.chair.add(mesh(new THREE.BoxGeometry(0.62,0.07,0.58),woodM,0,0.52,0));
    const cb=mesh(new THREE.BoxGeometry(0.62,0.72,0.06),woodM,0,0.95,-0.28);cb.rotation.x=0.1;this.chair.add(cb);
    for(const [lx,lz] of [[-0.26,0.24],[0.26,0.24],[-0.26,-0.24],[0.26,-0.24]] as const)
      this.chair.add(mesh(new THREE.CylinderGeometry(0.03,0.03,0.52,8),woodM,lx,0.26,lz,false));
    this.chair.add(aoDisc(0.55));this.root.add(this.chair);
    for(let i=0;i<7;i++){const pg=openBook(0.55,["#c0392b","#2471a3","#229954"][i%3]);
      pg.visible=false;this.root.add(pg);this.pages.push(pg);}
  }
  update(frame:number,cam:THREE.PerspectiveCamera){
    const {beat,lf,u}=beatLocal(frame);
    const t=frame/30;
    const blink=(frame%101)<4?1:0;
    const mo=LIP_OPEN[Math.min(frame,LIP_OPEN.length-1)]??0;
    const mw=LIP_W[Math.min(frame,LIP_W.length-1)]??1;
    const cast=[this.hero,this.ibu,this.anak,this.mhs,this.pedagang,this.pemulung,this.penumpang,this.warga1,this.warga2,this.petugas];
    for(const p of cast)p.group.visible=false;
    this.heroBook.visible=false;this.giveBook.visible=false;this.box1.visible=false;
    this.stack1.visible=false;this.stack2.visible=false;this.card.visible=false;this.chair.visible=false;
    for(const pg of this.pages)pg.visible=false;
    this.becakMini.group.visible=false;
    const H=(p:Pose)=>{this.hero.group.visible=true;
      this.hero.pose({expr:"senyum",blink,mouth:mo,mouthW:mw,...p});};
    const S=(who:Person,p:Pose)=>{who.group.visible=true;
      who.pose({expr:"senyum",blink:(frame%113)<4?1:0,mouth:0,...p});};
    const readPose=(x:number,y:number,z:number,rotY:number,pageFlip=0):Pose=>({
      x,y,z,rotY,lean:0.16,headPitch:0.42,
      handLTarget:[-0.24,0.92,0.34],handRTarget:[0.24+pageFlip*0.1,0.92+pageFlip*0.14,0.34-pageFlip*0.08]});
    const showBook=(x:number,y:number,z:number,rotY:number,tilt=0.5)=>{
      this.heroBook.visible=true;this.heroBook.position.set(x,y,z);
      this.heroBook.rotation.set(-tilt,rotY,0);};
    // kamera selalu hidup: azimuth + jarak + tinggi berubah tiap beat
    const camShot=(zone:number,az0:number,az1:number,d0:number,d1:number,
      y0:number,y1:number,ly0:number,ly1:number,tx=0)=>{
      const e=u*u*(3-2*u);
      const az=lerp(az0,az1,e)*Math.PI/180,D=lerp(d0,d1,e)*1.16+0.38;
      const lookZ=0.1;
      cam.position.set(ZX[zone]+tx+Math.sin(az)*D,lerp(y0,y1,e),lookZ+Math.cos(az)*D);
      cam.lookAt(ZX[zone]+tx,lerp(ly0,ly1,e),lookZ);};
    const becakAt=(zone:number,x:number,z:number,rotY:number,rack=true,elec=false,spin=0)=>{
      this.becak.group.visible=true;
      this.becak.group.scale.setScalar(0.86);this.becak.group.position.set(ZX[zone]+x,0,z);
      this.becak.group.rotation.y=rotY;
      this.becak.rack.visible=rack;this.becak.sign.visible=rack;
      this.becak.electric.visible=elec;
      for(const w of this.becak.wheels)w.rotation.x=spin;
      this.becak.pedals.rotation.x=spin*1.6;};
    const ride=(zone:number,x:number,z:number,rotY:number,phase:number,elec=false)=>{
      becakAt(zone,x,z,rotY,true,elec,phase);
      const ox=Math.sin(rotY)*-0.80,oz=Math.cos(rotY)*-0.80;
      const sw=elec?0.12:Math.sin(phase*2.2)*0.5;
      H({x:ZX[zone]+x+ox,y:0.62,z:z+oz,rotY,lean:0.22,sit:1,expr:"senyum",
        handLTarget:[-0.32,1.02,0.30],handRTarget:[0.32,1.02,0.30],
        legL:[-1.15+sw,1.25-sw*0.6],legR:[-1.15-sw,1.25+sw*0.6]});};
    const walk=(who:Person,base:Pose,phase:number,amp=1)=>{
      who.group.visible=true;
      who.pose({...who.walkPose(base,phase,amp),mouth:0,blink:(frame%113)<4?1:0});};
    switch(beat){
      case 1:{becakAt(0,0.45,0.25,-0.42);
        H({x:-0.92,z:1.18,rotY:0.5,handRTarget:[0.42,1.28,0.30],armL:[0.2,0.5,0.4],headYaw:0.25,expr:"kaget"});
        camShot(0,34,18,3.65,3.02,1.55,1.38,1.12,1.05,-0.72);break;}
      case 2:{becakAt(0,0.85,-0.15,-0.55);
        const wave=Math.sin(t*7)*0.18*seg(u,0.15,0.4)*(1-seg(u,0.8,1));
        H({x:-0.75,z:0.55,rotY:0.18,handRTarget:[0.42,1.78+wave,0.18],armL:[0.15,0.35,0.3]});
        camShot(0,-24,-36,3.05,3.72,1.42,1.62,1.02,1.0,-0.25);break;}
      case 3:{this.chair.visible=true;this.chair.position.set(ZX[1]-0.4,0,0.5);this.chair.rotation.y=0.25;
        H({x:ZX[1]-0.4,y:0.30,z:0.52,rotY:0.25,sit:1,expr:"sedih",headPitch:0.25,
          handLTarget:[-0.22,0.78,0.30],handRTarget:[0.22,0.78,0.30]});
        camShot(1,22,8,4.05,3.48,1.85,1.55,0.95,0.92,-0.4);break;}
      case 4:{const x=lerp(-1.7,1.15,seg(u,0.05,0.95));
        ride(0,x,0.55,Math.PI/2-0.12,t*2.4);this.becak.rack.visible=false;this.becak.sign.visible=false;
        camShot(0,42,27,4.45,3.95,1.5,1.35,1.0,0.98,x*0.55);break;}
      case 5:{becakAt(0,0.95,0.1,-0.5,false);
        const up=seg(u,0.1,0.45)-seg(u,0.7,0.95);
        H({x:-0.8,z:0.6,rotY:0.15,expr:"lega",
          handLTarget:[-0.45,1.05+up*0.85,0.15],handRTarget:[0.45,1.05+up*0.85,0.15],
          legL:[0.22,0.1],legR:[-0.22,0.1]});
        camShot(0,-16,-30,3.28,3.85,0.92,1.22,1.05,1.1,-0.3);break;}
      case 6:{becakAt(0,1.05,0.0,-0.38,false);
        H({...readPose(-0.52,0.30,0.85,0.42,pulse(u,0.55,0.85)),sit:1,expr:"lega"});
        this.chair.visible=true;this.chair.position.set(-0.52,0,0.82);this.chair.rotation.y=0.42;
        showBook(-0.39,1.12,1.12,0.42);
        camShot(0,40,25,2.95,2.48,1.6,1.42,1.05,1.02,-0.88);break;}
      case 7:{becakAt(0,0.75,0.0,-0.5,false);
        H({...readPose(-0.78,0.30,0.7,0.35),sit:1});
        this.chair.visible=true;this.chair.position.set(-0.78,0,0.68);this.chair.rotation.y=0.35;
        showBook(-0.67,1.12,0.98,0.35);
        const wx=lerp(2.3,0.9,seg(u,0.05,0.8));
        walk(this.ibu,{x:wx,z:1.15,rotY:-1.25,expr:"kaget",headYaw:-0.4},t*5.2,seg(u,0.05,0.75));
        walk(this.anak,{x:wx+0.55,z:1.35,rotY:-1.25,expr:"kaget"},t*6.4,seg(u,0.05,0.75));
        camShot(0,-34,-17,4.35,3.78,1.75,1.55,1.0,0.98,0.1);break;}
      case 8:{becakAt(0,1.15,-0.3,-0.6,false);
        this.box1.visible=true;
        const bx=lerp(0.55,-0.05,seg(u,0.25,0.7));
        this.box1.position.set(bx,lerp(0.55,0.02,seg(u,0.55,0.85)),0.85);
        H({x:-0.95,z:0.7,rotY:0.55,lean:0.18,handLTarget:[-0.3,0.95,0.42],handRTarget:[0.35,0.95,0.42]});
        S(this.ibu,{x:0.85,z:1.0,rotY:-0.7,lean:0.22,handLTarget:[-0.35,0.95,0.4],handRTarget:[0.3,0.9,0.4]});
        S(this.anak,{x:1.45,z:1.25,rotY:-0.5,expr:"kaget",armL:[-0.6,0.4,0.4],armR:[-0.6,0.4,0.4]});
        camShot(0,26,38,3.95,3.38,1.5,1.38,0.95,0.92,-0.1);break;}
      case 9:{becakAt(1,1.15,0.1,-0.55,false);
        const x=lerp(-1.6,-0.35,seg(u,0.05,0.9));
        this.box1.visible=true;this.box1.position.set(ZX[1]+x+0.18,0.62,0.95);
        this.hero.group.visible=true;
        this.hero.pose({...this.hero.walkPose({x:ZX[1]+x,z:0.8,rotY:1.15,lean:0.2,
          handLTarget:[-0.34,0.92,0.42],handRTarget:[0.34,0.92,0.42]},t*5.4),
          mouth:mo,mouthW:mw,blink,expr:"serius",headYaw:Math.sin(t*3.2)*0.22*seg(u,0.4,0.7)});
        camShot(1,-28,-13,3.68,4.25,1.7,1.5,0.98,0.95,x*0.4);break;}
      case 10:{becakAt(0,0.3,0.15,-0.45);
        this.stack1.visible=true;this.stack1.position.set(-1.35,0,1.0);
        const lift=pulse(u,0.2,0.75);
        this.giveBook.visible=true;
        this.giveBook.position.set(lerp(-1.3,-0.25,seg(u,0.25,0.7)),0.55+lift*0.75,lerp(1.0,0.55,seg(u,0.25,0.7)));
        this.giveBook.rotation.set(0,0.5,0);
        H({x:-0.68,z:0.75,rotY:0.65,lean:0.15,handRTarget:[0.4,1.05+lift*0.5,0.4],armL:[0.3,0.4,0.5]});
        camShot(0,44,29,2.85,2.42,1.45,1.28,1.18,1.15,-0.25);break;}
      case 11:{const x=lerp(-1.5,1.0,seg(u,0.05,0.95));
        ride(0,x,0.5,Math.PI/2-0.15,t*2.2);
        S(this.penumpang,{...readPose(x+0.62,0.62,0.42,Math.PI/2-0.15,pulse(u,0.5,0.8)),sit:1});
        showBook(x+0.86,1.42,0.42,Math.PI/2-0.15,0.35);
        camShot(0,30,14,4.65,4.02,1.65,1.45,1.05,1.0,x*0.5);break;}
      case 12:{becakAt(0,-0.35,0.2,0.42);
        H({x:0.95,z:0.7,rotY:-0.35,armL:[0.15,0.4,0.3],armR:[0.15,0.4,0.3]});
        S(this.warga1,{x:-1.65,z:1.05,rotY:0.55,expr:"kaget",handLTarget:[-0.3,1.72,0.12],handRTarget:[0.3,1.72,0.12]});
        S(this.warga2,{x:1.75,z:1.15,rotY:-0.45,expr:"kaget",lean:-0.08,armL:[-0.5,0.7,0.3],armR:[-0.5,0.7,0.3]});
        camShot(0,-38,-24,3.58,4.15,1.55,1.4,1.0,0.98,0);break;}
      case 13:{becakAt(0,0.8,-0.2,-0.55);
        const open=seg(u,0.15,0.5);
        H({x:-0.85,z:0.65,rotY:0.22,expr:"lega",
          handLTarget:[-0.25-open*0.42,1.15+open*0.25,0.3],handRTarget:[0.25+open*0.42,1.15+open*0.25,0.3]});
        S(this.ibu,{x:0.55,z:1.25,rotY:-0.35,armL:[-0.7,0.35,0.5],armR:[-0.7,0.35,0.5]});
        S(this.anak,{x:1.25,z:1.35,rotY:-0.3,expr:"kaget",armL:[-1.6,0.5,0.2],armR:[-1.6,0.5,0.2]});
        camShot(0,17,5,3.75,3.12,1.45,1.32,1.02,1.0,-0.2);break;}
      case 14:{becakAt(0,0.25,0.1,-0.4);
        this.giveBook.visible=true;
        const take=seg(u,0.45,0.85);
        this.giveBook.position.set(lerp(-0.15,-0.95,take),lerp(1.45,1.15,take),lerp(0.42,0.95,take));
        this.giveBook.rotation.set(-0.3,0.45,0);
        H({x:-0.82,z:0.8,rotY:0.55,handRTarget:[0.42,1.2,0.38],armL:[0.25,0.4,0.45]});
        camShot(0,32,19,2.65,2.28,1.5,1.36,1.22,1.14,lerp(-0.35,0.05,u));break;}
      case 15:{const x=lerp(-1.6,1.25,seg(u,0.04,0.96));
        ride(0,x,0.55,Math.PI/2-0.1,t*2.5);
        S(this.penumpang,{...readPose(x+0.66,0.62,0.48,Math.PI/2-0.1,pulse(u,0.35,0.65)),sit:1});
        showBook(x+0.90,1.42,0.48,Math.PI/2-0.1,0.35);
        camShot(0,57,41,4.55,4.05,1.42,1.3,1.02,1.0,x*0.55);break;}
      case 16:{becakAt(0,0.55,0.1,-0.5);
        H({x:-1.0,z:0.7,rotY:0.4,handRTarget:[0.45,1.25,0.3],armL:[0.2,0.4,0.35]});
        const stop=seg(u,0.1,0.55);
        S(this.mhs,{...readPose(lerp(2.2,1.15,stop),0,1.15,-0.55,pulse(u,0.65,0.9)),expr:"kaget"});
        showBook(lerp(2.05,1.0,stop),1.02,1.42,-0.55);
        camShot(0,-29,-42,3.52,4.05,1.62,1.45,1.0,0.97,0.1);break;}
      case 17:{becakAt(0,0.95,-0.25,-0.6);
        const give=seg(u,0.3,0.75);
        this.giveBook.visible=true;
        this.giveBook.position.set(lerp(-0.55,0.35,give),1.18+Math.sin(give*Math.PI)*0.14,0.92);
        this.giveBook.rotation.set(-0.25,0.2,0);
        H({x:-0.72,z:0.7,rotY:0.6,lean:0.14,handRTarget:[0.42,1.12,0.4],armL:[0.25,0.4,0.4]});
        S(this.pemulung,{x:0.95,z:0.95,rotY:-0.65,lean:0.12,handLTarget:[-0.35,1.08,0.42],handRTarget:[0.25,1.02,0.4],expr:"kaget"});
        camShot(0,25,11,3.85,3.28,1.48,1.34,1.0,0.97,-0.1);break;}
      case 18:{becakAt(0,-0.7,0.0,0.5);
        H({x:-1.55,z:0.65,rotY:0.45,handRTarget:[0.42,1.72+Math.sin(t*7)*0.12,0.2],armL:[0.15,0.35,0.3]});
        const x=lerp(0.2,1.85,seg(u,0.08,0.95));
        this.giveBook.visible=true;this.giveBook.position.set(x-0.28,0.98,1.02);this.giveBook.rotation.set(0.2,-0.9,0.3);
        walk(this.pemulung,{x,z:1.05,rotY:1.25,expr:"lega",armL:[-0.35,0.55,1.15]},t*5.0);
        camShot(0,-21,-7,4.25,3.72,1.58,1.42,1.0,0.98,x*0.35-0.3);break;}
      case 19:{becakAt(0,0.85,-0.2,-0.55);
        this.card.visible=true;this.card.position.set(0.28,1.22,1.02);this.card.rotation.set(-0.2,-0.5,0.1);
        H({x:-0.9,z:0.65,rotY:0.5,expr:"lega",headYaw:Math.sin(t*3.4)*0.2,
          handRTarget:[0.45,1.35,0.42],armL:[0.2,0.45,0.35]});
        S(this.warga1,{x:0.95,z:1.05,rotY:-0.6,expr:"kaget",handRTarget:[-0.42,1.18,0.42],armL:[0.2,0.4,0.35]});
        camShot(0,19,31,3.12,3.65,1.42,1.3,1.02,1.0,-0.15);break;}
      case 20:{becakAt(0,0.15,0.0,-0.35);
        H({x:-1.12,z:0.55,rotY:0.5,handRTarget:[0.45,1.3,0.3],armL:[0.2,0.45,0.35]});
        S(this.mhs,{...readPose(1.35,0,1.0,-0.6,pulse(u,0.3,0.6))});
        S(this.pedagang,{...readPose(-0.55,0,1.55,0.15,pulse(u,0.55,0.85))});
        S(this.pemulung,{...readPose(0.75,0,1.7,-0.25)});
        showBook(-0.5,1.02,1.85,0.15);
        camShot(0,-31,-17,4.05,4.85,1.6,1.85,1.0,1.02,0);break;}
      case 21:{becakAt(0,0.9,-0.25,-0.6);
        H({...readPose(-0.62,0,0.7,0.45),headPitch:0.08,expr:"serius"});
        showBook(-0.47,1.05,1.02,0.45);
        S(this.pedagang,{x:0.75,z:1.1,rotY:-0.6,expr:"sedih",handLTarget:[-0.2,0.92,0.38],handRTarget:[0.2,0.92,0.38],headPitch:0.3});
        camShot(0,27,39,3.95,3.38,1.5,1.36,1.0,0.97,-0.2);break;}
      case 22:{this.becak.group.visible=false;
        S(this.pemulung,{x:ZX[2]-0.85,z:1.15,rotY:0.35,expr:"sedih",lean:-0.06,headPitch:-0.28,armL:[0.25,0.3,0.3],armR:[0.25,0.3,0.3]});
        S(this.pedagang,{x:ZX[2]+0.75,z:1.3,rotY:-0.3,expr:"sedih",headPitch:-0.24,handLTarget:[-0.2,0.9,0.35],handRTarget:[0.2,0.9,0.35]});
        S(this.anak,{x:ZX[2]+0.05,z:1.65,rotY:0.1,expr:"kaget",headPitch:-0.35});
        camShot(2,-25,-11,5.25,4.68,2.35,2.0,1.35,1.22,0);break;}
      case 23:{this.becak.group.visible=false;
        this.becakMini.group.visible=true;
        const mz=lerp(1.75,-1.55,seg(u,0.12,0.92));
        this.becakMini.group.position.set(ZX[3]+0.95,0.36,mz);
        this.becakMini.group.rotation.y=Math.PI;
        for(const w of this.becakMini.wheels)w.rotation.x=t*4;
        S(this.mhs,{x:ZX[3]-1.9,y:0.30,z:0.9,rotY:0.7,scale:1} as Pose);
        this.mhs.group.scale.setScalar(0.55);
        S(this.pedagang,{x:ZX[3]-1.55,y:0.30,z:-0.7,rotY:0.9});
        this.pedagang.group.scale.setScalar(0.52);
        S(this.anak,{x:ZX[3]-2.25,y:0.30,z:-0.05,rotY:0.8,expr:"kaget",armL:[-1.5,0.5,0.2],armR:[-1.5,0.5,0.2]});
        this.anak.group.scale.setScalar(0.55);
        for(let i=0;i<this.pages.length;i++){const pg=this.pages[i];pg.visible=true;
          const a=t*0.55+i*0.9;
          pg.position.set(ZX[3]+Math.cos(a)*2.5,1.7+Math.sin(t*1.3+i)*0.35,Math.sin(a)*1.6-0.4);
          pg.rotation.set(Math.sin(t+i)*0.5,a,Math.cos(t*0.8+i)*0.4);}
        camShot(3,34,15,3.6,4.6,1.9,2.5,0.65,0.75,0);break;}
      case 24:{this.mhs.group.scale.setScalar(1.0);this.pedagang.group.scale.setScalar(0.93);this.anak.group.scale.setScalar(0.62);
        becakAt(0,0.35,0.05,-0.42);
        this.box1.visible=true;this.box1.position.set(-1.5,0,1.15);
        this.stack1.visible=true;this.stack1.position.set(1.45,0,1.2);
        this.stack2.visible=true;this.stack2.position.set(-0.85,0,1.75);
        H({x:-0.95,z:0.65,rotY:0.5,handLTarget:[-0.4,1.0,0.4],handRTarget:[0.4,1.0,0.4]});
        S(this.warga1,{x:1.15,z:1.05,rotY:-0.55,lean:0.2,handLTarget:[-0.32,0.95,0.42],handRTarget:[0.32,0.95,0.42]});
        S(this.ibu,{x:-1.85,z:1.35,rotY:0.45,armL:[-0.7,0.35,0.5],armR:[-0.7,0.35,0.5]});
        camShot(0,-35,-21,3.78,4.35,1.68,1.5,1.0,0.98,0);break;}
      case 25:{becakAt(0,0.3,0.1,-0.42);
        this.stack1.visible=true;this.stack1.position.set(-1.45,0,1.05);
        this.stack2.visible=true;this.stack2.position.set(1.35,0,1.15);
        const swap=pulse(u,0.25,0.8);
        this.giveBook.visible=true;
        this.giveBook.position.set(lerp(-1.35,-0.2,seg(u,0.25,0.7)),0.6+swap*0.85,lerp(1.05,0.5,seg(u,0.25,0.7)));
        this.giveBook.rotation.set(0,0.5,0);
        H({x:-0.72,z:0.75,rotY:0.6,lean:0.14,handRTarget:[0.42,1.1+swap*0.45,0.4],armL:[0.3,0.4,0.5]});
        camShot(0,37,23,3.45,2.92,1.52,1.38,1.1,1.05,-0.2);break;}
      case 26:{becakAt(0,0.8,-0.2,-0.55);
        this.giveBook.visible=true;this.giveBook.position.set(-0.42,1.32,0.95);
        this.giveBook.rotation.set(-0.25,0.35,0);
        H({x:-0.62,z:0.65,rotY:0.5,expr:"kaget",handRTarget:[0.45,1.3,0.4],armL:[0.2,0.45,0.35]});
        S(this.penumpang,{x:0.75,z:1.1,rotY:-0.55,expr:"kaget",armL:[-1.4,0.5,0.3],armR:[-1.4,0.5,0.3]});
        S(this.anak,{x:1.5,z:1.3,rotY:-0.4,armL:[-1.7,0.5,0.15],armR:[-1.7,0.5,0.15]});
        camShot(0,-19,-32,3.85,3.32,1.45,1.33,1.02,1.0,-0.1);break;}
      case 27:{becakAt(0,0.45,0.1,-0.45,true,true);
        const shake=seg(u,0.35,0.65);
        H({x:-1.15,z:0.7,rotY:0.55,expr:"lega",handRTarget:[lerp(0.2,0.52,shake),1.08,0.42],armL:[0.2,0.4,0.35]});
        S(this.petugas,{x:0.55,z:1.05,rotY:-0.65,handLTarget:[-0.5,1.08,0.4],armR:[0.2,0.4,0.35]});
        camShot(0,23,9,3.88,4.45,1.62,1.45,1.02,1.0,-0.15);break;}
      case 28:{const x=lerp(-1.9,1.6,seg(u,0.03,0.97));
        ride(0,x,0.55,Math.PI/2-0.08,t*4.2,true);
        S(this.penumpang,{...readPose(x+0.68,0.74,0.5,Math.PI/2-0.08,pulse(u,0.45,0.75)),sit:1});
        showBook(x+0.92,1.52,0.5,Math.PI/2-0.08,0.35);
        camShot(0,59,43,4.65,4.12,1.35,1.25,1.0,0.98,x*0.55);break;}
      case 29:{becakAt(0,1.9,-1.15,-0.7,true,true);
        H({x:0.55,z:0.35,rotY:0.3,handRTarget:[0.45,1.75+Math.sin(t*7)*0.12,0.2],armL:[0.15,0.4,0.3]});
        S(this.anak,{x:-0.55,z:0.9,rotY:0.35,armL:[-1.7,0.5,0.15],armR:[-1.7,0.5,0.15]});
        S(this.mhs,{x:-1.35,z:0.6,rotY:0.45,...readPose(-1.35,0,0.6,0.45)});
        camShot(0,-27,-13,5.05,4.48,1.85,1.65,1.12,1.05,0.7);break;}
      case 30:{becakAt(0,0.3,0.0,-0.38,true,true);
        H({x:-1.18,z:0.5,rotY:0.55,handRTarget:[0.45,1.28,0.3],armL:[0.2,0.45,0.35]});
        S(this.anak,{...readPose(1.3,0,1.05,-0.55,pulse(u,0.25,0.55)),expr:"kaget"});
        S(this.pedagang,{...readPose(-0.5,0,1.6,0.12,pulse(u,0.55,0.85))});
        S(this.penumpang,{...readPose(0.72,0,1.72,-0.22)});
        showBook(-0.45,1.02,1.9,0.12);
        camShot(0,29,41,3.68,4.25,1.55,1.42,1.0,0.98,0);break;}
      case 31:{becakAt(0,0.9,-0.25,-0.58,true,true);
        const point=seg(u,0.2,0.55);
        H({x:-0.85,z:0.65,rotY:0.25,expr:"lega",headPitch:-0.22*point,
          handRTarget:[0.4,1.15+point*0.72,0.25],armL:[0.2,0.5,0.35]});
        S(this.anak,{x:0.65,z:1.2,rotY:-0.35,expr:"kaget",headPitch:-0.3,armR:[-1.8,0.4,0.1],armL:[0.2,0.4,0.3]});
        camShot(0,-17,-29,3.65,3.08,0.88,1.15,1.08,1.12,-0.25);break;}
      case 32:{becakAt(0,0.15,0.05,-0.38,true,true);
        H({x:-1.0,z:0.6,rotY:0.5,expr:"lega",handLTarget:[-0.55,1.25,0.3],handRTarget:[0.55,1.25,0.3]});
        S(this.warga1,{...readPose(1.3,0,1.05,-0.55,pulse(u,0.4,0.7))});
        S(this.warga2,{...readPose(-0.45,0,1.6,0.12)});
        S(this.ibu,{x:0.75,z:1.75,rotY:-0.2,armL:[-0.8,0.4,0.4],armR:[-0.8,0.4,0.4]});
        showBook(-0.4,1.02,1.9,0.12);
        camShot(0,21,7,4.0,4.68,1.5,1.78,1.0,1.04,0);break;}
      default:{const x=lerp(-1.2,0.9,seg(u,0.05,0.95));
        ride(0,x,0.5,Math.PI/2-0.18,t*3.4,true);
        S(this.penumpang,{...readPose(x+0.66,0.62,0.44,Math.PI/2-0.18,pulse(u,0.4,0.7)),sit:1});
        showBook(x+0.9,1.42,0.44,Math.PI/2-0.18,0.35);
        S(this.anak,{x:1.55,z:1.35,rotY:-0.5,armL:[-1.7,0.5,0.15],armR:[-1.7,0.5,0.15]});
        S(this.pemulung,{...readPose(-1.5,0,1.25,0.55)});
        for(let i=0;i<4;i++){const pg=this.pages[i];pg.visible=true;
          const a=t*0.6+i*1.57;
          pg.position.set(x+Math.cos(a)*1.9,2.15+Math.sin(t*1.4+i)*0.28,0.6+Math.sin(a)*1.1);
          pg.rotation.set(Math.sin(t+i)*0.5,a,0.3);}
        camShot(0,-23,-6,4.75,5.45,1.7,2.0,1.05,1.08,x*0.4);break;}
    }
    void lf;void clamp01;
  }
}
