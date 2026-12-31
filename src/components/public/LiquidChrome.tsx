"use client";

import { useEffect, useRef } from "react";

const HEAD = `#version 300 es
precision mediump float;
uniform sampler2D uState;uniform vec2 uSize;out vec4 o;
`;

const VS = `#version 300 es
void main(){vec2 c=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(c*2.-1.,0,1);}`;

const SIM =
  HEAD +
  `uniform vec4 uStroke;uniform vec2 uImpulse;
void main(){vec2 t=1./uSize,uv=gl_FragCoord.xy*t,s=texture(uState,uv).rg;
vec2 a=texture(uState,uv-vec2(t.x,0)).rg+texture(uState,uv+vec2(t.x,0)).rg+texture(uState,uv-vec2(0,t.y)).rg+texture(uState,uv+vec2(0,t.y)).rg-4.*s;
float n=(s.r+(s.r-s.g)*.975+.28*a.r+.07*(a.r-a.g))*.994;
vec2 p=gl_FragCoord.xy-uStroke.xy,b=uStroke.zw-uStroke.xy;
float d=length(p-b*clamp(dot(p,b)/max(dot(b,b),1e-4),0.,1.))/uImpulse.y;
o=vec4(n+uImpulse.x*exp(-d*d),s.r,0,1);}`;

function buildChromeShader(lowPower: boolean): string {
  const iters = lowPower ? 3 : 4;
  const sampleBlock = lowPower
    ? `vec3 l=shade(s,v,.12+length(sw)*.15);`
    : `vec3 l=(shade(s-sw*.25,v,.11+length(sw)*.15)+shade(s+sw*.25,v,.11+length(sw)*.15))*.5;`;

  return (
    HEAD +
    `uniform float uTime,uPresence;uniform vec2 uShift;
float lamp(vec2 p,vec2 c,vec2 s,float soft){vec2 g=s+soft,q=(p-c)/g;q*=q;float d=sqrt(sqrt(dot(q,q))),e=soft/min(g.x,g.y);
return (1.-smoothstep(1.-e,1.+e,d))*(1.-.45*d*d)*s.x*s.y/(g.x*g.y);}
vec3 studio(vec3 r,float blur){vec2 p=r.xy/max(r.z+1.,.05);p+=uShift*smoothstep(.3,1.,length(p));
float R=length(p),soft=.008+blur;vec2 d=p/max(R,1e-3);
float key=lamp(p,vec2(-.25,.42),vec2(.3,.12),soft),side=lamp(p,vec2(.48,.12),vec2(.06,.3),soft),ground=lamp(p,vec2(-.1,-.55),vec2(.45,.06),soft);
float w=.015+soft*2.,rim=exp(-abs(R-1.)/w)*.031/w*(.8+smoothstep(-.5,.8,p.y));
vec3 c=vec3(.004,.004,.005)+.02*smoothstep(-.4,.6,p.y);
c+=vec3(1,.97,.94)*key*4.+vec3(.9,.95,1)*side*3.+ground*1.2+vec3(1,.98,.95)*rim;
c*=1.-.95*smoothstep(1.04-soft,1.12+soft,R);
return c+mix(.45,1.8,smoothstep(.2,.8,.5+.5*sin(atan(d.y,d.x)*3.+.6)))*smoothstep(1.25,1.55,R)*(.6+.4*smoothstep(-1.,1.,d.y));}
vec3 shade(vec2 s,vec3 v,float blur){float st=length(s);s*=3.*tanh(st/3.)/max(st,1e-6);
vec3 n=normalize(vec3(-s,1));return studio(reflect(v,n),blur)*(.92+.08*pow(1.-clamp(dot(n,-v),0.,1.),5.));}
void main(){vec2 f=gl_FragCoord.xy;float unit=min(uSize.x,uSize.y);vec2 uv=(2.*f-uSize)/unit,p=uv,X=vec2(1,0),Y=vec2(0,1);
for(float i=1.;i<=${iters}.;i++){float a=.3*uPresence/i,so=exp(.3-.3*i),x=i*3.*p.y+uTime;p.x+=a*cos(x);X-=a*sin(x)*i*3.*so*Y;
float y=i*3.*p.x+uTime;p.y+=a*cos(y);Y-=a*sin(y)*i*3.*so*X;}
float ph=uTime-p.x-p.y,k=5./3.;vec2 g=-(X+Y);float den=max(length(g),1e-3);vec2 ac=g/den;
float sn=sin(ph),cs=cos(ph),th=tanh(k*sn),bev=(1.-th*th)/tanh(k),wt=uPresence*smoothstep(3.,9.,3.14159*unit/den);
vec2 t=1./vec2(textureSize(uState,0)),q=f/uSize;
vec2 rip=vec2(texture(uState,q+vec2(t.x,0)).r-texture(uState,q-vec2(t.x,0)).r,texture(uState,q+vec2(0,t.y)).r-texture(uState,q-vec2(0,t.y)).r)*1.1;
vec2 s=k*cs*bev*wt*ac+rip;
vec2 sw=-k*bev*(sn+2.*k*cs*cs*th)*wt*den*2./unit*ac,dx=dFdx(s),dy=dFdy(s),cr=dot(dx,dx)>dot(dy,dy)?dx:dy;
if(dot(cr,cr)>dot(sw,sw))sw=cr;
vec3 v=normalize(vec3(uv*.08,-1));
${sampleBlock}
vec3 c=pow(clamp(l*(2.51*l+.03)/(l*(2.43*l+.59)+.14),0.,1.),vec3(1./2.2));
float al=smoothstep(0.,.1,length(s));o=vec4(c*al,al);}`
  );
}

