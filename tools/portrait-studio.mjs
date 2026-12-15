import * as T from "three";
import { creature, vanish } from "../src/actors.mjs";
import { characterMaterialsReady } from "../src/character-craft.mjs";

const tile=144,columns=6;
const species=Object.entries(SPECIES);
const subjects=[
  ...species.map(([key])=>({slot:key,key,level:1})),
  ...STARTERS.flatMap(key=>[3,6].map(level=>({slot:key+"-"+level,key,level})))
];
const rows=Math.ceil(subjects.length/columns);
const atlas=document.querySelector("#portrait-atlas");
const canvas=document.createElement("canvas");
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);
renderer.setSize(tile,tile);
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.09;
renderer.setClearColor(new T.Color("#000000"),0);
atlas.width=tile*columns;
atlas.height=tile*rows;
const painter=atlas.getContext("2d");
const stage=new T.Scene();
const lens=new T.OrthographicCamera(-1,1,1,-1,.1,24);
stage.add(new T.HemisphereLight("#e6ecfa","#5b4453",2.36));
const keyLight=new T.DirectionalLight("#ffe7c2",3.18);
keyLight.position.set(-3.8,5.2,-3.8);
const fill=new T.DirectionalLight("#b6d9ff",1.14);
fill.position.set(3.5,1.62,-2.87);
const edge=new T.DirectionalLight("#ffe0b9",2.22);
edge.position.set(2.05,3.95,4.41);
stage.add(keyLight,fill,edge);

const local=new T.Box3(),bounds=new T.Box3();
const aim=new T.Vector3(),size=new T.Vector3();
const dyer=new T.Color(),palette=new T.Color();

function artwork(index,subject){
  const specimen=SPECIES[subject.key];
  const actor=creature(subject.key,specimen);
  stage.add(actor.root);
  actor.update({x:0,y:0,z:0,turn:-.23,time:0,dt:1,still:true,level:subject.level});
  actor.root.updateMatrixWorld(true);
  bounds.makeEmpty();
  actor.body.traverseVisible(part=>{
    if(!part.isMesh)return;
    if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
    bounds.union(local.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld));
  });
  bounds.getSize(size);bounds.getCenter(aim);
  aim.y+=size.y*(specimen.model==="crab"?.066:.10);
  const margin=1.13;
  const radius=Math.max(size.x*.48+size.z*.075,size.y*.50)*margin;
  lens.left=lens.bottom=-radius;lens.right=lens.top=radius;
  lens.position.set(aim.x-.70,aim.y+.88,aim.z-6);
  lens.lookAt(aim);
  lens.updateProjectionMatrix();
  renderer.render(stage,lens);
  const x=index%columns*tile,y=Math.floor(index/columns)*tile;
  painter.save();
  painter.translate(x,y);
  painter.beginPath();
  painter.rect(0,0,tile,tile);
  painter.clip();
  palette.set(specimen.color);
  const glow=painter.createRadialGradient(tile*.38,tile*.31,tile*.05,tile*.49,tile*.48,tile*.71);
  glow.addColorStop(0,dyer.set("#846d62").lerp(palette,.32).getStyle());
  glow.addColorStop(.53,dyer.set("#46546a").lerp(palette,.23).getStyle());
  glow.addColorStop(1,dyer.set("#182630").lerp(palette,.09).getStyle());
  painter.fillStyle=glow;painter.fillRect(0,0,tile,tile);
  painter.fillStyle="#fff2cb0c";
  for(let grain=0;grain<22;grain++){
    painter.fillRect((grain*37+index*23)%tile,(grain*53+index*7)%tile,1,1);
  }
  painter.drawImage(canvas,0,0);
  painter.restore();
  vanish(actor);
}

const button=document.querySelector("#save-atlas");
const save=(url,name)=>{
  const link=document.createElement("a");link.href=url;link.download=name;link.click();
};
button.addEventListener("click",()=>save(window.portraitStudio.webP,"duel-portraits.webp"));
document.querySelector("#save-index").addEventListener("click",()=>{
  save("data:text/javascript;charset=utf-8,"+encodeURIComponent(window.portraitStudio.index),"portrait-data.js");
});

// Warm the shared textile materials so the exported atlas uses the loaded image textures.
const warm=creature("current",SPECIES.current);
vanish(warm);
const deadline=performance.now()+12000;
while(!characterMaterialsReady()&&performance.now()<deadline) {
  await new Promise(resolve=>requestAnimationFrame(resolve));
}
if(!characterMaterialsReady())throw Error("Character textures did not load.");
subjects.forEach((subject,i)=>artwork(i,subject));
const index=Object.fromEntries(subjects.map(({slot},i)=>[slot,i]));
window.portraitStudio={
  webP:atlas.toDataURL("image/webp",.93),
  index:"const DUEL_PORTRAIT_ATLAS = "+JSON.stringify({columns,rows,slots:index},null,2)+";\n"
};
button.disabled=false;
document.querySelector("#save-index").disabled=false;
document.querySelector("#studio-status").textContent=subjects.length+"개 초상화";
renderer.dispose();
