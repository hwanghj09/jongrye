export const instruments = {
  piano: { harmonics: [0, 1, 0.44, 0.27, 0.12, 0.08, 0.035, 0.025], attack: 0.009, sustain: 0.15 },
  strings: { harmonics: [0, 1, 0.53, 0.31, 0.2, 0.15, 0.105, 0.075, 0.05, 0.035], attack: 0.12, sustain: 0.68 },
  brass: { harmonics: [0, 1, 0.72, 0.44, 0.24, 0.13, 0.07, 0.044], attack: 0.047, sustain: 0.58 },
  choir: { harmonics: [0, 1, 0.36, 0.18, 0.45, 0.32, 0.09, 0.07, 0.04, 0.08, 0.12, 0.07], attack: 0.24, sustain: 0.75 },
} as const;

export type Instrument = keyof typeof instruments;
type Voice = Instrument | 'timpani' | 'snare';
type Bar = readonly [harmony: readonly [number, number, number, number], melody: readonly number[]];

interface Note {
  voice: Voice;
  beat: number;
  pitch: number;
  beats: number;
  gain: number;
}

const stepsPerBar = 8;
const note = (voice: Voice, beat: number, pitch: number, beats: number, gain: number): Note =>
  ({ voice, beat, pitch, beats, gain });

function lead(voice: Instrument, pitches: readonly number[], beats: number, gain: number) {
  return pitches.flatMap((pitch, step) => pitch === 0 ? [] : [note(voice, step / 2, pitch, beats, gain)]);
}

function chord(voice: Instrument, pitches: readonly number[], beats: number, gain: number) {
  return pitches.map((pitch) => note(voice, 0, pitch, beats, gain));
}

function compose(bpm: number, bars: readonly Bar[], arrange: (bar: Bar, index: number) => Note[]) {
  const steps: Note[][] = Array.from({ length: bars.length * stepsPerBar }, () => []);
  bars.forEach((bar, index) => {
    for (const event of arrange(bar, index)) steps[index * stepsPerBar + event.beat * 2].push(event);
  });
  return { bpm, steps };
}

