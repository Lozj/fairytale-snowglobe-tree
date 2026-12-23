export type DetectedGesture = 'none' | 'fist' | 'open' | 'pinch' | 'move';

export interface GestureCallbacks {
  onStatus: (text: string, ready: boolean) => void;
  onGestureBadge: (label: string) => void;
  onMorphTarget: (target: 0 | 1) => void;
  onPinchPhoto: () => void;
  onOrbitDelta: (dx: number, dy: number) => void;
  onError: (msg: string) => void;
}

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

interface Landmark {
  x: number;
  y: number;
  z: number;
}

export class HandGestureController {
  private video: HTMLVideoElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: GestureCallbacks;

  private active = false;
  private stream: MediaStream | null = null;
  private rafId: number | null = null;
  private landmarker: {
    detectForVideo: (video: HTMLVideoElement, ts: number) => { landmarks?: Landmark[][] };
    close?: () => void;
  } | null = null;

  private lastVideoTime = -1;
  private smoothX: number | null = null;
  private smoothY: number | null = null;
  private prevSmoothX: number | null = null;
  private prevSmoothY: number | null = null;

  private holdGesture: DetectedGesture = 'none';
  private holdFrames = 0;
  private lastMorphEmit: 0 | 1 | null = null;
  private pinchCooldownUntil = 0;

  constructor(video: HTMLVideoElement, canvas: HTMLCanvasElement, callbacks: GestureCallbacks) {
    this.video = video;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.cb = callbacks;
  }

  public isActive(): boolean {
    return this.active;
  }

  public async start(): Promise<boolean> {
    if (this.active) return true;
    this.active = true;
    this.cb.onStatus('请求摄像头权限...', false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.active = false;
      this.cb.onError('当前浏览器不支持摄像头访问，可直接使用键鼠与触控体验全部功能');
      return false;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      });
      this.video.srcObject = this.stream;
      await this.video.play();
    } catch {
      this.stop();
      this.cb.onError('未获取到摄像头权限，已保持键鼠/触控交互模式');
      return false;
    }

    try {
      this.cb.onStatus('加载 MediaPipe 手势模型...', false);
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm',
      );
      this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      });
    } catch {
      this.stop();
      this.cb.onError('手势模型加载失败（需联网加载 MediaPipe 模型），键鼠/触控功能仍可正常使用');
      return false;
    }

    if (!this.active) return false;
    this.cb.onStatus('隔空手势魔法已就绪', true);
    this.cb.onGestureBadge('请将手放入画面');
    this.loop();
    return true;
  }

  public stop(): void {
    this.active = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.video.srcObject = null;
    this.smoothX = null;
    this.smoothY = null;
    this.prevSmoothX = null;
    this.prevSmoothY = null;
    this.holdGesture = 'none';
    this.holdFrames = 0;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private loop = (): void => {
    if (!this.active) return;
    this.rafId = requestAnimationFrame(this.loop);

    if (!this.landmarker || this.video.readyState < 2) return;
    if (this.video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.video.currentTime;

    const result = this.landmarker.detectForVideo(this.video, performance.now());
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const hand = result.landmarks?.[0];
    if (!hand || hand.length < 21) {
      this.smoothX = null;
      this.smoothY = null;
      this.prevSmoothX = null;
      this.prevSmoothY = null;
      this.cb.onGestureBadge('等待手势...');
      return;
    }

    this.drawLandmarks(hand);
    this.processHand(hand);
  };

  private drawLandmarks(hand: Landmark[]): void {
    const w = this.canvas.width;
    const h = this.canvas.height;

    this.ctx.strokeStyle = 'rgba(248, 214, 128, 0.85)';
    this.ctx.lineWidth = 2;
    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = hand[a];
      const pb = hand[b];
      this.ctx.beginPath();
      // Mirror horizontally to match mirrored webcam preview
      this.ctx.moveTo((1 - pa.x) * w, pa.y * h);
      this.ctx.lineTo((1 - pb.x) * w, pb.y * h);
      this.ctx.stroke();
    }

    for (let i = 0; i < hand.length; i++) {
      const p = hand[i];
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      this.ctx.fillStyle = isTip ? '#fff7d6' : '#f4c96b';
      this.ctx.beginPath();
      this.ctx.arc((1 - p.x) * w, p.y * h, isTip ? 3.4 : 2.1, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  private processHand(hand: Landmark[]): void {
    const wrist = hand[0];
    const palmCenterX = (hand[0].x + hand[5].x + hand[9].x + hand[17].x) / 4;
    const palmCenterY = (hand[0].y + hand[5].y + hand[9].y + hand[17].y) / 4;

    // Exponential smoothing for buttery-smooth orbit control
    if (this.smoothX === null || this.smoothY === null) {
      this.smoothX = palmCenterX;
      this.smoothY = palmCenterY;
      this.prevSmoothX = palmCenterX;
      this.prevSmoothY = palmCenterY;
    } else {
      this.prevSmoothX = this.smoothX;
      this.prevSmoothY = this.smoothY;
      this.smoothX += (palmCenterX - this.smoothX) * 0.28;
      this.smoothY += (palmCenterY - this.smoothY) * 0.28;
    }

    const dx = (this.prevSmoothX! - this.smoothX) * 6.5;
    const dy = (this.smoothY - this.prevSmoothY!) * 4.2;
    if (Math.hypot(dx, dy) > 0.008) {
      this.cb.onOrbitDelta(dx, dy);
    }

    // Measure finger extension relative to palm size
    const palmScale = Math.max(0.05, Math.hypot(hand[9].x - wrist.x, hand[9].y - wrist.y));
    const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y) / palmScale;

    const thumbIndexDist = dist(hand[4], hand[8]);
    const indexExt = dist(hand[8], wrist) > dist(hand[6], wrist) * 1.12;
    const middleExt = dist(hand[12], wrist) > dist(hand[10], wrist) * 1.12;
    const ringExt = dist(hand[16], wrist) > dist(hand[14], wrist) * 1.12;
    const pinkyExt = dist(hand[20], wrist) > dist(hand[18], wrist) * 1.12;
    const extendedCount = [indexExt, middleExt, ringExt, pinkyExt].filter(Boolean).length;

    let detected: DetectedGesture = 'move';
    if (thumbIndexDist < 0.36 && middleExt) {
      detected = 'pinch';
    } else if (extendedCount === 0) {
      detected = 'fist';
    } else if (extendedCount >= 4) {
      detected = 'open';
    }

    if (detected === this.holdGesture) {
      this.holdFrames++;
    } else {
      this.holdGesture = detected;
      this.holdFrames = 1;
    }

    const now = performance.now();
    if (detected === 'fist' && this.holdFrames >= 6) {
      this.cb.onGestureBadge('✊ 握拳 · 聚拢圣诞树');
      if (this.lastMorphEmit !== 0) {
        this.lastMorphEmit = 0;
        this.cb.onMorphTarget(0);
      }
    } else if (detected === 'open' && this.holdFrames >= 6) {
      this.cb.onGestureBadge('🖐️ 张掌 · 星河绽放');
      if (this.lastMorphEmit !== 1) {
        this.lastMorphEmit = 1;
        this.cb.onMorphTarget(1);
      }
    } else if (detected === 'pinch' && this.holdFrames >= 5) {
      this.cb.onGestureBadge('🤏 捏合 · 聚焦拍立得');
      if (now > this.pinchCooldownUntil) {
        this.pinchCooldownUntil = now + 1500;
        this.cb.onPinchPhoto();
      }
    } else {
      this.cb.onGestureBadge('👋 移动手掌 · 旋转视角');
    }
  }
}
