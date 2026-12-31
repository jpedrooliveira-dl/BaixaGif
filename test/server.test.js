'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createApp, parseXPostUrl, normalizeMedia } = require('../server');

async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const address = server.address();
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

function mp4TopLevelAtomTypes(bytes) {
  const atoms = [];
  let offset = 0;
  while (offset + 8 <= bytes.length) {
    let size = bytes.readUInt32BE(offset);
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    let headerSize = 8;
    if (size === 1 && offset + 16 <= bytes.length) {
      size = Number(bytes.readBigUInt64BE(offset + 8));
      headerSize = 16;
    }
    if (size === 0) size = bytes.length - offset;
    if (size < headerSize) break;
    atoms.push(type);
    offset += size;
  }
  return atoms;
}

test('parseXPostUrl accepts X and Twitter post links and returns the post ID', () => {
  assert.equal(parseXPostUrl('https://x.com/exemplo/status/123456789?s=20'), '123456789');
  assert.equal(parseXPostUrl('https://mobile.twitter.com/exemplo/status/987/photo/1'), '987');
  assert.equal(parseXPostUrl('https://x.com/i/web/status/42'), '42');
});

test('parseXPostUrl rejects non-X hosts and links without a status ID', () => {
  assert.throws(() => parseXPostUrl('https://x.com.evil.example/user/status/123'));
  assert.throws(() => parseXPostUrl('https://x.com/user/media'));
  assert.throws(() => parseXPostUrl('http://x.com/user/status/123'));
});

test('normalizeMedia returns original photos and the highest-bitrate MP4', () => {
  const post = {
    media: {
      all: [
        { type: 'photo', url: 'https://pbs.twimg.com/media/abc.jpg?name=small', width: 1200, height: 900 },
        {
          type: 'video',
          thumbnail_url: 'https://pbs.twimg.com/media/thumb.jpg?name=small',
          formats: [
            { container: 'mp4', bitrate: 256000, url: 'https://video.twimg.com/ext_tw_video/1/pu/vid/320x180/low.mp4' },
            { container: 'mp4', bitrate: 832000, url: 'https://video.twimg.com/ext_tw_video/1/pu/vid/640x360/high.mp4' }
          ]
        },
        {
          type: 'gif',
          url: 'https://video.twimg.com/tweet_video/gif.mp4',
          formats: [{ container: 'mp4', bitrate: 400000, url: 'https://video.twimg.com/tweet_video/gif.mp4' }]
        }
      ]
    }
  };

  const media = normalizeMedia(post);
  assert.deepEqual(media.map((item) => item.type), ['photo', 'video', 'gif']);
  assert.match(media[0].originalUrl, /name=orig/);
  assert.equal(media[1].mp4Url, 'https://video.twimg.com/ext_tw_video/1/pu/vid/640x360/high.mp4');
  assert.equal(media[2].mp4Url, 'https://video.twimg.com/tweet_video/gif.mp4');
});

test('preview route returns media for a public post', async () => {
  let calledUrl = '';
  let calledUserAgent = '';
  const app = createApp({
    fetchImpl: async (url, options) => {
      calledUrl = url;
      calledUserAgent = options.headers['User-Agent'];
      return Response.json({
        code: 200,
        status: {
          type: 'status',
          id: '123',
          text: 'Post de teste',
          author: { name: 'Pessoa', screen_name: 'pessoa' },
          media: { photos: [{ url: 'https://pbs.twimg.com/media/test.png?name=small', width: 480, height: 320 }] }
        }
      });
    }
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://x.com/pessoa/status/123' })
    });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.text, 'Post de teste');
    assert.equal(payload.author.username, 'pessoa');
    assert.equal(payload.media[0].type, 'photo');
    assert.match(payload.media[0].originalUrl, /name=orig/);
  });

  assert.equal(calledUrl, 'https://api.fxtwitter.com/2/status/123');
  assert.equal(calledUserAgent, 'BaixaGif/1.0');
});

