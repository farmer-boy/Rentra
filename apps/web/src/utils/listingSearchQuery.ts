const propertyTypeTerms: Array<{ type: string; terms: string[] }> = [
  { type: 'HOSTEL', terms: ['hostel', 'hostle', 'hostal', 'hostels'] },
  { type: 'APARTMENT', terms: ['apartment', 'apartments', 'flat', 'flats'] },
  { type: 'HOUSE', terms: ['house', 'houses', 'home', 'homes'] },
  { type: 'ROOM', terms: ['room', 'rooms'] },
  { type: 'HOTEL', terms: ['hotel', 'hotels'] },
  { type: 'GUEST_HOUSE', terms: ['guesthouse', 'guesthouses', 'guest'] },
  { type: 'PORTION', terms: ['portion', 'portions'] },
  { type: 'STUDIO', terms: ['studio', 'studios'] },
  { type: 'FARMHOUSE', terms: ['farmhouse', 'farmhouses'] },
];

const cities = [
  'Lahore',
  'Karachi',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Gujranwala',
  'Sialkot',
  'Hyderabad',
  'Bahawalpur',
];

const amenityTerms: Record<string, string> = {
  wifi: 'WiFi',
  parking: 'Parking',
  electricity: 'Electricity',
  gas: 'Gas',
  water: 'Water',
  generator: 'Generator',
  ac: 'AC',
  heating: 'Heating',
  laundry: 'Laundry',
  security: 'Security',
  cctv: 'CCTV',
  lift: 'Lift',
  kitchen: 'Kitchen',
  mess: 'Mess',
};

const distance = (left: string, right: string) => {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const previous = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        diagonal + (left[i - 1] === right[j - 1] ? 0 : 1),
      );
      diagonal = previous;
    }
  }
  return row[right.length];
};

const closestTerm = (word: string, terms: string[]) => {
  const exact = terms.find((term) => term === word);
  if (exact) return exact;
  const candidate = terms
    .map((term) => ({ term, score: distance(word, term) }))
    .sort((a, b) => a.score - b.score)[0];
  return candidate &&
    candidate.score <= Math.min(2, Math.floor(word.length / 3))
    ? candidate.term
    : undefined;
};

/** Converts a short tenant search into the existing listing API filters. */
export function parseListingSearchQuery(input: string): URLSearchParams {
  const words = input.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const remaining = [...words];
  const params = new URLSearchParams();

  for (const group of propertyTypeTerms) {
    const match = remaining.find((word) => closestTerm(word, group.terms));
    if (match) {
      params.set('propertyType', group.type);
      remaining.splice(remaining.indexOf(match), 1);
      break;
    }
  }

  const cityMatch = remaining
    .map((word) => ({
      word,
      city: cities.find((city) => closestTerm(word, [city.toLowerCase()])),
    }))
    .find((entry) => entry.city);
  if (cityMatch?.city) {
    params.set('city', cityMatch.city);
    remaining.splice(remaining.indexOf(cityMatch.word), 1);
  }

  const range = input.match(
    /(?:rs\.?\s*)?(\d[\d,]*)\s*(?:-|to)\s*(?:rs\.?\s*)?(\d[\d,]*)/i,
  );
  const singleBudget = input.match(
    /(?:under|below|less than|upto|up to|max(?:imum)?|budget(?: of)?|rs\.?\s*)(\d[\d,]*)\s*(k)?/i,
  );
  if (range) {
    params.set('minRent', range[1].replaceAll(',', ''));
    params.set('maxRent', range[2].replaceAll(',', ''));
  } else if (singleBudget) {
    const amount =
      Number(singleBudget[1].replaceAll(',', '')) *
      (singleBudget[2] ? 1000 : 1);
    if (Number.isFinite(amount)) params.set('maxRent', String(amount));
  }
  if (range || singleBudget) {
    for (let i = remaining.length - 1; i >= 0; i -= 1) {
      if (
        /^\d+$/.test(remaining[i]) ||
        [
          'under',
          'below',
          'less',
          'than',
          'upto',
          'up',
          'to',
          'max',
          'maximum',
          'budget',
          'of',
          'rs',
        ].includes(remaining[i])
      )
        remaining.splice(i, 1);
    }
  }

  const bedroom = input.match(/\b(\d+)\s*(?:bed|beds|bedroom|bedrooms)\b/i);
  if (bedroom) params.set('bedrooms', bedroom[1]);
  if (/\bunfurnished\b/i.test(input))
    params.set('furnishedStatus', 'UNFURNISHED');
  else if (/\bfurnished\b/i.test(input))
    params.set('furnishedStatus', 'FURNISHED');

  const selectedAmenities: string[] = [];
  for (const [term, amenity] of Object.entries(amenityTerms)) {
    const match = remaining.find((word) => closestTerm(word, [term]));
    if (match) {
      selectedAmenities.push(amenity);
      remaining.splice(remaining.indexOf(match), 1);
    }
  }
  if (selectedAmenities.length)
    params.set('amenities', selectedAmenities.join(','));

  const consumed = new Set([
    ...propertyTypeTerms.flatMap(({ terms }) => terms),
    ...Object.keys(amenityTerms),
    'in',
    'at',
    'near',
    'with',
    'for',
    'and',
    'i',
    'am',
    'a',
    'the',
    'looking',
    'search',
    'find',
    'want',
    'need',
    'rent',
    'rental',
    'property',
    'properties',
    'home',
    'homes',
    'please',
  ]);
  const freeText = remaining
    .filter(
      (word) =>
        !consumed.has(word) &&
        !/^\d+$/.test(word) &&
        !/^(?:bed|beds|bedroom|bedrooms|furnished|unfurnished)$/.test(word),
    )
    .join(' ')
    .trim();
  if (freeText) params.set('search', freeText);

  params.set('page', '1');
  params.set('limit', '20');
  return params;
}
