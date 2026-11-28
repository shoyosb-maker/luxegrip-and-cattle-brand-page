# LUXE GRIP · Vitrina digital 360°

Rediseño de **luxegripcattlebrand.com** (Shopify) como vitrina digital de una sola
página: visor 3D interactivo, las cinco colecciones de la marca, catálogo completo
con fotos reales y bloques de imagen y contacto.

Todo es estático (HTML, CSS, JavaScript + three.js vendorizado): no hay build ni
dependencias que instalar para verlo.

---

## Cómo verlo

Los módulos ES y las imágenes necesitan servirse por HTTP:

```powershell
cd "C:\Users\User1\Desktop\vitrina the luxe"
python -m http.server 8099
```

Abrir <http://localhost:8099>.

> También funciona con `npx serve`, Live Server de VS Code o cualquier hosting
> estático (Netlify, Vercel, GitHub Pages).

---

## Las 5 secciones

| # | Sección | Contenido |
| --- | --- | --- |
| 01 | **Expositor** | Escena a pantalla completa: entablado del salón + pieza 3D giratoria |
| 02 | **Colecciones** | Las 5 familias de la marca con su portada y enlace |
| 03 | **Modelos** | 458 productos reales, filtros por colección y «Mostrar más» |
| 04 | **Visual** | Galería de fotografía de producto ampliable |
| 05 | **Publicidad** | Campañas, marquee, WhatsApp y newsletter |

### Las 5 colecciones

1. **Marcas de Ganado** — `marcas-bovinas` (79 piezas)
2. **Cachas para Pistola** — `cachas-para-pistola` (204 piezas)
3. **Hebillas Vaqueras** — `hebillas-vaqueras` (115 piezas)
4. **Marcas Equinas** — `marcas-equinas` (60 piezas)
5. **Aretes de Ganado** — sin catálogo público: cotización por WhatsApp

---

## Estructura

```
index.html                 Estructura de las 5 secciones
css/styles.css             Sistema de diseño (variables, layout, componentes)
css/_fonts.css             Tipografías locales (woff2)
js/catalog.js              GENERADO: colecciones + 458 modelos con foto, precio y URL
js/app.js                  Interacciones: filtros, paginación, visor, lightbox
js/viewer.js               Motor three.js (escena, luces, GLB, presets por colección)
js/cursor-fire.js          Fuego que deja el cursor al moverse (canvas + partículas)
js/card-fire.js            Fuego de la transición de la tarjeta (campo de calor + humo)
tools/build-catalog.py     Pipeline que descarga el catálogo y las fotos desde Shopify
assets/img/modelos/        64 fotos locales (las primeras 16 de cada colección)
assets/img/recortes/       Las mismas piezas sin fondo (WebP con transparencia)
assets/img/colecciones/    Portadas de las 5 colecciones
assets/img/escena/         Fondo de la escena del expositor (entablado) y arte de la tarjeta
assets/img/logo/           Escudo, lockup y favicons
assets/img/marca/          Imágenes de campaña del taller
assets/fonts/              Cormorant Garamond + Jost (SIL Open Font License)
vendor/three/              three.js r187 (MIT) + addons
```

### Sobre las imágenes

- Las 64 primeras fotos de cada colección están **descargadas en el proyecto**
  (recortadas a 640 px y recomprimidas en JPEG).
- El resto de modelos usa la **CDN de Shopify** (`…&width=640`), de modo que el
  catálogo completo tiene foto sin cargar cientos de archivos al repositorio.
- Si una imagen falla, la tarjeta conserva el degradado de fondo.
- `assets/img/recortes/` guarda **cada pieza sin fondo** (WebP con transparencia,
  220 px), que es lo que se ve en la tira de muestras del expositor.

### Recortar el fondo de las piezas

```powershell
python -m pip install rembg onnxruntime
python tools\make-cutouts.py            # solo las que falten
python tools\make-cutouts.py --limit 20 # probar con una tanda
```

El script lee `js/catalog.js`, descarga la foto que falte (con SSL tolerante), quita el
fondo con `u2net`, recorta al contenido y escribe `assets/img/recortes/<id>.webp`.
Es idempotente: no vuelve a procesar lo que ya existe.

---

## Actualizar el catálogo

Cuando la tienda cambie de productos o precios:

```powershell
python tools\build-catalog.py
```

El script:

1. Lee las 4 colecciones con productos vía `products.json`.
2. Descarga las portadas y las primeras 16 fotos de cada colección.
3. Regenera `js/catalog.js` con **todos** los productos (nombre, precio, foto, URL).

> El certificado TLS del dominio de la tienda aparece vencido para Python; el script
> reintenta la descarga sin verificar en ese caso (solo lectura de catálogo público).

