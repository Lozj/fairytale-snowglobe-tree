import * as THREE from 'three';
import type { ThemePalette } from '../themes';

export const TREE_BOTTOM_Y = -2.45;
export const TREE_TOP_Y = 7.35;
export const TREE_MAX_RADIUS = 4.65;
export const STAR_TOPPER_Y = 7.92;

interface BaubleDatum {
  treePos: THREE.Vector3;
  scatterPos: THREE.Vector3;
  baseScale: number;
  colorIdx: number;
  phase: number;
}

export class ChristmasTreeSystem {
  public readonly root = new THREE.Group();
  public readonly starHitMesh: THREE.Mesh;

  private foliageMaterial: THREE.ShaderMaterial;
  private garlandMaterial: THREE.ShaderMaterial;
  private trunkMesh: THREE.Mesh;
  private innerCoreGroup = new THREE.Group();
  private innerCoreMat: THREE.MeshStandardMaterial;

  private baublesMesh: THREE.InstancedMesh;
  private baubleData: BaubleDatum[] = [];
  private crystalsMesh: THREE.InstancedMesh;
  private crystalData: BaubleDatum[] = [];

  private starGroup = new THREE.Group();
  private starCoreMat: THREE.MeshStandardMaterial;
  private starHaloRingA: THREE.Mesh;
  private starHaloRingB: THREE.Mesh;
  private starHaloMat: THREE.MeshBasicMaterial;

  private dummy = new THREE.Object3D();
  private tempVec = new THREE.Vector3();
  private tempColor = new THREE.Color();
  private currentBaubleColors: THREE.Color[];

