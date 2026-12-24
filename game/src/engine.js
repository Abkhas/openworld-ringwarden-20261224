// SPDX-License-Identifier: MIT
// engine.js — a small original WebGL renderer: merged low-poly geometry with
// vertex colour, lambert sun, distance fog, a gradient sky with sun glow,
// and soft round particles. No library, no network, deterministic.

export const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const scalec = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

// Deterministic RNG so the city is identical on every load and screenshot.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// ---- matrix helpers (column-major, WebGL order) ----
export const M = {
  ident: () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
  mul(a, b) {
    const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
  },
  persp(fov, asp, near, far) {
    const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return [f / asp,0,0,0, 0,f,0,0, 0,0,(far + near) * nf,-1, 0,0,2 * far * near * nf,0];
  },
  look(eye, at, up) {
    let z = norm3(sub3(eye, at)), x = norm3(cross3(up, z)), y = cross3(z, x);
    return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
      -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1];
  },
  rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; },
  trans(x, y, z) { return [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]; },
  scale(x, y, z) { return [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1]; },
  apply(m, p) {
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [
      (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w,
      (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w,
      (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w];
  },
};
export const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm3 = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- mesh builder: accumulate coloured triangles, upload once ----
export class Mesh {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  get tris() { return this.pos.length / 9; }
  tri(a, b, c, color, emissive = 0) {
    const n = norm3(cross3(sub3(b, a), sub3(c, a)));
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
      this.col.push(color[0], color[1], color[2], emissive);
    }
  }
  quad(a, b, c, d, color, emissive = 0) { this.tri(a, b, c, color, emissive); this.tri(a, c, d, color, emissive); }
  // Box centred at (x,y,z), size (sx,sy,sz), yaw ry. taper shrinks the top face.
  box(x, y, z, sx, sy, sz, ry, color, o = {}) {
    const c = Math.cos(ry), s = Math.sin(ry), t = o.taper ?? 1, e = o.emissive ?? 0;
    const P = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const hx = sx / 2, hy = sy / 2, hz = sz / 2, tx = hx * t, tz = hz * t;
    const b = [P(-hx,-hy,-hz), P(hx,-hy,-hz), P(hx,-hy,hz), P(-hx,-hy,hz)];
    const u = [P(-tx,hy,-tz), P(tx,hy,-tz), P(tx,hy,tz), P(-tx,hy,tz)];
    const side = o.side ?? color, top = o.top ?? color;
    this.quad(b[1], b[0], u[0], u[1], scalec(side, 0.82), e);
    this.quad(b[2], b[1], u[1], u[2], side, e);
    this.quad(b[3], b[2], u[2], u[3], scalec(side, 0.92), e);
    this.quad(b[0], b[3], u[3], u[0], scalec(side, 0.72), e);
    this.quad(u[0], u[3], u[2], u[1], top, e);
    if (o.bottom) this.quad(b[0], b[1], b[2], b[3], scalec(side, 0.6), e);
  }
  // Pitched roof prism: ridge along local x, sitting with base at y.
  roof(x, y, z, sx, sy, sz, ry, color, o = {}) {
    const c = Math.cos(ry), s = Math.sin(ry), e = o.emissive ?? 0;
    const P = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const hx = sx / 2, hz = sz / 2, over = o.over ?? 0.35;
    const a = P(-hx - over, 0, -hz - over), b = P(hx + over, 0, -hz - over);
    const d = P(hx + over, 0, hz + over), f = P(-hx - over, 0, hz + over);
    const r1 = P(-hx - over, sy, 0), r2 = P(hx + over, sy, 0);
    this.quad(b, a, r1, r2, scalec(color, 0.85), e);
    this.quad(f, d, r2, r1, color, e);
    this.tri(a, f, r1, scalec(color, 0.75), e);
    this.tri(d, b, r2, scalec(color, 0.95), e);
  }
  cylinder(x, y, z, r, h, seg, color, o = {}) {
    const e = o.emissive ?? 0, rTop = o.rTop ?? r;
    for (let i = 0; i < seg; i++) {
      const a1 = (i / seg) * Math.PI * 2, a2 = ((i + 1) / seg) * Math.PI * 2;
      const shade = 0.78 + 0.22 * Math.cos(a1 - 0.7);
      this.quad(
        [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r],
        [x + Math.cos(a2) * r, y, z + Math.sin(a2) * r],
        [x + Math.cos(a2) * rTop, y + h, z + Math.sin(a2) * rTop],
        [x + Math.cos(a1) * rTop, y + h, z + Math.sin(a1) * rTop],
        scalec(color, shade), e);
      if (o.cap) this.tri([x, y + h, z],
        [x + Math.cos(a2) * rTop, y + h, z + Math.sin(a2) * rTop],
        [x + Math.cos(a1) * rTop, y + h, z + Math.sin(a1) * rTop], scalec(color, 1.05), e);
    }
  }
  cone(x, y, z, r, h, seg, color, o = {}) { this.cylinder(x, y, z, r, h, seg, color, { ...o, rTop: 0.01 }); }
  sphere(x, y, z, r, color, o = {}) {
    const seg = o.seg ?? 8, rings = o.rings ?? 5, e = o.emissive ?? 0, sy = o.squash ?? 1;
    const pt = (i, j) => {
      const th = (i / seg) * Math.PI * 2, ph = (j / rings) * Math.PI;
      return [x + r * Math.sin(ph) * Math.cos(th), y + r * Math.cos(ph) * sy, z + r * Math.sin(ph) * Math.sin(th)];
    };
    for (let i = 0; i < seg; i++) for (let j = 0; j < rings; j++) {
      const shade = 0.8 + 0.2 * Math.cos((i / seg) * Math.PI * 2 - 0.7);
      this.quad(pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), pt(i, j), scalec(color, shade), e);
    }
  }
  // Flat annulus sector (ring terrace top / street band), y constant.
  annulus(rIn, rOut, y, a0, a1, seg, color, o = {}) {
    const e = o.emissive ?? 0;
    for (let i = 0; i < seg; i++) {
      const t0 = a0 + (a1 - a0) * (i / seg), t1 = a0 + (a1 - a0) * ((i + 1) / seg);
      const shade = o.shadeFn ? o.shadeFn(i) : 1;
      this.quad(
        [Math.cos(t0) * rIn, y, Math.sin(t0) * rIn], [Math.cos(t1) * rIn, y, Math.sin(t1) * rIn],
        [Math.cos(t1) * rOut, y, Math.sin(t1) * rOut], [Math.cos(t0) * rOut, y, Math.sin(t0) * rOut],
        scalec(color, shade), e);
    }
  }
  // Vertical curved wall sector between two heights.
  wall(r, y0, y1, a0, a1, seg, color, o = {}) {
    for (let i = 0; i < seg; i++) {
      const t0 = a0 + (a1 - a0) * (i / seg), t1 = a0 + (a1 - a0) * ((i + 1) / seg);
      const shade = 0.72 + 0.28 * Math.abs(Math.cos(t0 - 0.7));
      const p = (t, y) => [Math.cos(t) * r, y, Math.sin(t) * r];
      if (o.inward) this.quad(p(t1, y0), p(t0, y0), p(t0, y1), p(t1, y1), scalec(color, shade));
      else this.quad(p(t0, y0), p(t1, y0), p(t1, y1), p(t0, y1), scalec(color, shade));
    }
  }
  // Beam between two points (square cross-section), for rails, ropes, spokes.
  beam(a, b, w, color, o = {}) {
    const d = norm3(sub3(b, a));
    let side = cross3(d, [0, 1, 0]);
    if (Math.hypot(...side) < 0.01) side = [1, 0, 0];
    side = norm3(side); const up = norm3(cross3(side, d)), e = o.emissive ?? 0;
    const C = (p, s1, s2) => [p[0] + side[0] * w * s1 + up[0] * w * s2,
      p[1] + side[1] * w * s1 + up[1] * w * s2, p[2] + side[2] * w * s1 + up[2] * w * s2];
    const A = [C(a,-1,-1), C(a,1,-1), C(a,1,1), C(a,-1,1)];
    const B = [C(b,-1,-1), C(b,1,-1), C(b,1,1), C(b,-1,1)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(A[j], A[i], B[i], B[j], scalec(color, 0.8 + i * 0.07), e);
    }
  }
}

