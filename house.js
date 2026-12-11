// Le salon Frutiger Aero : murs blancs brillants, aquariums, escalier en spirale, suspensions en anneaux, sol miroir.
// Coordonnées locales : x vers l'est, z vers le sud ; la façade vitrée (z = -D2) regarde le lac.
window.House = K => {
  const { T, scene, renderer, glassMat, canvasTex, hits, rnd, X, Y, Z } = K;
  const W2 = 22, D2 = 15, R = 7, H = 8;                      // demi-largeur, demi-profondeur, rayon des coins, hauteur
  // vu depuis l'entrée du salon, regard vers l'est : la baie à gauche, le bassin devant elle, au fond l'escalier dans son
  // renfoncement entre la colonne-aquarium et le pan de mur au hublot, le canapé sous le hublot ; derrière soi, un second
  // canapé face au grand bac
  const STX = 17, STZ = -.5, CX = 15.6, CZ = -7, PX = 7.5, PZ = -8.4;   // escalier, colonne-aquarium, bassin
  const AR = 4.5, AA = [-85 * Math.PI / 180, 56 * Math.PI / 180], AZ = STZ + AR * Math.sin(AA[0]), AX = STX + AR * Math.cos(AA[0]);   // niche de l'escalier : rayon, arc, retour
  const F2 = H + .95, H2 = 4.2, HR = 3.3;   // l'étage : son plancher (dessus de la dalle), sa hauteur sous plafond ; rayon de la cage d'escalier
  const NS = 20, RS = F2 / NS, SD = Math.PI / 8, SA = Math.PI * .75, KT = NS - .5;   // escalier : marches, hauteur d'une marche, pas angulaire, départ ; KT : bord du palier
  const DX = -4.15, DZ = D2 - .82, DT = .85, CHX = -2.3, CHZ = 12.2;   // bureau (centre, hauteur du plateau), chaise
  const HF = 18.9, HW = [5.9, 10.1, 1.7, 5.6], HB = [19.45, 21.3, 1.1, 6.2, 5.3, 10.7];   // pan au hublot : façade, vitre (z, y), bac (x, y, z)
  const SOFA = [[11, 8, 7.3, 6], [-19.6, -.3, 7.6, 6]];   // canapés en arc : centre de l'arc (qu'ils regardent), rayon du dossier, modules
  const TB = [[14.3, 8, 0], [-15.6, -.3, 0]];   // tables basses (la première porte la petite télé)
  const MUL = [-15, -10, -5, -2.3, 2.3, 5, 10, 15];   // montants de la façade vitrée
  const PL = [[19, -11, 1.25, 0], [-18.5, 11, 1.35, 2], [1.4, 12.8, 1, 1], [-9.6, 12.8, 1.1, 0], [17.3, 3.2, 1.15, 0], [17.4, 13.1, 1.3, 0], [20.4, -6.3, 1.05, 1], [-12.4, -5.2, 1.05, 0]];   // plantes en pot (0 monstera, 1 oiseau de paradis, 2 palmier)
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
  // reflets de la pièce : le rayon réfléchi est prolongé jusqu'aux murs du salon (boîte), puis lu dans la photo à 360° prise
  // au milieu ; le plafond laqué et les murs renvoient ainsi l'escalier, les bacs et le sol au bon endroit
  const BOX = T.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
 { vec3 bq = vW - vec3(${n3(X)}, ${n3(Y)}, ${n3(Z)}), rd = reflectVec + step(abs(reflectVec), vec3(1e-4))*1e-4, bt = max((vec3(${n3(W2)}, ${n3(H)}, ${n3(D2)}) - bq)/rd, (vec3(${n3(-W2)}, 0., ${n3(-D2)}) - bq)/rd);
  if (max(max(abs(bq.x) - ${n3(W2)}, abs(bq.z) - ${n3(D2)}), max(-bq.y, bq.y - ${n3(H)})) < .05) reflectVec = normalize(bq + rd*max(min(min(bt.x, bt.y), bt.z), 0.) - vec3(0., 3.2, 0.)); }`);
  console.assert(BOX !== T.ShaderChunk.envmap_physical_pars_fragment, 'reflets en boîte : morceau de three introuvable');
  const boxed = s => { s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', BOX); };
  const INDOOR = `{ vec3 lq = vW - vec3(${n3(X)}, ${n3(Y)}, ${n3(Z)}); float inr = step(sdRoom(lq.xz), -.05)*step(lq.y, ${n3(F2 + H2 - .05)});
 reflectedLight.directDiffuse *= mix(1., .35, inr); reflectedLight.indirectDiffuse *= mix(1., .88, inr); }`;
  const neutral = m => { m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW;\n' + NZ + s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + INDOOR + '\n' + NEU);
    boxed(s); }; m.customProgramCacheKey = () => 'box'; return m; };   // une seule variante : le reflet en boîte ne joue que dans le salon
  const gloss = (color = 0xc2d0d8, roughness = .12) => { const m = neutral(new T.MeshStandardMaterial({ color, roughness })); envMats.push(m); return m; };
  const RC = { texC: { value: null }, texMC: { value: new T.Matrix4() }, kC: { value: 0 }, pxC: { value: new T.Vector2(1 / 16, 1 / 16) } };   // reflet du plafond
  const caustic = (mode, color, roughness) => {
    const m = new T.MeshStandardMaterial({ color, roughness, side: T.DoubleSide });   // laque : le plafond est presque un miroir
    m.onBeforeCompile = s => {
      s.uniforms.t = U; Object.assign(s.uniforms, RC);
      s.vertexShader = 'uniform mat4 texMC; varying vec3 vW; varying vec4 vRC;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vRC = texMC*vec4(transformed, 1.);');
      s.fragmentShader = 'uniform float t; uniform sampler2D texC; uniform float kC; uniform vec2 pxC; varying vec3 vW; varying vec4 vRC;\n' + CAU + NZ + s.fragmentShader
        .replace('#include <output_fragment>', mode ? `if (kC > .5) { vec3 v = normalize(cameraPosition - vW); vec4 o = vec4(pxC*.9*vRC.w, 0., 0.);
 vec3 r = texture2DProj(texC, vRC).rgb*.36 + (texture2DProj(texC, vRC + o*vec4(1.5, .5, 0., 0.)).rgb + texture2DProj(texC, vRC + o*vec4(-.5, 1.5, 0., 0.)).rgb
  + texture2DProj(texC, vRC + o*vec4(-1.5, -.5, 0., 0.)).rgb + texture2DProj(texC, vRC + o*vec4(.5, -1.5, 0., 0.)).rgb)*.16;
 float ed = -sdRoom(lp.xz);
 outgoingLight = mix(outgoingLight, r*vec3(.86,.98,1.), (.26 + .45*pow(1. - abs(v.y), 3.))*smoothstep(0., max(.1, fwidth(ed)*7.), ed)); }
outgoingLight += cz;
#include <output_fragment>` : '#include <output_fragment>')
        // ombre douce au pied des murs et sur le pourtour du plafond ; l'ombre du bureau sur le mur
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 lp = vW - vec3(${n3(X)}, ${n3(Y)}, ${n3(Z)});
${mode ? 'float inr = 1.;' : `vec2 inw = clamp(lp.xz, -vec2(${n3(W2 - R)}, ${n3(D2 - R)}), vec2(${n3(W2 - R)}, ${n3(D2 - R)})) - lp.xz;
float inr = step(0., dot(cameraPosition.xz - vW.xz, inw));   // face tournée vers le salon
float alc = 1. - step(${n3(AR + .3)}, length(lp.xz - vec2(${n3(STX)}, ${n3(STZ)}))); inr *= 1. - alc;   // niche de l'escalier`}
diffuseColor.rgb *= mix(vec3(1.), vec3(.6,.89,.93), inr);
${mode ? 'diffuseColor.rgb *= mix(.86, 1., smoothstep(0., 2.5, -sdRoom(lp.xz)));'
  : `diffuseColor.rgb *= mix(.8, 1., smoothstep(0., 1.4, lp.y))*(.985 + .03*fbm(vec2(lp.x + lp.z, lp.y)*1.3));
diffuseColor.rgb *= 1. - .3*step(lp.y, ${n3(DT - .08)})*(1. - smoothstep(0., .4, ${n3(DT - .08)} - lp.y))*step(${n3(D2 - .3)}, lp.z)*(1. - smoothstep(1.3, 1.7, abs(lp.x - (${n3(DX)}))));`}`)
        .replace('#include <envmap_physical_pars_fragment>', BOX)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= .85 + .3*vn(vec2(vW.x + vW.z, vW.y)*1.3);')
        // à l'intérieur le soleil direct n'entre presque pas
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.directDiffuse *= .3; reflectedLight.indirectDiffuse *= .9; reflectedLight.indirectSpecular *= mix(1., ${mode ? '2.5' : '1.8'}, inr);
` + NEU)
        // reflets d'eau dansants sur tous les murs et sur tout le plafond (posés sur son reflet), plus vifs en haut et près de l'eau
        // (grand bac, bassin, colonne, hublot) ; jour de la cage d'escalier au plafond
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float wm = max(max((1. - smoothstep(0., 9., lp.x + ${n3(W2)}))*(1. - smoothstep(8., 12., abs(lp.z))), 1. - smoothstep(5., 11., length(lp.xz - vec2(${n3(PX)}, ${n3(PZ)})))), max(1. - smoothstep(2.5, 6., length(lp.xz - vec2(${n3(CX)}, ${n3(CZ)}))), 1. - smoothstep(2., 7., length(lp.xz - vec2(${n3(HF + 1)}, ${n3((HW[0] + HW[1]) / 2)})))));
wm = max(wm, ${mode ? '.5' : '.25 + .4*smoothstep(2., 6.5, lp.y)'});
vec3 cz; { vec2 cp = ${mode ? 'lp.xz' : 'vec2(lp.x + lp.z, lp.y)'}*.42; cz = vec3(.55,.92,1.)*(cauw(cp, t, .3)*.6 + cauw(cp*1.7 + 3., t*1.3, .3)*.4)*${mode ? '.16' : '.32'}*wm; }
${mode ? '' : 'totalEmissiveRadiance += cz;'}
totalEmissiveRadiance += vec3(.9,.98,1.)*${mode ? '.3' : '.26*smoothstep(0., 7., lp.y)'}*${mode ? 'inr' : 'max(inr, 2.*alc)'}*(1. - smoothstep(3., ${mode ? '8.' : '9.'}, length(lp.xz - vec2(${n3(STX)}, ${n3(STZ)}))));`);
    };
    m.customProgramCacheKey = () => 'cau' + mode; m.extensions = { derivatives: true };   // fwidth en WebGL 1
    envMats.push(m); return m;
  };
  const white = gloss(0xd6e6ea, .1), blue = gloss(0x1d8ed6, .12), wallM = caustic(0, 0xcfe7ea, .2), ceilM = caustic(1, 0xd8eef1, .04);
  blue.side = T.DoubleSide; blue.emissive.setHex(0x0b3f78);
  const pane = new T.MeshStandardMaterial({ color: 0xd9fbff, transparent: true, opacity: .12, roughness: .03, metalness: .2, side: T.DoubleSide, depthWrite: false });
  envMats.push(pane);

  // --- coque : sol, plafond, coins arrondis, murs droits, dalle de l'étage
  // rectangle arrondi de demi-côtés w, d centré en (x, y), ajouté à un tracé
  const rrp = (s, x, y, w, d, r) => { s.moveTo(x - w + r, y - d); s.lineTo(x + w - r, y - d); s.absarc(x + w - r, y - d + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2); s.lineTo(x - w + r, y + d); s.absarc(x - w + r, y + d - r, r, Math.PI / 2, Math.PI); s.lineTo(x - w, y - d + r); s.absarc(x - w + r, y - d + r, r, Math.PI, Math.PI * 1.5); return s; };
  const rrect = (w, d, r) => rrp(new T.Shape(), 0, 0, w, d, r);
  const holed = (s, y) => { s.holes.push(new T.Path().absarc(STX, y, HR, 0, Math.PI * 2, true)); return s; };
  const cg = new T.ShapeGeometry(holed(rrect(W2, D2, R), STZ), 24); cg.rotateX(Math.PI / 2);
  const ceil = add(cg, ceilM, 0, H, 0);
  [[W2 - R, D2 - R, 0], [-(W2 - R), D2 - R, 1.5], [W2 - R, -(D2 - R), .5], [-(W2 - R), -(D2 - R), 1]].forEach(([x, z, a]) =>
    add(new T.CylinderGeometry(R, R, H, 24, 1, true, a * Math.PI, Math.PI / 2), wallM, x, H / 2, z));
  add(new T.PlaneGeometry(2 * (W2 - R), H), wallM, 0, H / 2, D2);
  add(new T.PlaneGeometry(2 * (D2 - R), H), wallM, W2, H / 2, 0).rotation.y = Math.PI / 2;
  // dalle du toit : son biseau du dessous reste au-dessus du plafond laqué (sinon il le cache), le dessus ne bouge pas (H + .95)
  const rg = new T.ExtrudeGeometry(holed(rrect(W2 + .4, D2 + .4, R + .4), -STZ), { depth: .43, bevelEnabled: true, bevelThickness: .25, bevelSize: .25, bevelSegments: 3, curveSegments: 24 });
  rg.rotateX(-Math.PI / 2); add(rg, white, 0, H + .27, 0);
  add(new T.CylinderGeometry(HR, HR, F2 - H + .1, 48, 1, true), new T.MeshStandardMaterial({ color: 0xffffff, side: T.BackSide }), STX, (H + F2 + .1) / 2, STZ);   // la cage dans la dalle
  // gorge en quart de rond tout autour : le plafond descend dans les murs sans arête, comme une coque d'un seul tenant
  {
    const CR = 1.3, J = 8, ring = [], pos = [], nor = [], idx = [], a = W2 - R, b = D2 - R;
    const side = (x0, z0, x1, z1, nx, nz) => ring.push([x0, z0, nx, nz], [x1, z1, nx, nz]);
    const corner = (cx, cz, a0) => { for (let i = 0; i <= 16; i++) { const t = a0 + i / 16 * Math.PI / 2, c = Math.cos(t), sn = Math.sin(t); ring.push([cx + c * R, cz + sn * R, -c, -sn]); } };
    side(-a, -D2, a, -D2, 0, 1); corner(a, -b, -Math.PI / 2); side(W2, -b, W2, b, -1, 0); corner(a, b, 0);
    side(a, D2, -a, D2, 0, -1); corner(-a, b, Math.PI / 2); side(-W2, b, -W2, -b, 1, 0); corner(-a, -b, Math.PI);
    ring.forEach(([x, z, nx, nz], i) => {
      for (let j = 0; j <= J; j++) { const t = j / J * Math.PI / 2, c = Math.cos(t), sn = Math.sin(t), d = CR * (1 - c);
        pos.push(x + nx * d, H - CR + CR * sn, z + nz * d); nor.push(nx * c, -sn, nz * c); }
      if (i) for (let j = 0; j < J; j++) { const p0 = (i - 1) * (J + 1) + j, p1 = p0 + J + 1; idx.push(p0, p1, p0 + 1, p1, p1 + 1, p0 + 1); }
    });
    const cove = new T.BufferGeometry(); cove.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cove.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); cove.setIndex(idx);
    add(cove, wallM);
  }

  // --- façade vitrée côté lac, porte ouverte au milieu, terrasse en demi-lune
  MUL.forEach(x => add(new T.BoxGeometry(.22, H, .3), white, x, H / 2, -D2));
  add(new T.BoxGeometry(30.2, .5, .36), white, 0, H - .25, -D2);
  [-8.65, 8.65].forEach(x => add(new T.PlaneGeometry(12.7, H), pane, x, H / 2, -D2));
  add(new T.CylinderGeometry(10, 10, .3, 48, 1, false, Math.PI / 2, Math.PI), white, 0, -.15, -D2);

  // --- sol en résine coulée d'une pièce, teintée d'eau et polie comme un miroir : la scène vue d'en dessous y est projetée,
  // à peine ondulée ; taches de soleil de la baie vitrée, ombres de contact, reflets d'eau qui dansent près des bacs
  const rt = new T.WebGLRenderTarget(16, 16), texM = new T.Matrix4(), rvp = new T.Matrix4(), vcam = new T.PerspectiveCamera();
  const blob = (x, z, r, k, w) => `ao *= 1. - ${n3(k)}*(1. - smoothstep(0., ${n3(w)}, length(p - vec2(${n3(x)}, ${n3(z)})) - ${n3(r)}));`;
  const arcPts = ([cx, cz, r, n], k = .55) => [...Array(n)].map((_, i) => { const a = ((i + .5) / n - .5) * n / (r - k); return [cx + Math.cos(a) * (r - k), cz + Math.sin(a) * (r - k)]; });
  const AO = [blob(PX, PZ, 5.8, .35, .9), blob(CX, CZ, 2.3, .4, 1), blob(STX, STZ, .45, .3, .6), blob(CHX, CHZ, .4, .35, .6), ...PL.map(([x, z, s]) => blob(x, z, .62 * s, .35, .7)),
    ...TB.map(([x, z]) => blob(x, z, .55, .3, .8)), ...SOFA.flatMap(f => arcPts(f).map(([x, z]) => blob(x, z, .45, .3, .7)))].join('\n ');
  const floorM = new T.ShaderMaterial({ extensions: { derivatives: true }, uniforms: { tex: { value: rt.texture }, texM: { value: texM }, t: U, k: { value: 0 }, px: { value: new T.Vector2(1 / 16, 1 / 16) } },
    vertexShader: 'uniform mat4 texM; varying vec4 vR; varying vec3 vW; varying vec3 vL; void main(){ vL = position; vR = texM*vec4(position,1.); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D tex; uniform float t; uniform float k; uniform vec2 px; varying vec4 vR; varying vec3 vW; varying vec3 vL; ${CAU}${NZ}
void main(){ vec2 p = vL.xz; vec3 v = normalize(cameraPosition - vW);
 vec3 base = vec3(.6,.84,.87)*(.97 + .05*fbm(p*.11 + 3.));
 float ao = mix(.72, 1., smoothstep(0., 1.4, -sdRoom(p)));
 ao = mix(ao, 1., step(p.y, -13.)*step(abs(p.x), 15.5)*.6);
 ${AO}
 { vec2 b = abs(p - vec2(${n3(DX)}, ${n3(DZ)})) - vec2(1.45, .75); ao *= 1. - .35*(1. - smoothstep(0., .7, length(max(b, 0.)) + min(max(b.x, b.y), 0.))); }
 { vec2 b = abs(p - vec2(${n3((HF + W2) / 2)}, 8.)) - vec2(${n3((W2 - HF) / 2)}, 3.5); ao *= 1. - .3*(1. - smoothstep(0., .9, length(max(b, 0.)) + min(max(b.x, b.y), 0.))); }
 ao *= 1. - .16*(1. - smoothstep(0., .8, abs(length(p - vec2(${n3(STX)}, ${n3(STZ)})) - 1.75) - 1.35));
 base = (base + vec3(1.,.95,.82)*.3*sunp(vec3(p.x, 0., p.y)))*ao;
 vec2 w = vec2(vn(p*.9 + 2.), vn(p*.8 + 9.)) - .5;   // la résine n'est pas tout à fait plane : le reflet ondule à peine
 vec4 rp = vR + vec4(w*.012*vR.w, 0., 0.), o = vec4(px*.9*vR.w, 0., 0.);
 vec3 r = texture2DProj(tex, rp).rgb*.36 + (texture2DProj(tex, rp + o*vec4(1.5, .5, 0., 0.)).rgb + texture2DProj(tex, rp + o*vec4(-.5, 1.5, 0., 0.)).rgb
  + texture2DProj(tex, rp + o*vec4(-1.5, -.5, 0., 0.)).rgb + texture2DProj(tex, rp + o*vec4(.5, -1.5, 0., 0.)).rgb)*.16;
 float ed = -sdRoom(p), fr = (.3 + .55*pow(1. - max(v.y, 0.), 3.))*k*smoothstep(0., max(.08, fwidth(ed)*7.), ed);   // au pied des murs, le flou du reflet irait chercher l'extérieur (l'herbe)
 vec3 c = mix(base, r*mix(1., ao, .4)*vec3(.92,1.,1.), fr);
 float m = (1. - smoothstep(0., 6., p.x + ${n3(W2)}))*(1. - smoothstep(8., 9.5, abs(p.y))) + 1. - smoothstep(2.3, 5., length(p - vec2(${n3(CX)}, ${n3(CZ)})))
  + 1. - smoothstep(1., 5., length(p - vec2(${n3(HF)}, 8.)));
 c += vec3(.5,.9,1.)*cauw(p*.6, t, .3)*(.035 + .1*min(m, 1.));
 gl_FragColor = vec4(c, 1.); }` });
  const fg = new T.ShapeGeometry(rrect(W2, D2, R), 24); fg.rotateX(-Math.PI / 2);
  const floor = add(fg, floorM, 0, .01, 0);
  const cp = new T.Vector3(), lk = new T.Vector3(), rot = new T.Matrix4(), v2 = new T.Vector2();
  const rtC = new T.WebGLRenderTarget(16, 16), rvpC = new T.Matrix4(), vcamC = new T.PerspectiveCamera(); RC.texC.value = rtC.texture;
  // la scène vue dans un plan horizontal (sol : sg = 1, plafond : sg = -1), rendue à demi-résolution dans r
  function pass(cam, fy, sg, r, vc, rv, tm, mesh, hide) {
    if (r.width !== v2.x || r.height !== v2.y) r.setSize(v2.x, v2.y);
    lk.set(0, 0, -1).applyMatrix4(rot).add(cp); lk.y = 2 * fy - lk.y;
    vc.position.set(cp.x, 2 * fy - cp.y, cp.z);
    vc.up.set(0, 1, 0).applyMatrix4(rot); vc.up.y *= -1;
    vc.lookAt(lk); vc.near = cam.near; vc.far = cam.far; vc.projectionMatrix.copy(cam.projectionMatrix);
    vc.updateMatrixWorld(); vc.matrixWorldInverse.copy(vc.matrixWorld).invert();
    rv.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse); tm.copy(rv).multiply(mesh.matrixWorld);
    K.oblique(vc, 0, sg, 0, -sg * fy);   // le plan coupe la vue miroir (plan proche oblique)
    mesh.visible = false; hide.forEach(m => { m.visible = false; });
    renderer.setRenderTarget(r); renderer.clear(); renderer.render(scene, vc); renderer.setRenderTarget(null);
    mesh.visible = true; hide.forEach(m => { m.visible = true; });
  }
  const vf = new T.Frustum(), vm = new T.Matrix4(), vb = new T.Box3(), seen = m => vf.intersectsBox(vb.setFromObject(m));
  function reflect(cam, hide, high = true) {
    cam.updateMatrixWorld();
    cp.setFromMatrixPosition(cam.matrixWorld);
    vf.setFromProjectionMatrix(vm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const inH = inRect(cp.x - X, cp.z - Z, 0), far2 = sR(cp) > HR + 3, hd = hide.concat(fu2);
    const fy = Y + .01, zone = Math.abs(cp.x - X) < W2 + 14 && Math.abs(cp.z - Z) < D2 + 14 && cp.y > fy && cp.y < Y + H + 4 && !(inH && cp.y > Y + H);
    // chaque reflet n'est rendu que si la surface qui le montre est dans le champ (dos à la maison sur la terrasse : aucun)
    const near = zone && (seen(floor) || seen(poolS)), up = zone && high && cp.y < Y + H - .3 && seen(ceil);
    floorM.uniforms.k.value = RC.kC.value = 0;   // pendant les rendus miroirs, sol, bassin et plafond ne lisent pas leur propre reflet
    if (near || up) {
      renderer.getDrawingBufferSize(v2); v2.set(Math.max(2, v2.x >> 1), Math.max(2, v2.y >> 1));
      floorM.uniforms.px.value.set(1 / v2.x, 1 / v2.y); RC.pxC.value.set(1 / v2.x, 1 / v2.y);
      rot.extractRotation(cam.matrixWorld);
      const gm = glassA.material; glassA.material = glassAM;   // la vue depuis l'eau n'a pas de sens dans le reflet
      if (near) pass(cam, fy, 1, rt, vcam, rvp, texM, floor, hd);
      if (up) pass(cam, Y + H, -1, rtC, vcamC, rvpC, RC.texMC.value, ceil, hd);
      glassA.material = gm;
    }
    floorM.uniforms.k.value = near ? 1 : 0; RC.kC.value = up ? 1 : 0;
    // l'étage et le salon ne se voient que par la cage d'escalier : loin d'elle, on ne dessine pas les meubles de l'autre
    fu2.visible = !((inH || inTank(cp)) && cp.y < Y + H && far2) && cp.distanceTo(home.position) < 50;   // de plus loin, on ne voit rien par les fenêtres
    heavy.forEach(m => { m.visible = !(inH && cp.y > Y + H && far2); });
  }

  const up = new T.Vector3(0, 1, 0), o = new T.Object3D(), cc = new T.Color();
  const stick = (a, b, r, m, p = home) => { const d = b.clone().sub(a), s = add(new T.CylinderGeometry(r, r, d.length(), 6), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, p); s.quaternion.setFromUnitVectors(up, d.normalize()); return s; };
  // fusionne des géométries aux mêmes attributs : un seul appel de dessin
  const mergeG = (gs, names) => {
    const out = new T.BufferGeometry(), idx = []; let n = 0;
    for (const a of names) {
      const arr = new Float32Array(gs.reduce((s, g) => s + g.attributes[a].array.length, 0)); let o = 0;
      for (const g of gs) { arr.set(g.attributes[a].array, o); o += g.attributes[a].array.length; }
      out.setAttribute(a, new T.BufferAttribute(arr, gs[0].attributes[a].itemSize));
    }
    for (const g of gs) { const c = g.attributes.position.count; if (g.index) for (const i of g.index.array) idx.push(i + n); else for (let i = 0; i < c; i++) idx.push(i + n); n += c; }
    out.setIndex(idx); return out;
  };

  // --- aquariums : un grand bac dans le mur ouest, une colonne d'eau près de l'escalier
  const TH = H - 1.2, CH = H - .6, HM = `vec3(${n3(X)}, ${n3(Y)}, ${n3(Z)})`;
  // l'eau des bacs : le trajet du regard dans l'eau (depuis la vitre ou la paroi de la colonne, ou depuis l'œil quand on
  // nage) l'éteint (le rouge d'abord) et la noie dans un bleu-vert lumineux, plus clair vers la surface : la profondeur se lit
  const WV = `float wpath(vec3 p){ vec3 c = cameraPosition - ${HM}, d = p - c; float L = length(d), e = 0.;
 if (p.x < -21.5) { vec3 i = 1./(d + 1e-5), a = (vec3(-30., .5, -8.) - c)*i, b = (vec3(-22., ${n3(.5 + TH)}, 8.) - c)*i, n = min(a, b); e = max(max(n.x, n.y), n.z); }
 else if (p.x > ${n3(HB[0] - .15)}) { vec3 i = 1./(d + 1e-5), a = (vec3(${n3(HB[0])}, ${n3(HB[2])}, ${n3(HB[4])}) - c)*i, b = (vec3(${n3(HB[1])}, ${n3(HB[3])}, ${n3(HB[5])}) - c)*i, n = min(a, b); e = max(max(n.x, n.y), n.z); }
 else { vec2 o = c.xz - vec2(${n3(CX)}, ${n3(CZ)}), q = d.xz; float A = max(dot(q, q), 1e-5), B = dot(o, q), D = B*B - A*(dot(o, o) - 3.4225); e = D > 0. ? (-B - sqrt(D))/A : 0.; }
 return L*(1. - clamp(e, 0., 1.)); }
vec3 wfog(vec3 c, vec3 w){ vec3 p = w - ${HM}; float s = wpath(p), h = clamp((p.y - .4)/7., 0., 1.);
 vec3 f = mix(vec3(.01,.27,.42), vec3(.32,.88,.96), h*h*(3. - 2.*h));
 return mix(c*exp(-s*vec3(.1,.04,.03)), f, 1. - exp(-s*.1)); }
`;
  // sable clair : rides, grains (effacés au loin, pas de scintillement), plaques de gravier, reflets dansants irisés
  const SAND = `vec3 sand(vec2 p, float t, float L){ float r = .5 + .5*sin(p.x*3.1 + p.y*1.3 + fbm(p*.7)*6.), g = 1. - smoothstep(3., 12., L);
 vec3 c = vec3(.96,.9,.74)*(.8 + .14*r + .1*fbm(p*2.3))*(1. + g*(.14*vn(p*40.) - .07));
 c = mix(c, vec3(.74,.72,.66), smoothstep(.58, .78, fbm(p*.9 + 5.))*.4);
 vec2 q = p*1.7 + vec2(fbm(p*.6 + t*.05), fbm(p*.6 + 7. - t*.04))*1.4; vec3 k = vec3(cauw(q + .03, t, .24), cauw(q, t, .24), cauw(q - .03, t, .24));
 return c*.8 + vec3(.5,.95,1.)*k*.42 + vec3(.5,.95,1.)*cauw(p*.6 + 9., t*.7, .7)*.22; }
`;
  // la même brume sur les matériaux standard des bacs (poissons, galets) ; f : leur propre retouche du shader
  const hz = (m, f, key) => { m.fog = false; m.customProgramCacheKey = () => 'hz' + key; m.onBeforeCompile = s => { if (f) f(s);
    s.vertexShader = 'varying vec3 vHW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 hw = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n hw = instanceMatrix*hw;\n#endif\n vHW = (modelMatrix*hw).xyz; }');
    s.fragmentShader = 'varying vec3 vHW;\n' + WV + s.fragmentShader.replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.rgb = wfog(gl_FragColor.rgb, vHW);'); }; return m; };
  const tankM = (hs, cyl) => new T.ShaderMaterial({ side: T.BackSide, uniforms: { t: U, hs: { value: hs }, cyl: { value: cyl } },
    vertexShader: 'varying vec3 L; varying vec3 vW; void main(){ L = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float t; uniform vec3 hs; uniform float cyl; varying vec3 L; varying vec3 vW; ${CAU}${NZ}${WV}${SAND}
void main(){ float y = clamp((L.y + hs.y)/(2.*hs.y), 0., 1.); vec3 c;
 if (cyl < .5 && L.y > hs.y - .01) {   // la surface vue d'en dessous : un miroir clair, plissé de vagues qui se croisent et parcouru de reflets
  vec2 q = L.xz*.5, w = q + .3*vec2(sin(q.y*1.7 + t*.8), cos(q.x*1.5 - t*.7));
  float f = fbm(w*1.6 + vec2(t*.12, -t*.09)), r = cauw(w*1.4, t*1.1, .25)*.6 + cauw(w*2.6 + 7., t*1.5, .25)*.4;
  c = mix(vec3(.2,.66,.76), vec3(.85,1.,1.), .25 + .45*f + .4*r)*(.85 + .15*smoothstep(0., 1.5, min(hs.x - abs(L.x), hs.z - abs(L.z)))); }
 else if (cyl < .5 && L.y < -hs.y + .01) c = sand(L.xz, t, length(vW - cameraPosition));
 else {   // les parois du fond : un dégradé profond, des reflets flous, des rideaux de lumière
  vec2 p = cyl > .5 ? vec2(atan(L.z, L.x)*2., L.y) : vec2(L.x + L.z, L.y);
  c = mix(vec3(.02,.34,.48), vec3(.12,.7,.82), smoothstep(0., .7, y)); c = mix(c, vec3(.7,.97,1.), smoothstep(.8, 1., y));
  c *= .8 + .28*fbm(p*.6 + 3.);
  c += vec3(.5,.95,1.)*(cauw(p*.9, t, .45)*.55 + cauw(p*.45 + 4., t*.8, .8)*.45)*(.12 + .3*y);
  c += vec3(.6,.95,1.)*pow(max(sin(p.x*.9 + t*.35)*sin(p.x*.37 - t*.21), 0.), 3.)*.3*(.3 + .7*y); }
 gl_FragColor = vec4(wfog(c, vW), 1.); }` });
  const tA = tankM(new T.Vector3(4, TH / 2, 8), 0);
  // la face côté salon (la première du cube) reste vide : depuis l'eau on voit le salon à travers la vitre
  add(new T.BoxGeometry(8, TH, 16), [new T.MeshBasicMaterial({ visible: false }), tA, tA, tA, tA, tA], -26, .5 + TH / 2, 0);
  // les vitres épaisses : presque invisibles de face, plus brillantes de biais, des reflets de verre poli (bandes douces et un
  // trait vif), un liseré cyan et un halo le long des tranches ; sur la colonne, des reflets verticaux qui suivent le regard
  const aquaGlass = (cyl, np = 3) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, extensions: { derivatives: true }, uniforms: { cyl: { value: cyl }, np: { value: np } },
    vertexShader: 'varying vec3 vW; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float cyl; uniform float np; varying vec3 vW; varying vec2 vU;
void main(){ vec3 v = normalize(cameraPosition - vW), n = cyl > .5 ? normalize(vec3(vW.x - ${n3(X + CX)}, 0., vW.z - ${n3(Z + CZ)})) : vec3(1., 0., 0.);
 float f = pow(max(1. - abs(dot(n, v)), 0.), 3.), y = vU.y, e, g;
 if (cyl > .5) { vec2 r = normalize(reflect(-v, n).xz + 1e-5); e = min(y, 1. - y)*${n3(CH)};
  g = pow(max(dot(r, vec2(-.707, .707)), 0.), 90.)*.5 + pow(max(dot(r, vec2(.8, .6)), 0.), 6.)*.1 + pow(max(dot(r, vec2(-.2, -.98)), 0.), 300.)*.45; }
 else { float u = fract(vU.x*np), d = u*1.6 + y*.9 + .2*v.z, aw = fwidth(d); e = min(min(u, 1. - u)*16./np, min(y, 1. - y)*${n3(TH)});
  g = smoothstep(0., .12, d - .55)*(1. - smoothstep(.12, .5, d - .55))*.1 + (1. - smoothstep(0., .012 + aw, abs(d - 1.28)))*.22 + smoothstep(0., .06, d - 1.36)*(1. - smoothstep(.06, .2, d - 1.36))*.07; }
 float edge = (1. - smoothstep(.1, .22, e))*.45 + (1. - smoothstep(.1, .8, e))*.12;
 g += smoothstep(.75, 1., y)*.08;
 gl_FragColor = vec4(mix(vec3(.88,.98,1.), vec3(.35,1.,.92), min(edge*2., 1.)), clamp(.03 + .4*f + g + edge, 0., .9)); }` });
  const glassAM = aquaGlass(0);
  const glassA = add(new T.PlaneGeometry(16, TH), glassAM, -W2, .5 + TH / 2, 0); glassA.rotation.y = Math.PI / 2;
  add(new T.BoxGeometry(.6, .5, 16.4), white, -W2, .25, 0); add(new T.BoxGeometry(.6, .7, 16.4), white, -W2, H - .35, 0);
  const bars = [-8, -2.67, 2.67, 8].map(z => add(new T.BoxGeometry(.32, H, .26), white, -W2, H / 2, z));
  const led = new T.MeshBasicMaterial({ color: 0x6ff0ff });   // filets lumineux sous le capot et au pied des bacs
  [H - .72, .51].forEach(y => add(new T.BoxGeometry(.05, .035, 16), led, -W2 + .29, y, 0));
  // vu de l'intérieur du bac, la vitre montre le salon à travers l'eau : le salon est rendu à part (sans le bac, ses montants
  // ni le brouillard d'eau), puis réfracté par une vitre qu'agitent les remous, teinté selon l'épaisseur d'eau traversée
  // (le rouge s'éteint d'abord) et parcouru de reflets ; de biais, la vitre renvoie l'intérieur du bac comme un miroir
  const wrt = new T.WebGLRenderTarget(16, 16);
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
    glassA.material = on ? waterM : glassAM;
    if (!on) return;
    renderer.getDrawingBufferSize(v2);
    const w = Math.max(2, v2.x >> 1), h = Math.max(2, v2.y >> 1), f = scene.fog, fn = f.near, ff = f.far;
    if (wrt.width !== w || wrt.height !== h) wrt.setSize(w, h);
    f.near = 1e5; f.far = 2e5; glassA.visible = false; hide.forEach(m => { m.visible = false; }); bars.forEach(b => { b.visible = false; });
    // la vitre coupe la vue (plan proche oblique) le temps de ce rendu, puis la caméra retrouve sa projection
    cam.updateMatrixWorld(); const e = cam.projectionMatrix.elements, sv = [e[2], e[6], e[10], e[14]]; K.oblique(cam, 1, 0, 0, W2 - X);
    renderer.setRenderTarget(wrt); renderer.clear(); renderer.render(scene, cam);
    renderer.setRenderTarget(null); [e[2], e[6], e[10], e[14]] = sv;
    f.near = fn; f.far = ff; glassA.visible = true; hide.forEach(m => { m.visible = true; }); bars.forEach(b => { b.visible = true; });
    waterM.uniforms.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  const shell = gloss();   // coque du bac vue du dehors (faces tournées vers l'extérieur seulement)
  add(new T.PlaneGeometry(16.8, H + .4), shell, -30.3, H / 2, 0).rotation.y = -Math.PI / 2;
  [-8.4, 8.4].forEach(z => { add(new T.PlaneGeometry(8.4, H + .4), shell, -26.1, H / 2, z).rotation.y = z < 0 ? Math.PI : 0; });
  add(new T.PlaneGeometry(8.4, 16.8), shell, -26.1, H + .2, 0).rotation.x = -Math.PI / 2;
  add(new T.CylinderGeometry(1.85, 1.85, CH, 40, 1, true), tankM(new T.Vector3(1.85, CH / 2, 1.85), 1), CX, CH / 2 + .3, CZ);
  const sandM = new T.ShaderMaterial({ uniforms: { t: U }, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float t; varying vec3 vW; ${CAU}${NZ}${WV}${SAND}
void main(){ vec3 p = vW - ${HM}; gl_FragColor = vec4(wfog(sand(p.xz*1.3, t, length(vW - cameraPosition)), vW), 1.); }` });
  add(new T.CircleGeometry(1.85, 48).rotateX(-Math.PI / 2), sandM, CX, .32, CZ);
  const glassC = add(new T.CylinderGeometry(1.95, 1.95, CH, 64, 1, true), aquaGlass(1), CX, CH / 2 + .3, CZ);
  [.15, H - .15].forEach(y => add(new T.CylinderGeometry(2.3, 2.3, .3, 48), y > 1 ? blue : white, CX, y, CZ));
  [.31, H - .31].forEach(y => add(new T.TorusGeometry(1.98, .03, 6, 96).rotateX(Math.PI / 2), led, CX, y, CZ));
  // le pan de mur épais au hublot : façade laquée percée d'une vitre aux coins ronds, cadre bleu épais, petit bac derrière ;
  // côté escalier il finit en pilier qui s'évase jusqu'au sol comme une vague, côté jardin en pilier droit
  const [hz0, hz1, hy0, hy1] = HW, [bx0, bx1, by0, by1, bz0, bz1] = HB, hzm = (hz0 + hz1) / 2, hym = (hy0 + hy1) / 2;
  const tP = tankM(new T.Vector3((bx1 - bx0) / 2, (by1 - by0) / 2, (bz1 - bz0) / 2), 0);
  add(new T.BoxGeometry(bx1 - bx0, by1 - by0, bz1 - bz0), [tP, new T.MeshBasicMaterial({ visible: false }), tP, tP, tP, tP], (bx0 + bx1) / 2, (by0 + by1) / 2, (bz0 + bz1) / 2);
  {
    const plate = rrp(new T.Shape(), 8, H / 2, 3.4, H / 2 + .1, .01); plate.holes.push(rrp(new T.Path(), hzm, hym, (hz1 - hz0) / 2, (hy1 - hy0) / 2, .85));
    const pg = new T.ExtrudeGeometry(plate, { depth: bx0 - HF - .3, bevelEnabled: true, bevelThickness: .15, bevelSize: .15, bevelSegments: 4, curveSegments: 20 });
    pg.rotateY(-Math.PI / 2).translate(bx0 - .15, 0, 0); add(pg, white);
    const fr = rrp(new T.Shape(), hzm, hym, (hz1 - hz0) / 2 + .2, (hy1 - hy0) / 2 + .2, 1.05); fr.holes.push(rrp(new T.Path(), hzm, hym, (hz1 - hz0) / 2 - .04, (hy1 - hy0) / 2 - .04, .81));
    const fg2 = new T.ExtrudeGeometry(fr, { depth: .5, bevelEnabled: true, bevelThickness: .09, bevelSize: .09, bevelSegments: 4, curveSegments: 20 });
    fg2.rotateY(-Math.PI / 2).translate(HF + .38, 0, 0); add(fg2, blue);
    const pil = (x, z, prof) => add(new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(r, y)), 48), white, x, 0, z);
    pil(HF + 1.55, hz0 - 1.6, [[0, 0], [2.35, 0], [2.2, .06], [1.9, .3], [1.66, .8], [1.56, 1.6], [1.55, H + .1], [0, H + .1]]);
    pil(HF + 1.1, hz1 + 1.6, [[0, 0], [1.3, 0], [1.16, .15], [1.1, .5], [1.1, H + .1], [0, H + .1]]);
  }
  const glassP = add(new T.PlaneGeometry(hz1 - hz0, hy1 - hy0), aquaGlass(0, 1), HF + .3, hym, hzm); glassP.rotation.y = Math.PI / 2;
  [hy0 - .02, hy1 + .02].forEach(y => add(new T.BoxGeometry(.04, .035, hz1 - hz0 - 1.4), led, HF + .32, y, hzm));
  const inC = (r = 1.6) => { const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * r; return [CX + Math.cos(a) * d, CZ + Math.sin(a) * d]; };
  // plantes d'eau : de longs rubans (vallisnérie) qui se vrillent et ondulent, en massifs au fond du bac, des touffes
  // d'échinodorus aux feuilles en lance, un gazon fin devant ; bords lissés (couverture alpha), nervures qui s'effacent au
  // lieu de scintiller, quelques pieds cuivrés, la feuille s'allume vue à contre-jour vers la surface
  const kelpM = new T.ShaderMaterial({ side: T.DoubleSide, clipping: true, alphaToCoverage: true, extensions: { derivatives: true }, uniforms: { t: U, kind: { value: 0 } },   // découpées avec le bac quand on rend le salon vu de l'eau
    vertexShader: `#include <clipping_planes_pars_vertex>
uniform float t; uniform float kind; varying vec2 vU; varying float vH; varying vec3 vW;
void main(){ float k = uv.y, ph = instanceMatrix[3][0]*.7 + instanceMatrix[3][2]*1.3; vec3 p = position;
 if (kind < .5) { float a = k*1.6 + ph; p = vec3(p.x*cos(a), p.y, p.x*sin(a)); } else p.z += k*k*.35 - abs(p.x)*.15;
 vec4 w = instanceMatrix*vec4(p, 1.); float sw = kind < .5 ? 1. : .25;
 w.x += sin(t*1.3 + ph + k*3.)*.35*k*k*sw; w.z += cos(t*1.05 + ph + k*2.)*.28*k*k*sw;
 vU = uv; vH = fract(sin(ph*12.9898)*43758.5453);
 vec4 ww = modelMatrix*w; vW = ww.xyz; vec4 mvPosition = viewMatrix*ww; gl_Position = projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
uniform float kind; varying vec2 vU; varying float vH; varying vec3 vW; ${WV}
void main(){
#include <clipping_planes_fragment>
 float e = abs(vU.x - .5)*2., y = vU.y, b = clamp((y - .22)/.78, 0., 1.), tip = clamp((y - .9)/.1, 0., 1.);
 float w = kind < .5 ? (.95 - y*.3)*sqrt(max(1. - tip*tip, 0.)) : max(.1*(1. - b*3.), pow(max(sin(b*3.1416), 0.), .7));
 float aa = fwidth(e), a = 1. - smoothstep(w - aa, w + aa, e);
 if (a < .02) discard;
 float r = e/max(w, .01), red = step(.86, vH), lime = step(vH, .2);
 vec3 c = mix(mix(vec3(.02,.28,.1), vec3(.45,.04,.1), red), mix(mix(vec3(.5,.95,.32), vec3(.8,1.,.3), lime), vec3(1.,.42,.5), red), y)*(.85 + .3*vH);
 c *= .78 + .22*smoothstep(1., .25, r);
 c += vec3(.3,.42,.14)*(1. - smoothstep(.025, .025 + 2.*aa, e));   // nervure centrale claire
 float N = kind < .5 ? 7. : 11.;
 c *= 1. + .07*sin(r*N*6.2832)*(1. - smoothstep(.15, .5, fwidth(r*N)));   // fines nervures, effacées quand elles passent sous le pixel
 vec3 v = normalize(cameraPosition - vW);
 c += vec3(.45,.7,.15)*pow(max(-v.y, 0.), 1.5)*(.25 + .5*y);
 c += vec3(.5,1.,.8)*pow(max(1. - abs(r - .45 - .15*sin(y*9. + vH*6.)), 0.), 10.)*.12;   // reflet glacé le long du limbe
 gl_FragColor = vec4(wfog(c, vW), a); }` });
  const kl = [];
  for (let c = 0; c < 13; c++) {   // dix massifs au fond, trois au milieu
    const cx = c < 10 ? rnd(-29.5, -26.8) : rnd(-26.3, -24.8), cz = c < 10 ? -7 + c * 1.55 + rnd(-.4, .4) : rnd(-6.5, 6.5);
    for (let j = 0, n = 7 + (c % 5); j < n; j++) kl.push([cx + rnd(-.45, .45), .5, Math.max(-7.7, Math.min(7.7, cz + rnd(-.45, .45))), rnd(3.4, 6.5) * (c < 10 ? 1 : .7)]);
  }
  for (let i = 0; i < 18; i++) { const [x, z] = inC(1.3); kl.push([x, .3, z, rnd(3.8, 7)]); }
  for (let i = 0; i < 34; i++) { const back = i < 22; kl.push([back ? rnd(bx1 - .7, bx1 - .2) : rnd(bx0 + .3, bx1 - .6), by0, rnd(bz0 + .25, bz1 - .25), back ? rnd(2.6, 4.5) : rnd(1.2, 2.6)]); }
  const kelp = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 1, 12).translate(0, .5, 0), kelpM, kl.length);
  kl.forEach(([x, y, z, h], i) => { o.position.set(x, y, z); o.rotation.set(0, rnd(0, 3.14), 0); const w = rnd(.1, .19); o.scale.set(w, h, w); o.updateMatrix(); kelp.setMatrixAt(i, o.matrix); });
  const swordM = kelpM.clone(); swordM.uniforms.t = U; swordM.uniforms.kind.value = 1;
  const tufts = [...[...Array(7)].map(() => [rnd(-27, -24), .5, rnd(-7, 7), 7]), [CX + .7, .3, CZ - .5, 5], [CX - .8, .3, CZ + .4, 5], ...[...Array(4)].map((_, i) => [rnd(bx0 + .4, bx1 - .4), by0, bz0 + .7 + i * 1.15, 6])];
  const clumps = [...Array(26)].map(() => [rnd(-25, -22.6), rnd(-7.6, 7.6)]);
  const sword = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 1, 8).translate(0, .5, 0), swordM, tufts.reduce((n, c) => n + c[3], 0) + clumps.length * 12);
  let si = 0; tufts.forEach(([x, y, z, n]) => { for (let j = 0; j < n; j++) {
    o.position.set(x + rnd(-.15, .15), y, z + rnd(-.15, .15)); o.rotation.set(rnd(.15, .55), j * 6.283 / n + rnd(-.3, .3), 0, 'YXZ'); o.scale.set(rnd(.35, .55), rnd(1.1, 2.1), 1); o.updateMatrix(); sword.setMatrixAt(si++, o.matrix); } });
  clumps.forEach(([x, z]) => { for (let j = 0; j < 12; j++) {   // gazon : de petites lames serrées
    o.position.set(x + rnd(-.2, .2), .5, z + rnd(-.2, .2)); o.rotation.set(rnd(.05, .5), rnd(0, 6.3), 0, 'YXZ'); o.scale.set(rnd(.05, .08), rnd(.2, .45), .25); o.updateMatrix(); sword.setMatrixAt(si++, o.matrix); } });
  kelp.frustumCulled = sword.frustumCulled = false; home.add(kelp, sword);
  // galets lisses et vernis (blancs, nacrés, quelques pastel) et un lit de petits cailloux
  const stoneG = new T.SphereGeometry(1, 32, 20), sq = stoneG.attributes.position;
  for (let i = 0; i < sq.count; i++) { const x = sq.getX(i), y = sq.getY(i), z = sq.getZ(i), k = 1 + .13 * Math.sin(x * 2.1 + z * 1.7 + 1) + .07 * Math.sin(y * 3.3 + x * 2.9) + .04 * Math.sin(z * 5.1 - y * 2.3); sq.setXYZ(i, x * k, Math.max(y * k, -.2) * .6, z * k); }
  stoneG.computeVertexNormals();
  const SC = [0xf4f6f2, 0xe4ebe8, 0xd8ccb6, 0xbfe9e4, 0xf2d6de, 0x9fb0b8];
  const stoneM = hz(new T.MeshPhysicalMaterial({ roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }), null, 'stone'); envMats.push(stoneM);
  const big = [...[...Array(9)].map(() => [rnd(-29.3, -22.8), rnd(-7.3, 7.3), .5, rnd(.3, .85)]), ...[...Array(3)].map(() => [...inC(1.3), .3, rnd(.18, .35)]), ...[...Array(4)].map(() => [rnd(bx0 + .4, bx1 - .3), rnd(bz0 + .5, bz1 - .5), by0, rnd(.2, .42)])];
  const PN = 340, stones = new T.InstancedMesh(stoneG, stoneM, big.length), pebs = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), stoneM, PN);
  big.forEach(([x, z, y, s], i) => { o.position.set(x, y, z); o.rotation.set(0, rnd(0, 6.3), 0); o.scale.set(s * rnd(.8, 1.3), s, s * rnd(.8, 1.2)); o.updateMatrix(); stones.setMatrixAt(i, o.matrix); stones.setColorAt(i, cc.setHex(SC[i % SC.length])); });
  for (let i = 0; i < PN; i++) {
    const a = i < 250, hb = i >= 300, [x, z] = a ? [rnd(-29.6, -22.4), rnd(-7.6, 7.6)] : hb ? [rnd(bx0 + .1, bx1 - .1), rnd(bz0 + .1, bz1 - .1)] : inC(), s = rnd(.03, .1);
    o.position.set(x, a ? .5 : hb ? by0 : .32, z); o.rotation.set(0, rnd(0, 6.3), 0); o.scale.set(s * rnd(1, 1.6), s * .6, s); o.updateMatrix();
    pebs.setMatrixAt(i, o.matrix); pebs.setColorAt(i, cc.setHex(SC[i % SC.length]).multiplyScalar(rnd(.85, 1.05)));
  }
  home.add(stones, pebs);
  // poissons : un corps fuselé (affiné vers la queue, le dos bombé) et des nageoires translucides à rayons, qui ondulent ensemble
  // depuis le milieu du corps ; sept espèces (silhouette, robe), dos plus foncé, ventre nacré, écailles, opercule, vernis et
  // reflets irisés. Le battement est calculé dans le shader, d'après une phase par poisson
  const NF = 40, NA = 27, NC = 34;   // grand bac, colonne, hublot
  const SWAY = 'float sway(float x, float ph){ float d = max(.1 - x, 0.); return sin(ph - x*4.)*.1*d*d; }\n';
  const phA = new T.InstancedBufferAttribute(new Float32Array(NF), 1), patA = new T.InstancedBufferAttribute(new Float32Array(NF), 1);
  phA.setUsage(T.DynamicDrawUsage);
  const bodyG = new T.SphereGeometry(1, 40, 24), bpos = bodyG.attributes.position;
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
  const fishM = hz(new T.MeshPhysicalMaterial({ roughness: .3, clearcoat: .7, clearcoatRoughness: .15, iridescence: .45, iridescenceIOR: 1.35, iridescenceThicknessRange: [200, 520], emissive: 0x0d2a38 }), s => {
    s.vertexShader = 'attribute float aPh; attribute float aPat; varying vec3 vL; varying float vPat;\n' + SWAY + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vPat = aPat; transformed.z += sway(position.x, aPh);');
    s.fragmentShader = 'varying vec3 vL; varying float vPat;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
vec3 bc = diffuseColor.rgb;
if (vPat < .5) { float b = min(min(abs(vL.x - .34), abs(vL.x + .06 + .03*vL.y)), abs(vL.x + .44)) + .012*sin(vL.y*30.);
 bc = mix(bc, vec3(.04,.06,.1), smoothstep(.085, .07, b)); bc = mix(bc, vec3(1.), smoothstep(.065, .05, b)); }
else if (vPat < 1.5) { float l = vL.y - .03 + .06*vL.x; bc = mix(bc, vec3(.4,1.,1.), smoothstep(.045, .025, abs(l))*smoothstep(.62, .45, vL.x)); bc = mix(bc, bc*.6, smoothstep(.02, .06, l)*.5);
 bc = mix(bc, vec3(.95,.12,.2), smoothstep(-.03, -.07, l)*smoothstep(.12, -.12, vL.x)*.9); }
else if (vPat < 2.5) { vec2 q = vL.xy*vec2(6., 7.); q.y += .5*floor(q.x); bc = mix(bc, bc*vec3(.6,.65,.8), smoothstep(.3, .16, length(fract(q) - .5))*smoothstep(-.05, .15, vL.y)*.8); }
else if (vPat < 3.5) bc *= 1. + .14*smoothstep(-.2, .3, vL.y);
else if (vPat < 4.5) { float b = min(min(abs(vL.x - .3), abs(vL.x + .02)), abs(vL.x + .34)); bc = mix(bc, vec3(.06,.07,.12), smoothstep(.06, .04, b)); }
else bc = mix(bc, vec3(1.,.84,.1), smoothstep(.06, -.12, vL.x));
bc *= mix(1., .7, smoothstep(.05, .36, vL.y));
bc = mix(bc, vec3(1.,.97,.9), smoothstep(.05, -.28, vL.y)*.5);
vec2 sq = vL.xy*26.; sq.y += .5*floor(sq.x); bc *= .97 + .04*smoothstep(.35, .5, length(fract(sq) - vec2(.5, 0.)));
bc *= 1. - .3*smoothstep(.02, 0., abs(length((vL.xy - vec2(.62, -.02))*vec2(1., .85)) - .3))*step(vL.x, .5)*step(abs(vL.y), .26);
diffuseColor.rgb = bc;`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.3,.8,1.)*pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.)*.22;');
  }, 'fish');
  envMats.push(fishM);
  const finM = hz(new T.MeshStandardMaterial({ roughness: .35, transparent: true, side: T.DoubleSide, depthWrite: false }), s => {
    s.vertexShader = 'attribute float aPh; attribute vec3 fa; varying vec3 vFa;\n' + SWAY + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vFa = fa;
if (fa.z < .5) transformed.z += sway(position.x, aPh);
else { float sd = fa.z < 1.5 ? 1. : -1.; transformed.z += sd*sin(aPh*.8)*.08*fa.x; transformed.y += sin(aPh*.8 + 1.2)*.03*fa.x; }`);
    // les rayons des nageoires s'effacent avec la distance plutôt que de scintiller ; liseré clair et irisé au bord
    s.fragmentShader = 'varying vec3 vFa;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float fd = 1. - smoothstep(2., 9., length(vViewPosition));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), .2 + .25*vFa.x) + (.5 + .5*cos(6.2832*(vFa.x*1.5 + vec3(0., .33, .67))))*.18*smoothstep(.7, 1., vFa.x);
diffuseColor.a = (.85 - .5*vFa.x)*(1. - .3*fd*(1. - smoothstep(.3, .9, abs(sin(vFa.y*22.)))));`);
  }, 'fin');
  const fishB = new T.InstancedMesh(bodyG, fishM, NF), fishF = new T.InstancedMesh(finG, finM, NF);
  // espèces : couleur, motif (0 bandes blanches, 1 raie néon, 2 points, 3 uni, 4 rayures noires, 5 deux tons), longueur, hauteur, épaisseur
  const SP = [[0xff7a12, 0, 1, 1, 1.05], [0xffd21a, 3, .95, 1.4, .65], [0x1f6dff, 1, 1.25, .7, .85], [0xff6fae, 2, 1, 1.05, 1], [0x3fe0b0, 3, 1.05, .9, .9], [0xf0f4ff, 4, .82, 1.8, .7], [0x8a4dff, 5, 1, 1, 1]];
  const A = [new T.Vector3(-29.4, 1, -7.5), new T.Vector3(-22.8, H - 1.2, 7.5)], C = [new T.Vector3(CX - 1.1, 1, CZ - 1.1), new T.Vector3(CX + 1.1, H - 1.2, CZ + 1.1)];
  const P = [new T.Vector3(bx0 + .35, by0 + .5, bz0 + .45), new T.Vector3(bx1 - .3, by1 - .5, bz1 - .45)];
  const pick = (v, b) => v.set(rnd(b[0].x, b[1].x), rnd(b[0].y, b[1].y), rnd(b[0].z, b[1].z));
  const fish = [...Array(NF)].map((_, i) => { const b = i < NA ? A : i < NC ? C : P, sp = SP[i % SP.length]; cc.setHex(sp[0]); fishB.setColorAt(i, cc); fishF.setColorAt(i, cc); patA.array[i] = sp[1]; return { b, k: sp, p: pick(new T.Vector3(), b), v: new T.Vector3(), g: pick(new T.Vector3(), b), s: rnd(.5, 1.1) * (i < NA ? 1 : .7), ph: rnd(0, 6) }; });
  // des yeux (iris doré + pupille brillante) : de près, un poisson sans regard n'est qu'un ovale ; restés ronds quelle que soit la silhouette
  const eyeG = new T.SphereGeometry(1, 16, 10), eyeW = new T.InstancedMesh(eyeG, hz(new T.MeshStandardMaterial({ color: 0xfff0c8, roughness: .25 }), null, 'eye'), NF * 2), eyeP = new T.InstancedMesh(eyeG, hz(new T.MeshStandardMaterial({ color: 0x0b1f3a, roughness: .05 }), null, 'eye'), NF * 2);
  const em = new T.Matrix4(), es = new T.Vector3();
  // les instances bougent loin de l'origine du groupe : pas d'élimination par la sphère englobante d'origine
  [fishB, fishF, eyeW, eyeP].forEach(m => { m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; }); home.add(fishB, fishF, eyeW, eyeP);
  let boost = 0; const tv = new T.Vector3(), tm = new T.Matrix4();
  ups.push(dt => {
    boost = Math.max(0, boost - dt);
    fish.forEach((f, i) => {
      if (f.p.distanceTo(f.g) < .6) pick(f.g, f.b);
      tv.copy(f.g).sub(f.p).normalize().multiplyScalar((1.1 + boost * 3) * (f.b === A ? 1 : .5));
      f.v.lerp(tv, 1 - Math.exp(-dt * 1.5)); f.p.addScaledVector(f.v, dt).clamp(f.b[0], f.b[1]);
      f.ph += dt * (6 + boost * 10 + f.v.length() * 3);
      const sp = f.v.length() || 1, [, , sx, sy, sz] = f.k;
      o.position.copy(f.p); o.rotation.set(0, Math.atan2(-f.v.z, f.v.x), Math.asin(Math.max(-1, Math.min(1, f.v.y / sp))) * .6); o.scale.set(f.s * sx, f.s * sy, f.s * sz); o.updateMatrix();
      fishB.setMatrixAt(i, o.matrix); fishF.setMatrixAt(i, o.matrix); phA.array[i] = f.ph;
      for (let k = 0, z = 1; k < 2; k++, z = -1) {
        eyeW.setMatrixAt(i * 2 + k, tm.copy(o.matrix).multiply(em.makeTranslation(.38, .08, .14 * z).scale(es.set(.075 / sx, .075 / sy, .075 / sz))));
        eyeP.setMatrixAt(i * 2 + k, tm.copy(o.matrix).multiply(em.makeTranslation(.43, .09, .185 * z).scale(es.set(.045 / sx, .045 / sy, .045 / sz))));
      }
    });
    fishB.instanceMatrix.needsUpdate = fishF.instanceMatrix.needsUpdate = eyeW.instanceMatrix.needsUpdate = eyeP.instanceMatrix.needsUpdate = phA.needsUpdate = true;
  });
  // rayons de lumière : des voiles qui tombent de la surface, tournés vers l'œil autour de la verticale, additifs, qui palpitent
  const rays = [...[...Array(7)].map((_, i) => [rnd(-29.2, -23.2), .5 + TH, -6.6 + i * 2.2 + rnd(-.4, .4), rnd(.5, 1.1), TH, .12]), [CX - .5, CH + .3, CZ + .2, .42, CH, .03], [CX + .6, CH + .3, CZ - .3, .32, CH, .03], [bx0 + .9, by1, hzm - 1.1, .45, by1 - by0, .04], [bx0 + 1.2, by1, hzm + .9, .35, by1 - by0, .04]];
  const rgeo = new T.BufferGeometry(), rpos = [], rpar = [], rsl = [], ridx = [];
  rays.forEach(([x, y, z, w, h, sl], i) => { [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(([sd, v]) => { rpos.push(x, y, z); rpar.push(sd, v, w, h); rsl.push(sl); }); const q = i * 4; ridx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); });
  rgeo.setAttribute('position', new T.Float32BufferAttribute(rpos, 3)); rgeo.setAttribute('aP', new T.Float32BufferAttribute(rpar, 4)); rgeo.setAttribute('aD', new T.Float32BufferAttribute(rsl, 1)); rgeo.setIndex(ridx);
  const rayM = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, clipping: true, uniforms: { t: U },
    vertexShader: `#include <clipping_planes_pars_vertex>
attribute vec4 aP; attribute float aD; uniform float t; varying vec2 vU; varying float vF; varying float vPh;
void main(){ vec4 c = modelMatrix*vec4(position, 1.); vec3 f = cameraPosition - c.xyz; f.y = 0.; vF = smoothstep(.6, 2.5, length(f)); f = normalize(f + vec3(1e-3, 0., 0.));
 vPh = fract(sin(dot(position.xz, vec2(12.9898, 78.233)))*43758.5453)*6.28;
 vec3 w = c.xyz + vec3(-f.z, 0., f.x)*aP.x*aP.z*(.6 + .6*aP.y) + vec3(0., -aP.y*aP.w, aP.y*aP.w*aD);
 vU = vec2(aP.x*.5 + .5, aP.y); vec4 mvPosition = viewMatrix*vec4(w, 1.); gl_Position = projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
uniform float t; varying vec2 vU; varying float vF; varying float vPh;
void main(){
#include <clipping_planes_fragment>
 float x = min(abs(vU.x - .5)*2., 1.), y = clamp(vU.y, 0., 1.), a = pow(1. - x*x, 2.)*smoothstep(0., .06, y)*pow(1. - y, 1.6);   // bornés : hors du triangle (anticrénelage), une base négative donne NaN
 a *= (.55 + .45*sin(t*.9 + vPh + y*2.))*(.8 + .2*sin(vU.x*9. + t*1.7 + vPh))*vF;
 gl_FragColor = vec4(vec3(.55,1.,.95)*a*.17, 1.); }` });
  const rayMesh = new T.Mesh(rgeo, rayM); rayMesh.frustumCulled = false; rayMesh.renderOrder = -1; home.add(rayMesh);
  // bulles des filets (sphères irisées : liseré, reflet, transparentes au centre) et poussières de lumière qui dérivent
  const NBP = 140, NP = NBP + 300, bp = new Float32Array(NP * 3), bsz = new Float32Array(NP), bk = new Float32Array(NP);
  const bsrc = [[-28, -5, .6, 7.1], [-25, 3, .6, 7.1], [-27, 6.5, .6, 7.1], [-24, -2, .6, 7.1], [-29, 1, .6, 7.1], [CX, CZ, .6, 7.5], [bx1 - .5, hzm + .8, by0 + .1, by1 - .3]];   // x, z, départ, surface
  const resetB = (i, y) => { const s = bsrc[i % bsrc.length]; bp[i * 3] = s[0] + rnd(-.15, .15); bp[i * 3 + 1] = y ?? s[2]; bp[i * 3 + 2] = s[1] + rnd(-.15, .15); };
  for (let i = 0; i < NP; i++) {
    if (i < NBP) { const b = bsrc[i % bsrc.length]; resetB(i, rnd(b[2], b[3])); bsz[i] = rnd(.04, .13); continue; }
    const a = i < NBP + 250, [x, z] = a ? [rnd(-29.6, -22.4), rnd(-7.6, 7.6)] : inC(1.3);
    bp.set([x, a ? rnd(.9, TH) : rnd(.7, CH - .2), z], i * 3); bsz[i] = rnd(.012, .035); bk[i] = 1;
  }
  const bgeo = new T.BufferGeometry(); bgeo.setAttribute('position', new T.BufferAttribute(bp, 3)); bgeo.setAttribute('aS', new T.BufferAttribute(bsz, 1)); bgeo.setAttribute('aK', new T.BufferAttribute(bk, 1));
  const ptM = new T.ShaderMaterial({ transparent: true, depthWrite: false, clipping: true, uniforms: { t: U, ps: { value: 400 } },
    vertexShader: `#include <clipping_planes_pars_vertex>
attribute float aS; attribute float aK; uniform float t; uniform float ps; varying float vK; varying float vA;
void main(){ vec3 p = position; vK = aK;
 if (aK > .5) p += vec3(sin(t*.21 + p.y*1.7 + p.z), .6*sin(t*.17 + p.x*1.3), cos(t*.19 + p.x + p.y*.9))*.3;
 vec4 mvPosition = modelViewMatrix*vec4(p, 1.); float s = aS*projectionMatrix[1][1]*ps/-mvPosition.z;
 gl_PointSize = max(s, 1.5); vA = min(s*s/2.25, 1.);   // sous un pixel et demi, la bulle pâlit au lieu de clignoter
 gl_Position = projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
varying float vK; varying float vA;
void main(){
#include <clipping_planes_fragment>
 vec2 q = gl_PointCoord*2. - 1.; float r = length(q); if (r > 1.) discard;
 if (vK > .5) { gl_FragColor = vec4(.8,1.,.95, exp(-r*r*4.)*.45*vA); return; }
 float rim = smoothstep(.55, .92, r)*(1. - smoothstep(.92, 1., r)), hl = 1. - smoothstep(0., .25, length(q - vec2(-.33, -.36)));
 vec3 ir = .5 + .5*cos(6.2832*(r*.9 + vec3(0., .33, .67)));
 gl_FragColor = vec4(mix(vec3(.8,1.,1.), ir, .4)*rim + hl, (rim*.85 + hl + .06)*vA); }` });
  const bpts = new T.Points(bgeo, ptM); bpts.frustumCulled = false; bpts.renderOrder = -1; home.add(bpts);
  ups.push((dt, t) => {
    for (let i = 0; i < NBP; i++) { bp[i * 3 + 1] += dt * (.9 + (i % 7) * .22); bp[i * 3] += Math.sin(t * 3 + i) * dt * .15; if (bp[i * 3 + 1] > bsrc[i % bsrc.length][3]) resetB(i); }
    bgeo.attributes.position.needsUpdate = true; renderer.getDrawingBufferSize(v2); ptM.uniforms.ps.value = v2.y / 2;
  });
  [glassA, glassC, glassP].forEach(g => hits.push({ obj: g, fn: r => { boost = 2.5; K.burst(r.point, .8); K.sfx(.6); } }));

  // --- bassin surélevé, eau turquoise et reflets
  // des trains de vagues croisés et des rides qui partent d'un bouillonnement au centre (pente calculée, pas d'approximation
  // à l'écran) plissent un vrai reflet du salon (l'image du sol miroir) ; dessous, une mosaïque décalée par la profondeur
  // et les vagues, des reflets dansants irisés, un halo turquoise le long du bord
  const poolM = new T.ShaderMaterial({ extensions: { derivatives: true }, uniforms: { t: U, tex: { value: rt.texture }, rvp: { value: rvp }, k: floorM.uniforms.k, px: floorM.uniforms.px },
    vertexShader: 'uniform mat4 rvp; varying vec3 vW; varying vec3 vL; varying vec4 vR; void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vR = rvp*w; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float t; uniform sampler2D tex; uniform float k; uniform vec2 px; varying vec3 vW; varying vec3 vL; varying vec4 vR; ${CAU}${NZ}
vec2 wv(vec2 p, vec2 d, float f, float w, float a){ return d*f*a*cos(dot(p, d)*f + t*w); }
void main(){ vec3 v = normalize(cameraPosition - vW); vec2 p = vL.xz; float rr = length(p) + 1e-3, L = length(cameraPosition - vW);
 vec2 g = wv(p, vec2(.8, .6), 2.3, 1.4, .02) + wv(p, vec2(-.5, .866), 3.1, 1.9, .014) + wv(p, vec2(.97, -.243), 5.3, 2.7, .007) + wv(p, vec2(-.287, -.958), 8.1, 3.6, .004)*(1. - smoothstep(6., 14., L));
 g += p/rr*cos(rr*9. - t*3.2)*.055*exp(-rr*.45);   // rides du bouillonnement
 vec3 n = normalize(vec3(-g.x, 1., -g.y)); float nv = clamp(dot(n, v), 0., 1.), fr = .03 + .97*pow(1. - nv, 5.);
 vec2 q = p - v.xz/max(v.y, .25)*.55 + n.xz*.6;
 vec2 s = q/.16, id = floor(s), f = fract(s); float gd = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)), aw = fwidth(s.x) + fwidth(s.y), hs = h21(id);
 vec3 c = mix(vec3(.56,.85,.9), vec3(.74,.94,.97), hs); c = mix(c, vec3(.92,.99,1.), step(.85, hs));   // vasque blanche, eau claire
 c = mix(c, vec3(.84,.95,.97), (1. - smoothstep(.04, .04 + aw, gd))*(1. - smoothstep(.25, .7, aw)));   // joints, fondus quand ils passent sous le pixel
 float e = smoothstep(0., .7, 4.5 - length(q));
 c *= mix(.55, 1., e)*vec3(.7,.95,1.);
 vec2 cq = q*1.6; vec3 ca = vec3(cauw(cq + .03, t*1.2, .22), cauw(cq, t*1.2, .22), cauw(cq - .03, t*1.2, .22));
 c += ca*.45*e + vec3(.6,1.,1.)*cauw(q*.8 + 3., t*.8, .5)*.15*e;
 c += vec3(1.,.95,.82)*.25*sunp(vec3(p.x + ${n3(PX)}, .38, p.y + ${n3(PZ)}));
 vec3 r = vec3(.86,.95,1.);
 if (k > .5) { vec4 rp = vR + vec4(n.xz*.07*vR.w, 0., 0.), o = vec4(px*2.*vR.w, 0., 0.);
  r = texture2DProj(tex, rp).rgb*.4 + (texture2DProj(tex, rp + o*vec4(1., .4, 0., 0.)).rgb + texture2DProj(tex, rp + o*vec4(-.4, 1., 0., 0.)).rgb + texture2DProj(tex, rp + o*vec4(-1., -.4, 0., 0.)).rgb + texture2DProj(tex, rp + o*vec4(.4, -1., 0., 0.)).rgb)*.15;
  r = r*1.08 + vec3(.03,.07,.09); }
 c = mix(c, r, min(fr*.9 + .1, 1.));
 c += pow(max(0., sin(p.x*3.1 + t*1.7)*sin(p.y*2.7 - t*1.3)), 24.)*.4*(1. - smoothstep(8., 16., L));
 c += vec3(.5,1.,1.)*(1. - smoothstep(0., .35, 4.5 - rr))*.25;   // halo le long du bord
 c += vec3(1.)*smoothstep(.45, 0., rr)*(.25 + .35*vn(p*14. + vec2(t*2.3, -t*1.9)));   // le bouillonnement
 gl_FragColor = vec4(c, 1.); }` });
  add(new T.CylinderGeometry(5.7, 5.8, .16, 64), white, PX, .08, PZ);
  add(new T.CylinderGeometry(5.05, 5.1, .34, 64), white, PX, .17, PZ);
  add(new T.TorusGeometry(4.6, .14, 12, 80), white, PX, .4, PZ).rotation.x = Math.PI / 2;
  const poolS = add(new T.CircleGeometry(4.5, 96).rotateX(-Math.PI / 2), poolM, PX, .38, PZ);

  // --- escalier sculpté jusqu'à l'étage : vingt marches sur un tour et quart, sans noyau ; contremarches pleines, deux
  // garde-corps pleins qui s'enroulent avec lui, un dessous lisse d'un seul tenant
  const ribM = gloss(); ribM.side = T.DoubleSide;
  const grid = (nu, nv, f) => {   // surface (u, v) de [0, 1]² → point
    const pos = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  {
    const r0 = .85, r1 = 3.05, P = (k, r, y) => [STX + Math.cos(SA + k * SD) * r, y, STZ + Math.sin(SA + k * SD) * r], yl = k => RS * (Math.min(k, NS - 1) + 1);
    for (let i = 0; i < NS; i++) {
      add(new T.RingGeometry(r0, r1, 6, 1, -(SA + (i + .5) * SD), SD).rotateX(-Math.PI / 2), white, STX, RS * (i + 1), STZ);   // marche
      add(grid(1, 1, (u, v) => P(i - .5, r0 + (r1 - r0) * u, RS * (i + v))), ribM);   // contremarche
    }
    add(grid(4, 140, (u, v) => P(-1 + v * (KT + 1), r0 + (r1 - r0) * u, Math.min(RS * v * (KT + 1), F2) - .5)), ribM);   // dessous
    [r0, r1].forEach(r => {   // garde-corps et leur main courante ronde
      add(grid(1, 140, (u, v) => { const k = -.5 + v * (KT + .5), b = Math.max(0, yl(k) - .55); return P(k, r, b + u * (yl(k) + 1 - b)); }), ribM);
      add(new T.TubeGeometry(new T.CatmullRomCurve3([...Array(141)].map((_, j) => { const k = -.5 + j / 140 * (KT + .5); return new T.Vector3(...P(k, r, yl(k) + 1)); })), 280, .08, 8), white);
    });
  }
  {
    add(new T.CylinderGeometry(AR, AR, H, 96, 1, true, Math.PI / 2 - AA[1], AA[1] - AA[0]), wallM, STX, H / 2, STZ);
    add(new T.PlaneGeometry(W2 - AX, H), wallM, (W2 + AX) / 2, H / 2, AZ);
  }

  // --- suspensions en anneaux lumineux, accrochées au plafond
  const cableM = new T.MeshBasicMaterial({ color: 0x1b2227 }), roseG = new T.CylinderGeometry(.09, .09, .05, 16);
  const bandM = { b: blue, w: gloss(0xf4fbfc, .14) }, ledM2 = { b: new T.MeshBasicMaterial({ color: 0x9ff6ff }), w: new T.MeshBasicMaterial({ color: 0xffffff }) };
  [[8.5, 1.5, [[3.4, 6.7, 'w', .1, 0], [2.6, 6.15, 'b', -.16, .1], [1.7, 5.6, 'w', .2, -.14]]], [PX, PZ, [[2.4, 5.5, 'b', .15, .1], [1.6, 4.9, 'w', -.1, .2]]],
    [15.6, 4.3, [[1.45, 5.1, 'b', .14, -.2], [1.02, 4.5, 'b', -.22, .1], [.7, 4, 'w', .12, .25]]]].forEach(([x, z, rings], k) => {
    const g = new T.Group(); g.position.set(x, 0, z); home.add(g);
    rings.forEach(([r, y, c, tx, tz]) => {
      const ring = new T.Group(); ring.position.y = y; ring.rotation.set(Math.PI / 2 + tx, 0, tz); g.add(ring); ring.updateMatrix();
      const band = new T.Mesh(new T.CylinderGeometry(r, r, .17, 128, 1, true).rotateX(Math.PI / 2), bandM[c]); band.material.side = T.DoubleSide;
      ring.add(band, new T.Mesh(new T.TorusGeometry(r - .015, .028, 6, 128).translate(0, 0, .08), ledM2[c]),
        new T.Mesh(new T.TorusGeometry(r, .2, 8, 64), new T.MeshBasicMaterial({ color: c === 'b' ? 0x29b6ff : 0xffffff, transparent: true, opacity: .12, depthWrite: false, blending: T.AdditiveBlending })));
      for (let j = 0; j < 3; j++) { const p = new T.Vector3(Math.cos(j * 2.094 + k) * r, Math.sin(j * 2.094 + k) * r, 0).applyMatrix4(ring.matrix); stick(p, new T.Vector3(p.x, H, p.z), .01, cableM, g); add(roseG, cableM, p.x, H - .025, p.z, g); }
    });
    ups.push(dt => { g.rotation.y += dt * (k % 2 ? -.05 : .04); });
  });
  const l1 = new T.PointLight(0x7fe9ff, .8, 26); l1.position.set(-17, 4, 0);
  const l2 = new T.PointLight(0xffffff, .35, 34); l2.position.set(2, 6.2, 2); home.add(l1, l2);

  // un grain fin en relief, pour le cuir de la chaise et le plastique du boîtier
  const grain = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 96 + Math.random() * 64 | 0; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.2, 0, 7); g.fill(); } });
  grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.repeat.set(5, 5);

  // --- canapés en arc, bas et profonds : coussins gonflés en tissu blanc à peine teinté d'eau, un coussin aqua sur trois
  // pavé aux arêtes arrondies de rayon r (les facettes se resserrent dans l'arrondi) ; puff bombe le dessus
  const soft = (w, h, d, r, puff = 0) => {
    const n = 7, g = new T.BoxGeometry(1, 1, 1, n, n, n), q = g.attributes.position, nm = g.attributes.normal, v = new T.Vector3(), e = .5 / n;
    r = Math.min(r, w / 2, h / 2, d / 2); const bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r;
    for (let i = 0; i < q.count; i++) {
      v.fromBufferAttribute(q, i); const sx = Math.sign(v.x), sy = Math.sign(v.y), sz = Math.sign(v.z), u = v.x * 2, k = v.z * 2;
      v.set(v.x - sx * e, v.y - sy * e, v.z - sz * e).normalize(); nm.setXYZ(i, v.x, v.y, v.z);
      q.setXYZ(i, bx * sx + v.x * r, by * sy + v.y * r + (sy > 0 ? puff * (1 - u * u) * (1 - k * k) : 0), bz * sz + v.z * r);
    }
    return g;
  };
  const clothM = gloss(0xe4eef0, .8), pillowM = gloss(0x8fd8e4, .75), plinthM = gloss(0xc9dade, .25);
  SOFA.forEach(([cx, cz, R, n]) => {
    const parts = [[], [], []], w = n / (R - .55);
    for (let i = 0; i < n; i++) {
      const a = ((i + .5) / n - .5) * w, c = Math.cos(a), sn = Math.sin(a);
      const M = new T.Matrix4().makeRotationY(Math.atan2(-c, -sn)).setPosition(cx + c * R, 0, cz + sn * R);   // repère du module : +z vers l'avant
      const part = (k, g, x, y, z, rx = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.scale.setScalar(1); o.updateMatrix(); parts[k].push(g.applyMatrix4(o.matrix).applyMatrix4(M)); };
      part(2, soft(1, .14, .9, .05), 0, .07, .52);   // socle en retrait
      part(0, soft(1.03, .28, 1.04, .11, .05), 0, .29, .57);   // assise
      part(0, soft(1.09, .68, .3, .14, .03), 0, .75, .2, -.2);   // dossier
      part(i % 3 === 1 ? 1 : 0, soft(.6, .54, .17, .08, .02), i % 2 ? .13 : -.13, .7, .46, -.42, i % 2 ? .1 : -.08);   // coussin posé contre le dossier
      if (i === 0 || i === n - 1) part(0, soft(.3, .62, 1.06, .14), (i ? 1 : -1) * .62, .38, .55);   // accoudoir rond
    }
    [clothM, pillowM, plinthM].forEach((m, k) => { if (parts[k].length) add(mergeG(parts[k], ['position', 'normal']), m); });
  });
  // tables basses : un pied qui se vrille d'un quart de tour, plateau ovale laqué, chant de verre aqua
  const twist = new T.LatheGeometry([[0, 0], [.95, 0], [.98, .03], [.8, .1], [.44, .2], [.3, .28], [.36, .35], [.62, .41], [.7, .44], [0, .44]].map(([r, y]) => new T.Vector2(r, y)), 72);
  { const q = twist.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), a = y * 3.6, x = q.getX(i), z = q.getZ(i) * .42; q.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)); } twist.computeVertexNormals(); }
  const topG = new T.CylinderGeometry(1, 1, .05, 72).scale(.9, 1, 1.45), edgeG = new T.TorusGeometry(1, .03, 8, 96).rotateX(Math.PI / 2).scale(.9, 1, 1.45), edgeM = gloss(0x7fdbe8, .08);
  TB.forEach(([x, z]) => { add(twist, white, x, 0, z); add(topG, white, x, .465, z); add(edgeG, edgeM, x, .465, z); });
  // une petite télé ronde sur la table du grand canapé : un aquarium à l'écran
  const tvTex = canvasTex(256, 128, (g, w, h) => {   // puissance de 2 : pas de redimensionnement en WebGL 1
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8ff6ff'); gr.addColorStop(1, '#0a78c0'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(70,200,90,.9)'; for (let i = 0; i < 16; i++) g.fillRect(rnd(0, w), h - rnd(30, 80), 5, 90);
    for (let i = 0; i < 10; i++) { g.fillStyle = ['#ff8a2a', '#ffd21a', '#ff6fae', '#3fe0b0', '#ffffff'][i % 5]; g.beginPath(); g.ellipse(rnd(20, w - 20), rnd(18, h - 40), rnd(9, 16), rnd(5, 9), 0, 0, 7); g.fill(); }
  });
  const telly = new T.Group(); telly.position.set(TB[0][0] - .2, .49, TB[0][1] - .55); telly.rotation.y = -2.05; home.add(telly);
  add(soft(.56, .42, .34, .1), white, 0, .21, 0, telly);
  add(new T.PlaneGeometry(.42, .29), new T.MeshBasicMaterial({ map: tvTex }), 0, .23, .171, telly);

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

  // --- plantes : monstera sur tuteur de mousse (feuilles découpées et percées), oiseau de paradis (palettes fendues en éventail),
  // palmier d'appartement (cannes, palmes arquées) ; textures fines, nervures en relief
  const AN = Math.min(16, renderer.capabilities.getMaxAnisotropy()), sharp = t => { t.anisotropy = AN; return t; };
  const speck = (g, n, w, h, a0, a1, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${cols[i % cols.length]},${rnd(a0, a1)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(.4, 2.4), 0, 7); g.fill(); } };
  const monTex = sharp(canvasTex(1024, 1024, g => {
    g.scale(4, 4);
    const leaf = () => { g.beginPath(); g.moveTo(128, 222); g.bezierCurveTo(84, 254, 10, 214, 12, 124); g.bezierCurveTo(14, 50, 76, 8, 128, 6); g.bezierCurveTo(180, 8, 242, 50, 244, 124); g.bezierCurveTo(246, 214, 172, 254, 128, 222); g.closePath(); };
    const gx = g.createRadialGradient(128, 150, 8, 128, 120, 135); gx.addColorStop(0, '#52c84a'); gx.addColorStop(.6, '#2a9238'); gx.addColorStop(1, '#105c25');
    leaf(); g.fillStyle = gx; g.fill();
    g.save(); g.clip();   // marbrures, nervures secondaires et tertiaires
    speck(g, 1400, 256, 256, .03, .09, ['10,60,25', '170,240,140']);
    for (let i = 0; i < 8; i++) { const y = 206 - i * 24; for (const sd of [-1, 1]) {
      g.strokeStyle = 'rgba(190,255,150,.38)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + sd * 60, y - 8, 128 + sd * 118, y - 46 + i * 3); g.stroke();
      g.strokeStyle = 'rgba(190,255,150,.16)'; g.lineWidth = .5;
      for (let k = 0; k < 9; k++) { const u = rnd(.12, .92), x0 = 128 + sd * 118 * u, y0 = y - 8 * u - (38 - i * 3) * u * u; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + sd * 5, y0 - 6, x0 + sd * rnd(6, 12), y0 - rnd(10, 16)); g.stroke(); } } }
    g.restore();
    leaf(); g.lineWidth = 2.2; g.strokeStyle = 'rgba(8,50,18,.6)'; g.stroke();
    g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#000';   // découpes et trous
    for (let i = 0; i < 7; i += 1.5) { const y = 194 - i * 24; for (const sd of [-1, 1]) {
      g.lineWidth = 9 - i * .6; g.beginPath(); g.moveTo(128 + sd * 130, y - 46); g.quadraticCurveTo(128 + sd * 82, y - 14, 128 + sd * 52, y - 6); g.stroke();
      if (i % 3 === 0 && i < 6) { g.beginPath(); g.ellipse(128 + sd * 30, y - 2, 4.5, 8, sd * .5, 0, 7); g.fill(); } } }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(215,255,185,.9)'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 224); g.lineTo(128, 12); g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(129, 220); g.lineTo(129, 20); g.stroke();
  }));
  // oiseau de paradis : longue palette bleu-vert, côte claire, nervures parallèles, fendue par endroits
  const strTex = sharp(canvasTex(512, 1024, g => {
    const leaf = () => { g.beginPath(); g.moveTo(256, 1012); g.bezierCurveTo(120, 960, 22, 720, 26, 470); g.bezierCurveTo(30, 200, 150, 30, 256, 10); g.bezierCurveTo(362, 30, 482, 200, 486, 470); g.bezierCurveTo(490, 720, 392, 960, 256, 1012); g.closePath(); };
    const gx = g.createLinearGradient(0, 0, 512, 0); gx.addColorStop(0, '#1d5a3a'); gx.addColorStop(.5, '#3b8f55'); gx.addColorStop(1, '#1d5a3a');
    leaf(); g.fillStyle = gx; g.fill();
    g.save(); g.clip(); speck(g, 1600, 512, 1024, .03, .08, ['20,60,40', '170,220,190']);
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(200,240,200,.22)';
    for (let y = 1000; y > 20; y -= 7) for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + sd * 120, y - 50, 256 + sd * 260, y - 150); g.stroke(); }
    g.restore(); leaf(); g.lineWidth = 3; g.strokeStyle = 'rgba(10,40,25,.6)'; g.stroke();
    g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.strokeStyle = '#000';
    for (let k = 0; k < 9; k++) { const y = rnd(160, 900), sd = k % 2 ? 1 : -1, d = rnd(.35, .8); g.lineWidth = rnd(2, 4); g.beginPath(); g.moveTo(256 + sd * 270, y - 162); g.quadraticCurveTo(256 + sd * 250 * (1 - d * .5), y - 150 + 100 * d * .5, 256 + sd * 260 * (1 - d), y - 150 * (1 - d)); g.stroke(); }
    g.globalCompositeOperation = 'source-over';
    const mr = g.createLinearGradient(0, 1012, 0, 10); mr.addColorStop(0, '#d8e39a'); mr.addColorStop(1, '#9fc27a');
    g.strokeStyle = mr; g.lineWidth = 12; g.beginPath(); g.moveTo(256, 1020); g.lineTo(256, 14); g.stroke();
  }));
  // palmier d'appartement : folioles fines jaune-vert sur un rachis doré
  const arcTex = sharp(canvasTex(512, 1024, (g, w, h) => {
    g.lineCap = 'round';
    for (let y = h - 10; y > 60; y -= 30) for (const sd of [-1, 1]) {   // de longues folioles étroites qui filent vers la pointe
      g.strokeStyle = `hsl(${rnd(84, 100)},${rnd(50, 66)}%,${rnd(34, 46)}%)`; g.lineWidth = 17;
      g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + sd * 70, y - 40, w / 2 + sd * (w / 2 - 8), y - 150); g.stroke();
    }
    g.strokeStyle = '#c9c46a'; g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
  }));
  const soilTex = sharp(canvasTex(256, 256, (g, w, h) => {   // terreau : écorces, gravillons, un peu de mousse
    g.fillStyle = '#35271b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.save(); g.translate(rnd(0, w), rnd(0, h)); g.rotate(rnd(0, 7)); g.fillStyle = `hsl(${rnd(18, 32)},${rnd(30, 50)}%,${rnd(14, 34)}%)`; g.fillRect(-rnd(2, 7), -rnd(1, 3), rnd(4, 14), rnd(2, 6)); g.restore(); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `hsl(${rnd(30, 50)},${rnd(5, 15)}%,${rnd(60, 80)}%)`; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(1.5, 4), rnd(1.2, 3), rnd(0, 3), 0, 7); g.fill(); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(90,150,50,${rnd(.3, .7)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(.8, 2.4), 0, 7); g.fill(); }
  }));
  const leafM = new T.MeshStandardMaterial({ map: monTex, normalMap: sharp(K.normTex(monTex.image, 2.5)), alphaTest: .5, side: T.DoubleSide, roughness: .28, vertexColors: true });
  const strM = new T.MeshStandardMaterial({ map: strTex, normalMap: sharp(K.normTex(strTex.image, 2)), alphaTest: .5, side: T.DoubleSide, roughness: .34, vertexColors: true });
  const arcM = new T.MeshStandardMaterial({ map: arcTex, alphaTest: .45, side: T.DoubleSide, roughness: .42 });
  [leafM, strM, arcM].forEach(m => { m.alphaToCoverage = true; m.alphaTest = .45; });   // bords de feuilles lissés par l'anticrénelage, pas de trame
  const stemM = new T.MeshStandardMaterial({ color: 0x4aa83e, roughness: .45 }), caneM = new T.MeshStandardMaterial({ color: 0x9cb455, roughness: .4 }), rootM = new T.MeshStandardMaterial({ color: 0x6a4a2e, roughness: .9 });
  const soilM = new T.MeshStandardMaterial({ map: soilTex, normalMap: sharp(K.normTex(soilTex.image, 3)), roughness: 1 });
  const poleTex = soilTex.clone(); poleTex.wrapS = poleTex.wrapT = T.RepeatWrapping; poleTex.repeat.set(1, 5); poleTex.needsUpdate = true;
  const poleM = new T.MeshStandardMaterial({ map: poleTex, color: 0xf0d0a0, roughness: 1 });
  const potG = new T.LatheGeometry([[0, 0], [.42, 0], [.55, .12], [.62, .55], [.58, .9], [.5, 1]].map(([x, y]) => new T.Vector2(x, y)), 48);
  const saucerG = new T.CylinderGeometry(.6, .5, .06, 40).translate(0, .03, 0), rimG = new T.TorusGeometry(.53, .022, 6, 48).rotateX(Math.PI / 2).translate(0, 1, 0);
  const pebG = new T.IcosahedronGeometry(.035, 0), rimM = new T.MeshStandardMaterial({ color: 0x56cfe0, roughness: .2 });
  // le pot blanc laqué, sa soucoupe, un filet aqua, le terreau et quelques galets blancs
  const pot = p => {
    add(potG, white, 0, .04, 0, p); add(saucerG, white, 0, 0, 0, p); add(rimG, rimM, 0, .04, 0, p); add(new T.CircleGeometry(.52, 32).rotateX(-Math.PI / 2), soilM, 0, .97, 0, p);
    add(mergeG([...Array(14)].map(() => { const a = rnd(0, 7), r = rnd(.12, .46); return pebG.clone().scale(1, .6, 1).translate(Math.cos(a) * r, .985, Math.sin(a) * r); }), ['position', 'normal']), white, 0, 0, 0, p);
  };
  const group = (x, z, s, y, parent) => { const p = new T.Group(); p.position.set(x, y, z); p.scale.setScalar(s); parent.add(p); return p; };
  // une feuille plane (base en 0, pointe en y = 1) qui retombe, se creuse en gouttière et ondule au bord ; teinte à la feuille
  const leafG = (w, l, d, f, wv, col) => {
    const g = new T.PlaneGeometry(w, l, 6, 12).translate(0, l / 2, 0), q = g.attributes.position, c = [];
    for (let j = 0; j < q.count; j++) { const x = q.getX(j) / w, y = q.getY(j) / l; q.setZ(j, (d * y * y - f * Math.abs(x) + wv * Math.sin(y * 11 + x * 3) * Math.abs(x)) * l); c.push(...col); }
    g.computeVertexNormals(); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
  };
  const tint = (k = 0) => { const br = rnd(.95, 1.12) + k, r = rnd(.86, 1), b = rnd(.82, .96); return [r * br, br, b * br]; };
  // une palme : bande le long d'un arc (P), pliée en V (les bords remontent), largeur W(t) ; u en travers, v le long
  const frond = (P, side, W, R, k) => {
    const pos = [], uv = [], idx = [];
    for (let r = 0; r <= R; r++) {
      const t = r / R, c = P(t), w = W(t);
      for (const sd of [-1, 0, 1]) { pos.push(c.x + side.x * sd * w, c.y + Math.abs(sd) * w * k, c.z + side.z * sd * w); uv.push((sd + 1) / 2, t); }
      if (r < R) { const q = r * 3; idx.push(q, q + 3, q + 1, q + 1, q + 3, q + 4, q + 1, q + 4, q + 2, q + 2, q + 4, q + 5); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const arc = (o0, dx, dz, L, el, dr) => t => new T.Vector3(o0.x + dx * t * L, o0.y + (Math.sin(el) * t - dr * t * t) * L, o0.z + dz * t * L);
  const tube = (a, m, b, r, n = 8) => new T.TubeGeometry(new T.QuadraticBezierCurve3(a, m, b), n, r, 5);
  function plant(x, z, s, y = 0, parent = home) {   // monstera
    const p = group(x, z, s, y, parent); pot(p);
    const leaves = [], stems = [], roots = [], base = new T.Vector3(0, .97, 0);
    add(new T.CylinderGeometry(.1, .11, 1.7, 14).translate(0, 1.8, 0), poleM, 0, 0, 0, p);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4 + rnd(-.2, .2), e = rnd(.25, 1.2), L = rnd(.65, 1.6) * (i < 5 ? 1.15 : 1), b = base.clone().setY(.97 + (i < 5 ? rnd(.3, 1.1) : 0));
      const tip = new T.Vector3(Math.sin(a) * Math.sin(e) * L, b.y + Math.cos(e) * L, Math.cos(a) * Math.sin(e) * L), mid = b.clone().lerp(tip, .5); mid.y += L * .3;
      stems.push(tube(b, mid, tip, .026));
      const g = leafG(1, 1, rnd(.15, .38), rnd(.08, .22), rnd(.02, .05), tint(e < .55 ? .12 : 0));
      o.position.copy(tip); o.rotation.set(e + .5, a, rnd(-.15, .15), 'YXZ'); o.scale.setScalar(rnd(1.05, 1.6)); o.updateMatrix(); g.applyMatrix4(o.matrix); leaves.push(g);
    }
    for (let i = 0; i < 3; i++) { const a = rnd(0, 7), t0 = new T.Vector3(Math.cos(a) * .08, rnd(1.4, 2.2), Math.sin(a) * .08), t1 = new T.Vector3(Math.cos(a) * .7, rnd(.6, 1), Math.sin(a) * .7); roots.push(tube(t0, new T.Vector3(t1.x * .8, t0.y, t1.z * .8), t1, .012, 10)); }
    add(mergeG(leaves, ['position', 'normal', 'uv', 'color']), leafM, 0, 0, 0, p);
    add(mergeG(stems, ['position', 'normal']), stemM, 0, 0, 0, p); add(mergeG(roots, ['position', 'normal']), rootM, 0, 0, 0, p);
  }
  function strelitzia(x, z, s, y = 0, parent = home) {   // oiseau de paradis : les feuilles s'ouvrent en éventail dans un plan
    const p = group(x, z, s, y, parent); pot(p);
    const leaves = [], stems = [], base = new T.Vector3(0, .97, 0), fan = rnd(0, 3);
    for (let i = 0; i < 10; i++) {
      const a = fan + (i % 2 ? 0 : Math.PI) + rnd(-.3, .3), e = rnd(.05, .6) * (i < 3 ? .4 : 1), L = rnd(1, 1.8) * (i < 3 ? 1.15 : 1);
      const tip = new T.Vector3(Math.sin(a) * Math.sin(e) * L, .97 + Math.cos(e) * L, Math.cos(a) * Math.sin(e) * L), mid = base.clone().lerp(tip, .5); mid.y += .1;
      stems.push(tube(base, mid, tip, .03, 10));
      const g = leafG(.5, 1.25, rnd(.05, .18), rnd(.08, .16), rnd(.01, .03), tint());
      o.position.copy(tip); o.rotation.set(e + rnd(.05, .35), a, rnd(-.35, .35), 'YXZ'); o.scale.setScalar(rnd(.9, 1.25)); o.updateMatrix(); g.applyMatrix4(o.matrix); leaves.push(g);
    }
    add(mergeG(leaves, ['position', 'normal', 'uv', 'color']), strM, 0, 0, 0, p); add(mergeG(stems, ['position', 'normal']), stemM, 0, 0, 0, p);
  }
  function areca(x, z, s, y = 0, parent = home) {   // palmier d'appartement : cannes dorées, deux ou trois palmes arquées au bout de chacune
    const p = group(x, z, s, y, parent); pot(p);
    const canes = [], fr = [];
    for (let c = 0; c < 8; c++) {
      const a = c * 2.4 + rnd(-.3, .3), lean = rnd(.05, .3), Hc = rnd(.8, 2), b = new T.Vector3(Math.cos(a) * .12, .97, Math.sin(a) * .12), top = new T.Vector3(Math.cos(a) * lean * Hc, .97 + Hc, Math.sin(a) * lean * Hc);
      canes.push(tube(b, b.clone().lerp(top, .5), top, .028, 4));
      for (let f = 0; f < 3; f++) { const d = a + (f - 1) * rnd(.7, 1.2), dx = Math.cos(d), dz = Math.sin(d);
        fr.push(frond(arc(top, dx, dz, rnd(1.3, 1.9), rnd(.5, 1), rnd(1, 1.6)), new T.Vector3(-dz, 0, dx), t => .4 * Math.pow(Math.sin(Math.PI * Math.min(t * 1.05, 1)), .5) + .02, 14, .35)); }
    }
    add(mergeG(canes, ['position', 'normal']), caneM, 0, 0, 0, p); add(mergeG(fr, ['position', 'normal', 'uv']), arcM, 0, 0, 0, p);
  }
  PL.forEach(([x, z, s, k]) => [plant, strelitzia, areca][k](x, z, s));
  plant(TB[1][0] + .35, TB[1][1] + .6, .3, .49);   // sur la table du canapé face au grand bac
  plant(DX + 1.2, D2 - .36, .19, DT);   // sur le bureau, à gauche de l'ordinateur

  // --- bulles de verre qui flottent dans le salon (certaines en contiennent d'autres), quatre petites autour de l'ordinateur ; un clic les éclate
  // (un seul objet instancié : bulles et bulles intérieures en un appel de dessin)
  const spot = b => { b.x = b.k ? -4 + (Math.random() < .5 ? -1 : 1) * rnd(2, 2.7) : rnd(-17, 17); b.z = b.k ? rnd(13.2, 14.3) : rnd(-11, 11); };
  const B = [...Array(15)].map((_, i) => {
    const k = i > 10, b = { k, y: k ? rnd(2.1, 3.3) : rnd(2.6, 6.4), r: k ? rnd(.16, .36) : rnd(.35, 1.2), ph: rnd(0, 6), g: 1, inner: [] };
    spot(b);
    if (b.r > .8) for (let j = 0; j < 3; j++) b.inner.push(new T.Matrix4().makeTranslation(rnd(-.4, .4), rnd(-.4, .4), rnd(-.4, .4)).scale(new T.Vector3().setScalar(rnd(.12, .22))));
    return b;
  });
  const owner = B.flatMap(b => [b, ...b.inner.map(() => b)]), bub = new T.InstancedMesh(new T.SphereGeometry(1, 32, 20), K.bubbleMat(), owner.length), bm = new T.Matrix4();
  bub.instanceMatrix.setUsage(T.DynamicDrawUsage); bub.frustumCulled = false; home.add(bub);
  ups.push((dt, t) => { let n = 0; B.forEach(b => {
    b.g = Math.min(1, b.g + dt * .6); o.position.set(b.x + Math.sin(t * .3 + b.ph) * .8, b.y + Math.sin(t * .6 + b.ph) * .35, b.z + Math.cos(t * .25 + b.ph) * .8); o.rotation.set(0, 0, 0); o.scale.setScalar(b.r * b.g); o.updateMatrix();
    bub.setMatrixAt(n++, o.matrix); b.inner.forEach(m => bub.setMatrixAt(n++, bm.multiplyMatrices(o.matrix, m))); }); bub.instanceMatrix.needsUpdate = true; });
  hits.push({ obj: bub, fn: r => { const b = owner[r.instanceId]; if (!b) return; K.burst(r.point, b.r); K.sfx(1.4 / (b.r + .3)); b.g = 0; spot(b); } });

  // ===== l'étage : un appartement futuriste de l'an 2000, au-dessus du salon, sous l'immeuble =====
  // repère du salon, y depuis le plancher de l'étage ; la coque (up2) reste toujours visible, les meubles (fu2) se cachent vus du salon
  // laque blanche, aluminium, chrome, verre dépoli éclairé par derrière ; bleu glacier et bleu nuit, rien de criard. Fenêtres en
  // bandeau aux bouts ronds, portes en gélule, gorges lumineuses au plafond. Un grand séjour ouvert autour de la cage (salon à
  // écran plat, salle à manger, cuisine, coin lecture) et, derrière une cloison, une aile privée : la chambre et le bureau
  const up2 = new T.Group(), fu2 = new T.Group(); up2.position.y = F2; home.add(up2); up2.add(fu2);
  const put2 = (geo, mat, x, y, z, ry = 0, p = fu2) => { const m = add(geo, mat, x, y, z, p); m.rotation.y = ry; return m; };
  const flipG = g => { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const k = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = k; } g.attributes.normal.array.forEach((v, i, n) => { n[i] = -v; }); return g; };
  const SEG2 = [], OB2 = [];   // murs et meubles droits (segments), meubles ronds (cercles) pour les collisions
  const box2 = (x0, z0, x1, z1) => SEG2.push([x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]);
  const floM = gloss(0xd3dce1, .08), alu = gloss(0xc6d0d8, .22), chromeM = gloss(0xeef4f7, .05), leather = gloss(0xeef2f4, .38), steel = gloss(0xaab6c0, .3);
  const deep = gloss(0x2f4a6a, .3), iceW = gloss(0xc6dcea, .25), graphite = gloss(0x1c232b, .08), padM = gloss(0x9fb3c6, .7), duvet = gloss(0xb4c7d8, .85), frostO = gloss(0xe4eef4, .3);
  const shellM = gloss(0xf2f5f7, .15), deepD = gloss(0x3d5f86, .45), cushM = gloss(0x6f8aa6, .7);
  alu.metalness = .7; chromeM.metalness = .95; steel.metalness = .6; graphite.metalness = .3; shellM.side = deepD.side = T.DoubleSide; frostO.emissive.setHex(0x14232e);
  const glow = c => new T.MeshBasicMaterial({ color: c }), ice = glow(0xd2f3ff);
  const frost = new T.MeshStandardMaterial({ color: 0xe9f6fc, transparent: true, opacity: .5, roughness: .4, side: T.DoubleSide, depthWrite: false });   // verre dépoli
  const lightM = new T.MeshBasicMaterial({ map: canvasTex(128, 128, (g, w, h) => {   // verre dépoli éclairé par derrière : blanc au centre, bleu glacier au bord
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .72); gr.addColorStop(0, '#f6fcff'); gr.addColorStop(.45, '#c9ebff'); gr.addColorStop(1, '#6db8ee'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) });
  const lightPanel = (w, h, r) => { const g = new T.ShapeGeometry(rrect(w / 2, h / 2, r), 12), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };
  const ex = (s, d, b = 0, cs = 24) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: cs }).rotateX(-Math.PI / 2);   // un plan (y de la forme → -z) monté en hauteur
  const shag = cols => {   // tapis ras : des brins mêlés de gris bleutés
    const tx = canvasTex(256, 256, (g, w, h) => { g.fillStyle = cols[0]; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.3, l = 2 + Math.random() * 3; g.strokeStyle = cols[i % cols.length]; g.lineWidth = 1 + Math.random(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });
    tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(4, 4); return neutral(new T.MeshStandardMaterial({ map: tx, roughness: 1 }));
  };
  const rugM = shag(['#bccad6', '#ccd7e1', '#abbccb', '#d9e1e8', '#b4c4d3']);
  const rug = (x, z, rx, rz) => put2(new T.CylinderGeometry(1, 1, .04, 64).scale(rx, 1, rz), rugM, x, .02, z);
  // l'écran plat : un économiseur d'écran de l'an 2000, des rubans de lumière qui ondulent sur un fond bleu nuit
  const tvM = new T.ShaderMaterial({ uniforms: { t: U },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `uniform float t; varying vec2 vU;
