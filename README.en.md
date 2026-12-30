Português · English · Español · Français · 日本語 · Deutsch · हिन्दी ([Português](README.md) · [English](README.en.md) · [Español](README.es.md) · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md))

# BaixaGif

A Portuguese-language site for downloading photos, MP4 videos, and GIFs from public X/Twitter posts, with no login or password. Paste the post link, check the preview, and choose how to download it.

Videos are delivered as MP4 files compatible with your phone's gallery, even when the original video has no audio track.

## How to run

Requirements: Node.js 20 or later and ffmpeg/ffprobe on PATH.

```bash
npm install
npm start
```

Open http://localhost:3000, paste a link to a public X post, and press Download.

Tests: npm test

## Deployment

The repository includes a Dockerfile with ffmpeg, ready for free deployment on Render as a Docker Web Service on the Free instance.

## How it works

The server queries the public FxEmbed/FxTwitter API to retrieve the post media. Only links to public X/Twitter posts are accepted, and files are served only from X media domains. Private or removed posts appear as unavailable.

Use downloaded files in accordance with the publisher's rights.

## License

CC BY-NC 4.0: you may view, study, and edit it, but you may not sell it or use it for commercial purposes. See the LICENSE file.

## Author

João Pedro (Gertekne) — website: https://joaopedrooliveira.vercel.app · GitHub: https://github.com/jpedrooliveira-dl · Instagram: https://www.instagram.com/joaopedroodl/ · X: https://x.com/Joaopedro26dev
