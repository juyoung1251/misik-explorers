"use strict";

function createFieldScene(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true });
  if (!gl) return createFallbackScene(canvas);

  const vertex = `
    attribute vec3 p;
    attribute vec3 n;
    attribute vec3 c;
    uniform mat4 camera;
    uniform mat4 model;
    uniform vec3 tint;
    uniform vec3 sunlight;
    uniform mediump float clock;
    uniform mediump float material;
    varying mediump vec3 color;
    varying mediump vec3 position;
    varying mediump vec2 texCoord;
    void main() {
      vec4 world = model * vec4(p, 1.0);
      if (material > 1.5 && material < 2.5) {
        float bend = max(p.y + .42, 0.0);
        world.x += sin(clock * 2.7 + world.x * .64 + world.z*.33) * bend * .25;
        world.z += cos(clock * 1.9 + world.x * .4) * bend * .12;
      }
      vec3 norm = normalize(mat3(model) * n);
      float light = max(0.0, dot(norm, normalize(vec3(-0.62, 0.9, 0.43))));
      float sunBand = floor(light * 4.0 + .3) / 4.0;
      color = c * tint * (vec3(.63, .70, .82) + sunlight * (.22 + sunBand * .31));
      position = world.xyz;
      texCoord = p.xy * .982 + .5;
      gl_Position = camera * world;
    }`;
  const fragment = `
    precision mediump float;
    uniform vec3 fog;
    uniform vec3 eye;
    uniform mediump vec2 palaceOrigin;
    uniform mediump float palaceGlow;
    uniform mediump float palaceCharge;
    uniform mediump float palaceLit;
    uniform vec3 palaceTint;
    uniform sampler2D roseGlass;
    uniform mediump float clock;
    uniform mediump float material;
    varying mediump vec3 color;
    varying mediump vec3 position;
    varying mediump vec2 texCoord;
    void main() {
      float dist = distance(position.xz, eye.xz);
      float mist = smoothstep(13.0, 86.0, dist);
      vec3 surface = color;
      if (material > 2.5) {
        vec3 glass = texture2D(roseGlass,texCoord).rgb;
        vec2 delta = texCoord-vec2(.50,.512);
        float sector = floor(mod(atan(delta.x,delta.y)+6.807,6.283)/1.0472);
        float outer = smoothstep(.15,.25,length(delta));
        float glow = .91 + palaceCharge*.18 + (.31*step(sector+.5,palaceLit)-.12)*outer + .025*sin(clock*1.45);
        gl_FragColor = vec4(glass*glow + palaceTint*.068*palaceCharge,1.0);
        return;
      }
      if (material > .5 && material < 1.5) {
        vec2 tile = floor(position.xz * vec2(17.0, 11.0)) / vec2(17.0, 11.0);
        float flow = sin(tile.y * 9.0 + sin(tile.x * 3.0 + clock * 1.45) - clock * 2.3);
        float ripple = step(.70, flow) * (.24 + .76 * step(.15,sin(tile.x*7.2 + tile.y*1.4)));
        surface = mix(surface*.88, surface*1.12 + vec3(.07,.107,.11), ripple*(palaceGlow>.5 ? .49 : 1.0));
      } else if (position.y < .05) {
        vec2 cell = floor(position.xz * 5.0);
        float fleck = fract(sin(dot(cell,vec2(12.9898,78.233)))*437.58);
        surface *= palaceGlow>.5 ? .98+step(.78,fleck)*.047 : .95+step(.72,fleck)*.12;
      }
      if (palaceGlow > .5) {
        vec2 tile = floor(position.xz * 12.0) / 12.0;
        vec2 local = tile - palaceOrigin;
        vec2 hall = vec2(abs(local.x),local.y);
        float lantern = 0.85 - distance(hall, palaceGlow > 1.5 ? vec2(5.75,-4.85) : vec2(9.40,-4.80)) * .23;
        float moon = max(0.0, .82 - length((local - vec2(0.0,palaceGlow > 1.5 ? -1.5 : -13.0))*vec2(.58,.31))*.39);
        float light = clamp(max(lantern,moon),0.0,1.0);
        surface *= vec3(.86,.99,1.06) + vec3(.30,.15,.045)*light;
        surface += vec3(.075,.05,.019)*light;
        if (palaceGlow > 1.5) {
          float deck = (1.0-smoothstep(.34,4.7,abs(local.x+local.y*.22))) * (1.0-smoothstep(1.0,11.0,local.y+7.1));
          float bars = .55+.45*step(.49,fract((local.x+local.y*.39)*2.6));
          surface += palaceTint*deck*bars*(.10+palaceCharge*.19)*max(.12,1.0-position.y*.4);
        }
        mist *= .37;
      }
      gl_FragColor = vec4(mix(surface, fog, mist * .89), 1.0);
    }`;

  function shader(type, source) {
    const result = gl.createShader(type);
    gl.shaderSource(result, source);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(result));
    return result;
  }

  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  const attributes = ["p", "n", "c"].map(name => gl.getAttribLocation(program, name));
  for (const attribute of attributes) gl.enableVertexAttribArray(attribute);
  const uniforms = Object.fromEntries(["camera", "model", "tint", "fog", "eye", "sunlight", "material", "clock", "palaceOrigin", "palaceGlow", "palaceTint", "palaceCharge", "palaceLit", "roseGlass"].map(name => [name, gl.getUniformLocation(program, name)]));
  gl.enable(gl.DEPTH_TEST);

  const unitColor = [1, 1, 1];
  const identity = modelMatrix(0, 0, 0, 1, 1, 1, 0);
  const colors = new Map();
  let activeMesh;
  const shapes = {
    box: boxGeometry(),
    sphere: roundGeometry(9, 5),
    rock: roundGeometry(6, 3, true),
    cone: columnGeometry(8, 0.02, 0.54),
    trunk: columnGeometry(7, 0.40, 0.50),
    disk: columnGeometry(18, 0.50, 0.50),
    roof: columnGeometry(4, .29, .70),
    blade: grassGeometry(),
    window: windowGeometry(),
    ring: ringGeometry(),
    horn: hornGeometry()
  };
  const meshes = Object.fromEntries(Object.entries(shapes).map(([key, source]) => [key, bufferFor(source)]));
  let field;
  let staticMesh;
  let grassMesh;
  let arenaMesh;
  let waterPonds = [];
  let particles = [];
  let viewEye;
  let viewTarget;
  let door;
  const glassTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,glassTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([38,57,53,255]));
  let glassRequested = false;
  let glassReady = false;

  function prepareRoseGlass() {
    if (glassRequested || typeof CASTLE_GLASS_DATA !== "string") return;
    glassRequested = true;
    const art = new Image();
    art.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D,glassTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.uniform1i(uniforms.roseGlass,0);
      glassReady = gl.getError() === gl.NO_ERROR;
    };
    art.src = CASTLE_GLASS_DATA;
  }

  function rgb(color) {
    if (!colors.has(color)) {
      colors.set(color, [1, 3, 5].map(start => Number.parseInt(color.slice(start, start + 2), 16) / 255));
    }
    return colors.get(color);
  }

  function bufferFor(vertices) {
    const gpu = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    activeMesh = null;
    return { gpu, count: vertices.length / 9 };
  }

  function blit(mesh, matrix, color, material = 0) {
    if (activeMesh !== mesh) {
      activeMesh = mesh;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.gpu);
      attributes.forEach((location, index) => gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 36, index * 12));
    }
    gl.uniformMatrix4fv(uniforms.model, false, matrix);
    gl.uniform3fv(uniforms.tint, color);
    gl.uniform1f(uniforms.material, material);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  function piece(shape, x, y, z, sx, sy, sz, color, turn = 0, material = 0) {
    blit(meshes[shape], modelMatrix(x, y, z, sx, sy, sz, turn), rgb(color), material);
  }

  function setField(nextField) {
    field = nextField;
    const temper = FIELD_TEMPER[field.id];
    canvas.style.background = `linear-gradient(180deg,${temper.high} 5%,${temper.low} 62%,${temper.fog})`;
    viewEye = null;
    viewTarget = null;
    door = null;
    if (staticMesh) gl.deleteBuffer(staticMesh.gpu);
    if (grassMesh) gl.deleteBuffer(grassMesh.gpu);
    if (arenaMesh) {
      gl.deleteBuffer(arenaMesh.gpu);
      arenaMesh = null;
    }
    const batch = [];
    const grass = [];
    waterPonds = [];
    let randomSeed = field.name.length * 9001 + field.name.charCodeAt(0);
    const random = () => {
      randomSeed = (Math.imul(randomSeed, 1664525) + 1013904223) >>> 0;
      return randomSeed / 4294967296;
    };

    function add(shape, x, y, z, sx, sy, sz, color, turn = 0, target = batch) {
      const original = shapes[shape];
      const tint = rgb(color);
      const cs = Math.cos(turn);
      const sn = Math.sin(turn);
      for (let i = 0; i < original.length; i += 9) {
        const ox = original[i] * sx;
        const oy = original[i + 1] * sy;
        const oz = original[i + 2] * sz;
        const nx = original[i + 3] / sx;
        const ny = original[i + 4] / sy;
        const nz = original[i + 5] / sz;
        const norm = normalize([cs * nx + sn * nz, ny, -sn * nx + cs * nz]);
        target.push(x + cs * ox + sn * oz, y + oy, z - sn * ox + cs * oz, ...norm, ...tint);
      }
    }

    function tree(x, z, h, petals = false) {
      add("trunk", x, h * .28, z, .21 * h, h * .56, .19 * h, "#674d40");
      const leaf = petals ? "#c486a5" : field.trees;
      add("rock", x, h * .81, z, h * .81, h * .86, h * .85, leaf, random() * 2);
      add("rock", x - h * .26, h * .69, z + h * .14, h * .61, h * .58, h * .57, leaf, .3);
      add("rock", x + h * .14, h * 1.02, z - .07, h * .58, h * .51, h * .59,
        petals ? "#e4afc0" : FIELD_TEMPER[field.id].grass);
      add("rock", x + h * .26, h * .74, z + h * .12, h * .48, h * .43, h * .53, leaf, .65);
    }

    function house(x, z, roof, small = false) {
      const scale = small ? .65 : 1;
      add("box", x, scale * .89, z, 3.4 * scale, 1.8 * scale, 2.9 * scale, "#debd8c");
      add("box", x, .13, z, 3.7 * scale, .23, 3.13 * scale, "#816958");
      add("box", x, 1.79 * scale, z, 4.15 * scale, .18, 3.42 * scale, "#573946");
      add("roof", x, 2.17 * scale, z, 4.21 * scale, .72 * scale, 3.5 * scale, roof, Math.PI / 4);
      add("box", x, 2.58 * scale, z, 1.79 * scale, .12, 1.53 * scale, "#79505b");
      for (const offset of [-.86,-.43,0,.43,.86]) {
        add("box", x + offset*scale,1.42*scale,z+1.51*scale,.043,.21,.05,"#8e6556");
      }
      add("box", x + .5 * scale, .65 * scale, z + 1.48 * scale, .68 * scale, 1.24 * scale, .08, "#5a4a45");
      add("box", x - .63 * scale, 1.04 * scale, z + 1.5 * scale, .7 * scale, .58 * scale, .11, "#e9b968");
      add("box", x - .63 * scale, 1.04 * scale, z + 1.57 * scale, .065, .54 * scale, .05, "#75584a");
      add("box", x - 1.49 * scale, .83 * scale, z + 1.48 * scale, .14, 1.67 * scale, .16, "#8f6752");
      add("box", x + 1.49 * scale, .83 * scale, z + 1.48 * scale, .14, 1.67 * scale, .16, "#8f6752");
    }

    function lamp(x, z) {
      add("trunk", x, .62, z, .13, 1.24, .13, "#795a45");
      add("box", x, 1.33, z, .46, .37, .47, "#ffd48a");
      add("cone", x, 1.6, z, .72, .3, .72, "#8d5c4f");
    }

    if (field.id === "castle") {
      prepareRoseGlass();
      const arena = [];
      buildCastle(add);
      buildCastle((shape,x,y,z,sx,sy,sz,color,turn=0) => add(shape,x,y,z,sx,sy,sz,color,turn,arena), true);
      staticMesh = bufferFor(batch);
      grassMesh = bufferFor([]);
      arenaMesh = bufferFor(arena);
      particles = Array.from({length:38},()=>({x:(random()-.5)*22,z:12-random()*29,y:.44+random()*3.6,p:random()*8}));
      return;
    }

    add("box", 0, -.55, 0, 232, 1, 210, field.grass);
    for(let i=0;i<125;i+=1){
      const x=(random()-.5)*52, z=13-random()*44;
      if(Math.abs(x)<2.5) continue;
      const size=.32+random()*3.2;
      add("disk",x,-.042,z,size,.009,.5+random()*1.8,i%3?field.grass:field.trees,random()*Math.PI);
    }
    for (let i = 0; i < 22; i += 1) {
      const x = -64 + i * 6.1;
      const z = -41 - random() * 27;
      const h = 5 + random() * 14;
      add("rock", x, h * .19, z, 18 + random() * 12, h, 16 + random() * 10,
        i % 3 === 0 ? field.trees : field.grass, random() * 3);
    }
    for (let i = 0; i < 22; i += 1) {
      tree((random() < .5 ? -1 : 1) * (19 + random() * 12), 11 - random() * 41, 2.7 + random() * 3.5, field.id === "garden" && i % 2 === 0);
    }

    const pathTint = rgb(field.path);
    function edge(i, side) {
      const center = field.id === "village" ? 0 : Math.sin(i * .31) * 1.1;
      const halfWidth = 2.45 + Math.sin(i * 1.4 + side) * .17;
      return [center + side * halfWidth, -.027, 13 - i * 1.55];
    }
    for (let i = 0; i < 22; i += 1) {
      const z = 13 - i * 1.55;
      const x = field.id === "village" ? 0 : Math.sin(i * .31) * 1.1;
      const left = edge(i,-1), right = edge(i,1), backLeft = edge(i+1,-1), backRight = edge(i+1,1);
      for (const vertex of [left,right,backRight,left,backRight,backLeft]) batch.push(...vertex, 0,1,0, ...pathTint);
      if (i % 3 === 1) add("rock", x + (random() - .5) * 3, .01, z, .27, .08, .21, "#bcb18f");
    }
    if(field.outlook){
      const {path,site,pool,deck}=field.outlook;
      for(let i=1;i<path.length;i++){
        const [ax,az]=path[i-1],[bx,bz]=path[i];
        const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
        add("box",(ax+bx)*.5,-.023,(az+bz)*.5,2.72,.035,length+.49,field.path,Math.atan2(dx,dz));
        if(i%2===0)lamp(bx+dz/length*1.87,bz-dx/length*1.87);
      }
      if(pool)waterPonds.push({x:pool.x,z:pool.z,width:pool.rx*2,depth:pool.rz*2,color:"#578f9b"});
      if(deck){
        for(let row=0;row<23;row++){
          const dz=deck.z-deck.depth*.5+(row+.5)*deck.depth/23;
          add("box",deck.x,.053,dz,deck.width,.15,deck.depth/23-.015,row%2?"#876856":"#997960");
        }
      }
      for(let i=0;i<8;i++){
        const a=i*2.399,r=6+random()*2.9;
        tree(site[0]+Math.sin(a)*r,site[1]+Math.cos(a)*r,2.8+random()*2.8,field.id==="garden");
      }
      lamp(site[0]+1.7,site[1]+.28);
    }

    for (const [kind, x, z, width, depth] of field.props) {
      switch (kind) {
        case "house": house(x, z, field.id === "forge" ? "#8c574c" : "#844f55"); break;
        case "forge": house(x, z, "#744e47", true); add("trunk", x + .5, 2.4, z - .3, .44, 1.65, .49, "#8f6655"); break;
        case "tree": tree(x, z, 3.1 + random()); break;
        case "blossom": tree(x, z, 3.15 + random(), true); break;
        case "grove":
          for (let i = 0; i < 6; i += 1) tree(x + random() * 4 - 2, z + random() * 5 - 2.5, 2.2 + random() * 2.7);
          break;
        case "pond":
          add("disk", x, .012, z, width+.38, .078, depth+.38, "#828975");
          waterPonds.push({x,z,width,depth,color:field.id==="pier"?"#4c94ab":"#589eaa"});
          break;
        case "pier":
          for (let i = 0; i < 6; i += 1) add("box", x, .10, z + i * .38, 2, .17, .35, i % 2 ? "#ad8261" : "#a17859");
          break;
        case "rock":
          add("rock", x, .35, z, 2.1, 1.8, 1.9, "#777c75", .5);
          add("rock", x + .7, .11, z + .6, 1, .83, .99, "#9a9883", 1);
          break;
        case "lantern": lamp(x, z); break;
        case "mushrooms":
          for (let i = 0; i < 6; i += 1) {
            const ox = x + random() * 2.5 - 1;
            const oz = z + random() * 2 - 1;
            add("trunk", ox, .21, oz, .13, .38, .13, "#e4cbb0");
            add("sphere", ox, .43, oz, .45, .24, .45, i % 2 ? "#c57664" : "#deb485");
          }
          break;
        case "flowers":
        case "garden":
          for (let i = 0; i < 17; i += 1) {
            const ox = x + random() * 3.2 - 1.6;
            const oz = z + random() * 2 - 1;
            add("cone", ox, .13, oz, .08, .28, .09, field.trees);
            add("rock", ox, .25, oz, .17, .12, .17, i % 2 ? field.accent : "#f3eed6");
          }
          break;
        case "stall":
          add("box", x, .55, z, 2.54, 1.1, 1.7, "#7e594e");
          add("box", x, 1.12, z, 2.81, .15, 1.82, "#d9ad79");
          for (const offset of [-1.13, 1.13]) add("trunk", x + offset, 1.59, z - .35, .12, 1.35, .12, "#8a6454");
          for (let i = 0; i < 5; i += 1) add("box", x - 1.1 + i * .55, 2.27, z, .53, .19, 1.97, i % 2 ? "#f0ba93" : "#c97d89");
          lamp(x + 1.65, z + .5);
          break;
        case "crate":
          add("box", x, .27, z, .7, .54, .63, "#a47955", .16);
          add("box", x, .52, z, .78, .1, .68, "#b78b60", .16);
          break;
        case "fence":
          for (let i = 0; i < 3; i += 1) add("box", x + i * .66, .39, z, .13, .8, .14, "#80614c");
          add("box", x + .65, .51, z, 1.4, .13, .12, "#b38b60");
          break;
        case "falls":
          add("rock", x, 1.7, z, 6.8, 6.5, 3.3, "#687c83");
          add("box", x - .4, 1.8, z + 1.27, 2.3, 3.8, .17, "#a1dcdc");
          for (let i = 0; i < 11; i += 1) add("box", x - 1.4 + random() * 2.1, random() * 3.2, z + 1.39, .05, .7 + random(), .05, "#c9efed");
          break;
      }
    }

    for (const point of field.points) {
      if (["chest","tideChest","ingredient"].includes(point.kind)) continue;
      if(point.kind === "seal") {
        add("disk",point.x,.11,point.z,1.52,.23,1.52,"#797d95");
        add("box",point.x,.51,point.z,.65,.75,.60,"#636281");
        add("disk",point.x,.92,point.z,1.09,.14,.98,point.seal==="ink"?"#a993c4":"#e4d5d6");
        continue;
      }
      if (["portal","study","exam","care","crew"].includes(point.kind)) {
        add("disk", point.x, .06, point.z, 1.35, .07, 1.35, field.accent);
        add("box", point.x, .68, point.z, .77, .53, .13, "#ba8c59");
        add("trunk", point.x, .34, point.z, .16, .68, .18, "#684c43");
        continue;
      }
      lamp(point.x + .7, point.z - .4);
    }

    for (const wild of field.wild ?? []) {
      if (wild.mode !== "hide") continue;
      for (let i = 0; i < 11; i += 1) {
        const a = i * Math.PI / 5.5;
        add("cone", wild.x + Math.cos(a) * 1.1, .33, wild.z + Math.sin(a) * 1.1, .19, .81, .24, field.trees, a);
      }
    }

    particles = Array.from({length:32},()=>({x:(random()-.5)*29,z:10-random()*29,y:.22+random()*2.4,p:random()*8}));
    for (let i = 0; i < 560; i += 1) {
      const x = (random() - .5) * 39;
      const z = (random() - .5) * 36;
      if (Math.abs(x) < 2.2 || (field.id === "pier" && x > 7) ||
        field.props.some(([object, px, pz, w, d]) => object === "pond" && Math.abs(x - px) < w * .55 && Math.abs(z - pz) < d * .55)) continue;
      const h = .16 + random() * .39;
  
      add("blade", x, h*.47, z, .47 + random()*.55, h, .46,
        i % 4 ? FIELD_TEMPER[field.id].grass : field.trees, random()*6.2, grass);
    }
    staticMesh = bufferFor(batch);
    grassMesh = bufferFor(grass);
  }

  function avatar(x, z, turn, time, moving, base = 0) {
    const bob = moving ? Math.abs(Math.sin(time * 11)) * .10 : 0;
    function put(shape, lx, y, lz, sx, sy, sz, color, twist = 0) {
      piece(shape, x + Math.cos(turn) * lx + Math.sin(turn) * lz, base + y + bob,
        z - Math.sin(turn) * lx + Math.cos(turn) * lz, sx, sy, sz, color, turn + twist);
    }
    piece("disk", x, base + .04, z, .92, .027, .66, "#4b604a");
    const stride = moving ? Math.sin(time * 11) * .19 : 0;
    put("box", -.16, .38, stride, .19, .64, .22, "#203a3c");
    put("box", .16, .38, -stride, .19, .64, .22, "#223c3e");
    put("box", -.16, .12, stride - .06, .22, .20, .37, "#4a3435");
    put("box", .16, .12, -stride - .06, .22, .20, .37, "#4a3435");
    put("sphere", 0, .91, 0, .57, .75, .42, "#557f82");
    put("sphere", -.33, .91, -stride, .20, .56, .22, "#638d8d");
    put("sphere", .33, .91, stride, .20, .56, .22, "#638d8d");
    put("box", 0, .95, .25, .45, .54, .23, "#ac744e");
    put("box", 0, 1.05, .39, .32, .21, .09, "#d3a063");
    put("box", -.13, .99, .44, .04, .55, .04, "#dcb981");
    put("box", .13, .99, .44, .04, .55, .04, "#dcb981");
    put("sphere", 0, 1.47, 0, .42, .47, .42, "#e7ae80");
    put("sphere", 0, 1.58, .06, .46, .29, .5, "#3e372f");
    put("disk", 0, 1.65, -.07, .75, .07, .64, "#d3a051");
    put("sphere", 0, 1.75, .01, .51, .34, .53, "#d6a458");
    put("box", 0, 1.23, .09, .41, .11, .37, "#d78b68");
  }

  function creature(key, x, z, turn, scale, time, level = 1, jump = 0, flash = false, base = 0) {
    const unit = SPECIES[key];
    const growth = level >= 6 ? 1.27 : level >= 3 ? 1.13 : 1;
    const s = scale * growth;
    const bob = Math.sin(time * 3.3 + x) * .045 + jump;
    const main = flash ? "#fff5cf" : unit.color;
    const muted = unit.pale;
    const trim = unit.detail;
    const dark = "#243436";
    piece("disk", x, base + .045, z, 1.28 * s, .026, .83 * s, "#4f684f");
    function pt(shape, lx, y, lz, sx, sy, sz, color, twist = 0) {
      piece(shape, x + (Math.cos(turn) * lx + Math.sin(turn) * lz) * s,
        base + (y + bob) * s, z + (-Math.sin(turn) * lx + Math.cos(turn) * lz) * s,
        sx * s, sy * s, sz * s, color, turn + twist);
    }
    const ball = (lx,y,lz,sx,sy,sz,color) => pt("sphere",lx,y,lz,sx,sy,sz,color);
    function eyes(width, height, depth) {
      for (const side of [-1,1]) {
        ball(side * width, height, depth, .095, .12, .065, dark);
        ball(side * width - .017, height + .027, depth - .032, .033, .035, .03, "#fff2d2");
      }
    }

    switch (unit.model) {
      case "crab":
        ball(0,.68,.04,1.29,.82,1.09,main);
        pt("rock",0,.94,.06,1.13,.55,.90,muted);
        for (const side of [-1,1]) {
          ball(side*.54,.22,.28,.51,.26,.25,main);
          ball(side*.65,.23,-.05,.57,.25,.26,main);
          ball(side*.91,.48,-.46,.52,.43,.57,main);
          ball(side*.94,.55,-.62,.43,.29,.25,trim);
          ball(side*.40,.93,-.44,.18,.31,.19,main);
        }
        eyes(.4,.99,-.53);
        break;
      case "seed":
        ball(0,.59,0,.92,1.01,.88,main);
        pt("cone",0,1.30,.03,.53,.69,.67,trim,.2);
        pt("rock",0,1.0,0,1.04,.34,.99,trim,.23);
        ball(0,.60,-.39,.55,.59,.19,muted);
        ball(-.29,.19,-.12,.35,.29,.43,main);
        ball(.29,.19,-.12,.35,.29,.43,main);
        eyes(.18,.69,-.46);
        break;
      case "mushroom":
        ball(0,.51,0,.68,.92,.66,muted);
        ball(0,1.02,.01,1.48,.65,1.35,main);
        for (const [lx,lz] of [[-.37,-.29],[.28,-.43],[.16,.16],[-.26,.38]]) {
          pt("rock",lx,1.25,lz,.27,.13,.24,trim);
        }
        ball(-.26,.18,-.06,.3,.27,.42,muted);
        ball(.26,.18,-.06,.3,.27,.42,muted);
        eyes(.16,.57,-.31);
        break;
      case "rabbit":
      case "otter":
        ball(0,.51,.05,.65,.88,.74,main);
        ball(0,.47,-.26,.48,.64,.28,muted);
        ball(0,1.02,-.09,.77,.71,.69,main);
        for (const side of [-1,1]) {
          const rabbit = unit.model === "rabbit";
          ball(side*.27,rabbit ? 1.50 : 1.31,-.04,.24,rabbit ? .69 : .27,.27,main);
          if (rabbit) ball(side*.27,1.53,-.15,.13,.43,.10,muted);
          ball(side*.32,.16,-.13,.28,.25,.42,muted);
          ball(side*.39,.56,-.07,.25,.45,.28,main);
        }
        ball(0,.92,-.42,.47,.32,.23,muted);
        ball(0,.97,-.53,.153,.104,.085,dark);
        ball(0,.23,.58,.49,.22,unit.model === "otter" ? 1 : .33,trim);
        eyes(.19,1.10,-.40);
        break;
      case "bird":
      case "moth": {
        const flying = unit.model === "moth";
        const lift = flying ? .34 + Math.sin(time * 5) * .13 : 0;
        ball(0,.56+lift,.09,.78,.88,.95,main);
        ball(0,.95+lift,-.26,.64,.64,.64,main);
        for (const side of [-1,1]) {
          const flap = flying ? Math.sin(time*12)*.15 : 0;
          pt("rock",side*(flying ? .61 : .38),.67+lift+flap,.24,flying ? 1.24 : .50,.28,.81,muted,side*.28);
          if (!flying) ball(side*.19,.13,-.12,.24,.21,.36,trim);
        }
        pt("cone",0,1.40+lift,.03,.26,.43,.37,trim);
        ball(0,.91+lift,-.59,.23,.17,.27,trim);
        eyes(.18,1.01+lift,-.53);
        break;
      }
      case "fish":
        ball(0,.61,.03,.65,.94,1.15,main);
        ball(0,.47,-.16,.54,.38,.7,muted);
        pt("rock",0,.66,.65,.17,.78,.60,trim);
        pt("rock",0,1.13,.12,.15,.49,.63,trim);
        ball(-.34,.55,0,.25,.17,.41,trim);
        ball(.34,.55,0,.25,.17,.41,trim);
        eyes(.23,.76,-.43);
        break;
      case "snail":
        ball(0,.30,.01,.82,.38,1.36,muted);
        pt("rock",0,.79,.23,1.04,1.01,.97,main,.42);
        ball(.44,.82,.25,.16,.63,.58,trim);
        ball(0,.57,-.52,.49,.50,.48,muted);
        for (const side of [-1,1]) ball(side*.19,.82,-.53,.11,.43,.13,muted);
        eyes(.19,1.00,-.57);
        break;
      case "regent": {
        const plum = flash ? main : "#725673";
        const edge = flash ? main : "#bd7c58";
        ball(0,.83,.24,1.04,1.12,1.39,main);
        ball(0,.98,-.25,1.04,1.08,.89,plum);
        ball(0,.89,-.53,.53,.92,.47,muted);
        pt("horn",0,.47,.95,.65,.76,.55,plum,Math.PI);
        for (const side of [-1,1]) {
          const shift = Math.sin(time*2.5+side)*.023;
          ball(side*.29,.45,-.37,.31,.62,.35,main);
          ball(side*.28,.17,-.45,.34,.24,.45,plum);
          ball(side*.39,.48,.68,.48,.52,.59,main);
          ball(side*.37,.18,.62,.40,.24,.48,plum);
          pt("rock",side*.41,1.08,-.62,.32,.62,.47,muted,side*.44);
          pt("horn",side*.23,1.96+shift,-.48,.36,side<0?.98:1.18,.32,edge,side*.58);
          pt("horn",side*.27,2.09+shift,-.55,.23,side<0?.74:.89,.24,trim,side*.65);
          pt("rock",side*.27,1.32,-.835,.19,.23,.115,plum,side*.31);
          ball(side*.20,1.40,-.935,.135,.115,.095,"#35283c");
          ball(side*.207,1.414,-.972,.058,.068,.046,"#f7ca76");
        }
        pt("rock",0,1.45,-.59,.73,.67,.72,muted);
        ball(0,1.205,-.86,.53,.35,.40,muted);
        pt("rock",0,1.25,-1.046,.23,.154,.147,"#292735");
        pt("rock",0,1.69,-.874,.238,.186,.111,trim,Math.PI*.24);
        pt("rock",0,.99,-.775,.32,.25,.133,edge,Math.PI*.25);
        pt("rock",0,.995,-.847,.21,.17,.08,trim,Math.PI*.25);
        break;
      }
      case "goat":
        ball(0,.65,.16,.73,.83,1.14,main);
        ball(0,.96,-.40,.62,.72,.63,muted);
        for (const side of [-1,1]) {
          for (const oz of [-.25,.36]) pt("trunk",side*.23,.29,oz,.22,.54,.24,main);
          pt("cone",side*.21,1.4,-.28,.2,.48,.23,trim);
          ball(side*.37,1.03,-.3,.29,.16,.19,muted);
        }
        ball(0,.82,-.66,.36,.25,.24,main);
        eyes(.17,1.04,-.67);
        break;
      default:
        ball(0,.56,.14,.95,.77,1.26,main);
        pt("rock",0,.83,.21,.93,.39,1.12,trim,.16);
        ball(0,.56,-.5,.55,.54,.49,muted);
        for (const side of [-1,1]) {
          for (const oz of [-.27,.03,.40]) ball(side*.44,.21,oz,.52,.20,.23,main);
          pt("cone",side*.16,.94,-.59,.12,.37,.22,trim);
        }
        eyes(.16,.67,-.70);
    }

    if (unit.model !== "regent" && (level >= 3 || unit.guardian)) {
      pt("rock",0,.86,-.48,.28,.19,.27,"#ffe4a1");
      if (level >= 6 || unit.guardian) {
        pt("rock",0,1.64,.04,.36,.34,.32,trim,Math.PI*.25);
        pt("sphere",-.59,.33,.27,.22,.19,.29,trim);
        pt("sphere",.59,.33,.27,.22,.19,.29,trim);
      }
    }
  }

  function flame(x,z,base,time) {
    const sway = Math.sin(time * 7.3 + x) * .045;
    piece("rock",x+sway,base+1.22,z,.24,.31,.22,"#e5a65e",time*.3);
    piece("rock",x+sway*.54,base+1.20,z+.024,.119,.19,.13,"#fff0b5");
  }

  function keeper(x,z,turn,time) {
    const sn=Math.sin(turn), cs=Math.cos(turn);
    function put(shape,lx,y,lz,w,h,d,color) {
      piece(shape,x+lx*cs+lz*sn,y,z+lz*cs-lx*sn,w,h,d,color,turn);
    }
    piece("disk",x,.047,z,.99,.036,.70,"#756952");
    put("box",-.135,.13,.02,.22,.19,.32,"#422f3f");
    put("box",.135,.13,.02,.22,.19,.32,"#422f3f");
    put("cone",0,.67,.05,.72,1.02,.60,"#35626a");
    put("sphere",0,.92,0,.55,.58,.45,"#3f7374");
    put("disk",0,1.17,.01,.55,.16,.46,"#984f65");
    put("sphere",0,1.50,.01,.59,.64,.57,"#59394b");
    put("sphere",0,1.47,-.155,.45,.43,.31,"#c48966");
    put("box",-.109,1.49,-.296,.041,.051,.028,"#2d2832");
    put("box",.111,1.49,-.296,.041,.051,.028,"#2d2832");
    put("rock",.229,1.67,-.177,.105,.12,.063,"#f4d69c");
    put("box",.405,.80,-.12,.09,1.05,.09,"#916c50");
    put("rock",.405,1.46+Math.sin(time*3)*.047,-.12,.15,.21,.14,"#ecc884");
  }

  function draw(frame) {
    const rect = canvas.getBoundingClientRect();
    const density = Math.min(.77, 778 / Math.max(1, rect.width), 510 / Math.max(1, rect.height));
    const width = Math.max(1, Math.round(rect.width * density));
    const height = Math.max(1, Math.round(rect.height * density));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const temper = FIELD_TEMPER[field.id];
    const sky = rgb(temper.fog);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { x, z } = frame.player;
    const fight = frame.battle;
    const palace = field.id === "castle";
    const portrait = width < height;
    const padding = portrait ? 3.7 : 0;
    const angle = frame.cameraYaw ?? 0;
    function relative(dx,dy,dz) {
      return [x + dx*Math.cos(angle) + dz*Math.sin(angle),dy,z + dz*Math.cos(angle) - dx*Math.sin(angle)];
    }
    let eye = relative(-3.0,7.15 + padding,9.4 + padding);
    let at = relative(.15,.56,-4.8);
    if (frame.intro) {
      eye = [-4.95, 5.0 + padding, 10.1 + padding];
      at = [-1, 1.09, 1.8];
    } else if (palace) {
      eye = relative(-.75,12.25 + padding,11.18 + padding);
      at = relative(0,castleElevation(z),-2.75);
      if (frame.story === "welcome") {
        eye = [-.7,6.35+padding,14.3+padding];
        at = [1.64,.7,4.25];
      } else if (frame.story) {
        eye = [4.22,5.65+padding,-5.75+padding];
        at = [0,2.68,-14.73];
      }
    }
    if (fight) {
      const phase = fight.castle ? Math.min(2, Math.floor(fight.seal/2)) : 0;
      const age = frame.time - (frame.fx?.time ?? -5);
      const combatEffect = fight.castle && frame.fx && !["heal","miss"].includes(frame.fx.effect);
      const kick = !frame.still && combatEffect && age > .25 && age < .54 ? (1-(age-.25)/.29)*Math.sin(age*74) : 0;
      eye = [fight.origin.x + (palace ? -3.04+phase*.81 : -4.5) + kick*.18,
        (palace ? 4.69-phase*.24 : 4.8) + padding, fight.origin.z + (palace ? 10.55-phase*.38 : 9) + padding];
      at = [fight.origin.x+.24+kick*.26,palace?1.54:.52,fight.origin.z-.74];
    }
    viewEye ??= eye;
    viewTarget ??= at;
    const easing = Math.min(.23, frame.dt * 5.2);
    viewEye = viewEye.map((value, index) => value + (eye[index] - value) * easing);
    viewTarget = viewTarget.map((value, index) => value + (at[index] - value) * easing);
    const fov = portrait ? .88 : fight?.castle ? .83 : .72;
    const matrix = multiply(perspective(fov, width / height, .12, 160), lookAt(viewEye, viewTarget));
    gl.uniformMatrix4fv(uniforms.camera, false, matrix);
    gl.uniform3fv(uniforms.fog, sky);
    gl.uniform3fv(uniforms.eye, viewEye);
    gl.uniform3fv(uniforms.sunlight, rgb(temper.sun));
    gl.uniform1f(uniforms.clock, frame.time);
    gl.uniform1f(uniforms.palaceGlow, palace ? (fight ? 2 : 1) : 0);
    gl.uniform2f(uniforms.palaceOrigin, fight?.origin.x ?? 0, fight?.origin.z ?? 0);
    const tone = fight?.castle ? castleStance(fight.seal).ink : "#d9c38e";
    const charge = fight?.castle ? .25+fight.seal*.115 : frame.flags.castleCurtain ? .90 : .31;
    gl.uniform1f(uniforms.palaceCharge,charge);
    gl.uniform1f(uniforms.palaceLit, fight?.castle ? fight.seal : frame.flags.castleCurtain ? 6 : 0);
    gl.uniform3fv(uniforms.palaceTint,rgb(tone));
    if (fight && arenaMesh) {
      blit(arenaMesh, modelMatrix(fight.origin.x,0,fight.origin.z,1,1,1,0), unitColor);
      if (glassReady) piece("window",fight.origin.x,4.17,fight.origin.z-7.707,5.85,5.85,1,"#ffffff",0,3);
      for (const side of [-1,1]) flame(fight.origin.x+side*5.75,fight.origin.z-4.85,.22,frame.time);
      if (fight.castle) {
        for (let i=0;i<6;i+=1) {
          const angle = i*Math.PI/3+.5236;
          const lit = i<fight.seal, current=i===fight.seal;
          const sway = frame.still ? 0 : Math.sin(frame.time*3.45+i)*.08;
          const size = lit ? .28 : current ? .22 : .133;
          const px = fight.origin.x+Math.sin(angle)*3.98;
          const pz = fight.origin.z-.62+Math.cos(angle)*3.16;
          piece("disk",px,.085,pz,.64,.13,.64,lit?"#a68b66":"#536760");
          piece("ring",px,.158,pz,.58,1,.58,lit?CASTLE_LAMPS[i]:"#748b8a");
          piece("rock",px,.40+sway,pz,size,size*1.85,size,lit?CASTLE_LAMPS[i]:current?tone:"#7d8a87",frame.time+i);
        }
        drawCastleFight(frame, fight);
      } else {
        drawFight(frame, fight);
      }
      return;
    }
    blit(staticMesh, identity, unitColor);
    for (const water of waterPonds) {
      piece("disk",water.x,.052,water.z,water.width,.06,water.depth,water.color,0,1);
    }
    if (palace) {
      if (glassReady) piece("window",0,4.97,-18.247,5.85,5.85,1,"#ffffff",0,3);
      piece("box",0,-1.58,0,65,.024,72,"#223d40",0,1);
      const open = Number(Boolean(frame.flags.inkSeal && frame.flags.ivorySeal));
      door ??= open;
      door += (open-door)*Math.min(1, frame.dt*3.6);
      for (const side of [-1,1]) {
        const px = side*(1.33+2.75*door);
        piece("box",px,1.36,-8.23,2.60,2.64,.26,"#2a4146");
        piece("box",px,1.36,-8.069,2.47,2.49,.093,"#6f735b");
        piece("box",px,1.36,-8.006,2.27,2.29,.09,"#334d51");
        for (const offset of [-.74,-.38,.38,.74]) piece("box",px+offset,1.36,-7.947,.044,2.05,.04,"#a78e5c");
        piece("rock",px-side*.32,1.34,-7.91,.22,.29,.11,"#edca87");
        flame(side*3.25,7.02,0,frame.time);
        flame(side*9.4,-4.80,0,frame.time);
        flame(side*4.96,-13.3,.80,frame.time);
      }
      keeper(2.75,6.25,Math.PI + Math.max(-.58,Math.min(.58,(x-2.75)*.28)),frame.time);
    }
    if (field.id === "pier" && frame.lowTide) {
      piece("disk", 10.45, .085, -6.1, 6.35, .036, 2.1, field.path, .56);
      piece("disk", 13, .087, -9.2, 4.1, .036, 8.1, field.path, .10);
    }
    blit(grassMesh, identity, unitColor, 2);
    for (const dust of particles) {
      if(dust.p%2>.93 || (dust.x-x)**2+(dust.z-z)**2>195) continue;
      const flicker = .022 + .033 * Math.abs(Math.sin(frame.time*1.66+dust.p));
      piece("rock",dust.x+Math.sin(frame.time*.32+dust.p)*.58,
        dust.y+Math.sin(frame.time*.53+dust.p)*.45,dust.z+Math.cos(frame.time*.32+dust.p)*.44,
        flicker,flicker,flicker,field.id==="castle"?"#c8b9f0":temper.sun);
    }

    for (const point of field.points) {
      if(point.kind==="routeMark"){
        const marked=field.trail.sequence.indexOf(point.mark)<frame.routeStep;
        piece("disk",point.x,.09,point.z,.76,.18,.76,"#ad9484");
        piece("rock",point.x,.69+Math.sin(frame.time*2)*.11,point.z,.25,.34,.25,marked?"#81d4b0":field.accent,frame.time*1.3);
        continue;
      }
      if(point.kind==="seal"){
        const solved = frame.flags[point.seal+"Seal"];
        const tint = solved ? "#91d5ca" : point.seal==="ink" ? "#c0a4ed" : "#f4d9a1";
        piece("rock",point.x,1.17+Math.sin(frame.time*2)*.13,point.z,.34,.46,.34,tint,frame.time*1.8);
        continue;
      }
      if (point.kind.toLowerCase().includes("chest") && !frame.flags[chestFlag(field,point)]) {
        piece("box", point.x, .24, point.z, .64, .48, .48, "#8f5542", .28);
        piece("box", point.x, .49, point.z, .72, .13, .53, "#e4ae59", .28);
        piece("disk", point.x, .63 + Math.sin(frame.time * 4) * .08, point.z, .22, .13, .22, "#fbe4a1");
      } else if (point.kind === "ingredient" && !frame.flags.ingredient && !frame.flags.marketDone) {
        piece("box", point.x, .19, point.z, .43, .35, .4, "#e0ac65", .7);
      }
    }
    for (const vent of field.steam ?? []) {
      piece("box", vent.x, .012, vent.z, vent.w, .05, .72, "#6b6b69");
      if (frame.steamActive) {
        for (let i = 0; i < 7; i += 1) {
          const drift = (frame.time * .85 + i * .19) % 1;
          const wide = .19 + drift * .36;
          piece("sphere", vent.x - vent.w * .41 + i * .53 + Math.sin(i + drift * 3) * .15,
            .3 + drift * 1.6, vent.z, wide, wide, wide, i % 2 ? "#ddd5c2" : "#efdbbb");
        }
      }
    }

    if (fight) {
      drawFight(frame, fight);
      return;
    }

    for (const trail of frame.footprints) {
      const size = .23 * Math.max(0, 1 - (frame.time - trail.time) / 3.5);
      if (size > .025) piece("disk", trail.x, .037+(palace?castleElevation(trail.z):0), trail.z, size * .58, .019, size, palace?"#bcaf96":"#7a7554", trail.turn);
    }
    for (const wild of frame.wild) {
      if (!wild.visible) continue;
      const base = palace ? castleElevation(wild.z) : 0;
      creature(wild.key, wild.x, wild.z, wild.turn, wild.guardian ? 1.21 : .86, frame.time, 1, 0, false, base);
      if (wild.guardian) {
        if (!palace) piece("disk", wild.x, .07, wild.z, 3, .045, 2.8, "#a79a65");
        piece("rock", wild.x, base+2.7 + Math.sin(frame.time * 3) * .15, wild.z, .23, .35, .23, field.accent);
      }
    }
    avatar(x, z, frame.player.turn, frame.time, frame.player.moving, palace ? castleElevation(z) : 0);
    if (frame.intro) {
      STARTERS.forEach((key, index) => creature(key, -2.1 + index * 3, .55 - index * .30, Math.PI, 1.02, frame.time));
    } else if (frame.friend) {
      creature(frame.friend.key, frame.friend.x, frame.friend.z, frame.player.turn, .68, frame.time, frame.friend.level, frame.player.moving ? Math.abs(Math.sin(frame.time * 10)) * .13 : 0, false, palace ? castleElevation(frame.friend.z) : 0);
    }
  }

  function drawCastleFight(frame, fight) {
    const {x,z} = fight.origin;
    const stance = castleStance(fight.seal);
    const age = Math.min(1,Math.max(0,(frame.time-(frame.fx?.time ?? -5))/.97));
    const effect = frame.fx?.effect;
    const friendAttack = effect === "sealPulse";
    const foeAttack = ["inkWave","ivoryArc","glassFall"].includes(effect);
    const leap = frame.still ? 0 : Math.max(0,Math.sin(Math.PI*Math.min(1,age*1.6)));
    const hit = age > .31 && age < .55;
    const anchorLeft = x-2.02, anchorRight = x+2.48;
    const left = anchorLeft+(friendAttack?leap*.93:0)+(foeAttack&&hit?(frame.still?0:Math.sin(age*67)*.105):0);
    const right = anchorRight-(effect==="ivoryArc"?leap*.80:0)+(friendAttack&&hit?(frame.still?0:Math.sin(age*66)*.11):0);
    const leftZ = z+.44, rightZ = z-1.65;
    const figureScale = fight.phase === "won" ? 1.14 : 1.33;

    for (const [px,pz,rim] of [[anchorLeft,leftZ,"#c4ae77"],[anchorRight,rightZ,stance.ink]]) {
      piece("disk",px,.153,pz,3.77,.023,2.62,"#263b46");
      piece("ring",px,.174,pz,3.73,1,2.59,rim);
      piece("ring",px,.176,pz,3.37,1,2.33,"#6a796e");
    }
    if (fight.phase !== "won") {
      const sparks = Math.min(2,Math.floor(fight.seal/2))*3+3;
      for (let i=0;i<sparks;i+=1) {
        const a = i*6.283/sparks + (frame.still ? 0 : frame.time*.44);
        const lift = .48+Math.sin(a*2)*.21+(i%2)*.56;
        piece("rock",right+Math.cos(a)*1.43,lift,rightZ+Math.sin(a)*.83,.068,.12,.065,i%3===0?stance.bright:stance.ink,a);
      }
    }
    creature(frame.friend.key,left,leftZ,-1.10,1.22,frame.time,frame.friend.level,friendAttack?leap*.39:0,foeAttack&&hit,.15);
    creature(fight.enemy,right,rightZ,1.96,figureScale,frame.time,1,
      (fight.seal >= 4 && !frame.still ? .15+Math.sin(frame.time*2.3)*.085 : 0)+(foeAttack?leap*.25:0),friendAttack&&hit,.15);

    if (age >= 1 || !effect || effect === "miss") return;
    const color = frame.fx.color;
    const impactAtLeft = foeAttack || effect === "heal";
    const tx = impactAtLeft ? left : right;
    const tz = impactAtLeft ? leftZ : rightZ;
    const travel = Math.min(1,age/.39);
    if (friendAttack || effect === "ivoryArc") {
      const direction = friendAttack ? 1 : -1;
      for (let i=0;i<9;i+=1) {
        const t = travel-i*.041;
        if (t <= 0 || t > 1) continue;
        const px = tx-direction*(1-t)*4.0;
        const py = 1.0+Math.sin(t*Math.PI)*.76+(i%2)*.18;
        piece("rock",px,py,tz+direction*(1-t)*1.66,.42-i*.035,.34-i*.026,.22,i%3?color:"#fff3cf",t*5);
      }
    } else if (effect === "inkWave" || effect === "stanceShift") {
      for (let i=0;i<3;i+=1) {
        const expansion = Math.max(.06,age-i*.13);
        const wide = expansion*(effect==="inkWave"?10.4:5.8);
        piece("ring",right,.191+i*.011,rightZ,wide,1,wide*.66,i%2?stance.bright:color);
      }
    } else if (effect === "glassFall") {
      for (let i=0;i<12;i+=1) {
        const fall = Math.min(1,Math.max(0,(age-i*.016)*2.3));
        if (fall === 1) continue;
        const a=i*2.39996;
        piece("horn",tx+Math.cos(a)*(1.2-fall*.58),3.7-fall*3.22,tz+Math.sin(a)*(1.1-fall*.5),
          .15,.56,.15,i%2?stance.bright:color,a);
      }
    }
    const pulse = effect === "heal" || effect === "stanceShift" ? age : Math.max(0,(age-.26)/.74);
    if (pulse <= 0) return;
    const spread = pulse*(effect==="stanceShift" ? 2.6 : 1.98);
    const size = .05+(1-pulse)*.14;
    piece("ring",tx,.197,tz,.45+spread*2.6,1,.39+spread*2.1,color);
    for (let i=0;i<15;i+=1) {
      const a=i*2.39996+pulse*.52;
      piece("rock",tx+Math.cos(a)*spread,.42+Math.sin(pulse*Math.PI)*((i%4)*.29+.22),tz+Math.sin(a)*spread,
        size,size*1.45,size,i%3?color:"#fff7dc",a);
    }
  }

  function drawFight(frame, fight) {
    const origin = fight.origin;
    const side = frame.fx?.side;
    const age = frame.fx ? Math.min(1, (frame.time - frame.fx.time) / .74) : 1;
    const effect = frame.fx?.effect;
    const lunge = effect && !["heal","recruit","miss"].includes(effect)
      ? (effect === "double" ? Math.abs(Math.sin(age * Math.PI * 2)) : Math.sin(age * Math.PI)) : 0;
    const left = origin.x - 1.62 + (side === "friend" ? lunge * 1.04 : 0);
    const right = origin.x + 2.48 - (side === "enemy" ? lunge * 1.08 : 0);
    const shake = lunge > .57 ? Math.sin(age * 55) * .16 : 0;
    const palace = field.id === "castle";
    const rim = palace ? "#cba977" : field.accent;
    const base = palace ? .15 : 0;
    if (!palace) piece("disk", origin.x, .01, origin.z - .67, 9.6, .031, 5.1, field.path);
    for(const [px,pz] of [[origin.x-1.64,origin.z],[origin.x+2.48,origin.z-1.28]]) {
      piece("disk",px,base+.030,pz,3.44,.028,2.48,rim);
      piece("disk",px,base+.047,pz,3.22,.027,2.26,palace ? "#405452" : field.trees);
    }
    if(!fight.castle) avatar(origin.x - 3.36, origin.z + 1.32, 1.0, frame.time, false);
    creature(frame.friend.key, left + (side === "enemy" ? shake : 0), origin.z, -Math.PI / 2, 1.15,
      frame.time, frame.friend.level, side === "friend" ? lunge * .38 : 0, side === "enemy" && age > .35 && age < .65);
    creature(fight.enemy, right + (side === "friend" ? shake : 0), origin.z - 1.28, Math.PI / 2, fight.guardian ? 1.48 : 1.18,
      frame.time, 1, side === "enemy" ? lunge * .24 : 0, side === "friend" && age > .35 && age < .65);

    if (frame.fx && age < 1 && effect !== "miss") {
      const color = frame.fx.color;
      const target = side === "enemy" || effect === "heal" ? left : right;
      if (effect === "double") {
        for (const delay of [0, .30]) {
          const flight = (age - delay) / .49;
          if (flight > 0 && flight < 1) {
            piece("rock", left + (right - left) * flight, .85 + .45 * Math.sin(flight * Math.PI),
              origin.z - flight * 1.2, .68, .17, .49, color, flight * 10);
          }
        }
      } else if (effect === "water") {
        for (let i = 0; i < 4; i += 1) {
          const flight = age * 1.4 - i * .082;
          if (flight > 0 && flight < 1) {
            const size = .46 - i * .064;
            piece("sphere", left + (right - left) * flight, .83 + .48 * Math.sin(flight * Math.PI),
              origin.z - flight * 1.2 + i * .10, size, size, size, color);
          }
        }
      } else if (effect === "ember") {
        for (let i = 0; i < 5; i += 1) {
          const travel = age * 1.6 - i * .12;
          if (travel > 0 && travel < 1) {
            piece("cone", left + (right - left) * travel, .45 + .67 * Math.sin(travel * Math.PI),
              origin.z - travel, .53, .94 - i * .13, .49, i % 2 ? "#f8cd75" : color, age);
          }
        }
      } else if (effect !== "heal" && effect !== "recruit" && age < .68) {
        const travel = age / .68;
        const path = side === "enemy" ? right + (left - right) * travel : left + (right - left) * travel;
        piece("sphere", path, .79 + Math.sin(travel * Math.PI) * .54, origin.z - travel * .9, .42, .32, .39, color);
      }
      for (let i = 0; i < 8; i += 1) {
        const spread = age * 1.13;
        const angle = i * Math.PI / 4 + age;
        const size = Math.max(.024, (1 - age) * .22);
        const lift = effect === "heal" || effect === "recruit" ? age * 1.66 : 0;
        piece("rock", target + Math.cos(angle) * spread, .57 + Math.abs(Math.sin(angle)) * spread + lift,
          origin.z - (target === right ? 1.25 : 0) + Math.sin(angle) * spread, size, size, size, color);
      }
    }
  }

  return { setField, draw, get hasRoseGlass() { return glassReady; }, available: true };
}

