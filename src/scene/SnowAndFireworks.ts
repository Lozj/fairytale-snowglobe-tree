import * as THREE from 'three';
import { GLOBE_CENTER_Y, GLOBE_RADIUS, SNOW_BASE_Y } from './SnowGlobeEnvironment';

interface FireworkSpark {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  life: number;
  maxLife: number;
  size: number;
}

export class SnowAndFireworks {
  public readonly interiorGroup = new THREE.Group();
  public readonly exteriorGroup = new THREE.Group();

  // Interior snow globe storm (vortex-reactive on shake!)
  private snowCount = 2400;
  private snowPositions: Float32Array;
  private snowVelocities: Float32Array;
  private snowSeeds: Float32Array;
  private snowGeo: THREE.BufferGeometry;
  private snowMat: THREE.ShaderMaterial;

  // Exterior ambient floating magic dust / bokeh snow
  private dustCount = 520;
  private dustMat: THREE.ShaderMaterial;

  // Starburst fireworks & shooting stars pool
  private maxSparks = 900;
  private sparks: FireworkSpark[] = [];
  private sparkPositions: Float32Array;
  private sparkColors: Float32Array;
  private sparkSizes: Float32Array;
  private sparkGeo: THREE.BufferGeometry;
  private sparkMat: THREE.ShaderMaterial;

  private shakeEnergy = 0;

  constructor() {
    // 1. Interior Swirling Snow Globe Snowflakes & Champagne Glitter
    this.snowPositions = new Float32Array(this.snowCount * 3);
    this.snowVelocities = new Float32Array(this.snowCount * 3);
    this.snowSeeds = new Float32Array(this.snowCount * 2); // x: size, y: isGlitter

    for (let i = 0; i < this.snowCount; i++) {
      this.respawnInteriorFlake(i, true);
    }

    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(this.snowSeeds, 2));

