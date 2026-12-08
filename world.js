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
  // de grandes serres organiques sur les collines (construites dans city.js) : x, z, rayon ; les arbres des collines les évitent
  const DOMES = [[-40, -134, 24], [82, -100, 15], [-48, 230, 18]];
  let renderer = null, scene, cam, sunL, post = null, house = null, city = null, water = null, built = false, live = false, last = 0, t = 0, flight = null, burst = () => {};
  // qualité : 2 complète (rendu en haute dynamique lissé, halo, grain, ombres fines), 1 allégée (rendu direct, ombres plus
  // grossières, reflets plus petits) ; les écrans tactiles démarrent allégés, un ordinateur trop lent y passe tout seul
  let Q = matchMedia('(pointer: coarse)').matches ? 1 : 2;
  const ups = [], hits = [];
  const pos = new T.Vector3(), dir = new T.Vector3();
  let yaw = 0, pitch = 0;

  const dbs = new T.Vector2();
  function size() {
    if (!renderer) return;
    // en qualité complète la scène est lissée (MSAA) : la densité de pixels plafonne vers 3,7 millions de pixels
    const dpr = devicePixelRatio || 1;
    renderer.setPixelRatio(Q > 1 ? Math.min(dpr, Math.max(1, Math.min(1.75, Math.sqrt(3.7e6 / (innerWidth * innerHeight))))) : Math.min(dpr, 1.25));
    renderer.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    if (post) { renderer.getDrawingBufferSize(dbs); post.resize(dbs.x, dbs.y); }
  }
  function build() {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    scene = new T.Scene(); scene.fog = new T.Fog(FOG, 260, 1500);
    cam = new T.PerspectiveCamera(62, 1, .15, 3000); cam.layers.enable(1);   // couche 1 : petits détails que le reflet de l'eau ignore
    post = makePost(); size(); addEventListener('resize', size);
    scene.add(new T.HemisphereLight(0xc8eeff, 0x9fd4c8, .85));
    sunL = new T.DirectionalLight(0xfff6e0, 1.05); scene.add(sunL); sunShadow();
    sky(); terrain(); makeWater(); props();
    house = window.House({ T, scene, renderer, glassMat, canvasTex, hits, rnd, burst, sfx, pc: () => enter(), X: HX, Y: HY, Z: HZ });
    city = window.City({ T, scene, ground, glassMat, rnd, hits, kit: house.kit, visit, where: () => pos, CAU, SH, SHD, GRASS, DOMES, HX, HY, HZ });
    city.rings.slice(0, 16).forEach((r, i) => water.material.uniforms.rings.value[i].copy(r));
    shadowFlags(); renderer.shadowMap.needsUpdate = true;   // la carte d'ombre se calcule au premier rendu (la photo du salon)
    house.capture(); city.env(outEnv()); hookShadow();
  }

  // l'ombre du soleil : une seule carte, calculée une fois (le soleil et les bâtiments ne bougent pas) et cadrée sur la ville, la
  // jetée et le lac ; ce qui bouge (navettes, anneaux, nacelles, poissons) n'en projette pas
  function sunShadow() {
    const s = sunL.shadow, c = s.camera, tg = sunL.target.position.set(0, 0, 70), inv = new T.Matrix4(), b = new T.Box3(), v = new T.Vector3();
    sunL.position.copy(SUN).multiplyScalar(500).add(tg); scene.add(sunL.target);
    c.position.copy(sunL.position); c.lookAt(tg); c.updateMatrixWorld(); inv.copy(c.matrixWorld).invert();
    for (const x of [-112, 112]) for (const y of [-8, 72]) for (const z of [-72, 216]) b.expandByPoint(v.set(x, y, z).applyMatrix4(inv));
    Object.assign(c, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: -b.max.z - 5, far: -b.min.z + 5 }); c.updateProjectionMatrix();
    s.mapSize.setScalar(Q > 1 ? 4096 : 2048); s.bias = -.0003; s.normalBias = .1; sunL.castShadow = true;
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
    const crt = new T.WebGLCubeRenderTarget(256), cc = new T.CubeCamera(1, 3000, crt), pm = new T.PMREMGenerator(renderer);
    cc.position.set(0, 22, 75); cc.update(renderer, scene);
    const env = pm.fromCubemap(crt.texture).texture;
    pm.dispose(); crt.dispose(); return env;
  }

  // --- le rendu « 2007 » : la scène rendue en haute dynamique et lissée (MSAA × 4), puis un halo doux autour de tout ce qui
  // brille (une pyramide d'images de plus en plus petites, floutées puis recomposées), couleurs un peu adoucies, blancs qui
  // s'arrondissent au lieu de saturer, léger vignetage et grain de pellicule
  function makePost() {
    const gl2 = renderer.capabilities.isWebGL2, type = gl2 && renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType;
    const main = new T.WebGLRenderTarget(2, 2, { type, samples: gl2 ? 4 : 0 }), mips = [...Array(6)].map(() => new T.WebGLRenderTarget(2, 2, { type, depthBuffer: false }));
    const qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
    const sh = (fs, u, x) => new T.ShaderMaterial({ vertexShader: 'varying vec2 vu; void main(){ vu = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...x });
    const TAP = 'uniform sampler2D src; uniform vec2 px; varying vec2 vu; vec3 f(vec2 o){ return texture2D(src, vu + o*px).rgb; }\n';
    const down = sh(TAP + `uniform float th;
void main(){ vec3 c = (f(vec2(0.))*4. + f(vec2(-1., -1.)) + f(vec2(1., -1.)) + f(vec2(-1., 1.)) + f(vec2(1., 1.)))/8.;
 if (th > 0.) c *= smoothstep(th, th + .9, dot(c, vec3(.2126, .7152, .0722)));   // seul ce qui dépasse le blanc brille
 gl_FragColor = vec4(min(c, vec3(12.)), 1.); }`, { src: { value: null }, px: { value: new T.Vector2() }, th: { value: 0 } });
    const up = sh(TAP + `void main(){ gl_FragColor = vec4((f(vec2(-2., 0.)) + f(vec2(2., 0.)) + f(vec2(0., -2.)) + f(vec2(0., 2.))
 + (f(vec2(-1., 1.)) + f(vec2(1., 1.)) + f(vec2(-1., -1.)) + f(vec2(1., -1.)))*2.)/12., 1.); }`, { src: { value: null }, px: { value: new T.Vector2() } }, { blending: T.AdditiveBlending });
    const fin = sh(`uniform sampler2D scene; uniform sampler2D bloom; uniform float t; uniform vec2 res; varying vec2 vu;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main(){ vec3 c = texture2D(scene, vu).rgb + texture2D(bloom, vu).rgb*.1;
 c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, .97);
 vec3 e = max(c - .8, 0.); c = min(c, .8) + .2*(1. - exp(-e/.2));
 c *= 1. - .2*smoothstep(.4, 1.1, length((vu - .5)*vec2(res.x/res.y, 1.)));
 c += (h(vu*res + fract(t*7.31)*91.7) - .5)*.035;
 gl_FragColor = vec4(c, 1.); }`, { scene: { value: main.texture }, bloom: { value: mips[0].texture }, t: TU, res: { value: new T.Vector2() } });
    const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(qs, qc); };
    return {
      main,
      run() {
        let src = main;
        mips.forEach((m, i) => { const u = down.uniforms; u.src.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.th.value = i ? 0 : 1.15; pass(down, m); src = m; });
        renderer.autoClear = false;   // en remontant, chaque niveau s'ajoute au précédent
        for (let i = mips.length - 1; i > 0; i--) { const u = up.uniforms; u.src.value = mips[i].texture; u.px.value.set(1 / mips[i].width, 1 / mips[i].height); pass(up, mips[i - 1]); }
        renderer.autoClear = true;
        pass(fin, null);
      },
      resize(w, h) { main.setSize(w, h); mips.forEach((m, i) => m.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1))); fin.uniforms.res.value.set(w, h); }
    };
  }
  function draw() {
    if (Q > 1) { renderer.setRenderTarget(post.main); renderer.render(scene, cam); post.run(); }
    else renderer.render(scene, cam);
  }
  function setQ(q) {
    Q = q; size();
    const s = sunL.shadow; s.mapSize.setScalar(q > 1 ? 4096 : 2048);
    if (s.map) { s.map.dispose(); s.map = null; }
    SH.shOn.value = 0; renderer.shadowMap.needsUpdate = true;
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
    const tm = new T.Mesh(g, m); tm.userData.noCast = true; scene.add(tm);   // le relief reçoit les ombres sans s'en faire (acné)
  }

  // l'eau du lac, le cœur du décor : reflet net de la scène (rendue à part depuis sous la surface) que les vagues déforment, eau
  // turquoise et claire sur le sable qui fonce en bleu profond au large, éclats et scintillements du soleil, ronds et écume autour
  // de ce qui flotte ; transparente au bord, on voit le fond
  const rrt = new T.WebGLRenderTarget(16, 16), rcam = new T.PerspectiveCamera(), rclip = [new T.Plane(new T.Vector3(0, 1, 0), 0)], rv = new T.Vector2(), rp = new T.Vector3(), rl = new T.Vector3(), rrot = new T.Matrix4();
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
  function mirror(force) {
    const u = water.material.uniforms, on = force || !(house.inside(pos) || house.inTank(pos));
    u.useR.value = on ? 1 : 0;
    if (!on) return;   // dans le salon le sol a déjà son reflet : l'eau, vue de loin à travers la baie, garde le ciel
    renderer.getDrawingBufferSize(rv);
    const w = Math.max(2, Math.min(Q > 1 ? 1024 : 512, rv.x >> 1)), h = Math.max(2, Math.round(rv.y * w / rv.x));
    if (rrt.width !== w || rrt.height !== h) rrt.setSize(w, h);
    cam.updateMatrixWorld(); rp.setFromMatrixPosition(cam.matrixWorld); rrot.extractRotation(cam.matrixWorld);
    rl.set(0, 0, -1).applyMatrix4(rrot).add(rp); rl.y = -rl.y;
    rcam.position.set(rp.x, -rp.y, rp.z); rcam.up.set(0, 1, 0).applyMatrix4(rrot); rcam.up.y *= -1;
    rcam.lookAt(rl); rcam.near = cam.near; rcam.far = cam.far; rcam.projectionMatrix.copy(cam.projectionMatrix);
    rcam.updateMatrixWorld(); rcam.matrixWorldInverse.copy(rcam.matrixWorld).invert();
    u.texM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(rcam.projectionMatrix).multiply(rcam.matrixWorldInverse);
    water.visible = false; renderer.clippingPlanes = rclip; renderer.setRenderTarget(rrt); renderer.clear(); renderer.render(scene, rcam);
    renderer.setRenderTarget(null); renderer.clippingPlanes = []; water.visible = true;
  }

  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return new T.CanvasTexture(c); };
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
    const bubbles = new T.InstancedMesh(bg, glassMat(0xbff4ff, .02), NB);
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
    const trunkM = new T.MeshStandardMaterial({ color: 0x8a5a2b, roughness: .9 }), crownM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .32 }), cc = new T.Color();
    [[368, 85, 340, 2], [560, 340, 720, 1]].forEach(([N, r0, r1, d]) => {
      const trunk = new T.InstancedMesh(new T.CylinderGeometry(.22, .35, 3, 6).translate(0, 1.5, 0), trunkM, N), crown = new T.InstancedMesh(new T.IcosahedronGeometry(2.2, d), crownM, N);
      let n = 0;
      for (let k = 0; n < N && k < N * 25; k++) {
        const a = rnd(0, 6.283), r = rnd(r0, r1), x = Math.cos(a) * r, z = Math.sin(a) * r, h = ground(x, z), s = rnd(.7, 1.7);
        if (h < 2 || Math.hypot((x - HX) / 2.6, (z - HZ) / 1.35) < 44 || (Math.abs(x - HX) < 30 && z < HZ && z > HZ - 95) || DOMES.some(([dx, dz, R]) => Math.hypot(x - dx, z - dz) < R + 3)) continue;   // rien dans la ville (elle a ses arbres), devant la terrasse ni dans les serres
        o.position.set(x, h - .2, z); o.scale.setScalar(s); o.rotation.set(0, rnd(0, 6), 0); o.updateMatrix(); trunk.setMatrixAt(n, o.matrix);
        o.position.y = h - .2 + 3.6 * s; o.scale.set(s, s * rnd(1, 1.35), s); o.updateMatrix(); crown.setMatrixAt(n, o.matrix);
        crown.setColorAt(n++, cc.setHSL(rnd(.24, .33), rnd(.6, .85), rnd(.36, .5)));
      }
      // les instances sont loin de l'origine : pas d'élimination par la sphère englobante d'un seul arbre
      trunk.count = crown.count = n; trunk.frustumCulled = crown.frustumCulled = false; scene.add(trunk, crown);
    });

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
    const s = house.spots, ex = city.exit(pos), from = ex.length ? ex[1] : pos, far = from.z > HZ - 12, alt = far ? city.top + 6 : HY + 25;
    return [pos.clone(), ...ex, new T.Vector3(from.x, Math.max(from.y, alt), from.z), new T.Vector3(HX, alt, HZ - (far ? 50 : 34)), s.terrace, s.doorOut, s.doorIn];
  };
  // un clic sur un dôme du lac : on quitte le salon ou le dôme où l'on est, on survole la ville et l'eau, on entre par la porte
  const visit = (out, inn, look) => {
    if (!live || pov || !house) return;
    const s = house.spots, inH = house.inside(pos) || house.inTank(pos);
    const start = inH ? [pos.clone(), ...house.offStairs(pos), s.doorIn, s.doorOut, s.terrace] : [pos.clone(), ...city.exit(pos)];
    const from = start[start.length - 1], alt = Math.max(from.y, from.z > HZ - 12 ? city.top + 6 : HY + 30), near = from.distanceTo(out) < 60;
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
    for (const h of hits) { const r = ray.intersectObject(h.obj, true)[0]; if (r && (!best || r.distance < best[0].distance)) best = [r, h]; }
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
  const tmp = new T.Vector3(), prev = new T.Vector3();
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
      pos.copy(flight.curve.getPoint(e));
      lookAtPt(new T.Vector3().copy(flight.a).lerp(flight.b, e), .1);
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
  let perfN = 0, perfMs = 0;   // images et durée mesurées de la 3e à la 7e seconde, en qualité complète
  function loop(now) {
    // le temps du rAF peut précéder le performance.now() pris au départ : un dt négatif ferait sortir la courbe de [0, 1]
    const raw = now - last, dt = Math.min(Math.max(raw / 1000, 0), .05); last = now; t += dt;
    if (Q > 1 && t > 3) { if (t < 7) { perfN++; perfMs += raw; } else if (perfN) { if (perfMs / perfN > 26) setQ(1); perfN = 0; } }   // sous ~38 images/s : allégé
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
    mirror(); house.reflect(cam, [water, city.town]); house.through(cam, [city.town]);
    draw(); hookShadow();
    if (pov) syncPC();
    if (isIn || tank) flare.style.opacity = 0; else lens();
    requestAnimationFrame(loop);
  }
  function prepare() {
    if (built) return; built = true;
    try {
      build();
      pos.copy(house.spots.tank[0]); lookAtPt(house.spots.tankLook, 1); step(0);
      mirror(true); house.reflect(cam, [water, city.town]); house.through(cam, [city.town]);   // prépare aussi les rendus du reflet et de la vue depuis l'eau
      renderer.compile(scene, cam); draw();
    } catch (e) { console.error('3D indisponible', e); renderer = null; }
  }
  // on démarre dans l'aquarium (la suite de l'intro), puis on traverse la vitre jusque dans le salon
  function reveal(still) {
    prepare();
    if (!renderer || live) return;
    live = true;
    const s = house.spots;
    if (still) { pos.copy(s.tank[3]); lookAtPt(s.roomLook, 1); }
    else { pos.copy(s.tank[0]); lookAtPt(s.tankLook, 1); flight = { curve: new T.CatmullRomCurve3(s.tank), t: 0, dur: 7, a: s.tankLook.clone(), b: s.roomLook }; }
    last = performance.now(); requestAnimationFrame(loop);
  }
  return { prepare, reveal, pc: () => enter() };
})();
