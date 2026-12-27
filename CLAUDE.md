# CLAUDE.md

This repository holds the website of a Persian book on reforming Iran's education system. The book, its history and the research live in Postgres, and all writing happens on the site. A `content/` folder, if there is one, only served to fill the database: it is never edited and never committed.

## Who is who

- **The author** writes the book on the site, in Persian, without any technical knowledge. Texts in the interface are written for this reader.
- **The maintainer** looks after the code, the database and the hosting.

## How the book works

- `book_file` holds the current texts, `book_revision` every version, `research_document` the archive. The paths keep the form `content/book/...`.
- Every write goes through `ContentStore` in a transaction, with the sha256 of the text it replaces, and adds a revision. `BookEditor` changes a chapter and `book.yml` in one transaction.
- A new installation has no book. The site offers to start one, and `BookEditor.startBook` writes `book.yml` and the first chapter together. Every page must also work without a book.
- A save requests a build. `BuildQueue` runs one at a time and never more than one waits. A build reads the whole book once, writes it with `typst/` into the output directory and typesets it there. PDFs and the snapshot are files that can always be rebuilt.
- Every Typst run takes a turn through `TypstTurns`: one at a time, builds first. A second run at once would exceed the memory limit of the container.

## Book conventions

The checks in `src/lib/book/checks` enforce these, and the editor shows their findings.

- `book.yml` lists the whole book in order under `contents:`; each entry is one of:
    - a chapter file, such as `foundations.md`;
    - a part: `part: <title>` with a `chapters:` list of files;
    - a note: `note: <label>` with `file: <path>`;
    - `planned: <title>` for a chapter that is not written yet (an unwritten note has `planned:` instead of `file:`).
- Every name may have an English and a Dutch translation next to it, which the author fills in on the site: `titles: { en: …, nl: … }` in the mapping of a chapter, part or note, `labels:` for the label of a note, and `titles:`, `subtitles:` and `volumes:` at the top for the book itself. A written chapter is a plain file name until it has a translation, then `{ file: foundations.md, titles: … }`, and `manifestEdits.ts` makes it plain again when the last one goes. The Persian name stays the name of the entry; `Manuscript.writeTo` leaves the translations out, so the typesetter never sees them.
- Chapter and part numbers come from the position in `contents:`. Chapters count from `firstChapter`, which is 0, so the first chapter is «فصل صفر».
- Files have a short Latin name, never a number, so inserting or moving a chapter renames nothing. The site makes it from the Persian title letter by letter (`simay-nzam-amuzshi.md`): whole words, at most 40 letters, and unique. Existing files keep their names.
- Text that names another chapter or part by number goes stale when entries move; a check warns about each one and says what it points to now.
- Exactly one `#` heading per chapter: the title alone, without «فصل N:».
- `##` for sections and `###` for subsections, numbered by hand: «۱.», «۲.», and «۳ـ۱.», «۳ـ۲.» inside section ۳.
- Persian ی and ک (never ي or ك), a half-space in words such as «می‌شود», Persian digits in prose.
- `>` for key statements, GFM tables for tables. No HTML, no emoji.
- Never invent facts, figures, quotations or sources, and keep the author's voice.

## Commands

- `bun run db:up`, `bun run db:migrate`, `bun run dev`: the local database and the site, on `localhost:3100`. The database changes through migrations alone.
- `bun run db:seed`: the sample book of `tests/fixtures/sample-book` in an empty local database. `src/cli/base` is the same in all sites of the maintainer: change it everywhere or not at all.
- `bun run db:generate`: a migration after a change in `src/server/db/schema.ts`.
- `bun run build`: the site as one compiled program in `.next/site`, as in production. It reads its own files from inside the program, which is read-only. `scripts/program/prepare-runtime.ts` runs before the server: the compiler locks the built-in `Date`, which Next.js has to watch, and it can only interpret the code that Zod writes, so Zod gets `jitless`. Never import `zod/compile`.
- `bun run cli accounts list | add | password | remove`: who can log in. A password is asked for; never pass one as an argument.
- `bun run cli content import <folder> [--dry-run] [--yes]`: load a folder with `book/`, `research/` or both.
- `bun run cli content titles <file> [--dry-run] [--yes]`: fill in missing translations from a YAML list, `"<Persian title>": { en: …, nl: … }`. It matches the exact Persian title, never replaces what is there, and writes only with `--yes`, in one revision.
- `bun run cli corpus import <folder or .zip> [--titles <file>] [--dry-run] [--yes]`: import a Google Drive export into the research archive.
- `bun run weight`: after a production build, by hand and before a release, never on a commit: is every page within its limit in `weight-budgets.json`? `bun run weight:save` sets the limits to what the build has now; look at the difference first.
- `bun run check` only looks, `bun run fix` repairs, `bun run verify` does both. The scripts, the lint rules, the formatting, the strict TypeScript settings and `scripts/program` are the same in all sites of the maintainer: change them everywhere or not at all.
- `bun run cli email list | show | retry | remove`: mail that waits or could not be sent.
- `bun run email:inbox`, `bun run email:preview`: take the mail of the local site, and look at every mail with sample texts.
- `bun run cli tools doctor`: check the programs the research import needs.
- `bun run test`: the unit tests and the tests with a DOM, without a database, a network or a build. `bun run test:watch` does the same while you write. `bun run test:integration`: what needs Postgres in Docker, Typst or Pandoc. `bun run test:e2e`: builds the site into `.next-e2e` and runs the browser tests on that program; `bunx playwright test <file>` uses the last build again.