test('preview route explains invalid, unavailable, and media-free posts', async (t) => {
  let upstreamCalls = 0;
  const app = createApp({
    fetchImpl: async () => {
      upstreamCalls += 1;
      return Response.json({ code: 200, status: { type: 'status', id: '123', media: {} } });
    }
  });

  await withServer(app, async (baseUrl) => {
    const invalid = await fetch(`${baseUrl}/api/preview`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://not-x.example/status/123' })
    });
    assert.equal(invalid.status, 400);
    assert.match((await invalid.json()).error, /link válido/);
    assert.equal(upstreamCalls, 0);

    const noMedia = await fetch(`${baseUrl}/api/preview`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://x.com/pessoa/status/123' })
    });
    assert.equal(noMedia.status, 422);
    assert.match((await noMedia.json()).error, /não tem foto, vídeo ou GIF/);
  });

  const unavailableApp = createApp({ fetchImpl: async () => Response.json({ code: 404, status: { type: 'tombstone' } }, { status: 404 }) });
  await withServer(unavailableApp, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/preview`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://x.com/pessoa/status/123' })
    });
    assert.equal(response.status, 404);
    assert.match((await response.json()).error, /privado, removido/);
  });
});

test('download route rejects remote hosts before making a request', async () => {
  let called = false;
  const app = createApp({ fetchImpl: async () => { called = true; throw new Error('unexpected'); } });
  await withServer(app, async (baseUrl) => {
    const params = new URLSearchParams({ url: 'https://127.0.0.1/private.jpg', kind: 'photo' });
    const response = await fetch(`${baseUrl}/api/download?${params}`);
    assert.equal(response.status, 400);
    assert.equal(called, false);
  });
});

test('MP4 route falls back to the untouched source when ffmpeg or ffprobe is unavailable', async () => {
  const original = Buffer.from('original-source-bytes');
  const messages = [];
  const app = createApp({
    fetchImpl: async () => new Response(original, { headers: { 'Content-Type': 'video/webm' } }),
    ffmpegCommand: 'baixagif-test-missing-ffmpeg',
    ffprobeCommand: 'baixagif-test-missing-ffprobe',
    logger: { warn: (message) => messages.push(message) }
  });

  await withServer(app, async (baseUrl) => {
    const params = new URLSearchParams({
      url: 'https://video.twimg.com/ext_tw_video/test/original.webm',
      kind: 'mp4'
    });
    const response = await fetch(`${baseUrl}/api/download?${params}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'video/webm');
    assert.match(response.headers.get('content-disposition'), /attachment; filename=baixagif-video\.webm/);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), original);
  });

  assert.equal(messages.length, 1);
  assert.match(messages[0], /enviando o vídeo original sem conversão/);
});

test('server serves the HTML, CSS, and JavaScript frontend files', async () => {
  const app = createApp();
  await withServer(app, async (baseUrl) => {
    const page = await fetch(`${baseUrl}/`);
    const html = await page.text();
    assert.match(html, /src="img\/logo-gertekne\.png"/);
    assert.match(html, /<time id="ultima-atualizacao" datetime="2026-12-30">30\/12\/2026<\/time>/);
    assert.match(html, /<script src="\/ultima-atualizacao\.js" defer><\/script>/);

    for (const [route, expectedType] of [
      ['/', 'text/html'],
      ['/styles.css', 'text/css'],
      ['/app.js', 'javascript'],
      ['/ultima-atualizacao.js', 'javascript'],
      ['/assets/icon.svg', 'image/svg+xml'],
      ['/img/logo-gertekne.png', 'image/png']
    ]) {
      const response = await fetch(`${baseUrl}${route}`);
      assert.equal(response.status, 200, `${route} should be served`);
      assert.ok(response.headers.get('content-type').includes(expectedType), `${route} should use ${expectedType}`);
    }
  });
});

test('all pages use consistent footer links, safe external links, and visible contact email behavior', () => {
  const pageFiles = [
    'index.html',
    'como-funciona.html',
    'contato.html',
    'privacidade.html',
    'sobre.html',
    'termos.html'
  ];
  const expectedFooterLinks = ['/sobre', '/como-funciona', '/privacidade', '/termos', '/contato'];

  for (const file of pageFiles) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', file), 'utf8');
    const footer = html.match(/<footer class="rodape-gertekne">[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, `${file} should have the Gertekne footer`);
    assert.match(footer, /Última atualização em <time id="ultima-atualizacao" datetime="2026-12-30">30\/12\/2026<\/time>/, `${file} should keep the fallback date inside the footer element filled by JavaScript`);
    assert.match(html, /<script src="\/ultima-atualizacao\.js" defer><\/script>/, `${file} should load the script that updates the footer date`);

    const footerLinks = [...footer.matchAll(/<a\b[^>]*href="(\/[^\"]*)"[^>]*>/g)].map((match) => match[1]);
    assert.deepEqual(footerLinks, expectedFooterLinks, `${file} should keep all internal footer links in the same tab`);

    for (const anchor of html.matchAll(/<a\b([^>]*)>/g)) {
      const attributes = anchor[1];
      const href = attributes.match(/\bhref="([^"]+)"/)?.[1] ?? '';
      if (href.startsWith('/') || href.startsWith('#')) {
        assert.doesNotMatch(attributes, /\btarget=/, `${file} internal link ${href} should not set a target`);
      }
      if (href.startsWith('https://')) {
        assert.match(attributes, /\btarget="_blank"/, `${file} external link ${href} should open in a new tab`);
        assert.match(attributes, /\brel="noopener noreferrer"/, `${file} external link ${href} should be isolated`);
      }
    }
  }

  const contactHtml = fs.readFileSync(path.join(__dirname, '..', 'public', 'contato.html'), 'utf8');
  assert.match(contactHtml, /href="mailto:joaopedroo\.dev@protonmail\.com"/);
  assert.match(contactHtml, /Abre o aplicativo de e-mail\./);

  const stylesheet = fs.readFileSync(path.join(__dirname, '..', 'public', 'styles.css'), 'utf8');
  assert.match(stylesheet, /\.rodape-paginas a[^\{]*\{[^}]*min-height:\s*44px/s);
  assert.match(stylesheet, /:focus-visible\s*\{[^}]*outline:\s*3px/s);
});

