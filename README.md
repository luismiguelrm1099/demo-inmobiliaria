# Altura del Valle

Demo inmobiliaria estática de una torre ficticia de once pisos. Incluye un selector sobre la fachada, fichas con disponibilidad ilustrativa y dos tipologías con maquetas e interiores.

## Abrir localmente

Ejecuta `python3 -m http.server 3000` desde esta carpeta y visita `http://localhost:3000`.

## Publicar en GitHub Pages

En **Settings → Pages**, elige **Deploy from a branch**, selecciona `main` y `/(root)`.

Los datos de ejemplo se editan en `app.js`. Las imágenes de `assets/` son ilustrativas.

## Recorrido 3D

El visor WebGL se carga al abrir la distribución. La maqueta se puede girar y acercar. Las cámaras de sala, cocina y recámara muestran el mismo modelo a la altura de los ojos. Las imágenes de respaldo y la galería se capturaron desde ese modelo.

Three.js y el decodificador Draco se sirven desde `vendor/three/`. Los modelos GLB incluyen la extensión `KHR_draco_mesh_compression`. El sitio terminado sigue siendo estático y no necesita instalar dependencias en Coolify.

Para regenerar los modelos conceptuales desde la raíz del repositorio:

```sh
npm install --prefix tools --no-save --no-package-lock three@0.180.0 @gltf-transform/core@4.2.1 @gltf-transform/extensions@4.2.1 @gltf-transform/functions@4.2.1 draco3dgltf@1.5.7
node tools/build-models.mjs
```
