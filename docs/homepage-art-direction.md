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

## Words and pictures

- The official wording is section 2 of [H.R. 6213 as reported by committee](https://www.govinfo.gov/content/pkg/BILLS-119hr6213rh/html/BILLS-119hr6213rh.htm), unchanged from the introduced bill, checked November 28, 2026. Only the quote marks are restyled. The plain sentence is Billion's explanation: keep it labelled, keep "Proposed, not law" while that is true, and keep the link to the source.
- `public/home/theme-*.webp` are real captures of the home screen in each theme colour, taken the same day on the same simulator. [accents.ts](../apps/nextjs/src/app/_components/home/accents.ts) mirrors the app's colour list (`apps/expo/src/design/accent.ts`; pending pull request 612 as of November 28, 2026); change the app first, then retake them.
- `public/home/app-*.webp` are real captures of the development app, taken on iPhone 17 Pro in iOS Simulator on November 28, 2026 at the default text size. Replace them when those screens change. The Elections capture shows the November 3, 2026 election; retake it before the next one.
- The [law-step drawings](../apps/nextjs/src/app/_components/home/law-art.tsx) are the app's onboarding scenes (`apps/expo/src/components/onboarding/art/LawScene.tsx`; pending pull request 612 as of November 28, 2026) redrawn as web SVG. `capitol.svg` is copied from the app's drawn objects.
