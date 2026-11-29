# Homepage art direction

The homepage borrows the scale of [cash.app](https://cash.app/) (large flat colour, very large words, one phone held in the middle) and wears the phone app's own look: true black, gold, San Francisco type and drawn objects. It uses no blue, gradients or glows. Each screen carries one idea.

## Scenes, in order

[page.tsx](../apps/nextjs/src/app/page.tsx) builds the App Store QR code on the server and mounts [HomePage](../apps/nextjs/src/app/_components/home/home-page.tsx); [home.css](../apps/nextjs/src/app/_components/home/home.css) owns layout and colour.

1. [Opening](../apps/nextjs/src/app/_components/home/opening.tsx): the headline fills the screen and scrolling lifts the phone over it.
2. [Translation](../apps/nextjs/src/app/_components/home/translation.tsx): official bill wording is highlighted, leaves, and a plain sentence takes its place.
3. [Chapters](../apps/nextjs/src/app/_components/home/chapters.tsx): three chapters around a phone that stays put, after cash.app's transitions. Each new screen wipes in through a rounded window as its chapter arrives. One gold field rises from the black as a card, fills the window, then draws in behind the phone and is gone before the next chapter settles on ivory. Leave no coloured frame around the phone; one was tried and rejected as a distracting border. [stage-geometry.ts](../apps/nextjs/src/app/_components/home/stage-geometry.ts) holds those shapes and has the tests. Below 900 points wide, below 560 tall or with reduced motion, each chapter is a card with its own phone; keep the stylesheet's query in step with `STACKED_QUERY`.
4. [Law road](../apps/nextjs/src/app/_components/home/law-road.tsx): scrolling down travels sideways through five large drawings, painting the road behind.
5. [Alerts](../apps/nextjs/src/app/_components/home/alerts.tsx): a drawn lock screen fills with alerts as the reader scrolls, then goes quiet for the night. The switches work. Show only what the app sends (followed bills, new executive orders, new bills in Congress, and quiet hours, on by default from 10 PM to 7 AM), keep the "Example alerts" label, and keep [alert-steps.ts](../apps/nextjs/src/app/_components/home/alert-steps.ts) in step with the [delivery code](../packages/api/src/lib/notifications/deliver.ts). The lock-screen date is the visitor's own. The followed-bill example uses H.R. 6213 in the alert's own sentence form. **Pending (November 28, 2026):** the app does not yet send "Passed committee"; that wording depends on a committee-status fix that is not on `main`.
6. [Themes](../apps/nextjs/src/app/_components/home/themes.tsx): a rounded card opens to full width; tapping a swatch spreads that colour from the button and shows the app as it looks in it. The choice colours this block, the closing and the top bar over them. Earlier blocks stay gold because their captures are gold.
7. [Closing](../apps/nextjs/src/app/_components/home/closing.tsx): the name very large, the store button, signup and the rising Capitol, on the chosen colour.
8. [Team](../apps/nextjs/src/app/_components/home/team.tsx): "Meet the team." in the page's large type, with a portrait or gold initials for each person, on black. The footer links to it.

Motion follows the reader's scroll and stops when they stop. Reduced motion lays every scene out finished and still; keep that block in the stylesheet in step with any new scene. Drive scroll-linked values through `useSceneProgress` in [parts.tsx](../apps/nextjs/src/app/_components/home/parts.tsx), which avoids a native-timeline mismatch that left faded words visible.

Write for a reader with no political knowledge, say each thing once, and do not claim a feature the app does not offer.

## Pricing page

The home page's top bar and footer link to `/pricing`. [pricing-page.tsx](../apps/nextjs/src/app/_components/home/pricing-page.tsx) assembles it, and [pricing.css](../apps/nextjs/src/app/_components/home/pricing.css) adds to `home.css`. It should feel cinematic and still answer one question: what does a business get for the monthly price? Two earlier versions were rejected, a film that only shrank the price and a plain two-column page.

1. [Street](../apps/nextjs/src/app/_components/home/pricing/street.tsx): a drawn evening street. Scrolling walks toward the shop while windows light up, then promises what $79 gets you.
2. [Sources](../apps/nextjs/src/app/_components/home/pricing/sources.tsx): a deck of four places (city, county, state, nation).
3. [Journey](../apps/nextjs/src/app/_components/home/pricing/journey.tsx): a pile of changes falls away from the one that matters, a stamp marks the person's check, and the sheet fills in as a readable sample alert.
4. [Extras](../apps/nextjs/src/app/_components/home/pricing/extras.tsx): the regular summary and corrections.
5. [Why not just search?](../apps/nextjs/src/app/_components/home/pricing/why-not-search.tsx): the buyer's main doubt. A search box finds the topic typed into it; then the box leaves, the searched topics fade back and the ones nobody asked about burst out as coloured stickers. The topics are examples and are labelled so.
6. [Compare](../apps/nextjs/src/app/_components/home/pricing/compare.tsx): free app and paid alerts answer the same four questions, then say who should keep the free app.
7. [Receipt](../apps/nextjs/src/app/_components/home/pricing/receipt.tsx): every item marked included, then $79, about $2.60 a day beside a drawn coffee, the button, the trial price and the limits.
8. The free app, then the rules money has to follow over the rising Capitol.

[motion.ts](../apps/nextjs/src/app/_components/home/pricing/motion.ts) holds the scroll arithmetic and has the tests. Reduced motion lays the scenes out finished; keep that block in the stylesheet in step with new scenes. Cards use `data-tone`, because the top bar takes its colour from any `data-ground` that passes under it.

- What the price includes comes from the November 2026 strategy, and the service is prepared by hand. Do not add a frequency, source list or coverage promise until a pilot agreement defines one.
- The sample alert is written from the [Governor of California's October 9, 2025 announcement](https://www.gov.ca.gov/2025/10/09/governor-newsom-signs-new-laws-to-help-restaurant-owners-keep-california-cooking/) about AB 671, read November 28, 2026. The announcement gives no start date, and the sample says so. Keep it labelled as a sample.
- "About $2.60 a day" is twelve payments of $79 spread over 365 days. Keep "billed monthly" beside it.
- The free column in the comparison was checked on November 29, 2026 against the [scraper registry](../apps/scraper/src/scrapers.ts) and [alert delivery](../packages/api/src/lib/notifications/deliver.ts): the app collects presidential documents from the Federal Register, not agency rules, and city decisions for San José and Santa Clara, not county government. Recheck it when sources or alerts change.
- There is no checkout. The buttons write an email to the support address.

## Words and pictures

- The official wording is section 2 of [H.R. 6213 as reported by committee](https://www.govinfo.gov/content/pkg/BILLS-119hr6213rh/html/BILLS-119hr6213rh.htm), unchanged from the introduced bill, checked November 28, 2026. Only the quote marks are restyled. The plain sentence is Billion's explanation: keep it labelled, keep "Proposed, not law" while that is true, and keep the link to the source.
- `public/home/theme-*.webp` are real captures of the home screen in each theme colour, taken the same day on the same simulator. [accents.ts](../apps/nextjs/src/app/_components/home/accents.ts) mirrors the app's colour list (`apps/expo/src/design/accent.ts`; pending pull request 612 as of November 28, 2026); change the app first, then retake them.
- `public/home/app-*.webp` are real captures of the development app, taken on iPhone 17 Pro in iOS Simulator on November 28, 2026 at the default text size. Replace them when those screens change. The Elections capture shows the November 3, 2026 election; retake it before the next one.
- The [law-step drawings](../apps/nextjs/src/app/_components/home/law-art.tsx) are the app's onboarding scenes (`apps/expo/src/components/onboarding/art/LawScene.tsx`; pending pull request 612 as of November 28, 2026) redrawn as web SVG. `capitol.svg` is copied from the app's drawn objects.
