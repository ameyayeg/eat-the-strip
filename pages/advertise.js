import Head from 'next/head'
import Image from 'next/image'
import Layout from '../components/Layouts/Layout'
import { SITE_NAME, DEFAULT_SHARE_IMAGE, absoluteUrl } from '../utils/seo'
import styles from './Advertise.module.css'

// Every number and price on the page. Update them here only, and keep the
// media kit PDF (public/Eat-the-Strip-Media-Kit.pdf) in step.
const FIGURES = {
  asOf: 'December 2026',
  instagramViews: '210,674',
  instagramReached: '84,472',
  instagramNewViewers: '86%',
  instagramPeriod: '90 days',
  reelReach: '10,000 to 48,000',
  newsletterSubscribers: '775',
  newsletterIssues: '4',
  pageviews: '60,000+',
  pageviewsPeriod: '2026 so far',
  youtubeViews: '13,900',
  youtubePeriod: 'since late October',
  cbcTime: '8:20 AM',
  foundingSpots: 'three',
  foundingMonths: '3',
  neighbourhoodSponsors: '3',
  cancelNotice: '30 days',
  lowestPrice: '$35', // the lowest founding price below, for search results
  prices: {
    newsletter: { standard: '$120 / month', founding: '$80 / month' },
    neighbourhood: { standard: '$75 / month', founding: '$50 / month' },
    reel: { standard: '$125', founding: '$90' },
    story: { standard: '$50', founding: '$35' },
    partner: { standard: '$300', founding: '$200' },
  },
}

const TITLE = `Advertise with Eat the Strip | ${SITE_NAME}`
const DESCRIPTION = `Sponsor Eat the Strip and reach Ottawa-Gatineau readers who love local. Founding sponsor rates from ${FIGURES.lowestPrice}.`
const EMAIL_LINK =
  'mailto:contact@eatthestrip.com?subject=Advertising%20enquiry'
const MEDIA_KIT = '/Eat-the-Strip-Media-Kit.pdf'

const STATS = [
  {
    value: FIGURES.instagramViews,
    label: `Instagram views in the last ${FIGURES.instagramPeriod} (${FIGURES.instagramReached} people reached)`,
  },
  {
    value: FIGURES.instagramNewViewers,
    label: 'of those views came from people who do not follow us yet',
  },
  {
    value: FIGURES.newsletterSubscribers,
    label: 'weekly newsletter subscribers',
  },
  {
    value: FIGURES.pageviews,
    label: `website pageviews in ${FIGURES.pageviewsPeriod}`,
  },
  {
    value: FIGURES.youtubeViews,
    label: `YouTube Shorts views ${FIGURES.youtubePeriod}`,
  },
  {
    value: 'Weekly',
    label: `CBC Ottawa Morning segment, Wednesdays at ${FIGURES.cbcTime}`,
  },
]

const PACKAGES = [
  {
    name: 'Newsletter Sponsor',
    description: `Your logo, a short message and a link, placed in every weekly email. ${FIGURES.newsletterIssues} issues, ${FIGURES.newsletterSubscribers} subscribers.`,
    price: FIGURES.prices.newsletter,
  },
  {
    name: 'Neighbourhood Sponsor',
    description: `A banner inside the page on the homepage, the full restaurant list, city pages and restaurant pages. Up to ${FIGURES.neighbourhoodSponsors} sponsors at a time.`,
    price: FIGURES.prices.neighbourhood,
  },
  {
    name: 'Sponsored Reel',
    description: `One Instagram Reel made with you, clearly labelled as a partnership. Our best Reels reach ${FIGURES.reelReach} people.`,
    price: FIGURES.prices.reel,
  },
  {
    name: 'Story Set',
    description:
      'Three Instagram Story frames with a link sticker to your website or booking page.',
    price: FIGURES.prices.story,
  },
  {
    name: 'Partner Pack',
    description:
      'Newsletter, site banner, one Reel and one Story set in the same month. The best way to be seen everywhere.',
    price: FIGURES.prices.partner,
    highlight: true,
  },
]

const PLACEMENTS = [
  {
    src: '/ads/1_homepage.png',
    alt: 'Illustration of the Eat the Strip homepage with a highlighted sponsor banner between the price filters and the restaurant cards.',
    title: 'Homepage.',
    caption: 'Neighbourhood Sponsor, a banner below the price filters.',
  },
  {
    src: '/ads/2_post.png',
    alt: 'Illustration of a restaurant page with a highlighted sponsor banner between the summary card and the article.',
    title: 'Restaurant pages.',
    caption: 'Neighbourhood Sponsor, a banner under the summary card.',
  },
  {
    src: '/ads/3_newsletter.png',
    alt: 'Illustration of the weekly newsletter with a highlighted sponsor block holding a logo, a message and a Visit us button.',
    title: 'Weekly newsletter.',
    caption: 'Newsletter Sponsor, your block in every issue.',
  },
  {
    src: '/ads/4_instagram.png',
    alt: 'Illustration of two phones: an Instagram Reel and an Instagram Story with a link button, both labelled as paid partnerships.',
    title: 'Instagram.',
    caption: 'Sponsored Reel and Story Set, clearly labelled.',
  },
]

