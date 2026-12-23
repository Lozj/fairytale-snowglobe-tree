import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { THEMES, type ThemeId } from './themes';
import { SnowGlobeEnvironment } from './scene/SnowGlobeEnvironment';
import { ChristmasTreeSystem } from './scene/ChristmasTreeSystem';
import { SnowAndFireworks } from './scene/SnowAndFireworks';
import { PolaroidGallery, type PolaroidMeta } from './scene/PolaroidGallery';
import { WishOrnaments, SHAPE_LABELS, type WishRecord, type WishShape } from './scene/WishOrnaments';
import { MusicBoxAudio } from './audio/MusicBoxAudio';
import { HandGestureController } from './gestures/HandGestureController';

// ---------- DOM References ----------
const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
const toastContainer = document.getElementById('toast-container')!;
const dropOverlay = document.getElementById('drop-overlay')!;

const btnMorph = document.getElementById('btn-morph') as HTMLButtonElement;
const btnMorphLabel = document.getElementById('btn-morph-label')!;
const btnShake = document.getElementById('btn-shake') as HTMLButtonElement;
const btnFireworks = document.getElementById('btn-fireworks') as HTMLButtonElement;
const btnOpenWish = document.getElementById('btn-open-wish') as HTMLButtonElement;
const btnOpenPhotos = document.getElementById('btn-open-photos') as HTMLButtonElement;
const btnToggleDome = document.getElementById('btn-toggle-dome') as HTMLButtonElement;
const btnGesture = document.getElementById('btn-gesture') as HTMLButtonElement;
const btnPureMode = document.getElementById('btn-pure-mode') as HTMLButtonElement;
const btnExitPure = document.getElementById('btn-exit-pure') as HTMLButtonElement;
const btnExportCard = document.getElementById('btn-export-card') as HTMLButtonElement;

const btnMusicToggle = document.getElementById('btn-music-toggle') as HTMLButtonElement;
const btnMusicNext = document.getElementById('btn-music-next') as HTMLButtonElement;
const musicTrackName = document.getElementById('music-track-name')!;
const inputAudioUpload = document.getElementById('input-audio-upload') as HTMLInputElement;

// Polaroid Overlay
const polaroidOverlay = document.getElementById('polaroid-overlay')!;
const polaroidCounter = document.getElementById('polaroid-counter')!;
const polaroidTitleText = document.getElementById('polaroid-title-text')!;
const btnPolaroidPrev = document.getElementById('btn-polaroid-prev')!;
const btnPolaroidNext = document.getElementById('btn-polaroid-next')!;
const btnPolaroidFlip = document.getElementById('btn-polaroid-flip')!;
const btnPolaroidClose = document.getElementById('btn-polaroid-close')!;

// Wish Modals
const wishModal = document.getElementById('wish-modal')!;
const btnCloseWishModal = document.getElementById('btn-close-wish-modal')!;
const wishForm = document.getElementById('wish-form') as HTMLFormElement;
const wishMessageInput = document.getElementById('wish-message-input') as HTMLTextAreaElement;
const wishAuthorInput = document.getElementById('wish-author-input') as HTMLInputElement;
const wishCountHint = document.getElementById('wish-count-hint')!;

const wishInspectCard = document.getElementById('wish-inspect-card')!;
const wishInspectStyle = document.getElementById('wish-inspect-style')!;
const wishInspectText = document.getElementById('wish-inspect-text')!;
const wishInspectAuthor = document.getElementById('wish-inspect-author')!;
const btnWishInspectClose = document.getElementById('btn-wish-inspect-close')!;
const btnWishDelete = document.getElementById('btn-wish-delete')!;

// Photo Modal
const photoModal = document.getElementById('photo-modal')!;
const btnClosePhotoModal = document.getElementById('btn-close-photo-modal')!;
const inputPhotoUpload = document.getElementById('input-photo-upload') as HTMLInputElement;
const photoCaptionInput = document.getElementById('photo-caption-input') as HTMLInputElement;
const photoNoteInput = document.getElementById('photo-note-input') as HTMLInputElement;
const btnBrowseFirstPhoto = document.getElementById('btn-browse-first-photo')!;
const btnResetPhotos = document.getElementById('btn-reset-photos')!;

