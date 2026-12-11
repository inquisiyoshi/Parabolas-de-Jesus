# Parábolas de Jesús | Religión 390R

Aplicación web interactiva bilingüe (Español / English) para el estudio profundo de las 29 parábolas y enseñanzas simbólicas de Jesucristo según el programa de Religión 390R de La Iglesia de Jesucristo de los Santos de los Últimos Días.

## Estructura de archivos

- `index.html` — Estructura principal HTML5 semántica.
- `styles.css` — Hoja de estilos CSS3 con paleta de pergamino, verde olivo oscuro, blanco cálido, dorado discreto y marrón suave; diseño responsive y modo de lectura sin distracciones.
- `data.js` — Base de datos completa con las 29 fichas (contexto histórico, enseñanza central, datos curiosos, referencias cruzadas en los cuatro libros canónicos, análisis doctrinal SUD, preguntas de reflexión, aplicación personal, fuentes oficiales e ilustraciones SVG únicas como marca de agua).
- `app.js` — Lógica en JavaScript puro (Vanilla JS): navegación, buscador, filtros por Evangelio/categoría/favoritos, orden alfabético, cambio de idioma ES/EN sin perder la ficha abierta, notas personales, progreso del curso, índice general, compartir y persistencia en `localStorage`.
- `manifest.json` y `service-worker.js` — Soporte PWA y funcionamiento sin conexión.
- `assets/hero-jesus-teaching.jpg` — Ilustración principal para la página de inicio.

## Ejecución local

1. Descarga y descomprime la carpeta del proyecto.
2. Abre un servidor local (recomendado para que funcione el Service Worker):
   ```bash
   python3 -m http.server 8000
   ```
   Luego abre `http://localhost:8000` en tu navegador.
   *(También puedes abrir `index.html` directamente en el navegador).*

## Publicación en GitHub Pages

1. Crea un repositorio en GitHub y sube todos los archivos de esta carpeta en la raíz del repositorio (o en la carpeta `/docs`).
2. Ve a **Settings → Pages**.
3. En **Source**, selecciona la rama `main` y la carpeta `/ (root)`.
4. Guarda los cambios; en pocos minutos tu sitio estará disponible en `https://<tu-usuario>.github.io/<tu-repositorio>/`.
