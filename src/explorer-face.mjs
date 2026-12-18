import * as T from "three";
import { clamp, smooth } from "./visual.mjs";

export function sculptExplorerEyes(mesh,keeper) {
  const eyes=[new T.Vector4(1,0,0,0),new T.Vector4(1,0,0,0)];
  const source=mesh.material,prepare=source.onBeforeCompile,key=source.customProgramCacheKey();
  const material=source.clone();
  material.customProgramCacheKey=()=>key+(keeper?"-keeper-amber-eyes":"-explorer-teal-eyes");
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
      vec2 eye=vec2((skinPoint.x-side*.105)/.069,(skinPoint.y+.022+side*(skinPoint.x-side*.105)*.092)/.052);
      float front=1.-smoothstep(-.127,-.086,skinPoint.z);
      float painted=front*(1.-smoothstep(.98,1.02,abs(eye.x)));
      float edge=pow(max(0.,1.-eye.x*eye.x),.78);
      float tilt=explorerEye.w;
      float floorLine=-.41*edge+.108*tilt*eye.x;
      float topLine=floorLine+edge*(1.18*explorerEye.x);
      float margin=min(eye.y-floorLine,topLine-eye.y);
      float antialias=max(.025,fwidth(margin));
      float opening=painted*smoothstep(-antialias,antialias,margin);
      float fold=1.-smoothstep(.023,.116,abs(eye.y-topLine-.071));
      float lower=1.-smoothstep(.015,.140,abs(eye.y-floorLine));
      float lashes=painted*edge*(1.-smoothstep(.018,.054+antialias,abs(eye.y-topLine-.024)));
      diffuseColor.rgb*=1.-(fold*.47+lower*.23)*edge*painted;
      vec2 aim=(eye-vec2(explorerEye.y,.045+explorerEye.z))*vec2(1.65,1.28);
      float r=length(aim);
      float fibers=.5+.5*cos(atan(aim.y,aim.x)*31.+r*49.+sin(r*18.)*2.1);
      vec3 irisColor=mix(${keeper?"vec3(.14,.062,.027),vec3(.55,.32,.098)":"vec3(.019,.10,.14),vec3(.10,.59,.57)"},(.30+.51*fibers)*smoothstep(.19,.64,r));
      irisColor*=1.-.63*smoothstep(.64,.82,r);
      float pupils=smoothstep(.32,.45,r);
      vec3 iris=mix(vec3(.032,.016,.014),irisColor,pupils);
      vec3 white=mix(vec3(.92,.89,.83),vec3(.72,.55,.51),smoothstep(.67,.98,abs(eye.x))*.48);
      vec3 pigment=mix(iris,white,smoothstep(.77,.89,r));
      float shade=smoothstep(0.,.24,topLine-eye.y);
      pigment*=.55+.45*shade;
      float shine=(1.-smoothstep(.067,.158,length(aim+vec2(.245,-.285))))+
        (1.-smoothstep(.016,.086,length(aim-vec2(.266,-.163))))*.54;
      pigment=mix(pigment,vec3(1.,.92,.77),min(1.,shine)*.92);
      diffuseColor.rgb=mix(diffuseColor.rgb,pigment,opening);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.038,.068),lashes*.85);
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

