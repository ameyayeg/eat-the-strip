// Finds a map position for each restaurant from its address and saves it in
// data/geocode-cache.json, which the maps read (utils/location.js).
//
//   npm run geocode                     look up what's missing, then report;
//                                       commit the cache afterwards
//   npm run geocode -- --report         report from the cache, no requests
//   node scripts/geocode.js --build     used by Netlify before each build: at
//                                       most 5 new addresses, never fails
//
// Pins only ever come from address text. The restaurant's name is never sent,
// and a result only counts if it has the right building number and street and
// is inside the city's box below. Anything else gets no pin.
//
// Sources: Nominatim (OpenStreetMap), then the official civic addresses of the
// City of Ottawa and the Province of New Brunswick. Each result says which, and
// the maps credit them (components/Map.js).
//
// data/geocode-cache.json is generated: never edit it by hand. It is stored by
// address, so editing an address in the CMS leaves the old result behind.
// data/address-aliases.json can give a restaurant better-formed address TEXT
// for the lookup only: { "<post slug>": "185 Rue Principale, Gatineau, QC" }.
// An alias with another building number is marked approximate in the cache.
//
// Nominatim's policy: https://operations.osmfoundation.org/policies/nominatim/
// At most one request a second, one at a time, an identifying User-Agent, and
// no query is ever sent twice, including ones that found nothing.
const fs = require('fs')
const path = require('path')
const matter = require('gray-matter')
const { parseAddress, streetWords } = require('../utils/address')

const ROOT = path.join(__dirname, '..')
const POSTS = path.join(ROOT, 'content/blogs')
const CACHE = path.join(ROOT, 'data/geocode-cache.json')
const ALIASES = path.join(ROOT, 'data/address-aliases.json')
const USER_AGENT =
  'eat-the-strip-geocoder/1.0 (https://eatthestrip.com; contact@eatthestrip.com)'
const DELAY = 1500 // ms after each reply; the policy's limit is 1000
const TIMEOUT = 10000
const BUILD_LIMIT = 5
const APPROXIMATE = 'approximate (nearest listed address)'
// Netlify's Next.js runtime keeps .next/cache between builds, so an address
// looked up in one build isn't looked up again in the next.
const BUILD_CACHE = path.join(ROOT, '.next/cache/geocode-cache.json')

const OTTAWA_GATINEAU = { south: 44.95, north: 45.65, west: -76.4, east: -75.2 }
const BOUNDS = {
  Ottawa: OTTAWA_GATINEAU,
  Gatineau: OTTAWA_GATINEAU,
  // Reaches south to Lincoln Parish.
  Fredericton: { south: 45.74, north: 46.1, west: -66.95, east: -66.4 },
}

// Gatineau's older towns, by the first half of the postal code. Each had its
// own streets, so some names repeat.
const SECTORS = {
  J8X: 'Hull',
  J8Y: 'Hull',
  J8Z: 'Hull',
  J9A: 'Hull',
  J9H: 'Aylmer',
  J9J: 'Aylmer',
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))

const saveCache = (cache) => {
  const sorted = Object.fromEntries(
    Object.entries(cache).sort(([a], [b]) => (a < b ? -1 : 1))
  )
  fs.writeFileSync(CACHE, JSON.stringify(sorted, null, 2) + '\n')
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// The same address written different ways, best first.
function variants({ number, street, fullStreet, town, city, province, postcode }) {
  const short = `${number} ${street}`
  const full = `${number} ${fullStreet}`
  const list = [
    postcode && { street: short, city, state: province, postalcode: postcode },
    { street: short, city, state: province },
    town !== city && { street: short, city: town, state: province },
    { street: full, city, state: province },
    postcode && { street: full, postalcode: postcode },
    { q: `${full}, ${town}, ${province}${postcode ? ` ${postcode}` : ''}` },
  ]
  if (city === 'Gatineau') {
    const words = fullStreet.split(' ')
    const type = { street: 'Rue', avenue: 'Avenue', boulevard: 'Boulevard' }[
      words[words.length - 1]
    ]
    const sector = SECTORS[(postcode || '').slice(0, 3)]
    if (type) {
      const french = `${number} ${type} ${words.slice(0, -1).join(' ')}`
      list.push({ street: french, city, state: province })
      if (sector) {
        list.push({ street: french, city: sector, state: province })
        list.push({ q: `${french}, ${sector}, Gatineau, ${province}` })
      }
    }
  }
  return list.filter(Boolean)
}

const label = (query) => query.q || Object.values(query).join(', ')

async function getJson(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(TIMEOUT),
  })
  if (!response.ok) {
    throw new Error(`${new URL(url).host} replied ${response.status}`)
  }
  const data = await response.json()
  if (data.error) throw new Error(`${new URL(url).host}: ${data.error.message}`)
  await wait(DELAY)
  return data
}

