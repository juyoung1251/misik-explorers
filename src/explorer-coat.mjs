import * as T from "three";
import { PI, TAU, blend, clamp, smooth } from "./visual.mjs";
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
  material.customProgramCacheKey=()=>key+"-explorer-sewn-lapels";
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
      float left=p.x-(.087-(p.y-1.18)*1.115);
      float right=p.x-((p.y-1.27)*1.52-.020);
      float lapel=seamBand(left,.042);
      float under=seamBand(right,.034)*smoothstep(1.281,1.328,p.y);
      float cut=max(lapel,under*(1.-lapel));
      float edge=max(seamBand(left+.031,.009),seamBand(right-.025,.008)*under)*(1.-smoothstep(1.46,1.51,p.y));
      float stitches=pow(.5+.5*cos(p.y*462.+left*15.),5.)*(1.-smoothstep(.93,2.6,fwidth(p.y)*462.));
      vec3 fabric=diffuseColor.rgb;
      diffuseColor.rgb=mix(fabric,fabric*vec3(.69,.81,.78),cut*torso*.57);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.54,.32),torso*edge*(.83+.08*stitches));
      diffuseColor.rgb*=1.-torso*.19*seamBand(left-.048,.012);
      float binding=(smoothstep(.945,.964,p.y)*(1.-smoothstep(1.026,1.047,p.y)))*(1.-smoothstep(.015,.075,t));
      float fold1=seamBand(p.y-.970-.005*sin(p.x*17.+p.z*11.),.010);
      float fold2=seamBand(p.y-1.001+.004*cos(p.x*13.-p.z*17.),.008);
      diffuseColor.rgb*=1.-binding*(fold1*.19+fold2*.11);

      float cuffs=seamBand(t-.883,.011)+seamBand(t-.940,.010);
      float hem=seamBand(t-1.965,.007);
      float thread=pow(.5+.5*cos(ring*221.),5.)*(1.-smoothstep(.23,.69,fwidth(ring)*34.));
      float cuffbraid=seamBand(t-.916-.010*cos(ring*118.),.009)*smoothstep(.866,.89,t);
      diffuseColor.rgb*=1.-cuffs*.16-hem*.19;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.52,.32),cuffbraid*thread*.58);
      diffuseColor.rgb*=1.+hem*thread*.32;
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
  const sideColors=new T.Color(),linen=new T.Color("#e0c39a"),shadow=new T.Color("#968165"),binding=new T.Color("#d6b68b");
  const stride=columns+1,seams=[];
  const sockets=[columns*.75,columns*.25].map(center=>({left:center-sleeveHalf,right:center+sleeveHalf}));
  for(let i=0;i<chest.length;i++){
    const [y,w,d,z]=chest[i];
    for(let j=0;j<=columns;j++){
      const angle=j/columns*TAU;
      const noise=torsoGrain(angle,y);
      const x=Math.sin(angle)*w*noise;
      const bias=x-(.087-(y-1.18)*1.115);
      const fold=.009*(1-smooth(.01,.075,Math.abs(bias)))*smooth(1.10,1.22,y);
      const front=Math.cos(angle);
      points.push(x,y,z-(d*noise+fold*Math.max(0,front))*front);
      drawSeams(data,j/columns,(y-chest[0][0])*1.71,0);
      dye(sideColors,angle,y);
      sideColors.lerp(binding,smooth(.934,.945,y)*(1-smooth(1.026,1.052,y)));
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
        dye(sideColors,side*(PI*.50+point.z*.46),1.36+y*.82);
        const lip=smooth(.798,.843,t);
        sideColors.lerp(linen,lip*.96).lerp(shadow,.37*smooth(.952,1,t));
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
  const surface=garmentSurface(body,"Explorer coat with joined sleeves",material,data);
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

function skirt(body,legs,material,dye){
  const rows=24,stride=columns+1,data=meshArrays();
  const {points,indices,colors}=data;
  const grid=[],seams=[],tone=new T.Color(),edge=new T.Color("#9aab81");
  const [waistY,waistWidth,waistDepth,waistZ]=chest[0];
  for(let i=0;i<=rows+3;i++){
    const v=Math.min(1,i/rows),lip=Math.max(0,i-rows);
    const trim=[0,.005,.004,-.009][lip],raise=[0,-.009,-.015,-.010][lip];
    for(let j=0;j<=columns;j++){
      const a=j/columns*TAU;
      const s=Math.sin(a),c=-Math.cos(a),spread=smooth(.07,1,v);
      const fold=.069*Math.cos(a*7+.36-v*2.1)+.026*Math.sin(a*11+v*3.7);
      const grain=1+(torsoGrain(a,waistY)-1)*(1-spread)+spread*fold;
      const width=blend(waistWidth,.379,v)*grain+trim;
      const depth=blend(waistDepth,.334,v)*grain+trim;
      const y=waistY-.281*v+spread*(Math.sin(a*4+.83)*.019+Math.cos(a*2)*.013)+raise;
      const x=s*width,z=c*depth;
      const r=Math.hypot(x,z);
      points.push(x,y,waistZ+z);
      drawSeams(data,j/columns,v*.73,1+v);
      dye(tone,a,y);
      tone.lerp(edge,(v>.915?.18:.0)+lip*.09).multiplyScalar(1-.19*lip/3);
      colors.push(tone.r,tone.g,tone.b);
      grid.push({y,v,a,r,dx:x/r,dz:z/r});
      if(i<rows+3&&j<columns){
        const k=i*stride+j;
        indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
      }
    }
    seams.push([i*stride,i*stride+columns]);
  }
  const surface=garmentSurface(body,"Continuous explorer skirt and rolled hem",material,data);
  const hips=legs.map(()=>({start:new T.Vector3(),end:new T.Vector3()}));
  const local=new T.Matrix4(),axis=new T.Vector3();
  const twistSpring=springMotion(8.1),flareSpring=springMotion(12.2);
  let report={twist:0,flare:0,kneeEase:0};
  function pose({wave=0,turn=0,cover=0,send=0,kneel=0,recover=0,time=0,dt=0,still=false}={}){
    body.updateMatrix();
    local.copy(body.matrix).invert();
    for(const [i,{start,end}] of hips.entries()){
      start.copy(legs[i].upper.position).applyMatrix4(local);
      end.copy(legs[i].lower.position).applyMatrix4(local);
    }
    const twist=twistSpring(turn*.60-send*.27+cover*.12+wave*.16,dt,still);
    const flare=flareSpring(Math.abs(wave)*.51+send*.34+cover*.40+kneel*.31-recover*.12,dt,still);
    let eased=0;
    for(const [i,{y,v,a,r,dx,dz}] of grid.entries()){
      const loose=smooth(.14,1,v);
      const wrinkle=still?0:Math.sin(time*6.2-a*3.0+v*4.4)*.011*Math.abs(wave);
      const angle=twist*loose;
      const c=Math.cos(angle),s=Math.sin(angle);
      const rx=dx*c+dz*s,rz=dz*c-dx*s;
      const tilt=(rz*send*.021-rz*cover*.039+rx*kneel*.014)*loose;
      const h=y+tilt;
      let size=r+loose*(flare*.076+wrinkle);
      if(loose>0)for(const {start,end} of hips){
        const distance=end.y-start.y;
        const line=Math.abs(distance)>.001?clamp((h-start.y)/distance,0,1):.5;
        for(let j=-1;j<=1;j++){
          const at=clamp(line+j*.19,0,1);
          axis.lerpVectors(start,end,at);
          const above=h-axis.y;
          const along=rx*axis.x+rz*(axis.z-waistZ);
          const across=axis.x*rz-(axis.z-waistZ)*rx;
          const radius=.171-at*.047;
          const span=radius*radius-across*across-above*above;
          if(span>0)size=Math.max(size,blend(r,along+Math.sqrt(span)+.026,smooth(.02,.37,v)));
        }
      }
      const allowed=r+loose*(.173+Math.max(0,-rz)*.085);
      size=Math.min(size,allowed);
      eased=Math.max(eased,size-r-flare*.076*loose);
      surface.positions.setXYZ(i,rx*size,h,waistZ+rz*size);
    }
    surface.update(seams);
    report={twist,flare,kneeEase:eased};
  }
  return {pose,get report(){return report;}};
}

export function tailoredCoat(body,arms,legs,base,dye){
  const material=clothMaterial(base);
  const poseSleeves=torso(body,arms,material,dye);
  const hem=skirt(body,legs,material,dye);
  return {pose(values){poseSleeves();hem.pose(values);},get report(){return hem.report;}};
}
