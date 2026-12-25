# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Public visitors (front page):** Persian readers who have not heard of the project. They come to understand what is being made and why. They do not read the book here.
- **The author:** writes the book in Persian, in the dashboard and its editor, without any technical knowledge.
- **The maintainer:** looks after the code, the accounts and the hosting.

## Product Purpose

«منشور اندیشه توسعه ایرانی، جلد نخست: طرح ملی اصلاح نظام آموزشی ایران» is a Persian book in progress about redesigning Iran's education system as a whole. This repository holds the website where the book is written, checked, searched and typeset, and where the research behind it can be read.

The public front page presents the project and its goal. It succeeds when a visitor can say in one sentence what the project is trying to achieve.

## Positioning

The book treats education as one connected system whose parts cause each other's failures, so it proposes an architecture for the whole and not a list of separate fixes. It studies other countries for lessons and refuses to copy any of them.

## Operating Context

- The front page is public. The book, the research archive and the dashboard are private and sit behind a login built with Better Auth.
- The app must be hostable on Dokploy and must keep working locally through `bun run dev`. The book and the research live in its Postgres database, and all writing happens on the site.
- Everything in the browser is available in Persian, English and Dutch, right to left and left to right. Persian is the default. This is a core rule for every new screen.

## Capabilities and Constraints

- Chapter and part numbers come from positions in `book.yml`; never write them by hand.
- Most chapters are still planned. Any public statement about progress must come from the manifest.
- The licence is proprietary. The front page may quote short statements but must not expose chapters or research documents.
- A new installation has no book: the author starts one in the dashboard, and until then the front page leaves out the numbers and the plan.
- Nobody can sign up; the maintainer creates accounts with the CLI.

## Brand Commitments

- Name of the book: «منشور اندیشه توسعه ایرانی», with volume «جلد نخست» and subtitle «طرح ملی اصلاح نظام آموزشی ایران».
- Name of the site, on every page and in every language: the center, «مرکز مطالعات راهبردی توسعه ایران» or "Iran Strategic Development", with its logo and the reform under it. The public pages name the author as its founder and director.
- The author's wording is quoted verbatim and never rewritten.

## Evidence on Hand

- Every number on the public page comes from the database: chapters, parts, research documents and country studies.
- There are no endorsements, press, partners, results or launch dates. Do not invent any.

## Product Principles

1. Explain the goal before the machinery.
2. Show the system as connected causes, never as a list of isolated problems.
3. Say plainly what is written and what is still planned.
4. Quote the author; do not paraphrase him.
5. Private material stays private by server-side enforcement, not by hidden links.

## Accessibility & Inclusion

- Persian, right to left, with Persian digits and correct letter joining at every size.
- Every animation has a reduced-motion version that carries the same meaning.
