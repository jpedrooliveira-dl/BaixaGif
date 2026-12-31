'use strict';

(function preencherUltimaAtualizacao() {
  const alvo = document.querySelector('#ultima-atualizacao');
  if (!alvo) return;

  function formatarData(iso) {
    const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!partes) return '';
    const [, ano, mes, dia] = partes;
    const data = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia)));
    if (data.getUTCFullYear() !== Number(ano) || data.getUTCMonth() !== Number(mes) - 1 || data.getUTCDate() !== Number(dia)) return '';
    return `${dia}/${mes}/${ano}`;
  }

  function aplicarData(iso) {
    const texto = formatarData(iso);
    if (!texto) return;
    alvo.dateTime = iso;
    alvo.textContent = texto;
  }

  fetch('/api/ultima-atualizacao', { headers: { Accept: 'application/json' } })
    .then((resposta) => (resposta.ok ? resposta.json() : null))
    .then((dados) => { if (dados && dados.data) aplicarData(dados.data); })
    .catch(() => { /* sem resposta: mantém a data de reserva que já está no rodapé */ });
})();