test('last update route returns the GitHub commit date and caches it for one hour', async () => {
  const calls = [];
  let clock = Date.parse('2026-12-31T12:00:00Z');
  const app = createApp({
    now: () => clock,
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return Response.json({
        commit: {
          committer: { date: '2026-12-31T09:15:00Z' },
          author: { date: '2026-12-30T23:00:00Z' }
        }
      });
    }
  });

  await withServer(app, async (baseUrl) => {
    const first = await fetch(`${baseUrl}/api/ultima-atualizacao`);
    assert.equal(first.status, 200);
    assert.deepEqual(await first.json(), { data: '2026-12-31', fonte: 'github' });
    assert.equal(calls.length, 1);

    const second = await fetch(`${baseUrl}/api/ultima-atualizacao`);
    assert.deepEqual(await second.json(), { data: '2026-12-31', fonte: 'github' });
    assert.equal(calls.length, 1, 'should use the cache within one hour');

    clock += 60 * 60 * 1000 - 1;
    await fetch(`${baseUrl}/api/ultima-atualizacao`);
    assert.equal(calls.length, 1, 'cache should still be valid just before one hour');

    clock += 1;
    const third = await fetch(`${baseUrl}/api/ultima-atualizacao`);
    assert.deepEqual(await third.json(), { data: '2026-12-31', fonte: 'github' });
    assert.equal(calls.length, 2, 'cache should expire after one hour');
  });

  assert.equal(calls[0].url, 'https://api.github.com/repos/jpedrooliveira-dl/BaixaGif/commits/main');
  assert.equal(calls[0].options.headers['User-Agent'], 'BaixaGif/1.0');
  const headerNames = Object.keys(calls[0].options.headers).map((name) => name.toLowerCase());
  assert.ok(!headerNames.includes('authorization'), 'should not send any token');
});

