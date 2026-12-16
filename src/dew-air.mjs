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
    return mix(.50,1.,smoothstep(shadow.z-.0068,shadow.z+.0026,blocker));
  }

  float shaftDensity(vec3 local,float radius,float height,float phase){
    float rise=dot(local,dewSunDirection);
    vec3 perpendicular=local-dewSunDirection*rise;
    float opening=radius*(.81+.23*smoothstep(.2,height,rise));
    float radial=dot(perpendicular,perpendicular)/(opening*opening);
    float feather=pow(max(0.,1.-radial),2.4);
    float ends=smoothstep(.0,1.0,rise)*(1.-smoothstep(height*.68,height,rise));
    float scatter=.91+.082*cos(dot(perpendicular,vec3(5.1,2.9,-3.7))+phase+airTime*.25);
    return feather*ends*scatter;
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
    float center=(first+last)*.5,span=last-first;
    vec3 lower=origin+ray*(center-span*.31),middle=origin+ray*center,upper=origin+ray*(center+span*.31);
    float density=shaftDensity(lower-foot,radius,height,phase)*.29+
      shaftDensity(middle-foot,radius,height,phase)*.42+shaftDensity(upper-foot,radius,height,phase)*.29;
    vec2 openings=dewOpenings(middle);
    float channels=.71+smoothstep(.22,.89,openings.x)*.39;
    float shade=.49*airShadow(lower)+.51*airShadow(upper);
    return (1.-exp(-span*.094*density))*channels*shade;
  }

  float groundHaze(vec3 eye,vec3 ray,float visibleLength){
    float stepY=max(.0001,abs(ray.y))*(ray.y<0.?-1.:1.);
    vec2 altitudes=(vec2(.03,2.48)-eye.y)/stepY;
    float nearPoint=max(0.,max(3.7,min(altitudes.x,altitudes.y)));
    float farPoint=min(visibleLength,min(36.,max(altitudes.x,altitudes.y)));
    if(farPoint<=nearPoint)return 0.;
    vec3 body=eye+ray*(nearPoint+farPoint)*.5;
    float drift=.59+.16*cos(body.x*.51+sin(body.z*.47)*1.8+airTime*.12)+.14*sin(body.z*.34-body.x*.27-airTime*.13);
    float undergrowth=(1.-smoothstep(-31.,-10.,body.z))*smoothstep(1.7,12.6,nearPoint+length(body-eye)*.19);
    return (1.-exp(-(farPoint-nearPoint)*.034))*drift*undergrowth*(1.-smoothstep(1.0,2.48,body.y));
  }

  vec3 forestAir(vec3 current,vec3 pointEye){
    vec3 origin=worldFromEye[3].xyz;
    vec3 direction=normalize(mat3(worldFromEye)*pointEye);
    float distanceToSurface=length(pointEye);
    float shafts=0.;
    ${dewShaftsGLSL}
    float mist=groundHaze(origin,direction,distanceToSurface);
    vec3 air=mix(current,vec3(.20,.32,.36),mist*.51);
    float exposure=mix(.84,.58,smoothstep(.30,1.08,dot(current,vec3(.21,.71,.08))));
    return air+vec3(1.0,.84,.61)*shafts*exposure;
  }
`;
