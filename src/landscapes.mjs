import * as T from "three";
import { TAU, PI, smooth, mat, put, joint, batches, seeded } from "./visual.mjs";

export const ART = {
  village:{sky:"#66b0d3",horizon:"#d7e5bd",ground:"#729954",stone:"#dac098",sun:"#fff2d2",shade:"#a2c9e1",fog:84,light:2.64,ambient:2.05},
  forest:{sky:"#5da3b0",horizon:"#c4ddad",ground:"#527c50",stone:"#b8a78a",sun:"#ffe6ab",shade:"#94d5c2",fog:50,light:2.66,ambient:1.67},
  forge:{sky:"#9c696e",horizon:"#ffcb9b",ground:"#a26c53",stone:"#bc9474",sun:"#ffd7a1",shade:"#b8a9d0",fog:64,light:2.75,ambient:1.63},
  pier:{sky:"#5bafce",horizon:"#ccecf0",ground:"#a2aa69",stone:"#d9bf88",sun:"#fff0d4",shade:"#9bd2ea",fog:77,light:2.75,ambient:1.95},
  market:{sky:"#383760",horizon:"#d78c8c",ground:"#70677b",stone:"#b39b87",sun:"#ffd79d",shade:"#9395da",fog:62,light:1.77,ambient:1.66},
  valley:{sky:"#6797bb",horizon:"#dfe6d8",ground:"#6e9b83",stone:"#aabad0",sun:"#f2ead2",shade:"#aacde9",fog:69,light:2.35,ambient:1.88},
  garden:{sky:"#8b83b7",horizon:"#f4c8b4",ground:"#8d9d60",stone:"#d5b18c",sun:"#fce2b7",shade:"#b9b7de",fog:68,light:2.47,ambient:1.94},
  castle:{sky:"#243f62",horizon:"#67749e",ground:"#39484e",stone:"#9f8c67",sun:"#e6d9bb",shade:"#97acda",fog:76,light:2.28,ambient:1.44},
  ridge:{sky:"#738caf",horizon:"#edba8e",ground:"#9e8c52",stone:"#d1a886",sun:"#ffe3ad",shade:"#c0bfd6",fog:85,light:2.85,ambient:1.60,grass:["#b29354","#c6ab68","#937b49","#b8a26e"]},
  jangyard:{sky:"#3c355f",horizon:"#c17b7e",ground:"#715854",stone:"#ad8374",sun:"#ffcb9c",shade:"#abb0df",fog:65,light:2.04,ambient:1.57,grass:["#805c59","#a46c62","#95736d","#76697b"]},
  observatory:{sky:"#18274b",horizon:"#5a779a",ground:"#3d5676",stone:"#8296a9",sun:"#c5ecff",shade:"#97baff",fog:72,light:2.04,ambient:1.78,grass:["#5d819b","#537891","#577981","#668591"]}
};

export function heightAt(field,x,z) {
  if (field.id==="castle") return 0;
  const ripple=Math.sin(x*.23)*.20+Math.cos((z+1)*.18+x*.074)*.14;
  const hill=(Math.sin(x*.16+z*.15)*1.17+Math.cos(z*.27)*.64)*smooth(14,33,Math.abs(x));
  const back=(Math.sin(z*.17+x*.20)*1.12+1.01)*smooth(18,38,-z);
  const rise=field.tier ? smooth(6,27,-z)*(field.id==="ridge"?2.0:field.id==="observatory"?1.15:.48) : 0;
  return ripple+hill+back+rise;
}

function trailDistance(field,x,z) {
  if(!field.route) return Math.abs(x-Math.sin((z+5)*.19)*1.35);
  let nearest=Infinity;
  for(let i=1;i<field.route.length;i++) {
    const [ax,az]=field.route[i-1], [bx,bz]=field.route[i];
    const dx=bx-ax, dz=bz-az;
    const along=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    nearest=Math.min(nearest,Math.hypot(x-ax-dx*along,z-az-dz*along));
  }
  return nearest;
}

