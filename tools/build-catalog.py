#!/usr/bin/env python3
"""
Genera js/catalog.js y descarga las imágenes del catálogo desde la tienda
Shopify de Luxe Grip And Cattle Brand.

Uso:
    python tools/build-catalog.py

- Descarga portadas de colección en assets/img/colecciones/.
- Descarga las primeras N imágenes de producto de cada colección en
  assets/img/modelos/ (las demás usan la CDN de Shopify como respaldo).
- Sobrescribe js/catalog.js con todos los productos de las 4 colecciones.
"""

import io
import json
import os
import ssl
import sys
import urllib.request

from PIL import Image

BASE = "https://www.luxegripcattlebrand.com"
WHATSAPP = "https://wa.me/18328340043"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL_IMAGES_PER_SECTION = 16
PRODUCT_WIDTH = 640

SECTIONS = [
    {
        "key": "marcas",
        "name": "Marcas de Ganado",
        "en": "Cattle Branding Irons",
        "handle": "marcas-bovinas",
        "preset": "brand",
        "glb": "",
        "cover": "https://cdn.shopify.com/s/files/1/0954/9991/1483/files/"
                 "ChatGPT_Image_13_may_2026_04_13_15_p.m._2a92420f-cdb0-4776-858d-ed648c1ecc6e.png?v=1780456517",
        "blurb": "Hierros de marcar en acero de alta calidad, con el diseño que tú elijas para tu ganado.",
        "blurbEn": "High-quality steel branding irons, custom-designed for your cattle.",
    },
    {
        "key": "cachas",
        "name": "Cachas para Pistola",
        "en": "Pistol Grips",
        "handle": "cachas-para-pistola",
        "preset": "grip",
        "glb": "",
        "cover": "https://cdn.shopify.com/s/files/1/0954/9991/1483/files/"
                 "ChatGPT_Image_20_may_2026_05_38_20_p.m..png?v=1780286359",
        "blurb": "Cachas artesanales en oro y plata con incrustaciones de color para 1911, Beretta, Browning y más.",
        "blurbEn": "Handcrafted grips in gold and silver with colored inlays for 1911, Beretta, Browning and more.",
    },
    {
        "key": "hebillas",
        "name": "Hebillas Vaqueras",
        "en": "Western Belt Buckles",
        "handle": "hebillas-vaqueras",
        "preset": "buckle",
        "glb": "",
        "cover": "https://cdn.shopify.com/s/files/1/0954/9991/1483/files/"
                 "ChatGPT_Image_3_may_2026_06_42_27_p.m..png?v=1780286177",
        "blurb": "Hebillas de metal labrado, piezas de exhibición para el cinturón y la montura.",
        "blurbEn": "Engraved metal buckles, statement pieces for belt and saddle.",
    },
    {
        "key": "equinas",
        "name": "Marcas Equinas",
        "en": "Horse Branding Irons",
        "handle": "marcas-equinas",
        "preset": "brand",
        "glb": "",
        "cover": "https://cdn.shopify.com/s/files/1/0954/9991/1483/collections/"
                 "Gemini_Generated_Image_pkmfa1pkmfa1pkmf.png?v=1780286728",
        "blurb": "Marcas de hierro forjadas para caballos y ganado menor, con acabado de taller.",
        "blurbEn": "Forged irons for horses and smaller livestock, workshop finish.",
    },
    {
        "key": "aretes",
        "name": "Aretes de Ganado",
        "en": "Cattle Ear Tags",
        "handle": None,
        "preset": "tag",
        "glb": "",
        "cover": "https://cdn.shopify.com/s/files/1/0954/9991/1483/files/aretesdeganado.jpg?v=1780457350",
        "blurb": "Aretes durables, personalizados con tu nombre, número o diseño. Cotización sin compromiso.",
        "blurbEn": "Durable ear tags customized with your name, number or design. Quote with no commitment.",
    },
]

BRAND_IMAGES = [
    ("chaquetas1", "https://cdn.shopify.com/s/files/1/0954/9991/1483/files/chaquetas1_eee73b81-f304-4cea-968e-31bfe44d94d8.jpg?v=1780454276"),
]


def fetch(url, timeout=90):
    """El certificado del dominio de la tienda puede estar vencido; se reintenta sin verificar."""
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (LuxeVitrinaBuilder)"})
    try:
        with urllib.request.urlopen(request, timeout=timeout, context=ssl.create_default_context()) as response:
            return response.read()
    except Exception as error:  # noqa: BLE001
        if "CERTIFICATE_VERIFY_FAILED" not in str(error):
            raise
        insecure = ssl._create_unverified_context()
        with urllib.request.urlopen(request, timeout=timeout, context=insecure) as response:
            return response.read()


def fetch_json(url):
    return json.loads(fetch(url).decode("utf-8-sig"))