Configuración rápida en `tools/build-catalog.py`: `LOCAL_IMAGES_PER_SECTION`
(cuántas fotos se descargan), `PRODUCT_WIDTH` y la lista `SECTIONS`.

---

## Personalización

| Qué | Dónde |
| --- | --- |
| Nombre y lema de la marca | `brand` en [js/catalog.js](js/catalog.js) y el header/footer de [index.html](index.html) |
| URL de la tienda y WhatsApp | `SHOP_URL` / `WHATSAPP_URL` en [js/catalog.js](js/catalog.js) |
| Logo (escudo) | `assets/img/logo/escudo.png` |
| Lockup con texto | `assets/img/logo/lockup.png` |
| Favicons | `assets/img/logo/favicon.ico`, `favicon-32.png`, `apple-touch-icon.png` |
| Colores, tipografía, radios | variables `:root` en [css/styles.css](css/styles.css) |
| Cuántas tarjetas se muestran por tanda | `PAGE_SIZE` en [js/app.js](js/app.js) |
| Cuántas muestras aparecen bajo el visor | `SAMPLES_WINDOW` en [js/app.js](js/app.js) |
| Galería de la sección Visual | bloques `.gallery__item` en [index.html](index.html) |
| Fuego del cursor: colores, calor y humo | `PALETTE`, `simulate()`, `spawnSmoke()` y `spawnSpark()` en [js/cursor-fire.js](js/cursor-fire.js) |
| Fuego al cambiar de pieza en el visor | `PALETTE` y los emisores de `ignite()` en [js/card-fire.js](js/card-fire.js) |

La galería abre cada imagen en grande; para cambiar una foto basta con el
`data-photo` (ruta de la imagen) y el `data-title` (pie) de cada bloque.

---

## Modelos 3D (Blender)

Cada colección se modela con un script de Blender y se exporta como **GLB independiente**
(con su `.blend` editable y un render de control).

| Colección | Script | GLB | Estado |
| --- | --- | --- | --- |
| Cachas para Pistola | `tools/models/cachas.py` | `assets/models/cachas.glb` | listo |
| Marcas de Ganado | — | — | pendiente |
| Hebillas Vaqueras | — | — | pendiente |
| Marcas Equinas | — | — | pendiente |
| Aretes de Ganado | — | — | pendiente |

Regenerar las cachas (exporta GLB + `.blend` + preview):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" `
  --background --factory-startup --python tools\models\cachas.py
