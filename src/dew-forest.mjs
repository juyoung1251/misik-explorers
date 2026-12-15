import * as T from "three";
import { PI, TAU, batches, joint, mat, put, seeded, smooth } from "./visual.mjs";

export const DEW_ENCOUNTER_Z = -13;
const trail = [[0,16],[.23,8],[-.75,2],[-2.3,-4],[-4.4,-8.9],[-4.95,-13.6],[-6.35,-21.1],[-9.43,-30]];
const treasureTrail = [[-2.3,-4],[-5.9,-5.7],[-8.7,-5.1],[-11,-7.2],[-12.3,-11]];

function walkDistance(x,z,points) {
  let nearest=Infinity;
  for(let i=1;i<points.length;i++) {
    const [ax,az]=points[i-1], [bx,bz]=points[i];
    const dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    nearest=Math.min(nearest,Math.hypot(x-ax-dx*t,z-az-dz*t));
  }
  return nearest;
}

function trailDistance(x,z) {
  return Math.min(walkDistance(x,z,trail),walkDistance(x,z,treasureTrail)*1.42);
}

function waterDist(x,z,pond) {
  return Math.hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz);
}

export function forestHeight(field,x,z) {
  const dist=waterDist(x,z,field.pond);
  const clearing=Math.hypot(x*.57,(z+13)*.42);
  const uneven=.18*Math.sin(x*.61+z*.17)+.18*Math.cos(z*.43-x*.11)+.14*Math.sin(z*.66+x*.36);
  const hillside=(Math.sin(x*.31+z*.12)*.36+.52)*smooth(5,18,Math.abs(x))+
    (Math.cos(z*.19+x*.2)*.50+.47)*smooth(16,37,-z);
  return uneven*(.36+.64*smooth(2.9,8.0,clearing))+hillside
    - .61*(1-smooth(.72,1.12,dist));
}

function paintTexture(kind) {
  const surface=document.createElement("canvas");
  surface.width=surface.height=256;
  const ctx=surface.getContext("2d");
  const rand=seeded(kind==="bark"?515119:33181);
  ctx.fillStyle=kind==="bark"?"#a58a70":"#a8a28d";
  ctx.fillRect(0,0,256,256);
  if(kind==="bark") {
    for(let i=0;i<300;i++) {
      const x=rand()*270-6, y=rand()*277-20,w=.5+rand()*4,h=13+rand()*131;
      ctx.strokeStyle=["#524238a8","#c2a17da2","#7962499c","#e0ba8d52"][i%4];
      ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+rand()*7-3,y+h*.32,x+rand()*8-4,y+h*.72,x+rand()*6-3,y+h);
      ctx.stroke();
    }
  } else {
    for(let i=0;i<4600;i++) {
      ctx.fillStyle=["#534e383b","#dad4ab54","#bca47f52","#e8dcb339","#5a654b42"][i%5];
      ctx.fillRect(rand()*256,rand()*256,.5+rand()*5,1+rand()*4);
    }
    for(let i=0;i<600;i++) {
      const x=rand()*256,y=rand()*256;
      ctx.strokeStyle=i%2?"#e0d2b55e":"#59644c6c";
      ctx.lineWidth=.8;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*4-2,y-1-rand()*4);ctx.stroke();
    }
  }
  const tex=new T.CanvasTexture(surface);
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  return tex;
}

