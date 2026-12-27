---
name: 'منشور اندیشه توسعه ایرانی'
description: 'A quiet black and white system, in Persian, English and Dutch, for a public front page and a private book dashboard.'
colors:
    signal: '#5965f2'
    front-dark-ground: '#000000'
    front-dark-card: '#09090b'
    front-dark-hairline: '#27272a'
    front-dark-ink: '#fafafa'
    front-dark-muted-ink: '#a1a1aa'
    front-dark-faint: '#64646e'
    front-dark-strike: '#7c86ff'
    front-dark-success: '#4ade80'
    front-dark-warning: '#facc15'
    front-dark-destructive: '#f87171'
    focus-dark: '#7c86ffbf'
    focus-light: '#5965f2bf'
    front-light-ground: '#ffffff'
    front-light-card: '#fafafa'
    front-light-hairline: '#e4e4e7'
    front-light-ink: '#09090b'
    front-light-primary: '#18181b'
    front-light-muted-ink: '#63636c'
    front-light-faint: '#8c8c96'
    front-light-success: '#15803d'
    front-light-warning: '#a16207'
    front-light-destructive: '#b91c1c'
    dashboard-light-ground: '#ffffff'
    dashboard-light-ink: '#09090b'
    dashboard-light-primary: '#18181b'
    dashboard-light-muted: '#f4f4f5'
    dashboard-light-muted-ink: '#63636c'
    dashboard-light-hairline: '#e4e4e7'
    dashboard-light-highlight: 'oklch(0.905 0.182 98.111)'
    dashboard-dark-ground: '#000000'
    dashboard-dark-card: '#09090b'
    dashboard-dark-ink: '#fafafa'
    dashboard-dark-primary: '#fafafa'
    dashboard-dark-muted: '#ffffff17'
    dashboard-dark-muted-ink: '#a1a1aa'
    dashboard-dark-hairline: '#27272a'
    dashboard-dark-highlight: 'oklch(0.795 0.162 86.047 / 45%)'
typography:
    display:
        fontFamily: 'Vazirmatn, ui-sans-serif, system-ui, sans-serif'
        fontSize: 'clamp(2.2rem, min(6vw, 9svh), 5.5rem)'
        fontWeight: 500
        lineHeight: 1.32
    statement:
        fontFamily: 'Vazirmatn, ui-sans-serif, system-ui, sans-serif'
        fontSize: 'clamp(1.5rem, min(3.4vw, 6svh), 3.25rem)'
        fontWeight: 500
        lineHeight: 1.75
    headline:
        fontFamily: 'Vazirmatn, ui-sans-serif, system-ui, sans-serif'
        fontSize: '3rem'
        fontWeight: 500
        lineHeight: 1.375
    title:
        fontFamily: 'Vazirmatn, ui-sans-serif, system-ui, sans-serif'
        fontSize: '1.125rem'
        fontWeight: 600
        lineHeight: 1.625
    body-lead:
        fontFamily: 'Vazirmatn, ui-sans-serif, system-ui, sans-serif'
        fontSize: '1.125rem'
        fontWeight: 400
        lineHeight: 2
    label:
        fontFamily: 'Vazirmatn, ui-sans-serif, system-ui, sans-serif'
        fontSize: '0.875rem'
        fontWeight: 500
        lineHeight: 1.43
rounded:
    sm: '6px'
    md: '8px'
    lg: '10px'
    xl: '14px'
    2xl: '16px'
    3xl: '24px'
    full: '9999px'
spacing:
    control-gap: '8px'
    action-gap: '12px'
    card-gap: '14px'
    card-inset: '26px'
    front-gutter: 'clamp(1rem, 5.5vw, 5rem)'
