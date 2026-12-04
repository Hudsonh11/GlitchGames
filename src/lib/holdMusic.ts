import { useEffect, useState } from 'react';
import beautifulThings from '@/assets/hold-music/Beautiful_Things.mp3.asset.json';
import billieJean from '@/assets/hold-music/Billie_Jean.mp3.asset.json';
import flowerInAHurricane from '@/assets/hold-music/Flower_In_A_Hurricane.mp3.asset.json';
import iGottaFeeling from '@/assets/hold-music/I_Gotta_Feeling.mp3.asset.json';
import iJustMight from '@/assets/hold-music/I_Just_Might.mp3.asset.json';
import mysticalMagical from '@/assets/hold-music/Mystical_Magical.mp3.asset.json';
import ordinary from '@/assets/hold-music/Ordinary.mp3.asset.json';
import payphone from '@/assets/hold-music/Payphone.mp3.asset.json';
import smoothCriminal from '@/assets/hold-music/Smooth_Criminal.mp3.asset.json';
import theFateOfOphelia from '@/assets/hold-music/The_Fate_of_Ophelia.mp3.asset.json';
import thriller from '@/assets/hold-music/Thriller.mp3.asset.json';
import uptownFunk from '@/assets/hold-music/Uptown_Funk.mp3.asset.json';
import weFoundLove from '@/assets/hold-music/We_Found_Love.mp3.asset.json';

export interface HoldTrack {
  title: string;
  url: string;
}

export const HOLD_MUSIC_TRACKS: readonly HoldTrack[] = [
  { title: 'Beautiful Things', url: beautifulThings.url },
  { title: 'Billie Jean', url: billieJean.url },
  { title: 'Flower In A Hurricane', url: flowerInAHurricane.url },
  { title: 'I Gotta Feeling', url: iGottaFeeling.url },
  { title: 'I Just Might', url: iJustMight.url },
  { title: 'Mystical Magical', url: mysticalMagical.url },
  { title: 'Ordinary', url: ordinary.url },
  { title: 'Payphone', url: payphone.url },
  { title: 'Smooth Criminal', url: smoothCriminal.url },
  { title: 'The Fate of Ophelia', url: theFateOfOphelia.url },
  { title: 'Thriller', url: thriller.url },
  { title: 'Uptown Funk', url: uptownFunk.url },
  { title: 'We Found Love', url: weFoundLove.url },
];

/** Pick a random track, avoiding repeating the previous one back-to-back. */
export function pickRandomTrack(excludeTitle?: string | null, rng: () => number = Math.random): HoldTrack {
  const pool = excludeTitle && HOLD_MUSIC_TRACKS.length > 1
    ? HOLD_MUSIC_TRACKS.filter((t) => t.title !== excludeTitle)
    : HOLD_MUSIC_TRACKS;
  const index = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[index] ?? HOLD_MUSIC_TRACKS[0]!;
}

/** Gentle soft-clipping curve to give hold audio a warm, low-bitrate telephone texture. */
function makeTelephoneDriveCurve(amount = 14): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

/**
 * Plays randomized licensed tracks through an old-school muffled telephone filter chain.
 * Automatically advances to a new random song on end. Returns a cleanup/fade-out function.
 */
export function startRealHoldMusic(onTrackChange: (title: string | null) => void): () => void {
  let stopped = false;
  let errorStreak = 0;
  let currentTitle: string | null = null;

  const audio = new Audio();
  audio.crossOrigin = 'anonymous';
  audio.preload = 'auto';

  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;

  try {
    ctx = new AC();
    const source = ctx.createMediaElementSource(audio);

    // Classic narrowband telephone EQ: cut sub-bass and crisp highs, slight boxy mid boost
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 380;
    highpass.Q.value = 0.85;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 1650;
    lowpass.Q.value = 1.1;

    // Second gentle lowpass slope to deepen the muffled handset roll-off
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 2100;
    muffle.Q.value = 0.7;

    const midPeak = ctx.createBiquadFilter();
    midPeak.type = 'peaking';
    midPeak.frequency.value = 1050;
    midPeak.Q.value = 1.3;
    midPeak.gain.value = 3.5;

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeTelephoneDriveCurve(16);
    shaper.oversample = 'none';

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.18;

    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 0.55);

    source
      .connect(highpass)
      .connect(lowpass)
      .connect(muffle)
      .connect(midPeak)
      .connect(shaper)
      .connect(compressor)
      .connect(masterGain)
      .connect(ctx.destination);
  } catch {
    // Fallback to direct low-volume playback if Web Audio is unavailable
    audio.volume = 0.25;
  }

  const playNext = () => {
    if (stopped) return;
    const track = pickRandomTrack(currentTitle);
    currentTitle = track.title;
    onTrackChange(track.title);
    audio.src = track.url;
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    audio.play().catch(() => {
      // Browser autoplay restriction: retry on next pointer/key interaction if still waiting
      const resumeOnce = () => {
        if (stopped) return;
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
        audio.play().catch(() => {});
      };
      window.addEventListener('pointerdown', resumeOnce, { once: true });
      window.addEventListener('keydown', resumeOnce, { once: true });
    });
  };

  const onEnded = () => {
    errorStreak = 0;
    playNext();
  };

  const onError = () => {
    if (stopped) return;
    errorStreak += 1;
    if (errorStreak < 4) playNext();
  };

  audio.addEventListener('ended', onEnded);
  audio.addEventListener('error', onError);
  playNext();

  return () => {
    if (stopped) return;
    stopped = true;
    audio.removeEventListener('ended', onEnded);
    audio.removeEventListener('error', onError);
    onTrackChange(null);

    const cleanup = () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      ctx?.close().catch(() => {});
    };

    if (ctx && masterGain && ctx.state === 'running') {
      try {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        window.setTimeout(cleanup, 330);
        return;
      } catch {
        // fall through to immediate cleanup
      }
    }
    cleanup();
  };
}

/** React hook that plays muffled randomized hold music while `active` is true and returns the song title. */
export function useHoldMusic(active: boolean): string | null {
  const [nowPlaying, setNowPlaying] = useState<string | null>(null);

  useEffect(() => {
    if (!active) {
      setNowPlaying(null);
      return;
    }
    const stop = startRealHoldMusic(setNowPlaying);
    return () => {
      stop();
    };
  }, [active]);

  return nowPlaying;
}