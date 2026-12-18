import { smooth } from "./visual.mjs";

export function coveredView(name,roof,x,z,width,depth){
  return {name,roof,x,z,halfWidth:width*.5,halfDepth:depth*.5};
}

export function platformHeight(x,z,centerX,centerZ,halfWidth,halfDepth){
  return smooth(-.13,.12,Math.min(halfWidth-Math.abs(x-centerX),halfDepth-Math.abs(z-centerZ)));
}

export function readCoveredView(rooms,player){
  let weight=0,area="",changed=false;
  for(const {name,roof,x,z,halfWidth,halfDepth} of rooms){
    const clearance=player?Math.min(halfWidth-Math.abs(player.x-x),halfDepth-Math.abs(player.z-z)):-Infinity;
    // Pull in before the eave. Separate entry and exit thresholds avoid flicker at the edge.
    const visible=clearance<(roof.visible?-.20:-.35);
    changed ||= roof.visible!==visible;
    roof.visible=visible;
    const approach=smooth(-1.18,.26,clearance);
    if(approach>weight){
      weight=approach;
      area=name;
    }
  }
  return {weight,area,changed};
}

export function castleView(x,z){
  const crossing=(1-smooth(1.52,2.86,Math.abs(z-1.55)))*smooth(8.58,10.72,x)*(1-smooth(15.72,17.08,x));
  const stairs=(1-smooth(1.24,2.88,Math.abs(z+9.40)))*(1-smooth(2.54,3.76,Math.abs(x)));
  const room=smooth(15.10,17.3,x),entry=1-smooth(4.38,7.92,z);
  const weight=Math.max(crossing,stairs,.46*room,.43*entry);
  const area=crossing>.35?"east-passage":stairs>.35?"stairs":room>.5?"annex":entry>.5?"hall":"";
  return {weight,area};
}