components:
    button-primary-dark:
        backgroundColor: '{colors.front-dark-ink}'
        textColor: '{colors.front-light-primary}'
        typography: '{typography.label}'
        rounded: '{rounded.full}'
        padding: '0 28px'
        height: '44px'
    button-primary-light:
        backgroundColor: '{colors.front-light-primary}'
        textColor: '{colors.front-light-card}'
        typography: '{typography.label}'
        rounded: '{rounded.full}'
        padding: '0 28px'
        height: '44px'
    button-signal:
        backgroundColor: '{colors.signal}'
        textColor: '#ffffff'
        typography: '{typography.label}'
        rounded: '{rounded.full}'
        padding: '0 28px'
        height: '44px'
    button-dashboard:
        backgroundColor: '{colors.dashboard-light-primary}'
        textColor: '{colors.dashboard-dark-ink}'
        typography: '{typography.label}'
        rounded: '{rounded.lg}'
        padding: '0 12px'
        height: '32px'
    input-login:
        textColor: '{colors.front-dark-ink}'
        rounded: '{rounded.md}'
        padding: '4px 12px'
        height: '44px'
    card-number:
        backgroundColor: '{colors.front-dark-card}'
        textColor: '{colors.front-dark-muted-ink}'
        rounded: '{rounded.2xl}'
        padding: '24px 26px'
    tab-active:
        backgroundColor: '{colors.dashboard-dark-muted}'
        textColor: '{colors.dashboard-dark-ink}'
        typography: '{typography.label}'
        rounded: '{rounded.md}'
        padding: '2px 8px'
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
- **Faint:** unlit words and verbs in large scroll-lit type on the front page, only from 1024px wide and 704px high; smaller screens use the muted ink. Fields, outline buttons and toggles use the same value as their border (`--input`), so controls that stand together share one border colour. It measures 3.6:1 on black and 3.3:1 on white.
- **Surface:** one shade for the sidebar, cards, menus and fields, separated from the ground by hairlines. Number circles, filled badges and the active tab use the accent tint (`--accent`); tab tracks, avatars, icon squares and loading blocks use the card shade with a hairline; key hints have only the hairline. In dark `--muted` and `--secondary` are that same tint, never another grey.
- **Selection:** one blue tint (`--selection`) for selected text on the page, in fields and in the editor.

### Status

- **Success and warning:** a small dot beside a written label, such as gain and risk or a written chapter.
- **Destructive:** form errors and invalid fields.
- **Highlight** (dashboard only): search matches and cited passages.
- **Strike** (front only): the line through a rejected claim, which also dims. Light uses Signal Blue; dark uses a lighter blue.

### Named Rules

**The One Phrase Rule.** A front section heading is muted, with exactly one phrase in full ink. The phrase comes from the `<mark>` tag in the translation, so each language chooses its own. It never breaks over two lines when it fits on one.

**The One Palette Rule.** The front page and the dashboard share one set of colours, defined once in `src/styles/globals.css`. Components use token names, never hex values, and no surface overrides them.

**The Equal Themes Rule.** Every token has a light and a dark value, and a screen is finished only when both have been checked.

## Typography

**Display Font:** Vazirmatn in Persian; Geist, then Vazirmatn, in English and Dutch
**Body Font:** the same pair

`:root:lang(fa)` points the sans stack at Vazirmatn. Geist has no automatic fallback, because that fallback is Arial, which has Persian letters and would come before Vazirmatn. The monospace stack also names Vazirmatn. `src/app/fonts.ts` sets the ascent and descent of Vazirmatn so that its digits stand in the middle of a control and its baseline meets that of Geist. One family per language carries every role, with weights 400, 500, 600 and 700. Hierarchy comes from size and ink strength, not from heavy weights.

### Hierarchy

- **Display** (500, fluid, 1.32): the hero headline, which also follows the height of the screen. English and Dutch start at 1.4rem on phones and 1.8rem from 640px because their words run longer.
- **Statement** (500, fluid, 1.75): one long claim, centred, at most 21em wide.
- **Headline** (500, 1.875rem rising to 3rem at 1024px, 1.375): section headings and the page headings of the public pages, balanced. Headings on a full-height stage may drop to 1.5rem on small or low screens, and to 1.25rem on a phone held sideways.
- **Title** (600, 1.125rem, 1.625): list and step titles.
- **Lead** (400, 1.125rem, 2): support text under a heading, at most 35rem wide.
- **Label** (500, 0.875rem): buttons, tabs and field labels.

### Named Rules

**The Every Language Rule.** Every text exists in the Persian, English and Dutch message files. Persian is the default; no visible string is written in a component.

**The Local Digits Rule.** Numbers pass through the locale formatter: Persian digits in Persian, Latin digits in English and Dutch. `tabular-nums` has no effect on Persian, because the fixed-width Persian digits of Vazirmatn stand too far apart. Front page type sets no letter spacing, so Persian letters stay joined.

**The Plain Words Rule.** Texts are written for the author, not for a developer.

