import * as T from "three";
import { batches,seeded,TAU } from "./visual.mjs";

export function forgeQuench(root,height,cx,cz,time,heat){
  const x=cx+5.27,z=cz-1.81,y=height(x,z);
  const {add,flush}=batches(root),random=seeded(577193);
  for(const side of [-1,1]){
    add("box",x+side*.46,y+.283,z,.15,.57,1.78,"#6c6768",{finish:"stone"});
    add("box",x+side*.460,y+.594,z,.224,.14,1.92,"#837e76",{finish:"stone"});
    add("box",x,y+.290,z+side*.88,.82,.59,.16,"#61595c",{finish:"stone"});
    add("box",x,y+.595,z+side*.885,1.05,.137,.217,"#968373",{finish:"stone"});
    for(let row=0;row<3;row++){
      add("box",x+side*.548,y+.153+row*.154,z+(row%2?.17:-.21),.044,.135,.67,
        row%2?"#766864":"#53505a",{finish:"stone"});
    }
  }
  add("box",x,y+.072,z,.90,.15,1.71,"#363a43",{finish:"stone"});
  add("rail",x-.577,y+.812,z+.56,.068,.725,.079,"#826156",{pitch:-1.1,tilt:-.17,finish:"metal"});
  add("rail",x-.569,y+.952,z+.29,.114,.234,.118,"#523c38",{pitch:-1.1,tilt:-.17,finish:"wood"});
  const width=12;
  for(let i=0;i<width;i++){
    const a=i/width*TAU,stone=.21+random()*.30,px=x+Math.cos(a)*(1.15+random()*.55),pz=z+Math.sin(a)*1.48;
    add("rock",px,height(px,pz)+stone*.19,pz,stone*.98,stone*.66,stone*.77,i%3?"#6b6b67":"#929083",
      {turn:random()*TAU,finish:"stone",shadow:false});
  }
  for(const [px,pz,kind] of [[cx-4.71,cz-3.84,1],[cx-4.22,cz-4.05,.82],[cx+3.69,cz-6.54,.65]]){
    const ground=height(px,pz),s=kind;
    add("bowl",px,ground+.26*s,pz,.47*s,.52*s,.47*s,"#70544c",{finish:"clay"});
    add("disk",px,ground+.48*s,pz,.50*s,.075*s,.48*s,"#a17e61",{finish:"clay"});
    add("disk",px,ground+.526*s,pz,.39*s,.043*s,.39*s,"#45454f",{finish:"stone"});
  }
  flush();
  const geometry=new T.PlaneGeometry(.777,1.605,18,28).rotateX(-Math.PI*.5);
  const material=new T.MeshPhysicalMaterial({roughness:.33,metalness:.05,clearcoat:.67,clearcoatRoughness:.20});
  material.customProgramCacheKey=()=>"forge-quench-water";
  material.onBeforeCompile=shader=>{
    shader.uniforms.quenchTime=time;shader.uniforms.quenchHeat=heat;
    shader.vertexShader="varying vec2 bath;\nuniform float quenchTime;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      bath=position.xz;
      transformed.y+=.0036*sin(position.x*21.+position.z*7.-quenchTime*4.7)
        +.0031*cos(position.z*15.+position.x*9.+quenchTime*2.91);
    `);
    shader.fragmentShader="varying vec2 bath;\nuniform float quenchTime,quenchHeat;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        float river=sin(bath.x*33.+bath.y*17.-quenchTime*5.1);
        float ripple=cos(bath.x*15.-bath.y*24.+quenchTime*4.0+river*.51);
        float sheen=pow(.5+.5*cos(river*.72+bath.x*18.1+bath.y*9.8+ripple*.84),10.);
        float trough=abs(bath.x)*2.60;
        float mud=smoothstep(.51,.98,trough);
        diffuseColor.rgb=mix(vec3(.055,.122,.151),vec3(.093,.212,.221),.33+.24*river+.19*ripple);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.071,.059,.055),mud*.62);
        float reflection=sheen*(.24+.34*quenchHeat)*(1.-mud*.32);
      `).replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.57,.33,.17)*reflection*(.30+.70*smoothstep(-.03,.35,bath.x));
      `);
  };
  const pool=new T.Mesh(geometry,material);
  pool.position.set(x,y+.545,z);pool.receiveShadow=true;
  pool.userData={geometry:true,material:true};root.add(pool);
  return 1;
}
