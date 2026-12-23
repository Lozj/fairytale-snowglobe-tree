import * as THREE from 'three';

export interface PolaroidMeta {
  id: string;
  title: string;
  backMessage: string;
  dateLabel: string;
  isCustom: boolean;
}

interface PolaroidItem {
  meta: PolaroidMeta;
  group: THREE.Group;
  cardPivot: THREE.Group;
  hitMesh: THREE.Mesh;
  orbitAngle: number;
  orbitRadius: number;
  orbitHeight: number;
  scatterPos: THREE.Vector3;
  bobPhase: number;
  frontTex: THREE.Texture;
  backTex: THREE.Texture;
}

interface DefaultPostcardSpec {
  title: string;
  backMessage: string;
  dateLabel: string;
  skyA: string;
  skyB: string;
  accent: string;
  motif: 'aurora' | 'cabin' | 'moon' | 'cocoa' | 'reindeer' | 'snowfall' | 'waltz' | 'wish';
}

const DEFAULT_POSTCARDS: DefaultPostcardSpec[] = [
  {
    title: '极光下的冬夜',
    backMessage: '愿你眼里永远有星星，心里永远有不会融化的冬日童话。',
    dateLabel: 'DEC 24 · NO.01',
    skyA: '#081b36',
    skyB: '#164e63',
    accent: '#5eead4',
    motif: 'aurora',
  },
  {
    title: '暖灯雪屋',
    backMessage: '窗外大雪纷飞，屋里灯火可亲。祝你每个冬夜都温暖从容。',
    dateLabel: 'DEC 24 · NO.02',
    skyA: '#171c3a',
    skyB: '#3a2442',
    accent: '#fbbf24',
    motif: 'cabin',
  },
  {
    title: '银月松林',
    backMessage: '把这一年的奔忙交给雪花，明天会有新的光芒照进来。',
    dateLabel: 'DEC 25 · NO.03',
    skyA: '#0c142c',
    skyB: '#1f365c',
    accent: '#e0f2fe',
    motif: 'moon',
  },
  {
    title: '热可可与肉桂香',
    backMessage: '记得给自己留一杯温热的可可，慢慢品尝生活里的甜。',
    dateLabel: 'DEC 25 · NO.04',
    skyA: '#2b1518',
    skyB: '#5c2824',
    accent: '#fdba74',
    motif: 'cocoa',
  },
  {
    title: '飞越星河的驯鹿',
    backMessage: '铃声响起时，所有偷偷许下的愿望都在赶来的路上。',
    dateLabel: 'DEC 25 · NO.05',
    skyA: '#0d102b',
    skyB: '#312059',
    accent: '#fde68a',
    motif: 'reindeer',
  },
  {
    title: '第一场初雪',
    backMessage: '每一片落下的雪花，都是天空寄给大地的温柔情书。',
    dateLabel: 'WINTER · NO.06',
    skyA: '#132743',
    skyB: '#355c7d',
    accent: '#f8fafc',
    motif: 'snowfall',
  },
  {
    title: '冰面华尔兹',
    backMessage: '在旋转的八音盒旋律里，愿爱与好运永远与你共舞。',
    dateLabel: 'WINTER · NO.07',
    skyA: '#23112d',
    skyB: '#662d57',
    accent: '#f9a8d4',
    motif: 'waltz',
  },
  {
    title: '向水晶球许愿',
    backMessage: 'Merry Christmas! 新岁将至，万事胜意，平安喜乐。',
    dateLabel: '2026 · NO.08',
    skyA: '#0b1829',
    skyB: '#1c4242',
    accent: '#f6c453',
    motif: 'wish',
  },
];

export class PolaroidGallery {
  public readonly root = new THREE.Group();
  private items: PolaroidItem[] = [];
  private focusedIndex: number | null = null;
  private isFlipped = false;
  private flipAngle = 0;

  private tempTargetPos = new THREE.Vector3();
  private tempTargetQuat = new THREE.Quaternion();
  private tempCamDir = new THREE.Vector3();
  private tempUp = new THREE.Vector3(0, 1, 0);
  private tempLookMat = new THREE.Matrix4();

