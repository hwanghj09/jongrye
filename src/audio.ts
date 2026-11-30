import { instruments, scores, type Instrument, type Music } from './audio-score';
import type { Options } from './save';

type Sound = 'click' | 'flip' | 'purchase' | 'place' | 'upgrade' | 'bell' | 'summon' | 'hit' | 'leak' | 'boss'
  | 'paper-tear' | 'page-turn' | 'clear' | 'win' | 'lose';

const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);

export class GameAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private music?: GainNode;
  private musicDuck?: GainNode;
  private effects?: GainNode;
  private score?: GainNode;
  private noiseBuffer?: AudioBuffer;
  private readonly waveforms = new Map<Instrument, PeriodicWave>();
  private track: Music | null = 'title';
  private ducked = false;
  private step = 0;
  private nextNoteAt = 0;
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
      this.master.gain.value = this.options.muted ? 0 : (this.options.master / 100) ** 2;
      this.music = context.createGain();
      this.music.gain.value = (this.options.music / 100) ** 2;
      this.musicDuck = context.createGain();
      this.musicDuck.gain.value = this.ducked ? 0.32 : 1;
      this.effects = context.createGain();
      this.effects.gain.value = (this.options.effects / 100) ** 2;
      this.musicDuck.connect(this.music);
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
    this.music.gain.setTargetAtTime((options.music / 100) ** 2, now, 0.04);
    this.effects.gain.setTargetAtTime((options.effects / 100) ** 2, now, 0.018);
  }

  setMusic(track: Music | null, ducked = false) {
    if (this.track !== track) {
      this.track = track;
      this.restartScore();
    }
    if (this.ducked !== ducked) {
      this.ducked = ducked;
      if (this.context) this.musicDuck?.gain.setTargetAtTime(ducked ? 0.32 : 1, this.context.currentTime, 0.12);
    }
  }

  visibility(hidden: boolean) {
    if (!this.context) return;
    const change = hidden ? this.context.suspend() : this.context.resume();
    void change.catch(() => {});
  }

  private restartScore() {
    if (!this.context || !this.musicDuck) return;
    const now = this.context.currentTime;
    const previous = this.score;
    if (previous) {
      previous.gain.setTargetAtTime(0, now, 0.095);
      window.setTimeout(() => previous.disconnect(), 750);
    }
    this.score = undefined;
    if (!this.track) return;
    this.score = this.context.createGain();
    this.score.gain.setValueAtTime(0, now);
    this.score.gain.setTargetAtTime(1, now, 0.075);
    this.score.connect(this.musicDuck);
    this.step = 0;
    this.nextNoteAt = now + 0.04;
    this.schedule();
  }

  private schedule() {
    const ctx = this.context;
    const score = this.score;
    if (!ctx || !score || !this.track || ctx.state !== 'running') return;
    const { bpm, steps } = scores[this.track];
    const pulse = 60 / bpm;
    if (this.nextNoteAt < ctx.currentTime) this.nextNoteAt = ctx.currentTime + 0.04;

    while (this.nextNoteAt < ctx.currentTime + 0.25) {
      const at = this.nextNoteAt;
      for (const { voice, pitch, beats, gain } of steps[this.step]) {
        const length = beats * pulse;
        if (voice === 'snare') this.noise(score, at, length, gain, 1250);
        else if (voice === 'timpani') {
          const hz = frequency(pitch);
          this.tone(score, hz * 1.33, at, length, gain, 'sine', 0.012, hz * 0.77);
          this.noise(score, at, length * 0.6, gain * 0.26, 270);
        } else this.instrument(score, voice, pitch, at, length, gain);
      }
      this.step = (this.step + 1) % steps.length;
      this.nextNoteAt += pulse / 2;
    }
  }

  private instrument(bus: GainNode, voice: Instrument, pitch: number, at: number, length: number, gain: number) {
    const { harmonics, attack, sustain } = instruments[voice];
    let wave = this.waveforms.get(voice);
    if (!wave) {
      wave = this.context!.createPeriodicWave(new Float32Array(harmonics.length), Float32Array.from(harmonics));
      this.waveforms.set(voice, wave);
    }
    const hz = frequency(pitch);
    if (voice === 'choir') {
      this.tone(bus, hz * 0.9965, at, length, gain * 0.58, wave, attack, undefined, sustain);
      this.tone(bus, hz * 1.0035, at, length, gain * 0.48, wave, attack, undefined, sustain);
    } else {
      this.tone(bus, hz, at, length, gain, wave, attack, undefined, sustain);
    }
  }

  private tone(bus: GainNode, hz: number, at: number, length: number, volume: number,
    shape: OscillatorType | PeriodicWave = 'sine', attack = 0.014, endHz = hz, sustain = 0) {
    const ctx = this.context!;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    if (typeof shape === 'string') oscillator.type = shape as OscillatorType;
    else oscillator.setPeriodicWave(shape);
    oscillator.frequency.setValueAtTime(hz, at);
    if (endHz !== hz) oscillator.frequency.exponentialRampToValueAtTime(endHz, at + length);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + Math.min(attack, length * 0.55));
    if (sustain) envelope.gain.exponentialRampToValueAtTime(volume * sustain, at + length * 0.77);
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

  private chime(bus: GainNode, hz: number, at: number, length: number, gain: number) {
    for (const [index, ratio] of [1, 1.51, 2, 2.97].entries()) {
      this.tone(bus, hz * ratio, at + index * 0.006, length * (1 - index * 0.14), gain / (index + 1));
    }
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
        this.chime(bus, 660, now, 1.1, 0.15);
        this.chime(bus, 594, now + 0.22, 0.95, 0.1);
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
        notes([38, 44, 41], 0.1, 0.39, 0.2, 'triangle');
        this.noise(bus, now, 0.26, 0.18, 330);
        break;
      case 'paper-tear':
        this.noise(bus, now, 0.26, 0.26, 1850);
        this.noise(bus, now + 0.075, 0.31, 0.18, 740);
        this.tone(bus, 110, now + 0.06, 0.34, 0.26, 'sine', 0.022, 52);
        break;
      case 'page-turn':
        this.noise(bus, now + 0.025, 0.33, 0.21, 1250);
        this.noise(bus, now + 0.15, 0.20, 0.13, 2400);
        break;
      case 'clear':
        notes([62, 67, 69], 0.11, 0.33, 0.14, 'sine');
        break;
      case 'win':
        [50, 57, 62, 66, 69, 74].forEach((pitch, index) => {
          this.instrument(bus, 'brass', pitch, now + index * 0.12, 0.69, index > 1 ? 0.18 : 0.15);
        });
        [50, 57, 66, 69].forEach((pitch) => this.instrument(bus, 'strings', pitch, now + 0.57, 1.23, 0.096));
        this.chime(bus, frequency(74), now + 0.59, 1.06, 0.17);
        break;
      case 'lose':
        this.chime(bus, frequency(62), now, 1.04, 0.17);
        this.chime(bus, frequency(57) * 0.993, now + 0.38, 1.05, 0.14);
        this.chime(bus, frequency(49), now + 0.83, 1.16, 0.15);
        break;
    }
  }
}
