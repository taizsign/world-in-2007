window.World = (() => {
  if (!window.THREE) { console.warn('three.js indisponible : intro seule'); return { prepare() {}, reveal() {} }; }
  const T = THREE, canvas = document.getElementById('world'), flare = document.getElementById('flare');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  const HX = 0, HY = 4.5, HZ = 150;   // la maison, sur la rive sud, terrasse face au lac
  // relief : un lac rond au centre, des collines douces, de grandes collines au loin, le replat de la ville autour de la maison
  function ground(x, z) {
    const d = Math.hypot(x, z);
    let h = 6 + Math.sin(x * .021) * Math.cos(z * .017) * 7 + Math.sin(x * .047 + z * .031) * 3 + Math.cos(z * .052 - x * .013) * 2.5;
    h += sm(160, 420, d) * (30 + Math.sin(x * .012 + z * .01) * 16);
    const lake = sm(55, 120, d);
    h = h * lake - 7 * (1 - lake);
    return h + (HY - .3 - h) * (1 - sm(30, 46, Math.hypot((x - HX) / 2.6, (z - HZ) / 1.35)));   // replat de la ville
  }
  console.assert(ground(0, 0) < -2 && ground(0, 200) > 2 && Math.abs(ground(HX, HZ) - HY + .3) < .01 && Math.abs(ground(-60, 160) - HY + .3) < .01, 'relief : lac au centre, collines, replat de la ville');

  const SUN = new T.Vector3(.3, .32, -1).normalize();
  const FOG = new T.Color(0xcdf5ff);
  // reflets dansants (cellules qui bougent), partagés avec la ville ; TU : le temps des shaders du monde
  const CAU = `vec2 ch(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float cauw(vec2 p, float t, float w){ vec2 g = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
 for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), r = o + .5 + .42*sin(t*.8 + 6.2831*ch(g + o)) - f; float d = dot(r, r);
  if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
 return 1. - smoothstep(0., w, sqrt(d2) - sqrt(d1)); }
`, TU = { value: 0 };
  // l'ombre du soleil pour les shaders maison (façades, eaux) : la carte d'ombre de three.js, lue à la main (3 × 3 échantillons)
  const SH = { shM: { value: null }, shX: { value: new T.Matrix4() }, shOn: { value: 0 }, shT: { value: new T.Vector2(1, 1) } };
  const SHD = `#include <packing>
uniform sampler2D shM; uniform mat4 shX; uniform float shOn; uniform vec2 shT;
float shTap(vec2 uv, float z){ return step(z, unpackRGBAToDepth(texture2D(shM, uv))); }
float sunVis(vec3 w, vec3 n){   // sans boucle ni retour anticipé : les lectures de texture restent dans un flot uniforme
 vec4 s = shX*vec4(w + n*.15, 1.); vec3 q = s.xyz/s.w; float z = q.z - .0004; vec2 a = vec2(shT.x, 0.), b = vec2(0., shT.y);
 float v = shTap(q.xy, z) + shTap(q.xy + a, z) + shTap(q.xy - a, z) + shTap(q.xy + b, z) + shTap(q.xy - b, z)
  + shTap(q.xy + a + b, z) + shTap(q.xy + a - b, z) + shTap(q.xy - a + b, z) + shTap(q.xy - a - b, z);
 return mix(1., v/9., shOn*step(0., q.x)*step(q.x, 1.)*step(0., q.y)*step(q.y, 1.)*step(q.z, 1.)); }
`;
  // l'herbe : taches plus claires ou plus jaunes, brins de près, prés semés de fleurs blanches, jaunes et roses
  const GRASS = `float g21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
float gvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
 return mix(mix(g21(i), g21(i + vec2(1., 0.)), f.x), mix(g21(i + vec2(0., 1.)), g21(i + vec2(1., 1.)), f.x), f.y); }
vec3 grass(vec3 c, vec2 p, float L){
 c *= .82 + .34*(gvn(p*.07)*.5 + gvn(p*.29)*.3 + gvn(p*1.2)*.2);
 c = mix(c, c*vec3(1.12, 1.06, .62), smoothstep(.55, .8, gvn(p*.045 + 7.))*.5);
 c *= 1. - (1. - smoothstep(6., 34., L))*.28*smoothstep(.45, 1., gvn(p*vec2(13., 2.6))*gvn(p*vec2(2.2, 15.) + 3.));
 vec2 q = p*1.7, id = floor(q), f = fract(q) - .5 - (vec2(g21(id + 5.), g21(id + 9.)) - .5)*.6; float r = g21(id);
 if (L < 70. && r > .985 - .07*smoothstep(.45, .75, gvn(p*.06 + 2.))) {
  vec3 fc = r > .992 ? vec3(1., .45, .6) : r > .978 ? vec3(1., .88, .3) : vec3(1.);
  c = mix(c, fc, (1. - smoothstep(.05, .1, length(f)))*(1. - smoothstep(35., 70., L))); }
 return c; }
`;
  // détails de surface calculés au pixel, sans image : touffes de feuilles éclairées à contre-jour, écorce, herbe bosselée,
  // dalles ; le relief s'efface au loin pour ne pas scintiller
  const DET = `float dh(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
// bruit de valeur 3D et sa pente exacte (Quilez) : relief lisse, sans blocs de pixels ni coutures
vec4 vnd(vec3 x){ vec3 p = floor(x), w = fract(x), u = w*w*(3. - 2.*w), du = 6.*w*(1. - w);
 float a = dh(p), b = dh(p + vec3(1., 0., 0.)), c = dh(p + vec3(0., 1., 0.)), d = dh(p + vec3(1., 1., 0.)), e = dh(p + vec3(0., 0., 1.)), f = dh(p + vec3(1., 0., 1.)), g = dh(p + vec3(0., 1., 1.)), h = dh(p + vec3(1.));
 float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h;
 return vec4(a + k1*u.x + k2*u.y + k3*u.z + k4*u.x*u.y + k5*u.y*u.z + k6*u.z*u.x + k7*u.x*u.y*u.z,
  du*vec3(k1 + k4*u.y + k6*u.z + k7*u.y*u.z, k2 + k5*u.z + k4*u.x + k7*u.z*u.x, k3 + k6*u.x + k5*u.y + k7*u.x*u.y)); }
// incline la normale (repère caméra) selon une pente donnée dans le monde
vec3 tilt(vec3 n, vec3 g, float k){ vec3 v = (viewMatrix*vec4(g, 0.)).xyz; return normalize(n - k*(v - dot(v, n)*n)); }
#if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
vec3 bumpN(vec3 n, float h, float k){ vec3 p = -vViewPosition, dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
 return normalize(abs(det)*n - sign(det)*(dFdx(h)*r1 + dFdy(h)*r2)*k); }
#else
vec3 bumpN(vec3 n, float h, float k){ return n; }
#endif
`;
  const sunW = `vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)})`;
  const DK = {   // [couleur, relief, lumière ajoutée]
    leaf: [`float dL = length(vViewPosition), dF = 1. - smoothstep(25., 90., dL); vec4 o1 = vnd(vDW*1.7), o2 = vnd(vDW*4.3 + 7.);
 float dH = .6*o1.x + .4*o2.x; vec3 dG = 1.02*o1.yzw + 1.72*o2.yzw;
 diffuseColor.rgb *= mix(.85, mix(.5, 1.15, dH)*(.9 + .2*vnd(vDW*11.).x), dF);`, 'normal = tilt(normal, dG, .35*dF);',
      `outgoingLight += diffuseColor.rgb*vec3(1., .95, .7)*pow(max(dot(normalize(vDW - cameraPosition), ${sunW}), 0.), 4.)*(.25 + .6*dH)*.7;`],
    bark: [`float dL = length(vViewPosition), dF = 1. - smoothstep(10., 40., dL); vec4 o1 = vnd(vDW*vec3(9., 1.3, 9.));
 vec3 dG = o1.yzw*vec3(9., 1.3, 9.); diffuseColor.rgb *= mix(1., mix(.62, 1.15, o1.x), dF);`, 'normal = tilt(normal, dG, .05*dF);'],
    grass: [`float dL = length(vViewPosition), dF = (1. - smoothstep(4., 30., dL))*smoothstep(1.2, 2.2, vDW.y); vec4 o1 = vnd(vDW*2.2), o2 = vnd(vDW*7.);
 vec3 dG = 2.2*o1.yzw + 3.5*o2.yzw; diffuseColor.rgb *= mix(1., .88 + .24*(.6*o1.x + .4*o2.x), dF);`, 'normal = tilt(normal, dG, .06*dF);'],
    tile: [`float dL = length(vViewPosition), dF = 1. - smoothstep(8., 30., dL); vec2 tq = vDW.xz/.9, tg = abs(fract(tq) - .5);   // joints effacés avant de devenir plus fins qu'un pixel
 float dH = 1. - smoothstep(.45, .49, max(tg.x, tg.y));
 diffuseColor.rgb *= mix(1., (.8 + .2*dH)*(.97 + .06*dh(vec3(floor(tq), 1.))), dF);`, 'normal = bumpN(normal, dH, .015*dF);']
  };
  // ajoute un détail à un matériau standard (après son éventuel onBeforeCompile) ; la clé de cache distingue les variantes
  function detail(m, kind) {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey() + kind, [col, nor, add = ''] = DK[kind];
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (s, r) => {
      prev.call(m, s, r);
      s.vertexShader = 'varying vec3 vDW;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 dw = vec4(transformed, 1.);
#ifdef USE_INSTANCING
 dw = instanceMatrix*dw;
#endif
 vDW = (modelMatrix*dw).xyz; }`);
      s.fragmentShader = 'varying vec3 vDW;\n' + s.fragmentShader.replace('void main() {', DET + 'void main() {')
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + col)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + nor)
        .replace('#include <output_fragment>', add + '\n#include <output_fragment>');
    };
    return m;
  }
  // arbres plus fournis : une couronne en grappe de boules (normales tirées vers la forme d'ensemble : douce de loin, bosselée de
  // près), un tronc à trois branches qui montent dans le feuillage
  const cat = gs => {   // colle des géométries en une seule, sans index
    const ni = gs.map(x => x.index ? x.toNonIndexed() : x), g = new T.BufferGeometry();
    for (const a in ni[0].attributes) if (ni.every(x => x.attributes[a])) {
      const f = new Float32Array(ni.reduce((s, x) => s + x.attributes[a].array.length, 0)); let k = 0;
      ni.forEach(x => { f.set(x.attributes[a].array, k); k += x.attributes[a].array.length; });
      g.setAttribute(a, new T.BufferAttribute(f, ni[0].attributes[a].itemSize));
    }
    return g;
  };
  function crownG(d) {
    d = Math.max(0, d - (fine ? 0 : 1));   // allégé (téléphones) : des boules moins fines, trois fois moins de triangles
    const L = [[0, 0, 0, 1.55], [1.15, .25, .1, 1.15], [-.55, .35, .95, 1.2], [-.6, .2, -.9, 1.1], [.1, 1.05, -.1, 1.2], [.7, -.45, .75, .95], [-1.05, -.35, -.05, 1], [.45, .55, -.95, 1.05]];
    const g = cat(L.map(([x, y, z, r]) => new T.IcosahedronGeometry(r, d).translate(x, y, z))), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3();
    for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(p, i).y += .3; v.fromBufferAttribute(n, i).multiplyScalar(.6).addScaledVector(w.normalize(), .4).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  const trunkG = () => cat([new T.CylinderGeometry(.2, .36, 3.2, 8).translate(0, 1.6, 0),
    ...[0, 2.1, 4.2].map((a, i) => new T.CylinderGeometry(.06, .12, 1.7, 5).translate(0, .85, 0).rotateZ(-.75 - i * .1).rotateY(a).translate(0, 2.1 + i * .25, 0))]);
  // de grandes serres organiques sur les collines (construites dans city.js) : x, z, rayon ; les arbres des collines les évitent
  const DOMES = [[-40, -134, 24], [82, -100, 15], [-48, 230, 18]];
  // les monuments autour du lac (city.js) : grande roue, tour-forêt vrillée, piscine dans le ciel, tour en goutte d'eau ; x, z, rayon
  const LANDMARKS = [[118, -25, 18], [115, -150, 16], [-120, -62, 33], [-132, 48, 22]], CLEAR = DOMES.concat(LANDMARKS);
  let renderer = null, scene, cam, sunL, post = null, house = null, city = null, water = null, terTex = null, terrainMesh = null, grassMesh = null, flora = null, live = false, last = 0, t = 0, flight = null, burst = () => {};
  // qualité : 2 complète (rendu en haute dynamique lissé, halo, grain, ombres fines), 1 allégée (rendu direct, ombres plus
  // grossières, reflets plus petits) ; les écrans tactiles démarrent allégés, un ordinateur trop lent y passe tout seul
  let Q = matchMedia('(pointer: coarse)').matches ? 1 : 2;
  // niveau de graphismes, choisi sur l'écran d'entrée (sinon selon l'appareil) : 0 bas (qualité allégée), 1 moyen (qualité complète,
  // lissage × 2, ombres douces simples), 2 haut (en plus : occlusion, rayons de soleil, ombres réalistes, et l'image rendue plus grande
  // que l'écran puis réduite, SS, tant que l'ordinateur suit) ; auto : rien de choisi, un ordinateur trop lent descend tout seul
  let G = Q > 1 ? 2 : 0, SS = G > 1, auto = true, fine = true;
  const ups = [], hits = [];
  const pos = new T.Vector3(), dir = new T.Vector3();
  let yaw = 0, pitch = 0;

  const dbs = new T.Vector2();
  function size() {
    if (!renderer) return;
    // en qualité complète la scène est lissée (MSAA) : la densité de pixels plafonne vers 3,7 millions de pixels (2,8 en moyen) ; suréchantillonnée,
    // l'image fait jusqu'à 1,5 fois l'écran de côté (densité 2 au plus), vers 5,2 millions de pixels
    const dpr = devicePixelRatio || 1, px = innerWidth * innerHeight;
    renderer.setPixelRatio(Q < 2 ? Math.min(dpr, 1.25) : SS ? Math.max(1, Math.min(2, dpr * 1.5, Math.sqrt(5.2e6 / px)))
      : Math.min(dpr, Math.max(1, G > 1 ? Math.min(1.75, Math.sqrt(3.7e6 / px)) : Math.min(1.5, Math.sqrt(2.8e6 / px)))));
    renderer.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    if (post) { renderer.getDrawingBufferSize(dbs); post.resize(dbs.x, dbs.y, Math.max(1, renderer.getPixelRatio() / dpr)); }
  }
  async function build() {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    if (!renderer.capabilities.isWebGL2) { Q = 1; G = 0; SS = false; }   // le rendu complet lit la profondeur de l'image lissée : WebGL 2 seulement
    // construction soignée (boules fines, reflets en 512) sur ordinateur, ou niveau au-dessus de bas choisi avant : le niveau change ensuite
    // en route. shortcut: un téléphone qui monte de niveau sur l'écran d'entrée, maison déjà construite, garde boules, reflets et ombres
    // allégés jusqu'à la visite suivante (le choix est gardé)
    fine = G > 0 || (renderer.capabilities.isWebGL2 && !matchMedia('(pointer: coarse)').matches);
    // ombres douces de three.js, ou réalistes (PCSS) si le rayon d'ombre vaut 2 : un seul type, le niveau en change sans recompiler ;
    // construction allégée (téléphone en bas, WebGL 1 où le calcul des réalistes ne compile pas) : les ombres simples d'avant
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = fine ? T.PCFSoftShadowMap : T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    scene = new T.Scene(); scene.fog = new T.Fog(FOG, 260, 1500);
    cam = new T.PerspectiveCamera(62, 1, .15, 3000); cam.layers.enable(1);   // couche 1 : petits détails que le reflet de l'eau ignore
    post = makePost(); size(); addEventListener('resize', size);
    scene.add(new T.HemisphereLight(0xc8eeff, 0x9fd4c8, .85));
    sunL = new T.DirectionalLight(0xfff6e0, 1.05); scene.add(sunL); sunShadow();
    sky(); terrain(); makeWater(); props(); await frame();
    house = window.House({ T, scene, renderer, glassMat, bubbleMat, oblique, canvasTex, normTex, hits, rnd, burst, sfx, pc: () => enter(), X: HX, Y: HY, Z: HZ });
    await frame();
    city = window.City({ T, scene, ground, glassMat, bubbleMat, rnd, hits, kit: house.kit, visit, where: () => pos, CAU, SH, SHD, GRASS, DOMES, LANDMARKS, HX, HY, HZ, detail, crownG, trunkG, flora });
    city.rings.slice(0, 16).forEach((r, i) => water.material.uniforms.rings.value[i].copy(r));
    const an = renderer.capabilities.getMaxAnisotropy();   // images nettes même vues de biais
    scene.traverse(o => [].concat(o.material || []).forEach(m => ['map', 'normalMap'].forEach(k => { if (m[k]) m[k].anisotropy = an; })));
    await compileBg();
    grassField(); shadowFlags(); renderer.shadowMap.needsUpdate = true;   // la carte d'ombre se calcule au premier rendu (la photo du salon)
    house.capture(fine ? 512 : 256); await frame(); city.env(outEnv()); hookShadow();
  }

  // l'ombre du soleil : une seule carte, calculée une fois (le soleil et les bâtiments ne bougent pas) et cadrée sur la ville, la
  // jetée et le lac ; ce qui bouge (navettes, anneaux, nacelles, poissons) n'en projette pas
  function sunShadow() {
    const s = sunL.shadow, c = s.camera, tg = sunL.target.position.set(0, 0, 70), inv = new T.Matrix4(), b = new T.Box3(), v = new T.Vector3();
    sunL.position.copy(SUN).multiplyScalar(500).add(tg); scene.add(sunL.target);
    c.position.copy(sunL.position); c.lookAt(tg); c.updateMatrixWorld(); inv.copy(c.matrixWorld).invert();
    for (const x of [-112, 112]) for (const y of [-8, 72]) for (const z of [-72, 216]) b.expandByPoint(v.set(x, y, z).applyMatrix4(inv));
    Object.assign(c, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: -b.max.z - 5, far: -b.min.z + 5 }); c.updateProjectionMatrix();
    s.mapSize.setScalar(G > 1 ? 4096 : 2048); s.radius = G > 1 ? 2 : 1; s.bias = -.0003; s.normalBias = .1; sunL.castShadow = true;
    // ombres réalistes (PCSS) : on cherche à quelle distance se trouve ce qui fait l'ombre, et la pénombre s'élargit avec elle,
    // nette au pied d'un arbre, floue au bout de l'ombre d'une tour ; soleil grossi deux fois pour la douceur
    const W = c.right - c.left, H = c.top - c.bottom, D = c.far - c.near, v2 = (x, y) => `vec2(${x.toFixed(6)}, ${y.toFixed(6)})`;
    const SC = T.ShaderChunk, head = 'float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {', soft = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', vsm = '#elif defined( SHADOWMAP_TYPE_VSM )';
    console.assert(SC.shadowmap_pars_fragment.split(head).length === 2 && SC.shadowmap_pars_fragment.split(soft).length === 2 && SC.shadowmap_pars_fragment.split(vsm).length === 2, 'ombres : morceau de three.js inattendu');
    SC.shadowmap_pars_fragment = SC.shadowmap_pars_fragment.replace(head, `#if defined( SHADOWMAP_TYPE_PCF_SOFT )
float pcss( sampler2D sm, vec4 sc ) {
  float a = 6.2832*fract( 52.9829189*fract( dot( floor( sc.xy*16384. ), vec2( .06711056, .00583715 ) ) ) ), zb = 0., nb = 0., s = 0., cb = ${(3 * (W + H) / 2 / D).toFixed(5)};
  mat2 R = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) );
  for ( int i = 0; i < 12; i ++ ) { float t = float( i )*2.39996; vec2 o = R*vec2( cos( t ), sin( t ) )*sqrt( ( float( i ) + .5 )/12. )*${v2(4 / W, 4 / H)};
    float d = unpackRGBAToDepth( textureLod( sm, sc.xy + o, 0. ) ), b = step( d, sc.z - length( o )*cb - .0002 ); zb += d*b; nb += b; }
  if ( nb < .5 ) return 1.;
  vec2 w = clamp( ( sc.z - zb/nb )*${v2(D * .02 / W, D * .02 / H)}, vec2( ${(2 / 4096).toFixed(6)} ), ${v2(1.5 / W, 1.5 / H)} );
  for ( int i = 0; i < 20; i ++ ) { float t = float( i )*2.39996; vec2 o = R*vec2( cos( t ), sin( t ) )*sqrt( ( float( i ) + .5 )/20. )*w;
    s += step( sc.z - length( o )*cb, unpackRGBAToDepth( textureLod( sm, sc.xy + o, 0. ) ) ); }
  return s/20.;
}
#endif
` + head).replace(soft, soft + '\n\t\t\tif ( shadowRadius > 1.5 ) shadow = pcss( shadowMap, shadowCoord ); else {').replace(vsm, '}\n\t\t' + vsm);   // rayon d'ombre 2 (niveau haut) : PCSS
    SH.shX.value = s.matrix;
  }
  // projette une ombre ce qui est opaque et immobile ; la reçoit ce qui est éclairé dehors (pas l'intérieur du salon, qui a ses
  // taches de soleil dessinées)
  function shadowFlags() {
    const inHouse = new Set(), dyn = o => { for (; o; o = o.parent) if (o.userData.dyn) return true; return false; };
    house.group.traverse(o => inHouse.add(o));
    scene.traverse(o => {
      if (!o.isMesh) return;
      const m = [].concat(o.material)[0];
      o.castShadow = !m.transparent && !o.userData.noCast && !dyn(o);
      o.receiveShadow = !inHouse.has(o) && !!m.isMeshStandardMaterial;
    });
  }
  // les shaders maison lisent la carte d'ombre dès qu'elle existe (elle est recréée si la qualité change)
  function hookShadow() {
    const s = sunL.shadow;
    if (s.map && SH.shM.value !== s.map.texture) { SH.shM.value = s.map.texture; SH.shT.value.set(1 / s.mapSize.x, 1 / s.mapSize.y); SH.shOn.value = 1; }
  }
  // le reflet du dehors pour les blancs laqués, le verre bleu et le chrome de la ville : une photo à 360° prise au-dessus de la jetée
  function outEnv() {
    const crt = new T.WebGLCubeRenderTarget(fine ? 512 : 256), cc = new T.CubeCamera(1, 3000, crt), pm = new T.PMREMGenerator(renderer);
    cc.position.set(0, 22, 75); cc.update(renderer, scene);
    const env = pm.fromCubemap(crt.texture).texture;
    pm.dispose(); crt.dispose(); return env;
  }

  // --- le rendu « 2007 » : la scène rendue en haute dynamique et lissée (MSAA × 4), puis un halo doux autour de tout ce qui
  // brille (une pyramide d'images de plus en plus petites, floutées puis recomposées), couleurs un peu adoucies, blancs qui
  // s'arrondissent au lieu de saturer, léger vignetage et grain de pellicule
  function makePost() {
    const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType;
    const rt = (o = {}) => new T.WebGLRenderTarget(2, 2, { type, depthBuffer: false, ...o });
    const main = rt({ samples: G > 1 ? 4 : 2, depthBuffer: true }), mips = [...Array(6)].map(() => rt()), aoRT = rt(), aoB = rt(), rays = rt();
    main.depthTexture = new T.DepthTexture(2, 2);   // la profondeur lissée, lue par l'occlusion, la brume et le fondu des rayons
    const qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
    const sh = (fs, u, x) => new T.ShaderMaterial({ vertexShader: 'varying vec2 vu; void main(){ vu = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...x });
    const TAP = 'uniform sampler2D src; uniform vec2 px; varying vec2 vu; vec3 f(vec2 o){ return texture2D(src, vu + o*px).rgb; }\n';
    // position dans le repère de la caméra, retrouvée depuis la profondeur ; bruit entrelacé (Jimenez) pour tourner les échantillons
    const VP = `uniform sampler2D dep; uniform mat4 pInv; varying vec2 vu;
vec3 vp(vec2 uv){ vec4 p = pInv*vec4(vec3(uv, textureLod(dep, uv, 0.).r)*2. - 1., 1.); return p.xyz/p.w; }
float ign(vec2 f){ return fract(52.9829189*fract(dot(f, vec2(.06711056, .00583715)))); }\n`;
    const pInv = { value: new T.Matrix4() }, dep = { value: main.depthTexture }, full = { value: new T.Vector2() }, asp = { value: 1 }, proj = { value: new T.Vector3() };
    // occlusion ambiante : douze échantillons dans un disque d'environ un mètre autour de chaque point, à demi-résolution ;
    // les coins, le pied des murs et le dessous des objets s'assombrissent comme sous un vrai ciel
    const ao = sh(VP + `uniform vec2 px; uniform float asp; uniform vec3 proj;
void main(){ float d = texture2D(dep, vu).r; if (d > .99999) { gl_FragColor = vec4(1.); return; }
 vec3 P = vp(vu), l = vp(vu - vec2(px.x, 0.)), r = vp(vu + vec2(px.x, 0.)), b = vp(vu - vec2(0., px.y)), t = vp(vu + vec2(0., px.y));
 vec3 N = normalize(cross(abs(r.z - P.z) < abs(P.z - l.z) ? r - P : P - l, abs(t.z - P.z) < abs(P.z - b.z) ? t - P : P - b));
 float rad = 1.1, R = min(rad*proj.x*.5/-P.z, .1), a0 = ign(gl_FragCoord.xy)*6.2832, o = 0.;
 for (int i = 0; i < 12; i++) { float a = a0 + float(i)*2.39996;
  vec3 v = vp(vu + vec2(cos(a)/asp, sin(a))*sqrt((float(i) + .5)/12.)*R) - P; float vv = dot(v, v);
  o += max(dot(v, N)*inversesqrt(vv + 1e-4) - .12, 0.)*clamp(1. - vv/(rad*rad*2.), 0., 1.); }
 gl_FragColor = vec4(vec3(mix(max(1. - o/12.*2.4, 0.), 1., smoothstep(60., 110., -P.z))), 1.); }`,
      { dep, pInv, px: full, asp, proj });
    // flou 4 × 4 qui efface le bruit sans baver d'un objet sur un autre plus loin
    const blur = sh(`uniform sampler2D src, dep; uniform vec2 px; uniform vec3 proj; varying vec2 vu;
float lz(vec2 uv){ return proj.z/(textureLod(dep, uv, 0.).r*2. - 1. + proj.y); }
void main(){ float z0 = lz(vu), s = 0., w = 0.;
 for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) { vec2 o = (vec2(i, j) + .5)*px; float k = max(1. - abs(lz(vu + o) - z0)/(.04*z0 + .05), 0.) + 1e-3; s += textureLod(src, vu + o, 0.).r*k; w += k; }
 gl_FragColor = vec4(vec3(s/w), 1.); }`, { src: { value: aoRT.texture }, dep, px: { value: new T.Vector2() }, proj });
    // rayons de soleil : chaque pixel remonte vers le soleil et ramasse la lumière du disque et du ciel qui l'entoure ; ce qui
    // passe devant (tours, feuillages, montants de la baie) découpe des faisceaux
    const ray = sh(`uniform sampler2D src, dep; uniform vec2 sun; uniform float on, asp; varying vec2 vu;