export const scores = {
  title: compose(76, [
    [[50, 57, 62, 65], [74, 0, 77, 0, 76, 74, 69]],
    [[46, 53, 58, 62], [70, 0, 74, 0, 77, 76, 74]],
    [[41, 53, 57, 60], [72, 0, 69, 72, 77]],
    [[48, 55, 60, 64], [76, 74, 72, 0, 67, 0, 69]],
    [[43, 55, 58, 62], [70, 0, 74, 0, 79, 77, 74]],
    [[50, 57, 62, 65], [77, 0, 76, 0, 74, 69, 65]],
    [[46, 53, 58, 62], [70, 0, 69, 0, 74, 0, 77]],
    [[45, 52, 57, 61], [76, 0, 73, 76, 69, 0, 73]],
  ], ([harmony, melody]) => [
    ...chord('strings', harmony.slice(1), 3.92, 0.081),
    note('piano', 0, harmony[0], 2.15, 0.22), note('piano', 2.5, harmony[1], 1.25, 0.12),
    ...lead('piano', melody, 0.95, 0.24),
  ]),
  ready: compose(84, [
    [[50, 57, 62, 65], [74, 0, 69, 0, 65, 0, 69]],
    [[43, 55, 58, 62], [70, 0, 67, 0, 74, 0, 70]],
    [[46, 53, 58, 62], [77, 0, 74, 0, 69, 0, 70]],
    [[45, 52, 57, 61], [73, 0, 69, 0, 64, 0, 73]],
  ], ([harmony, melody]) => [
    note('strings', 0, harmony[0], 3.5, 0.115),
    note('piano', 2, harmony[1], 1.7, 0.096), ...lead('piano', melody, 0.68, 0.16),
  ]),
  battle: compose(116, [
    [[40, 47, 55, 59], [64, 0, 67, 69, 71, 0, 67]],
    [[36, 48, 55, 60], [72, 0, 71, 67, 64, 0, 67]],
    [[43, 50, 55, 59], [74, 0, 71, 74, 79, 0, 74]],
    [[38, 50, 57, 62], [76, 74, 69, 0, 66, 0, 69]],
    [[40, 47, 55, 59], [76, 79, 76, 0, 71, 0, 67]],
    [[45, 52, 57, 60], [69, 0, 72, 76, 77, 0, 76]],
    [[36, 48, 55, 60], [79, 77, 76, 72, 67, 0, 72]],
    [[47, 54, 59, 63], [75, 0, 71, 75, 78, 76, 75]],
  ], ([harmony, melody], bar) => [
    ...[0, 1, 2, 3].map((beat) => note('strings', beat, harmony[beat % 2], 0.75, beat % 2 ? 0.16 : 0.23)),
    ...lead('strings', melody, 0.63, 0.19),
    note('brass', 0, harmony[3], 2.2, 0.135),
    note('timpani', 0, harmony[0], 0.52, 0.27), note('timpani', 2, harmony[0] + 7, 0.43, 0.19),
    note('snare', bar % 2 ? 3.5 : 3, 0, 0.22, 0.12),
  ]),
  midterm: compose(136, [
    [[38, 45, 53, 57], [62, 0, 0, 65, 0, 0, 61]],
    [[39, 46, 55, 58], [63, 0, 0, 67, 0, 63, 61]],
    [[38, 45, 53, 57], [65, 0, 62, 0, 57, 0, 58]],
    [[45, 52, 55, 61], [61, 0, 0, 64, 67, 0, 61]],
    [[34, 46, 53, 58], [70, 0, 0, 65, 0, 62, 65]],
    [[43, 50, 58, 62], [67, 0, 0, 70, 0, 65, 62]],
    [[39, 46, 55, 58], [67, 66, 65, 0, 63, 0, 60]],
    [[45, 52, 55, 61], [61, 0, 64, 0, 70, 69, 61]],
  ], ([harmony, melody], bar) => [
    note('strings', 0, harmony[0] + 12, 3.7, 0.16),
    ...lead('brass', melody, 0.58, 0.15),
    ...[0, 1.5, 2.5].map((beat, index) => note('timpani', beat, harmony[0] + index * 3, 0.55, index ? 0.24 : 0.36)),
    ...[1, 2, 3, bar % 2 ? 3.5 : 0.5].map((beat) => note('snare', beat, 0, 0.28, 0.22)),
  ]),
  finale: compose(100, [
    [[43, 50, 58, 62], [74, 0, 75, 0, 79, 77, 74]],
    [[39, 51, 55, 58], [70, 0, 75, 0, 79, 0, 82]],
    [[46, 53, 58, 62], [81, 0, 77, 0, 74, 77, 82]],
    [[41, 53, 57, 60], [84, 0, 81, 79, 77, 0, 72]],
    [[36, 48, 55, 63], [75, 0, 79, 0, 84, 82, 79]],
    [[39, 51, 55, 58], [82, 0, 79, 75, 79, 0, 82]],
    [[43, 50, 58, 62], [86, 0, 82, 0, 79, 81, 82]],
    [[38, 50, 57, 66], [81, 0, 78, 0, 74, 0, 78]],
  ], ([harmony, melody], bar) => [
    ...chord('choir', harmony.slice(1), 3.96, 0.145),
    note('strings', 0, harmony[0], 3.86, 0.23),
    note('brass', 0, harmony[1], 1.48, 0.18), note('brass', 2, harmony[2], 1.67, 0.13),
    ...lead('strings', melody, 0.93, 0.18),
    note('timpani', 0, harmony[0] - 5, 0.86, 0.29),
    ...(bar % 2 ? [note('timpani', 3.5, harmony[1] - 12, 0.55, 0.23)] : []),
  ]),
} as const;

export type Music = keyof typeof scores;
