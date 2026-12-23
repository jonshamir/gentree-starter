# AGENTS.md

A family history website built from one data file, and the research that fills
it. The owner is a person researching their own family, and may not be a
programmer: explain steps plainly, and do the technical ones yourself.

## First session

If `content/family.json` has `meta.demo: true`, this copy still holds the
fictional Karmi family. Follow `docs/01-setup.md` with the owner before any
research. Never mix real people into the demo.

## Every session

1. Read `research/STATUS.md`: where things stand and what is open.
2. Before searching, read `docs/03-research-rules.md`, and the part of
   `docs/05-sources.md` that covers the archive. Check `research/log/` so a
   search isn't repeated.
3. When you finish, update `research/STATUS.md`, and log the searches, the empty
   ones too. The next session knows only what is written here.

## The rules that matter most

The full list is in `docs/03-research-rules.md`.

- Every fact has a source and a confidence. A matching name is a lead, not a
  fact: leads go in `research/`, not in `family.json`.
- When a fact comes from an original document, add an image of the document and
  link it to its people and its event. Never add screenshots of websites or
  search results; cite those as sources.
- Look for photos of people too, and link each to its person and event.
- Never solve a CAPTCHA, create an account, type a password, pay, or send a
  message or request in the owner's name. Prepare it and hand it over.
- Never put email addresses, phone numbers of living people, passwords or
  private messages in this repository. Follow the owner's decision about living
  people, recorded in `research/STATUS.md`.

## Changing the data

`content/family.json` is the only source of truth. `docs/02-family-data.md`
explains every part of it. To change it:

1. Work on a branch, not on `main`.
2. Links go both ways: an event is listed on its people, and its people on the
   event. The same goes for families.
3. Run `npm run content:check`. Fix every error, and every warning you caused.
4. Commit, push, and open a pull request that says what was added and from which
   source. Every push to `main` goes live, so merge only when the owner has said
   yes, or has told you to merge on your own.

## Code

- `client/` is the site. `components/` has the shared UI pieces, `features/` has
  the tree, timeline, map and search, and `pages/` has the screens.
- `shared/family/` has the data's types (`types.ts`), schema (`schema.ts`) and
  checks (`validate.ts`). A new field goes in both `types.ts` and `schema.ts`.
- `shared/family/testdata/karmi.json` is the demo family again, for the tests.
  Leave it when the demo is replaced.
- The site is static files on GitHub Pages, in a subfolder of the domain. Write
  asset addresses so Vite can add the base path; use `BASE_PATH` from
  `client/lib/config.ts` in code.
- Never write `left` or `right` in CSS where `inline-start` and `inline-end`
  would do: the site runs right-to-left in Hebrew.
- Ask before adding a framework or a big library.

Before opening a pull request that changes code:

```bash
npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
```
