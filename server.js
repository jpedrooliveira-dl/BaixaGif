'use strict';

const express = require('express');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const { spawn, spawnSync } = require('node:child_process');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const PORT = Number(process.env.PORT) || 3000;
const API_BASE = 'https://api.fxtwitter.com/2/status/';
const X_HOSTS = new Set(['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com']);
const MEDIA_HOSTS = new Set(['pbs.twimg.com', 'video.twimg.com']);
const MAX_GIF_INPUT_BYTES = 120 * 1024 * 1024;
const MAX_VIDEO_INPUT_BYTES = 512 * 1024 * 1024;
const LAST_COMMIT_URL = 'https://api.github.com/repos/jpedrooliveira-dl/BaixaGif/commits/main';
const LAST_UPDATE_FALLBACK = '2026-12-30';
const LAST_UPDATE_CACHE_TTL_MS = 60 * 60 * 1000;

class InvalidPostUrlError extends Error {}
class InvalidMediaUrlError extends Error {}

function parseXPostUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) throw new InvalidPostUrlError();

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new InvalidPostUrlError();
  }

  if (url.protocol !== 'https:' || !X_HOSTS.has(url.hostname.toLowerCase()) || url.username || url.password) {
    throw new InvalidPostUrlError();
  }

  const match = url.pathname.match(/(?:^|\/)status\/(\d+)(?:\/|$)/i);
  if (!match) throw new InvalidPostUrlError();
  return match[1];
}

function safeMediaUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new InvalidMediaUrlError();
  }
  if (url.protocol !== 'https:' || !MEDIA_HOSTS.has(url.hostname.toLowerCase()) || url.username || url.password || url.port) {
    throw new InvalidMediaUrlError();
  }
  return url;
}

function forceOriginalImageUrl(value) {
  const url = safeMediaUrl(value);
  url.searchParams.set('name', 'orig');
  return url.toString();
}

function isMp4Url(value) {
  try {
    const url = safeMediaUrl(value);
    return /\.mp4$/i.test(url.pathname) || url.searchParams.get('format') === 'mp4';
  } catch {
    return false;
  }
}

function safeVideoSourceUrl(value) {
  const url = safeMediaUrl(value);
  if (url.hostname !== 'video.twimg.com' || /\.m3u8$/i.test(url.pathname)) throw new InvalidMediaUrlError();
  return url;
}

function isVideoSourceUrl(value) {
  try { safeVideoSourceUrl(value); return true; } catch { return false; }
}

function hasMediaCommand(command) {
  const result = spawnSync(command, ['-version'], { stdio: 'ignore' });
  return !result.error && result.status === 0;
}

function originalVideoDetails(mediaUrl, sourceContentType) {
  const extensionTypes = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.m4v': 'video/x-m4v',
    '.mkv': 'video/x-matroska'
  };
  const urlExtension = path.extname(safeVideoSourceUrl(mediaUrl).pathname).toLowerCase();
  const sourceType = String(sourceContentType || '').split(';')[0].trim().toLowerCase();
  const extensionByType = Object.fromEntries(Object.entries(extensionTypes).map(([extension, type]) => [type, extension]));
  const extension = extensionTypes[urlExtension] ? urlExtension : (extensionByType[sourceType] || '.mp4');
  const contentType = /^video\/[a-z0-9.+-]+$/.test(sourceType) ? sourceType : (extensionTypes[extension] || 'application/octet-stream');
  return { fileName: `baixagif-video${extension}`, contentType };
}

function bestMp4(item) {
  const formats = Array.isArray(item.formats) ? item.formats : [];
  const mp4s = formats
    .filter((format) => format && String(format.container || '').toLowerCase() === 'mp4' && isMp4Url(format.url))
    .sort((a, b) => (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0));
  if (mp4s.length) return safeMediaUrl(mp4s[0].url).toString();

  for (const candidate of [item.transcode_url, item.url]) {
    if (candidate && isMp4Url(candidate)) return safeMediaUrl(candidate).toString();
  }
  return null;
}