// Gesture PiP
const gesturePip = document.getElementById('gesture-pip')!;
const gestureVideo = document.getElementById('gesture-video') as HTMLVideoElement;
const gestureCanvas = document.getElementById('gesture-canvas') as HTMLCanvasElement;
const gestureStatusDot = document.getElementById('gesture-status-dot')!;
const gestureStatusText = document.getElementById('gesture-status-text')!;
const gestureDetectedBadge = document.getElementById('gesture-detected-badge')!;
const btnCloseGesture = document.getElementById('btn-close-gesture')!;

// Export Postcard Modal
const exportModal = document.getElementById('export-modal')!;
const btnCloseExport = document.getElementById('btn-close-export')!;
const exportPreviewImg = document.getElementById('export-preview-img') as HTMLImageElement;
const exportGreetingInput = document.getElementById('export-greeting-input') as HTMLInputElement;
const btnRegenerateCard = document.getElementById('btn-regenerate-card')!;
const btnDownloadCard = document.getElementById('btn-download-card') as HTMLAnchorElement;

// ---------- Toast Helper ----------
function showToast(text: string): void {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  toastContainer.appendChild(el);
  window.setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    window.setTimeout(() => el.remove(), 320);
  }, 2600);
}

// ---------- Three.js Scene & Post-Processing ----------
let activeThemeId: ThemeId = 'fairytale';
let activeTheme = THEMES[activeThemeId];

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(activeTheme.fogColor.getHex(), 0.0115);

// Studio PMREM reflections for gleaming metallic ornaments, brass pedestal & crystal accents
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.36;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.2, 220);
camera.position.set(0, 4.4, 34.8);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, -0.35, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 12;
controls.maxDistance = 52;
controls.minPolarAngle = 0.28;
controls.maxPolarAngle = Math.PI * 0.56;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.55;

// Post-processing Composer with refined cinema UnrealBloomPass (high threshold so snow & Polaroids stay crisp!)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  activeTheme.bloomStrength,
  0.46,
  0.86,
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// ---------- Balanced Fairytale Lighting ----------
const hemiLight = new THREE.HemisphereLight('#a8c4f0', '#23160f', 0.44);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(activeTheme.keyLight, 1.12);
keyLight.position.set(12, 18, 14);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(activeTheme.rimLight, 0.92);
rimLight.position.set(-14, 11, -12);
scene.add(rimLight);

const treeCoreLight = new THREE.PointLight('#ffcf78', 7.5, 19, 1.65);
treeCoreLight.position.set(0, 2.2, 0);
scene.add(treeCoreLight);

const villageGlowLight = new THREE.PointLight('#ffba66', 2.8, 13, 1.8);
villageGlowLight.position.set(0, -2.2, 4.4);
scene.add(villageGlowLight);

// ---------- Instantiate Core Modular Systems ----------
const audio = new MusicBoxAudio();
const snowGlobe = new SnowGlobeEnvironment(activeTheme);
const treeSystem = new ChristmasTreeSystem(activeTheme);
const snowAndFireworks = new SnowAndFireworks();
const polaroids = new PolaroidGallery();

const wishOrnaments = new WishOrnaments(
  (pos, col) => snowAndFireworks.emitSparkTrail(pos, col, 3),
  (pos, col) => {
    const worldPos = pos.clone();
    snowGlobe.globeRoot.localToWorld(worldPos);
    snowAndFireworks.triggerStarburst(worldPos, [col, new THREE.Color('#fff5d6'), activeTheme.starColor], 70);
  },
);

scene.add(snowGlobe.backgroundGroup);
scene.add(snowGlobe.globeRoot);
scene.add(snowAndFireworks.exteriorGroup);

// Mount all interior wonderland layers onto the snowGlobe.globeRoot so shaking wobbles the entire crystal globe naturally!
snowGlobe.globeRoot.add(treeSystem.root);
snowGlobe.globeRoot.add(snowAndFireworks.interiorGroup);
snowGlobe.globeRoot.add(polaroids.root);
snowGlobe.globeRoot.add(wishOrnaments.root);

