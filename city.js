// La ville Frutiger Aero autour de la maison et, au milieu du lac, une très grande boule de verre posée sur l'eau (un jardin
// qu'on visite) entourée de petites boules : un salon d'eau qui se visite aussi, une serre, un aquarium, une boule sur sa
// tige, une boule qui flotte. Blanc laqué, verre bleu en treillis, filets aqua, et de l'eau partout : canal, douves, bassins
// sur les toits, cascades, jets.
window.City = K => {
  const { T, scene, ground, glassMat, bubbleMat, rnd, hits, kit, visit, where, CAU, SH, SHD, GRASS, DOMES, LANDMARKS, HX, HY, HZ, detail } = K;
  const U = { value: 0 }, ups = [], solids = [], shells = [], rooms = [], trees = [], bushes = [], lamps = [], pathPts = [], pads = [], rects = [], rings = [], jets = [];
  const town = new T.Group(), lake = new T.Group(); scene.add(town, lake);
  let G = town;   // groupe en cours de construction
  const o = new T.Object3D(), tv = new T.Vector3(), PI = Math.PI;
  const FH = 3.6, TY = HY - .3, DK = 3.2;   // hauteur d'étage, sol de la ville, dessus des îles du lac
  const SUN = 'normalize(vec3(.3, .32, -1.))';

  const white = kit.gloss(), whiteDS = kit.gloss(), blueG = kit.gloss(0x3a8ce0, .08), leather = kit.gloss(0x56cfe0, .35), tile = kit.gloss(0xd2e2ea, .1), lime = kit.gloss(0x8fd82c, .2);
  const chrome = new T.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .04 });
  const OUT = [white, whiteDS, blueG, leather, tile, lime, chrome];   // ils reflètent le dehors (env, à la fin)
  whiteDS.side = T.DoubleSide; blueG.metalness = .55;
  const lawnM = new T.MeshStandardMaterial({ color: 0x5fd13f, roughness: .8 }), aqua = new T.MeshBasicMaterial({ color: 0x8ff0ff });
  lawnM.onBeforeCompile = s => {   // pelouses : la même herbe fleurie que les collines
    s.vertexShader = 'varying vec3 vGW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvGW = (modelMatrix*vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 vGW;\n' + GRASS + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = grass(diffuseColor.rgb, vGW.xz, distance(vGW, cameraPosition));');
  };
  detail(lawnM, 'grass');
  const pathM = detail(new T.MeshStandardMaterial({ vertexColors: true, roughness: .35 }), 'tile');
  const pane = new T.MeshStandardMaterial({ color: 0xd9fbff, transparent: true, opacity: .14, roughness: .03, metalness: .2, side: T.DoubleSide, depthWrite: false });

  // bruit doux, ciel reflété (mêmes teintes et même soleil que world.js) et reflets d'eau mouvants
  const NZ = `float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
 return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }
vec3 skyc(vec3 r){ float h = r.y; vec3 s = mix(vec3(.80,.96,1.), vec3(.30,.70,.98), smoothstep(0., .28, h)); s = mix(s, vec3(.03,.38,.86), smoothstep(.28, .95, h));
 s = mix(s, vec3(1.), smoothstep(.55, .85, fbm(r.xz/(abs(h) + .3)*1.2 + vec2(t*.01, 0.)))*.7*smoothstep(.03, .25, h));
 s = mix(s, vec3(.38,.72,.36), smoothstep(0., -.1, h));
 return s + vec3(1.,.95,.8)*pow(max(dot(r, ${SUN}), 0.), 160.)*1.5; }
${CAU}
`;
  const VS = `#include <fog_pars_vertex>
attribute vec4 fb; varying vec3 vW; varying vec3 vN; varying vec4 vF; varying vec2 vU;
void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vF = fb; vU = uv;
 vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
  const shader = (frag, uni, x = {}) => {
    const m = new T.ShaderMaterial({ fog: true, extensions: { derivatives: true }, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, ...uni }]), vertexShader: VS, fragmentShader: frag, ...x });
    m.uniforms.t = U; return m;
  };

  // derrière chaque baie un vrai appartement blanc : lancer de rayon dans une boîte (sol, plafond à anneau lumineux, murs, et au
  // fond une plante, un canapé aqua ou un tableau), voilages pour certains
  const ROOM = `vec3 room(vec3 v, vec3 n, float lu, float ly, float RW, float a, float b){
 vec3 tg = vec3(n.z, 0., -n.x), d = vec3(dot(v, tg), v.y, -dot(v, n)), c; ly = clamp(ly, .25, 3.3);
 float D = 4.6, tz = D/max(d.z, .001), tx = d.x > 0. ? (RW - lu)/d.x : (d.x < 0. ? -lu/d.x : 1e9), ty = d.y > 0. ? (3.35 - ly)/d.y : (d.y < 0. ? (.2 - ly)/d.y : 1e9);
 float tt = min(tz, min(tx, ty)); vec3 h = vec3(lu, ly, 0.) + d*tt;
 float ex = min(h.x, RW - h.x), ey = min(h.y - .2, 3.35 - h.y), ez = D - h.z, e2 = ex + ey + ez - min(ex, min(ey, ez)) - max(ex, max(ey, ez));
 if (tt == ty && d.y < 0.) {
  c = vec3(.9,.89,.86)*(.94 + .06*vn(h.xz*3.));
  if (b > .45) c = mix(c, vec3(.55,.86,.92), step(length(h.xz - vec2(RW*.5, 2.4)), 1.2));
 } else if (tt == ty) {
  float k = abs(length(h.xz - vec2(RW*.5, 2.3)) - .9);
  c = mix(vec3(.96,.97,.98), vec3(1.05,1.25,1.25), 1. - smoothstep(.05, .09, k)) + vec3(.06,.12,.12)*(1. - smoothstep(0., 1.2, k));
 } else if (tt == tx) c = vec3(.95,.97,.98)*(.9 + .1*h.z/D);
 else {
  c = vec3(.97,.98,.99); vec2 q = h.xy;
  if (a < .3) { float px = RW*(b > .5 ? .25 : .75);
   if (abs(q.x - px) < .32 && q.y < .75) c = vec3(.98);
   if (length((q - vec2(px, 1.35))*vec2(1., .8)) - .62 - .08*sin(atan(q.y - 1.35, q.x - px)*7.) < 0.) c = vec3(.16,.55,.22)*(.75 + .5*vn(q*9.)); }
  else if (a < .6) { vec2 s = abs(q - vec2(RW*.5, .55)) - vec2(1.5, .32), s2 = abs(q - vec2(RW*.5, .95)) - vec2(1.5, .3);
   if (max(s.x, s.y) < 0.) c = vec3(.36,.78,.88); if (max(s2.x, s2.y) < 0.) c = vec3(.3,.7,.82); }
  else if (a < .85) { vec2 s = abs(q - vec2(RW*.5, 1.9)) - vec2(.85, .55); float e = max(s.x, s.y);
   if (e < 0.) c = e > -.06 ? vec3(.98) : .62 + .3*cos(6.2831*(b + vec3(0., .33, .67)) + q.x*1.2); }
 }
 c *= .74 + .26*smoothstep(0., .9, e2);
 if (b > .86) { float cu = lu + d.x*.3/max(d.z, .001); if (cu < RW*.3 || cu > RW*.88) c = vec3(.97,.98,.98)*(.93 + .07*sin(cu*22.)); }
 return c; }
`;
  // façades. fb : abscisse le long du contour, pied de l'étage, largeur d'une pièce, style (0 : blanc laqué à baies, 1 : mur-rideau
  // de verre bleu, bandeau blanc à chaque plancher, montants fins, filet aqua, éclat du soleil)
  const facM = shader(`#include <fog_pars_fragment>
uniform float t; varying vec3 vW; varying vec3 vN; varying vec4 vF; ${NZ}${ROOM}${SHD}
void main(){ vec3 n = normalize(vN), v = normalize(vW - cameraPosition), r = reflect(v, n);
 float RW = vF.z, hy = vW.y - vF.y, ly = mod(hy, 3.6), lu = mod(vF.x, RW), m = min(min(lu, RW - lu), abs(lu - RW*.5)), vis = sunVis(vW, n);
 vec2 id = vec2(floor(vF.x/RW), floor(hy/3.6)); float a = h21(id), b = h21(id + 7.3), fr = pow(1. - abs(dot(v, n)), 4.), sd = max(dot(n, ${SUN}), 0.)*vis;
 vec3 c;
 if (vF.w < .5) {
  if (ly < .95 || ly > 3.3 || m < .06) c = mix(vec3(.9,.94,.96)*(.66 + .34*sd), skyc(r), .1 + .45*fr);
  else c = mix(room(v, n, lu, ly, RW, a, b)*vec3(.9,.97,1.), skyc(r), .06 + .8*fr);
 } else {
  if (ly < .16 || ly > 3.48 || m < .045) c = mix(vec3(.92,.96,.98)*(.7 + .3*sd), skyc(r), .08 + .4*fr);
  else if (ly < .24) c = vec3(.5,.93,1.);
  else { c = mix(room(v, n, lu, ly, RW, a, b)*vec3(.42,.66,.95), skyc(r)*vec3(.62,.84,1.12), .42 + .55*fr);
   c += vec3(1.,.97,.9)*pow(max(dot(r, ${SUN}), 0.), 220.)*2.5*vis; }
 }
 gl_FragColor = vec4(c*(.9 + .1*vis), 1.);
#include <fog_fragment>
}`, {});
  Object.assign(facM.uniforms, SH);

  // verre en treillis : losanges teintés encadrés de blanc, plus opaques de biais. Coupole (mode 0), boule entière (mode 1, calottes
  // blanches aux pôles) ou voûte couchée le long de x (mode 2). Porte en arche découpée (az, demi-largeur, hauteur, sol) ; sous wl
  // la boule est pleine d'eau : bleue, plus sombre vers le fond, parcourue de reflets, un ménisque clair à la surface
  const LAT = `#include <fog_pars_fragment>
uniform float t; uniform vec3 C; uniform float R; uniform vec4 door; uniform float dOn; uniform float mode; uniform vec2 grid; uniform float wl; uniform vec3 tint;
varying vec3 vW; varying vec3 vN; ${NZ}
vec3 h33(vec3 p){ return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))))*43758.5453); }
void main(){ vec3 p = vW - C, n = normalize(vN), v = normalize(vW - cameraPosition); vec2 g; float cap = 0., az = 0., tb = 0., fin = 0.;
 if (mode < 1.5 || mode > 2.5) { az = atan(p.z, p.x); float el = asin(clamp(p.y/R, -1., 1.));
  if (dOn > .5) { float da = az - door.x; da = atan(sin(da), cos(da)); float s = da*length(p.xz), hy = p.y - door.w;
   if (abs(s) < door.y && cos(da) > 0. && hy > -.05 && hy < door.z - door.y + sqrt(max(door.y*door.y - s*s, 0.))) discard; }
  g = vec2(az/6.2831*grid.x, el/1.5708*grid.y); cap = step(1.36, abs(el));
  if (mode < .5 || mode > 2.5) cap += 1. - smoothstep(0., .06, p.y);
 } else g = vec2(p.x/3.2, atan(p.z, p.y)/3.1416*6.);
 float e = min(abs(fract(g.x + g.y + .5) - .5), abs(fract(g.x - g.y + .5) - .5)), w = fwidth(e);
 float fr = clamp(max(1. - smoothstep(.024, .024 + w*1.5, e), cap), 0., 1.);
 if (mode > 2.5) {   // serre organique : mailles de bulles (Voronoï sur la sphère), gros nœuds blancs arrondis, un second filet vert dedans
  vec3 q = normalize(p)*grid.x, gi = floor(q), gf = fract(q); float d1 = 8., d2 = 8.;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
   vec3 o = vec3(float(i), float(j), float(k)), rr = o + .15 + .7*h33(gi + o) - gf; float d = dot(rr, rr);
   if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  float oe = sqrt(d2) - sqrt(d1), ow = fwidth(oe);
  tb = 1. - smoothstep(.15, .15 + ow*1.5, oe); fr = clamp(max(tb, cap), 0., 1.); tb = sqrt(max(1. - oe/.15, 0.));
  fin = 1. - smoothstep(.018, .018 + ow*1.5, abs(oe - .34));
 }
 if (!gl_FrontFacing) n = -n;
 vec3 r = reflect(v, n); float f = pow(1. - abs(dot(v, n)), 3.);
 vec3 gc = mix(tint, skyc(r)*vec3(.7,.9,1.), .22 + .45*f); float ga = .42 + .5*f;
 if (mode > 2.5) { gc = mix(gc, tint*.55, fin*.8); ga = mix(ga*.8, .9, fin); }
 if (p.y < wl) { float dep = wl - p.y;
  vec3 wc = mix(vec3(.1,.78,.92), vec3(.0,.28,.62), smoothstep(0., R*.9, dep)) + vec3(.6,.95,1.)*cauw(vec2(az*R*.35, p.y*.45), t, .35)*.3*exp(-dep*.15);
  gc = mix(wc, gc, .3*f); ga = .62 + .3*f; }
 float mn = 1. - smoothstep(.04, .18, abs(p.y - wl)); gc = mix(gc, vec3(.9,1.,1.), mn*.85); ga = max(ga, mn*.9);
 vec3 wc = vec3(.94,.97,.99)*(.72 + .28*max(dot(n, ${SUN}), 0.));
 if (mode > 2.5) wc = wc*(.8 + .25*tb) + vec3(1.)*pow(tb, 8.)*.35*(.4 + .6*f);   // nœuds bombés : un reflet au milieu des barres
 gl_FragColor = vec4(mix(gc, wc, fr), mix(ga, 1., fr));
#include <fog_fragment>
}`;
  // fy (sol de la porte) et wl (niveau de l'eau) en altitude, ramenés au centre
  const lattice = (c, R, { door, fy = 0, mode = 0, wl = -1e3, tint = [.08, .36, .8] } = {}) => shader(LAT, { C: { value: c }, R: { value: R }, mode: { value: mode }, wl: { value: wl - c.y }, tint: { value: new T.Vector3(...tint) },
    door: { value: door ? new T.Vector4(door.az, door.w, door.h, fy - c.y) : new T.Vector4() }, dOn: { value: door ? 1 : 0 },
    grid: { value: mode === 3 ? new T.Vector2(R / 3.6, 0) : new T.Vector2(Math.floor(R * 2.2), Math.floor(R * .55 + 2)) } },
    { transparent: true, depthWrite: false, side: T.DoubleSide });

  // l'eau des bassins, du canal et des douves : turquoise, reflets du fond qui dansent, ciel et soleil reflétés
  const waterM = shader(`#include <fog_pars_fragment>
