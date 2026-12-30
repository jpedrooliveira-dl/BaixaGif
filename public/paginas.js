'use strict';

const themeToggle = document.querySelector('#theme-toggle');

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
