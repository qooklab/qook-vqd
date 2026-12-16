export type SoundCue = "hover" | "press" | "navigate" | "toggle" | "scroll";
type Tone = { f: number; to?: number; dur: number; gain: number; at?: number; type?: OscillatorType; lowpass?: number };
type Grain = { f: number; q?: number; dur: number; gain: number; at?: number; type?: BiquadFilterType };
/** Minimum gap between two plays of the same cue, in milliseconds. */
const gaps: Record<SoundCue, number> = { hover: 70, press: 40, navigate: 250, toggle: 90, scroll: 55 };

/**
 * Short interface sounds synthesized in the browser: a tone for body and a grain of
 * filtered noise for the mechanical "tick". No audio downloads and no background loop.
 */
export class InteractionSound {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last: Partial<Record<SoundCue, number>> = {};
  async unlock() {
    if (typeof window === "undefined" || !window.AudioContext) return false;
    try {
      if (!this.context) {
        this.context = new window.AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.6;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === "suspended") await this.context.resume();
      return this.context.state === "running";
    } catch { return false; }
  }
  private tone(ctx: AudioContext, out: AudioNode, now: number, t: Tone) {
    const start = now + (t.at ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = t.type ?? "sine";
    osc.frequency.setValueAtTime(t.f, start);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, start + t.dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(t.gain, start + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
    let tail: AudioNode = osc;
    if (t.lowpass) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass"; filter.frequency.value = t.lowpass;
      osc.connect(filter); tail = filter;
    }
    tail.connect(gain); gain.connect(out);
    osc.onended = () => { gain.disconnect(); };
    osc.start(start); osc.stop(start + t.dur + 0.03);
  }
  private grain(ctx: AudioContext, out: AudioNode, now: number, g: Grain) {
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate / 2), ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const start = now + (g.at ?? 0);
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = this.noise;
    filter.type = g.type ?? "bandpass"; filter.frequency.value = g.f; filter.Q.value = g.q ?? 1;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(g.gain, start + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + g.dur);
    source.connect(filter); filter.connect(gain); gain.connect(out);
    source.onended = () => { gain.disconnect(); };
    // A random offset keeps repeated ticks from sounding identical.
    source.start(start, Math.random() * 0.3, g.dur + 0.03);
  }
  play(cue: SoundCue) {
    const ctx = this.context, out = this.master;
    if (!ctx || !out || ctx.state !== "running") return;
    const stamp = performance.now();
    if (stamp - (this.last[cue] ?? -1000) < gaps[cue]) return;
    this.last[cue] = stamp;
    const now = ctx.currentTime;
    if (cue === "scroll") {
      // One notch of a ruler passing by.
      this.grain(ctx, out, now, { f: 2600, q: 5, dur: 0.014, gain: 0.03 });
    } else if (cue === "hover") {
      this.grain(ctx, out, now, { f: 3400, q: 7, dur: 0.02, gain: 0.07 });
      this.tone(ctx, out, now, { f: 1500, to: 1100, dur: 0.018, gain: 0.012 });
    } else if (cue === "press") {
      // A low "thock" with a crisp edge, like a key bottoming out.
      this.tone(ctx, out, now, { f: 190, to: 105, dur: 0.075, gain: 0.16, type: "triangle", lowpass: 800 });
      this.grain(ctx, out, now, { f: 2200, dur: 0.016, gain: 0.09, type: "highpass" });
    } else if (cue === "toggle") {
      this.grain(ctx, out, now, { f: 3000, q: 6, dur: 0.018, gain: 0.06 });
      this.tone(ctx, out, now, { f: 620, to: 600, dur: 0.07, gain: 0.05, lowpass: 2200 });
      this.tone(ctx, out, now, { f: 930, to: 910, dur: 0.09, gain: 0.045, at: 0.06, lowpass: 2200 });
    } else {
      // Page change: a soft swell under two warm notes a fifth apart.
      this.grain(ctx, out, now, { f: 700, q: 0.7, dur: 0.26, gain: 0.03, type: "lowpass" });
      this.tone(ctx, out, now, { f: 196, dur: 0.32, gain: 0.08, type: "triangle", lowpass: 1100 });
      this.tone(ctx, out, now, { f: 294, dur: 0.36, gain: 0.06, at: 0.07, type: "triangle", lowpass: 1400 });
    }
  }
  suspend() { void this.context?.suspend().catch(() => {}); }
  close() { void this.context?.close().catch(() => {}); this.context = null; this.master = null; this.noise = null; }
}
