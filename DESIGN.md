---
name: "منشور اندیشه توسعه ایرانی"
description: "A quiet black and white system, in Persian, English and Dutch, for a public front page and a private book dashboard."
colors:
  signal: "#5965f2"
  front-dark-ground: "#000000"
  front-dark-card: "#09090b"
  front-dark-hairline: "#27272a"
  front-dark-ink: "#fafafa"
  front-dark-muted-ink: "#a1a1aa"
  front-dark-faint: "#64646e"
  front-dark-strike: "#7c86ff"
  front-dark-success: "#4ade80"
  front-dark-warning: "#facc15"
  front-dark-destructive: "#f87171"
  front-light-ground: "#ffffff"
  front-light-card: "#fafafa"
  front-light-hairline: "#e4e4e7"
  front-light-ink: "#09090b"
  front-light-primary: "#18181b"
  front-light-muted-ink: "#63636c"
  front-light-faint: "#8c8c96"
  front-light-success: "#15803d"
  front-light-warning: "#a16207"
  front-light-destructive: "#b91c1c"
  dashboard-light-ground: "#ffffff"
  dashboard-light-ink: "#09090b"
  dashboard-light-primary: "#18181b"
  dashboard-light-muted: "#f4f4f5"
  dashboard-light-muted-ink: "#63636c"
  dashboard-light-hairline: "#e4e4e7"
  dashboard-light-highlight: "oklch(0.905 0.182 98.111)"
  dashboard-dark-ground: "#000000"
  dashboard-dark-card: "#09090b"
  dashboard-dark-ink: "#fafafa"
  dashboard-dark-primary: "#fafafa"
  dashboard-dark-muted: "#18181b"
  dashboard-dark-muted-ink: "#a1a1aa"
  dashboard-dark-hairline: "#27272a"
  dashboard-dark-highlight: "oklch(0.795 0.162 86.047 / 45%)"
typography:
  display:
    fontFamily: "Vazirmatn, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.3rem, 6vw, 5.5rem)"
    fontWeight: 500
    lineHeight: 1.32
  statement:
    fontFamily: "Vazirmatn, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 3.4vw, 3.25rem)"
    fontWeight: 500
    lineHeight: 1.75
  headline:
    fontFamily: "Vazirmatn, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 500
    lineHeight: 1.375
  title:
    fontFamily: "Vazirmatn, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.625
  body-lead:
    fontFamily: "Vazirmatn, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 2
  label:
    fontFamily: "Vazirmatn, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  2xl: "16px"
  3xl: "24px"
  full: "9999px"
spacing:
  control-gap: "8px"
  action-gap: "12px"
  card-gap: "14px"
  card-inset: "26px"
  front-gutter: "clamp(1rem, 5.5vw, 5rem)"
components:
  button-primary-dark:
    backgroundColor: "{colors.front-dark-ink}"
    textColor: "{colors.front-dark-card}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 28px"
    height: "44px"
  button-primary-light:
    backgroundColor: "{colors.front-light-primary}"
    textColor: "{colors.front-light-card}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 28px"
    height: "44px"
  button-signal:
    backgroundColor: "{colors.signal}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 28px"
    height: "44px"
  button-dashboard:
    backgroundColor: "{colors.dashboard-light-primary}"
    textColor: "{colors.dashboard-dark-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  input-login:
    textColor: "{colors.front-dark-ink}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "44px"
  card-number:
    backgroundColor: "{colors.front-dark-card}"
    textColor: "{colors.front-dark-muted-ink}"
    rounded: "{rounded.2xl}"
    padding: "24px 26px"
  tab-pill-active:
    textColor: "{colors.front-dark-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 16px"
    height: "36px"
---

# Design System: منشور اندیشه توسعه ایرانی

## Overview

**Creative North Star: "The Connected Field"**

Scattered points become one network. That idea carries the front page: a single field of points sits behind black and white type and joins up as the reader scrolls. Everything around it stays quiet, exact and adult.