void main(){ vec3 c = mix(vec3(.01,.04,.16), vec3(.04,.22,.55), vU.y); float x = vU.x*5.;
 for (int i = 0; i < 4; i++) { float fi = float(i), y = .5 + (.18 + .06*fi)*sin(x*(.8 + .25*fi) + t*(.45 + .17*fi) + fi*1.7)*cos(t*.13 + fi*2.3);
  c += mix(vec3(.2,.6,1.), vec3(.75,.95,1.), fi/3.)*.002/(abs(vU.y - y) + .004); }
 c *= .92 + .08*sin(vU.y*360.);
 gl_FragColor = vec4(c, 1.); }` });
  const deskTex = canvasTex(256, 128, (g, w, h) => {   // un bureau d'ordinateur de l'époque : fond bleu-vert, icônes, une fenêtre, la barre des tâches
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1b6f9a'); gr.addColorStop(1, '#3fb0cf'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 4; i++) g.fillRect(10, 10 + i * 24, 14, 14);
    g.fillStyle = '#f2f6f8'; g.fillRect(70, 20, 150, 78); g.fillStyle = '#2a5f9e'; g.fillRect(70, 20, 150, 12);
    g.fillStyle = '#c9d4dc'; g.fillRect(0, h - 14, w, 14); g.fillStyle = '#4a7fb5'; g.fillRect(3, h - 12, 30, 10);
  });
  const shellG = new T.LatheGeometry([[.05, .44], [.28, .45], [.38, .52], [.42, .7], [.4, .92], [.34, 1.02]].map(([r, y]) => new T.Vector2(r, y)), 40, .32 * Math.PI, 1.36 * Math.PI);   // coque moulée, ouverte vers +z
  const padG = new T.CylinderGeometry(.3, .3, .05, 32), seatG = new T.LatheGeometry([[0, 0], [.2, 0], [.24, .02], [.26, .06], [.24, .1], [.18, .12], [0, .125]].map(([r, y]) => new T.Vector2(r, y)), 32);
  // les sièges-sphères : une coque ouverte sur le côté (vers -z avant rotation) ; ry pour l'ouvrir vers (dx, dz)
  const orb = (r, cut) => new T.SphereGeometry(r, 40, 24, 0, Math.PI * 2, 0, Math.PI - cut).rotateX(Math.PI / 2), face = (dx, dz) => Math.atan2(-dx, -dz);
  const ballChair = (x, z, dx, dz) => {   // fauteuil-boule : coque blanche, dedans bleu nuit, sur un pied chromé
    const ry = face(dx, dz), l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    put2(orb(.68, 1.05), white, x, .8, z, ry); put2(orb(.65, 1.05), deepD, x, .8, z, ry);
    put2(new T.TorusGeometry(.68 * Math.sin(1.05), .03, 8, 48), white, x + ux * .68 * Math.cos(1.05), .8, z + uz * .68 * Math.cos(1.05), ry);
    put2(new T.SphereGeometry(.45, 32, 16).scale(1, .3, 1), deepD, x, .52, z); put2(new T.SphereGeometry(.4, 32, 16).scale(1, .9, .35), deepD, x - ux * .4, .86, z - uz * .4, ry);
    put2(new T.CylinderGeometry(.34, .4, .04, 40), chromeM, x, .02, z); put2(new T.CylinderGeometry(.05, .05, .12, 12), chromeM, x, .1, z); OB2.push([x, z, .78]);
  };

  // --- la coque : plancher (percé de la cage, sauf le palier), plafond, garde-corps de verre ; murs blancs, fenêtres en bandeau
  {
    const a0 = SA + KT * SD, a1 = a0 + 4.5 * SD, hole = new T.Path();
    hole.moveTo(STX, -STZ); for (let i = 0; i <= 48; i++) { const a = a1 + (a0 + 2 * Math.PI - a1) * i / 48; hole.lineTo(STX + HR * Math.cos(a), -STZ - HR * Math.sin(a)); } hole.lineTo(STX, -STZ);
    const fs = rrect(W2 - .2, D2 - .2, R - .2); fs.holes.push(hole);
    put2(new T.ShapeGeometry(fs, 24).rotateX(-Math.PI / 2), floM, 0, 0, 0, 0, up2);
    put2(new T.RingGeometry(.01, HR, 24, 1, a0, a1 - a0).rotateX(Math.PI / 2), white, STX, -.5, STZ, 0, up2);   // dessous du palier, et son chant
    put2(grid(1, 1, (u, v) => [STX + Math.cos(a1) * HR * u, v * .5 - .5, STZ + Math.sin(a1) * HR * u]), ribM, 0, 0, 0, 0, up2);
    put2(new T.ShapeGeometry(rrect(W2 - .2, D2 - .2, R - .2), 24).rotateX(Math.PI / 2), white, 0, H2, 0, 0, up2);
    put2(new T.CylinderGeometry(HR - .06, HR - .06, 1, 48, 1, true, Math.PI / 2 - a0 - 2 * Math.PI, a0 + 2 * Math.PI - a1), pane, STX, .5, STZ, 0, up2);
    put2(new T.TorusGeometry(HR - .06, .05, 8, 64, a0 + 2 * Math.PI - a1).rotateX(Math.PI / 2).rotateY(-a1), alu, STX, 1.02, STZ, 0, up2);
    const rad = (a, ra, rb) => { const c = Math.cos(a), s = Math.sin(a), q = r => new T.Vector3(STX + c * r, 1.02, STZ + s * r);
      put2(grid(1, 1, (u, v) => [STX + c * (ra + (rb - ra) * u), v, STZ + s * (ra + (rb - ra) * u)]), pane, 0, 0, 0, 0, up2); stick(q(ra), q(rb), .05, alu, up2); };
    rad(a1, 0, HR - .06); rad(a0, 0, .85); rad(a0, 3.05, HR - .06);
  }
  // pan : un pan droit de (x0, z0) à (x1, z1), épais de e, le dedans du côté +z local ; fenêtres [u0, u1] en bandeau aux bouts
  // ronds, cerclées d'aluminium des deux côtés ; portes [u0, u1] en gélule (haut en demi-cercle), chambranle d'aluminium ;
  // enduits [+z, -z]
  const WIN = [.95, 2.75], DOOR = 3.05;   // fenêtres : allège, haut ; portes : haut
  const pan = (x0, z0, x1, z1, e, h, wins = [], doors = [], coat = []) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), s = new T.Shape(), hh = (WIN[1] - WIN[0]) / 2, wy = (WIN[0] + WIN[1]) / 2;
    s.moveTo(0, 0);
    doors.forEach(([u0, u1]) => { const r = (u1 - u0) / 2; s.lineTo(u0, 0); s.lineTo(u0, DOOR - r); s.absarc(u0 + r, DOOR - r, r, Math.PI, 0, true); s.lineTo(u1, 0); });
    s.lineTo(L, 0); s.lineTo(L, h); s.lineTo(0, h); s.lineTo(0, 0);
    wins.forEach(([u0, u1]) => s.holes.push(rrp(new T.Path(), (u0 + u1) / 2, wy, (u1 - u0) / 2, hh, hh)));
    put2(new T.ExtrudeGeometry(s, { depth: e, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -e / 2), white, x0, 0, z0, ry, up2);
    coat.forEach((m, i) => { if (m) { const g = new T.ShapeGeometry(s, 12).translate(0, 0, (e / 2 + .006) * (i ? -1 : 1)); put2(i ? flipG(g) : g, m, x0, 0, z0, ry, up2); } });
    const ring = (sh, d, z) => put2(new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, z), alu, x0, 0, z0, ry, up2);
    wins.forEach(([u0, u1]) => { const c = (u0 + u1) / 2, hw = (u1 - u0) / 2;
      put2(new T.PlaneGeometry(2 * hw, 2 * hh).translate(c, wy, 0), pane, x0, 0, z0, ry, up2);
      [e / 2, -e / 2 - .05].forEach(z => { const f = rrp(new T.Shape(), c, wy, hw + .12, hh + .12, hh + .12); f.holes.push(rrp(new T.Path(), c, wy, hw, hh, hh)); ring(f, .05, z); }); });
    doors.forEach(([u0, u1]) => { const r = (u1 - u0) / 2, c = u0 + r, y = DOOR - r, a = .02, b = .1, f = new T.Shape();   // un U renversé, de 2 cm dans l'ouverture à 10 cm sur le mur
      f.moveTo(u0 - b, 0); f.lineTo(u0 - b, y); f.absarc(c, y, r + b, Math.PI, 0, true); f.lineTo(u1 + b, 0); f.lineTo(u1 - a, 0); f.lineTo(u1 - a, y); f.absarc(c, y, r - a, 0, Math.PI, false); f.lineTo(u0 + a, 0); f.lineTo(u0 - b, 0);
      ring(f, e + .04, -e / 2 - .02); });
  };
  const COVES = [[14.6, -9.2, 3.1, 3.1], [-19.4, -7, 2.3, 2.5], [-13.2, 10.9, 2.2, 1.6], [15.8, 11, 2.3, 2]];   // gorges lumineuses ovales au plafond : x, z, rx, rz
  {
    const EH = H2 + .45, N = -(D2 - .15), S = D2 - .15, E = W2 - .15, Wx = -(W2 - .15);   // jusqu'à l'immeuble ; axe des murs à 15 cm du nu
    pan(-15, N, -6, N, .3, EH, [[1.2, 7.8]]); pan(-6, N, 8, N, .3, EH, [[1, 13]]); pan(8, N, 15, N, .3, EH, [[.8, 6.2]]);   // chambre, salle à manger (12 m de vitre), salon
    pan(15, S, 8, S, .3, EH, [[1, 6]]); pan(8, S, -8, S, .3, EH, [[.8, 3.4]]); pan(-8, S, -15, S, .3, EH, [[1, 6]]);       // coin lecture, cuisine, bureau
    pan(E, -8, E, 8, .3, EH, [[9.5, 15]]);   // le mur de l'écran, puis une fenêtre au coin lecture
    pan(Wx, 8, Wx, 0, .3, EH, [[1.5, 6.5]], [], [iceW]); pan(Wx, 0, Wx, -8, .3, EH, [], [], [deep]);   // bureau ; chambre : le mur de la tête de lit, bleu nuit
    [[W2 - R, D2 - R, 0], [-(W2 - R), D2 - R, 1.5], [W2 - R, -(D2 - R), .5], [-(W2 - R), -(D2 - R), 1]].forEach(([x, z, a]) => {
      put2(new T.CylinderGeometry(R, R, EH, 24, 1, true, a * Math.PI, Math.PI / 2), white, x, EH / 2, z, 0, up2);
      put2(flipG(new T.CylinderGeometry(R - .3, R - .3, EH, 24, 1, true, a * Math.PI, Math.PI / 2)), white, x, EH / 2, z, 0, up2);
    });
    // la cloison de l'aile privée (deux portes en gélule) et le mur entre chambre et bureau ; leurs segments pour les
    // collisions, coupés aux portes ; une plinthe d'aluminium de chaque côté
    [[-6, -14.72, -6, 0, [[10.12, 12.72]]], [-6, 0, -6, 14.72, [[2, 4.6]]], [-21.7, 0, -6.12, 0, [], [iceW, null]]].forEach(([x0, z0, x1, z1, doors, coat]) => {
      pan(x0, z0, x1, z1, .24, H2, [], doors, coat);
      const L = Math.hypot(x1 - x0, z1 - z0), at = u => [x0 + (x1 - x0) * u / L, z0 + (z1 - z0) * u / L], nx = -(z1 - z0) / L * .13, nz = (x1 - x0) / L * .13;
      let u = 0; [...doors, [L, L]].forEach(([u0, u1]) => { SEG2.push([...at(u), ...at(u0)]);
        const [mx, mz] = at((u + u0) / 2); if (u0 > u) [-1, 1].forEach(k => put2(new T.BoxGeometry(u0 - u, .07, .02), alu, mx + nx * k, .035, mz + nz * k, -Math.atan2(z1 - z0, x1 - x0), up2)); u = u1; });
    });
    // gorge lumineuse en haut des murs, filet au ras du sol
    const loop = (y, inset) => { const cv = []; [[W2 - R, -(D2 - R), -.5], [W2 - R, D2 - R, 0], [-(W2 - R), D2 - R, .5], [-(W2 - R), -(D2 - R), 1]].forEach(([x, z, q]) => { for (let i = 0; i <= 12; i++) { const a = (q + i / 12 * .5) * Math.PI; cv.push(new T.Vector3(x + Math.cos(a) * (R - inset), y, z + Math.sin(a) * (R - inset))); } }); return new T.CatmullRomCurve3(cv, true); };
    put2(new T.TubeGeometry(loop(H2 - .14, .36), 320, .035, 6, true), ice, 0, 0, 0, 0, up2); put2(new T.TubeGeometry(loop(.05, .36), 320, .022, 6, true), ice, 0, 0, 0, 0, up2);
    [.56, .64].forEach(y => put2(new T.TubeGeometry(loop(y, .315), 320, .012, 6, true), alu, 0, 0, 0, 0, up2));   // deux filets d'aluminium, sous les fenêtres
    COVES.forEach(([x, z, rx, rz]) => [1, .86].forEach(k => put2(new T.RingGeometry(.97, 1, 96).rotateX(Math.PI / 2).scale(rx * k, 1, rz * k), ice, x, H2 - .015, z, 0, up2)));
    const P = []; for (let x = -18.5; x < 21; x += 5.6) for (let z = -11.5; z < 12; z += 4.6) if (Math.hypot(x - STX, z - STZ) > HR + 1 && Math.hypot(Math.max(Math.abs(x) - (W2 - R), 0), Math.max(Math.abs(z) - (D2 - R), 0)) < R - 1
      && !COVES.some(([cx, cz, rx, rz]) => Math.hypot((x - cx) / (rx + .8), (z - cz) / (rz + .8)) < 1)) P.push([x, z]);   // spots ronds
    const sp = new T.InstancedMesh(new T.CircleGeometry(.24, 24).rotateX(Math.PI / 2), glow(0xf2fdff), P.length);
    P.forEach(([x, z], i) => { o.position.set(x, H2 - .01, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); sp.setMatrixAt(i, o.matrix); }); sp.frustumCulled = false; up2.add(sp);
  }

  // --- le salon, au nord de la cage : un canapé en arc de cuir blanc tourné vers l'écran plat du mur est, une table galet,
  // un lampadaire en arc chromé ; un paravent de verre dépoli vers la salle à manger
  {
    const lx = 14.6, lz = -9.2, mz = -5.8, fc = Math.atan2(mz - lz, 21.6 - lx), a = fc + 1.13, b = fc + 5.15;
    const sector = (r0, r1, p, q) => { const s = new T.Shape(); s.absarc(0, 0, r1, -p, -q, true); s.absarc(0, 0, r0, -q, -p, false); return s; };
    rug(lx, lz, 3.6, 3.6);
    put2(ex(sector(1.95, 2.62, a, b), .07, 0, 64), alu, lx, 0, lz);   // un pied en retrait : le canapé flotte
    put2(ex(sector(1.75, 2.8, a, b), .12, .04, 64), leather, lx, .1, lz); put2(ex(sector(2.56, 2.82, a, b), .58, .08, 64), leather, lx, .14, lz);   // socle, dossier
    for (let i = 0, n = 5, sp = (b - a) / n; i < n; i++) { const p = a + i * sp + .025, q = p + sp - .05;   // coussins d'assise et de dos
      put2(ex(sector(1.8, 2.52, p, q), .12, .04, 24), cushM, lx, .29, lz); put2(ex(sector(2.32, 2.5, p, q), .32, .05, 24), cushM, lx, .46, lz); }
    [-.75, 0, .75].forEach((d, i) => { const w = fc + Math.PI + d, x = lx + Math.cos(w) * 2.12, z = lz + Math.sin(w) * 2.12;
      put2(soft(.5, .44, .16, .07, .03).rotateX(.25), i === 1 ? deep : iceW, x, .7, z, Math.atan2(Math.cos(w), Math.sin(w))); });
    for (let w = a + .15; w < b; w += .36) OB2.push([lx + Math.cos(w) * 2.25, lz + Math.sin(w) * 2.25, .75]);
    put2(new T.LatheGeometry([[0, 0], [.85, 0], [.97, .05], [1, .14], [.96, .24], [.84, .3], [0, .31]].map(([r, y]) => new T.Vector2(r, y)), 64).scale(1.05, 1.25, .8), white, lx + .2, 0, lz);
    put2(new T.SphereGeometry(.15, 32, 20), chromeM, lx + .45, .54, lz - .1); put2(new T.TorusGeometry(.16, .045, 16, 48), chromeM, lx - .2, .6, lz + .15, .6);
    OB2.push([lx + .2, lz, .95]);
    const bx = lx - 3.2, bz = lz - 2.3;   // le lampadaire : un socle derrière le canapé, l'arc passe au-dessus du dossier
    put2(soft(.5, .22, .5, .1), white, bx, .11, bz); OB2.push([bx, bz, .45]);
    put2(new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(bx, .2, bz), new T.Vector3(bx + 1.2, 4.1, bz + .8), new T.Vector3(lx + .2, 2.7, lz)), 48, .03, 8), chromeM, 0, 0, 0);
    put2(new T.SphereGeometry(.34, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), chromeM, lx + .2, 2.36, lz); put2(new T.CircleGeometry(.32, 32).rotateX(Math.PI / 2), glow(0xfff8ec), lx + .2, 2.37, lz);
    // le mur de l'écran : console suspendue, écran plat cerclé d'aluminium, deux colonnes de son, une boule de basses
    put2(soft(.5, .36, 3.8, .17), white, 21.4, .62, mz); put2(new T.BoxGeometry(.04, .02, 3.5), ice, 21.36, .43, mz);
    put2(new T.ExtrudeGeometry(rrect(2.6, 1.35, .55), { depth: .03, bevelEnabled: false, curveSegments: 12 }), deep, 21.695, 1.75, mz, -Math.PI / 2);
    put2(soft(.07, 1.24, 2.14, .05), alu, 21.64, 1.95, mz); put2(new T.PlaneGeometry(2.02, 1.13), tvM, 21.6, 1.95, mz, -Math.PI / 2);
    [-8.05, -3.55].forEach(z => { put2(new T.CylinderGeometry(.13, .15, 1.2, 32).scale(1, 1, 1.5), alu, 21.15, .62, z); put2(new T.CylinderGeometry(.2, .22, .03, 32), chromeM, 21.15, .015, z); });
    put2(new T.SphereGeometry(.28, 32, 20), chromeM, 20.95, .28, -9.1);
    box2(20.85, -8.5, 21.7, -3.1); OB2.push([20.95, -9.1, .45]);
    const fx = 8.6, f0 = -14.6, f1 = -8.4;   // le paravent
    put2(new T.PlaneGeometry(f1 - f0, 2.3), frost, fx, 1.25, (f0 + f1) / 2, Math.PI / 2);
    [.08, 2.42].forEach(y => put2(new T.BoxGeometry(.06, .06, f1 - f0), alu, fx, y, (f0 + f1) / 2)); put2(new T.CylinderGeometry(.03, .03, 2.45, 12), alu, fx, 1.225, f1);
    SEG2.push([fx, f0, fx, f1]);
    areca(10.1, -13.3, 1, 0, fu2); OB2.push([10.1, -13.3, .8]);
  }

  // --- la salle à manger, devant les 12 m de vitre : table ronde de verre sur pied tulipe, six chaises-coques blanches sur pied
  // chromé, un anneau lumineux suspendu ; un bahut flottant à bandeau éclairé contre la cloison
  {
    const tx = 1.2, tz = -9;
    rug(tx, tz, 3, 3);
    put2(new T.LatheGeometry([[0, 0], [.55, 0], [.57, .03], [.3, .1], [.12, .3], [.09, .55], [.12, .7], [.2, .74], [0, .74]].map(([r, y]) => new T.Vector2(r, y)), 48), white, tx, 0, tz);
    put2(new T.CylinderGeometry(1.25, 1.25, .035, 72), glassMat(0xd8f4ff, .14), tx, .76, tz); put2(new T.TorusGeometry(1.25, .018, 6, 96).rotateX(Math.PI / 2), alu, tx, .76, tz);
    const pedG = new T.LatheGeometry([[0, 0], [.3, 0], [.31, .02], [.1, .06], [.04, .2], [.05, .42], [0, .44]].map(([r, y]) => new T.Vector2(r, y)), 32);
    for (let i = 0; i < 6; i++) { const w = (i + .5) * Math.PI / 3, x = tx + Math.cos(w) * 1.85, z = tz + Math.sin(w) * 1.85;
      put2(pedG, chromeM, x, 0, z); put2(shellG, shellM, x, 0, z, Math.atan2(tx - x, tz - z)); put2(padG, padM, x, .48, z); OB2.push([x, z, .45]); }
    OB2.push([tx, tz, 1.4]);
    put2(new T.TorusGeometry(1.05, .035, 10, 96).rotateX(Math.PI / 2), ice, tx, 2.74, tz); put2(new T.TorusGeometry(1.05, .055, 12, 96).rotateX(Math.PI / 2), alu, tx, 2.8, tz);
    [0, 2, 4].forEach(k => { const w = k * Math.PI / 3 + .3, x = tx + Math.cos(w) * 1.05, z = tz + Math.sin(w) * 1.05; stick(new T.Vector3(x, 2.84, z), new T.Vector3(x, H2, z), .006, cableM, fu2); });
    put2(soft(.55, .72, 4.4, .1), white, -5.55, .5, -9); put2(new T.PlaneGeometry(4.1, .14), lightM, -5.27, .62, -9, Math.PI / 2);
    put2(lightPanel(3.4, 1.3, .45), lightM, -5.86, 2.05, -9, Math.PI / 2);
    put2(new T.SphereGeometry(.16, 32, 20), chromeM, -5.55, 1.02, -10.4); put2(new T.CylinderGeometry(.12, .1, .5, 32), glassMat(0xcfefff, .2), -5.55, 1.11, -9.2);
    put2(new T.TorusGeometry(.2, .05, 16, 48), chromeM, -5.55, 1.11, -7.9, Math.PI / 2);
    box2(-5.88, -11.25, -5.25, -6.75);
    plant(-4.4, -13.5, .9, 0, fu2); OB2.push([-4.4, -13.5, .85]);
  }

  // --- la cuisine, le long du mur sud : bas et hauts laqués blancs, plan d'aluminium, crédence de verre dépoli éclairé, évier,
  // plaque de verre noir, un frigo-gélule en acier ; un îlot en gélule et trois tabourets chromés
  {
    const kz = 14.7, kx = -1.2;
    put2(soft(8.6, .88, .66, .05), white, kx, .46, kz - .33); put2(soft(8.66, .04, .7, .015), alu, kx, .92, kz - .35);
    put2(new T.PlaneGeometry(8.6, .5), lightM, kx, 1.2, kz - .02, Math.PI); put2(soft(8.6, .85, .42, .05), white, kx, 1.88, kz - .21);
    put2(new T.BoxGeometry(8.4, .02, .02), ice, kx, .05, kz - .67);
    put2(new T.CylinderGeometry(.28, .28, .01, 40).scale(1.4, 1, 1), graphite, -2.6, .945, kz - .36);
    put2(new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(-2.6, .94, kz - .1), new T.Vector3(-2.6, 1.45, kz - .1), new T.Vector3(-2.6, 1.22, kz - .38)), 20, .02, 8), chromeM, 0, 0, 0);
    put2(new T.BoxGeometry(.9, .01, .55), graphite, .7, .945, kz - .36);
    put2(soft(.95, 2.3, .72, .2), steel, 3.95, 1.15, kz - .36); put2(new T.PlaneGeometry(.22, .14), glow(0x69c8ff), 3.95, 1.55, kz - .725, Math.PI);
    stick(new T.Vector3(3.6, .7, kz - .76), new T.Vector3(3.6, 1.9, kz - .76), .02, chromeM, fu2);
    SEG2.push([-5.6, kz - .72, 4.45, kz - .72]);
    const ix = -.6, iz = 8.4, stad = (w, d) => rrp(new T.Shape(), 0, 0, w / 2, d / 2, d / 2);
    put2(ex(stad(3.4, 1.1), .84, .03), white, ix, .03, iz); put2(ex(stad(3.6, 1.26), .03, .012), alu, ix, .9, iz);
    [-1.2, 0, 1.2].forEach(d => { const x = ix + d, z = iz - 1.05;
      put2(new T.CylinderGeometry(.22, .25, .025, 32), chromeM, x, .0125, z); stick(new T.Vector3(x, 0, z), new T.Vector3(x, .7, z), .03, chromeM, fu2);
      put2(new T.TorusGeometry(.17, .015, 6, 28).rotateX(Math.PI / 2), chromeM, x, .3, z); put2(seatG, leather, x, .7, z); OB2.push([x, z, .35]); });
    [-1.1, 0, 1.1].forEach(d => OB2.push([ix + d, iz, .95]));
    put2(new T.BoxGeometry(3.2, .02, .08), ice, ix, H2 - .012, iz, 0, up2);
  }

  // --- le coin lecture, au sud-est : une bulle de plexiglas suspendue, un fauteuil-boule, une petite table tulipe, une colonne
  // de verre dépoli qui éclaire ; au centre du séjour, une grande colonne lumineuse du sol au plafond
  {
    const bx = 17.6, bz = 10.2, by = 1.05, dx = -1, dz = -.35, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, ry = face(dx, dz);
    rug(15.6, 11.2, 2.8, 2.4);
    put2(orb(.72, 1), glassMat(0xe9fbff, .22), bx, by, bz, ry); put2(new T.TorusGeometry(.72 * Math.sin(1), .035, 10, 48), chromeM, bx + ux * .72 * Math.cos(1), by, bz + uz * .72 * Math.cos(1), ry);
    put2(new T.SphereGeometry(.5, 32, 16).scale(1, .32, 1), leather, bx, by - .4, bz); put2(new T.SphereGeometry(.42, 32, 16).scale(1, .9, .35), leather, bx - ux * .4, by + .02, bz - uz * .4, ry);
    stick(new T.Vector3(bx, by + .72, bz), new T.Vector3(bx, H2, bz), .015, chromeM, fu2); OB2.push([bx, bz, .85]);
    ballChair(13.9, 12.1, 1, -.55);
    put2(new T.LatheGeometry([[0, 0], [.25, 0], [.26, .02], [.12, .06], [.05, .2], [.04, .45], [.07, .52], [0, .52]].map(([r, y]) => new T.Vector2(r, y)), 32), white, 15.7, 0, 11.6);
    put2(new T.CylinderGeometry(.32, .32, .03, 48), white, 15.7, .535, 11.6); OB2.push([15.7, 11.6, .4]);
    put2(new T.CylinderGeometry(.13, .13, 1.5, 32), lightM, 20.3, .85, 13.2); put2(new T.CylinderGeometry(.2, .22, .1, 32), chromeM, 20.3, .05, 13.2); put2(new T.CylinderGeometry(.14, .14, .04, 32), chromeM, 20.3, 1.62, 13.2); OB2.push([20.3, 13.2, .35]);
    strelitzia(12.2, 13.7, 1, 0, fu2); OB2.push([12.2, 13.7, .75]);
    put2(new T.CylinderGeometry(.42, .42, H2, 48, 1, true), lightM, 5.2, H2 / 2, .2); [.03, H2 - .03].forEach(y => put2(new T.CylinderGeometry(.48, .48, .06, 48), alu, 5.2, y, .2)); OB2.push([5.2, .2, .65]);
  }

  // --- la chambre : un lit bas sur socle laqué, couette gris-bleu ; derrière, un panneau de verre dépoli éclairé sur le mur
  // bleu nuit ; chevets suspendus et globes ; une penderie à portes de verre dépoli contre le mur du bureau ; un fauteuil-boule
  {
    const bx = -19.7, bz = -7;
    rug(bx + 1.8, bz, 3.4, 3.2);
    put2(soft(2.9, .26, 2.5, .12), white, bx + .1, .2, bz); put2(soft(2.5, .22, 2.2, .1), clothM, bx + .05, .44, bz);
    put2(soft(1.9, .09, 2.24, .04, .03), duvet, bx + .4, .58, bz); [-.55, .55].forEach(d => put2(soft(.46, .16, .8, .08, .03), clothM, bx - .95, .62, bz + d));
    put2(lightPanel(3.2, 1.4, .35), lightM, -21.66, 1.5, bz, Math.PI / 2);
    [-1.75, 1.75].forEach(d => { put2(soft(.6, .24, .55, .1), white, -21.35, .52, bz + d); put2(new T.SphereGeometry(.13, 24, 16), glow(0xf4fbff), -21.35, .78, bz + d); });
    box2(-21.7, bz - 2.1, bx + 1.6, bz + 2.1);
    put2(soft(7.2, 2.7, .62, .04), white, -14, 1.37, -.45);
    for (let k = 0; k < 4; k++) put2(new T.PlaneGeometry(1.72, 2.52), frostO, -16.7 + k * 1.8, 1.38, -.775, Math.PI);
    for (let k = 0; k <= 4; k++) put2(new T.BoxGeometry(.04, 2.58, .03), alu, -17.6 + k * 1.8, 1.38, -.78);
    box2(-17.65, -.8, -10.35, -.12);
    ballChair(-9.4, -12.4, -1, .9);
    strelitzia(-19.2, -12.2, 1, 0, fu2); OB2.push([-19.2, -12.2, .75]);
  }

  // --- le bureau : un plateau blanc en haricot face à la fenêtre, un ordinateur en œuf de plastique bleu translucide, clavier
  // et souris assortis, un fauteuil-coque sur piètement chromé ; des niches rondes rétroéclairées au mur ; une colonne-lampe
  {
    const dx = -12.6, dz = 11.7, bondi = glassMat(0x2fb4d8, .45);
    rug(dx, dz - 1.1, 2.2, 1.7);
    put2(ex(new T.Shape([...Array(64)].map((_, i) => { const t = i / 64 * Math.PI * 2; return new T.Vector2(1.55 * Math.cos(t), .55 * Math.sin(t) + .22 * Math.cos(2 * t)); })), .045, .015, 12), white, dx, .7, dz);
    put2(soft(.06, .7, .55, .02), white, dx - 1.25, .35, dz + .05); put2(new T.CylinderGeometry(.035, .035, .7, 12), chromeM, dx + 1.25, .35, dz);
    put2(new T.SphereGeometry(.36, 40, 28).scale(1, .95, .9), bondi, dx, 1.1, dz + .35); put2(new T.SphereGeometry(.3, 32, 20).scale(1, .9, .8), white, dx, 1.1, dz + .37);
    put2(soft(.52, .42, .07, .06), white, dx, 1.12, dz + .05); put2(new T.PlaneGeometry(.42, .31), new T.MeshBasicMaterial({ map: deskTex }), dx, 1.12, dz + .01, Math.PI);
    put2(new T.CylinderGeometry(.12, .16, .08, 32), white, dx, .8, dz + .32);
    put2(soft(.46, .03, .16, .015), bondi, dx, .79, dz - .2); put2(soft(.42, .012, .12, .006), white, dx, .81, dz - .2);
    put2(new T.SphereGeometry(.04, 16, 12).scale(1, .5, 1.5), bondi, dx + .38, .79, dz - .2);
    const cz = dz - 1.05;   // le fauteuil, tourné vers le bureau
    put2(shellG, shellM, dx, .02, cz); put2(padG, padM, dx, .5, cz);
    put2(new T.CylinderGeometry(.035, .035, .34, 12), chromeM, dx, .27, cz);
    for (let i = 0; i < 5; i++) { const w = i * Math.PI * .4; put2(new T.BoxGeometry(.05, .035, .36).translate(0, 0, .18).rotateY(w), chromeM, dx, .08, cz); put2(new T.SphereGeometry(.04, 12, 8), chromeM, dx + Math.sin(w) * .36, .04, cz + Math.cos(w) * .36); }
    box2(dx - 1.6, dz - .45, dx + 1.6, dz + .8); OB2.push([dx, cz, .5]);
    const sh = rrp(new T.Shape(), 0, 2.05, 3.6, .9, .45), ni = [-2.7, -1.35, 0, 1.35, 2.7].flatMap(x => [[x, 2.45], [x, 1.65]]);
    ni.forEach(([x, y]) => sh.holes.push(rrp(new T.Path(), x, y, .52, .3, .28)));
    put2(new T.ExtrudeGeometry(sh, { depth: .36, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 3, curveSegments: 12 }), white, -14, 0, .16);
    ni.forEach(([x, y], i) => { const k = i % 4, cx = -14 + x, cy = y - .3; put2(new T.PlaneGeometry(1.06, .62), lightM, cx, y, .145);
      if (k === 0) put2(new T.SphereGeometry(.13, 24, 16), chromeM, cx, cy + .13, .36);
      else if (k === 1) [-.16, -.06, .04].forEach((d, j) => put2(new T.BoxGeometry(.07, .4 - j * .05, .26), [deep, white, iceW][j], cx + d, cy + (.4 - j * .05) / 2, .34));
      else if (k === 2) put2(new T.BoxGeometry(.2, .2, .2), glassMat(0xd6f3ff, .2), cx, cy + .1, .34);
      else [0, 1, 2, 3].forEach(j => put2(new T.BoxGeometry(.14, .125, .012), alu, cx - .12 + j * .05, cy + .063, .36, .4)); });
    put2(new T.CylinderGeometry(.13, .13, 1.5, 32), lightM, -19.6, .85, 11.4); put2(new T.CylinderGeometry(.2, .22, .1, 32), chromeM, -19.6, .05, 11.4); OB2.push([-19.6, 11.4, .35]);
    areca(-7.3, 13.4, .95, 0, fu2); OB2.push([-7.3, 13.4, .8]);
  }

  // un appel de dessin par matériau : la coque d'un côté, les meubles de l'autre (les verres plats aussi, ils ne se croisent pas)
  [up2, fu2].forEach(gp => {
    const by = new Map();
    gp.children.forEach(m => { const t = m.material; if (m.isMesh && !m.isInstancedMesh && !Array.isArray(t) && !t.isShaderMaterial && (!t.transparent || t === pane || t === frost)) { if (!by.has(t)) by.set(t, []); by.get(t).push(m); } });
    by.forEach((ms, t) => { if (ms.length < 2) return; const at = t.map ? ['position', 'normal', 'uv'] : ['position', 'normal'];
      gp.add(new T.Mesh(mergeG(ms.map(m => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); }), at), t)); ms.forEach(m => gp.remove(m)); });
  });

  // --- l'environnement brillant : une photo à 360° du salon, floutée, reflétée par tout ce qui est blanc
  function capture(n = 256) {
    const crt = new T.WebGLCubeRenderTarget(n), cc = new T.CubeCamera(.1, 2000, crt), pm = new T.PMREMGenerator(renderer);
    cc.position.set(X, Y + 3.2, Z); cc.update(renderer, scene);
    const env = pm.fromCubemap(crt.texture).texture;
    pm.dispose(); crt.dispose();
    envMats.forEach(m => { m.envMap = env; m.envMapIntensity = .45; m.needsUpdate = true; });
    return env;
  }

  // --- collisions : on reste dans le salon sauf par la porte ; dehors on contourne la maison ou on la survole (l'immeuble est dans city.js)
  const inRect = (x, z, m) => Math.hypot(Math.max(Math.abs(x) - (W2 - R), 0), Math.max(Math.abs(z) - (D2 - R), 0)) < R - m;
  const obst = [[PX, PZ, 6.1], [CX, CZ, 2.7], [CHX, CHZ, 1.1], [DX - .8, D2 - .7, 1.3], [DX + .8, D2 - .7, 1.3], ...PL.map(([x, z, s]) => [x, z, .75 * s]),
    ...TB.map(([x, z]) => [x, z, 1.55]), ...SOFA.flatMap(f => arcPts(f).map(([x, z]) => [x, z, .8])),
    ...[5, 6.6, 8.2, 9.8, 11.3].map(z => [HF + 1.6, z, 1.75]), [HF + 1.55, HW[0] - 1.6, 2.5],   // tables, canapés, pan au hublot
    ...Array.from({ length: 18 }, (_, i) => { const a = AA[0] + (AA[1] - AA[0]) * i / 17; return [STX + Math.cos(a) * AR, STZ + Math.sin(a) * AR, .6]; }),
    ...Array.from({ length: 8 }, (_, i) => [AX + (W2 - AX) * i / 7, AZ, .6])];   // niche de l'escalier
  // l'escalier se monte : dans l'anneau des marches on suit la spirale (sk : la marche sous les pieds, en continu). On n'y entre et
  // on n'en sort que par le bas ou, en haut, sur le palier de l'étage ; les garde-corps retiennent ailleurs
  const sR = p => Math.hypot(p.x - X - STX, p.z - Z - STZ), sA = p => Math.atan2(p.z - Z - STZ, p.x - X - STX);
  const sH = k => RS * Math.min(NS, Math.max(0, k + 1));   // le dessus des marches, en continu ; F2 sur le palier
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
      if (k > KT) { sk = null; return F2; }   // sur le palier
      else if (k < -1.5) { const a = SA - 1.5 * SD, r = sR(next); next.x = X + STX + Math.cos(a) * r; next.z = Z + STZ + Math.sin(a) * r; away(); sk = -1.5; }
      else sk = k;
      const r = sR(next), lim = sk <= .3 ? 3.05 : 2.75;
      if (r > 3.05 && sk <= .3) { sk = null; return 0; }   // sorti par le bas
      if (r > lim) sTo(next, lim); else if (r < 1.3) sTo(next, 1.3);
    }
    return sH(sk);
  }
  const upstairs = p => inRect(p.x - X, p.z - Z, .6) && p.y > Y + H + .5 && p.y < Y + F2 + H2;
  // de l'étage au haut de l'escalier : de l'aile privée par sa porte, puis à travers le séjour jusqu'au palier (au nord de la cage)
  const route2 = p => {
    const x = p.x - X, z = p.z - Z, e = (a, b) => new T.Vector3(X + a, Y + F2 + 1.7, Z + b), pts = [], dz = z < 0 ? -3.3 : 3.3;
    if (x < -6) pts.push(e(-7.4, dz), e(-4.6, dz));
    if (x < 9) pts.push(e(4, -1.2));
    else if (z > -3.8) { if (x > 13) pts.push(e(Math.min(x, 20.6), 4.8)); pts.push(e(11, .6)); }
    pts.push(e(11, -2.8), e(13.8, -4.4), e(16.2, -2.4)); return pts;
  };
  // pour un trajet guidé (porte, ordinateur) qui part de l'étage ou de l'escalier : on redescend la spirale jusqu'au pied
  function offStairs(p) {
    const pts = sk === null && upstairs(p) ? route2(p) : [];
    if (pts.length) sk = KT;
    if (sk !== null && (pts.length || sR(p) < 3.2)) { for (let k = sk - 1.5; k > -1; k -= 1.5) pts.push(sPt(k, 1.9)); pts.push(sPt(-1.2, 3.7)); }
    sk = null; return pts;
  }
  const inside = p => inRect(p.x - X, p.z - Z, .6) && (p.y < Y + H || (sk !== null && sR(p) < 3.4) || upstairs(p));
  const inTank = p => p.x - X < -W2 && p.x - X > -30 && Math.abs(p.z - Z) < 8 && p.y - Y > .5 && p.y - Y < H - .7;
  // à l'étage : on reste entre les murs, on passe les portes, on contourne les meubles ; la cage d'escalier est bordée d'un
  // garde-corps sauf sur le palier, d'où l'on prend la dernière marche
  const wallHit = (prev, next, x0, z0, x1, z1) => {
    const dx = x1 - x0, dz = z1 - z0, sd = q => (q.x - X - x0) * dz - (q.z - Z - z0) * dx, px = next.x - X, pz = next.z - Z;
    const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz))), qx = x0 + dx * t, qz = z0 + dz * t, d = Math.hypot(px - qx, pz - qz);
    if (t > 0 && t < 1 && sd(prev) * sd(next) < 0) { next.x = prev.x; next.z = prev.z; return; }   // traversé d'un coup
    if (d < .45 && d > 1e-6) { next.x = X + qx + (px - qx) / d * .45; next.z = Z + qz + (pz - qz) / d * .45; }
  };
  const sStep = p => { let s = (sA(p) - SA) / SD; return s - 16 * Math.round((s - KT) / 16); };   // la marche (en continu) sous p, autour du palier
  const hole = q => { const r = sR(q), s = sStep(q); return r < HR + .35 && !(s >= KT && s <= KT + 4.5 - .35 / Math.max(r, .5) / SD); };
  function floor2(prev, next) {
    if (!inRect(next.x - X, next.z - Z, .6)) { next.x = prev.x; next.z = prev.z; }
    for (const w of SEG2) wallHit(prev, next, ...w);
    for (const [ox, oz, r] of OB2) { const dx = next.x - X - ox, dz = next.z - Z - oz, d = Math.hypot(dx, dz); if (d < r && d > 1e-6) { next.x = X + ox + dx / d * r; next.z = Z + oz + dz / d * r; } }
    if (hole(next)) {
      const s = sStep(next), r = sR(next);
      if (s > KT - 1 && r > 1.3 && r < 2.75 && !hole(prev)) { sk = s; next.y = Y + 1.7 + sH(sk); return; }   // on descend
      const nx = next.x; next.x = prev.x;   // sinon on glisse le long du garde-corps
      if (hole(next)) { next.x = nx; next.z = prev.z; if (hole(next)) next.x = prev.x; }
    }
    next.y = Y + F2 + 1.7;
  }
  function collide(prev, next) {
    const lx = next.x - X, lz = next.z - Z, low = prev.y < Y + F2 + H2 + .6, door = prev.y < Y + H && Math.abs(lx) < 2.1 && lz < -D2 + 1.2;
    if (sk === null && upstairs(prev)) { floor2(prev, next); return; }
    if (inside(prev)) {
      if (!inRect(lx, lz, .6) && !(Math.abs(lx) < 2.1 && lz < 0)) { next.x = prev.x; next.z = prev.z; }
      for (const [ox, oz, r] of obst) {
        const dx = next.x - X - ox, dz = next.z - Z - oz, d = Math.hypot(dx, dz);
        if (d < r) { next.x = X + ox + dx / d * r; next.z = Z + oz + dz / d * r; }
      }
      const fl = stair(prev, next);
      if (inRect(next.x - X, next.z - Z, .6)) next.y = Y + 1.7 + fl;
    } else if (inRect(lx, lz, -.8)) { if (low && !door) { next.x = prev.x; next.z = prev.z; } }   // l'étage ; au-dessus, l'immeuble (city.js)
    else if (lx < -W2 && lx > -31 && Math.abs(lz) < 9) { if (prev.y < Y + H + 1.5) { next.x = prev.x; next.z = prev.z; } else next.y = Math.max(next.y, Y + H + 2.5); }   // on se pose sur le grand bac
  }
  const at = (x, y, z) => new T.Vector3(X + x, Y + y, Z + z), heavy = [kelp, sword, fishB, fishF, eyeW, eyeP, rayMesh, bpts, bub];   // toujours dessinés (pas d'élimination)
  // les pièces blanches fixes posées à même le salon ne font plus qu'un appel de dessin (et l'escalier un second) : le salon est rendu deux ou trois
  // fois par image (vue, reflet du sol, vue depuis l'eau) ; les montants du bac restent à part (cachés vus de l'eau)
  [white, ribM].forEach(mat => {   // ribM : les contremarches, le dessous et les garde-corps de l'escalier
    const ms = home.children.filter(m => m.isMesh && m.material === mat && !bars.includes(m));
    ms.forEach(m => m.updateMatrix());
    home.add(new T.Mesh(mergeG(ms.map(m => m.geometry.clone().applyMatrix4(m.matrix)), ['position', 'normal']), mat));
    ms.forEach(m => home.remove(m));
  });
  return {
    reflect, through, capture, inside, inTank, collide, offStairs, at, pc: pcApi, group: home, kit: { merge: mergeG, rrp, plant, gloss },
    update(dt, t) { U.value = t; ups.forEach(f => f(dt, t)); },
    spots: { tank: [at(-27.5, 3.9, -6), at(-25.5, 3.4, -1), at(-19.5, 2.3, 1.5), at(2, 1.7, -3)], tankLook: at(-27, 3.6, 6), roomLook: at(18, 2.5, 1.5),
      doorIn: at(0, 1.7, -10), doorOut: at(0, 1.7, -19), terrace: at(0, 3.2, -27), inRoom: at(-4, 1.7, 1), desk: at(-4, 1.5, D2 - .6) }
  };
};
