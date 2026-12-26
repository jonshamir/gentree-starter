import type { Id } from "@shared/family/types";
import {
  ancestorCount,
  mainSpouseOf,
  spouseIn,
  type TreeGraph,
  type TreeUnion,
} from "./graph";

// The hourglass layout from the tree-view brief, §5. It works on two abstract
// axes: the cross axis (position within a generation, + is the paternal side)
// and the generation index (focus 0, parents -1, children +1). Orientation and
// language are applied afterwards.

export type Metrics = {
  cardCross: number; // CW
  gap: number; // GAP: between siblings
  coupleGap: number; // CG
  familyGap: number; // FG: between people of one generation who aren't siblings
};
// CS = cardCross + coupleGap
export const BADGE = 22; // union badge diameter, px
export type TreeIntents = {
  focus: Id;
  open: ReadonlySet<Id>; // unions whose children are shown
  openMarriages: ReadonlySet<Id>; // people whose other marriages are shown
  /**
   * People whose ancestors are the other way from their default (see
   * `ancestorsShown`).
   */
  toggledAncestors?: ReadonlySet<Id>;
};

/**
 * Whether the focus's main spouse's ancestors show before any toggle: only
 * when the focus is the tree's root, so the opening view shows both families.
 */
export function spouseAncestorsByDefault(graph: TreeGraph, focus: Id) {
  return focus === graph.root;
}

/**
 * Whether the tree draws `id`'s ancestors: the focus's line by default, and
 * its spouse's when `spouseDefault` says so; a toggle turns either around.
 */
export function ancestorsShown(
  intents: TreeIntents,
  id: Id,
  isSpouse: boolean,
  spouseDefault = false,
): boolean {
  const toggled = intents.toggledAncestors?.has(id) ?? false;
  return isSpouse ? toggled !== spouseDefault : !toggled;
}
export type PersonItem = {
  kind: "person";
  key: string; // "p:<id>", or "g:<id>@<n>" for a ghost (n = order of appearance)
  id: Id;
  x: number; // cross axis, px; + is the paternal side
  g: number; // generation: focus 0, parents -1, children +1
  origin: string | null; // key of the item this one grows out of
  ghost: boolean;
  more: number; // other marriages hidden behind the marker (0 = no marker)
  moreOpen: boolean;
  dir: 1 | -1; // the card's free side on the cross axis, where its other marriages open
  ancestors: number; // direct ancestors behind the card's ancestors toggle (0 = no toggle)
  ancestorsOpen: boolean;
  /** Children of this person's marriages that aren't drawn anywhere. */
  hiddenKids: number;
};
export type UnionItem = {
  kind: "union";
  key: string; // "u:<id>", or "ug:<id>@<n>" for a ghost union
  id: Id;
  x: number;
  g: number; // the partners' generation
  origin: string | null;
  ghost: boolean;
  count: number; // children this badge can show or hide (0 = no badge)
  open: boolean;
  bus: number; // where the child connector turns, as a fraction of the row gap: 0.5 or 0.38
  ended: boolean;
  partnerKeys: string[]; // item keys of the partner cards drawn for this union
  childKeys: string[]; // item keys of the child cards hanging from it
};
export type LayoutItem = PersonItem | UnionItem;

type Dir = 1 | -1;
type Contour = Map<number, number>;
/** An opened other marriage whose children the caller places, one row down. */
type Pending = { union: TreeUnion; item: UnionItem };
/** Placed items plus a per-generation contour (min and max on the cross axis). */
type Block = {
  items: LayoutItem[];
  lo: Contour;
  hi: Contour;
  pend: Pending[];
  self: string; // key of the block's own person
};
type DescBlock = Block & {
  dir: Dir;
  more: number;
  moreOpen: boolean;
};
/** Whether an id is drawn for real or as a ghost, and its item key. */
type Claim = { key: string; ghost: boolean };
/**
 * The siblings beside one person of the lineage (and its parents' children
 * from other marriages), each with their own family. Placed last, outward
 * from `anchor`, once everything else is in place.
 */
type SibGroup = {
  anchor: PersonItem;
  dir: Dir;
  g: number;
  blocks: DescBlock[];
  walls: Id[]; // the parent unions below that split the tree on the `dir` side (see `Walls`)
};
/**
 * For a person of the lineage, the parent unions below, nearest first, whose
 * two halves lie either side of it on each side of the cross axis: across
 * such a union, everything belongs to the other half, which can move away.
 */
