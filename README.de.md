Português · English · Español · Français · 日本語 · Deutsch · हिन्दी ([Português](README.md) · [English](README.en.md) · [Español](README.es.md) · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md))

# BaixaGif

Eine portugiesischsprachige Website zum Herunterladen von Fotos, MP4-Videos und GIFs aus öffentlichen X/Twitter-Beiträgen, ohne Anmeldung und Passwort. Füge den Beitragslink ein, prüfe die Vorschau und wähle den Download aus.

Videos werden als MP4-Dateien bereitgestellt, die mit der Galerie des Smartphones kompatibel sind, auch wenn das Originalvideo keine Audiospur hat.

## Starten

Voraussetzungen: Node.js 20 oder neuer und ffmpeg/ffprobe im PATH.

```bash
npm install
npm start
```

Öffne http://localhost:3000, füge den Link zu einem öffentlichen X-Beitrag ein und klicke auf Herunterladen.

Tests: npm test

## Bereitstellung

Das Repository enthält ein Dockerfile mit ffmpeg und kann kostenlos als Docker-Web-Service auf der Free-Instanz von Render bereitgestellt werden.

## Funktionsweise

Der Server fragt die öffentliche FxEmbed/FxTwitter-API ab, um die Medien des Beitrags abzurufen. Akzeptiert werden nur Links zu öffentlichen X/Twitter-Beiträgen; Dateien stammen ausschließlich von X-Mediendomains. Private oder entfernte Beiträge werden als nicht verfügbar angezeigt.

Verwende heruntergeladene Dateien unter Beachtung der Rechte der Urheber.

## Lizenz

CC BY-NC 4.0: Du darfst das Projekt ansehen, studieren und bearbeiten, aber nicht verkaufen oder kommerziell nutzen. Siehe die Datei LICENSE.

## Autor

João Pedro (Gertekne) — Website: https://joaopedrooliveira.vercel.app · GitHub: https://github.com/jpedrooliveira-dl · Instagram: https://www.instagram.com/joaopedroodl/ · X: https://x.com/Joaopedro26dev
