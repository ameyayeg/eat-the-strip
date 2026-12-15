// What the ad box (components/PromoBox) shows in each spot. To run a sponsor's
// banner, change that spot's entry here; the pages don't need to change.
//
// home: the homepage, below the price filters
// post: Ottawa-Gatineau restaurant pages, under the summary card
//
// A sponsor's entry can also set:
//   image: { src: '/uploads/sponsor.png', alt: 'Sponsor name' }
//   buttonText: 'Visit us'
//   event: 'sponsor_click' (keeps its clicks apart from house_ad_click)
// Links starting with https:// open in a new tab and are marked as sponsored.
const houseAd = {
  title: 'Advertise with Eat the Strip',
  text: 'Reach Ottawa-Gatineau readers who love local.',
  link: '/advertise',
}

const promos = {
  home: houseAd,
  post: houseAd,
}

export default promos
