/* Pratha as a particle figure: ~26k dots sampled from her photo (shape, depth and shading),
   shimmering, slowly turning, and assembling from a scattered cloud on load. */
window.buildCloud = function (buf) {
  const d = new Float32Array(buf), n = d.length / 4;
  const pos = new Float32Array(n * 3), start = new Float32Array(n * 3), b = new Float32Array(n), r = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = d[i * 4]; pos[i * 3 + 1] = d[i * 4 + 1]; pos[i * 3 + 2] = d[i * 4 + 2]; b[i] = d[i * 4 + 3]; r[i] = Math.random();
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, rad = 2.5 + Math.random() * 3.5, s = Math.sqrt(1 - u * u);
    start[i * 3] = s * Math.cos(th) * rad; start[i * 3 + 1] = u * rad; start[i * 3 + 2] = s * Math.sin(th) * rad;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
  g.setAttribute('aB', new THREE.BufferAttribute(b, 1));
  g.setAttribute('aR', new THREE.BufferAttribute(r, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uP: { value: 0 }, uPx: { value: Math.min(devicePixelRatio, 2) }, uH: { value: 0 }, uM: { value: new THREE.Vector2(9, 9) }, uAsp: { value: 1 } },
    vertexShader: `
      attribute vec3 aStart; attribute float aB; attribute float aR;
      uniform float uT, uP, uPx, uH, uAsp; uniform vec2 uM; varying float vA;
      void main(){
        float p = smoothstep(0., 1., clamp(uP * 1.25 - aR * .25, 0., 1.));
        vec3 q = mix(aStart, position, p);
        // shimmer: each dot drifts on its own tiny loop
        q += vec3(sin(uT*1.3 + aR*40.), cos(uT*1.1 + aR*31.), sin(uT*.9 + aR*23.)) * (.006 + .02*(1.-p));
        // a soft scan band that sweeps up the body
        float band = exp(-pow((position.y - (mod(uT*.55, 4.4) - 2.2)) * 3.2, 2.));
        vec4 mv = modelViewMatrix * vec4(q, 1.);
        gl_Position = projectionMatrix * mv;
        // hover: dots under the cursor magnify and scatter outward, then ease back
        vec2 ndc = gl_Position.xy / gl_Position.w;
        vec2 dv = (ndc - uM) * vec2(uAsp, 1.);
        float dd = length(dv);
        float hv = uH * smoothstep(.3, 0., dd);
        vec2 dir = dd > 1e-4 ? dv / dd : vec2(0.);
        float jit = .35 + aR * 1.4;
        gl_Position.xy += (dir / vec2(uAsp, 1.)) * hv * .14 * jit * gl_Position.w;
        gl_Position.xy += vec2(sin(aR*91.+uT*2.), cos(aR*57.+uT*1.7)) * hv * .025 * gl_Position.w;
        gl_Position.z -= hv * .02 * gl_Position.w;
        float tw = .65 + .35 * sin(uT * (1.5 + aR * 3.) + aR * 60.);
        gl_PointSize = min((1.0 + aB * 2.0 + band * 1.4 + hv * (.3 + 1.1 * aR)) * uPx * (7.5 / -mv.z), 6. * uPx);
        vA = (.3 + aB * 1.0) * tw * (.55 + .45 * p) + band * .4 - hv * .12;
      }`,
    fragmentShader: `
      varying float vA;
      void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); if (d > .5) discard;
        float a = smoothstep(.5, .0, d); gl_FragColor = vec4(vec3(.93, .94, .97) * a * vA, a * vA); }`
  });
  const pts = new THREE.Points(g, mat);
  const group = new THREE.Group(); group.add(pts);
  let born = -1;
  let hov = 0, lastT = 0;
  function update(t, mx = 0, my = 0, over = true) {
    const dt = Math.min(.05, t - lastT); lastT = t;
    hov += ((over ? 1 : 0) - hov) * Math.min(1, dt * 5);
    mat.uniforms.uH.value = hov; mat.uniforms.uM.value.set(mx, my); mat.uniforms.uAsp.value = innerWidth / innerHeight;
    if (born < 0) { if (!document.body.classList.contains('ready')) { mat.uniforms.uP.value = 0; } else born = t + .45; }   // gather starts once the intro has cleared
    mat.uniforms.uT.value = t;
    if (born >= 0) mat.uniforms.uP.value = Math.max(0, Math.min(1, (t - born) / 3.2));
    pts.rotation.y = Math.sin(t * .2) * .45;
    
  }
  return { group, update };
};
