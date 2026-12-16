// Reads a restaurant's front matter address, for geocoding. CommonJS, so both
// Node scripts and Next.js can load it.

// Street types in the forms the posts and OpenStreetMap use. "St" is handled
// apart, as it also means "Saint" (St. Laurent Blvd).
const TYPES = {
  street: ['st', 'street', 'rue'],
  road: ['rd', 'road'],
  avenue: ['ave', 'av', 'avenue'],
  boulevard: ['blvd', 'bd', 'boul', 'boulevard'],
  drive: ['dr', 'drive'],
  crescent: ['cres', 'crescent'],
  court: ['ct', 'court'],
  place: ['pl', 'place'],
  way: ['way'],
}
const DIRECTIONS = {
  north: ['n', 'north'],
  south: ['s', 'south'],
  east: ['e', 'east'],
  west: ['w', 'west'],
}
const invert = (groups) =>
  Object.fromEntries(
    Object.entries(groups).flatMap(([name, forms]) =>
      forms.map((form) => [form, name])
    )
  )
const typeOf = invert(TYPES)
const directionOf = invert(DIRECTIONS)

const TYPE = Object.values(TYPES).flat().join('|')
const ENGLISH = new RegExp(
  `^((?:St\\.?\\s+)?.+?\\s(?:${TYPE}))\\b\\.?(?:\\s+(N|S|E|W|North|South|East|West)\\b)?`,
  'i'
)
const FRENCH = /^((?:Boulevard|Boul|Bd|Avenue|Av|Rue)\b\.?\s+[^\s,]+)/i
const TOWNS =
  /\b(Ottawa|Nepean|Kanata|Gloucester|Orl[ée]ans|Vanier|Stittsville|Richmond|Carp|Manotick|Barrhaven|Gatineau|Fredericton|Lincoln Parish)\b/gi

const plain = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

// "St. Laurent Blvd", "Saint-Laurent Boulevard" and "Boulevard St-Laurent" all
// give "saint laurent boulevard": the name, then the type, then the direction.
function streetWords(street) {
  const words = plain(street)
    .replace(/[.,'’]/g, '')
    .split(/[\s-]+/)
    .filter(Boolean)
  const name = []
  const types = []
  const directions = []
  words.forEach((word, i) => {
    if (word === 'st' && i < words.length - 1 && !directionOf[words[i + 1]]) {
      name.push('saint')
    } else if (typeOf[word]) types.push(typeOf[word])
    else if (directionOf[word]) directions.push(directionOf[word])
    else name.push(word)
  })
  return [...name, ...types, ...directions].join(' ')
}

// The city each town belongs to now, which is how OpenStreetMap files it.
// Nepean, Kanata and the rest joined Ottawa in 2001.
const CITIES = {
  gatineau: { city: 'Gatineau', province: 'Quebec' },
  fredericton: { city: 'Fredericton', province: 'New Brunswick' },
  'lincoln parish': { city: 'Fredericton', province: 'New Brunswick' },
}
const OTTAWA = { city: 'Ottawa', province: 'Ontario' }

// { number, street, fullStreet, town, city, province, postcode, key }, or null
// if it can't be read. Units are dropped. `key` is the same for every
// restaurant at one street address, and changes when the number, street or
// city does; the geocode cache is stored under it.
function parseAddress(address) {
  const text = String(address || '').trim()
  // "3-1940 Bank St" is unit 3; "101 A Schneider Rd" is number 101, unit A.
  const start = text
    .replace(/^\w+-(?=\d)/, '')
    .match(/^(\d+[a-z]?)\s+(?:[A-Z]\s+)?(.+)$/i)
  if (!start) return null
  const [, number, rest] = start
  const match = rest.match(FRENCH) || rest.match(ENGLISH)
  if (!match) return null
  const street = match[2] ? `${match[1]} ${match[2]}` : match[1]
  const towns = rest.slice(match[0].length).match(TOWNS)
  if (!towns) return null
  const town = towns[towns.length - 1]
  const { city, province } = CITIES[town.toLowerCase()] || OTTAWA
  const postcode = text.match(/\b([A-Z]\d[A-Z])\s?(\d[A-Z]\d)\b/i)
  return {
    number: number.toUpperCase(),
    street,
    fullStreet: streetWords(street),
    town,
    city,
    province,
    postcode: postcode ? `${postcode[1]} ${postcode[2]}`.toUpperCase() : null,
    key: `${number.toLowerCase()} ${streetWords(street)}, ${city.toLowerCase()}`,
  }
}

module.exports = { parseAddress, streetWords }
