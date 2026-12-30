Português · English · Español · Français · 日本語 · Deutsch · हिन्दी ([Português](README.md) · [English](README.en.md) · [Español](README.es.md) · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md))

# BaixaGif

Sitio en portugués para descargar fotos, vídeos MP4 y GIF de publicaciones públicas de X/Twitter, sin iniciar sesión ni usar contraseña. Pega el enlace de la publicación, comprueba la vista previa y elige cómo descargar el archivo.

Los vídeos se entregan en MP4 compatible con la galería del móvil, incluso cuando el vídeo original no tiene pista de audio.

## Cómo ejecutarlo

Requisitos: Node.js 20 o superior y ffmpeg/ffprobe en el PATH.

```bash
npm install
npm start
```

Abre http://localhost:3000, pega el enlace de una publicación pública de X y pulsa Descargar.

Pruebas: npm test

## Despliegue

El repositorio incluye un Dockerfile con ffmpeg, listo para desplegar gratis en Render como servicio web Docker con la instancia Free.

## Cómo funciona

El servidor consulta la API pública de FxEmbed/FxTwitter para obtener el contenido multimedia de la publicación. Solo se aceptan enlaces a publicaciones públicas de X/Twitter, y los archivos proceden únicamente de dominios multimedia de X. Las publicaciones privadas o eliminadas aparecen como no disponibles.

Utiliza los archivos descargados respetando los derechos de quien los publicó.

## Licencia

CC BY-NC 4.0: puedes verlo, estudiarlo y editarlo, pero no puedes venderlo ni usarlo con fines comerciales. Consulta el archivo LICENSE.

## Autor

João Pedro (Gertekne) — sitio: https://joaopedrooliveira.vercel.app · GitHub: https://github.com/jpedrooliveira-dl · Instagram: https://www.instagram.com/joaopedroodl/ · X: https://x.com/Joaopedro26dev
