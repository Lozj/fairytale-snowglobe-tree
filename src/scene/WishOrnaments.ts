import * as THREE from 'three';
import { ChristmasTreeSystem } from './ChristmasTreeSystem';
import { SNOW_BASE_Y } from './SnowGlobeEnvironment';

export type WishShape = 'orb' | 'star' | 'gift' | 'heart';

export interface WishRecord {
  id: string;
  shape: WishShape;
  color: string;
  message: string;
  author: string;
  createdAt: string;
  treeHeightT: number;
  treeAngle: number;
  isDefault?: boolean;
}

interface WishNode {
  record: WishRecord;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  treePos: THREE.Vector3;
  scatterPos: THREE.Vector3;
  launchProgress: number; // 0 -> 1 flying comet animation
  launchStart: THREE.Vector3;
  launchCtrl: THREE.Vector3;
  bobPhase: number;
}

const STORAGE_KEY = 'fairytale-snowglobe-wishes-v1';

const DEFAULT_WISHES: WishRecord[] = [
  {
    id: 'default-wish-1',
    shape: 'star',
    color: '#ffd873',
    message: '愿新的一年万事胜意，眼里有星辰大海，心里有温暖童话。',
    author: '圣诞星使',
    createdAt: '2026-12-24',
    treeHeightT: 0.68,
    treeAngle: 0.55,
    isDefault: true,
  },
  {
    id: 'default-wish-2',
    shape: 'orb',
    color: '#7dd3fc',
    message: '愿这一冬的雪花替你带走所有疲惫，把好运留给来年。',
    author: '极光旅人',
    createdAt: '2026-12-24',
    treeHeightT: 0.44,
    treeAngle: 2.45,
    isDefault: true,
  },
  {
    id: 'default-wish-3',
    shape: 'gift',
    color: '#ff6b8b',
    message: '所爱之人平安喜乐，每天都能收到小小的生活惊喜！',
    author: '暖冬小屋',
    createdAt: '2026-12-25',
    treeHeightT: 0.28,
    treeAngle: 4.5,
    isDefault: true,
  },
];

export const SHAPE_LABELS: Record<WishShape, string> = {
  orb: '🔮 流金彩球许愿',
  star: '⭐ 水晶星芒许愿',
  gift: '🎁 蝴蝶礼盒许愿',
  heart: '💎 糖果心愿宝石',
};

export class WishOrnaments {
  public readonly root = new THREE.Group();
  private nodes: WishNode[] = [];
  private tempVec = new THREE.Vector3();
  private onTrailEmit?: (pos: THREE.Vector3, color: THREE.Color) => void;
  private onArriveBurst?: (pos: THREE.Vector3, color: THREE.Color) => void;

  constructor(
    onTrailEmit?: (pos: THREE.Vector3, color: THREE.Color) => void,
    onArriveBurst?: (pos: THREE.Vector3, color: THREE.Color) => void,
  ) {
    this.onTrailEmit = onTrailEmit;
    this.onArriveBurst = onArriveBurst;
    this.loadFromStorage();
  }

  public getHitMeshes(): THREE.Object3D[] {
    return this.nodes.map((n) => n.hitMesh);
  }

  public getCount(): number {
    return this.nodes.length;
  }

  public getRecordByMesh(mesh: THREE.Object3D): WishRecord | null {
    const found = this.nodes.find((n) => n.hitMesh === mesh);
    return found ? found.record : null;
  }

