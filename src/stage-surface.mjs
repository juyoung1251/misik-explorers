import * as T from "three";
import { clamp, TAU, seeded, smooth } from "./visual.mjs";

const surfaces={
  village:{colors:["#bac298","#a49a75","#ccb790"],loft:.70,elasticity:.22},
  forest:{colors:["#7e9158","#af985e","#607944"],loft:1.08,elasticity:.17},
  forge:{colors:["#a19e9e","#76676a","#d59261"],loft:1.11,elasticity:.31},
  pier:{colors:["#c3a480","#d9d4a9","#8ebdbe"],loft:.83,elasticity:.43},
  market:{colors:["#d8ad81","#bd8c78","#8c748a"],loft:.70,elasticity:.29},
  valley:{colors:["#a4a98d","#8dcac7","#b6cac0"],loft:.86,elasticity:.43},
  garden:{colors:["#e7b2b7","#e6c7a3","#a5aa73"],loft:1.16,elasticity:.19},
  castle:{colors:["#d2c9b3","#92aab7","#d0aa72"],loft:.58,elasticity:.41},
  ridge:{colors:["#baab6b","#d6b88b","#827b62"],loft:1.10,elasticity:.24},
  jangyard:{colors:["#ba836d","#a57f75","#d4a183"],loft:.89,elasticity:.26},
  observatory:{colors:["#97b4c3","#adcac4","#8ca3bf"],loft:.67,elasticity:.40}
};
const gravity=10.6, capacity=64;
const chip=new T.IcosahedronGeometry(1,0);
const splash=new T.OctahedronGeometry(1);
const surfacePaint=new T.MeshStandardMaterial({roughness:.77,metalness:.08});
const wetPaint=new T.MeshStandardMaterial({color:"#b8dfea",roughness:.24,metalness:.18,emissive:"#173744",emissiveIntensity:.55});
const hotPaint=new T.MeshBasicMaterial({color:"#ffc787",toneMapped:false});

function particles(root,geometry,material){
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;root.add(mesh);
  return mesh;
}

// Recoil begins when HP changes, then the receiving creature catches its weight and settles.
export function impactWeight(fx,time,heavy,still) {
  if(still||!fx?.amount||!fx.delay)return null;
  const after=time-fx.time-fx.delay/1000;
  const follow=fx.follow ? (fx.follow-fx.delay)/1000 : null;
  if(after<0||after>(follow??0)+.81)return null;
  function transfer(t) {
    const hit=smooth(0,.075,t)*(1-smooth(.105,.37,t));
    const catchStep=smooth(.090,.206,t)*(1-smooth(.225,.41,t));
    const settle=smooth(.26,.43,t)*(1-smooth(.45,.73,t));
    return {travel:hit*.31+catchStep*.15+settle*.097,tip:hit*.33-settle*.14,plant:catchStep};
  }
  const first=transfer(after),second=follow===null?null:transfer(after-follow);
  const weight=clamp(fx.amount*.023,.47,1)*(heavy?.73:1);
  return {
    travel:(first.travel+(second?.travel??0)*.96)*weight,
    tip:(first.tip-(second?.tip??0)*.61)*weight,
    plant:Math.max(first.plant,(second?.plant??0)*.83)*weight
  };
}

