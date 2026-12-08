import type { AtmosphereMode } from '../types';

/**
 * 纸花匣 · 公有领域（Public Domain / 100% 可商用无版权）真钢琴名曲配乐引擎
 * - 晨雾 / 落日：埃里克·萨蒂《吉诺佩蒂第一号》（Erik Satie - Gymnopédie No. 1，Musopen Public Domain 录音）
 * - 暮夜 / 圣诞：克劳德·德彪西《月光》（Claude Debussy - Clair de Lune，Laurens Goedhart Public Domain 录音）
 * - 默认 preload="none"：用户不点播放时下载 0 字节，绝不拖慢首屏加载；切换后台自动暂停省电。
 */

export interface BgmTrackMeta {
  id: 'satie' | 'debussy';
  src: string;
  label: string;
}

const TRACKS: Record<'satie' | 'debussy', BgmTrackMeta> = {
  satie: {
    id: 'satie',
    src: '/audio/satie-gymnopedie1.mp3',
    label: '萨蒂《吉诺佩蒂第一号》· 真实钢琴（公版可商用）',
  },
  debussy: {
    id: 'debussy',
    src: '/audio/debussy-clair-de-lune.mp3',
    label: '德彪西《月光》· 真实钢琴（公版可商用）',
  },
};

function trackForAtmosphere(mode: AtmosphereMode): BgmTrackMeta {
  return mode === 'dusk' || mode === 'christmas' ? TRACKS.debussy : TRACKS.satie;
}

class MonetPianoBgmPlayer {
  private audio: HTMLAudioElement | null = null;
  private playing = false;
  private atmosphere: AtmosphereMode = 'morning';
  private activeTrackId: 'satie' | 'debussy' | null = null;
  private fadeTimer: number | null = null;
  private boundVisHandler: (() => void) | null = null;
  private readonly targetVolume = 0.56;

  private clearFade() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private fadeVolume(to: number, durationMs: number, onDone?: () => void) {
    if (!this.audio) {
      onDone?.();
      return;
    }
    this.clearFade();
    const audio = this.audio;
    const from = audio.volume;
    const steps = Math.max(1, Math.round(durationMs / 40));
    let i = 0;
    this.fadeTimer = window.setInterval(() => {
      i++;
      const t = Math.min(1, i / steps);
      audio.volume = Math.max(0, Math.min(1, from + (to - from) * t));
      if (t >= 1) {
        this.clearFade();
        onDone?.();
      }
    }, 40);
  }

  private ensureAudio(track: BgmTrackMeta): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'none';
      el.volume = 0;
      this.audio = el;
    }
    if (this.activeTrackId !== track.id) {
      this.audio.src = track.src;
      this.activeTrackId = track.id;
    }
    return this.audio;
  }

  public getCurrentTrack(): BgmTrackMeta {
    return trackForAtmosphere(this.atmosphere);
  }

  public setAtmosphere(mode: AtmosphereMode) {
    this.atmosphere = mode;
    if (!this.playing) return;
    const nextTrack = trackForAtmosphere(mode);
    if (this.activeTrackId === nextTrack.id) return;
    // 复用同一个已解锁的 HTMLAudioElement 同步切换曲目，兼容 iOS Safari / 微信 / 支付宝内置浏览器
    this.clearFade();
    const el = this.ensureAudio(nextTrack);
    if (!el) return;
    try {
      el.volume = 0;
    } catch {
      // iOS Safari volume 只读时安全忽略
    }
    el.play()
      .then(() => {
        if (this.playing) {
          this.fadeVolume(this.targetVolume, 700);
        }
      })
      .catch(() => {});
  }

  public start(): boolean {
    const track = trackForAtmosphere(this.atmosphere);
    const el = this.ensureAudio(track);
    if (!el) return false;
    this.playing = true;
    el.volume = 0;
    el.play()
      .then(() => {
        if (this.playing) {
          this.fadeVolume(this.targetVolume, 750);
        }
      })
      .catch(() => {
        this.playing = false;
      });

    if (!this.boundVisHandler) {
      this.boundVisHandler = () => {
        if (!this.audio || !this.playing) return;
        if (document.hidden) {
          this.clearFade();
          this.audio.pause();
        } else {
          this.audio.volume = 0;
          this.audio
            .play()
            .then(() => this.fadeVolume(this.targetVolume, 500))
            .catch(() => {});
        }
      };
      document.addEventListener('visibilitychange', this.boundVisHandler);
    }
    return true;
  }

  public stop() {
    this.playing = false;
    if (!this.audio) return;
    const el = this.audio;
    this.fadeVolume(0, 280, () => {
      if (!this.playing) el.pause();
    });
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
}

export const monetAmbientAudio = new MonetPianoBgmPlayer();