// ---------- Interactive App State ----------
let morphTarget = 0; // 0 = Snow Globe Tree, 1 = Starry Nebula Scatter
let morphCurrent = 0;
let domeEnabled = true;
let pureMode = false;

// Physical spring wobble state when shaking the snow globe
let shakeWobbleAmp = 0;
let shakeWobblePhase = 0;

let selectedWishShape: WishShape = 'orb';
let selectedWishColor = '#ffd873';
let inspectingWish: WishRecord | null = null;

// ---------- Actions ----------
function setTheme(themeId: ThemeId): void {
  activeThemeId = themeId;
  activeTheme = THEMES[themeId];

  document.documentElement.style.setProperty('--accent', activeTheme.cssAccent);
  document.documentElement.style.setProperty('--accent-glow', activeTheme.cssAccentGlow);

  document.querySelectorAll<HTMLButtonElement>('.theme-dot').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === themeId);
  });
  showToast(`✨ 已切换至「${activeTheme.name}」主题`);
}

function setMorph(target: 0 | 1): void {
  morphTarget = target;
  const isNebula = target === 1;
  btnMorph.classList.toggle('active', isNebula);
  btnMorphLabel.textContent = isNebula ? '聚拢水晶球' : '星河绽放';
  showToast(isNebula ? '🌌 粒子圣诞树已化作漫天星河！' : '🎄 漫天星尘已重聚为水晶球圣诞树');
}

function triggerShake(): void {
  if (morphTarget > 0.5) {
    setMorph(0);
  }
  shakeWobbleAmp = Math.min(1.0, shakeWobbleAmp + 0.85);
  snowAndFireworks.triggerShake(1.1);
  audio.playShakeChime();
  showToast('❄️ 摇晃水晶球！漫天雪花与金粉正在起舞');
}

function triggerFireworks(): void {
  const starWorld = treeSystem.getStarWorldPosition();
  const palette = [activeTheme.starColor, activeTheme.sparkleColor, ...activeTheme.baubleColors];
  snowAndFireworks.triggerStarburst(starWorld, palette, 180);
  // Secondary staggered burst slightly higher for fairytale spectacle
  window.setTimeout(() => {
    const highPos = starWorld.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3.5, 1.4, (Math.random() - 0.5) * 3.5));
    snowAndFireworks.triggerStarburst(highPos, palette, 120);
  }, 240);
  audio.playFireworkArpeggio();
  showToast('🎆 伯利恒之星已点亮，星尘烟花绽放！');
}

function updatePolaroidOverlay(meta: PolaroidMeta | null): void {
  if (!meta) {
    polaroidOverlay.classList.add('hidden');
    controls.autoRotate = !pureMode;
    return;
  }
  const idx = (polaroids.getFocusedIndex() ?? 0) + 1;
  polaroidCounter.textContent = `${idx} / ${polaroids.getCount()}`;
  polaroidTitleText.textContent = meta.title;
  polaroidOverlay.classList.remove('hidden');
  controls.autoRotate = false;
}

function openWishInspector(record: WishRecord): void {
  inspectingWish = record;
  wishInspectStyle.textContent = SHAPE_LABELS[record.shape];
  wishInspectText.textContent = `“${record.message}”`;
  wishInspectAuthor.textContent = `— ${record.author} · ${record.createdAt}`;
  btnWishDelete.classList.toggle('hidden', Boolean(record.isDefault));
  wishInspectCard.classList.remove('hidden');
}

function closeWishInspector(): void {
  inspectingWish = null;
  wishInspectCard.classList.add('hidden');
}

function syncWishCountHint(): void {
  wishCountHint.textContent = `树上已有 ${wishOrnaments.getCount()} 颗许愿星`;
}
syncWishCountHint();

function togglePureMode(force?: boolean): void {
  pureMode = force !== undefined ? force : !pureMode;
  document.body.classList.toggle('pure-mode', pureMode);
  btnExitPure.classList.toggle('hidden', !pureMode);
  if (pureMode) {
    closeAllModals();
    showToast('✨ 已进入纯净观赏模式（按 H 恢复界面）');
  }
}