export function stageSurface(root) {
  const mesh=[particles(root,chip,surfacePaint),particles(root,splash,wetPaint),particles(root,splash,hotPaint)];
  const tone=new T.Color();
  const transform=new T.Object3D();
  let region,surface,bits=[],hit=null,marks=0,seed=28173;
  let wetCount=0,hotCount=0;
  function clear(){
    for(const layer of mesh){layer.visible=false;layer.count=0;}
    bits=[];hit=null;marks=0;wetCount=hotCount=0;
  }
  function setRegion(id){clear();region=id;surface=surfaces[id];}
  function emit(x,z,dirX,dirZ,force,time,kind,count){
    if(!surface)return;
    const rand=seeded(seed++);
    if(bits.length+count>capacity)bits.splice(0,bits.length+count-capacity);
    for(let i=0;i<count;i++){
      const spread=(rand()-.5)*(kind===0?.98:1.72);
      const across=(rand()>.5?1:-1)*(.24+rand()*.71);
      const drive=force*(.66+rand()*2.4)*(kind===2?1.48:1);
      const lift=(.54+rand()*1.56)*Math.max(.40,force)*surface.loft*(kind===1?.87:1);
      const size=(.025+rand()*.052)*Math.max(.64,force);
      bits.push({
        x:x+dirX*spread+dirZ*across*.19,z:z+dirZ*spread-dirX*across*.19,
        vx:dirX*drive+dirZ*across*force,vz:dirZ*drive-dirX*across*force,
        lift,size,kind,time,spin:rand()*TAU,shade:Math.floor(rand()*surface.colors.length)
      });
    }
  }
  function step(x,z,turn,force,time){
    if(region!=="forest")emit(x,z,Math.sin(turn),Math.cos(turn),force,time,0,force>.54?4:2);
  }
  function draw(duel,fx,time,height,light,still){
    if(still){clear();return;}
    if(duel&&region!=="forest"&&fx?.amount>0&&fx.delay>0){
      if(hit!==fx){hit=fx;marks=0;}
      const {A,B,hostile,strikeGround,pose}=duel;
      const from=hostile?B:A,to=hostile?A:B;
      const distance=Math.hypot(to[0]-from[0],to[2]-from[2])||1;
      const ux=(to[0]-from[0])/distance,uz=(to[2]-from[2])/distance;
      const element=fx.element??fx.effect;
      const wet=["water","tideSweep","springStep"].includes(element);
      const hot=["ember","forgeSlam"].includes(element);
      const amount=clamp(.50+fx.amount*.021,.64,1.18);
      if(strikeGround&&!(marks&1)&&pose.age>=fx.delay/1000-.13){
        emit(strikeGround[0],strikeGround[2],ux,uz,amount*.68,time,wet?1:0,light?5:11);marks|=1;
      }
      const land=(delay,bit,side)=>{
        const age=time-fx.time-delay/1000;
        if(marks&bit||age<0||age>.31)return;
        marks|=bit;
        const x=to[0]-ux*.19+uz*side*.18,z=to[2]-uz*.19-ux*side*.18;
        emit(x,z,ux,uz,amount,time,0,light?6:13);
        if(wet||hot)emit(x,z,ux,uz,amount*.87,time,wet?1:2,light?4:9);
      };
      land(fx.delay,2,-1);
      if(fx.follow>fx.delay)land(fx.follow,4,1);
    }
    bits=bits.filter(bit=>time-bit.time<.95);
    const shown=[0,0,0];
    for(const bit of bits){
      const t=time-bit.time;
      const landing=bit.lift*2/gravity;
      const bounceTime=Math.max(0,t-landing);
      const bounceSpeed=bit.lift*surface.elasticity*(light?.5:1);
      const hop=t<landing ? t*(bit.lift-.5*gravity*t):Math.max(0,bounceTime*(bounceSpeed-.5*gravity*bounceTime));
      const push=t<landing?t:landing+Math.min(bounceTime,.24)*.36;
      const x=bit.x+bit.vx*push,z=bit.z+bit.vz*push;
      const damping=1-smooth(landing+.14,.94,t);
      if(damping<.016)continue;
      if(light&&shown[bit.kind]>=12)continue;
      const size=bit.size*damping;
      transform.position.set(x,height(x,z)+.018+hop+size*.39,z);
      const settled=smooth(landing,landing+.22,t);
      transform.rotation.set(bit.spin+t*9*(1-settled),bit.spin*1.31,bit.spin*.9+t*7);
      transform.scale.set(size*(bit.kind===0?1:.53),size*(bit.kind===0?.53:1.33+hop*3),size*.71);
      transform.updateMatrix();
      const layer=mesh[bit.kind],index=shown[bit.kind]++;
      layer.setMatrixAt(index,transform.matrix);
      if(bit.kind===0) layer.setColorAt(index,tone.set(surface.colors[bit.shade]));
    }
    for(const [i,layer] of mesh.entries()){
      layer.count=shown[i];layer.visible=shown[i]>0;
      if(layer.visible){layer.instanceMatrix.needsUpdate=true;if(layer.instanceColor)layer.instanceColor.needsUpdate=true;}
    }
    wetCount=shown[1];hotCount=shown[2];
  }
  return {setRegion,step,clear,draw,get report(){return {region,impactMarks:marks,chips:mesh[0].count,water:wetCount,embers:hotCount};}};
}