export function dreamSky(art) {
  const g=new T.SphereGeometry(150,24,16);
  const m=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{ top:{value:new T.Color(art.sky)},low:{value:new T.Color(art.horizon)},sun:{value:new T.Color(art.sun)}},
    vertexShader:"varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader:[
      "uniform vec3 top;uniform vec3 low;uniform vec3 sun;varying vec3 vDir;",
      "void main(){vec3 d=normalize(vDir);vec3 c=mix(low,top,smoothstep(-.14,.39,d.y));",
      "float s=max(0.,dot(d,normalize(vec3(-.63,.42,-.65))));",
      "c=mix(c,sun,pow(s,15.)*.24);c+=sun*pow(s,370.)*.65;gl_FragColor=vec4(c,1.);",
      "#include <tonemapping_fragment>",
      "#include <colorspace_fragment>",
      "}"
    ].join("\n")
  });
  const world=new T.Mesh(g,m);
  world.renderOrder=-40;
  world.frustumCulled=false;
  world.userData={geometry:true,material:true};
  return world;
}

function earth(group, field, art) {
  const mesh=new T.PlaneGeometry(160,150,100,96);
  mesh.rotateX(-PI/2);
  mesh.translate(0,0,-22);
  const pos=mesh.getAttribute("position");
  const tint=[];
  const dirt=new T.Color(art.stone);
  const base=new T.Color(art.ground);
  const light=new T.Color("#b5bb76");
  const shade=new T.Color("#385a52");
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i), z=pos.getZ(i);
    pos.setY(i,heightAt(field,x,z)-.028);
    const track=trailDistance(field,x,z);
    const route=1-smooth(1.44,3.13,track);
    const other=field.id==="pier" ? smooth(4,19,x)*.53 : 0;
    const value=.55+.16*Math.sin(x*.53+z*.39)+.14*Math.cos(x*.22-z*.73)+.05*Math.sin(x*2.93+z*2.18);
    const color=base.clone().lerp(value>.53?light:shade,Math.abs(value-.53)*.64).lerp(dirt,Math.max(route*.93,other));
    tint.push(color.r,color.g,color.b);
  }
  mesh.setAttribute("color",new T.Float32BufferAttribute(tint,3));
  mesh.computeVertexNormals();
  const material=mat("#ffffff","stone").clone();
  material.vertexColors=true;
  material.map=null;
  const ground=new T.Mesh(mesh,material);
  ground.receiveShadow=true;
  ground.userData={geometry:true,material:true};
  group.add(ground);
}

function water(group,x,y,z,w,d,palette) {
  const geom=new T.CircleGeometry(.5,64);
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0}, base:{value:new T.Color(palette[0])},foam:{value:new T.Color(palette[1])}},
    polygonOffset:true,polygonOffsetFactor:-3,
    vertexShader:"varying vec2 t; varying vec3 pWorld; void main(){t=uv;vec4 p=modelMatrix*vec4(position,1.);pWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader:[
      "uniform float time;uniform vec3 base;uniform vec3 foam;varying vec2 t;varying vec3 pWorld;",
      "void main(){vec2 p=pWorld.xz;float wave=sin(p.x*1.16+p.y*2.2+sin(p.x*2.0-time*.62)*.62-time*1.2);",
      "float peaks=smoothstep(.82,1.0,wave)*smoothstep(.27,.70,sin(p.x*1.84-p.y*.52+time*.69));",
      "float edges=smoothstep(.445,.498,distance(t,vec2(.5)));float s=sin(p.y*.59+p.x*.33-time*.42)*.13+.28;",
      "vec3 c=mix(base,foam,s+peaks*.33+edges*.25);gl_FragColor=vec4(c,1.);",
      "#include <tonemapping_fragment>",
      "#include <colorspace_fragment>",
      "}"
    ].join("\n")
  });
  const mesh=new T.Mesh(geom,material);
  mesh.position.set(x,y,z);
  mesh.rotation.x=-PI/2;
  mesh.scale.set(w,d,1);
  mesh.userData={geometry:true,material:true};
  group.add(mesh);
  return material.uniforms.time;
}