function normalize(v) {
  const size = Math.hypot(...v) || 1;
  return v.map(value => value / size);
}

function grassGeometry() {
  const vertices=[];
  for (const [x,z,slope,height] of [[-.23,.10,-.18,.40],[.02,-.17,.12,.51],[.18,.14,.30,.34],[-.11,.24,-.21,.33],[.27,-.19,.23,.44]]) {
    triangle(vertices,[x-.08,-.5,z],[x+.075,-.5,z],[x+slope,height,z+.04]);
    triangle(vertices,[x,-.5,z-.08],[x,-.5,z+.08],[x+slope,height,z+.04]);
  }
  return vertices;
}

function windowGeometry() {
  const vertices = [];
  const point = i => [Math.cos(i*Math.PI/24)*.5, Math.sin(i*Math.PI/24)*.5, 0];
  for (let i=0;i<48;i+=1) triangle(vertices,[0,0,0],point(i),point(i+1));
  return vertices;
}

function ringGeometry() {
  const vertices = [];
  const rim = (index,radius) => [Math.cos(index*Math.PI/18)*radius,0,Math.sin(index*Math.PI/18)*radius];
  for (let i=0;i<36;i+=1) quad(vertices,rim(i,.50),rim(i,.454),rim(i+1,.454),rim(i+1,.50));
  return vertices;
}

