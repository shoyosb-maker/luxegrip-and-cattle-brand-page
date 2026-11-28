/* Fuego de la transición de la tarjeta. Es la misma idea que el fuego del
   cursor: un campo de calor de baja resolución que sube con turbulencia y se
   pinta con una rampa brasa → ámbar → crema, con humo y chispas. Se dibuja en
   su propio canvas para usarlo como textura sobre un plano del visor. */

const CELL = 4;
const MAX_SMOKE = 90;
const MAX_SPARKS = 70;

const PALETTE = [
  [0, 0, 0, 0, 0],
  [0.05, 30, 10, 4, 0.42],
  [0.14, 96, 26, 8, 0.64],
  [0.26, 168, 52, 10, 0.82],
  [0.38, 226, 92, 18, 0.92],
  [0.5, 252, 138, 36, 0.96],
  [0.62, 255, 176, 72, 0.98],
  [0.76, 255, 206, 128, 1],
  [0.88, 255, 232, 180, 1],
  [1, 255, 250, 236, 1],
];

const RAMP = (() => {
  const lut = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i += 1) {
    const t = i / 255;
    let low = PALETTE[0];
    let high = PALETTE[PALETTE.length - 1];
    for (let s = 1; s < PALETTE.length; s += 1) {
      if (t <= PALETTE[s][0]) {
        low = PALETTE[s - 1];
        high = PALETTE[s];
        break;
      }
    }
    const span = high[0] - low[0] || 1;
    const k = Math.min(1, Math.max(0, (t - low[0]) / span));
    const offset = i * 4;
    lut[offset] = low[1] + (high[1] - low[1]) * k;
    lut[offset + 1] = low[2] + (high[2] - low[2]) * k;
    lut[offset + 2] = low[3] + (high[3] - low[3]) * k;
    lut[offset + 3] = (low[4] + (high[4] - low[4]) * k) * 255;
  }
  return lut;
})();

function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

function turbulence(x, y) {
  return (
    valueNoise(x, y) * 0.52 +
    valueNoise(x * 2.3 + 37, y * 2.3 + 11) * 0.28 +
    valueNoise(x * 4.7 + 91, y * 4.7 + 53) * 0.2
  );
}