function architecture(add,field,art,x,z,type,scale=1) {
  const base=heightAt(field,x,z), width=3.42*scale;
  const post="#75473b",cream="#e5cfa0";
  const roof=type==="forge"?"#895047":type==="stall"?"#a04f62":"#3c6270";
  const call=(shape,sx,y,sz,w,h,d,color,options)=>add(shape,x+sx*scale,base+y*scale,z+sz*scale,w*scale,h*scale,d*scale,color,options);
  const box=(sx,y,sz,w,h,d,color,finish="wood")=>call("box",sx,y,sz,w,h,d,color,{finish});
  box(0,.21,0,3.70,.43,3.33,"#928471","stone");
  if(type==="stall") {
    for(const dx of [-1.52,1.52]) for(const dz of [-1.04,1.04]) box(dx,1.31,dz,.13,2.32,.14,post);
    box(0,1.06,.42,3.42,.16,1.33,post);
    box(0,.60,.57,2.99,.89,.94,"#a57353");
    for(let i=0;i<8;i++) {
      const stripe=i%2?"#ecc885":roof;
      call("box",(i-3.5)*.45,2.30,.17,.452,.11,2.92,stripe,{pitch:-.15,finish:"fabric"});
      call("box",(i-3.5)*.45,2.07,1.60,.436,.23,.052,stripe,{finish:"fabric"});
    }
    for(const dx of [-1.02,-.36,.33,.98]) call("bowl",dx,1.22,.51,.46,.20,.43,"#c77f55",{finish:"stone"});
    return;
  }
  box(0,1.17,0,3.42,1.96,2.85,cream,"stone");
  for(const dx of [-1.65,-.54,.54,1.65]) box(dx,1.22,1.465,.115,1.95,.13,post);
  box(0,.43,1.463,3.51,.18,.13,post);
  box(0,1.99,1.47,3.56,.21,.18,post);
  for(const dx of [-.98,.96]) {
    box(dx,1.32,1.492,.69,.75,.094,"#564b45");
    box(dx,1.34,1.551,.54,.58,.031,"#eec486","glow");
    box(dx,1.34,1.578,.045,.59,.038,post);
    box(dx,1.34,1.581,.56,.041,.043,post);
  }
  box(0,.99,1.484,.79,1.21,.12,"#795044");
  box(.21,1.02,1.563,.061,.072,.052,"#e1b571","metal");
  for(const s of [-1,1]) {
    call("box",0,2.38,s*.82,4.12,.16,2.0,roof,{pitch:s*.46,finish:"stone"});
    call("box",0,2.032,s*1.69,4.27,.13,.21,"#487484",{finish:"stone"});
    for(let i=0;i<18;i++) {
      call("rail",(i-8.5)*.22,2.38,s*.87,.062,1.93,.058,i%2?roof:"#739998",{pitch:PI/2+s*.46,finish:"stone"});
    }
  }
  call("rail",0,2.85,0,.19,width*1.20/scale,.16,"#263e4e",{tilt:PI/2,finish:"stone"});
  if(type==="forge") {
    box(.95,3.22,-.46,.63,2.48,.58,"#783f3a","stone");
    box(.95,4.48,-.46,.82,.19,.74,"#4f3841","stone");
    box(.95,4.61,-.46,.59,.09,.53,"#df9a5f","glow");
  }
}

function tree(add,field,art,x,z,size,color,style,twist) {
  const base=heightAt(field,x,z);
  add("trunk",x,base+size*.32,z,size*.218,size*.69,size*.23,"#775244",{finish:"wood",tilt:.07});
  if(style==="fir") {
    for(let i=0;i<4;i++) {
      const factor=1-i*.164;
      add("cone",x+Math.sin(twist+i)*.08,base+size*(.55+i*.154),z,size*factor,size*.57,size*factor,i===0?color:field.trees,{turn:twist+i*.38});
    }
  } else {
    for(let i=0;i<8;i++) {
      const a=i*2.399+twist;
      const radius=i===0?.01:size*(i%2?.21:.29);
      const h=base+size*(.71+(i%3)*.086);
      add(i%3===0?"orb":"rock",x+Math.cos(a)*radius,h,z+Math.sin(a)*radius,size*.63,size*.59,size*.62,i%3===0?art.ground:color,{turn:a});
    }
  }
}

function lamp(add, field, art, x,z,y=heightAt(field,x,z),h=1.46) {
  add("trunk",x,y+h*.46,z,.13,h*.92,.13,"#7a5743",{finish:"wood"});
  add("box",x,y+h-.19,z,.45,.34,.45,"#7c5642",{finish:"wood"});
  add("box",x,y+h-.16,z,.367,.23,.368,art.sun,{finish:"glow",shadow:false});
  add("roof",x,y+h+.066,z,.48,.29,.48,"#664e4e",{turn:PI*.25});
}