```

Salidas:

```
assets/models/cachas.glb             modelo final (2 nodos, ~13k triángulos, 3 materiales)
assets/models/blender/cachas.blend   escena editable (con cámara y luces del estudio)
assets/models/cachas-preview.jpg     render de control
```

El script parte de los paneles reales de una 1911 (`assets/models/source/cachas-1911-panels.glb`),
los orienta mirando a la cámara y les añade el medallón (óvalo de ónix, aro de oro y
cabeza de caballo en relieve con ojo y ollar). Todo es paramétrico: el perfil del
caballo vive en `HORSE_HEAD` (coordenadas 0..1), el tamaño del medallón en
`add_medallion()` y la disposición del par en `build()`.

> El perfil del caballo se puede probar antes de renderizar dibujándolo con PIL
> (polígono de `HORSE_HEAD` sobre fondo claro) para iterar rápido la silueta.

Para que el visor muestre un GLB, añade el campo `glb` a esa pieza en
[js/catalog.js](js/catalog.js). Hoy **ninguna pieza lo usa**: todas se presentan como
tarjeta con su foto recortada. El catálogo generado ya no usa el campo `glb` de la
colección.

---

## Expositor (escena 3D)

La primera sección es una **escena a pantalla completa**, sin textos ni marcos:

- Fondo: `assets/img/escena/entablado.jpg` (recorte del entablado del salón). Se
  cambia reemplazando ese archivo o el `src` de `.hero__bg` en `index.html`.
- Encima, un `<canvas>` transparente con la pieza 3D. El visor alinea la **base del
  modelo con la línea del suelo** de la foto (`groundFraction`), ajusta el tamaño con
  `fitMargin` y dibuja un **reflejo tenue** de la pieza para asentarla en el entablado;
  los tres valores se configuran en `js/app.js`.
- Iluminación de salón: entorno cálido propio (`saloonEnvironment()`) más una luz
  principal cálida y un rebote rojizo, para que el metal pertenezca a la escena.
- **Muestras contextuales** debajo de la pieza: una tira con las demás piezas de la
  misma colección (la actual resaltada), **recortadas sin fondo** para que se vean
  flotando en la escena. Al tocar una, cambia el modelo en el visor sin mover la página.
- Controles discretos abajo a la izquierda (anterior · 360° · reencuadrar · siguiente) y
  una **flecha flotante** en el centro que baja con un desplazamiento suave hasta
  Colecciones. También funcionan las flechas del teclado y arrastrar un `.glb`.
- **Menú de colecciones** (`.vmenu`, generado por `renderViewerMenu()` en
  `js/app.js`): cambia directamente lo que se ve en el visor —Marcas de Ganado, Cachas,
  Hebillas, Marcas Equinas— sin salir de la escena; la tira de muestras y el estado
  activo se sincronizan solos (`syncViewerMenu()`). En escritorio va en columna a la
  derecha; por debajo de 900 px pasa a una **columna deslizable con el dedo en el
  costado izquierdo**, con etiquetas cortas (Marcas · Cachas · Hebillas · Equinas).

---

## Visor GLB

- **Con modelo 3D**: hoy el visor no carga ningún GLB; el modelo de Blender
  (`assets/models/cachas.glb`) sigue en el proyecto listo para cuando se retome. Para
  mostrarlo basta añadir `glb: "assets/models/cachas.glb"` a esa pieza en
  `js/catalog.js`.
- **Modo tarjeta (actual)**: el visor muestra la **pieza real recortada**
  (`assets/img/recortes/<id>.webp`) presentada como una **tarjeta de colección**:
  el contorno es la obra de `assets/img/escena/card-marco.jpg` recortada a la tarjeta,
  con bisel metálico y estrellas de espuela en los laterales; la **ventana** lleva
  detrás de la pieza la escena de `assets/img/escena/card-fondo.jpg` (desenfocada y
  un poco oscurecida) y, debajo, la **placa con el nombre** de la pieza. El **reverso**
  lleva el póster western (`assets/img/escena/cuadro-wildwest.jpg`), así que al girar
  la tarjeta se ve por detrás.
  El arte se compone por código (`cardArtTexture()`, `namePlateTexture()`,
  `windowBackdropTexture()`, `posterCanvas()` en `js/viewer.js`); la geometría, la
  proporción y los márgenes están en el objeto `CARD`. Para cambiar el diseño del
  marco o el fondo de la ventana basta reemplazar `card-marco.jpg` o `card-fondo.jpg`
  (proporción vertical). En modo tarjeta el encuadre usa un margen 1,5× mayor
  (`_frame()`) y el suelo sube 4 puntos para que la tarjeta no quede pegada a la tira
  de muestras.
- **Levitación**: la tarjeta se eleva del suelo (`CARD_HOVER`), entra subiendo
  (`CARD_RISE`, ease-out de ~1,1 s) y queda con un vaivén muy lento (`CARD_BOB`,
  medio ciclo de ~6 s); el reflejo del entablado la acompaña. Al cambiar de pieza
  se levanta una **bocanada de humo negro grande** que se acumula bajo la tarjeta y
  se abre hacia los lados (`_emitSmoke()`: 28 sprites oscuros que crecen hasta ~1,7
  unidades y se desvanecen en ~2 s) y, encima, **la tarjeta se quema**: 14 **llamas de
  vela** repartidas por la base, los costados, la cara y el borde superior
  (`_emitFire()` + `flameTexture()`), que titilan, se encienden y se consumen en
  2–3 s cada una, más un **fogonazo de luz cálida** (`fireLight`) que tiñe el
  entablado de rojo. El fuego se apaga solo; el humo termina de disiparse después.
  Cuando se modele esa colección en Blender, el GLB pasa a mandar automáticamente.
- Para mostrar un GLB real, añade `glb: "https://…/pieza.glb"` al modelo en
  `js/catalog.js`; el visor lo cargará y reemplazará la foto.
- También se puede probar sin tocar el catálogo:
  - `index.html?glb=https://…/pieza.glb`
  - `index.html?model=cacha-204` (pieza del catálogo)
  - `index.html?section=hebillas` (filtro inicial)
  - Arrastrar un `.glb` sobre la escena
- Normaliza cualquier modelo (lo centra y escala), reproduce su primera animación,
  muestra progreso de carga y avisa si el archivo falla o si no hay WebGL.

---

## Créditos

- Fotografías, nombres y precios: tienda oficial de Luxe Grip And Cattle Brand.
- [three.js](https://threejs.org) r187 — MIT (`vendor/three/LICENSE`).
- Cormorant Garamond y Jost — SIL Open Font License.
- Base 3D de las cachas: «[1911 Pistol](https://sketchfab.com/3d-models/1911-pistol-c8ab67a3cde34a9a92d57f3aea555e48)»
  de [Hxnterr](https://sketchfab.com/Hxnterr) — licencia
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se usaron únicamente los
  paneles de la empuñadura, reorientados y ampliados con medallón, aro y cabeza de
  caballo. La atribución también aparece en el pie de página del sitio.