function closeAllModals(): void {
  wishModal.classList.add('hidden');
  photoModal.classList.add('hidden');
  exportModal.classList.add('hidden');
  closeWishInspector();
}

function syncMusicUi(): void {
  const playing = audio.getPlaying();
  btnMusicToggle.classList.toggle('playing', playing);
  musicTrackName.textContent = audio.getTrackName();
}

// ---------- Postcard PNG Exporter ----------
function renderPostcardPreview(): void {
  // Ensure fresh WebGL frame right before capture
  composer.render();

  const outCanvas = document.createElement('canvas');
  const W = 1600;
  const H = 1000;
  outCanvas.width = W;
  outCanvas.height = H;
  const ctx = outCanvas.getContext('2d')!;

  // Center-crop current WebGL canvas cleanly onto 16:10 holiday postcard
  const srcW = canvas.width;
  const srcH = canvas.height;
  const scale = Math.max(W / srcW, H / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  ctx.drawImage(canvas, (W - drawW) / 2, (H - drawH) / 2, drawW, drawH);

  // Subtle cinema vignette at bottom for crisp typography
  const vig = ctx.createLinearGradient(0, H * 0.68, 0, H);
  vig.addColorStop(0, 'rgba(6, 10, 22, 0)');
  vig.addColorStop(1, 'rgba(6, 10, 22, 0.82)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, H * 0.68, W, H * 0.32);

  // Delicate double golden frame
  ctx.strokeStyle = 'rgba(244, 201, 107, 0.68)';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, W - 64, H - 64);
  ctx.strokeStyle = 'rgba(244, 201, 107, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  // Greeting Typography
  const greeting = exportGreetingInput.value.trim() || 'Merry Christmas · 愿冬日童话常伴左右';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6d482';
  ctx.font = '600 22px "Cinzel", Georgia, serif';
  ctx.fillText('✦   WINTER FAIRYTALE SNOW GLOBE · 2026   ✦', W / 2, H - 116);

  ctx.fillStyle = '#fffaf0';
  ctx.font = '600 38px "Noto Serif SC", Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 16;
  ctx.fillText(greeting, W / 2, H - 66);
  ctx.shadowBlur = 0;

  const dataUrl = outCanvas.toDataURL('image/png');
  exportPreviewImg.src = dataUrl;
  btnDownloadCard.href = dataUrl;
}

// ---------- Hand Gesture Integration ----------
const gestureController = new HandGestureController(gestureVideo, gestureCanvas, {
  onStatus: (text, ready) => {
    gestureStatusText.textContent = text;
    gestureStatusDot.classList.toggle('ready', ready);
  },
  onGestureBadge: (label) => {
    gestureDetectedBadge.textContent = label;
  },
  onMorphTarget: (target) => {
    setMorph(target);
  },
  onPinchPhoto: () => {
    const meta = polaroids.focusNearestToCamera(camera);
    updatePolaroidOverlay(meta);
    audio.playCardFlip();
  },
  onOrbitDelta: (dx, dy) => {
    // Smoothly orbit camera around target based on palm movement
    const offset = camera.position.clone().sub(controls.target);
    const sph = new THREE.Spherical().setFromVector3(offset);
    sph.theta += dx * 0.45;
    sph.phi = THREE.MathUtils.clamp(sph.phi + dy * 0.32, 0.34, Math.PI * 0.54);
    offset.setFromSpherical(sph);
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
  },
  onError: (msg) => {
    gesturePip.classList.add('hidden');
    btnGesture.classList.remove('active');
    showToast(msg);
  },
});

async function toggleHandGesture(): Promise<void> {
  if (gestureController.isActive()) {
    gestureController.stop();
    gesturePip.classList.add('hidden');
    btnGesture.classList.remove('active');
    showToast('已关闭隔空手势魔法');
  } else {
    gesturePip.classList.remove('hidden');
    btnGesture.classList.add('active');
    await gestureController.start();
  }
}

// ---------- Raycasting (Click Star Topper / Polaroids / Wish Ornaments) ----------
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let downX = 0;
let downY = 0;

canvas.addEventListener('pointerdown', (e) => {
  downX = e.clientX;
  downY = e.clientY;
});

canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;

  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  // 1. Check Polaroids first (especially when focused!)
  const polaroidHits = raycaster.intersectObjects(polaroids.getHitMeshes(), false);
  if (polaroidHits.length > 0) {
    const meta = polaroids.focusByMesh(polaroidHits[0].object);
    audio.playCardFlip();
    closeWishInspector();
    updatePolaroidOverlay(meta);
    return;
  }

  // If a Polaroid was focused and user clicks outside it, gently release it back into orbit
  if (polaroids.getFocusedIndex() !== null) {
    polaroids.focusByIndex(null);
    updatePolaroidOverlay(null);
    return;
  }

  // 2. Check Hero Bethlehem Star Topper (Easter Egg Fireworks!)
  const starHits = raycaster.intersectObject(treeSystem.starHitMesh, false);
  if (starHits.length > 0) {
    triggerFireworks();
    return;
  }

  // 3. Check Interactive Wish Ornaments
  const wishHits = raycaster.intersectObjects(wishOrnaments.getHitMeshes(), false);
  if (wishHits.length > 0) {
    const rec = wishOrnaments.getRecordByMesh(wishHits[0].object);
    if (rec) {
      audio.playCardFlip();
      openWishInspector(rec);
    }
    return;
  }

  if (inspectingWish) {
    closeWishInspector();
  }
});

