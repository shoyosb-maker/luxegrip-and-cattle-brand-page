import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const TAU = Math.PI * 2;
const TARGET_HEIGHT = 1.55;
const POSTER_URL = "assets/img/escena/cuadro-wildwest.jpg";
const FRAME_ART_URL = "assets/img/escena/card-marco.jpg";
const WINDOW_ART_URL = "assets/img/escena/card-fondo.jpg";

/* Levitación de las tarjetas: se elevan un poco del suelo y flotan. */
const CARD_HOVER = 0.05;
const CARD_RISE = 0.14;
const CARD_BOB = 0.012;

/* ------------------------------------------------------------------
   Materiales
   ------------------------------------------------------------------ */
const physical = (params) => new THREE.MeshPhysicalMaterial(params);

const MAT = {
  gold: () =>
    physical({
      color: 0xd9b577,
      metalness: 1,
      roughness: 0.24,
      clearcoat: 0.45,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1.35,
    }),
  goldPolished: () =>
    physical({
      color: 0xe7c98d,
      metalness: 1,
      roughness: 0.1,
      envMapIntensity: 1.6,
    }),
  onyx: () =>
    physical({
      color: 0x15141a,
      metalness: 0.5,
      roughness: 0.32,
      clearcoat: 0.85,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1,
    }),
  leather: () =>
    physical({
      color: 0x1d1a20,
      metalness: 0.08,
      roughness: 0.62,
      sheen: 0.5,
      sheenColor: new THREE.Color(0x6a5238),
      clearcoat: 0.3,
      envMapIntensity: 0.85,
    }),
  marble: () =>
    physical({
      color: 0xf2ece0,
      metalness: 0.02,
      roughness: 0.42,
      clearcoat: 0.35,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xffffff),
      envMapIntensity: 1,
    }),
  ivory: () =>
    physical({
      color: 0xe9e0cf,
      metalness: 0,
      roughness: 0.55,
      envMapIntensity: 0.9,
    }),
  glass: () =>
    physical({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.06,
      transmission: 1,
      thickness: 0.7,
      ior: 1.5,
      transparent: true,
      envMapIntensity: 1.4,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    }),
  crystal: () =>
    physical({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.02,
      transmission: 1,
      thickness: 0.5,
      ior: 2.1,
      transparent: true,
      envMapIntensity: 1.9,
    }),
  liquid: () =>
    physical({
      color: 0xd9a94f,
      metalness: 0.25,
      roughness: 0.15,
      transparent: true,
      opacity: 0.72,
      envMapIntensity: 1.2,
    }),
  smoke: () =>
    physical({
      color: 0x0e0d12,
      metalness: 0.25,
      roughness: 0.08,
      transparent: true,
      opacity: 0.62,
      envMapIntensity: 1.5,
    }),
  steel: () =>
    physical({
      color: 0x9aa0a8,
      metalness: 1,
      roughness: 0.3,
      envMapIntensity: 1.3,
    }),
  wood: () =>
    physical({
      color: 0x4a2f1d,
      metalness: 0,
      roughness: 0.62,
      sheen: 0.4,
      sheenColor: new THREE.Color(0x8a5a2b),
      clearcoat: 0.25,
      envMapIntensity: 0.8,
    }),
  pearl: () =>
    physical({
      color: 0xf3ecdf,
      metalness: 0.15,
      roughness: 0.16,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      iridescence: 0.35,
      envMapIntensity: 1.2,
    }),
  amber: () =>
    physical({
      color: 0xdf9a2e,
      metalness: 0.1,
      roughness: 0.34,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
      sheen: 0.5,
      sheenColor: new THREE.Color(0xffd28a),
      envMapIntensity: 1.1,
    }),
};

function mesh(geometry, material, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------
   Presets procedurales (demostración mientras no hay GLB)
   ------------------------------------------------------------------ */

const PRESETS = {
  brand() {
    const group = new THREE.Group();
    group.add(mesh(new THREE.BoxGeometry(0.74, 0.72, 0.05), MAT.steel(), { y: 0.36 }));
    group.add(mesh(new THREE.BoxGeometry(0.1, 0.5, 0.064), MAT.gold(), { x: -0.13, y: 0.4 }));
    group.add(mesh(new THREE.BoxGeometry(0.38, 0.1, 0.064), MAT.gold(), { x: 0.03, y: 0.19 }));
    group.add(mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.82, 32), MAT.steel(), { y: 1.13 }));
    group.add(mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.12, 32), MAT.gold(), { y: 1.58 }));
    const handle = mesh(new THREE.CylinderGeometry(0.08, 0.062, 0.44, 32), MAT.wood(), { y: 1.84 });
    handle.rotation.z = 0.03;
    group.add(handle);
    group.rotation.z = -0.05;
    return group;
  },

  grip() {
    const group = new THREE.Group();
    for (const side of [1, -1]) {
      const z = 0.085 * side;
      const panel = mesh(new THREE.BoxGeometry(0.34, 0.66, 0.11), MAT.wood(), { y: 0.9, z, rz: -0.09 });
      panel.rotation.x = side * 0.05;
      group.add(panel);
      group.add(
        mesh(new THREE.BoxGeometry(0.26, 0.5, 0.012), MAT.gold(), {
          y: 0.92,
          z: z + 0.056 * side,
          rz: -0.09,
        })
      );
      group.add(
        mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.022, 40), MAT.pearl(), {
          y: 1.12,
          z: z + 0.064 * side,
          rx: Math.PI / 2,
          rz: -0.09,
        })
      );
      group.add(
        mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 20), MAT.steel(), {
          y: 0.66,
          z: z + 0.062 * side,
          rx: Math.PI / 2,
        })
      );
    }
    return group;
  },

  buckle() {
    const group = new THREE.Group();
    const frame = mesh(new THREE.TorusGeometry(0.52, 0.075, 28, 140), MAT.gold(), { y: 0.82 });
    frame.scale.set(1, 0.78, 1);
    group.add(frame);

    const inner = mesh(new THREE.TorusGeometry(0.42, 0.026, 20, 120), MAT.steel(), { y: 0.82, z: 0.012 });
    inner.scale.set(1, 0.78, 1);
    group.add(inner);

    group.add(
      mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 48), MAT.gold(), { y: 0.82, z: 0.02, rx: Math.PI / 2 })
    );
    group.add(mesh(new THREE.TorusGeometry(0.105, 0.018, 16, 64), MAT.pearl(), { y: 0.82, z: 0.05 }));
    group.add(mesh(new THREE.BoxGeometry(1.02, 0.045, 0.04), MAT.steel(), { y: 0.82, z: -0.09 }));
    return group;
  },

  tag() {
    const group = new THREE.Group();
    group.add(mesh(new THREE.BoxGeometry(0.44, 0.52, 0.028), MAT.amber(), { y: 0.6 }));
    group.add(mesh(new THREE.BoxGeometry(0.15, 0.2, 0.028), MAT.amber(), { y: 0.96 }));
    const pin = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.34, 16), MAT.steel(), { y: 1.2, rz: 0.28 });
    group.add(pin);
    group.add(mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 20), MAT.steel(), { y: 1.35, x: -0.05 }));
    group.add(mesh(new THREE.BoxGeometry(0.26, 0.035, 0.004), MAT.onyx(), { y: 0.74, z: 0.016 }));
    group.add(mesh(new THREE.BoxGeometry(0.2, 0.026, 0.004), MAT.onyx(), { y: 0.66, z: 0.016 }));
    group.add(mesh(new THREE.BoxGeometry(0.24, 0.026, 0.004), MAT.onyx(), { y: 0.58, z: 0.016 }));
    return group;
  },
};

