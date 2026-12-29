# BaixaGif

Site local em português para localizar e baixar fotos, vídeos e GIFs publicados em posts públicos do X. O app não solicita login, senha nem chave da API do X.

## Rodar localmente

1. Instale Node.js 20 ou superior.
2. Na pasta do projeto, instale a dependência do servidor:

   ```bash
   npm install
   ```

3. Inicie o site:

   ```bash
   npm start
   ```

4. Abra [http://localhost:3000](http://localhost:3000), cole um link de post público do X e pressione **Baixar**. Ao colar o link, a prévia é buscada automaticamente.
5. Execute os testes com:

   ```bash
   npm test
   ```

Para preparar downloads de vídeo compatíveis com celulares e converter GIFs, instale o **ffmpeg** e deixe `ffmpeg` e `ffprobe` disponíveis no `PATH`. No Ubuntu/Debian, por exemplo: `sudo apt install ffmpeg`. O servidor inspeciona o vídeo, remuxa streams compatíveis com `faststart` e converte as demais origens para H.264 Main, `yuv420p` e AAC. Se a origem não tiver áudio, adiciona uma faixa AAC silenciosa. A conversão para GIF usa até os primeiros 15 segundos, com largura máxima de 720 pixels e 12 quadros por segundo; a origem de GIF é limitada a 120 MB.

## Deploy grátis no Render

O repositório inclui um `Dockerfile` que instala o ffmpeg no container, então o botão de GIF também funciona no deploy.

1. Crie um repositório Git no GitHub e envie os arquivos do projeto.
2. Crie uma conta no Render e conecte sua conta do GitHub.
3. No painel, escolha **New → Web Service** e selecione o repositório.
4. Em **Language/Runtime**, escolha **Docker**. O Render detecta o `Dockerfile` na raiz.
5. Selecione a instância **Free** e crie o serviço.
6. Aguarde o build e abra o endereço `onrender.com` que o painel mostrar.
7. Teste com um link público do X e tente baixar uma foto ou MP4. Em seguida, teste **Converter para GIF**.

O plano gratuito do Render pode suspender o serviço após 15 minutos sem tráfego; a primeira visita depois disso pode levar cerca de um minuto para acordar. Confira os limites atuais antes de publicar: [instâncias gratuitas do Render](https://render.com/docs/free) e [serviços web do Render](https://render.com/docs/web-services).

## Como os posts são consultados

O servidor consulta a API pública do [FxEmbed/FxTwitter](https://docs.fxembed.com/api/introduction/) para obter a mídia de um post. Esse serviço é de terceiros; disponibilidade, formato e limites podem mudar. O app só aceita links de posts do X/Twitter e só baixa arquivos de domínios de mídia do X. Um post privado, removido ou que o serviço não consiga consultar aparece como indisponível.

## Anúncios e direitos

O HTML marca três áreas de anúncio como `ESPAÇO DE ANÚNCIO ADSENSE`. Elas são espaços visuais, sem código real do AdSense. O BaixaGif baixa apenas mídia de posts públicos; use os arquivos respeitando os direitos de quem publicou.
