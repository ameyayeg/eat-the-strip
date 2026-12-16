// Looks up each restaurant's address with Nominatim (OpenStreetMap) and saves
// the result in data/geocode-cache.json. Run it by hand, then commit the cache.
//
//   node scripts/geocode.js             look up what's missing, then report
//   node scripts/geocode.js --report    report from the cache, no requests
//   node scripts/geocode.js --dry-run   list the queries it would send
//
// Pins only ever come from address text. The restaurant's name is never sent,
// and a result only counts if it has the right building number and street and
// is inside the city's box below. Anything else gets no pin.
//
// data/geocode-cache.json is generated: never edit it by hand. It is stored by
// address, so editing an address in the CMS leaves the old result behind.
// data/address-aliases.json can give a restaurant better-formed address TEXT
// for the lookup only: { "<post slug>": "185 Rue Principale, Gatineau, QC" }.
//
// Usage policy: https://operations.osmfoundation.org/policies/nominatim/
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
const DELAY = 5000 // ms after each reply; the policy's limit is 1000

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

// Any error stops the run. Replies so far are saved, so a rerun carries on.
async function search(query) {
  const params = new URLSearchParams({
    ...query,
    ...(query.q ? {} : { country: 'Canada' }),
    format: 'jsonv2',
    addressdetails: '1',
    countrycodes: 'ca',
    limit: '3',
  })
  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?${params}`,
    { headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en' } }
  )
  if (!response.ok) {
    const retry = response.headers.get('retry-after')
    const body = (await response.text()).replace(/<[^>]*>|\s+/g, ' ').trim()
    throw new Error(
      `Nominatim replied ${response.status}${
        retry ? `, retry after ${retry}` : ''
      }: ${body.slice(0, 300)}\nStopped. Wait a while, then run it again.`
    )
  }
  const results = await response.json()
  await wait(DELAY)
  return results.map((result) => ({
    lat: Number(result.lat),
    lon: Number(result.lon),
    houseNumber: result.address?.house_number || null,
    road: result.address?.road || null,
    type: `${result.category}/${result.type}`,
    displayName: result.display_name,
  }))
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
  for (const query of variants(parsed)) {
    if (entry.result) return
    if (entry.tried.some((attempt) => attempt.query === label(query))) continue
    const results = await search(query)
    const good = results.find((result) => !problems(parsed, result).length)
    entry.tried.push({
      query: label(query),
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

async function main() {
  const [mode] = process.argv.slice(2)
  if (mode && !['--dry-run', '--report'].includes(mode)) {
    throw new Error(`Unknown option ${mode}`)
  }
  const aliases = readJson(ALIASES)
  const cache = readJson(CACHE)
  const posts = fs
    .readdirSync(POSTS)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const slug = file.slice(0, -3)
      const post = matter(fs.readFileSync(path.join(POSTS, file), 'utf8')).data
      return {
        ...post,
        slug,
        parsed: parseAddress(aliases[slug] || post.address),
      }
    })

  if (mode !== '--report') {
    // Fredericton is an archive, so its addresses go last.
    const last = ({ parsed }) => (parsed?.city === 'Fredericton' ? 1 : 0)
    for (const { parsed } of [...posts].sort((a, b) => last(a) - last(b))) {
      if (!parsed) continue
      const entry = cache[parsed.key] || { result: null, tried: [] }
      if (entry.result) continue
      if (mode === '--dry-run') {
        variants(parsed).forEach((query) =>
          console.log(`${parsed.key}  =>  ${label(query)}`)
        )
        continue
      }
      await lookUp(parsed, entry, () => {
        cache[parsed.key] = entry
        saveCache(cache)
      })
    }
  }
  if (mode !== '--dry-run') report(posts, cache)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
