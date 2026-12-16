import { PI, clamp, smooth } from "./visual.mjs";

export const WILD_ENTRANCE_LENGTH=.94;

const profiles={
  leaf:{crouch:[.015,.23],flight:[.19,.61],land:[.55,.82],height:.57,travel:[.15,.59],bank:-.34,camera:.39},
  spore:{crouch:[.015,.39],flight:[.28,.62],land:[.58,.83],height:.18,travel:[.24,.64],bank:.13,camera:.30},
  rush:{crouch:[0,.28],flight:[.17,.39],land:[.41,.76],height:.10,travel:[.055,.52],bank:-.47,camera:.43},
  swoop:{crouch:[0,.39],flight:[.01,.73],land:[.62,.87],height:.62,travel:[.04,.67],bank:.55,camera:.47},
  ripple:{crouch:[0,.24],flight:[.11,.70],land:[.47,.78],height:.37,travel:[.07,.68],bank:-.30,camera:.34},
  snack:{crouch:[.20,.82],flight:[.42,.60],land:[.65,.83],height:.035,travel:[.17,.74],bank:.13,camera:.26},
  shell:{crouch:[0,.44],flight:[.20,.60],land:[.52,.86],height:.055,travel:[.14,.69],bank:-.20,camera:.29},
  step:{crouch:[0,.28],flight:[.17,.57],land:[.50,.80],height:.13,travel:[.09,.62],bank:.18,camera:.27}
};

export function entranceStyle(mode,key,model) {
  if(mode==="lure")return "snack";
  if(key==="sprig")return "leaf";
  if(key==="spore")return "spore";
  if(model==="bird"||model==="moth")return "swoop";
  if(model==="fish")return "ripple";
  if(model==="snail")return "shell";
  return mode==="chase"?"rush":"step";
}

const beat=(age,[start,end])=>Math.sin(PI*clamp((age-start)/(end-start),0,1));

export function wildEntrance(style,age) {
  const profile=profiles[style];
  if(!profile||age<0||age>=WILD_ENTRANCE_LENGTH)return null;
  const crouch=beat(age,profile.crouch);
  const flight=beat(age,profile.flight);
  const land=beat(age,profile.land);
  const settle=smooth(...profile.travel,age);
  const luring=style==="snack";
  const watch=smooth(.025,.23,age)*(1-smooth(.61,.91,age));
  return {
    style,age,crouch,flight,land,settle,watch,
    stride:luring?Math.max(beat(age,[.24,.51]),beat(age,[.49,.78])*.71):Math.max(flight,land*.53),
    height:flight*profile.height,
    sideslip:style==="rush"?land*.56:style==="swoop"?flight*.39:0,
    surge:style==="rush"?-land*.43:0,
    bank:profile.bank*(flight+land*.42),
    sway:profile.camera*(1-smooth(.12,.87,age)),
    caution:luring?watch:0,
    amber:luring?smooth(.075,.26,age)*(1-smooth(.58,.82,age)):0
  };
}
