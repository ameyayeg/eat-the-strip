# How the map pins work

Every pin comes from the restaurant's address. Nobody enters coordinates, and there is no field for them. A script looks each address up once and saves the answer in `data/geocode-cache.json`. All the maps read that file.

A pin is only accepted if the building number and street match and it is inside the city's bounds. Otherwise the restaurant gets no pin: its page shows no map, and it is left off `/all`.

## After adding or editing a restaurant

Publish it in the CMS as usual. Netlify looks up the new address during the build, so the pin normally appears by itself.

Netlify keeps that answer in its own build cache, not in this repo. To save it for good, run this on an up-to-date copy of the repo and commit `data/geocode-cache.json`:

```
npm run geocode
```

It looks up whatever is missing, then lists any restaurant that still has no pin and why. `npm run geocode -- --report` gives the list without looking anything up.

Answers are stored by address. If you change an address, the new one is looked up and the old answer is no longer used.

**Never edit `data/geocode-cache.json` by hand.** To fix a pin, fix the address.

## If an address can't be found

1. Check the address in the CMS for typos.
2. If it is right, add an alias in `data/address-aliases.json`: the post's file name without `.md`, then the address written another way. It must be address text, never coordinates.

   ```json
   {
     "heaven-inn-devon": "119 St. Mary's St, Fredericton, NB E3A 2S1"
   }
   ```

3. Run `npm run geocode` and commit both files.

Readers still see the address from the CMS. The alias is only used for the lookup.

- If the building isn't listed anywhere, an alias can use the nearest listed number. The script marks that pin `approximate` in the cache.
- **An alias wins over the CMS address.** If a restaurant with an alias moves, update or remove the alias too, or its pin stays where it was.

## What the Netlify build does

Before building the site, Netlify runs `node ./scripts/geocode.js --build`. It:

- looks up at most 5 addresses that have no saved answer
- waits up to 10 seconds for each reply
- never fails the build: a problem only costs that restaurant its pin

`npm run build` on your own computer skips this step.

It ends with one line in the deploy log:

```
Geocode: 161 addresses, 161 saved, 0 new lookups, 0 skipped, 0 failed
```

Each restaurant is counted once, so the last four numbers add up to the first.

| Word | Meaning |
|---|---|
| addresses | Restaurants on the site |
| saved | Already had a pin, so nothing was looked up |
| new lookups | Pin found during this build |
| skipped | Not looked up yet, because the build reached its limit of 5. The next build carries on |
| failed | No pin. The line below says why |

Each skipped or failed restaurant gets its own line:

| Reason | What to do |
|---|---|
| `limit of 5 lookups per build` | Run `npm run geocode`, or wait for the next build |
| `address could not be read` | Check that it has a number, a street and a town |
| `no matching building` | See "If an address can't be found" |
| Anything else, such as `fetch failed` | The address service had a problem. The next build tries again |

## Rules to keep to

Addresses are looked up in OpenStreetMap's Nominatim service first, then in the City of Ottawa's or New Brunswick's official address data.

- **[Nominatim's policy](https://operations.osmfoundation.org/policies/nominatim/):** at most one request a second, one at a time. The script waits 1.5 seconds between requests.
- **User-Agent:** each request names the site and contact@eatthestrip.com, so they can reach us. Restaurant names are never sent.
- **No repeats:** a query that got an answer is never sent again, even if it found nothing.
- **Credit lines:** keep the OpenStreetMap credit on the map and the licence lines below it. OpenStreetMap, the [City of Ottawa](https://open.ottawa.ca/pages/open-data-licence) and [New Brunswick](https://www.gnb.ca/en/campaign/geonb/open-government-license.html) require them.

## Where things are

| File | What it does |
|---|---|
| `scripts/geocode.js` | Looks addresses up |
| `utils/address.js` | Reads an address. New towns and cities are added here |
| `utils/location.js` | Gives each page its pin |
| `data/geocode-cache.json` | Saved answers (generated) |
| `data/address-aliases.json` | Aliases (edited by hand) |
| `components/MapCredit.js` | Licence lines under the maps |
