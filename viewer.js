// Adapted from SUHM / AI Wardrobe 3D Contributors, 2026. See LICENSE.txt
const STATE={seq:0};
let glCtx = null, glProg = null, glMesh = null, rotY = 0.25, rotX = 0.08, zoomDist = 2.4;
function initGL() {
  if (glCtx) return;
  const canvas = document.getElementById('glCanvas');
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return;
  glCtx = gl;
  const vs = `attribute vec3 aPos,aNorm; attribute vec2 aUv; uniform mat4 uMVP,uM; varying vec3 vN; varying vec2 vUv;
    void main(){ vN=normalize((uM*vec4(aNorm,0.0)).xyz); vUv=aUv; gl_Position=uMVP*vec4(aPos,1.0); }`;
  const fs = `precision mediump float; varying vec3 vN; varying vec2 vUv; uniform sampler2D uTex; uniform float uHasTex;
    void main(){
      vec3 c = uHasTex > 0.5 ? texture2D(uTex, vUv).rgb : vec3(0.86);
      float diff = max(dot(normalize(vN), normalize(vec3(0.4,0.8,1.0))), 0.0) * 0.45 + 0.65;
      gl_FragColor = vec4(c * diff, 1.0);
    }`;
  const compile = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return sh; };
  glProg = gl.createProgram();
  gl.attachShader(glProg, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(glProg, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(glProg);
  gl.useProgram(glProg);
  gl.enable(gl.DEPTH_TEST);
  gl.getExtension('OES_element_index_uint');

  let drag = false, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', e => { STATE.autoSpin=false; drag = true; lx = e.clientX; ly = e.clientY; });
  window.addEventListener('pointerup', () => drag = false);
  window.addEventListener('pointermove', e => {
    if (!drag) return;
    rotY += (e.clientX - lx) * 0.012;
    rotX = Math.max(-0.8, Math.min(0.8, rotX + (e.clientY - ly) * 0.01));
    lx = e.clientX; ly = e.clientY;
  });

  (function loop() {
    requestAnimationFrame(loop);
    if (STATE.detailMode !== '3d' || !glMesh) return;
    const rect = canvas.getBoundingClientRect();
    const tw = Math.max(2, Math.round(rect.width * 2)), th = Math.max(2, Math.round(rect.height * 2));
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw; canvas.height = th;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (STATE.autoSpin && !drag) rotY += 0.015;

    const asp = canvas.width / Math.max(1, canvas.height);
    const f = 1 / Math.tan(Math.PI / 8);
    const P = [f/asp,0,0,0, 0,f,0,0, 0,0,-1.02,-1, 0,0,-0.2,0];
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
    const M = [cy, sy*sx, sy*cx, 0, 0, cx, -sx, 0, -sy, cy*sx, cy*cx, 0, 0, 0, -zoomDist, 1];
    const MVP = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += P[k*4+r]*M[c*4+k]; MVP[c*4+r] = s;
    }
    gl.uniformMatrix4fv(gl.getUniformLocation(glProg, 'uMVP'), false, MVP);
    gl.uniformMatrix4fv(gl.getUniformLocation(glProg, 'uM'), false, new Float32Array(M));
    gl.bindBuffer(gl.ARRAY_BUFFER, glMesh.vbo);
    const aPos = gl.getAttribLocation(glProg, 'aPos');
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    if (glMesh.nbo) {
      gl.bindBuffer(gl.ARRAY_BUFFER, glMesh.nbo);
      const aNorm = gl.getAttribLocation(glProg, 'aNorm');
      gl.enableVertexAttribArray(aNorm); gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);
    }
    if (glMesh.tbo) {
      gl.bindBuffer(gl.ARRAY_BUFFER, glMesh.tbo);
      const aUv = gl.getAttribLocation(glProg, 'aUv');
      gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    }
    gl.uniform1f(gl.getUniformLocation(glProg, 'uHasTex'), glMesh.tex ? 1.0 : 0.0);
    if (glMesh.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, glMesh.tex); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, glMesh.ibo);
    gl.drawElements(gl.TRIANGLES, glMesh.count, glMesh.idxType, 0);
  })();
}

async function loadGLBModel(url,seq) {
  initGL();
  if (!glCtx || !url) throw Error();
  const gl = glCtx;
  if (glMesh) {
    [glMesh.vbo, glMesh.nbo, glMesh.tbo, glMesh.ibo].forEach(b => b && gl.deleteBuffer(b));
    if (glMesh.tex) gl.deleteTexture(glMesh.tex);
    glMesh = null;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  const loadingEl = document.getElementById('glLoading');
  loadingEl.style.display = 'block';
  try {
    const buf = await fetch(url).then(r => r.arrayBuffer()); if(seq!==STATE.seq)return;
    const dv = new DataView(buf);
    let off = 12, json = null, bin = null;
    while (off < buf.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      const slice = buf.slice(off + 8, off + 8 + len);
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(slice));
      else if (type === 0x004E4942) bin = slice;
      off += 8 + len;
    }
    const accData = (idx) => {
      const a = json.accessors[idx], bv = json.bufferViews[a.bufferView];
      const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
      const comps = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
      const T = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
      return new T(bin, start, a.count * comps);
    };
    const prim = json.meshes[0].primitives[0];
    const pos = accData(prim.attributes.POSITION);
    let min = [1e9,1e9,1e9], max = [-1e9,-1e9,-1e9];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pos[i+k]); max[k] = Math.max(max[k], pos[i+k]); }
    const cx = (min[0]+max[0])/2, cy = (min[1]+max[1])/2, cz = (min[2]+max[2])/2;
    const sc = 1.4 / Math.max(max[0]-min[0], max[1]-min[1], max[2]-min[2], 0.01);
    const normPos = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) { normPos[i]=(pos[i]-cx)*sc; normPos[i+1]=(pos[i+1]-cy)*sc; normPos[i+2]=(pos[i+2]-cz)*sc; }

    const mkBuf = (t, data) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, data, gl.STATIC_DRAW); return b; };
    const idxArr = accData(prim.indices);
    let tex = null;
    if (json.images && json.images[0]) {
      const imgDef = json.images[0];
      const bv = json.bufferViews[imgDef.bufferView];
      const blob = new Blob([new Uint8Array(bin, bv.byteOffset || 0, bv.byteLength)], { type: imgDef.mimeType || 'image/png' });
      const imgEl = new Image();
      const texUrl = URL.createObjectURL(blob);
      imgEl.src = texUrl;
      await new Promise(res => { imgEl.onload = res; imgEl.onerror=()=>res(); });
      URL.revokeObjectURL(texUrl); if(seq!==STATE.seq)return;
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgEl);
    }
    glMesh = {
      vbo: mkBuf(gl.ARRAY_BUFFER, normPos),
      nbo: prim.attributes.NORMAL != null ? mkBuf(gl.ARRAY_BUFFER, accData(prim.attributes.NORMAL)) : null,
      tbo: prim.attributes.TEXCOORD_0 != null ? mkBuf(gl.ARRAY_BUFFER, accData(prim.attributes.TEXCOORD_0)) : null,
      ibo: mkBuf(gl.ELEMENT_ARRAY_BUFFER, idxArr),
      idxType: idxArr instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      count: idxArr.length,
      tex,
    };
  } finally {
    if(seq===STATE.seq)loadingEl.style.display = 'none';
  }
}

