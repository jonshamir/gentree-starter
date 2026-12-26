# 2. The family data

The whole site is built from one file: `content/family.json`. You or your agent
edit it directly. Nothing else is a source of truth.

In a new copy the family in it is fictional. See "What's in the demo" at the
end. The examples on this page come from it.

## Where things live

| What                  | Where                                                   |
| --------------------- | ------------------------------------------------------- |
| The data              | `content/family.json`                                   |
| Images and scans      | `content/media/`                                        |
| The types of the data | `shared/family/types.ts`                                |
| The checks            | `shared/family/validate.ts`, `scripts/check-content.ts` |

`family.json` has seven top-level parts: `meta`, `people`, `families`, `events`,
`places`, `sources` and `media`. Everything points at everything else by id, for
example a person lists the ids of their events.

## The seven parts

- **`meta`**: the title, the `root_person` at the centre of the tree, the event
  types with their labels, and `open_questions`. `demo: true` shows the "Demo"
  badge.
- **`people`**: names in both languages, name parts, life years, confidence, and
  the ids of their events, families, portrait and sources.
- **`families`**: up to two partners and their children. Marriages are events.
- **`events`**: anything that happened at a date or a place. Types: birth,
  death, marriage, immigration, migration, residence, name_change, military,
  education, career, award, imprisonment, publication, travel, census,
  naturalization, other.
- **`places`**: coordinates, both names, today's country, and who ruled the
  place until which year.
- **`sources`**: what the facts rest on. Give each a short id and never reuse
  it.
- **`media`**: photos and scans, linked to people, events, places and sources.

Three fields carry the research:

- **`confidence`** is on people, events and burials. `high`: an original record,
  or several independent sources. `medium`: one decent source, or an index line.
  `low`: a single weak source, or an inference. The timeline shows low events in
  italics.
- **`research_note`** and **`research_notes`** say what conflicts, what was
  inferred and why. Everyone can read them on the site.
- **`status: "challenged"`** on a parent link, and `alternative: true` on an
  event, keep a competing claim without treating it as true.

Dates have a fixed shape. `text` is as recorded; `sort` is `YYYYMMDD` with zeros
for what is unknown:

```json
{
  "text": "ABT 1851",
  "start": "1851",
  "end": "1851",
  "precision": "year",
  "approximate": true,
  "sort": 18510000
}
```

## Adding a person

1. Copy an existing entry in `people` and give it a new id (lowercase, no
   spaces, like `luna`).
2. Fill in `name`, `names_en`, `sex`, `lifespan` and `generation`.
3. Link them in. A child goes in the parents' family under `children`, and the
   family id goes in the child's `parent_families`. A spouse family id goes in
   `spouse_families`.

## Adding an event

Add an entry to `events` with a new id, then add that id to the `events` list of
every person who took part. Use `place` to point at an entry in `places`.

## Deaths and burials

A burial is not an event of its own. It goes in the `burial` field of the
person's death event (only death events may have one):

```json
"burial": {
  "date": { "text": "17 NOV 2009", "start": "2009-11-17", ... },
  "hebrew_date": "30 Cheshvan 5770",
  "place": "haifa_cem",
  "place_note": null,
  "research_note": "Gravestone unveiled 17 Dec 2009.",
  "sources": ["graves"],
  "confidence": "medium"
}
```

- The burial keeps its own `sources` and `confidence`. Cite a source there when
  it names only the grave (a cemetery register, a gravestone with no death
  date), and on the death event when it names the death. A source that gives
  both goes in both lists.
- `date` is the funeral. Put an unveiling or a grave's section and row in
  `research_note`.
- If only the burial is known, add a death event with `date: null` and put the
  burial on it. The timeline places it at the burial date.
- A gravestone or a burial record links to the death event in its media
  `events`.
- A reburial years later is its own event: type `other`, titled "Reburial" /
  "קבורה מחדש", at its own date and cemetery. `content:check` warns when a
  burial is dated more than a month after the death.

## How events show on the timeline and the map

