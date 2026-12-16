import * as T from "three";
import { blend, clamp, smooth } from "./visual.mjs";

const arc=(t,a,b)=>Math.sin(Math.PI*clamp((t-a)/(b-a),0,1));
const envelope=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
const soleHeight=-.242,soleDepth=-.121;
const landingTime=.312;
const toeProbes=[[0,0],[0,-.238],[0,.180],[-.142,-.033],[.142,-.033]];

export function elderRecoil(fx,time,nearSide){
  if(!fx)return null;
  const contact=fx.time+fx.delay/1000;
  const t=time-contact;
  if(t<-.260||t>=.85)return null;
  const follow=fx.follow?time-fx.time-fx.follow/1000:-1;
  const force=clamp(.69+fx.amount*.009, .71,1.19);
  const catchBreath=envelope(t,-.191,-.036,.010,.126);
  const recoil=force*(envelope(t,0,.058,.084,.286)+.62*envelope(follow,0,.040,.064,.193));
  const load=envelope(t,.045,.178,.263,.487);
  const recover=envelope(t,.284,.446,.558,.800);
  const near=force*(arc(t,.015,.277)+arc(follow,.008,.182)*.63);
  const far=force*(arc(t,.083,.432)+arc(follow,.079,.278)*.44);
  const rebound=arc(t,.248,.548);
  const back=smooth(.088,landingTime,t)*(1-smooth(.490,.753,t));
  const lift=(arc(t,.088,landingTime)*.148+arc(t,.490,.753)*.097)*force;
  return {t,contact,nearSide,force,catchBreath,recoil,load,recover,near,far,rebound,back,lift,
    turn:nearSide*(recoil*.17+load*.082-recover*.075),
    travel:recoil*.15+load*.128+back*.137,
    side:nearSide*(.116*recoil+.085*load)};
}

// The feet have their own world positions. The body can lean away without
// pulling a planted heel. Two separate arcs move the near foot out and back.
export function elderFootwork(body,legs,toes){
  const root=body.parent;
  const state=legs.map((foot,i)=>({rest:foot.position.clone(),toes:toes[i].map(node=>({node,rest:node.rotation.y})),
    x:0,y:0,z:0,lift:0,pitch:0,roll:0,bearing:0}));
  const center=new T.Vector3(),offset=new T.Vector3(),target=new T.Vector3();
  const localSole=new T.Vector3(0,soleHeight,soleDepth),heelRotation=new T.Quaternion(),parentRotation=new T.Quaternion();
  const localTurn=new T.Euler(0,0,0,"YXZ");
  let plant=null,balanced=false;

  function drive({origin,ground,restTurn,impact,opening,castAge=-1,cast=0,still}){
    balanced=true;
    body.updateWorldMatrix(true,false);
    body.getWorldQuaternion(parentRotation).invert();
    const nearIndex=impact?.nearSide===-1?0:1;
    const castRoom=1-(impact?.load??0)*.78;
    const castReach=envelope(castAge,.134,.389,.561,.962)*castRoom;
    const castLift=(arc(castAge,.134,.389)*.115+arc(castAge,.643,.962)*.074)*castRoom;
    const [ox,oz]=origin;
    const c=Math.cos(restTurn),s=Math.sin(restTurn),scale=root.scale.x;
    const intro=still?-1:opening?.age??-1;
    plant=null;
    for(const [i,foot] of legs.entries()){
      const side=i===0?-1:1;
      const footState=state[i],{rest}=footState;
      const reveal=i===0?arc(intro,.347,.672):arc(intro,.108,.330);
      const reacting=i===nearIndex&&impact;
      const casting=i===0&&!still;
      const stepping=reacting?impact.back*impact.force:0;
      const drop=reacting?impact.lift:0;
      const lift=Math.max(drop,casting?castLift:0,reveal*(i?.059:.096));
      const width=(rest.x+side*(.018+stepping*.134))*scale;
      const depth=(rest.z+soleDepth-(i?.014:.090)+stepping*.402
        -(casting?castReach*.235:0)-reveal*(i?.028:-.032))*scale;
      const x=ox+width*c+depth*s,z=oz-width*s+depth*c;
      const bearing=restTurn+side*(.089+stepping*.24);
      const bc=Math.cos(bearing),bs=Math.sin(bearing);
      const sample=(dx,dz)=>ground(x+(dx*bc+dz*bs)*scale,z+(-dx*bs+dz*bc)*scale);
      const pitch=clamp(Math.atan2(sample(0,-.238)-sample(0,.180),.418*scale),-.31,.32);
      const roll=clamp(Math.atan2(sample(.142,-.033)-sample(-.142,-.033),.284*scale),-.29,.29);
      const heel=reacting?arc(impact.t,.087,.234)*.26-arc(impact.t,.233,landingTime)*.19:cast*.030;
      heelRotation.setFromEuler(localTurn.set(pitch*(1-lift*.9)+heel,bearing,roll*(1-lift*.9),"YXZ"));
      let surface=-Infinity;
      for(const [px,pz] of toeProbes){
        offset.set(px*scale,0,pz*scale).applyQuaternion(heelRotation);
        surface=Math.max(surface,ground(x+offset.x,z+offset.z)-offset.y);
      }
      center.set(x,surface+.008+lift,z);
      footState.x=x;footState.y=center.y;footState.z=z;footState.lift=lift;
      footState.pitch=pitch;footState.roll=roll;footState.bearing=bearing;
      foot.quaternion.multiplyQuaternions(parentRotation,heelRotation);
      target.copy(localSole).applyQuaternion(foot.quaternion);
      foot.position.copy(body.worldToLocal(center)).sub(target);
      const toesLift=smooth(.016,.158,lift);
      for(const [j,{node,rest:angle}] of footState.toes.entries()){
        node.rotation.x=heel*.46+toesLift*(.29-j*.071)-stepping*.047;
        node.rotation.y=angle+(j-1)*(toesLift*.095+stepping*.090);
      }
      if(reacting&&impact.t>=landingTime&&impact.t<.418){
        plant={x,z,bearing,when:impact.contact+landingTime,force:impact.force};
      }
    }
    return plant;
  }

  function reset(){
    if(!balanced)return;
    balanced=false;plant=null;
    for(const [i,foot] of legs.entries()){
      const footState=state[i];
      foot.position.copy(footState.rest);
      for(const {node,rest} of footState.toes){node.rotation.x=0;node.rotation.y=rest;}
    }
  }

  return {drive,reset,get plant(){return plant;},get report(){return balanced?{plant,feet:state.map(({x,y,z,lift,pitch,roll,bearing})=>
    ({x,y,z,lift,pitch,roll,bearing}))}:null;}};
}