function makeBlob(size, stops) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const radius = size / 2;
  const gradient = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
  for (const [position, color] of stops) gradient.addColorStop(position, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export class CardFire {
  constructor(size = 512) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = size;
    this.canvas.height = size;
    this.ctx = this.canvas.getContext("2d");
    this.size = size;
    this.cols = Math.ceil(size / CELL) + 2;
    this.rows = Math.ceil(size / CELL) + 2;
    this.heat = new Float32Array(this.cols * this.rows);
    this.buffer = new Float32Array(this.cols * this.rows);
    this.swirl = new Float32Array(this.cols * this.rows);
    this.detail = new Float32Array(this.cols * this.rows);
    this._buildFields();

    this.heatCanvas = document.createElement("canvas");
    this.heatCanvas.width = this.cols;
    this.heatCanvas.height = this.rows;
    this.heatCtx = this.heatCanvas.getContext("2d");
    this.heatImage = this.heatCtx.createImageData(this.cols, this.rows);

    this.smokeSprite = makeBlob(160, [
      [0, "rgba(38, 30, 26, 0.9)"],
      [0.45, "rgba(44, 35, 30, 0.45)"],
      [1, "rgba(48, 38, 32, 0)"],
    ]);
    this.litSprite = makeBlob(160, [
      [0, "rgba(150, 120, 98, 0.6)"],
      [0.45, "rgba(120, 96, 78, 0.28)"],
      [1, "rgba(110, 88, 72, 0)"],
    ]);
    this.sparkSprite = makeBlob(48, [
      [0, "rgba(255, 250, 236, 1)"],
      [0.32, "rgba(255, 212, 132, 0.85)"],
      [0.68, "rgba(255, 146, 44, 0.25)"],
      [1, "rgba(255, 130, 30, 0)"],
    ]);

    this.smoke = [];
    this.sparks = [];
    this.emitters = [];
    this.time = 0;
    this.duration = 0;
    this.scroll = 0;
    this.active = false;
    this.done = true;
  }

  _buildFields() {
    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.cols; x += 1) {
        const index = y * this.cols + x;
        this.swirl[index] = (turbulence(x * 0.075, y * 0.05) - 0.5) * 2;
        this.detail[index] = 0.35 + turbulence(x * 0.42 + 5, y * 0.3 + 3) * 0.7;
      }
    }
  }

  /**
   * Enciende el fuego. Las fracciones son 0..1 dentro del canvas, medidas
   * desde la izquierda y desde abajo, y describen el borde de la tarjeta.
   */
  ignite({ left, right, bottom, cardHeight, duration = 2.7 }) {
    this.emitters.length = 0;
    const width = right - left;
    const bottomPx = this.size * (1 - bottom);
    const sideHeight = this.size * cardHeight * 0.32;

    const base = 12;
    for (let i = 0; i < base; i += 1) {
      const t = (i + 0.5) / base;
      this.emitters.push({
        x: this.size * (left + width * t),
        y: bottomPx - 2,
        delay: Math.abs(t - 0.5) * 0.22,
        strength: 0.28 + Math.random() * 0.72,
      });
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i += 1) {
        const t = i / 3;
        this.emitters.push({
          x: this.size * (side < 0 ? left : right),
          y: bottomPx - sideHeight * t,
          delay: 0.14 + t * 0.3,
          strength: 0.1 + Math.random() * 0.14,
        });
      }
    }

    this.time = 0;
    this.duration = duration;
    this.active = true;
    this.done = false;
    this.heat.fill(0);
    this.smoke.length = 0;
    this.sparks.length = 0;
  }

  _deposit(px, py, amount) {
    const cx = Math.round(px / CELL);
    const cy = Math.round(py / CELL);
    const radius = 3;
    for (let oy = -radius; oy <= radius; oy += 1) {
      const y = cy + oy;
      if (y < 0 || y >= this.rows) continue;
      for (let ox = -radius; ox <= radius; ox += 1) {
        const x = cx + ox;
        if (x < 0 || x >= this.cols) continue;
        const distance = Math.sqrt(ox * ox + oy * oy);
        if (distance > radius) continue;
        const falloff = 1 - distance / (radius + 1);
        const index = y * this.cols + x;
        const value = this.heat[index] + amount * (0.2 + 0.8 * falloff) * falloff;
        this.heat[index] = value > 1 ? 1 : value;
      }
    }
  }

  _simulate(dt) {
    const cool = Math.exp(-2.35 * dt);
    const rise = Math.min(0.95, (132 * dt) / CELL);
    const keep = 1 - rise;
    this.scroll = (this.scroll + dt * 5) % this.rows;
    const shift = this.scroll | 0;

    for (let y = 0; y < this.rows; y += 1) {
      const out = y * this.cols;
      const below = y + 1 < this.rows ? out + this.cols : out;
      const row = ((y + shift) % this.rows) * this.cols;
      for (let x = 0; x < this.cols; x += 1) {
        let sx = x + this.swirl[row + x] * 2.9;
        if (sx < 0) sx = 0;
        else if (sx > this.cols - 1) sx = this.cols - 1;
        const left = sx | 0;
        const right = left + 1 < this.cols ? left + 1 : left;
        const frac = sx - left;
        const risen = this.heat[below + left] + (this.heat[below + right] - this.heat[below + left]) * frac;
        const l = left > 0 ? left - 1 : left;
        const r = right + 1 < this.cols ? right + 1 : right;
        const widen = this.heat[below + l] * 0.26 + risen * 0.48 + this.heat[below + r] * 0.26;
        this.buffer[out + x] = (widen * rise + this.heat[out + x] * keep) * cool;
      }
    }

    const swap = this.heat;
    this.heat = this.buffer;
    this.buffer = swap;
  }

  _drawFlames() {
    const pixels = this.heatImage.data;
    const shift = (this.scroll * 1.7) | 0;
    for (let y = 0; y < this.rows; y += 1) {
      const from = y * this.cols;
      const maskRow = ((y + shift) % this.rows) * this.cols;
      for (let x = 0; x < this.cols; x += 1) {
        const i = from + x;
        const p = i * 4;
        const heatHere = this.heat[i];
        const mask = 1 - (1 - this.detail[maskRow + x]) * (1 - heatHere * 0.82);
        const value = heatHere * mask;
        if (value < 0.015) {
          pixels[p + 3] = 0;
          continue;
        }
        const offset = ((value > 0.999 ? 255 : (value * 256) | 0) * 4) | 0;
        pixels[p] = RAMP[offset];
        pixels[p + 1] = RAMP[offset + 1];
        pixels[p + 2] = RAMP[offset + 2];
        pixels[p + 3] = RAMP[offset + 3];
      }
    }
    this.heatCtx.putImageData(this.heatImage, 0, 0);

    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 0.94;
    ctx.drawImage(this.heatCanvas, 0, 0, this.size, this.size);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.4;
    const bleed = CELL * 2;
    ctx.drawImage(this.heatCanvas, -bleed, -bleed, this.size + bleed * 2, this.size + bleed * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  _spawnSmoke(x, y, strong) {
    if (this.smoke.length >= MAX_SMOKE) return;
    this.smoke.push({
      x: x + (Math.random() - 0.5) * 26,
      y: y - Math.random() * 10,
      vx: (Math.random() - 0.5) * 22,
      vy: -(26 + Math.random() * 46),
      size: 16 + Math.random() * 22,
      grow: 26 + Math.random() * 40,
      life: 1.2 + Math.random() * 1.2,
      age: 0,
      alpha: (strong ? 0.1 : 0.06) + Math.random() * 0.06,
      seed: Math.random() * Math.PI * 2,
      lit: Math.random() < 0.3,
    });
  }

  _spawnSpark(x, y) {
    if (this.sparks.length >= MAX_SPARKS) return;
    this.sparks.push({
      x: x + (Math.random() - 0.5) * 20,
      y,
      vx: (Math.random() - 0.5) * 44,
      vy: -(60 + Math.random() * 90),
      life: 0.4 + Math.random() * 0.7,
      age: 0,
      size: 1.6 + Math.random() * 2.2,
      seed: Math.random() * Math.PI * 2,
    });
  }

  _drawSmoke(dt, seconds) {
    const ctx = this.ctx;
    for (let i = this.smoke.length - 1; i >= 0; i -= 1) {
      const puff = this.smoke[i];
      puff.age += dt;
      if (puff.age >= puff.life) {
        this.smoke.splice(i, 1);
        continue;
      }
      const progress = puff.age / puff.life;
      puff.vx += Math.sin(seconds * 1.6 + puff.seed + puff.age * 2.4) * 30 * dt;
      puff.vx *= 1 - 1.2 * dt;
      puff.vy *= 1 - 0.4 * dt;
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;

      const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
      const size = puff.size + puff.grow * puff.age;
      ctx.globalAlpha = puff.alpha * fade;
      ctx.drawImage(puff.lit ? this.litSprite : this.smokeSprite, puff.x - size / 2, puff.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  _drawSparks(dt, seconds) {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = "lighter";
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const spark = this.sparks[i];
      spark.age += dt;
      if (spark.age >= spark.life) {
        this.sparks.splice(i, 1);
        continue;
      }
      const progress = spark.age / spark.life;
      spark.vx += Math.sin(seconds * 9 + spark.seed) * 60 * dt;
      spark.vx *= 1 - 1.8 * dt;
      spark.vy *= 1 - 0.9 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;

      const size = spark.size * (1 - progress * 0.6) * 4;
      const flicker = 0.6 + 0.4 * Math.sin(seconds * 22 + spark.seed * 5);
      ctx.globalAlpha = Math.pow(1 - progress, 1.4) * flicker;
      ctx.drawImage(this.sparkSprite, spark.x - size / 2, spark.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /** Difumina los bordes del canvas para que el plano no se note. */
  _maskEdges() {
    const ctx = this.ctx;
    const size = this.size;
    ctx.globalCompositeOperation = "destination-in";
    ctx.save();
    ctx.translate(size * 0.5, size * 0.66);
    ctx.scale(1, 0.82);
    const gradient = ctx.createRadialGradient(0, 0, size * 0.16, 0, 0, size * 0.52);
    gradient.addColorStop(0, "rgba(0, 0, 0, 1)");
    gradient.addColorStop(0.72, "rgba(0, 0, 0, 1)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(-size, -size, size * 3, size * 3);
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";
  }

  /** Devuelve true mientras haya algo que dibujar. */
  update(dt) {
    if (this.done) return false;
    this.time += dt;

    const remaining = this.duration - this.time;
    const strength = remaining > 0 ? Math.min(1, this.time / 0.14) * Math.min(1, Math.max(0, remaining / 0.6)) : 0;
    const seconds = this.time;

    if (strength > 0) {
      for (const emitter of this.emitters) {
        if (this.time < emitter.delay) continue;
        const flicker = 0.7 + Math.random() * 0.5;
        this._deposit(emitter.x, emitter.y, 0.42 * emitter.strength * strength * flicker);
        if (Math.random() < 0.05 * strength) this._spawnSmoke(emitter.x, emitter.y, false);
        if (Math.random() < 0.03 * strength) this._spawnSpark(emitter.x, emitter.y);
      }
      // Humo que sube desde el frente de fuego.
      if (Math.random() < 0.5 * strength) {
        const emitter = this.emitters[(Math.random() * this.emitters.length) | 0];
        this._spawnSmoke(emitter.x, emitter.y, true);
      }
    }

    this._simulate(dt);

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.size, this.size);
    this._drawSmoke(dt, seconds);
    this._drawFlames();
    this._drawSparks(dt, seconds);
    this._maskEdges();


    if (strength <= 0 && this.smoke.length === 0 && this.sparks.length === 0) {
      let maxHeat = 0;
      for (let i = 0; i < this.heat.length; i += 1) {
        if (this.heat[i] > maxHeat) maxHeat = this.heat[i];
      }
      if (maxHeat < 0.02) {
        this.done = true;
        this.active = false;
        ctx.clearRect(0, 0, this.size, this.size);
        return false;
      }
    }
    return true;
  }
}
