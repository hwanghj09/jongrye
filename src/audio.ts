import type { Options } from './save';

export type Music = 'title' | 'ready' | 'battle' | 'boss';
export type Sound = 'click' | 'flip' | 'purchase' | 'place' | 'upgrade' | 'bell' | 'summon' | 'hit' | 'leak' | 'boss' | 'clear' | 'win' | 'lose';

const PROGRESSION = [
  [50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61],
];
const TEMPO: Record<Music, number> = { title: 76, ready: 84, battle: 112, boss: 132 };
const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);

export class GameAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private music?: GainNode;
  private effects?: GainNode;
  private score?: GainNode;
  private noiseBuffer?: AudioBuffer;
  private track: Music = 'title';
  private ducked = false;
  private beat = 0;
  private nextBeat = 0;
  private lastHit = -1;

  constructor(private options: Options) {}

  unlock() {
    if (!this.context) {
      if (!('AudioContext' in window)) return;
      try {
        this.context = new AudioContext();
      } catch {
        return;
      }
      const context = this.context;
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -17;
      compressor.ratio.value = 4;
      this.master = context.createGain();
      this.music = context.createGain();
      this.effects = context.createGain();
      this.music.connect(this.master);
      this.effects.connect(this.master);
      this.master.connect(compressor);
      compressor.connect(context.destination);
      const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.45), context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
      this.restartScore();
      this.apply(this.options);
      window.setInterval(() => this.schedule(), 100);
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
  }

  apply(options: Options) {
    this.options = options;
    if (!this.context || !this.master || !this.music || !this.effects) return;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(options.muted ? 0 : (options.master / 100) ** 2, now, 0.018);
    this.music.gain.setTargetAtTime((options.music / 100) ** 2 * (this.ducked ? 0.32 : 1), now, 0.04);
    this.effects.gain.setTargetAtTime((options.effects / 100) ** 2, now, 0.018);
  }

  setMusic(track: Music, ducked = false) {
    if (this.track !== track) {
      this.track = track;
      this.restartScore();
    }
    if (this.ducked !== ducked) {
      this.ducked = ducked;
      this.apply(this.options);
    }
  }

  visibility(hidden: boolean) {
    if (!this.context) return;
    const change = hidden ? this.context.suspend() : this.context.resume();
    void change.catch(() => {});
  }

  private restartScore() {
    if (!this.context || !this.music) return;
    const previous = this.score;
    if (previous) {
      previous.gain.setTargetAtTime(0, this.context.currentTime, 0.075);
      window.setTimeout(() => previous.disconnect(), 650);
    }
    this.score = this.context.createGain();
    this.score.connect(this.music);
    this.beat = 0;
    this.nextBeat = this.context.currentTime + 0.05;
    this.schedule();
  }

  private schedule() {
    const ctx = this.context;
    const score = this.score;
    if (!ctx || !score || ctx.state !== 'running') return;
    const pulse = 60 / TEMPO[this.track];
    if (this.nextBeat < ctx.currentTime - pulse) this.nextBeat = ctx.currentTime + 0.04;

    while (this.nextBeat < ctx.currentTime + 0.28) {
      const step = this.beat % 4;
      const chord = PROGRESSION[Math.floor(this.beat / 4) % PROGRESSION.length];
      const at = this.nextBeat;
      if (step === 0) {
        chord.forEach((note, index) => {
          this.tone(score, frequency(note), at + index * 0.035, pulse * 3.8, index === 0 ? 0.13 : 0.057, 'triangle', 0.18);
        });
      }
      if (this.track === 'title' || this.track === 'ready') {
        const note = chord[[0, 2, 1, 3][step]] + 12;
        this.tone(score, frequency(note), at, 0.64, 0.085, 'sine', 0.023);
        if (this.track === 'ready' && step === 3) this.noise(score, at, 0.13, 0.034, 780);
      } else {
        this.tone(score, frequency(chord[0] - 12), at, pulse * 0.59, 0.17, 'triangle', 0.055);
        this.tone(score, frequency(chord[step] + (this.track === 'boss' ? 12 : 0)), at + pulse / 2, pulse * 0.42, 0.065, 'triangle');
        if (step === 0 || this.track === 'boss' || step === 2) {
          this.tone(score, step % 2 ? 82 : 112, at, 0.19, 0.18, 'sine', 0.009, 39);
          this.noise(score, at, 0.19, 0.055, 300);
        }
      }
      this.beat++;
      this.nextBeat += pulse;
    }
  }

  private tone(bus: GainNode, hz: number, at: number, length: number, volume: number,
    shape: OscillatorType = 'sine', attack = 0.014, endHz = hz) {
    const ctx = this.context!;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(hz, at);
    if (endHz !== hz) oscillator.frequency.exponentialRampToValueAtTime(endHz, at + length);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + Math.min(attack, length * 0.55));
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(envelope);
    envelope.connect(bus);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }

  private noise(bus: GainNode, at: number, length: number, volume: number, filterHz: number) {
    if (!this.noiseBuffer || !this.context) return;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const envelope = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = filterHz;
    envelope.gain.setValueAtTime(volume, at);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(bus);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      envelope.disconnect();
    };
    source.start(at);
    source.stop(at + length);
  }

  play(sound: Sound) {
    const ctx = this.context;
    const bus = this.effects;
    if (!ctx || !bus || this.options.muted || this.options.effects === 0) return;
    const now = ctx.currentTime + 0.008;
    const notes = (values: number[], spacing: number, length: number, volume: number, shape: OscillatorType) =>
      values.forEach((value, index) => this.tone(bus, frequency(value), now + spacing * index, length, volume, shape));

    switch (sound) {
      case 'click':
        this.tone(bus, 570, now, 0.08, 0.13, 'triangle', 0.009, 410);
        break;
      case 'flip':
        this.noise(bus, now, 0.19, 0.20, 1900);
        this.tone(bus, 480, now, 0.10, 0.07, 'triangle');
        break;
      case 'place':
        this.noise(bus, now, 0.11, 0.13, 1250);
        notes([53, 60], 0.034, 0.19, 0.13, 'triangle');
        break;
      case 'purchase':
        notes([67, 72, 76], 0.075, 0.30, 0.14, 'sine');
        break;
      case 'upgrade':
        notes([60, 65, 69], 0.066, 0.26, 0.12, 'triangle');
        break;
      case 'bell':
        for (const [index, hz] of [660, 995, 1322, 1958].entries()) {
          this.tone(bus, hz, now + index * 0.006, 1.1 - index * 0.16, 0.15 / (index + 1), 'sine');
          this.tone(bus, hz * 0.90, now + 0.22 + index * 0.008, 0.95 - index * 0.14, 0.10 / (index + 1), 'sine');
        }
        break;
      case 'summon':
        this.noise(bus, now, 0.09, 0.07, 2100);
        notes([65, 72], 0.053, 0.15, 0.08, 'triangle');
        break;
      case 'hit':
        if (now - this.lastHit < 0.11) return;
        this.lastHit = now;
        this.noise(bus, now, 0.15, 0.14, 680 + Math.random() * 550);
        this.tone(bus, 320 + Math.random() * 90, now, 0.12, 0.06, 'triangle', 0.008, 150);
        break;
      case 'leak':
        this.tone(bus, 137, now, 0.39, 0.32, 'triangle', 0.013, 64);
        this.noise(bus, now, 0.23, 0.22, 530);
        break;
      case 'boss':
        notes([38, 44, 41], 0.12, 0.48, 0.25, 'triangle');
        this.noise(bus, now, 0.35, 0.28, 330);
        break;
      case 'clear':
        notes([62, 67, 69], 0.11, 0.33, 0.14, 'sine');
        break;
      case 'win':
        notes([50, 57, 62, 66, 69, 74], 0.13, 0.63, 0.19, 'triangle');
        break;
      case 'lose':
        notes([62, 57, 53, 50], 0.17, 0.64, 0.15, 'triangle');
        break;
    }
  }
}
