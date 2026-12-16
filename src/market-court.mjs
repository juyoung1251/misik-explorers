import * as T from "three";
import { PI, TAU, batches, blend, joint, mat, seeded, smooth } from "./visual.mjs";
import { curvedTileRoof } from "./garden-pavilion.mjs";

const cedar="#684748",iron="#493744",copper="#a47151";
const streetWidth=z=>blend(3.64,4.92,smooth(-5,-12,z));

function streetPaving(root,height,clock,wind){
  const positions=[],uv=[],indices=[],rows=79,columns=36;
  for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){
    const z=5-row/rows*35.5,u=col/columns*2-1,x=u*streetWidth(z);
    positions.push(x,height(x,z)+.057+(1-u*u)*.025,z);
    uv.push(x,z);
    if(row<rows&&col<columns){
      const i=row*(columns+1)+col,j=i+columns+1;
      indices.push(i,i+1,j,i+1,j+1,j);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const stone=new T.MeshStandardMaterial({roughness:.62,side:T.DoubleSide});
  stone.customProgramCacheKey=()=>"market-rain-slate";
  stone.onBeforeCompile=shader=>{
    shader.uniforms.marketTime=clock;
    shader.uniforms.marketWind=wind;
    shader.vertexShader="varying vec2 pavementUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\npavementUV=uv;");
    shader.fragmentShader=`
      varying vec2 pavementUV;
      uniform float marketTime;
      uniform vec4 marketWind;
      float pavingHash(vec2 p){return fract(sin(dot(p,vec2(129.1,284.3)))*43758.545);}
      float pavingNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(pavingHash(i),pavingHash(i+vec2(1.,0.)),f.x),
          mix(pavingHash(i+vec2(0.,1.)),pavingHash(i+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 p=pavementUV;
      float wear=pavingNoise(p*4.7);
      vec2 mortar=p*vec2(1.63,2.09);
      mortar.x+=mod(floor(mortar.y),2.)*.50;
      vec2 cell=fract(mortar),joints=min(cell,1.-cell);
      float gap=min(joints.x,joints.y)+wear*.018;
      float rim=1.-smoothstep(.048,.134,gap);
      float grout=1.-smoothstep(.017,.034,gap);
      float block=pavingHash(floor(mortar));
      float grain=pavingNoise(p*46.);
      float puddle=smoothstep(.43,.81,pavingNoise(p*vec2(.72,1.2))+.107*wear)*(1.-grout);
      vec3 ash=mix(vec3(.073,.083,.119),vec3(.234,.222,.270),block*.53+.28*wear);
      ash*=.77+grain*.28+rim*(1.-grout)*.15;
      ash=mix(ash,vec3(.026,.031,.041),grout*.92);
      diffuseColor.rgb*=mix(ash,ash*vec3(.63,.70,.86),puddle*.56);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.85,.22,puddle);
    `).replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      float spill=max(exp(-length((p-vec2(-2.3,-11.6))*vec2(.71,.35))*2.0)*.75,
        exp(-length((p-vec2(2.0,-16.9))*vec2(.91,.44))*2.1));
      float dapple=.55+.24*sin(p.x*25.-p.y*9.)+.18*sin(p.y*33.1-marketTime*1.9);
      vec2 drift=(p-marketWind.xy)*vec2(.63,.86);
      float glint=exp(-dot(drift,drift))*marketWind.z*(.39+.61*puddle);
      totalEmissiveRadiance+=vec3(.66,.29,.14)*(puddle*spill*dapple*.31+glint*dapple*.13);
    `);
  };
  const pavement=new T.Mesh(geometry,stone);
  pavement.receiveShadow=true;pavement.userData={geometry:true,material:true,groundContact:true};root.add(pavement);
}

function paperMaterial(clock,hue,motif){
  return new T.ShaderMaterial({
    uniforms:{clock,heat:{value:0},dye:{value:new T.Color(hue)},motif:{value:motif}},
    vertexShader:`varying vec2 shell;varying vec3 n,p;
      void main(){shell=uv;n=normalize(mat3(modelMatrix)*normal);p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float clock,heat,motif;uniform vec3 dye;varying vec2 shell;varying vec3 n,p;
      void main(){
        vec2 uv=shell,painting=vec2((fract(uv.x*2.)-.5)*2.15,(uv.y-.5)*2.16);
        float ring=length(painting);
        float crescent=(1.-smoothstep(.38,.42,ring))*smoothstep(.28,.32,length(painting-vec2(.125,.06)));
        float angle=atan(painting.y,painting.x);
        float petals=1.-smoothstep(.92,1.,ring/(.33+.081*cos(angle*5.)));
        float mark=mix(crescent,petals*.83,motif);
        float ribs=pow(.5+.5*cos(uv.x*87.9646),9.);
        float folds=pow(.5+.5*sin(uv.y*89.+uv.x*.22),11.);
        float grain=sin(uv.x*281.+sin(uv.y*301.)*.88)*sin(uv.y*187.);
        float warm=1.-smoothstep(.03,.49,abs(uv.y-.47));
        float view=clamp(abs(dot(normalize(n),normalize(cameraPosition-p))),0.,1.);
        float flame=.969+.06*sin(clock*3.9)+.02*cos(clock*14.3);
        vec3 light=mix(dye,vec3(1.,.60,.26),warm*.51)*(.77+.23*view);
        light=mix(light,dye*vec3(.35,.34,.33),mark*.59);
        gl_FragColor=vec4(light*(flame+heat*.46)*(1.-ribs*.17-folds*.10+grain*.035),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

function paperLamps(root,add,height,clock,random){
  const outline=[[0,-.336],[.108,-.330],[.154,-.284],[.205,-.205],[.247,-.07],[.258,.067],
    [.225,.201],[.191,.263],[.127,.305],[.093,.318],[0,.32]];
  const shell=new T.LatheGeometry(outline.map(([x,y])=>new T.Vector2(x,y)),32);
  const cap=new T.CylinderGeometry(.073,.098,.075,12);
  const cuff=new T.TorusGeometry(.125,.012,6,19);
  const brushGeo=new T.CylinderGeometry(.057,.038,.18,7);
  const linePaint=mat("#5f3c46","wood"),rims=mat(copper,"metal");
  const palettes=[paperMaterial(clock,"#df8045",0),paperMaterial(clock,"#b24c4a",1),paperMaterial(clock,"#e6a456",0)];
  const lanterns=[],used=new Set();
  for(const [row,z] of [-3.3,-8.1,-12.15,-15.98,-20.0,-23.55,-27.3].entries()){
    const rise=x=>3.73+Math.abs(x)**1.78*.036+Math.sin(x*.64+row)*.043;
    const suspension=[];
    for(let i=0;i<=8;i++){
      const x=(i-4)*1.23;suspension.push(new T.Vector3(x,rise(x),z));
      if(i===0||i===8||row%2===1&&i===4)continue;
      const size=.80+random()*.30,group=joint(root,x,rise(x)-.427,z);
      group.scale.setScalar(size);
      const paper=new T.Mesh(shell,palettes[(i+row*2)%palettes.length]);
      if(!lanterns.length)paper.userData.geometry=true;
      if(!used.has(paper.material)){paper.userData.material=true;used.add(paper.material);}
      group.add(paper);
      for(const sign of [-1,1]){
        const metal=new T.Mesh(cap,linePaint);metal.position.y=sign*.333;
        if(!lanterns.length&&sign===-1)metal.userData.geometry=true;
        group.add(metal);
        const strip=new T.Mesh(cuff,rims);strip.position.y=sign*.287;strip.rotation.x=PI/2;
        if(!lanterns.length&&sign===-1)strip.userData.geometry=true;
        group.add(strip);
      }
      const pull=joint(group,0,-.39,0);
      const brush=new T.Mesh(brushGeo,mat(row%2?"#8f4b56":"#8f4b3d","fabric"));
      brush.position.y=-.133;if(!lanterns.length)brush.userData.geometry=true;
      pull.add(brush);
      lanterns.push({group,pull,phase:row*1.04+i*.89});
    }
    const line=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(suspension),32,.017,6,false),linePaint);
    line.userData.geometry=true;root.add(line);
    for(const side of [-1,1]){
      const x=side*5.09,y=height(x,z),top=rise(x);
      add("trunk",x,(y+top)*.5,z,.202,top-y,.20,cedar,{finish:"wood"});
      add("disk",x,y+.117,z,.365,.265,.362,"#888077",{finish:"stone"});
      add("box",x,top-.08,z,.48,.10,.245,copper,{finish:"wood"});
      add("trunk",x,top+.071,z,.23,.188,.235,iron,{finish:"wood"});
    }
  }
  return {lanterns,palettes,halos:lanternHalos(root,lanterns)};
}

function lanternHalos(root,lanterns){
  const geometry=new T.BufferGeometry();
  const positions=new T.Float32BufferAttribute(lanterns.flatMap(({group})=>group.position.toArray()),3);
  const sizes=new T.Float32BufferAttribute(lanterns.map(({group})=>group.scale.x),1);
  geometry.setAttribute("position",positions);
  geometry.setAttribute("lampSize",sizes);
  const heat={value:0},viewport={value:1};
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{heat,viewport},
    vertexShader:`attribute float lampSize;uniform float heat,viewport;varying float bright;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;gl_Position.z-=.032;
        gl_PointSize=clamp(lampSize*viewport*abs(projectionMatrix[1][1])/max(1.,-eye.z),4.,144.);
        bright=(.21+heat*.095)*(1.-smoothstep(7.,85.,-eye.z));
      }`,
    fragmentShader:`varying float bright;
      void main(){
        float radius=length(gl_PointCoord-.5)*2.;
        float soft=exp(-radius*radius*5.9)*(1.-smoothstep(.80,1.,radius));
        gl_FragColor=vec4(1.,.53,.25,soft*bright);
        #include <colorspace_fragment>
      }`});
  const halo=new T.Points(geometry,material),area=new T.Vector4();
  halo.userData={geometry:true,material:true};halo.renderOrder=3;
  halo.onBeforeRender=renderer=>{viewport.value=renderer.getCurrentViewport(area).w;};
  root.add(halo);
  return {halo,heat};
}

