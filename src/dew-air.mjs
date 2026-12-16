import { dewLightGLSL, dewShaftsGLSL } from "./dew-light.mjs";

export const dewAirGLSL=`
  #include <packing>
  ${dewLightGLSL}
  uniform mat4 worldFromEye;
  uniform mat4 dewShadowMatrix;
  uniform sampler2D dewShadowMap;
  uniform float dewShadowReady;
  uniform float airTime;

  float airShadow(vec3 position){
    if(dewShadowReady<.5)return 1.;
    vec4 query=dewShadowMatrix*vec4(position,1.);
    vec3 shadow=query.xyz/query.w;
    if(shadow.x<=.02||shadow.x>=.98||shadow.y<=.02||shadow.y>=.98||shadow.z<=.0||shadow.z>=1.)return 1.;
    float blocker=unpackRGBAToDepth(texture2D(dewShadowMap,shadow.xy));
    return mix(.28,1.,smoothstep(shadow.z-.0034,shadow.z+.0008,blocker));
  }

  float sunLane(vec3 origin,vec3 ray,float visibleLength,vec3 foot,float radius,float height,float phase){
    vec3 local=origin-foot;
    float originHeight=dot(local,dewSunDirection),rate=dot(ray,dewSunDirection);
    vec3 lateral=local-dewSunDirection*originHeight;
    vec3 direction=ray-dewSunDirection*rate;
    float aa=max(.0001,dot(direction,direction)),bb=dot(lateral,direction);
    float cc=dot(lateral,lateral)-radius*radius;
    float discriminant=bb*bb-aa*cc;
    if(discriminant<=0.)return 0.;
    float root=sqrt(discriminant);
    float along=max(.0001,abs(rate))*(rate<0.?-1.:1.);
    vec2 caps=(vec2(0.,height)-originHeight)/along;
    float first=max(0.,max(min(caps.x,caps.y),(-bb-root)/aa));
    float last=min(visibleLength,min(max(caps.x,caps.y),(-bb+root)/aa));
    if(last<=first)return 0.;
    float middle=(first+last)*.5;
    float altitude=originHeight+rate*middle;
    vec3 center=lateral+middle*direction;
    float normalizedRadius=length(center)/radius;
    float softEdge=pow(1.-smoothstep(.045,.97,normalizedRadius),1.36);
    float ends=smoothstep(.0,.43,altitude)*(1.-smoothstep(height*.72,height,altitude));
    vec3 world=origin+ray*middle;
    vec2 openings=dewOpenings(world);
    float channels=.58+smoothstep(.21,.91,openings.x)*.57+.10*cos(dot(center,vec3(8.2,3.8,-7.2))+phase);
    float shade=.47*airShadow(world-ray*(last-first)*.23)+.53*airShadow(world+ray*(last-first)*.23);
    return (1.-exp(-(last-first)*.103))*softEdge*ends*channels*shade;
  }

  float groundHaze(vec3 eye,vec3 ray,float visibleLength){
    float stepY=max(.0001,abs(ray.y))*(ray.y<0.?-1.:1.);
    vec2 altitudes=(vec2(.03,2.48)-eye.y)/stepY;
    float nearPoint=max(0.,max(3.7,min(altitudes.x,altitudes.y)));
    float farPoint=min(visibleLength,min(36.,max(altitudes.x,altitudes.y)));
    if(farPoint<=nearPoint)return 0.;
    vec3 body=eye+ray*(nearPoint+farPoint)*.5;
    float drift=(.52+.27*cos(body.x*.62+sin(body.z*.47)*1.8+airTime*.15)+.14*sin(body.z*.45-body.x*.27-airTime*.14));
    float undergrowth=1.-smoothstep(-31.,-9.,body.z);
    return (1.-exp(-(farPoint-nearPoint)*.028))*drift*undergrowth*(1.-smoothstep(1.0,2.48,body.y));
  }

  vec3 forestAir(vec3 current,vec3 pointEye){
    vec3 origin=worldFromEye[3].xyz;
    vec3 direction=normalize(mat3(worldFromEye)*pointEye);
    float distanceToSurface=length(pointEye);
    float shafts=0.;
    ${dewShaftsGLSL}
    float mist=groundHaze(origin,direction,distanceToSurface);
    vec3 air=mix(current,vec3(.19,.32,.39),mist*.43);
    return air+vec3(1.0,.83,.58)*shafts*.94;
  }
`;