## Code

- Functional core, imperative shell: pure logic in `src/lib/book` (no I/O, React or Next.js), the database and Typst in `src/server`, thin commands in `src/cli`, the website in `src/app`.
- No comments in code, ever. Only type helpers and directives for a tool are allowed, such as `turbopackIgnore: true` where a path outside the project would pull all of it into the program. An exception to a lint rule goes into `bunfig.toml`; the code cannot switch a rule off, and a warning fails the check. Members of an `enum` are sorted, except in the four files named there, whose order the reader sees or the code compares.
- Core rule: every word a person reads in the browser is translated, in Persian, English and Dutch. Texts live in `src/lib/i18n/messages/{en,fa,nl}/<namespace>.ts` with the same keys in each; English is the typed source and the others must match it. Dutch uses the formal «u». Read them with `useTranslations` or `getTranslations`, format numbers, dates and durations with `useFormat`, and link with `~/lib/i18n/navigation`. The CLI and the API stay English.
- `messages.test.ts` guards the texts: quote marks per language, ranges in words, no long dashes, no technical words, a "text" and the "website" instead of a file and a server, and one name for one action. `usedMessages.test.ts` finds texts that nothing reads. Wrap every name or title in a message in `isolated('{title}')`, and a file name or code inside Persian in `leftToRight(…)`, both from `~/lib/i18n/bidi`.
- What the interface says about a chapter, part or note stands in the language of the page: `useSnapshot` gives the book through `shownBook`, the one place that makes «فصل صفر», "Chapter 0" or "Hoofdstuk 0" and takes the translated title, or the Persian one where there is none. A translated entry keeps its own names under `titles.fa` and `labels.fa`; whatever changes the book or compares entries reads them with `ownTitle` and `ownLabel`. Render a name with `BookText` and a sentence with a name in it with `MarkedText`: they mark Persian with `lang="fa"` on the other pages. `pageLanguage.dom.test.tsx` and `languages.spec.ts` find Persian without that mark. The book itself stays Persian: the PDF, the text, its headings and every quotation from it.
- One language in every address, also a private one. The code speaks the English words; `src/lib/i18n/addressWords.ts` holds the Dutch ones, and only `localizedPath` and `splitLocale` use them. Persian uses the English words, because its own letters become percent codes when an address is shared. An address that mixes languages, such as `/nl/book`, does not exist and never redirects. The matcher in `src/proxy.ts` names the Dutch words too. What stands behind `?` is not translated. Link with `~/lib/i18n/navigation`, never with `next/link`. `addressTable.test.ts` checks that every address the site names has a page; `typedRoutes` stays off, because it would only see the localized address, which is computed.
- Persian is the default at `/` and reads right to left; English is under `/en` and Dutch under `/nl`, both left to right. Use logical classes (`ms-`, `pe-`, `start-`, `text-start`), never `left` or `right`, except for the PDF, code, file paths and maps, which keep their own direction.
- Everything except the front page, the contact page with its form and the login needs a signed-in member on the hosted site. Wrap every API route in `memberOnly`, or in `memberOnlyAs` when it changes something or starts a build, except the login and the contact form. `bun run dev` needs the database but no login.
- `src/proxy.ts` gives every page one address, shows the Persian pages from `/fa`, asks for the login and answers an address with a broken percent code or of two languages with 404 at that same address; the rewrites in `next.config.js` only catch addresses with a dot. Start a local server on `localhost`, not on `127.0.0.1`: Next.js takes that for another site and redirects forever. The proxy only looks for a session cookie, so every private page also calls `requireMember`, and a title from the book or the research needs `isMember`.
- The site uses Cache Components and Partial Prefetching. The front page and the contact page are made during the build, so the image build needs the public address (`SITE_ADDRESS` in the `Dockerfile`, filled from `BOOK_HOST`) and stops without it. The login is made for each request, because it reads the session. The front page and the contact page export `ensureStatic = 'prefetch'`, so a link loads them ahead without work for the server. What depends on the book comes from `requestedPlan` inside `Suspense`. `readFrontPlan` keeps the plan in its own memory and not in `use cache`: on the hosted site Next.js drops a kept answer as soon as its time is over, and a silent database would then take the plan off the page. Never put what a member may read in `use cache`.
- The dashboard layout, the login and the private pages that do not exist export `instant = false`, so a link waits for their answer. Next.js still sends a shell with status 200 before the login is checked: an ended login, a member who opens the login and a missing private page all answer 200, and the redirect or the message follows in the page. The shell holds nothing from the book or the research. Every other private page has a `(view)` folder with a `loading.tsx` and calls `requireMember` itself.
- Next.js keeps a page that was left in the document, hidden and with its state, also a public one. `KeptVisit` around a view of the dashboard starts it again on a new visit and leaves it as it was on Back; the editor has `FreshVisit`, which always starts it again, because a draft needs a new session. A hidden page still renders, and `useSearchParams` then holds the address of the page that is shown, so a view never writes an address it did not change itself.
- What styles the whole document hangs on `data-surface` on `<html>`, which `PageSurface` sets, never on `:root:has(...)`: that also matches a left page. Code that searches the document skips what is not visible.
- `EndedLoginGuard` hides and reloads a private page once the poll of the snapshot, Back, Forward or a return to the window finds that the login has ended or belongs to somebody else. Every place where a person can have typed something unsaved says so with `useUnsavedWork`; then nothing is hidden or reloaded.
- A page writes only for the member it was made for: `BookApi` and the log out send the id of that member in `MEMBER_HEADER`, and `memberOnlyAs` and `safeAuthHandler` answer 401 when the session belongs to somebody else, as for an ended login. The id only compares; the session decides who writes. The poll of the snapshot is not compared, because it tells the page who is logged in. A draft in the browser carries the id of its writer: another member is told that it exists but cannot open or discard it, and a draft without an id is offered as one whose writer is not known.
- `Link` and `useRouter` move inside a transition of `MovingProvider`: the left page fades (`data-leaving` on `<html>`) and a slow move is announced. The grey shapes of a `loading.tsx` carry `appear-late`.
- Load a heavy part with `LazyPart` and `useLazyPart`, ahead with `useAhead`, and again with `retryPart`, which asks first when a text is unsaved. A press before the code of a page has arrived is kept by `src/components/early` and done afterwards; letters are never repeated.
- `src/lib/i18n/textGroups.ts` says which texts go to the browser: `SITE_TEXTS` everywhere, `FRAME_TEXTS` in the workspace and `PAGE_TEXTS` for one page. `pageTexts.test.ts` compares them with what the code reads. The server compiles the texts once per language (`compiledMessages.ts`), and the browser can only format compiled ones, so `textIn`, which gives raw texts, is for tests.
- Mail goes through `MailQueue` in `src/server/email`, never straight to Lettermint. Those files are shared with the other projects, letter for letter, except `theme.tsx`, `rules.ts` and `mail.ts`: change the shared copy first. Classes such as `text-ink` take both their colours from `theme.tsx`, so a mail names no other colour.
- New browser requests to our own API go through `reach` and `RequestError.answered` from `~/lib/request/requestFailure`. Show a failure with `FailureMessage`, `FailedLoad` or `useFailureToast`, never with its raw text. The toast says that the texts are safe, so do not use it for a failed save.
- A link to a `#place` on a dashboard page navigates with `useAnchorNavigation`, which also scrolls when the address stays the same.
- UI: shadcn/ui components everywhere (`src/components/ui`, add missing ones with `shadcn add`); no native controls or ad-hoc styled elements.
- Async, parallel I/O (`node:fs/promises`, `Promise.all`); no `*Sync` calls outside tests.
- The test setup is the same in all sites of the maintainer, and `tests/e2e/accessibility.ts` is the same file letter for letter. `testScripts.test.ts` proves that one script reaches every test file. No retries, no fixed waits, no `skip` without a condition.
- The browser tests start the compiled program twice, each with a database of its own: `READING_SITE` for the specs that only look, side by side, and `CHANGING_SITE` for the specs with `allowBookWrites`, one after another, because they save in the same book. The address is fixed in the public pages of a build, so `buildSite.ts` builds for the address of `READING_SITE`; the port follows from the folder of the checkout. The setup logs one member in and keeps that login for every spec. A spec of the login or of a public page starts with `VISITOR`, and a test that ends a login logs in itself, because the others share theirs.
- Every part that Tab reaches shows an outline: `:focus-visible` in `globals.css` draws it, and a component only changes its `outline-offset`. The open text of the editor keeps Tab for itself; Escape and then Tab leave it.
- Write the test first. Nothing runs on a commit: no git hooks, no husky, no checks, and never add one. `bun run verify` and the browser tests run only when the maintainer allows it.
