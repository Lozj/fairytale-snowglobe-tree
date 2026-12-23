import * as THREE from 'three';
import type { ThemePalette } from '../themes';

export const GLOBE_CENTER_Y = 0.8;
export const GLOBE_RADIUS = 10.6;
export const SNOW_BASE_Y = -4.2;

export function getSnowHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const normR = Math.min(r / 9.3, 1);
  // Gentle central hill sloping slightly down toward the glass rim
  const dome = (1 - normR * normR) * 0.88;
  const ripple =
    Math.sin(x * 0.65) * Math.cos(z * 0.55) * 0.14 +
    Math.sin(x * 1.3 + z * 1.1) * 0.05;
  return SNOW_BASE_Y + dome + ripple * (1 - normR * 0.6);
}

interface SmokePuff {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  phase: number;
  speed: number;
}

export class SnowGlobeEnvironment {
  public readonly globeRoot = new THREE.Group();
  public readonly backgroundGroup = new THREE.Group();

  private skyMaterial: THREE.ShaderMaterial;
  private auroraMaterial: THREE.ShaderMaterial;
  private glassOuterMaterial: THREE.ShaderMaterial;
  private glassInnerMaterial: THREE.ShaderMaterial;
  private glassGroup = new THREE.Group();

  private snowMaterial: THREE.MeshStandardMaterial;
  private pondMaterial: THREE.MeshPhysicalMaterial;
  private cottageWindowMats: THREE.MeshStandardMaterial[] = [];
  private lanternGlowMats: THREE.MeshBasicMaterial[] = [];
  private windupKeyGroup = new THREE.Group();
  private smokePuffs: SmokePuff[] = [];

  private domeVisibleTarget = 1;
  private domeVisibleCurrent = 1;
  private baseScale = 1;

  constructor(initialTheme: ThemePalette) {
    // 1. Starry Midnight Sky & Animated Aurora Veil
    this.skyMaterial = this.createSkyDome(initialTheme);
    this.auroraMaterial = this.createAuroraVeil(initialTheme);
    this.createTabletop();

    // 2. Ornate Carved Music-Box Pedestal Base + Spinning Wind-up Key
    this.createPedestalBase();

    // 3. Sculpted Shimmering Snow Hill & Frozen Pond
    this.snowMaterial = this.createSnowTerrain(initialTheme);
    this.pondMaterial = this.createFrozenPond(initialTheme);

    // 4. Fairytale Miniature Village (Cottages, Lanterns, Mini Pines, Candy Canes, Gifts)
    this.createFairytaleVillage(initialTheme);

    // 5. Hand-Blown Crystal Snow Globe Dome (Custom Fresnel + Specular + Frost Rim)
    const { outerMat, innerMat } = this.createCrystalGlassDome(initialTheme);
    this.glassOuterMaterial = outerMat;
    this.glassInnerMaterial = innerMat;
  }

