import { isLowQualityPreset } from '../game/performance';
import { PlayerSettings } from '../game/types';

class TacticalAudioSystem {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private currentTrack: 'none' | 'lobby' | 'match' = 'none';
  private settings: Pick<PlayerSettings, 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'uiVolume'> = {
    masterVolume: 0.8,
    musicVolume: 0.45,
    sfxVolume: 0.85,
    uiVolume: 0.7,
  };
  private muted = false;
  private lowEndMode = false;
  private activeVoices = 0;
  private lastRemoteShotMs = 0;
  private lastFootstepMs = 0;
  private noiseBuffers = new Map<number, AudioBuffer>();
  private visibilityBound = false;

  private bindVisibilityListener() {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        if (this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      } else if (!this.muted && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  private getMaxVoices(): number {
    return this.lowEndMode ? 5 : 12;
  }

  private tryReserveVoice(): boolean {
    if (this.activeVoices >= this.getMaxVoices()) return false;
    this.activeVoices += 1;
    return true;
  }

  private attachVoiceRelease(node: AudioScheduledSourceNode) {
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    node.onended = release;
  }

  private getOrCreateNoiseBuffer(durationSec: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const keyMs = Math.round(durationSec * 1000);
    const cached = this.noiseBuffers.get(keyMs);
    if (cached && cached.sampleRate === this.ctx.sampleRate) {
      return cached;
    }
    const bufferSize = Math.max(256, Math.floor(this.ctx.sampleRate * durationSec));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    this.noiseBuffers.set(keyMs, buffer);
    return buffer;
  }

  public unlock() {
    if (typeof window === 'undefined') return;
    this.bindVisibilityListener();
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && (typeof document === 'undefined' || !document.hidden)) {
      this.ctx.resume().catch(() => {});
    }
  }

  public updateSettings(s: PlayerSettings) {
    this.settings = {
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      uiVolume: s.uiVolume,
    };
    this.lowEndMode = isLowQualityPreset(s);
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) this.stopMusic();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private gainFor(channel: 'music' | 'sfx' | 'ui'): number {
    if (this.muted) return 0;
    if (typeof document !== 'undefined' && document.hidden) return 0;
    const base = this.settings.masterVolume;
    if (channel === 'music') return base * this.settings.musicVolume;
    if (channel === 'sfx') return base * this.settings.sfxVolume;
    return base * this.settings.uiVolume;
  }

  public playUiClick(pitchMul = 1) {
    const vol = this.gainFor('ui') * 0.18;
    if (vol <= 0.001) return;
    this.unlock();
    if (!this.ctx || !this.tryReserveVoice()) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    this.attachVoiceRelease(osc);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640 * pitchMul, now);
    osc.frequency.exponentialRampToValueAtTime(920 * pitchMul, now + 0.045);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playGunshot(category: string, isRemote = false) {
    const vol = this.gainFor('sfx') * (isRemote ? 0.14 : 0.34);
    if (vol <= 0.001) return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (isRemote) {
      const minGap = this.lowEndMode ? 160 : 75;
      if (nowPerf - this.lastRemoteShotMs < minGap) return;
      this.lastRemoteShotMs = nowPerf;
    }

    this.unlock();
    if (!this.ctx || !this.tryReserveVoice()) return;

    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    // Shared cached noise burst (zero per-shot buffer allocation)
    const duration = category === 'Sniper' ? 0.24 : category === 'Shotgun' ? 0.2 : 0.11;
    const buffer = this.getOrCreateNoiseBuffer(duration);
    if (!buffer) {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      return;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    this.attachVoiceRelease(noise);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      category === 'Sniper'
        ? 950 * jitter
        : category === 'Shotgun'
        ? 650 * jitter
        : category === 'SMG'
        ? 1650 * jitter
        : 1200 * jitter;
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);

    // Skip sub transient on remote shots in low-end mode to save voice slots
    if (!(this.lowEndMode && isRemote) && this.tryReserveVoice()) {
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      this.attachVoiceRelease(osc);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime((category === 'Sniper' ? 190 : 150) * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      oscGain.gain.setValueAtTime(vol * 0.65, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }

  public playReload() {
    const vol = this.gainFor('sfx') * 0.22;
    if (vol <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [0, 0.25].forEach((offset, i) => {
      if (!this.ctx || !this.tryReserveVoice()) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      this.attachVoiceRelease(osc);
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 0 ? 420 : 680, now + offset);
      g.gain.setValueAtTime(vol, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.065);
    });
  }

  public playFootstep(sprinting: boolean) {
    const vol = this.gainFor('sfx') * (sprinting ? 0.1 : 0.06);
    if (vol <= 0.001) return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minGap = this.lowEndMode ? 240 : 150;
    if (nowPerf - this.lastFootstepMs < minGap) return;
    this.lastFootstepMs = nowPerf;

    this.unlock();
    if (!this.ctx || !this.tryReserveVoice()) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    this.attachVoiceRelease(osc);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.055);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playExplosion() {
    const vol = this.gainFor('sfx') * 0.42;
    if (vol <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.45);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playHitMarker(kill = false) {
    const vol = this.gainFor('sfx') * 0.25;
    if (vol <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kill ? 1180 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(kill ? 1560 : 620, now + 0.07);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playVictory() {
    const vol = this.gainFor('sfx') * 0.28;
    if (vol <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      g.gain.setValueAtTime(vol, now + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.35);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.38);
    });
  }

  public playSpinTick(step = 0) {
    const vol = this.gainFor('ui') * 0.16;
    if (vol <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 520 + (step % 6) * 65;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.035);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playLuckyJackpot(isGrand = true) {
    const vol = this.gainFor('sfx') * (isGrand ? 0.32 : 0.24);
    if (vol <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;

    const notes = isGrand ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [440, 554.37, 659.25];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isGrand ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      g.gain.setValueAtTime(vol, now + i * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.42);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.45);
    });
  }

  public playDefeat() {
    const vol = this.gainFor('sfx') * 0.25;
    if (vol <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;

    const notes = [392, 349.23, 293.66];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      g.gain.setValueAtTime(vol * 0.7, now + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.35);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.38);
    });
  }

  public startMusic(track: 'lobby' | 'match') {
    if (this.currentTrack === track && this.musicTimer !== null) return;
    this.stopMusic();
    this.currentTrack = track;
    if (typeof window === 'undefined') return;

    let step = 0;
    const lobbyScale = [146.83, 174.61, 220.0, 261.63, 220.0, 174.61];
    const matchAmbience = [98.0, 110.0, 130.81, 98.0];

    this.musicTimer = window.setInterval(() => {
      const vol = this.gainFor('music') * (track === 'lobby' ? 0.11 : 0.06);
      if (vol <= 0.001 || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const notes = track === 'lobby' ? lobbyScale : matchAmbience;
      const freq = notes[step % notes.length];
      step++;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = track === 'lobby' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.9);
    }, 950);
  }

  public playWelcomeToWarVoice() {
    if (this.muted) return;
    const vol = this.gainFor('sfx') * 0.32;
    this.unlock();
    if (this.ctx && vol > 0.001) {
      const now = this.ctx.currentTime;
      [110, 164.81, 220].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        g.gain.setValueAtTime(vol * 0.55, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.65);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.7);
      });
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance('Welcome to War!');
        utter.lang = 'en-US';
        utter.rate = 0.92;
        utter.pitch = 0.8;
        utter.volume = Math.min(1, Math.max(0.1, this.settings.masterVolume));
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore headless / unsupported SpeechSynthesis errors
      }
    }
  }

  public playParachuteDeploy() {
    const vol = this.gainFor('sfx') * 0.3;
    if (vol <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.35);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.currentTrack = 'none';
  }
}

export const audioSys = new TacticalAudioSystem();
