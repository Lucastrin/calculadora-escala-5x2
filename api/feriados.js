// O navegador só envia o código da cidade e o ano. A agenda é pública.
module.exports = async function feriados(req, res) {
  const { cidade, ano } = req.query;
  if (req.method !== 'GET' || typeof cidade !== 'string' || !/^[A-Z]{2}-[a-z0-9-]{1,100}$/.test(cidade) || !/^20\d{2}$/.test(ano)) {
    return res.status(400).json({ erro: 'Cidade ou ano inválido.' });
  }
  try {
    const url = new URL('https://api.feriados.dev/v1/holidays/ical');
    url.search = new URLSearchParams({ location: cidade, year: ano });
    const resposta = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!resposta.ok) throw new Error('consulta');
    const ics = (await resposta.text()).replace(/\r?\n[ \t]/g, '');
    if (!ics.startsWith('BEGIN:VCALENDAR') || !ics.includes('END:VCALENDAR')) throw new Error('formato');
    const datas = [];
    for (const evento of ics.split('BEGIN:VEVENT').slice(1)) {
      const campo = (nome) => evento.match(new RegExp('^' + nome + '(?:;[^:\\r\\n]+)?:([^\\r\\n]*)', 'mi'))?.[1];
      if (!['municipal', 'state'].includes((campo('CATEGORIES') || '').toLowerCase())) continue;
      const data = /^(\d{4})(\d{2})(\d{2})$/.exec(campo('DTSTART'));
      const nome = (campo('SUMMARY') || '').replace(/\\([,;\\])/g, '$1').trim();
      if (data && data[1] === ano && nome) datas.push({ data: data.slice(1).join('-'), nome });
    }
    res.setHeader('Cache-Control', 'public, s-maxage=21600');
    return res.status(200).json({ datas });
  } catch {
    return res.status(503).json({ erro: 'Calendário local indisponível.' });
  }
};
