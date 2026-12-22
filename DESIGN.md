# Design: lucasreed.me 2.0

The look of the landing page and error pages, written down so `/tech` and
`/news` can share it. Colours, fonts and spacing live in `css/tokens.css`, type
sizes in `css/home.css`, dots and motion in `js/dots.js` and `js/home.js`. If
this file and the code disagree, the code wins and this file needs fixing.

## Idea

One ink on one paper, like a halftone print. Big plain type, plain words, and
pictures made of dots. One memorable thing per screen; the rest stays quiet.

## Colour

Light, then dark. Dark is a blue paper with pale ink, not grey and not inverted.

- Paper `--plaque-paper`: `#f4f5f7`, `#0f1a5e`
- Raised or hovered paper `--plaque-paper-2`: `#e6e8ed`, `#17236e`
- Text `--plaque-ink`: `#0b0d14`, `#f1f3fb`
- Running text `--plaque-ink-2`: `#2b2e38`, `#d5daf2`
- Quiet text `--plaque-ink-3`: `#555a68`, `#b0b9e6`
- Rules `--plaque-line`: `#b9bfd6`, `#5a69bd`
- The blue `--home-blue`: `#1f37b4`, `#c6d0ff`

The blue is for the wordmark, dots, link underlines, hover and focus. No second
accent, and no colour per project. The `--plaque-*` names stay because the
shared identity chip reads them.

## Type

- Roboto Flex, always wide (`font-stretch: 125%`): wordmark and titles.
  Wordmark weight 760, `opsz` 144, tracking -0.025em, line height 0.8 (0.86 on
  phones, where it takes two lines). Titles
  weight 680, tracking -0.025em, line height 1.15.
- Inter Tight for everything else: 400 for text, 500 for the lead and contact
  links, 600 for a name inside a sentence.
- Body 18px at 1.5, 17px on phones. Lead 22 to 36px at 1.28. Titles 21 to 34px;
  the first in a list 27 to 52px. Section heading 20px, weight 500, quiet text.
- Lines stay under about 75 characters. Sentence case. No all-caps labels, no
  mono for small print.

## Space and layout

- Steps: 8, 12, 16, 24, 32, 48, 64px. Page gutter `clamp(20px, 2.8vw, 48px)`,
  column gap `clamp(32px, 4vw, 72px)`, page at most 1600px.
- Left aligned, two columns at 60/40 above 860px. Below that the list takes the
  full width, and under 600px everything is one column.
- Group with space. No cards, shadows, pills, rounded boxes or hairline grids.

## Links and controls

- A link is text with a blue underline, 1px (2px on titles). Hover turns the
  text blue. In the top bar the underline appears on hover.
- Focus is a 2px blue outline, 4px off. Controls and links that stand alone
  are 44px high to tap; project titles and links inside text are not padded.
- Theme is `data-theme` on `<html>`, set before the CSS applies. It
  follows the device until someone picks; the pick is stored under `theme`.

## Dots

- Pictures are one-ink halftones on a triangular grid: rows 0.866 of the pitch
  apart, odd rows shifted half a dot. Dot area follows the ink; solid areas use
  a radius of 0.59 of the pitch so the gaps close.
- On light paper the shadows print; on dark paper the lights do. A round thing
  is relit, never inverted.
- Drawings are plain silhouettes with one or two tones, readable at 84px.
- Dots are decoration: `aria-hidden`, and the page is whole without them.

## Motion

- Motion answers the reader or shows what changed. Nothing fades up on scroll.
- One entrance: the wordmark's letters settle once, 700ms each and 45ms apart.
- The wordmark leans away from the pointer: letters near it go thin (weight 760
  to 130) and spring back.
- A picture tells a small story in a 3.2s loop that starts and ends on the still,
  so it never goes blank or jumps. Only its dots change size, 24 times a second.
- One picture moves at a time. Pointing at a project or tabbing to it plays three
  loops; leaving lets the loop finish, at 5x if another starts. Escape stops it.
- Without a mouse, the picture nearest the middle plays one loop when scrolling
  stops.
- Colours change in 150ms, ease-out. The theme spreads from its button, 450ms.
- Wait 90ms before answering a hover, and do nothing while the page scrolls.
- Reduced motion keeps every picture still and drops the rest. Nothing draws while
  nothing changes.

## Words

First person, plain and specific. Say what a thing does before what it is
called. Every fact must already be public on the site.