async function nominatim(query) {
  const params = new URLSearchParams({
    ...query,
    ...(query.q ? {} : { country: 'Canada' }),
    format: 'jsonv2',
    addressdetails: '1',
    countrycodes: 'ca',
    limit: '3',
  })
  const results = await getJson(
    `https://nominatim.openstreetmap.org/search?${params}`
  )
  return results.map((result) => ({
    lat: Number(result.lat),
    lon: Number(result.lon),
    houseNumber: result.address?.house_number || null,
    road: result.address?.road || null,
    type: `${result.category}/${result.type}`,
    displayName: result.display_name,
    source: 'openstreetmap',
  }))
}

// Official civic addresses, by number; problems() then checks the street.
const OFFICIAL = {
  Ottawa: {
    source: 'ottawa',
    url: 'https://maps.ottawa.ca/arcgis/rest/services/Address_Information/MapServer/0/query',
    where: (number, name) =>
      `ADDRNUM = ${number} AND UPPER(ROAD_NAME) LIKE '${name}%'`,
    read: (a) => ({
      houseNumber: `${a.ADDRNUM}${a.QUALIFIER || ''}`,
      road: a.FULL_ROADNAME_EN,
      type: `address point/${a.ADDRTYPE}`,
      displayName: `${a.FULL_ADDRESS_EN}, ${a.MUNICIPALITY}, Ottawa, Ontario`,
    }),
  },
  Fredericton: {
    source: 'new-brunswick',
    url: 'https://geonb.snb.ca/arcgis/rest/services/GeoNB_DPS_Civic_Address/MapServer/0/query',
    where: (number, name) =>
      `CIVIC_NUM = ${number} AND UPPER(STREET) LIKE '${name}%'`,
    read: (a) => ({
      houseNumber: `${a.CIVIC_NUM}${a.NUM_SUFFIX || ''}`,
      road: [a.STREET, a.ST_TYPE_E, a.ST_DIR_E].filter(Boolean).join(' '),
      type: `civic address/${a.ADD_TYPE_E}`,
      displayName: `${a.CIVIC_NUM} ${a.STREET} ${a.ST_TYPE_E}, ${a.COMMUNITY}, New Brunswick`,
    }),
  },
}

async function official({ source, url, where, read }, { number, fullStreet }) {
  // The first word is enough to keep the reply short: "SAINT" for St. Mary's.
  // Letters only, so nothing in an address can change the query.
  const name = fullStreet.split(' ')[0].replace(/[^a-z]/g, '').toUpperCase()
  const params = new URLSearchParams({
    where: where(parseInt(number, 10), name),
    outFields: '*',
    outSR: '4326',
    f: 'json',
  })
  const { features } = await getJson(`${url}?${params}`)
  return features
    .filter(({ geometry }) => geometry)
    .map(({ attributes, geometry }) => ({
      lat: geometry.y,
      lon: geometry.x,
      ...read(attributes),
      source,
    }))
}

