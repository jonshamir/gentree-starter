import type { ContentIssue, FamilyData } from "./types";

// Plain lookup, but a key like "constructor" must not find Object.prototype.
const own = <T>(table: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined;

/** Checks that every id reference resolves and that links agree both ways. */
export function validateFamily(data: FamilyData): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const err = (path: string, message: string) =>
    issues.push({ severity: "error", path, message });
  const warn = (path: string, message: string) =>
    issues.push({ severity: "warning", path, message });

  const ref = (
    table: keyof Omit<FamilyData, "meta">,
    value: string,
    path: string,
  ) => {
    if (!Object.hasOwn(data[table], value))
      err(path, `${table} has no "${value}"`);
  };
  const refs = (
    table: keyof Omit<FamilyData, "meta">,
    values: string[],
    path: string,
  ) => values.forEach((v, i) => ref(table, v, `${path}[${i}]`));

  if (!(data.meta.root_person in data.people)) {
    err("meta.root_person", `people has no "${data.meta.root_person}"`);
  }

  for (const [pid, p] of Object.entries(data.people)) {
    const base = `people.${pid}`;
    p.parent_families.forEach((pf, i) => {
      ref("families", pf.family, `${base}.parent_families[${i}].family`);
      const fam = own(data.families, pf.family);
      if (fam && !fam.children.some((c) => c.id === pid)) {
        warn(
          `${base}.parent_families[${i}].family`,
          `family "${pf.family}" does not list "${pid}" as a child`,
        );
      }
    });
    p.spouse_families.forEach((fid, i) => {
      ref("families", fid, `${base}.spouse_families[${i}]`);
      const fam = own(data.families, fid);
      if (fam && !fam.partners.includes(pid)) {
        warn(
          `${base}.spouse_families[${i}]`,
          `family "${fid}" does not list "${pid}" as a partner`,
        );
      }
    });
    refs("events", p.events, `${base}.events`);
    refs("sources", p.sources, `${base}.sources`);
    p.links.forEach((l, i) => {
      if (l.source) ref("sources", l.source, `${base}.links[${i}].source`);
    });
    for (const eid of p.events) {
      const ev = own(data.events, eid);
      if (ev && !ev.participants.some((x) => x.person === pid)) {
        warn(`${base}.events`, `event "${eid}" does not list "${pid}"`);
      }
    }
    if (p.portrait !== null) {
      const m = own(data.media, p.portrait);
      if (!m) err(`${base}.portrait`, `media has no "${p.portrait}"`);
      else if (!m.people.includes(pid)) {
        err(
          `${base}.portrait`,
          `media "${p.portrait}" does not depict "${pid}"`,
        );
      }
    }
  }

  for (const [fid, f] of Object.entries(data.families)) {
    const base = `families.${fid}`;
    if (f.partners.length > 2) err(`${base}.partners`, "more than 2 partners");
    f.partners.forEach((pid, i) => {
      ref("people", pid, `${base}.partners[${i}]`);
      const p = own(data.people, pid);
      if (p && !p.spouse_families.includes(fid)) {
        warn(
          `${base}.partners[${i}]`,
          `"${pid}" does not list family "${fid}"`,
        );
      }
    });
    f.children.forEach((c, i) => {
      ref("people", c.id, `${base}.children[${i}].id`);
      const p = own(data.people, c.id);
      if (p && !p.parent_families.some((pf) => pf.family === fid)) {
        warn(
          `${base}.children[${i}].id`,
          `"${c.id}" does not list parent family "${fid}"`,
        );
      }
    });
    refs("events", f.events, `${base}.events`);
    refs("sources", f.sources, `${base}.sources`);
  }

  for (const [eid, e] of Object.entries(data.events)) {
    const base = `events.${eid}`;
    e.participants.forEach((x, i) => {
      ref("people", x.person, `${base}.participants[${i}].person`);
      const p = own(data.people, x.person);
      if (p && !p.events.includes(eid)) {
        warn(
          `${base}.participants[${i}].person`,
          `"${x.person}" does not list event "${eid}"`,
        );
      }
    });
    if (e.place) ref("places", e.place, `${base}.place`);
    if (e.family) ref("families", e.family, `${base}.family`);
    refs("sources", e.sources, `${base}.sources`);
    if (e.burial) {
      if (e.type !== "death")
        err(`${base}.burial`, "burial on a non-death event");
      if (e.burial.place) ref("places", e.burial.place, `${base}.burial.place`);
      refs("sources", e.burial.sources, `${base}.burial.sources`);
      const died = e.date?.sort;
      const buried = e.burial.date?.sort;
      if (
        died &&
        buried &&
        e.date?.precision === "day" &&
        e.burial.date?.precision === "day"
      ) {
        if (buried < died) warn(`${base}.burial.date`, "burial before death");
        else if (daysBetween(died, buried) > 31)
          warn(
            `${base}.burial.date`,
            "burial over a month after death; a reburial is its own event",
          );
      }
    }
  }

  for (const [plid, pl] of Object.entries(data.places)) {
    if (pl.parent) ref("places", pl.parent, `places.${plid}.parent`);
  }

  const files = new Map<string, string>();
  for (const [mid, m] of Object.entries(data.media)) {
    const base = `media.${mid}`;
    refs("people", m.people, `${base}.people`);
    refs("events", m.events, `${base}.events`);
    refs("places", m.places, `${base}.places`);
    refs("sources", m.sources, `${base}.sources`);
    const other = files.get(m.file);
    if (other) err(`${base}.file`, `duplicate file, also used by "${other}"`);
    else files.set(m.file, mid);
  }

  return issues;
}

/** Days between two YYYYMMDD sort keys. */
function daysBetween(a: number, b: number): number {
  const day = (n: number) =>
    Date.UTC(Math.floor(n / 10000), (Math.floor(n / 100) % 100) - 1, n % 100);
  return (day(b) - day(a)) / 86_400_000;
}
