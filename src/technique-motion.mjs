import { clamp, smooth } from "./visual.mjs";

// The coefficients describe the motion at contact. Timing still follows the shared HP cue.
const reactions={
  hit:         {name:"check",  reach:.28,side:.045,drop:.079,turn:.075,raise:.030,catch:.185,release:.46},
  water:       {name:"wash",   reach:.31,side:.050,drop:.091,turn:.046,raise:.087,catch:.318,release:.73},
  double:      {name:"parry",  reach:.18,side:.164,drop:.057,turn:.171,raise:.066,catch:.137,release:.40},
  ember:       {name:"skid",   reach:.55,side:.074,drop:.158,turn:.092,raise:.167,catch:.262,release:.76},
  break:       {name:"crack",  reach:.33,side:.058,drop:.123,turn:.071,raise:.153,catch:.164,release:.58},
  forgeSlam:   {name:"absorb", reach:.36,side:.019,drop:.212,turn:.038,raise:.121,catch:.229,release:.67},
  tideSweep:   {name:"drag",   reach:.43,side:.161,drop:.092,turn:.148,raise:.064,catch:.297,release:.73},
  lanternGust: {name:"sway",   reach:.26,side:.196,drop:.036,turn:.147,raise:.108,catch:.303,release:.73},
  springStep:  {name:"trip",   reach:.39,side:.088,drop:.142,turn:.095,raise:.071,catch:.239,release:.59},
  sporeGust:   {name:"shield", reach:.12,side:.042,drop:.108,turn:.134,raise:.236,catch:.274,release:.63},
  gardenBloom: {name:"rise",   reach:.20,side:.078,drop:.023,turn:.079,raise:.108,catch:.186,release:.50},
  petalGale:   {name:"wheel",  reach:.30,side:.212,drop:.033,turn:.119,raise:.138,catch:.314,release:.78},
  sealPulse:   {name:"brace",  reach:.28,side:.034,drop:.110,turn:.066,raise:.134,catch:.214,release:.63},
  inkWave:     {name:"bend",   reach:.26,side:.087,drop:.128,turn:.083,raise:.181,catch:.223,release:.66},
  ivoryArc:    {name:"deflect",reach:.26,side:.136,drop:.060,turn:.175,raise:.194,catch:.164,release:.53},
  glassFall:   {name:"duck",   reach:.26,side:.092,drop:.228,turn:.077,raise:.222,catch:.199,release:.63}
};

function window(age,on,peak,fall,end){
  return smooth(on,peak,age)*(1-smooth(fall,end,age));
}

export function impactWeight(fx,time,heavy,still){
  if(still||!(fx?.amount>0)||!(fx.delay>0))return null;
  const profile=reactions[fx.element??fx.effect];
  if(!profile)return null;
  const since=time-fx.time-fx.delay/1000;
  const separation=fx.follow>fx.delay?(fx.follow-fx.delay)/1000:0;
  if(since<0||since>separation+profile.release+.09)return null;
  const power=clamp(fx.amount*.024,.55,1.12)*(heavy?.82:1);
  const duration=profile.release;
  function transfer(age){
    const push=window(age,0,.07,.10,profile.catch+.18);
    const weight=window(age,.063,profile.catch,profile.catch+.036,duration-.05);
    const sink=window(age,.032,.105,profile.catch*.87,profile.catch+.20);
    const show=window(age,0,.074,profile.catch*.79,duration);
    const catchUp=window(age,profile.catch+.030,profile.catch+.13,profile.catch+.18,duration+.06);
    return {
      travel:profile.reach*(push+weight*.50+catchUp*.21), side:profile.side*(push*.53+weight),
      twist:profile.turn*(push+weight*.56-catchUp*.59), duck:profile.drop*(sink+weight*.38),
      cover:profile.raise*show, plant:weight, tip:profile.reach*(push*.57-catchUp*.31)
    };
  }
  const a=transfer(since),b=separation?transfer(since-separation):null;
  return {name:profile.name,hit:separation&&since>=separation?2:1,
    travel:power*(a.travel+(b?.travel??0)*.87),side:power*(a.side-(b?.side??0)*1.36),
    twist:power*(a.twist-(b?.twist??0)*1.26),duck:power*Math.max(a.duck,b?.duck??0),
    cover:power*Math.max(a.cover,b?.cover??0),plant:power*Math.max(a.plant,b?.plant??0),
    tip:power*(a.tip+(b?.tip??0)*.89)
  };
}

// Attack accents use the same form the elemental effects read, so a limb never anticipates a second strike by flashing it early.
export function techniqueAccent(fx,pose,still){
  if(still||!fx||!pose.live)return null;
  const {element,age,charge=0,strike=0,recover=0,otterWater,leafForm,emberForm,springForm,galeForm}=pose;
  switch(element){
    case "water": {
      const {cup=0,push=0,brace=0}=otterWater??{};
      return {name:"scoop",hands:cup*.54+push*.29,pitch:-cup*.064+push*.13,twist:-cup*.074,
        dip:cup*.069,reach:push*.080,tail:brace*.13};
    }
    case "double":{
      const {windA=0,windB=0,throwA=0,throwB=0}=leafForm??{};
      return {name:"alternating",hands:0,first:throwA,second:throwB,twist:(throwA-throwB)*.33+(windB-windA)*.18,
        bank:(throwA-throwB)*.18,dip:Math.max(windA,windB)*.047};
    }
    case "ember":{
      const {crouch=0,tuck=0,dive=0,plant=0,rise=0}=emberForm??{};
      return {name:"pounce",hands:tuck*.58-dive*.28,pitch:crouch*-.12+dive*.24-plant*.13,
        dip:crouch*.11+plant*.064,reach:dive*.091,tail:tuck*.36-rise*.14};
    }
    case "heal":{
      const inhale=window(age,.03,.24,.29,.51),unfold=window(age,.28,.46,.58,1.08);
      return {name:"breathe",hands:inhale*.69-unfold*.37,pitch:.085*inhale-.19*unfold,
        dip:inhale*.075-unfold*.084,tail:-unfold*.16,breath:.088*unfold+.044*inhale};
    }
    case "break":case "forgeSlam":
      return {name:"drive",hands:charge*.52-strike*.49,pitch:-charge*.12+strike*.19,dip:charge*.10+recover*.027,reach:strike*.066};
    case "springStep":
      return {name:"spring",hands:-(springForm?.reach??0)*.36,dip:(springForm?.rear??0)*.081,pitch:(springForm?.plant??0)*.155,reach:strike*.058};
    case "tideSweep":case "petalGale":case "lanternGust":
      return {name:"sweep",hands:charge*.24-strike*.38,twist:(galeForm?.sweep??strike)*.26-charge*.11,
        bank:strike*.19,dip:charge*.069,tail:recover*.16};
    case "sporeGust":case "gardenBloom":case "sealPulse":case "inkWave":case "ivoryArc":case "glassFall":
      return {name:"channel",hands:charge*.71-strike*.49,dip:charge*.049,pitch:charge*.084-strike*.12,bank:strike*.086,breath:.061*charge};
    case "hit":
      return {name:"shoulder",hands:charge*.19-strike*.43,twist:charge*-.18+strike*.24,pitch:strike*.136,dip:charge*.072,reach:strike*.077};
    default:return null;
  }
}
