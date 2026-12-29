# Iran Strategic Development

A Persian-language book in progress about reforming Iran's education system, and the website where it is written, checked, searched and published as a PDF.

The author writes on the website. The book, its history and the research archive live in a Postgres database. Every save is kept as a version, and the site typesets the PDF with Typst by itself after a save.

A public front page presents the project. Everything in the browser is available in Persian, the default, in English under `/en` and in Dutch under `/nl`.

## Requirements

Install Bun, Docker for the local database, and Typst 0.15 or later for the PDF. The site and its tests run on Bun. The research import also uses Pandoc 3.12 or later; `bun run cli tools doctor` checks it.

## Run locally

Copy `.env.example` to `.env`, then run this from the repository root:

```sh
bun install
bun run db:up
bun run db:migrate
bun run db:seed
bun run dev
```

`bun run db:seed` loads a small sample book with research, only when the database has no book yet and only on your own computer. Without it the site starts without a book: start a new one in the dashboard, or load an existing one with `bun run cli content import <folder>`. This loads a folder with `book/` (`book.yml` and the chapters), `research/` (`INDEX.md` and the documents), or both. It never replaces a book or research documents that are already in the database unless you add `--yes`; `--dry-run` shows what would change.

The author can give every chapter, part and note an English and a Dutch title on the site. To fill in many at once, write a YAML list such as `"خاک و آب": { en: Soil and water, nl: Grond en water }` and run `bun run cli content titles <file>`. It says which titles match by their exact Persian name and which do not, never replaces a translation that is there, and writes only with `--yes`. On the server it is `bun server/content.js titles <file>`, with the file copied into the container as in step 8 of the deployment.

The dashboard at `http://localhost:3100/dashboard` needs no login under `bun run dev`. A phone on the same Wi-Fi opens the site at the address of this computer, such as `http://192.168.1.10:3100`. A second checkout takes other ports, and a database of its own, from its `.env`: `PORT`, `DATABASE_PORT`, `DATABASE_VOLUME` and `COMPOSE_PROJECT_NAME`.

**Mail** never leaves your own computer: outside production the site sends only to an address on the computer itself. `bun run email:inbox` takes the mail of the contact form and shows it at `http://127.0.0.1:3102`; while it is not running, the mail waits and is sent later. `bun run email:preview` shows every mail with sample texts at `http://localhost:3101`, in light and dark, and changes along while you edit it.

The PDFs are written to a folder in the system's temporary directory; set `BOOK_OUTPUT_DIRECTORY` to choose another one, and `SOURCE_DATE_EPOCH` for a reproducible PDF timestamp.

## Host on Dokploy

The site runs on Dokploy. [docker/README.md](docker/README.md) says how to set it up, deploy, back up and restore it.

## Layout

- `src/app/` and `src/components/` contain the website, `src/server/book/` the services behind it, and `src/lib/book/` the rules without any input or output.
- `src/server/db/schema.ts` describes the database, and `drizzle/` holds its migrations.
- `src/server/email/` sends the mail. `theme.tsx` holds its colours, letters and logo and `rules.ts` its limits; the other files are the same in every project of the maintainer, except `mail.ts`.
- `src/cli/` contains the administrator's commands: `accounts`, `content import`, `content titles`, `corpus import`, `email` and `tools doctor`.
- `src/lib/observability/` and `src/app/monitoring/route.ts` send the error reports. They are the same files in all projects of the maintainer, so a change belongs in all of them; only `choices.ts` differs. A caught error that nobody expected goes to `captureError` in `src/server/captureError.ts`.
- `scripts/compileSite.ts` turns the built site into one program and embeds only the files the server reads. `scripts/program/prepare-runtime.ts` runs first in it.
- `typst/` and `fonts/` contain the Persian typesetting. The same letters for the browser are in `public/fonts/`.

## Status

The manuscript outline includes planned chapters.

The web app was scaffolded with [Create T3 App](https://github.com/t3-oss/create-t3-app). The PDF and the Persian pages use the [Vazirmatn](https://github.com/rastikerdar/vazirmatn) typeface. The maps on the front page come from [Natural Earth](https://www.naturalearthdata.com/).

## Licence

Proprietary. All rights reserved. No licence is granted; see [LICENSE](LICENSE).