test('last update route falls back to the fixed footer date when GitHub fails and retries later', async () => {
  const warnings = [];
  const failures = [
    async () => { throw new Error('rede indisponível'); },
    async () => Response.json({ message: 'limite de requisições' }, { status: 403 }),
    async () => new Response('<html>erro</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
    async () => Response.json({ commit: {} })
  ];

  for (const fetchImpl of failures) {
    const app = createApp({ fetchImpl, logger: { warn: (message) => warnings.push(message) } });
    await withServer(app, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/ultima-atualizacao`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { data: '2026-12-30', fonte: 'reserva' });
    });
  }
  assert.equal(warnings.length, failures.length);

  let attempts = 0;
  const recoveringApp = createApp({
    logger: { warn: () => {} },
    fetchImpl: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('falha temporária');
      return Response.json({ commit: { committer: { date: '2026-12-31T09:15:00Z' } } });
    }
  });
  await withServer(recoveringApp, async (baseUrl) => {
    const fallback = await fetch(`${baseUrl}/api/ultima-atualizacao`);
    assert.deepEqual(await fallback.json(), { data: '2026-12-30', fonte: 'reserva' });
    const recovered = await fetch(`${baseUrl}/api/ultima-atualizacao`);
    assert.deepEqual(await recovered.json(), { data: '2026-12-31', fonte: 'github' });
  });
  assert.equal(attempts, 2);
});

test('last update route shares one GitHub request between simultaneous cache misses', async () => {
  let calls = 0;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const app = createApp({
    fetchImpl: async () => {
      calls += 1;
      await gate;
      return Response.json({ commit: { author: { date: '2026-12-31T03:00:00Z' } } });
    }
  });

  await withServer(app, async (baseUrl) => {
    const first = fetch(`${baseUrl}/api/ultima-atualizacao`).then((response) => response.json());
    const second = fetch(`${baseUrl}/api/ultima-atualizacao`).then((response) => response.json());
    while (calls === 0) await new Promise((resolve) => setTimeout(resolve, 5));
    await new Promise((resolve) => setTimeout(resolve, 100));
    release();
    const payloads = await Promise.all([first, second]);
    assert.deepEqual(payloads, [
      { data: '2026-12-31', fonte: 'github' },
      { data: '2026-12-31', fonte: 'github' }
    ]);
  });
  assert.equal(calls, 1);
});

const ffmpegAvailable = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
const ffprobeAvailable = spawnSync('ffprobe', ['-version'], { stdio: 'ignore' }).status === 0;

test('MP4 download sets a mobile-compatible filename and transcodes incompatible video', { skip: !ffmpegAvailable || !ffprobeAvailable }, async () => {
  const directory = await fsp.mkdtemp(path.join(os.tmpdir(), 'baixagif-mp4-test-'));
  const sourcePath = path.join(directory, 'source.webm');
  const outputPath = path.join(directory, 'received.mp4');
  const generated = spawnSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'color=c=orange:s=160x120:d=0.8',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.8',
    '-shortest', '-threads', '1', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8',
    '-c:a', 'libopus', sourcePath
  ], { encoding: 'utf8' });
  assert.equal(generated.status, 0, generated.stderr);

  const sourceBytes = fs.readFileSync(sourcePath);
  const app = createApp({ fetchImpl: async () => new Response(sourceBytes, { headers: { 'Content-Type': 'video/webm' } }) });
  try {
    await withServer(app, async (baseUrl) => {
      const mediaUrl = 'https://video.twimg.com/ext_tw_video/test/source.webm';
      const params = new URLSearchParams({ url: mediaUrl, kind: 'mp4' });
      const response = await fetch(`${baseUrl}/api/download?${params}`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'video/mp4');
      const disposition = response.headers.get('content-disposition') || '';
      assert.match(disposition, /^attachment;/i);
      assert.match(disposition, /filename="?baixagif-video\.mp4"?/i);

      const deliveredBytes = Buffer.from(await response.arrayBuffer());
      await fsp.writeFile(outputPath, deliveredBytes);
      assert.equal(deliveredBytes.subarray(4, 8).toString('ascii'), 'ftyp');

      const probed = spawnSync('ffprobe', [
        '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,profile,pix_fmt', '-of', 'json', outputPath
      ], { encoding: 'utf8' });
      assert.equal(probed.status, 0, probed.stderr);
      const streams = JSON.parse(probed.stdout).streams;
      const video = streams.find((stream) => stream.codec_type === 'video');
      const audio = streams.find((stream) => stream.codec_type === 'audio');
      assert.equal(video.codec_name, 'h264');
      assert.match(video.profile, /^(Main|High)$/i);
      assert.equal(video.pix_fmt, 'yuv420p');
      assert.equal(audio.codec_name, 'aac');
      const atoms = mp4TopLevelAtomTypes(deliveredBytes);
      assert.ok(atoms.indexOf('moov') < atoms.indexOf('mdat'), `moov should precede mdat; atoms: ${atoms.join(',')}`);
    });
  } finally {
    await fsp.rm(directory, { recursive: true, force: true });
  }
});

test('GIF route converts an MP4 into a real GIF when ffmpeg is available', { skip: !ffmpegAvailable }, async () => {
  const directory = await fsp.mkdtemp(path.join(os.tmpdir(), 'baixagif-test-'));
  const inputPath = path.join(directory, 'fixture.mp4');
  const generated = spawnSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=orange:s=160x120:d=0.6',
    '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', inputPath
  ], { encoding: 'utf8' });
  assert.equal(generated.status, 0, generated.stderr);

  const bytes = fs.readFileSync(inputPath);
  const app = createApp({ fetchImpl: async () => new Response(bytes, { headers: { 'Content-Type': 'video/mp4' } }) });
  try {
    await withServer(app, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/gif`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://video.twimg.com/ext_tw_video/test/pu/vid/160x120/fixture.mp4' })
      });
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type'), /image\/gif/);
      const gif = Buffer.from(await response.arrayBuffer());
      assert.ok(gif.subarray(0, 6).toString('ascii').startsWith('GIF8'));
    });
  } finally {
    await fsp.rm(directory, { recursive: true, force: true });
  }
});
