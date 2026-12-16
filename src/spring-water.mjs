import * as T from "three";
import { PI, TAU, blend, seeded, smooth } from "./visual.mjs";

const ACROSS=36,HEIGHT=13,BEADS=96;

function runningWater(root,kind){
  const position=new T.Float32BufferAttribute(new Float32Array(ACROSS*HEIGHT*3),3).setUsage(T.DynamicDrawUsage);
  const geometry=new T.BufferGeometry(),uv=[],triangles=[];
  for(let i=0;i<ACROSS;i++)for(let j=0;j<HEIGHT;j++){
    const n=i*HEIGHT+j;uv.push(i/(ACROSS-1),j/(HEIGHT-1));
    if(i<ACROSS-1&&j<HEIGHT-1)triangles.push(n,n+1,n+HEIGHT,n+1,n+HEIGHT+1,n+HEIGHT);
  }
  geometry.setAttribute("position",position);geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(triangles);
  const uniforms={age:{value:0},strength:{value:0},shape:{value:kind}};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms,
    vertexShader:`varying vec2 s;varying vec3 eye;
      void main(){s=uv;vec4 p=modelViewMatrix*vec4(position,1.);eye=p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`
      varying vec2 s;varying vec3 eye;uniform float age,strength,shape;
      void main(){
        float u=s.x,v=s.y;
        vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
        float fresnel=pow(max(0.,1.-abs(dot(n,normalize(eye)))),2.65);
        float ripple=sin(u*67.+v*18.-age*36.+sin(u*20.1-v*9.)*1.31);
        float lace=pow(max(0.,sin(u*93.-v*33.+sin(u*17.)*1.76+age*18.)),10.);
        float froth=smoothstep(.61,.88,v+ripple*.12);
        float ledge=1.-smoothstep(.008,.083,abs(v-.82+sin(u*29.-age*26.)*.060));
        vec3 pool=mix(vec3(.031,.22,.26),vec3(.15,.65,.70),fresnel*.64+ripple*.15+.22);
        float white=clamp(froth*.68+lace*.31+ledge*.39,0.,1.);
        float span=smoothstep(.0,.19,u)*(1.-smoothstep(.81,1.,u));
        float edge=mix(span,1.,shape)*smoothstep(.0,.16,v)*(1.-smoothstep(.86,1.0,v)*.72);
        float alpha=(.33+fresnel*.38+white*.23)*edge*strength;
        gl_FragColor=vec4(mix(pool,vec3(.83,1.12,1.02),white),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=6;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  return {mesh,position,uniforms};
}

function droplets(root){
  const geometry=new T.BufferGeometry(),position=new T.Float32BufferAttribute(new Float32Array(BEADS*3),3).setUsage(T.DynamicDrawUsage);
  const life=new T.Float32BufferAttribute(new Float32Array(BEADS*2),2).setUsage(T.DynamicDrawUsage);
  const viewport={value:700},area=new T.Vector4();
  geometry.setAttribute("position",position);geometry.setAttribute("life",life);
  const material=new T.ShaderMaterial({
    uniforms:{viewport},transparent:true,depthWrite:false,
    vertexShader:`uniform float viewport;attribute vec2 life;varying vec2 bead;
      void main(){
        bead=life;vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(viewport*life.y/max(1.,-eye.z),1.3,15.);
      }`,
    fragmentShader:`
      varying vec2 bead;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;p.x*=1.17;
        float r=length(p);
        float skin=1.-smoothstep(.58,.94,r);
        float flash=1.-smoothstep(.095,.31,length(p+vec2(.24,.28)));
        float rim=smoothstep(.49,.77,r);
        vec3 water=mix(vec3(.14,.54,.58),vec3(.88,1.25,1.22),clamp(flash+rim*.48,0.,1.));
        gl_FragColor=vec4(water,bead.x*skin*(.47+flash*.46+rim*.23));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Points(geometry,material);mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=8;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  mesh.onBeforeRender=renderer=>{viewport.value=renderer.getCurrentViewport(area).w;};
  return {mesh,geometry,position,life};
}

export function springWater(root){
  const crown=runningWater(root,0),fans=[runningWater(root,1),runningWater(root,1)],drops=droplets(root);
  const random=seeded(379319),seeds=Array.from({length:BEADS},()=>[random(),random(),random()]);
  let stage="",count=0,kicks=0,shadowGap=0;

  function clear(){
    crown.mesh.visible=drops.mesh.visible=false;
    for(const fan of fans)fan.mesh.visible=false;
    stage="";count=kicks=shadowGap=0;
  }

  function draw({age},plant,hit,sites,source,target,ground,light,hoofGap){
    const planted=age-plant,after=age-hit;
    stage=planted<0?"gather":after<0?"surge":after<.48?"contact":"";
    shadowGap=hoofGap;
    if(planted<0)return;
    const [sx,sy,sz]=source,[tx,ty,tz]=target;
    const range=Math.hypot(tx-sx,tz-sz)||1,dx=(tx-sx)/range,dz=(tz-sz)/range;
    const travel=smooth(plant,hit,age);
    const face=smooth(.008,.047,planted)*(1-smooth(.060,.24,after));
    const rise=smooth(.02,.145,planted);
    if(face>.018){
      const spread=.31+travel*.92+smooth(0,.16,after)*.24,nx=dz,nz=-dx;
      for(let i=0;i<ACROSS;i++)for(let j=0;j<HEIGHT;j++){
        const u=i/(ACROSS-1),v=j/(HEIGHT-1),arc=Math.sin(u*PI);
        const cross=2*u-1,bend=arc**.76;
        const reach=blend(0,range,travel)+arc*.21-.20+(v-.55)*.37
          -v*v*.64+v**4*.73+(1-bend)*.26+after*(after>0?.43:0);
        const flank=cross*spread*(.84+v*.26);
        const x=sx+dx*reach+nx*flank,z=sz+dz*reach+nz*flank;
        const floor=ground?ground(x,z):blend(sy,ty,travel);
        const layer=Math.sin(v*PI*.60)*bend*(.34+rise*.83)*(1-smooth(.03,.24,after)*.63);
        const edge=.072*Math.sin(cross*19-age*32)*v*v*bend;
        crown.position.setXYZ(i*HEIGHT+j,x,floor+.054+layer+edge,z);
      }
      crown.position.needsUpdate=true;crown.mesh.visible=true;
      crown.uniforms.age.value=age;crown.uniforms.strength.value=face;
    }
    const kick=smooth(0,.037,planted)*(1-smooth(.081,.28,planted)),fanSites=sites.length?sites:[source];
    if(kick>.020)for(const [i,[px,py,pz]] of fanSites.entries()){
      const fan=fans[i],span=.12+planted*.78;
      for(let j=0;j<ACROSS;j++)for(let k=0;k<HEIGHT;k++){
        const u=j/(ACROSS-1),v=k/(HEIGHT-1),a=u*TAU+age*1.74;
        const arc=span+v*(.043+planted*.84)+Math.sin(a*7.)*.039*v;
        const x=px+Math.cos(a)*arc,z=pz+Math.sin(a)*arc;
        const floor=ground?ground(x,z):py;
        fan.position.setXYZ(j*HEIGHT+k,x,floor+.05+Math.sin(v*PI*.76)*(.23+.12*Math.sin(a*3.4))*kick,z);
      }
      fan.position.needsUpdate=true;fan.mesh.visible=true;kicks++;
      fan.uniforms.age.value=age;fan.uniforms.strength.value=kick;
    }
    const budget=light?38:BEADS;
    for(let i=0;i<budget;i++){
      const [a,b,c]=seeds[i],cast=i%3===0?planted:after;
      const elapsed=cast-a*.058,life=.29+c*.34,t=elapsed/life;
      if(t<0||t>1)continue;
      const [x0,,z0]=i%3===0?fanSites[i%fanSites.length]:target;
      const angle=i*2.39996,rad=t*(.39+c*1.39),ahead=i%3===0?.25:.85;
      const x=x0+Math.cos(angle)*rad+dx*t*ahead,z=z0+Math.sin(angle)*rad+dz*t*ahead;
      const floor=ground?ground(x,z):i%3===0?sy:ty;
      const y=floor+.049+t*(1.26+b*2.21)-t*t*(1.02+c*.96);
      drops.position.setXYZ(count,x,Math.max(y,floor+.056),z);
      drops.life.setXY(count,(1-t)**1.56*(.57+b*.43),.037+.083*c);
      count++;
    }
    drops.mesh.visible=count>0;
    if(count){drops.geometry.setDrawRange(0,count);drops.position.needsUpdate=drops.life.needsUpdate=true;}
  }
  return {clear,draw,get report(){return {stage,wave:crown.mesh.visible,hoofWakes:kicks,droplets:count,hoofGap:shadowGap};}};
}