function petals(add,field, x,z,rand,color,count=9) {
  for(let i=0;i<count;i++) {
    const dx=(rand()-.5)*2.3,dz=(rand()-.5)*2.1;
    const y=heightAt(field,x+dx,z+dz), h=.13+rand()*.37;
    add("trunk",x+dx,y+h*.5,z+dz,.035,h,.03,"#4f704a",{shadow:false});
    add("sphere",x+dx,y+h,z+dz,.19,.092,.17,color,{shadow:false});
  }
}

export function outdoor(root,field,art) {
  const batch=batches(root);
  const add=batch.add;
  const rand=seeded(field.name.charCodeAt(0)*117);
  const grass=art.grass??["#94ac66","#70944e","#5e8b50","#85a85d"];
  const randColor=() => grass[(rand()*grass.length)|0];
  const waterClocks=[];
  const obstacles=[];
  const landmarks=[];
  earth(root,field,art);
  for(let i=0;i<32;i++) {
    const x=-72+i*4.8+rand()*3;
    const z=-40-rand()*27,h=6+rand()*16;
    const tint=field.id==="forge"?"#8a5b5a":field.id==="pier"?"#6f9db3":i%2?"#5d7a77":"#698c85";
    add("orb",x,h*.09+heightAt(field,x,z)-2.4,z,14+rand()*18,h,13+rand()*9,tint,{turn:rand()*TAU,shadow:false});
  }
  for(let i=0;i<88;i++) {
    const x=(rand()<.5?-1:1)*(16+rand()*31),z=18-rand()*74;
    if(field.id==="pier"&&x>0) continue;
    if(field.id==="market"&&Math.abs(z)<22&&Math.abs(x)<26) continue;
    tree(add,field,art,x,z,1.9+rand()*4.8,field.id==="garden"&&i%5===0?"#d393a8":field.trees,i%3===0?"fir":"oak",rand()*TAU);
  }
  for(let i=0;i<2900;i++) {
    const x=(rand()-.5)*51,z=14-rand()*53;
    if(trailDistance(field,x,z)<2.33 || (field.id==="pier"&&x>6.9)
      || field.props.some(([kind,px,pz,w,d])=>kind==="pond"&&Math.abs(x-px)<w*.53&&Math.abs(z-pz)<d*.53)) continue;
    const y=heightAt(field,x,z);
    const base=(field.id==="forest"?1.30:field.id==="market"?.61:1)*(.10+rand()*.43);
    add("dart",x,y,z,.36+rand()*.41,base,.90,randColor(),{turn:rand()*TAU,finish:"herb",shadow:false});
  }
  for(let i=0;i<129;i++) {
    const z=14-rand()*38,x=(rand()-.5)*5.6;
    if(rand()<.45 || (field.tier && trailDistance(field,x,z)>3.3)) continue;
    const y=heightAt(field,x,z),c=rand();
    add("pebble",x,y-.022,z,.17+c*.35,.075+c*.064,.16+c*.36,art.stone,{turn:rand()*TAU,shadow:false});
  }
  for(const [kind,x,z,w,d] of field.props) {
    const base=heightAt(field,x,z);
    switch (kind) {
      case "house":case "forge":case "stall":
        architecture(add,field,art,x,z,kind);
        obstacles.push([x,base+.15,z,1.86,1.64,2.67]);
        break;
      case "tree":case "blossom":
        tree(add,field,art,x,z,3.8+rand()*1.6,kind==="blossom"?"#d98fae":field.trees,"oak",rand()*TAU);
        break;
      case "grove":
        for(let i=0;i<6;i++) tree(add,field,art,x+(rand()-.5)*4.4,z+(rand()-.5)*3.6,3.8+rand()*2.8,field.trees,
          field.id==="forest"&&i%2===0?"fir":"oak",rand()*TAU);
        break;
      case "rock":
        add("rock",x,base+.54,z,1.58,1.14,1.45,field.id==="forge"?"#926855":"#87958c",{turn:rand()*TAU,finish:"stone"});
        add("rock",x+.29,base+.13,z+.44,.62,.38,.63,art.ground,{turn:rand()*TAU});
        break;
      case "pond":
        add("disk",x,base-.17,z,w+.74,.28,d+.71,"#a7aa7b",{finish:"stone"});
        waterClocks.push(water(root,x,base+.175,z,w,d,["#317584","#82bec2"]));
        break;
      case "lantern": lamp(add,field,art,x,z); break;
      case "flowers": petals(add,field,x,z,rand,field.id==="garden"?"#f6b2bb":"#f2d890",16); break;
      case "mushrooms":
        for(let i=0;i<8;i++) {
          const X=x+(rand()-.5)*2.6,Z=z+(rand()-.5)*2.4;
          const y=heightAt(field,X,Z),size=.18+rand()*.64;
          add("trunk",X,y+size*.33,Z,size*.26,size*.68,size*.26,"#d8bd92");
          add("sphere",X,y+size*.66,Z,size,size*.45,size,i%2?"#b86e83":"#b77d65");
        }
        break;
      case "pier":
        for(let i=0;i<10;i++) add("box",x,base+.18,z+(i-4.5)*.38,3.65,.19,.35,i%2?"#a87757":"#ca9d69",{finish:"wood"});
        for(const side of [-1,1]) for(const offset of [-1.7,1.7]) add("trunk",x+side*1.68,base+.28,z+offset,.26,.82,.25,"#735c4c",{finish:"wood"});
        break;
      case "garden":
        add("box",x,base+.11,z,2.70,.22,2.46,"#936c55",{finish:"wood"});
        for(let row=0;row<3;row++) petals(add,field,x,z+(row-1)*.54,rand,["#f5ac81","#c8d58a","#d48da4"][row],9);
        break;
      case "fence":
        for(let i=0;i<4;i++) add("box",x+(i-1.5)*.78,base+.40,z,.14,.89,.16,"#805e4c",{finish:"wood"});
        add("box",x,base+.51,z,2.72,.11,.13,"#ab825d",{finish:"wood"});
        break;
      case "ridgeGrass":
        for(let i=0;i<52;i++) {
          const px=x+(rand()-.5)*6, pz=z+(rand()-.5)*3.5;
          add("dart",px,heightAt(field,px,pz),pz,.43,.45+rand()*.76,.63,randColor(),{finish:"herb",turn:rand()*TAU,shadow:false});
        }
        break;
      case "ridgeCliff":
        for(let i=0;i<7;i++) {
          const px=x+(i-3)*.84,pz=z+(rand()-.5)*4,size=2+rand()*3.4;
          add("rock",px,heightAt(field,px,pz)+size*.27,pz,1.9+rand()*1.5,size,2.2,field.id==="observatory"?"#596e89":"#8a7c76",{turn:rand()*TAU,finish:"stone"});
        }
        break;
      case "ridgeArch":
        for(const side of [-1,1]) {
          add("box",x+side*2.3,base+.29,z,1.0,.58,1.04,"#a99a91",{finish:"stone"});
          add("trunk",x+side*2.3,base+1.86,z,.50,3.3,.5,"#724f47",{finish:"wood"});
          lamp(add,field,art,x+side*3.5,z+.75);
        }
        add("box",x,base+3.38,z,5.43,.45,.57,"#754d46",{finish:"wood"});
        add("roof",x,base+3.80,z,5.52,.57,1.69,"#46636e",{finish:"stone"});
        add("jewel",x,base+2.90,z,.33,.43,.33,"#ffd292",{finish:"glow",shadow:false});
        break;
      case "jarCourt":
        add("disk",x,base+.06,z,5.3,.16,4.0,"#9a7774",{finish:"stone"});
        for(let i=0;i<7;i++) {
          const angle=i*.89, size=i===0?1.05:.54+rand()*.45;
          const px=x+Math.cos(angle)*(i===0?0:1.8),pz=z+Math.sin(angle)*(i===0?0:1.48);
          const h=heightAt(field,px,pz)+.15;
          add("sphere",px,h+size*.48,pz,size,size*.9,size,i%2?"#885944":"#664a5c",{finish:"stone"});
          add("disk",px,h+size*.86,pz,size*.64,size*.115,size*.64,"#b58063",{finish:"metal"});
          add("disk",px,h+size*.96,pz,size*.82,size*.09,size*.82,"#805347",{finish:"stone"});
          if(i===0) add("jewel",px,h+.57,pz+.53,.16,.22,.047,"#f2ca9e",{finish:"glow",shadow:false});
        }
        break;
      case "starPlinth":
        add("disk",x,base+.16,z,2.65,.32,2.65,"#61778b",{finish:"stone"});
        add("disk",x,base+.33,z,1.75,.13,1.75,"#92aebe",{finish:"metal"});
        add("trunk",x,base+.59,z,.4,.52,.4,"#485c78",{finish:"stone"});
        add("jewel",x,base+1.03,z,.3,.49,.3,"#b2ddee",{finish:"glow",shadow:false});
        break;
      case "starGate":
        add("disk",x,base+.05,z,11.7,.24,8.8,"#657e98",{finish:"stone"});
        add("disk",x,base+.17,z,8.9,.14,7.2,"#a29492",{finish:"metal"});
        for(const side of [-1,1]) {
          add("box",x+side*3.45,base+1.47,z,1.24,2.95,1.35,"#63738d",{finish:"stone"});
          add("jewel",x+side*3.45,base+3.30,z,.51,.82,.51,"#bad9fb",{finish:"glow",shadow:false});
          add("box",x+side*2.07,base+.035,z+3.8,.16,.07,4.3,"#d1b891",{finish:"metal",shadow:false});
        }
        for(let i=0;i<3;i++) add("ring",x,base+3.6,z-.24,5.15-i*.31,5.15-i*.31,1.6,i%2?"#9bd5f0":"#dfb980",{turn:i===1?.9:i===2?-.9:0,pitch:i*.28,finish:"metal",shadow:false});
        add("jewel",x,base+3.59,z-.23,.69,.97,.69,"#bde8fc",{finish:"glow",shadow:false});
        break;
      case "crate":
        add("box",x,base+.33,z,.89,.66,.72,"#b7875b",{finish:"wood",turn:.14});
        for(const offset of [-.27,.26]) add("box",x+offset,base+.34,z+.37,.08,.61,.051,"#d9ae73",{finish:"wood",turn:.14});
        break;
      case "falls":
        for(let i=0;i<7;i++) {
          add("rock",x+(i-3)*1.11,base+2.05+(i%3)*.63,z-.76,2.39,6.8+i%2,3.7,"#7c9191",{finish:"stone",turn:i*.26});
        }
        landmarks.push({kind,x,z,y:base});
        break;
    }
  }
  if(field.id==="village") {
    for(const side of [-1,1]) {
      architecture(add,field,art,side*18,-12,"house",1.2);
      architecture(add,field,art,side*13,-17,"house",1.05);
      lamp(add,field,art,side*2.27,-7.15);
      add("trunk",side*2.14,1.48,-7.48,.35,3.08,.34,"#845847",{finish:"wood"});
    }
    add("box",0,3.04,-7.52,5.44,.25,.42,"#9c6751",{finish:"wood"});
    add("roof",0,3.29,-7.53,4.48,.53,1.22,"#44707b",{turn:PI*.25,finish:"stone"});
    add("jewel",0,2.55,-7.25,.32,.49,.20,"#e9be75",{finish:"glow",shadow:false});
    add("box",-8.35,.22,1.87,3.7,.36,2.01,"#8b8170",{finish:"stone"});
    for(let i=0;i<7;i++) {
      const x=-9.81+(i%4)*.94,z=1.31+Math.floor(i/4)*1.0,h=.59+(i%3)*.18;
      add("sphere",x,.35+h*.49,z,.72,h,.71,i%2?"#956a51":"#77574c",{finish:"stone"});
      add("disk",x,.35+h,z,.48,.092,.47,"#66504b",{finish:"stone"});
      add("bowl",x,.415+h,z,.54,.091,.54,"#95694e",{finish:"stone"});
    }
  } else if(field.id==="pier") {
    waterClocks.push(water(root,25,-.25,-5,43,57,["#377b9b","#aed8dd"]));
    add("bowl",21,.33,-9,2.30,.62,5.0,"#8b5d59",{finish:"wood"});
    add("trunk",21,1.85,-9,.12,2.86,.14,"#775947",{finish:"wood"});
    add("dart",21,1.0,-9.81,1.0,2.07,2.12,"#ead5a0",{turn:PI/2,finish:"herb",shadow:false});
  } else if(field.id==="market") {
    for(const z of [-2,-6.7,-10.8]) for(let i=0;i<11;i++) {
      const x=(i-5)*.85,y=3.99-Math.cos((i-5)*.28)*.6;
      add("sphere",x,y,z,.225,.29,.229,i%2?"#f5b976":"#ffca88",{finish:"glow",shadow:false});
      add("roof",x,y+.175,z,.235,.073,.238,"#82475b",{turn:PI*.25});
    }
  } else if(field.id==="garden") {
    for(let i=0;i<10;i++) {
      const a=i*TAU/10;
      petals(add,field,Math.cos(a)*4.72,-12+Math.sin(a)*3.3,rand,i%2?"#eba1a7":"#edd093",8);
    }
  } else if(field.id==="forge") {
    for(const vent of field.steam) {
      add("box",0,heightAt(field,0,vent.z)+.025,vent.z,4.51,.10,.61,"#686461",{finish:"metal"});
      for(let i=0;i<13;i++) add("box",(i-6)*.33,.129,vent.z,.118,.075,.50,"#a5927a",{finish:"metal"});
      landmarks.push({kind:"steam",x:vent.x,z:vent.z,y:heightAt(field,vent.x,vent.z)});
    }
  } else if(field.id==="ridge") {
    for(let i=0;i<12;i++) {
      const x=(i-5.5)*1.62,z=-.7+Math.sin(i*.7)*.22;
      add("box",x,heightAt(field,x,z),z,1.19,.09,.24,"#a87c65",{finish:"wood",turn:(i%3-1)*.17});
    }
    for(const x of [-10.6,10.6]) lamp(add,field,art,x,-.39);
  } else if(field.id==="observatory") {
    for(let i=0;i<52;i++) {
      const x=-40+rand()*80,z=-37-rand()*34,y=12+rand()*26,size=.033+rand()*.091;
      add("jewel",x,y,z,size,size,size,i%5?"#b4d6fa":"#f3c897",{finish:"glow",shadow:false});
    }
  }
  batch.flush();
  return { waterClocks, obstacles, landmarks };
}