  public createWish(
    shape: WishShape,
    color: string,
    message: string,
    author: string,
  ): WishRecord {
    const idx = this.nodes.length;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const treeHeightT = 0.2 + ((idx * 0.27) % 0.64);
    const treeAngle = idx * goldenAngle * 2.4 + Math.random() * 0.4;

    const record: WishRecord = {
      id: `wish-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      shape,
      color,
      message: message.trim(),
      author: author.trim() || '冬日旅人',
      createdAt: new Date().toLocaleDateString('zh-CN'),
      treeHeightT,
      treeAngle,
      isDefault: false,
    };

    this.spawnNode(record, true);
    this.saveToStorage();
    return record;
  }

  public removeWish(id: string): boolean {
    const idx = this.nodes.findIndex((n) => n.record.id === id);
    if (idx === -1) return false;
    this.root.remove(this.nodes[idx].group);
    this.nodes.splice(idx, 1);
    this.saveToStorage();
    return true;
  }

  private loadFromStorage(): void {
    let loaded: WishRecord[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          loaded = parsed;
        }
      }
    } catch {
      // Ignore storage failures
    }

    const records = loaded.length > 0 ? loaded : DEFAULT_WISHES;
    for (const r of records) {
      this.spawnNode(r, false);
    }
  }

  private saveToStorage(): void {
    try {
      const records = this.nodes.map((n) => n.record);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }
  }

  private spawnNode(record: WishRecord, animateLaunch: boolean): void {
    const group = new THREE.Group();
    const baseCol = new THREE.Color(record.color);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: baseCol,
      emissive: baseCol,
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.65,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f8d77f',
      emissive: '#f8d77f',
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.9,
    });

    if (record.shape === 'orb') {
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 22, 20), bodyMat);
      group.add(sphere);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.12, 12), goldMat);
      cap.position.y = 0.34;
      group.add(cap);
    } else if (record.shape === 'star') {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), bodyMat);
      star.scale.set(1, 1.28, 0.62);
      group.add(star);
      const starCross = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldMat);
      starCross.rotation.y = Math.PI / 4;
      starCross.scale.set(1.15, 0.55, 1.15);
      group.add(starCross);
    } else if (record.shape === 'gift') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.46), bodyMat);
      group.add(box);
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.45, 0.1), goldMat);
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.49), goldMat);
      group.add(r1, r2);
    } else {
      // Crystal heart / faceted gem
      const gem = new THREE.Mesh(new THREE.DodecahedronGeometry(0.33, 0), bodyMat);
      gem.scale.set(1, 1.12, 0.8);
      group.add(gem);
    }

    // Glowing halo ring identifying interactive Wish Ornaments
    const haloMat = new THREE.MeshBasicMaterial({
      color: baseCol,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    });
    const haloMesh = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.024, 10, 32), haloMat);
    group.add(haloMesh);

    // Generous click target sphere
    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.name = `wish-${record.id}`;
    group.add(hitMesh);

    const treePos = ChristmasTreeSystem.sampleTreeSurfacePoint(
      record.treeHeightT,
      record.treeAngle,
      1.14,
    );
    const scatterR = 8.4 + record.treeHeightT * 5.2;
    const scatterPos = new THREE.Vector3(
      Math.cos(record.treeAngle) * scatterR,
      treePos.y + 0.6,
      Math.sin(record.treeAngle) * scatterR,
    );

    const launchStart = new THREE.Vector3(
      Math.cos(record.treeAngle - 0.8) * 3.2,
      SNOW_BASE_Y + 0.8,
      Math.sin(record.treeAngle - 0.8) * 3.2,
    );
    const launchCtrl = new THREE.Vector3(
      Math.cos(record.treeAngle - 0.35) * 6.8,
      treePos.y + 3.4,
      Math.sin(record.treeAngle - 0.35) * 6.8,
    );

    group.position.copy(animateLaunch ? launchStart : treePos);
    this.root.add(group);

    this.nodes.push({
      record,
      group,
      hitMesh,
      haloMesh,
      treePos,
      scatterPos,
      launchProgress: animateLaunch ? 0 : 1,
      launchStart,
      launchCtrl,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  public update(elapsed: number, dt: number, morphFactor: number): void {
    const m = morphFactor * morphFactor * (3 - 2 * morphFactor);
    const vortex = Math.sin(m * Math.PI) * 1.65;
    const ca = Math.cos(vortex);
    const sa = Math.sin(vortex);

    for (const node of this.nodes) {
      if (node.launchProgress < 1) {
        node.launchProgress = Math.min(1, node.launchProgress + dt * 0.72);
        const t = 1 - Math.pow(1 - node.launchProgress, 3);
        const inv = 1 - t;

        // Quadratic Bezier curved magic flight onto the tree bough
        const targetPos = this.tempVec.lerpVectors(node.treePos, node.scatterPos, m);
        node.group.position.set(
          inv * inv * node.launchStart.x + 2 * inv * t * node.launchCtrl.x + t * t * targetPos.x,
          inv * inv * node.launchStart.y + 2 * inv * t * node.launchCtrl.y + t * t * targetPos.y,
          inv * inv * node.launchStart.z + 2 * inv * t * node.launchCtrl.z + t * t * targetPos.z,
        );
        node.group.scale.setScalar(0.55 + 0.6 * Math.sin(t * Math.PI * 0.65));

        if (this.onTrailEmit) {
          this.onTrailEmit(node.group.position, new THREE.Color(node.record.color));
        }

        if (node.launchProgress >= 1 && this.onArriveBurst) {
          this.onArriveBurst(node.group.position.clone(), new THREE.Color(node.record.color));
        }
      } else {
        this.tempVec.lerpVectors(node.treePos, node.scatterPos, m);
        const x = this.tempVec.x * ca - this.tempVec.z * sa;
        const z = this.tempVec.x * sa + this.tempVec.z * ca;
        node.group.position.set(
          x,
          this.tempVec.y + Math.sin(elapsed * 2.1 + node.bobPhase) * 0.08,
          z,
        );
        const pulse = 1 + Math.sin(elapsed * 3.0 + node.bobPhase) * 0.07;
        node.group.scale.setScalar(pulse);
      }

      node.group.rotation.y = elapsed * 0.9 + node.bobPhase;
      node.haloMesh.rotation.x = elapsed * 1.4 + node.bobPhase;
      node.haloMesh.rotation.y = -elapsed * 1.1;
    }
  }
}
