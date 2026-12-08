import type { AtmosphereMode } from '../types';

/**
 * 纸花匣 · 100% 原创代码实时合成莫奈八音盒与柔毡钢琴环境配乐（Web Audio API）
 * - 0 KB 音频文件下载，零首屏带宽占用；
 * - 100% 算法原创和声与音色合成，彻底无版权侵权风险；
 * - 随 4 种印象派光影（晨雾 / 落日 / 暮夜 / 巴黎圣诞）实时变奏，页面隐藏自动静音省电。
 */

interface HarmonicSuite {
  tempoMs: number;
  chords: number[][]; // MIDI note numbers
  sparkleNotes: number[];
  filterHz: number;
}

const SUITES: Record<AtmosphereMode, HarmonicSuite> = {
  // 吉维尼晨雾：清透水莲大九和弦琶音
  morning: {
    tempoMs: 560,
    chords: [
      [60, 64, 67, 71, 74], // Cmaj9
      [57, 64, 67, 71, 76], // Am9
      [53, 60, 64, 69, 72], // Fmaj7
      [55, 62, 67, 71, 74], // G6/9
    ],
    sparkleNotes: [79, 81, 83, 84, 86],
    filterHz: 1950,
  },
  // 落日荷塘：法式暖金慢华尔兹七和弦
  golden: {
    tempoMs: 620,
    chords: [
      [62, 66, 69, 73, 76], // Dmaj9
      [59, 66, 69, 73, 74], // Bm9
      [55, 62, 66, 71, 74], // Gmaj7
      [57, 64, 69, 73, 76], // A6/9
    ],
    sparkleNotes: [78, 81, 83, 86],
    filterHz: 1650,
  },
  // 暮夜莲池：静谧月光夜曲小九和弦
  dusk: {
    tempoMs: 700,
    chords: [
      [57, 60, 64, 67, 71], // Am9
      [53, 60, 64, 69, 72], // Fmaj7
      [50, 57, 60, 64, 69], // Dm9
      [52, 59, 62, 67, 71], // Em7
    ],
    sparkleNotes: [76, 79, 81, 83],
    filterHz: 1380,
  },
  // 巴黎圣诞：剔透暖冬水晶八音盒原创旋律进行
  christmas: {
    tempoMs: 510,
    chords: [
      [60, 64, 67, 72, 76], // Cmaj
      [57, 64, 67, 72, 76], // Am7
      [53, 60, 65, 69, 72], // Fmaj
      [55, 62, 67, 71, 77], // G7sus/9
    ],
    sparkleNotes: [79, 84, 86, 88, 91],
    filterHz: 2350,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class MonetAmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private delayA: DelayNode | null = null;
  private delayB: DelayNode | null = null;
  private timer: number | null = null;
  private playing = false;
  private atmosphere: AtmosphereMode = 'morning';
  private stepIdx = 0;
  private chordIdx = 0;
  private boundVisHandler: (() => void) | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.connect(ctx.destination);

      // 柔和柔毡低通滤波 + 双轨温暖大厅回声（让合成音听起来像真钢琴与水晶八音盒）
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(SUITES[this.atmosphere].filterHz, ctx.currentTime);
      lp.Q.setValueAtTime(0.7, ctx.currentTime);
      lp.connect(master);

      const delayA = ctx.createDelay(1.0);
      delayA.delayTime.setValueAtTime(0.36, ctx.currentTime);
      const fbA = ctx.createGain();
      fbA.gain.setValueAtTime(0.24, ctx.currentTime);
      const wetLp = ctx.createBiquadFilter();
      wetLp.type = 'lowpass';
      wetLp.frequency.setValueAtTime(1150, ctx.currentTime);
      delayA.connect(wetLp);
      wetLp.connect(fbA);
      fbA.connect(delayA);
      wetLp.connect(master);

      const delayB = ctx.createDelay(1.2);
      delayB.delayTime.setValueAtTime(0.54, ctx.currentTime);
      const fbB = ctx.createGain();
      fbB.gain.setValueAtTime(0.18, ctx.currentTime);
      delayB.connect(fbB);
      fbB.connect(delayB);
      fbB.connect(master);

      lp.connect(delayA);
      lp.connect(delayB);

      this.ctx = ctx;
      this.masterGain = master;
      this.lowpass = lp;
      this.delayA = delayA;
      this.delayB = delayB;
    }
    return this.ctx;
  }

  private playVoice(midi: number, velocity: number, durationSec: number, isSparkle = false) {
    if (!this.ctx || !this.lowpass) return;
    const now = this.ctx.currentTime;
    const freq = midiToFreq(midi);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(velocity, now + (isSparkle ? 0.014 : 0.04));
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    env.connect(this.lowpass);

    // 主音：纯正温暖正弦波
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc1.connect(env);

    // 柔和泛音：八度上轻盈铃音（音乐盒与柔毡琴锤质感）
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(isSparkle ? 0.24 : 0.14, now);
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2.detune.setValueAtTime(isSparkle ? 3 : -2, now);
    osc2.connect(overtoneGain);
    overtoneGain.connect(env);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.08);
    osc2.stop(now + durationSec + 0.08);
  }

  private tick = () => {
    if (!this.playing || document.hidden) return;
    const suite = SUITES[this.atmosphere];
    const chord = suite.chords[this.chordIdx % suite.chords.length];
    const pattern = [0, 2, 1, 3, 4, 2, 3, 1];
    const noteIdx = pattern[this.stepIdx % pattern.length] % chord.length;
    const baseMidi = chord[noteIdx];

    // 每小节第一拍轻弹柔缓低音根音托底
    if (this.stepIdx % 8 === 0) {
      this.playVoice(chord[0] - 12, 0.16, 3.2, false);
    }

    // 主旋律琶音（带自然人性化微弱力度起伏）
    const vel = 0.085 + (this.stepIdx % 4 === 0 ? 0.035 : 0);
    this.playVoice(baseMidi, vel, 2.1, false);

    // 偶尔点缀高音八音盒星光音（每 4 或 6 拍轻点一下，克制空灵）
    if (this.stepIdx % 6 === 3) {
      const sp = suite.sparkleNotes[(this.chordIdx + this.stepIdx) % suite.sparkleNotes.length];
      this.playVoice(sp, this.atmosphere === 'christmas' ? 0.075 : 0.055, 1.8, true);
    }

    this.stepIdx++;
    if (this.stepIdx % 8 === 0) {
      this.chordIdx = (this.chordIdx + 1) % suite.chords.length;
    }

    // 轻微呼吸感弹性节拍（Rubato）
    const jitter = ((this.stepIdx * 17) % 5 - 2) * 14;
    this.timer = window.setTimeout(this.tick, Math.max(360, suite.tempoMs + jitter));
  };

  public setAtmosphere(mode: AtmosphereMode) {
    this.atmosphere = mode;
    if (this.ctx && this.lowpass) {
      this.lowpass.frequency.setTargetAtTime(SUITES[mode].filterHz, this.ctx.currentTime, 0.5);
    }
  }

  public start(): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.playing = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.32, now + 0.8);

    if (!this.boundVisHandler) {
      this.boundVisHandler = () => {
        if (!this.playing || !this.ctx || !this.masterGain) return;
        if (document.hidden) {
          this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
          if (this.timer !== null) {
            window.clearTimeout(this.timer);
            this.timer = null;
          }
        } else {
          this.ctx.resume().catch(() => {});
          this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.3);
          if (this.timer === null) this.tick();
        }
      };
      document.addEventListener('visibilitychange', this.boundVisHandler);
    }

    if (this.timer === null) {
      this.tick();
    }
    return true;
  }

  public stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    }
  }

  public toggle(): boolean {
    if (this.playing) {
      this.stop();
      return false;
    }
    return this.start();
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public dispose() {
    this.stop();
    if (this.boundVisHandler) {
      document.removeEventListener('visibilitychange', this.boundVisHandler);
      this.boundVisHandler = null;
    }
    if (this.delayA) this.delayA.disconnect();
    if (this.delayB) this.delayB.disconnect();
  }
}

export const monetAmbientAudio = new MonetAmbientAudioEngine();
