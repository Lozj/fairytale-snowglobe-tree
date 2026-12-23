export interface AudioMetrics {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
}

interface NoteEvent {
  midi: number; // 0 = rest
  beats: number;
  harmony?: number;
}

interface MelodyTrack {
  name: string;
  bpm: number;
  notes: NoteEvent[];
}

const MELODIES: MelodyTrack[] = [
  {
    name: '平安夜 · 八音盒',
    bpm: 102,
    notes: [
      { midi: 67, beats: 1.5, harmony: 60 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1, harmony: 64 },
      { midi: 64, beats: 3, harmony: 60 },
      { midi: 67, beats: 1.5, harmony: 60 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1, harmony: 64 },
      { midi: 64, beats: 3, harmony: 60 },
      { midi: 74, beats: 2, harmony: 67 },
      { midi: 74, beats: 1, harmony: 65 },
      { midi: 71, beats: 3, harmony: 67 },
      { midi: 72, beats: 2, harmony: 64 },
      { midi: 72, beats: 1, harmony: 67 },
      { midi: 67, beats: 3, harmony: 60 },
      { midi: 69, beats: 2, harmony: 65 },
      { midi: 69, beats: 1, harmony: 60 },
      { midi: 72, beats: 1.5, harmony: 65 },
      { midi: 71, beats: 0.5 },
      { midi: 69, beats: 1, harmony: 65 },
      { midi: 67, beats: 1.5, harmony: 64 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1, harmony: 60 },
      { midi: 64, beats: 3, harmony: 60 },
      { midi: 74, beats: 2, harmony: 67 },
      { midi: 74, beats: 1, harmony: 65 },
      { midi: 77, beats: 1.5, harmony: 71 },
      { midi: 74, beats: 0.5 },
      { midi: 71, beats: 1, harmony: 67 },
      { midi: 72, beats: 3, harmony: 64 },
      { midi: 76, beats: 3, harmony: 67 },
      { midi: 72, beats: 1, harmony: 64 },
      { midi: 67, beats: 1, harmony: 60 },
      { midi: 64, beats: 1 },
      { midi: 67, beats: 1.5, harmony: 62 },
      { midi: 65, beats: 0.5 },
      { midi: 62, beats: 1, harmony: 59 },
      { midi: 60, beats: 4, harmony: 55 },
    ],
  },
  {
    name: '祝你圣诞快乐 · 华尔兹',
    bpm: 138,
    notes: [
      { midi: 62, beats: 1 },
      { midi: 67, beats: 1, harmony: 59 },
      { midi: 67, beats: 0.5 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 0.5 },
      { midi: 66, beats: 0.5 },
      { midi: 64, beats: 1, harmony: 60 },
      { midi: 64, beats: 1 },
      { midi: 64, beats: 1 },
      { midi: 69, beats: 1, harmony: 62 },
      { midi: 69, beats: 0.5 },
      { midi: 71, beats: 0.5 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 0.5 },
      { midi: 66, beats: 1, harmony: 62 },
      { midi: 62, beats: 1 },
      { midi: 62, beats: 1 },
      { midi: 71, beats: 1, harmony: 64 },
      { midi: 71, beats: 0.5 },
      { midi: 72, beats: 0.5 },
      { midi: 71, beats: 0.5 },
      { midi: 69, beats: 0.5 },
      { midi: 67, beats: 1, harmony: 60 },
      { midi: 64, beats: 1 },
      { midi: 62, beats: 0.5 },
      { midi: 62, beats: 0.5 },
      { midi: 64, beats: 1, harmony: 60 },
      { midi: 69, beats: 1, harmony: 62 },
      { midi: 66, beats: 1, harmony: 62 },
      { midi: 67, beats: 3, harmony: 59 },
    ],
  },
  {
    name: '铃儿响叮当 · 水晶琴',
    bpm: 148,
    notes: [
      { midi: 64, beats: 1, harmony: 60 },
      { midi: 64, beats: 1 },
      { midi: 64, beats: 2, harmony: 60 },
      { midi: 64, beats: 1, harmony: 60 },
      { midi: 64, beats: 1 },
      { midi: 64, beats: 2, harmony: 60 },
      { midi: 64, beats: 1, harmony: 60 },
      { midi: 67, beats: 1, harmony: 64 },
      { midi: 60, beats: 1.5, harmony: 55 },
      { midi: 62, beats: 0.5 },
      { midi: 64, beats: 4, harmony: 60 },
      { midi: 65, beats: 1, harmony: 60 },
      { midi: 65, beats: 1 },
      { midi: 65, beats: 1.5, harmony: 60 },
      { midi: 65, beats: 0.5 },
      { midi: 65, beats: 1, harmony: 60 },
      { midi: 64, beats: 1, harmony: 60 },
      { midi: 64, beats: 1 },
      { midi: 64, beats: 0.5 },
      { midi: 64, beats: 0.5 },
      { midi: 67, beats: 1, harmony: 62 },
      { midi: 67, beats: 1 },
      { midi: 65, beats: 1, harmony: 62 },
      { midi: 62, beats: 1, harmony: 59 },
      { midi: 60, beats: 4, harmony: 55 },
    ],
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class MusicBoxAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128));

  private isPlaying = false;
  private trackIndex = 0;
  private noteIndex = 0;
  private nextNoteTimer: number | null = null;

  // Optional user-uploaded audio file
  private customAudioEl: HTMLAudioElement | null = null;
  private customSourceNode: MediaElementAudioSourceNode | null = null;
  private customTrackName: string | null = null;
  private customObjectUrl: string | null = null;

  // Smoothed visual pulse metrics
  private synthPulse = 0;
  private metrics: AudioMetrics = { bass: 0, mid: 0, treble: 0, energy: 0 };

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.reverbNode = this.createShimmerReverb(this.ctx);
      const reverbGain = this.ctx.createGain();
      reverbGain.gain.value = 0.34;

      this.masterGain.connect(this.analyser);
      this.masterGain.connect(this.reverbNode);
      this.reverbNode.connect(reverbGain);
      reverbGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createShimmerReverb(ctx: AudioContext): ConvolverNode {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * 2.2);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.8);
        data[i] = (Math.random() * 2 - 1) * decay;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  public getTrackName(): string {
    return this.customTrackName ?? MELODIES[this.trackIndex].name;
  }

  public getPlaying(): boolean {
    return this.isPlaying;
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
    return this.isPlaying;
  }

  public play(): void {
    this.ensureContext();
    this.isPlaying = true;
    if (this.customAudioEl) {
      void this.customAudioEl.play();
      return;
    }
    this.scheduleNextNote();
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.nextNoteTimer !== null) {
      window.clearTimeout(this.nextNoteTimer);
      this.nextNoteTimer = null;
    }
    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }
  }

  public nextTrack(): string {
    // Switch back to built-in melodies and cycle
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customTrackName = null;
      this.customAudioEl = null;
      this.customSourceNode = null;
    }
    this.trackIndex = (this.trackIndex + 1) % MELODIES.length;
    this.noteIndex = 0;
    if (this.isPlaying) {
      if (this.nextNoteTimer !== null) {
        window.clearTimeout(this.nextNoteTimer);
        this.nextNoteTimer = null;
      }
      this.scheduleNextNote();
    }
    return this.getTrackName();
  }

  public loadCustomFile(file: File): string {
    const ctx = this.ensureContext();
    if (this.nextNoteTimer !== null) {
      window.clearTimeout(this.nextNoteTimer);
      this.nextNoteTimer = null;
    }
    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }
    if (this.customObjectUrl) {
      URL.revokeObjectURL(this.customObjectUrl);
    }

    const url = URL.createObjectURL(file);
    this.customObjectUrl = url;
    const audio = new Audio(url);
    audio.loop = true;
    audio.crossOrigin = 'anonymous';

    const src = ctx.createMediaElementSource(audio);
    src.connect(this.masterGain!);
    this.customAudioEl = audio;
    this.customSourceNode = src;
    this.customTrackName = file.name.replace(/\.[^.]+$/, '');
    this.isPlaying = true;
    void audio.play();
    return this.customTrackName;
  }

  private scheduleNextNote(): void {
    if (!this.isPlaying || this.customAudioEl) return;
    const track = MELODIES[this.trackIndex];
    const ev = track.notes[this.noteIndex % track.notes.length];
    this.noteIndex = (this.noteIndex + 1) % track.notes.length;

    if (ev.midi > 0) {
      this.playMusicBoxTone(midiToFreq(ev.midi), 0.2, 2.2);
      this.synthPulse = Math.min(1, this.synthPulse + 0.65);
    }
    if (ev.harmony && ev.harmony > 0) {
      this.playMusicBoxTone(midiToFreq(ev.harmony), 0.11, 2.6);
    }

    const ms = (60 / track.bpm) * ev.beats * 1000;
    this.nextNoteTimer = window.setTimeout(() => this.scheduleNextNote(), ms);
  }

  private playMusicBoxTone(freq: number, volume: number, duration: number, delaySec = 0): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime + delaySec;

    // Fundamental crystal tine
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Metallic music-box bell overtone (2x & subtle 3.01x shimmer)
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3.005, now);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.exponentialRampToValueAtTime(volume * 0.28, now + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.48);

    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.0001, now);
    g3.gain.exponentialRampToValueAtTime(volume * 0.12, now + 0.006);
    g3.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.28);

    osc1.connect(g1).connect(this.masterGain);
    osc2.connect(g2).connect(this.masterGain);
    osc3.connect(g3).connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
    osc3.stop(now + duration + 0.05);
  }

  // --- Magical Interaction Sound Effects ---

  public playShakeChime(): void {
    const notes = [76, 79, 83, 86, 88, 91, 95];
    notes.forEach((m, idx) => {
      this.playMusicBoxTone(midiToFreq(m), 0.09, 1.3, idx * 0.045);
    });
    this.synthPulse = 0.9;
  }

  public playFireworkArpeggio(): void {
    const notes = [60, 64, 67, 72, 76, 79, 84, 88];
    notes.forEach((m, idx) => {
      this.playMusicBoxTone(midiToFreq(m), 0.13, 1.8, idx * 0.055);
    });
    this.synthPulse = 1.0;
  }

  public playWishLaunch(): void {
    const notes = [67, 71, 74, 79, 83, 86];
    notes.forEach((m, idx) => {
      this.playMusicBoxTone(midiToFreq(m), 0.12, 1.6, idx * 0.06);
    });
    this.synthPulse = 0.85;
  }

  public playCardFlip(): void {
    this.playMusicBoxTone(midiToFreq(79), 0.09, 0.85, 0);
    this.playMusicBoxTone(midiToFreq(84), 0.08, 1.0, 0.06);
  }

  public update(dt: number): AudioMetrics {
    this.synthPulse = Math.max(0, this.synthPulse - dt * 1.8);

    if (this.analyser && this.ctx && this.ctx.state === 'running') {
      this.analyser.getByteFrequencyData(this.freqData);
      const len = this.freqData.length;
      let bassSum = 0;
      let midSum = 0;
      let trebleSum = 0;

      const bassEnd = Math.floor(len * 0.14);
      const midEnd = Math.floor(len * 0.5);
      for (let i = 0; i < len; i++) {
        const v = this.freqData[i] / 255;
        if (i < bassEnd) bassSum += v;
        else if (i < midEnd) midSum += v;
        else trebleSum += v;
      }

      const rawBass = bassSum / Math.max(1, bassEnd);
      const rawMid = midSum / Math.max(1, midEnd - bassEnd);
      const rawTreble = trebleSum / Math.max(1, len - midEnd);
      const combined = Math.min(1, rawBass * 0.5 + rawMid * 0.4 + rawTreble * 0.35 + this.synthPulse * 0.45);

      const smooth = Math.min(1, dt * 10);
      this.metrics.bass += (Math.min(1, rawBass + this.synthPulse * 0.38) - this.metrics.bass) * smooth;
      this.metrics.mid += (Math.min(1, rawMid + this.synthPulse * 0.35) - this.metrics.mid) * smooth;
      this.metrics.treble += (Math.min(1, rawTreble + this.synthPulse * 0.42) - this.metrics.treble) * smooth;
      this.metrics.energy += (combined - this.metrics.energy) * smooth;
    } else {
      this.metrics.bass *= 0.9;
      this.metrics.mid *= 0.9;
      this.metrics.treble *= 0.9;
      this.metrics.energy *= 0.9;
    }

    return this.metrics;
  }
}