The timeline is one person's: whoever was selected last on the tree, or the root
when nobody is. At its top are their portrait, names, years, birthplace,
occupation, and their parents, siblings, spouses and children by first name
(with "Spouse" or "Sister" when there is only one), and a strip of their media
that no row below shows. Below that are their own events. Mixed in with those
are their children's births, marriages and deaths, up to the person's death.
These show as "Son Dan born", "Daughter Miriam married" and so on, using the
relative's `sex`.

The map shows the same person: a pin for each place in their timeline, and a
line through their own moves. Places that come only from relatives' events are
drawn lighter. Pins that would overlap at the current zoom become one marker,
labelled like "Jerusalem +3", and its card lists the events of every place in
it.

- **Dates** show at the precision recorded. The year leads the title ("1934", or
  "1936–1949" for a `range`; `approximate` adds "c."), and the day and month go
  on the line below it without the year ("15 Jul", "Jul"). Events with no date
  go last, under "Undated".
- **Titles** come from `title`, or else from the type's label in
  `meta.event_type_labels`.
- **Alternatives.** An event with `alternative: true` is listed under the main
  event of the same type and subjects, as "or …". If there is no main event, it
  shows on its own, muted.
- **Places.** A pin goes on the map for each `place`. A place with
  `precision: "country"` is drawn as a hollow ring. An event with only a
  `place_note` is listed on the timeline but gets no pin. When `historical` is
  set, the timeline names who ruled the place at the event's date ("Ottoman
  Empire").
- **Movement lines** join a person's birth, migrations, immigrations, residences
  and death, in date order. Only dated events count, and only at places known to
  the town. Alternatives are left out, and so is the burial place.
- **Burials** show as a line under the death row's date: "Buried 18 Nov 2009 ·
  Haifa cemetery". The cemetery gets its own pin, listed under the death.
- `confidence: "low"` shows the title in italics. `research_note` sits behind
  "Research notes".
- **Scans.** A media item that lists an event in `events` shows as a small tile
  on that event's row, on relatives' rows too, at most two per row. Clicking a
  tile opens it full size. Anything else (and a third scan on one row) goes in
  the strip at the top.

## Marking how a marriage ended

Set `ended` on a family to `"divorce"`, `"separation"` or `"death"`. The tree
draws a dashed line for a divorce or separation and a solid one otherwise, so
leave `ended` out when the marriage did not end or you don't know.

## Adding a scan or photo

1. Put the file in `content/media/`. Keep the name short and plain.
2. Add an entry to `media`. Set `file` to the file name, `kind` to one of
   `portrait`, `photo`, `document`, `clipping` or `gravestone`, and list the
   `people` it shows.
3. To show it on the timeline row of the event it supports, list the event id in
   its `events`.
4. To use it as someone's portrait, set their `portrait` to the media id. The
   person must be in that media's `people`.
5. Fill in `credit` (archive and reference) and `page` (the web page it came
   from), so anyone can find the original again.
6. Commit and push. The build picks up every file in `content/media/` by itself.

Add images of original documents: certificates, register pages, passenger lists,
gravestones, newspaper pages, letters, photos. Don't add screenshots of websites
or search results; cite those as sources. Keep images to about 2000 pixels on
the long side: a GitHub Pages site can be up to 1 GB.

## Importing a GEDCOM

For the agent. GEDCOM is the format other family tree sites export.

1. Read the file from outside the repository, and don't commit it. Write a small
   one-off script; don't retype people by hand.
2. Each `INDI` becomes a person, each `FAM` a family. Make readable ids, such as
   `luna`, and add a surname when two people share a name. Keep Geni's profile
   numbers in `geni_profile_ids`.
3. `BIRT`, `DEAT`, `MARR`, `IMMI`, `RESI` and `OCCU` become events, or the
   `occupation` field. Fold `BURI` into the death event's `burial`.
4. Give the export itself one source, and mark what rests on it alone `medium`
   or `low`. An online tree is a claim, not a record.
5. Merge places that are spelled several ways, and look up coordinates once.
6. Before importing living people, apply the owner's decision about them.
7. Compare the counts of people and families with the file, run
   `npm run content:check`, and list for the owner anything skipped.

If you import a newer export later, match people and events by content, not by
id: many tools renumber on every export. What is already in `family.json`, with
its notes, wins over the export.

