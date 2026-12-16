import * as T from "three";
import { blend, clamp, PI, seeded, smooth } from "./visual.mjs";

const RELEASE=.254,SECTIONS=35,SCALE_COUNT=88;

function stream(root,index) {
  const coords=new T.Float32BufferAttribute(new Float32Array(SECTIONS*6),3);
  const uv=[],faces=[];
  for(let i=0;i<SECTIONS;i++){
    uv.push(i/(SECTIONS-1),0,i/(SECTIONS-1),1);
    const n=i*2;
    if(i<SECTIONS-1)faces.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",coords.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(faces);
  const uniforms={tick:{value:0},strength:{value:0},strand:{value:index}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 sheet;void main(){sheet=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float tick,strength,strand;varying vec2 sheet;
      void main(){
        float u=sheet.x,v=sheet.y,body=sin(u*3.14159265);
        float curl=sin(u*11.6-tick*27.+strand*.94)*.104;
        float ridge=exp(-pow((v-.49-curl)*12.,2.));
        float tracing=exp(-pow((v-.75+curl*.51)*32.,2.))*.71;
        float bands=pow(max(0.,sin(u*28.-tick*31.+v*6.)),9.);
        float envelope=(ridge*.45+tracing*.49+bands*.11+sin(v*3.14159)*.12)*pow(body,.75);
        vec3 light=mix(vec3(.65,.18,.32),vec3(1.,.73,.40),clamp(ridge*.84+tracing*.34,0.,1.));
        gl_FragColor=vec4(light,envelope*strength);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=6;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  return {mesh,coords,uniforms};
}

function scales(root) {
  const geometry=new T.BufferGeometry();
  const position=new T.Float32BufferAttribute(new Float32Array(SCALE_COUNT*3),3).setUsage(T.DynamicDrawUsage);
  const weight=new T.Float32BufferAttribute(new Float32Array(SCALE_COUNT*2),2).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position",position);
  geometry.setAttribute("weight",weight);
  const viewport={value:700},area=new T.Vector4();
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{viewport},
    vertexShader:`
      attribute vec2 weight;uniform float viewport;varying vec2 fleck;
      void main(){
        fleck=weight;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(viewport*weight.y/max(1.,-eye.z),1.4,13.);
      }`,
    fragmentShader:`
      varying vec2 fleck;
      void main(){
        vec2 p=(gl_PointCoord-.5)*2.;
        float theta=fleck.y*109.;
        p=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*p;
        float scale=abs(p.x)*1.42+abs(p.y)*.83;
        float glow=exp(-dot(p,p)*3.4)*.24;
        float body=(1.-smoothstep(.42,.91,scale))*.78;
        vec3 light=mix(vec3(.98,.42,.27),vec3(1.,.85,.52),body);
        gl_FragColor=vec4(light,(body+glow)*fleck.x);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Points(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=7;
  mesh.userData={geometry:true,material:true};
  mesh.onBeforeRender=renderer=>{viewport.value=renderer.getCurrentViewport(area).w;};
  root.add(mesh);
  return {mesh,geometry,position,weight};
}

export function lanternGust(root) {
  const ribbons=Array.from({length:5},(_,index)=>stream(root,index)),dust=scales(root);
  const random=seeded(4201),seeds=Array.from({length:SCALE_COUNT},()=>[random(),random(),random()]);
  let stage="",strands=0,count=0,track=null;
  function clear(){
    for(const {mesh} of ribbons)mesh.visible=false;
    dust.mesh.visible=false;stage="";strands=count=0;track=null;
  }
  function draw(age,contact,sockets,source,target,floor,light){
    const after=age-contact,flight=smooth(RELEASE,contact,age);
    if(age>.045&&age<RELEASE)stage="gather";
    else if(age>=RELEASE&&age<contact)stage="flight";
    else if(after>=0&&after<.52)stage="impact";
    const [sx,sy,sz]=source,[tx,ty,tz]=target;
    const distance=Math.hypot(tx-sx,tz-sz)||1,sideX=(tz-sz)/distance,sideZ=(sx-tx)/distance;
    const [first,second]=sockets?.length===2?sockets:[source,source],origins=[first,second];
    const wind=smooth(.30,contact,age)*(1-smooth(contact+.06,contact+.57,age));
    if(wind>.005)track={x:blend(sx,tx,flight),z:blend(sz,tz,flight),dx:-sideZ,dz:sideX,power:wind};
    const tail=smooth(RELEASE+.125,contact+.135,age),fade=(1-smooth(contact+.037,contact+.257,age));
    for(const [index,{mesh,coords,uniforms}] of ribbons.entries()){
      if(index>=(light?2:5)||flight-tail<.013||fade<.02)continue;
      const origin=origins[index%2],side=index%2?1:-1,echo=index<2?1:index===4?.29:.48;
      for(let j=0;j<SECTIONS;j++){
        const t=j/(SECTIONS-1),u=blend(tail,flight,t),arc=Math.sin(u*PI);
        const yaw=arc*(side*(.83+index*.09)+Math.sin(u*8.3-age*16+index*.7)*.39);
        const y=blend(origin[1],ty,u)+arc*(.86+(index-2)*.14);
        const x=blend(origin[0],tx,u)+sideX*yaw,z=blend(origin[2],tz,u)+sideZ*yaw;
        const width=Math.sin(t*PI)**.62*(.145+.26*arc)*echo,twist=.75+u*8.2-age*8.5+index*.58;
        const ox=Math.cos(twist)*width,oy=Math.sin(twist)*width;
        coords.setXYZ(j*2,x-sideX*ox,y-oy,z-sideZ*ox);
        coords.setXYZ(j*2+1,x+sideX*ox,y+oy,z+sideZ*ox);
      }
      coords.needsUpdate=true;mesh.visible=true;strands++;
      uniforms.strength.value=fade*(index<2?1.28:.91);uniforms.tick.value=age;
    }
    const length=light?34:SCALE_COUNT;
    for(let i=0;i<length;i++){
      const [a,b,c]=seeds[i],origin=origins[i%2],side=i%2?1:-1,angle=i*2.399;
      let x,y,z,alpha;
      if(age<RELEASE){
        const curl=smooth(.04+a*.10,RELEASE,age),r=.16+b*.29+(1-curl)*.21;
        x=origin[0]+Math.cos(angle+age*4.9)*r;y=origin[1]+Math.sin(angle+age*4.9)*r*.73;
        z=origin[2]+Math.sin(angle+age*6.4)*r;
        alpha=curl*(1-smooth(.205,.300,age))*(b*.66+.29);
      } else if(age<contact||i%4===0){
        const u=smooth(RELEASE+a*.17,contact+a*.16,age),arc=Math.sin(u*PI);
        const yaw=arc*(side*(1.+b*.59)+Math.sin(angle+u*8.)*.46);
        x=blend(origin[0],tx,u)+sideX*yaw;y=blend(origin[1],ty,u)+arc*(.64+c*.76);z=blend(origin[2],tz,u)+sideZ*yaw;
        alpha=smooth(RELEASE+a*.12,RELEASE+.05+a*.14,age)*(1-smooth(contact,contact+.19,age))*(.46+c*.54);
      } else {
        const t=clamp((after-a*.059)/(.36+c*.33),0,1),r=t*(.56+b*1.79),fall=t*t*(.47+b*.46);
        x=tx+Math.cos(angle+t*.9)*r;z=tz+Math.sin(angle+t*.9)*r;
        y=Math.max(floor+.052,ty+t*(.41+b*.72)-fall);
        alpha=smooth(0,.047,after-a*.043)*(1-t)**2*(.62+c*.38);
      }
      if(alpha<.025)continue;
      dust.position.setXYZ(count,x,y,z);dust.weight.setXY(count,alpha,.039+c*.055);count++;
    }
    dust.mesh.visible=count>0;
    if(count){dust.geometry.setDrawRange(0,count);dust.position.needsUpdate=dust.weight.needsUpdate=true;}
  }
  clear();
  return {clear,draw,get track(){return track;},get report(){return {stage,strands,scales:count};}};
}
