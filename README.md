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

The front page is public. The dashboard, the book and the research archive need an account, and nobody can sign up. Every member can edit the book. The image holds no book, no research and no `.env` file: the texts live in the database, and the PDFs in the `book_output` volume, which the site can always rebuild.

The image holds the site as one program, which `bun run build` compiles to machine code. This Bun compiler is still experimental and builds only for the kind of computer it runs on. Bun itself stays in the image for the migrations and the commands below.

Everything on the server carries `<app>`, the application name Dokploy shows, so that no two projects can meet. A test in `tests/unit/image.test.ts` holds the compose files to these names:

| What                                  | Name                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| Compose project                       | `<app>`, with `-p <app>`                                                                    |
| Container                             | `<app>-<service>-1`, made by Compose; never `container_name`                                |
| Service                               | `web`, `api`, `worker`, `migrate`, `database` (PostgreSQL), `redis`, `backup`               |
| Network shared with Traefik           | `<app>`                                                                                     |
| Other network, volume made by Compose | `<app>_<purpose>`; the compose file holds the short name                                    |
| Volume with data found nowhere else   | `<app>_<what>`, external; for PostgreSQL `<app>_postgres19_data`, with its major version    |
| Image built here                      | `localhost/<app>/<part>:current`                                                            |
| Traefik router, service, middleware   | `<app>-<purpose>`                                                                           |
| Alias on a network                    | `<app>-<service>`, or the name of the project in front                                      |

1. Point the DNS A record of the host name at the server. Add no AAAA record: Docker often hides the address of IPv6 visitors, and the limits on logins and contact messages then count them all as one visitor. Ports 80 and 443 must reach Dokploy's Traefik.
2. In Dokploy, create a **Compose** service of type **Docker Compose** (not Stack), connect this repository and set **Compose Path** to `./docker-compose.dokploy.yml`, and turn on **Isolated Deployments** under **Advanced**. In the **Domains** tab add one domain, the public host name, and another one only together with `BOOK_HOST`:

    | Field        | Value                                                                                                                      |
    | ------------ | -------------------------------------------------------------------------------------------------------------------------- |
    | Service      | `web`                                                                                                                      |
    | Host         | The value of `BOOK_HOST`                                                                                                   |
    | Path         | `/`                                                                                                                        |
    | Port         | `3000`                                                                                                                     |
    | HTTPS        | On, with the certificate **Let's Encrypt**                                                                                 |
    | Middlewares  | `<app>-headers`, `<app>-pack` and `<app>-plain`, in this order; `<app>` is the application name Dokploy shows               |

    Dokploy writes the route of this domain, with the redirect from HTTP, into [docker-compose.dokploy.yml](docker-compose.dokploy.yml) at every deploy, so a change counts from the next one. That file alone starts nothing: [docker-compose.production.yml](docker-compose.production.yml) holds the services and the middlewares, and the command of step 4 reads both. Traefik also packs the pages, in Brotli with gzip for old browsers; the labels are meant for Traefik 3.8.3, so look at the version of an older server first.
3. On the server, make the network that the site shares with Traefik alone, and the volume of the database. `<app>` is the application name Dokploy shows. Both are made by hand, so that nothing Dokploy does with the service can remove the book:

    ```sh
    docker network create --attachable <app>
    docker network connect --gw-priority -1 <app> dokploy-traefik
    docker volume create <app>_postgres19_data
    ```

    A service whose book is still in the volume `iran-strategic-development-postgres19` follows **Move the database** below instead: an empty volume would start the site without its book. Never run `docker volume prune --all`, or Dokploy's clean-up of volumes, while the database is stopped; that removes the volume.

4. Set the command of the service under **Advanced**. It changes the database before it touches the running site, so a build or a `migrate` that fails leaves the old site as it is. The database is left alone until `migrate` has succeeded. When its image or settings changed, the last step replaces it together with the site, so make such a change on purpose, at a quiet hour. Dokploy keeps its own copy of the command, and nothing renews it. So the first step names a file whose name is a digest of all steps: when they change, an old copy stops there with "couldn't find env file", and the old site keeps running. Then paste the new command just before the merge:

    ```
    compose -p <app> --env-file docker/deploy-command-f2affeba9b8b.env --env-file .env -f docker-compose.production.yml -f docker-compose.dokploy.yml build && docker compose -p <app> -f docker-compose.production.yml -f docker-compose.dokploy.yml up -d --wait --wait-timeout 300 --no-recreate database && docker compose -p <app> -f docker-compose.production.yml -f docker-compose.dokploy.yml run --rm --no-deps -T migrate && docker compose -p <app> -f docker-compose.production.yml -f docker-compose.dokploy.yml up -d --wait --wait-timeout 600 --remove-orphans
    ```