## Checking your work

```bash
npm run content:check
```

It checks that the file has the right shape, that every id points at something
that exists, and that every `media.file` is really in `content/media/`. Errors
stop the build, and so does `npm run build`. Warnings are printed but don't.

## Hebrew names

A Hebrew name comes from a source first: a gravestone, a record, or the family.
Where there is none, write the usual Hebrew spelling of the name, following the
spellings already in the tree, and ask the owner only when it is really unclear.
A name from a source found later always wins.

Where `name.he` is `null`, the site shows the English name instead and marks it
as a fallback. So a tree without Hebrew works too: leave them all `null`, and
open the site in English (see the setup guide).

## Short names

Zoomed all the way out, each tree card shows only a first name. The site guesses
it from the full name:

- In English, a nickname in brackets in `names_en.given` wins only if the
  person's Hebrew name has a nickname bracket too, so "Shmuel (Sami)" with
  "שמואל (סמי) בצרי" shows "Sami". An English bracket is often another name, as
  in "Naim (Norman)", so without a Hebrew nickname the card shows the first word
  outside brackets. A bracket followed only by other brackets is not a nickname.
  A name that starts with a bracket shows the full name.
- In Hebrew, a bracketed part of `name.he` wins if it isn't the last word, so
  "שמואל (סמי) בצרי" shows "סמי". A bracket at the end is a surname or a title,
  as in "אלגרה נחמיאס (כרמי)", so that card shows "אלגרה". Otherwise it is the
  first word, skipping a leading "רבי" or "הרב".

Where the guess is wrong, add `short_name` to the person. It wins over both
rules. Add it when a family nickname differs from the written name: Zvi (Hersch)
would otherwise show as Hersch. Strings must not be empty.

```json
"short_name": { "he": "סמי", "en": "Sami" }
```

Set `he` to `null` to keep the Hebrew guess and override only the English. The
Hebrew follows the same rule as `name.he`: from a source, or else a rendering.

## Closing a line of ancestors

The tree always draws every direct ancestor of the person at its centre. Each of
those cards with known parents carries a small round badge on the edge that
faces the parents. Click it to hide everything above that person, and click
again to show it. Closed, the badge shows how many ancestors it hides (`+12`);
open, it shows `−`, and only while the card is under the pointer, selected or
focused.

The centre person's spouse gets the same badge. When the root person (Maya) is
in the centre, it starts open, so the opening view shows Itamar's family above
him as well as Maya's above her. For anyone else in the centre it starts closed.
Only the spouse of the latest marriage has the badge.

The badges reset when the tree moves to a new centre, and the back button brings
them back. A name clicked in the timeline opens whichever badges stand in its
way.

## Showing and hiding children

The person at the tree's centre starts with every spouse and child shown, from
all their marriages. The badge between two partners hides that marriage's
children (`−`) and shows them again (`+2`).

Anyone else whose children aren't drawn carries a badge with their number on the
edge of the card that faces the children. Click it to open their spouses and
children together. On a spouse with children from another marriage, it moves the
tree's centre to them instead, because the tree can't draw a spouse's other
marriages beside them.

These badges reset when the tree moves to a new centre, and the back button
brings them back.

## What's in the demo

- **People.** Maya Karmi is the root. Her father's side comes from Bukovina (the
  Weintraubs, who became Karmi) and Salonica (Nahmias); her mother's from
  Baghdad (Basri) and Hesse (Lindauer). Her husband Itamar's families are from
  Essaouira (Abecassis) and Trieste (Finzi). Branches lead to New York, São
  Paulo, Paris, Bombay and London.
- **Edge cases on purpose.** A divorce and a second marriage (Yigal), a wife
  whose name is lost (Yehoshua's first), two claimed birth years (Leib,
  Allegra), a parent link nobody accepts (Baruch), a changed surname (Zvi) and
  approximate dates.
- **Images.** The portraits and scenes are drawn, not photographed. The
  documents, clippings and gravestones each say "DEMO" at the bottom.
- **Sources.** All invented. Their `note` says so.

## Next

[3. Research rules](03-research-rules.md)