Two surfaces share one system. The front page and login pin Dokploy's design language: pure black or white ground, zinc hairlines, muted headings with one full-strength phrase, and pill actions. The dashboard is a dense working tool in the same colours. Both use the same components, tokens, base radius, signal blue and fonts.

All colours live in `src/styles/globals.css`. In dark mode there is one surface shade, `#09090b`, for the sidebar, cards, menus and fields on a black ground; hairlines separate them, not lighter greys.

**Key Characteristics:**

- Neutral ground, hairline structure, one blue.
- Persian first and right to left, English and Dutch equal.
- Light and dark designed as equals.
- One continuous point field in place of illustrations.
- Serious in tone, never playful or childish.

## Colors

Black, white and zinc carry everything; blue marks one thing at a time.

### Primary

- **Signal Blue** (`signal`): the second hero action, the active step, the active verb's line and the accent points. The value is shared by both surfaces and both themes.
- **Primary fill:** near-white on black in dark, near-black on white in light. It flips with the theme; the "white button" exists only in dark.

### Neutral

- **Ground, card and hairline:** pure black or white, one step for cards, one for every border.
- **Ink and muted ink:** full strength for the emphasised phrase, item titles and values; muted for the rest of a heading, leads and support text.
- **Faint** (front only): unlit words and verbs in large scroll-lit type, and input borders. It measures 3.6:1 on black and 3.3:1 on white.
- **Surface:** one shade for the sidebar, cards, menus and fields, separated from the ground by hairlines.

### Status

- **Success and warning:** a small dot beside a written label, such as gain and risk or a written chapter.
- **Destructive:** form errors and invalid fields.
- **Highlight** (dashboard only): search matches and cited passages.
- **Strike** (front only): the line through a rejected claim. Light uses Signal Blue; dark uses a lighter blue.

### Named Rules

**The One Phrase Rule.** A front section heading is muted, with exactly one phrase in full ink. The phrase comes from the `<mark>` tag in the translation, so each language chooses its own.

**The One Palette Rule.** The front page and the dashboard share one set of colours, defined once in `src/styles/globals.css`. Components use token names, never hex values, and no surface overrides them.

**The Equal Themes Rule.** Every token has a light and a dark value, and a screen is finished only when both have been checked.

## Typography

**Display Font:** Vazirmatn in Persian; Geist, then Vazirmatn, in English and Dutch
**Body Font:** the same pair

`:lang(fa)` points the sans stack at Vazirmatn. One family per language carries every role, with weights 400, 500, 600 and 700. Hierarchy comes from size and ink strength, not from heavy weights.

### Hierarchy

- **Display** (500, fluid, 1.32): the hero headline. English and Dutch start at 1.8rem because their words run longer.
- **Statement** (500, fluid, 1.75): one long claim, centred, at most 21em wide.
- **Headline** (500, 1.875rem rising to 3rem at 1024px, 1.375): section headings, balanced.
- **Title** (600, 1.125rem, 1.625): list and step titles.
- **Lead** (400, 1.125rem, 2): support text under a heading, at most 35rem wide.
- **Label** (500, 0.875rem): buttons, tabs and field labels.

### Named Rules

**The Every Language Rule.** Every text exists in the Persian, English and Dutch message files. Persian is the default; no visible string is written in a component.

**The Local Digits Rule.** Numbers pass through the locale formatter: Persian digits in Persian, Latin digits in English and Dutch. Front page type sets no letter spacing, so Persian letters stay joined.

## Layout

The front page uses full-width sections with one fluid gutter and a fixed 64px header. Content is centred or split into two columns from 1024px; below that it becomes one column. Number cards and lesson cells go from two columns to four. Long ideas use a sticky full-height stage and advance with the scroll. The login splits into a form and a quote from 1024px, and shows only the form below it.

The dashboard uses an inset, resizable sidebar, a 48px sticky header and dense 32px to 36px controls. Its header padding is 16px, then 24px from 1024px.

Direction comes from the locale on `<html>`. Layout uses logical classes (`ms`, `pe`, `start`, `border-s`, `inset-s`), and directional icons and transform origins flip with it. Maps, the PDF, code, paths, year wheels and login field values keep their own direction.

