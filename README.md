# Altura del Valle

Demo inmobiliaria estática de una torre ficticia de once pisos. Incluye un selector sobre la fachada, fichas con disponibilidad ilustrativa y dos tipologías con maquetas e interiores.

## Abrir localmente

Ejecuta `python3 -m http.server 3000` desde esta carpeta y visita `http://localhost:3000`.

## Publicar en GitHub Pages

En **Settings → Pages**, elige **Deploy from a branch**, selecciona `main` y `/(root)`.

Los datos de ejemplo se editan en `app.js`. Las imágenes de `assets/` son ilustrativas.

## Recorrido y modelos

Los pisos 1 al 10 abren el recorrido 360° de Mirador con ocho panoramas. El piso 11 abre Horizonte con diez. La página compartida vive en `recorrido-horizonte/` y selecciona la escena de Blender correspondiente según el piso. Los marcadores enlazan los espacios y el recorrido conserva la unidad seleccionada al regresar a la torre. La escala es conceptual.

Las dos tipologías incluyen una maqueta WebGL de su distribución completa y una galería de imágenes independiente. La vista exterior se comparte entre todos los pisos. Los GLB usan compresión Draco y texturas KTX2. Three.js y Pannellum están incluidos como archivos estáticos, por lo que Coolify puede servir el repositorio con la estrategia **Static**. El mobiliario y los materiales incorporan recursos CC0 de [Poly Haven](https://polyhaven.com/license).

## Escena fuente

El montaje de Blender está en `tools/construir-departamentos.py`. Requiere Blender con Cycles y Python con Pillow para preparar los recursos. Desde la raíz:

```sh
python3 tools/descargar-recursos-3d.py /tmp/altura-recursos
blender -b --python tools/construir-departamentos.py -- --assets /tmp/altura-recursos --output /tmp/altura-horizonte --exterior assets/exterior-neutro.webp
```

Añade `--mirador` y usa otra carpeta de salida para construir Mirador. Para renderizar las vistas esféricas de Horizonte, añade `--renders-only --panoramas --panorama-width 4096`. Estas operaciones son de autoría y no forman parte del despliegue estático.
