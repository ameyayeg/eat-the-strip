// Looks up each Ottawa-Gatineau restaurant's address with Nominatim
// (OpenStreetMap) and saves the result in data/geocode-cache.json. Run it by
// hand; the site and its builds never call Nominatim.
//
//   node scripts/geocode.js --dry-run   show how addresses are read, no requests
//   node scripts/geocode.js             look up new addresses, then report
//   node scripts/geocode.js --report    report from the cache, no requests
//
// Usage policy: https://operations.osmfoundation.org/policies/nominatim/
// At most one request a second, one at a time, an identifying User-Agent, and
// nothing in the cache is asked for again, including addresses with no result.
//
// data/geocode-overrides.json wins over the cache. Its keys are the ones shown
// by --dry-run: { "<key>": { "lat": 45.1, "lon": -75.1, "note": "why" } }
const fs = require('fs')
const path = require('path')
const matter = require('gray-matter')
const { parseAddress, streetWords } = require('../utils/address')

const ROOT = path.join(__dirname, '..')
const POSTS = path.join(ROOT, 'content/blogs')
const CACHE = path.join(ROOT, 'data/geocode-cache.json')
const OVERRIDES = path.join(ROOT, 'data/geocode-overrides.json')
const USER_AGENT =
  'eat-the-strip-geocoder/1.0 (https://eatthestrip.com; contact@eatthestrip.com)'
const DELAY = 1500 // ms after each reply; the policy's limit is 1000
const AREA = { south: 44.95, north: 45.65, west: -76.4, east: -75.2 }
const FAR = 300 // metres from the post's current pin

const readJson = (file) =>
  fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}