const STEPS = [
  {
    name: 'Say hello',
    text: 'Email us what you offer and who you want to reach. We will suggest the right package.',
  },
  {
    name: 'We build it',
    text: 'Send a logo and a link. We write the copy, design the banner and share a draft for your approval.',
  },
  {
    name: 'Go live',
    text: 'Your placement runs on the agreed dates. Want to know how it is doing? Just ask and we will share your click numbers.',
  },
]

// Google Analytics loads in _app.js; ad blockers can stop it, so check first.
const trackContactClick = () => {
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'advertise_contact_click')
  }
}

const Advertise = () => {
  const url = absoluteUrl('/advertise')
  const image = absoluteUrl(DEFAULT_SHARE_IMAGE)

  return (
    <div className={styles.container}>
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={url} />
        <meta property="og:site_name" content={SITE_NAME} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:url" content={url} />
        <meta property="og:image" content={image} />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={TITLE} />
        <meta name="twitter:description" content={DESCRIPTION} />
        <meta name="twitter:image" content={image} />
      </Head>

      <section className={styles.hero}>
        <h1>Advertise with Eat the Strip</h1>
        <p className={styles.lead}>
          Reach Ottawa-Gatineau readers who are curious, hungry and ready to try
          something new.
        </p>
        <p>
          Eat the Strip is a local guide to immigrant-run, mom-and-pop
          restaurants hiding in strip malls across Ottawa-Gatineau. Our readers
          are people who go out of their way for a great meal, and for the
          businesses that serve their neighbourhood.
        </p>
      </section>

      <section>
        <ul className={styles.stats}>
          {STATS.map(({ value, label }) => (
            <li key={label} className={styles.card}>
              <span className={styles.statValue}>{value}</span>{' '}
              <span className={styles.statLabel}>{label}</span>
            </li>
          ))}
        </ul>
        <p className={styles.small}>Figures as of {FIGURES.asOf}.</p>
      </section>

      <section>
        <h2>Ways to partner</h2>
        <p>
          Founding sponsor rates apply for your first {FIGURES.foundingMonths}{' '}
          months. We are taking {FIGURES.foundingSpots} founding sponsors only.
          All prices in CAD.
        </p>
        <ul className={styles.packages}>
          {PACKAGES.map(({ name, description, price, highlight }) => (
            <li
              key={name}
              className={
                highlight ? `${styles.card} ${styles.highlight}` : styles.card
              }
            >
              <h3>{name}</h3>
              <p>{description}</p>
              <div className={styles.prices}>
                <p className={styles.standard}>Standard {price.standard}</p>
                <p className={styles.founding}>
                  Founding <strong>{price.founding}</strong>
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className={styles.afterCards}>
          We design your banner and write your copy with you.
        </p>
      </section>

      <section>
        <h2>Where your ad appears</h2>
        <p>
          Illustrations of each placement. Your logo, message and link go in the
          highlighted spot.
        </p>
        <div className={styles.placements}>
          {PLACEMENTS.map(({ src, alt, title, caption }) => (
            <figure key={src}>
              <div className={styles.placementImage}>
                <Image
                  src={src}
                  alt={alt}
                  width={1200}
                  height={900}
                  layout="responsive"
                />
              </div>
              <figcaption>
                <strong>{title}</strong> {caption}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section>
        <h2>How it works</h2>
        <ol className={styles.steps}>
          {STEPS.map(({ name, text }) => (
            <li key={name} className={styles.card}>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2>Ground rules</h2>
        <ul className={styles.rules}>
          <li>Sponsored content is always labelled as a partnership.</li>
          <li>
            Monthly placements can be cancelled with {FIGURES.cancelNotice}{' '}
            notice.
          </li>
        </ul>
      </section>

      <section className={`${styles.card} ${styles.cta}`}>
        <h2>Become a founding sponsor</h2>
        <p>
          {FIGURES.foundingSpots.charAt(0).toUpperCase() +
            FIGURES.foundingSpots.slice(1)}{' '}
          founding spots available.
        </p>
        <div className={styles.buttons}>
          <a
            href={EMAIL_LINK}
            className={styles.button}
            onClick={trackContactClick}
          >
            Email us
          </a>
          <a href={MEDIA_KIT} className={styles.buttonSecondary}>
            Download the media kit
          </a>
        </div>
      </section>
    </div>
  )
}

// The shared layout, set here so the site-wide default tags in _app.js
// don't repeat this page's own title and social tags.
Advertise.getLayout = function (page) {
  return <Layout>{page}</Layout>
}

export default Advertise
