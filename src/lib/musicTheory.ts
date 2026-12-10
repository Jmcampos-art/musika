/**
 * Núcleo de teoria musical do MUSIKA.
 * Convenção: C4 = dó central (MIDI 60), A4 = 440 Hz.
 */
export const NOTE_NAMES_PT = ["Dó", "Dó♯", "Ré", "Ré♯", "Mi", "Fá", "Fá♯", "Sol", "Sol♯", "Lá", "Lá♯", "Si"] as const;
export const NOTE_NAMES_EN = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

export type ScaleName = "maior" | "menor-natural" | "menor-harmonica" | "menor-melodica" | "pentatonica-maior" | "pentatonica-menor" | "blues" | "cromatica";
const SCALE_INTERVALS: Record<ScaleName, number[]> = {
  maior: [0, 2, 4, 5, 7, 9, 11],
  "menor-natural": [0, 2, 3, 5, 7, 8, 10],
  "menor-harmonica": [0, 2, 3, 5, 7, 8, 11],
  "menor-melodica": [0, 2, 3, 5, 7, 9, 11],
  "pentatonica-maior": [0, 2, 4, 7, 9],
  "pentatonica-menor": [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  cromatica: Array.from({ length: 12 }, (_, i) => i),
};

export function midiToFrequency(midi: number, tuningA4 = 440): number {
  if (!Number.isFinite(midi) || !Number.isFinite(tuningA4) || tuningA4 <= 0) throw new Error("Parâmetros de afinação inválidos.");
  return tuningA4 * 2 ** ((midi - 69) / 12);
}
export function frequencyToMidi(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) throw new Error("A frequência precisa ser positiva.");
  return 69 + 12 * Math.log2(frequency / 440);
}
export function describeFrequency(frequency: number, tuningA4 = 440) {
  if (!Number.isFinite(frequency) || frequency <= 0) return null;
  const midiFloat = 69 + 12 * Math.log2(frequency / tuningA4);
  const midi = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midi) * 100);
  const pitchClass = ((midi % 12) + 12) % 12;
  return {
    midi,
    note: NOTE_NAMES_PT[pitchClass],
    noteEnglish: NOTE_NAMES_EN[pitchClass],
    octave: Math.floor(midi / 12) - 1,
    frequency: midiToFrequency(midi, tuningA4),
    cents,
    status: Math.abs(cents) <= 5 ? "in-tune" as const : cents < 0 ? "flat" as const : "sharp" as const,
  };
}
export function buildScale(rootMidi: number, scale: ScaleName) {
  return SCALE_INTERVALS[scale].map(interval => {
    const midi = rootMidi + interval;
    const pitchClass = ((midi % 12) + 12) % 12;
    return { midi, note: NOTE_NAMES_PT[pitchClass], noteEnglish: NOTE_NAMES_EN[pitchClass] };
  });
}
export function getScaleIntervals(scale: ScaleName): readonly number[] {
  return SCALE_INTERVALS[scale];
}
