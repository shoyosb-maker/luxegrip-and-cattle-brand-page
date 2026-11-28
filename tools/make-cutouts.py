r"""Recorta el fondo de las fotos del catálogo.

Genera un WebP con transparencia por cada modelo en `assets/img/recortes/`.
Se usa en la tira de muestras del expositor para que las piezas se vean
"flotando" en la escena, sin el fondo de la foto.

Uso:
    python tools\make-cutouts.py            # todos los modelos que falten
    python tools\make-cutouts.py --limit 20 # solo una tanda (para probar)
"""

import argparse
import io
import os
import re
import ssl
import sys
import urllib.request

from PIL import Image
from rembg import new_session, remove

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOG = os.path.join(ROOT, "js", "catalog.js")
OUT_DIR = os.path.join(ROOT, "assets", "img", "recortes")

MAX_SIDE = 220          # lado mayor del recorte final
QUALITY = 80            # calidad WebP
PADDING = 0.02          # aire alrededor de la pieza (proporción del lado mayor)

ENTRY_RE = re.compile(
    r'\{"id":"(?P<id>[^"]+)","name":"[^"]*","section":"[^"]*".*?"image":"(?P<image>[^"]+)"'
)


def read_models():
    src = open(CATALOG, encoding="utf-8").read()
    start = src.index("export const models")
    return [match.groupdict() for match in ENTRY_RE.finditer(src[start:])]


def load_image(image):
    """Devuelve una imagen RGB desde una ruta local o una URL de Shopify."""
    if not image.startswith("http"):
        return Image.open(os.path.join(ROOT, image.replace("/", os.sep))).convert("RGB")

    context = ssl.create_default_context()
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE
    request = urllib.request.Request(image, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, context=context, timeout=60) as response:
        return Image.open(io.BytesIO(response.read())).convert("RGB")


def trim_alpha(cut):
    """Recorta al contenido real y deja un margen pequeño.

    Se ignoran las sombras casi transparentes que rembg deja alrededor de la
    pieza (si no, la foto quedaría "flotando" dentro de su propio lienzo).
    """
    alpha = cut.getchannel("A").point(lambda v: 0 if v < 14 else v)
    cut.putalpha(alpha)
    solid = alpha.point(lambda v: 255 if v >= 28 else 0)
    box = solid.getbbox()
    if not box:
        return cut
    cut = cut.crop(box)
    pad = max(2, int(max(cut.size) * PADDING))
    canvas = Image.new("RGBA", (cut.width + pad * 2, cut.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(cut, (pad, pad))
    return canvas


def retrim(limit=0):
    """Vuelve a recortar los WebP ya generados (sin volver a pasar el modelo)."""
    files = sorted(f for f in os.listdir(OUT_DIR) if f.endswith(".webp"))
    if limit:
        files = files[:limit]
    for index, name in enumerate(files, start=1):
        path = os.path.join(OUT_DIR, name)
        cut = trim_alpha(Image.open(path).convert("RGBA"))
        cut.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
        cut.save(path, "WEBP", quality=QUALITY, method=4)
        if index % 50 == 0:
            print(f"  {index}/{len(files)}", flush=True)
    print(f"RECORTES_OK {len(files)} revisados")
    return 0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0, help="máximo de imágenes a procesar")
    parser.add_argument("--retrim", action="store_true", help="solo recortar los WebP ya generados")
    args = parser.parse_args()

    os.makedirs(OUT_DIR, exist_ok=True)
    if args.retrim:
        return retrim(args.limit)

    models = read_models()
    session = new_session("u2net")

    pending = [m for m in models if not os.path.exists(os.path.join(OUT_DIR, f"{m['id']}.webp"))]
    if args.limit:
        pending = pending[: args.limit]

    print(f"{len(models)} modelos · {len(pending)} por recortar", flush=True)

    done = 0
    for model in pending:
        target = os.path.join(OUT_DIR, f"{model['id']}.webp")
        try:
            cut = remove(load_image(model["image"]), session=session)
            cut = trim_alpha(cut)
            cut.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
            cut.save(target, "WEBP", quality=QUALITY, method=4)
            done += 1
        except Exception as error:  # noqa: BLE001 - seguimos con el resto
            print(f"  ! {model['id']}: {error}", flush=True)

        if done % 10 == 0:
            print(f"  {done}/{len(pending)}", flush=True)

    print(f"RECORTES_OK {done} nuevos · carpeta {OUT_DIR}", flush=True)
    return 0 if done or not pending else 1


if __name__ == "__main__":
    sys.exit(main())