- Quote marks are “…” in English and Dutch and «…» in Persian.
- Ranges use a word: «تا», "to", "t/m". An empty table cell stays empty, with a hidden text for screen readers (`EmptyCell`).
- What the author writes is a "text", never a "file", and the site is the "website", never the "server". No file names, HTTP numbers, milliseconds or words such as "Markdown". An error says what happened, that the texts are safe when they are, and what to do next; the technical part stands under "Details".
- One name per thing: «فهرست کتاب», "Outline", "Inhoud boek" for the outline; «ترتیب کتاب», "Order of the book", "Volgorde van het boek" for `book.yml`; «سندها», "Documents", "Documenten" for the research; «در این سند», "In this document", "In dit document" for its contents.
- A chapter is taken out of the book («برداشتن از کتاب», "Take out of the book", "Uit het boek halen"), never "deleted", because its text is kept.

## Layout

The front page uses full-width sections with one fluid gutter and a fixed 64px header. Content is centred or split into two columns from 1024px; below that it becomes one column. Number cards and lesson cells go from one column on the narrowest phones to two and then four. Long ideas use a sticky full-height stage and advance with the scroll. Everything on a stage must fit the screen, also a low one: the `short` variant (under 640px high, or under 704px from 1024px wide) makes type and spacing smaller. Contact, login, page not found and the error page share one frame (`PublicPage`): the front header, two halves from 1024px and the footer. The text half starts at a fixed distance under the header and is never centred in height, so nothing moves when errors appear. The login shows the map and the quote in the other half and leaves the footer out from 1024px; below that only the form and the footer remain.

The dashboard uses an inset, resizable sidebar, a 48px sticky header and dense controls of 28px to 32px. The sidebar starts closed under 1024px wide or 480px high (the `compact` variant) and becomes a drawer under 768px. Its header padding is 16px, then 24px from 1024px. Page content uses `page-inset` (16px on all sides, 24px from 1024px) and toolbars use `toolbar-inset` (12px). What lies side by side in one row has one height and one border colour.

A page chooses its columns by the room it has, not by the window, because the sidebar takes a changing part of it. It counts that room in rem, so that twice as large letters get half the columns:

- **Research:** the page shows either the list or one document. From 50rem the contents stand beside the text, and from 70rem the list too.
- **Editor:** text and PDF stand side by side from 56rem; below that they take turns.
- **Text column:** at most 45rem in the editor and in a research document. Only research tables may be wider.

On touch screens (`pointer-coarse`) buttons, fields, selects, toggles, tabs and menu rows are at least 44px high, and icon buttons also 44px wide. With a mouse the dense sizes stay. The base controls do this with a minimum size, so a caller sets only the mouse size. A tool row that becomes too wide scrolls sideways or moves tools into a "more" menu; it never shrinks them. Text cut with "…" can always be read in full: in a tooltip with a mouse, by wrapping on touch.

Direction comes from the locale on `<html>`. Layout uses logical classes (`ms`, `pe`, `start`, `border-s`, `inset-s`), and directional icons and transform origins flip with it. Maps, the PDF, code, paths, year wheels and email and password fields keep their own direction. Lists of the book, such as the outline, follow the page; a Persian title or heading in them on an English or Dutch page reads from right to left and starts where the other rows start.

## Elevation & Depth

Depth comes from hairlines, tonal steps and the point field behind the page. Front cards have no shadow. The points fade out around text; the closing quote also has a soft radial ground. The fixed header of the public pages is solid, so passing text never shows through it.

### Shadow Vocabulary

- **Menu** (`0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`): dropdowns, popovers and messages.
- **Window** (`0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`): dialogs and side sheets.
- **PDF page** (`0 1px 2px oklch(0 0 0 / 8%), 0 12px 32px -16px oklch(0 0 0 / 35%)`): the book page on its stage.

### Named Rules

**The Hairline First Rule.** Separate content with a 1px border or a tonal step. Shadows belong to floating layers and the PDF page; fields and buttons have none.

## Shapes

The base radius is 10px (`lg`), for buttons, fields and tab tracks. Small buttons, menu rows, tooltips and the fields of the public forms use 8px (`md`), cards, menus and windows 14px (`xl`) and front number cards 16px (`2xl`). Only actions on the public pages and badges are full pills.

Grids of equal items share borders like table cells. A 1px square grid with slowly lit cells is the only surface pattern, and it always fades out through a mask.

## Components

All controls come from `src/components/ui` (shadcn). Focus is one 3px ring in the ring blue (`--ring`, at full strength, so that it is at least 3 to 1 on every background), with a matching border on controls that have one. Plain links and other elements get it from the base layer as an outline with 2px of room, so they need no focus classes and never `outline-none`. An invalid field has a full red border and keeps the blue ring while it has the focus. Disabled controls drop to 50% opacity.