type Walls = { lo: Id[]; hi: Id[] };
/** A marriage's spouse card (if known) and union badge, built before they are positioned. */
type Wed = { spouse: PersonItem | null; item: UnionItem; open: boolean };

const blk = (self: string): Block => ({
  items: [],
  lo: new Map(),
  hi: new Map(),
  pend: [],
  self,
});

function ext(T: Block, g: number, a: number, b: number): void {
  const lo = T.lo.get(g);
  const hi = T.hi.get(g);
  T.lo.set(g, lo === undefined ? a : Math.min(lo, a));
  T.hi.set(g, hi === undefined ? b : Math.max(hi, b));
}

/** Moves S's items by dx into T. S is consumed: its items are shifted in place. */
function merge(T: Block, S: Block, dx: number): void {
  for (const it of S.items) {
    it.x += dx;
    T.items.push(it);
  }
  for (const [g, lo] of S.lo) ext(T, g, lo + dx, (S.hi.get(g) ?? lo) + dx);
}

function own<T>(rec: Record<Id, T>, id: Id | null | undefined): T | undefined {
  return id != null && Object.hasOwn(rec, id) ? rec[id] : undefined;
}

export function layoutTree(
  graph: TreeGraph,
  intents: TreeIntents,
  m: Metrics,
): LayoutItem[] {
  // A sibling family that runs into the other half of the tree asks the
  // union between the halves for more room; lay out again until none asks.
  const extra = new Map<Id, number>();
  for (let i = 0; i < 24; i++) {
    const { items, demand } = layoutOnce(graph, intents, m, extra, true);
    if (!demand.size) return countHiddenKids(graph, items);
    for (const [w, d] of demand) extra.set(w, (extra.get(w) ?? 0) + d);
  }
  // Out of tries: siblings that don't fit skip ahead to the next free spot.
  return countHiddenKids(
    graph,
    layoutOnce(graph, intents, m, extra, false).items,
  );
}

/**
 * Notes on each real card how many children the person has in marriages that
 * aren't drawn, so have no badge to open them.
 */
function countHiddenKids(graph: TreeGraph, items: LayoutItem[]): LayoutItem[] {
  const drawn = new Set(
    items.flatMap((it) => (it.kind === "union" ? [it.id] : [])),
  );
  for (const it of items)
    if (it.kind === "person" && !it.ghost)
      for (const uid of own(graph.unionsOf, it.id) ?? [])
        if (!drawn.has(uid))
          it.hiddenKids += own(graph.unions, uid)?.kids.length ?? 0;
  return items;
}

