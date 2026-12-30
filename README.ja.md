Português · English · Español · Français · 日本語 · Deutsch · हिन्दी ([Português](README.md) · [English](README.en.md) · [Español](README.es.md) · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md))

# BaixaGif

公開X/Twitter投稿の写真、MP4動画、GIFを、ログインやパスワードなしでダウンロードできるポルトガル語のサイトです。投稿リンクを貼り付けてプレビューを確認し、ダウンロード方法を選びます。

動画は、元の動画に音声トラックがない場合も、スマートフォンのギャラリーで再生できるMP4形式で提供されます。

## 起動方法

必要なもの：Node.js 20以上、PATH上のffmpeg/ffprobe。

```bash
npm install
npm start
```

http://localhost:3000 を開き、公開X投稿のリンクを貼り付けて「ダウンロード」を押します。

テスト：npm test

## デプロイ

リポジトリにはffmpegを含むDockerfileがあり、RenderのFreeインスタンスでDocker Web Serviceとして無料デプロイできます。

## 仕組み

サーバーは公開FxEmbed/FxTwitter APIに問い合わせて投稿のメディアを取得します。受け付けるのは公開X/Twitter投稿のリンクのみで、ファイルはXのメディアドメインからのみ取得されます。非公開または削除済みの投稿は利用不可として表示されます。

ダウンロードしたファイルは、投稿者の権利を尊重してご利用ください。

## ライセンス

CC BY-NC 4.0：閲覧、学習、編集はできますが、販売や商用利用はできません。LICENSEファイルをご確認ください。

## 作者

João Pedro (Gertekne) — サイト：https://joaopedrooliveira.vercel.app · GitHub：https://github.com/jpedrooliveira-dl · Instagram：https://www.instagram.com/joaopedroodl/ · X：https://x.com/Joaopedro26dev
