module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  const { zip } = req.query;
  if (typeof zip !== 'string' || !/^\d{5}$/.test(zip)) return res.status(400).end();
  try {
    const source = await fetch('https://api.zippopotam.us/us/' + zip, { signal: AbortSignal.timeout(6500) });
    const contentType = source.headers.get('content-type') || '';
    res.setHeader('content-type', contentType.includes('application/json') ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8');
    res.setHeader('cache-control', 'private, max-age=600');
    res.setHeader('x-content-type-options', 'nosniff');
    return res.status(source.status).send(await source.text());
  } catch {
    return res.status(503).end();
  }
};
