import * as T from "three";
import { PI, TAU, blend, joint, seeded, smooth } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const colonies=[
  [.49,-1.07,.17,.34],[.46,1.24,.16,.34],[.70,1.59,.18,.30],
  [.88,.57,.16,.36],[.87,-.64,.15,.24],[.73,-1.73,.15,.29],
  [.27,.20,.14,.46],[.77,2.03,.17,.26],[.91,-1.38,.095,.27]
];
const capSegments=240;
let domeGeometry,gillGeometry,mossGeometry,mossMaterial;

function gillFold(r,a){
  const angle=a+.078*Math.sin(a*3.0-r*3.1)+.037*Math.sin(a*9.+r*9.4);
  return (.5+.5*Math.cos(angle*26.+5.7*r))**1.23;
}

function capProfile(r,a,under){
  const brim=smooth(.27,1,r);
  const spread=1+.065*Math.cos(a*3+.46)+.051*Math.sin(a*5-.73);
  const x=Math.sin(a)*r*1.34*spread,z=-Math.cos(a)*r*1.06*spread;
  const waves=brim*(.078*Math.sin(a*4+.13)+.054*Math.sin(a*7-.67)+.038*Math.cos(a*10+.52));
  const root=.176+.203*Math.sin(r*PI*.81)-.039*smooth(.71,1,r)+waves-z*.080;
  const lamella=smooth(.11,.32,r)*(1-smooth(.91,1,r));
  const wall=under?-gillFold(r,a)*lamella*.043:
    .089+.456*(1-r*r)**.65+brim*(.020*Math.cos(a*8-r*8.)+.014*Math.sin(a*13+r*9.));
  return [x,root+wall,z];
}

