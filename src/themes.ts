import * as THREE from 'three';

export type ThemeId = 'fairytale' | 'aurora' | 'rosegold' | 'noirgold';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  subtitle: string;
  cssAccent: string;
  cssAccentGlow: string;
  skyTop: THREE.Color;
  skyBottom: THREE.Color;
  fogColor: THREE.Color;
  auroraA: THREE.Color;
  auroraB: THREE.Color;
  foliageDeep: THREE.Color;
  foliageMid: THREE.Color;
  foliageTip: THREE.Color;
  sparkleColor: THREE.Color;
  baubleColors: THREE.Color[];
  garlandA: THREE.Color;
  garlandB: THREE.Color;
  starColor: THREE.Color;
  glassRim: THREE.Color;
  snowTint: THREE.Color;
  cottageGlow: THREE.Color;
  keyLight: THREE.Color;
  rimLight: THREE.Color;
  bloomStrength: number;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  fairytale: {
    id: 'fairytale',
    name: '暖冬童话',
    subtitle: 'Classic Fairytale',
    cssAccent: '#f4c96b',
    cssAccentGlow: 'rgba(244, 201, 107, 0.36)',
    skyTop: new THREE.Color('#070d20'),
    skyBottom: new THREE.Color('#14203d'),
    fogColor: new THREE.Color('#091124'),
    auroraA: new THREE.Color('#27c4a8'),
    auroraB: new THREE.Color('#f5b963'),
    foliageDeep: new THREE.Color('#0d4a36'),
    foliageMid: new THREE.Color('#1d7d56'),
    foliageTip: new THREE.Color('#9ff0c8'),
    sparkleColor: new THREE.Color('#ffe49e'),
    baubleColors: [
      new THREE.Color('#f6c453'),
      new THREE.Color('#d93848'),
      new THREE.Color('#fff1d0'),
      new THREE.Color('#e88d3c'),
      new THREE.Color('#34b38a'),
    ],
    garlandA: new THREE.Color('#ffd97d'),
    garlandB: new THREE.Color('#ff9b6a'),
    starColor: new THREE.Color('#ffe699'),
    glassRim: new THREE.Color('#b8e6ff'),
    snowTint: new THREE.Color('#a8bed6'),
    cottageGlow: new THREE.Color('#ffba49'),
    keyLight: new THREE.Color('#ffdfad'),
    rimLight: new THREE.Color('#74b9ff'),
    bloomStrength: 0.38,
  },
  aurora: {
    id: 'aurora',
    name: '极光冰雪',
    subtitle: 'Aurora Frost',
    cssAccent: '#7dd3fc',
    cssAccentGlow: 'rgba(125, 211, 252, 0.42)',
    skyTop: new THREE.Color('#04091a'),
    skyBottom: new THREE.Color('#0e2444'),
    fogColor: new THREE.Color('#061229'),
    auroraA: new THREE.Color('#2ef2c6'),
    auroraB: new THREE.Color('#8b5cf6'),
    foliageDeep: new THREE.Color('#0f4466'),
    foliageMid: new THREE.Color('#2a9dc8'),
    foliageTip: new THREE.Color('#dff8ff'),
    sparkleColor: new THREE.Color('#aef4ff'),
    baubleColors: [
      new THREE.Color('#7dd3fc'),
      new THREE.Color('#e0f2fe'),
      new THREE.Color('#a78bfa'),
      new THREE.Color('#5eead4'),
      new THREE.Color('#f8fafc'),
    ],
    garlandA: new THREE.Color('#99f6e4'),
    garlandB: new THREE.Color('#c4b5fd'),
    starColor: new THREE.Color('#e0f7ff'),
    glassRim: new THREE.Color('#7ce8ff'),
    snowTint: new THREE.Color('#9ab8d6'),
    cottageGlow: new THREE.Color('#ffc971'),
    keyLight: new THREE.Color('#c8ebff'),
    rimLight: new THREE.Color('#9d7aff'),
    bloomStrength: 0.42,
  },
  rosegold: {
    id: 'rosegold',
    name: '玫瑰粉金',
    subtitle: 'Rose Gold Dream',
    cssAccent: '#f9a8d4',
    cssAccentGlow: 'rgba(249, 168, 212, 0.4)',
    skyTop: new THREE.Color('#13091f'),
    skyBottom: new THREE.Color('#2c1636'),
    fogColor: new THREE.Color('#180c24'),
    auroraA: new THREE.Color('#f472b6'),
    auroraB: new THREE.Color('#fcd34d'),
    foliageDeep: new THREE.Color('#5c2345'),
    foliageMid: new THREE.Color('#b8507d'),
    foliageTip: new THREE.Color('#ffe0ed'),
    sparkleColor: new THREE.Color('#ffe5c2'),
    baubleColors: [
      new THREE.Color('#f9a8d4'),
      new THREE.Color('#f6cfa0'),
      new THREE.Color('#fff5f7'),
      new THREE.Color('#e879a9'),
      new THREE.Color('#fde68a'),
    ],
    garlandA: new THREE.Color('#fde2b8'),
    garlandB: new THREE.Color('#f9a8d4'),
    starColor: new THREE.Color('#ffe8cf'),
    glassRim: new THREE.Color('#fbcfe8'),
    snowTint: new THREE.Color('#c9b2c6'),
    cottageGlow: new THREE.Color('#ffc478'),
    keyLight: new THREE.Color('#ffd4c8'),
    rimLight: new THREE.Color('#f472b6'),
    bloomStrength: 0.4,
  },
  noirgold: {
    id: 'noirgold',
    name: '黑金星河',
    subtitle: 'Grand Noir Gold',
    cssAccent: '#fbbf24',
    cssAccentGlow: 'rgba(251, 191, 36, 0.42)',
    skyTop: new THREE.Color('#040508'),
    skyBottom: new THREE.Color('#14110c'),
    fogColor: new THREE.Color('#070709'),
    auroraA: new THREE.Color('#d99b26'),
    auroraB: new THREE.Color('#3b5d4f'),
    foliageDeep: new THREE.Color('#152921'),
    foliageMid: new THREE.Color('#3a4a38'),
    foliageTip: new THREE.Color('#ffd87a'),
    sparkleColor: new THREE.Color('#ffdf85'),
    baubleColors: [
      new THREE.Color('#f5b938'),
      new THREE.Color('#ffe8a3'),
      new THREE.Color('#27272a'),
      new THREE.Color('#c78d24'),
      new THREE.Color('#fff7df'),
    ],
    garlandA: new THREE.Color('#ffcf54'),
    garlandB: new THREE.Color('#fff0bd'),
    starColor: new THREE.Color('#ffe282'),
    glassRim: new THREE.Color('#f7d58b'),
    snowTint: new THREE.Color('#b5a992'),
    cottageGlow: new THREE.Color('#ffb838'),
    keyLight: new THREE.Color('#ffd996'),
    rimLight: new THREE.Color('#eab308'),
    bloomStrength: 0.44,
  },
};
