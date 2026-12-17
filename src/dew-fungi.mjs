import * as T from "three";
import { TAU, seeded, smooth } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

function shelfSurface(round){
  const positions=[],uv=[],indices=[],sides=48,rings=11;
  for(let face=0;face<2;face++)for(let row=0;row<=rings;row++)for(let i=0;i<=sides;i++){
    const u=i/sides,v=row/rings,a=(u-.5)*(round?TAU:3.20);
    const scallop=1+(.047*Math.sin(a*7+.9)+.033*Math.cos(a*11-.67))*v*v;
    const lip=(.014*Math.cos(a*6+.6)+.025*Math.cos(a*3-.8))*v*v;
    const radius=v*scallop,sweep=round?0:.12*(1-v);
    const x=Math.sin(a)*radius+sweep;
    const z=Math.cos(a)*radius*(round?.91:1.04);
    const dome=(1-v*v)**.64*(round?.48:.312);
    const base=round?.20:.084;
    const groove=face===1?(.026*Math.cos(a*(round?24:38)+v*.88))*smooth(.17,.44,v)*(1-smooth(.82,1,v)):0;
    const y=base+lip+(face===0?dome+.034*(1-v):-(1-v*v)*.122-groove);
    positions.push(x,y,z);uv.push(u,v+face*1.25);
    if(row===rings||i===sides)continue;
    const at=(face*(rings+1)+row)*(sides+1)+i,next=at+sides+1;
    if(face===0)indices.push(at,next,at+1,at+1,next,next+1);
    else indices.push(at,at+1,next,at+1,next+1,next);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

function capMaterial(round){
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.7});
  material.customProgramCacheKey=()=>round?"dew-ochre-cap":"dew-bark-bracket";
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 fungus;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nfungus=uv;");
    shader.fragmentShader="varying vec2 fungus;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float below=step(1.12,fungus.y),r=fungus.y-1.25*below;
      float angle=fungus.x*6.2831853;
      float growth=r+.028*sin(angle*8.+r*8.)+.014*cos(angle*17.-r*12.);
      float grain=.52+.28*cos(growth*47.+2.4*sin(angle*3.))+.20*sin(r*102.+angle*50.);
      float edge=smoothstep(.73,.967,r);
      vec3 pileus=diffuseColor.rgb*mix(vec3(.64,.53,.56),vec3(1.31,1.18,1.05),grain);
      pileus=mix(pileus,vec3(.73,.46,.35),edge*.40);
      pileus=mix(pileus,vec3(.83,.72,.52),smoothstep(.940,.998,growth)*.53);
      float radial=angle*(${round?"30.":"22."})+.51*cos(angle*12.+r*3.1)+r*.89;
      float branching=pow(.5+.5*cos(radial*2.+r*14.),5.)*smoothstep(.44,.93,r);
      float folds=pow(.5+.5*cos(radial),4.)+branching*.48;
      vec3 gills=mix(vec3(.30,.177,.104),vec3(.87,.70,.46),clamp(.22+.62*folds,0.,1.));
      diffuseColor.rgb=mix(pileus,gills,below);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.82-grain*.23,.89,below);
    `);
  };
  return dappledMaterial(material);
}

function batch(root,name,geometry,material,rows){
  const mesh=new T.InstancedMesh(geometry,material,rows.length);
  const pose=new T.Object3D(),tint=new T.Color();
  for(const [i,{point,turn,pitch,bank,scale,color}] of rows.entries()){
    pose.position.copy(point);pose.rotation.set(pitch,turn,bank,"YXZ");pose.scale.fromArray(scale);pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,tint.set(color));
  }
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData={geometry:true,material:true};mesh.computeBoundingSphere();root.add(mesh);
}

export function placeWoodlandFungi(root,trunk,treeAt,ground){
  const profiles=[
    [.39,1.93,.43,.45,.56,-.07,-.12],[.71,1.62,.48,.56,.79,.13,-.06],
    [1.02,1.40,.36,.39,.12,-.10,.15],[.61,1.12,.27,.36,.82,.04,-.15],
    [1.10,.86,.45,.47,.55,.19,-.14],[.81,.67,.59,.69,.60,.11,.08],
    [.57,.51,.32,.42,.27,-.09,-.13],[1.22,.43,.32,.43,.76,.13,.12],
    [-.15,.76,.24,.32,.09,.12,.04]
  ];
  const colors=["#b392a5","#96708e","#ae7b95"];
  const random=seeded(224025),ray=new T.Raycaster(),away=new T.Vector3(),from=new T.Vector3();
  trunk.updateWorldMatrix(true,false);
  const shelves=[];
  for(const [i,[turn,h,w,d,flute,pitch,bank]] of profiles.entries()){
    away.set(Math.sin(turn),0,Math.cos(turn));
    from.set(...treeAt([.13,h,.08])).addScaledVector(away,2.1);
    ray.set(from,away.clone().negate());
    ray.far=2.7;
    const hit=ray.intersectObject(trunk,false)[0];
    if(!hit)continue;
    const point=hit.point.addScaledVector(away,-.087);
    shelves.push({point,turn:turn+(flute-.5)*.34,pitch,bank,scale:[w,.55+w*.68,d],color:colors[i%colors.length]});
  }
  const stems=[],caps=[];
  for(const [dx,dz,size,height] of [[1.20,.81,.305,.39],[1.45,.97,.243,.30],[1.05,1.14,.18,.24],
    [1.54,.50,.265,.39],[1.28,.43,.167,.25],[1.49,1.22,.13,.19],[.96,1.36,.14,.21],
    [1.11,.39,.122,.20],[1.33,1.33,.107,.15]]){
    const [x,,z]=treeAt([dx,0,dz]),y=ground(x,z);
    const turn=random()*TAU,pitch=(random()-.5)*.28,bank=(random()-.5)*.27;
    const point=new T.Vector3(x,y-.020,z);
    const local=new T.Vector3(.18*size,.95*height,.077*size).applyEuler(new T.Euler(pitch,turn,bank,"YXZ"));
    stems.push({point,turn,pitch,bank,scale:[size,height,size],color:"#e4cb99"});
    caps.push({point:point.clone().add(local),turn,pitch,bank,scale:[size,size*.85,size],
      color:random()<.55?"#cd8c4f":"#a46c46"});
  }
  const stem=new T.LatheGeometry([[0,0],[.24,0],[.26,.15],[.16,.42],[.16,.71],[.22,.92],[.28,1]]
    .map(([r,y])=>new T.Vector2(r,y)),24);
  batch(root,"Layered bark brackets",shelfSurface(false),capMaterial(false),shelves);
  batch(root,"Ochre fungi stems",stem,dappledMaterial(new T.MeshStandardMaterial({roughness:.91})),stems);
  batch(root,"Ochre fungi caps",shelfSurface(true),capMaterial(true),caps);
  return {brackets:shelves.length,caps:caps.length};
}