interface RenderTarget {
  t: WebGLTexture | null;
  b: WebGLFramebuffer | null;
}

export function LiquidChrome() {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const cv = canvasRef.current;
    if (!box || !cv) return;

    const gl = cv.getContext("webgl2", {
      antialias: false,
      alpha: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    if (!gl) return;

    // Detecta mobile ou PC mais modesto para ajustar resolução, FPS e complexidade do shader
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    const lowCores =
      typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4;
    const lowMem =
      typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === "number" &&
      ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
    const lowPower = isCoarse || lowCores || lowMem || window.innerWidth <= 900;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const speedFactor = still ? 0.12 : 0.2;
    const frameIntervalMs = lowPower ? 1000 / 30 : 1000 / 45;
    const maxPixels = lowPower ? 380_000 : 850_000;
    const maxDpr = lowPower ? 0.85 : 1.25;
    const maxGrid = lowPower ? 128 : 224;

    let chrome: WebGLProgram | null = null;
    let sim: WebGLProgram | null = null;
    let chromeLocs: {
      uSize: WebGLUniformLocation | null;
      uTime: WebGLUniformLocation | null;
      uPresence: WebGLUniformLocation | null;
      uShift: WebGLUniformLocation | null;
    } | null = null;
    let simLocs: {
      uSize: WebGLUniformLocation | null;
      uStroke: WebGLUniformLocation | null;
      uImpulse: WebGLUniformLocation | null;
    } | null = null;

    let targets: RenderTarget[] = [];
    let gw = 1;
    let gh = 1;
    let lastBoxW = 0;
    let lastBoxH = 0;
    let time = Math.random() * 40;
    let pres = still ? 1 : 0;
    let lastRender = 0;
    let lastInteract = 0;
    let raf = 0;
    let seen = true;
    let hidden = document.hidden;
    let contextLost = false;
    let disposed = false;
    let prev: [number, number] | null = null;
    let stroke: [number, number, number, number, number, number] | null = null;
    let tx = 0;
    let ty = 0;
    let sx = 0;
    let sy = 0;

    const compileProgram = (src: string): WebGLProgram | null => {
      const p = gl.createProgram();
      if (!p) return null;
      const shaders: WebGLShader[] = [];
      for (const [type, code] of [
        [gl.VERTEX_SHADER, VS],
        [gl.FRAGMENT_SHADER, src],
      ] as const) {
        const s = gl.createShader(type);
        if (!s) {
          shaders.forEach((sh) => gl.deleteShader(sh));
          gl.deleteProgram(p);
          return null;
        }
        gl.shaderSource(s, code);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          gl.deleteShader(s);
          shaders.forEach((sh) => gl.deleteShader(sh));
          gl.deleteProgram(p);
          return null;
        }
        gl.attachShader(p, s);
        shaders.push(s);
      }
      gl.linkProgram(p);
      shaders.forEach((s) => gl.deleteShader(s));
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        gl.deleteProgram(p);
        return null;
      }
      return p;
    };

    const disposeTargets = () => {
      for (const o of targets) {
        if (o.t) gl.deleteTexture(o.t);
        if (o.b) gl.deleteFramebuffer(o.b);
      }
      targets = [];
    };

    const createTarget = (useFloat: boolean): RenderTarget | null => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        useFloat ? gl.RG16F : gl.RGBA,
        gw,
        gh,
        0,
        useFloat ? gl.RG : gl.RGBA,
        useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
        null
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      const b = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, b);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteTexture(t);
        gl.deleteFramebuffer(b);
        return null;
      }
      return { t, b };
    };

    const initPipeline = (): boolean => {
      chrome = compileProgram(buildChromeShader(lowPower));
      if (!chrome) return false;
      chromeLocs = {
        uSize: gl.getUniformLocation(chrome, "uSize"),
        uTime: gl.getUniformLocation(chrome, "uTime"),
        uPresence: gl.getUniformLocation(chrome, "uPresence"),
        uShift: gl.getUniformLocation(chrome, "uShift"),
      };
      gl.getExtension("OES_texture_float_linear");
      gl.getExtension("OES_texture_half_float_linear");
      const fluid =
        gl.getExtension("EXT_color_buffer_float") ||
        gl.getExtension("EXT_color_buffer_half_float");
      sim = fluid ? compileProgram(SIM) : null;
      simLocs = sim
        ? {
            uSize: gl.getUniformLocation(sim, "uSize"),
            uStroke: gl.getUniformLocation(sim, "uStroke"),
            uImpulse: gl.getUniformLocation(sim, "uImpulse"),
          }
        : null;
      return true;
    };

    const draw = (p: WebGLProgram, b: WebGLFramebuffer | null, w: number, h: number) => {
      gl.useProgram(p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b);
      gl.viewport(0, 0, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const renderOnce = (now: number) => {
      if (disposed || contextLost || !box.isConnected || !chrome || !chromeLocs || targets.length < 2) {
        return;
      }
      const elapsed = now - lastRender;
      if (lastRender > 0 && elapsed < frameIntervalMs) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.008, elapsed / 1000 || 0.025));
      lastRender = now;

      time += dt * speedFactor;
      pres = Math.min(1, pres + dt / 1.8);
      sx += (tx - sx) * Math.min(1, dt * 5);
      sy += (ty - sy) * Math.min(1, dt * 5);

      // Só roda a simulação fluida enquanto houver ondas ativas (até 3.5s após mouse/touch)
      if (sim && simLocs && (stroke || now - lastInteract < 3500)) {
        gl.useProgram(sim);
        gl.uniform2f(simLocs.uSize, gw, gh);
        if (stroke) {
          gl.uniform4f(simLocs.uStroke, stroke[0], stroke[1], stroke[2], stroke[3]);
          gl.uniform2f(simLocs.uImpulse, stroke[4], stroke[5]);
        } else {
          gl.uniform4f(simLocs.uStroke, 0, 0, 0, 0);
          gl.uniform2f(simLocs.uImpulse, 0, 1);
        }
        stroke = null;
        gl.bindTexture(gl.TEXTURE_2D, targets[0].t);
        draw(sim, targets[1].b, gw, gh);
        targets.reverse();
      }

      gl.useProgram(chrome);
      gl.bindTexture(gl.TEXTURE_2D, targets[0].t);
      gl.uniform2f(chromeLocs.uSize, cv.width, cv.height);
      gl.uniform1f(chromeLocs.uTime, time);
      gl.uniform1f(chromeLocs.uPresence, 1 - (1 - pres) ** 3);
      gl.uniform2f(
        chromeLocs.uShift,
        sx || 0.22 * Math.sin(time * 1.3),
        sy || 0.16 * Math.sin(time * 0.9 + 1.7)
      );
      draw(chrome, null, cv.width, cv.height);
    };

    const wake = () => {
      if (!raf && seen && !hidden && !contextLost && !disposed) {
        raf = window.requestAnimationFrame(frame);
      }
    };

    const frame = (now: number) => {
      raf = 0;
      renderOnce(now);
      wake();
    };

    const resize = (force = false) => {
      if (contextLost || !chrome) return;
      const w = box.clientWidth || 1;
      const h = box.clientHeight || 1;
      // No mobile, a barra de endereço some/aparece durante o scroll mudando só a altura (~50-120px).
      // Ignorar essas micro-mudanças evita limpar o canvas WebGL e causar "apagadas" na tela!
      if (!force && lastBoxW === w && Math.abs(h - lastBoxH) < 150) {
        return;
      }
      lastBoxW = w;
      lastBoxH = h;
      const r = Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(maxPixels / (w * h)));
      cv.width = Math.max(1, Math.round(w * r));
      cv.height = Math.max(1, Math.round(h * r));
      disposeTargets();
      const div = lowPower ? 7 : 5;
      gw = Math.max(16, Math.min(maxGrid, Math.round(w / div)));
      gh = Math.max(16, Math.min(maxGrid, Math.round(h / div)));

      const useFloat = Boolean(sim);
      let t1 = createTarget(useFloat);
      let t2 = t1 ? createTarget(useFloat) : null;
      if ((!t1 || !t2) && useFloat) {
        if (t1) {
          if (t1.t) gl.deleteTexture(t1.t);
          if (t1.b) gl.deleteFramebuffer(t1.b);
        }
        if (sim) {
          gl.deleteProgram(sim);
          sim = null;
          simLocs = null;
        }
        t1 = createTarget(false);
        t2 = t1 ? createTarget(false) : null;
      }
      if (t1 && t2) {
        targets = [t1, t2];
        // Redesenha imediatamente no mesmo frame para nunca piscar preto após resize
        lastRender = 0;
        renderOnce(performance.now());
      }
    };

    const moveAt = (clientX: number, clientY: number, down = false) => {
      if (contextLost) return;
      const r = box.getBoundingClientRect();
      const x = (clientX - r.left) / r.width;
      const y = 1 - (clientY - r.top) / r.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) {
        prev = null;
        tx = 0;
        ty = 0;
        return;
      }
      lastInteract = performance.now();
      tx = (x * 2 - 1) * 0.35;
      ty = (y * 2 - 1) * 0.28;
      const a = x * gw;
      const b = y * gh;
      if (down) {
        stroke = [a, b, a, b, -1.5, 5];
      } else if (prev) {
        stroke = [
          prev[0],
          prev[1],
          a,
          b,
          -Math.min(0.42, 0.04 + Math.hypot(a - prev[0], b - prev[1]) * 0.045),
          4,
        ];
      }
      prev = [a, b];
    };

    if (!initPipeline()) return;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      moveAt(e.clientX, e.clientY, false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      moveAt(e.clientX, e.clientY, true);
    };
    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      prev = null;
      moveAt(touch.clientX, touch.clientY, true);
    };
    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      moveAt(touch.clientX, touch.clientY, false);
    };
    const onTouchEnd = () => {
      prev = null;
      tx = 0;
      ty = 0;
    };
    const onVisibilityChange = () => {
      hidden = document.hidden;
      if (hidden && raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      } else if (!hidden) {
        lastRender = performance.now();
        wake();
      }
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const onContextRestored = () => {
      contextLost = false;
      if (initPipeline()) {
        resize(true);
        wake();
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    cv.addEventListener("webglcontextlost", onContextLost);
    cv.addEventListener("webglcontextrestored", onContextRestored);

    const onResize = () => resize(false);
    const ro = new ResizeObserver(onResize);
    ro.observe(box);

    const io = new IntersectionObserver((entries) => {
      seen = entries[0]?.isIntersecting ?? true;
      if (!seen && raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      } else if (seen) {
        wake();
      }
    });
    io.observe(box);

    resize(true);
    wake();

    return () => {
      disposed = true;
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      cv.removeEventListener("webglcontextlost", onContextLost);
      cv.removeEventListener("webglcontextrestored", onContextRestored);
      ro.disconnect();
      io.disconnect();
      disposeTargets();
      if (chrome) gl.deleteProgram(chrome);
      if (sim) gl.deleteProgram(sim);
    };
  }, []);

  return (
    <div ref={boxRef} className="lc" aria-hidden="true">
      <canvas ref={canvasRef} />
      <img src="/logo-mk-bg.png" alt="" className="lc-logo" />
    </div>
  );
}
