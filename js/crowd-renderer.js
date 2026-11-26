// 한 번 올린 출발점, 목적지와 보행 그림을 두 장면에서 함께 쓴다.
// 매 프레임 GPU에 보내는 값은 진행률과 시간뿐이다.
function createCrowdRenderer(image) {
  let canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false });
  if (gl) {
    try { return gpuRenderer(gl, canvas, image); }
    catch { canvas = document.createElement('canvas'); }
  }
  return canvasRenderer(canvas, image);
}

function gpuRenderer(gl, canvas, image) {
  function compile(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, `
    attribute vec4 path;    // start.xy, grid.xy
    attribute vec4 target;  // final.xy, figure type, walking phase
    attribute vec4 timing;  // delay, duration, drawing scale, stepping rate
    attribute vec2 corner;
    attribute vec4 extra;   // isX, exit.xy, centered foot y
    uniform vec3 clock;     // entrance, split, elapsed seconds
    uniform vec3 post;      // (미사용), exit, center (모두 0~1)
    uniform vec4 view;      // 캔버스가 덮는 장면 좌표 영역: 왼쪽, 위, 너비, 높이 (창 전체를 덮는다)
    varying vec2 uv;
    varying float gray;
    void main() {
      float a = clamp((clock.x-timing.x*(950./4100.))/timing.y,0.,1.);
      float b = smoothstep(timing.x*.13,.84+timing.x*.16,clock.y);
      vec2 foot = mix(mix(path.xy,path.zw,1.-pow(1.-a,1.35)),target.xy,b);
      // X(265명): 연한 회색이 된 뒤 화면 아래로 퇴장 / O(735명): 화면 중앙으로 이동
      float isX = step(.5,extra.x);
      float e = pow(clamp((post.y-timing.x*.45)/.55,0.,1.),1.2);
      // O(735명): 걷지 않고 전체가 한 덩어리로 같은 속도로 중앙으로 이동 (사람마다 시차 없음)
      float cz = clamp(post.z,0.,1.);
      float c = cz*cz*cz*(cz*(cz*6.-15.)+10.);
      foot = mix(foot,extra.yz,e*isX);
      foot.y = mix(foot.y,extra.w,c*(1.-isX));
      gray = b*isX; // X로 이동하는 동안 빨강 → 회색, 도착하면 완전한 회색
      float tile = 8.;
      bool walking = (a>0. && a<1.) || (b>0. && b<1.) || (isX>.5 && e>0. && e<1.);
      if(walking){
        float cycle = clock.z*timing.w + target.w;
        tile = mod(floor(cycle),8.);
        foot.y -= abs(sin(cycle*.785398))*1.1*timing.z;
      }
      vec2 pos = foot+(corner*vec2(24.,33.)-vec2(12.,30.))*timing.z;
      gl_Position = vec4((pos.x-view.x)/view.z*2.-1.,1.-(pos.y-view.y)/view.w*2.,0.,1.);
      float sprite = tile*${CROWD_ART.count}. + target.z;
      uv = (vec2(mod(sprite,${CROWD_ART.columns}.),floor(sprite/${CROWD_ART.columns}.))+corner)/vec2(${CROWD_ART.columns}.,${CROWD_ART.rows}.);
    }`));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
    precision mediump float; varying vec2 uv; varying float gray; uniform sampler2D atlas;
    void main(){
      vec4 c = texture2D(atlas,uv);
      float l = dot(c.rgb,vec3(.299,.587,.114));
      vec3 g = mix(vec3(l),vec3(c.a),.72); // 밝은 회색 (알파 premultiplied)
      gl_FragColor = vec4(mix(c.rgb,g,gray),c.a);
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('WebGL link');
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL texture');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  for (const [name,size,offset] of [['path',4,0],['target',4,4],['timing',4,8],['corner',2,12],['extra',4,14]]) {
    const loc = gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,size,gl.FLOAT,false,72,offset*4);
  }
  const clock = gl.getUniformLocation(program,'clock');
  const postLoc = gl.getUniformLocation(program,'post');
  const viewLoc = gl.getUniformLocation(program,'view');
  let length = 0, view = [0,0,1286,804];
  return { canvas, setView(v) { view = v; },
    configure(people) {
      const data = new Float32Array(people.length*6*18);
      let k=0;
      for (const p of people) {
        for (const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]) {
          data.set([p.startX,p.startY,p.gridX,p.gridY,p.finalX,p.finalY,
            p.type,p.phase,p.delay,p.walkFraction,p.gridScale,p.rate,u,v,
            p.isX?1:0,p.exitX,p.exitY,p.centerY],k);
          k+=18;
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      length=people.length*6;
    },
    draw(entrance,split,time,post=[0,0,0]) {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(clock,entrance,split,time);
      gl.uniform3f(postLoc,post[0],post[1],post[2]);
      gl.uniform4f(viewLoc,view[0],view[1],view[2],view[3]);
      gl.drawArrays(gl.TRIANGLES,0,length);
    }
  };
}

