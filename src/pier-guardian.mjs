import * as T from "three";
import { PI, TAU, joint, seeded, smooth } from "./visual.mjs";
import { model, paint, stitch, swell } from "./character-craft.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const ink=new T.Color("#243e56"),lagoon=new T.Color("#427e91"),green=new T.Color("#80abb1");
const violet=new T.Color("#64618d"),pearl=new T.Color("#dbcab7"),foam=new T.Color("#c0e6db");
const mold=new Map();

function carapaceDye(out,a,y){
  const band=.5+.5*Math.sin(y*41.7+Math.cos(a*3.)*4.4+1.29*Math.sin(a*7.));
  const grain=.5+.5*Math.cos(y*73.+Math.cos(a*8.)*2.8+a*11.);
  out.copy(ink).lerp(lagoon,.55+.29*band).lerp(violet,smooth(.66,1.08,y)*(.42+.16*grain));
  out.lerp(green,band**4*.42).lerp(pearl,(1-smooth(.435,.62,y))*.44+grain**5*.071);
}

function clawDye(out,a,y){
  const crown=.5+.5*Math.cos(a+1.31),swell=smooth(-.06,.53,y);
  out.copy(ink).lerp(lagoon,.58+.27*crown).lerp(foam,swell*(.57+.22*crown));
  out.lerp(violet,.20*(1-crown));
}