export function palace(root,layout,art,arena) {
  const {add,flush}=batches(root);
  layout((shape,x,y,z,sx,sy,sz,color,turn=0)=>{
    const finish=shape==="box"||shape==="trunk"||shape==="disk"?"stone":"paint";
    add(shape,x,y,z,sx,sy,sz,color,{turn,finish,shadow:y>.33});
  },arena);
  const waterClocks=[];
  if (!arena) waterClocks.push(water(root,0,-1.57,0,89,85,["#294c63","#719baf"]));
  for (const x of [-1,1]) {
    if(arena) {
      lamp(add,{id:"castle"},art,x*5.75,-4.85,.22,1.19);
      add("box",x*13.05,3.8,-2.05,.62,7.62,13.65,"#495d68",{finish:"stone"});
      add("box",x*12.673,.30,-2.05,.25,.50,13.71,"#708a85",{finish:"stone"});
      add("box",x*12.662,6.47,-2.05,.39,.21,13.71,"#9d9374",{finish:"stone"});
      for(let i=0;i<3;i++) {
        const z=1.8-i*3.76;
        add("trunk",x*12.38,2.77,z,.81,5.29,.83,"#a6ada1",{finish:"stone"});
        add("box",x*12.38,.24,z,1.14,.43,1.14,"#847f69",{finish:"stone"});
        add("box",x*12.38,5.45,z,1.22,.22,1.22,"#c7ad7f",{finish:"stone"});
      }
    } else {
      for(const z of [7.04,-4.83,-13.28]) lamp(add,{id:"castle"},art,x*(z>0?3.25:z<-10?4.96:9.4),z,z<-10?.8:0);
    }
  }
  flush();
  return {waterClocks,obstacles:[],landmarks:[]};
}

export function cloudBank(group,seed,shade) {
  const rand=seeded(seed);
  const bank=joint(group);
  const paint=new T.MeshBasicMaterial({color:new T.Color(shade).lerp(new T.Color("#fff8e9"),.67),transparent:true,opacity:.50,depthWrite:false,fog:true});
  for(let i=0;i<27;i++) {
    const x=rand()*136-67,z=-36-rand()*48,y=10+rand()*12;
    for(let j=0;j<3;j++) put(bank,"orb",x+(j-1)*3.7,y+rand()*.9,z,4+rand()*7,1.0+rand()*1.28,3+rand()*4,paint,{cast:false,receive:false});
  }
  bank.userData.cleanup=()=>paint.dispose();
  return bank;
}
