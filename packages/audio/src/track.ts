/*
 * Background music from a recording: one short piece per mood, going round without a gap. Now and then a round is played
 * further away and softer, so the same tune does not wear thin during a long game.
 */
export const TRACKS = ['folk', 'royal', 'lounge', 'puzzle', 'water', 'arcade', 'quiz', 'funny', 'evening', 'focus'] as const;
export type MusicTrack = (typeof TRACKS)[number];

const ROUND = 30;
/** Every file starts with the last moment of the piece and ends with its first, so any small delay a browser adds does not matter */
const LEAD = 0.1;
const KEEP = 2;

const kept = new Map<MusicTrack, AudioBuffer>();
const asked = new Map<MusicTrack, Promise<AudioBuffer>>();

/** Fetches and unpacks a piece. Only the last few stay in memory, a piece takes about 11 MB unpacked. */
export function loadTrack(ctx: BaseAudioContext, id: MusicTrack, base = '/music'): Promise<AudioBuffer> {
  const have = kept.get(id);
  if (have) return Promise.resolve(have);
  const busy = asked.get(id);
  if (busy) return busy;
  const job = fetch(`${base}/${id}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((data) => ctx.decodeAudioData(data))
    .then((buf) => {
      if (buf.duration < ROUND + LEAD) throw new Error('too short');
      kept.set(id, buf);
      for (const old of kept.keys()) { if (kept.size <= KEEP) break; if (old !== id) kept.delete(old); }
      return buf;
    })
    .finally(() => asked.delete(id));
  asked.set(id, job);
  return job;
}

/** Where each piece was left, so a pause does not send it back to the start */
const left = new Map<MusicTrack, number>();

export class TrackPlayer {
  private readonly out: GainNode;
  private readonly src: AudioBufferSourceNode;
  private readonly tone: BiquadFilterNode;
  private readonly far: GainNode;
  private readonly startedAt: number;
  private readonly from: number;
  private round = 0;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(private readonly ctx: AudioContext, private readonly id: MusicTrack, buf: AudioBuffer, level: number) {
    const now = ctx.currentTime;
    this.src = ctx.createBufferSource();
    this.src.buffer = buf;
    this.src.loop = true;
    this.src.loopStart = LEAD;
    this.src.loopEnd = LEAD + ROUND;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 0.4;
    this.tone.frequency.value = 16_000;
    this.far = ctx.createGain();
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0.0001, now);
    this.out.gain.linearRampToValueAtTime(Math.max(0.0001, level), now + 1.2);
    this.src.connect(this.tone).connect(this.far).connect(this.out).connect(ctx.destination);
    this.from = left.get(id) ?? 0;
    this.startedAt = now + 0.03;
    this.src.start(this.startedAt, LEAD + this.from);
    this.timer = setInterval(() => this.breathe(), 1000);
  }

  private breathe(): void {
    const round = Math.floor((this.from + this.ctx.currentTime - this.startedAt) / ROUND);
    if (round === this.round) return;
    this.round = round;
    const away = round % 3 === 2;
    const now = this.ctx.currentTime;
    this.tone.frequency.setTargetAtTime(away ? 1500 : 16_000, now, away ? 1.6 : 1);
    this.far.gain.setTargetAtTime(away ? 0.62 : 1, now, 1.4);
  }

  setLevel(level: number, seconds = 0.4): void {
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(this.out.gain.value, now);
    this.out.gain.linearRampToValueAtTime(Math.max(0.0001, level), now + seconds);
  }

  stop(): void {
    clearInterval(this.timer);
    left.set(this.id, Math.max(0, this.from + this.ctx.currentTime - this.startedAt) % ROUND);
    this.setLevel(0, 0.5);
    this.src.stop(this.ctx.currentTime + 0.6);
    setTimeout(() => this.out.disconnect(), 800);
  }
}