def save_image(data, path, max_width, quality):
    image = Image.open(io.BytesIO(data))
    if image.mode in ("RGBA", "LA", "P"):
        image = image.convert("RGBA")
        background = Image.new("RGB", image.size, (255, 255, 255))
        background.paste(image, mask=image.split()[-1])
        image = background
    else:
        image = image.convert("RGB")
    if image.width > max_width:
        ratio = max_width / image.width
        image = image.resize((max_width, round(image.height * ratio)), Image.LANCZOS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.save(path, "JPEG", quality=quality, optimize=True, progressive=True)
    return os.path.getsize(path)


def money(value):
    try:
        amount = float(value)
    except (TypeError, ValueError):
        return ""
    text = f"{amount:,.2f}".replace(",", " ")
    return "$" + (text[:-3] if text.endswith(".00") else text)


def main():
    models_dir = os.path.join(ROOT, "assets", "img", "modelos")
    covers_dir = os.path.join(ROOT, "assets", "img", "colecciones")
    brand_dir = os.path.join(ROOT, "assets", "img", "marca")

    catalog_sections = []
    models = []
    seen = set()

    for section in SECTIONS:
        entry = {
            "id": section["key"],
            "name": section["name"],
            "en": section["en"],
            "blurb": section["blurb"],
            "blurbEn": section["blurbEn"],
            "cover": f"assets/img/colecciones/{section['key']}.jpg",
            "preset": section["preset"],
            "glb": section["glb"],
            "quote": section["handle"] is None,
            "href": WHATSAPP if section["handle"] is None else f"{BASE}/collections/{section['handle']}",
            "total": 0,
        }

        print(f"[portada] {section['key']}")
        cover_path = os.path.join(covers_dir, f"{section['key']}.jpg")
        if not os.path.exists(cover_path):
            sep = "&" if "?" in section["cover"] else "?"
            cover = fetch(section["cover"] + sep + "width=1400")
            save_image(cover, cover_path, 1280, 84)

        if section["handle"] is None:
            catalog_sections.append(entry)
            continue

        products = fetch_json(f"{BASE}/collections/{section['handle']}/products.json?limit=250")["products"]
        entry["total"] = len(products)
        catalog_sections.append(entry)

        downloaded = 0
        for product in products:
            images = product.get("images") or []
            if not images:
                continue
            handle = product["handle"]
            if handle in seen:
                continue
            seen.add(handle)

            image_url = images[0]["src"]
            local_path = ""
            if downloaded < LOCAL_IMAGES_PER_SECTION:
                filename = f"{handle}.jpg"
                target = os.path.join(models_dir, filename)
                try:
                    if not os.path.exists(target):
                        sep = "&" if "?" in image_url else "?"
                        raw = fetch(image_url + sep + f"width={PRODUCT_WIDTH}")
                        save_image(raw, target, PRODUCT_WIDTH, 80)
                    local_path = f"assets/img/modelos/{filename}"
                    downloaded += 1
                except Exception as error:  # noqa: BLE001 - se cae a la CDN
                    print(f"   ! {handle}: {error}")

            models.append({
                "id": handle,
                "name": product["title"].strip(),
                "section": section["key"],
                "price": money(product["variants"][0]["price"]),
                "image": local_path or image_url + ("&" if "?" in image_url else "?") + f"width={PRODUCT_WIDTH}",
                "url": f"{BASE}/products/{handle}",
            })
        print(f"   {entry['total']} productos · {downloaded} imágenes locales")

    for name, url in BRAND_IMAGES:
        path = os.path.join(brand_dir, f"{name}.jpg")
        if os.path.exists(path):
            continue
        print(f"[marca] {name}")
        raw = fetch(url + "&width=1400")
        save_image(raw, path, 1200, 84)

    js = build_js({
        "shop": BASE,
        "whatsapp": WHATSAPP,
        "sections": catalog_sections,
        "models": models,
    })
    with open(os.path.join(ROOT, "js", "catalog.js"), "w", encoding="utf-8", newline="\n") as handle:
        handle.write(js)
    print(f"\ncatalog.js escrito · {len(models)} modelos · {len(catalog_sections)} colecciones")


def build_js(payload):
    sections_js = ",\n".join("  " + json.dumps(s, ensure_ascii=False) for s in payload["sections"])
    models_js = ",\n".join(
        "  " + json.dumps(m, ensure_ascii=False, separators=(",", ":")) for m in payload["models"]
    )
    return f"""/* Generado por tools/build-catalog.py — no editar a mano. */

export const SHOP_URL = {json.dumps(payload['shop'])};
export const WHATSAPP_URL = {json.dumps(payload['whatsapp'])};

export const brand = {{
  name: "LUXE GRIP",
  suffix: "Cattle Brand",
  tagline: "Vitrina digital",
}};

export const sections = [
{sections_js},
];

export const models = [
{models_js},
];
"""


if __name__ == "__main__":
    sys.exit(main())