function layoutOnce(
  graph: TreeGraph,
  intents: TreeIntents,
  m: Metrics,
  extra: ReadonlyMap<Id, number>,
  widen: boolean,
): { items: LayoutItem[]; demand: Map<Id, number> } {
  const CW = m.cardCross;
  const GAP = m.gap;
  const FG = m.familyGap;
  const CS = CW + m.coupleGap;
  const focus = intents.focus;

  const unionOf = (id: Id | null | undefined): TreeUnion | null =>
    own(graph.unions, id) ?? null;
  const parentOf = (id: Id): TreeUnion | null =>
    unionOf(own(graph.parentUnion, id));
  const unionsOf = (id: Id): TreeUnion[] =>
    (own(graph.unionsOf, id) ?? [])
      .map(unionOf)
      .filter((u): u is TreeUnion => u !== null);

  // The focus, its direct ancestors and the unions that produced them are
  // reserved for the ancestor side: only their lineage placement (in `tower`)
  // draws them for real, the first time it reaches them. As a sibling, spouse
  // or descendant they are always ghosts, so whatever is placed first, the
  // ancestor side claims them.
  // A person whose ancestors are closed reserves nothing above them.
  const reserved = new Set<Id>();
  const reservedU = new Set<Id>();
  const spouseOpen = spouseAncestorsByDefault(graph, focus);
  const reserve = (start: Id) => {
    reserved.add(start);
    for (const queue = [start]; queue.length;) {
      const x = queue.shift() as Id;
      const pu = ancestorsShown(intents, x, x === lineSpouse, spouseOpen)
        ? parentOf(x)
        : null;
      if (!pu) continue;
      reservedU.add(pu.id);
      for (const p of [pu.a, pu.b])
        if (p !== null && !reserved.has(p)) {
          reserved.add(p);
          queue.push(p);
        }
    }
  };
  // The focus's main spouse, when their ancestors are shown: the couple then
  // stands like a parents' union, the focus's family on one side and the
  // spouse's on the other.
  let lineSpouse: Id | null = null;
  reserve(focus);
  const spouse = mainSpouseOf(graph, focus);
  if (
    spouse !== null &&
    !reserved.has(spouse) &&
    parentOf(spouse) &&
    ancestorsShown(intents, spouse, true, spouseOpen)
  ) {
    lineSpouse = spouse;
    reserve(spouse);
  }
  /** The couple's union and its children, which move to the couple's middle. */
  const coupleItems: LayoutItem[] = [];

  // Cousins who married, related on their facing sides: the husband's
  // innermost line (his mother, her mother, ...) and the wife's (her father,
  // his father, ...) reach a pair of siblings. Those two end up side by side
  // in their generation, so the second one hangs from the couple the first
  // one already drew, instead of drawing that couple again as ghosts. Found
  // from the family alone, so opening and closing never changes it.
  const attach = new Map<Id, Id>(); // the second sibling -> the shared parent union
  const attachedTo = new Map<Id, Set<Id>>(); // the shared union -> those siblings
  for (const uid of reservedU) {
    const u = unionOf(uid);
    if (!u) continue;
    let m = u.a === null ? null : (parentOf(u.a)?.b ?? null);
    let f = u.b === null ? null : (parentOf(u.b)?.a ?? null);
    while (m !== null && f !== null) {
      const pm = parentOf(m);
      const pf = parentOf(f);
      if (!pm || !pf) break;
      if (pm.id === pf.id) {
        if (!attach.has(f)) {
          attach.set(f, pm.id);
          attachedTo.set(pm.id, (attachedTo.get(pm.id) ?? new Set()).add(f));
        }
        break;
      }
      m = pm.b;
      f = pf.a;
    }
  }
  /** Sibling families, placed by `placeGroups` at the end. */
  const groups: SibGroup[] = [];
  /** `${dir}:${wall}`: everything across `wall` on the `dir` side, groups included. */
  const far = new Map<string, Set<LayoutItem>>();
  /** How much wider each wall's union must be for its siblings to stay together. */
  const demand = new Map<Id, number>();
  /** The real (non-ghost) item of each union drawn so far. */
  const realUnions = new Map<Id, UnionItem>();

  const placedP = new Set<Id>();
  const placedU = new Set<Id>();
  const ghostsP = new Map<Id, number>();
  const ghostsU = new Map<Id, number>();

  function claimPerson(id: Id, lineage: boolean, forceGhost = false): Claim {
    const ghost =
      forceGhost || placedP.has(id) || (!lineage && reserved.has(id));
    if (!ghost) {
      placedP.add(id);
      return { key: `p:${id}`, ghost };
    }
    const n = (ghostsP.get(id) ?? 0) + 1;
    ghostsP.set(id, n);
    return { key: `g:${id}@${n}`, ghost };
  }
  function claimUnion(id: Id, lineage: boolean): Claim {
    const ghost = placedU.has(id) || (!lineage && reservedU.has(id));
    if (!ghost) {
      placedU.add(id);
      return { key: `u:${id}`, ghost };
    }
    const n = (ghostsU.get(id) ?? 0) + 1;
    ghostsU.set(id, n);
    return { key: `ug:${id}@${n}`, ghost };
  }

  function person(
    c: Claim,
    id: Id,
    x: number,
    g: number,
    origin: string | null,
    dir: Dir,
    more = 0,
    moreOpen = false,
  ): PersonItem {
    return {
      kind: "person",
      key: c.key,
      id,
      x,
      g,
      origin,
      ghost: c.ghost,
      more: c.ghost ? 0 : more,
      moreOpen: !c.ghost && moreOpen,
      dir,
      ancestors: 0,
      ancestorsOpen: false,
      hiddenKids: 0,
    };
  }
  function union(
    c: Claim,
    u: TreeUnion,
    x: number,
    g: number,
    origin: string | null,
    count: number,
    open: boolean,
    bus: number,
    partners: Map<Id, string>,
  ): UnionItem {
    const partnerKeys: string[] = [];
    for (const p of [u.a, u.b]) {
      const k = p === null ? undefined : partners.get(p);
      if (k !== undefined) partnerKeys.push(k);
    }
    const item: UnionItem = {
      kind: "union",
      key: c.key,
      id: u.id,
      x,
      g,
      origin,
      ghost: c.ghost,
      count: c.ghost ? 0 : count,
      open: !c.ghost && open && count > 0,
      bus,
      ended: u.ended,
      partnerKeys,
      childKeys: [],
    };
    if (!c.ghost) realUnions.set(u.id, item);
    return item;
  }
  function put<I extends LayoutItem>(T: Block, it: I): I {
    T.items.push(it);
    // A badge has width too, so a union at the edge of a row (one known
    // partner) still keeps its neighbours clear.
    const h = it.kind === "person" ? CW / 2 : BADGE / 2;
    ext(T, it.g, it.x - h, it.x + h);
    return it;
  }

  /**
   * Claims one of `id`'s marriages and builds its spouse card and union badge,
   * not yet positioned. A union drawn before, or reserved for the ancestor
   * side, is a ghost: its spouse is drawn as a ghost and it drops no children.
   */
  function wed(
    u: TreeUnion,
    id: Id,
    idKey: string,
    g: number,
    spouseDir: Dir,
    spouseOrigin: (unionKey: string) => string | null,
    unionOrigin: string | null,
    bus: number,
    spouseInTower = false,
  ): Wed {
    const uc = claimUnion(u.id, false);
    const open = !uc.ghost && intents.open.has(u.id) && u.kids.length > 0;
    const partners = new Map<Id, string>([[id, idKey]]);
    const sp = spouseIn(u, id);
    let spouse: PersonItem | null = null;
    // A spouse drawn by their own tower: only the line to their card.
    if (sp !== null && spouseInTower) partners.set(sp, `p:${sp}`);
    else if (sp !== null) {
      const sc = claimPerson(sp, false, uc.ghost);
      spouse = person(sc, sp, 0, g, spouseOrigin(uc.key), spouseDir);
      partners.set(sp, sc.key);
    }
    const item = union(
      uc,
      u,
      0,
      g,
      unionOrigin,
      u.kids.length,
      open,
      bus,
      partners,
    );
    return { spouse, item, open };
  }
  function placeWed(T: Block, w: Wed, sx: number, ux: number): void {
    if (w.spouse) {
      w.spouse.x = sx;
      put(T, w.spouse);
    }
    w.item.x = ux;
    put(T, w.item);
  }

  // Children of one union, packed side by side by contour, eldest on the paternal side.
  // Siblings that meet face to face keep the sibling gap; everywhere else (a
  // spouse beside the next sibling, cousins in the rows below) the family gap.
  function kidsGroup(u: TreeUnion, g: number, item: UnionItem) {
    const G = blk("");
    const xs: number[] = [];
    // Youngest first, each packed to the + side of the last: the eldest ends up at +.
    [...u.kids].reverse().forEach((k, i) => {
      const C = desc(k, g + 1, true, item.key);
      item.childKeys.push(C.self);
      let off = 0;
      if (i) {
        const prev = xs[xs.length - 1] ?? 0;
        const faceToFace =
          C.lo.get(g + 1) === -CW / 2 && G.hi.get(g + 1) === prev + CW / 2;
        off = -Infinity;
        for (const [r, lo] of C.lo) {
          const hi = G.hi.get(r);
          const gap = r === g + 1 && faceToFace ? GAP : FG;
          if (hi !== undefined) off = Math.max(off, hi + gap - lo);
        }
        if (off === -Infinity) off = 0;
      }
      merge(G, C, off);
      xs.push(off);
    });
    const mid = ((xs[0] ?? 0) + (xs[xs.length - 1] ?? 0)) / 2;
    return { G, mid };
  }

  // Ancestor side: person at 0, parents centred above. Outward from the person, in order:
  // other spouses (when opened), full siblings (when opened), half-siblings from a parent's
  // other marriage. dir = +1 when the person sits on the paternal side of the couple below;
  // ctx = that couple's union.
  function tower(
    id: Id,
    g: number,
    dir: Dir,
    ctx: TreeUnion | null,
    focusBlock: DescBlock | null,
    walls: Walls,
  ): Block {
    const me = claimPerson(id, true);
    const T = blk(me.key);
    // Reached a second time: a ghost, with no tower, siblings or marker.
    if (me.ghost) {
      put(T, person(me, id, 0, g, null, dir));
      return T;
    }
    const pu = parentOf(id);
    // A cousin couple's second sibling: its parents are already drawn, over
    // the first sibling (see `attach`).
    const shared =
      pu && attach.get(id) === pu.id ? realUnions.get(pu.id) : undefined;
    // A closed person's card is the top of their tower.
    const closed =
      !!pu &&
      !shared &&
      !ancestorsShown(intents, id, id === lineSpouse, spouseOpen);
    const puc = pu && !shared && !closed ? claimUnion(pu.id, true) : null;

    let more = 0;
    let moreOpen = false;
    if (ctx) {
      // Nearest in time to the union below first; unknown years last.
      const dist = (x: TreeUnion) =>
        x.year === null || ctx.year === null
          ? Infinity
          : Math.abs(x.year - ctx.year);
      const ex = unionsOf(id)
        .filter((x) => x.id !== ctx.id)
        .map((x, i) => ({ x, i, d: dist(x) }))
        .sort((p, q) => (p.d === q.d ? p.i - q.i : p.d < q.d ? -1 : 1))
        .map((e) => e.x);
      more = ex.length;
      moreOpen = more > 0 && intents.openMarriages.has(id);
      if (moreOpen)
        ex.forEach((x, i) => {
          const sx = dir * CS * (i + 1);
          const w = wed(x, id, me.key, g, dir, () => me.key, me.key, 0.38);
          placeWed(T, w, sx, sx - (dir * CS) / 2);
          if (w.open) T.pend.push({ union: x, item: w.item }); // its children are placed by the caller, in the row below
        });
    } else if (focusBlock) {
      more = focusBlock.more;
      moreOpen = focusBlock.moreOpen;
    }
    const origin = shared?.key ?? puc?.key ?? null;
    const meItem = put(T, person(me, id, 0, g, origin, dir, more, moreOpen));
    if (pu && !shared) {
      meItem.ancestors = ancestorCount(graph, id);
      meItem.ancestorsOpen = !closed;
    }
    if (shared) shared.childKeys.push(me.key);
    if (!pu || !puc) return T;

    // Not the siblings hanging here from elsewhere: they are always drawn.
    const away = attachedTo.get(pu.id);
    const sibs = puc.ghost
      ? []
      : pu.kids.filter((k) => k !== id && !away?.has(k));
    const open = intents.open.has(pu.id) && sibs.length > 0;
    const childKeys = [me.key];
    // Each sibling with their family, nearest first: the eldest is furthest
    // out on the paternal side.
    const blocks: DescBlock[] = [];
    if (open) {
      const built = sibs.map((s) => desc(s, g, true, puc.key));
      childKeys.push(...built.map((b) => b.self));
      blocks.push(...(dir > 0 ? [...built].reverse() : built));
    }

    // A parent union reached a second time is a ghost, and so are its partners.
    const up = (p: Id | null, pdir: Dir, w: Walls): Block | null => {
      if (p === null) return null;
      if (!puc.ghost) return tower(p, g - 1, pdir, pu, null, w);
      const c = claimPerson(p, true, true);
      const B = blk(c.key);
      put(B, person(c, p, 0, g - 1, null, pdir));
      return B;
    };
    // This union splits what lies above it: the father's half (and the
    // sibling families that grow from it) and the mother's.
    const g0 = groups.length;
    const TF = up(pu.a, 1, { lo: [pu.id, ...walls.lo], hi: walls.hi });
    const g1 = groups.length;
    const TM = up(pu.b, -1, { lo: walls.lo, hi: [pu.id, ...walls.hi] });
    const half = (B: Block | null, from: number, to: number) =>
      new Set<LayoutItem>([
        ...(B?.items ?? []),
        ...groups
          .slice(from, to)
          .flatMap((x) => x.blocks.flatMap((b) => b.items)),
      ]);
    far.set(`1:${pu.id}`, half(TF, g0, g1));
    far.set(`-1:${pu.id}`, half(TM, g1, groups.length));
    // Above the parents, the father's family and the mother's are unrelated.
    let D = CS;
    if (TF && TM) {
      for (const [r, lo] of TF.lo) {
        const hi = TM.hi.get(r);
        if (r < g - 1 && hi !== undefined) D = Math.max(D, FG + hi - lo);
      }
      D += extra.get(pu.id) ?? 0;
    }
    const partners = new Map<Id, string>();
    // One known partner: the lone parent's tower alone, half a couple-width out.
    if (TF && pu.a !== null) {
      merge(T, TF, TM ? D / 2 : CS / 2);
      partners.set(pu.a, TF.self);
    }
    if (TM && pu.b !== null) {
      merge(T, TM, TF ? -D / 2 : -CS / 2);
      partners.set(pu.b, TM.self);
    }
    const pitem = put(
      T,
      union(puc, pu, 0, g - 1, null, sibs.length, open, 0.5, partners),
    );
    pitem.childKeys.push(...childKeys);

    // Half-siblings from a parent's other marriage, beyond the full ones.
    for (const p of [...(TF?.pend ?? []), ...(TM?.pend ?? [])])
      for (const k of [...p.union.kids].reverse()) {
        const C = desc(k, g, true, p.item.key);
        p.item.childKeys.push(C.self);
        blocks.push(C);
      }
    if (blocks.length)
      groups.push({
        anchor: meItem,
        dir,
        g,
        blocks,
        walls: dir > 0 ? walls.hi : walls.lo,
      });
    return T;
  }

  // Descendant side: person, latest spouse on the inner side, earlier or other spouses chained
  // outward. Every union drops its own group of children, so half-siblings are separate groups
  // by construction.
  function desc(
    id: Id,
    g: number,
    self: boolean,
    parentKey: string | null,
  ): DescBlock {
    const us = unionsOf(id);
    const pr = us[us.length - 1] ?? null;
    const sex = own(graph.people, id)?.sex;
    const dir: Dir = pr ? (pr.a === id ? 1 : -1) : sex === "F" ? -1 : 1;
    // The focus itself is placed by `tower`, which always draws it for real.
    const me: Claim = self
      ? claimPerson(id, false)
      : { key: `p:${id}`, ghost: false };
    const B: DescBlock = {
      ...blk(me.key),
      dir,
      more: 0,
      moreOpen: false,
    };
    if (me.ghost) {
      put(B, person(me, id, 0, g, parentKey, dir));
      return B;
    }
    const ex = us.slice(0, -1).reverse();
    if (self) {
      // Drawn from an opened badge: alone, with every marriage behind the
      // marker, so opening a family shows just its children.
      B.more = us.length;
      B.moreOpen = us.length > 0 && intents.openMarriages.has(id);
      put(B, person(me, id, 0, g, parentKey, dir, B.more, B.moreOpen));
      if (!B.moreOpen) return B;
    } else {
      // The focus: its latest marriage always, the others behind the marker.
      B.more = ex.length;
      B.moreOpen = ex.length > 0 && intents.openMarriages.has(id);
    }
    if (!pr) return B;

    const main = wed(
      pr,
      id,
      me.key,
      g,
      -dir as Dir,
      (uk) => (self ? parentKey : uk),
      parentKey,
      0.5,
      !self && lineSpouse !== null,
    );
    // The focus's spouse can show their ancestors too: here they're closed.
    if (!self && main.spouse && !main.spouse.ghost) {
      const sp = main.spouse;
      if (parentOf(sp.id)) {
        sp.ancestors = ancestorCount(graph, sp.id);
        sp.ancestorsOpen = false;
      }
    }
    placeWed(B, main, -dir * CS, (-dir * CS) / 2);
    if (main.open) {
      const { G, mid } = kidsGroup(pr, g, main.item);
      merge(B, G, (-dir * CS) / 2 - mid);
      if (!self && lineSpouse !== null) coupleItems.push(...G.items);
    }
    if (!self && lineSpouse !== null) coupleItems.push(main.item);
    if (B.moreOpen) {
      let prev = 0;
      for (const x of ex) {
        const w = wed(x, id, me.key, g, dir, () => me.key, me.key, 0.5);
        let sx = prev + dir * CS;
        if (w.open) {
          const { G, mid } = kidsGroup(x, g, w.item);
          let off = sx - (dir * CS) / 2 - mid;
          let need = 0; // push this marriage outward until its children clear the groups already placed
          for (const [r, lo] of G.lo) {
            const hi = G.hi.get(r) ?? lo;
            const blo = B.lo.get(r);
            const bhi = B.hi.get(r);
            if (blo === undefined || bhi === undefined) continue;
            // Half-siblings keep the sibling gap; their children are cousins.
            const gap = r === g + 1 ? GAP : FG;
            need = Math.max(
              need,
              dir > 0 ? bhi + gap - (lo + off) : hi + off - (blo - gap),
            );
          }
          sx += dir * need;
          off += dir * need;
          placeWed(B, w, sx, sx - (dir * CS) / 2);
          merge(B, G, off);
        } else placeWed(B, w, sx, sx - (dir * CS) / 2);
        prev = sx;
      }
    }
    return B;
  }

  /**
   * Places the sibling families, nearest generation first, so a great-aunt's
   * family wraps around a nearer aunt's. Each sibling goes to the nearest
   * spot outward from the last where nothing of theirs meets anything
   * already placed. The lineage and everything above stay where they are,
   * except across the group's wall: what is there makes way, rather than a
   * sibling skipping past it, through the wall's `demand` and another pass.
   * The room between an open family's children is theirs too, even where
   * their own families leave a hole wide enough for a card: only that
   * family's own children may go there.
   */
  function placeGroups(items: LayoutItem[]): void {
    // `gap` overrides the gap kept from the span (a family's own room needs none).
    type Span = { a: number; b: number; it: LayoutItem; gap?: number };
    const rows = new Map<number, Span[]>();
    const byKey = new Map<string, LayoutItem>();
    const half = (it: LayoutItem) =>
      it.kind === "person" ? CW / 2 : BADGE / 2;
    const fix = (it: LayoutItem) => {
      const h = half(it);
      const row = rows.get(it.g) ?? [];
      row.push({ a: it.x - h, b: it.x + h, it });
      rows.set(it.g, row);
      byKey.set(it.key, it);
    };
    items.forEach(fix);
    /** Each open family's room: from its first child's card to its last's. */
    const families = () => {
      const out = new Map<number, Span[]>();
      for (const u of byKey.values()) {
        if (u.kind !== "union" || !u.open) continue;
        const xs = u.childKeys
          .map((k) => byKey.get(k))
          .filter((k) => k !== undefined && k.g === u.g + 1)
          .map((k) => k!.x);
        if (xs.length < 2) continue;
        const row = out.get(u.g + 1) ?? [];
        row.push({ a: Math.min(...xs), b: Math.max(...xs), it: u, gap: 0 });
        out.set(u.g + 1, row);
      }
      return out;
    };
    const EPS = 1e-6;
    const sorted = groups
      .map((grp, i) => ({ grp, i }))
      .sort((a, b) => b.grp.g - a.grp.g || a.i - b.i);
    for (const { grp } of sorted) {
      const { anchor, dir } = grp;
      const across = widen
        ? grp.walls.map((w) => ({ w, set: far.get(`${dir}:${w}`) }))
        : [];
      /** The nearest wall `s` is across, or null if it's on this side. */
      const wallOf = (s: Span) =>
        across.find((a) => a.set?.has(s.it))?.w ?? null;
      const here = (s: Span) => wallOf(s) === null;
      let prev = 0; // distance from the anchor of the last sibling placed
      // The anchor and the siblings placed so far: the only ones a sibling
      // keeps the sibling gap from.
      const sibs = new Set<string>([anchor.key]);
      for (const C of grp.blocks) {
        // Other families' room; this sibling's own family's is theirs.
        const from = C.items.find((it) => it.key === C.self)?.origin;
        const room = families();
        const spans = (r: number) => [
          ...(rows.get(r) ?? []),
          ...(room.get(r) ?? []).filter((s) => s.it.key !== from),
        ];
        // Siblings face to face keep the sibling gap: this one's own card on
        // its inner side, against a sibling's. The rest a family gap.
        const inner = dir > 0 ? C.lo.get(grp.g) : C.hi.get(grp.g);
        const bare = inner === (-dir * CW) / 2;
        const gap = (r: number, s: Span) =>
          s.gap ?? (r === grp.g && bare && sibs.has(s.it.key) ? GAP : FG);
        const fits = (X: number) => {
          for (const [r, lo] of C.lo) {
            const hi = C.hi.get(r) ?? lo;
            for (const s of spans(r)) {
              const gp = gap(r, s);
              if (here(s) && X + lo < s.b + gp - EPS && X + hi > s.a - gp + EPS)
                return false;
            }
          }
          return true;
        };
        // Candidates: just past each placed interval, on the outward side.
        const cands = new Set<number>([prev]);
        for (const [r, lo] of C.lo) {
          const hi = C.hi.get(r) ?? lo;
          for (const s of spans(r)) {
            if (!here(s)) continue;
            const X = dir > 0 ? s.b + gap(r, s) - lo : s.a - gap(r, s) - hi;
            const d = (X - anchor.x) * dir;
            if (d > prev - EPS) cands.add(d);
          }
        }
        // The outermost candidate always fits; the nearest one that does wins.
        const order = [...cands].sort((p, q) => p - q);
        const d =
          order.find((c) => c > EPS && fits(anchor.x + dir * c)) ??
          order[order.length - 1]!;
        const X = anchor.x + dir * d;
        // How far the other side of each wall must move to lie wholly
        // beyond this sibling, with nothing of it between them and the anchor.
        for (const [r, lo] of C.lo) {
          const hi = C.hi.get(r) ?? lo;
          for (const s of spans(r)) {
            const w = wallOf(s);
            if (w === null || (s.it.x - anchor.x) * dir <= 0) continue;
            const gp = gap(r, s);
            const need = dir > 0 ? X + hi + gp - s.a : s.b + gp - (X + lo);
            // Less than half a pixel short is close enough: stop there.
            if (need > 0.5) demand.set(w, Math.max(demand.get(w) ?? 0, need));
          }
        }
        for (const it of C.items) {
          it.x += X;
          items.push(it);
          fix(it);
        }
        sibs.add(C.self);
        prev = d;
      }
    }
  }

  const B = desc(focus, 0, false, null);
  const pr = lineSpouse === null ? null : (unionsOf(focus).at(-1) ?? null);
  if (lineSpouse === null || pr === null) {
    const T = tower(focus, 0, B.dir, null, B, { lo: [], hi: [] });
    merge(T, B, 0);
    placeGroups(T.items);
    return { items: T.items, demand };
  }

  // The couple as a parents' union: the focus's tower on its side, the
  // spouse's on the other, the union between them a wall for the sibling
  // families of both.
  const dir = B.dir;
  const g0 = groups.length;
  const TF = tower(
    focus,
    0,
    dir,
    null,
    B,
    dir > 0 ? { lo: [pr.id], hi: [] } : { lo: [], hi: [pr.id] },
  );
  const g1 = groups.length;
  const TS = tower(
    lineSpouse,
    0,
    -dir as Dir,
    // No couple below: like the spouse's card when closed, no marker for
    // their other marriages, whose children nothing here would place.
    null,
    null,
    dir > 0 ? { lo: [], hi: [pr.id] } : { lo: [pr.id], hi: [] },
  );
  const half = (items: LayoutItem[], from: number, to: number) =>
    new Set<LayoutItem>([
      ...items,
      ...groups
        .slice(from, to)
        .flatMap((x) => x.blocks.flatMap((b) => b.items)),
    ]);
  const couple = new Set(coupleItems);
  far.set(
    `${dir}:${pr.id}`,
    half([...TF.items, ...B.items.filter((it) => !couple.has(it))], g0, g1),
  );
  far.set(`${-dir}:${pr.id}`, half(TS.items, g1, groups.length));
  // Above the couple, the two families are unrelated.
  const [P, M] = dir > 0 ? [TF, TS] : [TS, TF];
  let D = CS;
  for (const [r, lo] of P.lo) {
    const hi = M.hi.get(r);
    if (r < 0 && hi !== undefined) D = Math.max(D, FG + hi - lo);
  }
  D += extra.get(pr.id) ?? 0;
  merge(TF, B, 0);
  for (const it of coupleItems) it.x += (-dir * (D - CS)) / 2;
  merge(TF, TS, -dir * D);
  placeGroups(TF.items);
  return { items: TF.items, demand };
}

/** How many people the layout draws: each once, however many cards. */
export function countPeople(items: readonly LayoutItem[]): number {
  return new Set(items.flatMap((it) => (it.kind === "person" ? [it.id] : [])))
    .size;
}
