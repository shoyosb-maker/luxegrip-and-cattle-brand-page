/* Fuego que sigue al cursor. Un campo de calor de baja resolución sube con
   turbulencia y se pinta con una rampa brasa → ámbar → crema; detrás, unas
   bocanadas de humo y chispas sueltas le dan volumen. */

const MAX_PUFFS = 120;
const MAX_SPARKS = 130;
const LOBE_SIZE = 128;

/* [posición, r, g, b, alfa] — brasa oscura arriba, crema en el núcleo. */
const PALETTE = [
  [0, 0, 0, 0, 0],
  [0.05, 30, 10, 4, 0.34],
  [0.14, 96, 26, 8, 0.58],
  [0.26, 168, 52, 10, 0.78],
  [0.38, 226, 92, 18, 0.9],
  [0.5, 252, 138, 36, 0.95],
  [0.62, 255, 176, 72, 0.97],
  [0.76, 255, 206, 128, 0.99],
  [0.88, 255, 232, 180, 1],
  [1, 255, 250, 236, 1],
];

const BODY_COLOR = "rgba(46, 34, 27, 1)";

const RAMP = (() => {
  const steps = 256;
  const lut = new Uint8ClampedArray(steps * 4);
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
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

function rng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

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

function makeCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = LOBE_SIZE;
  canvas.height = LOBE_SIZE;
  return canvas;
}

/* Racimo de manchas suaves: la silueta de una bocanada de humo. */
function makeLobeShape(seed) {
  const canvas = makeCanvas();
  const ctx = canvas.getContext("2d");
  const random = rng(seed);
  const blobs = 4 + ((random() * 3) | 0);
  for (let i = 0; i < blobs; i += 1) {
    const angle = random() * Math.PI * 2;
    const distance = random() * LOBE_SIZE * 0.19;
    const radius = LOBE_SIZE * (0.13 + random() * 0.19);
    const cx = LOBE_SIZE / 2 + Math.cos(angle) * distance;
    const cy = LOBE_SIZE / 2 + Math.sin(angle) * distance;
    const gradient = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius);
    gradient.addColorStop(0, "rgba(255, 255, 255, 0.85)");
    gradient.addColorStop(0.4, "rgba(255, 255, 255, 0.5)");
    gradient.addColorStop(0.72, "rgba(255, 255, 255, 0.17)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function makeTinted(shape, color) {
  const canvas = makeCanvas();
  const ctx = canvas.getContext("2d");
  ctx.drawImage(shape, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, LOBE_SIZE, LOBE_SIZE);
  return canvas;
}

function makeSparkSprite() {
  const size = 48;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const radius = size / 2;
  const gradient = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
  gradient.addColorStop(0, "rgba(255, 250, 236, 1)");
  gradient.addColorStop(0.3, "rgba(255, 214, 138, 0.85)");
  gradient.addColorStop(0.65, "rgba(255, 146, 44, 0.28)");
  gradient.addColorStop(1, "rgba(255, 130, 30, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function initCursorFire() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(pointer: fine)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "cursor-fire";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d", { alpha: true });

  const heatCanvas = document.createElement("canvas");
  const heatCtx = heatCanvas.getContext("2d", { alpha: true });

  const lobes = [11, 47, 89].map((seed) => makeTinted(makeLobeShape(seed), BODY_COLOR));
  const sparkSprite = makeSparkSprite();

  const puffs = [];
  const sparks = [];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let cell = 5;
  let cols = 0;
  let rows = 0;
  let heat = new Float32Array(0);
  let buffer = new Float32Array(0);
  let swirl = new Float32Array(0);
  let detail = new Float32Array(0);
  let heatImage = null;
  let scroll = 0;
  let heatPeak = 0;
  let raf = 0;
  let lastTime = 0;
  let lastPoint = null;

  const buildSwirl = () => {
    swirl = new Float32Array(cols * rows);
    detail = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const index = y * cols + x;
        swirl[index] = (turbulence(x * 0.075, y * 0.05) - 0.5) * 2;
        // Máscara fina que rompe la llama en lenguas al pintarla.
        detail[index] = 0.35 + turbulence(x * 0.42 + 5, y * 0.3 + 3) * 0.7;
      }
    }
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Celdas de 5 px como mínimo; crecen en pantallas muy grandes para
    // mantener el coste de la simulación acotado.
    cell = Math.max(4, Math.ceil(Math.sqrt((width * height) / 150000)));
    cols = Math.ceil(width / cell) + 2;
    rows = Math.ceil(height / cell) + 2;
    heat = new Float32Array(cols * rows);
    buffer = new Float32Array(cols * rows);
    buildSwirl();
    heatCanvas.width = cols;
    heatCanvas.height = rows;
    heatImage = heatCtx.createImageData(cols, rows);
    puffs.length = 0;
    sparks.length = 0;
    scroll = 0;
    heatPeak = 0;
  };

  const deposit = (px, py, amount, radius) => {
    const cx = Math.round(px / cell);
    const cy = Math.round(py / cell);
    for (let oy = -radius; oy <= radius; oy += 1) {
      const y = cy + oy;
      if (y < 0 || y >= rows) continue;
      for (let ox = -radius; ox <= radius; ox += 1) {
        const x = cx + ox;
        if (x < 0 || x >= cols) continue;
        const distance = Math.sqrt(ox * ox + oy * oy);
        if (distance > radius) continue;
        const falloff = 1 - distance / (radius + 1);
        const index = y * cols + x;
        const value = heat[index] + amount * (0.15 + 0.85 * falloff) * falloff;
        heat[index] = value > 1 ? 1 : value;
        if (heat[index] > heatPeak) heatPeak = heat[index];
      }
    }
  };

  // Varios focos separados: la base se abre en lenguas que luego se funden.
  const injectHeat = (px, py, amount) => {
    const jets = 4;
    for (let i = 0; i < jets; i += 1) {
      deposit(
        px + (Math.random() - 0.5) * 26,
        py + (Math.random() - 0.5) * 18,
        amount * (0.55 + Math.random() * 0.55),
        4,
      );
    }
  };

  const spawnPuff = (x, y) => {
    if (puffs.length >= MAX_PUFFS) return;
    puffs.push({
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 48,
      vy: -(30 + Math.random() * 70),
      size: 28 + Math.random() * 46,
      grow: 50 + Math.random() * 90,
      life: 0.9 + Math.random() * 1.2,
      age: 0,
      alpha: 0.5 + Math.random() * 0.45,
      seed: Math.random() * Math.PI * 2,
      variant: (Math.random() * lobes.length) | 0,
    });
  };

  const spawnSpark = (x, y, dx, dy) => {
    if (sparks.length >= MAX_SPARKS) return;
    sparks.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 16,
      vx: -dx * 0.12 + (Math.random() - 0.5) * 46,
      vy: -dy * 0.12 - (46 + Math.random() * 96),
      life: 0.4 + Math.random() * 0.75,
      age: 0,
      size: 1.8 + Math.random() * 2.6,
      seed: Math.random() * Math.PI * 2,
    });
  };

  // Sube el calor con turbulencia; al ascender se ensancha y se enfría.
  const simulate = (dt) => {
    const cool = Math.exp(-dt);
    const rise = Math.min(0.95, (170 * dt) / cell);
    const keep = 1 - rise;
    scroll = (scroll + dt * 5) % rows;
    const shift = scroll | 0;
    let peak = 0;

    for (let y = 0; y < rows; y += 1) {
      const out = y * cols;
      const below = y + 1 < rows ? out + cols : out;
      const row = ((y + shift) % rows) * cols;
      for (let x = 0; x < cols; x += 1) {
        let sx = x + swirl[row + x] * 1.9;
        if (sx < 0) sx = 0;
        else if (sx > cols - 1) sx = cols - 1;
        const left = sx | 0;
        const right = left + 1 < cols ? left + 1 : left;
        const frac = sx - left;
        const risen = heat[below + left] + (heat[below + right] - heat[below + left]) * frac;
        const l = left > 0 ? left - 1 : left;
        const r = right + 1 < cols ? right + 1 : right;
        // Difusión lateral: la columna se abre en cono mientras asciende.
        const widen = heat[below + l] * 0.26 + risen * 0.48 + heat[below + r] * 0.26;
        const value = (widen * rise + heat[out + x] * keep) * cool;
        buffer[out + x] = value;
        if (value > peak) peak = value;
      }
    }

    const swap = heat;
    heat = buffer;
    buffer = swap;
    return peak;
  };

  const updatePuffs = (dt, seconds) => {
    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const puff = puffs[i];
      puff.age += dt;
      if (puff.age >= puff.life) {
        puffs.splice(i, 1);
        continue;
      }
      puff.vx += Math.sin(seconds * 1.7 + puff.seed + puff.age * 2.2) * 34 * dt;
      puff.vx *= 1 - 0.85 * dt;
      puff.vy *= 1 - 0.35 * dt;
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
    }
  };

  const drawFlames = () => {
    const pixels = heatImage.data;
    const shift = (scroll * 1.7) | 0;
    for (let y = 0; y < rows; y += 1) {
      const from = y * cols;
      const maskRow = ((y + shift) % rows) * cols;
      for (let x = 0; x < cols; x += 1) {
        const i = from + x;
        const p = i * 4;
        const heatHere = heat[i];
        // El núcleo casi no se rompe; las zonas frías se deshilachan.
        const mask = 1 - (1 - detail[maskRow + x]) * (1 - heatHere * 0.82);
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
    heatCtx.putImageData(heatImage, 0, 0);

    ctx.imageSmoothingEnabled = true;
    // Cuerpo sólido: define la forma de la llama y su borde oscuro.
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 0.92;
    ctx.drawImage(heatCanvas, 0, 0, cols * cell, rows * cell);
    // Bloom: el mismo campo, un poco más grande y sumado, para que brille.
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.4;
    const bleed = cell * 1.5;
    ctx.drawImage(heatCanvas, -bleed, -bleed, cols * cell + bleed * 2, rows * cell + bleed * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };

  // Humo detrás de la llama: una masa oscura y suave que se abre al subir.
  const drawSmoke = () => {
    ctx.globalCompositeOperation = "source-over";
    for (const puff of puffs) {
      const progress = puff.age / puff.life;
      const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
      const size = puff.size + puff.grow * puff.age;
      ctx.globalAlpha = puff.alpha * fade * 0.32;
      ctx.drawImage(lobes[puff.variant], puff.x - size / 2, puff.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  };

  const drawSparks = (dt, seconds) => {
    ctx.globalCompositeOperation = "lighter";
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const spark = sparks[i];
      spark.age += dt;
      if (spark.age >= spark.life) {
        sparks.splice(i, 1);
        continue;
      }
      const progress = spark.age / spark.life;
      spark.vx += Math.sin(seconds * 9 + spark.seed) * 60 * dt;
      spark.vx *= 1 - 1.8 * dt;
      spark.vy *= 1 - 0.9 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;

      const size = spark.size * (1 - progress * 0.6) * 4;
      const flicker = 0.65 + 0.35 * Math.sin(seconds * 22 + spark.seed * 5);
      ctx.globalAlpha = Math.pow(1 - progress, 1.4) * flicker;
      ctx.drawImage(sparkSprite, spark.x - size / 2, spark.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };

  const tick = (time) => {
    if (!lastTime) lastTime = time;
    const dt = Math.min((time - lastTime) / 1000, 0.05) || 0.016;
    lastTime = time;
    const seconds = time / 1000;

    const injected = heatPeak;
    heatPeak = 0;
    const peak = Math.max(injected, simulate(dt));
    updatePuffs(dt, seconds);

    ctx.clearRect(0, 0, width, height);
    drawSmoke();
    drawFlames();
    drawSparks(dt, seconds);

    if (peak > 0.02 || puffs.length || sparks.length) {
      raf = requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, width, height);
      raf = 0;
      lastTime = 0;
    }
  };

  const start = () => {
    if (raf) return;
    lastTime = 0;
    raf = requestAnimationFrame(tick);
  };

  const onMove = (event) => {
    const point = { x: event.clientX, y: event.clientY };
    if (!lastPoint) {
      lastPoint = point;
      return;
    }

    const dx = point.x - lastPoint.x;
    const dy = point.y - lastPoint.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < 0.4) {
      lastPoint = point;
      return;
    }

    // La llama crece con la velocidad: al ir despacio queda una candela.
    const amount = Math.min(1, 0.55 + distance / 60);
    const steps = Math.min(Math.ceil(distance / 7), 18);
    for (let i = 1; i <= steps; i += 1) {
      const x = lastPoint.x + (dx * i) / steps;
      const y = lastPoint.y + (dy * i) / steps;
      injectHeat(x, y, amount);
      if (Math.random() < 0.4) spawnPuff(x, y);
      if (Math.random() < 0.4) spawnSpark(x, y, dx, dy);
    }

    lastPoint = point;
    start();
  };

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onMove, { passive: true });
  // Al salir de la ventana no debe dibujar una estela cruzando la pantalla.
  window.addEventListener("pointerout", (event) => {
    if (!event.relatedTarget) lastPoint = null;
  });
}