// Every way to look an address up: Nominatim, then the official source, then
// Nominatim with the address written other ways.
function lookups(parsed) {
  const [first, ...rest] = variants(parsed).map((query) => ({
    query: label(query),
    run: () => nominatim(query),
  }))
  const backup = OFFICIAL[parsed.city]
  return [
    first,
    ...(backup
      ? [
          {
            query: `${backup.source}: ${parsed.number} ${parsed.fullStreet}`,
            run: () => official(backup, parsed),
          },
        ]
      : []),
    ...rest,
  ]
}

const inBounds = ({ city }, { lat, lon }) => {
  const box = BOUNDS[city]
  return (
    lat >= box.south && lat <= box.north && lon >= box.west && lon <= box.east
  )
}

// "502" matches "502", "502;506" and the range "502-504".
function sameNumber(number, houseNumber) {
  return String(houseNumber)
    .replace(/\s/g, '') // "2186 B" is 2186B
    .toUpperCase()
    .split(/[;,]/)
    .some((part) => {
      const range = part.match(/^(\d+)-(\d+)$/)
      if (!range) return part === number
      const [from, to] = [Number(range[1]), Number(range[2])]
      // A wide gap is a unit and a number ("3-1940"), not a range.
      return to - from <= 100 && number >= from && number <= to
    })
}

// Why a result can't be used, or an empty list if it can.
function problems(parsed, result) {
  const found = []
  if (!result.houseNumber) found.push('street only, no building number')
  else if (!sameNumber(parsed.number, result.houseNumber)) {
    found.push(`different number (${result.houseNumber})`)
  }
  if (!result.road || streetWords(result.road) !== parsed.fullStreet) {
    found.push(`different street (${result.road || 'none'})`)
  }
  if (
    !inBounds(parsed, result) ||
    !result.displayName.includes(parsed.province)
  ) {
    found.push(`outside ${parsed.city}`)
  }
  return found
}

// Tries each variant not yet tried, until one gives the building.
async function lookUp(parsed, entry, save) {
  // An earlier answer may pass if the checks above have changed since.
  const earlier = entry.tried.find(
    ({ returned }) => returned && !problems(parsed, returned).length
  )
  if (earlier) {
    entry.result = earlier.returned
    delete earlier.returned
    save()
  }
  for (const { query, run } of lookups(parsed)) {
    if (entry.result) return
    if (entry.tried.some((attempt) => attempt.query === query)) continue
    const results = await run()
    const good = results.find((result) => !problems(parsed, result).length)
    entry.tried.push({
      query,
      date: new Date().toISOString().slice(0, 10),
      // What came back instead, for the "needs help" list.
      ...(!good && { returned: results[0] || null }),
    })
    entry.result = good || null
    save()
  }
}

// Only for comparing with the coordinates in the posts, until those go.
function fromOldPin({ positives, negatives }, { lat, lon }) {
  if (positives == null || negatives == null) return null
  const rad = Math.PI / 180
  const x = (lon - negatives) * rad * Math.cos(((lat + positives) / 2) * rad)
  return Math.round(6371000 * Math.hypot(x, (lat - positives) * rad))
}

function report(posts, cache) {
  const help = []
  const away = []
  posts.forEach((post) => {
    const entry = post.parsed && cache[post.parsed.key]
    if (entry && entry.result) {
      away.push({ post, entry, metres: fromOldPin(post, entry.result) })
    } else help.push({ post, entry })
  })

  console.log('\nFAR FROM THE OLD PIN (over 150 m)')
  away
    .filter(({ metres }) => metres > 150)
    .sort((a, b) => b.metres - a.metres)
    .forEach(({ post, entry, metres }) =>
      console.log(
        `  ${metres} m  ${post.title} | ${post.address} | ${entry.result.displayName} (${entry.result.lat}, ${entry.result.lon})`
      )
    )

  console.log('\nNEEDS HELP (no pin)')
  help.forEach(({ post, entry }) => {
    console.log(
      `\n  ${post.title}${post.closed ? ' (closed)' : ''} [${post.slug}]\n    ${
        post.address
      }`
    )
    if (!post.parsed) console.log('    The address could not be read')
    else if (!entry) console.log('    Not looked up yet')
    else {
      entry.tried.forEach(({ query, returned }) =>
        console.log(
          `    "${query}" -> ${
            returned
              ? `${returned.displayName} [${problems(
                  post.parsed,
                  returned
                ).join('; ')}]`
              : 'nothing'
          }`
        )
      )
    }
  })

  const metres = away.map((item) => item.metres).sort((a, b) => a - b)
  console.log(
    `\n${posts.length} restaurants: ${away.length} with a pin, ${
      help.length
    } need help. From the old pin: median ${
      metres[Math.floor(metres.length / 2)]
    } m, 90th percentile ${metres[Math.floor(metres.length * 0.9)]} m`
  )
}

