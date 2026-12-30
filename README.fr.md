Português · English · Español · Français · 日本語 · Deutsch · हिन्दी ([Português](README.md) · [English](README.en.md) · [Español](README.es.md) · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md))

# BaixaGif

Site en portugais permettant de télécharger des photos, des vidéos MP4 et des GIF de publications publiques X/Twitter, sans identifiant ni mot de passe. Collez le lien de la publication, vérifiez l’aperçu et choisissez le mode de téléchargement.

Les vidéos sont fournies au format MP4, compatible avec la galerie du téléphone, même lorsque la vidéo d’origine n’a pas de piste audio.

## Lancement

Prérequis : Node.js 20 ou version ultérieure et ffmpeg/ffprobe dans le PATH.

```bash
npm install
npm start
```

Ouvrez http://localhost:3000, collez le lien d’une publication publique X et cliquez sur Télécharger.

Tests : npm test

## Déploiement

Le dépôt inclut un Dockerfile avec ffmpeg, prêt pour un déploiement gratuit sur Render en tant que service Web Docker sur l’instance Free.

## Fonctionnement

Le serveur interroge l’API publique FxEmbed/FxTwitter pour récupérer le média de la publication. Seuls les liens vers des publications publiques X/Twitter sont acceptés, et les fichiers proviennent uniquement des domaines média de X. Les publications privées ou supprimées sont indiquées comme indisponibles.

Utilisez les fichiers téléchargés dans le respect des droits de leur auteur.

## Licence

CC BY-NC 4.0 : vous pouvez consulter, étudier et modifier le projet, mais vous ne pouvez ni le vendre ni l’utiliser à des fins commerciales. Consultez le fichier LICENSE.

## Auteur

João Pedro (Gertekne) — site : https://joaopedrooliveira.vercel.app · GitHub : https://github.com/jpedrooliveira-dl · Instagram : https://www.instagram.com/joaopedroodl/ · X : https://x.com/Joaopedro26dev
