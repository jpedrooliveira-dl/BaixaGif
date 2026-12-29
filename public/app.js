'use strict';

const form = document.querySelector('#link-form');
const input = document.querySelector('#post-url');
const submitButton = document.querySelector('#submit-button');
const buttonLabel = submitButton.querySelector('.button-label');
const statusMessage = document.querySelector('#status-message');
const resultSection = document.querySelector('#result-section');
const authorName = document.querySelector('#post-author-name');
const authorHandle = document.querySelector('#post-author-handle');
const authorMark = document.querySelector('#post-author-mark');
const postCopy = document.querySelector('#post-copy');
const mediaGrid = document.querySelector('#media-grid');
const clearButton = document.querySelector('#clear-input');
const themeToggle = document.querySelector('#theme-toggle');
let activeRequest = null;

function setMessage(message, state = '') {
  statusMessage.textContent = message;
  if (state) statusMessage.dataset.state = state;
  else delete statusMessage.dataset.state;
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  buttonLabel.textContent = isLoading ? 'Buscando…' : 'Baixar';
  submitButton.setAttribute('aria-busy', String(isLoading));
}

function downloadUrl(mediaUrl, kind) {
  const params = new URLSearchParams({ url: mediaUrl, kind });
  return `/api/download?${params.toString()}`;
}

function addDownloadButton(label, href, secondary = false) {
  const link = document.createElement('a');
  link.className = `download-link${secondary ? ' secondary' : ''}`;
  link.href = href;
  link.setAttribute('download', '');
  link.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9m-4-4 4 4 4-4M4 14v3h12v-3"/></svg>';
  const text = document.createElement('span');
  text.textContent = label;
  link.append(text);
  return link;
}

function addGifButton(mediaUrl) {
  const button = document.createElement('button');
  button.className = 'download-link secondary';
  button.type = 'button';
  button.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 7a6.5 6.5 0 1 0 1 4m-1-7v3h-3"/><path d="M8 8.2h3.1v3.4H8.9a2.4 2.4 0 1 1 0-4.8h2.2"/></svg>';
  const text = document.createElement('span');
  text.textContent = 'Converter para GIF';
  button.append(text);
  button.addEventListener('click', () => convertGif(button, mediaUrl));
  return button;
}

async function convertGif(button, mediaUrl) {
  button.setAttribute('aria-busy', 'true');
  const text = button.querySelector('span');
  const previousLabel = text.textContent;
  text.textContent = 'Convertendo…';
  try {
    const response = await fetch('/api/gif', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: mediaUrl })
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || 'Não foi possível converter o vídeo em GIF.');
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = 'baixagif-convertido.gif';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    setMessage('GIF convertido e pronto para baixar.', 'success');
  } catch (error) {
    setMessage(error.message || 'Não foi possível converter o vídeo em GIF.', 'error');
  } finally {
    button.removeAttribute('aria-busy');
    text.textContent = previousLabel;
  }
}

function renderMedia(items) {
  mediaGrid.replaceChildren();
  for (const media of items) {
    const card = document.createElement('article');
    card.className = 'media-card';
    const previewUrl = media.previewUrl || media.mp4Url || media.originalUrl;
    let preview;
    if (media.type === 'photo') {
      preview = document.createElement('img');
      preview.alt = media.altText || `Foto ${media.id}`;
      preview.loading = 'lazy';
      preview.src = previewUrl;
    } else {
      preview = document.createElement('video');
      preview.className = 'media-preview';
      preview.controls = true;
      preview.muted = true;
      preview.playsInline = true;
      preview.preload = 'metadata';
      if (previewUrl !== media.mp4Url) preview.poster = previewUrl;
      preview.src = media.mp4Url;
    }
    preview.classList.add('media-preview');
    card.append(preview);

    const actions = document.createElement('div');
    actions.className = 'media-actions';
    if (media.type === 'photo') {
      actions.append(addDownloadButton('Foto original', downloadUrl(media.originalUrl, 'photo')));
    } else {
      actions.append(addDownloadButton('Baixar MP4', downloadUrl(media.mp4Url, 'mp4')));
      actions.append(addGifButton(media.mp4Url));
    }
    card.append(actions);
    mediaGrid.append(card);
  }
}

function renderResult(payload) {
  const name = payload.author && payload.author.name ? payload.author.name : 'Autor do post';
  authorName.textContent = name;
  authorMark.textContent = name.trim().slice(0, 1).toUpperCase() || 'B';
  authorHandle.textContent = payload.author && payload.author.username ? `@${payload.author.username}` : '';
  postCopy.textContent = payload.text || '';
  postCopy.hidden = !payload.text;
  renderMedia(payload.media || []);
  resultSection.hidden = false;
  resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function previewPost() {
  const url = input.value.trim();
  if (!url) {
    setMessage('Cole o link de um post público do X.', 'error');
    input.focus();
    return;
  }
  if (activeRequest) activeRequest.abort();
  activeRequest = new AbortController();
  setLoading(true);
  setMessage('Consultando o post…', 'loading');
  resultSection.hidden = true;
  try {
    const response = await fetch('/api/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: activeRequest.signal
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Não foi possível encontrar mídia nesse link.');
    renderResult(payload);
    setMessage('Prévia pronta. Escolha como baixar.', 'success');
  } catch (error) {
    if (error.name !== 'AbortError') setMessage(error.message || 'Não foi possível consultar esse post.', 'error');
  } finally {
    setLoading(false);
    activeRequest = null;
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  previewPost();
});

input.addEventListener('paste', () => {
  window.setTimeout(() => {
    clearButton.hidden = !input.value;
    if (input.value.trim()) previewPost();
  }, 0);
});

input.addEventListener('input', () => {
  clearButton.hidden = !input.value;
  if (statusMessage.dataset.state === 'error') setMessage('');
});

clearButton.addEventListener('click', () => {
  input.value = '';
  clearButton.hidden = true;
  setMessage('');
  resultSection.hidden = true;
  input.focus();
});

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const light = theme === 'light';
  themeToggle.setAttribute('aria-pressed', String(light));
  themeToggle.setAttribute('aria-label', light ? 'Mudar para tema escuro' : 'Mudar para tema claro');
  try { localStorage.setItem('baixagif-theme', theme); } catch { /* tema segue funcionando sem armazenamento */ }
}

let savedTheme = '';
try { savedTheme = localStorage.getItem('baixagif-theme') || ''; } catch { /* usa tema padrão */ }
setTheme(savedTheme === 'light' ? 'light' : 'dark');
themeToggle.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});
