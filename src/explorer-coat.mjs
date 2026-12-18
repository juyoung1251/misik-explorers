import * as T from "three";
import { PI, TAU, blend, smooth } from "./visual.mjs";
import { springMotion } from "./explorer-cloth.mjs";

const columns=64;
const chest=[
  [.934,.298,.263,.011],[.943,.319,.279,.011],[.960,.330,.289,.011],[.981,.319,.280,.010],
  [1.016,.317,.277,.008],[1.036,.307,.270,.005],[1.053,.289,.253,-.002],[1.079,.296,.252,-.005],
  [1.121,.313,.249,-.011],[1.172,.331,.244,-.014],
  [1.213,.344,.242,-.016],[1.247,.346,.230,-.014],[1.279,.343,.218,-.012],
  [1.314,.333,.208,-.008],[1.348,.325,.199,-.004],[1.384,.313,.189,.003],
  [1.418,.289,.178,.008],[1.449,.255,.167,.005],[1.475,.201,.144,.001],
  [1.493,.164,.130,.004],[1.504,.137,.117,.009]
];
const underarm=9,shoulderTop=17,sleeveHalf=6;
const cuff=[
  [.18,-.064,.159,.156],[.32,-.103,.159,.147],[.47,-.139,.155,.145],
  [.61,-.184,.152,.136],[.73,-.214,.146,.128],[.80,-.233,.140,.122],
  [.84,-.240,.147,.132],[.87,-.252,.150,.133],[.91,-.272,.146,.130],
  [.95,-.293,.139,.122],[.982,-.301,.132,.115],[1,-.304,.118,.101]
];