function bestVideoSource(item) {
  const formats = Array.isArray(item.formats) ? item.formats : [];
  const validFormats = formats
    .filter((format) => format && isVideoSourceUrl(format.url))
    .sort((a, b) => (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0));
  const mp4 = validFormats.find((format) => String(format.container || '').toLowerCase() === 'mp4' && isMp4Url(format.url));
  if (mp4) return safeVideoSourceUrl(mp4.url).toString();
  if (validFormats.length) return safeVideoSourceUrl(validFormats[0].url).toString();

  for (const candidate of [item.transcode_url, item.url]) {
    if (candidate && isVideoSourceUrl(candidate)) return safeVideoSourceUrl(candidate).toString();
  }
  return null;
}

function normalizeMedia(post) {
  const source = post && post.media;
  if (!source || typeof source !== 'object') return [];

  let entries;
  if (Array.isArray(source.all) && source.all.length) {
    entries = source.all;
  } else {
    entries = [
      ...(Array.isArray(source.photos) ? source.photos.map((item) => ({ ...item, type: item.type || 'photo' })) : []),
      ...(Array.isArray(source.videos) ? source.videos : [])
    ];
  }

  const normalized = [];
  const seen = new Set();
  for (const item of entries) {
    if (!item || typeof item !== 'object') continue;
    const kind = String(item.type || '').toLowerCase();
    const imageCandidate = kind === 'photo' || kind === 'mosaic_photo' || (item.url && safeHostIsPhoto(item.url));

    if (imageCandidate) {
      const originalCandidate = item.formats && (item.formats.jpeg || item.formats.webp) || item.url;
      if (!originalCandidate) continue;
      let previewUrl;
      let originalUrl;
      try {
        previewUrl = safeMediaUrl(item.url || originalCandidate).toString();
        originalUrl = forceOriginalImageUrl(originalCandidate);
      } catch {
        continue;
      }
      const key = `photo:${originalUrl}`;
      if (seen.has(key)) continue;
      seen.add(key);
      normalized.push({
        type: 'photo',
        previewUrl,
        originalUrl,
        width: positiveNumber(item.width),
        height: positiveNumber(item.height),
        altText: typeof item.altText === 'string' ? item.altText : ''
      });
      continue;
    }

    if (kind === 'video' || kind === 'gif') {
      const mp4Url = bestVideoSource(item);
      if (!mp4Url) continue;
      const thumbnail = item.thumbnail_url || item.thumbnail || '';
      let previewUrl = mp4Url;
      if (thumbnail) {
        try { previewUrl = safeMediaUrl(thumbnail).toString(); } catch { /* the MP4 remains a usable preview */ }
      }
      const key = `video:${mp4Url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      normalized.push({
        type: kind === 'gif' ? 'gif' : 'video',
        previewUrl,
        mp4Url,
        width: positiveNumber(item.width),
        height: positiveNumber(item.height),
        duration: positiveNumber(item.duration)
      });
    }
  }

  return normalized.map((item, index) => ({ id: index + 1, ...item }));
}

function safeHostIsPhoto(value) {
  try { return safeMediaUrl(value).hostname === 'pbs.twimg.com'; } catch { return false; }
}

function positiveNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

async function fetchTrustedMedia(value, fetchImpl) {
  let current = safeMediaUrl(value).toString();
  for (let redirects = 0; redirects <= 3; redirects += 1) {
    const response = await fetchImpl(current, {
      redirect: 'manual',
      headers: { 'User-Agent': 'BaixaGif/1.0' },
      signal: AbortSignal.timeout(30_000)
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || redirects === 3) throw new Error('Redirecionamento inválido da mídia.');
      current = safeMediaUrl(new URL(location, current).toString()).toString();
      continue;
    }
    if (!response.ok || !response.body) throw new Error('Não foi possível baixar a mídia de origem.');
    return response;
  }
  throw new Error('Não foi possível acessar a mídia de origem.');
}

async function writeMediaBodyToFile(response, filePath, maxBytes) {
  let bytes = 0;
  const sizeGuard = new Transform({
    transform(chunk, encoding, callback) {
      bytes += chunk.length;
      if (bytes > maxBytes) callback(Object.assign(new Error('O arquivo de origem é grande demais.'), { code: 'FILE_TOO_LARGE' }));
      else callback(null, chunk);
    }
  });
  await pipeline(Readable.fromWeb(response.body), sizeGuard, fs.createWriteStream(filePath));
  return bytes;
}

function runMediaCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(Object.assign(new Error(stderr || `${command} falhou`), { code: 'MEDIA_COMMAND_FAILED' }));
    });
  });
}

async function probeVideo(ffprobeCommand, filePath) {
  const result = await runMediaCommand(ffprobeCommand, [
    '-v', 'error', '-show_entries', 'format=format_name:stream=codec_type,codec_name,profile,pix_fmt,width,height', '-of', 'json', filePath
  ]);
  return JSON.parse(result.stdout);
}

function isMobileCompatibleMp4(info) {
  const formatNames = String(info.format && info.format.format_name || '').split(',');
  const streams = Array.isArray(info.streams) ? info.streams : [];
  const video = streams.find((stream) => stream.codec_type === 'video');
  const audio = streams.find((stream) => stream.codec_type === 'audio');
  return formatNames.includes('mp4')
    && video
    && video.codec_name === 'h264'
    && ['main', 'high'].includes(String(video.profile || '').toLowerCase())
    && ['yuv420p', 'yuvj420p'].includes(video.pix_fmt)
    && audio
    && audio.codec_name === 'aac';
}

async function ensureMobileCompatibleMp4(ffmpegCommand, ffprobeCommand, inputPath, outputPath) {
  const info = await probeVideo(ffprobeCommand, inputPath);
  const audio = (info.streams || []).find((stream) => stream.codec_type === 'audio');
  if (isMobileCompatibleMp4(info)) {
    await runMediaCommand(ffmpegCommand, [
      '-hide_banner', '-loglevel', 'error', '-y', '-i', inputPath,
      '-map', '0:v:0', '-map', '0:a:0', '-c', 'copy', '-movflags', '+faststart', '-f', 'mp4', outputPath
    ]);
    return 'remuxed';
  }

  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', inputPath];
  if (!audio) args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100', '-shortest');
  args.push(
    '-map', '0:v:0', '-map', audio ? '0:a:0' : '1:a:0',
    '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '22',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-f', 'mp4', outputPath
  );
  await runMediaCommand(ffmpegCommand, args);
  return 'transcoded';
}

function lastCommitDate(payload) {
  const commit = payload && payload.commit;
  const rawDate = commit && ((commit.committer && commit.committer.date) || (commit.author && commit.author.date));
  const timestamp = Date.parse(rawDate);
  if (!Number.isFinite(timestamp)) return null;
  return new Date(timestamp).toISOString().slice(0, 10);
}

function createApp({ fetchImpl = globalThis.fetch, ffmpegCommand = 'ffmpeg', ffprobeCommand = 'ffprobe', logger = console, now = Date.now } = {}) {
  const app = express();
  const lastUpdate = { data: null, expiresAt: 0, pending: null };
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));
  app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
  app.use('/assets', express.static(path.join(__dirname, 'assets')));
  app.use('/img', express.static(path.join(__dirname, 'img')));

  app.post('/api/preview', async (req, res) => {
    let postId;
    try {
      postId = parseXPostUrl(req.body && req.body.url);
    } catch {
      return res.status(400).json({ error: 'Cole um link válido de um post público do X.' });
    }

    let upstream;
    try {
      upstream = await fetchImpl(`${API_BASE}${postId}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'BaixaGif/1.0' },
        signal: AbortSignal.timeout(15_000)
      });
    } catch {
      return res.status(502).json({ error: 'Não foi possível consultar o X agora. Tente novamente em instantes.' });
    }

    let payload;
    try {
      payload = await upstream.json();
    } catch {
      return res.status(502).json({ error: 'O serviço de consulta não retornou uma resposta válida. Tente novamente.' });
    }

    if (!upstream.ok || Number(payload.code) >= 400 || !payload.status || payload.status.type !== 'status') {
      return res.status(404).json({ error: 'Esse post não está disponível. Ele pode ser privado, removido ou o link pode estar incorreto.' });
    }

    const media = normalizeMedia(payload.status);
    if (!media.length) {
      return res.status(422).json({ error: 'Esse post público não tem foto, vídeo ou GIF disponível para baixar.' });
    }

    const author = payload.status.author || {};
    return res.json({
      id: String(payload.status.id || postId),
      text: typeof payload.status.text === 'string' ? payload.status.text : '',
      author: {
        name: typeof author.name === 'string' ? author.name : 'Autor do post',
        username: typeof author.screen_name === 'string' ? author.screen_name : ''
      },
      media
    });
  });

  app.get('/api/download', async (req, res) => {
    const kind = req.query.kind;
    if (kind !== 'photo' && kind !== 'mp4') {
      return res.status(400).json({ error: 'Formato de download inválido.' });
    }
    let mediaUrl;
    try {
      mediaUrl = safeMediaUrl(String(req.query.url || '')).toString();
    } catch {
      return res.status(400).json({ error: 'O endereço da mídia não é válido.' });
    }
    if ((kind === 'photo' && !safeHostIsPhoto(mediaUrl)) || (kind === 'mp4' && !isVideoSourceUrl(mediaUrl))) {
      return res.status(400).json({ error: 'A mídia não corresponde ao formato solicitado.' });
    }

    if (kind === 'mp4') {
      const missingTools = [ffmpegCommand, ffprobeCommand].filter((command) => !hasMediaCommand(command));
      if (missingTools.length) {
        logger.warn(`[BaixaGif] ${missingTools.join(' e ')} não encontrado(s); enviando o vídeo original sem conversão.`);
        try {
          const upstream = await fetchTrustedMedia(mediaUrl, fetchImpl);
          const details = originalVideoDetails(mediaUrl, upstream.headers.get('content-type'));
          res.attachment(details.fileName);
          res.setHeader('Content-Type', details.contentType);
          res.setHeader('X-Content-Type-Options', 'nosniff');
          Readable.fromWeb(upstream.body).pipe(res);
        } catch {
          if (!res.headersSent) res.status(502).json({ error: 'Não foi possível baixar esse vídeo agora. Tente novamente.' });
          else res.destroy();
        }
        return undefined;
      }

      const directory = await fsp.mkdtemp(path.join(os.tmpdir(), 'baixagif-mp4-'));
      const inputPath = path.join(directory, 'origem.bin');
      const outputPath = path.join(directory, 'baixagif-video.mp4');
      try {
        const upstream = await fetchTrustedMedia(mediaUrl, fetchImpl);
        await writeMediaBodyToFile(upstream, inputPath, MAX_VIDEO_INPUT_BYTES);
        await ensureMobileCompatibleMp4(ffmpegCommand, ffprobeCommand, inputPath, outputPath);
        res.attachment('baixagif-video.mp4');
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.sendFile(outputPath, (error) => {
          fsp.rm(directory, { recursive: true, force: true }).catch(() => {});
          if (error && !res.headersSent) res.status(500).json({ error: 'Não foi possível entregar o MP4 convertido.' });
        });
      } catch (error) {
        await fsp.rm(directory, { recursive: true, force: true }).catch(() => {});
        if (error && error.code === 'FILE_TOO_LARGE') {
          return res.status(413).json({ error: 'Esse vídeo é grande demais para processar (limite de 512 MB).' });
        }
        if (error && error.code === 'ENOENT') {
          return res.status(503).json({ error: 'A preparação de MP4 precisa de ffmpeg e ffprobe instalados no servidor.' });
        }
        return res.status(502).json({ error: 'Não foi possível preparar esse vídeo para celular. Tente novamente.' });
      }
      return undefined;
    }

    try {
      const upstream = await fetchTrustedMedia(mediaUrl, fetchImpl);
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.attachment(`baixagif-foto.${imageExtension(mediaUrl, contentType)}`);
      Readable.fromWeb(upstream.body).pipe(res);
    } catch {
      if (!res.headersSent) res.status(502).json({ error: 'Não foi possível baixar esse arquivo agora. Tente novamente.' });
      else res.destroy();
    }
  });

  app.post('/api/gif', async (req, res) => {
    let mediaUrl;
    try {
      mediaUrl = safeMediaUrl(req.body && req.body.url).toString();
    } catch {
      return res.status(400).json({ error: 'O endereço do vídeo não é válido.' });
    }
    if (!isVideoSourceUrl(mediaUrl)) return res.status(400).json({ error: 'O endereço não é um vídeo compatível do X.' });

    const directory = await fsp.mkdtemp(path.join(os.tmpdir(), 'baixagif-'));
    const inputPath = path.join(directory, 'origem.mp4');
    const outputPath = path.join(directory, 'convertido.gif');
    try {
      const upstream = await fetchTrustedMedia(mediaUrl, fetchImpl);
      await writeMediaBodyToFile(upstream, inputPath, MAX_GIF_INPUT_BYTES);
      await convertVideoToGif(ffmpegCommand, inputPath, outputPath);
      res.type('gif');
      res.attachment('baixagif-convertido.gif');
      res.sendFile(outputPath, (error) => {
        fsp.rm(directory, { recursive: true, force: true }).catch(() => {});
        if (error && !res.headersSent) res.status(500).json({ error: 'Não foi possível entregar o GIF convertido.' });
      });
    } catch (error) {
      await fsp.rm(directory, { recursive: true, force: true }).catch(() => {});
      if (error && error.code === 'ENOENT') {
        return res.status(503).json({ error: 'A conversão para GIF precisa do ffmpeg instalado no servidor.' });
      }
      if (error && /grande demais/.test(error.message)) {
        return res.status(413).json({ error: 'Esse vídeo é grande demais para converter em GIF (limite de 120 MB).' });
      }
      return res.status(502).json({ error: 'Não foi possível converter esse vídeo em GIF. Tente baixar o MP4.' });
    }
  });

  async function fetchLastCommitDate() {
    const response = await fetchImpl(LAST_COMMIT_URL, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'BaixaGif/1.0' },
      signal: AbortSignal.timeout(5_000)
    });
    if (!response.ok) throw new Error(`GitHub respondeu ${response.status}`);
    const date = lastCommitDate(await response.json());
    if (!date) throw new Error('resposta sem data de commit válida');
    return date;
  }

  app.get('/api/ultima-atualizacao', async (req, res) => {
    if (lastUpdate.data && now() < lastUpdate.expiresAt) {
      return res.json({ data: lastUpdate.data, fonte: 'github' });
    }
    try {
      if (!lastUpdate.pending) {
        lastUpdate.pending = fetchLastCommitDate().finally(() => { lastUpdate.pending = null; });
      }
      const date = await lastUpdate.pending;
      lastUpdate.data = date;
      lastUpdate.expiresAt = now() + LAST_UPDATE_CACHE_TTL_MS;
      return res.json({ data: date, fonte: 'github' });
    } catch (error) {
      if (logger && typeof logger.warn === 'function') logger.warn(`[BaixaGif] Não foi possível buscar a data do último commit: ${error.message}`);
      return res.json({ data: LAST_UPDATE_FALLBACK, fonte: 'reserva' });
    }
  });

  app.use((error, req, res, next) => {
    if (error && error.type === 'entity.parse.failed') return res.status(400).json({ error: 'A solicitação não está em um formato válido.' });
    if (res.headersSent) return next(error);
    return res.status(500).json({ error: 'Ocorreu um erro inesperado. Tente novamente.' });
  });

  return app;
}

function imageExtension(urlValue, contentType) {
  const pathname = safeMediaUrl(urlValue).pathname;
  const match = pathname.match(/\.(jpe?g|png|webp|avif)$/i);
  if (match) return match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  if (contentType.includes('png')) return 'png';
  if (contentType.includes('webp')) return 'webp';
  return 'jpg';
}

function convertVideoToGif(command, inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const filter = '[0:v]fps=12,scale=\'min(720,iw)\':-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer';
    const child = spawn(command, ['-hide_banner', '-loglevel', 'error', '-y', '-i', inputPath, '-t', '15', '-filter_complex', filter, '-loop', '0', outputPath], { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) resolve();
      else reject(Object.assign(new Error(stderr || 'ffmpeg falhou'), { code: 'FFMPEG_FAILED' }));
    });
  });
}

if (require.main === module) {
  const app = createApp();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BaixaGif pronto em http://localhost:${PORT}`);
  });
}

module.exports = { createApp, parseXPostUrl, normalizeMedia, safeMediaUrl, forceOriginalImageUrl, bestMp4 };
