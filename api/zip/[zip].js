module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  const { zip } = req.query;
  if (typeof zip !== 'string' || !/^\d{5}$/.test(zip)) return res.status(400).end();
  try {
    const source = await fetch('https://api.zippopotam.us/us/' + zip, { signal: AbortSignal.timeout(6500) });
    res.setHeader('content-type', 'application/json');
    res.setHeader('cache-control', 'private, max-age=600');
    return res.status(source.status).send(await source.text());
  } catch {
    return res.status(503).end();
  }
};