  constructor(initialTheme: ThemePalette) {
    this.currentBaubleColors = initialTheme.baubleColors.map((c) => c.clone());

    // 1. Subtle Warm Wooden Trunk inside the lower canopy
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.62, 2.35, 16);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: '#46291a',
      roughness: 0.88,
      metalness: 0.05,
    });
    this.trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
    this.trunkMesh.position.y = -2.35;
    this.root.add(this.trunkMesh);

    // 1B. Sculpted Deep-Evergreen Inner Bough Silhouette (adds rich lush volume behind glowing needles)
    this.innerCoreMat = new THREE.MeshStandardMaterial({
      color: initialTheme.foliageDeep.clone(),
      roughness: 0.88,
      metalness: 0.05,
      envMapIntensity: 0.25,
    });
    const tierCount = 7;
    for (let i = 0; i < tierCount; i++) {
      const t = i / tierCount;
      const y = TREE_BOTTOM_Y + 0.72 + t * (TREE_TOP_Y - TREE_BOTTOM_Y - 1.35);
      const r = Math.pow(1 - t, 0.92) * (TREE_MAX_RADIUS * 0.64);
      const h = 1.9 * (1 - t * 0.32);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 16), this.innerCoreMat);
      cone.position.y = y;
      cone.rotation.y = i * 0.45;
      this.innerCoreGroup.add(cone);
    }
    this.root.add(this.innerCoreGroup);

    // 2. Layer 1: 16,500 Custom GLSL Tiered Fairytale Foliage Particles
    this.foliageMaterial = this.createFoliageParticles(initialTheme);

    // 3. Layer 2: Dual Spiral Fairy Light Garland (460 glowing chasing orbs)
    this.garlandMaterial = this.createSpiralGarland(initialTheme);

    // 4. Layer 2B: InstancedMesh Metallic Glass Baubles & Crystalline Snowflakes
    const { baubles, crystals } = this.createOrnaments();
    this.baublesMesh = baubles;
    this.crystalsMesh = crystals;
    this.applyBaubleColors(this.currentBaubleColors);

    // 5. Layer 3: Hero Bethlehem Crystal Star Topper (clickable for Fireworks!)
    const topper = this.createStarTopper(initialTheme);
    this.starCoreMat = topper.starCoreMat;
    this.starHaloRingA = topper.ringA;
    this.starHaloRingB = topper.ringB;
    this.starHaloMat = topper.haloMat;
    this.starHitMesh = topper.hitMesh;
  }

  /** Helper: compute an outer surface point on the scalloped fairytale evergreen */
  public static sampleTreeSurfacePoint(tHeight: number, angle: number, radialFactor = 1.0): THREE.Vector3 {
    const heightSpan = TREE_TOP_Y - TREE_BOTTOM_Y;
    const y = TREE_BOTTOM_Y + tHeight * heightSpan;
    // 8 lush tiered evergreen bough scallops
    const tierWave = Math.pow(1 - ((tHeight * 8.0) % 1.0), 0.72);
    const coneRadius = Math.pow(1 - tHeight, 0.92) * TREE_MAX_RADIUS;
    const branchScallop = 0.76 + 0.3 * tierWave;
    const petalFlute = 1.0 + 0.09 * Math.sin(angle * 7.0 + tHeight * 12.0);
    const r = Math.max(0.08, coneRadius * branchScallop * petalFlute * radialFactor);
    return new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }

  private createFoliageParticles(theme: ThemePalette): THREE.ShaderMaterial {
    const count = 16500;
    const treePositions = new Float32Array(count * 3);
    const scatterPositions = new Float32Array(count * 3);
    const randoms = new Float32Array(count * 4); // x: size, y: colorMix, z: sparkleSeed, w: isSnowTip

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < count; i++) {
      // Slightly denser near outer boughs & lower tiers for lush volume
      const u = Math.random();
      const tHeight = 1 - Math.pow(1 - u, 0.72);
      const angle = i * goldenAngle + (Math.random() - 0.5) * 0.45;
      const radialShell = 0.35 + 0.65 * Math.pow(Math.random(), 0.42);
      const p = ChristmasTreeSystem.sampleTreeSurfacePoint(tHeight, angle, radialShell);

      // Gentle upward/downward bough droop
      p.y -= radialShell * (1 - tHeight) * 0.38;

      treePositions[i * 3] = p.x;
      treePositions[i * 3 + 1] = p.y;
      treePositions[i * 3 + 2] = p.z;

      // Galaxy / Nebula scatter coordinates (expansive 3D luminous spiral cosmos)
      const arm = i % 3;
      const galaxyR = 4.5 + Math.pow(Math.random(), 0.68) * 14.5;
      const spiralAngle = galaxyR * 0.46 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.85;
      const spreadY = (Math.random() - 0.5) * (9.5 - galaxyR * 0.25);
      scatterPositions[i * 3] = Math.cos(spiralAngle) * galaxyR;
      scatterPositions[i * 3 + 1] = 1.2 + spreadY;
      scatterPositions[i * 3 + 2] = Math.sin(spiralAngle) * galaxyR;

      const isOuterTip = radialShell > 0.86 ? 1.0 : 0.0;
      const size = (isOuterTip ? 1.0 : 0.75) * (0.7 + Math.random() * 1.1);
      randoms[i * 4] = size;
      randoms[i * 4 + 1] = Math.min(1, tHeight * 0.65 + radialShell * 0.4);
      randoms[i * 4 + 2] = Math.random() * 100.0;
      randoms[i * 4 + 3] = isOuterTip * (Math.random() > 0.55 ? 1.0 : 0.0);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(treePositions, 3));
    geo.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPositions, 3));
    geo.setAttribute('aRand', new THREE.BufferAttribute(randoms, 4));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uAudioBass: { value: 0 },
        uAudioEnergy: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uColorDeep: { value: theme.foliageDeep.clone() },
        uColorMid: { value: theme.foliageMid.clone() },
        uColorTip: { value: theme.foliageTip.clone() },
        uColorSparkle: { value: theme.sparkleColor.clone() },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aScatterPos;
        attribute vec4 aRand;

        uniform float uTime;
        uniform float uMorph;
        uniform float uAudioBass;
        uniform float uAudioEnergy;
        uniform float uPixelRatio;

        varying float vColorMix;
        varying float vSparkle;
        varying float vIsTip;
        varying float vMorph;

        void main() {
          // Smooth eased morph with swirling vortex twist mid-flight
          float m = smoothstep(0.0, 1.0, uMorph);
          vec3 pos = mix(position, aScatterPos, m);

          float vortex = sin(m * 3.14159265) * 1.65;
          float ca = cos(vortex);
          float sa = sin(vortex);
          pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;

          // Gentle fairytale breeze sway on tree & slow drift in nebula
          float breeze = sin(uTime * 1.15 + pos.y * 0.55 + aRand.z) * (0.045 + m * 0.16);
          pos.x += breeze;
          pos.y += cos(uTime * 0.9 + aRand.z) * (0.025 + m * 0.12);

          // Subtle audio breathing pulse outward
          pos.xz *= 1.0 + uAudioBass * 0.045;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float twinkle = 0.65 + 0.35 * sin(uTime * (2.4 + fract(aRand.z) * 2.5) + aRand.z);
          float baseSize = (14.5 + aRand.x * 13.0) * (1.0 + uAudioEnergy * 0.28 + m * 0.36);
          gl_PointSize = clamp((baseSize * uPixelRatio * twinkle) / max(-mvPosition.z, 2.0), 1.4, 20.0);

          vColorMix = aRand.y;
          vSparkle = twinkle;
          vIsTip = aRand.w;
          vMorph = m;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorDeep;
        uniform vec3 uColorMid;
        uniform vec3 uColorTip;
        uniform vec3 uColorSparkle;

        varying float vColorMix;
        varying float vSparkle;
        varying float vIsTip;
        varying float vMorph;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          // Soft luminous starlight core + delicate halo
          float core = smoothstep(0.5, 0.05, d);
          float glint = pow(smoothstep(0.32, 0.0, d), 2.2);

          vec3 col = mix(uColorDeep, uColorMid, smoothstep(0.0, 0.72, vColorMix));
          col = mix(col, uColorTip, smoothstep(0.58, 1.0, vColorMix) * 0.58 + vIsTip * 0.42);
          col = mix(col, uColorSparkle, glint * (0.28 + vMorph * 0.48) * vSparkle);

          // Balanced alpha so 16,500 particles build lush emerald-gold luminosity without whiteout
          float alpha = core * (0.42 + vIsTip * 0.34 + vMorph * 0.25) * (0.85 + 0.15 * vSparkle);
          gl_FragColor = vec4(col * (1.05 + glint * 0.95), alpha);
        }
      `,
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.root.add(points);
    return mat;
  }

  private createSpiralGarland(theme: ThemePalette): THREE.ShaderMaterial {
    const count = 460;
    const treePos = new Float32Array(count * 3);
    const scatterPos = new Float32Array(count * 3);
    const phaseArr = new Float32Array(count * 2); // x: normalized progress, y: strand id (0 or 1)

    for (let i = 0; i < count; i++) {
      const strand = i % 2;
      const t = i / count;
      const turns = 6.2;
      const angle = t * turns * Math.PI * 2 + strand * Math.PI;
      const p = ChristmasTreeSystem.sampleTreeSurfacePoint(t * 0.94 + 0.03, angle, 1.06);

      treePos[i * 3] = p.x;
      treePos[i * 3 + 1] = p.y;
      treePos[i * 3 + 2] = p.z;

      const sr = 7.5 + t * 9.5;
      const sa = angle * 1.4;
      scatterPos[i * 3] = Math.cos(sa) * sr;
      scatterPos[i * 3 + 1] = (t - 0.5) * 9.0 + 1.5;
      scatterPos[i * 3 + 2] = Math.sin(sa) * sr;

      phaseArr[i * 2] = t;
      phaseArr[i * 2 + 1] = strand;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(treePos, 3));
    geo.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phaseArr, 2));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uAudioEnergy: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uGarlandA: { value: theme.garlandA.clone() },
        uGarlandB: { value: theme.garlandB.clone() },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aScatterPos;
        attribute vec2 aPhase;

        uniform float uTime;
        uniform float uMorph;
        uniform float uAudioEnergy;
        uniform float uPixelRatio;

        varying float vPulse;
        varying float vStrand;

        void main() {
          float m = smoothstep(0.0, 1.0, uMorph);
          vec3 pos = mix(position, aScatterPos, m);

          // Traveling fairy-light wave ascending the spiral
          float chase = 0.55 + 0.45 * sin(aPhase.x * 26.0 - uTime * 3.8 + aPhase.y * 3.14);
          vPulse = chase + uAudioEnergy * 0.65;
          vStrand = aPhase.y;

          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mv;
          float sz = (28.0 + vPulse * 16.0) * uPixelRatio;
          gl_PointSize = clamp(sz / max(-mv.z, 2.0), 3.0, 28.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uGarlandA;
        uniform vec3 uGarlandB;

        varying float vPulse;
        varying float vStrand;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          float halo = pow(smoothstep(0.5, 0.0, d), 2.2);
          float hotCore = smoothstep(0.18, 0.0, d);
          vec3 col = mix(uGarlandA, uGarlandB, vStrand);
          col = mix(col, vec3(1.0, 0.99, 0.95), hotCore * 0.8);

          // Push fairy light hot cores gently above the bloom threshold so they twinkle like real Christmas lights
          gl_FragColor = vec4(col * (1.45 + vPulse * 0.85), halo * 0.92);
        }
      `,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.root.add(pts);
    return mat;
  }

  private createOrnaments() {
    // 200 Shiny Metallic & Pearl Fairytale Baubles
    const baubleCount = 200;
    const baubleGeo = new THREE.SphereGeometry(0.21, 18, 16);
    const baubleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.82,
    });
    const baubles = new THREE.InstancedMesh(baubleGeo, baubleMat, baubleCount);
    baubles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < baubleCount; i++) {
      const t = 0.06 + (i / baubleCount) * 0.86;
      // True golden-angle phyllotaxis + organic branch jitter prevents artificial vertical color stripes!
      const angle = i * goldenAngle + (Math.random() - 0.5) * 0.38;
      const p = ChristmasTreeSystem.sampleTreeSurfacePoint(t, angle, 0.96 + Math.random() * 0.08);

      const sr = 6.5 + Math.random() * 10.5;
      const sa = angle + (Math.random() - 0.5) * 1.4;
      const sp = new THREE.Vector3(
        Math.cos(sa) * sr,
        (Math.random() - 0.5) * 10.0 + 1.4,
        Math.sin(sa) * sr,
      );

      this.baubleData.push({
        treePos: p,
        scatterPos: sp,
        baseScale: 0.62 + Math.random() * 0.52,
        colorIdx: (i * 3 + Math.floor(i / 7)) % 5,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.root.add(baubles);

    // 85 Crystalline Diamond Snowflake Stars twinkling in the branches
    const crystalCount = 85;
    const crystalGeo = new THREE.OctahedronGeometry(0.18, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe6a6,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.9,
    });
    const crystals = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalCount);
    crystals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < crystalCount; i++) {
      const t = 0.08 + (i / crystalCount) * 0.88;
      const angle = i * goldenAngle * 3.7 + 1.1;
      const p = ChristmasTreeSystem.sampleTreeSurfacePoint(t, angle, 1.07);
      const sr = 7.2 + Math.random() * 11.5;
      const sp = new THREE.Vector3(
        Math.cos(angle) * sr,
        (Math.random() - 0.5) * 11.0 + 1.5,
        Math.sin(angle) * sr,
      );

      this.crystalData.push({
        treePos: p,
        scatterPos: sp,
        baseScale: 0.68 + Math.random() * 0.6,
        colorIdx: i % 5,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.root.add(crystals);

    return { baubles, crystals };
  }

  private createStarTopper(theme: ThemePalette) {
    this.starGroup.position.set(0, STAR_TOPPER_Y, 0);

    // Extruded 5-point classic fairytale Bethlehem star
    const starShape = new THREE.Shape();
    const outerR = 0.78;
    const innerR = 0.31;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();

    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    starGeo.center();

    const starCoreMat = new THREE.MeshStandardMaterial({
      color: theme.starColor.clone(),
      emissive: theme.starColor.clone(),
      emissiveIntensity: 1.85,
      roughness: 0.14,
      metalness: 0.85,
    });

    const starFront = new THREE.Mesh(starGeo, starCoreMat);
    this.starGroup.add(starFront);

    // Crossed second star plane for rich 3D multi-angle silhouette
    const starCross = new THREE.Mesh(starGeo, starCoreMat);
    starCross.rotation.y = Math.PI / 2;
    starCross.scale.setScalar(0.86);
    this.starGroup.add(starCross);

    // Rotating golden filigree halo rings around the topper
    const haloMat = new THREE.MeshBasicMaterial({
      color: theme.starColor.clone(),
      transparent: true,
      opacity: 0.55,
    });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.022, 12, 48), haloMat);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.016, 12, 48), haloMat);
    ringB.rotation.x = Math.PI / 3;
    this.starGroup.add(ringA);
    this.starGroup.add(ringB);

    // Invisible generous click hit sphere for triggering Starburst Fireworks
    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 16, 16),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.name = 'star-topper-hit';
    this.starGroup.add(hitMesh);

    this.root.add(this.starGroup);
    return { starCoreMat, ringA, ringB, haloMat, hitMesh };
  }

  private applyBaubleColors(colors: THREE.Color[]): void {
    for (let i = 0; i < this.baubleData.length; i++) {
      this.baublesMesh.setColorAt(i, colors[this.baubleData[i].colorIdx % colors.length]);
    }
    if (this.baublesMesh.instanceColor) this.baublesMesh.instanceColor.needsUpdate = true;
  }

  public applyThemeSmooth(target: ThemePalette, dt: number): void {
    const k = Math.min(1, dt * 3.5);
    this.foliageMaterial.uniforms.uColorDeep.value.lerp(target.foliageDeep, k);
    this.foliageMaterial.uniforms.uColorMid.value.lerp(target.foliageMid, k);
    this.foliageMaterial.uniforms.uColorTip.value.lerp(target.foliageTip, k);
    this.foliageMaterial.uniforms.uColorSparkle.value.lerp(target.sparkleColor, k);
    this.innerCoreMat.color.lerp(target.foliageDeep, k);

    this.garlandMaterial.uniforms.uGarlandA.value.lerp(target.garlandA, k);
    this.garlandMaterial.uniforms.uGarlandB.value.lerp(target.garlandB, k);

    this.starCoreMat.color.lerp(target.starColor, k);
    this.starCoreMat.emissive.lerp(target.starColor, k);
    this.starHaloMat.color.lerp(target.starColor, k);
    (this.crystalsMesh.material as THREE.MeshStandardMaterial).emissive.lerp(target.sparkleColor, k);

    let changed = false;
    for (let i = 0; i < this.currentBaubleColors.length; i++) {
      const curr = this.currentBaubleColors[i];
      const targetCol = target.baubleColors[i % target.baubleColors.length];
      const dr = curr.r - targetCol.r;
      const dg = curr.g - targetCol.g;
      const db = curr.b - targetCol.b;
      if (dr * dr + dg * dg + db * db > 0.0001) {
        curr.lerp(targetCol, k);
        changed = true;
      }
    }
    if (changed) {
      this.applyBaubleColors(this.currentBaubleColors);
    }
  }

  public update(elapsed: number, morphFactor: number, audioBass: number, audioEnergy: number): void {
    this.foliageMaterial.uniforms.uTime.value = elapsed;
    this.foliageMaterial.uniforms.uMorph.value = morphFactor;
    this.foliageMaterial.uniforms.uAudioBass.value = audioBass;
    this.foliageMaterial.uniforms.uAudioEnergy.value = audioEnergy;

    this.garlandMaterial.uniforms.uTime.value = elapsed;
    this.garlandMaterial.uniforms.uMorph.value = morphFactor;
    this.garlandMaterial.uniforms.uAudioEnergy.value = audioEnergy;

    // Fade/shrink trunk & solid pine core cleanly during Nebula scatter
    const trunkScale = Math.max(0.001, 1 - morphFactor * 1.35);
    this.trunkMesh.scale.setScalar(trunkScale);
    this.trunkMesh.visible = trunkScale > 0.02;
    this.innerCoreGroup.scale.setScalar(trunkScale);
    this.innerCoreGroup.visible = trunkScale > 0.02;

    // Smoothly morph InstancedMesh baubles & crystals with gentle vortex swirl
    const m = morphFactor * morphFactor * (3 - 2 * morphFactor);
    const vortex = Math.sin(m * Math.PI) * 1.65;
    const ca = Math.cos(vortex);
    const sa = Math.sin(vortex);

    for (let i = 0; i < this.baubleData.length; i++) {
      const b = this.baubleData[i];
      this.tempVec.lerpVectors(b.treePos, b.scatterPos, m);
      const x = this.tempVec.x * ca - this.tempVec.z * sa;
      const z = this.tempVec.x * sa + this.tempVec.z * ca;
      this.dummy.position.set(x, this.tempVec.y + Math.sin(elapsed * 1.4 + b.phase) * (0.03 + m * 0.16), z);
      const sc = b.baseScale * (1 + audioBass * 0.16);
      this.dummy.scale.setScalar(sc);
      this.dummy.rotation.set(elapsed * 0.25 + b.phase, elapsed * 0.35 + b.phase, 0);
      this.dummy.updateMatrix();
      this.baublesMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.baublesMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.crystalData.length; i++) {
      const c = this.crystalData[i];
      this.tempVec.lerpVectors(c.treePos, c.scatterPos, m);
      const x = this.tempVec.x * ca - this.tempVec.z * sa;
      const z = this.tempVec.x * sa + this.tempVec.z * ca;
      this.dummy.position.set(x, this.tempVec.y + Math.cos(elapsed * 1.6 + c.phase) * (0.04 + m * 0.2), z);
      const pulse = 0.85 + 0.3 * Math.sin(elapsed * 3.0 + c.phase);
      this.dummy.scale.setScalar(c.baseScale * pulse * (1 + audioEnergy * 0.22));
      this.dummy.rotation.set(elapsed * 0.9 + c.phase, elapsed * 1.1, c.phase);
      this.dummy.updateMatrix();
      this.crystalsMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.crystalsMesh.instanceMatrix.needsUpdate = true;

    // Animate Bethlehem Star Topper (floats majestically at the zenith or heart of nebula)
    this.starGroup.position.y = THREE.MathUtils.lerp(STAR_TOPPER_Y, 4.8, m) + Math.sin(elapsed * 1.8) * 0.1;
    this.starGroup.rotation.y = elapsed * 0.55;
    this.starHaloRingA.rotation.x = elapsed * 0.9;
    this.starHaloRingA.rotation.y = elapsed * 0.6;
    this.starHaloRingB.rotation.z = -elapsed * 0.75;
    this.starCoreMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 3.2) * 0.25 + audioEnergy * 0.95;
  }

  public getStarWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return this.starGroup.getWorldPosition(out);
  }
}
