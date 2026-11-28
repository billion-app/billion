# Expo App Styling

All styling in the Expo app is consolidated into a single location: `apps/expo/src/styles.ts` (although more work is on the way to further consolidate it into the ui package?)

**Import everything from `~/styles`** — no need to import from `@acme/ui/theme-tokens` directly. Do **not** add a parallel palette file or `~/theme` package; Digest surfaces (`DigestPalette`, `DigestRadii`, `digest`, etc.) are exported from `styles.ts`. The phone's colour, hairline, radius and content-type values live in [apple-tokens](../apps/expo/src/design/apple-tokens.ts). Spacing and category colours are still shared with the web reader through [`@acme/ui/digest-tokens`](../packages/ui/src/digest-tokens.ts). Import from `~/styles` in the app either way.

For content-detail screens, follow the mandatory [content-detail design language and workflow](content-detail-design.md). Shared typography, cards, and source disclosure support content-specific structures and interactions; a new type needs more than a restyled bill screen.

## Look and type

The phone app uses true black, iOS system grays and San Francisco. Colour,
hairline and radius values live in
[apple-tokens](../apps/expo/src/design/apple-tokens.ts) and are re-exported by
`~/styles`; they override the shared Digest tokens for Expo only, so the web
reader keeps its own palette.

- Spread a weight into text styles: `{ ...sf.heavy, fontSize: 34 }`. The system
  face carries weight separately from family.
- Content sits directly on black, separated by space, large headings and
  hairlines. Do not wrap sections in filled grey cards.
- Readers lead with something to look at and large type: a record's own picture,
  or a drawing from [marks](../apps/expo/src/components/ui/marks.tsx). Long
  passages fold behind an explicit control.
- A court case is pictured by its own image or by its two parties
  ([CaseFaceOff](../apps/expo/src/components/viz/CaseFaceOff.tsx)). Do not give
  different cases the same stock picture.
- Every tab opens with the same masthead: a name, a second line in the same
  heavy size and quieter ink, and controls on the right
  ([Masthead](../apps/expo/src/components/ui/Masthead.tsx); Home's greeting bar
  settles into the same
  [measurements](../apps/expo/src/components/ui/masthead-metrics.ts)).
- Screens keep a 20-point side margin. Home opens sparsely: the name, one
  question and four rings. Its first screen shows the whole lead story above the
  tab bar.
- A ring is labelled with the bill's everyday subject
  ([topicName](../apps/expo/src/utils/topic-name.ts)), not its number. Tapping it
  opens [RingExplorer](../apps/expo/src/components/viz/RingExplorer.tsx), which
  answers how many steps are left. Each band can be tapped or pulled outward to
  name its step; the grip dots show that it moves, and screen readers get one
  button per band. Drag rules are tested in
  [ring-geometry](../apps/expo/src/utils/ring-geometry.ts).
- Icons are Apple's SF Symbols on iOS
  ([Icon](../apps/expo/src/components/ui/Icon.tsx), mapped in
  [icon-symbols](../apps/expo/src/components/ui/icon-symbols.ts)). `IconBadge`
  sets a white symbol on a coloured disc for rows that name a destination; the
  colour groups by function. The drawings in
  [icon-glyphs](../apps/expo/src/components/ui/icon-glyphs.ts) are the fallback
  elsewhere. Pair an unfamiliar symbol with a visible word.
- Story controls float over the picture, with a short scrim behind the status bar.
- The bill reader draws the path to law as a journey
  ([LawJourney](../apps/expo/src/components/viz/LawJourney.tsx)). What it may
  show comes from [law-journey](../apps/expo/src/utils/law-journey.ts), which
  has the tests: gold stops at the last step the status establishes, and a
  vetoed, failed or withdrawn bill offers no next step. The cleared steps and
  their count are drawn from the first moment, so the page can never be read as
  zero; only the bill moves.