function canvasRenderer(canvas,image) {
  const ctx=canvas.getContext('2d');
  if (!ctx) return null;
  let people=[], view=[0,0,1286,804];
  const clamp=x=>Math.max(0,Math.min(1,x));
  // X 인물용 연한 회색 아틀라스 (처음 필요할 때 한 번만 만든다)
  let grayImage;
  function makeGray() {
    const c=document.createElement('canvas');
    c.width=image.width; c.height=image.height;
    const g=c.getContext('2d');
    g.drawImage(image,0,0);
    const d=g.getImageData(0,0,c.width,c.height), px=d.data;
    for(let i=0;i<px.length;i+=4){
      const l=(px[i]*.299+px[i+1]*.587+px[i+2]*.114)/255;
      px[i]=px[i+1]=px[i+2]=255*(.72+.28*l);
    }
    g.putImageData(d,0,0);
    return c;
  }
  return { canvas, setView(v){view=v;}, configure(list){people=list;},
    draw(enter,split,time,post=[0,0,0]) {
      const kx=canvas.width/view[2], ky=canvas.height/view[3];
      ctx.setTransform(kx,0,0,ky,-view[0]*kx,-view[1]*ky);
      ctx.clearRect(view[0],view[1],view[2],view[3]);
      for (const p of people) {
        const t=clamp((enter-p.delay*(950/4100))/p.walkFraction);
        const a=1-(1-t)**1.35;
        const u=clamp((split-p.delay*.13)/(.84+p.delay*.03));
        const b=u*u*(3-2*u);
        const gx=p.startX+(p.gridX-p.startX)*a, gy=p.startY+(p.gridY-p.startY)*a;
        const x=gx+(p.finalX-gx)*b;
        let y=gy+(p.finalY-gy)*b, frame=8, x2=x, walking=(t>0 && t<1)||(u>0 && u<1);
        if(p.isX) {
          const e=Math.pow(clamp((post[1]-p.delay*.45)/.55),1.2);
          x2=x+(p.exitX-x)*e; y+=(p.exitY-y)*e;
          if(e>0 && e<1) walking=true;
        } else {
          const z=clamp(post[2]), c=z*z*z*(z*(z*6-15)+10); // 걷지 않고 한 덩어리로 이동
          y+=(p.centerY-y)*c;
        }
        x=x2;
        if(x < view[0]-18 || x > view[0]+view[2]+18 || y > view[1]+view[3]+34) continue;
        if(walking) {
          const cycle=time*p.rate+p.phase;
          frame=Math.floor(cycle)%8;
          y-=Math.abs(Math.sin(cycle*Math.PI/4))*1.1*p.gridScale;
        }
        const tile=frame*CROWD_ART.count+p.type, s=p.gridScale;
        const sx=(tile%CROWD_ART.columns)*48, sy=Math.floor(tile/CROWD_ART.columns)*66;
        const gray=p.isX?b:0;
        if(gray<1) ctx.drawImage(image,sx,sy,48,66,x-12*s,y-30*s,24*s,33*s);
        if(gray>0) {
          grayImage=grayImage||makeGray();
          ctx.globalAlpha=gray;
          ctx.drawImage(grayImage,sx,sy,48,66,x-12*s,y-30*s,24*s,33*s);
          ctx.globalAlpha=1;
        }
      }
    }
  };
}
