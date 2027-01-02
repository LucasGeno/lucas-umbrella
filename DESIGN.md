# Design: lucasreed.me

The look of the landing page and error pages, written down so `/tech` and
`/news` can share it. Colours, fonts and spacing live in `css/tokens.css`; what
every page shares in `css/home.css`; the landing page in `css/landing.css`; dots
and motion in `js/`. If this file and the code disagree, the code wins and this
file needs fixing.

Rules marked **Landing only** are for `lucasreed.me/`. Everything else also
governs `/tech` and `/news`.

## Idea

A broadsheet in one ink: fields of paper and solid blue, big plain type, plain
words, and pictures made of dots. One memorable thing per screen; the rest stays
quiet.

## Colour

Light, then dark. Dark is a blue paper with pale ink, not grey and not inverted.

- Paper `--plaque-paper`: `#f4f5f7`, `#0f1a5e`
- Second paper `--plaque-paper-2`: `#e6e8ed`, `#17236e`, for hover and one quiet
  field (the writing on the landing page)
- Text `--plaque-ink`: `#0b0d14`, `#f1f3fb`
- Running text `--plaque-ink-2`: `#2b2e38`, `#d5daf2`
- Quiet text `--plaque-ink-3`: `#555a68`, `#b0b9e6`
- Rules `--plaque-line`: `#b9bfd6`, `#5a69bd`
- The blue `--home-blue`: `#1f37b4`, `#c6d0ff`, for dots, link underlines, hover
  and focus on paper
- The band `--home-band`: `#1f37b4`, `#4460e8`, for blue fields and the wordmark
- Ink on the band `--home-band-ink`: `#f4f5f7`, `#f1f3fb`, for text, links and dots

No second accent, and no colour per project. The dark band sits in a narrow
window: 3:1 or more on the paper, because the wordmark has its colour, and 4.5:1
or more under its text. `#4460e8` measures 3.07 and 4.64; `test_behaviour.mjs`
checks both. The `--plaque-*` names stay because the shared identity chip reads
them.

## Bands

- `.flip` turns a section into a blue band. It swaps `--field`, `--mark` and the
  `--text` colours, so everything inside follows.
- Bands run the full width. Blue and paper take turns; never put two blue bands together.
- A wordmark stands on the first band, in the band's colour, cut at the baseline.
  Error pages do the same with their number.
- **Landing only:** one band for each of the three main projects, with its picture
  cropped by the band's edges, and a last band as the back cover. On `/tech` and
  `/news` a band is for the top of a page or its end, not for every item in a list.

## Type

- Roboto Flex, always wide (`font-stretch: 125%`): wordmark and titles.
  Wordmark weight 760, `opsz` 144, tracking -0.025em. Titles weight 680, tracking
  -0.025em, line height 1.12.
- Inter Tight for everything else: 400 for text, 500 for the lead, contact links
  and section headings, 600 for a name inside a sentence.
- Body 18px at 1.5, 17px at 1.45 on phones. Lead 20 to 34px at 1.28, 17px on
  phones. Titles in a list 24 to 50px, from 22px on phones. Section heading 20 to
  26px, quiet text.
- Lines stay under about 75 characters. Sentence case. No all-caps labels, no
  mono for small print.
- **Landing only:** band titles, and the forest's, 34 to 100px at weight 700, tracking -0.03em, line
  height 1. The wordmark is 17.75% of the text width, or 34% on two lines on phones.

## Space and layout

- Steps: 8, 12, 16, 24, 32, 48, 64px. Page gutter `clamp(20px, 2.8vw, 48px)`.
- Left aligned. Group with space. No cards, shadows, pills, rounded boxes or
  hairline grids.
- **Landing only:** the forest is a paper field of about 70% of the window's height
  between the writing and the back cover. The words stand in its sky and no tree comes
  near them. On phones it lies below the words. The lynx sits whole on the forest floor,
  190 to 240px high, its eyes low among the trunks. So small, its face has dots enough only
  because its eyes are 7 dots apart (6 where the trees are low), both on one row of dots, and
  drawn larger than life with a dark rim one dot wide. Change its size only in whole dots.
- **Landing only:** sizes follow the width of the page (`cqi`). Text and picture
  sit side by side above 760px; below that the words come first and the picture is
  cropped by the bottom of its band.

## Links and controls

- A link is text with an underline in `--mark`, 1px (2px on titles). Hover turns
  the text to `--mark` and thickens the line. In the top bar and the footer the
  underline appears on hover.
- Focus is a 2px outline in `--mark`, 4px off. Controls and links that stand alone
  are at least 44px high to tap; links inside a sentence are not padded.
