import { coveredView, platformHeight } from "./field-camera.mjs";
import * as T from "three";
import { PI, TAU, batches, joint, mat, put, smooth } from "./visual.mjs";

function roofLine(x,slope) {
  const corner=smooth(.52,1,Math.abs(x))**1.45;
  return 4.12-1.17*slope+.27*slope**5+corner*(.22+.36*slope*slope);
}

function glazedTiles(root,tints=["#4c6673","#223b50","#76949a"],distant=false) {
  const points=[],uv=[],colors=[],index=[];
  const rows=distant?17:36,columns=distant?88:224,flutes=distant?22:32,signs=[1,-1];
  const [clay,dark,edge]=tints.map(tint=>new T.Color(tint)),tone=new T.Color();
  for(const sign of signs) {
    const start=points.length/3;
    for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){
      const s=row/rows,u=col/columns,x=u*2-1;
      const flute=(.5+.5*Math.cos(u*TAU*flutes))**5;
      const tiles=(.5+.5*Math.cos(s*TAU*9))**13;
      const breakLine=.5+.5*Math.sin(u*132+s*29+.4*Math.sin(u*267+s*88));
      const y=roofLine(x,s)+flute*.125-tiles*.029;
      points.push(x*(3.58+s*.25),y,sign*s*2.11);
      uv.push(u*4.7,s*2.6);
      tone.copy(dark).lerp(clay,.30+breakLine*.37+flute*.23).lerp(edge,flute*.43+smooth(.91,1,s)*.17);
      tone.multiplyScalar(1-tiles*.26);
      colors.push(tone.r,tone.g,tone.b);
      if(row<rows&&col<columns){
        const i=start+row*(columns+1)+col,j=i+columns+1;
        if(sign>0)index.push(i,j,i+1,i+1,j,j+1);
        else index.push(i,i+1,j,i+1,j+1,j);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const material=mat("#d4e1d7","stone").clone();
  material.vertexColors=true;material.side=T.DoubleSide;material.bumpMap=material.map;
  material.bumpScale=.019;material.roughness=.64;
  const roof=new T.Mesh(geometry,material);
  roof.castShadow=roof.receiveShadow=true;
  roof.userData={geometry:true,material:true};root.add(roof);
}

function lacqueredLines(root,tints=["#4e5654","#a76f58","#617679"]) {
  const [edge,under,ridge]=tints;
  for(const [side,slope,drop,radius,color] of [[-1,1,-.05,.074,edge],[1,1,-.05,.074,edge],
    [-1,1,-.14,.048,under],[1,1,-.14,.048,under],[0,0,.095,.108,ridge]]){
    const points=Array.from({length:31},(_,i)=>{
      const u=i/30*2-1;
      return new T.Vector3(u*(3.58+slope*.25),roofLine(u,slope)+drop,side*2.11*slope);
    });
    const line=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),64,radius,9,false),mat(color,"wood"));
    line.castShadow=true;line.userData.geometry=true;root.add(line);
  }
}

export function curvedTileRoof(root,tileColors,trimColors,distant=false){
  glazedTiles(root,tileColors,distant);
  lacqueredLines(root,trimColors);
}