- Say a thing once. Who a bill could affect is grouped by effect
  ([AffectedGroups](../apps/expo/src/components/ui/AffectedGroups.tsx)): the
  effect is named in a heading and its groups hang from one line, dashed when the
  effect is not known yet. Do not draw a picture per item.
- Write plain, short English. Prefer "Could lose out" to "Potential drawbacks".
- Motion is the exception. Animate only where it explains something, and let it
  come to rest: [useScene](../apps/expo/src/hooks/useScene.ts) waits until a
  drawing is on screen, plays it a few times and respects Reduce Motion. Voting
  pictures and court cases stay still.
- Do not reach for cartoon people by default. Let the drawing and the words
  belong to each other, as in
  [CaseFrame](../apps/expo/src/components/viz/CaseFrame.tsx): a question sits in
  a speech bubble, a ruling hangs from the line a gavel strikes, an effect's line
  is solid when ordered and dashed when only possible, and an open matter has a
  frame that does not close.
- Page backgrounds stay black. Do not set photographs behind Home's masthead,
  rings or chart.
- [Glass](../apps/expo/src/components/ui/Glass.tsx) is for floating controls and
  for words set over a record's own picture (Liquid Glass, with a system blur
  fallback). Never fade a parent of a glass view.
- The tab bar floats over content. Tab screens pad their scroll content by
  `TAB_BAR_CLEARANCE` plus the bottom safe area.
