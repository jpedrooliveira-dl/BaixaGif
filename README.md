Português · English · Español · Français · 日本語 · Deutsch · हिन्दी ([Português](README.md) · [English](README.en.md) · [Español](README.es.md) · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md))

# BaixaGif

Site em português para baixar foto, vídeo em MP4 e GIF de posts públicos do X/Twitter, sem login e sem senha. Cole o link do post, confira a prévia e escolha como baixar.

Os vídeos são entregues em MP4 compatível com a galeria do celular, inclusive quando o vídeo original não tem faixa de áudio.

## Como rodar

Requisitos: Node.js 24.x. `ffmpeg` e `ffprobe` habilitam a normalização para MP4 H.264/AAC e a conversão para GIF. Se alguma ferramenta não estiver instalada, o servidor registra um aviso e entrega o vídeo original sem conversão.

```bash
npm install
npm start
```

Abra http://localhost:3000, cole o link de um post público do X e pressione Baixar.

Testes: npm test

## Deploy

O Dockerfile usa Node 24 e instala ffmpeg/ffprobe. No Cloud Run, ele permite a conversão de mídia; se o serviço for iniciado sem essas ferramentas, o download de vídeo continua disponível no formato original e o servidor registra o fallback no log.

## Como funciona

O servidor consulta a API pública do FxEmbed/FxTwitter para obter a mídia do post. Só links de posts públicos do X/Twitter são aceitos, e os arquivos vêm apenas dos domínios de mídia do X. Post privado ou removido aparece como indisponível.

Use os arquivos baixados respeitando os direitos de quem publicou.

## Licença

CC BY-NC 4.0: pode abrir, estudar e editar, mas não pode vender nem usar para fins comerciais. Veja o arquivo LICENSE.

## Autor

João Pedro (Gertekne) — site: https://joaopedrooliveira.vercel.app · GitHub: https://github.com/jpedrooliveira-dl · Instagram: https://www.instagram.com/joaopedroodl/ · X: https://x.com/Joaopedro26dev