function hornGeometry() {
  const vertices = [];
  const root = (a,r,y,z) => [Math.sin(a)*r,y,z+Math.cos(a)*r];
  for (let i=0;i<6;i+=1) {
    const a=i*Math.PI/3, b=(i+1)*Math.PI/3;
    quad(vertices,root(a,.45,-.5,0),root(b,.45,-.5,0),root(b,.34,.04,.16),root(a,.34,.04,.16));
    triangle(vertices,root(a,.34,.04,.16),root(b,.34,.04,.16),[0,.53,.48]);
  }
  return vertices;
}

function cross(a, b) {
  return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}

function triangle(target, a, b, c) {
  const normal = normalize(cross(b.map((value, i) => value - a[i]), c.map((value, i) => value - a[i])));
  const outward = normal.reduce((total, value, i) => total + value * (a[i] + b[i] + c[i]), 0);
  const n = outward < 0 ? normal.map(value => -value) : normal;
  for (const p of [a, b, c]) target.push(...p, ...n, 1, 1, 1);
}

function quad(target, a, b, c, d) {
  triangle(target, a, b, c);
  triangle(target, a, c, d);
}

function boxGeometry() {
  const vertices = [];
  const points = [[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],
    [-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
  for (const indices of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]]) {
    quad(vertices, ...indices.map(i => points[i]));
  }
  return vertices;
}