const saveCache = (cache) => {
  const sorted = Object.fromEntries(
    Object.entries(cache).sort(([a], [b]) => (a < b ? -1 : 1))
  )
  fs.writeFileSync(CACHE, JSON.stringify(sorted, null, 2) + '\n')
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Any error stops the run. Replies so far are saved, so a rerun carries on.
async function search(query) {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    countrycodes: 'ca',
    limit: '3',
  })
  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?${params}`,
    { headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en' } }
  )
  if (!response.ok) throw new Error(`Nominatim replied ${response.status}`)
  const results = await response.json()
  await wait(DELAY)
  return results
}

const sameNumber = (parsed, houseNumber) =>
  String(houseNumber || '')
    .replace(/\s/g, '') // "2186 B" is 2186B
    .toUpperCase()
    .split(/[;,]/)
    .some((part) => part.trim() === parsed.number)

const sameStreet = (parsed, road) =>
  Boolean(road) && streetWords(road) === streetWords(parsed.street)

// The first result with the right number and street, or else the first one.
function pick(parsed, results) {
  const best =
    results.find(
      ({ address = {} }) =>
        sameNumber(parsed, address.house_number) &&
        sameStreet(parsed, address.road)
    ) || results[0]
  if (!best) return null
  return {
    lat: Number(best.lat),
    lon: Number(best.lon),
    houseNumber: best.address?.house_number || null,
    road: best.address?.road || null,
    type: `${best.category}/${best.type}`,
    displayName: best.display_name,
  }
}

async function lookUp(parsed) {
  const { number, street, town, city, province, postcode } = parsed
  const queries = [`${number} ${street}, ${city}, ${province}, Canada`]
  // One more try, only when nothing at all came back.
  queries.push(
    town.toLowerCase() !== city.toLowerCase()
      ? `${number} ${street}, ${town}, ${province}, Canada`
      : `${number} ${street}, ${postcode || province}, Canada`
  )
  for (const [i, query] of queries.entries()) {
    const result = pick(parsed, await search(query))
    if (result || i === queries.length - 1) {
      return {
        query,
        requests: i + 1,
        date: new Date().toISOString().slice(0, 10),
        result,
      }
    }
  }
}

function metres(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180
  const x = (lon2 - lon1) * rad * Math.cos(((lat1 + lat2) / 2) * rad)
  return 6371000 * Math.hypot(x, (lat2 - lat1) * rad)
}

const distance = (post, { lat, lon }) =>
  Math.round(metres(post.positives, post.negatives, lat, lon))

function problems(post, result) {
  if (!result) return ['no result']
  const found = []
  const { lat, lon } = result
  if (
    lat < AREA.south ||
    lat > AREA.north ||
    lon < AREA.west ||
    lon > AREA.east
  ) {
    found.push('outside Ottawa-Gatineau')
  }
  if (!sameStreet(post.parsed, result.road)) {
    found.push(`different street (${result.road || 'none'})`)
  }
  if (!sameNumber(post.parsed, result.houseNumber)) {
    found.push(
      result.houseNumber
        ? `different number (${result.houseNumber})`
        : 'low confidence: street only, no building number'
    )
  }
  const away = distance(post, result)
  if (away > FAR) found.push(`${away} m from the current pin`)
  return found
}

function report(posts, cache, overrides) {
  const clean = []
  const flagged = []
  let overridden = 0
  let missing = 0
  posts.forEach((post) => {
    if (post.parsed && overrides[post.parsed.key]) {
      overridden += 1
      return
    }
    const entry = post.parsed && cache[post.parsed.key]
    if (post.parsed && !entry) {
      missing += 1
      return
    }
    const result = entry ? entry.result : null
    const why = post.parsed ? problems(post, result) : ['address not readable']
    if (why.length) flagged.push({ post, result, why })
    else clean.push(distance(post, result))
  })
  flagged.forEach(({ post, result, why }) => {
    console.log(`\n${post.title}${post.closed ? ' (closed)' : ''} [${post.slug}]`)
    console.log(`  Address:  ${post.address}`)
    console.log(
      `  Returned: ${
        result
          ? `${result.displayName} (${result.lat}, ${result.lon}; ${
              result.type
            }; ${distance(post, result)} m from the current pin)`
          : 'nothing'
      }`
    )
    console.log(`  Flagged:  ${why.join('; ')}`)
  })
  clean.sort((a, b) => a - b)
  console.log(
    `\n${posts.length} restaurants: ${clean.length} clean, ${flagged.length} flagged, ${overridden} overridden, ${missing} not looked up yet`
  )
  if (clean.length) {
    console.log(
      `Clean matches, metres from the current pin: median ${
        clean[Math.floor(clean.length / 2)]
      }, 90th percentile ${clean[Math.floor(clean.length * 0.9)]}, most ${
        clean[clean.length - 1]
      }`
    )
  }
}

async function main() {
  const [mode] = process.argv.slice(2)
  if (mode && !['--dry-run', '--report'].includes(mode)) {
    throw new Error(`Unknown option ${mode}`)
  }
  const posts = fs
    .readdirSync(POSTS)
    .filter((file) => file.endsWith('.md'))
    .map((file) => ({
      slug: file.slice(0, -3),
      ...matter(fs.readFileSync(path.join(POSTS, file), 'utf8')).data,
    }))
    .filter((post) => !/fredericton/i.test(post.city || ''))
    .map((post) => ({ ...post, parsed: parseAddress(post.address) }))

  if (mode === '--dry-run') {
    posts.forEach(({ address, parsed }) =>
      console.log(`${address}  =>  ${parsed ? parsed.key : 'NOT READABLE'}`)
    )
    return
  }

  const cache = readJson(CACHE)
  const overrides = readJson(OVERRIDES)
  if (!mode) {
    const todo = new Map()
    posts.forEach(({ parsed }) => {
      if (parsed && !cache[parsed.key] && !overrides[parsed.key]) {
        todo.set(parsed.key, parsed)
      }
    })
    console.log(`${todo.size} addresses to look up`)
    let requests = 0
    for (const [key, parsed] of todo) {
      cache[key] = await lookUp(parsed)
      requests += cache[key].requests
      saveCache(cache)
    }
    console.log(`${requests} requests sent`)
  }
  report(posts, cache, overrides)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