const VERT = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec4 aCol;
uniform mat4 uMVP; uniform mat4 uModel;
varying vec3 vNor; varying vec4 vCol; varying vec3 vWorld;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNor = normalize(mat3(uModel) * aNor);
  vCol = aCol;
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;
const FRAG = `
precision mediump float;
varying vec3 vNor; varying vec4 vCol; varying vec3 vWorld;
uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uTint;
uniform vec3 uFog; uniform float uFogNear; uniform float uFogFar;
void main(){
  vec3 n = normalize(vNor);
  float diff = max(dot(n, uSun), 0.0);
  float hemi = 0.5 + 0.5 * n.y;
  vec3 light = vec3(0.38, 0.38, 0.48) * hemi + vec3(1.22, 0.86, 0.56) * diff;
  vec3 col = vCol.rgb * uTint * (light + vCol.a * 1.6);
  float d = distance(uCam, vWorld);
  float f = smoothstep(uFogNear, uFogFar, d);
  col = mix(col, uFog, f * 0.55);
  gl_FragColor = vec4(col, 1.0);
}`;
const SKY_VERT = `
attribute vec2 aXY; varying vec2 vXY;
void main(){ vXY = aXY; gl_Position = vec4(aXY, 0.9999, 1.0); }`;
const SKY_FRAG = `
precision mediump float;
varying vec2 vXY;
uniform vec3 uFwd; uniform vec3 uRight; uniform vec3 uUp; uniform vec2 uTan;
uniform vec3 uSunDir;
void main(){
  vec3 dir = normalize(uFwd + uRight * vXY.x * uTan.x + uUp * vXY.y * uTan.y);
  float h = clamp(dir.y, -0.08, 1.0);
  vec3 horizon = vec3(0.98, 0.72, 0.48);
  vec3 mid = vec3(0.42, 0.52, 0.82);
  vec3 zenith = vec3(0.14, 0.24, 0.60);
  vec3 col = mix(horizon, mid, smoothstep(0.0, 0.03, h));
  col = mix(col, zenith, smoothstep(0.045, 0.42, h));
  float sun = max(dot(dir, uSunDir), 0.0);
  col += vec3(1.0, 0.62, 0.30) * pow(sun, 90.0) * 0.9;
  col += vec3(1.0, 0.75, 0.45) * pow(sun, 8.0) * 0.28;
  gl_FragColor = vec4(col, 1.0);
}`;
const PT_VERT = `
attribute vec3 aPos; attribute vec4 aCol; attribute float aSize;
uniform mat4 uVP; varying vec4 vCol;
void main(){
  vCol = aCol;
  vec4 mv = uVP * vec4(aPos, 1.0);
  gl_PointSize = aSize * 320.0 / max(1.0, -mv.z);
  gl_Position = mv;
}`;
const PT_FRAG = `
precision mediump float;
varying vec4 vCol;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = vCol.a * smoothstep(0.5, 0.08, d);
  gl_FragColor = vec4(vCol.rgb, a);
}`;