export function gardenPavilion(root,height,x,z) {
  const hall=joint(root,x,height(x,z),z),{add,flush}=batches(hall);
  const roof=joint(hall),tiles=batches(roof);
  const cedar="#794c4c",jade="#547e75",vermillion="#ae654d",ink="#293f43",foot="#b0a38d";
  add("box",0,.17,0,6.7,.42,3.39,"#776e65",{finish:"stone"});
  for(let step=0;step<3;step++){
    add("box",0,.061+step*.122,1.86+(2-step)*.22,3.43-step*.26,.138,.52,foot,{finish:"stone"});
  }
  for(let i=0;i<10;i++){
    const px=(i-4.5)*.664;
    add("box",px,.34,0,.658,.134,3.30,i%3===0?"#aea18c":"#918e81",{finish:"stone"});
    for(const side of [-1,1]){
      add("box",px,.13,side*1.685,.650,.205,.259,i%2?"#8a7c76":"#938574",{finish:"stone"});
      add("box",px,.288,side*1.703,.659,.074,.289,"#c6ac91",{finish:"stone"});
    }
  }
  for(const side of [-1,1])for(const along of [-1,1]){
    const px=side*2.75,pz=along*1.19;
    add("trunk",px,.48,pz,.45,.19,.45,"#ae9985",{finish:"stone"});
    add("trunk",px,1.73,pz,.301,2.61,.309,cedar,{finish:"wood"});
    add("trunk",px,2.911,pz,.325,.20,.333,vermillion,{finish:"wood"});
    for(let i=0;i<3;i++){
      add("box",px,2.83+i*.141,pz,.44+i*.21,.114,.35+i*.13,i===1?vermillion:jade,{finish:"wood"});
    }
    add("box",px,3.078,pz,.21,.18,1.54,ink,{finish:"wood"});
  }
  for(const sign of [-1,1]){
    tiles.add("box",0,2.98,sign*1.25,6.06,.202,.21,ink,{finish:"wood"});
    tiles.add("box",0,3.08,sign*1.28,6.28,.092,.285,vermillion,{finish:"wood"});
    tiles.add("box",0,2.829,sign*1.28,5.62,.102,.137,"#c49467",{finish:"wood"});
    for(let i=0;i<21;i++){
      const px=(i-10)*.26;
      tiles.add("box",px,2.95,sign*1.40,.155,.14,.061,i%3?jade:vermillion,{finish:"wood"});
      tiles.add("jewel",px,2.95,sign*1.437,.074,.088,.022,i%2?"#dbab73":"#a4ba95",{shadow:false});
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const px=side*(1.32+i*.28);
      add("box",px,.863,-1.15,.051,.69,.072,i%2?cedar:vermillion,{finish:"wood"});
      add("box",px,.867,-1.135,.061,.208,.043,jade,{tilt:PI*.25,finish:"wood"});
    }
    for(const y of [.551,.736,1.045,1.169]){
      add("box",side*1.93,y,-1.16,1.635,y===1.169?.145:.069,.112,y===1.169?jade:cedar,{finish:"wood"});
    }
    add("box",side*2.75,.89,0,.142,.13,2.09,cedar,{finish:"wood"});
    for(let i=0;i<8;i++)add("box",side*2.75,.68,(i-3.5)*.231,.082,.42,.064,jade,{finish:"wood"});
    const lampX=side*2.17;
    add("trunk",lampX,2.70,1.10,.018,.45,.016,cedar,{finish:"wood",shadow:false});
    add("orb",lampX,2.379,1.10,.403,.424,.403,"#f1ba85",{finish:"glow",shadow:false});
    for(let i=0;i<10;i++){
      const a=i/10*TAU;
      add("rail",lampX+Math.cos(a)*.193,2.38,1.10+Math.sin(a)*.193,.020,.341,.020,"#bb835d",{shadow:false});
    }
    add("disk",lampX,2.556,1.10,.326,.041,.326,ink,{finish:"wood"});
    add("disk",lampX,2.187,1.10,.317,.042,.317,cedar,{finish:"wood"});
    add("trunk",lampX,2.055,1.10,.049,.221,.049,"#c77e62",{shadow:false});
  }
  tiles.add("box",0,2.670,1.23,1.32,.342,.144,ink,{finish:"wood"});
  tiles.add("box",0,2.670,1.305,1.18,.242,.031,jade,{finish:"wood"});
  for(let i=0;i<5;i++){
    const angle=i/5*TAU;
    tiles.add("orb",Math.sin(angle)*.088,2.67+Math.cos(angle)*.072,1.339,.090,.070,.028,"#ebc28b",{shadow:false});
  }
  tiles.add("jewel",0,2.67,1.359,.044,.058,.023,"#e7d4a3",{shadow:false});
  flush();
  curvedTileRoof(roof);
  for(const sign of [-1,1])for(let i=0;i<32;i++){
    const u=(i+.5)/32*2-1;
    tiles.add("disk",u*3.83,roofLine(u,1)+.041,sign*2.13,.125,.058,.125,"#597b80",
      {pitch:PI*.5,finish:"stone",shadow:false});
  }
  tiles.flush();
  for(const side of [-1,1]){
    const shoulder=put(roof,"bowl",side*3.53,4.398,0,.47,.19,.24,"#a89270",{finish:"stone"});
    shoulder.rotation.z=side*.40;
  }
  const cover=coveredView("garden-pavilion",roof,x,z,7.76,4.52);
  return {...cover,surface(px,pz){
    const ground=height(px,pz);
    const platform=platformHeight(px,pz,x,z,3.33,1.66);
    const steps=platformHeight(px,pz,x,z+2.01,1.51,.50);
    return ground+(hall.position.y+.407-ground)*Math.max(platform,steps*.59);
  }};
}