- Theme is `data-theme` on `<html>`, set before the CSS applies. It
  follows the device until someone picks; the pick is stored under `theme`.

## Dots

- Pictures are one-ink halftones on a triangular grid: rows 0.866 of the pitch
  apart, odd rows shifted half a dot. Dot area follows the ink; solid areas use
  a radius of 0.59 of the pitch so the gaps close.
- Blue ink on light paper prints the shadows. Pale ink on blue, which is every band
  and the whole dark theme, prints the lights. A round thing is relit, never inverted.
- Print a picture large: 84 dots across, with 3.9px or more between them. Below
  about 180px it turns muddy, so leave it out (the walking lynx gets away with it because it moves). An eye needs a few pale dots round its pupil.
- The portrait has 104 dots across, about as coarse as the project pictures, each
  sized by the photo. Nothing in it is drawn or corrected by hand.
- Dots are decoration: `aria-hidden`, and the page is whole without them.

## Motion

- Motion answers the reader or shows what changed. Nothing fades up on a timer.
- One entrance: the wordmark's letters settle once, 700ms each and 45ms apart, and a wheel
  drops into the basket below them.
- The wordmark leans away from the pointer: letters near it go thin (weight 760
  to 130) and spring back. Scrolling does not touch it; reweighting large letters
  on every frame is too slow.
- Following a link from the landing page into `/tech` raises a sheet of blue dots that
  closes and clears in 300ms (`css/crossing.css`). Nowhere else, not on the way back,
  and never with reduced motion.
- The bar leaves with the page and slides back, in 200ms, as soon as a reader scrolls up.
- Colours change in 150ms, ease-out. The theme spreads from its button, 450ms.
- Wait 90ms before answering a hover.
- Reduced motion keeps every picture still and finished, and swaps instead of
  moving. Nothing draws while nothing changes.
- **Landing only:** scrolling moves the pictures in the bands, both ways: the
  basket fills with parts, the grapes swing with its speed, the bicycle rolls. They print at most
  24 times a second, one band at a time. Below the window a picture waits finished.
- **Landing only:** a picture in a band can be played with, and answers the way the
  real thing would. Parts are taken out of the basket,
  thrown, and fall back in; a knock makes them jump. Grapes are pulled, thrown and pushed; each hangs on its own
  springs. A wheel spins and slows; a pushed bicycle rolls off one side and comes
  back from the other. Everything ends exactly where it started, and once at rest prints nothing.
- **Landing only:** play is never announced in words or icons. The cursor changes over
  the ink itself, and a picture stirs once when a mouse first comes near. Words lie on
  top of a passing picture, with an edge in the band's colour. Swipes up and down
  scroll the page. With reduced motion nothing in the bands moves.
- **Landing only:** whoever has played with all three pictures in the bands sees the lynx
  walk along the lower edge of the window, once in a visit to the page: in from the left, a stop to look at the
  reader, out to the right, in 6 to 8 seconds (9 across a very wide window). About 160px
  high, 137 on phones, dots 3px apart. It is cut from a piece of the page's paper, 5px
  larger than itself, so the same ink reads on paper, on a band and over words. Its paws do
  not slide. It waits for the hand to let go, stops nothing from being clicked, and never
  comes with reduced motion. It is a surprise: nothing on the page mentions it.
- **Landing only:** dots go small near a mouse and spring back, at the same 24 prints a second in the bands.
  There is no dent while a hand holds a picture, or while the bicycle is away from its place.
- **Landing only:** the sheet beside "More things I've built" rearranges its dots
  into the project being pointed at, tabbed to or read, in about a second. Scrolling
  chooses by what is read, not by what passes under a mouse lying still. A new
  choice changes the dots' course from where they are. That project's title takes
  the blue. On phones the sheet stays pinned at the top while its three projects
  pass, because three pictures at that size would be muddy or make the page long.
- **Landing only:** the forest stands in five depths: near spruces, the wood with the lynx,
  paler trees, two ridges. Scrolling slides them past each other, the ridges sinking behind
  the wood while the near spruces rise, and the mouse moves them a little sideways, the near
  ones most. The dots stay on their grid; the drawing moves beneath them.
- **Landing only:** in the forest two eyes follow the pointer and blink every few seconds,
  the one thing on the page that moves unasked, but for the lynx that walks by once, and only in view. The lynx shows itself in
  1.1s when the pointer comes near, on a tap, when its link has the focus, or without a
  mouse at the reading position, and melts back in 1.5s. Reduced motion shows it from
  the start.

## Words

First person, plain and specific, no em-dashes. Say what a thing does before what
it is called. Every fact must already be public on the site. No counts that go stale.