function roundGeometry(sides, bands, lopsided = false) {
  const data = [];
  const points = (band, index) => {
    const vertical = band * Math.PI / bands;
    const horizontal = (index + (lopsided && band % 2 ? .35 : 0)) * Math.PI * 2 / sides;
    const rad = Math.sin(vertical) * .5 * (lopsided ? 1 + .14 * Math.sin(index + band) : 1);
    return [Math.cos(horizontal) * rad, Math.cos(vertical) * .5, Math.sin(horizontal) * rad];
  };
  for (let band = 0; band < bands; band += 1) {
    for (let i = 0; i < sides; i += 1) {
      const a = points(band,i), b = points(band,i+1), c = points(band+1,i+1), d = points(band+1,i);
      if (band > 0) triangle(data,a,b,c);
      if (band < bands - 1) triangle(data,a,c,d);
    }
  }
  return data;
}

function columnGeometry(sides, top, bottom) {
  const data = [];
  const point = (index, y, radius) => [Math.cos(index * Math.PI * 2 / sides)*radius, y, Math.sin(index * Math.PI * 2 / sides)*radius];
  for (let i = 0; i < sides; i += 1) {
    const a=point(i,-.5,bottom),b=point(i+1,-.5,bottom),c=point(i+1,.5,top),d=point(i,.5,top);
    quad(data,a,b,c,d);
    triangle(data,[0,-.5,0],b,a);
    triangle(data,[0,.5,0],d,c);
  }
  return data;
}