function awning(stand,cloth,braid,clock,wind) {
  const position=[],uv=[],indices=[],across=45,down=18;
  for(let i=0;i<=across;i++)for(let j=0;j<=down;j++){
    const u=i/across,v=j/down,x=(u-.5)*3.82,roof=Math.min(v/.76,1);
    const pleat=(.017*Math.cos(u*TAU*7)+.013*Math.sin(u*TAU*13))*Math.sin(roof*PI*.92);
    const lip=smooth(.76,1.,v),scallop=.073*Math.sin(u*PI*8)**2;
    position.push(x,2.55-.20*roof+Math.sin(roof*PI)*.32+pleat-lip*(.238+scallop),2.48*roof-1.186+lip*.126);
    uv.push(u,v);
    if(i<across&&j<down){
      const a=i*(down+1)+j,b=a+down+1;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const weave={value:new T.Color(braid)};
  const bend=shader=>{
    shader.uniforms.clock=clock;
    shader.uniforms.marketWind=wind;
    shader.vertexShader="uniform float clock;uniform vec4 marketWind;varying vec2 clothUV;\n"+
      shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        clothUV=uv;
        vec2 world=(modelMatrix*vec4(position,1.)).xz,drift=(world-marketWind.xy)*vec2(.44,.58);
        float force=marketWind.z*exp(-dot(drift,drift));
        float lip=smoothstep(.51,1.,uv.y);
        float flutter=sin(clock*1.81+position.x*2.56)*.029*marketWind.w;
        float wave=sin(clock*9.3+position.x*4.6)*.11+.14;
        transformed.y+=(flutter+force*wave)*lip;
        transformed.z+=force*sin(clock*12.1+position.x*4.19)*.19*lip*lip;
      `);
  };
  const fabric=new T.MeshStandardMaterial({color:cloth,side:T.DoubleSide,roughness:.83});
  fabric.customProgramCacheKey=()=>"market-woven-awning";
  fabric.onBeforeCompile=shader=>{
    bend(shader);shader.uniforms.braid=weave;
    shader.fragmentShader="uniform vec3 braid;varying vec2 clothUV;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 uv=clothUV;
      float grain=sin(uv.x*785.)*sin(uv.y*561.)*.068;
      float panels=.7+.18*sin(uv.x*25.)+.12*sin(uv.x*51.+uv.y*.7);
      float borders=smoothstep(.89,.922,uv.x)+1.-smoothstep(.078,.11,uv.x);
      float hem=(smoothstep(.866,.872,uv.y)-smoothstep(.888,.896,uv.y))*.84+smoothstep(.974,.989,uv.y)*.86;
      float stitches=(1.-smoothstep(.016,.038,abs(uv.y-.797)))*pow(max(0.,sin(uv.x*391.)),4.)*.51;
      float seam=(1.-smoothstep(.008,.024,abs(sin(uv.x*25.1327))))*.37;
      float diamond=1.-smoothstep(.035,.081,abs(abs(fract(uv.x*8.)-.5)+abs(uv.y-.934)*8.-.26));
      diffuseColor.rgb*=panels+grain+.14;
      diffuseColor.rgb=mix(diffuseColor.rgb,braid,clamp(borders*.72+hem+stitches+seam+diamond*.53,0.,1.));
    `);
  };
  const shadow=new T.MeshDepthMaterial({side:T.DoubleSide,depthPacking:T.RGBADepthPacking});
  shadow.customProgramCacheKey=()=>"market-woven-awning-depth";shadow.onBeforeCompile=bend;
  const shade=new T.Mesh(geometry,fabric);
  shade.customDepthMaterial=shadow;
  shade.castShadow=shade.receiveShadow=true;
  shade.userData={geometry:true,material:true};stand.add(shade);
}

function stall(root,height,x,z,yaw,random,[cloth,edge],clock,wind){
  const stand=joint(root,x,height(x,z),z);
  stand.rotation.y=yaw;
  const {add,flush}=batches(stand);
  add("box",0,.09,0,3.69,.174,2.40,"#7a716b",{finish:"stone"});
  for(const sx of [-1,1])for(const sz of [-1,1]){
    add("box",sx*1.67,1.24,sz*1.05,.187,2.43,.19,cedar,{finish:"wood"});
    add("box",sx*1.67,.25,sz*1.05,.245,.24,.237,iron,{finish:"wood"});
    add("box",sx*1.67,2.22,sz*1.05,.328,.253,.278,copper,{finish:"wood",tilt:sx*.12});
  }
  add("box",0,.66,.56,3.20,1.06,.83,"#6a4a44",{finish:"wood"});
  add("box",0,1.234,.54,3.60,.155,1.00,"#9c6a56",{finish:"wood"});
  for(let i=0;i<11;i++){
    add("box",(i-5)*.29,.657,.998,.256,.978,.054,i%3?"#6a4b45":"#7d5448",{finish:"wood"});
    add("box",(i-5)*.29,.63,-1.04,.263,1.055,.084,i%2?"#6c4745":"#56384a",{finish:"wood"});
  }
  awning(stand,cloth,edge,clock,wind);
  const foods=["#e6a560","#ae675e","#6e7760","#b98d60","#cb9369","#c2ae80"];
  for(let i=0;i<foods.length;i++){
    const sx=(i-2.5)*.52,depth=.42+random()*.30;
    add("bowl",sx,1.37,depth,.435,.149,.37,i%2?"#8e6948":"#86717d",{finish:"stone"});
    for(let j=0;j<8;j++){
      const a=j*2.399,r=.034+random()*.121;
      add("orb",sx+Math.sin(a)*r,1.435+random()*.083,depth+Math.cos(a)*r,.091,.083,.091,foods[i],{shadow:false});
    }
  }
  add("box",1.03,1.06,-.87,1.33,.11,.49,"#824f4b",{finish:"wood"});
  for(let i=0;i<3;i++){
    const sx=.63+i*.40;
    add("sphere",sx,1.33,-.84,.329,.43,.33,i%2?"#8c7570":"#9d6b56",{finish:"stone"});
    add("disk",sx,1.54,-.84,.19,.074,.21,copper,{finish:"stone"});
  }
  for(const side of [-1,1]){
    add("trunk",side*1.4,1.87,1.071,.021,.39,.022,iron,{shadow:false,finish:"wood"});
    add("orb",side*1.4,1.72,1.071,.241,.30,.241,"#ed9d65",{finish:"glow",shadow:false});
    add("disk",side*1.4,1.86,1.071,.187,.061,.198,iron,{finish:"metal"});
  }
  add("box",-.56,1.995,-.99,.459,.332,.157,"#b18a65",{finish:"wood"});
  add("box",-.56,2.026,-.891,.418,.282,.043,"#ddc091",{finish:"fabric"});
  for(let row=0;row<3;row++)add("box",-.568,1.958+row*.050,-.862,.20+row*.047,.019,.016,copper,{shadow:false});
  flush();
}

function kitchenHouse(root,add,height,x,z,width){
  const y=height(x,z);
  add("box",x,y+.13,z,width+.23,.287,2.94,"#65555b",{finish:"stone"});
  add("box",x,y+1.32,z,width,2.39,2.73,"#69525b",{finish:"wood"});
  const roof=joint(root,x,y+.18,z);
  roof.scale.set(width/6.93,.74,.81);
  curvedTileRoof(roof,["#4e526e","#2b2b46","#697686"],["#615262","#93636a","#776c7b"],true);
  const face=z+1.387;
  add("box",x,y+.29,face,width,.158,.152,copper,{finish:"wood"});
  add("box",x,y+2.32,face,width,.194,.176,cedar,{finish:"wood"});
  for(let i=0;i<5;i++){
    const px=x+(i-2)*width*.19;
    add("box",px,y+1.33,face,.132,2.04,.101,iron,{finish:"wood"});
    if(i===4)continue;
    const panel=px+width*.092;
    add("box",panel,y+1.53,face+.084,width*.154,.89,.081,i%3?"#d8a064":"#9e796e",{finish:"glow",shadow:false});
    for(const offset of [-.35,0,.35]){
      add("box",panel+offset*width*.15,y+1.53,face+.134,.036,.907,.047,cedar,{finish:"wood"});
      add("box",panel,y+1.53+offset,face+.137,width*.153,.042,.040,cedar,{finish:"wood"});
    }
  }
}

function marketGate(root,add,height){
  const z=-27.2,y=height(0,z);
  for(const side of [-1,1]){
    add("box",side*2.92,y+1.91,z,.362,3.67,.391,cedar,{finish:"wood"});
    add("disk",side*2.92,y+.224,z,.668,.38,.641,"#86757d",{finish:"stone"});
    for(let i=0;i<3;i++)add("box",side*2.92,y+3.41+i*.134,z,.51+i*.31,.112,.4+i*.19,i%2?copper:"#5d756f",{finish:"wood"});
  }
  add("box",0,y+3.57,z,6.5,.29,.47,iron,{finish:"wood"});
  add("box",0,y+3.53,z+.26,5.84,.094,.13,copper,{finish:"metal"});
  for(let i=0;i<17;i++){
    const x=(i-8)*.336;
    add("box",x,y+3.43,z+.292,.186,.14,.078,i%3?"#75857a":"#b8735b",{finish:"wood"});
  }
  const roof=joint(root,0,y+.52,z);
  roof.scale.set(1,.82,.78);
  curvedTileRoof(roof,["#4c5d77","#27283e","#7c879a"],["#645369","#975d57","#6b7287"]);
  add("box",0,y+3.13,z+.25,1.14,.38,.119,"#403d55",{finish:"wood"});
  add("disk",0,y+3.13,z+.33,.212,.055,.212,"#d7a575",{pitch:PI/2,finish:"metal"});
}

function marketMotes(root,clock){
  const random=seeded(714132),dots=[],offset=[],shape=new T.BufferGeometry();
  for(let i=0;i<62;i++){
    dots.push((random()-.5)*10,-.3+random()*4.3,-3.5-random()*26);
    offset.push(random(),random());
  }
  shape.setAttribute("position",new T.Float32BufferAttribute(dots,3));
  shape.setAttribute("seed",new T.Float32BufferAttribute(offset,2));
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock},
    vertexShader:`uniform float clock;attribute vec2 seed;varying float shine;
      void main(){float flow=fract(clock*(.06+seed.y*.09)+seed.x);shine=pow(sin(flow*3.14159),2.)*(.24+seed.y*.54);
        vec3 p=position+vec3(sin(seed.x*43.+flow*3.2)*flow*1.3,flow*.97+sin(seed.y*18.+clock)*.26,flow*.73);
        vec4 eye=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp((34.+seed.y*27.)/max(1.3,-eye.z),1.,10.);
        gl_Position=projectionMatrix*eye;}`,
    fragmentShader:`varying float shine;void main(){
        float fade=1.-smoothstep(.09,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.69,.39,fade*shine*.64);
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Points(shape,material);mesh.userData={geometry:true,material:true};root.add(mesh);
  return mesh;
}

export function marketCourt(root,height,stalls){
  const court=joint(root,0,0,0),{add,flush}=batches(court),random=seeded(23719);
  const clock={value:0},wind={value:new T.Vector4()},lights=[];
  streetPaving(court,height,clock,wind);
  const mist=marketMotes(court,clock);
  const {lanterns,palettes,halos}=paperLamps(court,add,height,clock,random);
  for(const [i,[,x,z]] of stalls.entries()){
    stall(court,height,x,z,-Math.sign(x)*.22,random,i%2?["#795d72","#bb8b7c"]:["#526e72","#b48564"],clock,wind);
  }
  for(const [x,z,yaw,a,b] of [[-5.57,-15.7,.17,"#8a606e","#a87988"],[5.69,-15.52,-.15,"#635978","#b3866b"],
    [-5.8,-21.4,.16,"#675f74","#ae8074"],[5.54,-22.7,-.13,"#7c586b","#bd8e77"]]){
    stall(court,height,x,z,yaw,random,[a,b],clock,wind);
  }
  for(const [x,z,w] of [[-9.59,-18.9,4.74],[8.83,-18.9,4.81],[-9.4,-25.8,5.91],[8.35,-27.7,6.93],
    [-4.88,-30.9,5.22],[4.47,-31.8,5.51],[11.95,-26.7,5.42],[-12.02,-32.7,7.11]]){
    kitchenHouse(court,add,height,x,z,w);
  }
  marketGate(court,add,height);
  for(const side of [-1,1])for(let i=0;i<21;i++){
    const z=3-i*1.45,x=side*(streetWidth(z)+.15),y=height(x,z);
    add("box",x,y+.095,z,.24,.19,1.42,i%3?"#776e76":"#8f7a7f",{finish:"stone"});
    if(i%5!==1)continue;
    for(let j=0;j<3;j++){
      const sx=x+side*(.69+j*.42),sz=z+random()*.27;
      add("box",sx,y+.26,sz,.51,.49,.48,j%2?"#815b4c":"#654641",{finish:"wood",turn:random()*.27});
      add("box",sx,y+.53,sz,.55,.074,.53,"#9e7157",{finish:"wood"});
    }
  }
  flush();
  for(const [i,[x,z]] of [[-3.1,-9.1],[3.6,-12.75],[-3.36,-16.6],[2.9,-21.4]].entries()){
    const light=new T.PointLight(i%2?"#ffd1a0":"#ffad75",15,8.7,1.7);
    light.position.set(x,2.74,z);court.add(light);lights.push(light);
  }
  let pulse=0,breathe=false;
  return {time:clock,dispose(){court.traverse(node=>node.customDepthMaterial?.dispose());},
    get report(){return {lanterns:lanterns.length,pulse,wind:wind.value.z,awnings:stalls.length+4};},update(quality,_scale,frame){
    if(frame.still)clock.value=0;
    const effect=frame.fx?.effect==="lanternGust"&&!frame.still,age=effect?frame.time-frame.fx.time:0;
    pulse=effect?smooth(.08,.32,age)*(1-smooth(.53,1.02,age)):0;
    breathe=quality!=="light"&&!frame.still;
    mist.visible=quality!=="light"&&!frame.still;
    halos.halo.visible=quality!=="light";
    halos.heat.value=pulse;
    for(const paper of palettes)paper.uniforms.heat.value=pulse;
    for(const [i,light] of lights.entries())light.intensity=14.5+1.17*Math.sin(clock.value*4.82+i)+.34*Math.cos(clock.value*11.2+i*2)+pulse*(i===1?5.7:2.3);
  },react(track,frame){
    const gust=track&&!frame.still?track:null;
    wind.value.set(gust?.x??0,gust?.z??0,gust?.power??0,Number(breathe));
    for(const {group,pull,phase} of lanterns){
      const distance=gust?Math.hypot((group.position.x-gust.x)*.76,group.position.z-gust.z):0;
      const push=gust?gust.power*Math.exp(-distance*distance*.14):0;
      const flutter=breathe?Math.sin(clock.value*.98+phase):0;
      const bob=Math.cos(clock.value*14+phase*.28);
      group.rotation.z=flutter*.044-push*(gust?.dx??0)*.42+push*bob*.13;
      group.rotation.x=push*((gust?.dz??0)*.53+bob*.08);
      pull.rotation.x=flutter*.16+push*(.25+bob*.24);
    }
  }};
}