  private createSkyDome(theme: ThemePalette): THREE.ShaderMaterial {
    const geo = new THREE.SphereGeometry(95, 48, 32);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: theme.skyTop.clone() },
        uBottomColor: { value: theme.skyBottom.clone() },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uBottomColor;
        uniform float uTime;
        varying vec3 vWorldPos;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          float h = clamp(vWorldPos.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.18, 0.88, h));

          // Smooth circular distant twinkling stars on upper hemisphere (no square cells!)
          vec3 scaled = vWorldPos * 145.0;
          vec3 starCell = floor(scaled);
          vec3 cellFract = fract(scaled) - 0.5;
          float rnd = hash(starCell);
          if (rnd > 0.984 && vWorldPos.y > -0.15) {
            float d = length(cellFract);
            float dotShape = smoothstep(0.28, 0.04, d);
            float twinkle = 0.5 + 0.5 * sin(uTime * (1.8 + fract(rnd * 91.7) * 3.0) + rnd * 62.0);
            float starStrength = dotShape * smoothstep(0.984, 1.0, rnd) * twinkle * smoothstep(-0.15, 0.18, vWorldPos.y);
            col += vec3(0.92, 0.95, 1.0) * starStrength * 0.9;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    this.backgroundGroup.add(mesh);
    return mat;
  }

  private createAuroraVeil(theme: ThemePalette): THREE.ShaderMaterial {
    const geo = new THREE.CylinderGeometry(58, 66, 38, 72, 1, true);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: theme.auroraA.clone() },
        uColorB: { value: theme.auroraB.clone() },
        uEnergy: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uEnergy;
        varying vec2 vUv;

        void main() {
          float angle = vUv.x * 6.2831853;
          float wave1 = sin(angle * 3.0 + uTime * 0.22) * 0.5 + 0.5;
          float wave2 = sin(angle * 5.0 - uTime * 0.16 + 1.7) * 0.5 + 0.5;
          float curtain = pow(wave1 * 0.65 + wave2 * 0.35, 2.1);

          float ribbon = sin(angle * 7.0 + vUv.y * 5.0 - uTime * 0.38) * 0.5 + 0.5;
          float verticalFade = smoothstep(0.05, 0.42, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
          float alpha = curtain * (0.45 + 0.55 * ribbon) * verticalFade * (0.14 + uEnergy * 0.08);

          vec3 col = mix(uColorA, uColorB, smoothstep(0.2, 0.8, vUv.y + wave2 * 0.25));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 11;
    this.backgroundGroup.add(mesh);
    return mat;
  }

  private createTabletop(): void {
    // Seamless dark velvet tabletop with radial fade into midnight night sky (no harsh horizon line)
    const fadeCanvas = document.createElement('canvas');
    fadeCanvas.width = 512;
    fadeCanvas.height = 512;
    const fctx = fadeCanvas.getContext('2d')!;
    const grad = fctx.createRadialGradient(256, 256, 40, 256, 256, 256);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.25)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 512, 512);
    const alphaTex = new THREE.CanvasTexture(fadeCanvas);

    const tableGeo = new THREE.CircleGeometry(24, 72);
    const tableMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0a0f1f'),
      roughness: 0.48,
      metalness: 0.35,
      envMapIntensity: 0.2,
      transparent: true,
      alphaMap: alphaTex,
      depthWrite: false,
    });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.rotation.x = -Math.PI / 2;
    table.position.y = -7.82;
    table.receiveShadow = true;
    this.backgroundGroup.add(table);

    // Subtle gilded inlay ring on the tabletop directly framing the pedestal
    const ringGeo = new THREE.RingGeometry(11.15, 11.28, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#d8b062'),
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -7.8;
    this.backgroundGroup.add(ring);
  }

  private createPedestalBase(): void {
    const pedestalGroup = new THREE.Group();

    // Lathe profile for classic luxury music-box pedestal
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(9.2, -4.18),
      new THREE.Vector2(9.58, -4.3),
      new THREE.Vector2(9.62, -4.58),
      new THREE.Vector2(9.38, -4.82),
      new THREE.Vector2(9.65, -5.25),
      new THREE.Vector2(9.88, -6.35),
      new THREE.Vector2(10.28, -6.82),
      new THREE.Vector2(10.48, -7.28),
      new THREE.Vector2(10.58, -7.72),
      new THREE.Vector2(10.35, -7.8),
      new THREE.Vector2(0.0, -7.8),
    ];

    const woodGeo = new THREE.LatheGeometry(pts, 96);
    const woodMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2a1510'),
      roughness: 0.32,
      metalness: 0.18,
    });
    const woodBase = new THREE.Mesh(woodGeo, woodMat);
    woodBase.castShadow = true;
    woodBase.receiveShadow = true;
    pedestalGroup.add(woodBase);

    // Antique brushed gold decorative bezel rings
    const goldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e8be66'),
      roughness: 0.24,
      metalness: 0.92,
    });

    const ringSpecs = [
      { r: 9.52, tube: 0.17, y: -4.34 },
      { r: 9.48, tube: 0.08, y: -4.78 },
      { r: 10.16, tube: 0.1, y: -6.78 },
      { r: 10.54, tube: 0.11, y: -7.65 },
    ];
    for (const s of ringSpecs) {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(s.r, s.tube, 18, 96), goldMat);
      torus.rotation.x = Math.PI / 2;
      torus.position.y = s.y;
      pedestalGroup.add(torus);
    }

    // Small decorative golden pearls studded around the collar
    const studGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const studCount = 48;
    const studMesh = new THREE.InstancedMesh(studGeo, goldMat, studCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < studCount; i++) {
      const a = (i / studCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 9.54, -4.56, Math.sin(a) * 9.54);
      dummy.updateMatrix();
      studMesh.setMatrixAt(i, dummy.matrix);
    }
    pedestalGroup.add(studMesh);

    // Front Engraved Brass Plaque (Curved Cylinder Segment)
    const plaqueCanvas = document.createElement('canvas');
    plaqueCanvas.width = 1024;
    plaqueCanvas.height = 256;
    const ctx = plaqueCanvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 1024, 256);
    grad.addColorStop(0, '#c29238');
    grad.addColorStop(0.5, '#f6d885');
    grad.addColorStop(1, '#b6832d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);

    ctx.strokeStyle = '#5a3a0e';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 988, 220);
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, 960, 192);

    ctx.fillStyle = '#3d2405';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 54px "Cinzel", Georgia, serif';
    ctx.fillText('WINTER FAIRYTALE', 512, 108);
    ctx.font = '500 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('✦  SNOW GLOBE MUSIC BOX · 2026  ✦', 512, 174);

    const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    const plaqueGeo = new THREE.CylinderGeometry(9.84, 9.98, 1.38, 36, 1, true, -0.26, 0.52);
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.28,
      metalness: 0.85,
    });
    const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaque.position.y = -5.85;
    pedestalGroup.add(plaque);

    // Vintage Brass Wind-Up Music-Box Key on right side (spins when music plays!)
    this.windupKeyGroup.position.set(9.8, -5.85, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 16), goldMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 0.6;
    this.windupKeyGroup.add(shaft);

    const wingGeo = new THREE.TorusGeometry(0.48, 0.1, 14, 28);
    const wingTop = new THREE.Mesh(wingGeo, goldMat);
    wingTop.position.set(1.25, 0.42, 0);
    wingTop.rotation.y = Math.PI / 2;
    this.windupKeyGroup.add(wingTop);

    const wingBottom = new THREE.Mesh(wingGeo, goldMat);
    wingBottom.position.set(1.25, -0.42, 0);
    wingBottom.rotation.y = Math.PI / 2;
    this.windupKeyGroup.add(wingBottom);

    pedestalGroup.add(this.windupKeyGroup);
    this.globeRoot.add(pedestalGroup);
  }

  private createSnowTerrain(theme: ThemePalette): THREE.MeshStandardMaterial {
    const geo = new THREE.CircleGeometry(9.35, 84, 0, Math.PI * 2);
    // Add concentric subdivisions by using a Plane or custom radial mesh
    // Let's build a smooth radial grid for natural undulating snowdrifts
    const rings = 32;
    const segs = 80;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    // Center vertex
    positions.push(0, getSnowHeight(0, 0), 0);
    uvs.push(0.5, 0.5);

    for (let rIdx = 1; rIdx <= rings; rIdx++) {
      const r = (rIdx / rings) * 9.36;
      for (let sIdx = 0; sIdx < segs; sIdx++) {
        const theta = (sIdx / segs) * Math.PI * 2;
        const x = Math.cos(theta) * r;
        const z = Math.sin(theta) * r;
        const y = getSnowHeight(x, z);
        positions.push(x, y, z);
        uvs.push(0.5 + (x / 18.72), 0.5 + (z / 18.72));
      }
    }

    // Center fan
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      indices.push(0, 1 + next, 1 + s);
    }
    // Outer rings
    for (let r = 1; r < rings; r++) {
      const start = 1 + (r - 1) * segs;
      const nextStart = 1 + r * segs;
      for (let s = 0; s < segs; s++) {
        const next = (s + 1) % segs;
        indices.push(start + s, start + next, nextStart + s);
        indices.push(start + next, nextStart + next, nextStart + s);
      }
    }

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    terrainGeo.setIndex(indices);
    terrainGeo.computeVertexNormals();
    geo.dispose();

    // Micro-glitter snow roughness/bump map
    const sparkleCanvas = document.createElement('canvas');
    sparkleCanvas.width = 512;
    sparkleCanvas.height = 512;
    const sctx = sparkleCanvas.getContext('2d')!;
    sctx.fillStyle = '#d0d8e6';
    sctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const bright = Math.random() > 0.88;
      sctx.fillStyle = bright ? '#ffffff' : `rgba(180,195,220,${0.25 + Math.random() * 0.35})`;
      sctx.fillRect(x, y, bright ? 2 : 1.5, bright ? 2 : 1.5);
    }
    const bumpTex = new THREE.CanvasTexture(sparkleCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(4, 4);

    const mat = new THREE.MeshStandardMaterial({
      color: theme.snowTint.clone(),
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.22,
      bumpMap: bumpTex,
      bumpScale: 0.045,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, mat);
    terrainMesh.receiveShadow = true;
    this.globeRoot.add(terrainMesh);

    return mat;
  }

  private createFrozenPond(theme: ThemePalette): THREE.MeshPhysicalMaterial {
    const pondShape = new THREE.Shape();
    pondShape.moveTo(-1.8, 0);
    pondShape.bezierCurveTo(-1.9, 1.2, -0.4, 1.75, 0.9, 1.35);
    pondShape.bezierCurveTo(2.1, 0.95, 2.2, -0.65, 1.0, -1.25);
    pondShape.bezierCurveTo(-0.3, -1.7, -1.7, -1.0, -1.8, 0);

    const pondGeo = new THREE.ShapeGeometry(pondShape, 36);
    const pondMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#9ad7f5'),
      emissive: theme.auroraA.clone().multiplyScalar(0.14),
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.88,
    });

    const pond = new THREE.Mesh(pondGeo, pondMat);
    pond.rotation.x = -Math.PI / 2;
    const px = 4.55;
    const pz = 4.25;
    pond.position.set(px, getSnowHeight(px, pz) + 0.055, pz);
    pond.rotation.z = -0.5;
    this.globeRoot.add(pond);

    return pondMat;
  }

  private createFairytaleVillage(theme: ThemePalette): void {
    const village = new THREE.Group();

    // 1. Three Cozy Nordic Fairytale Cottages
    const cottageSpecs = [
      { angle: -2.25, radius: 6.65, scale: 1.08, wall: '#e8d5c0', roof: '#8f2934' },
      { angle: -0.62, radius: 6.85, scale: 0.95, wall: '#d8c3ab', roof: '#27594d' },
      { angle: 2.38, radius: 6.7, scale: 1.0, wall: '#efe2d2', roof: '#6b3a5b' },
    ];

    for (const spec of cottageSpecs) {
      const cottage = this.buildCottage(spec.wall, spec.roof, theme.cottageGlow);
      const x = Math.cos(spec.angle) * spec.radius;
      const z = Math.sin(spec.angle) * spec.radius;
      const y = getSnowHeight(x, z);
      cottage.position.set(x, y - 0.04, z);
      cottage.scale.setScalar(spec.scale);
      cottage.lookAt(0, y, 0);
      village.add(cottage);

      // Register rising chimney smoke puffs in world/globe coordinates
      const chimneyWorld = new THREE.Vector3(0.45, 2.02, -0.25)
        .multiplyScalar(spec.scale)
        .applyQuaternion(cottage.quaternion)
        .add(cottage.position);

      for (let i = 0; i < 4; i++) {
        const puffMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        });
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), puffMat);
        puff.position.copy(chimneyWorld);
        village.add(puff);
        this.smokePuffs.push({
          mesh: puff,
          origin: chimneyWorld.clone(),
          phase: i * 0.25 + Math.random() * 0.15,
          speed: 0.22 + Math.random() * 0.06,
        });
      }
    }

    // 2. Vintage Glowing Fairytale Lamp Posts around the snow clearing
    const lampAngles = [0.22, 1.55, 2.95, -1.42];
    const poleMat = new THREE.MeshStandardMaterial({
      color: '#1b202b',
      roughness: 0.35,
      metalness: 0.8,
    });
    for (const a of lampAngles) {
      const r = 5.45;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = getSnowHeight(x, z);
      const lamp = new THREE.Group();
      lamp.position.set(x, y, z);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 1.55, 10), poleMat);
      post.position.y = 0.77;
      lamp.add(post);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.22, 6), poleMat);
      cap.position.y = 1.72;
      lamp.add(cap);

      const glowMat = new THREE.MeshBasicMaterial({ color: theme.cottageGlow.clone() });
      this.lanternGlowMats.push(glowMat);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), glowMat);
      bulb.position.y = 1.54;
      lamp.add(bulb);

      village.add(lamp);
    }

    // 3. Snow-dusted Miniature Pine Saplings framing the village
    const saplingSpecs = [
      { a: -2.75, r: 7.7, s: 1.0 },
      { a: -1.82, r: 7.8, s: 0.85 },
      { a: -1.05, r: 7.9, s: 1.1 },
      { a: -0.18, r: 7.8, s: 0.9 },
      { a: 1.25, r: 7.7, s: 1.05 },
      { a: 1.9, r: 7.85, s: 0.88 },
      { a: 2.85, r: 7.6, s: 0.95 },
    ];
    const saplingTrunkMat = new THREE.MeshStandardMaterial({ color: '#4c3222', roughness: 0.9 });
    const saplingLeafMat = new THREE.MeshStandardMaterial({ color: '#1b5a42', roughness: 0.75 });
    const saplingSnowMat = new THREE.MeshStandardMaterial({ color: '#f3f8ff', roughness: 0.55 });

    for (const sp of saplingSpecs) {
      const g = new THREE.Group();
      const x = Math.cos(sp.a) * sp.r;
      const z = Math.sin(sp.a) * sp.r;
      g.position.set(x, getSnowHeight(x, z) - 0.04, z);
      g.scale.setScalar(sp.s);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.4, 8), saplingTrunkMat);
      trunk.position.y = 0.2;
      g.add(trunk);

      const tiers = [
        { r: 0.58, h: 0.78, y: 0.65 },
        { r: 0.44, h: 0.68, y: 1.12 },
        { r: 0.29, h: 0.55, y: 1.52 },
      ];
      for (const t of tiers) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), saplingLeafMat);
        cone.position.y = t.y;
        g.add(cone);

        const snowCap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.72, t.h * 0.42, 8), saplingSnowMat);
        snowCap.position.y = t.y + t.h * 0.29;
        g.add(snowCap);
      }
      village.add(g);
    }

    // 4. Wrapped Gift Boxes with Satin Ribbons nestled beneath the Christmas Tree
    const giftPalettes = [
      { box: '#c92a3e', ribbon: '#f8d274' },
      { box: '#1e6e50', ribbon: '#ffe29c' },
      { box: '#d99834', ribbon: '#fff5df' },
      { box: '#3c5b9e', ribbon: '#e2ecff' },
      { box: '#9b3d6e', ribbon: '#ffd4e6' },
      { box: '#f2e8d5', ribbon: '#d93848' },
    ];

    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + (i % 2) * 0.18;
      const dist = 1.65 + (i % 3) * 0.85 + Math.random() * 0.35;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const y = getSnowHeight(x, z);

      const pal = giftPalettes[i % giftPalettes.length];
      const w = 0.52 + (i % 3) * 0.16;
      const h = 0.44 + ((i + 1) % 3) * 0.15;
      const d = 0.52 + ((i + 2) % 3) * 0.14;

      const gift = new THREE.Group();
      const boxMat = new THREE.MeshStandardMaterial({
        color: pal.box,
        roughness: 0.42,
        metalness: 0.12,
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: pal.ribbon,
        roughness: 0.25,
        metalness: 0.65,
      });

      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
      box.position.y = h / 2;
      gift.add(box);

      const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.1), ribMat);
      r1.position.y = h / 2;
      gift.add(r1);

      const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, h + 0.03, d + 0.03), ribMat);
      r2.position.y = h / 2;
      gift.add(r2);

      // Cute bow loops on top
      const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 8, 16), ribMat);
      bow1.position.set(-0.08, h + 0.06, 0);
      bow1.rotation.z = 0.45;
      gift.add(bow1);

      const bow2 = bow1.clone();
      bow2.position.x = 0.08;
      bow2.rotation.z = -0.45;
      gift.add(bow2);

      gift.position.set(x, y - 0.02, z);
      gift.rotation.y = angle + i * 0.6;
      village.add(gift);
    }

    // 5. Charming Miniature Candy Canes
    const caneAngles = [-1.05, 0.72, 1.88, -2.55, 0.05];
    for (const a of caneAngles) {
      const r = 4.45 + (Math.abs(Math.sin(a * 3)) * 1.1);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const cane = this.buildCandyCane();
      cane.position.set(x, getSnowHeight(x, z) - 0.04, z);
      cane.rotation.y = -a + 0.4;
      cane.rotation.z = (Math.sin(a * 7) * 0.12);
      village.add(cane);
    }

    this.globeRoot.add(village);
  }

  private buildCottage(wallHex: string, roofHex: string, glowColor: THREE.Color): THREE.Group {
    const g = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.65 });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#f5faff', roughness: 0.5 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#5c3824', roughness: 0.7 });

    // Main cabin body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.02, 1.25), wallMat);
    body.position.y = 0.51;
    g.add(body);

    // Pitched triangular gable roof using 4-sided prism (CylinderGeometry with 3 sides rotated)
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.92, 0);
    roofShape.lineTo(0, 0.82);
    roofShape.lineTo(0.92, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 1.52,
      bevelEnabled: false,
    });
    roofGeo.center();
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 1.38;
    g.add(roof);

    // Thick cozy snow blanket perched atop the pitched roof
    const snowRoofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 1.56,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    snowRoofGeo.center();
    const snowRoof = new THREE.Mesh(snowRoofGeo, snowMat);
    snowRoof.scale.set(1.02, 0.52, 1.0);
    snowRoof.position.y = 1.62;
    g.add(snowRoof);

    // Chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.24), trimMat);
    chimney.position.set(0.45, 1.65, -0.25);
    g.add(chimney);

    // Door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.54, 0.06), trimMat);
    door.position.set(0, 0.27, 0.63);
    g.add(door);

    // Warm Glowing Amber Windows (front & sides)
    const winMat = new THREE.MeshStandardMaterial({
      color: glowColor.clone(),
      emissive: glowColor.clone(),
      emissiveIntensity: 1.85,
      roughness: 0.2,
    });
    this.cottageWindowMats.push(winMat);

    const frontWinL = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), winMat);
    frontWinL.position.set(-0.42, 0.56, 0.635);
    g.add(frontWinL);

    const frontWinR = frontWinL.clone();
    frontWinR.position.x = 0.42;
    g.add(frontWinR);

    const atticWin = new THREE.Mesh(new THREE.CircleGeometry(0.14, 14), winMat);
    atticWin.position.set(0, 1.24, 0.77);
    g.add(atticWin);

    const sideWinL = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.28), winMat);
    sideWinL.rotation.y = Math.PI / 2;
    sideWinL.position.set(0.735, 0.56, 0);
    g.add(sideWinL);

    const sideWinR = sideWinL.clone();
    sideWinR.rotation.y = -Math.PI / 2;
    sideWinR.position.x = -0.735;
    g.add(sideWinR);

    return g;
  }

  private buildCandyCane(): THREE.Group {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.72, 0),
      new THREE.Vector3(0.06, 0.92, 0),
      new THREE.Vector3(0.2, 0.96, 0),
      new THREE.Vector3(0.3, 0.83, 0),
    ]);

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#df293c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(32, 0);
    ctx.lineTo(64, 32);
    ctx.lineTo(64, 64);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.lineTo(32, 64);
    ctx.lineTo(0, 64);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 1);
    tex.colorSpace = THREE.SRGBColorSpace;

    const geo = new THREE.TubeGeometry(curve, 24, 0.055, 10, false);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.08 });
    g.add(new THREE.Mesh(geo, mat));
    return g;
  }

  private createCrystalGlassDome(theme: ThemePalette) {
    // Sphere truncated nicely right where it meets the golden pedestal collar
    const thetaMax = Math.acos((SNOW_BASE_Y - GLOBE_CENTER_Y) / GLOBE_RADIUS);
    const domeGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 72, 54, 0, Math.PI * 2, 0, thetaMax + 0.03);

    const outerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uRimColor: { value: theme.glassRim.clone() },
        uAccentColor: { value: theme.starColor.clone() },
        uOpacity: { value: 1.0 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;

        void main() {
          vLocalPos = position;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uRimColor;
        uniform vec3 uAccentColor;
        uniform float uOpacity;
        uniform float uTime;

        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;

        void main() {
          vec3 N = normalize(vNormalWorld);
          vec3 V = normalize(vViewDir);
          float ndv = clamp(dot(N, V), 0.0, 1.0);

          // Crisp hand-blown crystal Fresnel rim (clear center so interior village & Polaroids stay sharp!)
          float fresnel = pow(1.0 - ndv, 3.8);
          float softRim = pow(1.0 - ndv, 2.2) * 0.07;

          // Subtle iridescent fairytale crystal tint near grazing angles
          float irid = 0.5 + 0.5 * sin((1.0 - ndv) * 10.0 + vLocalPos.y * 0.35 + uTime * 0.5);
          vec3 rimCol = mix(uRimColor, uAccentColor, irid * 0.32);

          // Razor-crisp curved studio specular glints on glass surface (kept below bloom blow-out)
          vec3 L1 = normalize(vec3(0.58, 0.72, 0.45));
          vec3 H1 = normalize(L1 + V);
          float spec1 = pow(max(dot(N, H1), 0.0), 190.0) * 0.72;

          vec3 L2 = normalize(vec3(-0.68, 0.42, 0.55));
          vec3 H2 = normalize(L2 + V);
          float spec2 = pow(max(dot(N, H2), 0.0), 95.0) * 0.24;

          // Delicate frosted ice filigree band near the base bezel
          float baseFrost = smoothstep(-4.0, -5.0, vLocalPos.y) * 0.16;
          float frostPattern = 0.7 + 0.3 * sin(atan(vLocalPos.z, vLocalPos.x) * 18.0 + vLocalPos.y * 5.0);

          vec3 col = rimCol * (fresnel * 0.68 + softRim)
                   + vec3(0.95, 0.97, 1.0) * (spec1 + spec2)
                   + mix(vec3(0.84, 0.92, 1.0), uRimColor, 0.35) * baseFrost * frostPattern;

          float alpha = clamp(
            fresnel * 0.44 + softRim * 0.25 + spec1 * 0.55 + spec2 * 0.22 + baseFrost * 0.48,
            0.0,
            0.66
          ) * uOpacity;

          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const innerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: {
        uRimColor: { value: theme.glassRim.clone() },
        uOpacity: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalWorld = normalize(mat3(modelMatrix) * (-normal));
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uRimColor;
        uniform float uOpacity;
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        void main() {
          float ndv = clamp(dot(normalize(vNormalWorld), normalize(vViewDir)), 0.0, 1.0);
          float rim = pow(1.0 - ndv, 4.2) * 0.26;
          gl_FragColor = vec4(uRimColor, rim * uOpacity);
        }
      `,
    });

    const outerMesh = new THREE.Mesh(domeGeo, outerMat);
    const innerMesh = new THREE.Mesh(domeGeo, innerMat);
    outerMesh.renderOrder = 15;
    innerMesh.renderOrder = 2;

    this.glassGroup.position.y = GLOBE_CENTER_Y;
    this.glassGroup.add(innerMesh);
    this.glassGroup.add(outerMesh);
    this.globeRoot.add(this.glassGroup);

    return { outerMat, innerMat };
  }

  public setDomeEnabled(enabled: boolean): void {
    this.domeVisibleTarget = enabled ? 1 : 0;
  }

  public applyThemeSmooth(target: ThemePalette, dt: number): void {
    const k = Math.min(1, dt * 3.2);
    this.skyMaterial.uniforms.uTopColor.value.lerp(target.skyTop, k);
    this.skyMaterial.uniforms.uBottomColor.value.lerp(target.skyBottom, k);
    this.auroraMaterial.uniforms.uColorA.value.lerp(target.auroraA, k);
    this.auroraMaterial.uniforms.uColorB.value.lerp(target.auroraB, k);
    this.glassOuterMaterial.uniforms.uRimColor.value.lerp(target.glassRim, k);
    this.glassOuterMaterial.uniforms.uAccentColor.value.lerp(target.starColor, k);
    this.glassInnerMaterial.uniforms.uRimColor.value.lerp(target.glassRim, k);
    this.snowMaterial.color.lerp(target.snowTint, k);
    this.pondMaterial.emissive.lerp(target.auroraA.clone().multiplyScalar(0.14), k);

    for (const m of this.cottageWindowMats) {
      m.color.lerp(target.cottageGlow, k);
      m.emissive.lerp(target.cottageGlow, k);
    }
    for (const m of this.lanternGlowMats) {
      m.color.lerp(target.cottageGlow, k);
    }
  }

  public update(elapsed: number, dt: number, morphFactor: number, musicPlaying: boolean, audioEnergy: number): void {
    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.auroraMaterial.uniforms.uTime.value = elapsed;
    this.auroraMaterial.uniforms.uEnergy.value = audioEnergy;
    this.glassOuterMaterial.uniforms.uTime.value = elapsed;

    // When morphing into Starry Nebula, crystal dome completely dissolves away into open space!
    const effectiveDomeTarget = this.domeVisibleTarget * Math.max(0, 1 - morphFactor * 1.45);
    this.domeVisibleCurrent += (effectiveDomeTarget - this.domeVisibleCurrent) * Math.min(1, dt * 6);
    this.glassOuterMaterial.uniforms.uOpacity.value = this.domeVisibleCurrent;
    this.glassInnerMaterial.uniforms.uOpacity.value = this.domeVisibleCurrent;
    this.glassGroup.visible = this.domeVisibleCurrent > 0.01;

    const targetScale = 1 + morphFactor * 0.14;
    this.baseScale += (targetScale - this.baseScale) * Math.min(1, dt * 4);
    this.glassGroup.scale.setScalar(this.baseScale);

    // Wind-up key spins smoothly when music box is playing!
    if (musicPlaying) {
      this.windupKeyGroup.rotation.x += dt * (1.2 + audioEnergy * 1.4);
    }

    // Gentle cozy cottage window flicker
    for (let i = 0; i < this.cottageWindowMats.length; i++) {
      this.cottageWindowMats[i].emissiveIntensity =
        1.7 + Math.sin(elapsed * 3.1 + i * 2.1) * 0.18 + audioEnergy * 0.45;
    }

    // Chimney smoke wisps drifting upward inside the snow globe
    for (const puff of this.smokePuffs) {
      const t = (elapsed * puff.speed + puff.phase) % 1;
      puff.mesh.position.set(
        puff.origin.x + Math.sin(elapsed * 0.9 + puff.phase * 10) * 0.14 * t,
        puff.origin.y + t * 1.35,
        puff.origin.z + Math.cos(elapsed * 0.7 + puff.phase * 8) * 0.1 * t,
      );
      const scale = 0.55 + t * 1.35;
      puff.mesh.scale.setScalar(scale);
      const mat = puff.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(t * Math.PI) * 0.24 * (1 - morphFactor * 0.7);
    }
  }
}