function modelMatrix(x, y, z, sx, sy, sz, angle) {
  const sn = Math.sin(angle), cs = Math.cos(angle);
  return new Float32Array([cs*sx,0,-sn*sx,0, 0,sy,0,0, sn*sz,0,cs*sz,0, x,y,z,1]);
}

function multiply(a, b) {
  const result = new Float32Array(16);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      result[column*4 + row] = a[row]*b[column*4] + a[row+4]*b[column*4+1] +
        a[row+8]*b[column*4+2] + a[row+12]*b[column*4+3];
    }
  }
  return result;
}

function perspective(angle, ratio, near, far) {
  const f = 1 / Math.tan(angle * .5);
  return [f/ratio,0,0,0, 0,f,0,0, 0,0,(near+far)/(near-far),-1, 0,0,(2*far*near)/(near-far),0];
}

function lookAt(eye, target) {
  const backward = normalize(eye.map((value, i) => value - target[i]));
  const right = normalize(cross([0,1,0], backward));
  const up = cross(backward, right);
  const dot = direction => direction.reduce((sum, value, i) => sum + value*eye[i], 0);
  return [right[0],up[0],backward[0],0, right[1],up[1],backward[1],0, right[2],up[2],backward[2],0,
    -dot(right),-dot(up),-dot(backward),1];
}

