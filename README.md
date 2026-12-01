# Altura del Valle

Demo inmobiliaria estática de una torre ficticia de once pisos. Incluye un selector sobre la fachada, fichas con disponibilidad ilustrativa y dos tipologías con maquetas e interiores.

## Abrir localmente

Ejecuta `python3 -m http.server 3000` desde esta carpeta y visita `http://localhost:3000`.

## Publicar en GitHub Pages

En **Settings → Pages**, elige **Deploy from a branch**, selecciona `main` y `/(root)`.

Los datos de ejemplo se editan en `app.js`. Las imágenes de `assets/` son ilustrativas.

## Recorrido 3D

El visor WebGL se carga al abrir la distribución. La maqueta se puede girar y acercar. Mirador tiene cámaras de sala, cocina y recámara. El piloto detallado de Horizonte abarca sala, cocina y terraza. La cámara exterior de ambas tipologías usa el mismo fondo ilustrativo en todos los pisos. La galería ilustrativa, con acabado fotográfico, se abre de forma independiente al visor. Las vistas de Horizonte parten de los renders del piloto de Blender.

Three.js y los decodificadores Draco y KTX2 se sirven desde `vendor/three/`. Los modelos GLB incluyen `KHR_draco_mesh_compression` y Horizonte añade `KHR_texture_basisu`. El mobiliario y los materiales de Horizonte incorporan recursos CC0 de [Poly Haven](https://polyhaven.com/license). El sitio terminado sigue siendo estático y no necesita instalar dependencias en Coolify.

Para regenerar el modelo conceptual de Mirador desde la raíz del repositorio:

```sh
npm install --prefix tools --no-save --no-package-lock three@0.180.0 @gltf-transform/core@4.2.1 @gltf-transform/extensions@4.2.1 @gltf-transform/functions@4.2.1 draco3dgltf@1.5.7
node tools/build-models.mjs
```
