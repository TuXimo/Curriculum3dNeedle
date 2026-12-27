# Máximo Brunetti — Portfolio 3D

Proyecto web independiente desarrollado con Three.js, TypeScript y Vite.

[Ver el portfolio](https://3d.maximobrunetti.com.ar/)

La rama `main` contiene la versión Three.js. Netlify compila esa rama y sirve `dist/` en el dominio público. GitHub Actions también publica `dist/` en GitHub Pages. La [versión anterior en Needle y Unity](https://github.com/TuXimo/Curriculum3dNeedle/tree/needle-legacy) se conserva en `needle-legacy`.

## Ejecutar

Requiere Node.js 22.12 o posterior.

```sh
npm install
npm run dev
```

Para generar la carpeta que se sube al hosting:

```sh
npm run build
npm run preview
```

El resultado de producción se guarda en `dist/`. Se puede servir desde un hosting estático.

## Editar el portfolio

- `src/config/portfolio.json` contiene las secciones, objetos interactivos, nombres de los puntos de cámara, parámetros de transición e iluminación, y textos del currículum.
- `public/models/curriculum.glb` contiene los modelos, materiales, luces y transformaciones de la escena. Podés reemplazarlo por otro GLB conservando los identificadores de los objetos referenciados en la configuración.
- Los identificadores se leen desde `extras.portfolioId` del nodo glTF o, si no existe, su nombre.
- Cada vista tiene un objeto para la posición de la cámara y otro para el punto al que mira. Las posiciones se toman en coordenadas globales desde el modelo.
- `public/sky/` y `public/textures/` contienen los recursos visuales externos. Los decodificadores Draco locales permiten cargar la geometría comprimida sin servicios externos.
- `src/scene/`, `src/camera/`, `src/interactions/` y `src/ui/` contienen el código de renderizado, navegación, selección e interfaz.

Los textos del portátil y el bloc se generan a partir de la configuración como texturas en tiempo de ejecución. Las etiquetas visibles se mantienen en inglés como en el portfolio original.

## Controles

- Seleccionar una sección o un objeto directamente en el mundo, o mediante los controles de navegación. En pantallas anchas con mouse, el botón inferior derecho despliega el menú y Escape lo cierra.
- Flechas izquierda/derecha o Q/E para recorrer los objetos.
- Escape o la flecha de regreso para volver a la vista anterior.
- Arrastrar donde la vista permite rotación.
- Pantalla completa desde el botón superior derecho.

## Recursos migrados

El GLB incluye 424 nodos, geometría Draco, texturas estándar y puntos de referencia con identificadores estables. Las extensiones de Needle se extrajeron durante la conversión. Los shaders de contorno, la interfaz y las transiciones fueron implementados con Three.js y APIs web.

## Iluminación y movimiento ambiental

La escena usa mapeo de tonos lineal y suaviza los bordes en los buffers del posprocesado cuando la resolución y la GPU lo permiten. La exposición, la intensidad de las luces y el bloom se ajustan en `src/config/portfolio.json`. Los colores de las luces se toman del GLB. El fondo visible se genera en `src/scene/sky.ts`. La nebulosa se calcula una vez al cargar la escena y las estrellas se dibujan aparte. El centelleo respeta la preferencia de movimiento reducido. Las seis imágenes de `public/sky/` se mantienen para la iluminación y los reflejos.

El modelo de producción conserva la geometría Draco del original. Las texturas grandes se recomprimieron en JPEG y WebP. Las del OVNI y el fondo de pantalla tienen un máximo de 1024 px por lado y las del portapapeles, 512 px. La copia de edición `source-assets/curriculum.original.glb` se conserva localmente fuera del repositorio. El modelo optimizado incluido en `public/` alcanza para compilar y ejecutar el proyecto.

Si reemplazás el GLB, conservá los nodos `Ovni`, `Anillo`, `Stones` y `Sign` que usa `src/scene/ambient.ts`. La preferencia de movimiento reducido del sistema desactiva el movimiento ambiental y la rotación automática de cámara.


El ángulo inicial `home.azimuth` está en radianes y se mide alrededor del objetivo de la cámara. La vista inicial se aleja en pantallas angostas para que entren ambos carteles. El modelo de producción tiene fondo negro mate y patas turquesa en el cartel. Las letras de la terminal tienen menos profundidad para mejorar su lectura. En los grupos `GameObject-358`, `GameObject-369`, `GameObject-390` y `GameObject-409` se usaron escala local Y de 0,28 y desplazamiento Y de 18 para mantener la cara frontal en su lugar. La configuración oculta el marco duplicado `yuvarlaküs-002-96` y utiliza `yuvarlaküs-002-98` para resaltar la estructura.