uniform float t; varying vec3 vW; ${NZ}${SHD}
void main(){ vec2 p = vW.xz; vec3 v = normalize(vW - cameraPosition); float vis = sunVis(vW, vec3(0., 1., 0.));
 vec2 g = vec2(vn(p*.9 + t*vec2(.5, .3)), vn(p*.8 - t*vec2(.3, .45) + 7.)) - .5;
 vec3 n = normalize(vec3(g.x*.35, 1., g.y*.35)), r = reflect(v, n);
 float fr = .04 + .96*pow(1. - max(dot(-v, n), 0.), 5.), k = cauw(p*.55 + g*.6, t, .32)*.7 + cauw(p*1.1 + 3.1, t*1.3, .3)*.3;
 vec3 c = (mix(vec3(.08,.66,.84), vec3(.4,.92,.98), .45 + .4*g.x) + vec3(.75,1.,1.)*k*.5*vis)*(.8 + .2*vis);
 c = mix(c, skyc(r), clamp(.12 + fr, 0., .85)) + vec3(1.,.98,.9)*pow(max(dot(r, ${SUN}), 0.), 300.)*3.*vis;
 gl_FragColor = vec4(c, 1.);
#include <fog_fragment>
}`, {});
  Object.assign(waterM.uniforms, SH);
  // l'eau du toboggan : elle file le long du tube (u en mètres), traînées blanches, reflets
  const slideW = shader(`#include <fog_pars_fragment>
uniform float t; varying vec3 vW; varying vec3 vN; varying vec2 vU; ${NZ}
void main(){ vec3 v = normalize(vW - cameraPosition); float s = vn(vec2(vU.x*.7 - t*5., vU.y*5.))*.6 + vn(vec2(vU.x*1.9 - t*7.5, vU.y*9.))*.4;
 vec3 c = mix(vec3(.12,.7,.9), vec3(.85,1.,1.), smoothstep(.45, .85, s)) + vec3(.4,.6,.6)*pow(1. - abs(dot(v, vN)), 3.);
 gl_FragColor = vec4(c, 1.);
#include <fog_fragment>
}`, {});
  // chutes d'eau : filets qui tombent, écume en bas ; fb.x longueur de la nappe (fondue sur ses bords), fb.y anneau fermé
  const fallM = shader(`#include <fog_pars_fragment>
uniform float t; varying vec3 vW; varying vec3 vN; varying vec4 vF; varying vec2 vU; ${NZ}
void main(){ vec3 n = normalize(vN), v = normalize(vW - cameraPosition); if (!gl_FrontFacing) n = -n;
 float x = vU.x, y = vU.y, s = vn(vec2(x*2.2, y*3.5 + t*2.6))*.6 + vn(vec2(x*5.3, y*6. + t*3.4))*.4;
 float e = vF.y > .5 ? 1. : smoothstep(0., .7, x)*(1. - smoothstep(vF.x - .7, vF.x, x)), fo = 1. - smoothstep(0., .12, y);
 vec3 c = mix(vec3(.45,.86,1.), vec3(1.), min(1., smoothstep(.4, .85, s)*.8 + fo*.6));
 c = mix(c, skyc(reflect(v, n)), .25*pow(1. - abs(dot(v, n)), 2.));
 gl_FragColor = vec4(c, clamp((.3 + .55*smoothstep(.3, .8, s) + fo*.5)*e, 0., .92));
#include <fog_fragment>
}`, {}, { transparent: true, depthWrite: false, side: T.DoubleSide });
  // jets d'eau : des gouttes calculées sur la carte graphique, chacune sur sa parabole, en boucle
  const jetM = new T.ShaderMaterial({ fog: true, transparent: true, depthWrite: false,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, pr: { value: Math.min(devicePixelRatio || 1, 1.75) } }]),
    vertexShader: `#include <fog_pars_vertex>
attribute vec3 vel; attribute vec2 lp; uniform float t; uniform float pr; varying float vA;
void main(){ float a = fract(t/lp.y + lp.x), s = a*lp.y; vec3 p = position + vel*s; p.y -= 4.9*s*s;
 vec4 mvPosition = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mvPosition;
 gl_PointSize = pr*(80. + 60.*a)/max(-mvPosition.z, 1.); vA = 1. - a*a*a;
#include <fog_vertex>
}`,
    fragmentShader: `#include <fog_pars_fragment>
varying float vA;
void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard;
 gl_FragColor = vec4(mix(vec3(1.), vec3(.55,.92,1.), d*2.), (1. - smoothstep(.15, .5, d))*.8*vA);