function clothMaterial(base){
  const material=base.clone(),setup=base.onBeforeCompile,key=base.customProgramCacheKey();
  material.side=T.DoubleSide;
  material.customProgramCacheKey=()=>key+"-explorer-trail-jacket";
  material.onBeforeCompile=function(shader,renderer){
    setup.call(this,shader,renderer);
    shader.vertexShader=`
      attribute vec2 garmentMark;
      varying vec2 garmentDetail;
      varying vec3 garmentPoint;
    `+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      garmentDetail=garmentMark;
      garmentPoint=position;
    `);
    shader.fragmentShader=`
      varying vec2 garmentDetail;
      varying vec3 garmentPoint;
      float seamBand(float position,float width){
        float aa=max(.0003,fwidth(position)*.85);
        return 1.-smoothstep(width-aa,width+aa,abs(position));
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec3 p=garmentPoint;
      float t=garmentDetail.x,ring=garmentDetail.y;
      float torso=(1.-smoothstep(.005,.070,t))*
        (1.-smoothstep(-.135,-.071,p.z))*smoothstep(1.025,1.13,p.y);
      float center=p.x+.012;
      float zip=smoothstep(1.01,1.05,p.y)*(1.-smoothstep(1.451,1.474,p.y));
      float tooth=pow(.5+.5*cos(p.y*593.),1.6)*(1.-smoothstep(.90,2.3,fwidth(p.y)*593.));
      float seam=seamBand(center,.018);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.033,.070,.104),torso*zip*seam*.96);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.78,.82),torso*zip*seamBand(center,.0058)*(.35+tooth*.64));
      float shoulder=p.y-(1.29+(1.-abs(p.z)*5.)*.044-p.x*.090);
      diffuseColor.rgb*=1.-seamBand(shoulder,.0043)*.24*(1.-smoothstep(.08,.15,t));
      float pocket=abs(p.x)-(.160+.71*(p.y-1.126));
      float slash=seamBand(pocket,.0085)*smoothstep(1.036,1.068,p.y)*(1.-smoothstep(1.142,1.161,p.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.031,.074,.103),torso*slash*.84);
      float ribbing=pow(.5+.5*cos(ring*585.),3.)*(1.-smoothstep(.25,.72,fwidth(ring)*93.));
      float band=smoothstep(1.73,1.91,t)+smoothstep(.9,.947,t)*(1.-smoothstep(1.,1.06,t));
      diffuseColor.rgb*=1.-band*(.16+ribbing*.10);
      diffuseColor.rgb*=1.-(seamBand(t-.905,.010)+seamBand(t-1.947,.009))*.24;
    `);
  };
  return material;
}

function garmentSurface(root,label,material,meshData){
  const {points,indices,uv,colors,detail}=meshData;
  const geometry=new T.BufferGeometry();
  const positions=new T.Float32BufferAttribute(points,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position",positions);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute("garmentMark",new T.Float32BufferAttribute(detail,2));
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,material);
  mesh.name=label;mesh.frustumCulled=false;
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.geometry=true;
  root.add(mesh);
  const normal=new T.Vector3(),other=new T.Vector3();
  function update(seams){
    positions.needsUpdate=true;
    geometry.computeVertexNormals();
    for(const [a,b] of seams){
      const normals=geometry.attributes.normal;
      normal.fromBufferAttribute(normals,a).add(other.fromBufferAttribute(normals,b)).normalize();
      normals.setXYZ(a,normal.x,normal.y,normal.z);
      normals.setXYZ(b,normal.x,normal.y,normal.z);
    }
  }
  return {positions,update};
}

const meshArrays=()=>({points:[],uv:[],colors:[],indices:[],detail:[]});
function drawSeams(data,ring,yRows,count){
  data.uv.push(ring,yRows);
  data.detail.push(count,ring);
}

function torsoGrain(angle,y){
  return 1+.026*Math.sin(angle*6+y*8.9)+.022*Math.cos(angle*11-y*19);
}

function torso(body,arms,material,dye){
  const data=meshArrays(),{points,indices,colors}=data;
  const sideColors=new T.Color(),binding=new T.Color("#243449");
  const stride=columns+1,seams=[];
  const sockets=[columns*.75,columns*.25].map(center=>({left:center-sleeveHalf,right:center+sleeveHalf}));
  for(let i=0;i<chest.length;i++){
    const [y,w,d,z]=chest[i];
    for(let j=0;j<=columns;j++){
      const angle=j/columns*TAU;
      const noise=torsoGrain(angle,y);
      const x=Math.sin(angle)*w*noise;
      const bias=x+.012;
      const fold=.009*(1-smooth(.01,.075,Math.abs(bias)))*smooth(1.10,1.22,y);
      const front=Math.cos(angle);
      points.push(x,y,z-(d*noise+fold*Math.max(0,front))*front);
      drawSeams(data,j/columns,(y-chest[0][0])*1.71,0);
      dye(sideColors,angle,y);
      sideColors.lerp(binding,1-smooth(.943,.990,y));
      colors.push(sideColors.r,sideColors.g,sideColors.b);
      if(j<columns&&i<chest.length-1&&
        !(i>=underarm&&i<shoulderTop&&sockets.some(({left,right})=>j>=left&&j<right))){
        const v=i*stride+j;
        indices.push(v,v+stride,v+1,v+1,v+stride,v+stride+1);
      }
    }
    seams.push([i*stride,i*stride+columns]);
  }
  const sleeves=sockets.map(({left,right},sideIndex)=>{
    const side=sideIndex?1:-1,boundary=[];
    for(let j=left;j<right;j++)boundary.push(underarm*stride+j);
    for(let i=underarm;i<shoulderTop;i++)boundary.push(i*stride+right);
    for(let j=right;j>left;j--)boundary.push(shoulderTop*stride+j);
    for(let i=shoulderTop;i>underarm;i--)boundary.push(i*stride+left);
    const count=boundary.length;
    const rim=boundary.map((id)=>{
      const p=new T.Vector3().fromArray(points,id*3);
      const mid=(chest[underarm][0]+chest[shoulderTop][0])*.50;
      const angle=Math.atan2((p.z+.009)/.114,side*(p.y-mid)/.139);
      return {p,x:Math.cos(angle),z:Math.sin(angle),angle};
    });
    let row=boundary;
    const rings=cuff.map(([t,y,w,d])=>{
      const start=points.length/3;
      const shell=rim.map((point,j)=>{
        const angle=point.angle;
        const surface=1+(.054*Math.cos(angle*6+t*13)+.023*Math.sin(angle*10-t*18))*Math.sin(t*PI);
        const sleeve=new T.Vector3(side*.023+point.x*w*surface,y+.011*Math.sin(angle*5+t*11),
          .007+point.z*d*surface);
        points.push(...point.p);
        drawSeams(data,j/count,1+t*.83,t);
        dye(sideColors,side*(PI*.50+point.z*.46),1.35+y*.75,t);
        sideColors.lerp(binding,smooth(.918,.974,t)*.94);
        colors.push(sideColors.r,sideColors.g,sideColors.b);
        const next=(j+1)%count;
        indices.push(row[j],start+j,row[next],row[next],start+j,start+next);
        return sleeve;
      });
      row=rim.map((_,i)=>start+i);
      return {start,t,shell};
    });
    return {arm:arms[sideIndex].arm,rim,rings,last:null};
  });
  const surface=garmentSurface(body,"Contoured trail jacket and joined sleeves",material,data);
  const p=new T.Vector3(),point=new T.Vector3();
  function pose(){
    let changed=false;
    for(const sleeve of sleeves){
      const {arm,rim,rings,last}=sleeve;
      if(last&&Math.abs(last.dot(arm.quaternion))>.999999)continue;
      if(last)last.copy(arm.quaternion);
      else sleeve.last=arm.quaternion.clone();
      changed=true;
      arm.updateMatrix();
      for(const {t,start,shell} of rings)for(const [column,edge] of rim.entries()){
        point.copy(shell[column]).applyMatrix4(arm.matrix);
        p.copy(edge.p).lerp(point,smooth(0,.65,t));
        const inflation=Math.sin(Math.min(1,t/.69)*PI)*.025;
        p.x+=Math.sign(arm.position.x)*inflation;
        surface.positions.setXYZ(start+column,p.x,p.y,p.z);
      }
    }
    if(changed)surface.update(seams);
  }
  pose();
  return pose;
}

function waistband(body,material,dye){
  const rows=10,stride=columns+1,data=meshArrays(),grid=[],seams=[];
  const {points,indices,colors}=data,tone=new T.Color(),edge=new T.Color("#26364d");
  const [baseY,baseWidth,baseDepth,baseZ]=chest[0];
  for(let i=0;i<=rows;i++){
    const v=i/rows;
    for(let j=0;j<=columns;j++){
      const a=j/columns*TAU, s=Math.sin(a),c=-Math.cos(a);
      const grain=blend(torsoGrain(a,baseY),1+.018*Math.cos(a*8),v);
      const width=blend(baseWidth,.330,v)*grain,depth=blend(baseDepth,.244,v)*grain;
      const y=baseY-.105*v+v*Math.cos(a)*.014;
      const x=s*width,z=c*depth;
      points.push(x,y,baseZ+z);
      drawSeams(data,j/columns,v*.31,1+v);
      dye(tone,a,y);
      tone.lerp(edge,.28+v*.63);
      colors.push(tone.r,tone.g,tone.b);
      grid.push({x,y,z,v});
      if(i<rows&&j<columns){
        const k=i*stride+j;
        indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
      }
    }
    seams.push([i*stride,i*stride+columns]);
  }
  const surface=garmentSurface(body,"Ribbed expedition jacket waistband",material,data);
  const sway=springMotion(13.5);
  function pose({wave=0,turn=0,send=0,cover=0,kneel=0,dt=0,still=false}={}){
    const lean=sway(turn*.086+wave*.069-send*.043+cover*.022,dt,still);
    for(const [i,{x,y,z,v}] of grid.entries()){
      surface.positions.setXYZ(i,x+(z*lean+x*kneel*.078)*v,y-z*cover*.044*v,baseZ+z-x*lean*v);
    }
    surface.update(seams);
  }
  return pose;
}

export function tailoredCoat(body,arms,base,dye){
  const material=clothMaterial(base);
  const poseSleeves=torso(body,arms,material,dye);
  const poseWaist=waistband(body,material,dye);
  return {pose(values){poseSleeves();poseWaist(values);}};
}