5. Fill in the **Environment** tab. A deploy stops with a message when a value is missing.

    | Variable                 | Value                                                                                                            |
    | ------------------------ | ---------------------------------------------------------------------------------------------------------------- |
    | `BOOK_HOST`              | The public host name without `https://`, such as `book.example.org`                                              |
    | `BETTER_AUTH_SECRET`     | The output of `openssl rand -base64 48`; a new value logs everyone out                                           |
    | `POSTGRES_PASSWORD`      | The output of `openssl rand -hex 24`, for the owner of the database; the database keeps the first one            |
    | `SITE_DATABASE_PASSWORD` | The output of `openssl rand -hex 32`, for the site, which may only read and write rows; `migrate` sets it anew   |

    The contact form needs two more values, both optional: `EMAIL_FROM`, the sender on a domain that is verified at [Lettermint](https://app.lettermint.co), such as `Website <contact@example.org>`, and `LETTERMINT_PROJECT_TOKEN`, the key of the project there. See **Mail** below. Messages go to the address in `src/lib/site/contact.ts`, and a reply goes to the visitor. Without these values the page still works and asks visitors to write to that address themselves.

    Error reports go to [Sentry](https://sentry.io) with four more values, all optional. They count from the next deploy, because the build writes them into the site. Without `SENTRY_DSN` nothing of Sentry is in the site.

    | Variable                       | Value                                                                                                  |
    | ------------------------------ | ------------------------------------------------------------------------------------------------------ |
    | `SENTRY_DSN`                   | The client key of the project for this site: Sentry, **Settings**, **Projects**, **Client Keys (DSN)** |
    | `SENTRY_ORG`, `SENTRY_PROJECT` | The short names of the organisation and the project, for the source maps                               |
    | `SENTRY_AUTH_TOKEN`            | An organisation token, which can only send source maps; without it a report names packed code          |

    A report holds the kind of error, its place in the code, the page, the version, the account ID, the internet address and the kind of browser of the visitor, and the times of one visit in ten. It never holds the words of the error or a text of the book: those stay in the log of the `web` container. The error page shows a number, which the report has as `request`.

6. Deploy. The images are built, the database starts, `migrate` updates its tables, and only then the site starts.
7. Open the terminal of the `web` container and create the first account. It asks for the password, at least 12 characters, without showing it:

    ```sh
    bun server/accounts.js add --email author@example.org --name "Author"
    ```

    `list`, `password --email <email>` and `remove --email <email>` work the same way. `password` and `remove` log that person out everywhere.

8. Start a new book in the dashboard, or load an existing book and the research once, from the computer that has the `content` folder. `<server>` is the SSH address of the server and `<app>` the application name Dokploy shows:

    ```sh
    tar --no-mac-metadata --no-xattrs --no-fflags -cf - content | ssh <server> 'docker exec -i "$(docker ps -q --filter label=com.docker.compose.project=<app> --filter label=com.docker.compose.service=web)" tar -xf - -C /tmp'
    ```

    Then, in the terminal of the `web` container:

    ```sh
    bun server/content.js import /tmp/content
    rm -r /tmp/content
    ```

    The PDF appears about ten seconds after the dashboard is opened.

A log-in lasts 30 days. After 10 tries in 15 minutes an address has to wait.

**Update:** every merge to `release` goes live by itself. GitHub calls the webhook of the service, so turn on **Auto Deploy** in Dokploy and add the address it shows to the repository, for push events with content type `application/json`. There are no versions, tags or releases. Texts change on the site and need no deploy. The site is briefly offline while its container is replaced. When the build or `migrate` fails, the old site keeps running, so a migration only adds: what is no longer used goes in a later release. There is no way back to an older version; a fault is repaired with the next one.

**Mail:** once by hand at Lettermint, before the two values above are set:

1. Make a team and a project, and answer the questions under **Getting started**. Until Lettermint has approved the team, it sends only to members of the team.
2. Add the domain of the sender under **Domains**, and add the records it shows to the DNS: two CNAME records for DKIM, the CNAME `lm-bounces` for the return path, which also takes care of SPF, and a DMARC record if the domain has none. Wait until each one is verified.
3. Turn off open and click tracking in the project, and make a key under **API tokens**.
4. Fill in **Bounce and complaint forwarding** in the settings of the project with an address that somebody reads. The site knows only that Lettermint took a mail; what did not arrive is told there.

A message is a row in the database before it is sent, is tried again after a failure or a restart, and leaves the database as soon as Lettermint has taken it. The free plan sends 300 mails a month, for the whole team together, so this site sends at most 100 in 31 days (`src/server/email/rules.ts`). The form takes at most 90 messages a day; what is over the 100 waits and is sent later, and the log says so once. When a mail could not be sent, the log of `web` says so without its text, and these commands in the terminal of the `web` container show it:

```sh
bun server/email.js list
bun server/email.js show <number>
bun server/email.js retry <number>
bun server/email.js remove <number> --yes
```

A mail that may have arrived is sent again only with `--yes`; look for it at Lettermint first. What nobody sends or removes is deleted after 28 days; a mail that waits for room in the month is kept for up to 59.

From a checkout, `retry` and `remove` ask for `--live` before they touch the mail of the live site.

**New research** comes from a Google Drive export with `bun run cli corpus import <folder or .zip>`. It needs Pandoc, which the image does not have, so run it from a checkout. The database is not on the internet; reach it through SSH. This prints its address on the server:

```sh
ssh <server> 'docker inspect --format "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}" "$(docker ps -q --filter label=com.docker.compose.project=<app> --filter label=com.docker.compose.service=database)"'
```

Keep `ssh -N -L 5433:<address>:5432 <server>` running, and put the address before the one command, first with `--dry-run`: `DATABASE_URL='postgresql://postgres:<password>@127.0.0.1:5433/iran_strategic_development' bun run cli corpus import <folder>`. Never write the hosted address into `.env`: every later command in that checkout, `bun run dev` too, would then work on the live book.

The import names each document after its file name. A document whose name follows no pattern gets a number; to give it a name of its own, pass `--titles <file>`, a JSON list such as `[{ "title": "Watering guide", "kind": "protocol", "slug": "watering-guide" }]`, where `title` is the start of the file name. Pass the same file every time, or the documents get new names and the old ones count as removed.

**Memory:** the site needs about 200 MB, and up to 1 GB while it typesets the whole book or highlights a search. Typst runs one at a time and gets at most 3 GB (`TYPST_MEMORY_KB` in the `Dockerfile`). A text that needs more is not typeset, while the site keeps running within its limit of 3584 MB. 1 GB is enough for about 1.5 MB of Markdown, so 3 GB leaves room for roughly 4.5 MB; when the book outgrows it, raise `TYPST_MEMORY_KB` and the memory limit of `web` in the compose file by the same amount. A search with more than 5,000 matches is not highlighted.

**Back up the database** on the server, with the application name Dokploy shows in place of `<app>`. It is the only place that holds the book, its history, the research and the accounts.

```sh
database="$(docker ps -q --filter label=com.docker.compose.project=<app> --filter label=com.docker.compose.service=database)"
file="book-$(date +%Y-%m-%d-%H%M).dump"
docker exec "$database" pg_dump --username=postgres --format=custom iran_strategic_development > "$file" \
    && docker exec -i "$database" pg_restore --list < "$file" > /dev/null \
    && echo "$file is complete"
```

Only a file that is called complete is a backup. Every run writes a new file, so a run that fails never touches an earlier one.

**Move the database** once, on a server where the book is still in the volume `iran-strategic-development-postgres19`. Merging deploys, so do this first, with the domain of step 2 added and the command of step 4 pasted. The site is offline from here until the deploy has ended. Make a backup, then stop and remove the containers of the service: a stopped database container would be started again with the old volume. Removing a container keeps its volumes.

```sh
containers="$(docker ps -aq --filter label=com.docker.compose.project=<app>)"
docker stop $containers && docker rm $containers
docker volume create <app>_postgres19_data
docker run --rm -v iran-strategic-development-postgres19:/from:ro -v <app>_postgres19_data:/to postgres:19.0-alpine sh -c '
    list() { cd "$1" && find . -exec stat -c "%a %u:%g %n" {} + | sort; }
    [ -z "$(ls -A /to)" ] && cp -a /from/. /to/ && diff -r /from /to && [ "$(list /from)" = "$(list /to)" ] && echo "the copy is complete"'
```

Only after "the copy is complete": merge, and check that the site shows the book. Then remove the old volume with `docker volume rm iran-strategic-development-postgres19`. Until then it stays as it was, and no container uses it, so let nothing clean up volumes. To go back, restore the old volume name in the compose file and the old command; what was written after the move is only in the new volume.

**Restore a backup** only when the present book may go: this replaces all of it, with its history, the research and the accounts. Make a backup of the present state first.

```sh
docker exec -i "$database" pg_restore --username=postgres --dbname=iran_strategic_development --clean --if-exists --single-transaction < <file>
```

A backup holds no rights, so run the `migrate` step of the deploy command afterwards. It gives the site access to its tables again.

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
