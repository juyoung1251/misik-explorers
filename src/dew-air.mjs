export const dewAirGLSL=`
  uniform mat4 worldFromEye;
  uniform float airTime;

  const vec3 sunAxis=vec3(-.461,.838,-.293);

  float sunLane(vec3 origin,vec3 ray,float visibleLength,vec3 foot,float radius,float height,float phase){
    vec3 local=origin-foot;
    float originHeight=dot(local,sunAxis),rate=dot(ray,sunAxis);
    vec3 lateral=local-sunAxis*originHeight;
    vec3 direction=ray-sunAxis*rate;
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
    float softEdge=1.-smoothstep(.12,.99,normalizedRadius);
    float ends=smoothstep(.0,.43,altitude)*(1.-smoothstep(height*.72,height,altitude));
    float filaments=.77+.16*cos(dot(center,vec3(8.2,3.8,-7.2))+phase)+.07*sin(dot(center,vec3(-17.3,7.,13.6))-airTime*.23);
    return (1.-exp(-(last-first)*.084))*softEdge*ends*filaments;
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
    float shafts=sunLane(origin,direction,distanceToSurface,vec3(-2.82,.18,-13.05),.80,8.4,1.)*.88;
    shafts+=sunLane(origin,direction,distanceToSurface,vec3(.08,.12,-15.54),.64,9.1,2.1)*.66;
    shafts+=sunLane(origin,direction,distanceToSurface,vec3(5.8,.07,-12.04),.94,9.45,.48)*.80;
    shafts+=sunLane(origin,direction,distanceToSurface,vec3(-7.42,.32,-20.3),1.18,10.80,1.7)*.52;
    float mist=groundHaze(origin,direction,distanceToSurface);
    vec3 air=mix(current,vec3(.19,.32,.39),mist*.43);
    return air+vec3(1.0,.84,.58)*shafts*.83;
  }
`;
