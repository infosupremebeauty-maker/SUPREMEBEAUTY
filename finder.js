(() => {
  const form = document.querySelector('#finder-form');
  const status = document.querySelector('#f-status');
  const list = document.querySelector('#f-list');
  const mapElement = document.querySelector('#map');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const filters = {
    all: ['["shop"~"^(hairdresser|barber|beauty|cosmetics|hairdresser_supply|perfumery)$"]'],
    hair: ['["shop"="hairdresser"]'],
    barber: ['["shop"="hairdresser"]["hairdressing"="barber"]', '["shop"="barber"]'],
    nails: ['["beauty"="nails"]', '["shop"="beauty"]["name"~"nail",i]'],
    skin: ['["shop"="beauty"]', '["amenity"="spa"]', '["leisure"="spa"]'],
    store: ['["shop"~"^(cosmetics|hairdresser_supply|perfumery)$"]'],
  };
  const endpoints = [
    'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
  ];
  const locations = new Map();
  const searches = new Map();
  let activeSearch;
  let map;
  let layer;
  let markers = [];
  const markerIcon = typeof L === "undefined" ? null : new L.Icon.Default({ iconUrl: "leaflet-marker-icon.webp", iconRetinaUrl: "leaflet-marker-icon-2x.webp", shadowUrl: "leaflet-marker-shadow.webp", imagePath: "" });

  function initMap() {
    if (typeof L === 'undefined') {
      mapElement.textContent = 'The map could not load. Search results and directions will still appear below.';
      return;
    }
    map = L.map(mapElement, { scrollWheelZoom: false }).setView([39.5, -98.35], 4);
    const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution });
    tiles.addTo(map);
    let scheduled = false;
    tiles.on('tileerror', () => {
      if (scheduled) return;
      scheduled = true;
      map.removeLayer(tiles);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: attribution + ' &copy; <a href="https://carto.com/attributions">CARTO</a>',
      }).addTo(map);
    });
    layer = L.layerGroup().addTo(map);
  }

  function escape(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value ?? '').replace(/[&<>"']/g, (match) => entities[match]);
  }

  function directions(place) {
    const destination = encodeURIComponent(place.point ? place.point.join(',') : [place.name, place.address].filter(Boolean).join(' '));
    const apple = 'https://maps.apple.com/?dirflg=d&daddr=' + destination;
    const google = 'https://www.google.com/maps/dir/?api=1&destination=' + destination;
    return '<strong>Directions:</strong> <a class="text-link" target="_blank" rel="noopener" href="' + apple + '">Apple Maps</a> · <a class="text-link" target="_blank" rel="noopener" href="' + google + '">Google Maps</a>';
  }

  function category(tags) {
    if (tags.beauty === 'nails' || /nail/i.test(tags.name) && tags.shop === 'beauty') return 'Nail salon';
    if (tags.hairdressing === 'barber' || tags.shop === 'barber') return 'Barbershop';
    if (tags.shop === 'hairdresser') return 'Hair salon';
    if (['cosmetics', 'perfumery', 'hairdresser_supply'].includes(tags.shop)) return 'Beauty store';
    return 'Beauty / spa';
  }

  function normalize(element) {
    const tags = element.tags;
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    return {
      name: tags.name,
      category: category(tags),
      address: [[tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' '), tags['addr:city'], tags['addr:state'], tags['addr:postcode']].filter(Boolean).join(', '),
      phone: tags.phone || tags['contact:phone'],
      point: Number.isFinite(lat) && Number.isFinite(lon) ? [lat, lon] : null,
    };
  }

  function distance(point, center) {
    if (!point) return Infinity;
    const [lat, lon] = point;
    return Math.hypot(lat - center[0], (lon - center[1]) * Math.cos(center[0] * Math.PI / 180));
  }

  async function lookupZip(zip, signal) {
    if (locations.has(zip)) return locations.get(zip);
    let response = await fetch('/api/zip/' + zip, { signal }).catch(() => null);
    if (!response || (!response.ok && response.status !== 404)) {
      response = await fetch('https://api.zippopotam.us/us/' + zip, { signal });
    }
    if (response.status === 404) throw new Error('zip-not-found');
    if (!response.ok) throw new Error('zip-unavailable');
    const data = await response.json();
    const place = data.places?.[0];
    if (!place) throw new Error('zip-not-found');
    const center = [Number(place.latitude), Number(place.longitude)];
    if (!center.every(Number.isFinite)) throw new Error('zip-unavailable');
    locations.set(zip, center);
    return center;
  }

  async function searchDirectory(query, signal, center, type, miles) {
    const requests = new AbortController();
    const stop = () => requests.abort();
    signal.addEventListener('abort', stop, { once: true });
    if (signal.aborted) stop();
    const timeout = setTimeout(stop, 22000);

    try {
      const directory = new URL('/api/beauty-listings', location.origin);
      directory.search = new URLSearchParams({ lat: center[0], lon: center[1], type, miles });
      const requestsToRun = [directory, ...endpoints];
      let emptyResponse;
      try {
        return await Promise.any(requestsToRun.map(async (endpoint, index) => {
        if (index) {
          await new Promise((resolve) => setTimeout(resolve, 1400 * index));
        }
        const url = new URL(endpoint);
        if (index) url.searchParams.set('data', query);
        const response = await fetch(url, { signal: requests.signal, referrerPolicy: 'no-referrer' });
        if (!response.ok) throw new Error('directory-unavailable');
        const data = await response.json();
        if (!Array.isArray(data.elements) || (data.remark && !data.elements.length)) {
          throw new Error('directory-unavailable');
        }
        if (!data.elements.length) {
          emptyResponse = data.elements;
          throw new Error('empty');
        }
        return data.elements;
        }));
      } catch (error) {
        if (emptyResponse) return emptyResponse;
        throw error;
      }
    } finally {
      stop();
      clearTimeout(timeout);
      signal.removeEventListener('abort', stop);
    }
  }

  function highlight(index) {
    for (const item of list.querySelectorAll('.loc')) {
      const selected = Number(item.dataset.index) === index;
      item.classList.toggle('on', selected);
      if (selected) item.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }
  }

  function render(places, center) {
    for (const [index, place] of places.entries()) {
      if (!map || !place.point) continue;
      const popup = '<strong>' + escape(place.name) + '</strong><br>' + escape(place.address || 'Address not listed') +
        '<br>' + escape(place.phone || 'Phone not listed') + '<br><br>' + directions(place) +
        '<br><small>Pending review for the Supreme Standard</small>';
      markers[index] = L.marker(place.point, { title: place.name, alt: place.name, icon: markerIcon }).addTo(layer).bindPopup(popup);
      markers[index].on('click', () => highlight(index));
    }
    const points = places.flatMap((place) => place.point ? [place.point] : []);
    if (map && points.length) map.fitBounds([center, ...points], { padding: [24, 24], maxZoom: 15 });
    list.innerHTML = places.map((place, index) => {
      const phone = place.phone ? '<a class="text-link" href="tel:' + escape(place.phone.replace(/[^+\d]/g, '')) + '">' + escape(place.phone) + '</a>' : 'Phone not listed';
      const title = map && place.point
        ? '<button class="location-select" type="button" data-marker="' + index + '">' + escape(place.name) + '</button>'
        : escape(place.name);
      return '<article class="loc" data-index="' + index + '"><h3>' + title + '</h3><p class="micro">' + escape(place.category) +
        '</p><p>' + escape(place.address || 'Address not listed') + '</p><p>' + phone + '</p><p class="dir">' +
        directions(place) + '</p><p class="pending">Pending review for the Supreme Standard.</p></article>';
    }).join('');
  }

  initMap();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    activeSearch?.abort();
    const search = new AbortController();
    activeSearch = search;
    const signal = search.signal;
    const zip = form.querySelector('#f-zip').value.trim();
    const type = form.querySelector('#f-type').value;
    const miles = Number(form.querySelector('#f-rad').value);

    if (!/^\d{5}$/.test(zip)) {
      status.textContent = 'Please enter a 5-digit US ZIP code.';
      list.removeAttribute('aria-busy');
      return;
    }

    status.textContent = 'Searching for beauty services…';
    list.setAttribute('aria-busy', 'true');
    list.replaceChildren();
    layer?.clearLayers();
    markers = [];
    const lookupTimeout = setTimeout(() => search.abort('zip-timeout'), 10000);
    try {
      const center = await lookupZip(zip, signal);
      clearTimeout(lookupTimeout);
      if (signal.aborted) return;
      map?.setView(center, 12);
      const key = [zip, type, miles].join('|');
      let places = searches.get(key);
      if (!places) {
        const around = '(around:' + Math.round(miles * 1609.344) + ',' + center.join(',') + ');';
        const statements = (filters[type] || filters.all).map((filter) => 'nwr' + filter + around);
        const selection = statements.length === 1 ? statements[0] : '(' + statements.join('') + ');';
        const query = '[out:json][timeout:12];' + selection + 'out center 100;';
        const elements = await searchDirectory(query, signal, center, type, miles);
        if (signal.aborted) return;
        places = elements.filter((element) => element.tags?.name).map(normalize)
          .sort((a, b) => distance(a.point, center) - distance(b.point, center)).slice(0, 60);
        if (places.length) searches.set(key, places);
      }
      render(places, center);
      status.textContent = places.length
        ? places.length + (places.length === 1 ? ' location' : ' locations') + ' found near ' + zip + '.'
        : 'No listings found. Try a larger distance or another category.';
    } catch (error) {
      if (activeSearch !== search) return;
      status.textContent = error.message === 'zip-not-found'
        ? 'We could not find that ZIP code. Check it and try again.'
        : 'The directory did not respond. Try again in a moment.';
    } finally {
      clearTimeout(lookupTimeout);
      if (activeSearch === search) list.removeAttribute('aria-busy');
    }
  });

  list.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-marker]');
    if (!trigger) return;
    const index = Number(trigger.dataset.marker);
    const marker = markers[index];
    if (!marker) return;
    highlight(index);
    map.setView(marker.getLatLng(), Math.max(map.getZoom(), 15), { animate: !reducedMotion.matches });
    marker.openPopup();
    mapElement.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });
})();
