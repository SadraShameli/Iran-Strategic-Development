# Docker

Every file for Docker lives in this folder. The build context is the root of the repository.

## Files

| File                          | What it is                                                                 |
| ----------------------------- | -------------------------------------------------------------------------- |
| `docker-compose.yml`          | The database of local development: `bun run db:up` and `bun run db:down`   |
| `docker-compose.production.yml` | The services on the server                                               |
| `docker-compose.dokploy.yml`  | The **Compose Path** of Dokploy, which writes its domain into this file    |
| `docker-compose.database.yml` | What both databases share                                                  |
| `web/Dockerfile`              | The image of the site; `Dockerfile.dockerignore` beside it says what stays out |
| `deploy-command-*.env`        | Stops a deploy command that is out of date                                 |

## Names

Everything on the server carries `<app>`, the application name Dokploy shows, so that no two projects can meet. A test in `tests/unit/image.test.ts` holds the compose files to these names:

| What                                  | Name                                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| Compose project                       | `<app>`, with `-p <app>`                                                                 |
| Container                             | `<app>-<service>-1`, made by Compose; never `container_name`                             |
| Service                               | `web`, `api`, `worker`, `migrate`, `database` (PostgreSQL), `redis`, `backup`            |
| Network shared with Traefik           | `<app>`                                                                                  |
| Other network, volume made by Compose | `<app>_<purpose>`; the compose file holds the short name                                 |
| Volume with data found nowhere else   | `<app>_<what>`, external; for PostgreSQL `<app>_postgres19_data`, with its major version |
| Image built here                      | `localhost/<app>/<part>:current`                                                         |
| Traefik router, service, middleware   | `<app>-<purpose>`                                                                        |
| Alias on a network                    | `<app>-<service>`, or the name of the project in front                                   |

## Command

```
compose -p <app> --env-file docker/deploy-command-dbfee66a55eb.env --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml build && docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml up -d --wait --wait-timeout 300 --no-recreate database && docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml run --rm --no-deps -T migrate && docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml up -d --wait --wait-timeout 600 --remove-orphans
```

## Steps

1. Build the image of the site.
2. Start the database when it is not running, and leave a running one alone.
3. Run `migrate`, which updates the tables.
4. Start the site, and replace what has changed.

The database is changed before the running site is touched, so a build or a `migrate` that fails leaves the old site as it is. When the image or the settings of the database changed, the last step replaces it together with the site, so make such a change on purpose, at a quiet hour. Dokploy keeps its own copy of the command, and nothing renews it. So the first step names a file whose name is a digest of all steps: when they change, an old copy stops there with "couldn't find env file", and the old site keeps running. Then paste the new command just before the merge.

## Host on Dokploy

The front page is public. The dashboard, the book and the research archive need an account, and nobody can sign up. Every member can edit the book. The image holds no book, no research and no `.env` file: the texts live in the database, and the PDFs in the `book_output` volume, which the site can always rebuild.

The image holds the site as one program, which `bun run build` compiles to machine code. This Bun compiler is still experimental and builds only for the kind of computer it runs on. Bun itself stays in the image for the migrations and the commands below.

1. Point the DNS A record of the host name at the server. Add no AAAA record: Docker often hides the address of IPv6 visitors, and the limits on logins and contact messages then count them all as one visitor. Ports 80 and 443 must reach Dokploy's Traefik.
2. In Dokploy, create a **Compose** service of type **Docker Compose** (not Stack), connect this repository through Dokploy's **GitHub** App with the branch `release`, set **Compose Path** to `./docker/docker-compose.dokploy.yml`, and turn on **Isolated Deployments** under **Advanced**. In the **Domains** tab add one domain for the public host name. The site answers one host name only: to change it, change this domain and `BOOK_HOST` together, then deploy.

    | Field       | Value                                                                                                         |
    | ----------- | ------------------------------------------------------------------------------------------------------------- |
    | Service     | `web`                                                                                                         |
    | Host        | The value of `BOOK_HOST`                                                                                      |
    | Path        | `/`                                                                                                           |
    | Port        | `3000`                                                                                                        |
    | HTTPS       | On, with the certificate **Let's Encrypt**                                                                    |
    | Middlewares | `<app>-headers`, `<app>-pack` and `<app>-plain`, in this order; `<app>` is the application name Dokploy shows |

    Dokploy writes the route of this domain, with the redirect from HTTP, into [docker-compose.dokploy.yml](docker-compose.dokploy.yml) at every deploy, so a change counts from the next one. That file alone starts nothing: [docker-compose.production.yml](docker-compose.production.yml) holds the services and the middlewares, and the command of step 4 reads both. Traefik also packs the pages, in Brotli with gzip for old browsers; the labels are meant for Traefik 3.8.3, so look at the version of an older server first.