function nacre(energy,kind){
  const fin=kind==="fin";
  const material=new T.MeshPhysicalMaterial({vertexColors:true,roughness:fin?.57:.52,metalness:.070,
    clearcoat:.34,clearcoatRoughness:.39,iridescence:fin?.29:.24,iridescenceIOR:1.39,
    iridescenceThicknessRange:[155,370],side:fin?T.DoubleSide:T.FrontSide});
  material.customProgramCacheKey=()=>`pier-nacre-${kind}`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.reefEnergy=energy;
    shader.vertexShader="varying vec2 shellUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nshellUV=uv;");
    shader.fragmentShader="varying vec2 shellUV;uniform float reefEnergy;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 st=shellUV;
        float fold=sin(st.x*33.6+sin(st.y*9.7)*2.71+st.y*18.);
        float bands=.5+.5*sin(st.y*56.8+fold*1.62+sin(st.x*18.3)*1.44);
        float groove=pow(bands,9.);
        float salt=pow(.5+.5*sin(st.x*209.+st.y*145.+fold*2.0),9.)*pow(.5+.5*cos(st.y*354.-st.x*169.),7.);
        float visibleGrain=1.-smoothstep(.40,2.51,length(fwidth(st))*280.);
        float lace=.5+.5*cos(st.x*59.+st.y*82.+fold);
        float thread=pow(lace,17.)*smoothstep(.28,.76,st.y);
        float enamel=pow(max(0.,sin(st.x*10.1+st.y*11.8+fold*.81)),7.)*groove;
        diffuseColor.rgb*=.89+fold*.074+bands*.103-salt*visibleGrain*.22+thread*.078;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,1.32,1.27),enamel*.33);
      `).replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+fold*.069-groove*.15+salt*.27,0.,1.);
      `).replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.09,.42,.47)*reefEnergy*(thread*.35+groove*.17)${fin?"*1.35":""};
      `);
  };
  return dappledMaterial(material);
}

function castReef(root,key,rows,point,material,profile=carapaceDye,deform,around=44){
  const part=model(root,key,rows,point,"#ffffff","glaze",{tint:profile,deform,around});
  part.material=material;
  return part;
}

function fan(root,side,rank,material){
  const key=side+":"+rank;
  if(!mold.has(key)){
    const geom=new T.BufferGeometry(),positions=[],colors=[],uv=[],indices=[];
    const dye=new T.Color(),rows=18,columns=21;
    for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
      const u=i/rows,v=j/columns*2-1;
      const web=Math.sin(u*PI)**.70*(1-.15*u);
      const vein=.5+.5*Math.cos(v*PI*4.8+u*1.45);
      const lip=Math.abs(v)**4*Math.sin(u*PI*4.8+rank*.74)*.029;
      const slope=1+(rank%2?.09:-.03);
      positions.push(side*(u*u*.277+v*.157*web),u*(.375-rank*.028)*slope+lip,
        -u*u*.235+v*.147*web+(1-v*v)*web*.058+vein*web*.018);
      uv.push(j/columns*1.55,u*1.65);
      dye.copy(lagoon).lerp(foam,smooth(.31,.91,u)*(.58+.29*vein)).lerp(violet,(1-vein)*.25);
      const edge=smooth(.78,.99,Math.abs(v))*smooth(.21,.87,u);
      dye.lerp(foam,.45*edge);
      colors.push(dye.r,dye.g,dye.b);
      if(i<rows&&j<columns){
        const n=i*(columns+1)+j;
        indices.push(n,n+1,n+columns+1,n+1,n+columns+2,n+columns+1);
      }
    }
    geom.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geom.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geom.setIndex(indices);geom.computeVertexNormals();
    mold.set(key,geom);
  }
  const mesh=new T.Mesh(mold.get(key),material);
  mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  return mesh;
}

function barnacles(body){
  const random=seeded(51126);
  const slate=paint("stone","#9da897");
  for(const [x,y,z,lean] of [[-.30,.963,.073,-.27],[.225,.926,.310,.42],[-.369,.838,.431,-.69]]){
    const reef=joint(body,x,y,z);reef.rotation.z=lean;
    for(let i=0;i<4;i++){
      const a=i*2.399,spread=.052+i*.025;
      const shell=joint(reef,Math.cos(a)*spread,-spread*.28,Math.sin(a)*spread);
      shell.rotation.set(.15*(random()-.5),.10,Math.sin(a)*.29);
      const size=.67+random()*.39;
      shell.scale.setScalar(size);
      model(shell,"pier-layered-barnacle",[[0,.054,.047],[.012,.068,.061],[.053,.052,.046],[.080,.040,.034],[.089,.052,.047],[.097,.040,.039]],
        [0,0,0],"#c1ba9b","stone",{around:22,deform:(a,y)=>1+.104*Math.cos(a*6+y*21)});
      swell(shell,[0,.090,0],[.035,.009,.035],"#665e54","stone");
      const rim=swell(shell,[0,.095,0],[.022,.006,.017],"#c4b19b","glaze");rim.material=slate;
    }
  }
}

export function pierGuardian(body,groups){
  const energy={value:0};
  const plates=nacre(energy,"shell"),finPaint=nacre(energy,"fin");
  const pearlTone="#c4ded2",dark="#27445c";
  const reef=groups.reef={energy,fans:[],limbs:[],eyes:[],gills:[]};
  groups.pincers=[];
  const abdomen=castReef(body,"pier-dark-abdomen",[[.105,.052,.081],[.147,.339,.384],[.276,.523,.560],[.430,.591,.655],
    [.549,.541,.584],[.664,.384,.444],[.711,.188,.229],[.738,.030,.067]],[0,0,.056],plates,clawDye);
  abdomen.userData.material=true;
  const outer=[[.392,.375,.413,0,.120],[.433,.601,.547,0,.102],[.522,.701,.642,0,.119],
    [.652,.696,.650,0,.128],[.789,.599,.592,0,.133],[.922,.463,.462,-.015,.130],
    [1.013,.292,.316,-.047,.151],[1.075,.139,.170,-.075,.175],[1.091,.028,.044,-.084,.180]];
  const scallop=(a,y)=>1+(.045+.025*smooth(.71,.49,y))*Math.cos(a*5-y*8)+.029*Math.sin(a*11+y*33);
  castReef(body,"pier-deepwater-carapace",outer,[0,0,0],plates,carapaceDye,scallop,56);
  castReef(body,"pier-carapace-fold",[[.398,.427,.453,0,.112],[.423,.601,.552,0,.109],
    [.453,.654,.589,0,.109],[.493,.667,.594,0,.109]],[0,0,0],plates,clawDye,scallop,50);
  for(const side of [-1,1]){
    const seam=[];
    for(let i=0;i<=22;i++){
      const a=side*(.33+i*.112),y=.505+Math.sin(i*.28)*.018,flange=scallop(a,y);
      seam.push([Math.sin(a)*.698*flange,y,.116-Math.cos(a)*.634*flange]);
    }
    stitch(body,seam,.012,"#a3c3bd","glaze");
    for(let i=0;i<4;i++){
      const start=.31+i*.123,brim=joint(body,side*(.594+i*.012),.565+.028*Math.sin(i*.71),start-.312);
      const roll=side*(-1.04-i*.053);
      brim.rotation.set(.14+i*.09,side*.28,roll);
      castReef(brim,"pier-overlapping-gill",[[-.04,.022,.029],[.001,.083,.065],[.056,.121,.118],
        [.104,.109,.109],[.155,.074,.076],[.191,.031,.040],[.204,.002,.009]],
      [0,0,0],plates,clawDye,(a,y)=>1+.074*Math.sin(a*7.-y*45.),34);
      stitch(brim,[[0,.026,-.049],[side*.044,.050,-.091],[side*.056,.103,-.103],[side*.018,.154,-.065]],
        .0057,"#b2cab6","glaze");
      reef.gills.push({brim,side,roll,rank:i});
    }
    for(let i=0;i<3;i++){
      const branch=joint(body,side*(.493-i*.063),.823+i*.035,-.092+i*.277);
      const pitch=.076+i*.12,roll=-side*(.61+i*.116);
      branch.rotation.set(pitch,side*.12,roll);
      reef.fans.push({branch,side,pitch,roll,rank:i});
      const blade=fan(branch,side,i,finPaint);
      if(side===-1&&i===0)blade.userData.material=true;
      stitch(branch,[[0,.018,0],[side*.063,.155,-.067],[side*.136,.257,-.130],[side*.236,.326-i*.025,-.202]],
        .0094,"#9dbdb9","glaze");
    }
  }
  barnacles(body);
  const head=groups.head;head.position.set(0,.421,-.476);
  groups.waterContact=joint(head,0,.018,-.199);
  castReef(head,"pier-rimmed-face",[[-.140,.071,.081],[-.108,.244,.190],[-.025,.328,.228],
    [.081,.304,.205],[.160,.219,.132],[.193,.090,.063]],[0,0,.008],plates,clawDye);
  stitch(head,[[-.113,-.049,-.189],[-.055,-.075,-.213],[.041,-.081,-.216],[.110,-.054,-.191]],.010,dark,"clay");
  for(const side of [-1,1]){
    const stalk=joint(head,side*.189,.066,-.048);
    const lens=joint(stalk,side*.042,.148,-.082);
    const iris=joint(lens,-side*.009,.001,-.058);
    reef.eyes.push({stalk,lens,iris,side});
    model(stalk,"pier-curved-stalk",[[0,.045,.050],[.040,.064,.058,side*.015,-.024],[.108,.069,.058,side*.032,-.053],
      [.160,.050,.043,side*.045,-.078]],[0,0,0],"#527f87","glaze",{around:31});
    swell(lens,[0,0,0],[.109,.107,.089],pearlTone,"glaze");
    swell(lens,[0,.003,-.059],[.075,.069,.044],"#253745","eye");
    swell(iris,[-side*.004,.002,-.030],[.060,.063,.021],"#cf9a50","eye");
    swell(iris,[-side*.004,.001,-.043],[.029,.045,.013],"#241f2a","eye");
    swell(iris,[-.013,.016,-.052],[.016,.016,.010],"#ffefd5","glaze");
    swell(iris,[.011,-.013,-.052],[.010,.009,.005],"#9fcad8","glaze");
    const hood=stitch(lens,[[side*-.079,.037,-.044],[-side*.021,.075,-.069],[side*.069,.052,-.061]],
      .018,"#91bfb4","glaze");
    hood.castShadow=false;
    for(let i=0;i<3;i++){
      const hip=joint(body,side*.492,.328,.005+i*.245);
      const knee=joint(hip,side*(.243+.016*i),.035,.034+i*.027);
      const toe=joint(knee,side*.118,-.166,.048);
      groups.legs.push(hip);
      reef.limbs.push({hip,knee,toe,side,rank:i});
      const femur=castReef(hip,"pier-jointed-leg",[[-.028,.046,.054],[.023,.071,.073],[.119,.081,.082],
        [.215,.076,.070],[.252,.063,.071]],[0,0,0],plates,clawDye,undefined,29);
      femur.rotation.z=-side*1.48;
      swell(knee,[0,.004,.002],[.102,.093,.102],"#436f82","glaze");
      const shin=castReef(knee,"pier-leg-shin",[[-.204,.060,.065],[-.176,.073,.079],[-.078,.091,.078],
        [-.013,.078,.080],[.034,.063,.066]],[.007*side,0,0],plates,clawDye,undefined,29);
      shin.rotation.z=side*.53;
      castReef(toe,"pier-hooked-deck-foot",[[-.163,.011,.022,.033*side,-.034],[-.148,.048,.061,.027*side,-.022],
        [-.093,.067,.076,side*.017,-.008],[-.028,.060,.076],[.012,.041,.058]],[0,0,0],plates,clawDye,undefined,26);
    }
    const arm=joint(body,side*.449,.425,-.368);
    groups.arms.push(arm);
    stitch(arm,[[0,0,.028],[side*.188,-.014,-.105],[side*.319,-.023,-.321]],.096,"#426f81","glaze");
    swell(arm,[side*.249,-.014,-.227],[.135,.112,.115],"#759ba0","glaze");
    const palm=joint(arm,side*.326,.004,-.354);
    palm.scale.set(side<0?1.40:1.29,1.27,1.16);
    const clawCurve=(a,y)=>1+.053*Math.sin(a*5+y*18)+.020*Math.cos(a*9-y*15);
    castReef(palm,"pier-banded-claw",[[-.164,.042,.048],[-.116,.140,.130],[-.033,.207,.168],
      [.106,.221,.159],[.191,.179,.129],[.219,.129,.105]],[0,0,0],plates,clawDye,clawCurve,45);
    const jab=joint(palm,side*.073,.112,-.018);
    castReef(jab,`pier-fixed-pincer-${side}`,[[-.019,.114,.097],[.034,.138,.104],[.156,.114,.083,-side*.018],
      [.261,.076,.066,-side*.064],[.323,.046,.045,-side*.118],[.347,.006,.009,-side*.163]],
      [0,0,0],plates,clawDye,clawCurve,38);
    const thumb=joint(palm,-side*.131,.071,.013);
    castReef(thumb,`pier-mobile-pincer-${side}`,[[0,.078,.080],[.070,.086,.071],[.158,.075,.061,side*.031],
      [.228,.038,.040,side*.069],[.262,.006,.009,side*.125]],[0,0,0],plates,clawDye,clawCurve,33);
    for(let i=0;i<3;i++)swell(jab,[-side*(.102+i*.016),.117+i*.054,-.015],[.028,.028,.036],pearlTone,"glaze");
    const tip=joint(jab,-side*.13,.302,-.044);
    groups.pincers.push({arm,palm,jab,thumb,tip,side});
  }
}
