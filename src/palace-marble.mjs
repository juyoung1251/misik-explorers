import * as T from "three";

export function palaceMarble(root){
  const geometry=new T.PlaneGeometry(26.96,18.96);
  const material=new T.MeshStandardMaterial({roughness:.52});
  material.customProgramCacheKey=()=>"castle-polished-marble";
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 marble;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nmarble=uv;");
    shader.fragmentShader=`varying vec2 marble;
      float ashHash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
      }
      float ashNoise(vec2 p){
        vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(ashHash(i),ashHash(i+vec2(1.,0.)),u.x),
          mix(ashHash(i+vec2(0.,1.)),ashHash(i+vec2(1.)),u.x),u.y);
      }
      `+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 room=marble*vec2(27.,19.),brick=fract(room),brickId=floor(room);
        vec2 joint=min(brick,1.-brick);
        float distance=min(joint.x,joint.y),antialias=fwidth(distance)*.62;
        float grout=1.-smoothstep(.018-antialias,.028+antialias,distance);
        float chamfer=(1.-smoothstep(.029,.069,distance))*(1.-grout);
        float tile=ashHash(brickId),dust=ashNoise(room*3.81)*.61+ashNoise(room*14.1)*.39;
        float warp=brick.x*3.9-brick.y*4.3+ashNoise(room*3.1)*1.47+tile*6.28;
        float veins=1.-smoothstep(.012,.19,abs(sin(warp+ashNoise(room*14.6)*.34)));
        float splits=1.-smoothstep(.02,.16,abs(sin(warp*2.1+ashNoise(room*9.3)*.28)));
        vec3 creamy=mix(vec3(.273,.270,.242),vec3(.659,.605,.487),tile*.60+dust*.24);
        vec3 gray=mix(vec3(.138,.192,.194),vec3(.319,.361,.352),dust*.63+tile*.19);
        float edge=1.-smoothstep(.018,.115,min(marble.x,1.-marble.x));
        float inset=1.-smoothstep(.002,.005,abs(min(marble.x,1.-marble.x)-.113));
        vec3 stone=mix(creamy,gray,edge);
        stone*=.91+dust*.19-veins*.15-splits*.07;
        stone=mix(stone,vec3(.118,.130,.137),grout*.83);
        stone+=chamfer*vec3(.059,.047,.026);
        stone=mix(stone,vec3(.602,.385,.175),inset*.79);
        diffuseColor.rgb*=stone;
      `).replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.41+dust*.21,.91,grout)*(1.-inset*.40);
      `);
  };
  const floor=new T.Mesh(geometry,material);
  floor.position.set(0,.035,.70);floor.rotation.x=-Math.PI/2;
  floor.receiveShadow=true;floor.userData={geometry:true,material:true};root.add(floor);
}
