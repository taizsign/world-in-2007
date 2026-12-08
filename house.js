// Le salon Frutiger Aero : murs blancs brillants, aquariums, escalier en spirale, suspensions en anneaux, sol miroir.
// Coordonnées locales : x vers l'est, z vers le sud ; la façade vitrée (z = -D2) regarde le lac.
window.House = K => {
  const { T, scene, renderer, glassMat, canvasTex, hits, rnd, X, Y, Z } = K;
  const W2 = 22, D2 = 15, R = 7, H = 8;                      // demi-largeur, demi-profondeur, rayon des coins, hauteur
  const STX = 14.5, STZ = 7, CX = 6, CZ = 10.2, PX = -9, PZ = -4.5;   // escalier, colonne-aquarium, bassin
  const DX = -4.15, DZ = D2 - .82, DT = .85, CHX = -2.3, CHZ = 12.2, TZ = 7.6;   // bureau (centre, hauteur du plateau), chaise, table basse
  const MUL = [-15, -10, -5, -2.3, 2.3, 5, 10, 15];   // montants de la façade vitrée
  const PL = [[19, -11, 1.25], [-18.5, 11, 1.35], [1.4, 12.8, 1], [-9.6, 12.8, 1.1], [11.5, -12.2, 1.1], [-15, -12, .9]];   // plantes en pot
  const n3 = v => v.toFixed(3);
  const U = { value: 0 }, envMats = [], ups = [];
  const home = new T.Group(); home.position.set(X, Y, Z); scene.add(home);
  const add = (geo, mat, x = 0, y = 0, z = 0, p = home) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };

  // reflets d'eau dansants (cellules de Voronoï animées, seuls les bords s'allument)
  const CAU = `vec2 ch(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float cauw(vec2 p, float t, float w){ vec2 g = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
 for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), r = o + .5 + .42*sin(t*.8 + 6.2831*ch(g + o)) - f; float d = dot(r, r);
  if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
 return 1. - smoothstep(0., w, sqrt(d2) - sqrt(d1)); }
float cau(vec2 p, float t){ return cauw(p, t, .16); }
`;
  // bruit doux (marbre, nuances), forme de la pièce et taches de soleil, partagés par le sol, les murs et le bassin
  const NZ = `float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
 return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }
float sdRoom(vec2 p){ vec2 q = abs(p) - vec2(${n3(W2 - R)}, ${n3(D2 - R)}); return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - ${n3(R)}; }
float sunp(vec3 p){ vec3 L = vec3(.221, .643, -.734); float d = (-${n3(D2)} - p.z)/L.z, hx = p.x + d*L.x, hy = p.y + d*L.y, e = .01 + d*.006;
 float s = smoothstep(.3 - e, .3 + e, hy)*(1. - smoothstep(${n3(H - .55)} - e, ${n3(H - .55)} + e, hy))*(1. - smoothstep(15.1 - e, 15.1 + e, abs(hx)));
 ${MUL.map(m => `s *= smoothstep(.11 - e, .11 + e, abs(hx - (${n3(m)})));`).join(' ')}
 return s; }
`;
  // la lumière ambiante rendue presque neutre sur les blancs de l'intérieur (sinon tout vire au cyan)
  const NEU = 'reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, vec3(dot(reflectedLight.indirectDiffuse, vec3(.3333))), .6);';
  const INDOOR = `{ vec3 lq = vW - vec3(${n3(X)}, ${n3(Y)}, ${n3(Z)}); float inr = step(sdRoom(lq.xz), -.05)*step(lq.y, ${n3(H - .05)});
 reflectedLight.directDiffuse *= mix(1., .35, inr); reflectedLight.indirectDiffuse *= mix(1., .88, inr); }`;
  const neutral = m => { m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW;\n' + NZ + s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + INDOOR + '\n' + NEU); }; return m; };
  const gloss = (color = 0xc2d0d8, roughness = .12) => { const m = neutral(new T.MeshStandardMaterial({ color, roughness })); envMats.push(m); return m; };
  const caustic = (mode, color = 0xd0dce2) => {
    const m = new T.MeshStandardMaterial({ color, roughness: .3, side: T.DoubleSide });   // peinture satinée : reflets doux
    m.onBeforeCompile = s => {
      s.uniforms.t = U;
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = 'uniform float t; varying vec3 vW;\n' + CAU + NZ + s.fragmentShader
        // ombre douce dans les angles (pied et haut des murs, pourtour du plafond), plinthe et joint creux au pied des murs
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 lp = vW - vec3(${n3(X)}, ${n3(Y)}, ${n3(Z)});
${mode ? 'diffuseColor.rgb *= mix(.8, 1., smoothstep(0., 2.5, -sdRoom(lp.xz)));'
  : `diffuseColor.rgb *= mix(.78, 1., smoothstep(0., 1.3, lp.y))*mix(.86, 1., smoothstep(0., .9, ${n3(H)} - lp.y))*(lp.y < .14 ? .9 : 1.)*(abs(lp.y - .15) < .012 ? .7 : 1.);
diffuseColor.rgb *= 1. - .3*step(lp.y, ${n3(DT - .08)})*(1. - smoothstep(0., .4, ${n3(DT - .08)} - lp.y))*step(${n3(D2 - .3)}, lp.z)*(1. - smoothstep(1.3, 1.7, abs(lp.x - (${n3(DX)}))));`}`)
        // à l'intérieur le soleil direct n'entre presque pas
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= .3; reflectedLight.indirectDiffuse *= .9;\n' + NEU)
        // reflets d'eau seulement près de l'eau (grand bac, bassin, colonne) et plus doux ; jour du puits de lumière au plafond
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float wm = max(max((1. - smoothstep(0., 9., lp.x + ${n3(W2)}))*(1. - smoothstep(8., 12., abs(lp.z))), 1. - smoothstep(5., 11., length(lp.xz - vec2(${n3(PX)}, ${n3(PZ)})))), 1. - smoothstep(2.5, 6., length(lp.xz - vec2(${n3(CX)}, ${n3(CZ)}))));
if (wm > .01) { vec2 cp = ${mode ? 'lp.xz' : 'vec2(lp.x + lp.z, lp.y)'}*.45; totalEmissiveRadiance += vec3(.55,.92,1.)*(cauw(cp, t, .35)*.6 + cauw(cp*1.7 + 3., t*1.3, .35)*.4)*.3*wm; }
${mode ? `totalEmissiveRadiance += vec3(.95,.98,1.)*.22*(1. - smoothstep(3., 7.5, length(lp.xz - vec2(${n3(STX)}, ${n3(STZ)}))));` : ''}`);
    };
    m.customProgramCacheKey = () => 'cau' + mode;
    envMats.push(m); return m;
  };
  const white = gloss(), wallM = caustic(0), ceilM = caustic(1);
  const pane = new T.MeshStandardMaterial({ color: 0xd9fbff, transparent: true, opacity: .12, roughness: .03, metalness: .2, side: T.DoubleSide, depthWrite: false });
  envMats.push(pane);

  // --- coque : sol, plafond, coins arrondis, murs droits, toit végétal
  // rectangle arrondi de demi-côtés w, d centré en (x, y), ajouté à un tracé
  const rrp = (s, x, y, w, d, r) => { s.moveTo(x - w + r, y - d); s.lineTo(x + w - r, y - d); s.absarc(x + w - r, y - d + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2); s.lineTo(x - w + r, y + d); s.absarc(x - w + r, y + d - r, r, Math.PI / 2, Math.PI); s.lineTo(x - w, y - d + r); s.absarc(x - w + r, y - d + r, r, Math.PI, Math.PI * 1.5); return s; };
  const rrect = (w, d, r) => rrp(new T.Shape(), 0, 0, w, d, r);
  const holed = (s, y) => { s.holes.push(new T.Path().absarc(STX, y, 3, 0, Math.PI * 2, true)); return s; };
  const cg = new T.ShapeGeometry(holed(rrect(W2, D2, R), STZ), 24); cg.rotateX(Math.PI / 2);
  add(cg, ceilM, 0, H, 0);
  [[W2 - R, D2 - R, 0], [-(W2 - R), D2 - R, 1.5], [W2 - R, -(D2 - R), .5], [-(W2 - R), -(D2 - R), 1]].forEach(([x, z, a]) =>
    add(new T.CylinderGeometry(R, R, H, 24, 1, true, a * Math.PI, Math.PI / 2), wallM, x, H / 2, z));
  add(new T.PlaneGeometry(2 * (W2 - R), H), wallM, 0, H / 2, D2);
  add(new T.PlaneGeometry(2 * (D2 - R), H), wallM, W2, H / 2, 0).rotation.y = Math.PI / 2;
  const rg = new T.ExtrudeGeometry(holed(rrect(W2 + .4, D2 + .4, R + .4), -STZ), { depth: .7, bevelEnabled: true, bevelThickness: .25, bevelSize: .25, bevelSegments: 3, curveSegments: 24 });
  rg.rotateX(-Math.PI / 2); add(rg, white, 0, H, 0);
  const grass = new T.ShapeGeometry(holed(rrect(W2 - .8, D2 - .8, R - .8), -STZ), 24); grass.rotateX(-Math.PI / 2);
  add(grass, new T.MeshStandardMaterial({ color: 0x5fd13f, roughness: .8 }), 0, H + .98, 0);
  add(new T.CylinderGeometry(3, 3, 1.05, 40, 1, true), new T.MeshStandardMaterial({ color: 0xffffff, side: T.BackSide }), STX, H + .5, STZ);
  add(new T.SphereGeometry(3.2, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), glassMat(0xd8fbff, .05), STX, H + 1, STZ);

  // --- façade vitrée côté lac, porte ouverte au milieu, terrasse en demi-lune
  MUL.forEach(x => add(new T.BoxGeometry(.22, H, .3), white, x, H / 2, -D2));
  add(new T.BoxGeometry(30.2, .5, .36), white, 0, H - .25, -D2);
  [-8.65, 8.65].forEach(x => add(new T.PlaneGeometry(12.7, H), pane, x, H / 2, -D2));
  add(new T.CylinderGeometry(10, 10, .3, 48, 1, false, Math.PI / 2, Math.PI), white, 0, -.15, -D2);

  // --- sol en grandes dalles de marbre poli : la scène vue d'en dessous est projetée sur le sol, un peu floue et
  // légèrement différente d'une dalle à l'autre ; joints, veines, taches de soleil de la baie vitrée, ombres de contact
  const rt = new T.WebGLRenderTarget(16, 16), texM = new T.Matrix4(), vcam = new T.PerspectiveCamera();
  const blob = (x, z, r, k, w) => `ao *= 1. - ${n3(k)}*(1. - smoothstep(0., ${n3(w)}, length(p - vec2(${n3(x)}, ${n3(z)})) - ${n3(r)}));`;
  const AO = [blob(PX, PZ, 5.8, .35, .9), blob(CX, CZ, 2.3, .4, 1), blob(STX, STZ, .45, .3, .6), blob(-4, TZ, 1.1, .35, .8), blob(CHX, CHZ, .4, .35, .6), ...PL.map(([x, z, s]) => blob(x, z, .62 * s, .35, .7))].join('\n ');
  const floorM = new T.ShaderMaterial({ extensions: { derivatives: true }, uniforms: { tex: { value: rt.texture }, texM: { value: texM }, t: U, k: { value: 0 }, px: { value: new T.Vector2(1 / 16, 1 / 16) } },
    vertexShader: 'uniform mat4 texM; varying vec4 vR; varying vec3 vW; varying vec3 vL; void main(){ vL = position; vR = texM*vec4(position,1.); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D tex; uniform float t; uniform float k; uniform vec2 px; varying vec4 vR; varying vec3 vW; varying vec3 vL; ${CAU}${NZ}
void main(){ vec2 p = vL.xz; vec3 v = normalize(cameraPosition - vW);
 vec2 s = p/1.2, id = floor(s), f = fract(s);
 float gd = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y))*1.2, aa = fwidth(gd), gm = (1. - smoothstep(.003, .003 + aa*1.5, gd))*min(1., .004/max(aa, .0001));
 float hs = h21(id); vec2 q = p + hs*37.; float mv = fbm(q*.55);
 float vein = (1. - smoothstep(0., .02 + .09*vn(q*.8 + 4.), abs(sin((q.x*.35 + q.y*.6 + mv*4.2)*2.4))))*smoothstep(.38, .72, fbm(q*.27 + 9.));
 vec3 base = vec3(.86,.89,.9)*(.93 + .1*fbm(q*1.3))*(.97 + .03*hs);
 base = mix(base, vec3(.64,.7,.74), vein*.3);
 base = mix(base, vec3(.62,.68,.7), gm*.8);
 float ao = mix(.7, 1., smoothstep(0., 1.4, -sdRoom(p)));
 ao = mix(ao, 1., step(p.y, -13.)*step(abs(p.x), 15.5)*.6);
 ${AO}
 { vec2 b = abs(p - vec2(${n3(DX)}, ${n3(DZ)})) - vec2(1.45, .75); ao *= 1. - .35*(1. - smoothstep(0., .7, length(max(b, 0.)) + min(max(b.x, b.y), 0.))); }
 ao *= 1. - .16*(1. - smoothstep(0., .8, abs(length(p - vec2(${n3(STX)}, ${n3(STZ)})) - 1.75) - 1.35));
 base = (base + vec3(1.,.95,.82)*.3*sunp(vec3(p.x, 0., p.y)))*ao;
 vec4 rp = vR + vec4((vec2(h21(id + 7.), h21(id + 13.)) - .5)*.006*vR.w, 0., 0.), o = vec4(px*1.2*vR.w, 0., 0.);
 vec3 r = texture2DProj(tex, rp).rgb*.36 + (texture2DProj(tex, rp + o*vec4(1.5, .5, 0., 0.)).rgb + texture2DProj(tex, rp + o*vec4(-.5, 1.5, 0., 0.)).rgb
  + texture2DProj(tex, rp + o*vec4(-1.5, -.5, 0., 0.)).rgb + texture2DProj(tex, rp + o*vec4(.5, -1.5, 0., 0.)).rgb)*.16;
 float fr = (.16 + .6*pow(1. - max(v.y, 0.), 3.))*(1. - gm*.8)*k;
 vec3 c = mix(base, r*mix(1., ao, .5), fr);
 float m = (1. - smoothstep(0., 6., p.x + ${n3(W2)}))*(1. - smoothstep(8., 9.5, abs(p.y))) + 1. - smoothstep(2.3, 5., length(p - vec2(${n3(CX)}, ${n3(CZ)})));
 if (m > .01) c += vec3(.5,.9,1.)*cauw(p*.6, t, .3)*.12*min(m, 1.);
 gl_FragColor = vec4(c, 1.); }` });
  const fg = new T.ShapeGeometry(rrect(W2, D2, R), 24); fg.rotateX(-Math.PI / 2);
  const floor = add(fg, floorM, 0, .01, 0);
  const clip = [new T.Plane(new T.Vector3(0, 1, 0), 0)], cp = new T.Vector3(), lk = new T.Vector3(), rot = new T.Matrix4(), v2 = new T.Vector2();
  function reflect(cam, hide) {
    cam.updateMatrixWorld();
    cp.setFromMatrixPosition(cam.matrixWorld);
    const fy = Y + .01, near = Math.abs(cp.x - X) < W2 + 14 && Math.abs(cp.z - Z) < D2 + 14 && cp.y > fy && cp.y < Y + H + 4;
    floorM.uniforms.k.value = near ? 1 : 0;
    if (!near) return;
    renderer.getDrawingBufferSize(v2);
    const w = Math.max(2, v2.x >> 1), h = Math.max(2, v2.y >> 1);
    if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); floorM.uniforms.px.value.set(1 / w, 1 / h); }
    rot.extractRotation(cam.matrixWorld);
    lk.set(0, 0, -1).applyMatrix4(rot).add(cp); lk.y = 2 * fy - lk.y;
    vcam.position.set(cp.x, 2 * fy - cp.y, cp.z);
    vcam.up.set(0, 1, 0).applyMatrix4(rot); vcam.up.y *= -1;
    vcam.lookAt(lk); vcam.near = cam.near; vcam.far = cam.far; vcam.projectionMatrix.copy(cam.projectionMatrix);
    vcam.updateMatrixWorld(); vcam.matrixWorldInverse.copy(vcam.matrixWorld).invert();
    texM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse).multiply(floor.matrixWorld);
    clip[0].constant = -fy;
    const gm = glassA.material; glassA.material = pane;   // la vue depuis l'eau n'a pas de sens dans le reflet
    floor.visible = false; hide.forEach(m => { m.visible = false; });
    renderer.clippingPlanes = clip; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, vcam);
    renderer.setRenderTarget(null); renderer.clippingPlanes = [];
    floor.visible = true; hide.forEach(m => { m.visible = true; }); glassA.material = gm;
  }

  const up = new T.Vector3(0, 1, 0), o = new T.Object3D(), cc = new T.Color();
  const stick = (a, b, r, m, p = home) => { const d = b.clone().sub(a), s = add(new T.CylinderGeometry(r, r, d.length(), 6), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, p); s.quaternion.setFromUnitVectors(up, d.normalize()); return s; };
  // fusionne des géométries aux mêmes attributs : un seul appel de dessin
  const mergeG = (gs, names) => {
    const out = new T.BufferGeometry(), idx = []; let n = 0;
    for (const a of names) out.setAttribute(a, new T.Float32BufferAttribute(gs.flatMap(g => [...g.attributes[a].array]), gs[0].attributes[a].itemSize));
    for (const g of gs) { const c = g.attributes.position.count; if (g.index) for (const i of g.index.array) idx.push(i + n); else for (let i = 0; i < c; i++) idx.push(i + n); n += c; }
    out.setIndex(idx); return out;
  };

  // --- aquariums : un grand bac dans le mur ouest, une colonne d'eau près de l'escalier
  const tankM = (hs, cyl) => new T.ShaderMaterial({ side: T.BackSide, uniforms: { t: U, hs: { value: hs }, cyl: { value: cyl } },
    vertexShader: 'varying vec3 L; void main(){ L = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t; uniform vec3 hs; uniform float cyl; varying vec3 L; ${CAU}${NZ}
void main(){ float y = clamp((L.y + hs.y)/(2.*hs.y), 0., 1.);
 vec3 c = mix(vec3(.02,.38,.48), vec3(.08,.74,.8), smoothstep(0.,.55,y)); c = mix(c, vec3(.7,.97,1.), smoothstep(.72,1.,y));
 bool sand = cyl < .5 && L.y < -hs.y + .01;
 if (cyl < .5 && L.y > hs.y - .01) {   // la surface vue d'en dessous : un miroir clair, plissé de vagues qui se croisent et parcouru de reflets
  vec2 q = L.xz*.5, w = q + .3*vec2(sin(q.y*1.7 + t*.8), cos(q.x*1.5 - t*.7));
  float f = fbm(w*1.6 + vec2(t*.12, -t*.09)), r = cauw(w*1.4, t*1.1, .25)*.6 + cauw(w*2.6 + 7., t*1.5, .25)*.4;
  gl_FragColor = vec4(mix(vec3(.2,.66,.76), vec3(.78,.97,1.), .25 + .45*f + .35*r)*(.85 + .15*smoothstep(0., 1.5, min(hs.x - abs(L.x), hs.z - abs(L.z)))), 1.); return; }
 vec2 p = cyl > .5 ? vec2(atan(L.z, L.x)*2., L.y) : (sand ? L.xz : vec2(L.x + L.z, L.y));
 if (sand) c = vec3(.92,.86,.66)*(.86 + .07*sin(p.x*5. + p.y*1.5 + fbm(p*1.3)*5.) + .12*vn(p*26.));
 else c *= .72 + .3*fbm(p*.9 + 3.) + .16*vn(p*6.);
 c += vec3(.55,1.,1.)*(cauw(p*1.1, t, .3)*.7 + cauw(p*1.9 + 4., t*1.25, .3)*.3)*(.16 + .28*y);
 c += vec3(.6,.95,1.)*pow(max(sin(p.x*.9 + t*.35)*sin(p.x*.37 - t*.21), 0.), 5.)*.35*y;
 gl_FragColor = vec4(c, 1.); }` });
  const TH = H - 1.2, CH = H - .6, tA = tankM(new T.Vector3(4, TH / 2, 8), 0);
  // la face côté salon (la première du cube) reste vide : depuis l'eau on voit le salon à travers la vitre
  add(new T.BoxGeometry(8, TH, 16), [new T.MeshBasicMaterial({ visible: false }), tA, tA, tA, tA, tA], -26, .5 + TH / 2, 0);
  const glassA = add(new T.PlaneGeometry(16, TH), pane, -W2, .5 + TH / 2, 0); glassA.rotation.y = Math.PI / 2;
  add(new T.BoxGeometry(.6, .5, 16.4), white, -W2, .25, 0); add(new T.BoxGeometry(.6, .7, 16.4), white, -W2, H - .35, 0);
  const bars = [-8, -2.67, 2.67, 8].map(z => add(new T.BoxGeometry(.32, H, .26), white, -W2, H / 2, z));
  // vu de l'intérieur du bac, la vitre montre le salon à travers l'eau : le salon est rendu à part (sans le bac, ses montants
  // ni le brouillard d'eau), puis réfracté par une vitre qu'agitent les remous, teinté selon l'épaisseur d'eau traversée
  // (le rouge s'éteint d'abord) et parcouru de reflets ; de biais, la vitre renvoie l'intérieur du bac comme un miroir
  const wrt = new T.WebGLRenderTarget(16, 16), wclip = [new T.Plane(new T.Vector3(1, 0, 0), W2 - X)];
  const waterM = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { tex: { value: wrt.texture }, t: U, vp: { value: new T.Matrix4() } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D tex; uniform float t; uniform mat4 vp; varying vec3 vW; ${CAU}${NZ}
void main(){ vec3 lp = vW - vec3(${n3(X)}, ${n3(Y)}, ${n3(Z)}), d = normalize(vW - cameraPosition);
 float L = length(vW - cameraPosition), h = clamp((lp.y - .5)/${n3(TH)}, 0., 1.); vec2 q = lp.zy;
 vec2 g = vec2(vn(q*1.4 + vec2(t*.5, t*.3)), vn(q*1.2 + vec2(-t*.4, t*.45) + 7.)) - .5 + .3*vec2(sin(q.y*3.1 + t*1.6), cos(q.x*2.7 - t*1.2));
 vec3 n = normalize(vec3(-1., g.y*.06, g.x*.06));
 float ci = -dot(n, d), k = 1. - 1.3225*(1. - ci*ci), s = smoothstep(0., .35, k);
 vec3 r = normalize(mix(d, 1.15*d + (1.15*ci - sqrt(max(k, 0.)))*n, s));
 vec4 c4 = vp*vec4(vW + r*14., 1.);
 vec3 c = texture2D(tex, clamp(c4.xy/c4.w*.5 + .5, .002, .998)).rgb;
 c = c*exp(-L*vec3(.13, .045, .035)) + vec3(.03, .42, .52)*(1. - exp(-L*.09));
 c += vec3(.55, .95, 1.)*(cauw(q*.75, t, .3)*.7 + cauw(q*1.3 + 5., t*1.2, .3)*.3)*(.04 + .1*h);
 vec3 m = mix(vec3(.02, .36, .46), vec3(.25, .82, .9), h)*(.8 + .35*fbm(q*.8 + t*.05)) + vec3(.5, .95, 1.)*cauw(q*.5 + 2., t*.9, .3)*(.08 + .2*h);
 c = mix(c, m, max(.03 + .97*pow(1. - ci, 5.), 1. - s)*.7);
 gl_FragColor = vec4(c, 1.); }` });
  function through(cam, hide = []) {
    const on = inTank(cp.setFromMatrixPosition(cam.matrixWorld));
    glassA.material = on ? waterM : pane;
    if (!on) return;
    renderer.getDrawingBufferSize(v2);
    const w = Math.max(2, v2.x >> 1), h = Math.max(2, v2.y >> 1), f = scene.fog, fn = f.near, ff = f.far;
    if (wrt.width !== w || wrt.height !== h) wrt.setSize(w, h);
    f.near = 1e5; f.far = 2e5; glassA.visible = false; hide.forEach(m => { m.visible = false; }); bars.forEach(b => { b.visible = false; });
    renderer.clippingPlanes = wclip; renderer.setRenderTarget(wrt); renderer.clear(); renderer.render(scene, cam);
    renderer.setRenderTarget(null); renderer.clippingPlanes = [];
    f.near = fn; f.far = ff; glassA.visible = true; hide.forEach(m => { m.visible = true; }); bars.forEach(b => { b.visible = true; });
    waterM.uniforms.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  const shell = gloss();   // coque du bac vue du dehors (faces tournées vers l'extérieur seulement)
  add(new T.PlaneGeometry(16.8, H + .4), shell, -30.3, H / 2, 0).rotation.y = -Math.PI / 2;
  [-8.4, 8.4].forEach(z => { add(new T.PlaneGeometry(8.4, H + .4), shell, -26.1, H / 2, z).rotation.y = z < 0 ? Math.PI : 0; });
  add(new T.PlaneGeometry(8.4, 16.8), shell, -26.1, H + .2, 0).rotation.x = -Math.PI / 2;
  add(new T.CylinderGeometry(1.85, 1.85, CH, 40, 1, true), tankM(new T.Vector3(1.85, CH / 2, 1.85), 1), CX, CH / 2 + .3, CZ);
  add(new T.CircleGeometry(1.85, 32).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0xeadfae }), CX, .32, CZ);
  const glassC = add(new T.CylinderGeometry(1.95, 1.95, CH, 48, 1, true), glassMat(0xcff6ff, .03), CX, CH / 2 + .3, CZ);
  [.15, H - .15].forEach(y => add(new T.CylinderGeometry(2.3, 2.3, .3, 48), white, CX, y, CZ));
  // plantes d'eau : de longs rubans (vallisnérie) qui se vrillent et ondulent, et des touffes d'échinodorus aux feuilles en lance
  // arquées sur le sable ; nervure centrale claire, bords plus sombres, fines nervures, une nuance par pied
  const kelpM = new T.ShaderMaterial({ side: T.DoubleSide, clipping: true, uniforms: { t: U, kind: { value: 0 } },   // découpées avec le bac quand on rend le salon vu de l'eau
    vertexShader: `#include <clipping_planes_pars_vertex>
uniform float t; uniform float kind; varying vec2 vU; varying float vH;
void main(){ float k = uv.y, ph = instanceMatrix[3][0]*.7 + instanceMatrix[3][2]*1.3; vec3 p = position;
 if (kind < .5) { float a = k*1.6 + ph; p = vec3(p.x*cos(a), p.y, p.x*sin(a)); } else p.z += k*k*.35 - abs(p.x)*.15;
 vec4 w = instanceMatrix*vec4(p, 1.); float sw = kind < .5 ? 1. : .25;
 w.x += sin(t*1.3 + ph + k*3.)*.35*k*k*sw; w.z += cos(t*1.05 + ph + k*2.)*.28*k*k*sw;
 vU = uv; vH = fract(sin(ph*12.9898)*43758.5453);
 vec4 mvPosition = viewMatrix*modelMatrix*w; gl_Position = projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
uniform float kind; varying vec2 vU; varying float vH;
void main(){
#include <clipping_planes_fragment>
 float e = abs(vU.x - .5)*2., b = clamp((vU.y - .22)/.78, 0., 1.);
 float w = kind < .5 ? (1. - vU.y*.55)*(.72 + .28*sin(vU.y*21.)) : max(.1*(1. - b*3.), pow(sin(b*3.1416), .7));
 if (e > w) discard;
 vec3 c = mix(vec3(.03,.34,.13), vec3(.5,.9,.3), vU.y)*(.85 + .3*vH) + vec3(.05,-.02,.04)*(vH - .5);
 c *= .78 + .22*smoothstep(1., .3, e/w);
 c += vec3(.25,.35,.12)*(1. - smoothstep(.03, .09, e));
 c *= .95 + .05*sin(e/w*(kind < .5 ? 14. : 22.));
 gl_FragColor = vec4(c, 1.); }` });
  const kl = [...Array(34)].map(() => [rnd(-29.6, -23.5), .5, rnd(-7.6, 7.6), rnd(3.2, 6.4)]);
  for (let i = 0; i < 7; i++) { const a = rnd(0, 6.28), r = rnd(0, 1.3); kl.push([CX + Math.cos(a) * r, .3, CZ + Math.sin(a) * r, rnd(3.5, 6.8)]); }
  const kelp = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 1, 12).translate(0, .5, 0), kelpM, kl.length);
  kl.forEach(([x, y, z, h], i) => { o.position.set(x, y, z); o.rotation.set(0, rnd(0, 3.14), 0); o.scale.set(rnd(.45, .8), h, 1); o.updateMatrix(); kelp.setMatrixAt(i, o.matrix); });
  const swordM = kelpM.clone(); swordM.uniforms.t = U; swordM.uniforms.kind.value = 1;
  const tufts = [...[...Array(9)].map(() => [rnd(-29, -24), .5, rnd(-7, 7), 7]), [CX + .7, .3, CZ - .5, 5], [CX - .8, .3, CZ + .4, 5]];
  const sword = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 1, 8).translate(0, .5, 0), swordM, tufts.reduce((n, c) => n + c[3], 0));
  let si = 0; tufts.forEach(([x, y, z, n]) => { for (let j = 0; j < n; j++) {
    o.position.set(x + rnd(-.15, .15), y, z + rnd(-.15, .15)); o.rotation.set(rnd(.15, .55), j * 6.283 / n + rnd(-.3, .3), 0, 'YXZ'); o.scale.set(rnd(.35, .55), rnd(1.1, 2.1), 1); o.updateMatrix(); sword.setMatrixAt(si++, o.matrix); } });
  kelp.frustumCulled = sword.frustumCulled = false; home.add(kelp, sword);
  [0x8a7bd8, 0xff9a5a, 0xf6d36b, 0x6fd3c0, 0xff7eb6, 0x8a7bd8, 0xff9a5a, 0xf6d36b, 0x6fd3c0, 0xff7eb6, 0xf6d36b, 0x6fd3c0].forEach(c => {
    add(new T.IcosahedronGeometry(rnd(.35, .9), 1), new T.MeshStandardMaterial({ color: c, roughness: .5, flatShading: true }), rnd(-29.4, -23), .5, rnd(-7.5, 7.5)).scale.y = rnd(.5, 1);
  });
  // poissons : un corps fuselé (affiné vers la queue, le dos bombé) et des nageoires translucides à rayons, qui ondulent ensemble
  // depuis le milieu du corps ; robes de récif (bandes de poisson-clown, raie néon, points), dos plus foncé, ventre nacré,
  // écailles, opercule et reflet irisé. Le battement est calculé dans le shader, d'après une phase par poisson
  const NF = 34, NA = 27;
  const SWAY = 'float sway(float x, float ph){ float d = max(.1 - x, 0.); return sin(ph - x*4.)*.1*d*d; }\n';
  const phA = new T.InstancedBufferAttribute(new Float32Array(NF), 1), patA = new T.InstancedBufferAttribute(new Float32Array(NF), 1);
  phA.setUsage(T.DynamicDrawUsage);
  const bodyG = new T.SphereGeometry(1, 32, 18), bpos = bodyG.attributes.position;
  for (let i = 0; i < bpos.count; i++) {
    const x = bpos.getX(i), y = bpos.getY(i), z = bpos.getZ(i), k = x < 0 ? 1 - .32 * x * x : 1 - .12 * x * x;
    bpos.setXYZ(i, x * .65, (y * .37 + .04 * Math.max(y, 0) * (1 - x * x)) * k, z * .2 * k * (x < 0 ? 1 - .25 * x * x : 1));
  }
  bodyG.computeVertexNormals(); bodyG.setAttribute('aPh', phA); bodyG.setAttribute('aPat', patA);
  // nageoires : caudale fourchue, dorsale, anale (dans le plan du corps), deux pectorales ; fa = (distance à la racine, angle, pièce)
  const fins = [], fin = (pts, root, part, tf) => {
    const sh = new T.Shape(); sh.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i += 2) sh.quadraticCurveTo(...pts[i], ...pts[i + 1]);
    const g = new T.ShapeGeometry(sh, 6), q = g.attributes.position, fa = [];
    let m = 0; for (let i = 0; i < q.count; i++) m = Math.max(m, Math.hypot(q.getX(i) - root[0], q.getY(i) - root[1]));
    for (let i = 0; i < q.count; i++) { const dx = q.getX(i) - root[0], dy = q.getY(i) - root[1]; fa.push(Math.hypot(dx, dy) / m, Math.atan2(dy, dx), part); }
    g.setAttribute('fa', new T.Float32BufferAttribute(fa, 3)); if (tf) g.applyMatrix4(tf); fins.push(g);
  };
  fin([[-.56, .08], [-.78, .2], [-1.04, .44], [-.93, .14], [-.88, 0], [-.93, -.14], [-1.04, -.44], [-.78, -.2], [-.56, -.08]], [-.56, 0], 0);
  fin([[.24, .34], [.02, .66], [-.36, .56], [-.3, .4], [-.44, .22], [-.1, .34], [.24, .3]], [0, .3], 0);
  fin([[-.14, -.26], [-.26, -.46], [-.5, -.4], [-.47, -.28], [-.5, -.16], [-.3, -.22], [-.14, -.22]], [-.3, -.24], 0);
  [1, -1].forEach(sd => fin([[0, 0], [-.1, .09], [-.27, .05], [-.16, -.05], [0, 0]], [0, 0], sd > 0 ? 1 : 2,
    new T.Matrix4().makeTranslation(.2, -.12, sd * .15).multiply(new T.Matrix4().makeRotationY(sd * .35)).multiply(new T.Matrix4().makeRotationX(sd * 1.1))));
  const finG = mergeG(fins, ['position', 'normal', 'fa']); finG.setAttribute('aPh', phA);
  const fishM = new T.MeshStandardMaterial({ roughness: .28, emissive: 0x0d2a38 });
  fishM.onBeforeCompile = s => {
    s.vertexShader = 'attribute float aPh; attribute float aPat; varying vec3 vL; varying float vPat;\n' + SWAY + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vPat = aPat; transformed.z += sway(position.x, aPh);');
    s.fragmentShader = 'varying vec3 vL; varying float vPat;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
vec3 bc = diffuseColor.rgb;
if (vPat < .5) { float b = min(min(abs(vL.x - .34), abs(vL.x + .06 + .03*vL.y)), abs(vL.x + .44)) + .012*sin(vL.y*30.);
 bc = mix(bc, vec3(.04,.06,.1), smoothstep(.085, .07, b)); bc = mix(bc, vec3(1.), smoothstep(.065, .05, b)); }
else if (vPat < 1.5) { float l = vL.y - .03 + .06*vL.x; bc = mix(bc, vec3(.4,1.,1.), smoothstep(.045, .025, abs(l))*smoothstep(.62, .45, vL.x)); bc = mix(bc, bc*.6, smoothstep(.02, .06, l)*.5); }
else if (vPat < 2.5) { vec2 q = vL.xy*vec2(6., 7.); q.y += .5*floor(q.x); bc = mix(bc, bc*vec3(.6,.65,.8), smoothstep(.3, .16, length(fract(q) - .5))*smoothstep(-.05, .15, vL.y)*.8); }
bc *= mix(1., .7, smoothstep(.05, .36, vL.y));
bc = mix(bc, vec3(1.,.97,.9), smoothstep(.05, -.28, vL.y)*.5);
vec2 sq = vL.xy*26.; sq.y += .5*floor(sq.x); bc *= .97 + .04*smoothstep(.35, .5, length(fract(sq) - vec2(.5, 0.)));
bc *= 1. - .3*smoothstep(.02, 0., abs(length((vL.xy - vec2(.62, -.02))*vec2(1., .85)) - .3))*step(vL.x, .5)*step(abs(vL.y), .26);
diffuseColor.rgb = bc;`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.3,.8,1.)*pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.)*.22;');
  };
  const finM = new T.MeshStandardMaterial({ roughness: .35, transparent: true, side: T.DoubleSide, depthWrite: false });
  finM.onBeforeCompile = s => {
    s.vertexShader = 'attribute float aPh; attribute vec3 fa; varying vec3 vFa;\n' + SWAY + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vFa = fa;
if (fa.z < .5) transformed.z += sway(position.x, aPh);
else { float sd = fa.z < 1.5 ? 1. : -1.; transformed.z += sd*sin(aPh*.8)*.08*fa.x; transformed.y += sin(aPh*.8 + 1.2)*.03*fa.x; }`);
    s.fragmentShader = 'varying vec3 vFa;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), .2 + .25*vFa.x);
diffuseColor.a = (.85 - .5*vFa.x)*(.7 + .3*smoothstep(.3, .9, abs(sin(vFa.y*22.))));`);
  };
  const fishB = new T.InstancedMesh(bodyG, fishM, NF), fishF = new T.InstancedMesh(finG, finM, NF);
  const fcol = [0xff8a1a, 0xffcf2a, 0x1fa0ff, 0xff5fa8, 0x47e06b, 0xffffff], fpat = [0, 3, 1, 2, 1, 2];
  const A = [new T.Vector3(-29.4, 1, -7.5), new T.Vector3(-22.8, H - 1.2, 7.5)], C = [new T.Vector3(CX - 1.1, 1, CZ - 1.1), new T.Vector3(CX + 1.1, H - 1.2, CZ + 1.1)];
  const pick = (v, b) => v.set(rnd(b[0].x, b[1].x), rnd(b[0].y, b[1].y), rnd(b[0].z, b[1].z));
  const fish = [...Array(NF)].map((_, i) => { const b = i < NA ? A : C; cc.setHex(fcol[i % 6]); fishB.setColorAt(i, cc); fishF.setColorAt(i, cc); patA.array[i] = fpat[i % 6]; return { b, p: pick(new T.Vector3(), b), v: new T.Vector3(), g: pick(new T.Vector3(), b), s: rnd(.5, 1.1) * (i < NA ? 1 : .7), ph: rnd(0, 6) }; });
  // des yeux (iris doré + pupille brillante) : de près, un poisson sans regard n'est qu'un ovale
  const eyeG = new T.SphereGeometry(1, 12, 8), eyeW = new T.InstancedMesh(eyeG, new T.MeshStandardMaterial({ color: 0xfff0c8, roughness: .25 }), NF * 2), eyeP = new T.InstancedMesh(eyeG, new T.MeshStandardMaterial({ color: 0x0b1f3a, roughness: .05 }), NF * 2);
  const em = new T.Matrix4(), es = new T.Vector3();
  // les instances bougent loin de l'origine du groupe : pas d'élimination par la sphère englobante d'origine
  [fishB, fishF, eyeW, eyeP].forEach(m => { m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; }); home.add(fishB, fishF, eyeW, eyeP);
  let boost = 0; const tv = new T.Vector3(), tm = new T.Matrix4();
  ups.push(dt => {
    boost = Math.max(0, boost - dt);
    fish.forEach((f, i) => {
      if (f.p.distanceTo(f.g) < .6) pick(f.g, f.b);
      tv.copy(f.g).sub(f.p).normalize().multiplyScalar((1.1 + boost * 3) * (f.b === C ? .5 : 1));
      f.v.lerp(tv, 1 - Math.exp(-dt * 1.5)); f.p.addScaledVector(f.v, dt).clamp(f.b[0], f.b[1]);
      f.ph += dt * (6 + boost * 10 + f.v.length() * 3);
      const sp = f.v.length() || 1;
      o.position.copy(f.p); o.rotation.set(0, Math.atan2(-f.v.z, f.v.x), Math.asin(Math.max(-1, Math.min(1, f.v.y / sp))) * .6); o.scale.setScalar(f.s); o.updateMatrix();
      fishB.setMatrixAt(i, o.matrix); fishF.setMatrixAt(i, o.matrix); phA.array[i] = f.ph;
      for (let k = 0, z = 1; k < 2; k++, z = -1) {
        eyeW.setMatrixAt(i * 2 + k, tm.copy(o.matrix).multiply(em.makeTranslation(.38, .08, .14 * z).scale(es.setScalar(.075))));
        eyeP.setMatrixAt(i * 2 + k, tm.copy(o.matrix).multiply(em.makeTranslation(.43, .09, .185 * z).scale(es.setScalar(.045))));
      }
    });
    fishB.instanceMatrix.needsUpdate = fishF.instanceMatrix.needsUpdate = eyeW.instanceMatrix.needsUpdate = eyeP.instanceMatrix.needsUpdate = phA.needsUpdate = true;
  });
  // filets de bulles dans les bacs
  const NBP = 90, bp = new Float32Array(NBP * 3), bsrc = [[-28, -5], [-25, 3], [-27, 6.5], [-24, -2], [CX, CZ]];
  const resetB = (i, y) => { const s = bsrc[i % 5]; bp[i * 3] = s[0] + rnd(-.25, .25); bp[i * 3 + 1] = y; bp[i * 3 + 2] = s[1] + rnd(-.25, .25); };
  for (let i = 0; i < NBP; i++) resetB(i, rnd(.6, H - 1));
  const bgeo = new T.BufferGeometry(); bgeo.setAttribute('position', new T.BufferAttribute(bp, 3));
  const dot = canvasTex(32, 32, g => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,.2)'); r.addColorStop(.7, 'rgba(255,255,255,.5)'); r.addColorStop(.85, 'rgba(255,255,255,.95)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
  const bpts = new T.Points(bgeo, new T.PointsMaterial({ size: .22, map: dot, transparent: true, depthWrite: false }));
  bpts.frustumCulled = false; home.add(bpts);
  ups.push((dt, t) => {
    for (let i = 0; i < NBP; i++) { bp[i * 3 + 1] += dt * (1 + (i % 7) * .25); bp[i * 3] += Math.sin(t * 3 + i) * dt * .2; if (bp[i * 3 + 1] > H - .9) resetB(i, .6); }
    bgeo.attributes.position.needsUpdate = true;
  });
  [glassA, glassC].forEach(g => hits.push({ obj: g, fn: r => { boost = 2.5; K.burst(r.point, .8); K.sfx(.6); } }));

  // --- bassin surélevé, eau turquoise et reflets
  // l'eau laisse voir un fond en mosaïque, décalé par la profondeur apparente et par les vaguelettes, parcouru de reflets
  const poolM = new T.ShaderMaterial({ uniforms: { t: U },
    vertexShader: 'varying vec3 vW; varying vec3 vL; void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float t; varying vec3 vW; varying vec3 vL; ${CAU}${NZ}
void main(){ vec3 v = normalize(cameraPosition - vW); float fr = pow(1. - max(v.y, 0.), 4.); vec2 p = vL.xz;
 vec2 q = p - v.xz/max(v.y, .25)*.45 + vec2(sin(p.y*2.1 + t*1.3), cos(p.x*1.8 + t*1.1))*.025;
 vec2 s = q/.16, id = floor(s), f = fract(s); float gd = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)), hs = h21(id);
 vec3 c = mix(vec3(.1,.55,.72), vec3(.3,.8,.9), hs); c = mix(c, vec3(.8,.95,1.), step(.88, hs));
 c = mix(c, vec3(.7,.86,.9), 1. - smoothstep(.05, .12, gd));
 float e = smoothstep(0., .6, 4.5 - length(q));
 c = c*mix(.55, 1., e)*vec3(.7,.95,1.) + vec3(.75,1.,1.)*cauw(q*1.6, t*1.2, .22)*.4*e;
 c += vec3(1.,.95,.82)*.25*sunp(vec3(p.x + ${n3(PX)}, .38, p.y + ${n3(PZ)}));
 c = mix(c, vec3(.88,.96,1.), .06 + .85*fr) + pow(max(0., sin(p.x*3.1 + t*1.7)*sin(p.y*2.7 - t*1.3)), 24.)*.4;
 gl_FragColor = vec4(c, 1.); }` });
  add(new T.CylinderGeometry(5.7, 5.8, .16, 64), white, PX, .08, PZ);
  add(new T.CylinderGeometry(5.05, 5.1, .34, 64), white, PX, .17, PZ);
  add(new T.TorusGeometry(4.6, .14, 12, 80), white, PX, .4, PZ).rotation.x = Math.PI / 2;
  add(new T.CircleGeometry(4.5, 64).rotateX(-Math.PI / 2), poolM, PX, .38, PZ);

  // --- escalier en spirale vers le puits de lumière
  add(new T.CylinderGeometry(.45, .45, H, 24), white, STX, H / 2, STZ);
  const stepG = new T.BoxGeometry(2.7, .16, 1.15), a0 = Math.PI * .75, top = [], rib = [], idx = [];
  for (let i = 0; i < 16; i++) { const a = a0 + i * .3927; add(stepG, white, STX + Math.cos(a) * 1.75, .45 * (i + 1), STZ + Math.sin(a) * 1.75).rotation.y = -a; }
  for (let j = 0; j <= 64; j++) {
    const u = j / 64, a = a0 + u * 15 * .3927, y = .45 + u * 15 * .45, x = STX + Math.cos(a) * 3.05, z = STZ + Math.sin(a) * 3.05;
    rib.push(x, y - .1, z, x, y + .95, z); top.push(new T.Vector3(x, y + .98, z));
    if (j) { const k = j * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const ribG = new T.BufferGeometry(); ribG.setAttribute('position', new T.Float32BufferAttribute(rib, 3)); ribG.setIndex(idx); ribG.computeVertexNormals();
  const ribM = gloss(); ribM.side = T.DoubleSide; add(ribG, ribM);
  add(new T.TubeGeometry(new T.CatmullRomCurve3(top), 96, .07, 8), white);

  // --- suspensions en anneaux lumineux, accrochées au plafond
  const cableM = new T.MeshBasicMaterial({ color: 0xc0d0d8 });
  [[1, 1, [[3.2, 6.6, 0xffffff, .12, 0], [2.4, 6, 0x29b6ff, -.18, .1], [1.6, 5.4, 0xffffff, .2, -.15]]], [PX, PZ, [[2.2, 5.4, 0x29b6ff, .15, .1], [1.5, 4.8, 0xffffff, -.1, .2]]]].forEach(([x, z, rings], k) => {
    const g = new T.Group(); g.position.set(x, 0, z); home.add(g);
    rings.forEach(([r, y, c, tx, tz]) => {
      const ring = new T.Group(); ring.position.y = y; ring.rotation.set(Math.PI / 2 + tx, 0, tz); g.add(ring); ring.updateMatrix();
      ring.add(new T.Mesh(new T.TorusGeometry(r, .07, 10, 96), new T.MeshBasicMaterial({ color: c })), new T.Mesh(new T.TorusGeometry(r, .2, 8, 64), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .16, depthWrite: false, blending: T.AdditiveBlending })));
      for (let j = 0; j < 3; j++) { const p = new T.Vector3(Math.cos(j * 2.094) * r, Math.sin(j * 2.094) * r, 0).applyMatrix4(ring.matrix); stick(p, new T.Vector3(p.x, H, p.z), .012, cableM, g); }
    });
    ups.push(dt => { g.rotation.y += dt * (k ? -.05 : .04); });
  });
  const l1 = new T.PointLight(0x7fe9ff, .8, 26); l1.position.set(-17, 4, 0);
  const l2 = new T.PointLight(0xffffff, .35, 34); l2.position.set(2, 6.2, 2); home.add(l1, l2);

  // --- table basse sculptée
  // un grain fin en relief, pour le cuir de la chaise et le plastique du boîtier
  const grain = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 96 + Math.random() * 64 | 0; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.2, 0, 7); g.fill(); } });
  grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.repeat.set(5, 5);
  add(new T.CylinderGeometry(1.7, 1.7, .1, 48), white, -4, .64, TZ);
  add(new T.LatheGeometry([[0, 0], [1.1, 0], [1.05, .06], [.32, .3], [.26, .36], [.55, .6], [0, .6]].map(([x, y]) => new T.Vector2(x, y)), 48), white, -4, 0, TZ);

  // --- l'ordinateur rétro sur un bureau à hauteur des yeux : boîtier beige, écran cathodique bombé, clavier, souris-aquarium.
  // Cotes réelles en mètres, le tout agrandi comme le reste du mobilier ; l'avant regarde -z, donc la droite de celui qui
  // est assis est du côté -x. Un clic dessus assoit la caméra devant l'écran, le clavier et la souris (voir world.js).
  const rbox = (w, h, d, r, b = .006) => new T.ExtrudeGeometry(rrp(new T.Shape(), 0, 0, w / 2 - b, d / 2 - b, r), { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5 }).rotateX(Math.PI / 2).translate(0, h / 2 - b, 0);
  const mat = (color, roughness, o = {}) => { const m = neutral(new T.MeshStandardMaterial({ color, roughness, ...o })); envMats.push(m); return m; };
  const beige = mat(0xd2bd92, .42, { bumpMap: grain, bumpScale: .002 }), tan = mat(0xb09a72, .5), dark = mat(0x26292c, .6), cordM = mat(0xcfc6ab, .5), ledM = new T.MeshBasicMaterial({ color: 0x6dff7a });
  // bureau laqué blanc à chant de verre aqua, sur deux flancs arrondis, lumière sous le plateau
  add(rbox(3, .08, 1.56, .25, .03), gloss(0xdde8ee, .1), DX, DT - .04, DZ);
  add(rbox(2.94, .05, 1.5, .23, .02), mat(0x7fe3ff, .1, { transparent: true, opacity: .6, emissive: 0x1aa6c8, emissiveIntensity: .6 }), DX, DT - .105, DZ);
  [-1.34, 1.34].forEach(x => add(rbox(.12, DT - .13, 1.36, .06, .02), white, DX + x, (DT - .13) / 2, DZ));
  add(new T.BoxGeometry(2.5, .02, .03), new T.MeshBasicMaterial({ color: 0x8ff3ff }), DX, DT - .14, DZ - .66);
  // chaise tulipe pivotante : coque et pied blancs laqués, intérieur capitonné aqua ; tournée vers le salon, comme si on venait de se lever
  const chair = new T.Group(); chair.position.set(CHX, 0, CHZ); chair.rotation.y = -2.75; home.add(chair);
  const aquaL = side => mat(0x52c6e2, .5, { bumpMap: grain, bumpScale: .006, side });
  add(new T.LatheGeometry([[0, 0], [.46, 0], [.48, .025], [.44, .05], [.16, .1], [.06, .19], [.045, .3], [0, .3]].map(([x, y]) => new T.Vector2(x, y)), 48), white, 0, 0, 0, chair);
  const cup = new T.SphereGeometry(.5, 48, 24, 0, Math.PI * 2, 1.25, 1.55).rotateX(.7);   // coque ouverte vers l'avant, dossier plus haut que l'assise
  add(cup, white, 0, .78, 0, chair);
  add(cup, aquaL(T.BackSide), 0, .78, 0, chair).scale.setScalar(.985);
  add(new T.TorusGeometry(.5 * Math.sin(1.25), .018, 10, 72).rotateX(Math.PI / 2).translate(0, .5 * Math.cos(1.25), 0).rotateX(.7), white, 0, .78, 0, chair);
  add(new T.SphereGeometry(1, 32, 16), aquaL(T.FrontSide), 0, .5, .04, chair).scale.set(.36, .075, .34);
  const PCS = 2.2, pc = new T.Group(); pc.position.set(-4, DT, D2 - .55); pc.scale.setScalar(PCS); home.add(pc);
  // boîtier : deux baies de lecteurs à droite, bouton et voyant à gauche, ouïes au milieu
  add(rbox(.44, .13, .36, .02), beige, 0, .065, 0, pc);
  [.088, .045].forEach(y => { add(rbox(.19, .032, .01, .004, .002), tan, -.1, y, -.181, pc); add(new T.BoxGeometry(.1, .005, .004), dark, -.1, y, -.186, pc); });
  for (let i = 0; i < 5; i++) add(new T.BoxGeometry(.07, .003, .004), dark, .06, .04 + i * .013, -.181, pc);
  add(new T.CylinderGeometry(.011, .011, .008, 20).rotateX(Math.PI / 2), tan, .16, .08, -.182, pc);
  add(new T.SphereGeometry(.0035, 10, 8), ledM, .16, .045, -.181, pc);
  add(new T.CylinderGeometry(.1, .12, .025, 32), beige, 0, .1425, .02, pc);   // pied pivotant
  // écran cathodique : façade percée, verre bombé, coque qui s'affine vers l'arrière
  // un écran de 17 pouces, incliné vers l'arrière sur son pied pivotant (on le regarde d'un peu plus haut)
  const mon = new T.Group(); mon.position.y = .139; mon.rotation.x = .14; mon.scale.setScalar(1.15); pc.add(mon);
  const bz = rrp(new T.Shape(), 0, .18, .194, .174, .024); bz.holes.push(rrp(new T.Path(), 0, .19, .1635, .126, .012));
  add(new T.ExtrudeGeometry(bz, { depth: .018, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 3, curveSegments: 6 }), beige, 0, 0, -.154, mon);
  add(rbox(.38, .34, .1, .03), beige, 0, .18, -.08, mon);
  add(rbox(.32, .28, .12, .05), beige, 0, .185, .03, mon);
  add(rbox(.22, .19, .08, .04), beige, 0, .19, .12, mon);
  add(new T.PlaneGeometry(.32, .245), dark, 0, .19, -.136, mon).rotation.y = Math.PI;
  add(new T.CylinderGeometry(.009, .009, .006, 20).rotateX(Math.PI / 2), tan, -.15, .035, -.162, mon);
  add(new T.SphereGeometry(.0028, 10, 8), ledM, -.125, .035, -.161, mon);
  for (let i = 0; i < 4; i++) add(new T.BoxGeometry(.012, .006, .004), tan, .07 + i * .022, .035, -.161, mon);

  // l'image de l'écran : un bureau dessiné dans un canevas, passé par un verre bombé (lignes de balayage, coins sombres, reflet)
  const SW = 1280, SH = 960, sc = document.createElement('canvas'); sc.width = SW; sc.height = SH;
  const sg = sc.getContext('2d'), stex = new T.CanvasTexture(sc); stex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scrM = new T.ShaderMaterial({ extensions: { derivatives: true }, uniforms: { map: { value: stex } },
    vertexShader: 'varying vec2 vU; varying vec3 vW; varying vec3 vN; void main(){ vU = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec3 vW; varying vec3 vN;
void main(){ vec2 c = vU - .5, uv = .5 + c*(1. + .03*dot(c, c));
 vec3 col = texture2D(map, uv).rgb;
 float y = uv.y*320., k = clamp(fwidth(y)*1.5 - .5, 0., 1.);
 col *= mix(.93 + .07*cos(6.2831*y), 1., k);
 col *= 1. - .3*pow(length(c*vec2(1.5, 1.7)), 6.);
 vec3 v = normalize(cameraPosition - vW); float fr = pow(1. - abs(dot(normalize(vN), v)), 4.);
 col = col*.94 + vec3(.8,.92,1.)*(.03 + .4*fr) + .06*smoothstep(.12, 0., abs(c.x*.7 + c.y - .32));
 gl_FragColor = vec4(col*step(abs(uv.x - .5), .5)*step(abs(uv.y - .5), .5), 1.); }` });
  const bul = (x, y) => .007 * (1 - 2 * (x / .3) ** 2 - 2 * (y / .225) ** 2);   // bombé du verre, nul sur les bords
  const sgeo = new T.PlaneGeometry(.3, .225, 24, 18), sp = sgeo.attributes.position;
  for (let i = 0; i < sp.count; i++) sp.setZ(i, bul(sp.getX(i), sp.getY(i)));
  sgeo.computeVertexNormals();
  const scr = add(sgeo, scrM, 0, .19, -.142, mon); scr.rotation.y = Math.PI;

  // clavier : touches crème, touches de service et de fonction plus foncées
  const kb = add(rbox(.45, .026, .16, .012, .004), beige, 0, .016, -.27, pc); kb.rotation.x = -.06;
  const keys = [], ko = new T.Object3D();
  for (let r = 1; r < 5; r++) for (let c = 0; c < 15; c++) keys.push([.181 - c * .019, -.05 + r * .021, 1, c === 0 || c === 14]);
  [0, 1, 2, 11, 12, 13, 14].forEach(c => keys.push([.181 - c * .019, -.05, 1, true]));
  keys.push([.181 - 6.5 * .019, -.05, 9, false]);   // barre d'espace
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) keys.push([-.124 - c * .019, -.05 + r * .021, 1, c === 3]);
  for (let c = 0; c < 13; c++) keys.push([.181 - c * .0215, .062, 1, true]);
  const kim = new T.InstancedMesh(rbox(.0165, .011, .0165, .003, .002), mat(0xffffff, .38), keys.length);
  keys.forEach(([x, z, sx, d], i) => { ko.position.set(x, .0165, z); ko.scale.set(sx, 1, 1); ko.updateMatrix(); kim.setMatrixAt(i, ko.matrix); kim.setColorAt(i, cc.set(d ? 0xc2b9a0 : 0xece6d2)); });
  kim.frustumCulled = false; kb.add(kim);

  // souris-aquarium sur un tapis bleu, comme le modèle : boutons blancs et molette à l'avant (côté écran, d'où part le fil), réservoir
  // d'eau côté paume où un poisson-clown tourne autour d'un petit globe, semelle bleue
  add(rbox(.2, .003, .17, .025, .001), mat(0x8fdcf5, .3), -.33, .0015, -.26, pc);
  const ms = new T.Group(); ms.position.set(-.33, .003, -.26); ms.rotation.y = .2; ms.scale.setScalar(1.25); pc.add(ms);
  const MA = .03, MB = .022, MC = .052, cap = (p0, m, k = 1) => add(new T.SphereGeometry(1, 28, 12, p0, Math.PI, 0, Math.PI / 2), m, 0, .005, 0, ms).scale.set(MA * k, MB * k, MC * k);
  add(new T.CylinderGeometry(1, 1, .006, 32), mat(0x2a9fe6, .25), 0, .003, 0, ms).scale.set(MA, 1, MC);
  cap(0, white);
  add(new T.CylinderGeometry(.0055, .0055, .004, 16).rotateZ(Math.PI / 2), mat(0x1f8fdd, .3), 0, .005 + MB * .88, MC * .42, ms);   // molette
  const septum = add(new T.CircleGeometry(1, 24, 0, Math.PI), white, 0, .005, 0, ms); septum.scale.set(MA, MB, 1); septum.rotation.y = Math.PI;
  const clown = new T.Group(); ms.add(clown);
  const ft = canvasTex(32, 64, (g, w) => { g.fillStyle = '#ff7417'; g.fillRect(0, 0, w, 64); [14, 32, 50].forEach((y, i) => { g.fillStyle = '#141414'; g.fillRect(0, y - 6 + i, w, 12 - 2 * i); g.fillStyle = '#fff'; g.fillRect(0, y - 4 + i, w, 8 - 2 * i); }); });
  add(new T.SphereGeometry(1, 16, 10).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ map: ft, roughness: .35 }), 0, 0, 0, clown).scale.set(.004, .0065, .012);
  add(new T.ConeGeometry(.0035, .006, 4).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0xff7417, roughness: .4 }), 0, 0, .0135, clown).scale.x = .35;
  const earth = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#1f7fe0'; g.fillRect(0, 0, w, h); g.fillStyle = '#4fbf3a'; for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(Math.random() * w, 12 + Math.random() * 40, 4 + Math.random() * 12, 3 + Math.random() * 8, Math.random() * 3, 0, 7); g.fill(); } });
  const globe = add(new T.SphereGeometry(.0055, 16, 12), new T.MeshStandardMaterial({ map: earth, roughness: .3 }), 0, .0105, -.026, ms);
  cap(Math.PI, new T.MeshStandardMaterial({ color: 0x1595e0, roughness: .05, transparent: true, opacity: .5, depthWrite: false }), .93);
  cap(Math.PI, glassMat(0xbff3ff, .08));
  ups.push((dt, t) => { globe.rotation.y += dt * .6; const a = t * .9; clown.position.set(Math.sin(a) * .012, .013 + Math.sin(t * 1.7) * .001, -.026 + Math.cos(a) * .012); clown.rotation.y = Math.atan2(-Math.cos(a), Math.sin(a)); });
  // fils du clavier et de la souris, qui rejoignent l'arrière du boîtier
  [[[-.317, .008, -.194], [-.31, .004, -.17], [-.285, .003, -.12], [-.26, .003, -.02], [-.25, .003, .1], [-.2, .03, .19]],
    [[.06, .022, -.195], [.1, .004, -.19], [.25, .003, -.17], [.26, .003, .06], [.2, .03, .19]]].forEach(pts =>
    add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 48, .0028, 6), cordM, 0, 0, 0, pc));
  // halo bleuté et rubans de lumière aqua sur le mur derrière l'écran (le mur est déjà blanc : on le teinte au lieu de l'éclaircir)
  const aura = canvasTex(512, 384, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * .55, 8, w / 2, h * .55, w * .5); gr.addColorStop(0, 'rgba(110,220,255,.5)'); gr.addColorStop(.45, 'rgba(110,220,255,.2)'); gr.addColorStop(1, 'rgba(110,220,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-20, h * (.62 + i * .08)); g.bezierCurveTo(w * .3, h * (.3 + i * .1), w * .65, h * (.95 - i * .1), w + 20, h * (.45 + i * .06)); g.lineWidth = 16 - i * 4; g.strokeStyle = `rgba(120,230,200,${.32 - i * .08})`; g.stroke(); }
  });
  add(new T.PlaneGeometry(7.2, 5.4), new T.MeshBasicMaterial({ map: aura, transparent: true, depthWrite: false }), -4, DT + 1.25, D2 - .03).rotation.y = Math.PI;

  // le bureau : fond d'écran, une seule icône, barre des tâches ; la fenêtre du navigateur s'ouvre sur l'aperçu du site
  const UI = { icon: [16, 14, 200, 182], win: [236, 40, 1028, 702], close: [1184, 30, 80, 44], page: [243, 133, 1014, 572] };   // close : zone de clic plus large que le bouton dessiné
  const FONT = '"Segoe UI", Hind, system-ui, sans-serif', TITLE = 'Raphaël Jacquis | Portfolio BTS SIO, systèmes et réseaux';
  let dirty = true, opened = 0, hov = '', minute = -1;   // opened : instant d'ouverture de la fenêtre, 0 si elle est fermée
  // images décodées d'avance, puis la fenêtre dessinée une fois en coulisse (pendant l'intro) : la première vraie ouverture
  // ne fige pas l'image le temps que le navigateur prépare ses ombres et ses dégradés
  const im = {};
  Promise.all([['wall', 'fond-ecran.jpg'], ['ffx', 'firefox.png'], ['shot', 'accueil.jpg']].map(([k, n]) => {
    const i = new Image(); i.src = 'img/' + n;
    return i.decode().then(() => window.createImageBitmap ? createImageBitmap(i) : i).then(b => { im[k] = b; dirty = true; }, () => {});
  })).then(() => { [.1, .6, 2].forEach(e => { drawWin(e); stex.needsUpdate = true; renderer.initTexture(stex); }); drawPC(performance.now()); });
  if (document.fonts) document.fonts.ready.then(() => { dirty = true; });
  const rr = (x, y, w, h, r) => { sg.beginPath(); if (sg.roundRect) sg.roundRect(x, y, w, h, r); else sg.rect(x, y, w, h); };
  const lin = (y0, y1, st) => { const gr = sg.createLinearGradient(0, y0, 0, y1); st.forEach((c, i) => gr.addColorStop(i / (st.length - 1), c)); return gr; };
  const c01 = x => Math.min(1, Math.max(0, x));
  function drawPC(now) {
    const g = sg, [x, y, w, h] = UI.icon;
    if (im.wall) g.drawImage(im.wall, 400, 0, 1200, 900, 0, 0, SW, SH);   // image 16:9 recadrée en 4:3 côté droit : la bulle-ville, le globe, les poissons
    else { g.fillStyle = lin(0, SH, ['#2f8fe8', '#9be3ff', '#5fc93a']); g.fillRect(0, 0, SW, SH); }
    if (hov === 'icon') { rr(x, y, w, h, 8); g.fillStyle = 'rgba(160,215,255,.32)'; g.fill(); g.strokeStyle = 'rgba(205,235,255,.9)'; g.lineWidth = 2; g.stroke(); }
    if (im.ffx) g.drawImage(im.ffx, x + 44, y + 10, 112, 107);
    g.font = `600 23px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#fff';
    g.shadowColor = 'rgba(0,20,50,.9)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
    g.fillText('raphael-jacquis.fr', x + w / 2, y + 150, w - 12); g.shadowColor = 'transparent';
    if (opened) drawWin((now - opened) / 1000);
    drawBar();
    stex.needsUpdate = true;
  }
  function drawBar() {
    const g = sg, y = SH - 62, ox = 44, oy = y + 31;
    g.fillStyle = lin(y, SH, ['rgba(70,110,140,.72)', 'rgba(25,50,78,.8)', 'rgba(8,22,40,.9)']); g.fillRect(0, y, SW, 62);
    g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(0, y, SW, 2);
    // orbe de démarrage : une bulle bleue et verte, sans logo
    const gr = g.createRadialGradient(ox, oy + 10, 3, ox, oy, 26); gr.addColorStop(0, '#b8ff92'); gr.addColorStop(.5, '#2cc0ea'); gr.addColorStop(1, '#0a4c9e');
    g.fillStyle = gr; g.beginPath(); g.arc(ox, oy, 25, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke();
    g.fillStyle = lin(oy - 23, oy + 2, ['rgba(255,255,255,.9)', 'rgba(255,255,255,0)']); g.beginPath(); g.ellipse(ox, oy - 10, 17, 11, 0, 0, 7); g.fill();
    if (opened) { rr(84, y + 6, 72, 50, 6); g.fillStyle = lin(y + 6, y + 56, ['rgba(255,255,255,.5)', 'rgba(170,215,245,.28)', 'rgba(120,190,235,.4)']); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; g.stroke(); if (im.ffx) g.drawImage(im.ffx, 101, y + 12, 38, 36); }
    const d = new Date(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 3; g.shadowOffsetY = 1;
    g.font = `500 22px ${FONT}`; g.fillText(d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), SW - 74, y + 27);
    g.font = `400 17px ${FONT}`; g.fillText(d.toLocaleDateString('fr-FR'), SW - 74, y + 50); g.shadowColor = 'transparent';
  }
  // la fenêtre s'ouvre en grandissant (0,3 s), la page charge (0,9 s) puis l'aperçu apparaît
  function drawWin(e) {
    const g = sg, a = 1 - (1 - c01(e / .3)) ** 3, load = c01((e - .3) / .9), fade = c01((e - 1.2) / .25);
    const [x, y, w, h] = UI.win, [px, py, pw, ph] = UI.page, s = .88 + .12 * a;
    g.save(); g.globalAlpha = a; g.translate(x + w / 2, y + h / 2); g.scale(s, s); g.translate(-x - w / 2, -y - h / 2);
    // cadre de verre bleuté, reflet en biais
    g.shadowColor = 'rgba(0,25,60,.55)'; g.shadowBlur = 34; g.shadowOffsetY = 10;
    rr(x, y, w, h, 10); g.fillStyle = lin(y, y + h, ['rgba(214,236,252,.96)', 'rgba(158,202,236,.94)', 'rgba(176,212,240,.95)']); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(25,55,90,.75)'; g.lineWidth = 1.5; g.stroke();
    rr(x + 2, y + 2, w - 4, h - 4, 9); g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(x + 10, y + 2); g.lineTo(x + 420, y + 2); g.lineTo(x + 300, y + 93); g.lineTo(x + 10, y + 93); g.fill();
    // onglet
    rr(x + 13, y + 11, 460, 37, [8, 8, 0, 0]); g.fillStyle = lin(y + 11, y + 48, ['#ffffff', '#e6eff7']); g.fill(); g.strokeStyle = 'rgba(40,70,100,.45)'; g.lineWidth = 1; g.stroke();
    if (im.ffx) g.drawImage(im.ffx, x + 25, y + 18, 24, 23);
    g.font = `400 17px ${FONT}`; g.textAlign = 'left'; g.fillStyle = '#1b2b3b'; g.fillText(load < 1 ? 'Connexion' : TITLE, x + 57, y + 36, 400);
    // réduire, agrandir, fermer
    [[w - 122, 28], [w - 94, 28], [w - 66, 52]].forEach(([bx, bw], i) => {
      rr(x + bx, y + 1, bw, 22, [0, 0, 5, 5]);
      g.fillStyle = lin(y + 1, y + 23, i < 2 ? ['rgba(255,255,255,.9)', 'rgba(205,224,242,.75)', 'rgba(222,238,250,.85)'] : hov === 'close' ? ['#ffc2b2', '#ee5a3c', '#ff9a72'] : ['#f0b4a4', '#c9432a', '#e07a52']);
      g.fill(); g.strokeStyle = 'rgba(30,50,80,.65)'; g.lineWidth = 1; g.stroke();
    });
    g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x + w - 46, y + 7); g.lineTo(x + w - 34, y + 17); g.moveTo(x + w - 34, y + 7); g.lineTo(x + w - 46, y + 17); g.stroke();
    g.strokeStyle = '#33506e'; g.lineWidth = 2; g.strokeRect(x + w - 86, y + 7, 12, 10); g.beginPath(); g.moveTo(x + w - 114, y + 16); g.lineTo(x + w - 102, y + 16); g.stroke();
    // barre de navigation : précédent, suivant, adresse
    g.fillStyle = lin(y + 48, y + 93, ['#f5f9fc', '#dae6f1']); g.fillRect(x + 7, y + 48, w - 14, 45);
    [[x + 32, 17, 1], [x + 66, 12, -1]].forEach(([bx, r, dr]) => {
      g.fillStyle = lin(y + 70 - r, y + 70 + r, ['#ffffff', '#d6e3ee', '#b7c8d8']); g.beginPath(); g.arc(bx, y + 70, r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(60,90,120,.55)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#44627f'; g.beginPath(); g.moveTo(bx - dr * r * .45, y + 70); g.lineTo(bx + dr * r * .25, y + 70 - r * .45); g.lineTo(bx + dr * r * .25, y + 70 + r * .45); g.fill();
    });
    rr(x + 90, y + 56, w - 190, 28, 4); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = 'rgba(70,100,130,.5)'; g.lineWidth = 1; g.stroke();
    if (load < 1) { g.fillStyle = 'rgba(60,170,240,.3)'; g.fillRect(x + 91, y + 57, (w - 192) * load, 26); }
    rr(x + 100, y + 69, 12, 10, 2); g.fillStyle = '#d9a536'; g.fill(); g.strokeStyle = '#b28324'; g.lineWidth = 2; g.beginPath(); g.arc(x + 106, y + 69, 4, Math.PI, 0); g.stroke();
    g.font = `400 19px ${FONT}`; let tx = x + 122;
    [['https://', '#7d8a96'], ['raphael-jacquis.fr', '#111c26'], ['/', '#7d8a96']].forEach(([t, c]) => { g.fillStyle = c; g.fillText(t, tx, y + 77); tx += g.measureText(t).width; });
    // la page : roue de chargement, puis l'aperçu de l'accueil
    g.fillStyle = '#fff'; g.fillRect(px, py, pw, ph);
    if (load < 1) { g.strokeStyle = '#2b8fe0'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(px + pw / 2, py + ph / 2, 26, e * 7, e * 7 + 4.4); g.stroke(); g.lineCap = 'butt'; }
    if (fade > 0 && im.shot) { g.globalAlpha = a * fade; g.drawImage(im.shot, px, py, pw, ph); g.globalAlpha = a; }
    if (hov === 'page' && fade >= 1) { g.strokeStyle = 'rgba(30,160,255,.95)'; g.lineWidth = 5; g.strokeRect(px + 2.5, py + 2.5, pw - 5, ph - 5); }
    g.fillStyle = lin(py + ph, py + ph + 30, ['#edf3f8', '#d2deea']); g.fillRect(px, py + ph, pw, 30);
    g.fillStyle = '#22384d'; g.font = `400 18px ${FONT}`; g.fillText(load < 1 ? 'En attente de raphael-jacquis.fr' : 'Terminé. Cliquez sur la page pour y aller', px + 12, py + ph + 21);
    g.restore();
  }
  // on ne redessine qu'aux changements : survol, horloge, images chargées, ouverture de la fenêtre
  ups.push(() => {
    const now = performance.now(), m = new Date().getMinutes();
    if (m !== minute) { minute = m; dirty = true; }
    if (dirty || (opened && now - opened < 1600)) { dirty = false; drawPC(now); }
  });
  // normal : vers où regarde l'écran, à l'horizontale ; mouse : l'avant et le flanc droit de la souris, que le cadrage doit garder
  const pcApi = { SW, SH, UI, normal: new T.Vector3(0, 0, -1), center: new T.Vector3(), mouse: [new T.Vector3(0, 0, -MC - .01), new T.Vector3(-MA - .012, .01, 0)],
    // point du verre sous le pixel (u, v) du canevas, v compté depuis le haut
    at: (u, v, out) => out.set((u - .5) * .3, (.5 - v) * .225, bul((u - .5) * .3, (.5 - v) * .225)).applyMatrix4(scr.matrixWorld),
    open() { if (!opened) { opened = performance.now(); dirty = true; } },
    close() { opened = 0; dirty = true; },
    isOpen: () => opened > 0,
    ready: () => opened > 0 && performance.now() - opened > 1450,
    hover(n) { if (n !== hov) { hov = n; dirty = true; } } };
  scr.updateWorldMatrix(true, false); pcApi.at(.5, .5, pcApi.center);
  ms.updateWorldMatrix(true, false); pcApi.mouse.forEach(v => ms.localToWorld(v));
  hits.push({ obj: pc, fn: () => K.pc && K.pc() });

  // --- plantes en pot : de grandes feuilles de monstera, découpées et percées, nervurées, qui se creusent en gouttière et retombent
  // au bout de longs pétioles arqués ; chaque feuille a sa nuance (les jeunes, plus dressées, sont plus claires)
  const leafTex = canvasTex(256, 256, g => {
    const leaf = () => { g.beginPath(); g.moveTo(128, 222); g.bezierCurveTo(84, 254, 10, 214, 12, 124); g.bezierCurveTo(14, 50, 76, 8, 128, 6); g.bezierCurveTo(180, 8, 242, 50, 244, 124); g.bezierCurveTo(246, 214, 172, 254, 128, 222); g.closePath(); };
    const gx = g.createLinearGradient(0, 0, 256, 0); gx.addColorStop(0, '#16702a'); gx.addColorStop(.5, '#4fc246'); gx.addColorStop(1, '#16702a');
    leaf(); g.fillStyle = gx; g.fill();
    const gy = g.createLinearGradient(0, 256, 0, 0); gy.addColorStop(0, 'rgba(10,60,25,.35)'); gy.addColorStop(1, 'rgba(160,240,120,.25)'); g.fillStyle = gy; g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(8,55,20,.55)'; g.stroke();
    g.strokeStyle = 'rgba(190,255,150,.32)'; g.lineWidth = 2;   // nervures secondaires, de la côte vers le bord
    for (let i = 0; i < 8; i++) { const y = 206 - i * 24; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + sd * 60, y - 8, 128 + sd * 118, y - 46 + i * 3); g.stroke(); } }
    // découpes du bord jusqu'à mi-chemin de la côte, entre les nervures, et petits trous près d'elle
    g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#000';
    for (let i = 0; i < 7; i += 1.5) { const y = 194 - i * 24; for (const sd of [-1, 1]) {
      g.lineWidth = 9 - i * .6; g.beginPath(); g.moveTo(128 + sd * 130, y - 46); g.quadraticCurveTo(128 + sd * 82, y - 14, 128 + sd * 52, y - 6); g.stroke();
      if (i % 3 === 0 && i < 6) { g.beginPath(); g.ellipse(128 + sd * 30, y - 2, 4.5, 8, sd * .5, 0, 7); g.fill(); } } }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(215,255,185,.9)'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 224); g.lineTo(128, 12); g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(129, 220); g.lineTo(129, 20); g.stroke();
  });
  leafTex.anisotropy = 4;
  const leafM = new T.MeshStandardMaterial({ map: leafTex, alphaTest: .5, side: T.DoubleSide, roughness: .36, vertexColors: true });
  const stemM = new T.MeshStandardMaterial({ color: 0x4aa83e, roughness: .5 }), soilM = new T.MeshStandardMaterial({ color: 0x3d2f22, roughness: 1 });
  const potG = new T.LatheGeometry([[0, 0], [.42, 0], [.55, .12], [.62, .55], [.58, .9], [.5, 1]].map(([x, y]) => new T.Vector2(x, y)), 40);
  const leafG0 = new T.PlaneGeometry(1, 1, 4, 8).translate(0, .5, 0);
  function plant(x, z, s, y = 0, parent = home) {
    const p = new T.Group(); p.position.set(x, y, z); p.scale.setScalar(s); parent.add(p);
    add(potG, white, 0, 0, 0, p); add(new T.CircleGeometry(.5, 24).rotateX(-Math.PI / 2), soilM, 0, .95, 0, p);
    const leaves = [], stems = [], base = new T.Vector3(0, .95, 0);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + rnd(-.2, .2), e = rnd(.3, 1.15), L = rnd(.75, 1.5), tip = new T.Vector3(Math.sin(a) * Math.sin(e) * L, .95 + Math.cos(e) * L, Math.cos(a) * Math.sin(e) * L);
      const mid = base.clone().lerp(tip, .5); mid.y += L * .3;
      stems.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(base, mid, tip), 8, .022, 5));
      // la feuille retombe vers le bout (z local = vers le bas une fois inclinée) et ses bords remontent
      const g = leafG0.clone(), q = g.attributes.position, d = rnd(.15, .35), f = rnd(.08, .2), col = [];
      for (let j = 0; j < q.count; j++) q.setZ(j, d * q.getY(j) ** 2 - f * Math.abs(q.getX(j)));
      g.computeVertexNormals();
      const br = rnd(.95, 1.15) + (e < .55 ? .12 : 0), r = rnd(.86, 1), b = rnd(.8, .95);
      for (let j = 0; j < q.count; j++) col.push(r * br, br, b * br);
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      o.position.copy(tip); o.rotation.set(e + .5, a, 0, 'YXZ'); o.scale.setScalar(rnd(1.05, 1.5)); o.updateMatrix(); g.applyMatrix4(o.matrix);
      leaves.push(g);
    }
    add(mergeG(leaves, ['position', 'normal', 'uv', 'color']), leafM, 0, 0, 0, p);
    add(mergeG(stems, ['position', 'normal']), stemM, 0, 0, 0, p);
  }
  PL.forEach(a => plant(...a));
  plant(-4, TZ, .35, .69);
  plant(DX + 1.2, D2 - .36, .19, DT);   // sur le bureau, à gauche de l'ordinateur

  // --- bulles de verre qui flottent dans le salon (certaines en contiennent d'autres), quatre petites autour de l'ordinateur ; un clic les éclate
  const bubM = glassMat(0xd8fbff, .03), bub = new T.Group(), sph = new T.SphereGeometry(1, 32, 20); home.add(bub);
  const spot = b => { b.x = b.k ? -4 + (Math.random() < .5 ? -1 : 1) * rnd(2, 2.7) : rnd(-17, 17); b.z = b.k ? rnd(13.2, 14.3) : rnd(-11, 11); };
  const B = [...Array(15)].map((_, i) => {
    const k = i > 10, m = new T.Mesh(sph, bubM), b = { m, k, y: k ? rnd(2.1, 3.3) : rnd(2.6, 6.4), r: k ? rnd(.16, .36) : rnd(.35, 1.2), ph: rnd(0, 6), g: 1 };
    spot(b); bub.add(m);
    if (b.r > .8) for (let j = 0; j < 3; j++) { const c = new T.Mesh(sph, bubM); c.position.set(rnd(-.4, .4), rnd(-.4, .4), rnd(-.4, .4)); c.scale.setScalar(rnd(.12, .22)); m.add(c); }
    return b;
  });
  ups.push((dt, t) => B.forEach(b => { b.g = Math.min(1, b.g + dt * .6); b.m.position.set(b.x + Math.sin(t * .3 + b.ph) * .8, b.y + Math.sin(t * .6 + b.ph) * .35, b.z + Math.cos(t * .25 + b.ph) * .8); b.m.scale.setScalar(b.r * b.g); }));
  hits.push({ obj: bub, fn: r => { const b = B.find(b => b.m === r.object || b.m === r.object.parent); if (!b) return; K.burst(r.point, b.r); K.sfx(1.4 / (b.r + .3)); b.g = 0; spot(b); } });

  // --- l'environnement brillant : une photo à 360° du salon, floutée, reflétée par tout ce qui est blanc
  function capture() {
    const crt = new T.WebGLCubeRenderTarget(256), cc = new T.CubeCamera(.1, 2000, crt), pm = new T.PMREMGenerator(renderer);
    cc.position.set(X, Y + 3.2, Z); cc.update(renderer, scene);
    const env = pm.fromCubemap(crt.texture).texture;
    pm.dispose(); crt.dispose();
    envMats.forEach(m => { m.envMap = env; m.envMapIntensity = .45; m.needsUpdate = true; });
    return env;
  }

  // --- collisions : on reste dans le salon sauf par la porte ; dehors on contourne la maison ou on la survole (l'immeuble est dans city.js)
  const inRect = (x, z, m) => Math.hypot(Math.max(Math.abs(x) - (W2 - R), 0), Math.max(Math.abs(z) - (D2 - R), 0)) < R - m;
  const obst = [[PX, PZ, 6.1], [CX, CZ, 2.7], [CHX, CHZ, 1.1], [DX - .8, D2 - .7, 1.3], [DX + .8, D2 - .7, 1.3], [-4, TZ, 2.1]];
  // l'escalier se monte : dans l'anneau des marches on suit la spirale (sk : la marche sous les pieds, en continu). On n'y entre et
  // on n'en sort que par le bas, la rampe et le noyau retiennent ailleurs ; sur la dernière marche, la tête passe dans le dôme
  const SD = Math.PI / 8, SA = Math.PI * .75, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const sR = p => Math.hypot(p.x - X - STX, p.z - Z - STZ), sA = p => Math.atan2(p.z - Z - STZ, p.x - X - STX);
  const sH = k => k < 0 ? .53 * Math.max(0, k + 1) : .45 * (k + 1) + .08 + .8 * sm(14, 15, k);
  const sTo = (p, r) => { const d = sR(p) || 1; p.x = X + STX + (p.x - X - STX) / d * r; p.z = Z + STZ + (p.z - Z - STZ) / d * r; };
  const sPt = (k, r) => { const a = SA + k * SD; return new T.Vector3(X + STX + Math.cos(a) * r, Y + 1.7 + sH(k), Z + STZ + Math.sin(a) * r); };
  let sk = null;
  function stair(prev, next) {
    // un pas vers le dessous de l'escalier nous écarte du noyau d'autant, sans à-coup
    const mv = Math.hypot(next.x - prev.x, next.z - prev.z), away = () => sTo(next, Math.min(3.4, Math.max(sR(next), sR(prev) + mv)));
    if (sk !== null && sR(prev) > 3.2) sk = null;   // un trajet guidé nous a sortis de l'escalier
    if (sk === null) {
      const r = sR(next);
      if (r >= 3.4) return 0;
      let s = (sA(next) - SA) / SD; s -= 16 * Math.round(s / 16);   // position autour du noyau, en marches, dans [-8, 8]
      if (s < -1.5 || s > .3) { away(); return 0; }
      if (r >= 3.05) return 0;
      sk = s;
    } else {
      const k = sk + Math.atan2(Math.sin(sA(next) - sA(prev)), Math.cos(sA(next) - sA(prev))) / SD;
      if (k > 15.2) { next.x = prev.x; next.z = prev.z; }
      else if (k < -1.5) { const a = SA - 1.5 * SD, r = sR(next); next.x = X + STX + Math.cos(a) * r; next.z = Z + STZ + Math.sin(a) * r; away(); sk = -1.5; }
      else sk = k;
      const r = sR(next), lim = sk <= .3 ? 3.05 : 2.75;
      if (r > 3.05 && sk <= .3) { sk = null; return 0; }   // sorti par le bas
      if (r > lim) sTo(next, lim); else if (r < .8) sTo(next, .8);
    }
    return sH(sk);
  }
  // pour un trajet guidé (porte, ordinateur) qui part de l'escalier : on redescend la spirale jusqu'au pied
  function offStairs(p) {
    const pts = [];
    if (sk !== null && sR(p) < 3.2) { for (let k = sk - 1.5; k > -1; k -= 1.5) pts.push(sPt(k, 1.9)); pts.push(sPt(-1.2, 3.7)); }
    sk = null; return pts;
  }
  const inside = p => inRect(p.x - X, p.z - Z, .6) && (p.y < Y + H || (sk !== null && sR(p) < 3.2));
  const inTank = p => p.x - X < -W2 && p.x - X > -30 && Math.abs(p.z - Z) < 8 && p.y - Y > .5 && p.y - Y < H - .7;
  function collide(prev, next) {
    const lx = next.x - X, lz = next.z - Z, low = prev.y < Y + H + 1.5, door = Math.abs(lx) < 2.1 && lz < -D2 + 1.2;
    if (inside(prev)) {
      if (!inRect(lx, lz, .6) && !(Math.abs(lx) < 2.1 && lz < 0)) { next.x = prev.x; next.z = prev.z; }
      for (const [ox, oz, r] of obst) {
        const dx = next.x - X - ox, dz = next.z - Z - oz, d = Math.hypot(dx, dz);
        if (d < r) { next.x = X + ox + dx / d * r; next.z = Z + oz + dz / d * r; }
      }
      const fl = stair(prev, next);
      if (inRect(next.x - X, next.z - Z, .6)) next.y = Y + 1.7 + fl;
    } else if (inRect(lx, lz, -.8) || (lx < -W2 && lx > -31 && Math.abs(lz) < 9)) {
      if (low && !door) { next.x = prev.x; next.z = prev.z; } else if (!door) next.y = Math.max(next.y, Y + H + 2.5);
    }
  }
  const at = (x, y, z) => new T.Vector3(X + x, Y + y, Z + z);
  return {
    reflect, through, capture, inside, inTank, collide, offStairs, at, pc: pcApi, group: home, kit: { merge: mergeG, rrp, plant, gloss },
    update(dt, t) { U.value = t; ups.forEach(f => f(dt, t)); },
    spots: { tank: [at(-27.5, 3.9, -6), at(-25.5, 3.4, -1), at(-20.5, 2.3, 2.5), at(-13.5, 1.7, 7)], tankLook: at(-27, 3.6, 6), roomLook: at(6, 2.6, -5),
      doorIn: at(0, 1.7, -10), doorOut: at(0, 1.7, -19), terrace: at(0, 3.2, -27), inRoom: at(-4, 1.7, 1), desk: at(-4, 1.5, D2 - .6) }
  };
};
