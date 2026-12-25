/* Real-time fluid simulation (stable fluids, WebGL2) drawn behind the page. */
window.createFluid = (canvas, { palette, still }) => {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;

  const VERT = `#version 300 es
  in vec2 p; out vec2 uv;
  void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const HEAD = `#version 300 es
  precision highp float; precision highp sampler2D;
  in vec2 uv; out vec4 o;
  `;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vert = compile(gl.VERTEX_SHADER, VERT);
  const program = (body) => {
    const pr = gl.createProgram();
    gl.attachShader(pr, vert);
    gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, HEAD + body));
    gl.bindAttribLocation(pr, 0, "p");
    gl.linkProgram(pr);
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(pr, i);
      u[name] = gl.getUniformLocation(pr, name);
    }
    return { pr, u };
  };

  const P = {
    advect: program(`uniform sampler2D vel, src; uniform vec2 texel; uniform float dt, decay;
      void main(){ o = texture(src, uv - dt * texture(vel, uv).xy * texel) / (1. + decay * dt); }`),
    splat: program(`uniform sampler2D src; uniform vec2 at; uniform vec3 add; uniform float aspect, radius;
      void main(){ vec2 d = uv - at; d.x *= aspect; o = vec4(texture(src, uv).xyz + exp(-dot(d, d) / radius) * add, 1.); }`),
    curl: program(`uniform sampler2D vel; uniform vec2 texel;
      void main(){ vec2 x = vec2(texel.x, 0.), y = vec2(0., texel.y);
        o = vec4(.5 * (texture(vel, uv + x).y - texture(vel, uv - x).y - texture(vel, uv + y).x + texture(vel, uv - y).x)); }`),
    vorticity: program(`uniform sampler2D vel, crl; uniform vec2 texel; uniform float dt, power;
      void main(){ vec2 x = vec2(texel.x, 0.), y = vec2(0., texel.y);
        vec2 f = .5 * vec2(abs(texture(crl, uv + y).x) - abs(texture(crl, uv - y).x), abs(texture(crl, uv - x).x) - abs(texture(crl, uv + x).x));
        f = f / (length(f) + 1e-4) * power * texture(crl, uv).x;
        o = vec4(clamp(texture(vel, uv).xy + f * dt, -900., 900.), 0., 1.); }`),
    divergence: program(`uniform sampler2D vel; uniform vec2 texel;
      void main(){ vec2 x = vec2(texel.x, 0.), y = vec2(0., texel.y); vec2 c = texture(vel, uv).xy;
        float l = texture(vel, uv - x).x, r = texture(vel, uv + x).x, b = texture(vel, uv - y).y, t = texture(vel, uv + y).y;
        if (uv.x - texel.x < 0.) l = -c.x; if (uv.x + texel.x > 1.) r = -c.x;
        if (uv.y - texel.y < 0.) b = -c.y; if (uv.y + texel.y > 1.) t = -c.y;
        o = vec4(.5 * (r - l + t - b)); }`),
    pressure: program(`uniform sampler2D prs, dvg; uniform vec2 texel;
      void main(){ vec2 x = vec2(texel.x, 0.), y = vec2(0., texel.y);
        o = vec4(.25 * (texture(prs, uv - x).x + texture(prs, uv + x).x + texture(prs, uv - y).x + texture(prs, uv + y).x - texture(dvg, uv).x)); }`),
    project: program(`uniform sampler2D prs, vel; uniform vec2 texel;
      void main(){ vec2 x = vec2(texel.x, 0.), y = vec2(0., texel.y);
        o = vec4(texture(vel, uv).xy - .5 * vec2(texture(prs, uv + x).x - texture(prs, uv - x).x, texture(prs, uv + y).x - texture(prs, uv - y).x), 0., 1.); }`),
    show: program(`uniform sampler2D dye; uniform vec2 texel; uniform float cap, gain;
      float h(vec2 q){ vec3 c = texture(dye, q).rgb; return max(c.r, max(c.g, c.b)); }
      void main(){
        vec3 c = texture(dye, uv).rgb; float d = max(c.r, max(c.g, c.b));
        vec2 g = vec2(h(uv + vec2(texel.x, 0.)) - h(uv - vec2(texel.x, 0.)), h(uv + vec2(0., texel.y)) - h(uv - vec2(0., texel.y)));
        vec3 n = normalize(vec3(-g * 5., 1.));
        float light = .82 + .28 * dot(n, normalize(vec3(-.5, .7, .6)));
        float spec = pow(max(dot(n, normalize(vec3(-.35, .5, .8))), 0.), 40.) * smoothstep(.15, .7, d) * .16;
        float a = smoothstep(.01, .5, d) * cap;
        vec3 hue = min(c / max(d, 1e-3) * clamp(d, .7, .88) * light * gain + spec * gain, 1.);
        o = vec4(hue * a, a); }`),
  };

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const target = (w, h, internal, format) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.HALF_FLOAT, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  };
  const pair = (...a) => ({ read: target(...a), write: target(...a), swap() { [this.read, this.write] = [this.write, this.read]; } });
  const free = (t) => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); };

  let vel, dye, prs, dvg, crl, aspect = 1;

  const run = ({ pr, u }, out, uniforms) => {
    gl.useProgram(pr);
    let unit = 0;
    for (const [k, v] of Object.entries(uniforms)) {
      if (v.tex) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v.tex);
        gl.uniform1i(u[k], unit++);
      } else if (typeof v === "number") gl.uniform1f(u[k], v);
      else gl["uniform" + v.length + "fv"](u[k], v);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fbo : null);
    gl.viewport(0, 0, out ? out.w : canvas.width, out ? out.h : canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const splat = (x, y, dx, dy, color, radius) => {
    run(P.splat, vel.write, { src: vel.read, at: [x, y], add: [dx, dy, 0], aspect, radius });
    vel.swap();
    run(P.splat, dye.write, { src: dye.read, at: [x, y], add: color, aspect, radius });
    dye.swap();
  };

  const step = (dt) => {
    const texel = [1 / vel.read.w, 1 / vel.read.h];
    run(P.curl, crl, { vel: vel.read, texel });
    run(P.vorticity, vel.write, { vel: vel.read, crl, texel, dt, power: 14 }); vel.swap();
    run(P.divergence, dvg, { vel: vel.read, texel });
    for (let i = 0; i < 18; i++) { run(P.pressure, prs.write, { prs: prs.read, dvg, texel }); prs.swap(); }
    run(P.project, vel.write, { prs: prs.read, vel: vel.read, texel }); vel.swap();
    run(P.advect, vel.write, { vel: vel.read, src: vel.read, texel, dt, decay: 0.35 }); vel.swap();
    run(P.advect, dye.write, { vel: vel.read, src: dye.read, texel, dt, decay: 0.42 }); dye.swap();
  };

  const draw = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clear(gl.COLOR_BUFFER_BIT);
    run(P.show, null, { dye: dye.read, texel: [1 / dye.read.w, 1 / dye.read.h], cap: palette().cap, gain: palette().gain });
  };

  /* Currents that keep the fluid moving when nobody touches it */
  let clock = 0;
  const currents = (dt) => {
    clock += dt;
    palette().colors.forEach((c, i) => {
      const s = 0.23 + i * 0.05, ph = i * 1.9;
      const x = 0.56 + 0.4 * Math.sin(clock * s + ph), y = 0.62 + 0.3 * Math.sin(clock * s * 1.6 + ph * 2);
      const dx = Math.cos(clock * s + ph), dy = Math.cos(clock * s * 1.6 + ph * 2);
      splat(x, y, dx * 900 * dt, dy * 900 * dt, c.map((v) => v * dt * 2.2), 0.013);
    });
  };

  const resize = () => {
    const w = innerWidth, h = innerHeight;
    if (vel && canvas.width === Math.round(w / 1.5) && Math.abs(canvas.height - h / 1.5) < 90) return;
    canvas.width = Math.round(w / 1.5);
    canvas.height = Math.round(h / 1.5);
    aspect = w / h;
    const size = (n) => (aspect > 1 ? [Math.round(n * aspect), n] : [n, Math.round(n / aspect)]);
    if (vel) [vel.read, vel.write, dye.read, dye.write, prs.read, prs.write, dvg, crl].forEach(free);
    const s = size(112), d = size(w < 700 ? 256 : 400);
    vel = pair(...s, gl.RG16F, gl.RG);
    prs = pair(...s, gl.R16F, gl.RED);
    dvg = target(...s, gl.R16F, gl.RED);
    crl = target(...s, gl.R16F, gl.RED);
    dye = pair(...d, gl.RGBA16F, gl.RGBA);
    for (let i = 0; i < 150; i++) { currents(1 / 40); step(1 / 60); }
    draw();
  };
  resize();
  addEventListener("resize", resize);

  let raf = 0, last = 0, pointer = null, hue = 0;
  addEventListener("pointermove", (e) => {
    if (!raf) return;
    const x = e.clientX / innerWidth, y = 1 - e.clientY / innerHeight;
    if (pointer) {
      const dx = x - pointer.x, dy = y - pointer.y;
      const { colors } = palette();
      hue += Math.hypot(dx, dy) * 1.5;
      const c = colors[Math.floor(hue) % colors.length];
      const m = Math.min(Math.hypot(dx, dy) * 9, 0.4);
      splat(x, y, dx * 2600 * aspect, dy * 2600, c.map((v) => v * m), 0.0032);
    }
    pointer = { x, y };
  }, { passive: true });
  addEventListener("pointerdown", (e) => {
    if (!raf) return;
    const x = e.clientX / innerWidth, y = 1 - e.clientY / innerHeight;
    const { colors } = palette();
    const c = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      splat(x + Math.cos(a) * 0.015, y + Math.sin(a) * 0.02, Math.cos(a) * 160, Math.sin(a) * 160, c.map((v) => v * 0.16), 0.002);
    }
  }, { passive: true });

  const frame = (t) => {
    const dt = Math.min((t - last) / 1000, 1 / 40);
    last = t;
    currents(dt);
    step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  };
  return {
    play() { if (!raf && !still) { last = performance.now(); pointer = null; raf = requestAnimationFrame(frame); } },
    pause() { cancelAnimationFrame(raf); raf = 0; },
    recolor() {
      for (const t of [dye.read, dye.write]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.clear(gl.COLOR_BUFFER_BIT); }
      for (let i = 0; i < 110; i++) { currents(1 / 40); step(1 / 60); }
      draw();
    },
  };
};
