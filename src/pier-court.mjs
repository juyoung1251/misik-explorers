import * as T from "three";
import { PI, TAU, batches, blend, joint, mat, seeded, smooth } from "./visual.mjs";
import { pierCoast } from "./pier-coast.mjs";

export const dock={left:-7.95,right:4.98,near:-10.31,far:-16.32,top:.31};
const wood=["#705240","#8f6a50","#816048","#997253","#664c3b"];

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

export function pierPlanks(root,layout=dock){
  const geometry=new T.BufferGeometry(),positions=[],uv=[],seeds=[],colors=[],indices=[];
  const random=seeded(57291),tone=new T.Color(),edge=new T.Color(),old=new T.Color("#68665b");
  const {left,right,near,far,top}=layout;
  const rows=layout===dock?16:Math.ceil((near-far)/.37),depth=(near-far)/rows;
  for(let row=0;row<rows;row++){
    const seam=layout===dock?left+4.19+row%3*1.08:left+(right-left)*(.40+(row%3)*.096);
    const z=far+(row+.5)*depth;
    for(const [lo,hi] of [[left,seam],[seam,right]]){
      tone.set(wood[(row+(lo===left?0:2))%wood.length]).lerp(old,random()*.23);
      const k=positions.length/3;
      const start=lo+.015,end=hi-.014,span=depth*.5-.009,corner=.021+random()*.021;
      const corners=[[start+corner,-span],[start,-span+corner],[start,span-corner],[start+corner,span],
        [end-corner,span],[end,span-corner],[end,-span+corner],[end-corner,-span]];
      const grain=5*random();
      for(let ring=0;ring<3;ring++)for(const [x,q] of corners){
        const bevel=ring===2?.016:0,side=Math.sign(q);
        const y=ring===0?top-.154:ring===1?top-.023:top;
        const px=x+Math.sign((lo+hi)*.5-x)*bevel,pz=z+q-side*bevel;
        positions.push(px,y,pz);uv.push((px-lo)/(hi-lo),(q+span)/(span*2));seeds.push(grain);
        edge.copy(tone).multiplyScalar(ring===0?.50:ring===1?.72:1.08);
        colors.push(edge.r,edge.g,edge.b);
      }
      for(let i=0;i<8;i++){
        const next=(i+1)%8;
        if(i>0&&i<7)indices.push(k+16,k+16+i,k+16+i+1);
        for(let ring=0;ring<2;ring++){
          const a=k+ring*8+i,b=k+ring*8+next;
          indices.push(a,b,b+8,a,b+8,a+8);
        }
      }
    }
  }
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("plankSeed",new T.Float32BufferAttribute(seeds,1));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const wakeFrom={value:new T.Vector4(0,0,1,0)},wakeExtent={value:new T.Vector3(0,0,0)};
  const lacquer=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.83,clearcoat:.36,clearcoatRoughness:.45});
  lacquer.customProgramCacheKey=()=>"pier-damp-plank-grain";
  lacquer.onBeforeCompile=shader=>{
    shader.uniforms.wakeFrom=wakeFrom;shader.uniforms.wakeExtent=wakeExtent;
    shader.vertexShader="varying vec2 plankUV,plankWorld;attribute float plankSeed;varying float grainSeed;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nplankUV=uv;plankWorld=(modelMatrix*vec4(position,1.)).xz;grainSeed=plankSeed;");
    shader.fragmentShader="varying vec2 plankUV,plankWorld;varying float grainSeed;uniform vec4 wakeFrom;uniform vec3 wakeExtent;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 u=plankUV, q=plankWorld-wakeFrom.xy,axis=wakeFrom.zw;
        float run=dot(q,axis),side=dot(q,vec2(-axis.y,axis.x)),width=max(.12,wakeExtent.y);
        vec2 knot=u-vec2(.21+.58*fract(grainSeed*.79),.33+.34*fract(grainSeed*.52));
        vec2 oval=knot*vec2(7.4,1.75);
        float knotRadius=length(oval);
        float bend=exp(-dot(oval,oval)*4.9);
        float line=u.y+.031*bend*sin(knot.y*31.)+.012*sin(u.x*11.+u.y*4.+grainSeed);
        float warp=sin(u.x*13.1+sin(u.y*17.)*1.1+grainSeed)*.21+cos(u.x*4.2+u.y*12.)*.39;
        float fibers=sin(line*161.+warp+u.x*1.3);
        float streak=cos(line*55.+warp*2.+sin(u.x*3.6));
        float pores=sin(u.x*382.+u.y*42.)*cos(u.y*465.+warp);
        float resolved=1.-smoothstep(.26,1.45,length(fwidth(u))*145.);
        float dry=sin(u.x*2.72+sin(u.y*19.)*.19)*cos(u.y*21.7+u.x*1.90);
        float heart=cos(knotRadius*35.+warp*1.6)*bend*.16-.29*exp(-knotRadius*15.);
        float chipped=(1.-smoothstep(.012,.095,min(u.y,1.-u.y)))*(.045+.08*sin(u.x*231.+grainSeed));
        float rag=.11*sin(run*16.4+side*19.+warp)+.072*cos(run*43.-side*29.);
        float brushed=(1.-smoothstep(width*.54,width+rag,abs(side)))*smoothstep(-.26,.16,run)
          *(1.-smoothstep(wakeExtent.x-.22,wakeExtent.x+.27,run+rag))*wakeExtent.z;
        float wet=clamp(brushed*(.87+streak*.13),0.,1.);
        float foam=pow(.5+.5*sin(side*39.+run*26.+warp),12.)*pow(.5+.5*cos(run*68.-side*44.),5.);
        float wash=smoothstep(.23,.77,wakeExtent.z)*wet*smoothstep(.32,.96,abs(side)/width);
        diffuseColor.rgb*=1.+dry*.132+heart+chipped+resolved*(fibers*.09+streak*.15+pores*.05);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.49,.65,.69),wet*.84);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.82,.78),clamp(foam*wash*.53,0.,1.));
      `).replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+streak*.08-wet*.53,.16,1.);
      `);
  };
  const mesh=new T.Mesh(geometry,lacquer);
  mesh.receiveShadow=true;mesh.userData={geometry:true,material:true,groundContact:true};root.add(mesh);
  let current;
  return {
    wash(track,time,still){
      if(still)current=null;
      if(track)current=track;
      if(!current){wakeExtent.value.z=0;return;}
      const elapsed=time-current.started,water=elapsed>=0?smooth(.302,.57,elapsed)*(1-smooth(1.12,3.4,elapsed)):0;
      if(water===0&&elapsed>3.4)current=null;
      if(water>0){
        wakeFrom.value.set(current.origin[0],current.origin[2],current.dx,current.dz);
        wakeExtent.value.set(current.reach,current.width,water);
      }else wakeExtent.value.z=0;
    },
    get report(){return {damp:wakeExtent.value.z>.036,reach:wakeExtent.value.z>.036?wakeExtent.value.x:0};}
  };
}

