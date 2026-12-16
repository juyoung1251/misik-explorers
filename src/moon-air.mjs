export const moonAirGLSL=`
  uniform vec4 palaceLight;

  float glassBeam(vec3 origin,vec3 ray,float visible,vec3 aperture,vec3 floor,float radius){
    vec3 span=floor-aperture;
    float reach=length(span);
    vec3 down=span/reach,delta=origin-aperture;
    float theDepth=dot(delta,down),slope=dot(ray,down);
    vec3 lateral=delta-down*theDepth,along=ray-down*slope;
    float a=max(.0001,dot(along,along)),b=dot(lateral,along);
    float c=dot(lateral,lateral)-radius*radius;
    float hit=b*b-a*c;
    if(hit<=0.)return 0.;
    float rim=sqrt(hit),speed=(slope<0.?-1.:1.)*max(abs(slope),.0001);
    vec2 ends=(vec2(0.,reach)-theDepth)/speed;
    float front=max(max(min(ends.x,ends.y),0.),(-b-rim)/a);
    float back=min(min(max(ends.x,ends.y),visible),(-b+rim)/a);
    if(back<=front)return 0.;
    float nearPoint=mix(front,back,.24),midPoint=mix(front,back,.5),farPoint=mix(front,back,.76);
    vec3 sampleA=lateral+along*nearPoint,sampleB=lateral+along*midPoint,sampleC=lateral+along*farPoint;
    float shadeA=max(0.,1.-dot(sampleA,sampleA)/(radius*radius));
    float shadeB=max(0.,1.-dot(sampleB,sampleB)/(radius*radius));
    float shadeC=max(0.,1.-dot(sampleC,sampleC)/(radius*radius));
    float density=shadeA*shadeA*.26+shadeB*shadeB*.48+shadeC*shadeC*.26;
    float progress=clamp((theDepth+slope*midPoint)/reach,0.,1.);
    return (1.-exp(-(back-front)*density*.096))*smoothstep(.017,.23,progress)*(1.-smoothstep(.69,1.0,progress));
  }

  vec3 palaceAir(vec3 color,vec3 pointEye){
    vec3 eye=worldFromEye[3].xyz;
    vec3 direction=normalize(mat3(worldFromEye)*pointEye);
    float distance=length(pointEye);
    vec3 base=vec3(palaceLight.x,0.,palaceLight.y);
    float a=glassBeam(eye,direction,distance,base+vec3(-1.35,4.47,-7.63),base+vec3(1.00,.0,-.39),.62);
    float b=glassBeam(eye,direction,distance,base+vec3(.37,4.02,-7.62),base+vec3(2.94,0.,1.36),.78);
    float c=glassBeam(eye,direction,distance,base+vec3(-.08,5.33,-7.62),base+vec3(4.16,0.,2.86),.56);
    vec3 light=a*vec3(.40,.65,1.03)+b*vec3(.53,.75,.58)+c*vec3(1.,.64,.27);
    float pulse=.92+sin(airTime*.68)*.08+palaceLight.z*.16;
    return color+light*pulse;
  }
`;