float ign(vec2 f){ return fract(52.9829189*fract(dot(f, vec2(.06711056, .00583715)))); }
void main(){ vec2 d = (sun - vu)/48., p = vu + d*ign(gl_FragCoord.xy); float a = 0., w = 1.;
 for (int i = 0; i < 48; i++) { vec2 q = (p - sun)*vec2(asp, 1.); float in_ = step(0., p.x)*step(p.x, 1.)*step(0., p.y)*step(p.y, 1.);
  a += max(dot(textureLod(src, p, 0.).rgb, vec3(.2126, .7152, .0722)) - .9, 0.)*step(.99999, textureLod(dep, p, 0.).r)*exp(-dot(q, q)*5.)*w*in_; w *= .965; p += d; }
 gl_FragColor = vec4(vec3(a/48.*on), 1.); }`, { src: { value: main.texture }, dep, sun: { value: new T.Vector2() }, on: { value: 0 }, asp });
    const down = sh(TAP + `uniform float th;
void main(){ vec3 c = (f(vec2(0.))*4. + f(vec2(-1., -1.)) + f(vec2(1., -1.)) + f(vec2(-1., 1.)) + f(vec2(1., 1.)))/8.;
 if (th > 0.) c *= smoothstep(th, th + .9, dot(c, vec3(.2126, .7152, .0722)));   // seul ce qui dépasse le blanc brille
 gl_FragColor = vec4(min(c, vec3(12.)), 1.); }`, { src: { value: null }, px: { value: new T.Vector2() }, th: { value: 0 } });
    const up = sh(TAP + `void main(){ gl_FragColor = vec4((f(vec2(-2., 0.)) + f(vec2(2., 0.)) + f(vec2(0., -2.)) + f(vec2(0., 2.))
 + (f(vec2(-1., 1.)) + f(vec2(1., 1.)) + f(vec2(-1., -1.)) + f(vec2(1., -1.)))*2.)/12., 1.); }`, { src: { value: null }, px: { value: new T.Vector2() } }, { blending: T.AdditiveBlending });
    // composition : occlusion, voile d'air bleuté qui s'éclaire en regardant vers le soleil, halo, rayons, puis le grain « 2007 »
    const fin = sh(VP + `uniform sampler2D scene, bloom, occ, rays; uniform float t, gk, occK; uniform vec2 res; uniform vec3 sunV, fogC;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main(){ vec3 c = texture2D(scene, vu).rgb, sc = vec3(1., .965, .88); float d = texture2D(dep, vu).r;
 c *= mix(1., texture2D(occ, vu).r, occK);
 if (d < .99999) { vec3 P = vp(vu); float L = length(P), m = pow(max(dot(P/L, sunV), 0.), 5.);
  c = mix(c, fogC + sc*m*.5, (1. - exp(-L/650.))*.25); }
 c += texture2D(bloom, vu).rgb*.1 + texture2D(rays, vu).rgb*sc*.3;
 c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, .97);
 vec3 e = max(c - .8, 0.); c = min(c, .8) + .2*(1. - exp(-e/.2));
 c *= 1. - .2*smoothstep(.4, 1.1, length((vu - .5)*vec2(res.x/res.y, 1.)));
 c += (h(floor(vu*res/gk) + .5 + fract(t*7.31)*91.7) - .5)*.035;   // un grain par pixel d'écran
 gl_FragColor = vec4(c, 1.); }`, { scene: { value: main.texture }, bloom: { value: mips[0].texture }, occ: { value: aoB.texture }, occK: { value: G > 1 ? .9 : 0 }, rays: { value: rays.texture },
      dep, pInv, t: TU, res: { value: new T.Vector2() }, gk: { value: 1 }, sunV: { value: new T.Vector3() }, fogC: { value: new T.Vector3(FOG.r, FOG.g, FOG.b) } });
    const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(qs, qc); };
    const sp = new T.Vector3(), fw = new T.Vector3(); let k = 1, hi = G > 1;   // hi : occlusion et rayons (niveau haut)
    return {
      main,
      run() {
        const P = cam.projectionMatrix.elements;
        pInv.value.copy(cam.projectionMatrixInverse); proj.value.set(P[5], P[10], P[14]); asp.value = cam.aspect;
        fin.uniforms.sunV.value.copy(SUN).transformDirection(cam.matrixWorldInverse);
        sp.copy(SUN).multiplyScalar(1000).add(cam.position).project(cam); ray.uniforms.sun.value.set(sp.x*.5 + .5, sp.y*.5 + .5);
        cam.getWorldDirection(fw); ray.uniforms.on.value = hi && sp.z < 1 ? T.MathUtils.smoothstep(fw.dot(SUN), .35, .8) : 0;   // seulement face au soleil
        if (hi) { pass(ao, aoRT); pass(blur, aoB); } if (ray.uniforms.on.value > 0) pass(ray, rays); else { renderer.setRenderTarget(rays); renderer.clear(); }
        let src = main;
        mips.forEach((m, i) => { const u = down.uniforms; u.src.value = src.texture; u.px.value.set((i ? 1 : k) / src.width, (i ? 1 : k) / src.height); u.th.value = i ? 0 : 1.15; pass(down, m); src = m; });
        renderer.autoClear = false;   // en remontant, chaque niveau s'ajoute au précédent
        for (let i = mips.length - 1; i > 0; i--) { const u = up.uniforms; u.src.value = mips[i].texture; u.px.value.set(1 / mips[i].width, 1 / mips[i].height); pass(up, mips[i - 1]); }
        renderer.autoClear = true;
        pass(fin, null);
      },
      resize(w, h, s = 1) {   // s : pixels rendus par pixel d'écran ; la pyramide du halo part de la taille de l'écran
        k = s; const bw = Math.round(w / s), bh = Math.round(h / s);
        main.setSize(w, h); mips.forEach((m, i) => m.setSize(Math.max(1, bw >> i + 1), Math.max(1, bh >> i + 1)));
        aoRT.setSize(w >> 1, h >> 1); aoB.setSize(w >> 1, h >> 1); rays.setSize(w >> 2, h >> 2);
        full.value.set(1 / w, 1 / h); blur.uniforms.px.value.set(2 / w, 2 / h); fin.uniforms.res.value.set(w, h); fin.uniforms.gk.value = s;
      },
      tier(g) {   // la cible lissée se recrée si le nombre d'échantillons change
        hi = g > 1; fin.uniforms.occK.value = hi ? .9 : 0;
        if (main.samples !== (hi ? 4 : 2)) { main.samples = hi ? 4 : 2; main.dispose(); }
      }
    };
  }
  function draw() {
    if (Q > 1) { renderer.setRenderTarget(post.main); renderer.render(scene, cam); post.run(); }
    else renderer.render(scene, cam);
  }
  // change de niveau : avant la construction, elle le suivra ; après, en route (choix fait pendant que la maison se construisait, ou
  // ordinateur trop lent)
  function setTier(g) {
    if (renderer && !renderer.capabilities.isWebGL2) g = 0;
    G = g; Q = g ? 2 : 1; SS = g > 1;
    if (!sunL) return;
    size(); post.tier(g);
    const s = sunL.shadow; s.mapSize.setScalar(g > 1 ? 4096 : 2048); s.radius = g > 1 ? 2 : 1;
    if (s.map) { s.map.dispose(); s.map = null; }
    SH.shOn.value = 0; renderer.shadowMap.needsUpdate = true;
    grassTier();
  }
  // l'herbe est construite au plus dense ; un niveau n'en dessine qu'une partie : moins de brins par carreau, et les carreaux les plus
  // proches (ils sont rangés du centre vers le bord)
  function grassTier() {
    if (!grassMesh) return;
    const RG = [22, 26, 32][G]; grassMesh.material.uniforms.RG.value = RG;
    grassMesh.geometry.setDrawRange(0, [44, 70, 110][G] * 15); grassMesh.geometry.instanceCount = (Math.ceil(RG / 2) * 2) ** 2;
  }

  function sky() {
    const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { sun: { value: SUN } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 sun; varying vec3 d;
void main(){ vec3 n = normalize(d); float h = max(n.y, 0.);
 vec3 c = mix(vec3(.80,.96,1.), vec3(.30,.70,.98), smoothstep(0.,.28,h));
 c = mix(c, vec3(.03,.38,.86), smoothstep(.28,.95,h));
 float s = max(dot(n, sun), 0.);
 c += vec3(1.,.96,.82)*(pow(s,1200.)*3. + pow(s,60.)*.45 + pow(s,6.)*.14);
 gl_FragColor = vec4(c,1.); }` });
    const s = new T.Mesh(new T.SphereGeometry(1500, 32, 16), m);
    s.renderOrder = -1; s.frustumCulled = false; s.userData.noCast = true; scene.add(s);
    ups.push(() => s.position.copy(cam.position));
  }

  function terrain() {
    const g = new T.PlaneGeometry(2600, 2600, 320, 320); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color();
    const sand = new T.Color(0xf4e7a6), low = new T.Color(0x2fae2a), high = new T.Color(0x9be84a), far = new T.Color(0x5cc46a);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = ground(x, z);
      p.setY(i, h);
      c.copy(low).lerp(high, sm(0, 22, h) * .8 + Math.sin(x * .05 + z * .03) * .1 + .1);
      c.lerp(far, sm(250, 600, Math.hypot(x, z)) * .5);
      if (h < 1.4) c.lerp(sand, sm(1.4, .3, h));
      c.toArray(col, i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    // au bord de l'eau : sable mouillé, écume qui lèche la rive ; dessous : teinte d'eau et reflets dansants du soleil sur le fond
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
    m.onBeforeCompile = s => {
      s.uniforms.t = TU;
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix*vec4(transformed, 1.)).xyz;');
      s.fragmentShader = 'uniform float t; varying vec3 vW;\n' + CAU + GRASS + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
 diffuseColor.rgb = mix(diffuseColor.rgb, grass(diffuseColor.rgb, vW.xz, distance(vW, cameraPosition)), smoothstep(1.2, 2.2, vW.y));
 { float y = vW.y, uw = 1. - smoothstep(-.15, .1, y);
   diffuseColor.rgb *= 1. - .25*(1. - smoothstep(.05, 1., y));
   diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.5,.88,.95) + vec3(0.,.05,.07), uw);
   float fo = (1. - smoothstep(0., .14, abs(y - .1 - .08*sin(t*1.3 + vW.x*.13 + vW.z*.09))))*(.5 + .5*sin(vW.x*.8 + vW.z*.6 + t*1.7));
   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), clamp(fo, 0., 1.)*.75); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 if (vW.y < .1) { float dep = max(-vW.y, 0.);
   totalEmissiveRadiance += vec3(.45,.9,1.)*(cauw(vW.xz*.3, t, .3)*.6 + cauw(vW.xz*.55 + 4., t*1.2, .3)*.4)*exp(-dep*.2)*(1. - smoothstep(-.1, .1, vW.y))*.6; }`);
    };
    detail(m, 'grass');
    const tm = terrainMesh = new T.Mesh(g, m); tm.userData.noCast = true; scene.add(tm);   // le relief reçoit les ombres sans s'en faire (acné)
    // dessiné après les autres objets opaques : son ombrage, le plus lourd de la scène, ne se calcule que là où il se voit ; le
    // léger recul en profondeur laisse gagner, à égalité, ce qui est posé à plat dessus (places, dalles), comme avant
    tm.renderOrder = 1; m.polygonOffset = true; m.polygonOffsetUnits = 1;
    // le maillage du sol pour l'herbe : hauteur et teinte de chaque sommet (321 × 321, rangées de z croissant)
    const td = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { td[i * 4] = p.getY(i); td[i * 4 + 1] = col[i * 3]; td[i * 4 + 2] = col[i * 3 + 1]; td[i * 4 + 3] = col[i * 3 + 2]; }
    terTex = new T.DataTexture(td, 321, 321, T.RGBAFormat, T.FloatType); terTex.needsUpdate = true;
  }
  // l'herbe en vrais brins autour de la caméra : des carreaux de 2 m qui la suivent, chaque brin posé sur le maillage du sol (lu
  // dans une texture, triangle par triangle), couché par le vent, sombre au pied, clair et translucide à la pointe, quelques
  // fleurs ; il ne pousse ni sur le sable ni sous ce qui est posé au sol (allées, bâtiments, bassins) : une photo prise une fois
  // d'en dessous donne la hauteur de la première surface au-dessus du sol
  function grassField() {
    if (!renderer.capabilities.isWebGL2) return;   // shortcut: pas d'herbe en WebGL 1 (texture flottante lue par le vertex shader)
    const S = 2, NB = 110, RG = 32, n = Math.ceil(RG / S) * 2;
    const cov = new T.WebGLRenderTarget(2048, 2048, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false });
    const cc = new T.OrthographicCamera(-200, 200, 240, -240, 1, 400);   // x de -200 à 200, z de -220 à 260, vue d'en dessous
    cc.position.set(0, -60, 20); cc.up.set(0, 0, 1); cc.lookAt(0, 100, 20); cc.updateMatrixWorld();
    const hide = [], cl = new T.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cl);
    scene.traverse(o => { if (o.visible && (o.isInstancedMesh || o.isPoints || o.isSprite || o === water || o === terrainMesh)) { o.visible = false; hide.push(o); } });
    scene.overrideMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
    renderer.setRenderTarget(cov); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(scene, cc);
    scene.overrideMaterial = null; renderer.setRenderTarget(null); renderer.setClearColor(cl, ca); hide.forEach(o => { o.visible = true; });
    // un brin : 3 étages de 2 sommets et une pointe ; position = (numéro du brin, hauteur relative, côté)
    const P = [], I = [];
    for (let b = 0; b < NB; b++) {
      const k = b * 7;
      [0, 1 / 3, 2 / 3].forEach(v => P.push(b, v, -1, b, v, 1)); P.push(b, 1, 0);
      I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4, k + 4, k + 5, k + 6);
    }
    const g = new T.InstancedBufferGeometry(), tl = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) tl.push([i - n / 2, j - n / 2]);
    const ring = ([x, y]) => Math.max(Math.abs(x + .5), Math.abs(y + .5)); tl.sort((a, b) => ring(a) - ring(b));
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    g.setAttribute('tile', new T.InstancedBufferAttribute(new Float32Array(tl.flat()), 2)); g.instanceCount = n * n;
    const m = new T.ShaderMaterial({ side: T.DoubleSide,
      uniforms: { ter: { value: terTex }, cov: { value: cov.texture }, covM: { value: new T.Matrix4().multiplyMatrices(cc.projectionMatrix, cc.matrixWorldInverse) },
        cen: { value: new T.Vector2() }, t: TU, RG: { value: RG }, ...SH },
      vertexShader: `#include <packing>