/* ------------------------------------------------------------------
   Utilidades
   ------------------------------------------------------------------ */
function disposeObject(root) {
  root.traverse((node) => {
    if (node.geometry) node.geometry.dispose();
    const materials = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
    for (const material of materials) {
      for (const key of Object.keys(material)) {
        const value = material[key];
        // Las texturas compartidas (arte de la tarjeta) sobreviven al cambio de pieza.
        if (value && value.isTexture && !(value.userData && value.userData.shared)) value.dispose();
      }
      material.dispose();
    }
  });
}

function softShadowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(0,0,0,0.86)");
  gradient.addColorStop(0.3, "rgba(0,0,0,0.5)");
  gradient.addColorStop(0.62, "rgba(0,0,0,0.16)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* Halo cálido detrás de las piezas-foto para que se despeguen del fondo. */
function glowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(201, 164, 92, 0.30)");
  gradient.addColorStop(0.45, "rgba(201, 164, 92, 0.12)");
  gradient.addColorStop(1, "rgba(201, 164, 92, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ------------------------------------------------------------------
   Tarjeta de exhibición: arte ornamental del frente
   ------------------------------------------------------------------ */
const CARD = {
  ratio: 3.5 / 2.5,
  width: 1024,
  height: 1434,
  frame: 0.088, // ancho del marco respecto al ancho de la tarjeta
  corner: 0.05, // radio de las esquinas
  windowTop: 0.075,
  windowBottom: 0.8, // por debajo queda la placa del nombre
};

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function metalGradient(ctx, x0, y0, x1, y1) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  gradient.addColorStop(0, "#fbf0dd");
  gradient.addColorStop(0.24, "#cda978");
  gradient.addColorStop(0.48, "#7d5f3c");
  gradient.addColorStop(0.68, "#e6cda6");
  gradient.addColorStop(1, "#9b7850");
  return gradient;
}

/* Estrella de cuatro puntas: el motivo de las espuelas western. */
function sparkle(ctx, cx, cy, r, color = "rgba(250, 238, 216, 0.9)") {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  for (const scale of [1, 0.52]) {
    const len = r * scale;
    const waist = len * 0.2;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.quadraticCurveTo(waist, -waist, len, 0);
    ctx.quadraticCurveTo(waist, waist, 0, len);
    ctx.quadraticCurveTo(-waist, waist, -len, 0);
    ctx.quadraticCurveTo(-waist, -waist, 0, -len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/* Dibuja una imagen cubriendo el área (como background-size: cover).
   biasY: -1 muestra la parte alta del original, +1 la baja. */
function drawCover(ctx, image, width, height, biasY = 0) {
  const scale = Math.max(width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  const x = (width - drawWidth) / 2;
  const y = (height - drawHeight) / 2 + ((drawHeight - height) / 2) * biasY;
  ctx.drawImage(image, x, y, drawWidth, drawHeight);
}

/* Frente de la tarjeta: la obra del marco, filigrana metálica y ventana recortada. */
function cardArtTexture(artImage) {
  if (cardArtTexture.cache) return cardArtTexture.cache;

  const W = CARD.width;
  const H = CARD.height;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const outerRadius = W * CARD.corner;
  const band = W * CARD.frame;
  const winX = band;
  const winY = H * CARD.windowTop;
  const winW = W - band * 2;
  const winH = H * CARD.windowBottom - winY;
  const winRadius = band * 0.5;

  ctx.save();
  roundRectPath(ctx, 0, 0, W, H, outerRadius);
  ctx.clip();

  // Cuerpo de cuero oscuro con vetas (respaldo si falta la obra).
  const body = ctx.createLinearGradient(0, 0, W * 0.4, H);
  body.addColorStop(0, "#2f1417");
  body.addColorStop(0.45, "#190c0e");
  body.addColorStop(0.78, "#110708");
  body.addColorStop(1, "#230f11");
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, W, H);

  // El marco: la obra recortada a la tarjeta.
  if (artImage) {
    // Un poco más de luz y saturación para que el arte se lea en la banda.
    ctx.filter = "brightness(1.42) contrast(1.08) saturate(1.15)";
    drawCover(ctx, artImage, W, H, -0.32);
    ctx.filter = "none";
    // Velo tenue: sube el contraste del metal sin apagar la obra.
    const veil = ctx.createLinearGradient(0, 0, W * 0.6, H);
    veil.addColorStop(0, "rgba(12, 5, 7, 0.12)");
    veil.addColorStop(0.5, "rgba(9, 4, 6, 0.24)");
    veil.addColorStop(1, "rgba(6, 3, 5, 0.34)");
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.globalAlpha = 0.07;
  for (let i = 0; i < 320; i += 1) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const length = 24 + Math.random() * 110;
    ctx.strokeStyle = Math.random() > 0.5 ? "#7a4340" : "#080405";
    ctx.lineWidth = 0.6 + Math.random() * 1.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y + (Math.random() - 0.5) * 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Brillo de luz sobre la cartulina y viñeta.
  const sheen = ctx.createRadialGradient(W * 0.24, H * 0.1, W * 0.04, W * 0.3, H * 0.12, H * 0.95);
  sheen.addColorStop(0, "rgba(255, 227, 194, 0.17)");
  sheen.addColorStop(0.42, "rgba(255, 214, 172, 0.05)");
  sheen.addColorStop(1, "rgba(0, 0, 0, 0.3)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // Bisel exterior.
  ctx.lineWidth = 6;
  ctx.strokeStyle = metalGradient(ctx, 0, 0, W, H);
  roundRectPath(ctx, 3, 3, W - 6, H - 6, outerRadius - 3);
  ctx.stroke();

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = "rgba(250, 236, 212, 0.62)";
  roundRectPath(ctx, 15, 15, W - 30, H - 30, outerRadius - 13);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(120, 74, 52, 0.85)";
  roundRectPath(ctx, 25, 25, W - 50, H - 50, outerRadius - 22);
  ctx.stroke();

  // Filigrana: arcos sutiles en las esquinas del marco.
  ctx.strokeStyle = "rgba(232, 213, 182, 0.42)";
  ctx.lineWidth = 3.4;
  const flourish = (sx, sy, ox, oy) => {
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.quadraticCurveTo(ox + sx * band * 3.4, oy + sy * band * 0.2, ox + sx * band * 1.1, oy + sy * band * 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + sx * band * 0.42, oy + sy * band * 2.5, band * 0.2, 0, TAU);
    ctx.stroke();
  };
  flourish(1, 1, band * 0.9, band * 0.9);
  flourish(-1, 1, W - band * 0.9, band * 0.9);
  flourish(1, -1, band * 0.9, H * CARD.windowBottom - band * 0.1);
  flourish(-1, -1, W - band * 0.9, H * CARD.windowBottom - band * 0.1);

  // Título grabado en la banda superior.
  const topShade = ctx.createLinearGradient(0, 0, 0, band * 1.7);
  topShade.addColorStop(0, "rgba(8, 4, 5, 0.7)");
  topShade.addColorStop(1, "rgba(8, 4, 5, 0)");
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, W, band * 1.7);

  ctx.save();
  ctx.fillStyle = "rgba(243, 228, 205, 0.82)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if ("letterSpacing" in ctx) ctx.letterSpacing = "10px";
  ctx.font = '600 30px "Cormorant Garamond", Georgia, serif';
  ctx.fillText("LUXE GRIP", W / 2, band * 0.62);
  ctx.restore();

  // Ventana: sombra interior + filete metálico.
  ctx.lineWidth = 30;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
  roundRectPath(ctx, winX - 15, winY - 15, winW + 30, winH + 30, winRadius + 15);
  ctx.stroke();

  ctx.lineWidth = 12;
  ctx.strokeStyle = metalGradient(ctx, winX, winY, winX + winW, winY + winH);
  roundRectPath(ctx, winX, winY, winW, winH, winRadius);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 246, 232, 0.5)";
  roundRectPath(ctx, winX + 8, winY + 8, winW - 16, winH - 16, winRadius - 6);
  ctx.stroke();

  // Estrellas al centro de los lados.
  sparkle(ctx, winX, winY + winH * 0.5, band * 0.36, "rgba(246, 232, 208, 0.85)");
  sparkle(ctx, winX + winW, winY + winH * 0.5, band * 0.36, "rgba(246, 232, 208, 0.85)");

  // Hueco de la ventana.
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  roundRectPath(ctx, winX + 6, winY + 6, winW - 12, winH - 12, winRadius - 4);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";

  // Banda de la placa: sombra para que el nombre se lea y filete superior.
  const plateY = H * CARD.windowBottom + band * 0.1;
  const plateShade = ctx.createLinearGradient(0, H * 0.7, 0, H);
  plateShade.addColorStop(0, "rgba(8, 4, 5, 0)");
  plateShade.addColorStop(0.55, "rgba(8, 4, 5, 0.55)");
  plateShade.addColorStop(1, "rgba(6, 3, 4, 0.82)");
  ctx.fillStyle = plateShade;
  ctx.fillRect(0, H * 0.7, W, H * 0.3);

  ctx.strokeStyle = "rgba(232, 209, 174, 0.62)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(band * 1.2, plateY);
  ctx.lineTo(W / 2 - 26, plateY);
  ctx.moveTo(W / 2 + 26, plateY);
  ctx.lineTo(W - band * 1.2, plateY);
  ctx.stroke();

  ctx.save();
  ctx.translate(W / 2, plateY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "rgba(233, 210, 176, 0.7)";
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.userData.shared = true;
  cardArtTexture.cache = texture;
  return texture;
}

/* Fondo de la ventana: el arte del marco desenfocado y oscurecido en los bordes. */
function windowBackdropTexture(image, aspect) {
  const height = 800;
  const width = Math.max(2, Math.round(height * aspect));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Desenfoque leve: el fondo no debe competir con la muestra.
  ctx.filter = "blur(5px) brightness(1.12) saturate(1.06)";
  drawCover(ctx, image, width, height, 0.08);
  ctx.filter = "none";

  const vignette = ctx.createRadialGradient(
    width * 0.5,
    height * 0.4,
    Math.min(width, height) * 0.1,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.74
  );
  vignette.addColorStop(0, "rgba(8, 4, 5, 0)");
  vignette.addColorStop(0.6, "rgba(8, 4, 5, 0.18)");
  vignette.addColorStop(1, "rgba(6, 3, 4, 0.72)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  const foot = ctx.createLinearGradient(0, height * 0.55, 0, height);
  foot.addColorStop(0, "rgba(10, 5, 6, 0)");
  foot.addColorStop(1, "rgba(9, 4, 5, 0.72)");
  ctx.fillStyle = foot;
  ctx.fillRect(0, height * 0.55, width, height * 0.45);

  // Un poco oscurecido para que la muestra se vea.
  ctx.fillStyle = "rgba(12, 5, 6, 0.2)";
  ctx.fillRect(0, 0, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/* Reverso de la tarjeta: el póster recortado con las esquinas de la tarjeta. */
function posterCanvas(image, aspect) {
  const key = aspect.toFixed(3);
  if (posterCanvas.cache && posterCanvas.cache.key === key) return posterCanvas.cache.texture;

  const height = 1024;
  const width = Math.round(height * aspect);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const radius = width * CARD.corner;

  ctx.save();
  roundRectPath(ctx, 0, 0, width, height, radius);
  ctx.clip();
  const scale = Math.max(width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  ctx.fillStyle = "rgba(10, 4, 5, 0.26)";
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  ctx.lineWidth = 9;
  ctx.strokeStyle = "rgba(216, 189, 148, 0.5)";
  roundRectPath(ctx, 4.5, 4.5, width - 9, height - 9, radius - 4);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.userData.shared = true;
  posterCanvas.cache = { key, texture };
  return texture;
}

/* Placa con el nombre de la pieza (se redibuja en cada cambio). */
function namePlateTexture(name) {
  const W = 900;
  const H = 210;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const label = (name || "").toString().trim();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (label) {
    let size = 62;
    ctx.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
    while (size > 26 && ctx.measureText(label.toUpperCase()).width > W * 0.9) {
      size -= 2;
      ctx.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
    }
    ctx.save();
    if ("letterSpacing" in ctx) ctx.letterSpacing = "3px";
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#f6ead6";
    ctx.fillText(label.toUpperCase(), W / 2, H * 0.44);
    ctx.restore();
  }

  ctx.save();
  if ("letterSpacing" in ctx) ctx.letterSpacing = "7px";
  ctx.font = '500 24px "Jost", "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = "rgba(214, 187, 145, 0.78)";
  ctx.fillText("LUXE GRIP", W / 2, H * 0.78);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function roundedRectShape(width, height, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

/* Llama de vela para la transición: cuerpo alargado con corazón brillante. */
function flameTexture() {
  if (flameTexture.cache) return flameTexture.cache;

  const width = 128;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Halo cálido alrededor de la llama.
  const halo = ctx.createRadialGradient(width / 2, height * 0.7, 4, width / 2, height * 0.7, width * 0.66);
  halo.addColorStop(0, "rgba(255, 168, 58, 0.5)");
  halo.addColorStop(0.55, "rgba(255, 118, 26, 0.16)");
  halo.addColorStop(1, "rgba(255, 90, 20, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  // Cuerpo: gota de vela (punta arriba, base redonda abajo).
  const body = new Path2D();
  body.moveTo(width / 2, height * 0.04);
  body.bezierCurveTo(width * 0.84, height * 0.38, width * 0.82, height * 0.84, width / 2, height * 0.95);
  body.bezierCurveTo(width * 0.18, height * 0.84, width * 0.16, height * 0.38, width / 2, height * 0.04);
  const bodyGradient = ctx.createLinearGradient(0, height * 0.04, 0, height);
  bodyGradient.addColorStop(0, "rgba(255, 196, 80, 0)");
  bodyGradient.addColorStop(0.22, "rgba(255, 172, 46, 0.72)");
  bodyGradient.addColorStop(0.58, "rgba(255, 216, 118, 0.92)");
  bodyGradient.addColorStop(1, "rgba(255, 248, 214, 0.85)");
  ctx.fillStyle = bodyGradient;
  ctx.fill(body);

  // Corazón blanco en la base.
  ctx.save();
  ctx.filter = "blur(7px)";
  ctx.fillStyle = "rgba(255, 255, 240, 0.9)";
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.76, width * 0.13, height * 0.15, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.userData.shared = true;
  flameTexture.cache = texture;
  return texture;
}

/* Humo de la transición: mancha suave, casi negra. */
function smokeTexture() {
  if (smokeTexture.cache) return smokeTexture.cache;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  for (let i = 0; i < 8; i += 1) {
    const cx = size / 2 + (Math.random() - 0.5) * size * 0.34;
    const cy = size / 2 + (Math.random() - 0.5) * size * 0.34;
    const radius = size * (0.16 + Math.random() * 0.16);
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    gradient.addColorStop(0, "rgba(255, 255, 255, 0.62)");
    gradient.addColorStop(0.55, "rgba(255, 255, 255, 0.26)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.userData.shared = true;
  smokeTexture.cache = texture;
  return texture;
}

/* Entorno cálido para la escena: el metal refleja la luz del salón. */
function saloonEnvironment() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#1a0a06");
  gradient.addColorStop(0.34, "#7a2b10");
  gradient.addColorStop(0.56, "#d0743a");
  gradient.addColorStop(0.74, "#5c1d0c");
  gradient.addColorStop(1, "#120604");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // dos focos cálidos laterales como los quinqués del salón
  for (const [x, y, r] of [[52, 62, 46], [206, 58, 52]]) {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, r);
    glow.addColorStop(0, "rgba(255, 196, 120, 0.9)");
    glow.addColorStop(1, "rgba(255, 150, 70, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ------------------------------------------------------------------
   Visor
   ------------------------------------------------------------------ */
export class GlbViewer {
  constructor(canvas, { onStatus, onReady, onError, scene = false, groundFraction = 0, fitMargin = 1.1, phi = 1.2 } = {}) {
    this.canvas = canvas;
    this.onStatus = onStatus || (() => {});
    this.onReady = onReady || (() => {});
    this.onError = onError || (() => {});

    this.sceneMode = scene;
    this.groundFraction = groundFraction;
    this.fitMargin = fitMargin;
    this.phi = phi;

    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.renderer = null;
    this.loader = new GLTFLoader();

    this.model = null;
    this.mixer = null;
    this.token = 0;
    this.currentHeight = TARGET_HEIGHT;
    this.currentSize = new THREE.Vector3(1, TARGET_HEIGHT, 1);
    this.autoRotateEnabled = true;
    this.active = true;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.timer = new THREE.Timer();
    this._dragging = false;
    this._camTween = null;
    this._objectUrl = null;
    this._float = null;
    this._smoke = [];
    this._fire = [];
    this._fireFlash = 0;
  }

  init() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch (error) {
      return false;
    }
    if (!this.renderer.getContext()) return false;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    if (this.sceneMode) {
      const equirect = saloonEnvironment();
      this.scene.environment = pmrem.fromEquirectangular(equirect).texture;
      equirect.dispose();
    } else {
      const room = new RoomEnvironment();
      this.scene.environment = pmrem.fromScene(room, 0.04).texture;
      disposeObject(room);
    }
    this.scene.environmentIntensity = this.sceneMode ? 0.85 : 0.78;
    pmrem.dispose();

    const key = new THREE.DirectionalLight(0xfff1d8, 2.7);
    key.position.set(3.4, 5.4, 3.8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 16;
    key.shadow.camera.left = -3;
    key.shadow.camera.right = 3;
    key.shadow.camera.top = 4;
    key.shadow.camera.bottom = -2;
    key.shadow.radius = 4;
    key.shadow.bias = -0.0009;
    if (this.sceneMode) {
      // Luz cálida de salón: la pieza debe pertenecer a la escena, no flotar sobre ella.
      key.color.setHex(0xfff0d6);
      key.intensity = 2.3;
    }
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x93b6ff, 1.15);
    rim.position.set(-4.2, 2.4, -3.6);
    if (this.sceneMode) {
      rim.color.setHex(0xff7a4d);
      rim.intensity = 0.55;
    }
    this.scene.add(rim);

    const fill = new THREE.HemisphereLight(0xffe8c6, 0x121018, 0.5);
    if (this.sceneMode) {
      fill.color.setHex(0xffd9b0);
      fill.groundColor.setHex(0x2a1008);
      fill.intensity = 0.3;
    }
    this.scene.add(fill);

    // Luz del incendio de la tarjeta (apagada hasta que hay transición).
    this.fireLight = new THREE.PointLight(0xff7a2e, 0, 4, 2);
    this.fireLight.position.set(0, 0.5, 0.4);
    this.scene.add(this.fireLight);

    this._buildStage();

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.8;
    this.controls.zoomSpeed = 0.65;
    this.controls.minDistance = 1.9;
    this.controls.maxDistance = 8;
    this.controls.minPolarAngle = 0.42;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.controls.autoRotate = this.autoRotateEnabled && !this.reducedMotion;
    this.controls.autoRotateSpeed = 0.95;
    this.controls.target.set(0, TARGET_HEIGHT * 0.47, 0);
    this.camera.position.set(1.6, 1.5, 4.1);

    this._bindPointer();
    this.resize();

    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(this.canvas.parentElement);

    this._start();
    return true;
  }

  _buildStage() {
    const stage = new THREE.Group();

    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({
        map: softShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.95,
      })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.001;
    stage.add(blob);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 64),
      new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.45 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.002;
    floor.receiveShadow = true;
    stage.add(floor);

    this.scene.add(stage);
    this.stage = stage;
    this.shadowBlob = blob;
  }

  _bindPointer() {
    this.canvas.addEventListener("pointerdown", () => {
      this._dragging = true;
      this.controls.autoRotate = false;
      clearTimeout(this._resumeTimer);
      this.canvas.parentElement?.classList.add("has-interacted");
    });

    const release = () => {
      if (!this._dragging) return;
      this._dragging = false;
      clearTimeout(this._resumeTimer);
      this._resumeTimer = setTimeout(() => {
        this.controls.autoRotate = this.autoRotateEnabled && !this.reducedMotion;
      }, 1500);
    };

    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
  }

  _start() {
    this.timer.update(performance.now());
    this.renderer.setAnimationLoop((time) => {
      this.timer.update(time);
      const delta = Math.min(this.timer.getDelta(), 0.1);
      if (this.mixer) this.mixer.update(delta);
      this._updateCameraTween(delta);
      this._updateFloat(delta);
      this._updateSmoke(delta);
      this._updateFire(delta);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  setActive(active) {
    if (!this.renderer) return;
    this.active = active;
    if (active) this._start();
    else this.renderer.setAnimationLoop(null);
  }

  resize() {
    if (!this.renderer) return;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const width = parent.clientWidth;
    const height = parent.clientHeight;
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  setAutoRotate(enabled) {
    this.autoRotateEnabled = enabled;
    if (this.controls) this.controls.autoRotate = enabled && !this._dragging && !this.photoMode;
  }

  resetView() {
    if (!this.controls) return;
    this._frame(this.currentSize, true);
  }

  /**
   * Carga una pieza: { url } para un GLB, { image } para la foto recortada
   * (se muestra de pie en la escena) o { preset } para la pieza de demostración.
   */
  setModel({ url = "", preset = "brand", image = "", name = "" } = {}) {
    const token = ++this.token;

    if (url) {
      this.onStatus("loading", 0);
      this.loader.load(
        url,
        (gltf) => {
          if (token !== this.token) {
            disposeObject(gltf.scene);
            return;
          }
          const object = gltf.scene || gltf.scenes[0];
          this._prepareExternal(object);
          if (gltf.animations && gltf.animations.length) {
            this.mixer = new THREE.AnimationMixer(object);
            this.mixer.clipAction(gltf.animations[0]).play();
          }
          this._install(object, { source: "url" });
        },
        (event) => {
          if (token !== this.token) return;
          const progress = event.total ? event.loaded / event.total : 0;
          this.onStatus("loading", Math.min(progress, 0.99));
        },
        (error) => {
          if (token !== this.token) return;
          this.onStatus("error");
          this.onError(this._describeError(error));
        }
      );
      return;
    }

    const build = PRESETS[preset] || PRESETS.brand;
    const fallback = () => this._install(build(), { source: "preset", preset });

    if (image) {
      this.onStatus("loading", 0.15);
      Promise.all([
        this._posterTexture(),
        this._frameArtTexture(),
        this._windowArtTexture(),
        this._loadTexture(image),
      ]).then(([poster, frameArt, windowArt, texture]) => {
        if (token !== this.token) {
          texture?.dispose();
          return;
        }
        if (!texture) {
          fallback();
          return;
        }
        this._frameArt = frameArt;
        this._windowArt = windowArt;
        this._install(this._photoCard(texture, poster, name), { source: "photo", name });
      });
      return;
    }

    fallback();
  }

  /** Póster de fondo del cuadro (se carga una sola vez). */
  _posterTexture() {
    if (!this._poster) {
      this._poster = new Promise((resolve) => {
        new THREE.TextureLoader().load(
          POSTER_URL,
          (texture) => {
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
            resolve(texture);
          },
          undefined,
          () => resolve(null)
        );
      });
    }
    return this._poster;
  }

  /** Obra que da forma al marco de la tarjeta. */
  _frameArtTexture() {
    if (!this._frameArtPromise) {
      this._frameArtPromise = this._loadTexture(FRAME_ART_URL);
    }
    return this._frameArtPromise;
  }

  /** Escena western que se ve detrás de la pieza, dentro de la ventana. */
  _windowArtTexture() {
    if (!this._windowArtPromise) {
      this._windowArtPromise = this._loadTexture(WINDOW_ART_URL);
    }
    return this._windowArtPromise;
  }

  _loadTexture(url) {
    return new Promise((resolve) => {
      new THREE.TextureLoader().load(
        url,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
          resolve(texture);
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  /** La pieza recortada, presentada como una tarjeta de exhibición. */
  _photoCard(texture, poster, name) {
    const height = TARGET_HEIGHT * 0.66;
    const width = height / CARD.ratio;
    const depth = width * 0.05;
    const band = CARD.width * CARD.frame;

    const group = new THREE.Group();
    group.name = "Muestra";

    // Cuerpo: tarjeta de esquinas redondeadas con canto metálico.
    const bodyGeometry = new THREE.ExtrudeGeometry(roundedRectShape(width, height, width * CARD.corner), {
      depth,
      bevelEnabled: true,
      bevelSize: width * 0.005,
      bevelThickness: width * 0.005,
      bevelSegments: 2,
      curveSegments: 14,
    });
    bodyGeometry.center();
    group.add(
      new THREE.Mesh(
        bodyGeometry,
        new THREE.MeshStandardMaterial({
          color: 0x1b0e10,
          metalness: 0.72,
          roughness: 0.36,
          envMapIntensity: 0.9,
          emissive: 0x150a0b,
          emissiveIntensity: 0.6,
        })
      )
    );

    const bevel = width * 0.005;
    const front = depth / 2 + bevel; // cara delantera del cuerpo (tras el bisel)
    const face = front + 0.0015;

    // Reverso: el póster del cuadro.
    if (poster && poster.image) {
      const rear = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({
          map: posterCanvas(poster.image, width / height),
          transparent: true,
          toneMapped: false,
        })
      );
      rear.rotation.y = Math.PI;
      rear.position.z = -(front + 0.0012);
      rear.renderOrder = 1;
      group.add(rear);
    }

    // Ventana (medidas del arte, pasadas a unidades de mundo).
    const winXpx = band;
    const winYpx = CARD.height * CARD.windowTop;
    const winWpx = CARD.width - band * 2;
    const winHpx = CARD.height * CARD.windowBottom - winYpx;
    const winWidth = (winWpx / CARD.width) * width;
    const winHeight = (winHpx / CARD.height) * height;
    const winCenterY = (0.5 - (winYpx + winHpx / 2) / CARD.height) * height;

    // Fondo de la ventana: la escena western atenuada.
    if (this._windowArt && this._windowArt.image) {
      const backdrop = new THREE.Mesh(
        new THREE.PlaneGeometry(winWidth, winHeight),
        new THREE.MeshBasicMaterial({
          map: windowBackdropTexture(this._windowArt.image, winWidth / winHeight),
          toneMapped: false,
        })
      );
      backdrop.position.set(0, winCenterY, front + 0.0004);
      group.add(backdrop);
    }

    // Frente ornamental, con el hueco de la ventana.
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        map: cardArtTexture(this._frameArt && this._frameArt.image),
        transparent: true,
        toneMapped: false,
      })
    );
    art.position.z = face;
    art.renderOrder = 1;
    group.add(art);

    // Placa con el nombre de la pieza.
    const plateWidth = width * 0.72;
    const plateHeight = plateWidth * (210 / 900);
    const plateBand = CARD.windowBottom + (band * 0.1) / CARD.height;
    const plateCenterY = (0.5 - (plateBand + 1) / 2) * height - plateHeight * 0.11;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(plateWidth, plateHeight),
      new THREE.MeshBasicMaterial({
        map: namePlateTexture(name),
        transparent: true,
        toneMapped: false,
      })
    );
    plate.position.set(0, plateCenterY, face + 0.0009);
    plate.renderOrder = 2;
    group.add(plate);

    // La pieza, dentro de la ventana.
    const imageWidth = texture.image.width || 1;
    const imageHeight = texture.image.height || 1;
    const inset = 0.93;
    let panelWidth = winWidth * inset;
    let panelHeight = panelWidth / (imageWidth / imageHeight);
    if (panelHeight > winHeight * inset) {
      panelHeight = winHeight * inset;
      panelWidth = panelHeight * (imageWidth / imageHeight);
    }

    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(panelWidth, panelHeight),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.04,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    panel.position.set(0, winCenterY, face + 0.0024);
    panel.renderOrder = 3;
    group.add(panel);

    group.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });

    return group;
  }

  loadFromFile(file) {
    if (!file) return;
    if (this._objectUrl) URL.revokeObjectURL(this._objectUrl);
    this._objectUrl = URL.createObjectURL(file);
    this.setModel({ url: this._objectUrl });
  }

  _install(object, meta) {
    this._disposeModel();
    this.photoMode = meta.source === "photo";
    if (this.photoMode) this._place(object);
    else this._normalize(object);
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    this.currentSize = size;
    this.currentHeight = size.y;
    this.model = object;
    this.scene.add(object);

    // La sombra de contacto se ajusta a la huella de la pieza.
    if (this.shadowBlob) {
      const footprint = Math.max(size.x, size.z) || 1;
      this.shadowBlob.scale.setScalar(Math.min(Math.max(footprint * 0.36, 0.28), 0.95));
    }

    this._buildReflection(object);

    if (this.photoMode) {
      this._startFloat(object);
      this._emitSmoke(size);
      this._emitFire(size);
    } else {
      this._float = null;
    }

    // Una foto plana no tiene sentido girando: se deja quieta mirando al frente.
    if (this.controls) {
      this.controls.autoRotate =
        !this.photoMode && this.autoRotateEnabled && !this.reducedMotion && !this._dragging;
    }

    this._frame(size, true);
    this.onStatus("ready");
    this.onReady({ ...meta, height: size.y, size });
  }

  /** Reflejo tenue en el suelo: asienta la pieza sobre el entablado. */
  _buildReflection(object) {
    if (!this.sceneMode) return;
    const mirror = object.clone(true);
    mirror.traverse((node) => {
      if (!node.isMesh) return;
      const source = Array.isArray(node.material) ? node.material : [node.material];
      const clones = source.map((material) => {
        if (!material) return material;
        const copy = material.clone();
        copy.transparent = true;
        copy.opacity = 0.2;
        copy.depthWrite = false;
        copy.side = THREE.DoubleSide;
        return copy;
      });
      node.material = Array.isArray(node.material) ? clones : clones[0];
      node.castShadow = false;
      node.receiveShadow = false;
    });

    // Grupo espejo: refleja todo el subárbol respecto al plano y = 0.
    const holder = new THREE.Group();
    holder.scale.y = -1;
    holder.add(mirror);
    this.scene.add(holder);
    this.reflection = holder;
  }

  /** La tarjeta se eleva del suelo y queda flotando con un vaivén muy suave. */
  _startFloat(object) {
    const base = object.position.y + CARD_HOVER;
    this._float = {
      base,
      rise: this.reducedMotion ? 0 : 1,
      phase: Math.random() * TAU,
      time: Math.random() * 4,
    };
    if (!this.reducedMotion) object.position.y = base - CARD_RISE;
  }

  _updateFloat(delta) {
    const float = this._float;
    if (!float || !this.model) return;

    float.time += delta;
    if (float.rise > 0) float.rise = Math.max(0, float.rise - delta / 1.1);
    const eased = 1 - Math.pow(1 - (1 - float.rise), 3);
    const bob = Math.sin(float.time * 1.05 + float.phase) * CARD_BOB;

    this.model.position.y = float.base - CARD_RISE * (1 - eased) + bob * eased;
    this.model.rotation.z = Math.sin(float.time * 0.62 + float.phase) * 0.01 * eased;

    // El reflejo acompaña la levitación.
    const mirror = this.reflection && this.reflection.children[0];
    if (mirror) {
      mirror.position.y = this.model.position.y;
      mirror.rotation.z = -this.model.rotation.z;
    }
  }

  /** Humo negro que sale por los lados de la tarjeta al cambiar de pieza. */
  _emitSmoke(size) {
    if (!this.sceneMode || this.reducedMotion) return;
    if (this._smoke.length > 90) return;

    const texture = smokeTexture();
    const halfWidth = size.x * 0.5;
    // Base de reposo de la tarjeta (ya con la levitación aplicada).
    const floorY = (this._float ? this._float.base : 0) - size.y * 0.5;
    const puffs = 28;

    for (let i = 0; i < puffs; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const front = i % 9 === 0;
      const spread = Math.random();
      const material = new THREE.SpriteMaterial({
        map: texture,
        color: 0x1f171a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(material);
      // Se acumula bajo la tarjeta y se abre hacia los lados.
      sprite.position.set(
        side * halfWidth * (0.3 + spread * 1.6),
        floorY - 0.09 + Math.random() * 0.42,
        front ? 0.06 + Math.random() * 0.03 : -0.03 - Math.random() * 0.05
      );
      this.scene.add(sprite);

      this._smoke.push({
        sprite,
        age: 0,
        life: 1.3 + Math.random() * 0.8,
        vx: side * (0.08 + Math.random() * 0.18) * (0.6 + spread),
        vy: -0.01 + Math.random() * 0.1,
        size0: 0.5 + Math.random() * 0.32,
        size1: 1.15 + Math.random() * 0.6,
        opacity: (front ? 0.6 : 0.82) + Math.random() * 0.18,
      });
    }
  }

  _updateSmoke(delta) {
    for (let i = this._smoke.length - 1; i >= 0; i -= 1) {
      const puff = this._smoke[i];
      puff.age += delta;
      const progress = puff.age / puff.life;
      if (progress >= 1) {
        this.scene.remove(puff.sprite);
        puff.sprite.material.dispose();
        this._smoke.splice(i, 1);
        continue;
      }

      puff.sprite.position.x += puff.vx * delta;
      puff.sprite.position.y += puff.vy * delta;
      puff.vx *= 1 - 0.85 * delta;
      puff.vy *= 1 - 0.35 * delta;

      const scale = puff.size0 + (puff.size1 - puff.size0) * progress;
      puff.sprite.scale.set(scale, scale, 1);
      puff.sprite.material.opacity =
        puff.opacity * Math.min(1, progress / 0.12) * (1 - Math.pow(progress, 1.9));
    }
  }

  /** La tarjeta se quema: llamas de vela en varios puntos, más luz cálida. */
  _emitFire(size) {
    if (!this.sceneMode || this.reducedMotion) return;
    if (this._fire.length > 40) return;

    const texture = flameTexture();
    const halfWidth = size.x * 0.5;
    const floorY = (this._float ? this._float.base : 0) - size.y * 0.5;

    // Puntos donde prende: base, costados, cara y borde superior.
    const spots = [
      [-0.58, 0.02],
      [0.02, 0.0],
      [0.6, 0.03],
      [-0.95, 0.24],
      [-0.95, 0.62],
      [0.95, 0.32],
      [0.95, 0.68],
      [-0.4, 0.46],
      [0.34, 0.38],
      [-0.62, 0.88],
      [0.48, 0.9],
      [-0.14, 0.3],
      [0.2, 0.62],
      [-0.24, 0.72],
    ];

    spots.forEach(([sx, sy], index) => {
      const x = sx * halfWidth + (Math.random() - 0.5) * halfWidth * 0.14;
      const baseY = floorY + sy * size.y + (Math.random() - 0.5) * size.y * 0.05;
      const onFace = Math.abs(sx) < 0.8;

      const material = new THREE.SpriteMaterial({
        map: texture,
        color: new THREE.Color().setHSL(0.06 + Math.random() * 0.035, 0.98, 0.6),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.position.set(x, baseY, onFace ? 0.06 : 0.035 + Math.random() * 0.04);
      this.scene.add(sprite);

      this._fire.push({
        sprite,
        age: 0,
        // Unas duran más que otras para que el fuego se apague por partes.
        life: 1.9 + Math.random() * 1.3 + (index % 3) * 0.15,
        baseX: x,
        baseY,
        sway: 0.01 + Math.random() * 0.02,
        height: 0.19 + Math.random() * 0.16,
        opacity: 0.75 + Math.random() * 0.25,
        seed: Math.random() * TAU,
        tilt: (Math.random() - 0.5) * 0.12,
      });
    });

    this._fireFlash = 1;
    this.fireLight.position.set(0, floorY + size.y * 0.45, 0.45);
  }

  _updateFire(delta) {
    this._fireTime = (this._fireTime || 0) + delta;
    const time = this._fireTime;

    if (this.fireLight) {
      this._fireFlash = Math.max(0, this._fireFlash - delta / 2.3);
      const flicker = 0.82 + Math.sin(time * 11.3) * 0.1 + Math.sin(time * 4.7) * 0.08;
      this.fireLight.intensity = Math.pow(this._fireFlash, 1.2) * 13 * flicker;
    }

    for (let i = this._fire.length - 1; i >= 0; i -= 1) {
      const flame = this._fire[i];
      flame.age += delta;
      const progress = flame.age / flame.life;
      if (progress >= 1) {
        this.scene.remove(flame.sprite);
        flame.sprite.material.dispose();
        this._fire.splice(i, 1);
        continue;
      }

      // Se enciende, flamea y se consume al final.
      const ignite = Math.min(1, progress / 0.12);
      const burnOut = progress > 0.72 ? 1 - (progress - 0.72) / 0.28 : 1;
      const flicker =
        0.86 + Math.sin(time * 9.5 + flame.seed) * 0.09 + Math.sin(time * 5.1 + flame.seed * 2) * 0.05;
      const height = flame.height * ignite * flicker * (1 - progress * 0.25);
      const sway = Math.sin(time * 2.4 + flame.seed) * flame.sway + flame.tilt * height;

      flame.sprite.scale.set(height * 0.46, height, 1);
      flame.sprite.position.set(
        flame.baseX + sway,
        flame.baseY + height * 0.5,
        flame.sprite.position.z
      );
      flame.sprite.material.rotation = Math.sin(time * 3.1 + flame.seed) * 0.06;
      flame.sprite.material.opacity = flame.opacity * ignite * burnOut * flicker;
    }
  }

  _prepareExternal(object) {
    object.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (!material) continue;
        if ("envMapIntensity" in material) material.envMapIntensity = this.sceneMode ? 0.4 : 0.75;
        // El barniz alto lava el color del metal bajo luz cálida.
        if ("clearcoat" in material && material.clearcoat > 0.12) material.clearcoat = 0.12;
        material.needsUpdate = true;
      }
    });
  }

  /** Para las fotos: solo centra y apoyan la pieza (el tamaño ya viene dado). */
  _place(object) {
    object.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(object);
    const center = bounds.getCenter(new THREE.Vector3());
    object.position.x -= center.x;
    object.position.z -= center.z;
    object.position.y -= bounds.min.y;
    object.updateMatrixWorld(true);
  }

  _normalize(object) {
    object.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(object);
    const size = bounds.getSize(new THREE.Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z) || 1;
    object.scale.multiplyScalar(TARGET_HEIGHT / maxDimension);
    object.updateMatrixWorld(true);

    const scaled = new THREE.Box3().setFromObject(object);
    const center = scaled.getCenter(new THREE.Vector3());
    object.position.x -= center.x;
    object.position.z -= center.z;
    object.position.y -= scaled.min.y;
    object.updateMatrixWorld(true);

    return new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3()).y || TARGET_HEIGHT;
  }

  _frame(size, animate = false) {
    const height = Math.max(size.y, 0.08);
    const target = new THREE.Vector3(0, height * 0.5, 0);

    const phi = this.phi;
    const theta = 0.62;
    // Vector unitario del objetivo hacia la cámara.
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.sin(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.cos(theta)
    ).normalize();
    const forward = dir.clone().negate();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    const fovY = (this.camera.fov * Math.PI) / 180;
    const aspect = this.camera.aspect || 1;
    // Las tarjetas de las muestras se ven más pequeñas, con aire alrededor.
    const margin = this.photoMode ? this.fitMargin * (aspect < 0.95 ? 1.64 : 1.5) : this.fitMargin;
    const tanY = Math.tan(fovY / 2) / margin;
    const tanX = (Math.tan(fovY / 2) * aspect) / margin;

    // Esquinas relativas al objetivo (el modelo queda centrado en X/Z y de pie sobre Y=0).
    const corners = [];
    for (const sx of [-0.5, 0.5]) {
      for (const sy of [-0.5, 0.5]) {
        for (const sz of [-0.5, 0.5]) {
          corners.push(new THREE.Vector3(size.x * sx, height * sy, size.z * sz));
        }
      }
    }

    // Distancia mínima que deja todas las esquinas dentro del frustum.
    let distance = 1.7;
    for (let iteration = 0; iteration < 6; iteration++) {
      let required = distance;
      for (const corner of corners) {
        const depthOffset = corner.dot(dir);
        required = Math.max(
          required,
          Math.abs(corner.dot(right)) / tanX + depthOffset,
          Math.abs(corner.dot(up)) / tanY + depthOffset
        );
      }
      if (Math.abs(required - distance) < 0.005) {
        distance = required;
        break;
      }
      distance = required;
    }
    distance = Math.max(distance, 1.7);

    const position = new THREE.Vector3().copy(dir).multiplyScalar(distance).add(target);

    // Escena con fondo propio: la base del modelo se alinea con la línea del suelo.
    // En modo tarjeta sube un poco para no quedar pegada a la tira de muestras.
    const ground = this.photoMode ? this.groundFraction - 0.04 : this.groundFraction;
    if (ground > 0) {
      const groundNdc = 1 - 2 * ground;
      const probe = new THREE.Vector3();
      for (let iteration = 0; iteration < 3; iteration++) {
        this.camera.position.copy(position);
        this.camera.lookAt(target);
        this.camera.updateMatrixWorld();
        probe.set(0, 0, 0).project(this.camera);
        const worldPerNdc = distance * Math.tan(fovY / 2);
        const shift = (probe.y - groundNdc) * worldPerNdc;
        position.y += shift;
        target.y += shift;
      }
    }

    this.controls.minDistance = Math.max(distance * 0.45, 1.2);
    this.controls.maxDistance = distance * 2.4;

    if (!animate) {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
      return;
    }

    this._camTween = {
      fromPos: this.camera.position.clone(),
      toPos: position,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      t: 0,
      duration: 0.75,
    };
  }

  _updateCameraTween(delta) {
    const tween = this._camTween;
    if (!tween) return;
    tween.t = Math.min(1, tween.t + delta / tween.duration);
    const eased = 1 - Math.pow(1 - tween.t, 3);
    this.camera.position.lerpVectors(tween.fromPos, tween.toPos, eased);
    this.controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
    if (tween.t >= 1) this._camTween = null;
  }

  _disposeModel() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.mixer.getRoot());
      this.mixer = null;
    }
    if (this.reflection) {
      this.scene.remove(this.reflection);
      disposeObject(this.reflection);
      this.reflection = null;
    }
    if (this.model) {
      this.scene.remove(this.model);
      disposeObject(this.model);
      this.model = null;
    }
    this._float = null;
  }

  _describeError(error) {
    const message = String((error && (error.message || error)) || "");
    if (/fetch|network|cors|failed to load/i.test(message)) {
      return "No se pudo descargar el archivo. Revisa la URL y que el servidor permita CORS.";
    }
    if (/json|unexpected token|glTF/i.test(message)) {
      return "El archivo no es un GLB/glTF válido.";
    }
    return message ? `Error al cargar el modelo: ${message.slice(0, 120)}` : "Error desconocido al cargar el modelo.";
  }
}