3. On the server, make the network that the site shares with Traefik alone, and the volume of the database. `<app>` is the application name Dokploy shows. Both are made by hand, so that nothing Dokploy does with the service can remove the book:

    ```sh
    docker network create --attachable <app>
    docker network connect --gw-priority -1 <app> dokploy-traefik
    docker volume create <app>_postgres19_data
    ```

    A service whose book is still in the volume `iran-strategic-development-postgres19` follows **Move the database** below instead: an empty volume would start the site without its book. Never run `docker volume prune --all`, or Dokploy's clean-up of volumes, while the database is stopped; that removes the volume.

4. Under **Advanced**, set **Command** to [the command](#command). Leave **Randomize** off and the suffix empty. Dokploy writes the **Environment** tab to `docker/.env`.

5. Fill in the **Environment** tab. A deploy stops with a message when a value is missing.

    | Variable                 | Value                                                                                                            |
    | ------------------------ | ---------------------------------------------------------------------------------------------------------------- |
    | `BOOK_HOST`              | The public host name without `https://`, such as `book.example.org`                                              |
    | `BETTER_AUTH_SECRET`     | The output of `openssl rand -base64 48`; a new value logs everyone out                                           |
    | `POSTGRES_PASSWORD`      | The output of `openssl rand -hex 24`, for the owner of the database; the database keeps the first one            |
    | `SITE_DATABASE_PASSWORD` | The output of `openssl rand -hex 32`, for the site, which may only read and write rows; `migrate` sets it anew   |

    The contact form needs two more values, both optional: `EMAIL_FROM`, the sender on a domain that is verified at [Lettermint](https://app.lettermint.co), such as `Website <contact@example.org>`, and `LETTERMINT_PROJECT_TOKEN`, the key of the project there. See **Mail** below. Messages go to the address in `src/lib/site/contact.ts`, and a reply goes to the visitor. Without these values the page still works and asks visitors to write to that address themselves.

    Cloudflare's captcha, [Turnstile](https://developers.cloudflare.com/turnstile/), stands before the contact form and the login with two more values, both or neither: with only one the site does not start. Make a widget in mode **Managed** for the public host name.

    | Variable               | Value                       |
    | ---------------------- | --------------------------- |
    | `TURNSTILE_SITE_KEY`   | The site key of the widget  |
    | `TURNSTILE_SECRET_KEY` | The secret key of the widget |

    When Cloudflare cannot be asked about a token, the contact form sends nothing and names the address to write to, and the login goes on with its limits, so that no member is locked out. The log of `web` says when the secret key is wrong. A login that is refused for every member usually means another host name in the widget or a wrong site key; remove both values and deploy to get in.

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

**Behind Cloudflare:** the site reads the address of a visitor from `X-Forwarded-For` and steps back over one address of Cloudflare, whose ranges are in `src/server/clientAddressSource.ts`. Before the DNS record is proxied:

1. Let Traefik trust the forwarded headers of [Cloudflare's ranges](https://www.cloudflare.com/ips/) alone (`forwardedHeaders.trustedIPs` of its entry points). Without it, every visitor counts as one.
2. Set the encryption mode to **Full (strict)**, and check that the certificate still renews.
3. Turn off **Rocket Loader** and **Email Address Obfuscation**, which change pages or add scripts that the policy of the site refuses. **Web Analytics** may be on for the public pages: the policy allows its script.
4. Add no rule that caches pages. By itself Cloudflare keeps files by the ending of their name, such as scripts, styles, fonts and pictures, and every such file of this site is public. Never cache or challenge `/api/`, `/monitoring`, the login or a page of a member.

**Update:** every merge to `release` goes live by itself: the GitHub App tells Dokploy, when **Auto Deploy** is on. No SSH key and no webhook are needed. There are no versions, tags or releases. Texts change on the site and need no deploy. The site is briefly offline while its container is replaced. When the build or `migrate` fails, the old site keeps running, so a migration only adds: what is no longer used goes in a later release. There is no way back to an older version; a fault is repaired with the next one.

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

**Memory:** the site needs about 200 MB, and up to 1 GB while it typesets the whole book or highlights a search. Typst runs one at a time and gets at most 3 GB (`TYPST_MEMORY_KB` in `docker/web/Dockerfile`). A text that needs more is not typeset, while the site keeps running within its limit of 3584 MB. 1 GB is enough for about 1.5 MB of Markdown, so 3 GB leaves room for roughly 4.5 MB; when the book outgrows it, raise `TYPST_MEMORY_KB` and the memory limit of `web` in the compose file by the same amount. A search with more than 5,000 matches is not highlighted.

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

Only after "the copy is complete": merge, and check that the site shows the book. Then remove the old volume with `docker volume rm iran-strategic-development-postgres19`. Until then it stays as it was, and no container uses it, so let nothing clean up volumes. To go back, stop and remove the containers as above, revert the change that renamed the volume, put back the old command and empty the **Domains** tab; what was written after the move is only in the new volume.

**Restore a backup** only when the present book may go: this replaces all of it, with its history, the research and the accounts. Make a backup of the present state first.

```sh
docker exec -i "$database" pg_restore --username=postgres --dbname=iran_strategic_development --clean --if-exists --single-transaction < <file>
```

A backup holds no rights, so run the `migrate` step of the deploy command afterwards. It gives the site access to its tables again.