### Buttons

- **Pill size:** `size="pill"` is the 44px pill of the public pages with 28px at the sides, with or without an icon.
- **Destructive:** red text on a red tint in both themes.
- **Primary:** a full pill (`size="pill"`) in the hero. Hover lowers the fill to 80%.
- **Signal:** a blue pill with white text, used once beside the primary in the hero. Hover darkens the fill by 15%.
- **Outline and ghost:** quiet controls; hover adds the accent tint.
- **Dashboard:** the same variants, 32px high with a 10px radius, or 28px with 8px in toolbars. Icon buttons carry an `IconTooltip` and an accessible name.

### Tabs and Badges

- **Tabs:** a card-coloured track with a hairline; the active tab gets the accent tint and full ink, in both themes.
- **Cycle tabs** (front): the same look in an even grid of two or four columns, with a 16px track, because the names may take two lines.
- **Steps** (front): each step is a button with a number in a circle. The active one gets a blue border and a 20% blue fill. The label stands beside it from 1024px; on smaller or low screens it is only read aloud, and the ring shows the text.

### Cards

- **Dashboard card:** 16px inner space and a 14px title.
- **Number card:** a tonal gradient, a faded grid and one large tabular figure. It has a hairline in light and none in dark.
- **Lesson cells:** shared hairlines and a line icon. They are not links, so they do nothing on hover.
- **Chart row:** the title on its own line, with the bar and the value under it. Titles wrap and are never cut.

### Inputs

- **Fields and search boxes:** transparent, with the input border and a 10px radius, also in the sidebar. `Input`, `InputGroup`, `CommandInput` and the search button of the sidebar share this look.
- **Public field** (`PublicField`, contact and login): 44px high, 8px radius, label above. A missing or wrong value turns its own field red with a sentence under it, and both go away while typing. What is not about one field stands in one box under the button (`FormProblem`), which scrolls into view.
- **Password:** an eye at the end of the field shows and hides it.
- **Autofill:** fields filled in by the browser keep the normal colours.

### Navigation

- **Front header:** a solid bar with a 1px reading line, links in the exact middle of the window, a contact icon, an account menu and a section menu below 1024px. Links and icons have no background; the current section shows in full ink. The name takes two lines on the narrowest phones and then leaves out the reform under it. The skip link appears below the line.
- **Reading line:** its head is a white dot with a violet glow in dark, and a white dot with a Signal Blue ring in light. It is never a filled blue dot; only the milestones it has passed are blue. Each milestone stands under the link of its section. The dot glides after the reader, is at a milestone in the middle of its section, and stops at the page margin. The tail grows with the speed on the way down and draws in on the way up.
- **Account and section menu:** one look (`menuLook.ts`): 240px or as wide as the trigger, rows of 36px (44px on touch), 8px under the header line, in line with the icon. Language and theme fold open inside the menu. A small blue dot marks the row of the current page or section. Until the session is known, the first row is a loading shape in the accent tint, never "Log in"; a failed check is asked again, also when the menu opens.
- **Logo:** draws itself once. Under the mouse the shape stays and only the construction lines are drawn again.
- **Dashboard header:** sidebar trigger, history, breadcrumbs, then actions. When the login has ended or the connection is lost, one 48px bar under it says so: a red tint with a login button, or the card colour. The header is solid, so passing text never shows through it. Sticky parts use `--header-height`, which grows with that bar. While a page itself says why it could not load, the bar about the connection is left out.
- **Sidebar:** the page links stay in view and only the outline scrolls; under 560px high both scroll together. As a narrow strip it is 48px wide, and 60px on touch.
- **Outline:** rows of 32px (44px on touch). An open chapter stays at the top while its sections scroll, and with a mouse its part does too; on low screens nothing sticks.
- **You are here:** a 2px blue mark at the start of the row (`HERE_MARK`), in the sidebar and in the outline window.
- **Search:** the search page has the `TextSearch` icon, the quick search window the magnifier. On the search page the other entries are hidden, while ⌘K keeps working.
- **Language and theme:** in the account menu on every surface.
- **Footer:** the outer lines of its logo stand on the page margin. The current page has full ink, and a member sees "Workspace" instead of "Member login".
- **Page not found and errors:** the public frame with the logo drawing and pill buttons. Inside the workspace the sidebar stays and the shared empty state shows a way to the overview. If the whole site fails, `global-error.tsx` shows the same words without the header.