function deckRope(root,xyz,radius,tone){
  const line=new T.CatmullRomCurve3(xyz.map(point=>new T.Vector3(...point)));
  const geometry=new T.TubeGeometry(line,Math.max(16,xyz.length*3),radius,7);
  const rope=new T.Mesh(geometry,mat(tone,"fabric"));
  rope.receiveShadow=true;rope.userData.geometry=true;root.add(rope);
}

function harborWater(root) {
  const time={value:0},level={value:.005},wake={value:new T.Vector4()};
  const geom=new T.PlaneGeometry(145,105,128,94);
  geom.rotateX(-PI/2);geom.translate(13,0,-30);
  const material=new T.ShaderMaterial({uniforms:{time,level,wake},polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:`uniform float time,level;uniform vec4 wake;varying vec3 atSea;
      void main(){vec3 p=position;
        p.y=level+.019*sin(p.x*1.37+p.z*3.7-time*2.26)+.023*sin(p.x*2.6-p.z*.48-time*1.78);
        if(wake.w>0.){
          float swell=length((p.xz-wake.xy)*vec2(.65,1.))-.12-wake.z*2.6;
          p.y+=.16*exp(-swell*swell*5.4)*wake.w;
        }
        atSea=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(atSea,1.);}`,
    fragmentShader:`uniform float time,level;uniform vec4 wake;varying vec3 atSea;
      float riprap(vec2 p,vec4 island,float swell){
        vec2 q=(p-island.xy)/island.zw;
        float radius2=dot(q,q);
        // Beyond this band the largest wave offsets still leave the foam at zero.
        if(radius2<.55||radius2>1.57)return 0.;
        float angle=atan(q.y,q.x);
        float rim=sqrt(radius2)+.027*sin(angle*9.)+.021*swell;
        float bore=.051*sin(rim*112.+time*2.37+swell*1.12);
        return (1.-smoothstep(.024,.113,abs(rim-1.0+bore)))*(.43+.57*smoothstep(.24,.96,swell*.5+.5));
      }
      void main(){vec2 p=atSea.xz;
        float east=p.x-(8.1+.72*sin(p.y*.42)+.36*sin(p.y*.89));
        float inlet=-p.y-(18.1+.69*sin(p.x*.41)+.47*cos(p.x*.77));
        float bank=max(east,inlet),a=sin(p.x*1.37+p.y*3.7-time*2.26),b=sin(p.x*2.6-p.y*.48-time*1.78);
        if(bank<-.33+.15*a)discard;
        float turbulence=sin(p.x*1.13-p.y*.78+time*.61)+.50*cos(p.y*1.62+time*1.13);
        float small=sin(p.x*5.3+p.y*7.2+turbulence*2.46-time*2.79);
        float ripple=cos(p.x*9.2-p.y*4.1+1.93*small+time*3.0);
        float calm=1.-smoothstep(17.,67.,distance(cameraPosition,atSea));
        vec3 n=normalize(vec3(.037*b+.024*a+.036*small*calm,1.,.049*a-.037*b+.022*ripple*calm));
        vec3 view=normalize(cameraPosition-atSea);
        float fresnel=pow(1.-clamp(dot(n,view),0.,1.),3.4);
        float shallow=1.-smoothstep(.10,5.8,bank);
        float caustic=pow(max(0.,a*.54+b*.27+small*.19),3.)*.26*shallow;
        float reflection=pow(max(0.,dot(reflect(-view,n),normalize(vec3(-.45,.52,-.72)))),22.);
        float lace=0.;
        if(bank<2.25){
          float slip=bank+level*.76+.098*turbulence;
          float froth=sin(slip*7.8+time*2.84+a*.62)+.44*sin(p.x*21.3+p.y*13.8+turbulence*2.6);
          lace=pow(clamp(froth,0.,1.),4.2)*(1.-smoothstep(.21,2.25,bank));
        }
        float outer=max(riprap(p,vec4(-15.25,-40.,10.4,6.1),turbulence+a*.31),
          max(riprap(p,vec4(7.94,-50.8,13.4,6.4),turbulence),riprap(p,vec4(27.4,-35.3,10.9,6.1),turbulence)));
        float archFoot=max(riprap(p,vec4(.87,-35.6,1.8,1.36),a),riprap(p,vec4(11.14,-34.1,1.53,1.26),b));
        float bayWake=0.;
        if(wake.w>0.){
          float edge=length((p-wake.xy)*vec2(.65,1.))-.12-wake.z*2.6;
          bayWake=(1.-smoothstep(.032,.30,abs(edge+.038*small)))*wake.w*(.72+.28*small);
        }
        float glimmer=pow(max(0.,ripple*.62+small*.38),9.)*calm;
        float horizon=smoothstep(9.,63.,distance(cameraPosition,atSea));
        vec3 water=mix(vec3(.014,.092,.183),vec3(.052,.328,.306),shallow*.84+caustic);
        water=mix(water,vec3(.24,.46,.61),fresnel*.69+horizon*.19);
        water+=vec3(.49,.65,.63)*(reflection*.57+lace*(.37+.22*small)+glimmer*.108+outer*.31+archFoot*.26+bayWake*.41);
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(geom,material);mesh.userData={geometry:true,material:true};root.add(mesh);
  let lastTrack;
  return {time,level,get wake(){return wake.value.w;},wash(track,clock,still){
    if(still)lastTrack=null;
    if(track)lastTrack=track;
    if(!lastTrack){wake.value.w=0;return;}
    const elapsed=clock-lastTrack.started;
    const strength=smooth(.304,.59,elapsed)*(1-smooth(.91,2.14,elapsed));
    wake.value.set(lastTrack.origin[0]+lastTrack.dx*.74,-18.71,Math.max(0,elapsed-.305),strength);
    if(elapsed>=2.14)lastTrack=null;
  }};
}

export function fishingSkiff(root,x,z,heading,clock,index) {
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
  const material=new T.MeshStandardMaterial({color:index===1?"#bcac88":"#dfceb3",side:T.DoubleSide,roughness:.91});
  material.customProgramCacheKey=()=>"pier-sail-linen";
  material.onBeforeCompile=shader=>{
    shader.uniforms.skiffWind=clock;
    shader.vertexShader="varying vec2 sailUV;uniform float skiffWind;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      sailUV=uv;
      transformed.x+=uv.x*(.063+.062*uv.y)*sin(skiffWind*3.1+position.z*5.5+position.y*.871);
    `);
    shader.fragmentShader="varying vec2 sailUV;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float stitch=1.-smoothstep(.014,.031,abs(fract(sailUV.y*3.05)-.50));
      float weave=sin(sailUV.x*147.+sailUV.y*43.)*sin(sailUV.y*187.);
      float softness=1.-smoothstep(.31,1.46,length(fwidth(sailUV))*167.);
      diffuseColor.rgb*=.95-stitch*.12+weave*.062*softness+.072*sin(sailUV.x*9.+sailUV.y*5.);
    `);
  };
  const cloth=new T.BufferGeometry(),positions=[],uv=[],indices=[],steps=14;
  for(let i=0;i<=steps;i++)for(let j=0;j<=steps;j++){
    const v=i/steps,u=j/steps;
    const edge=.048+v**.93*1.52,bow=.17*Math.sin(u*PI)*v+.052*u;
    positions.push(.041+bow,2.53-v*1.68+u*v*.39,-.174+.088*v+edge*u);
    uv.push(u,v);
    if(i<steps&&j<steps){const k=i*(steps+1)+j;indices.push(k,k+steps+1,k+1,k+1,k+steps+1,k+steps+2);}
  }
  cloth.setAttribute("position",new T.Float32BufferAttribute(positions,3));cloth.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  cloth.setIndex(indices);cloth.computeVertexNormals();
  const flag=new T.Mesh(cloth,material);flag.castShadow=true;flag.receiveShadow=true;flag.userData={geometry:true,material:true};boat.add(flag);
  deckRope(boat,[[.005,2.62,-.177],[-.031,1.47,-.973],[-.20,.53,-1.68]],.019,"#7b725f");
  deckRope(boat,[[.067,2.62,-.216],[.041,1.39,.618],[.014,.65,1.77]],.017,"#847963");
  flush();return boat;
}

function seaCliffs(root) {
  const geometry=new T.BufferGeometry(),points=[],colors=[],texture=[],index=[];
  const coast=new T.Color("#4b6267"),ridgeTone=new T.Color("#7a8375"),gray=new T.Color("#899594"),color=new T.Color();
  const arches=52,tiers=13;
  for(let j=0;j<=tiers;j++)for(let i=0;i<=arches;i++) {
    const h=j/tiers,a=i/arches*TAU;
    const notch=.125*Math.sin(a*3+.63)+.112*Math.sin(a*5-1.10)+.077*Math.cos(a*11+h*6.7);
    const crown=smooth(.76,1,h);
    const taper=(1-h*.44)*(1-crown*.97)+.06*Math.sin(h*PI);
    const tideCut=.06*(1-smooth(.09,.28,h))*Math.sin(a*9-h*32.9);
    const r=(.017+taper)*(1+notch+tideCut)*(.94+.079*Math.cos(h*43.9+.67*Math.sin(a*6.)));
    const x=Math.sin(a)*r+h*.16,z=Math.cos(a)*r+h*.25;
    const y=h*(1+.079*Math.cos(a*3)-.098*Math.sin(a*5))+
      Math.sin(h*25.3+a*3)*.011+.033*(1-h)*Math.cos(a*4);
    const bedding=1.-Math.abs(Math.sin(h*42.1+a*.63+.44*Math.sin(a*7.2)));
    color.copy(coast).lerp(gray,.24+bedding*.22+.12*Math.sin(a*9.3));
    color.lerp(ridgeTone,smooth(.51,.92,h)*(.45+.26*Math.cos(a*4+h*6.1)));
    color.multiplyScalar(.86+.19*smooth(.02,.31,h)+bedding*.09);
    points.push(x,y,z);colors.push(color.r,color.g,color.b);texture.push(i/arches*2.8,h*2.6);
    const k=j*(arches+1)+i;
    if(i<arches&&j<tiers)index.push(k,k+1,k+arches+1,k+1,k+arches+2,k+arches+1);
  }
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(texture,2));geometry.setIndex(index);geometry.computeVertexNormals();
  const material=mat("#cad5cf","stone").clone();material.vertexColors=true;material.bumpMap=material.map;material.bumpScale=.105;
  const shorelines=[[-19.1,-38.3,8.5,4.6,5.4],[-14.8,-41.8,6.4,6.2,4.0],[-10.7,-39.6,5.5,3.2,3.4],
    [3.2,-49.6,8.1,5.0,5.2],[8.1,-51.2,8.6,6.6,6.5],[14.7,-49.9,6.3,4.1,6.4],
    [22.1,-33.2,6.2,3.3,4.5],[27.2,-34.5,8.9,5.6,5.5],[33.5,-36.1,7.6,4.2,4.6]];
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
  const coast=pierCoast(root,height);
  const deck=pierPlanks(root);
  const center=(dock.left+dock.right)*.5,dockWidth=dock.right-dock.left,depth=dock.near-dock.far;
  for(let row=0;row<16;row++) {
    const z=dock.far+(row+.5)*depth/16;
    const seam=dock.left+(4.2+row%3*1.08);
    for(const [low,high] of [[dock.left,seam],[seam,dock.right]]) {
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
    deckRope(root,[[x,dock.top+.64,railZ],[x+.40,dock.top+.519,railZ-.02],
      [x+.78,dock.top+.481,railZ-.04],[x+1.18,dock.top+.513,railZ-.02],[x+1.58,dock.top+.64,railZ]],.023,"#a29170");
  }
  for(const [x,z,spin] of [[-6.81,-14.65,1.1],[3.82,-14.61,-.78]]){
    const rope=Array.from({length:43},(_,i)=>{
      const t=i/42,angle=spin+t*TAU*3.12,r=.078+t*.223;
      return [x+Math.cos(angle)*r,dock.top+.034+.024*(1-t),z+Math.sin(angle)*r*.81];
    });
    deckRope(root,rope,.026,"#b2a17f");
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
  const boats=[[3.05,-23.0,-.78],[13.1,-22.1,.71],[-6.91,-23.3,-.12]]
    .map(([x,z,a],i)=>fishingSkiff(root,x,z,a,sea.time,i));
  return {time:sea.time,wash(track,time,still){
    deck.wash(track,time,still);
    sea.wash(track,time,still);
  },get deck(){return deck.report;},get coast(){return {...coast.report,wake:sea.wake};},update(quality,scale,frame){
    if(!frame)return;
    coast.update(frame.still?0:sea.time.value);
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
