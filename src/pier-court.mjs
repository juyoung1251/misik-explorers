import * as T from "three";
import { PI, TAU, batches, blend, joint, mat, seeded, smooth } from "./visual.mjs";

export const dock={left:-7.95,right:4.98,near:-10.31,far:-16.32,top:.31};
const wood=["#82715e","#957d63","#8b7966","#9f876c","#716653"];

function shore(x,z) {
  const east=x-(8.1+.72*Math.sin(z*.42)+.36*Math.sin(z*.89));
  const inlet=-z-(18.1+.69*Math.sin(x*.41)+.47*Math.cos(x*.77));
  return Math.max(east,inlet);
}

export function pierBed(x,z,ground) {
  const deep=smooth(.10,4.25,shore(x,z));
  const sandbar=(1-smooth(.62,2.13,Math.abs(z+12.22)))*smooth(8.0,10.4,x);
  const shelf=ground-deep*(.89-.69*sandbar);
  return blend(shelf,-1.98+.43*Math.sin(x*.14-z*.13),smooth(18.8,28.3,-z));
}

export function dockHeight(x,z,ground) {
  const west=smooth(dock.left-.37,dock.left,x);
  const east=1-smooth(dock.right,dock.right+.37,x);
  const far=smooth(dock.far-.39,dock.far,z);
  const near=1-smooth(dock.near,dock.near+.42,z);
  return ground+(dock.top-ground)*west*east*far*near;
}

