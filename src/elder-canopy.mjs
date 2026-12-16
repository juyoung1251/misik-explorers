import * as T from "three";
import { PI, TAU, blend, joint, seeded, smooth } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const colonies=[
  [.49,-1.07,.17,.34],[.46,1.24,.16,.34],[.70,1.59,.18,.30],
  [.88,.57,.16,.36],[.87,-.64,.15,.24],[.73,-1.73,.15,.29],
  [.27,.20,.14,.46],[.77,2.03,.17,.26],[.91,-1.38,.095,.27]
];
const capSegments=208,primaryGills=28;
let domeGeometry,gillGeometry,bladeGeometry,mossGeometry,mossMaterial;

function gillAngle(r,a){
  return a+.061*Math.sin(a*3-r*3.1)+.023*Math.sin(a*8+r*8.8)+r*.163;
}

function gillFold(r,a){
  const phase=gillAngle(r,a)*primaryGills;
  const main=(.5+.5*Math.cos(phase))**1.04;
  const short=(.5-.5*Math.cos(phase))**3.6;
  return main+.42*short*smooth(.57,.86,r)*(.49+.51*Math.sin(a*5.+r*8.)**2);
}

function capProfile(r,a,under){
  const brim=smooth(.27,1,r);
  const spread=1+.065*Math.cos(a*3+.46)+.051*Math.sin(a*5-.73);
  const x=Math.sin(a)*r*1.34*spread,z=-Math.cos(a)*r*1.06*spread;
  const waves=brim*(.088*Math.sin(a*4+.13)+.063*Math.sin(a*6-.67)+.032*Math.cos(a*9+.52));
  const root=.176+.203*Math.sin(r*PI*.81)-.039*smooth(.71,1,r)+waves-z*.080;
  const lamella=smooth(.11,.32,r)*(1-smooth(.91,1,r));
  const wall=under?-gillFold(r,a)*lamella*(.012+r*.008):
    .115+.447*(1-r*r)**.65+brim*(.020*Math.cos(a*8-r*8.)+.014*Math.sin(a*13+r*9.));
  return [x,root+wall,z];
}

function capMotion(r,a){
  const curl=smooth(.28,1,r);
  const front=.59+.41*Math.cos(a);
  const side=Math.sin(a);
  const swell=curl*(.38+front*.62),ripple=curl*(.32+.68*Math.sin(a+.43)**2);
  const contact=Math.cos(a+.71);
  const near=curl*smooth(-.25,.96,contact);
  const far=curl*smooth(-.22,.92,-contact);
  return [
    [.040*side*swell,.192*swell+.022*curl*Math.sin(a*7),-.036*Math.cos(a)*swell],
    [.046*side*ripple,-.156*ripple+.086*side*curl,.039*Math.cos(a)*ripple],
    [side*near*.071,near*(.23+.042*Math.sin(a*5-r*6)),-Math.cos(a)*near*.061],
    [side*far*.058,far*(.215+.033*Math.sin(a*6+r*9)),-Math.cos(a)*far*.058]
  ];
}

function closeSeam(normal,rows,sectors){
  const a=new T.Vector3(),b=new T.Vector3();
  for(let row=0;row<=rows;row++){
    const i=row*(sectors+1),j=i+sectors;
    a.fromBufferAttribute(normal,i).add(b.fromBufferAttribute(normal,j)).normalize();
    normal.setXYZ(i,a.x,a.y,a.z);normal.setXYZ(j,a.x,a.y,a.z);
  }
}

