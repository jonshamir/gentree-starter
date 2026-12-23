# 3. Research rules

These came out of a real project, most of them after something went wrong. They
are the owner's to change: edit this file, and the agent follows the new text.

## What counts as a fact

1. **Every fact has a source and a confidence.** If you can't say where it came
   from, it doesn't go in.
2. **A matching name is a lead.** Accept a record as being about your person
   only when something else agrees too: a parent, a spouse, a birth year, a
   town, an address. Say in the note which one it was.
3. **Leads stay out of the tree.** Write them in `research/`, with what would
   prove or rule them out.
4. **Online trees are claims.** Geni, MyHeritage and the like say where to look.
   They often copy each other, so three trees that agree may be one source.
5. **Keep conflicts.** When two sources disagree, record both, say which you
   prefer and why, and mark the other as an alternative. Don't average them.
6. **The family's word counts.** Record it as a source, with who said it and
   when. When a relative and your reading of faded handwriting disagree, the
   relative is usually right. Written family names can still hide a story, so
   check dates against records.
7. **Don't connect people for tidiness.** An unnamed parent, or a gap, is better
   than a guess that later reads as a fact.

## Documents and photos

8. **Save the original.** When a fact comes from an original document, add an
   image of it, linked to its people and its event.
9. **No screenshots of websites or index lines.** Cite them as sources.
10. **Look for photos as you go**: portraits, gravestones, scenes from life.
    Link each to its person, and to an event when it shows one.
11. **Record where each image came from**: the exact page, the archive reference
    and the date you got it. Links die and references don't.
12. **Capture cleanly.** Use the highest resolution offered, with no mouse
    pointer, search highlight or site buttons in the picture. Don't add enhanced
    copies next to the original.
13. **Respect the owner of the image.** Check the terms before publishing, and
    credit the archive.

## People

14. **Living people come first.** Follow the owner's decision in
    `research/STATUS.md`. When unsure, leave it out and ask.
15. **Never publish email addresses or phone numbers.**
16. **Be gentle with painful finds**: a child who died, a hidden marriage, a
    Holocaust record. Tell the owner privately before it goes on the site.

## Working online

17. **Never solve a CAPTCHA, create an account, type a password, accept a
    payment or a trial.** Ask the owner.
18. **When a site blocks or limits you, stop.** Wait, or go through its official
    search, or ask the archive. Don't look for a way round the block.
19. **Go slowly.** Bursts of searches have got a home connection blocked for a
    day. A few searches at a time, with pauses.
20. **Never send anything in the owner's name.** Draft letters into
    `research/letters/`, and let the owner send them.

## Finishing a piece of work

21. Data, then `npm run content:check`, then a pull request that lists each new
    fact with its source.
22. Log what you searched in `research/log/`, with the exact spellings and the
    empty results. "Searched, nothing found" saves the next session hours.
23. Update `research/STATUS.md`: what changed, what is open, what is waiting for
    whom.

## Next

[4. Research methods](04-research-methods.md)