function harborWater(root) {
  const time={value:0},level={value:.005};
  const geom=new T.PlaneGeometry(145,105,128,94);
  geom.rotateX(-PI/2);geom.translate(13,0,-30);
  const material=new T.ShaderMaterial({uniforms:{time,level},polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:`uniform float time,level;varying vec3 atSea;
      void main(){vec3 p=position;
        p.y=level+.019*sin(p.x*1.37+p.z*3.7-time*2.26)+.023*sin(p.x*2.6-p.z*.48-time*1.78);
        atSea=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(atSea,1.);}`,
    fragmentShader:`uniform float time,level;varying vec3 atSea;
      void main(){vec2 p=atSea.xz;
        float east=p.x-(8.1+.72*sin(p.y*.42)+.36*sin(p.y*.89));
        float inlet=-p.y-(18.1+.69*sin(p.x*.41)+.47*cos(p.x*.77));
        float bank=max(east,inlet),a=sin(p.x*1.37+p.y*3.7-time*2.26),b=sin(p.x*2.6-p.y*.48-time*1.78);
        if(bank<-.33+.15*a)discard;
        float turbulence=sin(p.x*1.13-p.y*.78+time*.61)+.50*cos(p.y*1.62+time*1.13);
        float small=sin(p.x*5.3+p.y*7.2+turbulence*2.46-time*2.79);
        float ripple=cos(p.x*9.2-p.y*4.1+1.93*small+time*3.0);
        vec3 n=normalize(vec3(.065*b+.036*a+.037*small,1.,.08*a-.048*b+.021*ripple));
        vec3 view=normalize(cameraPosition-atSea);
        float fresnel=pow(1.-clamp(dot(n,view),0.,1.),3.4);
        float shallow=1.-smoothstep(.10,5.8,bank);
        float caustic=pow(max(0.,a*.54+b*.27+small*.19),3.)*.26*shallow;
        float reflection=pow(max(0.,dot(reflect(-view,n),normalize(vec3(-.45,.52,-.72)))),22.);
        float lace=pow(max(0.,sin(bank*6.7+time*2.8+a*.50+b*.33)),4.3)*(1.-smoothstep(.12,1.93,bank));
        float horizon=smoothstep(9.,63.,distance(cameraPosition,atSea));
        vec3 water=mix(vec3(.023,.13,.22),vec3(.081,.33,.35),shallow*.82+caustic);
        water=mix(water,vec3(.26,.49,.65),fresnel*.66+horizon*.18);
        water+=vec3(.48,.59,.57)*(reflection*.61+lace*(.28+.24*small));
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(geom,material);mesh.userData={geometry:true,material:true};root.add(mesh);
  return {time,level};
}

function fishingSkiff(root,x,z,heading) {
  const boat=joint(root,x,.12,z);boat.rotation.y=heading;
  const {add,flush}=batches(boat);
  const slats=13;
  for(let i=0;i<slats;i++) {
    const t=i/(slats-1),width=.26+Math.sin(t*PI)**.58*1.25;
    const y=.04+(.46*Math.abs(2*t-1)**3.3);
    const z=(t-.5)*4.18;
    add("box",0,y,z,width,.16,.36,wood[i%wood.length],{finish:"wood"});
    for(const side of [-1,1]) {
      add("box",side*width*.51,y+.24,z,.11,.47,.39,i%4?"#685a50":"#7f6c57",{turn:(t-.5)*side*.67,tilt:side*.20,finish:"wood"});
      add("box",side*width*.55,y+.45,z,.14,.084,.39,"#d1b38b",{turn:(t-.5)*side*.67,finish:"wood"});
    }
  }
  for(const z of [-.91,.03,.88])add("box",0,.36,z,1.40,.12,.27,"#ae886a",{finish:"wood"});
  add("trunk",0,1.37,-.19,.13,2.63,.12,"#81674f",{finish:"wood"});
  const material=new T.MeshStandardMaterial({color:"#d7cfb5",side:T.DoubleSide,roughness:.94});
  const cloth=new T.BufferGeometry();
  cloth.setAttribute("position",new T.Float32BufferAttribute([
    .03,2.55,-.16,.04,1.56,-.10,.05,.78,.05,.18,1.86,.81,.19,.91,1.49,.38,1.36,1.14
  ],3));
  cloth.setIndex([0,3,1,1,3,5,1,5,2,2,5,4,3,4,5]);cloth.computeVertexNormals();
  const flag=new T.Mesh(cloth,material);flag.castShadow=true;flag.receiveShadow=true;flag.userData={geometry:true,material:true};boat.add(flag);
  flush();return boat;
}

function seaCliffs(root) {
  const geometry=new T.BufferGeometry(),points=[],colors=[],texture=[],index=[];
  const coast=new T.Color("#4b6267"),ridgeTone=new T.Color("#7a8375"),gray=new T.Color("#899594"),color=new T.Color();
  const arches=52,tiers=13;
  for(let j=0;j<=tiers;j++)for(let i=0;i<=arches;i++) {
    const h=j/tiers,a=i/arches*TAU;
    const notch=.17*Math.sin(a*3+.63)+.115*Math.sin(a*5-1.10)+.07*Math.cos(a*11+h*6.7);
    const taper=(1-h)**.59*(1+.23*Math.sin(h*PI));
    const r=(.02+taper)*(1+notch)*(.90+.10*Math.cos(h*33.3+.5*Math.sin(a*6.)));
    const x=Math.sin(a)*r+h*.16,z=Math.cos(a)*r+h*.25;
    const y=h*(1+.17*Math.cos(a*3)-.091*Math.sin(a*5))+
      Math.sin(h*25.3+a*3)*.017+.04*(1-h)*Math.cos(a*4);
    color.copy(coast).lerp(gray,.20+Math.sin(h*41.6+a*7.7)*.125+.13*Math.sin(a*9.3));
    color.lerp(ridgeTone,smooth(.39,.87,h)*(.36+.23*Math.cos(a*4+h*6.1)));
    points.push(x,y,z);colors.push(color.r,color.g,color.b);texture.push(i/arches*2.8,h*2.6);
    const k=j*(arches+1)+i;
    if(i<arches&&j<tiers)index.push(k,k+1,k+arches+1,k+1,k+arches+2,k+arches+1);
  }
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(texture,2));geometry.setIndex(index);geometry.computeVertexNormals();
  const material=mat("#cad5cf","stone").clone();material.vertexColors=true;material.bumpMap=material.map;material.bumpScale=.105;
  const shorelines=[[-19.1,-38.3,8.5,5.6,5.4],[-14.8,-41.8,6.4,7.9,4.0],[-10.7,-39.6,5.5,4.2,3.4],
    [3.2,-49.6,8.1,6.6,5.2],[8.1,-51.2,8.6,9.1,6.5],[14.7,-49.9,6.3,5.6,6.4],
    [22.1,-33.2,6.2,4.0,4.5],[27.2,-34.5,8.9,7.2,5.5],[33.5,-36.1,7.6,5.1,4.6]];
  const mesh=new T.InstancedMesh(geometry,material,shorelines.length),pose=new T.Object3D();
  for(const [i,[x,z,w,h,d]] of shorelines.entries()) {
    pose.position.set(x,-.61,z);pose.scale.set(w,h,d);pose.rotation.y=.67+i*2.39;pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
  }
  mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.userData={geometry:true,material:true};root.add(mesh);
}

export function pierCourt(root,height) {
  const {add,flush}=batches(root),rand=seeded(28446);
  const sea=harborWater(root);
  seaCliffs(root);
  const center=(dock.left+dock.right)*.5,dockWidth=dock.right-dock.left,depth=dock.near-dock.far;
  for(let row=0;row<16;row++) {
    const z=dock.far+(row+.5)*depth/16;
    const seam=dock.left+(4.2+row%3*1.08);
    for(const [low,high] of [[dock.left,seam],[seam,dock.right]]) {
      add("box",(low+high)*.5,dock.top-.079,z,high-low-.028,.158,depth/16-.017,wood[(row+(low===dock.left?0:2))%wood.length],{finish:"wood"});
      for(const x of [low+.13,high-.13])add("disk",x,dock.top+.009,z,.046,.022,.046,"#5b5954",{finish:"metal",shadow:false});
    }
  }
  for(const z of [dock.near+.029,dock.far-.029]) {
    add("box",center,dock.top-.13,z,dockWidth+.24,.253,.181,"#685b50",{finish:"wood"});
  }
  for(const x of [dock.left+.19,dock.right-.18])for(const z of [dock.far+.16,-14.8,-12.49,dock.near-.17]) {
    add("trunk",x,-.12,z,.29,.99,.27,"#625d50",{finish:"wood"});
  }
  const railZ=dock.far+.11;
  for(let i=0;i<9;i++) {
    const x=dock.left+.19+i*1.58;
    add("trunk",x,dock.top+.41,railZ,.21,.86,.19,"#786453",{finish:"wood"});
    add("disk",x,dock.top+.84,railZ,.22,.091,.23,"#c6a17a",{finish:"wood"});
    if(i===8)continue;
    for(let section=0;section<5;section++) {
      const t=(section+.5)/5,bend=.13*Math.sin(t*PI);
      add("rail",x+t*1.58,dock.top+.61-bend,railZ,.036,.327,.036,"#b1a288",{tilt:-PI/2+.22*Math.cos(t*PI),finish:"fabric"});
    }
  }
  for(let i=0;i<23;i++) {
    const x=-9.63+i*.91,z=-18.19+(.45*Math.sin(x*.61))+(rand()-.5)*.55,s=.34+rand()*.69;
    add("rock",x,height(x,z)+s*.30,z,s*1.38,s*.95,s*1.17,i%4?"#697f82":"#879d9b",{finish:"stone",turn:rand()*TAU});
  }
  for(const [x,z,w] of [[-6.74,-14.64,.69],[-6.35,-15.04,.49],[4.38,-15.07,.52],[3.88,-15.47,.69]]) {
    add("box",x,dock.top+w*.37,z,w,w*.72,w*.78,"#94806b",{finish:"wood"});
    for(const side of [-1,1])add("box",x+side*w*.42,dock.top+w*.37,z+.40*w,w*.12,w*.74,.057,"#605d53",{finish:"wood"});
    add("box",x,dock.top+w*.61,z+.41*w,w,.072,.057,"#ae9671",{finish:"wood"});
  }
  for(const [x,z] of [[-6.29,-15.56],[4.38,-15.76],[7.18,-17.98]]) {
    const base=x>5?height(x,z):dock.top;
    add("trunk",x,base+.86,z,.13,1.71,.15,"#715f50",{finish:"wood"});
    add("box",x,base+1.61,z,.31,.34,.35,"#584b43",{finish:"wood"});
    add("box",x,base+1.62,z,.245,.245,.261,"#ffbd73",{finish:"glow",shadow:false});
    add("roof",x,base+1.84,z,.43,.22,.43,"#50585b",{turn:PI/4,finish:"metal"});
  }
  flush();
  const boats=[fishingSkiff(root,3.05,-23.0,-.78),fishingSkiff(root,13.1,-22.1,.71),fishingSkiff(root,-6.91,-23.3,-.12)];
  return {time:sea.time,update(quality,scale,frame){
    if(!frame)return;
    const target=frame.lowTide?-.20:.060;
    sea.level.value=frame.still?target:sea.level.value+(target-sea.level.value)*Math.min(1,frame.dt*1.55);
    boats.forEach((boat,i)=>{
      const time=sea.time.value+i*1.82;
      boat.position.y=sea.level.value+.045+Math.sin(time*1.31)*.078;
      boat.rotation.x=Math.sin(time*.91)*.041;
      boat.rotation.z=Math.sin(time*.84)*.068;
    });
  }};
}
