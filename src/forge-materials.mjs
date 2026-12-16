import * as T from "three";

const fieldNoise=`
  float kilnHash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float kilnNoise(vec2 p){
    vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(kilnHash(i),kilnHash(i+vec2(1.,0.)),f.x),
      mix(kilnHash(i+vec2(0.,1.)),kilnHash(i+1.),f.x),f.y);
  }
`;

const relief=`
  vec3 kilnDX=dFdx(-vViewPosition),kilnDY=dFdy(-vViewPosition);
  vec3 ridgeX=cross(kilnDY,normal),ridgeY=cross(normal,kilnDX);
  float scaleRelief=dot(kilnDX,ridgeX);
  if(abs(scaleRelief)>.0000001){
    normal=normalize(abs(scaleRelief)*normal-sign(scaleRelief)*(dFdx(kilnRelief)*ridgeX+dFdy(kilnRelief)*ridgeY));
  }
`;

export function forgeEarth(heat) {
  const material=new T.MeshStandardMaterial({roughness:.89});
  material.customProgramCacheKey=()=>"forge-slate-and-cinder";
  material.onBeforeCompile=shader=>{
    shader.uniforms.kilnHeat=heat;
    shader.vertexShader=`attribute float pathTone;varying vec2 courtXZ;varying float cinderPath;\n`+
      shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\ncourtXZ=position.xz;cinderPath=pathTone;");
    shader.fragmentShader=`varying vec2 courtXZ;varying float cinderPath;uniform float kilnHeat;\n${fieldNoise}`+
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 p=courtXZ;
        float resolve=1.-smoothstep(.42,1.29,length(fwidth(p))*39.1);
        float grit=mix(.5,kilnNoise(p*39.1),resolve),broad=kilnNoise(p*.71),erosion=kilnNoise(p*6.5);
        float surfaceGrade=smoothstep(.2,.79,kilnNoise(p*.56)+broad*.19);
        vec3 packed=mix(vec3(.095,.071,.068),vec3(.242,.181,.151),broad*.61+erosion*.28);
        packed=mix(packed,vec3(.128,.104,.105),surfaceGrade*.41);
        vec2 tile=p*vec2(1.34,1.20)+vec2(.12*sin(p.y*.36),0.);
        tile.x+=.5*mod(floor(tile.y),2.);
        vec2 cell=floor(tile),joints=abs(fract(tile)-.5);
        float f=max(joints.x,joints.y)+erosion*.020;
        float grout=smoothstep(.454,.488,f),bevel=smoothstep(.360,.484,f);
        float grainTone=kilnHash(cell+.033);
        vec3 slate=mix(vec3(.100,.117,.132),vec3(.258,.272,.270),grainTone*.59+broad*.37);
        vec3 fracture=mix(slate,vec3(.132,.135,.129),grit*.39)+vec3(.079,.064,.061)*bevel*(1.-grout);
        fracture=mix(fracture,packed*.73,grout*.92);
        float worn=smoothstep(.21,.80,cinderPath+(broad-.51)*.27);
        float wet=smoothstep(.61,.82,broad*.54+erosion*.25+surfaceGrade*.27)*(.38+.62*worn)*(1.-grout*.73);
        float blackBriquettes=smoothstep(.63,.84,kilnNoise(p*14.3))*smoothstep(.46,.78,erosion);
        float ashVein=smoothstep(.44,.83,kilnNoise(p*vec2(17.,5.)))*surfaceGrade;
        diffuseColor.rgb=mix(packed*(.73+grit*.37-ashVein*.13),fracture,worn);
        diffuseColor.rgb*=1.-wet*.28-blackBriquettes*.37*(1.-worn*.67);
        float kilnRelief=(erosion*.038+grit*.011+blackBriquettes*.027)*(1.-worn*.71)+(1.-bevel*.61-grout*.39)*worn*.038;
      `).replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.93,.25,wet);
      `).replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        ${relief}
      `).replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        float firelight=max(exp(-length((p-vec2(7.,-6.35))*vec2(.59,.43))*1.22),
          exp(-length((p-vec2(-10.1,-1.4))*vec2(.58,.48))*1.42));
        firelight=max(firelight,exp(-length((p-vec2(1.8,-19.6))*vec2(.37,.67))*1.8));
        totalEmissiveRadiance+=vec3(.50,.21,.079)*firelight*wet*(.17+.44*grit)*kilnHeat;
      `);
  };
  return material;
}