#include <fog_fragment>
}` });
  jetM.uniforms.t = U;

  // les pièces fixes sont regroupées par matériau et fusionnées à la fin : un seul appel de dessin par matériau et par groupe
  const parts = new Map();
  const push = (mat, geo) => { if (!parts.has(G)) parts.set(G, new Map()); const pm = parts.get(G); if (!pm.has(mat)) pm.set(mat, []); pm.get(mat).push(geo.clone().applyMatrix4(o.matrix)); };
  const put = (mat, geo, x = 0, y = 0, z = 0, ry = 0) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(1); o.updateMatrix(); push(mat, geo); };
  // posée selon une direction (le haut de la pièce le long de n)
  const UP = new T.Vector3(0, 1, 0), putQ = (mat, geo, x, y, z, n) => { o.position.set(x, y, z); o.quaternion.setFromUnitVectors(UP, n); o.scale.setScalar(1); o.updateMatrix(); push(mat, geo); };
  const mesh = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); G.add(m); return m; };
  const dyn = m => { m.userData.dyn = true; return m; };   // bouge : pas d'ombre (la carte d'ombre est calculée une fois)
  const rr = (w, d, r) => kit.rrp(new T.Shape(), 0, 0, w, d, r);
  const slabG = (w, d, r, h) => new T.ExtrudeGeometry(rr(w, d, r), { depth: h, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 2, curveSegments: 10 }).rotateX(-PI / 2);
  const flatG = (w, d, r) => new T.ShapeGeometry(rr(w, d, r), 10).rotateX(-PI / 2);
  const ring = (r0, r1, n = 64) => new T.RingGeometry(r0, r1, n).rotateX(-PI / 2), disc = (r, n = 48) => new T.CircleGeometry(r, n).rotateX(-PI / 2);
  const torus = (R, r, n = 64) => new T.TorusGeometry(R, r, 8, n).rotateX(PI / 2);

  // contour d'un rectangle arrondi parcouru de sorte que la tangente soit (nz, -nx) ; u : abscisse le long du contour
  const outline = (w, d, r, n = 10) => {
    const P = [];
    [[w - r, r - d, 0], [r - w, r - d, 1], [r - w, d - r, 2], [w - r, d - r, 3]].forEach(([cx, cz, q]) => {
      for (let j = 0; j <= n; j++) {
        const a = -(q + j / n) * PI / 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, l = P[P.length - 1];
        P.push({ x, z, nx: Math.cos(a), nz: Math.sin(a), u: l ? l.u + Math.hypot(x - l.x, z - l.z) : 0 });
      }
    });
    const f = P[0], l = P[P.length - 1]; P.push({ ...f, u: l.u + Math.hypot(f.x - l.x, f.z - l.z) });
    return P;
  };
  // la façade d'un étage déroulée le long du contour ; un nombre entier de pièces en fait le tour
  const facade = (P, y0, y1, st) => {
    const L = P[P.length - 1].u, RW = L / Math.max(1, Math.round(L / 6.4)), u0 = Math.round(rnd(0, 99)) * RW, pos = [], nor = [], fb = [], idx = [];
    P.forEach((p, i) => {
      pos.push(p.x, y0, p.z, p.x, y1, p.z); nor.push(p.nx, 0, p.nz, p.nx, 0, p.nz); fb.push(p.u + u0, y0, RW, st, p.u + u0, y0, RW, st);
      if (i) { const k = 2 * i; idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('fb', new T.Float32BufferAttribute(fb, 4));
    g.setIndex(idx); return g;
  };

  // tour aux angles arrondis comme le salon, montée étage par étage : chaque étage à l'échelle sh(u) (u de 0 en bas à 1 en haut) et
  // tourné de tw de plus que le précédent ; dalle blanche à chaque plancher, corniche soulignée d'aqua, toit en pelouse ou en
  // bassin, socle dans la pente, douves d'eau au pied ; renvoie le dessus du toit
  function tower(x, z, w, d, r, nf, opt = {}) {
    const { st = 1, sh = () => 1, tw = 0, moat = false, roof = 'lawn', inner = 0 } = opt, y = opt.y ?? Math.max(TY, ground(x, z)), y0 = opt.y0 ?? y - 3, top = y + nf * FH;
    let mx = 0;
    for (let f = 0; f < nf; f++) {
      const s = sh((f + .5) / nf); mx = Math.max(mx, s);
      put(facM, facade(outline(w * s, d * s, r * s), y + f * FH, y + (f + 1) * FH, st), x, 0, z, tw * f);
      put(white, slabG(w * s + .3, d * s + .3, r * s + .3, .28), x, y + f * FH - .18, z, tw * f);
    }
    const s = sh(1), a = tw * nf, W = w * s, D = d * s, Rr = r * s, s0 = sh(0);
    put(white, slabG(W + .9, D + .9, Rr + .9, .55), x, top - .2, z, a);
    put(aqua, slabG(W + .95, D + .95, Rr + .95, .06), x, top - .17, z, a);
    if (roof === 'lawn') {   // toit-jardin bordé d'un garde-corps de verre à main courante blanche
      put(lawnM, flatG(W + .3, D + .3, Rr + .3), x, top + .44, z, a);
      put(pane, facade(outline(W + .75, D + .75, Rr + .75), top + .5, top + 1.55, 0), x, 0, z, a);
      const rs = rr(W + .82, D + .82, Rr + .82); rs.holes.push(kit.rrp(new T.Path(), 0, 0, W + .68, D + .68, Rr + .68));
      put(white, new T.ExtrudeGeometry(rs, { depth: .07, bevelEnabled: false, curveSegments: 10 }).rotateX(-PI / 2), x, top + 1.52, z, a);
    }
    if (roof === 'pool') { put(waterM, inner ? ring(inner, W + .35) : disc(W + .35, 64), x, top + .45, z); put(white, torus(W + .62, .22, 80), x, top + .5, z); }
    if (y0 < y - .5) put(white, slabG(w * s0 + .2, d * s0 + .2, r * s0 + .2, y - y0 - .2), x, y0, z);
    const ext = Math.max(...outline(w, d, r, 4).map(p => Math.hypot(p.x, p.z))) * mx + .9, round = tw || s0 !== s;
    if (moat) { put(waterM, ring(ext + .8, ext + 3, 80), x, y + .08, z); [ext + .8, ext + 3].forEach(R => put(white, torus(R, .22, 96), x, y + .14, z)); }
    if (opt.y === undefined) {
      const B = moat ? [...Array(Math.round(ext * 1.6))].map((_, k, A) => { const b = k / A.length * 2 * PI; return [Math.cos(b) * (ext + 4.4), Math.sin(b) * (ext + 4.4)]; })
        : outline(w * s0, d * s0, r * s0).filter((p, i) => i % 3 === 0).map(p => [p.x + p.nx * 1.9, p.z + p.nz * 1.9]);
      B.forEach(([bx, bz]) => { if (Math.random() < .6) bushes.push([x + bx, ground(x + bx, z + bz), z + bz, rnd(.7, 1.2)]); });
    }
    solids.push(round ? { x, z, w: ext, d: ext, r: ext, y0, top: top + .5 } : { x, z, w: w + .9, d: d + .9, r: r + .9, y0, top: top + .5 });
    return top + .44;
  }
  // maison à coupole : un étage blanc coiffé d'un dôme de verre en treillis (ou d'une serre organique verte)
  const GREEN = [.42, .8, .22];
  const domeHouse = (x, z, R, org) => {
    const t = tower(x, z, R, R, R, 1, { st: 0 }), c = new T.Vector3(x, t, z);
    mesh(new T.SphereGeometry(R - .4, 64, 24, 0, PI * 2, 0, PI / 2), lattice(c, R - .4, org ? { mode: 3, tint: GREEN } : {}), x, t, z); put(white, torus(R - .4, .4, 72), x, t + .15, z);
    solids[solids.length - 1].top = t + R;
  };
  // galerie : voûte de verre couchée le long de x, arcs blancs, socle
  function vault(x, y, z, L, R) {
    mesh(new T.CylinderGeometry(R, R, L, 40, 1, true, 0, PI).rotateZ(PI / 2), lattice(new T.Vector3(x, y, z), R, { mode: 2 }), x, y, z);
    const arc = new T.TorusGeometry(R + .05, .24, 8, 32, PI).rotateY(PI / 2), end = new T.CircleGeometry(R, 32, 0, PI).rotateY(PI / 2);
    for (let k = -L / 2; k <= L / 2 + .01; k += L / Math.round(L / 4.5)) put(white, arc, x + k, y, z);
    [-1, 1].forEach(s => mesh(end, glassMat(0xbfefff, .1), x + s * L / 2, y, z));
    put(white, new T.BoxGeometry(L + 1.2, 3, 2 * R + 1.2), x, y - 1.5, z);
    for (let k = -L / 2; k <= L / 2; k += 2.6) [-1, 1].forEach(s => bushes.push([x + k + rnd(-.5, .5), y, z + s * (R + 1.4), rnd(.8, 1.3)]));
    solids.push({ x, z, w: L / 2 + .8, d: R + .8, r: R * .6, y0: y - 3, top: y + R });
  }
  // éolienne hélicoïdale (comme sur le toit du salon) : deux pales vrillées d'un demi-tour qui tournent
  function turbine(x, y, z) {
    const g = dyn(new T.Group()); g.position.set(x, y, z); G.add(g);
    g.add(new T.Mesh(new T.CylinderGeometry(.12, .16, 7.4, 10).translate(0, 3.7, 0), white));
    const hp = [], hi = [];
    for (let b = 0; b < 2; b++) for (let j = 0; j <= 32; j++) {
      const u = j / 32, a = b * PI + u * PI, yy = 1.4 + u * 5.4, k = hp.length / 3;
      hp.push(Math.cos(a) * .12, yy, Math.sin(a) * .12, Math.cos(a) * 1.3, yy, Math.sin(a) * 1.3);
      if (j) hi.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
    const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); hg.setIndex(hi); hg.computeVertexNormals();
    g.add(new T.Mesh(hg, whiteDS));
    [1.4, 6.8].forEach(yy => g.add(new T.Mesh(new T.CylinderGeometry(1.4, 1.4, .08, 32).translate(0, yy, 0), white)));
    ups.push(dt => { g.rotation.y += dt * .9; });
  }
  const basinG = new T.LatheGeometry([[0, 0], [2.4, 0], [2.6, .3], [2.6, .75], [2.3, .8], [2.2, .45], [0, .45]].map(([a, b]) => new T.Vector2(a, b)), 40);
  const orbM = glassMat(0xd8fbff, .06);
  function fountain(x, y, z, s = 1, orb = true) {
    put(white, basinG.clone().scale(s, s, s), x, y, z); put(waterM, disc(2.25 * s, 40), x, y + .62 * s, z);
    if (orb) mesh(new T.SphereGeometry(.7, 32, 16), orbM, x, y + 1.45, z);
  }
  // un jet : départ, vitesse, altitude où la goutte retombe
  const jet = (x, y, z, vx, vy, vz, ey, n = 40) => jets.push([G, x, y, z, vx, vy, vz, ey, n]);
  // nappe de chute d'eau : portion de cylindre (ouverte), u en mètres le long de la nappe
  const fallG = (r0, r1, h, th0, th, closed = false) => {
    const g = new T.CylinderGeometry(r0, r1, h, Math.max(10, Math.round(th * r0 * 1.6)), 1, true, th0, th), uv = g.attributes.uv, L = th * (r0 + r1) / 2;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L);
    g.setAttribute('fb', new T.Float32BufferAttribute(new Float32Array(uv.count * 4).map((_, k) => k % 4 === 0 ? L : k % 4 === 1 ? +closed : 0), 4));
    return g;
  };
  // allée : ruban blanc bordé d'aqua posé sur le relief (ou ruban d'eau)
  function ribbon(pts, w, closed = false, yf = (x, z) => ground(x, z) + .12, mat = pathM) {
    const c = new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, 0, z)), closed), N = Math.ceil(c.getLength() / 2), pos = [], col = [], nor = [], idx = [];
    const ofs = mat === pathM ? [-w / 2, .35 - w / 2, w / 2 - .35, w / 2] : [-w / 2, w / 2], cl = [[.55, .9, .95], [1, 1, 1], [1, 1, 1], [.55, .9, .95]], m = ofs.length;
    for (let i = 0; i <= N; i++) {
      const p = c.getPointAt(i / N), tg = c.getTangentAt(i / N); pathPts.push([p.x, p.z, w]);
      ofs.forEach((s, j) => { const x = p.x - tg.z * s, z = p.z + tg.x * s; pos.push(x, yf(x, z), z); nor.push(0, 1, 0); col.push(...cl[j]); });
      if (i) for (let j = 0; j < m - 1; j++) { const a = (i - 1) * m + j, b = a + m; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); put(mat, g);
    return c;
  }
  // un tube le long d'une courbe, décalé de s sur le côté (margelles, rampes)
  const along = (c, s, y, r, mat = white, closed = true) => {
    const N = Math.ceil(c.getLength() / 2), P = [];
    for (let i = 0; i <= N - (closed ? 1 : 0); i++) { const u = i / N, p = c.getPointAt(u), tg = c.getTangentAt(u); P.push(new T.Vector3(p.x - tg.z * s, typeof y === 'function' ? y(p) : y, p.z + tg.x * s)); }
    put(mat, new T.TubeGeometry(new T.CatmullRomCurve3(P, closed), N * 2, r, 6, closed));
  };
  const lampsAlong = (c, w, step) => { const L = c.getLength(); for (let s = step / 2, k = 0; s < L; s += step, k++) { const u = s / L, p = c.getPointAt(u), tg = c.getTangentAt(u), sd = (k % 2 ? 1 : -1) * (w / 2 + .6), x = p.x - tg.z * sd, z = p.z + tg.x * sd; if (Math.abs(x - HX) > 10 || z > HZ - 24) lamps.push([x, ground(x, z), z]); } };
  // petit pont en arc : un morceau de grand cylindre couché, ses deux tranches pour flancs, filets aqua sur les bords ; il franchit
  // 2R sin A le long de son axe local z (tourné de ry)
  const archBridge = (x, y, z, ry, R, A, w = 2.6) => {
    const k = R * Math.cos(A);
    put(white, new T.CylinderGeometry(R, R, w, 24, 1, false, PI / 2 - A, 2 * A).rotateZ(PI / 2).translate(0, -k, 0), x, y, z, ry);
    [-1, 1].forEach(s => put(aqua, new T.TorusGeometry(R + .05, .07, 6, 24, 2 * A).rotateZ(PI / 2 - A).rotateY(PI / 2).translate(s * (w / 2 - .06), -k, 0), x, y, z, ry));
  };
  // passerelle de verre entre deux tours : tube vitré, anneaux blancs, plancher blanc, filets aqua
  const skyBridge = (a, b, y) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    put(pane, new T.CylinderGeometry(1.6, 1.6, L, 24, 1, true).rotateX(PI / 2), mx, y + 1.3, mz, ry);
    for (let k = -L / 2 + 1.5; k <= L / 2 - 1.4; k += 3) put(white, new T.TorusGeometry(1.63, .1, 6, 28).translate(0, 1.3, k), mx, y, mz, ry);
    put(white, new T.BoxGeometry(2.5, .28, L), mx, y, mz, ry);
    [-1, 1].forEach(s => put(aqua, new T.BoxGeometry(.08, .08, L).translate(s * 1.22, .2, 0), mx, y, mz, ry));
  };
  // arche de porte (côtés droits, haut en demi-cercle) pour les tunnels qui traversent le verre
  const arch = (w, h, y0 = 0, s = new T.Shape()) => { s.moveTo(-w, y0); s.lineTo(w, y0); s.lineTo(w, h - w); s.absarc(0, h - w, w, 0, PI, false); s.lineTo(-w, y0); return s; };
  // boule de verre en treillis ; si on y entre, un tunnel blanc en arche traverse le verre à la porte
  function ball(c, R, opt = {}) {
    const m = mesh(new T.SphereGeometry(R, Math.round(24 + R * 3), Math.round(14 + R * 1.5)), lattice(c, R, { ...opt, mode: 1 }), c.x, c.y, c.z);
    if (opt.move) m.material.uniforms.C.value = m.position;
    shells.push({ c: opt.move ? m.position : c, R, door: opt.door, fy: opt.fy });
    if (opt.door) {
      const { az, w, h } = opt.door, ry = Math.atan2(Math.cos(az), Math.sin(az)), r0 = Math.sqrt(R * R - (opt.fy - c.y) ** 2) - 1.2, r1 = Math.sqrt(R * R - Math.min(R, Math.abs(opt.fy + h - c.y)) ** 2) + 1.4;
      const s = arch(w + .4, h + .4, -.4); s.holes.push(arch(w, h, 0, new T.Path()));
      put(white, new T.ExtrudeGeometry(s, { depth: r1 - r0, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, r0), c.x, opt.fy, c.z, ry);
    }
    return m;
  }
  // île ronde posée sur l'eau : flanc blanc, pelouse, filet aqua au ras de l'eau ; on s'y pose, l'eau fait des ronds autour
  const pad = (x, z, r, top) => {
    put(white, new T.CylinderGeometry(r, r + .45, top + 2, 48), x, top / 2 - 1, z);
    put(lawnM, disc(r - .3), x, top + .02, z); put(aqua, torus(r + .52, .12), x, .42, z);
    pads.push([x, z, r, top]); rings.push(new T.Vector3(x, z, r + .75));
  };

  // ===== la ville =====
  // l'immeuble du salon, blanc comme lui et de la même emprise, posé sur l'étage de la maison (house.js : F2 + H2) :
  // toit-jardin, pavillon de verre, éolienne, balcons
  const RT = tower(HX, HZ, 22, 15, 7, 8, { st: 0, y: HY + 13.6, y0: HY + 13.15 });
  [[-16, -4, 1], [-15.5, 5.5, .8], [-2, 7, .9], [-9, -7, .75], [4, 6.5, .7]].forEach(([x, z, s]) => trees.push([HX + x, RT, HZ + z, s * .75]));
  mesh(new T.SphereGeometry(2.8, 32, 12, 0, PI * 2, 0, PI / 2), glassMat(0xd8fbff, .05), HX - 9, RT, HZ + 1.5);
  put(white, torus(2.8, .12, 40), HX - 9, RT + .05, HZ + 1.5);
  turbine(HX + 1, RT, HZ - 2);
  {
    const bal = []; for (let f = 1; f < 8; f++) (f % 2 ? [-10, 3] : [-3.5, 9.5]).forEach(x => bal.push([HX + x, HY + 13.6 + f * FH]));
    const zf = HZ - 15, N = bal.length, leafy = new T.MeshStandardMaterial({ color: 0x5fd13f, roughness: .32 });
    const bS = new T.InstancedMesh(new T.CylinderGeometry(2.1, 2.1, .22, 28, 1, false, PI / 2, PI), white, N),
      bG = new T.InstancedMesh(new T.CylinderGeometry(2.05, 2.05, 1.05, 28, 1, true, PI / 2, PI), pane, N),
      bR = new T.InstancedMesh(new T.TorusGeometry(2.05, .05, 6, 28, PI).rotateX(-PI / 2), white, N),
      bP = new T.InstancedMesh(new T.IcosahedronGeometry(.42, 1), leafy, N * 2);
    bal.forEach(([x, y], i) => {
      o.rotation.set(0, 0, 0); o.scale.setScalar(1);
      [[bS, y + .07], [bG, y + .7], [bR, y + 1.23]].forEach(([m, yy]) => { o.position.set(x, yy, zf); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      [-1, 1].forEach((s, k) => { o.position.set(x + s * 1.1, y + .56, zf - .9); o.scale.set(1, rnd(.9, 1.3), 1); o.updateMatrix(); bP.setMatrixAt(i * 2 + k, o.matrix); });
    });
    [bS, bG, bR, bP].forEach(m => { m.frustumCulled = false; town.add(m); });
  }
  // à l'ouest : la tour de verre qui vrille (douves, halo, antenne), la tour-œuf blanche coiffée de verre, une maison à coupole,
  // la galerie de verre
  const t1 = tower(-56, 160, 8, 5.2, 5, 13, { tw: .085, moat: true });
  put(white, new T.CylinderGeometry(.14, .22, 9, 8), -56, t1 + 4.5, 160); put(aqua, new T.SphereGeometry(.5, 16, 10), -56, t1 + 9.3, 160);
  put(aqua, new T.TorusGeometry(10, .2, 8, 80).rotateX(PI / 2 + .14), -56, t1 - 5, 160);
  const egg = u => .7 + .45 * Math.sin(PI * (.1 + .85 * u)), t3 = tower(-76, 170, 6, 6, 6, 11, { st: 0, sh: egg });
  mesh(new T.SphereGeometry(6 * egg(1) + .9, 40, 14, 0, PI * 2, 0, PI / 2), glassMat(0xd8fbff, .05), -76, t3 - .3, 170);
  domeHouse(-68, 136, 8, true); vault(-46, TY, 124, 18, 4.5);
  // à l'est : la tour soucoupe (tube de verre, ascenseur, soucoupe blanche à bandeau bleu et halo), la tour effilée à douves et
  // flèche, une maison à coupole, la cascade : trois étages de verre à bassins sur le toit, l'eau tombe de l'un à l'autre vers le lac
  {
    const x = 56, z = 164, H = TY + 40;
    put(white, slabG(7, 7, 7, 1.2), x, TY - .2, z); put(aqua, slabG(7.05, 7.05, 7.05, .06), x, TY + .9, z);
    put(white, new T.CylinderGeometry(1.3, 1.3, 40, 16), x, TY + 20, z);
    put(pane, new T.CylinderGeometry(2.6, 2.6, 40, 32, 1, true), x, TY + 20, z);
    for (let k = 1; k < 10; k++) put(white, torus(2.66, .14, 32), x, TY + k * 4, z);
    put(white, new T.LatheGeometry([[0, -2.6], [3.2, -2.5], [8.5, -1.7], [12, -.4], [12.4, 0], [12, .5], [8.5, 1.5], [4.5, 2.2], [0, 2.4]].map(([a, b]) => new T.Vector2(a, b)), 72), x, H, z);
    put(blueG, new T.CylinderGeometry(12.3, 12.3, .55, 72, 1, true), x, H + .05, z);
    put(aqua, torus(12.45, .1, 96), x, H - .35, z); put(aqua, new T.TorusGeometry(14.6, .22, 8, 96).rotateX(PI / 2 + .1), x, H + 1, z);
    put(white, new T.CylinderGeometry(.12, .2, 8, 8), x, H + 6.2, z); put(aqua, new T.SphereGeometry(.45, 16, 10), x, H + 10.4, z);
    mesh(new T.SphereGeometry(4.4, 40, 12, 0, PI * 2, 0, PI / 2), glassMat(0xd8fbff, .06), x, H + 2.1, z);
    const cab = dyn(mesh(new T.CapsuleGeometry(.6, 1.2, 6, 16), white, x + 1.95, TY + 3, z));
    ups.push((dt, t) => { cab.position.y = TY + 20 + 16.5 * Math.sin(t * .22); });
    solids.push({ x, z, w: 3.2, d: 3.2, r: 3.2, y0: TY - 3, top: H + 2.6 }, { x, z, w: 12.8, d: 12.8, r: 12.8, y0: H - 2.6, top: H + 2.6 });
  }
  const t2 = tower(66, 140, 5, 5, 5, 12, { sh: u => 1 - .35 * u, moat: true });
  put(white, new T.CylinderGeometry(.1, .55, 12, 10), 66, t2 + 6, 140); put(aqua, new T.SphereGeometry(.45, 16, 10), 66, t2 + 12.3, 140);
  [3, 6.5].forEach((h, i) => put(aqua, new T.TorusGeometry(2.4 - i * .8, .12, 6, 40).rotateX(PI / 2), 66, t2 + h, 140));
  domeHouse(76, 172, 7, true);
  {
    const cx = 48, cz = 124, th = PI + .37, T3 = [[10, 2], [7.4, 2], [4.8, 2]];   // les chutes regardent le lac
    put(waterM, ring(10.6, 13.4, 80), cx, TY + .1, cz); put(white, torus(13.45, .3, 96), cx, TY + .16, cz);
    let y = TY;
    T3.forEach(([R, nf], i) => {
      const top = tower(cx, cz, R, R, R, nf, { y, y0: i ? y - .44 : y - 3, roof: 'pool', inner: T3[i + 1] ? T3[i + 1][0] : 0 }), yl = i ? y + .01 : TY + .1;
      put(fallM, fallG(R + 1.02, R + 1.3, top - yl, th - .8, 1.6), cx, (top + yl) / 2, cz);
      y = top;
    });
    for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI; jet(cx, y + .6, cz, Math.cos(a) * 1.1, 7.5, Math.sin(a) * 1.1, y + .45, 36); }
  }
  // au sud : un long immeuble de verre à toit planté, une maison à coupole, une tour blanche qui vrille à douves
  const t4 = tower(0, 192, 22, 6, 5.5, 4); [-15, -5, 5, 15].forEach(x => trees.push([x, t4, 192, .7]));
  domeHouse(-38, 186, 6); tower(36, 188, 6, 4.5, 4.5, 9, { st: 0, tw: -.1, moat: true });

  // ===== les bâtiments fantaisistes =====
  // la tour à bulles : un mât blanc, des bulles de verre habitées (plancher blanc, canapé vert, plante) accrochées en spirale par
  // des bras, une perle verte au sommet
  {
    const x = -60, z = 184, y0 = Math.max(TY, ground(x, z)) - .3, top = y0 + 42, mr = h => 1.4 - .65 * h / 42;
    put(white, slabG(3.2, 3.2, 3.2, 1.6), x, y0 - 1.3, z); put(aqua, torus(3.3, .1, 48), x, y0 + .32, z);
    put(white, new T.CylinderGeometry(mr(42), mr(0), 42, 20), x, y0 + 21, z);
    for (let h = 6; h < 42; h += 6) put(aqua, torus(mr(h) + .04, .08, 24), x, y0 + h, z);
    const P = [[4.4, 8.5, .4], [3.6, 15, 2.6], [4.8, 21.5, 4.7], [3.3, 28, 7], [4, 33.5, 9.1], [3, 39, 11.4]];
    const pg = new T.SphereGeometry(1, 40, 24); pg.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(P.length).map(Math.random), 1));
    const pods = new T.InstancedMesh(pg, glassMat(0xd8fbff, .07), P.length); pods.frustumCulled = false; town.add(pods);
    P.forEach(([r, h, a], i) => {
      const d = r + 1.3, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = y0 + h, fy = py - r * .42, fr = Math.sqrt(r * r - (r * .42) ** 2);
      o.position.set(px, py, pz); o.rotation.set(0, 0, 0); o.scale.setScalar(r); o.updateMatrix(); pods.setMatrixAt(i, o.matrix);
      put(white, new T.CylinderGeometry(fr - .05, fr * .7, .5, 40), px, fy - .25, pz); put(aqua, torus(fr, .07, 48), px, fy + .02, pz);
      put(lime, new T.TorusGeometry(fr * .58, .34, 10, 28, 2.4).rotateX(PI / 2), px, fy + .36, pz, 1.9 - a);
      bushes.push([px + Math.cos(a) * fr * .45, fy, pz + Math.sin(a) * fr * .45, .5]);
      put(white, new T.CylinderGeometry(.24, .3, d - r + .2, 10).rotateZ(PI / 2).translate((d - r + .2) / 2 + .6, 0, 0), x, fy - .1, z, -a);
    });
    put(lime, new T.SphereGeometry(2.7, 40, 24), x, top + 2.2, z); put(white, torus(2.75, .16, 56), x, top + 2.2, z);
    put(white, new T.CylinderGeometry(.08, .12, 1.2, 8), x, top + 5.3, z); put(chrome, new T.SphereGeometry(.6, 24, 16), x, top + 6.2, z);
    solids.push({ x, z, w: 11, d: 11, r: 11, y0: y0 - 2, top: top + 6.5 });
  }
  // champignons : pied blanc évasé, chapeau vert laqué à pois blancs, lamelles blanches dessous, café vitré sous le chapeau ;
  // l'un pousse au milieu de l'étang, entre des nénuphars
  function mushroom(x, z, h, R, y0 = Math.max(TY, ground(x, z))) {
    const Hc = R * .5, cy = y0 + h, th1 = PI / 2 + .35, cap = [], n = new T.Vector3();
    for (let i = 24; i >= 0; i--) { const th = i / 24 * th1; cap.push(new T.Vector2(R * Math.sin(th) + 1e-3, Hc * Math.cos(th))); }
    put(lime, new T.LatheGeometry(cap, 72), x, cy, z);
    put(white, new T.LatheGeometry([new T.Vector2(1.5, -.55), new T.Vector2(R * .72, -Hc * .38), cap[0]], 72), x, cy, z);
    put(white, new T.LatheGeometry([[2.9, 0], [2.3, .25], [1.5, 1.6], [1.3, h * .55], [1.6, h - 1.2], [2.4, h - .3], [1.4, h]].map(([a, b]) => new T.Vector2(a, b)), 32), x, y0, z);
    const dot = new T.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI / 2).scale(1, .3, 1), N = Math.round(R * 2.6);
    for (let k = 0; k < N; k++) {
      const th = .2 + 1.15 * Math.sqrt((k + .5) / N), ph = k * 2.4, s = R * .085 * rnd(.7, 1.3);
      n.set(Math.sin(th) * Math.cos(ph) / R, Math.cos(th) / Hc, Math.sin(th) * Math.sin(ph) / R).normalize();
      putQ(white, dot.clone().scale(s, s, s), x + R * Math.sin(th) * Math.cos(ph), cy + Hc * Math.cos(th), z + R * Math.sin(th) * Math.sin(ph), n);
    }
    put(pane, new T.CylinderGeometry(R * .5, R * .5, 2.4, 48, 1, true), x, cy - 2.05, z);
    put(white, new T.CylinderGeometry(R * .52, R * .5, .35, 48), x, cy - 3.4, z); put(aqua, torus(R * .52, .08, 64), x, cy - 3.22, z);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + .4; put(lime, new T.SphereGeometry(.55, 16, 10).scale(1, .6, 1), x + Math.cos(a) * R * .36, cy - 2.95, z + Math.sin(a) * R * .36); }
    solids.push({ x, z, w: 2.6, d: 2.6, r: 2.6, y0: y0 - 3, top: cy - 3.4 }, { x, z, w: R + .3, d: R + .3, r: R + .3, y0: cy - 3.7, top: cy + Hc });
  }
  mushroom(84, 140, 17, 7.5);
  mushroom(88, 201, 14, 6.5, -1.2); rings.push(new T.Vector3(88, 201, 3.2));
  [[80.5, 196, 1.3], [94, 207, 1.6], [83, 209, 1.1], [97, 196, 1.2]].forEach(([x, z, r]) => put(lime, new T.CylinderGeometry(r, r, .06, 28, 1, false, .3, 2 * PI - .5), x, .04, z));
  // la tour au toboggan : une tour ronde de verre bleu, un tube de verre qui s'enroule deux fois et demie autour d'elle jusqu'au
  // bassin du pied, l'eau qui file dedans, des cerceaux blancs qui le tiennent
  {
    const x = -90, z = 136, y = Math.max(TY, ground(x, z)), top = tower(x, z, 4.5, 4.5, 4.5, 6), Rh = 8.2, a0 = -PI / 2, yA = top - 1.2, yB = y + 1.2, pts = [];
    for (let i = 0; i <= 200; i++) { const u = i / 200, a = a0 + u * 5 * PI; pts.push(new T.Vector3(x + Math.cos(a) * Rh, yA + (yB - yA) * u, z + Math.sin(a) * Rh)); }
    for (let i = 1; i <= 4; i++) pts.push(new T.Vector3(x - i * 1.8, yB - i * .15, z + Rh));   // la sortie, droit vers le bassin
    const C = new T.CatmullRomCurve3(pts), L = C.getLength(), M = Math.ceil(L / .8), pos = [], nor = [], uv = [], idx = [], side = new T.Vector3();
    mesh(new T.TubeGeometry(C, M, 1.05, 16, false), glassMat(0xbff4ff, .1), 0, 0, 0);
    for (let i = 0; i <= M; i++) {
      const p = C.getPointAt(i / M), tg = C.getTangentAt(i / M); side.crossVectors(tg, UP).normalize();
      [-.66, .66].forEach((s, j) => { pos.push(p.x + side.x * s, p.y - .74, p.z + side.z * s); nor.push(0, 1, 0); uv.push(i / M * L, j); });
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
      if (i % 4 === 0) putQ(white, new T.TorusGeometry(1.14, .09, 6, 28).rotateX(PI / 2), p.x, p.y, p.z, tg);
    }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); wg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); wg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); wg.setIndex(idx);
    put(slideW, wg);
    for (let k = 0; k < 10; k++) { const a = a0 + k * PI / 2, yy = yA + (yB - yA) * k / 10 - 1.15; put(white, new T.CylinderGeometry(.16, .16, Rh - 5.2, 8).rotateZ(PI / 2).translate((Rh + 5.2) / 2, 0, 0), x, yy, z, -a); }
    const bx = x - 9.6, bz = z + Rh;
    put(white, new T.CylinderGeometry(3.9, 4.1, .9, 48), bx, y - .1, bz); put(waterM, disc(3.5, 48), bx, y + .37, bz); put(white, torus(3.7, .3, 56), bx, y + .4, bz);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI; jet(bx + Math.cos(a) * 3.3, y + .5, bz + Math.sin(a) * 3.3, -Math.cos(a) * .8, 3.2, -Math.sin(a) * .8, y + .4, 24); }
    solids.push({ x, z, w: Rh + 1.3, d: Rh + 1.3, r: Rh + 1.3, y0: y - 3, top: top + .5 }, { x: bx, z: bz, w: 4.2, d: 4.2, r: 4.2, y0: y - 3, top: y + .9 });
  }
  // dans le jardin à l'est de la maison : une grosse boule de chrome sur un socle, deux anneaux aqua qui tournent autour
  {
    const x = 32, z = 150, y = TY + 1.4;
    put(white, new T.CylinderGeometry(1.2, 2, 1.4, 32), x, TY + .7, z); put(aqua, torus(1.25, .08, 32), x, y, z);
    put(chrome, new T.SphereGeometry(2.6, 48, 32), x, y + 2.6, z);
    [[3.8, .5, .35], [4.5, -.6, -.25]].forEach(([r, tilt, sp]) => {
      const g = dyn(new T.Group()), k = new T.Group(); g.position.set(x, y + 2.6, z); k.rotation.x = tilt; g.add(k); k.add(new T.Mesh(torus(r, .12, 80), aqua)); town.add(g);
      ups.push(dt => { g.rotation.y += dt * sp; });
    });
    solids.push({ x, z, w: 4.8, d: 4.8, r: 4.8, y0: TY - 2, top: y + 5.4 });
  }
  // sur les collines, de grandes serres organiques (le treillis blanc aux mailles de bulles, le verre vert) qui sortent du relief,
  // des arbres dedans
  DOMES.forEach(([x, z, R]) => {
    let lo = 1e9; for (let a = 0; a < 2 * PI; a += .2) lo = Math.min(lo, ground(x + Math.cos(a) * R, z + Math.sin(a) * R));
    const c = new T.Vector3(x, lo - .6, z);
    mesh(new T.SphereGeometry(R, 96, 36, 0, PI * 2, 0, PI / 2), lattice(c, R, { mode: 3, tint: GREEN }), c.x, c.y, c.z);
    for (let k = 0; k < R / 2.5; k++) { const a = rnd(0, 2 * PI), r = rnd(2, R * .62), tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; trees.push([tx, ground(tx, tz), tz, rnd(1.1, 1.7)]); }
    shells.push({ c, R });
  });
  // ===== monuments : très grands et exotiques, autour du lac, visibles de la terrasse et de partout ; ils ne comptent pas pour
  // l'altitude des vols au-dessus de la ville (far) =====
  const [LW, LT, LP, LD] = LANDMARKS, far = () => { solids[solids.length - 1].far = true; };
  const rockM = detail(new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), 'bark');
  // une façade de révolution (P : [rayon, hauteur] de bas en haut, N pièces au tour) pour les tours courbes
  const latheFac = (P, N, y0, st = 1) => {
    const pos = [], nor = [], fb = [], idx = [], M = 64;
    P.forEach(([r, y], j) => {
      const [r0, h0] = P[Math.max(j - 1, 0)], [r1, h1] = P[Math.min(j + 1, P.length - 1)], nr = h1 - h0, ny = r0 - r1, l = Math.hypot(nr, ny) || 1;
      for (let i = 0; i <= M; i++) {
        const a = i / M * 2 * PI, c = Math.cos(a), s = Math.sin(a), k = j * (M + 1) + i;
        pos.push(r * c, y, r * s); nor.push(c * nr / l, ny / l, s * nr / l); fb.push(a * r, y0, 2 * PI * r / N, st);
        if (j && i) idx.push(k - M - 2, k - 1, k, k - M - 2, k, k - M - 1);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('fb', new T.Float32BufferAttribute(fb, 4));
    g.setIndex(idx); return g;
  };
  const mist = (x, y, z, n = 6) => { for (let k = 0; k < n; k++) { const a = k / n * 2 * PI; jet(x, y, z, Math.cos(a) * rnd(1, 2.2), rnd(2.5, 4.5), Math.sin(a) * rnd(1, 2.2), y - .2, 30); } };

  // 1. une île qui flotte au-dessus du lac : cône de roche, pelouse, une maison à coupole, un étang dont l'eau tombe en deux
  // cascades de 37 m jusqu'au lac (du côté de la terrasse)
  {
    const x = -58, z = -42, y = 38, R = 17;
    const rock = new T.LatheGeometry([[R - .2, 0], [R + .7, -1.3], [R - .4, -3.2], [R * .8, -6], [R * .62, -10], [R * .44, -15], [R * .25, -20], [R * .1, -25], [0, -27.5]].map(([a, b]) => new T.Vector2(a, b)), 48);
    const rp = rock.attributes.position, rc = [];
    for (let i = 0; i < rp.count; i++) {
      const px = rp.getX(i), py = rp.getY(i), pz = rp.getZ(i), a = Math.atan2(pz, px), k = 1 + .2 * Math.sin(a * 7 + py * .45) * Math.cos(a * 3 - py * .3) * Math.min(1, -py / 2), e = Math.min(1, -py / 5);
      rp.setXYZ(i, px * k, py, pz * k); rc.push(.6 + .2 * e, .46 + .27 * e, .3 + .36 * e);   // terre brune sous l'herbe, pierre claire dessous
    }
    rock.setAttribute('color', new T.Float32BufferAttribute(rc, 3)); rock.computeVertexNormals();
    put(rockM, rock, x, y, z); put(lawnM, disc(R + .2, 64), x, y + .03, z);
    const t = tower(x - 4, z - 4, 5.5, 5.5, 5.5, 1, { st: 0, y: y + .05, y0: y }), c = new T.Vector3(x - 4, t, z - 4);
    mesh(new T.SphereGeometry(5.1, 48, 20, 0, PI * 2, 0, PI / 2), lattice(c, 5.1, { mode: 3, tint: GREEN }), c.x, c.y, c.z); put(white, torus(5.1, .35, 64), c.x, c.y + .12, c.z);
    put(waterM, disc(4.2, 40), x + 6, y + .12, z + 7); put(white, torus(4.35, .28, 56), x + 6, y + .2, z + 7);
    for (let k = 0; k < 9; k++) { const a = rnd(0, 2 * PI), r = rnd(9, R - 2.5), tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; if (Math.hypot(tx - x - 6, tz - z - 7) > 6) trees.push([tx, y, tz, rnd(.8, 1.2)]); }
    for (let a = 0; a < 2 * PI; a += .42) bushes.push([x + Math.cos(a) * (R - 1.2), y, z + Math.sin(a) * (R - 1.2), rnd(.6, 1)]);
    [[.05, .32], [.55, .22]].forEach(([th0, th]) => {   // θ du cylindre : x = r sin θ, z = r cos θ
      put(fallM, fallG(R + .9, R + 2.2, y - .1, th0, th), x, y / 2, z);
      const a = th0 + th / 2, fx = x + Math.sin(a) * (R + 2.2), fz = z + Math.cos(a) * (R + 2.2);
      mist(fx, .2, fz, 8); if (rings.length < 16) rings.push(new T.Vector3(fx, fz, 3));
    });
    solids.push({ x, z, w: R, d: R, r: R, y0: y - 27, top: y + .5 }); far();
  }

  // 2. une grande roue de 64 m tournée vers la terrasse : jante double, rayons, nacelles de verre, pieds en A
  {
    const [x, z] = LW, gy = ground(x, z), R = 30, hy = gy + R + 5, ry = Math.atan2(-x, 130 - z);
    const fr = new T.Group(); fr.position.set(x, hy, z); fr.rotation.y = ry; G.add(fr);
    const spin = dyn(new T.Group()); fr.add(spin);
    const spokes = [];
    for (let k = 0; k < 24; k++) spokes.push(new T.CylinderGeometry(.1, .1, R, 5).translate(0, R / 2, 0).rotateZ(k / 24 * 2 * PI).translate(0, 0, (k % 2 ? 1 : -1) * 1.1));
    [-1.3, 1.3].forEach(s => spokes.push(new T.TorusGeometry(R, .45, 10, 120).translate(0, 0, s)));
    spokes.push(new T.CylinderGeometry(2.2, 2.2, 4, 32).rotateX(PI / 2));
    spin.add(new T.Mesh(kit.merge(spokes, ['position', 'normal']), white), new T.Mesh(new T.TorusGeometry(R - 1.6, .16, 6, 120), aqua));
    const cab = new T.SphereGeometry(2.3, 24, 16), cabM = glassMat(0xbfefff, .12), belt = new T.TorusGeometry(2.32, .12, 6, 32).rotateX(PI / 2);
    for (let k = 0; k < 18; k++) { const a = k / 18 * 2 * PI, m = new T.Mesh(cab, cabM); m.position.set(Math.cos(a) * (R + 1.4), Math.sin(a) * (R + 1.4), 0); m.add(new T.Mesh(belt, white)); spin.add(m); }
    ups.push(dt => { spin.rotation.z += dt * .035; spin.children.forEach(m => { if (m.geometry === cab) m.rotation.z = -spin.rotation.z; }); });
    // les pieds : quatre jambes du sol au moyeu, de part et d'autre
    const leg = (bx, bz, s) => { const b = new T.Vector3(bx, gy - .5, bz), h = new T.Vector3(x, hy, z).addScaledVector(new T.Vector3(Math.sin(ry), 0, Math.cos(ry)), s * 2.6), n = h.clone().sub(b), L = n.length();
      putQ(white, new T.CylinderGeometry(.55, .95, L, 16).translate(0, L / 2, 0), b.x, b.y, b.z, n.normalize()); };
    [-1, 1].forEach(s => [-1, 1].forEach(u => { const ax = Math.cos(ry) * u * 16 + Math.sin(ry) * s * 7, az = -Math.sin(ry) * u * 16 + Math.cos(ry) * s * 7; leg(x + ax, z + az, s); }));
    put(white, new T.CylinderGeometry(.9, .9, 7, 24).rotateX(PI / 2), x, hy, z, ry);
    put(white, slabG(22, 9, 4, 1.2), x, gy - .7, z, ry); put(aqua, slabG(22.1, 9.1, 4.1, .06), x, gy + .45, z, ry);
    solids.push({ x, z, w: 13, d: 13, r: 13, y0: gy - 2, top: hy + R + 3.5, noLand: true }); far();
  }

  // 3. une tour-forêt vrillée de 130 m (plus l'aiguille) : verre bleu, chaque étage tourné un peu plus, des arbres sur des balcons
  // qui tournent avec elle
  {
    const [x, z] = LT, nf = 36, tw = .045, sh = u => 1.08 - .32 * u + .14 * Math.sin(u * PI), y = Math.max(TY, ground(x, z));
    const top = tower(x, z, 9, 9, 3.5, nf, { tw, sh, moat: true }); far();
    for (let f = 2; f < nf; f++) {
      const s = sh((f + .5) / nf), a = tw * f, d = 7.97 * s + 1.1, fy = y + f * FH;   // juste au-delà de l'angle arrondi
      [f % 2 ? [1, 1] : [-1, 1], f % 2 ? [-1, -1] : [1, -1]].forEach(([u, v]) => {
        const lx = u * d, lz = v * d, px = x + lx * Math.cos(a) + lz * Math.sin(a), pz = z - lx * Math.sin(a) + lz * Math.cos(a);
        put(white, new T.CylinderGeometry(2, 1.6, .6, 24), px, fy - .1, pz); put(lawnM, disc(1.85, 24), px, fy + .21, pz);
        trees.push([px, fy + .25, pz, rnd(.42, .55)]);
      });
    }
    put(white, new T.CylinderGeometry(.15, 1.1, 26, 16).translate(0, 13, 0), x, top, z);
    [4, 9, 14].forEach((h, i) => put(aqua, torus(2.4 - i * .6, .12, 40), x, top + h, z));
    mesh(new T.SphereGeometry(.9, 20, 12), orbM, x, top + 26.6, z);
  }

  // 4. une piscine dans le ciel : un plateau rond posé sur trois tours vrillées, un bassin, un jardin au milieu, et une cascade de
  // 70 m qui tombe du bord vers le lac dans un bassin en anneau au pied
  {
    const [cx, cz] = LP, nf = 19, a0 = rnd(0, 2), sites = [0, 1, 2].map(k => [cx + Math.cos(a0 + k * 2.094) * 13, cz + Math.sin(a0 + k * 2.094) * 13]);
    let gmax = -1e9, gmin = 1e9;
    for (let a = 0; a < 2 * PI; a += .3) for (const r of [0, 10, 20, 31]) { const h = ground(cx + Math.cos(a) * r, cz + Math.sin(a) * r); gmax = Math.max(gmax, h); gmin = Math.min(gmin, h); }
    const y = gmax + .3;
    let deck = 0;
    sites.forEach(([sx, sz]) => { deck = tower(sx, sz, 6, 5, 2.8, nf, { tw: .03, sh: u => .85 + .35 * u * u, roof: 'none', y, y0: gmin - 1 }); far(); });
    put(white, new T.CylinderGeometry(27, 23, 2.6, 96).translate(0, -1.3, 0), cx, deck + .6, cz);
    put(aqua, new T.CylinderGeometry(27.06, 27.06, .1, 96), cx, deck + .55, cz);
    put(waterM, ring(7, 26.2, 96), cx, deck + .75, cz); put(white, torus(26.5, .3, 120), cx, deck + .8, cz);
    put(pane, new T.CylinderGeometry(26.9, 26.9, 1.2, 96, 1, true), cx, deck + 1.4, cz);
    put(white, new T.CylinderGeometry(7, 7.2, 1.4, 48), cx, deck + .7, cz); put(lawnM, disc(6.8, 48), cx, deck + 1.42, cz);
    [0, 2.1, 4.2].forEach(a => trees.push([cx + Math.cos(a) * 3.6, deck + 1.42, cz + Math.sin(a) * 3.6, rnd(.8, 1)]));
    // la cascade, du côté du lac
    const az = Math.atan2(-cz, -cx), th0 = PI / 2 - az - .5, H = deck + .75 - y;
    put(fallM, fallG(27.2, 27.4, H, th0, 1), cx, y + H / 2, cz);
    put(white, disc(31.4, 96), cx, y + .02, cz); put(waterM, ring(19.5, 31, 96), cx, y + .1, cz); [19.5, 31].forEach(R => put(white, torus(R, .3, 120), cx, y + .18, cz));
    put(white, new T.CylinderGeometry(31.4, 31.4, y - gmin + 1, 96, 1, true).translate(0, -(y - gmin + 1) / 2, 0), cx, y + .1, cz);
    for (let k = 0; k < 4; k++) { const a = PI / 2 - th0 - k * .25 - .12; mist(cx + Math.cos(a) * 27.4, y + .2, cz + Math.sin(a) * 27.4, 5); }
    solids.push({ x: cx, z: cz, w: 27.2, d: 27.2, r: 27.2, y0: deck - 2.2, top: deck + .5 }); far();
  }

  // 5. une tour en goutte d'eau de 96 m : verre bleu sur toute la courbe, deux nervures blanches en spirale, une aiguille, un
  // bassin rond avec des jets qui l'arrosent
  {
    const [x, z] = LD, H = 96, R = 17, y = Math.max(TY, ground(x, z)), P = [];
    for (let i = 0; i <= 40; i++) { const s = .02 + .95 * Math.pow(i / 40, 1.15); P.push([Math.max(.35, R / .325 * Math.sqrt(s) * Math.pow(1 - s, 1.5)), s * H]); }
    put(facM, latheFac(P, 22, y), x, y, z);
    put(white, slabG(P[0][0] + 1.2, P[0][0] + 1.2, P[0][0] + 1.2, 1.4), x, y - 1.2, z);
    [0, PI].forEach(o0 => {
      const pts = P.map(([r, h], i) => { const a = o0 + i / P.length * 3 * PI; return new T.Vector3(x + Math.cos(a) * (r + .35), y + h, z + Math.sin(a) * (r + .35)); });
      put(white, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, .38, 8, false));
    });
    const tip = y + P[P.length - 1][1];
    put(white, new T.CylinderGeometry(.08, .5, 16, 12).translate(0, 8, 0), x, tip - .5, z); mesh(new T.SphereGeometry(.7, 20, 12), orbM, x, tip + 15.8, z);
    const r0 = P[0][0] + 1.4;
    put(waterM, ring(r0, r0 + 9, 80), x, y + .08, z); [r0, r0 + 9].forEach(Rr => put(white, torus(Rr, .25, 96), x, y + .15, z));
    for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI; jet(x + Math.cos(a) * (r0 + 8.6), y + .3, z + Math.sin(a) * (r0 + 8.6), -Math.cos(a) * 3.2, 7.5, -Math.sin(a) * 3.2, y + .1, 40); }
    solids.push({ x, z, w: R + 1, d: R + 1, r: R + 1, y0: y - 3, top: y + H, noLand: true }); far();
  }

  // passerelles de verre entre les tours
  skyBridge([-19.6, 152], [-49.5, 158.5], TY + 8 * FH + .12);
  skyBridge([64.5, 143.6], [57, 161.6], TY + 5 * FH + .12);
  skyBridge([-60.5, 162.6], [-71.5, 168.2], TY + 4 * FH + .12);
  // le canal en anneau autour de la maison : ruban d'eau, margelles blanches, quatre petits ponts en arc
  const canal = ribbon([...Array(24)].map((_, i) => [HX + Math.cos(i / 24 * 2 * PI) * 44, HZ + Math.sin(i / 24 * 2 * PI) * 32]), 5, true, () => TY + .1, waterM);
  [-2.75, 2.75].forEach(s => along(canal, s, TY + .22, .3));
  [[HX + 44, HZ, PI / 2], [HX - 44, HZ, PI / 2], [HX, HZ + 32, 0], [HX, HZ - 32, 0]].forEach(([x, z, ry]) => archBridge(x, TY + .15, z, ry, 10, .42));
  // allées : la promenade du bord de l'eau, deux rues ; une place ronde devant la terrasse, fontaine et dix jets qui s'y croisent
  const prom = ribbon([[-104, 126], [-72, 112], [-36, 105], [0, 102], [36, 105], [72, 112], [104, 126]], 3.4);
  ribbon([[-46.5, 150], [-62, 146], [-84, 150]], 2.6); ribbon([[46.5, 150], [62, 151], [86, 154]], 2.6);
  lampsAlong(prom, 3.4, 15); lampsAlong(canal, 6.4, 17);
  {
    const y = ground(0, 109) + .1, pz = 109;
    put(white, disc(6.5), 0, y + .04, pz); put(leather, ring(6.5, 7, 48), 0, y + .03, pz); fountain(0, y, pz);
    for (let k = 0; k < 10; k++) { const a = k / 10 * 2 * PI; put(white, new T.SphereGeometry(.28, 12, 8, 0, PI * 2, 0, PI / 2), Math.cos(a) * 5.6, y + .05, pz + Math.sin(a) * 5.6); jet(Math.cos(a) * 5.6, y + .3, pz + Math.sin(a) * 5.6, -Math.cos(a) * 3.4, 5.2, -Math.sin(a) * 3.4, y + .6); }
    solids.push({ x: 0, z: pz, w: 2.6, d: 2.6, r: 2.6, y0: y - 1, top: y + 2.2 });
    [-.75, .75].forEach(da => put(chrome, new T.SphereGeometry(.85, 32, 20), Math.cos(PI / 2 + da) * 8.4, y + .85, pz + Math.sin(PI / 2 + da) * 8.4));   // deux boules de chrome
  }
  // le monorail : une boucle blanche sur pylônes autour de la ville, trois voitures en gélule à bandeau bleu
  const rail = [...Array(48)].map((_, i) => { const a = i / 48 * PI * 2, x = Math.cos(a) * 100, z = 152 + Math.sin(a) * 54; return new T.Vector3(x, Math.max(30, ground(x, z) + 9), z); });
  const track = new T.CatmullRomCurve3(rail, true), TL = track.getLength();
  put(white, new T.TubeGeometry(track, 320, .55, 10, true)); put(aqua, new T.TubeGeometry(track, 320, .12, 6, true), 0, -.55, 0);
  rail.forEach((p, i) => { const g = ground(p.x, p.z); if (i % 4 || g < .5 || (Math.abs(p.x - HX) < 30 && p.z < HZ - 15)) return; put(white, new T.CylinderGeometry(.45, .75, p.y - g, 10), p.x, (p.y + g) / 2, p.z); });
  const carG = new T.CapsuleGeometry(1.15, 5, 6, 16).rotateX(PI / 2), bandG = new T.CapsuleGeometry(1.17, 5, 6, 16).rotateX(PI / 2).scale(1, .42, 1).translate(0, .25, 0);
  const cars = [0, 1, 2].map(() => { const g = dyn(new T.Group()); g.add(new T.Mesh(carG, white), new T.Mesh(bandG, blueG)); town.add(g); return g; });
  let tu = 0;
  ups.push(dt => { tu = (tu + dt * 12 / TL) % 1; cars.forEach((c, k) => { const u = (tu - k * 6.8 / TL + 1) % 1; track.getPointAt(u, c.position).y += 1.6; track.getPointAt((u + .003) % 1, tv).y += 1.6; c.lookAt(tv); }); });
  // navettes volantes : gélules blanches à verrière bleue et anneau lumineux, deux par boucle
  {
    const P6 = [[0, 150, 72, 48, 60, .19, 0], [0, 150, 72, 48, 60, .19, PI], [0, 152, 46, 30, 67, -.24, 1], [0, 152, 46, 30, 67, -.24, 1 + PI], [0, 66, 90, 28, 22, .17, 2], [0, 66, 90, 28, 22, .17, 2 + PI]];
    const pm = [new T.InstancedMesh(new T.CapsuleGeometry(1, 3, 6, 16).rotateX(PI / 2).scale(1, .62, 1), white, 6),
      new T.InstancedMesh(new T.SphereGeometry(1, 20, 10, 0, PI * 2, 0, PI / 2).scale(.78, .7, 1.3).translate(0, .4, .5), blueG, 6),
      new T.InstancedMesh(new T.TorusGeometry(1.08, .11, 6, 28).rotateX(PI / 2).translate(0, -.52, 0), aqua, 6)];
    pm.forEach(m => { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); town.add(dyn(m)); });
    ups.push((dt, t) => {
      P6.forEach(([cx, cz, rx, rz, y, w, ph], i) => {
        const a = t * w + ph, s = Math.sign(w);
        o.position.set(cx + Math.cos(a) * rx, y + Math.sin(t * .8 + i) * 1.2, cz + Math.sin(a) * rz); o.scale.setScalar(1);
        tv.set(o.position.x - Math.sin(a) * rx * s, o.position.y, o.position.z + Math.cos(a) * rz * s); o.lookAt(tv); o.updateMatrix();
        pm.forEach(m => m.setMatrixAt(i, o.matrix));
      });
      pm.forEach(m => { m.instanceMatrix.needsUpdate = true; });
    });
  }
  // arbres de la ville : hors des immeubles et de leurs douves, des allées, du canal, de la maison et de la vue sur le lac
  const sdS = (s, x, z) => { const qx = Math.abs(x - s.x) - (s.w - s.r), qz = Math.abs(z - s.z) - (s.d - s.r); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - s.r; };
  for (let k = 0, n = 0; n < 60 && k < 3000; k++) {
    const x = rnd(-100, 100), z = rnd(96, 214), h = ground(x, z);
    if (h < 2 || (Math.abs(x - HX) < 36 && z < 170) || solids.some(s => s.y0 < HY && sdS(s, x, z) < 5) || pathPts.some(([px, pz, w]) => Math.abs(px - x) < w / 2 + 2.6 && Math.abs(pz - z) < w / 2 + 2.6)) continue;
    trees.push([x, h, z, rnd(.7, 1.3)]); n++;
  }

  // ===== le lac : la grande boule et ses satellites =====
  G = lake;
  // la plateforme au bout de la jetée : dallage clair, pelouse, filet aqua au ras de l'eau
  const PZ = 20, PR = 20;
  put(white, new T.CylinderGeometry(PR, PR + .7, 6, 96), 0, DK - 3, PZ);
  put(tile, disc(12, 64), 0, DK + .01, PZ); put(white, ring(12, 12.7), 0, DK + .02, PZ); put(lawnM, ring(12.7, PR - .4, 96), 0, DK + .02, PZ);
  put(aqua, torus(PR + .62, .14, 160), 0, .45, PZ);
  pads.push([0, PZ, PR, DK]); rings.push(new T.Vector3(0, PZ, PR + .9));
  const G1 = [-29, 10, 6], G2 = [28, 8, 5], toPad = ([x, z]) => Math.atan2(z - PZ, x);
  for (let a = 0; a < 2 * PI; a += .19) if ([PI / 2, -PI / 2, toPad(G1), toPad(G2)].every(b => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) > .22)) bushes.push([Math.cos(a) * (PR - 1.4), DK, PZ + Math.sin(a) * (PR - 1.4), rnd(.9, 1.5)]);
  [.05, .45, .85, 1.2].forEach(a => trees.push([Math.cos(a) * 15.6, DK, PZ + Math.sin(a) * 15.6, rnd(.85, 1.1)]));
  [PI / 4, PI / 2 + .4, -PI / 4, -3 * PI / 4].forEach(a => lamps.push([Math.cos(a) * 12.35, DK, PZ + Math.sin(a) * 12.35]));
  // des poufs verts et une boule de chrome sur la pelouse, côté jetée
  [[1.75, 15.2], [2, 16.3], [2.2, 15]].forEach(([a, r]) => put(lime, new T.SphereGeometry(1, 24, 16).scale(.95, .55, .95), Math.cos(a) * r, DK + .45, PZ + Math.sin(a) * r));
  put(chrome, new T.SphereGeometry(.7, 32, 20), Math.cos(2.45) * 16, DK + .7, PZ + Math.sin(2.45) * 16);

  // la grande boule : à moitié posée dans le lac, pleine d'eau jusqu'au jardin. Berceau blanc à la ligne d'eau, ceinture aqua, deux
  // anneaux en orbite, jets tout autour ; on y entre par un tunnel blanc au bout d'une dalle qui part de la plateforme
  const BC = new T.Vector3(0, 18, -22), BR = 22, FY = DK, FW = 2.6, D1 = { az: PI / 2, w: 1.8, h: 4.4 };
  const big = ball(BC, BR, { door: D1, fy: FY, wl: FW, tint: [.1, .42, .84] }); big.renderOrder = 1;   // après tout ce qui est transparent dedans
  const wr = Math.sqrt(BR * BR - (BC.y - .35) ** 2);
  put(white, new T.TorusGeometry(wr + .35, .95, 14, 120).rotateX(PI / 2), BC.x, .35, BC.z); put(aqua, torus(wr + 1.35, .14, 120), BC.x, .5, BC.z);
  put(aqua, torus(BR + .1, .16, 180), BC.x, BC.y, BC.z);
  rings.push(new T.Vector3(BC.x, BC.z, wr + 1.4));
  [[26, -.34, .3, .05, white], [27.6, .3, PI / 2 + .4, -.04, leather]].forEach(([R, tilt, ry, sp, mat]) => {
    const a = dyn(new T.Group()), b = new T.Group(), c = new T.Group(); a.position.copy(BC); a.rotation.y = ry; b.rotation.x = tilt; a.add(b); b.add(c); lake.add(a);
    c.add(new T.Mesh(torus(R, .22, 200), mat)); [0, 1, 2, 3].forEach(k => { const s = new T.Mesh(new T.SphereGeometry(.6, 16, 10), aqua); s.position.set(Math.cos(k * PI / 2) * R, 0, Math.sin(k * PI / 2) * R); c.add(s); });
    ups.push(dt => { c.rotation.y += dt * sp; });
  });
  for (let k = 0; k < 20; k++) { const a = PI / 2 + .55 + k / 20 * (2 * PI - 1.1); jet(BC.x + Math.cos(a) * (wr + .6), 1.1, BC.z + Math.sin(a) * (wr + .6), Math.cos(a) * 3.6, 6.2, Math.sin(a) * 3.6, 0, 34); }
  // la dalle entre la plateforme et la porte, garde-corps de verre
  put(white, new T.BoxGeometry(5.4, 1, 8), 0, DK - .5, -2.6); rects.push([-2.7, -6.6, 2.7, 1.4, DK]);
  [-2.6, 2.6].forEach(x => { put(pane, new T.PlaneGeometry(7.4, 1.1).rotateY(PI / 2), x, DK + .55, -2.3); put(white, new T.CylinderGeometry(.06, .06, 7.4, 6).rotateX(PI / 2), x, DK + 1.12, -2.3); });
  // dedans : l'île-jardin sur l'eau de la boule, le pont vers la porte, la tour-fontaine dont l'eau retombe en rideau dans un bassin,
  // cinq arbres, des monsteras, deux bancs, des bulles qui flottent, un anneau lumineux au-dessus
  put(white, new T.CylinderGeometry(10.5, 9.6, 1.4, 72), BC.x, FY - .7, BC.z); put(lawnM, disc(10.3, 72), BC.x, FY + .01, BC.z);
  put(white, ring(5.4, 6.6, 72), BC.x, FY + .03, BC.z); put(white, new T.PlaneGeometry(2.6, 4).rotateX(-PI / 2), BC.x, FY + .03, BC.z + 8.5);
  put(waterM, disc(Math.sqrt(BR * BR - (BC.y - FW) ** 2) - .1, 96), BC.x, FW, BC.z);
  put(white, new T.BoxGeometry(3, .6, 7.2), BC.x, FY - .3, BC.z + 13.6);
  [-1.5, 1.5].forEach(x => { put(pane, new T.PlaneGeometry(5, 1.1).rotateY(PI / 2), BC.x + x, FY + .55, BC.z + 12.9); put(white, new T.CylinderGeometry(.06, .06, 5, 6).rotateX(PI / 2), BC.x + x, FY + 1.12, BC.z + 12.9); });
  put(white, new T.CylinderGeometry(.42, .62, 13.2, 24), BC.x, FY + 6.6, BC.z);
  mesh(new T.SphereGeometry(2.25, 40, 14, 0, PI * 2, PI / 2, PI / 2), glassMat(0xd8fbff, .07), BC.x, FY + 13.6, BC.z);
  put(white, torus(2.25, .14, 56), BC.x, FY + 13.6, BC.z); put(waterM, disc(2.15, 40), BC.x, FY + 13.5, BC.z);
  put(fallM, fallG(2.3, 3.05, 12.7, 0, 2 * PI, true), BC.x, FY + 13.5 - 6.35, BC.z);
  put(white, basinG.clone().scale(1.45, 1.45, 1.45), BC.x, FY, BC.z); put(waterM, disc(3.2, 48), BC.x, FY + .9, BC.z);
  const bs = [[BC.x, BC.z, 4.1]], at = (a, r) => [BC.x + Math.cos(a) * r, BC.z + Math.sin(a) * r];
  for (let k = 0; k < 5; k++) { const [x, z] = at(PI / 2 + 1.6 + k * .775, 7.9); trees.push([x, FY, z, rnd(.85, 1)]); bs.push([x, z, .9]); }
  [PI / 2 - .62, PI / 2 + .62].forEach(a => { const [x, z] = at(a, 8.3); kit.plant(x, z, 1.05, FY, lake); bs.push([x, z, .9]); });
  [PI / 2 + 1.75, PI / 2 - 1.75].forEach(a => { const [x, z] = at(a, 4.7), ry = PI / 2 - a;
    put(white, new T.BoxGeometry(1.9, .4, .5), x, FY + .2, z, ry); put(leather, new T.CapsuleGeometry(.3, 1.7, 4, 12).rotateZ(PI / 2), x, FY + .55, z, ry); bs.push([x, z, 1.1]); });
  put(white, torus(4.3, .2, 72), BC.x, FY + 17, BC.z); put(aqua, torus(3.95, .12, 72), BC.x, FY + 16.92, BC.z);
  {
    const N = 7, og = new T.SphereGeometry(1, 24, 16); og.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(N).map(Math.random), 1));
    const orbs = new T.InstancedMesh(og, bubbleMat(), N), q = [...Array(N)].map((_, i) => [rnd(0, 6.3), rnd(4.5, 9), rnd(6, 14), rnd(.4, 1), rnd(0, 6)]);
    orbs.frustumCulled = false; orbs.instanceMatrix.setUsage(T.DynamicDrawUsage); lake.add(orbs);
    ups.push((dt, t) => { q.forEach(([a, r, h, s, ph], i) => { o.position.set(BC.x + Math.cos(a + t * .05) * r, FY + h + Math.sin(t * .6 + ph) * .6, BC.z + Math.sin(a + t * .05) * r); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); orbs.setMatrixAt(i, o.matrix); }); orbs.instanceMatrix.needsUpdate = true; });
  }
  const room = (c, R, fy, walkR, door, m, sol, look) => {
    const d = new T.Vector3(Math.cos(door.az), 0, Math.sin(door.az)), y = fy + 1.7;
    rooms.push({ c, R, fy, walkR, door, mesh: m, solids: sol, out: c.clone().addScaledVector(d, Math.max(Math.sqrt(R * R - (fy - c.y) ** 2), R) + 4).setY(y), inn: c.clone().addScaledVector(d, walkR - .6).setY(y), look });
  };
  room(BC, BR, FY, 9.6, D1, big, bs, new T.Vector3(BC.x, FY + 4.5, BC.z));
  // le salon d'eau sur la plateforme : sol clair, bassin, deux canapés courbes aqua, anneau lumineux, plantes ; porte vers l'est
  const SB = new T.Vector3(-9, DK + 3, 22), D2 = { az: 0, w: 2, h: 3.9 };
  const sbm = ball(SB, 8, { door: D2, fy: DK, tint: [.12, .5, .86] });
  put(tile, disc(7.35, 64), SB.x, DK + .06, SB.z); put(white, torus(1.9, .2, 48), SB.x, DK + .16, SB.z); put(waterM, disc(1.85), SB.x, DK + .13, SB.z);
  const s2 = [[SB.x, SB.z, 2.4]], at2 = (a, r) => [SB.x + Math.cos(a) * r, SB.z + Math.sin(a) * r];
  [PI / 2, -PI / 2].forEach(a => {
    put(leather, new T.TorusGeometry(4.6, .55, 12, 48, 1.5).rotateX(PI / 2).scale(1, .7, 1), SB.x, DK + .45, SB.z, .75 - a);
    put(white, new T.TorusGeometry(5.2, .4, 12, 48, 1.5).rotateX(PI / 2).scale(1, 1.6, 1), SB.x, DK + .7, SB.z, .75 - a);
    [-.6, -.2, .2, .6].forEach(k => { const [x, z] = at2(a + k, 4.7); s2.push([x, z, 1.1]); });
  });
  put(aqua, torus(2, .12, 48), SB.x, DK + 5.2, SB.z);
  [PI - .5, PI + .5].forEach(a => { const [x, z] = at2(a, 5.1); kit.plant(x, z, .95, DK, lake); s2.push([x, z, .9]); });
  room(SB, 8, DK, 6.2, D2, sbm, s2, new T.Vector3(SB.x - 4, DK + 2.4, SB.z));
  rooms.forEach(rm => hits.push({ obj: rm.mesh, fn: () => { if (roomAt(where()) !== rm) visit(rm.out.clone(), rm.inn.clone(), rm.look.clone()); } }));

  // la jetée : de la plateforme à la promenade, une passerelle blanche en pente douce sur pilotis, garde-corps de verre, filets aqua
  const PZ0 = PZ + PR - .4, PZ1 = 101, Y1 = ground(0, PZ1) + .15, deckY = z => { const u = Math.min(1, Math.max(0, (z - PZ0) / (PZ1 - PZ0))); return DK + (Y1 - DK) * u * u * (3 - 2 * u); };
  {
    const zs = []; for (let z = PZ0; z < PZ1; z += 1.5) zs.push(z); zs.push(PZ1);
    const s = new T.Shape(); zs.forEach((z, i) => i ? s.lineTo(z, deckY(z)) : s.moveTo(z, deckY(z))); zs.slice().reverse().forEach(z => s.lineTo(z, deckY(z) - .7));
    put(white, new T.ExtrudeGeometry(s, { depth: 4, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -2).rotateY(-PI / 2));
    const C = new T.CatmullRomCurve3(zs.map(z => new T.Vector3(0, 0, z)));
    [-1, 1].forEach(sd => {
      along(C, sd * 1.96, p => deckY(p.z) + .03, .055, aqua, false); along(C, sd * 1.82, p => deckY(p.z) + 1.12, .06, white, false);
      const pos = [], idx = []; zs.forEach((z, i) => { pos.push(sd * 1.82, deckY(z), z, sd * 1.82, deckY(z) + 1.1, z); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, k) => k % 3 === 0 ? sd : 0), 3)); g.setIndex(idx); put(pane, g);
    });
    for (let z = PZ0 + 4, k = 0; z < PZ1 - 6; z += 8, k++) {
      const y = deckY(z) - .7; if (ground(0, z) > y - 1) continue;
      [-1.3, 1.3].forEach(x => put(white, new T.CylinderGeometry(.42, .55, y + 3, 14), x, (y - 3) / 2, z)); put(aqua, torus(1.85, .1, 48), 0, .4, z);
      if (k % 2 && rings.length < 13) rings.push(new T.Vector3(0, z, 1.9));
      lamps.push([(z % 16 < 8 ? -1 : 1) * 1.6, deckY(z), z]);
    }
  }
  // deux îles reliées à la plateforme par des ponts en arc : la serre (une boule de verre pleine de plantes) et une fontaine
  pad(...G1, DK); pad(...G2, DK);
  [G1, G2].forEach(([x, z, r]) => { const dx = x, dz = z - PZ, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, a = PR - .5, b = L - r + .5, m = (a + b) / 2, half = (b - a) / 2 + .4;
    archBridge(ux * m, DK - .02, PZ + uz * m, Math.atan2(ux, uz), half / Math.sin(.3), .3); });
  ball(new T.Vector3(G1[0], DK + 2.75, G1[1]), 5, { tint: [.12, .55, .72] });
  trees.push([G1[0], DK, G1[1], .55]); for (let k = 0; k < 7; k++) { const a = k / 7 * 2 * PI; bushes.push([G1[0] + Math.cos(a) * 2.7, DK, G1[1] + Math.sin(a) * 2.7, rnd(.6, .9)]); }
  fountain(G2[0], DK, G2[1]); for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI; jet(G2[0], DK + 2.2, G2[1], Math.cos(a) * 1.1, 5.6, Math.sin(a) * 1.1, DK + .62, 34); }
  [[-3.4, 1.4], [3.2, -2.2], [.4, 3.6]].forEach(([x, z]) => bushes.push([G2[0] + x, DK, G2[1] + z, rnd(.8, 1.2)]));
  // nénuphars au nord : arbres et buissons
  [[-16, -50, 4], [17, -52, 4.5]].forEach(([x, z, r]) => { pad(x, z, r, .6); trees.push([x, .6, z, .8]); for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * PI + .3; bushes.push([x + Math.cos(a) * (r - 1.2), .6, z + Math.sin(a) * (r - 1.2), rnd(.7, 1)]); } });
  // la boule sur sa tige, avec un anneau incliné et une perle de verre dedans
  pad(-40, -16, 4.5, .6);
  put(white, new T.CylinderGeometry(.55, 1.1, 12.8, 16), -40, 7, -16); ball(new T.Vector3(-40, 18, -16), 5, { tint: [.05, .5, .8] });
  put(aqua, new T.TorusGeometry(6.4, .16, 8, 80).rotateX(PI / 2 + .35), -40, 18, -16); mesh(new T.SphereGeometry(2.2, 32, 18), glassMat(0xc8f6ff, .1), -40, 18, -16);
  solids.push({ x: -40, z: -16, w: 1.6, d: 1.6, r: 1.6, y0: -2, top: 13, noLand: true });
  // l'aquarium : une boule presque pleine d'eau posée dans son berceau, des poissons qui tournent dedans
  const AQ = new T.Vector3(36, 3, -18);
  ball(AQ, 5.5, { wl: AQ.y + 3.2, tint: [.05, .55, .85] });
  put(white, new T.TorusGeometry(4.95, .55, 12, 64).rotateX(PI / 2), AQ.x, .3, AQ.z); rings.push(new T.Vector3(AQ.x, AQ.z, 5.6));
  {
    const tail = new T.BufferGeometry(); tail.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, -2, .7, 0, -2, -.7, 0], 3)); tail.computeVertexNormals();
    const body = new T.SphereGeometry(1, 12, 8).scale(1.3, .75, .42), NF = 12, cols = [0xff8a1a, 0xffcf2a, 0x1fa0ff, 0xff5fa8, 0x47e06b], cc = new T.Color();
    const fish = new T.InstancedMesh(kit.merge([body, tail], ['position', 'normal']), new T.MeshStandardMaterial({ roughness: .3, side: T.DoubleSide, emissive: 0x112233 }), NF);
    const F = [...Array(NF)].map((_, i) => { fish.setColorAt(i, cc.setHex(cols[i % 5])); return [rnd(1.2, 3.8), rnd(-2.2, 2.4), rnd(.4, .9) * (i % 2 ? 1 : -1), rnd(0, 6.3)]; });
    fish.frustumCulled = false; fish.instanceMatrix.setUsage(T.DynamicDrawUsage); lake.add(dyn(fish));
    ups.push((dt, t) => { F.forEach(([r, h, sp, ph], i) => { const a = t * sp + ph; o.position.set(AQ.x + Math.cos(a) * r, AQ.y + h + Math.sin(a * 2) * .3, AQ.z + Math.sin(a) * r); o.rotation.set(0, -a - (sp > 0 ? PI / 2 : -PI / 2), 0); o.scale.setScalar(.32); o.updateMatrix(); fish.setMatrixAt(i, o.matrix); }); fish.instanceMatrix.needsUpdate = true; });
  }
  // la boule qui flotte au-dessus de l'eau, une perle blanche au cœur
  const fb = dyn(ball(new T.Vector3(24, 26, -48), 4, { tint: [.2, .45, .9], move: true }));
  fb.add(new T.Mesh(new T.SphereGeometry(1.1, 24, 16), white));
  ups.push((dt, t) => { fb.position.y = 26 + Math.sin(t * .55) * 1.6; });

  // ===== instances : arbres, buissons, réverbères =====
  G = town;
  const inst = (geo, mat, list, f) => { const m = new T.InstancedMesh(geo, mat, list.length), c = new T.Color(); list.forEach((a, i) => { o.rotation.set(0, 0, 0); o.scale.setScalar(1); f(a, i, m, c); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; G.add(m); return m; };
  const bark = detail(new T.MeshStandardMaterial({ color: 0x8a5a2b, roughness: .9 }), 'bark'), crownM = detail(new T.MeshStandardMaterial({ color: 0xffffff, roughness: .32 }), 'leaf'), bushM = detail(new T.MeshStandardMaterial({ color: 0xffffff, roughness: .4 }), 'leaf');
  inst(K.trunkG(), bark, trees, ([x, y, z, s]) => { o.position.set(x, y - .2, z); o.scale.setScalar(s); });
  inst(K.crownG(2), crownM, trees, ([x, y, z, s], i, m, c) => { o.position.set(x, y - .2 + 3.6 * s, z); o.scale.set(s, s * rnd(1, 1.3), s); o.rotation.y = rnd(0, 6); m.setColorAt(i, c.setHSL(rnd(.24, .33), rnd(.6, .85), rnd(.38, .5))); });
  const bushG = new T.IcosahedronGeometry(1, 2), bq = bushG.attributes.position;   // boules bosselées, normales de la sphère gardées : rondes et douces
  for (let i = 0; i < bq.count; i++) { const x = bq.getX(i), y = bq.getY(i), z = bq.getZ(i), k = 1 + .14 * Math.sin(x * 5.1 + y * 3.7) * Math.cos(z * 4.3 - y * 2.9); bq.setXYZ(i, x * k, y * k * .8, z * k); }
  inst(bushG, bushM, bushes, ([x, y, z, s], i, m, c) => { o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = rnd(0, 6); m.setColorAt(i, c.setHSL(rnd(.25, .34), rnd(.6, .8), rnd(.36, .48))); });
  // une plante tropicale à côté d'un buisson sur trois, s'il est posé sur le sol (pas sur un pont ni une terrasse)
  const tro = bushes.filter(([x, y, z], i) => i % 3 === 0 && Math.abs(ground(x, z) - y) < .4);
  inst(K.flora.tropicG, K.flora.tropicM, tro, ([x, y, z, s], i, m, c) => { o.position.set(x + rnd(-.7, .7), y - .1, z + rnd(-.7, .7)); o.scale.setScalar(s * rnd(.9, 1.4)); o.rotation.y = rnd(0, 6); m.setColorAt(i, K.flora.tint(c)); });
  inst(new T.CylinderGeometry(.07, .1, 4.2, 8).translate(0, 2.1, 0), white, lamps, ([x, y, z]) => o.position.set(x, y, z));
  inst(new T.SphereGeometry(.38, 16, 10), aqua, lamps, ([x, y, z]) => o.position.set(x, y + 4.4, z));

  const NAMES = new Map([[rockM, ['position', 'normal', 'color']], [facM, ['position', 'normal', 'fb']], [pathM, ['position', 'normal', 'color']], [fallM, ['position', 'normal', 'uv', 'fb']], [slideW, ['position', 'normal', 'uv']]]);
  parts.forEach((pm, grp) => pm.forEach((gs, mat) => grp.add(new T.Mesh(kit.merge(gs, NAMES.get(mat) || ['position', 'normal']), mat))));
  // les jets : un nuage de gouttes par groupe ; durée de vie de chaque goutte jusqu'à son altitude d'arrivée
  const jg = new Map();
  jets.forEach(([grp, x, y, z, vx, vy, vz, ey, n]) => {
    if (!jg.has(grp)) jg.set(grp, { p: [], v: [], l: [] });
    const J = jg.get(grp), life = (vy + Math.sqrt(vy * vy + 19.6 * Math.max(y - ey, 0))) / 9.8;
    for (let i = 0; i < n; i++) { J.p.push(x, y, z); J.v.push(vx * rnd(.95, 1.05), vy * rnd(.97, 1.03), vz * rnd(.95, 1.05)); J.l.push(i / n, life); }
  });
  jg.forEach((J, grp) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(J.p, 3)); g.setAttribute('vel', new T.Float32BufferAttribute(J.v, 3)); g.setAttribute('lp', new T.Float32BufferAttribute(J.l, 2)); const p = new T.Points(g, jetM); p.frustumCulled = false; grp.add(p); });

  // ===== collisions =====
  const angd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  // dans l'arche de la porte : du bon côté, pas trop sur le côté, entre le sol et le haut de l'arche
  const inDoor = (d, p) => { if (!d.door) return false; const dx = p.x - d.c.x, dz = p.z - d.c.z, a = angd(Math.atan2(dz, dx), d.door.az);
    return Math.cos(a) > 0 && Math.abs(a * Math.hypot(dx, dz)) < d.door.w - .45 && p.y > d.fy && p.y < d.fy + d.door.h - .3; };
  const roomAt = p => rooms.find(r => p.distanceTo(r.c) < r.R - .3 && p.y > r.fy && p.y < r.fy + 4);   // sous le verre, à hauteur du sol (pas sur la boule)
  const floor = (x, z) => {
    let f = -1e9;
    for (const [px, pz, r, top] of pads) if (Math.hypot(x - px, z - pz) < r + .3) f = Math.max(f, top + 1.7);
    for (const [x0, z0, x1, z1, top] of rects) if (x > x0 && x < x1 && z > z0 && z < z1) f = Math.max(f, top + 1.7);
    if (Math.abs(x) < 2.2 && z > PZ0 && z < PZ1) f = Math.max(f, deckY(z) + 1.7);
    return f;
  };
  function collide(prev, next) {
    const rm = roomAt(prev);
    if (rm) {   // dans une boule on marche, retenu au bord de l'île et par les garde-corps du pont, sauf dans l'arche de la porte
      const c = rm.c, ok = q => Math.hypot(q.x - c.x, q.z - c.z) <= rm.walkR || inDoor(rm, q);
      if (!ok(next)) {
        if (inDoor(rm, prev)) { const nx = next.x; next.x = prev.x; if (!ok(next)) { next.x = nx; next.z = prev.z; if (!ok(next)) next.x = prev.x; } }
        else { const dx = next.x - c.x, dz = next.z - c.z, d = Math.hypot(dx, dz) || 1; next.x = c.x + dx / d * rm.walkR; next.z = c.z + dz / d * rm.walkR; }
      }
      for (const [x, z, r] of rm.solids) { const ex = next.x - x, ez = next.z - z, e = Math.hypot(ex, ez); if (e < r) { next.x = x + ex / e * r; next.z = z + ez / e * r; } }
      next.y = rm.fy + 1.7; return;
    }
    next.y = Math.max(next.y, floor(next.x, next.z));
    for (const d of shells) {   // dehors on glisse sur les boules
      const l = tv.copy(next).sub(d.c).length();
      if (l < d.R + 1 && !inDoor(d, next)) next.copy(d.c).addScaledVector(tv, (d.R + 1) / Math.max(l, .01));
    }
    for (const s of solids) {   // les tours : on les contourne en glissant le long, on se pose sur le toit, on bute dessous
      if (next.y < s.y0 - 1.5 || sdS(s, next.x, next.z) > 1.2) continue;
      if (prev.y > s.top + 1) { if (!s.noLand) next.y = Math.max(next.y, s.top + 1.7); continue; }
      if (prev.y < s.y0 - 1.5) { next.y = prev.y; continue; }
      if (sdS(s, prev.x, next.z) > 1.2) next.x = prev.x; else if (sdS(s, next.x, prev.z) > 1.2) next.z = prev.z; else { next.x = prev.x; next.z = prev.z; }
    }
  }
  console.assert(rooms.length === 2 && rooms.every(r => roomAt(r.inn) === r && !roomAt(r.out) && inDoor(r, r.out) && floor(r.out.x, r.out.z) === DK + 1.7), 'boules visitables : dedans, dehors, porte, sol');

  return {
    town, lake, collide, floor, rings, top: Math.max(...solids.filter(s => !s.far).map(s => s.top)) + 4,
    inside: p => !!roomAt(p),
    exit: p => { const rm = roomAt(p); return rm ? [rm.inn.clone(), rm.out.clone()] : []; },
    update(dt, t) { U.value = t; ups.forEach(f => f(dt, t)); },
    env(e) { OUT.forEach(m => { m.envMap = e; m.envMapIntensity = m === chrome ? 1 : .6; m.needsUpdate = true; }); }
  };
};