uniform sampler2D ter, cov; uniform mat4 covM; uniform vec2 cen; uniform float t, RG; attribute vec2 tile;
varying vec3 vW, vC, vN, vH; varying float vV, vF, vR;
${GRASS}
float h1(vec2 p){ vec3 q = fract(p.xyx*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
vec4 terr(vec2 xz){ vec2 g = (xz + 1300.)/8.125, i = floor(g), f = g - i;
 vec4 a = texture2D(ter, (i + .5)/321.), b = texture2D(ter, (i + vec2(.5, 1.5))/321.), c = texture2D(ter, (i + 1.5)/321.), d = texture2D(ter, (i + vec2(1.5, .5))/321.);
 return f.x + f.y < 1. ? a + (d - a)*f.x + (b - a)*f.y : c + (b - c)*(1. - f.x) + (d - c)*(1. - f.y); }
void main(){ float b = position.x, v = position.y, sd = position.z;
 vec2 tw = cen + tile*2., tid = floor(tw*.5 + .5);
 float r1 = h1(tid*1.37 + b*7.13), r2 = h1(tid*3.71 + b*1.91 + 17.), r3 = h1(tid*2.13 + b*5.37 + 41.), r4 = h1(tid*.73 + b*9.41 + 71.);
 vec2 root = tw + vec2(r1, r2)*2.; vec4 tr = terr(root); float H = tr.x;
 vec4 q = covM*vec4(root.x, H, root.y, 1.); vec2 cu = q.xy*.5 + .5;
 // la surface la plus basse sur 5 points autour du pied (un texel fait 20 cm) : pas de brin qui dépasse au ras d'un mur ou d'une allée
 float top = 1e4;
 if (cu.x > 0. && cu.x < 1. && cu.y > 0. && cu.y < 1.) { vec2 e = vec2(1.6/2048., 0.);
  top = -59. + 399.*min(unpackRGBAToDepth(texture2D(cov, cu)), min(min(unpackRGBAToDepth(texture2D(cov, cu + e.xy)), unpackRGBAToDepth(texture2D(cov, cu - e.xy))),
   min(unpackRGBAToDepth(texture2D(cov, cu + e.yx)), unpackRGBAToDepth(texture2D(cov, cu - e.yx))))); }
 float L = distance(root, cameraPosition.xz), lush = gvn(root*.07);
 float k = smoothstep(1.7, 2.6, H)*step(H + .9, top)*(1. - smoothstep(RG*.65, RG, L))*step(r3, .55 + .45*lush);
 float fl = step(.984 - .09*smoothstep(.5, .8, gvn(root*.05 + 3.)), r4)*step(L, 26.), hg = (.2 + .34*r4)*(.65 + .7*lush)*k;   // fleurs par taches
 float w = (.03 + .035*r1)*(1. - v*v*.85)*step(.001, k);
 float a = (r1 + r2)*6.2832; vec2 dir = vec2(cos(a), sin(a)), sdv = vec2(-dir.y, dir.x);
 float wind = sin(t*1.6 + dot(root, vec2(.21, .13)))*.5 + sin(t*2.7 + root.x*.7 + root.y*.4)*.25 + .35;
 vec2 bend = dir*(.12 + .4*r3) + vec2(.93, .37)*wind*.32;
 vec3 P = vec3(root.x + sdv.x*sd*w + bend.x*v*v*hg, H - .04 + v*hg*(1. - .3*dot(bend, bend)), root.y + sdv.y*sd*w + bend.y*v*v*hg);
 vN = normalize(vec3(dir.x*.55 + bend.x*v, 1., dir.y*.55 + bend.y*v)); vH = P; vR = 1.;
 if (fl > .5) {   // une fleur : les 7 sommets du brin font le tour d'une corolle, dans l'ordre de la bande de triangles
  float s = sd == 0. ? 6. : floor(v*3. + .5)*2. + step(0., sd), p = mod(s, 2.) > .5 ? (s + 1.)*.5 : (s < .5 ? 0. : 7. - s*.5), an = p/7.*6.2832 + r1*6.2832;
  vH = vec3(root.x + bend.x*.15*k, H + (.34 + .22*r3)*k, root.y + bend.y*.15*k); vR = (.09 + .05*r2)*k;
  P = vH + vec3(cos(an), .25*sin(an + r3*6.), sin(an))*vR; vN = vec3(0., 1., 0.); v = .5; }
 vW = P; vC = tr.yzw; vV = v; vF = fl*(1. + floor(r2*4.));
 gl_Position = projectionMatrix*viewMatrix*vec4(P, 1.); }`,
      fragmentShader: `uniform float t; varying vec3 vW, vC, vN, vH; varying float vV, vF, vR;
${GRASS}${SHD}
void main(){ vec3 s = ${sunW}, v = normalize(vW - cameraPosition), n = normalize(vN);
 vec3 base = grass(vC, vW.xz, 80.), c = base*mix(.72, 1.22, vV);   // la teinte du sol dessous, sans ses fleurs peintes
 if (vF > .5) { vec2 d = vW.xz - vH.xz; float r = length(d)/max(vR, 1e-4), th = atan(d.y, d.x);   // cœur jaune, cinq pétales
  vec3 pc = vF < 1.5 ? vec3(1., .45, .7) : vF < 2.5 ? vec3(1., .85, .25) : vF < 3.5 ? vec3(.75, .55, 1.) : vec3(1.);
  c = mix(vec3(1., .75, .15), pc*(.78 + .22*abs(cos(th*2.5))), smoothstep(.25, .35, r)); }
 float vis = sunVis(vW, vec3(0., 1., 0.));
 c = c*(mix(vec3(.62,.83,.78), vec3(.78,.93,1.), .5 + .5*n.y)*.95 + vec3(1.,.965,.88)*1.05*max(dot(n, s), 0.)*vis)
  + base*vec3(1.,.95,.7)*pow(max(dot(v, s), 0.), 3.)*vV*.6*vis;   // la pointe s'allume à contre-jour
 gl_FragColor = vec4(c, 1.); }` });
    grassMesh = new T.Mesh(g, m); grassMesh.frustumCulled = false; grassMesh.userData.noCast = true; grassMesh.layers.set(1);   // le reflet de l'eau l'ignore
    scene.add(grassMesh); grassTier();
  }
  // suit la caméra par pas de 2 m ; inutile vue de haut
  function grassFollow() {
    if (!grassMesh) return;
    grassMesh.visible = cam.position.y - ground(cam.position.x, cam.position.z) < 30;
    grassMesh.material.uniforms.cen.value.set(Math.round(cam.position.x / 2) * 2, Math.round(cam.position.z / 2) * 2);
  }

  // l'eau du lac, le cœur du décor : reflet net de la scène (rendue à part depuis sous la surface) que les vagues déforment, eau
  // turquoise et claire sur le sable qui fonce en bleu profond au large, éclats et scintillements du soleil, ronds et écume autour
  // de ce qui flotte ; transparente au bord, on voit le fond
  // coupe une vue par un plan (repère monde, côté gardé vers la normale) pris pour plan proche, comme le Reflector de three.js :
  // changer renderer.clippingPlanes entre deux rendus ferait réévaluer chaque matériau à chaque image
  const obP = new T.Plane(), obQ = new T.Vector4(), obV = new T.Vector4();
  function oblique(c, nx, ny, nz, d) {
    const e = c.projectionMatrix.elements, n = obP.setComponents(nx, ny, nz, d).applyMatrix4(c.matrixWorldInverse).normal;
    obQ.set((Math.sign(n.x) + e[8]) / e[0], (Math.sign(n.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    obV.set(n.x, n.y, n.z, obP.constant); obV.multiplyScalar(2 / obV.dot(obQ));
    e[2] = obV.x; e[6] = obV.y; e[10] = obV.z + 1; e[14] = obV.w;
  }
  const rrt = new T.WebGLRenderTarget(16, 16), rcam = new T.PerspectiveCamera(), rv = new T.Vector2(), rp = new T.Vector3(), rl = new T.Vector3(), rrot = new T.Matrix4();
  function makeWater() {
    const n2 = v => v.toFixed(2);
    const m = new T.ShaderMaterial({ transparent: true, uniforms: { t: TU, sun: { value: SUN }, fogC: { value: FOG }, refl: { value: rrt.texture }, texM: { value: new T.Matrix4() }, useR: { value: 0 }, rings: { value: [...Array(16)].map(() => new T.Vector3()) }, ...SH },
      vertexShader: 'uniform mat4 texM; varying vec3 P; varying vec4 vR; void main(){ vec4 w = modelMatrix*vec4(position,1.); P = w.xyz; vR = texM*w; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float t; uniform vec3 sun; uniform vec3 fogC; uniform sampler2D refl; uniform float useR; uniform vec3 rings[16]; varying vec3 P; varying vec4 vR;
${SHD}float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
 return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float gnd(vec2 q){ float x = q.x, z = q.y, d = length(q);
 float h = 6. + sin(x*.021)*cos(z*.017)*7. + sin(x*.047 + z*.031)*3. + cos(z*.052 - x*.013)*2.5;
 h += smoothstep(160., 420., d)*(30. + sin(x*.012 + z*.01)*16.);
 float l = smoothstep(55., 120., d); h = h*l - 7.*(1. - l);
 return h + (${n2(HY - .3)} - h)*(1. - smoothstep(30., 46., length(vec2((x - ${n2(HX)})/2.6, (z - ${n2(HZ)})/1.35)))); }
vec2 sw(vec2 p, vec2 d, float f, float a, float s){ d = normalize(d); return d*(a*f*cos(dot(p, d)*f + t*s)); }
void main(){ vec2 p = P.xz; vec3 v = normalize(P - cameraPosition); float L = length(P - cameraPosition), k = 1. - smoothstep(25., 240., L);
 vec2 g = sw(p, vec2(1., .4), .28, .12, 1.1) + sw(p, vec2(-.5, .9), .21, .1, .9) + sw(p, vec2(.8, -.7), .55, .05, 1.7) + sw(p, vec2(-.9, -.4), .73, .04, 2.1);
 g += k*(sw(p, vec2(.3, 1.), 1.3, .018, 2.9) + sw(p, vec2(1., -.2), 1.9, .012, 3.6) + sw(p, vec2(-.7, .6), 2.7, .008, 4.4) + sw(p, vec2(.15, -1.), 3.6, .006, 5.1));
 g += k*.12*(vec2(vn(p*1.7 + t*vec2(.6, .2)), vn(p*1.5 - t*vec2(.3, .5) + 9.)) - .5);
 float fo = 0.;
 for (int i = 0; i < 16; i++) { vec3 r = rings[i]; if (r.z <= 0.) break; vec2 q = p - r.xy; float l = length(q), d = l - r.z;
  if (d > -.5 && d < 45.) { g += q/max(l, .01)*.13*cos(d*2.4 - t*3.)*exp(-max(d, 0.)*.12);
   fo = max(fo, (1. - smoothstep(0., .9 + .5*vn(q*1.3 + t), d))*(.55 + .45*vn(p*2.5 + t*1.5))); } }
 vec3 n = normalize(vec3(-g.x, 1., -g.y)), r = reflect(v, n); r.y = abs(r.y);
 float fr = .02 + .98*pow(1. - max(dot(-v, n), 0.), 5.), dep = -gnd(p), dk = 1. - exp(-max(dep, 0.)*.2);
 vec3 sky = mix(vec3(.80,.96,1.), vec3(.30,.70,.98), smoothstep(0., .28, r.y)); sky = mix(sky, vec3(.03,.38,.86), smoothstep(.28, .95, r.y));
 vec3 rc = useR > .5 ? texture2D(refl, clamp(vR.xy/vR.w + n.xz*mix(.012, .05, k), .002, .998)).rgb : sky;
 vec3 body = mix(vec3(.16,.86,.9), vec3(0.,.3,.62), dk) + vec3(.05,.2,.2)*max(dot(n, sun), 0.)*(1. - dk);
 float vis = sunVis(P, vec3(0., 1., 0.));   // à l'ombre des tours et des boules : ni éclat ni scintillement, eau un peu plus sombre
 vec3 c = mix(body*(.8 + .2*vis), rc, min(1., .12 + fr));
 float s = max(dot(r, sun), 0.); c += vec3(1.,.97,.9)*(pow(s, 600.)*8. + pow(s, 60.)*.3)*vis;
 // à contre-jour, la lumière traverse le flanc des vagues tourné vers nous : vert d'eau lumineux, surtout là où c'est peu profond
 c += vec3(.12,.7,.6)*pow(max(dot(v, sun), 0.), 3.)*clamp(.35 + 3.*dot(g, -normalize(v.xz)), 0., 1.)*(1. - .6*dk)*k*.45*vis;
 c += vec3(1.)*step(.985, h21(floor(p*3.) + floor(t*6.)))*pow(s, 18.)*k*1.5*vis;
 fo = max(fo, (1. - smoothstep(.04, .22, abs(dep - .3 - .1*sin(t*1.2 + p.x*.2))))*(.35 + .65*vn(p*1.4 + t*.8))*.7);
 c = mix(c, vec3(.97,1.,1.), fo*.85);
 float a = max(max(.25 + .75*(1. - exp(-max(dep, 0.)*.45)), fr), fo)*smoothstep(0., .5, dep);
 float f = smoothstep(260., 1500., L);
 gl_FragColor = vec4(mix(c, fogC, f), mix(a, 1., f)); }` });
    // shortcut: la profondeur vient du relief calculé, pas du maillage du sol (interpolé tous les 8 m) ; au bord elle peut différer de quelques centimètres
    const w = water = new T.Mesh(new T.CircleGeometry(900, 96), m); w.rotation.x = -Math.PI / 2; w.renderOrder = -1;   // avant le verre : les boules se dessinent par-dessus l'eau
    scene.add(w);
  }
  // le reflet : la scène vue depuis le symétrique de la caméra sous la surface, coupée à la surface, à mi-résolution
  const vfr = new T.Frustum(), vpm = new T.Matrix4(), wbox = new T.Box3();
  function mirror(force) {
    cam.updateMatrixWorld();
    // dans le salon le sol a déjà son reflet : l'eau, vue de loin à travers la baie, garde le ciel ; eau hors champ : pas de reflet
    const u = water.material.uniforms, on = force || !(house.inside(pos) || house.inTank(pos)) &&
      vfr.setFromProjectionMatrix(vpm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsBox(wbox.setFromObject(water));
    u.useR.value = on ? 1 : 0;
    if (!on) return;
    renderer.getDrawingBufferSize(rv);
    const w = Math.max(2, Math.min(Q > 1 ? (SS ? 1536 : 1024) : 512, rv.x >> 1)), h = Math.max(2, Math.round(rv.y * w / rv.x));
    if (rrt.width !== w || rrt.height !== h) rrt.setSize(w, h);
    rp.setFromMatrixPosition(cam.matrixWorld); rrot.extractRotation(cam.matrixWorld);
    rl.set(0, 0, -1).applyMatrix4(rrot).add(rp); rl.y = -rl.y;
    rcam.position.set(rp.x, -rp.y, rp.z); rcam.up.set(0, 1, 0).applyMatrix4(rrot); rcam.up.y *= -1;
    rcam.lookAt(rl); rcam.near = cam.near; rcam.far = cam.far; rcam.projectionMatrix.copy(cam.projectionMatrix);
    rcam.updateMatrixWorld(); rcam.matrixWorldInverse.copy(rcam.matrixWorld).invert();
    u.texM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(rcam.projectionMatrix).multiply(rcam.matrixWorldInverse);
    oblique(rcam, 0, 1, 0, 0);
    water.visible = false; renderer.setRenderTarget(rrt); renderer.clear(); renderer.render(scene, rcam);
    renderer.setRenderTarget(null); water.visible = true;
  }

  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return new T.CanvasTexture(c); };
  // carte de normales tirée d'une image : ce qui est clair est en relief (nervures, côtes) ; k : force du relief
  const normTex = (cv, k) => {
    const w = cv.width, h = cv.height, s = cv.getContext('2d').getImageData(0, 0, w, h).data, L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = (s[i * 4] * .3 + s[i * 4 + 1] * .59 + s[i * 4 + 2] * .11) * s[i * 4 + 3] / 65025;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, nx = -(L[i - x + Math.min(x + 1, w - 1)] - L[i - x + Math.max(x - 1, 0)]) * k, ny = (L[Math.min(y + 1, h - 1) * w + x] - L[Math.max(y - 1, 0) * w + x]) * k, l = Math.sqrt(nx * nx + ny * ny + 1);
      d[i * 4] = (nx / l * .5 + .5) * 255; d[i * 4 + 1] = (ny / l * .5 + .5) * 255; d[i * 4 + 2] = (.5 / l + .5) * 255; d[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0); return new T.CanvasTexture(c);
  };
  // verre irisé : bord lumineux, film de savon arc-en-ciel, point de soleil
  const glassMat = (tint, base) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { sun: { value: SUN }, tint: { value: new T.Color(tint) }, base: { value: base } },
    vertexShader: `attribute float seed; varying vec3 N; varying vec3 V; varying float S;
void main(){ mat4 m = modelMatrix; S = .3;
#ifdef USE_INSTANCING
 m = m * instanceMatrix; S = seed;
#endif
 vec4 w = m*vec4(position,1.); N = normalize(mat3(m)*normal); V = cameraPosition - w.xyz;
 gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 sun; uniform vec3 tint; uniform float base; varying vec3 N; varying vec3 V; varying float S;
void main(){ vec3 n = normalize(N), v = normalize(V); if (!gl_FrontFacing) n = -n;
 float f = 1. - abs(dot(n, v)), rim = pow(f, 2.2);
 vec3 ir = .5 + .5*cos(6.2831*(f*1.4 + S + vec3(0.,.33,.67)));
 vec3 c = mix(tint, mix(vec3(1.), ir, .6), rim);
 float s = pow(max(dot(reflect(-v, n), sun), 0.), 90.);
 float a = (base + rim*.8 + s) * (1. - smoothstep(400., 1200., length(V)));
 gl_FragColor = vec4(c + s*1.6, clamp(a, 0., 1.)); }` });
  // bulle de savon : entièrement transparente au centre ; seul le bord, vu de biais, montre le film irisé (des remous de
  // couleurs qui glissent et s'épaississent vers le bas), plus un reflet de fenêtre devant et un plus petit sur la paroi du fond
  const bubbleMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { sun: { value: SUN }, t: TU },
    vertexShader: `varying vec3 N; varying vec3 V; varying vec3 vO; varying vec3 vN; varying float S;
void main(){ mat4 m = modelMatrix;
#ifdef USE_INSTANCING
 m = m * instanceMatrix;
#endif
 vec4 w = m*vec4(position,1.); N = normalize(mat3(m)*normal); V = cameraPosition - w.xyz; vO = normalize(position); vN = normalize(mat3(viewMatrix)*N);
 S = fract(sin(dot(m[3].xyz, vec3(12.9898, 78.233, 37.719)))*43758.5453);
 gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 sun; uniform float t; varying vec3 N; varying vec3 V; varying vec3 vO; varying vec3 vN; varying float S;
void main(){ vec3 n = normalize(N), v = normalize(V), o = vO, q = normalize(vN); if (!gl_FrontFacing) { n = -n; q = -q; }
 float f = max(1. - abs(dot(n, v)), 0.), rim = pow(f, 3.5);
 float th = .45 + .5*(1. - o.y)*.5 + .18*sin(o.x*5. + sin(o.y*4. + t*.7 + S*6.)*1.6 + t*.3) + .12*sin(o.z*6. - o.y*3. + t*.5 + S*9.);
 vec3 ir = .5 + .5*cos(6.2832*(th*1.7 + vec3(0., .33, .67)));
 vec3 c = mix(vec3(1.), ir, .8);
 vec2 h = gl_FrontFacing ? q.xy - vec2(-.36, .42) : q.xy - vec2(.3, -.36);
 float win = (1. - smoothstep(0., .1, length(max(abs(h*vec2(1., 1.3)) - vec2(.11, .07), 0.))))*(gl_FrontFacing ? .75 : .3);
 float s = pow(max(dot(reflect(-v, n), sun), 0.), 120.);
 float a = (rim*.75 + win + s)*(1. - smoothstep(400., 1200., length(V)));
 gl_FragColor = vec4(c*(1. + .25*rim) + win + s*1.6, clamp(a, 0., 1.)); }` });
  const sfx = (p) => window.sfx && window.sfx.pop(p);
  const o = new T.Object3D();

  function props() {
    const white = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .3, metalness: .1 });

    // gouttelettes des bulles qui éclatent
    const NP = 700, pp = new Float32Array(NP * 3).fill(-9999), pv = new Float32Array(NP * 3), pl = new Float32Array(NP); let pi = 0;
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3));
    const dot = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(210,250,255,.8)'); r.addColorStop(1, 'rgba(120,220,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    const pts = new T.Points(pg, new T.PointsMaterial({ size: .7, map: dot, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    pts.frustumCulled = false; scene.add(pts);
    burst = (p, s) => { for (let k = 0; k < 46; k++) { const i = pi++ % NP, v = new T.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(3, 10) * s); pp.set([p.x, p.y, p.z], i * 3); pv.set([v.x, v.y, v.z], i * 3); pl[i] = rnd(.6, 1.3); } };
    ups.push(dt => {
      for (let i = 0; i < NP; i++) {
        if (pl[i] <= 0) continue;
        pl[i] -= dt; pv[i * 3 + 1] -= 7 * dt;
        for (let j = 0; j < 3; j++) { pp[i * 3 + j] += pv[i * 3 + j] * dt; pv[i * 3 + j] *= .97; }
        if (pl[i] <= 0) pp[i * 3 + 1] = -9999;
      }
      pg.attributes.position.needsUpdate = true;
    });

    // bulles de savon géantes qui montent ; un clic les fait éclater
    const NB = 160, bg = new T.SphereGeometry(1, 28, 18), seeds = new Float32Array(NB).map(() => Math.random());
    bg.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 1));
    const bubbles = new T.InstancedMesh(bg, bubbleMat(), NB);
    bubbles.instanceMatrix.setUsage(T.DynamicDrawUsage); bubbles.frustumCulled = false; scene.add(bubbles);
    const fresh = (b, any) => { const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * 230; b.x = Math.cos(a) * r; b.z = Math.sin(a) * r; if (Math.hypot((b.x - HX) / 1.45, b.z - HZ) < 42) b.z -= 90;
      b.y = any ? rnd(Math.max(ground(b.x, b.z), 0), 75) : Math.max(ground(b.x, b.z), 0) - 1; b.s = rnd(.6, 3); b.v = rnd(.8, 2.6); b.ph = rnd(0, 6.3); b.g = any ? 1 : 0; return b; };
    const B = [...Array(NB)].map(() => fresh({}, true));
    ups.push(dt => {
      B.forEach((b, i) => {
        b.y += b.v * dt; b.g = Math.min(1, b.g + dt * .7);
        if (b.y > 95) fresh(b);
        const w = Math.sin(t * 2.3 + b.ph) * .06;
        o.position.set(b.x + Math.sin(t * .7 + b.ph) * 1.5, b.y, b.z + Math.cos(t * .6 + b.ph) * 1.5);
        o.scale.set(b.s * b.g * (1 + w), b.s * b.g * (1 - w), b.s * b.g); o.rotation.set(0, 0, 0); o.updateMatrix();
        bubbles.setMatrixAt(i, o.matrix);
      });
      bubbles.instanceMatrix.needsUpdate = true;
    });
    hits.push({ obj: bubbles, fn: r => { const b = B[r.instanceId]; burst(r.point, b.s * .6 + .4); sfx(1.6 / (b.s * .4 + .6)); fresh(b); } });

    // aquariums de verre flottants, poissons dedans ; un clic les affole
    const fishCols = [0xff8a1a, 0xffcf2a, 0x1fa0ff, 0xff5fa8, 0x47e06b];
    const tailG = new T.BufferGeometry(); tailG.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -1.1, .7, 0, -1.1, -.7, 0], 3)); tailG.computeVertexNormals();
    const bodyG = new T.SphereGeometry(1, 14, 10); bodyG.scale(1.3, .75, .42);
    [[-62, 24, -38], [72, 30, 22], [-46, 36, 66]].forEach(([x, y, z], k) => {
      const g = new T.Group(); g.position.set(x, y, z); scene.add(g);
      g.add(new T.Mesh(new T.SphereGeometry(9, 48, 32), glassMat(0x9eeaff, .05)));
      g.add(new T.Mesh(new T.SphereGeometry(8.6, 32, 24), new T.MeshBasicMaterial({ color: 0x38c8f0, transparent: true, opacity: .2, depthWrite: false })));
      const fish = [...Array(8)].map((_, i) => {
        const m = new T.MeshStandardMaterial({ color: fishCols[(i + k) % 5], emissive: fishCols[(i + k) % 5], emissiveIntensity: .25, roughness: .3, side: T.DoubleSide });
        const f = new T.Group(), tl = new T.Mesh(tailG, m); tl.position.x = -1.1; f.add(new T.Mesh(bodyG, m), tl);
        f.userData = { tl, r: rnd(2, 6.5), h: rnd(-4, 4), sp: rnd(.5, 1.1) * (Math.random() < .5 ? -1 : 1), ph: rnd(0, 6.3) };
        f.traverse(c => c.layers.set(1)); f.userData.dyn = true; g.add(f); return f;
      });
      let boost = 0, phase = 0;
      ups.push(dt => {
        boost = Math.max(0, boost - dt * 1.5); phase += dt * (1 + boost * 3);
        g.position.y = y + Math.sin(t * .5 + k * 2) * 2.2;
        fish.forEach(f => {
          const u = f.userData, a = phase * u.sp + u.ph;
          f.position.set(Math.cos(a) * u.r, u.h + Math.sin(a * 2) * .8, Math.sin(a) * u.r);
          f.rotation.y = -a - (u.sp > 0 ? Math.PI / 2 : -Math.PI / 2);
          u.tl.rotation.y = Math.sin(t * (12 + boost * 10) + u.ph) * .5;
        });
      });
      hits.push({ obj: g, fn: () => { boost = 3; burst(g.position, 1.2); sfx(.6); } });
    });

    // éoliennes blanches sur les collines du nord, tournées vers le lac
    const towerG = new T.CylinderGeometry(.35, .7, 24, 12).translate(0, 12, 0), bladeG = new T.BoxGeometry(.7, 10, .18).translate(0, 5, 0);
    for (let i = 0; i < 9; i++) {
      const a = -2.2 + i * .3 + rnd(-.06, .06), r = rnd(170, 240), x = Math.sin(a) * r, z = -Math.cos(a) * r;
      const tw = new T.Group(), hub = new T.Group(), nac = new T.Mesh(new T.BoxGeometry(1.2, 1.2, 3), white);
      tw.position.set(x, ground(x, z) - .5, z); tw.rotation.y = Math.atan2(-x, -z);
      nac.position.y = 24; hub.position.set(0, 24, 1.6); hub.userData.dyn = true;
      for (let b = 0; b < 3; b++) { const bl = new T.Mesh(bladeG, white); bl.rotation.z = b * 2.094; hub.add(bl); }
      hub.add(new T.Mesh(new T.SphereGeometry(.7, 12, 8), white));
      tw.add(new T.Mesh(towerG, white), nac, hub); scene.add(tw);
      const s = rnd(.7, 1.3); ups.push(dt => { hub.rotation.z -= dt * s; });
    }

    // arbres ronds et brillants : autour du lac (15 % de plus qu'avant), puis semés jusqu'aux grandes collines du fond, de plus en
    // plus clairsemés, avec des couronnes moins détaillées
    const trunkM = detail(new T.MeshStandardMaterial({ color: 0x8a5a2b, roughness: .9 }), 'bark'), crownM = detail(new T.MeshStandardMaterial({ color: 0xffffff, roughness: .32 }), 'leaf'), cc = new T.Color();
    [[368, 85, 340, 1], [560, 340, 720, 0]].forEach(([N, r0, r1, d]) => {
      const trunk = new T.InstancedMesh(trunkG(), trunkM, N), crown = new T.InstancedMesh(crownG(d), crownM, N);
      let n = 0;
      for (let k = 0; n < N && k < N * 25; k++) {
        const a = rnd(0, 6.283), r = rnd(r0, r1), x = Math.cos(a) * r, z = Math.sin(a) * r, h = ground(x, z), s = rnd(.7, 1.7);
        if (h < 2 || Math.hypot((x - HX) / 2.6, (z - HZ) / 1.35) < 44 || (Math.abs(x - HX) < 30 && z < HZ && z > HZ - 95) || CLEAR.some(([dx, dz, R]) => Math.hypot(x - dx, z - dz) < R + 3)) continue;   // rien dans la ville (elle a ses arbres), devant la terrasse ni dans les serres
        o.position.set(x, h - .2, z); o.scale.setScalar(s); o.rotation.set(0, rnd(0, 6), 0); o.updateMatrix(); trunk.setMatrixAt(n, o.matrix);
        o.position.y = h - .2 + 3.6 * s; o.scale.set(s, s * rnd(1, 1.35), s); o.updateMatrix(); crown.setMatrixAt(n, o.matrix);
        crown.setColorAt(n++, cc.setHSL(rnd(.24, .33), rnd(.6, .85), rnd(.36, .5)));
      }
      // les instances sont loin de l'origine : pas d'élimination par la sphère englobante d'un seul arbre
      trunk.count = crown.count = n; trunk.frustumCulled = crown.frustumCulled = false; scene.add(trunk, crown);
    });

    // palmiers sur la rive, penchés vers l'eau : tronc courbe annelé, évasé au pied, noix de coco, palmes découpées en folioles
    const palmTex = canvasTex(512, 1024, g => {   // dessinée à 256 × 512, rendue deux fois plus fine
      const w = 256, h = 512; g.scale(2, 2); g.lineCap = 'round';
      for (let y = h - 6; y > 4; y -= 6) for (const s of [-1, 1]) {
        g.strokeStyle = `hsl(${100 + rnd(-8, 10)},${55 + rnd(0, 20)}%,${30 + rnd(0, 14)}%)`; g.lineWidth = 5;
        g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * w * .3, y - 26, w / 2 + s * (w / 2 - 3), y - 58); g.stroke();
      }
      g.strokeStyle = '#7a8a3a'; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
    });
    const palmTrunkM = detail(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), 'bark');
    const frondM = detail(new T.MeshStandardMaterial({ map: palmTex, alphaTest: .5, alphaToCoverage: true, side: T.DoubleSide, roughness: .45 }), 'leaf');
    const palmG = lean => {
      const H = 7.5, cv = new T.QuadraticBezierCurve3(new T.Vector3(), new T.Vector3(lean * .25, H * .55, 0), new T.Vector3(lean, H, 0));
      const TS = 28, RS = 8, tr = new T.TubeGeometry(cv, TS, .2, RS, false), p = tr.attributes.position, c = new T.Vector3(), q = new T.Vector3();
      for (let i = 0; i <= TS; i++) {
        const u = i / TS, k = (1.35 - .45 * u) * (i % 2 ? 1 : 1.12) * (1 + .7 * Math.max(0, 1 - u * 7)); cv.getPointAt(u, c);
        for (let j = 0; j <= RS; j++) { const a = i * (RS + 1) + j; q.fromBufferAttribute(p, a).sub(c).multiplyScalar(k).add(c); p.setXYZ(a, q.x, q.y, q.z); }
      }
      const top = cv.getPoint(1), nuts = [0, 1.7, 3.3, 4.6].map(a => new T.SphereGeometry(.17, 10, 8).translate(top.x + Math.cos(a) * .3, top.y - .35, Math.sin(a) * .3));
      const paint = (g, hex) => { const cl = new T.Color(hex), n = g.attributes.position.count; g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).map((_, i) => cl.toArray()[i % 3]), 3)); return g; };
      const trunk = cat([paint(tr, 0xc9ad80), ...nuts.map(g => paint(g, 0x5e4020))]);
      // les palmes : une bande pliée en V le long d'un arc qui monte puis retombe ; u en travers, v le long de la palme
      const P = [], U = [], I = [], F = 9, R = 10;
      for (let f = 0; f < F; f++) {
        const a = f / F * 6.283 + rnd(-.2, .2), el = rnd(.35, .75), Lf = rnd(3.8, 4.8), dr = rnd(.9, 1.4), dx = Math.cos(a), dz = Math.sin(a), b = P.length / 3;
        for (let r = 0; r <= R; r++) {
          const t = r / R, x = top.x + dx * t * Lf, y = top.y + .1 + (Math.sin(el) * t - dr * t * t) * Lf, z = top.z + dz * t * Lf, w = .8 * Math.pow(Math.sin(Math.PI * Math.min(t * 1.08, 1)), .6) + .04;
          for (const s of [-1, 0, 1]) { P.push(x - dz * s * w, y + Math.abs(s) * w * .3, z + dx * s * w); U.push((s + 1) / 2, t); }
          if (r < R) { const k = b + r * 3; I.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); }
        }
      }
      const fr = new T.BufferGeometry(); fr.setAttribute('position', new T.Float32BufferAttribute(P, 3)); fr.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); fr.setIndex(I); fr.computeVertexNormals();
      return [trunk, fr];
    };
    const palms = [];
    for (let k = 0; palms.length < 64 && k < 6000; k++) {
      const a = rnd(0, 6.283), r = rnd(78, 125), x = Math.cos(a) * r, z = Math.sin(a) * r, h = ground(x, z);
      if (h < .9 || h > 3.2 || Math.hypot((x - HX) / 2.6, (z - HZ) / 1.35) < 47 || (Math.abs(x - HX) < 36 && z > 30) || CLEAR.some(([dx, dz, R]) => Math.hypot(x - dx, z - dz) < R + 3) || palms.some(p => Math.hypot(p[0] - x, p[2] - z) < 4.5)) continue;
      palms.push([x, h, z, rnd(.85, 1.25), Math.atan2(z, -x) + rnd(-.5, .5)]);   // le +x du palmier (son penchant) vers le lac
    }
    [1.3, 2.4].forEach((lean, v) => {
      const [tg, fg] = palmG(lean), L = palms.filter((_, i) => i % 2 === v), tm = new T.InstancedMesh(tg, palmTrunkM, L.length), fm = new T.InstancedMesh(fg, frondM, L.length);
      L.forEach(([x, h, z, s, ry], i) => { o.position.set(x, h - .3, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); o.updateMatrix(); tm.setMatrixAt(i, o.matrix); fm.setMatrixAt(i, o.matrix); });
      tm.frustumCulled = fm.frustumCulled = false; scene.add(tm, fm);
    });

    // plantes tropicales : grandes feuilles en cœur (oreilles d'éléphant) sur de longues tiges, au pied des palmiers ; la ville
    // s'en sert aussi près de ses buissons
    const leafTex = canvasTex(256, 512, g => {
      const w = 128, h = 256; g.scale(2, 2);
      g.strokeStyle = '#4c8a2c'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, h * .62); g.stroke();
      g.beginPath(); g.moveTo(w / 2, h * .66); g.bezierCurveTo(-w * .25, h * .6, w * .02, h * .08, w / 2, 4); g.bezierCurveTo(w * .98, h * .08, w * 1.25, h * .6, w / 2, h * .66);
      const gr = g.createLinearGradient(0, h * .66, 0, 0); gr.addColorStop(0, '#62c444'); gr.addColorStop(1, '#3f9e34'); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(190,240,140,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h * .66); g.lineTo(w / 2, 10); g.stroke(); g.lineWidth = 1.5;
      for (let y = h * .6; y > 24; y -= 16) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * w * .2, y - 10, w / 2 + s * w * .4, y - 26); g.stroke(); }
    });
    const tropicM = detail(new T.MeshStandardMaterial({ map: leafTex, normalMap: normTex(leafTex.image, 2), alphaTest: .45, alphaToCoverage: true, side: T.DoubleSide, roughness: .35 }), 'leaf');
    const tropicG = (() => {   // 8 feuilles : une bande courbée qui monte (la tige) puis s'ouvre et retombe (le limbe)
      const P = [], U = [], I = [], R = 8;
      for (let f = 0; f < 8; f++) {
        const a = f / 8 * 6.283 + rnd(-.25, .25), Lh = rnd(1.3, 1.9), Lv = rnd(1.1, 1.7), dx = Math.cos(a), dz = Math.sin(a), b = P.length / 3;
        for (let r = 0; r <= R; r++) {
          const t = r / R, hd = Lh * Math.pow(t, 1.6), y = Lv * Math.sin(t * 2.2) / Math.sin(2.2 * .71), w = .55;
          for (const s of [-1, 0, 1]) { P.push(dx * hd - dz * s * w, y + Math.abs(s) * w * .25 * t, dz * hd + dx * s * w); U.push((s + 1) / 2, t); }
          if (r < R) { const k = b + r * 3; I.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); }
        }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
      return g;
    })();
    const tint = c => Math.random() < .2 ? c.setRGB(1, .62, .55) : c.setHSL(rnd(.22, .36), rnd(.2, .6), rnd(.75, .95));   // un sur cinq rougeâtre
    flora = { tropicG, tropicM, tint };
    const tp = palms.map(([x, , z, s, ry]) => { const a = ry + rnd(1.2, 5), r = rnd(1.4, 2.6), px = x + Math.cos(a) * r, pz = z - Math.sin(a) * r; return [px, ground(px, pz), pz, s]; }).filter(p => p[1] > .6);
    const tm = new T.InstancedMesh(tropicG, tropicM, tp.length);
    tp.forEach(([x, y, z, s], i) => { o.position.set(x, y - .1, z); o.rotation.set(0, rnd(0, 6), 0); o.scale.setScalar(s * rnd(1, 1.5)); o.updateMatrix(); tm.setMatrixAt(i, o.matrix); tm.setColorAt(i, tint(cc)); });
    tm.frustumCulled = false; scene.add(tm);

    // nuages en coton
    const cloudTex = canvasTex(256, 160, (g, w, h) => {
      for (let i = 0; i < 16; i++) {
        const x = rnd(50, 206), y = rnd(70, 112) - Math.sin((x - 50) / 156 * Math.PI) * 38, r = rnd(26, 50), rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, '#fff'); rg.addColorStop(.6, 'rgba(255,255,255,.85)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      const sh = g.createLinearGradient(0, 70, 0, 150); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(150,195,230,.5)');
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = sh; g.fillRect(0, 0, w, h);
    });
    const cm = new T.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false });
    const clouds = [...Array(38)].map(() => {
      const s = new T.Sprite(cm), a = rnd(0, 6.283), r = rnd(120, 650), w = rnd(70, 160);
      s.position.set(Math.cos(a) * r, rnd(70, 160), Math.sin(a) * r); s.scale.set(w, w * .62, 1); s.userData.v = rnd(1, 3);
      scene.add(s); return s;
    });
    ups.push(dt => clouds.forEach(c => { c.position.x += c.userData.v * dt; if (c.position.x > 650) c.position.x = -650; }));

    // papillons bleus au ras de l'eau et de l'herbe
    const wingTex = canvasTex(64, 64, g => {
      const gr = g.createLinearGradient(0, 64, 64, 0); gr.addColorStop(0, '#0a4fc4'); gr.addColorStop(.55, '#2fc4f5'); gr.addColorStop(1, '#e9fdff');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 32); g.bezierCurveTo(10, 0, 64, -4, 60, 22); g.bezierCurveTo(58, 34, 30, 34, 0, 32);
      g.bezierCurveTo(22, 40, 50, 62, 34, 62); g.bezierCurveTo(20, 62, 8, 46, 0, 32); g.fill();
    });
    const wm = new T.MeshBasicMaterial({ map: wingTex, transparent: true, side: T.DoubleSide, depthWrite: false });
    const wg = new T.PlaneGeometry(1.4, 1.4).rotateX(-Math.PI / 2).translate(.7, 0, 0);
    const flies = [...Array(28)].map(() => {
      let a, r; do { a = rnd(0, 6.283); r = rnd(70, 160); } while (Math.hypot((Math.cos(a) * r - HX) / 2.6, (Math.sin(a) * r - HZ) / 1.35) < 48);   // jamais dans la ville
      const g = new T.Group(), L = new T.Mesh(wg, wm), R = new T.Mesh(wg, wm);
      R.scale.x = -1; g.add(L, R);
      g.userData = { L, R, x: Math.cos(a) * r, z: Math.sin(a) * r, ph: rnd(0, 6.3), sp: rnd(.25, .5) };
      g.traverse(c => c.layers.set(1)); scene.add(g); return g;
    });
    ups.push(() => flies.forEach(f => {
      const u = f.userData, a = t * u.sp + u.ph, x = u.x + Math.sin(a) * 9, z = u.z + Math.sin(a * 1.7) * 7;
      f.position.set(x, Math.max(ground(x, z), 0) + 2.5 + Math.sin(a * 3) * 1.2, z);
      f.rotation.y = Math.atan2(Math.cos(a) * 9, Math.cos(a * 1.7) * 11.9);
      const fl = Math.sin(t * 16 + u.ph) * .9; u.L.rotation.z = fl; u.R.rotation.z = -fl;
    }));

    // arc-en-ciel léger derrière le lac
    const rb = new T.Mesh(new T.RingGeometry(150, 175, 96, 1, 0, Math.PI), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 q; void main(){ float k = (length(q)-150.)/25.; vec3 c = clamp(abs(mod((1.-k)*.78*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); float e = smoothstep(0.,.25,k)*smoothstep(1.,.75,k)*smoothstep(0.,.45,q.y/175.); gl_FragColor = vec4(c, e*.38); }' }));
    rb.position.set(-40, -30, -330); scene.add(rb);

  }

  // --- déplacement : glisser pour regarder, ZQSD/WASD/flèches pour marcher, molette ; dedans Espace saute, C accroupit, Maj fait
  // courir ; dehors Espace/Maj pour voler
  const keys = new Set();
  let fwdHeld = false, vel = 0, drag = null, lastIn = null, wasTank = true;
  const doorBtn = document.getElementById('door'), fwdBtn = document.getElementById('fwd');
  addEventListener('keydown', e => {
    if (pov && /^(Escape|Key[WASD]|Arrow)/.test(e.code)) { leave(); return; }
    if (!live || !/^(Key[WASDC]|Arrow|Space|Shift)/.test(e.code)) return;
    keys.add(e.code); flight = null;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag || pov) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 6) return;
    flight = null; yaw -= dx * .0042; pitch = Math.max(-1.3, Math.min(1.3, pitch - dy * .0042));
  });
  canvas.addEventListener('pointerup', e => { if (drag && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 6) poke(e); drag = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (pov) return; flight = null; vel -= e.deltaY * .05; }, { passive: false });
  fwdBtn.addEventListener('pointerdown', () => { if (pov) return; fwdHeld = true; flight = null; });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => fwdBtn.addEventListener(n, () => { fwdHeld = false; }));
  // dehors, pour rentrer : on sort d'abord du dôme si on y est, on monte, on passe au-dessus de l'immeuble si on est derrière ou
  // à côté, et on redescend par la terrasse
  const homeward = () => {
    const s = house.spots, ex = city.exit(pos), from = ex.length ? ex[1] : pos, far = from.z > HZ - 17, alt = far ? city.top + 6 : HY + 25;
    return [pos.clone(), ...ex, new T.Vector3(from.x, Math.max(from.y, alt), from.z), new T.Vector3(HX, alt, HZ - (far ? 50 : 34)), s.terrace, s.doorOut, s.doorIn];
  };
  // un clic sur un dôme du lac : on quitte le salon ou le dôme où l'on est, on survole la ville et l'eau, on entre par la porte
  const visit = (out, inn, look) => {
    if (!live || pov || !house) return;
    const s = house.spots, inH = house.inside(pos) || house.inTank(pos);
    const start = inH ? [pos.clone(), ...house.offStairs(pos), s.doorIn, s.doorOut, s.terrace] : [pos.clone(), ...city.exit(pos)];
    const from = start[start.length - 1], alt = Math.max(from.y, from.z > HZ - 17 ? city.top + 6 : HY + 30), near = from.distanceTo(out) < 60;
    go([...start, ...(near ? [] : [new T.Vector3(from.x, alt, from.z), new T.Vector3(out.x, 20, out.z + 30)]), out, inn], look, 6 + from.distanceTo(out) / 40);
  };
  doorBtn.onclick = () => {
    if (!house) return;
    leave(true);
    const s = house.spots;
    if (house.inside(pos) || house.inTank(pos)) { const st = house.offStairs(pos); go([pos.clone(), ...st, s.doorIn, s.doorOut, s.terrace], new T.Vector3(0, 6, 0), 5 + st.length * .3); }
    else go([...homeward(), s.inRoom], s.desk, 4 + pos.distanceTo(s.terrace) / 45);
  };

  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function poke(e) {
    if (!live) return;
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    let best = null;
    for (const h of hits) { if (!h.obj.visible) continue; const r = ray.intersectObject(h.obj, true)[0]; if (r && (!best || r.distance < best[0].distance)) best = [r, h]; }
    if (best) best[1].fn(best[0]);
  }

  // --- l'ordinateur : la caméra s'assoit devant le bureau ; des zones cliquables suivent l'icône, la page et le bouton fermer
  const $ = id => document.getElementById(id);
  const pcui = $('pcui'), pcIcon = $('pc-icon'), pcPage = $('pc-page'), pcClose = $('pc-close'), pcBtn = $('pcbtn'), warpEl = $('warp'), hint = document.querySelector('#dock span');
  const WALK = "Glisser pour regarder, <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> marcher, <kbd>Espace</kbd> sauter, <kbd>C</kbd> s'accroupir, <kbd>Maj</kbd> courir",
    FLY = 'Glisser pour regarder, <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> voler, <kbd>Espace</kbd> monter, <kbd>Maj</kbd> descendre, clic sur une bulle ou une boule du lac';
  let hintWalk = null;
  const pa = new T.Vector3(), aim = new T.Vector3(), show = (el, on) => { if (el.hidden === on) el.hidden = !on; };
  let pov = null, pcKey = '', pcSt = -1;
  // assis devant le bureau, le regard penché de 30° : le haut de l'écran près du bord haut de la vue et l'avant de la souris
  // près du bord bas (deux équations dans le plan vertical), puis on recule et on glisse de côté juste assez pour que le bord
  // gauche de l'écran et le flanc droit de la souris tiennent dans la largeur, centrés
  const PITCH = .52, pf = new T.Vector3(), pr = new T.Vector3(), pl = new T.Vector3(), pt = new T.Vector3(), pv = new T.Vector3();
  let dockTop = 0;   // haut du dock, en pixels : la souris et le clavier restent au-dessus
  const measureDock = () => { dockTop = document.getElementById('dock').getBoundingClientRect().top; };
  addEventListener('resize', measureDock);
  const povAt = (out, look) => {
    const P = house.pc, n = P.normal, k = Math.tan(cam.fov * Math.PI / 360), ka = k * cam.aspect, c = Math.cos(PITCH), s = Math.sin(PITCH);
    pf.copy(n).multiplyScalar(-c).y -= s; pr.set(0, 1, 0).cross(n);   // regard et droite de la caméra
    const row = (q, a) => { const gx = s - a * k * c, gy = c + a * k * s; return [gx, gy, -q.dot(n) * gx + q.y * gy]; };
    const [ax, ay, r1] = row(P.at(.5, 0, pt), .95), [bx, by, r2] = row(P.mouse[0], Math.max(-.93, Math.min(-.5, 1 - 2 * (dockTop - 10) / innerHeight))), det = ax * by - ay * bx;
    out.copy(P.center).addScaledVector(n, -P.center.dot(n) - (r1 * by - ay * r2) / det).y = (ax * r2 - r1 * bx) / det;
    P.at(0, 0, pl).sub(out); pt.copy(P.mouse[1]).sub(out);
    const xl = pl.dot(pr), dl = pl.dot(pf), xm = pt.dot(pr), dm = pt.dot(pf), q = .92 * ka, back = Math.max(0, ((xm - xl) / q - dl - dm) / 2);
    out.addScaledVector(pf, -back).addScaledVector(pr, back ? xl + q * (dl + back) : (xl * dm + xm * dl) / (dl + dm));
    look.copy(out).addScaledVector(pf, 3);
    return out;
  };
  function enter() {
    if (!live || pov) return;
    measureDock();
    const s = house.spots, look = new T.Vector3(), end = povAt(new T.Vector3(), look), inRoom = house.inside(pos) || house.inTank(pos);
    // dans le salon on descend d'abord l'escalier si on y est, puis on passe devant la colonne-aquarium (à l'aller comme au retour) ;
    // dehors on rentre par la terrasse
    const st = inRoom ? house.offStairs(pos) : [], from = st.length ? st[st.length - 1] : pos, via = inRoom && from.x > HX + 2 ? [new T.Vector3(HX + 1, HY + 3.2, HZ + 5)] : [];
    pov = inRoom ? { back: from.clone(), look: from.clone().addScaledVector(dir, 10), via } : { back: s.inRoom.clone(), look: s.desk.clone(), via };
    const pts = inRoom ? [pos.clone(), ...st, ...via, end]
      : [...homeward(), end];
    go(pts, look, inRoom ? 1.4 + from.distanceTo(end) / 14 + st.length * .3 : 5 + pos.distanceTo(s.terrace) / 45);
    pcBtn.textContent = 'Revenir'; pcSt = -1;
  }
  function leave(stay) {
    if (!pov) return;
    const b = pov, had = pcui.contains(document.activeElement);
    pov = null; show(pcui, false); house.pc.hover('');
    if (!stay) go([pos.clone(), ...b.via.slice().reverse(), b.back], b.look, 1.3 + b.via.length * .4);
    pcBtn.textContent = 'Ordinateur'; hintWalk = null;
    if (had) pcBtn.focus({ preventScroll: true });
  }
  // l'écran est vu d'en haut : chaque zone cliquable devient un trapèze. Une homographie CSS envoie la boîte de l'élément,
  // posée en (0, 0) et à peu près à sa taille finale, sur les quatre coins projetés (haut-gauche, haut-droit, bas-droit, bas-gauche)
  function quad(el, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
    const w = Math.hypot(x1 - x0, y1 - y0), h = Math.hypot(x3 - x0, y3 - y0), sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
    const m = [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
    Object.assign(el.style, { width: w + 'px', height: h + 'px', transform: `matrix3d(${m.join()})` });
  }
  const zones = [[pcIcon, 'icon'], [pcPage, 'page'], [pcClose, 'close']];
  function syncPC() {
    const P = house.pc;
    show(pcui, !flight);
    if (flight) return;
    const qs = zones.map(([, n]) => { const [x, y, w, h] = P.UI[n];
      return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([u, v]) => { P.at(u / P.SW, v / P.SH, pa).project(cam); return [(pa.x + 1) / 2 * innerWidth, (1 - pa.y) / 2 * innerHeight]; }); });
    const key = qs.flat(2).map(Math.round).join();
    if (key !== pcKey) { pcKey = key; zones.forEach(([el], i) => quad(el, qs[i])); }
    const open = P.isOpen(), st = open ? P.ready() ? 2 : 1 : 0;
    show(pcClose, open); show(pcPage, st === 2);
    if (st !== pcSt) {
      if (pcSt < 0 && document.activeElement === pcBtn) (st === 2 ? pcPage : pcIcon).focus({ preventScroll: true });   // arrivé au clavier : on continue au clavier
      pcSt = st; pcui.classList.toggle('open', open);
      pcIcon.setAttribute('aria-label', open ? 'Aller sur raphael-jacquis.fr' : "Ouvrir l'aperçu de raphael-jacquis.fr");
      hint.innerHTML = ["Cliquez sur l'icône du bureau", 'Chargement du site', 'Cliquez sur la page pour y aller'][st] + ', <kbd>Échap</kbd> pour revenir';
      measureDock();
    }
  }
  // le lien suit son cours (le navigateur ouvre le site) pendant qu'on plonge dans l'écran sous un éclair blanc
  function warp() {
    warpEl.classList.remove('go'); void warpEl.offsetWidth; warpEl.classList.add('go');
    burst(house.pc.center, 1); sfx(.5);
    if (!reduce && pov) go([pos.clone(), house.pc.center.clone().addScaledVector(house.pc.normal, .15)], house.pc.center, .7);
  }
  pcIcon.addEventListener('click', e => { if (house.pc.isOpen()) warp(); else { e.preventDefault(); house.pc.open(); } });
  pcPage.addEventListener('click', warp);
  pcClose.addEventListener('click', () => house.pc.close());
  [[pcIcon, 'icon'], [pcPage, 'page'], [pcClose, 'close']].forEach(([el, n]) => {
    ['pointerenter', 'focus'].forEach(v => el.addEventListener(v, () => house.pc.hover(n)));
    ['pointerleave', 'blur'].forEach(v => el.addEventListener(v, () => house.pc.hover('')));
  });
  pcBtn.onclick = () => { if (house) pov ? leave() : enter(); };

  // trajets guidés (sortie de l'aquarium, porte) : une courbe douce, le regard glisse d'une cible à l'autre
  const tmp = new T.Vector3(), tmp2 = new T.Vector3(), prev = new T.Vector3();
  const lookAtPt = (p, k) => { const d = tmp.copy(p).sub(pos).normalize(); yaw += angDiff(Math.atan2(-d.x, -d.z), yaw) * k; pitch += (Math.asin(d.y) - pitch) * k; };
  const go = (pts, look, dur) => { flight = { curve: new T.CatmullRomCurve3(pts), t: 0, dur, a: pos.clone().addScaledVector(dir, 12), b: look }; };
  // le corps quand on marche (salon, boules du lac) : saut, accroupi, course, balancement des pas ; seule la caméra bouge, pos reste
  // à 1,7 m du sol pour les collisions
  let hop = 0, vy = 0, dip = 0, crouch = 0, bobT = 0, bobA = 0;
  function step(dt) {
    let walk = false;
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / flight.dur);
      const e = flight.t < .5 ? 4 * flight.t ** 3 : 1 - (-2 * flight.t + 2) ** 3 / 2;
      pos.copy(flight.curve.getPointAt(e));   // à vitesse régulière le long de la courbe (getPoint accélère d'un segment à l'autre)
      lookAtPt(tmp2.copy(flight.a).lerp(flight.b, e), 1 - Math.exp(-dt * 6.3));   // lissage du regard en temps, pas en images
      if (flight.t >= 1) flight = null;
    } else if (pov) { pos.lerp(povAt(pv, aim), Math.min(1, dt * 8)); lookAtPt(aim, .3); }
    else {
      prev.copy(pos);
      const inside = house.inside(pos) || city.inside(pos), shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const f = inside ? new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)) : new T.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      const r = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), mv = new T.Vector3();
      if (keys.has('KeyW') || keys.has('ArrowUp') || fwdHeld) mv.add(f);
      if (keys.has('KeyS') || keys.has('ArrowDown')) mv.sub(f);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mv.sub(r);
      if (keys.has('KeyD') || keys.has('ArrowRight')) mv.add(r);
      if (!inside && keys.has('Space')) mv.y += 1;
      if (!inside && shift) mv.y -= 1;
      const sp = inside ? (keys.has('KeyC') ? 3 : shift ? 10 : 6) : house.inTank(pos) ? 14 : 40;
      pos.addScaledVector(mv.normalize(), dt * sp).addScaledVector(f, vel * dt * (inside ? .3 : 1));
      if ((walk = inside)) {
        if (keys.has('Space') && !hop && !vy) vy = 5.2;
        if (hop || vy) { vy -= 16 * dt; hop = Math.max(0, hop + vy * dt); if (!hop && vy < 0) { dip = Math.min(.16, -vy * .025); vy = 0; } }
        bobA += ((mv.lengthSq() && !hop ? 1 : 0) - bobA) * Math.min(1, dt * 8); bobT += dt * sp * 1.15;
      }
      vel *= Math.exp(-dt * 3);
      house.collide(prev, pos); city.collide(prev, pos);
      if (!house.inside(pos) && !city.inside(pos)) pos.y = Math.min(320, Math.max(pos.y, ground(pos.x, pos.z) + 2, 1.6, city.floor(pos.x, pos.z)));
      const d = Math.hypot(pos.x, pos.z);
      if (d > 480) { pos.x *= 480 / d; pos.z *= 480 / d; }
    }
    if (!walk) { hop = vy = bobA = 0; }
    crouch += ((walk && keys.has('KeyC') ? -.75 : 0) - crouch) * Math.min(1, dt * 10); dip *= Math.exp(-dt * 10);
    cam.position.copy(pos); cam.position.y += hop + crouch + Math.sin(bobT * 2) * .045 * bobA - dip;
    dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    cam.lookAt(cam.position.x + dir.x, cam.position.y + dir.y, cam.position.z + dir.z);
  }

  // --- reflets du soleil dans l'objectif (dehors seulement)
  const fk = [[0, 300], [.3, 46], [.55, 96], [.8, 28], [1.15, 140], [1.45, 64], [1.8, 200]];
  const fl = fk.map(([, s]) => { const i = flare.appendChild(document.createElement('i')); i.style.width = i.style.height = s + 'px'; return i; });
  const sp = new T.Vector3();
  function lens() {
    sp.copy(SUN).multiplyScalar(1000).add(cam.position).project(cam);
    const on = sp.z < 1 && Math.abs(sp.x) < 1.15 && Math.abs(sp.y) < 1.15;
    flare.style.opacity = on ? Math.max(0, 1 - Math.hypot(sp.x, sp.y) * .55).toFixed(3) : 0;
    if (!on) return;
    const W = innerWidth, H = innerHeight, x = (sp.x + 1) / 2 * W, y = (1 - sp.y) / 2 * H;
    fl.forEach((el, i) => { const [k, s] = fk[i]; el.style.transform = `translate(${x + (W / 2 - x) * k - s / 2}px,${y + (H / 2 - y) * k - s / 2}px)`; });
  }

  const fogOut = [FOG.clone(), 260, 1500], fogIn = [new T.Color(0x18b4cc), 1, 24];
  // en qualité complète et sans niveau choisi, la durée des images est mesurée par tranches de 4 s dès la 3e seconde : tant que
  // l'image est suréchantillonnée, sous ~52 images/s elle cesse de l'être ; ensuite, sous ~38 images/s, un niveau plus bas à la fois
  let perfN = 0, perfMs = 0, perfT = 3, perfQ = false;
  function loop(now) {
    // le temps du rAF peut précéder le performance.now() pris au départ : un dt négatif ferait sortir la courbe de [0, 1]
    const raw = now - last, dt = Math.min(Math.max(raw / 1000, 0), .05); last = now; t += dt;
    if (auto && Q > 1 && t > perfT && raw < 1000) {   // une pause (onglet caché) ne compte pas
      perfN++; perfMs += raw;
      if (t > perfT + 4) { const ms = perfMs / perfN; perfN = perfMs = 0; perfT = t;
        if (SS) { if (ms > 19) { SS = false; size(); perfT = t + 1; perfQ = true; } }
        else if (perfQ) { if (ms > 26) { setTier(G - 1); perfT = t + 1; } else perfQ = false; } } }
    step(dt);
    const tank = house.inTank(pos), isIn = house.inside(pos) || tank, fg = tank ? fogIn : fogOut;
    if (wasTank && !tank) window.sfx && window.sfx.bloop();
    wasTank = tank;
    scene.fog.color.copy(fg[0]); scene.fog.near = fg[1]; scene.fog.far = fg[2];
    if (isIn !== lastIn) { lastIn = isIn; doorBtn.textContent = isIn ? 'Sortir' : 'Rentrer'; }
    const walking = house.inside(pos) || city.inside(pos);
    if (!pov && walking !== hintWalk) { hintWalk = walking; hint.innerHTML = walking ? WALK : FLY; }
    for (const f of ups) f(dt);
    TU.value = t; house.update(dt, t); city.update(dt, t);
    // les matrices une seule fois pour tous les rendus de l'image (reflets, vue depuis l'eau, image) : rien ne bouge entre eux
    grassFollow(); scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false;
    mirror(); house.reflect(cam, [water, city.town], Q > 1); house.through(cam, [city.town]);
    draw(); scene.matrixWorldAutoUpdate = true; hookShadow();
    if (pov) syncPC();
    if (isIn || tank) flare.style.opacity = 0; else lens();
    requestAnimationFrame(loop);
  }
  // les shaders se compilent quelques-uns par image (sous Windows un seul peut coûter 100 ms) et les gros calculs sont coupés
  // d'une image : l'intro continue de s'animer pendant que la maison se construit
  const frame = () => new Promise(r => requestAnimationFrame(r));
  async function compileBg() {
    const first = new Map();   // un objet par variante de programme : matériau, sorte d'objet, attributs de la géométrie
    scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { const k = `${m.id}|${o.type}|${!!o.isInstancedMesh}|${Object.keys(o.geometry ? o.geometry.attributes : {})}`; if (!first.has(k)) first.set(k, o); }); });
    let t0 = performance.now();
    for (const o of new Set(first.values())) {
      // shortcut: compile() de three r149 compile tout ce que donne scene.traverse ; on lui fait parcourir un seul objet
      scene.traverse = f => f(o); try { renderer.compile(scene, cam); } finally { delete scene.traverse; }
      if (performance.now() - t0 > 12) { await frame(); t0 = performance.now(); }
    }
  }
  // transparent à double face : three r149 le dessine deux fois (dos puis face) en recalculant son programme à chaque fois. Si
  // toutes les faces sont parallèles (plaques, disques, anneaux), celles vues de dos et celles vues de face ne se recouvrent
  // jamais à l'écran : une seule passe donne la même image
  function flatOnce() {
    const use = new Map(), n = new T.Vector3();
    scene.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => { if (m.transparent && m.side === T.DoubleSide) use.set(m, (use.get(m) || []).concat(o)); }); });
    const flat = o => { const a = o.geometry.attributes.normal; if (o.isInstancedMesh || !a) return false; n.fromBufferAttribute(a, 0);
      for (let i = 1; i < a.count; i++) if (a.getX(i) * n.x + a.getY(i) * n.y + a.getZ(i) * n.z < .9999) return false;
      return true; };
    use.forEach((os, m) => { m.forceSinglePass = os.every(flat); });
  }
  // three r149 juge un objet instancié sur la sphère de sa géométrie, celle d'une seule instance à l'origine : d'où frustumCulled =
  // false partout. Une sphère qui englobe toutes ses instances (fixes : posées une fois, à la construction) lui permet de ne plus
  // les dessiner hors champ, dans l'image comme dans les reflets ; géométrie à lui seul, pour ne fausser aucun autre objet
  function cullInst() {
    const use = new Map(), b = new T.Box3(), bi = new T.Box3(), m = new T.Matrix4();
    scene.traverse(o => { if (o.geometry) use.set(o.geometry, (use.get(o.geometry) || 0) + 1); });
    scene.traverse(o => {
      const g = o.geometry;
      if (!o.isInstancedMesh || o.frustumCulled || !o.count || o.instanceMatrix.usage !== T.StaticDrawUsage || use.get(g) > 1) return;
      if (!g.boundingBox) g.computeBoundingBox();
      b.makeEmpty(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); b.union(bi.copy(g.boundingBox).applyMatrix4(m)); }
      g.boundingSphere = b.getBoundingSphere(new T.Sphere()); o.frustumCulled = true;
    });
  }
  let ready = null;
  function prepare() { return ready || (ready = prep()); }
  // niveau choisi sur l'écran d'entrée : tout de suite si la maison n'est pas encore en construction, sinon au moment d'entrer
  let want = null;
  function tier(g, chosen) {
    if (g === undefined) return G;
    if (chosen) auto = false;
    if (ready) want = g; else setTier(g);
  }
  async function prep() {
    try {
      await build(); flatOnce(); cullInst(); await compileBg();
      // les shaders et les textures de tout le vol d'entrée (arrivée dans le salon, puis départ dans le bac) sont préparés ici,
      // pendant l'intro : sinon le passage de la vitre et l'arrivée dans le salon saccadent ; reflets et vue depuis l'eau aussi
      const s = house.spots, warm = (p, look) => { pos.copy(p); lookAtPt(look, 1); step(0); mirror(true); house.reflect(cam, [water, city.town]); house.through(cam, [city.town]); renderer.compile(scene, cam); draw(); };
      warm(s.tank[3], s.roomLook); warm(s.tank[0], s.tankLook);
      const up = t => { if (t && t.isTexture) renderer.initTexture(t); };   // envoi au GPU de toutes les textures, vues ou non
      scene.traverse(o => [].concat(o.material || []).forEach(m => { Object.values(m).forEach(up); if (m.uniforms) Object.values(m.uniforms).forEach(u => up(u.value)); }));
    } catch (e) { console.error('3D indisponible', e); renderer = null; }
  }
  // on démarre dans l'aquarium (la suite de l'intro), puis on traverse la vitre jusque dans le salon
  async function reveal(still) {
    await prepare();
    if (!renderer || live) return;
    if (want !== null && want !== G) setTier(want);
    live = true;
    const s = house.spots;
    if (still) { pos.copy(s.tank[3]); lookAtPt(s.roomLook, 1); }
    else { pos.copy(s.tank[0]); lookAtPt(s.tankLook, 1); flight = { curve: new T.CatmullRomCurve3(s.tank), t: 0, dur: 7, a: s.tankLook.clone(), b: s.roomLook }; }
    last = performance.now(); requestAnimationFrame(loop);
  }
  return { prepare, reveal, tier, gl1: () => !!renderer && !renderer.capabilities.isWebGL2 };
})();