const surfaces=new Map();
export function forgeWorkshopSurface(kind) {
  if(surfaces.has(kind))return surfaces.get(kind);
  const brick=kind==="emberBrick", timber=kind==="cedarGrain";
  const shape=new T.MeshStandardMaterial({roughness:brick?.79:timber?.78:.91});
  shape.customProgramCacheKey=()=>`forge-texture-${kind}`;
  shape.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 kilnUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nkilnUV=uv;");
    const weather=timber?`
          vec2 p=kilnUV;
          float flowing=sin(p.x*58.+sin(p.y*13.)*.94+kilnNoise(p*5.2)*2.1);
          float longGrain=kilnNoise(p*vec2(35.,3.6));
          float ring=pow(.5+.5*flowing,8.);
          float med=kilnNoise(p*vec2(7.,2.9));
          diffuseColor.rgb*=.74+med*.32+longGrain*.24-ring*.28;
          float kilnRelief=longGrain*.016-ring*.004;
        `:brick?`
          vec2 p=kilnUV;
          float aggregate=kilnNoise(p*67.);
          float fired=kilnNoise(p*5.8)+.28*kilnNoise(p*13.7);
          float grain=kilnNoise(p*vec2(31.4,56.1));
          float pore=pow(max(0.,aggregate),10.);
          diffuseColor.rgb*=(.67+fired*.46+grain*.20-pore*.65);
          float kilnRelief=.014*grain+.009*aggregate-.013*pore;
        `:`
          vec2 p=kilnUV;
          float grit=kilnNoise(p*63.);
          float wash=kilnNoise(p*5.7)*.68+kilnNoise(p*13.3)*.32;
          float weather=sin(p.x*37.+sin(p.y*11.)*.43);
          float stains=smoothstep(.39,.83,wash)*(1.-smoothstep(.04,.46,p.y));
          float cracks=pow(.5+.5*sin(p.x*27.5+p.y*21.+kilnNoise(p*12.)*1.48),17.)*smoothstep(.55,.89,wash);
          diffuseColor.rgb*=(.76+wash*.41+grit*.20+weather*.022-stains*.36-cracks*.21);
          float kilnRelief=.017*grit+.012*wash-.011*cracks;
        `;
    shader.fragmentShader=`varying vec2 kilnUV;\n${fieldNoise}`+shader.fragmentShader
      .replace("#include <color_fragment>","#include <color_fragment>\n"+weather)
      .replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n"+relief);
  };
  surfaces.set(kind,shape);
  return shape;
}

export function furnaceFire(time,heat){
  const outline=new T.Shape().moveTo(-.50,0).lineTo(.50,0).lineTo(.50,.43);
  outline.quadraticCurveTo(.46,.93,0,1).quadraticCurveTo(-.46,.93,-.50,.43).closePath();
  const geo=new T.ShapeGeometry(outline,16);
  const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{fireTime:time,fireHeat:heat},
    vertexShader:`varying vec2 hearth;
      void main(){hearth=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 hearth;uniform float fireTime,fireHeat;
      void main(){
        float x=hearth.x,y=hearth.y;
        float dr=sin(x*23.+sin(y*13.-fireTime*3.4)*.69);
        float licks=sin(x*40.+dr*1.2+y*7.-fireTime*7.23);
        float cap=.25+.15*dr+.11*licks+.12*sin(x*17.+fireTime*4.1);
        float outer=(1.-smoothstep(.06,.46,abs(x)))*(1.-smoothstep(cap*.56,cap+.29,y));
        float core=(1.-smoothstep(.025,.32,abs(x+licks*.077)))*(1.-smoothstep(cap*.28,cap*.93,y));
        float jets=pow(max(0.,licks),6.)*smoothstep(.11,.46,outer);
        float char=pow(.5+.5*sin(x*103.+y*129.+dr*3.4)*cos(x*81.-y*114.),9.)*(1.-smoothstep(.04,.125,y));
        vec3 fire=vec3(.022,.011,.017)+vec3(1.10,.18,.043)*outer*(.76+fireHeat*.44)
          +vec3(1.88,.72,.12)*(core*.70+jets*.19)*fireHeat+vec3(2.4,1.12,.24)*char;
        gl_FragColor=vec4(fire,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const fire=new T.Mesh(geo,material);
  fire.userData={geometry:true,material:true};
  return fire;
}
