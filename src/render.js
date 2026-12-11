// =============================================================
// render.js — the 3D view, built with Three.js.
// It reads the game state and draws it. It never changes the rules.
// Look for PALETTES to change the colors of each floor.
// =============================================================
window.NH = window.NH || {};

(() => {
  const R = (NH.render = {});
  let renderer, scene, camera, composer, gradePass, bloomPass, clock;
  let levelGroup, floorMesh, wallMesh, floorIndex = {}, wallIndex = {}, tileState;
  let featureGroup, trapGroup, engraveGroup, itemGroup, monGroup, fxGroup;
  let hero, heroSig = '', heroPos = new THREE.Vector3(), heroTarget = new THREE.Vector3(), heroFacing = 0;
  let torch, moon, hemi, motes;
  const monMeshes = new Map(), itemMeshes = new Map();
  let particles = [], floaters = [], tweens = [], shake = 0;
  let featureAnims = [];
  let ground, raycaster, currentDepth = 0;

  // One color palette per dungeon floor
  // One color palette for each set of 5 floors. Floors get a little darker as you go down within a set.
  // floorTex / wallTex pick which painted texture to use (see makeStoneTextures).
  const PALETTES = [
    { name: 'Sapphire Halls', floor: 0x2c3a54, corr: 0x202a40, wall: 0x41557a, fog: 0x0a1222, sky: 0x8fb4ff, ground: 0x5a4030, accent: 0xffc46b, floorTex: 'flag', wallTex: 'brick' },
    { name: 'Amber Mines', floor: 0x8a6a4a, corr: 0x5a4632, wall: 0x7a6450, fog: 0x160d07, sky: 0xffc78a, ground: 0x3a2214, accent: 0xffd27a, floorTex: 'plank', wallTex: 'rock' },
    { name: 'Verdant Grotto', floor: 0x5a7a68, corr: 0x3a5448, wall: 0x4f7a6a, fog: 0x041612, sky: 0x7fffd0, ground: 0x203a30, accent: 0x9fffb0, floorTex: 'cobble', wallTex: 'mossrock' },
    { name: 'Amethyst Depths', floor: 0x5a4a80, corr: 0x3a3058, wall: 0x7a60b0, fog: 0x0e0819, sky: 0xc79bff, ground: 0x301830, accent: 0xff9bf0, floorTex: 'hex', wallTex: 'crystal', glow: 0xb070ff },
    { name: 'Ember Core', floor: 0x4a3434, corr: 0x342424, wall: 0x5a4040, fog: 0x1a0503, sky: 0xff8a6a, ground: 0x401008, accent: 0xff6a2b, floorTex: 'obsidian', wallTex: 'basalt', glow: 0xff5a1a },
  ];
  const pal = () => PALETTES[NH.tierOf(currentDepth || 1)];
  const depthShade = () => 1 - ((currentDepth || 1) - 1) % 5 * 0.05;

  // ---------- Procedural textures ----------
  // We paint our own stone textures with math, so there are no image files to download.
  // Each one has a color map, a bumpy "normal" map (fake 3D detail) and a roughness map (shiny vs dull).
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  function vnoise(x, y, period) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const w = (t) => t * t * (3 - 2 * t), P = (a, b) => hash(((a % period) + period) % period, ((b % period) + period) % period);
    const a = P(xi, yi), b = P(xi + 1, yi), c = P(xi, yi + 1), d = P(xi + 1, yi + 1), u = w(xf), v = w(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y) => { let v = 0, a = 0.5, f = 8; for (let o = 0; o < 5; o++) { v += a * vnoise(x * f, y * f, f); f *= 2; a *= 0.5; } return v; };
  // kind: 'flag' (floor flagstones) or 'brick' (wall blocks)
  // Tileable Voronoi cells (for cobblestones, crystals and lava plates): returns [nearest distance, second nearest, cell id]
  function voronoi(u, v, G) {
    const x = u * G, y = v * G, ix = Math.floor(x), iy = Math.floor(y);
    let d1 = 9, d2 = 9, id = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const cx = ix + ox, cy = iy + oy, wx = ((cx % G) + G) % G, wy = ((cy % G) + G) % G;
      const px = cx + 0.15 + 0.7 * hash(wx, wy), py = cy + 0.15 + 0.7 * hash(wy + 31, wx + 17);
      const d = Math.hypot(px - x, py - y);
      if (d < d1) { d2 = d1; d1 = d; id = hash(wx + 3, wy + 9); } else if (d < d2) d2 = d;
    }
    return [d1, d2, id];
  }
  // Distance to the edge of a hexagon tile, 0 at the edge, ~0.5 in the middle
  function hexEdge(u, v, size) {
    const x = u * size, y = v * size * 1.1547;
    const r = Math.floor(y), off = r % 2 ? 0.5 : 0, c = Math.floor(x + off);
    const fx = x + off - c - 0.5, fy = y - r - 0.5;
    const ax = Math.abs(fx), ay = Math.abs(fy) * 1.1547;
    return [0.5 - Math.max(ax, (ax * 0.5 + ay * 0.75)), hash(c, r)];
  }
  // Paint one texture set. Every kind returns height (bumps), albedo color, roughness and glow for each pixel.
  function makeStoneTextures(kind, N = 512) {
    const H = new Float32Array(N * N), A = new Float32Array(N * N * 3), Rg = new Float32Array(N * N), E = new Float32Array(N * N);
    let anyGlow = false;
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const u = px / N, v = py / N, i = py * N + px;
      const n = fbm(u, v);
      let h = 0.5, a = [0.8, 0.8, 0.8], r = 0.8, e = 0;
      const speck = hash(px * 3 + 1, py * 5 + 2) < 0.04 ? -0.08 : 0;
      if (kind === 'flag' || kind === 'brick') {
        const rows = kind === 'flag' ? 1 : 4, cols = kind === 'flag' ? 1 : 2, mortar = kind === 'flag' ? 0.03 : 0.045;
        const row = Math.floor(v * rows), off = row % 2 ? 0.5 : 0;
        const cu = (u * cols + off) % cols, col = Math.floor(cu), fx = cu - col, fy = v * rows - row;
        const stoneId = hash(col + 7, row + 3), k = kind === 'flag' ? 1 : 2;
        const edge = Math.min(fx, 1 - fx, fy * (cols / rows) * k, (1 - fy) * (cols / rows) * k);
        const t = Math.min(1, Math.max(0, (edge - mortar * (0.8 + n * 0.5)) / 0.05));
        h = t * (0.55 + 0.45 * fbm(u * 2 + 0.3, v * 2 + 0.7));
        const g = t > 0 ? (0.8 + 0.22 * n + speck) * (kind === 'flag' ? 1 : 0.9 + 0.18 * stoneId) : 0.42 + 0.1 * n;
        a = [g * 1.02, g, g * 0.96]; r = t > 0 ? 0.55 + 0.35 * (1 - n) : 0.95;
      } else if (kind === 'plank') {
        const rows = 4, row = Math.floor(v * rows), fy = v * rows - row;
        const joint = (u + hash(row, 5)) % 1;
        const seam = Math.min(fy, 1 - fy) < 0.04 || Math.min(joint, 1 - joint) < 0.008;
        const grain = vnoise(u * 3 + row * 1.7, v * 48, 48) * 0.6 + vnoise(u * 9, v * 96, 96) * 0.4;
        const g = seam ? 0.25 : 0.62 + 0.3 * grain + 0.08 * hash(row, 9);
        a = [g * 1.05, g * 0.86, g * 0.66]; h = seam ? 0 : 0.6 + 0.2 * grain; r = seam ? 1 : 0.62 + 0.2 * grain;
        if (!seam && Math.hypot((joint - 0.03) * 4, fy - 0.5) < 0.05) { a = [0.35, 0.35, 0.4]; r = 0.3; } // nail heads
      } else if (kind === 'rock' || kind === 'mossrock' || kind === 'basalt') {
        const ridge = 1 - Math.abs(2 * fbm(u * 1.3 + 0.2, v * 1.3) - 1);
        h = 0.3 + 0.7 * ridge * (0.6 + 0.4 * n);
        let g = 0.5 + 0.4 * n + speck;
        if (kind === 'basalt') { const [he] = hexEdge(u, v, 3); h = he < 0.05 ? 0.1 : 0.5 + 0.4 * n; g = he < 0.05 ? 0.2 : 0.42 + 0.25 * n; }
        a = [g, g * 0.97, g * 0.93]; r = 0.85;
        if (kind === 'mossrock') { const moss = fbm(u * 0.7 + 3.1, v * 0.7 + 1.3); if (moss > 0.52) { const m = Math.min(1, (moss - 0.52) * 6); a = [a[0] * (1 - m) + 0.32 * m, a[1] * (1 - m) + 0.62 * m, a[2] * (1 - m) + 0.3 * m]; r = 0.95; h += m * 0.15; } }
      } else if (kind === 'cobble') {
        const [d1, d2, id] = voronoi(u, v, 5), edge = d2 - d1;
        const t = Math.min(1, Math.max(0, (edge - 0.06) / 0.12));
        h = t * (0.6 + 0.4 * n) * (1 - d1 * 0.6);
        const g = 0.55 + 0.3 * n + 0.15 * id;
        a = t > 0.05 ? [g, g, g * 0.95] : [0.3, 0.5, 0.25]; r = t > 0 ? 0.7 : 1;
      } else if (kind === 'hex' || kind === 'crystal') {
        let edge, id;
        if (kind === 'hex') [edge, id] = hexEdge(u, v, 2.5);
        else { const [d1, d2, cid] = voronoi(u, v, 4); edge = (d2 - d1) * 0.5; id = cid; }
        const t = Math.min(1, Math.max(0, (edge - 0.025) / 0.04));
        h = kind === 'crystal' ? t * (0.4 + 0.6 * id) : t * (0.7 + 0.3 * n);
        const g = 0.72 + 0.2 * id + 0.1 * n;
        a = t > 0 ? [g, g * 0.95, g * 1.05] : [0.3, 0.25, 0.4]; r = t > 0 ? 0.22 + 0.2 * n : 0.6;
        e = t > 0 ? 0 : 0.7; anyGlow = true;
      } else if (kind === 'obsidian') {
        const [d1, d2] = voronoi(u, v, 4), edge = d2 - d1;
        const crack = edge < 0.05;
        h = crack ? 0 : 0.6 + 0.3 * n;
        const g = 0.22 + 0.12 * n;
        a = crack ? [1, 0.45, 0.15] : [g, g * 0.9, g * 0.9]; r = crack ? 0.9 : 0.25 + 0.15 * n;
        e = crack ? 1 - edge / 0.05 * 0.6 : 0; anyGlow = true;
      }
      H[i] = h; A[i * 3] = a[0]; A[i * 3 + 1] = a[1]; A[i * 3 + 2] = a[2]; Rg[i] = r; E[i] = e;
    }
    const toTex = (fill) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = N;
      const g = cv.getContext('2d'), img = g.createImageData(N, N);
      for (let i = 0; i < N * N; i++) { const [r, gg, b] = fill(i); img.data[i * 4] = r; img.data[i * 4 + 1] = gg; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255; }
      g.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return tex;
    };
    const clamp255 = (x) => Math.max(0, Math.min(255, x * 255));
    const out = {
      map: toTex(i => [clamp255(A[i * 3]), clamp255(A[i * 3 + 1]), clamp255(A[i * 3 + 2])]),
      normalMap: toTex(i => {
        const x = i % N, y = (i / N) | 0, hh = (xx, yy) => H[((yy + N) % N) * N + ((xx + N) % N)];
        const nx = (hh(x - 1, y) - hh(x + 1, y)) * 6, ny = (hh(x, y + 1) - hh(x, y - 1)) * 6, nz = 1;
        const l = Math.hypot(nx, ny, nz); return [(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (nz / l * 0.5 + 0.5) * 255];
      }),
      roughnessMap: toTex(i => { const r = clamp255(Rg[i]); return [r, r, r]; }),
    };
    if (anyGlow) out.emissiveMap = toTex(i => { const e = clamp255(E[i]); return [e, e, e]; });
    return out;
  }
  // textures are painted once per set of floors, then reused
  const texCache = {};
  const getTex = (kind) => texCache[kind] || (texCache[kind] = makeStoneTextures(kind));
  let WALL_TEX;   // the first wall texture, also used to give boulders some bumps
  // a soft round glow, used for the torch flame and the stinking clouds
  function glowTexture(inner, outer) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv);
  }
  let flame, rim, cloudGroup, cloudSig = '', cloudTex;

  R.init = (container) => {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(38, container.clientWidth / container.clientHeight, 0.1, 200);
    clock = new THREE.Clock();

    hemi = new THREE.HemisphereLight(0x8fb4ff, 0x5a4030, 0.36); scene.add(hemi);
    scene.add(new THREE.AmbientLight(0xffffff, 0.05));
    moon = new THREE.DirectionalLight(0xbfd4ff, 0.42);
    moon.position.set(-6, 14, 4); moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 40 });
    moon.shadow.bias = -0.0015;
    scene.add(moon, moon.target);
    // the hero's torch: a warm light that casts real shadows
    torch = new THREE.PointLight(0xffa850, 2.8, 13, 2);
    torch.castShadow = true; torch.shadow.mapSize.set(512, 512); torch.shadow.bias = -0.004; torch.shadow.camera.near = 0.2; torch.shadow.camera.far = 13;
    scene.add(torch);
    flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,236,170,1)', 'rgba(255,120,20,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    flame.scale.set(0.5, 0.7, 1); scene.add(flame);
    // a colored rim light from behind makes characters pop out of the dark
    rim = new THREE.DirectionalLight(0xffc46b, 0.35); scene.add(rim, rim.target);
    WALL_TEX = getTex('brick');
    cloudTex = glowTexture('rgba(150,220,90,0.9)', 'rgba(80,140,40,0)');

    levelGroup = new THREE.Group(); featureGroup = new THREE.Group(); trapGroup = new THREE.Group(); engraveGroup = new THREE.Group();
    itemGroup = new THREE.Group(); monGroup = new THREE.Group(); fxGroup = new THREE.Group();
    cloudGroup = new THREE.Group();
    scene.add(levelGroup, featureGroup, trapGroup, engraveGroup, itemGroup, monGroup, fxGroup, cloudGroup);

    ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ visible: false }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = 0.1; scene.add(ground);
    raycaster = new THREE.Raycaster();

    // floating dust motes for atmosphere
    const n = 260, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 30; pos[i * 3 + 1] = Math.random() * 4; pos[i * 3 + 2] = (Math.random() - 0.5) * 22; }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    motes = new THREE.Points(mg, new THREE.PointsMaterial({ size: 0.06, color: 0xffd9a0, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(motes);

    // post-processing: bloom + cinematic color grade
    composer = new THREE.EffectComposer(renderer);
    composer.addPass(new THREE.RenderPass(scene, camera));
    bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(container.clientWidth, container.clientHeight), 0.65, 0.5, 0.86);
    composer.addPass(bloomPass);
    gradePass = new THREE.ShaderPass({
      uniforms: { tDiffuse: { value: null }, time: { value: 0 }, hallu: { value: 0 }, stone: { value: 0 }, hurt: { value: 0 }, blind: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float time; uniform float hallu; uniform float stone; uniform float hurt; uniform float blind; varying vec2 vUv;
        vec3 hueShift(vec3 c, float a){ const vec3 k = vec3(0.57735); float ca = cos(a); return c*ca + cross(k,c)*sin(a) + k*dot(k,c)*(1.0-ca); }
        void main(){
          // a tiny bit of color fringing toward the screen edges, like a real camera lens
          vec2 off = (vUv - 0.5) * 0.004;
          vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
          // ACES-style filmic curve for rich contrast
          c *= 1.15; c = clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14), 0.0, 1.0);
          // split toning: teal shadows, warm highlights
          float l = dot(c, vec3(0.299,0.587,0.114));
          c += mix(vec3(-0.015,0.02,0.04), vec3(0.05,0.02,-0.03), smoothstep(0.2,0.8,l));
          // saturation boost
          c = mix(vec3(l), c, 1.22 - stone*1.0);
          if (hallu > 0.0) c = hueShift(c, hallu * (time*1.7 + vUv.x*3.0 + vUv.y*2.0));
          // vignette
          vec2 d = vUv - 0.5; c *= 1.0 - dot(d,d)*0.9;
          c = mix(c, vec3(0.8,0.05,0.08), hurt*0.35*(0.4+dot(d,d)*2.0));
          c *= 1.0 - blind * smoothstep(0.05, 0.35, length(d)) * 0.9;
          // fine film grain keeps dark areas from looking flat
          float grain = fract(sin(dot(vUv * (time + 1.0), vec2(12.9898, 78.233))) * 43758.5453);
          c += (grain - 0.5) * 0.022;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    composer.addPass(gradePass);

    window.addEventListener('resize', () => {
      const w = container.clientWidth, h = container.clientHeight;
      renderer.setSize(w, h); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    });
    R.zoom = 0.85;
    container.addEventListener('wheel', (e) => { R.zoom = NH.clamp(R.zoom + Math.sign(e.deltaY) * 0.1, 0.6, 1.6); }, { passive: true });
    requestAnimationFrame(loop);
  };

  // ---------- Building a level ----------
  R.buildLevel = (L) => {
    if (!scene) return;
    currentDepth = L.depth;
    const P = pal();
    scene.background = new THREE.Color(P.fog);
    scene.fog = new THREE.FogExp2(P.fog, 0.045);
    hemi.color.setHex(P.sky); hemi.groundColor.setHex(P.ground);
    for (const g of [levelGroup, featureGroup, itemGroup, monGroup, cloudGroup]) clearGroup(g);
    cloudSig = '';
    rim.color.setHex(P.accent);
    monMeshes.clear(); itemMeshes.clear(); featureAnims = [];
    floorIndex = {}; wallIndex = {};
    const floors = [], walls = [];
    for (let y = 0; y < NH.MAP_H; y++) for (let x = 0; x < NH.MAP_W; x++) {
      const t = L.tiles[NH.idx(x, y)];
      if (t !== NH.T.ROCK) floors.push([x, y, t]); else if (NH.isWallFace(L, x, y)) walls.push([x, y]);
    }
    // floor tiles
    const fg = new THREE.BoxGeometry(0.97, 0.2, 0.97);
    const FT = getTex(P.floorTex), WT = getTex(P.wallTex);
    const glow = (T) => (T.emissiveMap ? { emissive: P.glow, emissiveIntensity: 1.3 } : {});
    floorMesh = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ ...FT, ...glow(FT), roughness: 1, metalness: 0.05, normalScale: new THREE.Vector2(1.2, 1.2) }), floors.length);
    floorMesh.receiveShadow = true;
    const m = new THREE.Matrix4(), c = new THREE.Color();
    floors.forEach(([x, y, t], i) => {
      m.makeTranslation(x, 0, y); floorMesh.setMatrixAt(i, m);
      const inShop = NH.roomAt(L, x, y)?.shop;
      c.setHex(inShop ? 0x7a5634 : t === NH.T.CORRIDOR ? P.corr : P.floor).multiplyScalar((1.0 + Math.random() * 0.22) * depthShade());
      floorMesh.setColorAt(i, c); floorIndex[NH.idx(x, y)] = { i, base: c.clone() };
    });
    // walls get a lighter top using vertex colors
    const wg = new THREE.BoxGeometry(1, 1.25, 1);
    const cols = [], posA = wg.attributes.position;
    for (let i = 0; i < posA.count; i++) { const top = posA.getY(i) > 0; cols.push(top ? 0.95 : 0.42, top ? 0.95 : 0.42, top ? 1.0 : 0.5); }
    wg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    // the top of each wall uses one stretched-out stone, so it reads as a solid cap instead of bricks
    { const uv = wg.attributes.uv; for (let i = 8; i < 12; i++) uv.setXY(i, 0.12 + (uv.getX(i) * 0.25), 0.06 + uv.getY(i) * 0.14); }
    wallMesh = new THREE.InstancedMesh(wg, new THREE.MeshStandardMaterial({ ...WT, ...glow(WT), emissiveIntensity: 0.6, roughness: 1, metalness: 0.06, vertexColors: true, normalScale: new THREE.Vector2(1.5, 1.5) }), Math.max(1, walls.length));
    wallMesh.castShadow = true; wallMesh.receiveShadow = true;
    // walls just south of open floor are drawn short so they never hide the room from the camera
    const wallY = (x, y) => (NH.walkable(L, x, y - 1) ? -0.25 : 0.55);
    walls.forEach(([x, y], i) => {
      m.makeTranslation(x, wallY(x, y), y); wallMesh.setMatrixAt(i, m);
      c.setHex(P.wall).multiplyScalar((1.05 + Math.random() * 0.2) * depthShade());
      wallMesh.setColorAt(i, c); wallIndex[NH.idx(x, y)] = { i, base: c.clone(), y: wallY(x, y) };
    });
    levelGroup.add(floorMesh, wallMesh);
    tileState = new Int8Array(NH.MAP_W * NH.MAP_H).fill(-1);
    for (const f of L.features) featureGroup.add(buildFeature(f));
    R.buildEngravings(L);
    R.buildTraps(L);
    if (!hero) { hero = new THREE.Group(); scene.add(hero); }
    const p = NH.G.player; heroPos.set(p.x, 0.1, p.y); heroTarget.copy(heroPos); hero.position.copy(heroPos);
    camera.position.set(p.x, 13, p.y + 8.5);
  };
  function clearGroup(g) { while (g.children.length) { const o = g.children.pop(); o.traverse(n => { if (n.geometry) n.geometry.dispose(); }); } }

  // Traps you have found: a glowing plate on the floor with a symbol (traps.js)
  R.buildTraps = (L) => {
    if (!scene || !trapGroup) return;
    clearGroup(trapGroup);
    for (const t of L.traps || []) {
      if (!t.seen) continue;
      const T = NH.TRAPS[t.kind], col = '#' + T.color.toString(16).padStart(6, '0');
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = cv.getContext('2d');
      g.fillStyle = 'rgba(20,10,10,0.75)'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
      g.strokeStyle = col; g.lineWidth = 7; g.shadowColor = col; g.shadowBlur = 14; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke();
      g.fillStyle = col; g.font = '700 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(T.glyph, 64, 68);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(t.x, 0.112, t.y); mesh.userData.tile = NH.idx(t.x, t.y);
      trapGroup.add(mesh);
    }
  };

  R.buildEngravings = (L) => {
    if (!scene) return;
    clearGroup(engraveGroup);
    for (const e of L.engravings) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d');
      const ward = e.text.toUpperCase().includes(NH.WARD_WORD);
      g.font = '700 56px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = ward ? '#ffd27a' : '#ffffff'; g.shadowBlur = 18;
      g.fillStyle = e.kind === 'burned' ? '#ffcf6a' : e.kind === 'carved' ? '#d8e6ff' : ward ? 'rgba(255,230,170,0.85)' : 'rgba(255,255,255,0.55)';
      g.fillText(e.text.slice(0, 8), 128, 128);
      if (ward) { g.strokeStyle = g.fillStyle; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); }
      const tex = new THREE.CanvasTexture(cv);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(e.x, 0.115, e.y); mesh.userData.tile = NH.idx(e.x, e.y);
      engraveGroup.add(mesh);
    }
  };

  // ---------- Features: stairs, fountains, altars, sinks ----------
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });
  function buildFeature(f) {
    const g = new THREE.Group(); g.position.set(f.x, 0.1, f.y); g.userData.tile = NH.idx(f.x, f.y);
    if (f.type === 'downstairs' || f.type === 'upstairs') {
      const down = f.type === 'downstairs';
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.22), std(0x9a9ab0));
        s.position.set(0, down ? -0.02 - i * 0.07 : 0.06 + i * 0.1, -0.3 + i * 0.2); s.castShadow = true; g.add(s);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: down ? 0x7fd8ff : 0xc79bff }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
      const light = new THREE.PointLight(down ? 0x7fd8ff : 0xc79bff, 0.8, 4, 2); light.position.y = 0.6; g.add(light);
      featureAnims.push((t) => { ring.scale.setScalar(1 + Math.sin(t * 2) * 0.05); });
    } else if (f.type === 'fountain') {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.28, 24), std(0xc8c0b0, { roughness: 0.5 }));
      basin.position.y = 0.14; basin.castShadow = true; g.add(basin);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 24), new THREE.MeshStandardMaterial({ color: 0x3fd0ff, emissive: 0x1aa8ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 0.1 }));
      water.position.y = 0.27; g.add(water);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.5, 10), std(0xd8d0c0)); spout.position.y = 0.45; g.add(spout);
      const jet = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xbff2ff })); jet.position.y = 0.75; g.add(jet);
      const light = new THREE.PointLight(0x4fd6ff, 1.1, 5, 2); light.position.y = 0.8; g.add(light);
      featureAnims.push((t) => { jet.position.y = 0.72 + Math.sin(t * 5) * 0.05; water.material.emissiveIntensity = 0.7 + Math.sin(t * 3) * 0.25; light.intensity = 1 + Math.sin(t * 4) * 0.15; });
    } else if (f.type === 'altar') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.6), std(0xd8d2c4, { roughness: 0.45 })); base.position.y = 0.22; base.castShadow = true; g.add(base);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.7), std(0xe6c068, { metalness: 0.6, roughness: 0.3, emissive: 0x6a4a10, emissiveIntensity: 0.6 })); top.position.y = 0.47; g.add(top);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 4, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      shaft.position.y = 2.3; g.add(shaft);
      const light = new THREE.PointLight(0xffcf6a, 1.2, 5, 2); light.position.y = 1.2; g.add(light);
      g.userData.light = light;
      featureAnims.push((t) => { shaft.material.opacity = 0.1 + Math.sin(t * 1.3) * 0.03; });
    } else if (f.type === 'sink') {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.55), std(0xe8eef2, { roughness: 0.35 })); cab.position.y = 0.22; cab.castShadow = true; g.add(cab);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.12, 20), std(0xb8c4cc, { metalness: 0.9, roughness: 0.2 })); bowl.position.y = 0.48; g.add(bowl);
      const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), std(0xd0d8e0, { metalness: 1, roughness: 0.15 })); tap.position.set(0, 0.6, -0.2); g.add(tap);
    }
    return g;
  }

  // ---------- Creatures ----------
  const glowEye = () => new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  function buildCreature(key, isPet, disguised) {
    const def = NH.MONSTERS[key], col = def.color;
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const mat = std(col, { roughness: 0.55 });
    const add = (geo, m, x, y, z, s) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; body.add(o); return o; };
    const eyes = (y, z, spread = 0.09, r = 0.035) => { add(new THREE.SphereGeometry(r, 8, 6), glowEye(), -spread, y, z); add(new THREE.SphereGeometry(r, 8, 6), glowEye(), spread, y, z); };
    switch (def.shape) {
      case 'quad': case 'cat':
        add(new THREE.SphereGeometry(0.22, 14, 10), mat, 0, 0.26, 0, [1, 0.8, 1.5]);
        add(new THREE.SphereGeometry(0.15, 14, 10), mat, 0, 0.36, 0.3);
        add(new THREE.ConeGeometry(0.05, 0.12, 6), mat, -0.08, 0.5, 0.3); add(new THREE.ConeGeometry(0.05, 0.12, 6), mat, 0.08, 0.5, 0.3);
        add(new THREE.CylinderGeometry(0.03, 0.015, 0.35, 6), mat, 0, 0.32, -0.36).rotation.x = -0.9;
        eyes(0.39, 0.43, 0.06, 0.025); break;
      case 'lizard': case 'snake':
        for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(0.13 - i * 0.02, 12, 8), mat, 0, 0.14, 0.2 - i * 0.18, [1, 0.7, 1.3]);
        eyes(0.2, 0.3, 0.06, 0.025); break;
      case 'insect':
        add(new THREE.SphereGeometry(0.14, 12, 8), mat, 0, 0.2, 0.22); add(new THREE.SphereGeometry(0.12, 12, 8), mat, 0, 0.2, 0); add(new THREE.SphereGeometry(0.17, 12, 8), mat, 0, 0.22, -0.26, [1, 0.9, 1.3]);
        for (let i = -1; i <= 1; i++) for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 4), mat, sx * 0.16, 0.12, i * 0.14).rotation.z = sx * 1.1;
        eyes(0.26, 0.33, 0.06, 0.025); break;
      case 'humanoid':
        add(new THREE.CylinderGeometry(0.15, 0.2, 0.42, 12), mat, 0, 0.32, 0);
        add(new THREE.SphereGeometry(0.15, 14, 10), std(key === 'nymph' ? 0xffe0c8 : col), 0, 0.65, 0);
        if (key === 'shopkeeper') add(new THREE.CylinderGeometry(0.12, 0.16, 0.18, 12), std(0x3a2a1a), 0, 0.86, 0);
        if (key === 'gnome' || key === 'dwarf') add(new THREE.ConeGeometry(0.15, 0.3, 12), std(0xd33b3b), 0, 0.85, 0);
        if (key === 'nymph') add(new THREE.SphereGeometry(0.17, 12, 8), std(0x4fd08a), 0, 0.7, -0.04, [1.1, 0.9, 1]);
        if (key === 'coinsprite') add(new THREE.CylinderGeometry(0.13, 0.17, 0.12, 12), std(0x2f8a3a), 0, 0.82, 0);
        if (key === 'quickling') body.scale.setScalar(0.8);
        eyes(0.68, 0.13, 0.06, 0.025);
        add(new THREE.BoxGeometry(0.04, 0.04, 0.4), std(0xb0b8c8, { metalness: 0.8 }), 0.2, 0.35, 0.15); break;
      case 'eye': {
        const ball = add(new THREE.SphereGeometry(0.26, 20, 14), std(0xf2f6ff, { roughness: 0.25 }), 0, 0.55, 0);
        add(new THREE.SphereGeometry(0.12, 14, 10), new THREE.MeshBasicMaterial({ color: 0x3f8cff }), 0, 0.55, 0.19);
        add(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0x050510 }), 0, 0.55, 0.29);
        ball.userData.float = true; break;
      }
      case 'bird':
        add(new THREE.SphereGeometry(0.22, 14, 10), mat, 0, 0.3, 0, [1, 0.9, 1.2]);
        add(new THREE.SphereGeometry(0.12, 12, 8), mat, 0, 0.52, 0.18);
        add(new THREE.ConeGeometry(0.05, 0.12, 6), std(0xffb020), 0, 0.5, 0.32).rotation.x = Math.PI / 2;
        add(new THREE.BoxGeometry(0.03, 0.1, 0.12), std(0xff3030), 0, 0.66, 0.16);
        add(new THREE.ConeGeometry(0.12, 0.4, 8), std(0x6a8a40), 0, 0.4, -0.3).rotation.x = -1.1;
        eyes(0.56, 0.27, 0.05, 0.02); break;
      case 'blob':
        add(new THREE.SphereGeometry(0.36, 18, 12), std(col, { roughness: 0.15, metalness: 0.4 }), 0, 0.22, 0, [1.2, 0.6, 1.2]);
        eyes(0.32, 0.3, 0.1, 0.03); break;
      case 'spirit':
        add(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, transparent: true, opacity: 0.7 }), 0, 0.6, 0, [1, 1.4, 1]);
        eyes(0.72, 0.22, 0.08, 0.03); break;
      case 'dragon':
        add(new THREE.SphereGeometry(0.42, 16, 12), mat, 0, 0.45, 0, [1, 0.85, 1.4]);
        add(new THREE.SphereGeometry(0.24, 14, 10), mat, 0, 0.8, 0.5, [1, 0.85, 1.3]);
        for (const sx of [-1, 1]) { const w = add(new THREE.ConeGeometry(0.4, 0.9, 3), std(0xff9a4a, { emissive: 0x802000, emissiveIntensity: 0.5 }), sx * 0.5, 0.75, -0.1); w.rotation.z = sx * 1.2; }
        add(new THREE.ConeGeometry(0.15, 0.7, 8), mat, 0, 0.45, -0.7).rotation.x = -1.4;
        eyes(0.88, 0.75, 0.1, 0.04);
        { const l = new THREE.PointLight(0xff6a2b, 1.2, 4, 2); l.position.y = 1; g.add(l); } break;
      case 'bat': {
        add(new THREE.SphereGeometry(0.14, 12, 10), mat, 0, 0.55, 0, [1, 0.9, 1.1]);
        add(new THREE.ConeGeometry(0.04, 0.1, 5), mat, -0.06, 0.68, 0.04); add(new THREE.ConeGeometry(0.04, 0.1, 5), mat, 0.06, 0.68, 0.04);
        const wingMat = std(col, { side: THREE.DoubleSide, roughness: 0.7 });
        const wings = [-1, 1].map(sx => { const w = new THREE.Mesh(new THREE.CircleGeometry(0.3, 3), wingMat); w.position.set(sx * 0.12, 0.56, 0); w.rotation.x = -Math.PI / 2; w.scale.set(sx, 0.6, 1); body.add(w); return w; });
        body.userData.wings = wings; eyes(0.58, 0.12, 0.05, 0.022); break;
      }
      case 'fungus': {
        const lichen = key === 'lichen';
        add(new THREE.CylinderGeometry(0.07, 0.1, lichen ? 0.1 : 0.3, 10), std(0xe8e0c8), 0, lichen ? 0.05 : 0.15, 0);
        const cap = add(new THREE.SphereGeometry(lichen ? 0.3 : 0.24, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(col, { emissive: key === 'glowcap' ? col : 0x000000, emissiveIntensity: 0.5, roughness: 0.6 }), 0, lichen ? 0.08 : 0.28, 0, lichen ? [1, 0.4, 1] : null);
        for (let i = 0; i < 6; i++) { const a = i * 1.05; add(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: 0xfff0ff }), Math.cos(a) * 0.15, lichen ? 0.18 : 0.42, Math.sin(a) * 0.15); }
        if (key === 'glowcap') { const l = new THREE.PointLight(col, 0.6, 3, 2); l.position.y = 0.5; g.add(l); }
        cap.castShadow = true; break;
      }
      case 'toad':
        add(new THREE.SphereGeometry(0.25, 16, 12), std(col, { roughness: 0.3, metalness: 0.2 }), 0, 0.2, 0, [1.2, 0.75, 1.1]);
        add(new THREE.SphereGeometry(0.07, 10, 8), std(col), -0.12, 0.38, 0.12); add(new THREE.SphereGeometry(0.07, 10, 8), std(col), 0.12, 0.38, 0.12);
        eyes(0.4, 0.17, 0.12, 0.035);
        for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.08, 8, 6), mat, sx * 0.22, 0.07, 0.15, [1, 0.5, 1.4]); break;
      case 'ghost': {
        const gm = new THREE.MeshStandardMaterial({ color: col, emissive: key === 'wraith' ? 0x101020 : col, emissiveIntensity: 0.35, transparent: true, opacity: key === 'wraith' ? 0.85 : 0.55, side: THREE.DoubleSide });
        add(new THREE.ConeGeometry(0.3, 0.7, 16, 1, true), gm, 0, 0.45, 0);
        add(new THREE.SphereGeometry(0.2, 14, 10), gm, 0, 0.85, 0);
        const em = new THREE.MeshBasicMaterial({ color: key === 'wraith' ? 0x7fd8ff : 0x203040 });
        add(new THREE.SphereGeometry(0.035, 8, 6), em, -0.07, 0.88, 0.17); add(new THREE.SphereGeometry(0.035, 8, 6), em, 0.07, 0.88, 0.17);
        body.userData.float = true; break;
      }
      case 'chest': {
        const wood = std(0x8a5a30, { roughness: 0.7 }), gold = std(0xe6c068, { metalness: 0.9, roughness: 0.3 });
        add(new THREE.BoxGeometry(0.6, 0.35, 0.42), wood, 0, 0.18, 0);
        add(new THREE.CylinderGeometry(0.21, 0.21, 0.6, 14, 1, false, 0, Math.PI), wood, 0, 0.35, 0).rotation.z = Math.PI / 2;
        add(new THREE.BoxGeometry(0.62, 0.05, 0.44), gold, 0, 0.35, 0);
        add(new THREE.BoxGeometry(0.08, 0.1, 0.03), gold, 0, 0.3, 0.22);
        if (!disguised) {
          for (let i = -2; i <= 2; i++) add(new THREE.ConeGeometry(0.03, 0.08, 4), std(0xfff8e8), i * 0.1, 0.32, 0.22).rotation.x = Math.PI;
          eyes(0.48, 0.2, 0.12, 0.035);
        }
        break;
      }
      case 'ogre':
        add(new THREE.CylinderGeometry(0.22, 0.28, 0.55, 12), mat, 0, 0.4, 0);
        add(new THREE.SphereGeometry(0.17, 14, 10), mat, 0, 0.82, 0);
        eyes(0.86, 0.15, 0.06, 0.025);
        add(new THREE.CylinderGeometry(0.04, 0.08, 0.6, 8), std(0x6a4a2a), 0.32, 0.45, 0.12).rotation.x = 0.5; break;
      case 'spider': {
        add(new THREE.SphereGeometry(0.2, 14, 10), mat, 0, 0.28, -0.12, [1, 0.8, 1.2]);
        add(new THREE.SphereGeometry(0.12, 12, 8), mat, 0, 0.26, 0.14);
        for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) { const l = add(new THREE.CylinderGeometry(0.015, 0.01, 0.45, 5), mat, sx * 0.2, 0.22, 0.12 - i * 0.1); l.rotation.z = sx * 1.0; l.rotation.x = (i - 1.5) * 0.25; }
        for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff4040 }), (i - 1.5) * 0.035, 0.3, 0.25);
        break;
      }
      case 'worm':
        for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(0.16 - i * 0.012, 12, 8), mat, Math.sin(i * 0.9) * 0.08, 0.16, 0.3 - i * 0.14);
        add(new THREE.TorusGeometry(0.08, 0.025, 6, 16), std(0x200010), 0, 0.17, 0.42);
        break;
      case 'jelly': {
        const jm = new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.6, roughness: 0.1, emissive: col, emissiveIntensity: 0.2 });
        add(new THREE.BoxGeometry(0.6, 0.55, 0.6), jm, 0, 0.3, 0);
        add(new THREE.SphereGeometry(0.06, 8, 6), std(0xf0e0c0), 0.1, 0.25, 0.05); add(new THREE.SphereGeometry(0.04, 8, 6), std(0xc0c0c0), -0.12, 0.38, -0.08);
        break;
      }
      case 'vortex': {
        const vm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry(0.35 - i * 0.08, 0.9, 16, 1, true), vm, 0, 0.5 + i * 0.05, 0).rotation.x = Math.PI;
        body.userData.spin = true; break;
      }
      case 'centaur':
        add(new THREE.SphereGeometry(0.22, 14, 10), mat, 0, 0.32, -0.05, [1, 0.8, 1.6]);
        for (const [lx, lz] of [[-0.1, 0.2], [0.1, 0.2], [-0.1, -0.3], [0.1, -0.3]]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), mat, lx, 0.15, lz);
        add(new THREE.CylinderGeometry(0.1, 0.13, 0.32, 10), std(0xe0b090), 0, 0.6, 0.22);
        add(new THREE.SphereGeometry(0.1, 12, 8), std(0xe0b090), 0, 0.84, 0.22);
        eyes(0.86, 0.31, 0.04, 0.018);
        add(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 4), std(0x8a5a30), 0.16, 0.65, 0.3).rotation.z = 0.2; break;
      case 'golem': {
        const gm = def.glassy ? new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.3 }) : std(col, { roughness: 0.9, metalness: key === 'irongolem' ? 0.8 : 0.05 });
        add(new THREE.BoxGeometry(0.36, 0.42, 0.24), gm, 0, 0.42, 0);
        add(new THREE.BoxGeometry(0.22, 0.2, 0.2), gm, 0, 0.75, 0);
        for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(0.1, 0.38, 0.1), gm, sx * 0.25, 0.4, 0); add(new THREE.BoxGeometry(0.12, 0.22, 0.12), gm, sx * 0.1, 0.11, 0); }
        eyes(0.77, 0.11, 0.05, 0.025); break;
      }
      default:
        add(new THREE.SphereGeometry(0.25, 14, 10), mat, 0, 0.3, 0);
    }
    // little details that many monsters share
    const top = def.shape === 'ogre' ? 0.98 : def.shape === 'humanoid' ? 0.8 : 0.5;
    if (def.crown) { const cr = add(new THREE.CylinderGeometry(0.11, 0.12, 0.08, 8, 1, true), std(0xffd24a, { metalness: 1, roughness: 0.2, emissive: 0x6a4a00, emissiveIntensity: 0.6, side: THREE.DoubleSide }), 0, top + 0.06, 0); cr.castShadow = false; }
    if (def.horn) add(new THREE.ConeGeometry(0.03, 0.22, 8), std(0xfff0c0, { metalness: 0.4, emissive: 0x6a5a20, emissiveIntensity: 0.5 }), 0, 0.55, 0.38).rotation.x = 1.0;
    if (def.horns) for (const sx of [-1, 1]) add(new THREE.ConeGeometry(0.035, 0.2, 8), std(0xe8e0c8), sx * 0.12, top + 0.05, 0).rotation.z = -sx * 0.9;
    if (def.tusks) for (const sx of [-1, 1]) add(new THREE.TorusGeometry(0.12, 0.02, 6, 12, Math.PI), std(0xfff8e8), sx * 0.08, 0.3, 0.42).rotation.y = Math.PI / 2;
    if (def.tentacles) for (let i = -1; i <= 1; i++) add(new THREE.CylinderGeometry(0.02, 0.008, 0.18, 5), std(col), i * 0.05, 0.56, 0.12);
    if (def.bandages) for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.17, 0.012, 4, 18), std(0xf0e8d0), 0, 0.2 + i * 0.12, 0).rotation.x = Math.PI / 2 + (i % 2 ? 0.2 : -0.2);
    if (def.bony) for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.26, 0.02, 0.04), std(0xf8f4e8), 0, 0.3 + i * 0.07, 0.12);
    if (def.cape) add(new THREE.ConeGeometry(0.28, 0.6, 16, 1, true, Math.PI * 0.6, Math.PI * 0.8), std(0x2a0008, { side: THREE.DoubleSide }), 0, 0.38, 0);
    if (def.snakeHair) for (let i = 0; i < 7; i++) { const a = i * 0.9; add(new THREE.CylinderGeometry(0.015, 0.008, 0.2, 5), std(0x3a8a3a), Math.cos(a) * 0.12, 0.8, Math.sin(a) * 0.12).rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8); }
    if (def.twoHeads) add(new THREE.SphereGeometry(0.15, 12, 8), mat, 0.2, 0.9, 0);
    if (def.heads) for (const sx of [-1, 1]) { add(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 8), mat, sx * 0.28, 0.6, 0.35).rotation.z = -sx * 0.5; add(new THREE.SphereGeometry(0.15, 12, 8), mat, sx * 0.42, 0.85, 0.42); }
    if (def.boss) {
      // bosses glow and stand on a ring of light
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 48), new THREE.MeshBasicMaterial({ color: def.color })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
      const l = new THREE.PointLight(def.color, 1.4, 5, 2); l.position.y = 1.4; g.add(l);
    }
    if (isPet) { const heart = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.015, 6, 30), new THREE.MeshBasicMaterial({ color: 0xff8fc0 })); heart.rotation.x = -Math.PI / 2; heart.position.y = 0.03; g.add(heart); }
    g.add(blobShadow((def.shape === 'dragon' ? 0.6 : 0.32) * Math.sqrt(def.scale || 1)));
    body.scale.setScalar((def.shape === 'dragon' ? 1.35 : def.shape === 'ogre' ? 1.45 : key === 'quickling' ? 1.0 : 1.25) * (def.scale || 1));
    return g;
  }
  // ---------- For the Fun File Editor ----------
  // Build a monster model straight from a fun file entry (no game running),
  // and a plain hero to stand next to it so you can compare sizes.
  R.previewCreature = (def) => {
    NH.MONSTERS = NH.MONSTERS || {};
    NH.MONSTERS.__preview = { ...def, color: typeof def.color === 'string' ? parseInt(def.color.replace('#', ''), 16) : (def.color || 0xffffff) };
    return buildCreature('__preview');
  };
  R.previewHero = () => buildHumanHero({ cls: 'warrior', worn: {} }, true);

  function blobShadow(r) {
    const s = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    s.rotation.x = -Math.PI / 2; s.position.y = 0.012; return s;
  }

  function buildHero() {
    const p = NH.G.player;
    let g;
    if (p.form) { g = buildCreature(p.form); g.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.02, 6, 32), new THREE.MeshBasicMaterial({ color: 0x9fe8ff }))).rotation.x = -Math.PI / 2; }
    else g = buildHumanHero();
    if (p.punished) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), std(0x3a3a44, { metalness: 0.8, roughness: 0.4 })); ball.position.set(-0.32, 0.13, -0.3); ball.castShadow = true; g.add(ball);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), std(0x8a8a96, { metalness: 0.9 })); chain.position.set(-0.18, 0.12, -0.16); chain.rotation.set(0.9, 0, 0.8); g.add(chain);
    }
    if (NH.has('invis')) {
      const op = NH.has('seeInvis') ? 0.35 : 0.14;   // you can always make out a faint shimmer of yourself
      g.traverse(n => { if (n.material) { n.material = n.material.clone(); n.material.transparent = true; n.material.opacity *= op; n.castShadow = false; } });
    }
    return g;
  }
  function buildHumanHero(p = NH.G.player, preview = false) {
    const g = new THREE.Group();
    const robe = p.cls === 'wizard' ? 0x5a3aa8 : 0x2f5a9a, trim = 0xe6c068;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.55, 16), std(robe, { roughness: 0.5 })); body.position.y = 0.34; body.castShadow = true; g.add(body);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 6, 20), std(trim, { metalness: 0.7, roughness: 0.3 })); belt.rotation.x = Math.PI / 2; belt.position.y = 0.38; g.add(belt);
    const cape = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 16, 1, true, Math.PI * 0.6, Math.PI * 0.8), std(p.cls === 'wizard' ? 0x2a1a5a : 0xa8323a, { side: THREE.DoubleSide })); cape.position.y = 0.38; cape.castShadow = true; g.add(cape);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), std(0xf1c9a5, { roughness: 0.6 })); head.position.y = 0.76; head.castShadow = true; g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), std(p.cls === 'wizard' ? 0xdcdce8 : 0xe0a040)); hair.position.y = 0.79; hair.rotation.x = -0.25; g.add(hair);
    if (p.cls === 'wizard') { const hat = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 16), std(0x5a3aa8)); hat.position.y = 1.02; hat.rotation.x = -0.15; g.add(hat); }
    if (p.worn.head) { const helm = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), std(0xb8c0d0, { metalness: 0.8, roughness: 0.3 })); helm.position.y = 0.8; g.add(helm); }
    const w = preview ? null : NH.wielded();
    if (w) {
      let wm;
      if (w.key === 'corpse') { wm = buildCreature(w.corpseOf); wm.scale.setScalar(0.55); wm.rotation.z = -1.2; wm.position.set(0.42, 0.5, 0.05); }
      else {
        const fam = NH.weaponFamily(w);
        const glow = w.artifact ? { emissive: 0xffd27a, emissiveIntensity: 1.2 } : {};
        if (fam === 'swords') { wm = new THREE.Mesh(new THREE.BoxGeometry(0.04, w.key === 'dagger' ? 0.3 : 0.6, 0.1), std(0xe0e8ff, { metalness: 0.9, roughness: 0.15, ...glow })); wm.position.set(0.3, 0.6, 0.12); wm.rotation.x = 0.4; }
        else if (fam === 'polearms') { wm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), std(0x9a6a3a)); wm.position.set(0.3, 0.55, 0.1); wm.rotation.x = 0.3; }
        else { wm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, w.key === 'staff' ? 1.0 : 0.5, 6), std(0x8a5a30)); wm.position.set(0.3, 0.5, 0.1); wm.rotation.x = 0.3; if (w.key !== 'staff') { const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), std(0xc0c8d8, { metalness: 0.8 })); head.position.y = 0.25; wm.add(head); } }
        wm.castShadow = true;
        if (w.artifact) { const l = new THREE.PointLight(0xffe0a0, 0.9, 3, 2); wm.add(l); }
      }
      g.add(wm);
    }
    if (p.worn.shield) { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20), std(0x9a6a3a, { metalness: 0.4 })); sh.rotation.z = Math.PI / 2; sh.position.set(-0.27, 0.42, 0.05); sh.castShadow = true; g.add(sh); }
    g.add(blobShadow(0.32));
    g.scale.setScalar(1.3);
    return g;
  }


  // ---------- Items ----------
  function buildItem(it) {
    const def = NH.ITEMS[it.key], g = new THREE.Group();
    let mesh;
    const appear = NH.G.appear[it.key];
    switch (def.cls) {
      case 'potion': { const c = NH.APPEARANCE_COLORS[appear] || 0x88ccff; mesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, transparent: true, opacity: 0.9, roughness: 0.1 })); const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.08, 8), std(0xeeeeee)); neck.position.y = 0.12; mesh.add(neck); break; }
      case 'scroll': mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 10), std(0xf3e6c4)); mesh.rotation.z = Math.PI / 2; break;
      case 'ring': { const c = NH.APPEARANCE_COLORS[appear] || 0xffd27a; mesh = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 20), std(0xe6c068, { metalness: 1, roughness: 0.2, emissive: c, emissiveIntensity: 0.4 })); break; }
      case 'wand': mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.4, 8), std(0xa0805a, { emissive: 0x6040ff, emissiveIntensity: 0.3 })); mesh.rotation.z = 1.2; break;
      case 'weapon': mesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.45), std(0xd0d8e8, { metalness: 0.9, roughness: 0.2, ...(it.artifact ? { emissive: 0xffd27a, emissiveIntensity: 1 } : {}) })); break;
      case 'armor': mesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.25), std(def.slot === 'hands' ? 0x8a5a30 : 0x9aa4b8, { metalness: 0.5 })); break;
      case 'food': if (it.key === 'creampie') { mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.08, 16), std(0xfff4dc)); } else if (it.key === 'corpse') { mesh = buildCreature(it.corpseOf); mesh.scale.set(0.7, 0.35, 0.7); mesh.rotation.z = Math.PI / 2.2; mesh.position.y = -0.05; } else if (it.key === 'egg') { mesh = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), std(it.eggOf && NH.MONSTERS[it.eggOf] && NH.MONSTERS[it.eggOf].shape === 'dragon' ? NH.MONSTERS[it.eggOf].color : 0xf4ecd8, { roughness: 0.4 })); mesh.scale.set(1, 1.3, 1); mesh.position.y = 0.04; }
        else if (it.key === 'tin') mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16), std(0xc8d0d8, { metalness: 0.9, roughness: 0.3 }));
        else mesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), std(it.key === 'apple' ? 0xe03030 : 0xc89a5a)); break;
      case 'container': { mesh = buildCreature('mimic', false, true); mesh.scale.multiplyScalar(it.key === 'chest' ? 0.8 : 0.7); if (it.key === 'largebox') mesh.traverse(n => { if (n.material && n.material.color) { n.material = n.material.clone(); n.material.color.multiplyScalar(0.8); } }); break; }
      case 'book': mesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.2), std(0x5a2a8a, { emissive: 0x3a1a8a, emissiveIntensity: 0.5 })); break;
      case 'gold': mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16), std(0xffd24a, { metalness: 1, roughness: 0.25, emissive: 0x6a4a00, emissiveIntensity: 0.5 })); break;
      case 'amulet': { mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), new THREE.MeshStandardMaterial({ color: 0x9ff0ff, emissive: 0x6fe0ff, emissiveIntensity: 1.5, metalness: 0.5, roughness: 0.1 })); const l = new THREE.PointLight(0x9ff0ff, 1.5, 5, 2); mesh.add(l); break; }
      case 'tool': mesh = it.key === 'bag' ? new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), std(0x7a4aa8, { emissive: 0x3a1a6a, emissiveIntensity: 0.6 })) : new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 16, Math.PI * 1.5), std(0xc0c8d8, { metalness: 0.9 })); if (it.key === 'bag') mesh.scale.set(1, 0.8, 1); break;
      case 'boulder': {
        const geo = new THREE.IcosahedronGeometry(0.42, 1), pa = geo.attributes.position;
        for (let i = 0; i < pa.count; i++) { const k = 0.85 + hash(Math.round(pa.getX(i) * 50), Math.round(pa.getY(i) * 50 + pa.getZ(i) * 31)) * 0.3; pa.setXYZ(i, pa.getX(i) * k, pa.getY(i) * k * 0.9, pa.getZ(i) * k); }
        geo.computeVertexNormals();
        mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.95, flatShading: true, ...{ normalMap: WALL_TEX.normalMap } }));
        mesh.position.y = 0.32; mesh.receiveShadow = true; break;
      }
      case 'statue': { mesh = buildCreature(it.corpseOf); mesh.traverse(n => { if (n.material && n.material.color) { n.material = std(0x9a9a9a, { roughness: 0.9 }); } }); break; }
      default: mesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), std(0xffffff));
    }
    if (def.cls !== 'statue' && def.cls !== 'food' && def.cls !== 'boulder') g.userData.bob = true;
    mesh.castShadow = true;
    g.add(mesh);
    if (def.cls !== 'statue') g.add(blobShadow(def.cls === 'boulder' ? 0.45 : 0.14));
    return g;
  }

  // ---------- Syncing the picture with the game ----------
  R.sync = (G) => {
    if (!scene || !floorMesh) return;
    const L = NH.lvl(), p = G.player;
    // tiles: hidden, remembered (dim), or visible
    const c = new THREE.Color(), m = new THREE.Matrix4();
    let fChanged = false, wChanged = false;
    for (let i = 0; i < NH.MAP_W * NH.MAP_H; i++) {
      const s = NH.vis[i] ? 2 : L.seen[i] ? 1 : 0;
      if (s === tileState[i]) continue;
      tileState[i] = s;
      const x = i % NH.MAP_W, y = (i / NH.MAP_W) | 0;
      for (const [rec, mesh] of [[floorIndex[i], floorMesh], [wallIndex[i], wallMesh]]) {
        if (!rec) continue;
        if (s === 0) m.makeScale(0.0001, 0.0001, 0.0001); else m.makeTranslation(x, rec.y || 0, y);
        mesh.setMatrixAt(rec.i, m);
        c.copy(rec.base); if (s === 1) c.multiplyScalar(0.32).lerp(new THREE.Color(0x1a2a50), 0.25);
        mesh.setColorAt(rec.i, c);
        if (mesh === floorMesh) fChanged = true; else wChanged = true;
      }
    }
    if (fChanged) { floorMesh.instanceMatrix.needsUpdate = true; floorMesh.instanceColor.needsUpdate = true; }
    if (wChanged) { wallMesh.instanceMatrix.needsUpdate = true; if (wallMesh.instanceColor) wallMesh.instanceColor.needsUpdate = true; }
    for (const f of featureGroup.children) f.visible = !!L.seen[f.userData.tile];
    for (const e of engraveGroup.children) e.visible = !!L.seen[e.userData.tile];
    for (const e of trapGroup.children) e.visible = !!L.seen[e.userData.tile];
    // hero
    const sig = [p.cls, p.wield, NH.wielded()?.artifact, p.worn.head, p.worn.shield, p.form, p.punished, NH.has('invis'), NH.has('seeInvis')].join('|');
    if (sig !== heroSig) { heroSig = sig; scene.remove(hero); hero = buildHero(); scene.add(hero); hero.position.copy(heroPos); }
    const nt = new THREE.Vector3(p.x, 0.1, p.y);
    if (nt.distanceTo(heroTarget) > 0.01) { const dx = nt.x - heroTarget.x, dz = nt.z - heroTarget.z; if (Math.abs(dx) + Math.abs(dz) < 3) heroFacing = Math.atan2(dx, dz); else heroPos.copy(nt); heroTarget.copy(nt); }
    // monsters
    const alive = new Set();
    for (const mon of L.monsters) {
      if (mon.hp <= 0) continue;
      alive.add(mon.id);
      let rec = monMeshes.get(mon.id);
      const msig = [mon.key, mon.pet, !!mon.disguised, NH.MONSTERS[mon.key].invisible, mon.disguised && mon.disguiseAs ? mon.disguiseAs.key : ''].join('|');
      if (rec && rec.sig !== msig) { monGroup.remove(rec.g); rec = null; }
      if (!rec) {
        const g = mon.disguised && mon.disguiseAs ? buildItem(mon.disguiseAs) : buildCreature(mon.key, mon.pet, mon.disguised);   // mimics can look like items
        // invisible monsters you can see (thanks to see invisible) look like ghostly glass
        if (NH.MONSTERS[mon.key].invisible) g.traverse(n => { if (n.material) { n.material = n.material.clone(); n.material.transparent = true; n.material.opacity *= 0.35; } });
        g.position.set(mon.x, 0.1, mon.y); monGroup.add(g); rec = { g, facing: 0, sig: msig }; monMeshes.set(mon.id, rec);
      }
      const tgt = new THREE.Vector3(mon.x, 0.1, mon.y);
      if (!rec.target || rec.target.distanceTo(tgt) > 0.01) { if (rec.target) rec.facing = Math.atan2(tgt.x - rec.target.x, tgt.z - rec.target.z); rec.target = tgt; }
      rec.g.visible = NH.monVisible(mon);
      rec.sleeping = mon.sleep > 0;
    }
    for (const [id, rec] of monMeshes) if (!alive.has(id)) { monGroup.remove(rec.g); monMeshes.delete(id); }
    // items (shown where you have seen them)
    const present = new Set();
    for (const it of L.items) {
      present.add(it.id);
      let g = itemMeshes.get(it.id);
      if (!g) { g = buildItem(it); itemGroup.add(g); itemMeshes.set(it.id, g); }
      const stackOffset = L.items.filter(o => o.x === it.x && o.y === it.y).indexOf(it);
      g.position.set(it.x + (stackOffset % 2 ? 0.2 : -0.1) * Math.min(stackOffset, 1), 0.22, it.y + (stackOffset > 1 ? 0.2 : 0));
      g.visible = (!!L.seen[NH.idx(it.x, it.y)] || (L.detected || []).includes(it.id)) && stackOffset < 3;
      if (it.key === 'boulder') g.position.set(it.x, 0.1, it.y);
    }
    for (const [id, g] of itemMeshes) if (!present.has(id)) { itemGroup.remove(g); itemMeshes.delete(id); }
    // stinking clouds
    const cs = JSON.stringify((L.clouds || []).map(c => [c.x, c.y, c.r]));
    if (cs !== cloudSig) {
      cloudSig = cs; clearGroup(cloudGroup);
      for (const c of L.clouds || []) for (let y = c.y - c.r; y <= c.y + c.r; y++) for (let x = c.x - c.r; x <= c.x + c.r; x++) {
        if (!NH.walkable(L, x, y)) continue;
        for (let k = 0; k < 2; k++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.55 }));
          sp.position.set(x + (Math.random() - 0.5) * 0.4, 0.4 + k * 0.35, y + (Math.random() - 0.5) * 0.4); sp.scale.setScalar(1.3 + Math.random() * 0.5);
          sp.userData.seed = Math.random() * 10; cloudGroup.add(sp);
        }
      }
    }
    gradePass.uniforms.hallu.value = p.status.hallu > 0 ? 1 : 0;
    gradePass.uniforms.stone.value = p.status.stoning ? (6 - p.status.stoning) / 6 : 0;
    gradePass.uniforms.blind.value = p.status.blind > 0 ? 1 : 0;
  };

  // ---------- Effects ----------
  function burst(pos, color, n = 18, speed = 2.2, life = 0.7, size = 0.08) {
    const geo = new THREE.BufferGeometry(), arr = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z; vel.push(new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed)); }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    fxGroup.add(pts); particles.push({ pts, vel, life, max: life });
  }
  function floatText(pos, text, color = '#ffffff', big = false) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
    g.font = `800 ${big ? 76 : 60}px "Marcellus", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.strokeText(text, 128, 64); g.fillStyle = color; g.fillText(text, 128, 64);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false }));
    sp.scale.set(big ? 1.5 : 1.1, big ? 0.75 : 0.55, 1); sp.position.copy(pos); sp.renderOrder = 10;
    fxGroup.add(sp); floaters.push({ sp, life: 1.0 });
  }
  function column(pos, color, life = 1.6) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 8, 24, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(pos.x, 4, pos.z); fxGroup.add(m);
    const l = new THREE.PointLight(color, 3, 8, 2); l.position.set(pos.x, 1.5, pos.z); fxGroup.add(l);
    tweens.push({ t: 0, d: life, step: (k) => { m.material.opacity = 0.45 * (1 - k); l.intensity = 3 * (1 - k); m.scale.x = m.scale.z = 1 + k * 0.4; }, end: () => { fxGroup.remove(m, l); } });
  }
  R.fx = (name, d = {}) => {
    if (!scene) return;
    const p = NH.G.player, heroP = new THREE.Vector3(p.x, 0.6, p.y);
    switch (name) {
      case 'swing': {
        const at = new THREE.Vector3(d.x, 0.5, d.y);
        if (!d.noLunge) { const dir = at.clone().sub(heroP).setY(0).normalize().multiplyScalar(0.35); tweens.push({ t: 0, d: 0.22, hero: true, step: (k) => { hero.position.copy(heroPos).addScaledVector(dir, Math.sin(k * Math.PI)); } }); }
        if (!d.miss) { burst(at, d.perfect ? 0xffe27a : 0xffffff, d.perfect ? 34 : 16, d.perfect ? 3.2 : 2); if (d.dmg) floatText(at.clone().setY(1.2), String(d.dmg), d.perfect ? '#ffe27a' : '#ffffff', d.perfect); if (d.perfect) shake = 0.25; }
        else floatText(at.clone().setY(1.1), 'miss', '#b8c4ff');
        break;
      }
      case 'playerHurt': floatText(heroP.clone().setY(1.3), '-' + d.dmg, '#ff6a7a'); shake = 0.2; gradePass.uniforms.hurt.value = 1; burst(heroP, 0xff4060, 12, 1.6); break;
      case 'death': burst(new THREE.Vector3(d.x, 0.4, d.y), d.stone ? 0xcfcfcf : d.color, 26, 2.6, 0.9, 0.1); break;
      case 'levelup': column(heroP, 0xffd27a); burst(heroP, 0xffe27a, 40, 3); floatText(heroP.clone().setY(1.6), 'LEVEL UP', '#ffe27a', true); break;
      case 'heal': burst(heroP, 0x7fffb0, 26, 1.4, 1.1); break;
      case 'teleport': burst(heroP, 0xc79bff, 40, 3); break;
      case 'altarFlash': { const f = NH.featureAt(NH.lvl(), p.x, p.y, 'altar'); if (f) burst(new THREE.Vector3(f.x, 0.7, f.y), d.buc > 0 ? 0xffc040 : d.buc < 0 ? 0x6a20a0 : 0xffffff, 30, 2.2); break; }
      case 'bolt': {
        const from = new THREE.Vector3(d.from.x, 0.6, d.from.y), to = new THREE.Vector3(d.to.x, 0.6, d.to.y);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), new THREE.MeshBasicMaterial({ color: d.color })); const l = new THREE.PointLight(d.color, 2.5, 5, 2); ball.add(l); fxGroup.add(ball);
        tweens.push({ t: 0, d: 0.25, step: (k) => ball.position.lerpVectors(from, to, k), end: () => { fxGroup.remove(ball); burst(to, d.color, 24, 2.5); } });
        break;
      }
      case 'bossIntro': {
        shake = 0.6; column(new THREE.Vector3(d.x, 0, d.y), d.color || 0xffd27a, 2); break;
      }
      case 'fire': column(heroP, 0xff7a2a, 1.2); burst(heroP, 0xffa040, 60, 3.5, 1.0, 0.12); shake = 0.3; break;
      case 'lightning': { column(heroP, 0xe0f0ff, 0.6); shake = 0.5; gradePass.uniforms.hurt.value = 1; break; }
      case 'excalibur': case 'wish': case 'pray': column(heroP, name === 'pray' ? 0x9fe8ff : 0xffe7a0, 2); burst(heroP, 0xffe7a0, 50, 3, 1.4); break;
    }
  };

  // Which tile is under the mouse?
  R.pickTile = (clientX, clientY) => {
    if (!renderer) return null;
    const r = renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(v, camera);
    const hit = raycaster.intersectObject(ground)[0];
    if (!hit) return null;
    return { x: Math.round(hit.point.x), y: Math.round(hit.point.z) };
  };

  // ---------- Animation loop ----------
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
    if (!hero || !floorMesh) { if (composer) composer.render(); return; }
    // move hero smoothly between tiles
    heroPos.lerp(heroTarget, 1 - Math.pow(0.0005, dt));
    const busyTween = tweens.some(tw => tw.hero);
    if (!busyTween) hero.position.lerp(heroPos, 0.5);
    hero.rotation.y += ((heroFacing - hero.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 12);
    hero.children[0] && (hero.children[0].position.y = 0.34 + Math.sin(t * 3) * 0.012);
    // monsters
    for (const [, rec] of monMeshes) {
      if (rec.target) rec.g.position.lerp(rec.target, 1 - Math.pow(0.001, dt));
      rec.g.rotation.y += ((rec.facing - rec.g.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 10);
      const body = rec.g.children[0];
      if (body) body.position.y = rec.sleeping ? -0.05 : Math.sin(t * 4 + rec.g.id) * 0.03;
      if (body && body.userData.spin) body.rotation.y = t * 6;
      if (body && body.userData.wings) body.userData.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * Math.sin(t * 18 + rec.g.id) * 0.6));
    }
    for (const [, g] of itemMeshes) if (g.userData.bob) { g.children[0].position.y = 0.05 + Math.sin(t * 2 + g.id) * 0.04; g.children[0].rotation.y = t * 0.8; }
    featureAnims.forEach(fn => fn(t));
    // torch flicker follows the hero
    torch.position.set(hero.position.x + 0.2, 1.6, hero.position.z + 0.2);
    torch.intensity = 2.7 + Math.sin(t * 13) * 0.14 + Math.sin(t * 7.3) * 0.12 + Math.sin(t * 23) * 0.05;
    flame.position.set(torch.position.x, torch.position.y - 0.15, torch.position.z);
    flame.scale.set(0.45 + Math.sin(t * 17) * 0.04, 0.65 + Math.sin(t * 11) * 0.06, 1);
    rim.position.set(hero.position.x + 3, 6, hero.position.z - 9); rim.target.position.copy(hero.position);
    for (const c of cloudGroup.children) { c.material.rotation = t * 0.3 + c.userData.seed; c.material.opacity = 0.45 + Math.sin(t * 2 + c.userData.seed) * 0.1; }
    moon.position.set(hero.position.x - 6, 14, hero.position.z + 4); moon.target.position.copy(hero.position);
    motes.position.set(hero.position.x, 0, hero.position.z);
    motes.rotation.y = t * 0.02;
    // particles & floating text & tweens
    particles = particles.filter(pt => {
      pt.life -= dt; const a = pt.pts.geometry.attributes.position;
      for (let i = 0; i < pt.vel.length; i++) { pt.vel[i].y -= 3.5 * dt; a.setXYZ(i, a.getX(i) + pt.vel[i].x * dt, Math.max(0.12, a.getY(i) + pt.vel[i].y * dt), a.getZ(i) + pt.vel[i].z * dt); }
      a.needsUpdate = true; pt.pts.material.opacity = Math.max(0, pt.life / pt.max);
      if (pt.life <= 0) { fxGroup.remove(pt.pts); pt.pts.geometry.dispose(); return false; } return true;
    });
    floaters = floaters.filter(f => { f.life -= dt; f.sp.position.y += dt * 0.9; f.sp.material.opacity = Math.min(1, f.life * 2); if (f.life <= 0) { fxGroup.remove(f.sp); return false; } return true; });
    tweens = tweens.filter(tw => { tw.t += dt; const k = Math.min(1, tw.t / tw.d); tw.step(k); if (k >= 1) { tw.end && tw.end(); return false; } return true; });
    gradePass.uniforms.hurt.value = Math.max(0, gradePass.uniforms.hurt.value - dt * 2.5);
    gradePass.uniforms.time.value = t;
    // camera follows with a little cinematic lag
    const z = R.zoom || 1;
    const camT = new THREE.Vector3(hero.position.x, 13 * z, hero.position.z + 8.2 * z);
    camera.position.lerp(camT, 1 - Math.pow(0.02, dt));
    if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake = Math.max(0, shake - dt * 1.2); }
    camera.lookAt(hero.position.x, 0, hero.position.z + 0.6);
    composer.render();
  }
})();
