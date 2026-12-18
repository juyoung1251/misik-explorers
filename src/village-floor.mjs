import * as T from "three";
import { PI } from "./visual.mjs";
import { trackDistance } from "./outlook-ground.mjs";

export function villageGround(root,height,outlook){
  const geo=new T.PlaneGeometry(118,108,106,102);
  geo.rotateX(-PI/2);geo.translate(0,0,-14);
  const pos=geo.attributes.position;
  const route=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    pos.setY(i,height(x,z)-.024);
    route.push(outlook?Math.min(3.6,trackDistance(x,z,outlook.path)):3.6);
  }
  geo.setAttribute("sideTrail",new T.Float32BufferAttribute(route,1));
  geo.computeVertexNormals();
  const material=new T.MeshStandardMaterial({roughness:.92});
  material.customProgramCacheKey=()=>"village-moss-courtyard-paving";
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 villageXZ;varying float orchardTrail;attribute float sideTrail;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nvillageXZ=position.xz;orchardTrail=sideTrail;");
    shader.fragmentShader=`varying vec2 villageXZ;varying float orchardTrail;
      float stoneHash(vec2 p){vec3 k=fract(vec3(p.xyx)*.1031);k+=dot(k,k.yzx+33.33);return fract((k.x+k.y)*k.z);}
      float stoneNoise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(stoneHash(a),stoneHash(a+vec2(1.,0.)),f.x),mix(stoneHash(a+vec2(0.,1.)),stoneHash(a+1.),f.x),f.y);}
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 p=villageXZ;
      float dense=stoneNoise(p*2.7),large=stoneNoise(p*.46),rough=stoneNoise(p*9.4);
      float resolve=1.-smoothstep(.40,1.16,length(fwidth(p))*34.);
      float speck=mix(.5,stoneNoise(p*34.2),resolve);
      float route=abs(p.x-.52*sin(p.y*.34));
      float path=1.-smoothstep(1.43,2.49,route+(rough-.5)*.22);
      path*=1.-smoothstep(7.5,15.,-p.y);
      float court=1.-smoothstep(.74,1.08,length((p-vec2(.14,1.44))*vec2(.2,.32)));
      float rest=1.-smoothstep(.61,1.,length((p-vec2(-4.62,-2.43))*vec2(.37,.48)));
      float lanes=(1.-smoothstep(.29,1.34,abs(p.y+1.70+.11*sin(p.x))))*(1.-smoothstep(4.3,5.8,abs(p.x)));
      float stone=max(path,max(rest,max(court,lanes)));
      vec3 sod=mix(vec3(.103,.160,.068),vec3(.260,.298,.136),large*.45+dense*.56);
      vec3 clay=mix(vec3(.165,.123,.064),vec3(.326,.265,.153),rough*.51+large*.40);
      sod=mix(sod,clay,smoothstep(.35,.86,dense*.57+rough*.32+large*.27)*.54);
      float orchard=1.-smoothstep(.79,1.57,orchardTrail+(rough-.5)*.24);
      sod=mix(sod,clay*1.24,orchard*.90);
      vec2 tiling=p*vec2(1.39,1.56)+vec2(sin(p.y*.71)*.064,cos(p.x*.59)*.071);
      tiling.x+=mod(floor(tiling.y),2.)*.50;
      vec2 block=floor(tiling),margin=abs(fract(tiling)-.5);
      float wear=max(margin.x,margin.y)+(rough-.5)*.039;
      float gap=smoothstep(.453,.488,wear);
      float edge=(1.-gap)*smoothstep(.386,.477,wear);
      float lightness=stoneHash(block);
      float lichen=smoothstep(.53,.79,rough*.51+dense*.42+large*.26);
      vec3 tile=mix(vec3(.166,.185,.178),vec3(.420,.378,.280),lightness*.62+large*.30);
      tile*=.84+speck*.29+.18*edge;
      tile=mix(tile,tile*vec3(.70,.95,.62),lichen*(.25+.37*edge));
      tile=mix(tile,mix(sod*.72,clay*.68,.53),gap*.94);
      diffuseColor.rgb=mix(sod*(.86+speck*.28),tile,stone);
      float stoneRelief=(1.-gap)*stone*.038-edge*.020+rough*.019+speck*.010;
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.94,.62,stone*(1.-gap)*(.41+.43*large));
    `).replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 axisX=cross(dy,normal),axisY=cross(normal,dx);
      float det=dot(dx,axisX);
      if(abs(det)>.0000001)normal=normalize(abs(det)*normal-sign(det)*(dFdx(stoneRelief)*axisX+dFdy(stoneRelief)*axisY));
    `);
  };
  const ground=new T.Mesh(geo,material);
  ground.receiveShadow=true;
  ground.userData={geometry:true,material:true,groundContact:true};root.add(ground);
}