// Subtle pointer cursor feedback on interactive 3D targets
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons !== 0) return;
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  const targets: THREE.Object3D[] = [
    treeSystem.starHitMesh,
    ...polaroids.getHitMeshes(),
    ...wishOrnaments.getHitMeshes(),
  ];
  const hit = raycaster.intersectObjects(targets, false);
  canvas.style.cursor = hit.length > 0 ? 'pointer' : 'grab';
});

// ---------- UI Event Bindings ----------
document.querySelectorAll<HTMLButtonElement>('.theme-dot').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.theme as ThemeId | undefined;
    if (id && THEMES[id]) setTheme(id);
  });
});

btnMorph.addEventListener('click', () => {
  setMorph(morphTarget === 0 ? 1 : 0);
});

btnShake.addEventListener('click', triggerShake);
btnFireworks.addEventListener('click', triggerFireworks);

btnToggleDome.addEventListener('click', () => {
  domeEnabled = !domeEnabled;
  snowGlobe.setDomeEnabled(domeEnabled);
  btnToggleDome.classList.toggle('active', domeEnabled);
  showToast(domeEnabled ? '🔮 已合上水晶玻璃罩' : '✨ 已暂时隐藏玻璃罩，近赏内部童话村');
});

btnGesture.addEventListener('click', () => void toggleHandGesture());
btnCloseGesture.addEventListener('click', () => void toggleHandGesture());

btnPureMode.addEventListener('click', () => togglePureMode(true));
btnExitPure.addEventListener('click', () => togglePureMode(false));

// Music Box Controls
btnMusicToggle.addEventListener('click', () => {
  audio.toggle();
  syncMusicUi();
});

btnMusicNext.addEventListener('click', () => {
  const name = audio.nextTrack();
  syncMusicUi();
  showToast(`🎵 已切换旋律：${name}`);
});

inputAudioUpload.addEventListener('change', () => {
  const file = inputAudioUpload.files?.[0];
  if (!file) return;
  const name = audio.loadCustomFile(file);
  syncMusicUi();
  showToast(`🎶 已载入本地音乐：${name}`);
  inputAudioUpload.value = '';
});

// Polaroid Overlay Controls
btnPolaroidPrev.addEventListener('click', () => {
  const meta = polaroids.stepFocus(-1);
  audio.playCardFlip();
  updatePolaroidOverlay(meta);
});

btnPolaroidNext.addEventListener('click', () => {
  const meta = polaroids.stepFocus(1);
  audio.playCardFlip();
  updatePolaroidOverlay(meta);
});

btnPolaroidFlip.addEventListener('click', () => {
  polaroids.toggleFlip();
  audio.playCardFlip();
});