function capMotion(r,a){
  const curl=smooth(.28,1,r);
  const front=.59+.41*Math.cos(a);
  const side=Math.sin(a);
  const swell=curl*(.38+front*.62),ripple=curl*(.32+.68*Math.sin(a*1.2+.43)**2);
  return [
    [.040*side*swell,.192*swell+.022*curl*Math.sin(a*7),-.036*Math.cos(a)*swell],
    [.046*side*ripple,-.156*ripple+.086*side*curl,.039*Math.cos(a)*ripple]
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
  const base=[],uv=[],colors=[],indices=[],bellow=[],bend=[];
  const plum=new T.Color("#48284f"),purple=new T.Color("#78518b"),lilac=new T.Color("#b383b6"),
    blushed=new T.Color("#deb5a6"),wheat=new T.Color("#bb9064"),ivory=new T.Color("#f4d7ae"),
    fern=new T.Color("#47603a"),moss=new T.Color("#9eaa5e"),tone=new T.Color(),sprigs=new T.Color();
  for(let row=0;row<=rows;row++){
    const t=row/rows,lip=!under&&row>rows-7;
    const rim=lip?smooth(0,1,(row-(rows-7))/7):0;
    const r=under?Math.max(.001,1-t):Math.max(.001,Math.min(1,row/(rows-7)));
    for(let column=0;column<=segments;column++){
      const a=column/segments*TAU,point=capProfile(r,a,under);
      if(lip){
        const lower=capProfile(1,a,true),turn=1+.022*Math.sin(rim*PI);
        point[0]*=turn;point[2]*=turn;
        point[1]=blend(point[1],lower[1],rim);
      }
      const [flare,shock]=capMotion(r,a);
      base.push(...point);bellow.push(...flare);bend.push(...shock);
      uv.push(column/segments,r);
      if(under){
        const rib=gillFold(r,a);
        tone.copy(wheat).lerp(ivory,.37+rib*.44+(1-r)*.089+.035*Math.cos(a*9+r*7.31));
      }else{
        const petal=.5+.5*Math.sin(a*12+r*7.1+Math.sin(a*5-r*11.)*.92);
        const grain=.5+.5*Math.cos(a*31+r*16.7+.68*Math.sin(a*9-r*16.));
        tone.copy(plum).lerp(purple,.50+petal*.42).lerp(lilac,grain*(.17+petal*.26));
        tone.lerp(blushed,lip?.55+rim*.26+grain*.13:smooth(.87,1,r)*(.34+grain*.39));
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
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[bellow,bend].map(delta=>new T.Float32BufferAttribute(delta,3));
  geometry.morphAttributes.normal=[bellow,bend].map((delta)=>{
    const deformed=new T.BufferGeometry();
    deformed.setAttribute("position",new T.Float32BufferAttribute(base.map((x,i)=>x+delta[i]),3));
    deformed.setIndex(geometry.index);deformed.computeVertexNormals();
    closeSeam(deformed.attributes.normal,rows,segments);
    const target=deformed.attributes.normal.array,rest=geometry.attributes.normal.array;
    for(let i=0;i<target.length;i++)target[i]-=rest[i];
    return deformed.attributes.normal;
  });
  return geometry;
}

function mossTufts(){
  const random=seeded(682095),base=new T.SphereGeometry(1,6,4);
  const source=base.toNonIndexed(),tuft=source.attributes.position;
  const positions=[],colors=[],bellow=[],bend=[],tone=new T.Color();
  const pine=new T.Color("#3d593b"),olive=new T.Color("#91a95b"),newLeaf=new T.Color("#c0be72");
  for(const [r,a,depth,width] of colonies)for(let i=0;i<49;i++){
    const phi=i*2.399,spread=Math.sqrt(random());
    const radius=Math.min(.995,r+Math.cos(phi)*depth*spread),angle=a+Math.sin(phi)*width*spread;
    const [x,y,z]=capProfile(radius,angle,false);
    const [flare,shock]=capMotion(radius,angle);
    const scale=.009+random()*.023,high=.006+random()*.023,slant=(random()-.5)*.5;
    const light=random(),lean=1.16+.58*random();
    for(let j=0;j<tuft.count;j++){
      const px=tuft.getX(j),py=tuft.getY(j),pz=tuft.getZ(j);
      positions.push(x+(px+py*slant)*scale,y+py*high+high*.26,z+pz*scale*lean);
      colors.push(...tone.copy(pine).lerp(olive,light*.67+.22*(py+1)/2).lerp(newLeaf,light**6*.72).toArray());
      bellow.push(...flare);bend.push(...shock);
    }
  }
  base.dispose();source.dispose();
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[bellow,bend].map(delta=>new T.Float32BufferAttribute(delta,3));
  return geometry;
}

function capLining(glow){
  const lining=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.81,
    sheen:.44,sheenColor:"#f4ccb0",sheenRoughness:.83,emissive:"#8c5540",emissiveIntensity:.16});
  lining.customProgramCacheKey=()=>"elder-ivory-lamellae";
  lining.onBeforeCompile=shader=>{
    shader.uniforms.elderGlow=glow;
    shader.vertexShader="varying vec2 elderGill;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nelderGill=uv;");
    shader.fragmentShader="varying vec2 elderGill;uniform float elderGlow;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float r=elderGill.y,a=elderGill.x*6.283185;
      float h=a+.078*sin(a*3.-r*3.1)+.037*sin(a*9.+r*9.4);
      float folds=.5+.5*cos(h*26.+5.7*r);
      float fibers=.5+.5*cos(h*104.+24.3*r+1.7*sin(a*7.+r*24.));
      float resolved=1.-smoothstep(.35,2.40,fwidth(h)*104.);
      float foot=smoothstep(.09,.31,r);
      diffuseColor.rgb*=.88+foot*.11+folds*.064+(fibers-.5)*.075*resolved;
      float front=max(pow(.5+.5*cos(a-1.01),18.),pow(.5+.5*cos(a+1.08),17.));
      float rimBand=smoothstep(.26,.70,r)*(1.-smoothstep(.90,1.,r));
      float lightWells=front*rimBand*(.28+.72*folds*folds);
    `).replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=vec3(.90,.51,.16)*elderGlow*lightWells*.94;
    `);
  };
  return dappledMaterial(lining);
}

export function buildElderCanopy(hat,outer){
  const glow={value:0},points=[];
  domeGeometry??=capSection(false);
  gillGeometry??=capSection(true);
  mossGeometry??=mossTufts();
  mossMaterial??=dappledMaterial(new T.MeshStandardMaterial({vertexColors:true,roughness:.94}));
  const dome=new T.Mesh(domeGeometry,outer),gills=new T.Mesh(gillGeometry,capLining(glow));
  const moss=new T.Mesh(mossGeometry,mossMaterial);
  dome.name="Elder cap";gills.name="Elder gills";
  dome.castShadow=moss.castShadow=true;
  gills.userData.material=true;
  hat.add(dome,gills,moss);
  return {
    anchor(r,a,under=false){
      const base=capProfile(r,a,under);
      const node=joint(hat,...base);
      points.push({node,base,motion:capMotion(r,a)});
      return node;
    },
    pose(flare,bend,charge){
      glow.value=charge;
      for(const surface of [dome,gills,moss]){
        surface.morphTargetInfluences[0]=flare;
        surface.morphTargetInfluences[1]=bend;
      }
      for(const {node,base,motion:[open,shake]} of points){
        node.position.set(base[0]+open[0]*flare+shake[0]*bend,base[1]+open[1]*flare+shake[1]*bend,
          base[2]+open[2]*flare+shake[2]*bend);
      }
    }
  };
}