function makeGround(root,field,soil) {
  const ground=new T.PlaneGeometry(88,88,148,140);
  ground.rotateX(-PI/2);ground.translate(0,0,-12);
  const pos=ground.attributes.position,uv=ground.attributes.uv;
  const shade=new T.Color("#4c653c"),leaf=new T.Color("#80955b"),dirt=new T.Color("#bea781"),
    rock=new T.Color("#626b58"),colors=[];
  const color=new T.Color();
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),d=trailDistance(x,z),water=waterDist(x,z,field.pond);
    const clearing=(1-smooth(3.2,6.6,Math.hypot(x,(z+12.8)*.88)));
    const mottled=.50+.22*Math.sin(x*.77+z*.39)+.16*Math.sin(z*1.72-x*1.32)+.09*Math.cos(z*3.21+x*1.73);
    const tracks=(1-smooth(.47,1.69,d))*.91;
    color.copy(shade).lerp(leaf,mottled).lerp(dirt,Math.max(tracks,clearing*(.40+mottled*.26)));
    color.lerp(rock,(1-smooth(.91,1.22,water))*.64);
    pos.setY(i,forestHeight(field,x,z)-.027);
    uv.setXY(i,x/3.25,z/3.25);
    colors.push(color.r,color.g,color.b);
  }
  ground.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const paint=new T.MeshStandardMaterial({map:soil,vertexColors:true,roughness:.96});
  paint.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 vDewGround;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nvDewGround=position.xz;");
    shader.fragmentShader="varying vec2 vDewGround;\n"+shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      vec2 p=vDewGround;
      float sunPattern=sin(p.x*1.34+p.y*1.13)*cos(p.y*1.23-p.x*.83)+.31*sin(p.x*2.66+p.y*3.07)+.32*cos(p.x*1.72-p.y*.51);
      float dapple=smoothstep(.27,.67,sunPattern)*smoothstep(-28.,-3.,p.y);
      diffuseColor.rgb*=mix(vec3(.73,.83,.79),vec3(1.38,1.26,1.03),dapple);`);
  };
  const mesh=new T.Mesh(ground,paint);
  mesh.receiveShadow=true;mesh.userData={geometry:true,material:true};
  root.add(mesh);
}

function treeTube(state,controls,radii,phase,steps=9,sides=9) {
  const curve=new T.CatmullRomCurve3(controls.map(p=>new T.Vector3(...p)));
  const frames=curve.computeFrenetFrames(steps,false);
  const length=curve.getLength();
  const {positions,uv,indices}=state,first=positions.length/3;
  for(let i=0;i<=steps;i++) {
    const t=i/steps, p=curve.getPointAt(t), n=frames.normals[i], b=frames.binormals[i];
    const r=Math.max(.016,radii[1]+(radii[0]-radii[1])*Math.pow(1-t,1.32));
    for(let k=0;k<=sides;k++) {
      const a=k/sides*TAU, lobes=1+.11*Math.sin(a*3+phase+t*3)+.085*Math.cos(a*5-phase);
      const rx=Math.cos(a)*r*lobes,ry=Math.sin(a)*r*lobes;
      positions.push(p.x+n.x*rx+b.x*ry,p.y+n.y*rx+b.y*ry,p.z+n.z*rx+b.z*ry);
      uv.push(k/sides*2+phase*.08,t*length*.40);
      if(i===steps||k===sides)continue;
      const j=first+i*(sides+1)+k;
      indices.push(j,j+1,j+sides+1,j+1,j+sides+2,j+sides+1);
    }
  }
}

function bunchedLeaves() {
  const shape=new T.IcosahedronGeometry(1,2);
  const pos=shape.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const n=1+.13*Math.sin(x*13+y*19+z*11)+.10*Math.cos(x*17-z*13);
    pos.setXYZ(i,x*n,y*n,z*n);
  }
  shape.computeVertexNormals();
  return shape;
}

function leafGeometry() {
  const shape=new T.BufferGeometry();
  shape.setAttribute("position",new T.Float32BufferAttribute([0,0,0, -.4,.045,.33, -.31,.090,.66, 0,.14,1,
    .31,.12,.66,.4,.055,.33,0,.15,.51],3));
  shape.setIndex([6,1,0,6,2,1,6,3,2,6,4,3,6,5,4,6,0,5]);
  shape.computeVertexNormals();
  return shape;
}

function instances(root,geometry,material,rows,{shadow=false,receive=true}={}) {
  const render=new T.InstancedMesh(geometry,material,rows.length);
  const pose=new T.Object3D(),color=new T.Color();
  rows.forEach(([x,y,z,sx,sy,sz,turn,pitch,tilt,tint],i)=>{
    pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.set(pitch,turn,tilt);pose.updateMatrix();
    render.setMatrixAt(i,pose.matrix);render.setColorAt(i,color.set(tint));
  });
  render.castShadow=shadow;render.receiveShadow=receive;
  render.userData={geometry:true,material:true};
  render.computeBoundingSphere();root.add(render);
}

function trees(root,field,bark,rand,obstacles,detail,forest) {
  const branches={positions:[],uv:[],indices:[]}, crowns=[];
  const barkMaterial=new T.MeshStandardMaterial({color:"#ae9878",map:bark,bumpMap:bark,bumpScale:.064,roughness:.97});
  function groveTree(x,z,s,sign,custom,far) {
    const y=forestHeight(field,x,z)-.06;
    const point=(dx,dy,dz)=>[x+dx*s*sign,y+dy*s,z+dz*s];
    const major=custom?.43:.27;
    const wander=(rand()-.5)*.76;
    const trailTop=custom?1.57:wander;
    treeTube(branches,[point(0,0,0),point(-.19,.99,.18),point(.15,2.58,-.01),point(trailTop*.65,4.46,-.14),point(trailTop,5.78,-.61)],
      [major*s,.055*s],x+z,custom?15:10,custom?14:9);
    if(!far) {
      for(let i=0;i<5;i++) {
        const a=i*TAU/5+x;
        treeTube(branches,[point(.03,.41,0),point(Math.sin(a)*.48,.19,Math.cos(a)*.48),
          point(Math.sin(a)*1.07,-.03,Math.cos(a)*.99)],
          [(custom?.22:.13)*s,.016*s],a,6,7);
      }
      obstacles.push([x,y,z,major*s*1.05,major*s*1.05,4.52*s]);
    }
    const eight=custom?8:4;
    for(let i=0;i<eight;i++) {
      const a=i*2.399+.31*sign, reach=custom?1.95+rand()*1.02:1.13+rand()*.84;
      const start=2.65+i*.23, up=custom?1.03+rand()*.68:.98+rand()*.83;
      const tip=point(Math.cos(a)*reach+(custom?.92:wander),start+up,Math.sin(a)*reach);
      treeTube(branches,[point(custom?.44:wander*.4,start,0),point(Math.cos(a)*reach*.60+(custom?.66:0),start+up*.55,Math.sin(a)*reach*.53),tip],
        [(custom?.196:.105)*s,.027*s],a,custom?9:6,custom?9:7);
      const limb=tip;
      for(let cluster=0;cluster<4;cluster++) {
        const width=(.39+rand()*.33)*s;
        const cx=limb[0]+(rand()-.5)*1.31*s,cy=limb[1]+rand()*.71*s,cz=limb[2]+(rand()-.5)*1.19*s;
        const tint=forest[(i+cluster+(far?3:0))%forest.length];
        crowns.push([cx,cy,cz,width*1.82,width*.82,width*1.46,rand()*TAU,rand()*.18,rand()*.34,tint]);
        if(far)continue;
        for(let j=0;j<18;j++) {
          const dx=(rand()-.5)*width*3.98,dz=(rand()-.5)*width*2.87;
          const r=width*(.19+rand()*.24);
          detail.push([cx+dx,cy+(rand()-.5)*width,cz+dz,r,r,r*1.43,rand()*TAU,(rand()-.5)*1.46,
            (rand()-.5)*1.7,forest[(i+j)%forest.length]]);
        }
      }
    }
  }

  for(const [x,z,s,sign] of field.forestTrees) groveTree(x,z,s,sign,s>1.68,false);
  for(let i=0;i<35;i++) {
    const z=-18-rand()*29,x=(rand()-.50)*64;
    if(Math.abs(x)<5.0&&z>-26)continue;
    groveTree(x,z,.59+rand()*1.12,i%2?1:-1,false,true);
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(branches.positions,3));
  mesh.setAttribute("uv",new T.Float32BufferAttribute(branches.uv,2));mesh.setIndex(branches.indices);
  mesh.computeVertexNormals();
  const stems=new T.Mesh(mesh,barkMaterial);
  stems.castShadow=true;stems.receiveShadow=true;stems.userData={geometry:true,material:true};
  root.add(stems);
  instances(root,bunchedLeaves(),new T.MeshStandardMaterial({roughness:.94,flatShading:true}),crowns,{shadow:true});
}

function fern(leaves,x,y,z,size,turn,rand) {
  for(let frond=0;frond<6;frond++) {
    const a=turn+frond*TAU/6+rand()*.29;
    const vx=Math.sin(a), vz=Math.cos(a);
    const extent=size*(.55+rand()*.42);
    const lift=size*(.34+rand()*.22);
    for(let node=1;node<=6;node++) {
      const t=node/6, dist=extent*t;
      const Y=y+lift*Math.sin(t*PI*.76);
      const r=size*(.086+Math.sin(t*PI)*.108);
      for(const side of [-1,1]) leaves.push([x+vx*dist,Y,z+vz*dist,r,r,1.65*r,a+side*(1.14-t*.34),-.18,side*.31,
        node%3===0?"#9aa366":node%2?"#52763e":"#708b4a"]);
    }
  }
}

function patches(root,field,soil,rand,leaves) {
  const {add,flush}=batches(root);
  const grass=[];
  for(let i=0;i<2840;i++) {
    const x=(rand()-.5)*47,z=15-rand()*43,d=trailDistance(x,z);
    const pool=waterDist(x,z,field.pond);
    const circle=Math.hypot(x*.68,(z+13)*.78);
    if(pool<.97||d<.63||(circle<2.15&&rand()<.75))continue;
    const y=forestHeight(field,x,z),s=.14+rand()*.22;
    grass.push([x,y-.014,z,s*1.21,s*.77,s*2.46,rand()*TAU,-.82+rand()*.64,(rand()-.5)*.88,
      ["#52653b","#77874b","#7d9254","#ad9b64","#435c38"][i%5]]);
  }
  const planted=[[-4.95,-6.98,1.29],[-6.13,-9.43,1.31],[-6.85,-12.5,1.06],[-5.47,-14.4,1.10],
    [5.18,-7.39,1.32],[6.39,-9.03,1.20],[8.84,-10.88,1.09],[2.64,-9.11,.71],[8.12,-14.78,1.0],
    [-9.7,-6.2,1.12],[-10.3,-8.7,.88],[-5.2,-19.1,.95],[-4.3,-22.8,.7],[2.51,-18.9,.86]];
  for(const [x,z,s] of planted) fern(leaves,x,forestHeight(field,x,z),z,s,rand()*TAU,rand);
  for(let i=0;i<115;i++) {
    const x=(rand()-.5)*41,z=12-rand()*44;
    if(trailDistance(x,z)<1.72||waterDist(x,z,field.pond)<1.07||Math.hypot(x,(z+13)*.91)<4.66) continue;
    fern(leaves,x,forestHeight(field,x,z),z,.57+rand()*.76,rand()*TAU,rand);
  }
  const {x:cx,z:cz,rx,rz}=field.pond;
  const stoneRows=[];
  for(let i=0;i<24;i++) {
    const a=i/24*TAU+rand()*.08;
    const x=cx+Math.cos(a)*rx*(.99+rand()*.09),z=cz+Math.sin(a)*rz*(.97+rand()*.11);
    const s=.29+rand()*.37;
    stoneRows.push([x,forestHeight(field,x,z)+s*.1,z,s*1.50,s*.77,s*1.32,rand()*TAU,.09,.17,i%4?"#727d6d":"#908f7b"]);
  }
  for(const [x,z,w,h,d] of [[-5.76,-9.70,1.38,1.26,1.64],[-4.64,-10.45,.8,.62,.63],[-6.83,-15.30,1.6,1.20,1.70],
    [-3.3,-18.9,1.68,1.75,1.55],[4.36,-8.7,.90,.6,.685],[7.15,-14.56,1.5,1.30,1.29],[6.36,-14.85,1.06,.67,.96],
    [-9.64,-8.71,1.34,.78,1.33],[4.20,-19.70,1.16,1.07,1.22]]) {
    const y=forestHeight(field,x,z)+h*.27;
    stoneRows.push([x,y,z,w,h,d,rand()*TAU,.19,.18,"#879389"]);
  }
  const rock=new T.IcosahedronGeometry(.70,2);
  const rockPos=rock.attributes.position,rockColors=[];
  const low=new T.Color("#7f8b8f"),lichen=new T.Color("#b2ba7f"),tan=new T.Color("#d4c9b3"),tone=new T.Color();
  for(let i=0;i<rockPos.count;i++) {
    const x=rockPos.getX(i),y=rockPos.getY(i),z=rockPos.getZ(i);
    const rough=1+.19*Math.sin(x*7+z*11)*Math.cos(y*13-z*4);
    rockPos.setXYZ(i,x*rough,Math.max(-.34,y*rough),z*rough);
    tone.copy(low).lerp(tan,.28+.19*Math.sin(z*9.1+x*7.1));
    tone.lerp(lichen,smooth(.15,.62,y+.22*Math.sin(x*7.0+z*6.0)));
    rockColors.push(tone.r,tone.g,tone.b);
  }
  rock.setAttribute("color",new T.Float32BufferAttribute(rockColors,3));rock.computeVertexNormals();
  const normals=rock.attributes.normal, normal=new T.Vector3(),radial=new T.Vector3();
  for(let i=0;i<normals.count;i++) {
    radial.fromBufferAttribute(rockPos,i).normalize();
    normal.fromBufferAttribute(normals,i).lerp(radial,.58).normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
  instances(root,rock,new T.MeshStandardMaterial({vertexColors:true,bumpMap:soil,bumpScale:.046,roughness:.9}),stoneRows,{shadow:true});
  for(const [x,z] of [[-5.41,-10.8],[-6.10,-12.2],[-5.89,-15.4],[-8.11,-6.5],[-9.31,-5.65],[-10.81,-7.1],[-3.85,-17.8],[5.83,-14.76]]) {
    for(let i=0;i<7;i++){
      const px=x+rand()*1.13-.56,pz=z+rand()*1.02-.51,y=forestHeight(field,px,pz);
      const size=.14+rand()*.45,cap=i%4===0?"#b9744c":i%4===1?"#a36f88":"#786290";
      add("trunk",px,y+size*.27,pz,size*.24,size*.56,size*.23,"#c9b38b",{finish:"wood",shadow:false});
      add("orb",px,y+size*.554,pz,size*.89,size*.195,size*.79,"#dbc0a0",{shadow:false});
      add("sphere",px,y+size*.65,pz,size*.92,size*.34,size*.82,cap,{turn:rand()*TAU,tilt:(rand()-.5)*.36,shadow:false});
    }
  }
  const archX=5.79,archZ=-18.84,archY=forestHeight(field,archX,archZ);
  for(const dx of [-.99,.99]) {
    for(let step=0;step<4;step++) {
      add("box",archX+dx+(.045*Math.sin(step*2.5)),archY+.16+step*.30,archZ,.37,.295,.44,
        step%2?"#8c968a":"#6d817e",{finish:"stone",turn:step*.051,shadow:true});
    }
  }
  for(let i=0;i<9;i++) {
    const angle=i*PI/8;
    add("box",archX+Math.cos(angle)*.98,archY+1.16+Math.sin(angle)*.98,archZ,
      .315,.37,.468,i%2?"#86928a":"#a19e8c",{finish:"stone",tilt:angle-PI/2,shadow:true});
  }
  flush();
  instances(root,leafGeometry(),new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.91}),grass);
}

function pondWater(root,field,rand) {
  const {x,z,rx,rz}=field.pond;
  const points=[0,0,0],uv=[.5,.5],faces=[];
  for(let i=0;i<=72;i++) {
    const a=i/72*TAU,s=1+.035*Math.sin(a*5)+.018*Math.cos(a*7);
    const px=Math.cos(a)*s,pz=Math.sin(a)*s;
    points.push(px*rx,0,pz*rz);uv.push(px*.5+.5,pz*.5+.5);
    if(i<72)faces.push(0,i+2,i+1);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute("position",new T.Float32BufferAttribute(points,3));geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geom.setIndex(faces);
  const paint=new T.ShaderMaterial({
    uniforms:{time:{value:0}},side:T.DoubleSide,
    vertexShader:"varying vec3 w; varying vec2 t; void main(){t=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader:`
      uniform float time;varying vec3 w;varying vec2 t;
      void main(){
        vec2 p=w.xz;vec3 v=normalize(cameraPosition-w);
        float a=sin(p.x*3.+p.y*4.3-time*1.55), b=sin(p.x*3.44-p.y*6.17+time*.9);
        vec3 n=normalize(vec3(.075*a+.05*b,1.,.09*b-.05*a));
        vec3 r=reflect(-v,n);
        float f=pow(1.-max(.0,dot(n,v)),3.);
        float sky=smoothstep(.13,.84,r.y)*(.65+.35*sin(r.x*6.8+r.z*4.));
        float glint=pow(max(0.,dot(r,normalize(vec3(-.51,.59,-.63)))),42.);
        float spark=smoothstep(.80,.97,a*b)*smoothstep(.20,.95,cos(p.x*5.8-p.y*4.+time*.61));
        float edge=smoothstep(.389,.5,distance(t,vec2(.5)));
        float branches=smoothstep(-.1,.19,sin(r.x*20.7+r.z*7.3+sin(r.z*13.)*.93));
        vec3 c=mix(vec3(.022,.105,.11),vec3(.17,.35,.45),f*.57+sky*.40);
        c*=.72+branches*.27;
        c+=vec3(.21,.38,.46)*spark*.38+vec3(.79,.66,.43)*glint*.86+vec3(.074,.124,.10)*edge;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    polygonOffset:true,polygonOffsetFactor:-2
  });
  const mesh=new T.Mesh(geom,paint);
  mesh.position.set(x,-.115,z);
  mesh.userData={geometry:true,material:true};
  root.add(mesh);
  const {add,flush}=batches(root);
  for(const [dx,dz,s] of [[-.73,1.02,.64],[-1.10,.78,.34],[.73,-.54,.58],[1.17,.04,.38],[1.7,-.31,.48]]) {
    const a=rand()*TAU;
    add("disk",x+dx,-.090,z+dz,s,.022,s*.87,"#758f56",{turn:a,finish:"skin",shadow:false});
    add("box",x+dx,-.075,z+dz,s*.11,.012,s*.83,"#9aa363",{turn:a,shadow:false});
    for(let i=0;i<2;i++) add("orb",x+dx+(i-.50)*s*.19,-.064,z+dz+.055,s*.12,s*.098,s*.12,"#bde4ec",{finish:"eye",shadow:false});
  }
  flush();
  return paint.uniforms.time;
}

