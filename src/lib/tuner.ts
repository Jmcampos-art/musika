/**
 * Estimativa de frequência por autocorrelação normalizada.
 * Recebe amostras Float32Array do AnalyserNode; não acessa o microfone sozinho.
 */
export function detectPitch(
  buffer: Float32Array,
  sampleRate: number,
  options: { minFrequency?: number; maxFrequency?: number; threshold?: number } = {},
): number | null {
  const minFrequency = options.minFrequency ?? 35;
  const maxFrequency = options.maxFrequency ?? 1200;
  const threshold = options.threshold ?? 0.82;
  if (buffer.length < 32 || !Number.isFinite(sampleRate) || sampleRate <= 0) return null;

  let mean = 0;
  for (let i = 0; i < buffer.length; i++) mean += buffer[i];
  mean /= buffer.length;

  const samples = new Float32Array(buffer.length);
  let energy = 0;
  for (let i = 0; i < buffer.length; i++) {
    const value = buffer[i] - mean;
    samples[i] = value;
    energy += value * value;
  }
  if (energy / buffer.length < 1e-6) return null;

  const minLag = Math.max(2, Math.floor(sampleRate / maxFrequency));
  const maxLag = Math.min(buffer.length - 2, Math.ceil(sampleRate / minFrequency));
  if (minLag >= maxLag) return null;

  let bestLag = -1;
  let bestCorrelation = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let correlation = 0;
    let leftEnergy = 0;
    let rightEnergy = 0;
    const limit = samples.length - lag;
    for (let i = 0; i < limit; i++) {
      const a = samples[i], b = samples[i + lag];
      correlation += a * b;
      leftEnergy += a * a;
      rightEnergy += b * b;
    }
    const normalized = correlation / Math.sqrt((leftEnergy * rightEnergy) || 1);
    if (normalized > bestCorrelation) {
      bestCorrelation = normalized;
      bestLag = lag;
    }
    if (normalized >= threshold) {
      bestLag = lag;
      bestCorrelation = normalized;
      break;
    }
  }
  if (bestLag < 0 || bestCorrelation < 0.55) return null;

  // Interpolação parabólica para reduzir o erro de quantização do lag.
  const correlationAt = (lag: number) => {
    let sum = 0;
    for (let i = 0; i < samples.length - lag; i++) sum += samples[i] * samples[i + lag];
    return sum;
  };
  const center = correlationAt(bestLag);
  const before = bestLag > minLag ? correlationAt(bestLag - 1) : center;
  const after = bestLag < maxLag ? correlationAt(bestLag + 1) : center;
  const denominator = 2 * (2 * center - before - after);
  const shift = denominator === 0 ? 0 : Math.max(-0.5, Math.min(0.5, (after - before) / denominator));
  const period = bestLag + shift;
  const frequency = sampleRate / period;
  return Number.isFinite(frequency) && frequency >= minFrequency && frequency <= maxFrequency ? frequency : null;
}