function capSection(under){
  const rows=under?36:48,segments=capSegments,columns=segments+1;
  const base=[],uv=[],colors=[],indices=[],poses=[[],[],[],[]];
  const plum=new T.Color("#573776"),purple=new T.Color("#884f9a"),lilac=new T.Color("#bc8cce"),
    blushed=new T.Color("#dcaeac"),brimShade=new T.Color("#8f5498"),wheat=new T.Color("#9b6748"),ivory=new T.Color("#cda684"),
    fern=new T.Color("#536a38"),moss=new T.Color("#adb060"),tone=new T.Color(),sprigs=new T.Color();
  for(let row=0;row<=rows;row++){
    const t=row/rows,lip=!under&&row>rows-7;
    const rim=lip?smooth(0,1,(row-(rows-7))/7):0;
    const r=under?Math.max(.001,1-t):Math.max(.001,Math.min(1,row/(rows-7)));
    for(let column=0;column<=segments;column++){
      const a=column/segments*TAU,point=capProfile(r,a,under);
      if(lip){
        const lower=capProfile(1,a,true),turn=1+.033*Math.sin(rim*PI);
        point[0]*=turn;point[2]*=turn;
        point[1]=blend(point[1],lower[1],rim);
      }
      const motion=capMotion(r,a);
      base.push(...point);
      for(const [i,delta] of motion.entries())poses[i].push(...delta);
      uv.push(column/segments,lip?r+rim*.12:r);
      if(under){
        const rib=gillFold(r,a);
        const scallop=.5+.5*Math.cos(a*9+r*7.31);
        tone.copy(wheat).lerp(ivory,.30+rib*.30+(1-r)*.10+scallop*.11);
      }else{
        const petal=.5+.5*Math.sin(a*12+r*7.1+Math.sin(a*5-r*11.)*.92);
        const grain=.5+.5*Math.cos(a*31+r*16.7+.68*Math.sin(a*9-r*16.));
        tone.copy(plum).lerp(purple,.45+petal*.34).lerp(lilac,grain*(.11+petal*.23));
        const pigmented=smooth(.88,1,r)*(.26+grain*.32);
        tone.lerp(blushed,lip?.37+rim*.34+grain*.15:pigmented);
        if(lip)tone.lerp(brimShade,Math.sin(rim*PI)**.76*(.61+.19*grain));
        if(!lip){
          let coverage=0;
          for(const [center,turn,depth,width] of colonies){
            const diff=Math.atan2(Math.sin(a-turn),Math.cos(a-turn));
            const d=Math.hypot((r-center)/depth,diff/width);
            coverage=Math.max(coverage,1-smooth(.47,.99,d+.09*Math.sin(a*93+r*38)+.14*Math.cos(a*39-r*22)));
          }
          sprigs.copy(fern).lerp(moss,.31+.63*grain);
          tone.lerp(sprigs,coverage*.99);
        }
      }
      colors.push(tone.r,tone.g,tone.b);
      if(row<rows&&column<segments){
        const i=row*columns+column;
        indices.push(i,i+1,i+columns,i+1,i+columns+1,i+columns);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(base,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  closeSeam(geometry.attributes.normal,rows,segments);
  coverMorph(geometry,base,poses,normal=>closeSeam(normal,rows,segments));
  return geometry;
}

function coverMorph(geometry,base,poses,seam){
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=poses.map(delta=>new T.Float32BufferAttribute(delta,3));
  geometry.morphAttributes.normal=poses.map(delta=>{
    const deformed=new T.BufferGeometry();
    deformed.setAttribute("position",new T.Float32BufferAttribute(base.map((x,i)=>x+delta[i]),3));
    deformed.setIndex(geometry.index);deformed.computeVertexNormals();
    seam?.(deformed.attributes.normal);
    const target=deformed.attributes.normal.array,rest=geometry.attributes.normal.array;
    for(let i=0;i<target.length;i++)target[i]-=rest[i];
    return deformed.attributes.normal;
  });
}

function fannedGills(){
  const positions=[],uv=[],colors=[],indices=[],poses=[[],[],[],[]];
  const randomized=seeded(151887),shade=new T.Color();
  const amber=new T.Color("#9e7455"),almond=new T.Color("#dfba91"),ivory=new T.Color("#ead3af");
  const rows=23,edges=10,columns=edges+1;
  for(let blade=0;blade<primaryGills*2;blade++){
    const short=blade%2===1,sector=(blade*.5+.19)*TAU/primaryGills;
    const bottom=short?.53+randomized()*.16:.098+randomized()*.065;
    const top=.938+randomized()*.054,drift=(randomized()-.5)*.058;
    const size=(short?.40:.83)+randomized()*.21,offset=positions.length/3;
    for(let row=0;row<=rows;row++){
      const t=row/rows,r=blend(bottom,top,t);
      const startShape=smooth(0,.25,t)*(1-smooth(.63,1,t));
      const root=sector+.066*Math.sin(t*2.9+sector*2.7)-r*.147+t*t*drift;
      for(let column=0;column<=edges;column++){
        const braid=column/edges*2-1;
        const a=root+braid*(short?.050:.080)*(.58+.42*t)*size;
        const [x,y,z]=capProfile(r,a,true);
        const wall=(1.001-Math.abs(braid)**1.3)**.55;
        const lip=.008*Math.sin(t*24+blade*.74)*size;
        const curl=startShape*wall*(.102+lip)*size*(.85+.15*Math.cos(r*5.));
        const [open,shake,near,far]=capMotion(r,a);
        positions.push(x,y-curl-.008-.008*startShape,z);
        uv.push((a+TAU)/TAU,r);
        shade.copy(amber).lerp(almond,.27+wall*.55+startShape*.13);
        shade.lerp(ivory,smooth(.55,.98,wall)*(.36+.22*startShape));
        shade.multiplyScalar(.93+.086*Math.sin(blade*1.66+t*6.5)+lip*4.9);
        colors.push(shade.r,shade.g,shade.b);
        poses[0].push(open[0],open[1]-curl*.47,open[2]);
        poses[1].push(shake[0],shake[1]+curl*.25,shake[2]);
        poses[2].push(...near);poses[3].push(...far);
        if(row<rows&&column<edges){
          const i=offset+row*columns+column;
          indices.push(i,i+columns,i+1,i+1,i+columns,i+columns+1);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  coverMorph(geometry,positions,poses);
  return geometry;
}

function mossTufts(){
  const random=seeded(682095);
  const positions=[],colors=[],poses=[[],[],[],[]],indices=[],tone=new T.Color();
  const pine=new T.Color("#354b31"),olive=new T.Color("#81944d"),newLeaf=new T.Color("#c4ba66");
  for(const [r,a,depth,width] of colonies)for(let i=0;i<59;i++){
    const phi=i*2.399,spread=Math.sqrt(random());
    const radius=Math.min(.995,r+Math.cos(phi)*depth*spread),angle=a+Math.sin(phi)*width*spread;
    const [x,y,z]=capProfile(radius,angle,false);
    const motion=capMotion(radius,angle);
    const light=random(),scale=.72+random()*.65;
    for(let j=0;j<6;j++){
      const at=(j+phi)*2.399963,dx=Math.cos(at),dz=Math.sin(at);
      const height=(.011+random()*.031)*scale,length=(.019+random()*.044)*scale;
      const bladeWidth=(.006+random()*.009)*scale,start=positions.length/3;
      for(let k=0;k<=4;k++){
        const t=k/4,span=bladeWidth*Math.max(.090,Math.sin(t*PI)**.82);
        const along=(.13+t**1.30)*length,up=Math.sin(t*PI*.66)*height;
        tone.copy(pine).lerp(olive,.35*light+t*.56).lerp(newLeaf,light**3*t*.59);
        for(const s of [-1,1]){
          positions.push(x+dx*along-dz*span*s,y+.005+up*(s>0?.94:1.0),z+dz*along+dx*span*s);
          colors.push(tone.r,tone.g,tone.b);
          for(const [i,delta] of motion.entries())poses[i].push(...delta);
        }
        if(k<4){
          const n=start+k*2;
          indices.push(n,n+2,n+1,n+1,n+2,n+3);
        }
      }
    }
  }
  for(const [r,a,height,bearing] of [[.81,-1.01,.22,-1.77],[.82,-1.36,.17,-2.45],[.89,.52,.19,.28],
    [.76,.68,.16,.62],[.61,1.32,.23,2.29],[.82,1.52,.15,2.01],[.52,-.96,.16,-.79],[.31,.28,.16,-.08],
    [.82,-.57,.18,-1.18],[.90,-.54,.16,-.94]]){
    const [x,y,z]=capProfile(r,a,false),motion=capMotion(r,a);
    const forwardX=Math.cos(bearing),forwardZ=Math.sin(bearing);
    const frond=(t,lift,sideOffset,centerColor,wingColor)=>{
      const start=positions.length/3,arc=t*t*height*.72;
      const cx=x+forwardX*arc,cz=z+forwardZ*arc;
      const cy=y+Math.sin(t*1.38)*height;
      for(const [out,along,rise,color] of [[0,0,0,centerColor],
        [sideOffset*.56,-height*.054,lift*.29,wingColor],
        [sideOffset,height*.072,lift,centerColor],
        [sideOffset*.51,height*.14,lift*.35,wingColor]]){
        positions.push(cx+forwardZ*out+forwardX*along,cy+rise,cz-forwardX*out+forwardZ*along);
        colors.push(color.r,color.g,color.b);
        for(const [i,delta] of motion.entries())poses[i].push(...delta);
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    };
    for(let j=0;j<10;j++){
      const t=.12+j*.089,span=height*Math.sin(t*PI)**.82*.32;
      for(const side of [-1,1]){
        tone.copy(olive).lerp(newLeaf,t*.57+.11);
        frond(t,height*.14,span*side,tone,j%2?olive:pine);
      }
    }
    const start=positions.length/3;
    for(let j=0;j<=10;j++){
      const t=j*.10,arc=t*t*height*.72,width=.0048*(1-t*.86);
      for(const side of [-1,1]){
        positions.push(x+forwardX*arc+forwardZ*width*side,y+Math.sin(t*1.38)*height,z+forwardZ*arc-forwardX*width*side);
        colors.push(olive.r,olive.g,olive.b);
        for(const [i,delta] of motion.entries())poses[i].push(...delta);
      }
      if(j<10){
        const i=start+j*2;
        indices.push(i,i+1,i+2,i+1,i+3,i+2);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=poses.map(delta=>new T.Float32BufferAttribute(delta,3));
  return geometry;
}

function capLining(glow,blade=false){
  const lining=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.81,
    sheen:.31,sheenColor:"#f4ccb0",sheenRoughness:.85,emissive:"#9a6841",emissiveIntensity:blade?.14:.11,
    side:blade?T.DoubleSide:T.FrontSide});
  lining.customProgramCacheKey=()=>"elder-ivory-lamellae";
  lining.onBeforeCompile=shader=>{
    shader.uniforms.elderGlow=glow;
    shader.vertexShader="varying vec2 elderGill;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nelderGill=uv;");
    shader.fragmentShader="varying vec2 elderGill;uniform float elderGlow;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float r=elderGill.y,a=elderGill.x*6.283185;
      float h=a+.061*sin(a*3.-r*3.1)+.023*sin(a*8.+r*8.8)+r*.163;
      float profile=h*28.;
      float folds=.5+.5*cos(profile);
      float fibers=.5+.5*cos(h*112.+24.3*r+1.7*sin(a*7.+r*24.));
      float resolved=1.-smoothstep(.35,2.40,fwidth(h)*112.);
      float foot=smoothstep(.09,.31,r);
      float chain=sin(r*90.+a*16.+sin(a*23.)*.77);
      diffuseColor.rgb*=.83+foot*.132+folds*.067+(fibers-.5)*.112*resolved+chain*.039;
      diffuseColor.rgb*=mix(vec3(1.15,.989,.86),vec3(1.04,1.01,.97),smoothstep(.14,.83,r));
      float front=max(pow(.5+.5*cos(a-.97),22.),pow(.5+.5*cos(a+1.07),21.));
      float pulse=smoothstep(.29,.73,elderGlow);
      float band=1.-smoothstep(.095,.25,abs(r-mix(.38,.88,pulse)));
      float spores=pow(.5+.5*sin(profile*2.+r*97.6),6.);
      float lightWells=front*band*(.21+.52*folds*folds+spores*.37);
    `).replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=vec3(1.,.53,.13)*elderGlow*lightWells*1.22;
    `);
  };
  return dappledMaterial(lining);
}

export function buildElderCanopy(hat,outer){
  const glow={value:0},points=[];
  domeGeometry??=capSection(false);
  gillGeometry??=capSection(true);
  bladeGeometry??=fannedGills();
  mossGeometry??=mossTufts();
  mossMaterial??=dappledMaterial(new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide}));
  const dome=new T.Mesh(domeGeometry,outer),gills=new T.Mesh(gillGeometry,capLining(glow));
  const blades=new T.Mesh(bladeGeometry,capLining(glow,true));
  const moss=new T.Mesh(mossGeometry,mossMaterial);
  dome.name="Elder cap";gills.name="Elder gills";
  dome.castShadow=moss.castShadow=true;
  dome.receiveShadow=true;
  gills.userData.material=blades.userData.material=true;
  blades.name="Elder's fanned lamellae";
  hat.add(dome,gills,blades,moss);
  return {
    anchor(r,a,under=false){
      const base=capProfile(r,a,under);
      const node=joint(hat,...base);
      points.push({node,base,motion:capMotion(r,a)});
      return node;
    },
    pose(flare,bend,charge,near,far){
      glow.value=charge;
      const weights=[flare,bend,near,far];
      for(const surface of [dome,gills,blades,moss]){
        for(const [i,weight] of weights.entries())surface.morphTargetInfluences[i]=weight;
      }
      for(const {node,base,motion} of points){
        node.position.set(...base);
        for(const [i,[dx,dy,dz]] of motion.entries()){
          node.position.x+=dx*weights[i];
          node.position.y+=dy*weights[i];
          node.position.z+=dz*weights[i];
        }
      }
    },get report(){
      const [flare,,near,far]=dome.morphTargetInfluences;
      return {gills:primaryGills*2,flare,glow:glow.value,nearRim:near,farRim:far};
    }
  };
}