- The tab bar shrinks to the current tab as the page scrolls down and returns on
  scrolling up, at the top, on changing tabs or when touched, following Apple's
  [minimize on scroll down](https://developer.apple.com/documentation/swiftui/tabbarminimizebehavior).
  It never hides, and stays whole while a screen reader is on. A new tab screen
  passes [useTabBarScroll](../apps/expo/src/hooks/useTabBarMinimize.ts) to its
  scroll view; the rules are tested in
  [tab-bar-minimize](../apps/expo/src/utils/tab-bar-minimize.ts). Expo's native
  tabs offer this too, but not for a `FlatList` on SDK 57.
- The theme colour (gold unless changed) means action, progress or selection.
  Red marks only a path that was
  stopped by a veto. Neither stands for a party or a side of a debate.
- Progress rings, routes, segment bars and the stage chart draw only what a
  bill's status establishes; they are records, not forecasts.
- Drawn objects live in `apps/expo/assets/redesign/`: flat shapes, one light
  direction, no gradients or glows.

### Themes

Readers pick the one accent colour under Settings → Colour. Six are offered in
[accent.ts](../apps/expo/src/design/accent.ts); its test holds each to strong
contrast on black, black words on the colour, and no blue.

- Never write a gold hex value in app code. Use `P.spark` for the colour, or
  `accent` and `accentAlpha` for the other tones a drawing needs. Elsewhere in
  this guide, “gold” means the theme colour.
- Styles take colours as their modules load, so
  [load-accent](../apps/expo/src/design/load-accent.ts) is the first import in
  [index.ts](../apps/expo/index.ts), and a new choice restarts the app
  ([choose-accent](../apps/expo/src/utils/choose-accent.ts)).
- Worklets cannot call `accentAlpha`; build tinted values outside them.
- The election reader is a web view and is handed the colour as a prop.
- The colour screen shows one 3D object at a time, of the thing the name says: a
  coin struck with the Billion mark, a carved ivory chess queen, a tangerine, a
  rose, ginkgo leaves and a cut lime
  ([theme-models](../apps/expo/src/utils/theme-models.ts)). It is drawn with
  WebGL in an Expo DOM component
  ([ThemeStage](../apps/expo/src/components/theme-stage/ThemeStage.tsx)), turns
  by itself, follows a finger and turns only when touched under Reduce Motion.
  Looking at a colour changes nothing until the button is pressed.
- The objects replaced flat drawings, which were rejected as childish, and
  letter art, rejected as unclear. Keep them crisp and lit on pure black.
- Swipe-back is off on that screen so a sideways drag can turn the object.
- Stopped paths stay red, subject and badge colours keep their meanings, and the
  app icon, flags, photographs and picture files keep their own colours.

### No blue

The phone app uses no blue: no accents, no bluish greys, no blue art, and a
black icon with a gold mark. [apple-tokens](../apps/expo/src/design/apple-tokens.ts)
holds the palette and [styles](../apps/expo/src/styles.ts) replaces every blue in
the shared tokens, which the web reader keeps. Record illustrations from the
server and photographs are not recoloured, and system alerts keep the iOS tint.

### Places and flags

The place picker shows each place's own flag
([PlaceFlag](../apps/expo/src/components/viz/PlaceFlag.tsx)). The files are
public-domain Commons drawings with blue changed to charcoal; sources are in
[the credits](../apps/expo/assets/flags/CREDITS.md). A place without a file shows
its two-letter code.

### Scrolling

- Home ends. After the first batch it says the reader is caught up
  ([CaughtUp](../apps/expo/src/components/viz/CaughtUp.tsx)) and older stories
  load only when asked, rather than scrolling forever.
- Rows that move sideways leave part of the next item in sight. Show the next
  card's picture, not half its words.
- Do not disable the page's scrolling while a sideways row is touched. A swipe
  down that began on such a row left the page stuck half-pulled.
- Story cards zoom open and preview on press and hold
  ([StoryLink](../apps/expo/src/components/ui/StoryLink.tsx); Expo's zoom
  transition is an alpha API). Size and placement go on its `frame`, outside the
  native wrappers. A preview does not mark a story read. A zoomed story also
  closes when pulled down from the top.
- Home and Browse refresh when pulled, and tapping the current tab returns to
  the top.
- A reading page stretches its picture when pulled and shows a progress line on
  long pages ([ReadingScroll](../apps/expo/src/components/ui/ReadingScroll.tsx)).
- Do not take over the scroll or move text with it.

### Lists and hand-drawn marks

A story row, on Browse ([ContentCard](../apps/expo/src/components/ui/ContentCard.tsx),
also used by saved articles and sponsor profiles) and under Home's “Also today”,
has a picture, one plain line and where the bill stands, in the same places every
time. It names the place only when it differs from the one the screen or section
is about, and does not repeat the record type that a filter already names. The
Browse result count appears only while searching. Both screens draw the picture
and the road with [RowParts](../apps/expo/src/components/viz/RowParts.tsx).

- [Ink](../apps/expo/src/components/viz/Ink.tsx) draws the road to law and the
  rule between rows. Under the featured cards,
  [InkMarks](../apps/expo/src/components/viz/InkMarks.tsx) circles the current
  dot in pen; the loop unwinds into a wave during a swipe and curls round the
  next one ([pen-mark](../apps/expo/src/utils/pen-mark.ts)). It moves only with
  the finger.
- [ink.ts](../apps/expo/src/utils/ink.ts) makes the unevenness. Seed it with the
  record's id so a line is the same on every render.
- A filled dot is a step done, a bright ring is the next one, and a cross is
  where a bill stopped. Keep the words beside the road; the drawing is hidden
  from screen readers.
- A row's picture sits in a slightly tilted paper edge. Text stays level.

The featured cards keep a cut-off neighbour because page dots alone are an easy
cue to miss
([NN/g on mobile carousels](https://www.nngroup.com/articles/mobile-carousels/)),
and rows keep fixed positions because that is easier to scan than cards of
varying shapes
([NN/g on cards](https://www.nngroup.com/articles/cards-component/)).

### Reading aids

- A long explanation of one affected group is shown one idea at a time
  ([AffectedDetail](../apps/expo/src/components/ui/AffectedDetail.tsx)). The
  words are unchanged; [effect-points](../apps/expo/src/utils/effect-points.ts)
  only breaks them and finds a percentage or sum to draw beside its sentence.
- Pickable controls take their accessibility props from
  [choiceA11y](../apps/expo/src/utils/choice-a11y.ts): on iOS, controls with a
  checkbox or radio role did not appear in the simulator's accessibility tree.

### Why the screens are this sparse

Readers may know nothing about government, and some read with difficulty. The
choices above follow published guidance: keep one idea per block and avoid dense
paragraphs and moving decoration
([ODPHP, Health Literacy Online](https://odphp.health.gov/healthliteracyonline/2016/what-we-know/full/)),
put the main point first
([NN/g on lower-literacy readers](https://www.nngroup.com/articles/writing-for-lower-literacy-users/)),
show a few choices and reveal the rest on request
([NN/g on progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/)),
and label icons
([NN/g on icon usability](https://www.nngroup.com/articles/icon-usability/)).
This is guidance, not a test of this app: it has not been tried with readers.

## What's Available

```tsx
import type {
  Theme, // Type for theme object
} from "~/styles";
import {
  actions, // container, button, icon, text (for like/comment/share)
  badges, // base, text
  buttons, // tab, tabText, floating, floatingLarge
  cards, // base, bordered, elevated, content
  // Re-exported from theme-tokens
  colors, // Color palette (colors.cyan[600], colors.purple[500], etc.)
  createHeaderStyles, // createHeaderStyles(theme, insetTop) → header styles
  createSearchStyles, // createSearchStyles(theme) → search input styles
  createTabContainerStyles, // createTabContainerStyles(theme) → tab bar styles
  darkTheme, // Dark mode semantic colors
  digest, // Digest accents (spark, quiet, badges)
  DigestPalette, // Digest night/paper/spark roles (aliases of planes + digest)
  fontSize, // Font sizes (fontSize.base, fontSize.xl, etc.)
  fontWeight, // Font weights (fontWeight.bold, fontWeight.medium, etc.)
  // Helper functions
  getMarkdownStyles, // getMarkdownStyles(theme) → Markdown component styles
  getShadow, // getShadow("md", isDark) → shadow style object
  getTypeBadgeColor, // getTypeBadgeColor("bill") → purple color
  // Pre-built StyleSheet objects
  layout, // container, fullCenter, row, center, etc.
  lightTheme, // Light mode semantic colors
  planes, // navy / slate / surface / paper planes
  radius, // Border radius scale in rem
  rd, // rd("lg") → radius.lg * 16 → 12px
  settings, // section, sectionTitle, item, itemTitle, etc.
  shadows, // Shadow presets for light/dark modes
  // Pixel conversion helpers
  sp, // sp[5] → spacing[5] * 16 → 20px
  spacing, // Spacing scale in rem
  typography, // h1, h2, h3, h4, body, bodySmall, caption, bold, etc.
  // Theme hook
  useTheme, // Returns { theme, colorScheme, isDark }
} from "~/styles";
```

## Usage Example

```tsx
import { Text, View } from "~/components/Themed";
import { cards, layout, sp, typography, useTheme } from "~/styles";

export default function MyScreen() {
  const { theme } = useTheme();

  return (
    <View style={[layout.container, { backgroundColor: theme.background }]}>
      <Text style={[typography.h1, { color: theme.foreground }]}>
        Hello World
      </Text>
      <View
        style={[
          cards.bordered,
          { marginTop: sp[4], backgroundColor: theme.card },
        ]}
      >
        <Text style={[typography.body, { color: theme.textSecondary }]}>
          Card content
        </Text>
      </View>
    </View>
  );
}
```

## The `sp()` and `rd()` Functions

The spacing and radius tokens in `theme-tokens.ts` are defined in rem units (for web compatibility). The `sp()` and `rd()` helpers convert them to pixels for React Native:

```tsx
// spacing tokens are rem values
spacing[5] = 1.25  // 1.25rem

// sp() multiplies by 16 to get pixels
sp[5] = 1.25 * 16 = 20  // 20px

// Same for radius
radius.lg = 0.75  // 0.75rem
rd("lg") = 0.75 * 16 = 12  // 12px
```