btnPolaroidClose.addEventListener('click', () => {
  polaroids.focusByIndex(null);
  updatePolaroidOverlay(null);
});

// Wish Modal & Inspector
btnOpenWish.addEventListener('click', () => {
  closeAllModals();
  syncWishCountHint();
  wishModal.classList.remove('hidden');
  wishMessageInput.focus();
});
btnCloseWishModal.addEventListener('click', () => wishModal.classList.add('hidden'));
wishModal.addEventListener('click', (e) => {
  if (e.target === wishModal) wishModal.classList.add('hidden');
});

document.querySelectorAll<HTMLButtonElement>('#wish-shape-grid .shape-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedWishShape = (btn.dataset.shape as WishShape) || 'orb';
    document.querySelectorAll('#wish-shape-grid .shape-opt').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

document.querySelectorAll<HTMLButtonElement>('#wish-color-swatches .swatch').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedWishColor = btn.dataset.color || '#ffd873';
    document.querySelectorAll('#wish-color-swatches .swatch').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

wishForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = wishMessageInput.value.trim();
  if (!msg) return;
  const author = wishAuthorInput.value.trim();

  wishOrnaments.createWish(selectedWishShape, selectedWishColor, msg, author);
  syncWishCountHint();
  audio.playWishLaunch();
  wishMessageInput.value = '';
  wishModal.classList.add('hidden');
  showToast('🌠 你的许愿挂饰正化作流星飞向圣诞树梢！');
});

btnWishInspectClose.addEventListener('click', closeWishInspector);
btnWishDelete.addEventListener('click', () => {
  if (!inspectingWish || inspectingWish.isDefault) return;
  wishOrnaments.removeWish(inspectingWish.id);
  syncWishCountHint();
  closeWishInspector();
  showToast('已从树梢摘下该许愿挂饰');
});

// Photo Modal
btnOpenPhotos.addEventListener('click', () => {
  closeAllModals();
  photoModal.classList.remove('hidden');
});
btnClosePhotoModal.addEventListener('click', () => photoModal.classList.add('hidden'));
photoModal.addEventListener('click', (e) => {
  if (e.target === photoModal) photoModal.classList.add('hidden');
});

inputPhotoUpload.addEventListener('change', async () => {
  const files = Array.from(inputPhotoUpload.files ?? []);
  if (files.length === 0) return;
  const added = await polaroids.addUserPhotos(files, photoCaptionInput.value, photoNoteInput.value);
  inputPhotoUpload.value = '';
  photoCaptionInput.value = '';
  photoNoteInput.value = '';
  photoModal.classList.add('hidden');
  if (added > 0) {
    audio.playWishLaunch();
    showToast(`📸 已生成 ${added} 张双面 3D 拍立得环绕圣诞树！`);
  }
});

btnBrowseFirstPhoto.addEventListener('click', () => {
  photoModal.classList.add('hidden');
  const meta = polaroids.focusByIndex(0);
  audio.playCardFlip();
  updatePolaroidOverlay(meta);
});

btnResetPhotos.addEventListener('click', () => {
  polaroids.resetToDefaults();
  updatePolaroidOverlay(null);
  photoModal.classList.add('hidden');
  showToast('🖼️ 已恢复 8 张默认冬日童话明信片');
});

// Postcard Export Modal
btnExportCard.addEventListener('click', () => {
  closeAllModals();
  renderPostcardPreview();
  exportModal.classList.remove('hidden');
});
btnCloseExport.addEventListener('click', () => exportModal.classList.add('hidden'));
exportModal.addEventListener('click', (e) => {
  if (e.target === exportModal) exportModal.classList.add('hidden');
});
btnRegenerateCard.addEventListener('click', renderPostcardPreview);