function sunLanes(parent) {
  const lanes=joint(parent,0,0,0);
  for(const [x,y,z,wide,high,tilt] of [[-1.5,4.03,-16.61,2.45,8.12,-.40],[3.81,4.55,-19.7,1.84,8.6,-.51]]) {
    const paint=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      vertexShader:"varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"varying vec2 t;void main(){float x=abs(t.x-.5);float b=1.-smoothstep(.01,.48,x);float y=smoothstep(.04,.44,t.y)*(1.-smoothstep(.76,1.,t.y));float fringe=.80+.20*cos(t.x*31.0);gl_FragColor=vec4(.96,.78,.47,b*y*fringe*.174);}"
    });
    const mesh=new T.Mesh(new T.PlaneGeometry(wide,high),paint);
    mesh.position.set(x,y,z);
    mesh.rotation.set(.19,.12,tilt);
    mesh.userData={geometry:true,material:true};
    lanes.add(mesh);
  }
  return lanes;
}

export function buildDewForest(root,field) {
  const rand=seeded(145330),obstacles=[],leaves=[];
  const bark=paintTexture("bark"),soil=paintTexture("soil");
  makeGround(root,field,soil);
  const crowns=["#425d3f","#516745","#5b7247","#72834e","#879457","#607551","#3d5f49"];
  trees(root,field,bark,rand,obstacles,leaves,crowns);
  patches(root,field,soil,rand,leaves);
  instances(root,leafGeometry(),new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.86}),leaves);
  const ripples=pondWater(root,field,rand);
  const shafts=sunLanes(root);
  return {
    waterClocks:[ripples],obstacles,landmarks:[],
    update(quality) { shafts.visible=quality!=="light"; },
    dispose() { bark.dispose();soil.dispose(); }
  };
}
