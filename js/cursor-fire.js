/* Fuego que deja el cursor al moverse por la página. */

const SPRITE_SIZE = 96;
const MAX_PARTICLES = 420;

function makeSprite(stops) {
  const canvas = document.createElement("canvas");
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext("2d");
  const radius = SPRITE_SIZE / 2;
  const gradient = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
  for (const [position, color] of stops) gradient.addColorStop(position, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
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

  const sprites = [
    makeSprite([
      [0, "rgba(255, 252, 235, 1)"],
      [0.3, "rgba(255, 214, 120, 0.95)"],
      [0.65, "rgba(255, 140, 40, 0.5)"],
      [1, "rgba(255, 120, 20, 0)"],
    ]),
    makeSprite([
      [0, "rgba(255, 236, 190, 0.95)"],
      [0.35, "rgba(255, 160, 50, 0.8)"],
      [0.7, "rgba(226, 90, 20, 0.35)"],
      [1, "rgba(226, 90, 20, 0)"],
    ]),
    makeSprite([
      [0, "rgba(255, 190, 110, 0.9)"],
      [0.4, "rgba(226, 70, 30, 0.7)"],
      [1, "rgba(180, 40, 15, 0)"],
    ]),
  ];

  const particles = [];
  let width = 0;
  let height = 0;
  let dpr = 1;
  let raf = 0;
  let previousTime = 0;
  let lastPoint = null;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const spawn = (x, y, dirX, dirY) => {
    if (particles.length >= MAX_PARTICLES) return;
    const spread = (Math.random() - 0.5) * 0.9;
    const angle = Math.atan2(dirY, dirX) + spread;
    const speed = 10 + Math.random() * 34;
    const roll = Math.random();
    particles.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: -Math.cos(angle) * speed,
      vy: -Math.sin(angle) * speed - 16,
      size: 18 + Math.random() * 22,
      life: 300 + Math.random() * 260,
      age: 0,
      seed: Math.random() * Math.PI * 2,
      heat: roll < 0.5 ? 0 : 0.12, // se enfría antes o después
    });
  };

  const tick = (time) => {
    const dt = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0.016;
    previousTime = time;

    // Estela: se desvanece lo pintado en el cuadro anterior.
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.age += dt * 1000;
      if (particle.age >= particle.life) {
        particles.splice(i, 1);
        continue;
      }

      const progress = particle.age / particle.life;
      particle.vx += Math.sin(time / 190 + particle.seed) * 26 * dt;
      particle.vy -= 92 * dt;
      particle.vx *= 1 - 1.6 * dt;
      particle.vy *= 1 - 0.6 * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;

      // La brasa se enfría: blanca al nacer, naranja y roja al final.
      const cooled = Math.min(progress + particle.heat, 1);
      const sprite = cooled < 0.24 ? sprites[0] : cooled < 0.58 ? sprites[1] : sprites[2];
      const size = particle.size * (1 - progress * 0.5);
      ctx.globalAlpha = Math.pow(1 - progress, 1.35) * 0.95;
      ctx.drawImage(sprite, particle.x - size / 2, particle.y - size / 2, size, size);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    if (particles.length) {
      raf = requestAnimationFrame(tick);
    } else {
      // Últimos cuadros para limpiar la estela y parar el bucle.
      ctx.clearRect(0, 0, width, height);
      raf = 0;
      previousTime = 0;
    }
  };

  const onMove = (event) => {
    const point = { x: event.clientX, y: event.clientY };
    if (!lastPoint) {
      lastPoint = point;
      return;
    }

    const dx = point.x - lastPoint.x;
    const dy = point.y - lastPoint.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 3) return;

    const steps = Math.min(Math.ceil(distance / 5), 22);
    for (let i = 1; i <= steps; i += 1) {
      spawn(lastPoint.x + (dx * i) / steps, lastPoint.y + (dy * i) / steps, dx, dy);
    }

    lastPoint = point;
    if (!raf) {
      previousTime = 0;
      raf = requestAnimationFrame(tick);
    }
  };

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onMove, { passive: true });
  // Al salir de la ventana no debe dibujar una estela cruzando la pantalla.
  window.addEventListener("pointerout", (event) => {
    if (!event.relatedTarget) lastPoint = null;
  });
}
