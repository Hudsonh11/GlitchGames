import * as pc from 'playcanvas';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [canvas, ctx];
}

function canvasToTexture(
  device: pc.GraphicsDevice,
  canvas: HTMLCanvasElement,
  repeat = true,
  aniso = 8
): pc.Texture {
  const tex = new pc.Texture(device, {
    width: canvas.width,
    height: canvas.height,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    anisotropy: aniso,
  });
  tex.setSource(canvas);
  return tex;
}

/**
 * Generates a realistic golden-afternoon equirectangular sky & sunlit skyline map.
 * Used with PlayCanvas EnvLighting to create real HDR-style IBL reflections on glass & car paint.
 */
export function createEquirectSkyTexture(device: pc.GraphicsDevice): pc.Texture {
  const [canvas, ctx] = makeCanvas(1024, 512);

  // Sky zenith to warm golden horizon to dark urban ground bounce
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#0f2854');
  grad.addColorStop(0.24, '#2560a8');
  grad.addColorStop(0.42, '#73a9db');
  grad.addColorStop(0.49, '#f6d2a4');
  grad.addColorStop(0.51, '#e8a86b');
  grad.addColorStop(0.55, '#474c57');
  grad.addColorStop(0.75, '#2b2f38');
  grad.addColorStop(1.0, '#181a20');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Glowing sun disc + halo for specular highlights in window & car reflections
  const sunX = 270;
  const sunY = 175;
  const sunHalo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  sunHalo.addColorStop(0.0, 'rgba(255, 252, 235, 1.0)');
  sunHalo.addColorStop(0.14, 'rgba(255, 234, 185, 0.92)');
  sunHalo.addColorStop(0.45, 'rgba(255, 190, 120, 0.32)');
  sunHalo.addColorStop(1.0, 'rgba(255, 180, 110, 0.0)');
  ctx.fillStyle = sunHalo;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);

  // Soft sunlit cirrus/cumulus cloud bands
  ctx.fillStyle = 'rgba(255, 248, 238, 0.22)';
  for (let i = 0; i < 36; i++) {
    const cx = ((i * 97) % 1024);
    const cy = 70 + ((i * 43) % 145);
    const rx = 45 + (i % 5) * 24;
    const ry = 10 + (i % 3) * 7;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle distant skyline silhouettes along the horizon for urban glass reflections
  ctx.fillStyle = 'rgba(28, 36, 52, 0.65)';
  for (let x = 0; x < 1024; x += 18) {
    const h = 10 + ((x * 37) % 44);
    ctx.fillRect(x, 260 - h, 14, h + 10);
  }

  return canvasToTexture(device, canvas, false, 4);
}

export function createAsphaltTexture(device: pc.GraphicsDevice): pc.Texture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#262930';
  ctx.fillRect(0, 0, 512, 512);

  // Fine asphalt mineral aggregate noise
  for (let i = 0; i < 16000; i++) {
    const x = (i * 73) % 512;
    const y = ((i * 197) + Math.floor(i / 512) * 31) % 512;
    const v = 30 + (i % 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear tracks
  ctx.fillStyle = 'rgba(12, 14, 18, 0.25)';
  ctx.fillRect(80, 0, 75, 512);
  ctx.fillRect(350, 0, 75, 512);

  // Double amber center road lines
  ctx.fillStyle = '#d99b26';
  ctx.fillRect(247, 0, 6, 512);
  ctx.fillRect(259, 0, 6, 512);

  // Dashed crisp white lane dividers
  ctx.fillStyle = 'rgba(235, 240, 248, 0.85)';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(126, y, 5, 34);
    ctx.fillRect(381, y, 5, 34);
  }

  return canvasToTexture(device, canvas, true, 8);
}

export function createConcreteTexture(device: pc.GraphicsDevice): pc.Texture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#9aa1ab';
  ctx.fillRect(0, 0, 512, 512);

  // Architectural precast concrete panel grid
  ctx.strokeStyle = 'rgba(55, 62, 72, 0.55)';
  ctx.lineWidth = 4;
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 512; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Weathering streaks & grain
  for (let i = 0; i < 9000; i++) {
    const x = (i * 89) % 512;
    const y = (i * 131) % 512;
    const shade = 135 + (i % 40);
    ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 5},0.35)`;
    ctx.fillRect(x, y, 3, 3);
  }

  // Form tie holes
  ctx.fillStyle = 'rgba(42, 48, 56, 0.6)';
  for (let y = 64; y < 512; y += 128) {
    for (let x = 64; x < 512; x += 128) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return canvasToTexture(device, canvas, true, 8);
}

export function createGlassFacadeTexture(device: pc.GraphicsDevice): pc.Texture {
  const [canvas, ctx] = makeCanvas(512, 512);
  // Deep architectural blue-teal curtain wall gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#4f8cb8');
  grad.addColorStop(0.5, '#72b4d9');
  grad.addColorStop(1, '#396b94');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle interior blinds & architectural sheen diagonal
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(240, 0);
  ctx.lineTo(340, 0);
  ctx.lineTo(0, 220);
  ctx.closePath();
  ctx.fill();

  // Dark anodized aluminum mullions
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 502);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  return canvasToTexture(device, canvas, true, 8);
}

export function createBrickTexture(device: pc.GraphicsDevice): pc.Texture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#c5bfb5';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 8;
  const bh = 512 / rows;
  const bw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= cols; c++) {
      const seed = (r * 31 + c * 17) & 31;
      const red = 138 + seed;
      const green = 64 + Math.floor(seed * 0.6);
      const blue = 48 + Math.floor(seed * 0.4);
      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(c * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
    }
  }
  return canvasToTexture(device, canvas, true, 8);
}

export function createHazardSteelTexture(device: pc.GraphicsDevice): pc.Texture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#38414e';
  ctx.fillRect(0, 0, 256, 256);

  // Brushed steel horizontal grain
  for (let y = 0; y < 256; y += 2) {
    const v = 54 + ((y * 19) % 24);
    ctx.fillStyle = `rgb(${v},${v + 6},${v + 14})`;
    ctx.fillRect(0, y, 256, 1);
  }

  // Rivets along flange
  ctx.fillStyle = '#1e2530';
  for (let x = 16; x < 256; x += 32) {
    ctx.beginPath();
    ctx.arc(x, 18, 4, 0, Math.PI * 2);
    ctx.arc(x, 238, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvasToTexture(device, canvas, true, 8);
}

export class DestructionAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  dispose(): void {
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = null;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playExplosion(intensity = 1): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const gainVal = Math.min(0.65, 0.35 * intensity);

    // Sub-bass shockwave thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    oscGain.gain.setValueAtTime(gainVal, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.68);

    // Filtered debris roar noise
    const bufLen = Math.floor(ctx.sampleRate * 0.7);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.65);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(gainVal * 0.85, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  playGlassShatter(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Multi-shard crystalline pings + high-passed crack burst
    for (let i = 0; i < 6; i++) {
      const delay = i * 0.018 + Math.random() * 0.025;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 2200 + Math.random() * 3400;
      osc.frequency.setValueAtTime(baseFreq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.68, now + delay + 0.14);
      g.gain.setValueAtTime(0.09, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.16);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.18);
    }

    const bufLen = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(hp).connect(g).connect(ctx.destination);
    src.start(now);
  }

  playShot(weapon: 'rpg' | 'railgun' | 'mortar' | 'shockwave'): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (weapon === 'railgun') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    } else if (weapon === 'shockwave') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.42);
      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.24);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    }
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  playHeavyImpact(strength: number): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.35, Math.max(0.05, strength * 0.25));
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.18);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }
}