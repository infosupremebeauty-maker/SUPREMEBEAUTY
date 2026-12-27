const categories = {
  all: [['salon', 'shop:hairdresser'], ['beauty', 'shop:beauty'], ['barber', 'shop:barber']],
  hair: [['salon', 'shop:hairdresser']],
  barber: [['barber', 'shop:barber'], ['barber', 'shop:hairdresser']],
  nails: [['nail', 'shop:beauty']],
  skin: [['spa', 'shop:beauty'], ['spa', 'leisure:spa']],
  store: [['beauty', 'shop:cosmetics']],
};

async function beautyListings(url) {
  const { searchParams } = url;
  if (!['lat', 'lon', 'miles'].every((key) => searchParams.has(key))) return new Response(null, { status: 400 });
  const lat = Number(searchParams.get('lat'));
  const lon = Number(searchParams.get('lon'));
  const miles = Number(searchParams.get('miles'));
  const type = searchParams.get('type');
  if (!Object.hasOwn(categories, type) || !Number.isFinite(lat) || !Number.isFinite(lon) ||
    Math.abs(lat) > 75 || Math.abs(lon) > 180 || ![5, 10, 25].includes(miles)) {
    return new Response(null, { status: 400 });
  }
  const dy = miles / 69;
  const dx = dy / Math.cos(lat * Math.PI / 180);
  const bounds = [Math.max(-180, lon - dx), lat - dy, Math.min(180, lon + dx), lat + dy];
  const replies = await Promise.allSettled(categories[type].map(async ([q, tag]) => {
    const upstream = new URL('https://photon.komoot.io/api/');
    upstream.search = new URLSearchParams({q, osm_tag: tag, limit: '35', lat, lon, bbox: bounds.join(',')});
    const response = await fetch(upstream, { signal: AbortSignal.timeout(8500) });
    if (!response.ok) throw new Error('Directory temporarily unavailable');
    const payload = await response.json();
    const features = Array.isArray(payload?.features) ? payload.features : [];

    return features.flatMap(({geometry, properties: p}) => {
      const [x,y] = geometry?.coordinates || [];
      if (!p?.name || !Number.isFinite(x) || !Number.isFinite(y) ||
          Math.hypot((x - lon) / dx, (y - lat) / dy) > 1) return [];
      return [{id: p.osm_type + p.osm_id, lat: y, lon: x, tags: {
        name: String(p.name).slice(0, 160), [p.osm_key]: p.osm_value,
        ...(type === 'nails' ? { beauty: 'nails' } : {}),
        ...(type === 'barber' ? { hairdressing: 'barber' } : {}),
        'addr:housenumber': p.housenumber, 'addr:street': p.street,
        'addr:city': p.city, 'addr:state': p.state, 'addr:postcode': p.postcode,
      }}];
    });
  }));
  if (!replies.some((reply) => reply.status === 'fulfilled')) return new Response(null, { status: 503 });
  const matches = new Map(replies.flatMap((reply) => reply.status === 'fulfilled' ? reply.value : [])
    .map((place) => [place.id, place]));
  return Response.json({ elements: [...matches.values()] }, { headers: { 'cache-control': 'private, max-age=300' } });
}

module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const url = new URL(req.url, 'https://www.supremexbeauty.com');
    const result = await beautyListings(url);
    for (const [name, value] of result.headers) res.setHeader(name, value);
    return res.status(result.status).send(await result.text());
  } catch {
    return res.status(503).end();
  }
};
