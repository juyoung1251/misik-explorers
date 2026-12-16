import * as T from "three";
import { clamp, smooth } from "./visual.mjs";

export function sculptExplorerEyes(mesh) {
  const eyes=[new T.Vector4(1,0,0,0),new T.Vector4(1,0,0,0)];
  const source=mesh.material,prepare=source.onBeforeCompile,key=source.customProgramCacheKey();
  const material=source.clone();
  material.customProgramCacheKey=()=>key+"-explorer-almond-eyes";
  material.onBeforeCompile=function(shader,renderer){
    prepare.call(this,shader,renderer);
    shader.uniforms.explorerLeft={value:eyes[0]};
    shader.uniforms.explorerRight={value:eyes[1]};
    shader.vertexShader="varying vec3 explorerFacePoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nexplorerFacePoint=position;");
    shader.fragmentShader=`
      varying vec3 explorerFacePoint;
      uniform vec4 explorerLeft,explorerRight;
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec3 skinPoint=explorerFacePoint;
      float side=skinPoint.x<0.?-1.:1.;
      vec4 explorerEye=side<0.?explorerLeft:explorerRight;
      vec2 eye=vec2((skinPoint.x-side*.094)/.061,(skinPoint.y+.022+side*(skinPoint.x-side*.094)*.092)/.042);
      float front=1.-smoothstep(-.127,-.086,skinPoint.z);
      float painted=front*(1.-smoothstep(.98,1.02,abs(eye.x)));
      float edge=pow(max(0.,1.-eye.x*eye.x),.78);
      float tilt=explorerEye.w;
      float floorLine=-.31*edge+.108*tilt*eye.x;
      float topLine=floorLine+edge*(1.12*explorerEye.x);
      float margin=min(eye.y-floorLine,topLine-eye.y);
      float antialias=max(.025,fwidth(margin));
      float opening=painted*smoothstep(-antialias,antialias,margin);
      float fold=1.-smoothstep(.023,.116,abs(eye.y-topLine-.071));
      float lower=1.-smoothstep(.015,.140,abs(eye.y-floorLine));
      float lashes=painted*edge*(1.-smoothstep(.018,.054+antialias,abs(eye.y-topLine-.024)));
      diffuseColor.rgb*=1.-(fold*.47+lower*.23)*edge*painted;
      vec2 aim=(eye-vec2(explorerEye.y,.045+explorerEye.z))*vec2(1.80,1.38);
      float r=length(aim);
      float fibers=.5+.5*cos(atan(aim.y,aim.x)*31.+r*49.+sin(r*18.)*2.1);
      vec3 brown=mix(vec3(.105,.045,.023),vec3(.44,.212,.074),(.34+.51*fibers)*smoothstep(.25,.61,r));
      brown*=1.-.63*smoothstep(.64,.82,r);
      float pupils=smoothstep(.32,.45,r);
      vec3 iris=mix(vec3(.032,.016,.014),brown,pupils);
      vec3 white=mix(vec3(.82,.70,.55),vec3(.65,.42,.31),smoothstep(.67,.98,abs(eye.x))*.48);
      vec3 pigment=mix(iris,white,smoothstep(.77,.89,r));
      float shade=smoothstep(0.,.24,topLine-eye.y);
      pigment*=.55+.45*shade;
      float shine=(1.-smoothstep(.067,.158,length(aim+vec2(.245,-.285))))+
        (1.-smoothstep(.016,.086,length(aim-vec2(.266,-.163))))*.54;
      pigment=mix(pigment,vec3(1.,.92,.77),min(1.,shine)*.92);
      diffuseColor.rgb=mix(diffuseColor.rgb,pigment,opening);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.146,.066,.037),lashes*.66);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.26,opening);
    `).replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      float lidHeight=painted*edge*(fold*.0025+lower*.0013+opening*.0052);
      vec3 eyeDX=dFdx(-vViewPosition),eyeDY=dFdy(-vViewPosition);
      vec3 eyeNX=cross(eyeDY,normal),eyeNY=cross(normal,eyeDX);
      float eyeDet=dot(eyeDX,eyeNX);
      if(abs(eyeDet)>.0000001)normal=normalize(abs(eyeDet)*normal-
        sign(eyeDet)*(dFdx(lidHeight)*eyeNX+dFdy(lidHeight)*eyeNY));
    `);
  };
  mesh.material=material;
  return eyes;
}

const lipLayers=[
  [0,.013,.015,"#daa57e"],[0,.006,.002,"#c28866"],[.02,0,-.002,"#9d6055"],
  [.09,-.0004,.009,"#422228"],[.38,0,.021,"#372129"],[.72,0,.021,"#47262b"],
  [.87,0,.008,"#83504d"],[1,0,-.004,"#b07a66"],[1,-.008,.006,"#d09b80"],[1,-.016,.012,"#dba780"]
];

export function sculptExplorerMouth(root,material) {
  const columns=22,stride=columns+1;
  const position=new T.BufferAttribute(new Float32Array(stride*lipLayers.length*3),3).setUsage(T.DynamicDrawUsage);
  const uv=[],indices=[],color=[],tone=new T.Color();
  const surrounding=new T.Color("#daa681"),tooth=new T.Color("#e7c8ac");
  const pigments=lipLayers.map(row=>new T.Color(row[3]));
  for(let row=0;row<lipLayers.length;row++)for(let i=0;i<=columns;i++){
    const u=i/columns*2-1,k=row*stride+i;
    uv.push(i/columns,row/(lipLayers.length-1));
    tone.copy(pigments[row]);
    if(row===3)tone.lerp(tooth,1-smooth(.43,.85,Math.abs(u)));
    tone.lerp(surrounding,smooth(.74,1,Math.abs(u)));
    color.push(tone.r,tone.g,tone.b);
    if(row<lipLayers.length-1&&i<columns) indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",position);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setIndex(indices);
  const mouth=new T.Mesh(geometry,material);
  mouth.receiveShadow=true;mouth.frustumCulled=false;
  mouth.name="Explorer lips and mouth cavity";
  root.add(mouth);
  let oldOpen=-1,oldSmile=0,oldTense=0;
  function shape(open,smile,tense){
    if(Math.abs(open-oldOpen)+Math.abs(smile-oldSmile)+Math.abs(tense-oldTense)<.006)return;
    oldOpen=open;oldSmile=smile;oldTense=tense;
    const half=.057+smile*.010-tense*.007;
    const gape=.005+open*.045;
    for(let i=0;i<=columns;i++){
      const u=i/columns*2-1,edge=u*u,curve=Math.sqrt(1-edge);
      const height=-.130+edge*(.012+smile*.018-tense*.010)+open*curve*.008;
      const depth=-.207+edge*.026;
      for(let row=0;row<lipLayers.length;row++){
        const [line,pinch,tuck]=lipLayers[row];
        const toothEdge=row===3?Math.min(.008,open*.014):0;
        position.setXYZ(row*stride+i,u*(half-open*line*.005),
          height+curve*(pinch-gape*line-toothEdge),depth+curve*(tuck+open*line*.009));
      }
    }
    position.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  shape(0,0,0);
  return {shape};
}

export function sweptExplorerLocks(head,material){
  const positions=[],uv=[],colors=[],indices=[],dye=new T.Color();
  const point=new T.Vector3(),tangent=new T.Vector3(),normal=new T.Vector3(),across=new T.Vector3();
  const shades=["#4a342b","#60483a","#392a27","#503930","#654b3a"].map(value=>new T.Color(value));
  const paths=[
    [-.70,.095, .23,.219,.024],[.02,.105,.50,.225,.026],[.47,.119,.84,.229,.028],
    [.89,.119,1.20,.231,.031],[1.21,.095,1.49,.229,.032],[1.54,.089,1.77,.222,.032],
    [1.85,.062,2.07,.214,.033],[2.23,-.019,2.49,.204,.035],[2.62,-.053,2.77,.201,.037],
    [3.05,-.079,3.00,.199,.037],[-2.86,-.084,-2.78,.204,.034],
    [-2.50,-.056,-2.41,.208,.032],[-2.11,-.027,-2.08,.210,.031],[-1.73,.019,-1.82,.217,.033],
    [-1.36,.067,-1.59,.223,.031],[-1.04,.101,-1.38,.224,.028]
  ];
  for(const [id,[angle,y,end,tip,width]] of paths.entries()){
    const scalp=(a,h,rx,rz,back)=>new T.Vector3(Math.sin(a)*rx,h,back-Math.cos(a)*rz);
    const side=Math.abs(angle);
    const arc=new T.CatmullRomCurve3([
      scalp(angle,y,.214,.154,side<1.6?.056:.073),
      scalp(angle*.72+end*.28,.123,.223,.175,.036),
      scalp(angle*.34+end*.66,.176,.195,.173,.039),
      scalp(end,tip,.135,.143,.049),
      scalp(end+.23,.249,.067,.075,.059)
    ]);
    const count=18,lanes=8,start=positions.length/3;
    for(let i=0;i<=count;i++){
      const t=i/count;
      arc.getPointAt(t,point);arc.getTangentAt(t,tangent);
      normal.set(point.x,Math.max(.022,point.y-.114)*1.9,point.z-.063).normalize();
      across.crossVectors(normal,tangent).normalize();
      normal.crossVectors(tangent,across).normalize();
      point.addScaledVector(normal,-.007);
      const envelope=Math.sin(Math.PI*(.04+t*.945))**.81,spread=width*envelope;
      for(let j=0;j<=lanes;j++){
        const u=j/lanes*2-1;
        const ridge=(1-u*u)*spread*(.26+.030*Math.cos(u*13+t*8))-.003;
        positions.push(point.x+across.x*u*spread+normal.x*ridge,
          point.y+across.y*u*spread+normal.y*ridge,point.z+across.z*u*spread+normal.z*ridge);
        uv.push((j/lanes+id*.173)*1.55,t*1.65);
        dye.copy(shades[id%shades.length]).multiplyScalar((.78+.33*(1-u*u))*(.89+t*.2));
        colors.push(dye.r,dye.g,dye.b);
        if(i<count&&j<lanes){
          const k=start+i*(lanes+1)+j;
          indices.push(k,k+lanes+1,k+1,k+1,k+lanes+1,k+lanes+2);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const locks=new T.Mesh(geometry,material);
  locks.name="Sculpted swept hair locks";
  locks.castShadow=locks.receiveShadow=true;
  head.add(locks);
}

function beat(t,start,crest,hold,stop){
  return smooth(start,crest,t)*(1-smooth(hold,stop,t));
}

export function explorerFacePose({blink,yaw,pitch,regard,kneel,exchange,command,brace,cover,cue,send,call}){
  const tense=clamp(cover*.91+brace*.64,0,1);
  const speak=clamp(call+command*.39,0,1);
  const mouth=clamp(speak*(1-tense*.81)+brace*.18+kneel*.10,0,1);
  const smile=clamp(exchange*.65+command*.47+kneel*.30-speak*.25-tense*.72,0,1);
  const aperture=clamp((1-blink*.95)*(1-.52*tense+.14*cue-.12*send-.13*kneel),.035,1.16);
  return {aperture,eyeX:clamp(-yaw*.55,-.35,.35),eyeY:clamp(pitch*.65,-.22,.20),
    brow:regard*.020+exchange*.022+cue*.016-tense*.029+call*.012,
    browTurn:.06+command*.26+send*.23+tense*.33-kneel*.26-exchange*.13,
    mouth,smile,tense};
}

export function explorerCall(age,element){
  if(element==="water")return beat(age,.143,.226,.301,.401)*.90+beat(age,.329,.386,.403,.472)*.25;
  if(element==="double")return beat(age,.092,.153,.202,.273)*.70+beat(age,.332,.401,.452,.535)*.78;
  if(element==="ember")return beat(age,.184,.277,.336,.419)*.92;
  if(element==="heal")return beat(age,.142,.239,.325,.452)*.51;
  return beat(age,.121,.225,.303,.418)*.64;
}
