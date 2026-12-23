# 1. Setup and publishing

Steps marked **You** need your own account or decision. Your agent can do the
rest.

## 1. Make your copy (You)

On GitHub, open the starter repository and choose **Use this template → Create a
new repository**. Give it a short name, such as `levi-family`: it becomes part
of the site's address.

Use the template, not a fork. A template copy is fully yours, starts with a
clean history, and you choose who sees it.

## 2. Who can see it (You)

| Your GitHub plan | Repository               | Site                       |
| ---------------- | ------------------------ | -------------------------- |
| Free             | Must be public for Pages | Anyone with the link       |
| Pro or higher    | Can stay private         | Still anyone with the link |

In a public repository, people can read `family.json`, every scan, the notes in
`research/`, and all earlier versions of each. Deleting something later does not
remove it from the history. So decide before adding real data:

- **Living people.** The careful choice is a name and family links only, with no
  birth date, address or documents, unless the person agrees. The `living` field
  is a note for editors: **the site hides nothing because of it**.
- **Sensitive facts.** Causes of death, health, adoption, ID numbers.
- **Private notes.** With a public repository, keep unproven leads about living
  people, letters and family conversations out of `research/`. Put them in the
  files of your Claude project instead, or in a second, private repository.

A good order is to start with a private repository, research there, and make it
public only when you are happy with what it holds. The site asks search engines
not to list it, but that is a request, not a lock.

Tell your agent what you decided. It goes in `research/STATUS.md`.

## 3. Connect your agent (You)

**Recommended: a Claude project.** Research takes many sessions, and a project
keeps its memory, files and instructions between them.

1. At [claude.ai/code](https://claude.ai/code), open **Projects** and create
   one. Connect GitHub when asked, and add your new repository.
2. In **Project settings → General → Project instructions**, paste the text
   below.
3. Upload what you already have: a GEDCOM export, scans, photos, notes from
   relatives.

```text
This project researches my family and publishes the tree from my repository.
Follow AGENTS.md in the repository, and docs/03-research-rules.md for research.
Start each task by reading research/STATUS.md, and update it when you finish.
When research confirms something new, open a pull request adding it to
content/family.json, with an image of the original document when there is one.
Ask me before merging, because main goes live.
```

You don't need to upload the guides: every session reads the repository.

Projects are in beta and may not be on your account yet. **Claude Code** on its
own works too, on the web, in the desktop app or in a terminal: open the
repository and start. Other coding agents can also follow `AGENTS.md`.

Two optional extras help a lot with research:

- **Claude in Chrome**, so the agent can use archives that block automated
  downloads, with you signed in and ticking any CAPTCHA.
- **Network access.** A cloud session reaches only an approved list of sites.
  When an archive is refused, add its domain to the environment's allowed list.

## 4. Turn on publishing (You)

In your repository: **Settings → Pages → Build and deployment → Source: GitHub
Actions**.

Creating the copy already started one run, which fails if Pages was not on yet.
Open **Actions**, pick that run, and choose **Re-run all jobs**. After a few
minutes the demo family is at:

```text
https://YOUR-NAME.github.io/YOUR-REPOSITORY/
```

From here on, every push to `main` is checked and then published
(`.github/workflows/ci.yml`). If a check fails, the old version stays up.

## 5. Replace the demo with your family

Look around the demo first. Then:

```bash
npm install
npm run new-tree -- --given Dana --surname Levi --sex F --he "דנה לוי"
npm run content:check
```

This deletes the demo's people and images and starts a tree with one person at
its centre. `--he` is optional. The command refuses to run once the demo is
gone, so it can't wipe a real tree.

**If you have a tree elsewhere** (Geni, MyHeritage, Ancestry), export it as
GEDCOM and give the file to your agent. "Importing a GEDCOM" in
[the family data guide](02-family-data.md) says how to bring it in. Don't commit
the GEDCOM: it usually holds living people's details.

**If you don't**, tell your agent what you know: you, your parents, your
grandparents, and roughly where and when. That is enough to begin.

## 6. Make it yours

- **Language.** The site opens in Hebrew, with a switch to English. To open in
  English, set `LANG` in `client/lib/config.ts`, and `lang` and `dir` in
  `client/index.html`.
- **Name.** The browser tab's title is in `client/index.html`, and `APP_NAME` is
  in `client/lib/config.ts`.
- **Colours and icons.** `client/styles/tokens.css` and `client/public/icons/`.

## If something goes wrong

| What you see                       | Usual cause                                               |
| ---------------------------------- | --------------------------------------------------------- |
| "Get Pages site failed" in the run | Step 4 isn't done, or a private repository on a Free plan |
| The run fails at `content:check`   | A mistake in `family.json`; the log names the entry       |
| The page is blank, assets give 404 | Built without the base path; publish through the workflow |
| A photo is missing                 | The file name in `media` differs, often in upper case     |

## Next

[2. The family data](02-family-data.md)