function program(gl, vs, fs) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  const uni = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); uni[info.name] = gl.getUniformLocation(p, info.name); }
  return { p, uni };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    this.prog = program(gl, VERT, FRAG);
    this.sky = program(gl, SKY_VERT, SKY_FRAG);
    this.pts = program(gl, PT_VERT, PT_FRAG);
    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    this.sunDir = norm3([-0.55, 0.34, -0.74]);
    this.fog = [0.78, 0.60, 0.56];
    this.resize();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.aspect = w / h;
    this.gl.viewport(0, 0, w, h);
  }
  upload(mesh) {
    const gl = this.gl;
    const mk = (arr) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return b;
    };
    return { pos: mk(mesh.pos), nor: mk(mesh.nor), col: mk(mesh.col), count: mesh.pos.length / 3 };
  }
  // Dynamic buffer reused every frame for actors.
  uploadDynamic(mesh, existing) {
    const gl = this.gl;
    if (!existing) {
      const mk = () => gl.createBuffer();
      existing = { pos: mk(), nor: mk(), col: mk(), count: 0 };
    }
    const put = (buf, arr) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    };
    put(existing.pos, mesh.pos); put(existing.nor, mesh.nor); put(existing.col, mesh.col);
    existing.count = mesh.pos.length / 3;
    return existing;
  }
  begin(cam) {
    const gl = this.gl;
    this.resize();
    this.cam = cam;
    this.proj = M.persp(cam.fov, this.aspect, 0.5, 900);
    this.view = M.look(cam.pos, cam.at, [0, 1, 0]);
    this.vp = M.mul(this.proj, this.view);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    gl.clearColor(this.fog[0], this.fog[1], this.fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // Sky pass
    gl.depthMask(false);
    gl.useProgram(this.sky.p);
    const fwd = norm3(sub3(cam.at, cam.pos));
    const right = norm3(cross3(fwd, [0, 1, 0]));
    const up = cross3(right, fwd);
    const tanY = Math.tan(cam.fov / 2);
    gl.uniform3fv(this.sky.uni.uFwd, fwd);
    gl.uniform3fv(this.sky.uni.uRight, right);
    gl.uniform3fv(this.sky.uni.uUp, up);
    gl.uniform2f(this.sky.uni.uTan, tanY * this.aspect, tanY);
    gl.uniform3fv(this.sky.uni.uSunDir, this.sunDir);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    const loc = gl.getAttribLocation(this.sky.p, 'aXY');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(loc);
    gl.depthMask(true);
    gl.useProgram(this.prog.p);
    gl.uniform3fv(this.prog.uni.uCam, cam.pos);
    gl.uniform3fv(this.prog.uni.uSun, this.sunDir);
    gl.uniform3fv(this.prog.uni.uFog, this.fog);
    gl.uniform1f(this.prog.uni.uFogNear, 130);
    gl.uniform1f(this.prog.uni.uFogFar, 620);
  }
  draw(buf, model = M.ident(), tint = [1, 1, 1]) {
    const gl = this.gl, u = this.prog.uni;
    gl.uniformMatrix4fv(u.uModel, false, model);
    gl.uniformMatrix4fv(u.uMVP, false, M.mul(this.vp, model));
    gl.uniform3fv(u.uTint, tint);
    const bind = (name, buffer, size) => {
      const loc = gl.getAttribLocation(this.prog.p, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return loc;
    };
    const locs = [bind('aPos', buf.pos, 3), bind('aNor', buf.nor, 3), bind('aCol', buf.col, 4)];
    gl.drawArrays(gl.TRIANGLES, 0, buf.count);
    for (const l of locs) gl.disableVertexAttribArray(l);
  }
  particles(list) {
    if (!list.length) return;
    const gl = this.gl;
    const pos = [], col = [], size = [];
    for (const p of list) { pos.push(p.x, p.y, p.z); col.push(p.r, p.g, p.b, p.a); size.push(p.size); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.useProgram(this.pts.p);
    gl.uniformMatrix4fv(this.pts.uni.uVP, false, this.vp);
    const put = (name, arr, n) => {
      const loc = gl.getAttribLocation(this.pts.p, name);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
      return loc;
    };
    const locs = [put('aPos', pos, 3), put('aCol', col, 4), put('aSize', size, 1)];
    gl.drawArrays(gl.POINTS, 0, list.length);
    for (const l of locs) gl.disableVertexAttribArray(l);
    gl.depthMask(true); gl.disable(gl.BLEND);
    gl.useProgram(this.prog.p);
  }
  // World point -> CSS pixels, or null when behind the camera.
  project(p) {
    const c = M.apply(this.vp, p);
    if (c[3] <= 0 || c[2] > 1) return null;
    return {
      x: (c[0] * 0.5 + 0.5) * this.canvas.clientWidth,
      y: (0.5 - c[1] * 0.5) * this.canvas.clientHeight,
      depth: c[3],
    };
  }
}
