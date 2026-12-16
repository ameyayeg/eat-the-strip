import cache from '../data/geocode-cache.json'
import aliases from '../data/address-aliases.json'
import { parseAddress } from './address'

// Where a post goes on a map: { lat, lon, source }, or null when its address
// has no match yet (it then gets no pin). Every map uses this, so they always
// agree. Positions come from scripts/geocode.js. Call it only from
// getStaticProps, which keeps the cache out of the browser.
export function getLocation({ slug, address }) {
  const parsed = parseAddress(aliases[slug] || address)
  const result = parsed && cache[parsed.key] && cache[parsed.key].result
  if (!result) return null
  const { lat, lon, source } = result
  return { lat, lon, source }
}