// Full-window Drag & Drop for Images and Audio
let dragCounter = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragCounter++;
  dropOverlay.classList.remove('hidden');
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0) dropOverlay.classList.add('hidden');
});
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragCounter = 0;
  dropOverlay.classList.add('hidden');
  const files = Array.from(e.dataTransfer?.files ?? []);
  if (files.length === 0) return;

  const images = files.filter((f) => f.type.startsWith('image/'));
  const audioFile = files.find((f) => f.type.startsWith('audio/'));

  if (images.length > 0) {
    const added = await polaroids.addUserPhotos(images);
    audio.playWishLaunch();
    showToast(`📸 拖入成功！已将 ${added} 张照片化作 3D 拍立得挂入水晶球`);
  }
  if (audioFile) {
    const name = audio.loadCustomFile(audioFile);
    syncMusicUi();
    showToast(`🎶 已切换为你拖入的圣诞音乐：${name}`);
  }
});

// Keyboard Shortcuts (ignored while typing inside inputs/textareas)
window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') closeAllModals();
    return;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    setMorph(morphTarget === 0 ? 1 : 0);
  } else if (e.key === 's' || e.key === 'S') {
    triggerShake();
  } else if (e.key === 'f' || e.key === 'F') {
    triggerFireworks();
  } else if (e.key === 'm' || e.key === 'M') {
    audio.toggle();
    syncMusicUi();
  } else if (e.key === 'h' || e.key === 'H') {
    togglePureMode();
  } else if (e.key === 'Escape') {
    closeAllModals();
    if (polaroids.getFocusedIndex() !== null) {
      polaroids.focusByIndex(null);
      updatePolaroidOverlay(null);
    }
    if (pureMode) togglePureMode(false);
  }
});

// Resize Handler
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
});

// ---------- Main Animation Loop ----------
const clock = new THREE.Clock();

function animate(): void {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  // 1. Audio metrics
  const metrics = audio.update(dt);

  // 2. Smooth morph interpolation (Snow Globe Tree <-> Starry Nebula)
  morphCurrent += (morphTarget - morphCurrent) * Math.min(1, dt * 2.6);

  // 3. Smooth theme color & lighting transitions
  const themeK = Math.min(1, dt * 3.2);
  (scene.fog as THREE.FogExp2).color.lerp(activeTheme.fogColor, themeK);
  keyLight.color.lerp(activeTheme.keyLight, themeK);
  rimLight.color.lerp(activeTheme.rimLight, themeK);
  treeCoreLight.color.lerp(activeTheme.starColor, themeK);
  treeCoreLight.intensity = 7.2 + metrics.energy * 6.5 + Math.sin(elapsed * 2.4) * 0.9;
  const focusBloomMul = polaroids.getFocusedIndex() !== null ? 0.35 : 1.0;
  const targetBloom = (activeTheme.bloomStrength + metrics.energy * 0.16) * focusBloomMul;
  bloomPass.strength += (targetBloom - bloomPass.strength) * themeK;

  snowGlobe.applyThemeSmooth(activeTheme, dt);
  treeSystem.applyThemeSmooth(activeTheme, dt);
  snowAndFireworks.setGlitterTint(activeTheme.sparkleColor, dt);

  // 4. Physical spring wobble when shaking the Snow Globe
  if (shakeWobbleAmp > 0.002) {
    shakeWobblePhase += dt * 26;
    shakeWobbleAmp *= Math.pow(0.14, dt);
    snowGlobe.globeRoot.rotation.z = Math.sin(shakeWobblePhase) * 0.095 * shakeWobbleAmp;
    snowGlobe.globeRoot.rotation.x = Math.cos(shakeWobblePhase * 0.85) * 0.045 * shakeWobbleAmp;
    snowGlobe.globeRoot.position.x = Math.sin(shakeWobblePhase) * 0.42 * shakeWobbleAmp;
  } else {
    snowGlobe.globeRoot.rotation.z *= 0.88;
    snowGlobe.globeRoot.rotation.x *= 0.88;
    snowGlobe.globeRoot.position.x *= 0.88;
  }

  // 5. Update all 3D systems
  snowGlobe.update(elapsed, dt, morphCurrent, audio.getPlaying(), metrics.energy);
  treeSystem.update(elapsed, morphCurrent, metrics.bass, metrics.energy);
  snowAndFireworks.update(elapsed, dt, morphCurrent);
  polaroids.update(elapsed, dt, morphCurrent, camera);
  wishOrnaments.update(elapsed, dt, morphCurrent);

  controls.update();
  composer.render();
}

animate();
