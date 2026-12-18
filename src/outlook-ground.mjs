import { blend, clamp, smooth } from "./visual.mjs";

export function trackDistance(x,z,points){
  let nearest=Infinity;
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i];
    const dx=bx-ax,dz=bz-az;
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    nearest=Math.min(nearest,(x-ax-dx*t)**2+(z-az-dz*t)**2);
  }
  return Math.sqrt(nearest);
}

export function outlookHeight(outlook,x,z,height){
  if(!outlook)return height;
  const pool=outlook.pool;
  if(pool){
    const distance=Math.hypot((x-pool.x)/pool.rx,(z-pool.z)/pool.rz);
    if(distance>=1.55)return height;
    const bank=pool.level+blend(-.55,.38,smooth(.66,1.25,distance));
    return blend(height,bank,1-smooth(1.00,1.55,distance));
  }
  const {rise,terrace}=outlook;
  if(terrace){
    const distance=Math.hypot((x-terrace.x)/terrace.rx,(z-terrace.z)/terrace.rz);
    return blend(height,terrace.level,1-smooth(.78,1.45,distance));
  }
  return rise?height+rise.height*(1-smooth(.8,rise.radius,Math.hypot(x-rise.x,(z-rise.z)*.91))):height;
}
