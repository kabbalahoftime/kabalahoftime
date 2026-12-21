# Daily summaries — work in progress

The first two pieces of the per-day summary work, kept so they can be checked
and continued. The five Tanach days below are live in the app, behind a
"today's summary" button on the Tanach line of Gevurah — the same control the
Year-Round section uses for Likutei Moharan. A day with no entry shows no
button. Nothing else here is wired in.

## reference-map.csv

Every day of one KoT year against every lens the Weekly Journal draws — 39
columns, 364 rows in a common year, 392 in a leap one. Each cell is the exact
portion that cycle lands on that day, taken from the app's own per-day
functions rather than re-derived, so a cell and the card it describes cannot
part company.

Regenerate with `node tools/reference-map.mjs` (serve index.html on :8399
first). It reads `_yrBuild()` and `YR_LENSES`, which is what the Journal reads.

This is what turned up the Daf Yomi cliff: `ח׳ · Daf Yomi` and
`Talmud (Chazarah)` came back empty past 23 May 2027, where the stored table
ran out. Fixed since — the cycle repeats and the day is taken modulo its
length — and both columns are now full, 392 of 392.

## tanach.json

A pilot: the first five days of מעלה ט׳, the Tanach cycle. The whole cycle is
742 chapters over 364 days — all of Nevi'im and Ketuvim exactly once, with
day 250 taking Psalms 119-134 together, the fifteen Songs of Ascent. Checked:
742 references, 742 distinct, none repeated, none missed, and no reference
outside its book's real chapter count.

The summaries are written from the text itself, read chapter by chapter, not
from memory. The translation is **the Koren Jerusalem Bible** on Sefaria, at
the author's word that he is not a fan of JPS: Metsudah covers only 81 of the
364 days there, and of the four English versions that cover the whole cycle
three are JPS. Koren is also the one that writes Moshe and Yehoshua, which is
the app's own voice. The first twelve were written from JPS and rewritten
from Koren when the source changed. The `disclaimer` field is
carried in the file so whatever renders it cannot render it without.

Sizes, measured rather than guessed: these average 685 characters, 826 bytes
an entry with the JSON around them. The whole Tanach cycle would be ~294 KB;
all thirty cycles at ten thousand entries, ~7.9 MB. index.html is 2.9 MB
today, so this cannot live inside it.

**That decision is taken.** The file is fetched rather than inlined, the
inline preview in index.html is gone, and the `disclaimer` field is carried
here because the app will not render a summary without it. See *The Tanach
cycle* in CLAUDE.md for the whole chain, and run
`tools/check_tanach_summaries.py` for the live count.
