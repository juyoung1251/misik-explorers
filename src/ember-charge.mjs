import * as T from "three";
import { PI, blend, clamp, seeded, smooth } from "./visual.mjs";
import { emberVolume } from "./ember-volume.mjs";
import { emberTrails } from "./ember-trail.mjs";

const LAUNCH=.185,SPARKS=83,WAKE_STEPS=26;

function burningCinders(root){
  const attributes=(size)=>new T.Float32BufferAttribute(new Float32Array(SPARKS*size),size).setUsage(T.DynamicDrawUsage);
  const position=attributes(3),velocity=attributes(3),appearance=attributes(3);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",position);
  geometry.setAttribute("velocity",velocity);
  geometry.setAttribute("ember",appearance);
  const viewport={value:500},area=new T.Vector4();
  const material=new T.ShaderMaterial({
    uniforms:{viewport},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 velocity,ember;
      uniform float viewport;
      varying vec3 light;varying vec2 direction;
      void main(){
        light=ember;
        vec4 place=modelViewMatrix*vec4(position,1.);
        vec4 v=projectionMatrix*vec4(mat3(modelViewMatrix)*velocity,0.);
        direction=normalize(v.xy+vec2(.0001,0.));
        gl_Position=projectionMatrix*place;
        gl_PointSize=clamp(viewport*ember.y/max(1.,-place.z),1.3,17.);
      }`,
    fragmentShader:`
      varying vec3 light;varying vec2 direction;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;
        vec2 q=vec2(dot(p,direction),dot(p,vec2(-direction.y,direction.x)));
        float grain=exp(-q.x*q.x*3.4-q.y*q.y*24.);
        float diamond=1.-smoothstep(.09,.43,abs(q.y)*2.+abs(q.x)*.66);
        vec3 ember=mix(vec3(1.4,.22,.049),vec3(2.7,1.47,.52),light.z*clamp(diamond+.32,.0,1.));
        gl_FragColor=vec4(ember,light.x*(grain*.49+diamond*.66));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Points(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=10;
  mesh.userData={geometry:true,material:true};
  mesh.onBeforeRender=renderer=>{viewport.value=renderer.getCurrentViewport(area).w;};
  root.add(mesh);
  return {mesh,geometry,position,velocity,appearance};
}

function scorchedStreak(root){
  const uv=[],indices=[],position=new T.Float32BufferAttribute(new Float32Array(WAKE_STEPS*6),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<WAKE_STEPS;i++){
    const u=i/(WAKE_STEPS-1),a=i*2;
    uv.push(u,0,u,1);
    if(i<WAKE_STEPS-1)indices.push(a,a+2,a+1,a+1,a+2,a+3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",position);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const uniforms={clock:{value:0},strength:{value:0},arrival:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 skin;void main(){skin=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float clock,strength,arrival;varying vec2 skin;
      void main(){
        float u=skin.x,v=abs(skin.y-.5)*2.;
        float cracks=pow(max(0.,sin(u*126.4+sin(skin.y*28.+u*39.)*1.4)),8.);
        float brink=1.-smoothstep(.21,.98,v+sin(u*62.6)*.052);
        float ramp=smoothstep(.01,.11,u)*(1.-smoothstep(arrival-.058,arrival+.015,u));
        float bead=pow(max(0.,sin(u*35.5-clock*21.+skin.y*4.)),4.);
        float ember=cracks*brink*(.20+.80*bead);
        vec3 dye=mix(vec3(.122,.054,.038),vec3(2.3,.75,.13),ember);
        gl_FragColor=vec4(dye,ramp*brink*strength*(.47+ember*.46));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=4;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  return {mesh,position,uniforms};
}

export function emberCharge(root){
  const tongues=Array.from({length:5},(_,seed)=>{
    const fire=emberVolume(root);fire.uniforms.seed.value=seed*3.27;
    return fire;
  });
  const wake=scorchedStreak(root),cinders=burningCinders(root),trails=emberTrails(root);
  const random=seeded(273342),seeds=Array.from({length:SPARKS},()=>[random(),random(),random()]);
  const up=new T.Vector3(0,1,0),axis=new T.Vector3();
  let action,start,heel,stage="",count=0,fires=0,heat=null,wakeLength=0;

  function clear(){
    for(const {mesh} of tongues)mesh.visible=false;
    wake.mesh.visible=cinders.mesh.visible=false;
    trails.clear();
    stage="";count=fires=wakeLength=0;heat=null;
  }

  function draw(fx,{age},contact,source,target,foot,targetFoot,ground,sockets,light){
    const [sx,sy,sz]=source,[tx,ty,tz]=target;
    const reach=Math.hypot(tx-sx,tz-sz)||1,dx=(tx-sx)/reach,dz=(tz-sz)/reach;
    const nx=dz,nz=-dx,elapsed=age-contact;
    const [ox,oy,oz]=sockets?.[0]??[sx,sy+.03,sz];
    if(action!==fx){action=fx;start=[sx,foot,sz];heel=null;}
    if(elapsed>=0&&!heel)heel=[sx+dx*.35,foot,sz+dz*.35];
    const [bx,by,bz]=start;
    const [hx,hy,hz]=heel??[sx+dx*.37,foot,sz+dz*.37];
    const prepare=smooth(.045,.135,age)*(1-smooth(.20,.32,age));
    const drive=smooth(LAUNCH,.34,age)*(1-smooth(contact+.036,contact+.23,age));
    const impact=smooth(-.016,.041,elapsed)*(1-smooth(.082,.256,elapsed))*Number(elapsed>=0);
    if(age>.045&&age<LAUNCH)stage="gather";
    else if(age>=LAUNCH&&age<contact)stage="rush";
    else if(elapsed>=0&&elapsed<.32)stage="impact";
    else if(elapsed>=.32&&elapsed<.63)stage="settling";
    trails.air(age,drive,start,[ox,oy,oz],dx,dz,light);
    trails.ground(elapsed,tx,tz,targetFoot,dx,dz,ground);
    if(drive>.03||impact>.04){
      const rush=smooth(.319,contact,age),front=smooth(.31,contact,age);
      for(const [index,{mesh,uniforms}] of tongues.entries()){
        if(index>=(light?2:5))break;
        const lead=index===0,side=index<3?-1:1,lane=index===0?0:side*(.20+.11*(index%2));
        const flare=impact*(lead?.70:.93),tail=(lead?.13:-.36-index*.096)*drive;
        const x=blend(ox,tx,rush*(lead?.89:.38))+dx*tail+nx*lane;
        const z=blend(oz,tz,rush*(lead?.89:.38))+dz*tail+nz*lane;
        const floor=ground?ground(x,z):blend(foot,hy,front);
        const y=blend(oy-.24,ty-.17,rush*.69)+(index%2)*.14;
        mesh.position.set(blend(x,tx+(nx*lane+dx*.18)*2.8,flare),Math.max(floor+.25,y+flare*.11),blend(z,tz+(nz*lane+dz*.18)*2.8,flare));
        const size=(.84+drive*.48+flare*.68)*(lead?1.06:.67+index*.027);
        mesh.scale.set(size*.72,size*(.69+(index%3)*.066),size*.69);
        axis.set(dx*(.13+drive*.79-flare*.67)+nx*lane,.61+flare*.57,dz*(.13+drive*.79-flare*.67)+nz*lane).normalize();
        mesh.quaternion.setFromUnitVectors(up,axis);
        uniforms.clock.value=age;uniforms.heat.value=(drive*.81+impact)*1.37;uniforms.billow.value=drive;
        mesh.visible=true;fires++;
      }
    }
    if(prepare+drive+impact>.06){
      const reach=clamp(drive*.43+impact*.67,0,1);
      heat={x:blend(ox,tx,reach),y:blend(oy,ty+.31,reach),z:blend(oz,tz,reach),weight:prepare*.31+drive*.54+impact*.75};
    }
    const fade=1-smooth(.131,.63,elapsed);
    const runLength=Math.hypot(hx-bx,hz-bz);
    if(age>.228&&fade>.025&&runLength>.32){
      const spread=smooth(.228,contact,age);
      for(let i=0;i<WAKE_STEPS;i++){
        const u=i/(WAKE_STEPS-1),bend=Math.sin(u*PI)*.19,width=(.16+.18*u)*(.66+.34*Math.sin(u*PI));
        const x=blend(bx,hx,u)+nx*bend,z=blend(bz,hz,u)+nz*bend;
        for(const [bank,side] of [-1,1].entries()){
          const px=x+side*nx*width,pz=z+side*nz*width;
          const y=ground?ground(px,pz):blend(by,hy,u);
          wake.position.setXYZ(i*2+bank,px,y+.089,pz);
        }
      }
      wake.position.needsUpdate=true;wake.mesh.visible=true;wakeLength=runLength*spread;
      wake.uniforms.strength.value=fade;wake.uniforms.arrival.value=spread;wake.uniforms.clock.value=age;
    }
    const budget=light?31:SPARKS;
    for(let i=0;i<budget;i++){
      const [a,b,c]=seeds[i],turn=i*2.399;
      let x,y,z,vx,vy,vz,alpha;
      if(age<LAUNCH+.047){
        const strength=smooth(.037+a*.11,.174+a*.04,age),radius=.14+c*.45;
        const theta=turn+age*5.8;
        x=ox+Math.cos(theta)*radius;y=oy+Math.sin(theta)*radius*.42+a*.19;z=oz+Math.sin(theta)*radius;
        vx=-Math.sin(theta);vy=.64;vz=Math.cos(theta);alpha=prepare*strength*(.40+b*.60);
      }else if(elapsed<0||i%3===0){
        const u=Math.max(0,1-a*(light?.82:.97)),lag=(1-u);
        const r=lag*(.23+b*.47),lateral=Math.sin(turn)*r;
        x=blend(bx,ox,u)+nx*lateral-dx*.42*lag;y=blend(by+.20,oy,u)+Math.sin(u*PI)*.39+b*.42;
        z=blend(bz,oz,u)+nz*lateral-dz*.42*lag;
        vx=dx*(.79+b*.65);vy=.32+c;vz=dz*(.79+b*.65);
        alpha=smooth(LAUNCH+a*.08,LAUNCH+.10+a*.10,age)*(1-smooth(.09,.37,elapsed))*(.31+c*.69);
      }else{
        const t=clamp((elapsed-a*.067)/(.34+c*.29),0,1),speed=.59+b*2.65;
        const size=t*speed,rx=Math.cos(turn)*.72+dx*.63,rz=Math.sin(turn)*.8+dz*.63;
        x=tx+rx*size;z=tz+rz*size;
        const y0=ground?ground(x,z):targetFoot;
        y=Math.max(y0+.059,ty-.28+t*(1.18+b*.94)-t*t*(1.48+c*.86));
        vx=rx*speed;vy=1.18+b*.94-t*(2.96+c*1.72);vz=rz*speed;
        alpha=smooth(.008,.034,elapsed-a*.04)*(1-t)**1.7;
      }
      if(alpha<.024)continue;
      cinders.position.setXYZ(count,x,y,z);cinders.velocity.setXYZ(count,vx,vy,vz);
      cinders.appearance.setXYZ(count,alpha,.048+c*.092,b*.34+.66);count++;
    }
    if(count){
      cinders.mesh.visible=true;cinders.geometry.setDrawRange(0,count);
      cinders.position.needsUpdate=cinders.velocity.needsUpdate=cinders.appearance.needsUpdate=true;
    }
  }

  clear();
  return {clear,draw,get heat(){return heat;},get report(){return {stage,cinders:count,flames:fires,trail:wakeLength,...trails.report};}};
}
