# Family tree starter

A family history website, and the method for researching what goes on it. You
work with an AI agent: it searches archives, records what it finds with a source
for every fact, and publishes the site.

- **The site** shows a tree, a timeline and a map, in Hebrew and English. It has
  no login, no database and no server: it is built from one file,
  `content/family.json`, plus the scans in `content/media/`.
- **The research guide** in `docs/` holds the rules, techniques and archives
  that worked on a real family tree, mostly Jewish families from Poland,
  Lithuania, Iran, Yemen, Egypt and Ottoman and Mandatory Palestine.

**[See the example site](https://jonshamir.github.io/gentree-starter/)**

The family in the repository now, the Karmis of Haifa, is **fictional**. It is
there so you can see what a full tree looks like. One command replaces it with
yours.

## Start here

1. Make your own copy: **Use this template → Create a new repository**. Don't
   fork it.
2. Point your agent at your copy and say:
   > Read AGENTS.md and docs/01-setup.md, then help me set up my family tree.

[docs/01-setup.md](docs/01-setup.md) has every step, including the ones only you
can do on GitHub.

> **Before you add real people:** on GitHub's free plan, a GitHub Pages site
> needs a public repository. Everything you commit can then be read by anyone,
> including older versions of files you later delete. See "Who can see it" in
> the setup guide.

## What's inside

| Path                  | What                                                         |
| --------------------- | ------------------------------------------------------------ |
| `AGENTS.md`           | The rules your agent follows. `CLAUDE.md` points to it.      |
| `content/family.json` | The family: people, families, events, places, sources, media |
| `content/media/`      | Photos and scans of original documents                       |
| `docs/`               | Setup, the data format, research rules, methods and archives |
| `research/`           | Working notes: status, search log, letters to archives       |
| `client/`             | The website (React, TypeScript, Vite)                        |
| `shared/family/`      | The data's types and its checks                              |
| `scripts/`            | `content:check` and `new-tree`                               |

## The guides

1. [Setup and publishing](docs/01-setup.md)
2. [The family data](docs/02-family-data.md)
3. [Research rules](docs/03-research-rules.md)
4. [Research methods](docs/04-research-methods.md)
5. [Archives and databases](docs/05-sources.md)

## Commands

You need [Node.js](https://nodejs.org) 24 or newer. Run `npm install` once.

| Command                 | What it does                                              |
| ----------------------- | --------------------------------------------------------- |
| `npm run dev`           | Runs the site at http://localhost:3000                    |
| `npm run content:check` | Checks `family.json`. Also runs before every build.       |
| `npm run new-tree`      | Replaces the demo family with yours (see the setup guide) |
| `npm run preview`       | Builds the site and serves the built version              |
| `npm test`              | Runs the tests                                            |
| `npm run typecheck`     | Checks the types                                          |
| `npm run lint`          | Looks for likely bugs                                     |
| `npm run format`        | Tidies the formatting                                     |

## License

The code, the guides and the demo family are under the [MIT license](LICENSE).
The fonts have their own, the
[SIL Open Font License](client/public/fonts/LICENSES.md). The family data,
photos and scans you add to your copy are yours, and the MIT license doesn't
cover them. Say so in your copy if it is public.