### Tooltips, Menus and Keys

- **Tooltip:** `IconTooltip` takes a label, an optional explanation and an optional shortcut. It stays 8px from the window edge and does not show on touch screens. The mouse goes through it, so it never blocks the button behind it, and a button that is switched off shows it too. `ReasonTooltip` says why a button with a word is switched off. `CutText` with `CutTextTooltip` shortens a title at its end in both directions and shows all of it only when something is missing.
- **Menus:** never higher than the room, 8px from the edge, with an arrow at the side where more choices follow, or an arrow down where they fold open inside the menu.
- **Keys:** `ShortcutKeys` draws one hairline key per key, always from left to right, and hides on touch screens.

### Windows and Messages

- **Windows:** title and text start at the side, also on phones, with 16px between the window and the screen at every width. Windows that need an answer have no close cross; the search and outline windows show it only on touch and small screens, because Escape closes them. Cancel stands before the action; on phones the action stands on top. The action is never grey without a reason: an empty field says what is missing. A refused change is explained inside the window. Typed words are never thrown away without a question.
- **Messages:** `toast` from `~/components/ui/toast`. Errors stay until they are closed; others stay 8 seconds, and 20 seconds when they offer "Undo". They stand at the bottom on the side away from the sidebar, and at the top centre on phones and low screens. On a phone an open window moves down to make room.
- **Divider:** a hairline with a 16px by 32px grip that darkens under the mouse and turns blue with the keyboard or while dragging. The edge of the sidebar shows the same grip under the mouse, with the keyboard and always on touch.

### Tables and Lists

- **Columns** follow the width of the table itself (`tableLayout.ts`). Under 42rem a row has the number, the title with its details under it, and the actions; from 42rem, 64rem and 80rem more columns appear. A table never scrolls sideways.
- **Toolbar and heads** stay in place under the header from 42rem.
- **Rows** have no hover colour; only the link and the buttons in them react.
- **Pager:** one pager for tables and search results. A new page starts at its top.
- **Could not load:** always `FailedLoad`, with a sign, a title, one explanation and "Try again". It and every other state (`StateMessage`) stand without a frame.
- **Nothing found:** always `NothingFound`, with an icon, the same title and advice. Loading shows the shape of what comes.

### Book, Editor and Research

- **Book toolbar:** tools leave the bar in a fixed order, set in `viewerOptions.ts`, and what is hidden stands in the "more" menu, which is always there. Zoom and page numbers never leave.
- **Book pages:** in one-page and two-page view "next" points and stands left in every language, because the book reads from right to left. In the continuous view it points down.
- **Strips:** search matches and "Only this chapter" are rows under the toolbar, never bars floating over the page.
- **Editor text:** the signs for headings, emphasis and quotes show only on the line of the cursor.
- **Save state:** a sign and a word beside the save button.
- **Research tables:** a table wider than its place fades at the cut edge, scrolls inside its own box and says so under it.

### Changed Rows and Versions

- **Changed row:** a row that was just added or moved gets the accent tint and a 3px Signal Blue line at the start for 15 seconds, and the table goes to its page.
- **Comparison:** both views name the old and the new text above the columns, with a red minus and a green plus, and mark the changed words. Below 768px it starts in one column.

### Accordion

- **Plan parts:** hairline rows with muted titles; the open row takes full ink. A filled green dot means written, an empty ring means planned, and both have a text label.

### Point Field

The signature component is one WebGL canvas fixed behind the page. The same points form the map, the network, the cycle, the globe, the layers and the closing scene, blending with scroll position. Points are near-white on black and near-black on white, with blue accents.

- **Stages:** the map, ring, globe, layers and horizons each fit a place in the page, marked `data-story="hero-stage"` and so on. The layout decides their place and size, and a scene is left out when that place is too small.
- **Calm places:** points fade out around every element marked `data-story="calm"`; `data-edge` sets the width of the fade. At most eight count at once.
- **Horizons:** year, dot, lit step and network follow one value that rests on whole years. From 1024px wide and up to 768px high, and on phones held sideways, the map stands beside the year, so both stay large.
- **Countries:** ten bars choose a country. On touch, where ten targets of 44px do not fit, the bars only show the place and a previous and a next button stand at their ends.

The clear colour is set in `PointField.ts` and must match the front ground. If WebGL fails, the canvas hides and the page still reads in full.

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
