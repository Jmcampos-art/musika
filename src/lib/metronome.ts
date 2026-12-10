/**
 * Agendador de metrônomo com Web Audio API e janela look-ahead.
 * O chamador controla start/stop e fornece callbacks de batida.
 */
export type MetronomeOptions = {
  bpm: number;
  beatsPerBar?: number;
  volume?: number;
  subdivision?: number;
  onBeat?: (beatInBar: number, absoluteBeat: number) => void;
};
export class MetronomeScheduler {
  private context: AudioContext | null = null;
  private timer: number | null = null;
  private nextNoteTime = 0;
  private absoluteBeat = 0;
  private running = false;
  private options: Required<Omit<MetronomeOptions, "onBeat">> & Pick<MetronomeOptions, "onBeat">;

  constructor(options: MetronomeOptions) {
    this.options = { bpm: options.bpm, beatsPerBar: options.beatsPerBar ?? 4, volume: options.volume ?? 0.7, subdivision: options.subdivision ?? 1, onBeat: options.onBeat };
    this.validate();
  }
  private validate() {
    const { bpm, beatsPerBar, volume, subdivision } = this.options;
    if (!Number.isFinite(bpm) || bpm < 30 || bpm > 300) throw new Error("BPM deve ficar entre 30 e 300.");
    if (!Number.isInteger(beatsPerBar) || beatsPerBar < 1 || beatsPerBar > 12) throw new Error("Compasso inválido.");
    if (!Number.isFinite(volume) || volume < 0 || volume > 1) throw new Error("Volume deve ficar entre 0 e 1.");
    if (![1, 2, 3, 4].includes(subdivision)) throw new Error("Subdivisão deve ser 1, 2, 3 ou 4.");
  }
  setOptions(options: Partial<MetronomeOptions>) {
    this.options = { ...this.options, ...options };
    this.validate();
  }
  async start() {
    if (this.running) return;
    const AudioContextConstructor = window.AudioContext;
    this.context ??= new AudioContextConstructor();
    if (this.context.state === "suspended") await this.context.resume();
    this.running = true;
    this.absoluteBeat = 0;
    this.nextNoteTime = this.context.currentTime + 0.05;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }
  private schedule() {
    if (!this.context || !this.running) return;
    const interval = 60 / this.options.bpm / this.options.subdivision;
    while (this.nextNoteTime < this.context.currentTime + 0.12) {
      const beatInBar = Math.floor(this.absoluteBeat / this.options.subdivision) % this.options.beatsPerBar;
      const isMainBeat = this.absoluteBeat % this.options.subdivision === 0;
      const isAccent = isMainBeat && beatInBar === 0;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = isAccent ? 1200 : isMainBeat ? 850 : 620;
      gain.gain.setValueAtTime(0.0001, this.nextNoteTime);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, this.options.volume * (isAccent ? 0.8 : 0.55)), this.nextNoteTime + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.nextNoteTime + 0.055);
      oscillator.connect(gain);
      gain.connect(this.context.destination);
      oscillator.start(this.nextNoteTime);
      oscillator.stop(this.nextNoteTime + 0.06);
      if (isMainBeat) this.options.onBeat?.(beatInBar, this.absoluteBeat);
      this.absoluteBeat++;
      this.nextNoteTime += interval;
    }
  }
  async stop() {
    this.running = false;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    if (this.context?.state === "running") await this.context.suspend();
  }
  async dispose() {
    await this.stop();
    await this.context?.close();
    this.context = null;
  }
  get isRunning() { return this.running; }
}