function readPosts() {
  const aliases = readJson(ALIASES)
  return fs
    .readdirSync(POSTS)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const slug = file.slice(0, -3)
      const post = matter(fs.readFileSync(path.join(POSTS, file), 'utf8')).data
      const parsed = parseAddress(aliases[slug] || post.address)
      const written = parseAddress(post.address)
      return {
        ...post,
        slug,
        parsed,
        // The alias stands in for a neighbouring building.
        approximate: Boolean(
          parsed && written && parsed.number !== written.number
        ),
      }
    })
}

// Addresses with no pin that still have a lookup left to try. Fredericton is
// an archive, so it goes last.
function pending(posts, cache) {
  const todo = new Map()
  posts.forEach(({ parsed, approximate }) => {
    if (!parsed) return
    const entry = cache[parsed.key] || {
      ...(approximate && { accuracy: APPROXIMATE }),
      result: null,
      tried: [],
    }
    const left = lookups(parsed).some(
      ({ query }) => !entry.tried.some((attempt) => attempt.query === query)
    )
    if (!entry.result && left) todo.set(parsed.key, { parsed, entry })
  })
  const last = ({ parsed }) => (parsed.city === 'Fredericton' ? 1 : 0)
  return [...todo.values()].sort((a, b) => last(a) - last(b))
}

// By hand: any error stops the run. What was found is saved, so running it
// again carries on.
async function run() {
  const posts = readPosts()
  const cache = readJson(CACHE)
  for (const { parsed, entry } of pending(posts, cache)) {
    await lookUp(parsed, entry, () => {
      cache[parsed.key] = entry
      saveCache(cache)
    })
  }
  report(posts, cache)
}

// On Netlify: a problem only ever costs a pin, never the build.
async function build() {
  const posts = readPosts()
  const cache = readJson(CACHE)
  if (fs.existsSync(BUILD_CACHE)) {
    Object.entries(readJson(BUILD_CACHE)).forEach(([key, entry]) => {
      if (!cache[key]) cache[key] = entry
    })
  }
  const todo = pending(posts, cache)
  for (const { parsed, entry } of todo.slice(0, BUILD_LIMIT)) {
    try {
      await lookUp(parsed, entry, () => {
        cache[parsed.key] = entry
      })
    } catch (error) {
      console.warn(`Map: skipped ${parsed.key} (${error.message})`)
    }
  }
  saveCache(cache)
  fs.mkdirSync(path.dirname(BUILD_CACHE), { recursive: true })
  fs.copyFileSync(CACHE, BUILD_CACHE)

  const missing = posts.filter(
    ({ parsed }) => !parsed || !cache[parsed.key]?.result
  )
  if (missing.length) {
    console.warn(
      `Map: no pin for ${missing.length} restaurants. Run "npm run geocode" for details.`
    )
    missing.forEach(({ title, address }) =>
      console.warn(`  ${title}: ${address}`)
    )
  }
}

const [mode] = process.argv.slice(2)
if (mode === '--build') {
  build().catch((error) => console.warn(`Map: no lookups (${error.message})`))
} else if (mode === '--report') {
  report(readPosts(), readJson(CACHE))
} else if (mode) {
  console.error(`Unknown option ${mode}`)
  process.exit(1)
} else {
  run().catch((error) => {
    console.error(`${error.message}\nStopped. Wait a while, then run it again.`)
    process.exit(1)
  })
}
