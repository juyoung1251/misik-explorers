import * as T from "three";
import { dewAirGLSL } from "./dew-air.mjs";
import { moonAirGLSL } from "./moon-air.mjs";
import { dewLightUniforms } from "./dew-light.mjs";

export function sceneFinish(renderer) {
  const usable=renderer.extensions.has("EXT_color_buffer_float");
  const stage=new T.Scene();
  const screen=new T.Camera();
  const surface=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{
      ...dewLightUniforms(),
      sceneColor:{value:null},sceneDepth:{value:null},inverseProjection:{value:new T.Matrix4()},
      worldFromEye:{value:new T.Matrix4()},airTime:{value:0},
      dewShadowMatrix:{value:new T.Matrix4()},dewShadowMap:{value:null},dewShadowReady:{value:0},dewShadowTexel:{value:new T.Vector2()},
      pixel:{value:new T.Vector2()},projectionScale:{value:new T.Vector2()},mode:{value:0},detail:{value:0},
      farFocus:{value:0},shockCenter:{value:new T.Vector2()},focusStrength:{value:0},shock:{value:0},
      heatLens:{value:new T.Vector4()},palaceLight:{value:new T.Vector4()}
    },
    vertexShader:`varying vec2 screenUV;
      void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D sceneColor,sceneDepth;
      uniform mat4 inverseProjection;
      uniform vec2 pixel,projectionScale;
      uniform vec2 shockCenter;
      uniform vec4 heatLens;
      uniform float mode,detail,farFocus,focusStrength,shock;
      varying vec2 screenUV;
      ${dewAirGLSL}
      ${moonAirGLSL}

      vec3 eyePosition(vec2 uv,float depth){
        vec4 eye=inverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);
        return eye.xyz/eye.w;
      }
      float tap(vec2 uv,vec3 eye,vec3 normal){
        float depth=texture2D(sceneDepth,uv).r;
        vec3 delta=eyePosition(uv,depth)-eye;
        float lengthDelta=length(delta);
        float slope=dot(normal,delta)/max(lengthDelta,.0001);
        float angular=max(0.,slope-.085);
        return angular*smoothstep(.016,.075,lengthDelta)*(1.-smoothstep(.10,.94,lengthDelta));
      }
      vec3 glowSample(vec2 uv){
        vec3 value=texture2D(sceneColor,uv).rgb;
        float brightness=dot(value,vec3(.24,.64,.12));
        return value*smoothstep(1.2,2.9,brightness);
      }
      vec4 lensSample(vec2 uv,float centerDepth){
        float z=-eyePosition(uv,texture2D(sceneDepth,uv).r).z;
        float mask=smoothstep(-2.5,-.28,z-centerDepth);
        return vec4(texture2D(sceneColor,uv).rgb*mask,mask);
      }
      float luma(vec3 color){return dot(color,vec3(.21,.71,.08));}
      vec3 resolveEdge(vec2 uv,vec3 center){
        vec2 span=pixel*.85;
        float left=luma(texture2D(sceneColor,uv-vec2(span.x,0.)).rgb);
        float right=luma(texture2D(sceneColor,uv+vec2(span.x,0.)).rgb);
        float below=luma(texture2D(sceneColor,uv-vec2(0.,span.y)).rgb);
        float above=luma(texture2D(sceneColor,uv+vec2(0.,span.y)).rgb);
        float darkest=min(min(left,right),min(min(below,above),luma(center)));
        float brightest=max(max(left,right),max(max(below,above),luma(center)));
        float edge=brightest-darkest;
        vec2 gradient=vec2(right-left,above-below);
        float directed=length(gradient);
        if(edge<.048+brightest*.11||directed<edge*.38)return center;
        vec2 tangent=vec2(-gradient.y,gradient.x)/directed*pixel*.71;
        vec3 aligned=(texture2D(sceneColor,uv+tangent).rgb+texture2D(sceneColor,uv-tangent).rgb)*.5;
        return mix(center,aligned,.50*smoothstep(.12,.46,edge/(.065+brightest)));
      }
      void main(){
        vec2 uv=screenUV;
        vec2 radial=uv-shockCenter;
        float distanceToHit=length(radial*vec2(1.18,1.));
        float wave=smoothstep(.026,.061,distanceToHit)*(1.-smoothstep(.067,.13,distanceToHit));
        uv-=radial*shock*wave*.04;
        if(heatLens.w>.025){
          float aspect=projectionScale.x/projectionScale.y;
          vec2 p=(uv-heatLens.xy)*vec2(1.,aspect);
          p.y-=.019;
          float field=1.-smoothstep(.012,.087,length(p*vec2(1.18,.68)));
          if(field>.015){
            float z=-eyePosition(uv,texture2D(sceneDepth,uv).r).z;
            float behind=smoothstep(heatLens.z-.21,heatLens.z+.32,z);
            float drift=sin(uv.y*295.-airTime*26.+sin(uv.x*83.+airTime*4.)*1.42);
            uv+=vec2(drift,sin(uv.x*231.+uv.y*56.-airTime*24.)*.35)*pixel*3.8*field*heatLens.w*behind;
          }
        }
        vec3 base=resolveEdge(uv,texture2D(sceneColor,uv).rgb);
        float depth=texture2D(sceneDepth,uv).r;
        vec3 eye=eyePosition(uv,depth);
        vec3 dx=dFdx(eye),dy=dFdy(eye);
        float luminance=dot(base,vec3(.21,.71,.08));
        if(depth<.9994&&length(dx)+length(dy)<.31){
          vec3 normal=normalize(cross(dx,dy));
          vec2 radius=projectionScale*clamp(.34/max(.8,-eye.z),.0019,.052);
          float theta=fract(sin(dot(floor(gl_FragCoord.xy/3.),vec2(12.9898,78.233)))*43758.5453)*1.5708;
          vec2 a=vec2(cos(theta),sin(theta)),b=vec2(-a.y,a.x);
          float shade=tap(uv+a*radius,eye,normal)+tap(uv-a*radius,eye,normal)+
            tap(uv+b*radius*.58,eye,normal)+tap(uv-b*radius*.58,eye,normal)+
            tap(uv+(a+b)*radius*.82,eye,normal)+tap(uv-(a+b)*radius*.82,eye,normal);
          base*=max(.70,1.-shade*(.083+detail*.025));
        }
        vec3 halos=glowSample(uv+pixel*vec2(4.,2.))+glowSample(uv+pixel*vec2(-4.,-2.))+
          glowSample(uv+pixel*vec2(2.,-4.))+glowSample(uv+pixel*vec2(-2.,4.));
        base+=halos*.032;
        float blur=focusStrength*smoothstep(farFocus+1.1,farFocus+15.,-eye.z);
        if(blur>.065){
          vec2 mx=pixel*(2.25+blur*8.60);
          vec4 sceneBokeh=lensSample(uv+mx*vec2(.89,.11),-eye.z)+lensSample(uv+mx*vec2(-.90,-.04),-eye.z)+
            lensSample(uv+mx*vec2(.49,.81),-eye.z)+lensSample(uv+mx*vec2(-.49,-.81),-eye.z)+
            lensSample(uv+mx*vec2(-.39,.76),-eye.z)+lensSample(uv+mx*vec2(.41,-.73),-eye.z);
          base=mix(base,(sceneBokeh.rgb+base)/max(1.,sceneBokeh.a+1.),blur*.82);
        }
        if(mode>.5){
          vec3 darkCool=vec3(.86,.96,1.12),sunWarm=vec3(1.04,1.00,.92);
          base*=mix(darkCool,sunWarm,smoothstep(.06,.76,luminance));
          base=forestAir(base,eye);
          vec2 centered=(uv-.5)*vec2(1.02,.75);
          base*=1.-.129*smoothstep(.26,.65,length(centered));
        }
        if(palaceLight.w>.5)base=palaceAir(base,eye);
        gl_FragColor=vec4(max(base,vec3(0.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const pass=new T.Mesh(new T.PlaneGeometry(2,2),surface);
  pass.frustumCulled=false;stage.add(pass);
  const viewport=new T.Vector2();
  let target=null,used=false,forestVolume=false,forestShadowVolume=false,heatHaze=false,calls=0,triangles=0;

  function draw(scene,camera,quality,scale,forest,lens,time,sunShadow) {
    used=usable&&quality!=="light"&&scale>.79;
    forestVolume=used&&forest;
    forestShadowVolume=false;
    heatHaze=used&&(lens?.heat?.weight??0)>.025;
    if(!used) {
      renderer.render(scene,camera);
      ({calls,triangles}=renderer.info.render);
      return;
    }
    renderer.getDrawingBufferSize(viewport);
    if(!target) {
      const depthTexture=new T.DepthTexture(viewport.x,viewport.y,T.UnsignedIntType);
      target=new T.WebGLRenderTarget(viewport.x,viewport.y,{type:T.HalfFloatType,depthTexture});
      surface.uniforms.sceneColor.value=target.texture;
      surface.uniforms.sceneDepth.value=target.depthTexture;
    } else if(target.width!==viewport.x||target.height!==viewport.y) target.setSize(viewport.x,viewport.y);
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    ({calls,triangles}=renderer.info.render);
    renderer.setRenderTarget(null);
    surface.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
    surface.uniforms.worldFromEye.value.copy(camera.matrixWorld);
    surface.uniforms.airTime.value=time;
    forestShadowVolume=Boolean(forestVolume&&renderer.shadowMap.enabled&&sunShadow.map);
    surface.uniforms.dewShadowMap.value=forestShadowVolume?sunShadow.map.texture:null;
    surface.uniforms.dewShadowReady.value=Number(forestShadowVolume);
    if(forestShadowVolume){
      surface.uniforms.dewShadowMatrix.value.copy(sunShadow.matrix);
      surface.uniforms.dewShadowTexel.value.set(1/sunShadow.map.width,1/sunShadow.map.height);
    }
    const projection=camera.projectionMatrix.elements;
    surface.uniforms.projectionScale.value.set(projection[0],projection[5]);
    surface.uniforms.pixel.value.set(1/viewport.x,1/viewport.y);
    surface.uniforms.mode.value=Number(forest);
    surface.uniforms.detail.value=Number(quality==="high");
    surface.uniforms.farFocus.value=lens?.far??0;
    surface.uniforms.focusStrength.value=lens?.blur??0;
    surface.uniforms.shockCenter.value.set(lens?.x??.5,lens?.y??.5);
    surface.uniforms.shock.value=lens?.impact??0;
    const heat=lens?.heat;
    surface.uniforms.heatLens.value.set(heat?.x??0,heat?.y??0,heat?.depth??0,heat?.weight??0);
    const palace=lens?.palace;
    surface.uniforms.palaceLight.value.set(palace?.x??0,palace?.z??0,palace?.stage??0,Number(Boolean(palace)));
    renderer.render(stage,screen);
    calls+=renderer.info.render.calls;triangles+=renderer.info.render.triangles;
  }

  return {draw,get report(){return {finish:used,forestVolume,forestShadowVolume,heatHaze,calls,triangles};}};
}