  constructor() {
    this.resetToDefaults();
  }

  public getHitMeshes(): THREE.Object3D[] {
    return this.items.map((item) => item.hitMesh);
  }

  public getCount(): number {
    return this.items.length;
  }

  public getFocusedIndex(): number | null {
    return this.focusedIndex;
  }

  public getFocusedMeta(): PolaroidMeta | null {
    if (this.focusedIndex === null) return null;
    return this.items[this.focusedIndex]?.meta ?? null;
  }

  public resetToDefaults(): void {
    this.clearAll();
    DEFAULT_POSTCARDS.forEach((spec, idx) => {
      const frontTex = this.renderIllustratedFront(spec);
      const backTex = this.renderBackCard(spec.title, spec.backMessage, spec.dateLabel);
      this.addPolaroidMesh(
        {
          id: `default-${idx}`,
          title: spec.title,
          backMessage: spec.backMessage,
          dateLabel: spec.dateLabel,
          isCustom: false,
        },
        frontTex,
        backTex,
      );
    });
    this.recomputeOrbitSlots();
  }

  public async addUserPhotos(files: File[], customTitle?: string, customNote?: string): Promise<number> {
    let added = 0;
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const img = await this.loadImageFromFile(file);
      const title =
        customTitle?.trim() ||
        file.name.replace(/\.[^.]+$/, '').slice(0, 18) ||
        '冬日记忆';
      const note =
        customNote?.trim() ||
        '珍藏在水晶球里的闪亮瞬间 · Merry Christmas!';
      const dateLabel = new Date().toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });

      const frontTex = this.renderPhotoFront(img, title);
      const backTex = this.renderBackCard(title, note, dateLabel);

      // Replace default placeholders smoothly if user uploads photos and still only has defaults
      const onlyDefaults = this.items.every((it) => !it.meta.isCustom);
      if (onlyDefaults && added === 0 && files.length >= 3) {
        this.clearAll();
      }

      this.addPolaroidMesh(
        {
          id: `user-${Date.now()}-${added}`,
          title,
          backMessage: note,
          dateLabel,
          isCustom: true,
        },
        frontTex,
        backTex,
      );
      added++;
    }
    this.recomputeOrbitSlots();
    return added;
  }

  public focusByIndex(index: number | null): PolaroidMeta | null {
    if (index === null || this.items.length === 0) {
      this.focusedIndex = null;
      this.isFlipped = false;
      return null;
    }
    const wrapped = ((index % this.items.length) + this.items.length) % this.items.length;
    this.focusedIndex = wrapped;
    this.isFlipped = false;
    return this.items[wrapped].meta;
  }

  public focusByMesh(mesh: THREE.Object3D): PolaroidMeta | null {
    const idx = this.items.findIndex((it) => it.hitMesh === mesh);
    if (idx === -1) return null;
    if (this.focusedIndex === idx) {
      this.toggleFlip();
      return this.items[idx].meta;
    }
    return this.focusByIndex(idx);
  }

  public focusNearestToCamera(camera: THREE.Camera): PolaroidMeta | null {
    if (this.items.length === 0) return null;
    let bestIdx = 0;
    let bestDist = Infinity;
    const wp = new THREE.Vector3();
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].group.getWorldPosition(wp);
      const d = wp.distanceTo(camera.position);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return this.focusByIndex(bestIdx);
  }

  public stepFocus(delta: number): PolaroidMeta | null {
    if (this.focusedIndex === null) return this.focusByIndex(0);
    return this.focusByIndex(this.focusedIndex + delta);
  }

  public toggleFlip(): boolean {
    if (this.focusedIndex === null) return false;
    this.isFlipped = !this.isFlipped;
    return this.isFlipped;
  }

  private clearAll(): void {
    this.focusedIndex = null;
    this.isFlipped = false;
    for (const item of this.items) {
      item.frontTex.dispose();
      item.backTex.dispose();
      this.root.remove(item.group);
    }
    this.items = [];
  }

  private addPolaroidMesh(
    meta: PolaroidMeta,
    frontTex: THREE.Texture,
    backTex: THREE.Texture,
  ): void {
    const group = new THREE.Group();
    const cardPivot = new THREE.Group();
    group.add(cardPivot);

    const w = 1.48;
    const h = 1.78;
    const thickness = 0.04;

    const sideMat = new THREE.MeshStandardMaterial({
      color: '#dfd0b8',
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.15,
    });
    // MeshBasicMaterial with warm card tint prevents bright scene lighting & bloom from washing out photos or handwritten notes!
    const frontMat = new THREE.MeshBasicMaterial({
      map: frontTex,
      color: new THREE.Color('#e6dfd2'),
    });
    const backMat = new THREE.MeshBasicMaterial({
      map: backTex,
      color: new THREE.Color('#e6dfd2'),
    });

    // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back)
    const cardGeo = new THREE.BoxGeometry(w, h, thickness);
    const cardMesh = new THREE.Mesh(cardGeo, [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      frontMat,
      backMat,
    ]);
    cardMesh.name = `polaroid-${meta.id}`;
    cardPivot.add(cardMesh);

    // Tiny antique gold hanging clasp at top of Polaroid
    const claspMat = new THREE.MeshStandardMaterial({
      color: '#f3cb6c',
      roughness: 0.25,
      metalness: 0.9,
    });
    const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 20), claspMat);
    clasp.position.set(0, h / 2 + 0.08, 0);
    cardPivot.add(clasp);

    this.root.add(group);
    this.items.push({
      meta,
      group,
      cardPivot,
      hitMesh: cardMesh,
      orbitAngle: 0,
      orbitRadius: 5.8,
      orbitHeight: 1.5,
      scatterPos: new THREE.Vector3(),
      bobPhase: Math.random() * Math.PI * 2,
      frontTex,
      backTex,
    });
  }

  private recomputeOrbitSlots(): void {
    const n = this.items.length;
    for (let i = 0; i < n; i++) {
      const t = i / Math.max(1, n);
      const angle = t * Math.PI * 2;
      const tier = i % 3;
      this.items[i].orbitAngle = angle;
      this.items[i].orbitRadius = 5.45 + tier * 0.42;
      this.items[i].orbitHeight = -0.25 + ((i * 1.618) % 1) * 4.9;

      const sr = 10.6 + (i % 3) * 1.6;
      this.items[i].scatterPos.set(
        Math.cos(angle) * sr,
        1.2 + Math.sin(angle * 2) * 3.1,
        Math.sin(angle) * sr,
      );
    }
  }

  private loadImageFromFile(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      img.src = url;
    });
  }

  private renderPhotoFront(img: HTMLImageElement, title: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 616;
    const ctx = canvas.getContext('2d')!;

    this.drawPolaroidPaperBase(ctx, 512, 616);

    // Center-crop image into square photo frame (36, 36, 440, 440)
    const frameX = 36;
    const frameY = 36;
    const frameSize = 440;
    const scale = Math.max(frameSize / img.width, frameSize / img.height);
    const sw = frameSize / scale;
    const sh = frameSize / scale;
    const sx = (img.width - sw) / 2;
    const sy = (img.height - sh) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(frameX, frameY, frameSize, frameSize);
    ctx.clip();
    ctx.drawImage(img, sx, sy, sw, sh, frameX, frameY, frameSize, frameSize);
    ctx.restore();

    ctx.strokeStyle = 'rgba(130, 98, 52, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(frameX, frameY, frameSize, frameSize);

    // Handwritten bottom caption
    ctx.fillStyle = '#3b2c20';
    ctx.font = '600 30px "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 545);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private renderIllustratedFront(spec: DefaultPostcardSpec): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 616;
    const ctx = canvas.getContext('2d')!;

    this.drawPolaroidPaperBase(ctx, 512, 616);

    const fx = 36;
    const fy = 36;
    const fs = 440;

    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, fy, fs, fs);
    ctx.clip();

    // Rich storybook gradient sky
    const sky = ctx.createLinearGradient(fx, fy, fx, fy + fs);
    sky.addColorStop(0, spec.skyA);
    sky.addColorStop(1, spec.skyB);
    ctx.fillStyle = sky;
    ctx.fillRect(fx, fy, fs, fs);

    // Tiny twinkling stars
    for (let i = 0; i < 65; i++) {
      const x = fx + ((i * 97) % fs);
      const y = fy + ((i * 53) % (fs * 0.68));
      const r = i % 5 === 0 ? 2.4 : 1.2;
      ctx.fillStyle = i % 7 === 0 ? spec.accent : 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Motif artwork
    if (spec.motif === 'aurora') {
      const aur = ctx.createLinearGradient(fx, fy + 60, fx + fs, fy + 240);
      aur.addColorStop(0, 'rgba(94,234,212,0)');
      aur.addColorStop(0.35, 'rgba(94,234,212,0.55)');
      aur.addColorStop(0.7, 'rgba(167,139,250,0.48)');
      aur.addColorStop(1, 'rgba(94,234,212,0)');
      ctx.fillStyle = aur;
      ctx.beginPath();
      ctx.moveTo(fx, fy + 160);
      ctx.bezierCurveTo(fx + 140, fy + 40, fx + 300, fy + 240, fx + fs, fy + 110);
      ctx.lineTo(fx + fs, fy + 250);
      ctx.bezierCurveTo(fx + 290, fy + 330, fx + 150, fy + 150, fx, fy + 250);
      ctx.closePath();
      ctx.fill();
    }

    // Moon / Glowing Sun-orb
    if (spec.motif === 'moon' || spec.motif === 'reindeer' || spec.motif === 'wish') {
      const mx = fx + fs * 0.68;
      const my = fy + fs * 0.28;
      const halo = ctx.createRadialGradient(mx, my, 12, mx, my, 92);
      halo.addColorStop(0, 'rgba(255,248,220,0.95)');
      halo.addColorStop(0.35, 'rgba(255,232,165,0.45)');
      halo.addColorStop(1, 'rgba(255,232,165,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath();
      ctx.arc(mx, my, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rolling snow hills
    ctx.fillStyle = '#dce8f5';
    ctx.beginPath();
    ctx.moveTo(fx, fy + fs);
    ctx.lineTo(fx, fy + fs * 0.72);
    ctx.quadraticCurveTo(fx + fs * 0.3, fy + fs * 0.6, fx + fs * 0.58, fy + fs * 0.74);
    ctx.quadraticCurveTo(fx + fs * 0.85, fy + fs * 0.85, fx + fs, fy + fs * 0.7);
    ctx.lineTo(fx + fs, fy + fs);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f3f8ff';
    ctx.beginPath();
    ctx.moveTo(fx, fy + fs);
    ctx.lineTo(fx, fy + fs * 0.82);
    ctx.quadraticCurveTo(fx + fs * 0.42, fy + fs * 0.72, fx + fs, fy + fs * 0.84);
    ctx.lineTo(fx + fs, fy + fs);
    ctx.closePath();
    ctx.fill();

    // Stylized silhouette pine trees
    const drawPine = (px: number, py: number, s: number, col: string) => {
      ctx.fillStyle = col;
      for (let t = 0; t < 3; t++) {
        ctx.beginPath();
        ctx.moveTo(px, py - s * (1.2 - t * 0.28));
        ctx.lineTo(px - s * (0.34 + t * 0.14), py - s * (0.48 - t * 0.24));
        ctx.lineTo(px + s * (0.34 + t * 0.14), py - s * (0.48 - t * 0.24));
        ctx.closePath();
        ctx.fill();
      }
    };
    drawPine(fx + 85, fy + 365, 95, '#133b35');
    drawPine(fx + 145, fy + 355, 72, '#1c5347');
    drawPine(fx + 365, fy + 368, 86, '#153f39');

    // Center focal illustration by motif
    if (spec.motif === 'cabin') {
      ctx.fillStyle = '#5a3222';
      ctx.fillRect(fx + 178, fy + 265, 118, 88);
      ctx.fillStyle = '#8b2635';
      ctx.beginPath();
      ctx.moveTo(fx + 162, fy + 270);
      ctx.lineTo(fx + 237, fy + 205);
      ctx.lineTo(fx + 312, fy + 270);
      ctx.closePath();
      ctx.fill();
      // Glowing warm window
      ctx.fillStyle = '#ffd166';
      ctx.shadowColor = '#ffb703';
      ctx.shadowBlur = 24;
      ctx.fillRect(fx + 216, fy + 292, 42, 34);
      ctx.shadowBlur = 0;
    } else if (spec.motif === 'cocoa') {
      // Cozy holiday mug
      ctx.fillStyle = '#c9384a';
      ctx.fillRect(fx + 176, fy + 230, 128, 120);
      ctx.strokeStyle = '#f8d274';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(fx + 304, fy + 290, 32, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      // Steam curls
      ctx.strokeStyle = 'rgba(255,245,230,0.75)';
      ctx.lineWidth = 5;
      for (let s = 0; s < 3; s++) {
        ctx.beginPath();
        ctx.moveTo(fx + 210 + s * 30, fy + 212);
        ctx.bezierCurveTo(fx + 195 + s * 30, fy + 175, fx + 230 + s * 30, fy + 150, fx + 215 + s * 30, fy + 120);
        ctx.stroke();
      }
    } else {
      // Radiant festive Christmas star tree center
      drawPine(fx + 236, fy + 382, 165, '#0f4c3a');
      // Golden fairy lights
      for (let k = 0; k < 22; k++) {
        const ly = fy + 225 + k * 6.5;
        const spread = ((k + 1) / 22) * 72;
        const lx = fx + 236 + Math.sin(k * 1.4) * spread;
        ctx.fillStyle = k % 2 === 0 ? spec.accent : '#fff5d6';
        ctx.beginPath();
        ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      // Top star
      ctx.fillStyle = '#ffe58f';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(fx + 236, fy + 188, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Soft floating snow bokeh inside artwork
    for (let i = 0; i < 36; i++) {
      const sx = fx + ((i * 73 + 29) % fs);
      const sy = fy + ((i * 41 + 17) % fs);
      ctx.fillStyle = `rgba(255,255,255,${0.25 + (i % 4) * 0.16})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2 + (i % 4) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Inner subtle frame line
    ctx.strokeStyle = 'rgba(130, 98, 52, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(fx, fy, fs, fs);

    // Handwritten caption on lower Polaroid chin (high-contrast archival sepia ink)
    ctx.fillStyle = '#1f150e';
    ctx.font = '700 32px "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.title, 256, 533);

    ctx.fillStyle = '#755833';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText(spec.dateLabel, 256, 578);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private renderBackCard(title: string, message: string, dateLabel: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 616;
    const ctx = canvas.getContext('2d')!;

    this.drawPolaroidPaperBase(ctx, 512, 616);

    // Gilded fairytale postcard border
    ctx.strokeStyle = '#c9a157';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 456, 560);
    ctx.strokeStyle = 'rgba(201, 161, 87, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(40, 40, 432, 536);

    // Decorative top emblem
    ctx.fillStyle = '#8c6223';
    ctx.textAlign = 'center';
    ctx.font = '700 22px "Cinzel", Georgia, serif';
    ctx.fillText('✦  WINTER MEMORY  ✦', 256, 98);

    ctx.fillStyle = '#1f140c';
    ctx.font = '700 32px "Noto Serif SC", Georgia, serif';
    ctx.fillText(title, 256, 152);

    // Divider line
    ctx.strokeStyle = 'rgba(150, 108, 42, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(126, 186);
    ctx.lineTo(386, 186);
    ctx.stroke();

    // Wrap message text nicely across lines in rich dark ink (prevent orphan Chinese punctuation at line start)
    ctx.fillStyle = '#24180f';
    ctx.font = '500 28px "Noto Serif SC", Georgia, serif';
    const maxLineWidth = 376;
    const noLineStart = new Set(['。', '，', '！', '？', '、', '；', '：', '”', '）', '.', ',', '!', '?']);
    const lines: string[] = [];
    let current = '';
    for (const ch of message) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxLineWidth && current.length > 0) {
        if (noLineStart.has(ch)) {
          lines.push(test);
          current = '';
        } else {
          lines.push(current);
          current = ch;
        }
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const startY = 265;
    const lineHeight = 48;
    lines.slice(0, 5).forEach((line, idx) => {
      ctx.fillText(line, 256, startY + idx * lineHeight);
    });

    // Subtle footer stamp
    ctx.fillStyle = '#a08257';
    ctx.font = '500 18px "Cinzel", Georgia, serif';
    ctx.fillText(dateLabel, 256, 526);
    ctx.font = '400 17px "Noto Serif SC", Georgia, serif';
    ctx.fillText('点击再次翻转 · 水晶球童话纪念馆', 256, 558);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private drawPolaroidPaperBase(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#f3ebd8');
    grad.addColorStop(1, '#e5d7be');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  public update(elapsed: number, dt: number, morphFactor: number, camera: THREE.Camera): void {
    const m = morphFactor * morphFactor * (3 - 2 * morphFactor);
    const targetFlip = this.isFlipped ? Math.PI : 0;
    this.flipAngle += (targetFlip - this.flipAngle) * Math.min(1, dt * 8.5);

    const orbitSpeed = 0.14;
    const lerpSpeed = Math.min(1, dt * 6.5);

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const isFocused = this.focusedIndex === i;

      if (isFocused) {
        // Fly smoothly in front of camera at an ideal comfortable reading distance clear of top/bottom HUD pills!
        camera.getWorldDirection(this.tempCamDir);
        this.tempTargetPos
          .copy(camera.position)
          .addScaledVector(this.tempCamDir, 6.4);
        // Convert world position into root local space
        this.root.worldToLocal(this.tempTargetPos);

        // Compute orientation facing camera
        const camLocal = this.root.worldToLocal(camera.position.clone());
        this.tempLookMat.lookAt(camLocal, this.tempTargetPos, this.tempUp);
        this.tempTargetQuat.setFromRotationMatrix(this.tempLookMat);

        item.group.position.lerp(this.tempTargetPos, lerpSpeed);
        item.group.quaternion.slerp(this.tempTargetQuat, lerpSpeed);
        const s = THREE.MathUtils.lerp(item.group.scale.x, 1.32, lerpSpeed);
        item.group.scale.setScalar(s);
        item.cardPivot.rotation.y = this.flipAngle;
      } else {
        // Orbit gracefully around the Christmas tree or expand into Nebula gallery ring
        const ang = item.orbitAngle + elapsed * orbitSpeed;
        const treePos = new THREE.Vector3(
          Math.cos(ang) * item.orbitRadius,
          item.orbitHeight + Math.sin(elapsed * 1.15 + item.bobPhase) * 0.22,
          Math.sin(ang) * item.orbitRadius,
        );
        const scatterAngle = item.orbitAngle + elapsed * 0.08;
        const scatterR = Math.hypot(item.scatterPos.x, item.scatterPos.z);
        const scatterPos = new THREE.Vector3(
          Math.cos(scatterAngle) * scatterR,
          item.scatterPos.y + Math.sin(elapsed * 0.9 + item.bobPhase) * 0.35,
          Math.sin(scatterAngle) * scatterR,
        );

        this.tempTargetPos.lerpVectors(treePos, scatterPos, m);
        item.group.position.lerp(this.tempTargetPos, lerpSpeed);

        // Face gently outward from tree center
        const outwardAngle = Math.atan2(item.group.position.x, item.group.position.z);
        this.tempTargetQuat.setFromEuler(
          new THREE.Euler(
            Math.sin(elapsed * 0.9 + item.bobPhase) * 0.06,
            outwardAngle,
            Math.cos(elapsed * 0.8 + item.bobPhase) * 0.05,
          ),
        );
        item.group.quaternion.slerp(this.tempTargetQuat, lerpSpeed);

        const targetScale = this.focusedIndex !== null ? 0.82 : 1.0 + m * 0.18;
        const s = THREE.MathUtils.lerp(item.group.scale.x, targetScale, lerpSpeed);
        item.group.scale.setScalar(s);
        item.cardPivot.rotation.y += (0 - item.cardPivot.rotation.y) * lerpSpeed;
      }
    }
  }
}