## Elevation & Depth

Depth comes from hairlines, tonal steps and the point field behind the page. Front cards have no shadow. Text over the field gets a translucent ground or a soft radial fade so it stays readable. The fixed header uses a 70% ground with a 12px blur.

### Shadow Vocabulary

- **Control** (`0 1px 2px 0 rgb(0 0 0 / 0.05)`): inputs and outline buttons.
- **Menu** (`0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`): dropdowns and popovers.
- **PDF page** (`0 1px 2px oklch(0 0 0 / 8%), 0 12px 32px -16px oklch(0 0 0 / 35%)`): the book page on its stage.

### Named Rules

**The Hairline First Rule.** Separate content with a 1px border or a tonal step. Shadows belong to controls, floating layers and the PDF page.

## Shapes

The base radius is 10px (`lg`). Controls and menus use 8px (`md`), grouped panels 14px (`xl`) and front number cards 16px (`2xl`). Front page actions, navigation items, tabs and badges are full pills. The login button and dashboard controls keep 8px.

Grids of equal items share borders like table cells. A 1px square grid with slowly lit cells is the only surface pattern, and it always fades out through a mask.

## Components

All controls come from `src/components/ui` (shadcn). Focus is a 3px ring at 50% of the ring token with a matching border. Disabled controls drop to 50% opacity.

### Buttons

- **Primary:** a full pill at 44px in the hero. Hover lowers the fill to 90%.
- **Signal:** a blue pill with white text, used once beside the primary in the hero. Hover darkens the fill by 15%.
- **Outline and ghost:** quiet controls; hover adds the accent tint.
- **Dashboard:** the same variants at 8px radius. Icon buttons carry a tooltip and an accessible name.

### Tabs and Badges

- **Pill tabs:** a bordered card-coloured track; the active tab gets the accent tint and full ink.
- **Step badges:** outlined and muted; the active step gets a blue border and a 20% blue fill.

### Cards

- **Number card:** a tonal gradient, a faded grid and one large tabular figure. It has a hairline in light and none in dark.
- **Lesson cells:** shared hairlines, a line icon and a start-edge bar that grows on hover.

### Inputs

- **Login field:** 44px high, 8px radius, label above, value left to right. Errors change the border and appear in one message below the button.

### Navigation

- **Front header:** a translucent bar with a 1px reading line, centred links, a contact icon, an account menu and a section menu below 1024px. Links and icons have no background; the current section shows in full ink. The reading line ends in a Signal head with a soft glow, and its tail grows with the scroll speed.
- **Dashboard header:** sidebar trigger, history, breadcrumbs, then actions.
- **Language and theme menus:** present on every surface.

### Accordion

- **Plan parts:** hairline rows with muted titles; the open row takes full ink. A filled green dot means written, an empty ring means planned, and both have a text label.

### Point Field

The signature component is one WebGL canvas fixed behind the page. The same points form the map, the network, the cycle, the globe, the layers and the closing scene, blending with scroll position. Points are near-white on black and near-black on white, with blue accents. Its clear colour is set in `PointField.ts` and must match the front ground. If WebGL fails, the canvas hides and the page still reads in full.

With reduced motion, time, pointer response, easing and automatic steps stop. The field holds still and changes shape only when the reader scrolls.

## Do's and Don'ts

### Do:

- **Do** write every text in Persian, English and Dutch, and check both directions.
- **Do** use logical classes everywhere except maps, the PDF, code and paths.
- **Do** design and check light and dark with equal care.
- **Do** keep the point field as one object that changes shape with the scroll.
- **Do** hold the field still under reduced motion and keep the same meaning readable.
- **Do** pair every status colour with a written label.

### Don't:

- **Don't** add anything playful or childish. Coloured 3D letters are the clearest example of what does not fit.
- **Don't** add a second accent colour or spread Signal Blue over large areas.
- **Don't** set body or small text in the faint token.
- **Don't** replace the point field with separate scenes or illustrations.
- **Don't** use long dashes in the text.
