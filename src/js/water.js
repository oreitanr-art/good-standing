  /* ---------- the water ----------
     One canvas behind the whole page. It shows the painting of where you are, flooded to the true tide:
     above the line the city, below it the city's reflection. In a private scene it becomes the lamplit room. */
  const WATER_VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const WATER_FS = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform float uT,uFade,uRoom,uTitle,uRain,uPx;
uniform sampler2D uA,uB,uR,uM;
uniform vec4 uFa,uFb,uFr,uBox;
uniform vec4 uLine; /* x waterline from the top, y ripple strength, z how far the tide covers the painted water, w the brightest the top may get */
uniform vec4 uLook; /* x and w where the page starts to dim and where it has finished, y brightness under the text, z blur under the text */
uniform vec3 uTide;
const vec3 SODIUM=vec3(.953,.651,.251);
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec3 tap(sampler2D s,vec2 p,vec4 f,float lod){
  vec2 uv=p*f.xy+f.zw;
  if(lod<.6)return textureLod(s,uv,lod).rgb;
  vec2 d=exp2(lod)*.8/vec2(textureSize(s,0));
  return(textureLod(s,uv+d,lod).rgb+textureLod(s,uv-d,lod).rgb+textureLod(s,uv+vec2(d.x,-d.y),lod).rgb+textureLod(s,uv+vec2(-d.x,d.y),lod).rgb)*.25;
}
vec3 city(vec2 p,float lod){
  vec3 a=tap(uA,p,uFa,lod);
  return uFade>0.?mix(a,tap(uB,p,uFb,lod),uFade):a;
}
float rain(vec2 p,float asp){
  float s=0.;
  for(int i=0;i<2;i++){
    float k=float(i);
    vec2 g=vec2((p.x*asp+p.y*.045)*(64.+k*50.),p.y*(2.-k*.5));
    float r=h1(floor(g.x)+k*37.);
    float y=fract(g.y-uT*(1.5+r*1.1+k*.5)+r*7.);
    s+=smoothstep(.1,.5,y)*smoothstep(.58,.5,y)*step(.68,r)*(1.-abs(fract(g.x)-.5)*2.)*(.55-k*.2);
  }
  return s;
}
vec3 drop(vec2 uv,float n,float v){
  vec2 g=uv*vec2(n,n*.55);
  float c=floor(g.x),r=h1(c+n);
  float y=g.y+r*11.-uT*v*(.35+r)-.6*sin(uT*v*1.7+r*40.);
  float id=floor(y),q=h1(id*3.1+c);
  vec2 f=vec2(fract(g.x)-.5-(q-.5)*.45,fract(y)-.55);
  float b=smoothstep(.17,.05,length(f*vec2(1.,.85)))*step(.35,q);
  float t=smoothstep(.055,.0,abs(f.x))*smoothstep(-.5,-.02,f.y)*step(f.y,0.)*step(.35,q);
  return vec3(-f*b,b+t*.35);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);
  float asp=uRes.x/uRes.y;
  /* the column of text is 760 wide at most: beside it, on a wide screen, the painting keeps more of its light */
  float under=smoothstep(uLook.x,uLook.w,p.y)*(1.-.62*smoothstep(385.,560.,abs(p.x-.5)*uRes.x/max(uPx,.01))),lod=under*uLook.z;
  vec3 c=vec3(0.),glow=vec3(0.);
  if(uRoom<1.){
    float rip=uLine.y;
    float line=uLine.x+rip*.0026*(sin(p.x*asp*12.+uT*1.1)+.6*sin(p.x*asp*27.-uT*1.7));
    float d=p.y-line,w=0.;
    if(d<0.){
      c=city(p,lod);
      c+=vec3(.55,.68,.72)*rain(p,asp)*.16*uRain;
    }else{
      float z=1./(d*2.4+.075);
      vec2 q=vec2((p.x-.5)*asp*z,z*2.1);
      w=vn(q*vec2(2.6,8.)+vec2(uT*.22,uT*.75))+.5*vn(q*vec2(6.,19.)+vec2(-uT*.35,uT*1.25))-.75;
      float near=smoothstep(0.,.16,d);
      vec3 own=city(p+vec2(w*.02,w*.008)*rip*(.12+near),lod);
      vec2 mp=vec2(p.x+w*rip*(.006+.075*d),line-d*.92+w*rip*(.006+.11*d));
      vec3 sky=city(mp,max(lod,.8+d*1.6))*mix(vec3(1.08),uTide*1.5,.34)*(1.-.5*smoothstep(0.,.8,d))+uTide*.03;
      c=mix(own,sky,uLine.z);
      c+=uTide*smoothstep(.34,.7,w)*exp(-d*10.)*.3*rip;
    }
    /* drawn on both sides of the line, so its edge stays smooth */
    float e=d*uRes.y/max(uPx,1.);
    glow=uTide*(exp(-e*e*.4)*.62+(d<0.?exp(e*.5)*.1:exp(-e*.12)*.15));
    if(uTitle>0.){
      vec2 k=(p-uBox.xy)/uBox.zw;
      if(d>=0.){
        float s=vn(vec2(p.x*asp*3.,d*46.-uT*1.3))+.5*vn(vec2(p.x*asp*7.+3.,d*105.-uT*2.1))-.75;
        k+=vec2(s*.034+w*.012,w*.02)*min(1.,.18+d*6.)*rip;
      }
      if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){
        float m=texture(uM,k).r*uTitle;
        /* painted steel: worn a little, streaked by rain, darker where the water has been */
        vec2 px=p*uRes/uPx;
        float worn=.90+.12*vn(px*.035)+.05*vn(px*vec2(.9,.05))-.035*h2(floor(px*1.5));
        float wet=smoothstep(.0,.055,-d+.006*vn(vec2(px.x*.09,1.)));
        vec3 lit=SODIUM*worn*mix(.42,1.,wet),sunk=uTide*(1.12-d*2.)*(.74+.5*smoothstep(-.35,.6,w))+c*.35;
        c=mix(c,d<0.?lit:sunk,m*(d<0.?1.:.92));
      }
    }
  }
  if(uRoom>0.){
    vec2 uv=p*uFr.xy+uFr.zw;
    float glass=smoothstep(.215,.25,uv.x)*(1.-smoothstep(.40,.445,uv.y));
    vec3 a=drop(uv,17.,.10),b=drop(uv+vec2(.37,.11),31.,.07);
    vec2 off=(a.xy*.16+b.xy*.08)*glass;
    vec3 r=tap(uR,p+off,uFr,lod*.8);
    r+=vec3(1.,.72,.42)*(a.z*.05+b.z*.035)*glass;
    float fl=.94+.06*vn(vec2(uT*2.1,1.))+.05*vn(vec2(uT*6.3,5.))-.05;
    vec2 l=(uv-vec2(.225,.385))*vec2(1.,1.5);
    r*=fl*(1.+.42*exp(-dot(l,l)*7.)*fl);
    c=mix(c,r,uRoom);
  }
  c*=mix(1.,uLook.y,under);
  /* lamps and windows are held down where there is something to read. Shadows and colour stay as painted */
  float lid=exp(mix(log(uLine.w),log(.25),under));
  c*=pow(1.+pow(max(c.r,max(c.g,c.b))/lid,3.),-1./3.);
  /* the waterline itself is never dimmed: it is the tide gauge */
  c+=glow*(1.-uRoom)*mix(1.,.6,under);
  c+=(h2(gl_FragCoord.xy+fract(uT)*61.)-.5)*.02;
  o=vec4(c,1.);
}`;
  /* where each painting meets its own water, as a share of its height from the top */
  const HORIZON = { harbour: .527, crown: .808, wrack: .752, sump: .745, room: .45 };
  /* how high the tide stands on the page, from the top */
  const TIDE_LINE = [.80, .60, .40, .17], TIDE_RGB = [[.459, .596, .678], [.31, .827, .769], [.498, .706, 1], [.831, .549, 1]];
  const Water = (function () {
    const cv = $('water'), tex = {}, want = { place: '', line: .6, base: .8, from: .12, to: .3, lid: .5, dim: .3, blur: 2.6, room: 0, title: 0, rip: 1, rain: 1, tide: TIDE_RGB[1] };
    const now = { line: 1, over: 0, room: 0, title: 0, rip: 1, fade: 0, rain: 1, dim: .3, from: .12, to: .3, lid: .5, blur: 2.6, tide: TIDE_RGB[1].slice() };
    let gl = null, u = {}, raf = 0, last = 0, clock = 3, budget = 760000, scale = 1, slow = 0, cur = '', prev = '', box = [0, 0, 1, 1], boxOf = null, sized = '', awake = true, moves = true, tooSlow = false;
    const moving = () => moves && !tooSlow && !calm();
    function compile() {
      gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
      if (!gl) return false;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, WATER_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, WATER_FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      u = {};
      ['uRes', 'uT', 'uFade', 'uRoom', 'uTitle', 'uRain', 'uPx', 'uA', 'uB', 'uR', 'uM', 'uFa', 'uFb', 'uFr', 'uBox', 'uLine', 'uLook', 'uTide'].forEach((k) => { u[k] = gl.getUniformLocation(pr, k); });
      gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uR, 2); gl.uniform1i(u.uM, 3);
      return true;
    }
    function upload(img, mips) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      return { t: t, w: img.width, h: img.height };
    }
    async function load(name) {
      if (tex[name] || !gl) return tex[name];
      const blob = await assetBlob(name);
      if (!blob || !gl) return null;
      const img = await createImageBitmap(blob);
      if (!tex[name] && gl) tex[name] = upload(img, true);
      if (img.close) img.close();
      return tex[name];
    }
    /* place a painting so that its own waterline sits at `at`, always covering the page */
    function fit(name, at) {
      const t = tex[name], W = cv.clientWidth || 1, H = cv.clientHeight || 1, hz = HORIZON[name] || .75;
      let s = Math.max(W / t.w, H / t.h);
      if (name === 'harbour') s = Math.max(s, (want.base * H) / (hz * t.h), ((1 - want.base) * H) / ((1 - hz) * t.h));
      else s *= 1.05;
      const dw = t.w * s, dh = t.h * s;
      let oy = at * H - hz * dh;
      if (name !== 'harbour') oy = clamp(oy, H - dh, 0);
      return [W / dw, H / dh, (dw - W) / 2 / dw, -oy / dh, (oy + hz * dh) / H];
    }
    function size() {
      const W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return false;
      scale = Math.min(window.devicePixelRatio || 1, Math.sqrt(budget / (W * H)));
      const w = Math.max(2, Math.round(W * scale)), h = Math.max(2, Math.round(H * scale));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      return true;
    }
    /* the title is drawn into the water: this makes its letters into a texture, lined up with the real heading */
    function letters() {
      const r = boxOf.getBoundingClientRect(), k = 2, c = document.createElement('canvas'), g = c.getContext('2d'), pad = 24;
      const key = Math.round(r.width) + 'x' + Math.round(r.height);
      const fs = parseFloat(getComputedStyle(boxOf).fontSize);
      if (sized !== key) {
        c.width = Math.round((r.width + pad * 2) * k); c.height = Math.round((r.height + pad * 2) * k);
        g.scale(k, k); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff';
        g.font = '900 ' + fs + 'px "Big Shoulders Stencil"'; g.textBaseline = 'alphabetic';
        Array.prototype.forEach.call(boxOf.children, (s) => {
          const b = s.getBoundingClientRect(), m = g.measureText('KING'), asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
          g.fillText(s.textContent.toUpperCase(), b.left - r.left + pad, b.top - r.top + pad + (b.height - asc - desc) / 2 + asc);
        });
        if (tex.title) gl.deleteTexture(tex.title.t);
        gl.activeTexture(gl.TEXTURE3); tex.title = upload(c, false); sized = key;
      }
      const W = cv.clientWidth, H = cv.clientHeight;
      box = [(r.left - pad) / W, (r.top - pad) / H, (r.width + pad * 2) / W, (r.height + pad * 2) / H];
      /* the water stands just under KING */
      const up = boxOf.children[0].getBoundingClientRect(), down = boxOf.children[1].getBoundingClientRect();
      return ((up.bottom + down.top) / 2) / H;
    }
    function draw() {
      if (!gl || !cur || !tex[cur] || !size()) return;
      let at = want.base;
      if (now.title > 0 && boxOf && boxOf.isConnected && boxOf.offsetParent) { at = letters(); if (want.title) { want.line = at; if (now.settled) now.line = at; } }
      const fa = fit(cur, at), fb = prev && tex[prev] ? fit(prev, at) : fa, bind = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };
      /* at its lowest the tide is the water already in the painting; above that the city is mirrored in it */
      const floor = fa[4], line = Math.min(now.line, floor), over = clamp((floor - line) / .05, 0, 1);
      bind(0, tex[cur].t); bind(1, prev && tex[prev] ? tex[prev].t : tex[cur].t);
      if (tex.room) bind(2, tex.room.t);
      if (tex.title) bind(3, tex.title.t);
      gl.uniform2f(u.uRes, cv.width, cv.height); gl.uniform1f(u.uT, clock); gl.uniform1f(u.uPx, scale);
      gl.uniform1f(u.uFade, prev && tex[prev] ? now.fade : 0); gl.uniform1f(u.uRoom, tex.room ? now.room : 0);
      gl.uniform1f(u.uTitle, tex.title ? now.title : 0); gl.uniform1f(u.uRain, now.rain);
      gl.uniform4f(u.uFa, fa[0], fa[1], fa[2], fa[3]); gl.uniform4f(u.uFb, fb[0], fb[1], fb[2], fb[3]);
      if (tex.room) { const fr = fit('room', .5); gl.uniform4f(u.uFr, fr[0], fr[1], fr[2], fr[3]); }
      gl.uniform4f(u.uBox, box[0], box[1], box[2], box[3]);
      /* on the title the page starts to dim under the letters, wherever they have scrolled to */
      const foot = now.title > 0 && tex.title ? now.from + (box[1] + box[3] - 58 / cv.clientHeight - now.from) * now.title : now.from;
      gl.uniform4f(u.uLine, line, now.rip, over, now.lid); gl.uniform4f(u.uLook, foot, now.dim, now.blur, Math.max(foot + .02, now.to + foot - now.from));
      gl.uniform3f(u.uTide, now.tide[0], now.tide[1], now.tide[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function ease(dt) {
      const to = (k, v, rate) => { now[k] += (v - now[k]) * (1 - Math.exp(-dt * rate)); if (Math.abs(v - now[k]) < .0008) now[k] = v; };
      to('line', want.line, 1.5); to('room', want.room, 1.6); to('title', want.title, want.title ? 5 : 2.4); to('rip', want.rip, 1.1);
      to('fade', 0, 1.7); to('rain', want.rain, 2); to('dim', want.dim, 2.2); to('from', want.from, 3); to('to', want.to, 3); to('lid', want.lid, 3); to('blur', want.blur, 2.2);
      for (let i = 0; i < 3; i++) now.tide[i] += (want.tide[i] - now.tide[i]) * (1 - Math.exp(-dt * 1.6));
      now.settled = now.line === want.line;
    }
    function tick(ts) {
      raf = 0;
      if (!gl || !awake) return;
      const gap = ts - last;
      if (gap < 30) { raf = requestAnimationFrame(tick); return; }
      last = ts;
      const dt = Math.min(.1, gap / 1000);
      clock += dt; ease(dt); draw();
      /* on a slow device, draw fewer pixels; if that isn't enough, stop moving */
      if (gap < 400) { slow = slow * .94 + gap * .06; if (slow > 62) { if (budget > 200000) { budget = budget / 2; slow = 34; } else if (slow > 110) tooSlow = true; } }
      if (moving()) raf = requestAnimationFrame(tick); else still();
    }
    function still() { ease(1e6); now.settled = true; draw(); }
    function wake() { if (!gl || !awake) return; if (moving()) { if (!raf) { last = performance.now() - 40; raf = requestAnimationFrame(tick); } } else still(); }
    function backdrop(name) { assetUrl(name).then((url) => { if (url && want.place === name || name === 'room') $('waterStill').style.backgroundImage = 'url(' + url + ')'; }); }
    function set(o) {
      /* nothing new to show: leave the picture as it is */
      if (cur && Object.keys(o).every((k) => want[k] === o[k])) return;
      Object.assign(want, o);
      if (!gl) { if (o.place || o.room !== undefined) backdrop(want.room ? 'room' : want.place); $('waterStill').style.setProperty('--line', want.room ? '100%' : (want.line * 100) + '%'); $('waterStill').style.setProperty('--glow', 'rgb(' + want.tide.map((v) => Math.round(v * 255)).join(',') + ')'); return; }
      if (want.room && !tex.room) load('room').then(wake);
      if (o.place && o.place !== cur) {
        const name = o.place;
        load(name).then((t) => { if (!t || want.place !== name || cur === name) return; prev = cur; cur = name; now.fade = prev && moving() ? 1 : 0; wake(); });
      }
      wake();
    }
    function init() {
      try { if (!compile()) throw new Error('no WebGL 2'); }
      catch (e) { gl = null; }
      app.classList.toggle('gl', !!gl); $('waterStill').hidden = !!gl; cv.hidden = !gl;
      if (!gl) return;
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (raf) cancelAnimationFrame(raf); raf = 0; gl = null; });
      cv.addEventListener('webglcontextrestored', () => { Object.keys(tex).forEach((k) => delete tex[k]); cur = prev = sized = ''; const place = want.place; init(); set({ place: place }); });
      window.addEventListener('resize', () => { sized = ''; wake(); });
      document.addEventListener('visibilitychange', () => { awake = !document.hidden; if (awake) wake(); });
    }
    return {
      init: init, set: set, redraw: wake,
      /* rough water for a moment, when the tide turns */
      surge: () => { if (moving()) { now.rip = 3.2; wake(); } },
      over: (h1) => { boxOf = h1; if (document.fonts && document.fonts.load) document.fonts.load('900 80px "Big Shoulders Stencil"').then(() => { sized = ''; wake(); }); },
      follow: () => { if (gl && !moving()) still(); },
      moves: (on) => { moves = on; if (on) tooSlow = false; wake(); },
      flood: () => { if (moving()) { now.line = 1; now.settled = false; } }
    };
  })();