export function sculptExplorerMouth(root,material,skin) {
  const columns=22,stride=columns+1;
  const position=new T.BufferAttribute(new Float32Array(stride*lipLayers.length*3),3).setUsage(T.DynamicDrawUsage);
  const uv=[],indices=[],color=[],tone=new T.Color();
  const surrounding=new T.Color(skin[1]),tooth=new T.Color("#f3ded0");
  const lipTint=new T.Color(skin[2]);
  const pigments=lipLayers.map(row=>new T.Color(row[3]));
  for(let row=0;row<lipLayers.length;row++)for(let i=0;i<=columns;i++){
    const u=i/columns*2-1,k=row*stride+i;
    uv.push(i/columns,row/(lipLayers.length-1));
    tone.copy(pigments[row]);
    if(row<3||row>6)tone.lerp(lipTint,.42).lerp(surrounding,row===0||row===9?.61:.18);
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
      const height=-.130+edge*(.016+smile*.019-tense*.010)+open*curve*.008;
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

export function sweptExplorerLocks(head,material,colors,keeper){
  const lines=[
    // The parted fringe sweeps toward the left eye and opens on the clipped side.
    [[.125,.230,-.122],[.056,.225,-.184],[-.042,.148,-.224],[-.172,.081,-.177],.073],
    [[.084,.242,-.108],[-.017,.243,-.165],[-.117,.161,-.222],[-.222,.044,-.122],.071],
    [[.052,.252,-.073],[-.072,.244,-.123],[-.187,.158,-.186],[-.243,-.006,-.070],.066],
    [[.129,.218,-.138],[.150,.188,-.165],[.192,.126,-.165],[.230,.063,-.114],.064],
    [[.141,.211,-.103],[.211,.176,-.106],[.235,.081,-.129],[.228,-.035,-.060],.058],
    [[-.077,.224,.020],[-.184,.184,.009],[-.238,.092,-.021],[-.224,-.077,.016],.061],
    [[.086,.239,.035],[.178,.196,.044],[.231,.071,.041],[.213,-.074,.096],.072],
    [[-.047,.222,.118],[-.151,.151,.178],[-.182,.019,.192],[-.145,-.142,.152],.081],
    [[.053,.221,.128],[.006,.156,.227],[-.065,.012,.218],[-.052,-.148,.163],.078],
    [[.134,.206,.107],[.116,.165,.203],[.116,.022,.225],[.074,-.121,.185],.081],
    [[.086,.242,.018],[-.002,.272,.080],[-.134,.212,.177],[-.219,.074,.191],.082],
    [[.064,.232,.121],[.120,.245,.144],[.191,.172,.180],[.211,.018,.204],.074]
  ];
  const positions=[],uv=[],vertexColors=[],indices=[];
  const dye=new T.Color(),light=new T.Color(colors[1]),shadow=new T.Color(colors[0]);
  const point=new T.Vector3(),axis=new T.Vector3(),out=new T.Vector3(),side=new T.Vector3();
  const rings=17,segments=10,stride=segments+1;
  for(const [index,[first,second,third,tip,width]] of lines.entries()){
    const line=[first,second,third,tip];
    const curve=new T.CatmullRomCurve3(line.map(([x,y,z],i)=>new T.Vector3(
      keeper?-x*.96:x,y+(keeper&&i===3&&index>=7?.049:0),z
    )));
    const start=positions.length/3;
    for(let i=0;i<=rings;i++){
      const t=i/rings;
      curve.getPoint(t,point);
      curve.getTangent(t,axis);
      out.set(point.x*1.18,(point.y-.053)*1.13,point.z-.032).normalize();
      side.crossVectors(axis,out).normalize();
      out.crossVectors(side,axis).normalize();
      const widthAt=width*Math.max(.008,Math.sin(Math.PI*(.22+t*.78))**.72);
      const curveDepth=widthAt*(.34+.16*Math.sin(t*Math.PI));
      for(let j=0;j<=segments;j++){
        const a=j/segments*Math.PI*2,u=Math.cos(a),v=Math.sin(a);
        positions.push(point.x+side.x*u*widthAt+out.x*v*curveDepth,
          point.y+side.y*u*widthAt+out.y*v*curveDepth,point.z+side.z*u*widthAt+out.z*v*curveDepth);
        uv.push((j/segments+index*.183)*1.55,t*1.65);
        const glint=smooth(-.45,.93,v)*(.59-.24*t)*(.78+(index%4)*.076);
        dye.copy(shadow).lerp(light,.07+glint);
        vertexColors.push(dye.r,dye.g,dye.b);
        if(i<rings&&j<segments){
          const k=start+i*stride+j;
          indices.push(k,k+stride,k+1,k+1,k+stride,k+stride+1);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(vertexColors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const locks=new T.Mesh(geometry,material);
  locks.name="Layered asymmetrical fringe and nape";
  locks.castShadow=true;
  locks.receiveShadow=true;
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