    this.snowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uGlitterColor: { value: new THREE.Color('#ffe49e') },
      },
      vertexShader: /* glsl */ `
        attribute vec2 aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vGlitter;
        varying float vTwinkle;

        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          vGlitter = aSeed.y;
          vTwinkle = 0.6 + 0.4 * sin(uTime * 4.2 + aSeed.x * 40.0);
          float sz = (14.0 + aSeed.x * 20.0) * uPixelRatio;
          gl_PointSize = clamp(sz / max(-mv.z, 2.0), 1.5, 18.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uGlitterColor;
        varying float vGlitter;
        varying float vTwinkle;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float soft = pow(smoothstep(0.5, 0.0, d), 1.8);
          vec3 col = mix(vec3(0.95, 0.98, 1.0), uGlitterColor, vGlitter);
          float alpha = soft * (0.65 + vGlitter * 0.35 * vTwinkle);
          gl_FragColor = vec4(col * (1.0 + vGlitter * 0.5 * vTwinkle), alpha);
        }
      `,
    });

    const interiorPoints = new THREE.Points(this.snowGeo, this.snowMat);
    interiorPoints.frustumCulled = false;
    this.interiorGroup.add(interiorPoints);

    // 2. Exterior Bokeh Snow / Magic Fireflies outside the globe
    const dustPos = new Float32Array(this.dustCount * 3);
    const dustSeed = new Float32Array(this.dustCount * 2);
    for (let i = 0; i < this.dustCount; i++) {
      const r = 13.5 + Math.random() * 26;
      const a = Math.random() * Math.PI * 2;
      dustPos[i * 3] = Math.cos(a) * r;
      dustPos[i * 3 + 1] = -7 + Math.random() * 28;
      dustPos[i * 3 + 2] = Math.sin(a) * r;
      dustSeed[i * 2] = Math.random();
      dustSeed[i * 2 + 1] = Math.random() * 6.28;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 2));

    this.dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uTint: { value: new THREE.Color('#ffdca0') },
      },
      vertexShader: /* glsl */ `
        attribute vec2 aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          p.y = mod(p.y - uTime * (0.45 + aSeed.x * 0.4) + 7.0, 28.0) - 7.0;
          p.x += sin(uTime * 0.55 + aSeed.y) * 0.9;
          p.z += cos(uTime * 0.45 + aSeed.y) * 0.9;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vAlpha = 0.25 + 0.35 * sin(uTime * 1.8 + aSeed.y);
          gl_PointSize = clamp((22.0 + aSeed.x * 26.0) * uPixelRatio / max(-mv.z, 4.0), 1.5, 22.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTint;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = pow(smoothstep(0.5, 0.0, d), 2.1);
          gl_FragColor = vec4(mix(vec3(0.9, 0.95, 1.0), uTint, 0.45), glow * vAlpha);
        }
      `,
    });
    const dustPoints = new THREE.Points(dustGeo, this.dustMat);
    dustPoints.frustumCulled = false;
    this.exteriorGroup.add(dustPoints);

    // 3. Fireworks & Starburst Spark Pool
    this.sparkPositions = new Float32Array(this.maxSparks * 3);
    this.sparkColors = new Float32Array(this.maxSparks * 3);
    this.sparkSizes = new Float32Array(this.maxSparks);

    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(this.sparkColors, 3));
    this.sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(this.sparkSizes, 1));

    this.sparkMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vVis;
        void main() {
          vColor = aColor;
          vVis = step(0.01, aSize);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * 46.0 * uPixelRatio / max(-mv.z, 2.0), 0.0, 34.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vVis;
        void main() {
          if (vVis < 0.5) discard;
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float core = pow(smoothstep(0.5, 0.0, d), 2.0);
          gl_FragColor = vec4(vColor * 1.55, core);
        }
      `,
    });

    const sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    sparkPoints.frustumCulled = false;
    this.exteriorGroup.add(sparkPoints);
  }

  private respawnInteriorFlake(i: number, randomY: boolean): void {
    const maxR = GLOBE_RADIUS - 0.7;
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);
    const r = Math.cbrt(Math.random()) * maxR;

    const x = r * Math.sin(phi) * Math.cos(theta);
    let y = GLOBE_CENTER_Y + r * Math.cos(phi);
    const z = r * Math.sin(phi) * Math.sin(theta);

    if (!randomY) {
      // Spawn near upper crystal crown
      const topR = Math.sqrt(Math.random()) * 6.8;
      const topA = Math.random() * Math.PI * 2;
      this.snowPositions[i * 3] = Math.cos(topA) * topR;
      this.snowPositions[i * 3 + 1] = GLOBE_CENTER_Y + Math.sqrt(Math.max(1, maxR * maxR - topR * topR)) * (0.72 + Math.random() * 0.24);
      this.snowPositions[i * 3 + 2] = Math.sin(topA) * topR;
    } else {
      y = Math.max(SNOW_BASE_Y + 0.5, y);
      this.snowPositions[i * 3] = x;
      this.snowPositions[i * 3 + 1] = y;
      this.snowPositions[i * 3 + 2] = z;
    }

    this.snowVelocities[i * 3] = (Math.random() - 0.5) * 0.35;
    this.snowVelocities[i * 3 + 1] = -(0.55 + Math.random() * 0.75);
    this.snowVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.35;

    this.snowSeeds[i * 2] = Math.random();
    this.snowSeeds[i * 2 + 1] = Math.random() > 0.72 ? 1.0 : 0.0;
  }

  public triggerShake(intensity = 1.0): void {
    this.shakeEnergy = Math.min(1.6, this.shakeEnergy + intensity);
    // Give every snow & glitter particle a sudden upward vortex impulse!
    for (let i = 0; i < this.snowCount; i++) {
      const ix = i * 3;
      const x = this.snowPositions[ix];
      const z = this.snowPositions[ix + 2];
      const len = Math.max(0.4, Math.hypot(x, z));
      const tx = -z / len;
      const tz = x / len;
      const swirl = (3.6 + Math.random() * 4.5) * intensity;
      this.snowVelocities[ix] += tx * swirl + (Math.random() - 0.5) * 2.8;
      this.snowVelocities[ix + 1] += (2.5 + Math.random() * 5.2) * intensity;
      this.snowVelocities[ix + 2] += tz * swirl + (Math.random() - 0.5) * 2.8;
    }
  }

  public triggerStarburst(origin: THREE.Vector3, palette: THREE.Color[], count = 160): void {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= this.maxSparks) this.sparks.shift();
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 2.6 + Math.random() * 6.8;
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 1.8,
        Math.sin(phi) * Math.sin(theta) * speed,
      );
      const col = palette[i % palette.length].clone();
      this.sparks.push({
        pos: origin.clone(),
        vel,
        color: col,
        life: 0,
        maxLife: 1.2 + Math.random() * 1.15,
        size: 0.7 + Math.random() * 1.15,
      });
    }
  }

  public emitSparkTrail(pos: THREE.Vector3, color: THREE.Color, count = 4): void {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= this.maxSparks) this.sparks.shift();
      this.sparks.push({
        pos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25)),
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, Math.random() * 0.8, (Math.random() - 0.5) * 0.9),
        color: color.clone(),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        size: 0.55 + Math.random() * 0.65,
      });
    }
  }

  public setGlitterTint(color: THREE.Color, dt: number): void {
    const k = Math.min(1, dt * 3.5);
    this.snowMat.uniforms.uGlitterColor.value.lerp(color, k);
    this.dustMat.uniforms.uTint.value.lerp(color, k);
  }

  public update(elapsed: number, dt: number, morphFactor: number): void {
    this.snowMat.uniforms.uTime.value = elapsed;
    this.dustMat.uniforms.uTime.value = elapsed;

    this.shakeEnergy = Math.max(0, this.shakeEnergy - dt * 0.52);

    // Update interior swirling snow globe physics
    const boundR = THREE.MathUtils.lerp(GLOBE_RADIUS - 0.42, 19.0, morphFactor);
    const damp = Math.pow(0.28, dt);

    for (let i = 0; i < this.snowCount; i++) {
      const ix = i * 3;
      let x = this.snowPositions[ix];
      let y = this.snowPositions[ix + 1];
      let z = this.snowPositions[ix + 2];

      let vx = this.snowVelocities[ix];
      let vy = this.snowVelocities[ix + 1];
      let vz = this.snowVelocities[ix + 2];

      // Swirling snow-globe vortex wind while shake energy is active
      if (this.shakeEnergy > 0.02) {
        const len = Math.max(0.5, Math.hypot(x, z));
        vx += (-z / len) * this.shakeEnergy * 4.2 * dt;
        vz += (x / len) * this.shakeEnergy * 4.2 * dt;
      }

      // Gentle ambient winter breeze & settling gravity
      const seed = this.snowSeeds[i * 2];
      const targetVx = Math.sin(elapsed * 0.7 + seed * 12.0 + y * 0.3) * 0.36;
      const targetVz = Math.cos(elapsed * 0.6 + seed * 15.0 + y * 0.3) * 0.36;
      const targetVy = -(0.52 + seed * 0.62);

      vx = THREE.MathUtils.lerp(targetVx, vx, damp);
      vy = THREE.MathUtils.lerp(targetVy, vy, damp);
      vz = THREE.MathUtils.lerp(targetVz, vz, damp);

      x += vx * dt;
      y += vy * dt;
      z += vz * dt;

      // Confine smoothly inside crystal sphere dome
      const dy = y - GLOBE_CENTER_Y;
      const dist = Math.hypot(x, dy, z);
      if (dist > boundR) {
        const inv = boundR / dist;
        x *= inv;
        y = GLOBE_CENTER_Y + dy * inv;
        z *= inv;
        // Reflect slightly inward
        vx *= -0.45;
        vz *= -0.45;
      }

      if (y < SNOW_BASE_Y + 0.3 && morphFactor < 0.5) {
        this.respawnInteriorFlake(i, false);
        continue;
      }

      this.snowPositions[ix] = x;
      this.snowPositions[ix + 1] = y;
      this.snowPositions[ix + 2] = z;
      this.snowVelocities[ix] = vx;
      this.snowVelocities[ix + 1] = vy;
      this.snowVelocities[ix + 2] = vz;
    }
    this.snowGeo.attributes.position.needsUpdate = true;

    // Update starburst fireworks & comet trail sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      sp.vel.multiplyScalar(Math.pow(0.32, dt));
      sp.vel.y -= 2.9 * dt; // soft festive gravity
      sp.pos.addScaledVector(sp.vel, dt);
    }

    for (let i = 0; i < this.maxSparks; i++) {
      if (i < this.sparks.length) {
        const sp = this.sparks[i];
        const fade = 1 - sp.life / sp.maxLife;
        this.sparkPositions[i * 3] = sp.pos.x;
        this.sparkPositions[i * 3 + 1] = sp.pos.y;
        this.sparkPositions[i * 3 + 2] = sp.pos.z;
        this.sparkColors[i * 3] = sp.color.r * fade;
        this.sparkColors[i * 3 + 1] = sp.color.g * fade;
        this.sparkColors[i * 3 + 2] = sp.color.b * fade;
        this.sparkSizes[i] = sp.size * Math.pow(fade, 0.7);
      } else {
        this.sparkSizes[i] = 0;
      }
    }
    this.sparkGeo.attributes.position.needsUpdate = true;
    this.sparkGeo.attributes.aColor.needsUpdate = true;
    this.sparkGeo.attributes.aSize.needsUpdate = true;
  }
}