function createFallbackScene(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("이 브라우저에서 게임 화면을 열 수 없어요.");
  let field = VILLAGE;

  function ellipse(x,y,rx,ry,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fill();
  }

  function draw(frame) {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const focus = frame.battle?.origin ?? frame.player;
    const cameraScale = Math.min(w/32,h/20);
    const map = (x,z) => [w*.52 + (x-focus.x)*cameraScale, h*.59 + (z-focus.z)*cameraScale*.60];
    const palace = field.id === "castle";
    ctx.fillStyle = palace ? "#294447" : field.grass;
    ctx.fillRect(0,0,w,h);
    const [road] = map(0,0);
    if (palace) {
      function stone(left,near,right,far) {
        for (let z=near;z<far;z+=1) for (let x=left;x<right;x+=1) {
          const [px,py] = map(x,z);
          ctx.fillStyle = (x+z)%3 ? "#b2ad93" : "#c9c0a2";
          ctx.fillRect(px,py,cameraScale*.96,cameraScale*.57);
        }
      }
      stone(-4,6,4,15);stone(-11,-8,11,6);stone(-3,-11,3,-8);stone(-11,-20,11,-11);
      for (const [px,pz,wide,color] of [[0,11,3,"#72505a"],[0,-14.6,4,"#73877b"],[-7.7,-6.1,2.4,"#766782"],[7.7,-6.1,2.4,"#b3a075"]]) {
        const [cx,cy] = map(px,pz);
        ellipse(cx,cy,wide*cameraScale*.55,wide*cameraScale*.36,"#dfbd7d");
        ellipse(cx,cy,wide*cameraScale*.50,wide*cameraScale*.31,color);
      }
      if (!frame.flags.inkSeal || !frame.flags.ivorySeal) {
        const [gx,gy] = map(-2.8,-8.18);
        ctx.fillStyle = "#314c53";ctx.fillRect(gx,gy-cameraScale*.56,5.6*cameraScale,cameraScale*.84);
        ctx.fillStyle = "#c09c6b";ctx.fillRect(gx,gy-cameraScale*.56,5.6*cameraScale,cameraScale*.09);
      }
      if (!frame.battle) {
        const [sx,sy] = map(2.75,6.25);
        ellipse(sx,sy-cameraScale*.44,cameraScale*.28,cameraScale*.57,"#376773");
        ellipse(sx,sy-cameraScale*.92,cameraScale*.24,cameraScale*.28,"#664359");
      }
    } else if (field.route) {
      ctx.strokeStyle = field.path;
      ctx.lineWidth = cameraScale * 2.8;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      field.route.forEach(([x,z],i) => i ? ctx.lineTo(...map(x,z)) : ctx.moveTo(...map(x,z)));
      ctx.stroke();
      if (field.id==="ridge" && frame.gustActive) {
        const [gx,gz]=map(-10.6,-1.57);
        ctx.fillStyle="#e7b87c91";
        ctx.fillRect(gx,gz,21.2*cameraScale,1.91*cameraScale*.6);
      }
    } else {
      ctx.fillStyle = field.path;
      ctx.fillRect(road-cameraScale*2,0,cameraScale*4,h);
    }
    if(field.outlook){
      const {pool,path,site,deck,rooms}=field.outlook;
      for(const [left,back,right,front] of rooms??[]){
        const [sx,sy]=map(left,back);
        ctx.fillStyle="#8d9e91";ctx.fillRect(sx,sy,(right-left)*cameraScale,(front-back)*cameraScale*.6);
      }
      ctx.strokeStyle=field.path;ctx.lineWidth=cameraScale*1.6;
      ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();
      path.forEach(([x,z],i)=>i?ctx.lineTo(...map(x,z)):ctx.moveTo(...map(x,z)));
      ctx.stroke();
      if(pool)ellipse(...map(pool.x,pool.z),pool.rx*cameraScale,pool.rz*cameraScale*.6,"#68a4b3");
      if(deck){
        const [sx,sy]=map(deck.x-deck.width*.5,deck.z-deck.depth*.5);
        ctx.fillStyle="#90755b";ctx.fillRect(sx,sy,deck.width*cameraScale,deck.depth*cameraScale*.6);
      }
      const reward=field.points.find(point=>point.flag===`outlook:${field.id}`);
      if(reward&&!frame.flags[chestFlag(field,reward)])ellipse(...map(...site),cameraScale*.35,cameraScale*.29,field.accent);
    }
    for (const [kind,x,z] of field.props) {
      const [px,py] = map(x,z);
      const size = ["grove","pond","house","falls"].includes(kind) ? cameraScale*1.5 : cameraScale*.52;
      ellipse(px,py,size, size*.62, kind === "pond" ? "#68a4b3" : field.trees);
    }
    if (!frame.battle && field.trail) {
      for (const point of field.points.filter(item=>item.kind==="routeMark")) {
        const [px,py]=map(point.x,point.z);
        const marked=field.trail.sequence.indexOf(point.mark)<frame.routeStep;
        ellipse(px,py,cameraScale*.42,cameraScale*.22,"#25314d");
        ellipse(px,py-cameraScale*.20,cameraScale*.20,cameraScale*.30,marked?"#91e2ba":field.accent);
      }
    }
    function animal(key,x,z,scale) {
      const [px,py] = map(x,z);
      const size = cameraScale*scale;
      const unit = SPECIES[key];
      ellipse(px,py,size,size*.55,"#4b6750");
      ellipse(px,py-size*.61,size*.87,size*.79,unit.color);
      ellipse(px,py-size*.97,size*.60,size*.55,unit.pale);
      ellipse(px-size*.23,py-size*1.01,size*.06,size*.08,"#273432");
      ellipse(px+size*.23,py-size*1.01,size*.06,size*.08,"#273432");
    }
    if (frame.battle) {
      animal(frame.friend.key,focus.x-3.9,focus.z+.8,1.76);
      animal(frame.battle.enemy,focus.x+4.5,focus.z-1.6,2);
    } else {
      frame.wild.filter(wild => wild.visible).forEach(wild => animal(wild.key,wild.x,wild.z,1));
      if (frame.friend) animal(frame.friend.key,frame.friend.x,frame.friend.z,.7);
      const [px,py] = map(frame.player.x,frame.player.z);
      ellipse(px,py-cameraScale*.52,cameraScale*.53,cameraScale*.73,"#3d6268");
      ellipse(px,py-cameraScale*1.22,cameraScale*.51,cameraScale*.36,"#e6b869");
    }
  }

  return { setField(next) { field = next; }, draw, available: false };
}
