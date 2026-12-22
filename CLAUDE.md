# Kabbalah of Time

A single-file PWA. `index.html` is ~2.9 MB and holds the markup, the styles and
every script inline; there is no build step and no bundler. Edit it in place.

Published by GitHub Pages from `main` to **www.reflectionsofitall.com** (`CNAME`).

## Writing

**Use simple and direct language wherever it is possible.** This holds for the
app's own text, the ⓘ notes, the Help Guide, commit messages and anything said
to the reader. A complex idea still has to arrive in words a bright child could
follow. Prefer the short word, the short sentence, the plain statement. When a
sentence runs past about thirty words, it is usually two sentences.

The ⓘ notes come in three depths — `beginner`, `main` (the intermediate
default) and `advanced`. `infoProse(entry)` falls back to `main` when a depth
is missing.

## Two rules that will bite

**1. Bump the cache on every change that ships.** `service-worker.js` holds
`CACHE_NAME = 'kabbalah-of-time-vNNN'`. Returning visitors keep the old copy
until that string changes, so a correct fix that forgets the bump reaches
nobody. Currently **v422**; the next is v423.

**2. Run `check.mjs` before anything reaches `main`.**

```sh
node check.mjs          # ~4 minutes, binds 127.0.0.1:8731
```

Ending in `all checks passed`. Its own header explains what each section is
for and which bug put it there — read that rather than guessing.

**The suite runs in UTC, and that hid a bug for a long time.** Section 16
exists for it: the reading cycle was walked in `7 * 864e5` jumps from a local
midnight, so the first daylight-saving fall-back after Simchat Torah moved
every remaining Shabbat onto the Friday, and a reader in New York was shown
**the next week's parasha** for a third of every year. 326 of 938 readings
wrong in New York, 384 in London, 372 in Jerusalem — and none in UTC or São
Paulo, which is why 501 readings checked against Hebcal said nothing was
wrong. `getDafYomi` floored the same kind of difference and ran a day behind
for half the year.

So: **never add a day to a Date in milliseconds and then read a calendar day
off it.** Use `setDate()`, which moves whole calendar days whatever the offset
does, and anchor at noon so no shift can cross midnight. `Math.round` of a
day-difference tolerates the hour; `Math.floor` does not. Section 16 asserts
that the answer does not depend on where the reader is standing — UTC is the
baseline the rest of the suite has matched to Hebcal, and four zones chosen
for their differing transitions must agree with it, reading for reading. It
needs no network. Playwright lives at `/opt/pw-browsers/chromium`; override with
`CHROMIUM=/path/to/chromium`.

Run it in the background and **wait by polling the log for `all checks
passed`**, never by polling the process table:

```sh
node check.mjs > /tmp/check.log 2>&1       # run_in_background: true
# then, in a later call:
grep -cE 'fail|✗|Error' /tmp/check.log
grep -v '^$' /tmp/check.log | tail -1
```

`pgrep -f "node check.mjs"` matches **its own wrapper shell**, so a loop that
waits on it waits forever. That has cost two sessions already. Equally, never
put `&` inside a command that is already backgrounded — it orphans the run,
which then squats on 8731 and the next run dies with `EADDRINUSE`. Clear it
with `kill <pid>`, by pid.

Never `pkill -f "http.server <port>"` — the pattern matches the calling shell
and kills it. Use a fresh port instead.

## Branches

Develop on the feature branch. `main` is live, so merging to it publishes.

**Publish without asking.** Once `check.mjs` ends in `all checks passed`,
merge and push. Do not wait to be told; the author has said so standing.
The suite passing is the gate, not a second opinion.

```sh
git fetch origin main
git checkout main
git merge --ff-only <branch>
git merge-base --is-ancestor origin/main HEAD   # confirm nothing is skipped
git push origin main
```

Local `main` is often far behind `origin/main`; fetch before trusting it.
Pages takes a minute or two, and an open app keeps the old service worker
until its next load — so the old text showing straight after a push is the
cache, not a failed push.

## The books

Manuscripts in `docs/*.md`, typeset to PDFs at the repo root by the shared
setter. Edit the manuscript, never the PDF.

```sh
python3.13 tools/make_book_pdf.py docs/<name>.md <name>.pdf
```

**`python3` on PATH is 3.11 and pip installs into 3.13**, so the setter only
runs under `python3.13`. A fresh container has neither the packages nor the
faces; `tools/setup_book_fonts.py` does both in one step and is safe to re-run.

It handles verse, `[links](url)`, Hebrew (flush right, Frank Ruhl Libre built
at run time from `fonts/`), bidi, and footnotes. Its docstring covers the
heading grammar (`## kicker | title | subtitle`, `### title | subtitle`).

**After every rebuild, check the page count against the published one.** A
reflow that adds a page usually means something upstream broke.

| manuscript | PDF | pages |
| --- | --- | --- |
| `docs/from-the-new-moon-to-the-next.md` | `from-the-new-moon-to-the-next.pdf` | 31 |
| `docs/from-the-sunrise-to-the-next.md` | `from-the-sunrise-to-the-next.pdf` | 14 |
| `docs/ascents.md` | `ascents.pdf` | 52 |
| `docs/reflections.md` | `reflections.pdf` | 119 |
| `docs/alef-bet.md` | `alef-bet.pdf` | 41 |
| `docs/daily-companion.md` | `daily-companion.pdf` | 461 |

`perek_shirah_booklet.pdf` has no manuscript here.

`branches-sciences.pdf` and `branches-arts.pdf` are the two volumes of
**Branches** — the sciences and the arts — and each is the source its own
JSON is built from. Both rows on the shelf say they were written with AI.

**Book 7 does have a manuscript**, and this file used to say it did not.
`book7_content.txt` at the repo root, set by `make_book7_pdf.py` beside it —
not `docs/` and not `tools/`, and it takes no arguments:

```sh
python3.13 make_book7_pdf.py        # book7_content.txt -> book7_gathering_of_songs.pdf
```

The songs are set in **stanzas of four**, and a blank line in the source is a
stanza break. So a source with a blank line after every line gives one stanza
per line, which the setter renders faithfully at stanza spacing: the week
comes out double-spaced and ungrouped. Week 8 shipped that way, along with
its opposite — fourteen lines run into a single block where the blank lines
were missing. The setter now warns on both, naming the week; it does not fail
the build, because several weeks legitimately carry a five- or six-line
stanza and most end on a single line. 100 pages.

**A changed PDF needs a cache bump to reach anyone.** PDFs fall to the last
branch of the service worker's fetch handler, which is cache-first with no
revalidation — a reader who has opened a book keeps that copy until
`CACHE_NAME` changes and `activate` purges the old cache.

The sciences volume was `branches-roots.pdf` while the book was called
*Branches / Roots*. It is retitled simply *Branches*, so the filename that
matched the old title has gone with it and the two volumes are named alike.

`a-year-inside-the-day.pdf` is the **old** companion text and is not linked
from the app: it carries fabrications the rewrite removed. It has a manuscript
now (`docs/a-year-inside-the-day.md`) and still no setter of its own.

`docs/daily-companion.md` is the one manuscript here that is **generated, not
written** — `tools/build_companion_book.py` makes it from `companion-days.json`,
which is itself built from `docs/companion-summaries.md`. Edit the summaries;
never this file and never the PDF. The chain is

```sh
# after any change to docs/companion-summaries.md
python3 -I tools/build_companion_days.py ...          # as in the section below
python3 -I tools/build_companion_book.py companion-days.json docs/daily-companion.md
python3.13 tools/make_book_pdf.py docs/daily-companion.md daily-companion.pdf
```

A page at every `##` is what kept the companion off paper: 364 entries would
have been 364 mostly-white pages. It is set by **week** instead — `##` takes
the week and `###` the day — so 52 openings carry seven readings each.

## Branches

Two volumes on one tree, shown in a shut section below the Kohelet artwork
with a switch at the top. The Arts volume's own Tree page is why it is one
section and not two: *there is one tree, not two — each branch bears two
fruits.* Ten stations, each bearing a science and an art.

| volume | PDF | JSON | shape |
| --- | --- | --- | --- |
| The Sciences | `branches-sciences.pdf` | `branches-sciences.json` | 10 × 5 sections |
| The Arts | `branches-arts.pdf` | `branches-arts.json` | 10 × 4 sections |

Every chapter has an opening, then a Torah-root section named differently
every time, `First doors`, `How X works`, `The present edge` — and, in the
sciences only, a closing `The ... at work`.

Both are **built from their PDF, not written here**, so the books stay the
source:

```sh
python3.13 -I tools/build_branches.py branches-sciences.pdf branches-sciences.json
python3.13 -I tools/build_branches.py branches-arts.pdf  branches-arts.json
```

The builder reads the page's **layout**, not its text, and asserts what it
finds: ten chapters, and **every chapter carrying the same number of
sections**. That regularity is the check — a count fixed at fifty was right
for the sciences and wrong for the arts, where "the shape holds even" is
right for both and still catches a section dropped from one chapter. Font
sizes carry the structure (53.3 book title, 36 chapter, 18 heading, 16
subtitle, 14.7 body, 12.7 station and kicker) and paragraphs come from the
vertical gap: 23-24 points inside a paragraph, 36-37 between, nothing in
between. Line length will not do it — a last line can run the full column,
and in the sciences volume one does.

Which volume a PDF is comes from its **title-page kicker**, "THE SEFIROT AND
THE ARTS", not from its title: one book is called *Branches* and the other
*Branches / Roots*, so the title will not tell them apart.

Each volume is **fetched when it is first asked for**, never on load, and
neither is pre-cached — the same reasoning written against `companion.json`
in `service-worker.js`. A reader who only opens the arts never pays for the
sciences. The service worker's JSON rule holds what was fetched for offline.

The reader's choice of volume is remembered in `kotBranchVolume`.

The cards use `.branch-card`, not `.sefirah-card`: that class is what
`buildCardPanes` files into the four panes, and these have sections of their
own.

### Leaves

`branches-links.json` holds links gathered by hand, shown as a **Leaves** fold
at the foot of a card that has any. A station with none gets no fold.

**It is written, never generated.** The two volumes are rebuilt from their
PDFs — three times in two days so far — so a link added to one of those would
be thrown away without a word. This file is the only place a link belongs, and
the builder never looks at it.

Keyed by volume and by **Sefirah, not by the name of the discipline**. The
names move: Malchut was Law before the rework and is Political Science now,
and a list keyed to the old name would have come away attached to nothing.

```sh
python3 -I tools/check_branch_links.py branches-links.json \
    branches-sciences.json branches-arts.json
```

Run it after any rebuild of a volume. It confirms every volume and station
named still exists, that each link has a label and an http(s) address, and
that nothing is listed twice under one station. It does not go to the network:
a checker that needs the internet fails on a train.

**Strip the tracking parameter.** A YouTube share link arrives as
`?si=...`, which identifies the sharer; store the bare address.

## The daily companion

`companion-days.json` is what the app fetches: **one KoT Book for one week,
each day**, filed the way Binah files them. Day 1 is Book 1's reading for week
1, day 2 is Book 2's for week 1, day 8 is Book 1's for week 2, day 225 is Book
1's for week 33. Seven books × fifty-two weeks = 364, and 364 posts on the
blog, one to each day, which is where each entry links.

An entry comes from one of two places and says which it is.

**A summary**, written in `docs/companion-summaries.md` against the week's
post for that book — what the writing teaches, not just what the readings
are. **Edit the manuscript, never the JSON.** These are the entries the
companion is for.

**Book 7's entries are short on purpose.** It is the gathering — the other
six books' verses rearranged, with no commentary of its own — so there is no
teaching to summarise. Its entries say what the braid makes and stop, in two
paragraphs and forty to eighty words. They were 340 words of quotations
chained with slashes, a median sentence of 175 words against the other books'
25 to 39, and the builder's floor of three paragraphs is relaxed for Book 7
alone because of it. The floor that remains catches an entry that failed to
get written: two paragraphs and thirty words.

**Otherwise a transcription** of the weekly table through seven templates,
one to a book. Nothing in those is composed, so nothing in them can be
invented, and the companion is never short of an entry while the summaries
are being written.

```sh
# 1. ask the page what it knows (needs a server on some port)
node tools/dump_week_data.mjs http://127.0.0.1:8731/index.html docs/week-data.json
# 2. build the entries — summary where one exists, table where not
python3 -I tools/build_companion_days.py docs/week-data.json index.html \
    companion-days.json docs/companion-summaries.md docs/companion-posts.json
# 3. every summary against its own post
python3 -I tools/check_companion_summaries.py docs/companion-posts.json companion-days.json
# 4. the app-claims sweep, which should flag nothing at all
python3 -I tools/check_companion.py index.html companion-days.json
```

### Writing a summary

Read the post. Write from it and from nothing else. Step 3 scores the
**proper nouns and numbers** in each entry against its own post, and any that
the post does not have is a fault — that is the "Isaiah 60:22" shape, a
citation the source never carried.

It has caught, so far, only my own habits rather than inventions: a verse
range merged out of two separate citations, a chapter-and-verse nobody wrote,
*Frankfurt* for *the Frankforter*, and a dozen transliterations the blog
spells its own way. **Match the post's spelling rather than aliasing the
check** unless the two really are one name; the alias list says which.

Two scopes are deliberately wider than one post. **Book 7** is the gathering —
the other six books' verses braided into one song, naming none of them — so
it answers to the week's seven posts. And a **Book 6** psalms post is often
bare psalm text with no commentary, so an entry for it must keep to the words
that are there; it cannot call the week Sukkot if its post never does.

**Rebuild it whenever the weekly table changes**, or the companion starts
saying last month's readings. Both steps are checkable by diff: re-run step 1
and diff `docs/week-data.json`, re-run step 2 and diff `companion-days.json`.
Either diff coming back non-empty means something upstream moved.

### Check the weekly table against the writing

```sh
python3 -I tools/check_week_table.py docs/week-data.json docs/companion-posts.json
```

Every week's reading has a post that names it, so the table can be checked
rather than trusted. **Run this after any change to the weekly table.** It
found four faults in one day, none of them visible from a single week:

- the prophets a week late from 24 to 50 (Yoel listed twice, as Yoel and Joel)
- the qualities a week late from 26 (Emunat Chachamim twice; two of the
  forty-eight sharing one cell at week 42)
- Chuldah missing from the prophets
- 31 of the 52 Levitical cities wrong — Jerusalem missing, the seven nations
  in weeks 40–42, daf of Nazir in 43–45, nothing at all in 46–52

A reader going a day at a time sees "the card says Nahum, the post says
Chabakuk" and patches that week. The cause — a duplicate nine weeks earlier —
only shows with all fifty-two side by side.

It reports repeats as notices rather than failures (Gath-Rimmon is twice in
Joshua 21), and it leaves out fields a post does not name: Book 4's Solomon
column holds a verse, not a reference, so there is nothing to match on.

It also checks the **shape of every post address** — Blogger gives each one
`/YYYY/MM/slug.html` and no other form. Week 8's Book 7 shipped with the
`.html` missing: a 404 in the companion, in the printed companion and on the
card. Nothing caught it, because the post's text had been fetched and cached
correctly, so every check that reads text passed and the only thing wrong was
a string nothing compared against anything. The shape can be compared, and it
costs no network call.

The companion's week is `(day − 1) / 7 + 1`. That matches the week the page
prints on all 364 days and all 28 intercalated ones — checked — so an entry
can never sit above the cards claiming a different week.

### The other companion, which is off

`companion.json` is a written 364-entry text, with its manuscript at
`docs/a-year-inside-the-day.md` and `tools/companion_from_md.py` to build it.
Nothing fetches it. Its own header marks weeks 1 and 2 as placeholder until
the real opening is written — creation as the creation of time, the six
thousand years, the Torah before the world — and those are the first fourteen
days a reader meets.

Its first version was AI-generated and invented a motto for this app, a verse
and a route. `docs/companion-audit.md` is the sweep that found it, the rule the
rewrite is held to, and six standing false positives in the checker — read
those rather than re-investigating them.

**Never invent or adjust a fact in Books 1 and 2 to make a sentence work**, and
never fill a gap in them by inference. Where two books disagree about a fact, or
a change would contradict one, say so and ask. Lands carry other names, and one
land may answer to more than one at once — and **no character anywhere carries a
real name**.

The Epilogue of Book 2 quotes a child's own handwritten book, which did name
three people, and those are **redacted to initials**: *a baby named D. His
parents were S. and A.* The quotation is otherwise word for word, and the
sentence after it still stands — *the child began in his own words and wrote
all of them* — because the child did write them; the redaction is the book's,
not hers.

This file used to say to leave that quotation exactly as it stood. The author
changed it. Should another name ever be needed there, redact it the same way
and rebuild the PDF: 14 pages.

**Book 1's Moose was the Donkey**, and is now named as him. An *old moose
friend* joined the boy in the Land of the Bulls for his third year, known
from the days he lived in the Land of the Donkey; forty lines later *his good
friend the Donkey* moves out of the Land of the Bulls to the Land of the
Donkeys. Same origin, same city, and the Donkey leaves the place the Moose
had joined him in — one friend under two names. The author confirmed it was
one friend; the rename is his, not an inference drawn here. Moose appeared
nowhere else in either book. Still 31 pages.

LibreOffice is broken in this environment; read `.docx` XML directly.

## The daily summaries

Several cards carry a text that turns every day, and a summary behind a
**today's summary ↗︎** button — the card keeps its length and the reading
stays what the card shows. Three sets are finished and two are being written:

| where | the daily text | entries |
| --- | --- | --- |
| Keter | Keter Shem Tov + Ohr HaChaim (`OHR_KITOV_DAILY`) | **432 / 432** |
| the companion | the seven KoT books (`companion-days.json`) | **364 / 364** |
| Malchut, Wed | Likutei Moharan, the night's lesson (`LM_DAILY_CYCLE`) | **364 / 364** |
| Malchut, Fri | the Zohar folio (`zohar-summaries.json`) | 22 / 358 |
| Gevurah | Tanach, two chapters a day (`summaries/tanach.json`) | 12 / 364 |

Those last two counts rot. The Tanach checker prints the live one — *"N of
364 days written"* — so ask it rather than trusting the row.

Three others carry no summaries and have no file yet: Chochmah's Torah Ohr /
Likutei Torah, Binah's Likutei Tefilot, Tiferet's Seder Birkas HaNehenin and
Yesod's Ben Ish Chai. **Netzach's `LESSONS` is not one of these and must not
become one** — its own comment says so: that shelf answers *what to do
tomorrow morning*, and a summary of the text is a different thing.

A set this long is **written, never generated**, like the Branches leaves and
the Tzedakah table.

### The Tanach cycle

All of Nevi'im and Ketuvim in a year: 742 chapters over 364 days, two a day,
with **day 250 taking Psalms 119–134 together** — Psalm 119 and the fifteen
Songs of Ascents, which is why that day is one reading of sixteen chapters
and the other 363 are 726. The year seals on Divrei HaYamim II 35–36.

```sh
# 1. the cycle, asked of the app rather than re-derived (needs a server)
node tools/dump_tanach_days.mjs http://127.0.0.1:8731/index.html docs/tanach-days.json
# 2. the text itself, cached outside the repo, then the check index inside it
python3 -I tools/tanach_source.py cache
python3 -I tools/tanach_source.py show 12 13 14      # read before writing
python3 -I tools/tanach_source.py tokens
# 3. every summary against its own chapters
python3 -I tools/check_tanach_summaries.py \
    summaries/tanach.json docs/tanach-days.json docs/tanach-tokens.json
```

**Read the chapters and write from them, not from memory.** These are famous
stories, and a familiar one invites the detail that is not in front of you —
the wrong king, a figure from the parallel account in Kings. That is the
"Isaiah 60:22" shape the companion's checker is named for, and it is likelier
here than anywhere else in this repo.

**The translation is the Koren Jerusalem Bible**, at the author's word:
*"I'm not a big fan of the JPS translation."* Metsudah was what he reached
for, and Sefaria carries it in two editions covering between them **81 of
the 364 days** — Judges, Shmuel, Kings and the five Megillot — and not
Joshua. Of the four English versions that cover the whole cycle, three are
JPS and the fourth is Koren, so Koren was his choice from the two that were
really on offer.

It is also the one that writes **Moshe and Yehoshua**, which is the app's own
voice everywhere else. The first twelve summaries were written from JPS and
were **rewritten from Koren** rather than having their names swapped — the
rule is to write from the text in front of you, and the text changed.

`fetch` **asserts the version it was served**. Sefaria answers with something
when a version name does not match, and what it answers with is JPS; indexing
that silently is the shape this file keeps recording.

**Koren's diacritics are folded on both sides.** It writes Yeriĥo, Ḥevron,
Yisra᾽el and Giv῾on — het as an h with a mark, and an alef or ayin inside a
name as a Greek koronis or dasia. The index and the checker strip those marks
and every apostrophe before comparing, so a summary may write Yeriho, Hevron,
Yisrael and Giv'on and still be checked. Two of those marks are **letters of
the name**, so both regexes must keep them inside a word: without that,
`Giv῾on` indexes as `giv` and `on` and the name can never match.

**The repo keeps the word index, not the text.** `docs/tanach-tokens.json`
holds every word and number each day's chapters carry — a shared vocabulary
of all of Nach with positions into it per day. The text itself is CC-BY-NC
and not ours to commit, and the cache the writing is read from lives in the
scratchpad. A checker that needs the internet fails on a train.

Sefaria is fetched with **`return_format=text_only`**. The default serves
each footnote's prose inline — *"the districtadistrict Meaning of Heb.
uncertain. of Dor"* — which is unreadable, and which would put *Emendation*,
*Cf.* and *Deut.* into the index as words the chapter contains, licensing a
summary to use them.

**What the checker scores, and the two holes it had.** Only capitalised words
and figures: a summary is paraphrase, so its verbs are the writer's own.
Scoring every word fired 128 times on eight good summaries; scoring only
capitals fired twelve, on *Twelve*, *Circumcision*, *Sun*, *West* — ordinary
English at the head of a sentence. What works is capitals, matched
case-insensitively against the day's whole vocabulary, with sentence-openers
skipped.

A sentence-opener is **a full stop and nothing else**. A colon was in that
list, and a planted *"five daughters: Miriam"* went straight through — a
colon is what introduces a list of names, which is where names live. An em
dash was in it too. Found by planting four faults and watching only three
fire; **plant them again after any change here.**

**Entries are keyed by the day and carry the `ref` they were written from.**
The key is a date and the summary is of a text, so if `TANACH_FLAT` ever
moves, every key stays valid and every summary after the edit is quietly
about the wrong chapters — nothing throws and the card reads plausibly. The
`ref` is the guard: the checker compares it against the app's own reading for
that day and fails on a mismatch.

**The disclaimer rides in the file, and nothing renders without it.** These
are written by A.I. from the text, `summaries/tanach.json` carries that
sentence in a `disclaimer` field, and the render draws a summary only when
both the entry and the note are there. Do not move the note into the page.

The file is **fetched, not inlined** — ~826 bytes an entry is ~294 KB for the
cycle, and this page is served cache-first. The service worker's same-origin
JSON rule holds what was fetched, so a day already opened still has its
summary offline, and a reader who never opens one pays nothing.

**The lookup folds.** It reads `tanachInfo.dN`, not the raw day: the cycle is
364 and a leap year is 392, so the last 28 days come round to the cycle's own
first 28. The card always folded; the lookup did not, and would have gone
blank for those four weeks as soon as they had summaries to show.

Days 1 and 359–364 are **not reachable on the default toggle** — that is the
year seam `check.mjs` already measures as *"357 by default, 16 of the tail
behind the toggle"*, not a fault here.

## My Students

A shut fold between Branches and the footer, holding links to sites the
author's students built. **Written by hand in `index.html` and nowhere
else** — nothing generates it and nothing fetches it, the same rule the
Branches leaves and the Tzedakah table are kept under.

It wears the **Branches chrome** — `class="branches"` with its own ids — so
it has no look of its own and cannot drift from the fold above it. The only
CSS of its own is the list. `toggleStudents` is `toggleBranches` without the
two loaders, kept separate rather than generalised: there is nothing to
fetch, and one more fold is not a pattern.

**The links are exactly as given**, including the two that do not point at a
front door: one goes to a `sources.html` and one carries a `#background`
fragment. That is where the author chose to send a reader.

**Two Roads to Freedom is the name of the whole project, so no row carries
it.** The author's word, after a draft in which three rows did: *"The whole
project is Two Roads to Freedom, so the individual names should be
something else."* Each row is what that one site is called once the project
name is taken off it — *The March* out of "Two Roads: The March", *Echoes of
Freedom*, *Covenant & Liberty*, *Mission-US Style RPG* out of the second
half of its own title — with a line of that page's own words beneath.

**Read the page before labelling it.** The first version of this fold said
*Two Roads to Freedom* eight times, because every `*.github.io` host was
blocked and the URL was all there was to go on. The hosts are on the
environment's allowlist now, added for this and approved by the author, and
five of the eight turned out to be called something else entirely.

**Two rows are descriptions, not names**, because their pages give none —
one is titled only by the project and is the only site with a video series,
the other calls itself a school history exhibit. Both say what the site is.
Replace them the day better names are known.

**No student is named**, because no page names one. The bylines on those
pages are Henry Knox and John Glover, not their authors.

**One row has no second line** and must not be given one: that site builds
itself with JavaScript, so the file that arrives holds its title and nothing
else. It is the reason for `min-height` on the row.

**The 44px rule, measured rather than rounded.** A row with two lines
clears it on its own. The one-line row does not: with 11px of padding it
came to 42. So the row carries `min-height:23px` as a floor, which is a
*content-box* height because this page's global reset is dead — see *Two
faults left standing*.

While the rows were one line each, the padding had to be 13px: the text
alone is 19.6px, so 11px gives 41.6 and 12px gives 43.59, and both *round*
to 42 and 44. **A probe that rounds passes a row that fails.**

## Panes and cards

Each card has a face and four panes. `_paneKind` files a detail block:
`.maalah.yom[data-wane]` → Mi'utim, `.maalah` → Ma'alot, `[data-rebbe]` →
Menorah, `[data-shelf]` or text opening with ✡ → Stars. `_paneTakeFace` moves
`.malchut-ksa-row` / `.malchut-section` off the face into a pane, filing by
`_paneKind([row])` — not by a fixed destination. `_paneTrim` hides a pane
button whose body is empty.

### A pane reads in the page's own order

`buildCardPanes` files **sources**: each opened wrapper, then the detail
itself for whatever is left. That list was built wrappers-first, so a reading
inside a wrapper was filed above everything standing before it on the page.

Malchut's detail is one wrapper at the foot — `#malchut-detail`, which holds
both a מיעוט and the Rebbe — so its **מיעוט ט״ו, Rav Shlomo Katz, was filed
above י״ג and י״ד** and the pane read 15, 13, 14. The author saw it: *"these
last three Miutim are out of order, Rav Shlomo Katz should be last."*

**It came right by itself on the next render, which is why it was never
caught.** Once the column has been emptied, `det` is no longer a source — the
*"emptied once, never a source again"* rule — so only the wrapper re-files,
and re-filing appends at the end. Sampled every 150ms from first paint:

```
+150ms   15, 13, 14
+300ms   13, 14, 15      and stable from there
```

150ms on a desktop, and for as long as the second render is away on a phone.
**A fault that heals itself is still shipping**, and nothing in `check.mjs`
could see this one: every check reads a settled page.

`sources` is sorted by where each source's first node stands, `det`'s being
its first child that is neither a wrapper nor a rule, since those are what it
will file. The pane then reads the same at every moment. Checked: one state
over nine seconds instead of two, all nine cards' panes unchanged, and the
order holding across forced re-renders.

The numbers themselves are not the test — the **page's order** is. Read down
the stack the מיעוטים ascend (Chochmah 4 … Malchut 13, 14, 15) and the מעלות
descend (Chochmah י״ב … Malchut ג׳, ב׳, א׳), because the climb starts at the
foot. So Malchut's Ma'alot pane reading 3, 2, 1 is right and was left alone.

### Tzedakah

The day asks for four things — **meditation, prayer, study and action** —
and they are four movements, not one journey. The meditation comes down,
Keter to Malchut; the מעלות climb back, Malchut to Keter; the מיעוטים come
down again; and **the deed rises, Malchut to Keter**, because Malchut is the
world a deed happens in and nothing descends into it to act. So the ten
funds are read from the bottom up: `fundOrderUp()` reverses the reading
only — the ordinals index `TZEDAKAH` itself and `kotFundSteps` is written
in them, so reversing those would silently move what a reader had chosen.

The Menorah pane is the action. `TZEDAKAH` in `index.html` holds one fund per
Sefirah (Chesed, Yesod and Malchut hold more than one), and `_paneTzedakah`
puts it **under the master's name and above his Torah**: the menorah and the
name head the pane as they always have, and beneath them come the deed, the
learning and the niggun, in that order. **Written by hand, never generated**
— the same rule the Branches leaves are kept under.

It is placed against the heading rather than against the pane, because on
Keter the heading is not a child of the pane: label, text and meta are one
box and the block belongs inside it. The lookup for an existing block is
likewise unscoped (`body.querySelector('.tzedakah-block')`) — scoped to the
pane's own children it found nothing on Keter and built a second block on
every pass.

Done again on every render, because the filing empties and refills the pane
and its nodes land after whatever is there. A block already in place is left
alone.

The ladder's fourth line and the row's fourth column both read this table.
`kotFundSteps` holds which of the ten a reader has undertaken, the same
shape as `kotPrayerSteps`; the ordinals index `Object.keys(TZEDAKAH)`, so
the table's own order is the only list of the ten. The Action line hides in
the hour of a fund that is not undertaken. **No fund is ever marked or
counted** — giving happens on somebody else's page.

What the Action column counts is the menorah: `#rebbe-count`, the ten
bearers lit as they are gathered, written by `applyStarState` beside the
`nR` it already had. Kindling a light is a deed, so that tally sits with
the action and not at the end of the moon's row, where it was while the
stand was drawn there and read as part of the learning.

A reader can add funds of their own, kept in `kotFundsOwn` as
`[{sef, label, url}]` and nowhere else. **Nothing draws a fund from
`TZEDAKAH` directly** — the pane, the window, the chooser and the ladder
all ask `fundsFor(sef)`, which merges the written ones with the reader's,
flagging the latter with a third element so they can be marked *yours*.
`fundCleanUrl` adds `https://` to a bare host and refuses anything that is
not http(s), which is the one way a stored string here could do harm.
`_paneTzedakah` keeps a `data-sig` of what it drew, so a fund added or
dropped rebuilds the block instead of leaving the old one in place.

Three things lean on the order, so check them after any change:

- The master's own book is named by CSS, not by a pass:
  `.tzedakah-block + *:not(.ps-niggun):not([data-rebbe])::before` draws a
  TORAH flag on whatever follows the funds. A `::before` rather than a span
  because that element is rewritten by render on the nine cards and by a
  fetch on Keter, and a span inside it would be wiped within the second.


- `renderRebbeNiggunim` walks forward from each `[data-rebbe]` heading to the
  next bearer, and puts the melody there. It used to stop at
  `.tzedakah-block` as well, which was right while the block stood at the
  foot of the pane; with the block between the name and the Torah that stop
  would put the niggun above both, so it is gone.
- Every Menorah pane is now non-empty, so `_paneTrim` never hides that button.

Keter's panes are static markup rather than built by `buildCardPanes`, so
`_paneTzedakah` is called for `.keter-panes` by name.

### A reader's own

Two of the four kinds can take additions, and two cannot. The difference is
in the storage, and it is not an accident:

```
maalotMask()  … & 32767   15 bits — the fifteen Songs of Ascents
yomMask()     … & 32767   15 bits
prayersMask() … & 1023    10 bits — the ten Sefirot
medMask()     … & 1023    10 bits
funds         … no mask           nothing is marked
```

The thirty and the ten faces are **closed structures**, not lists: there is
no sixteenth מעלה, and a face is computed by `_faceOf()` from what the card
already holds rather than chosen. So "your own" exists where it can:

- **Funds** — `kotFundsOwn`, merged by `fundsFor(sef)`. See above.
- **Companions** — `kotStarsOwn` as `[{sef, label, url}]`, `url` optional.
  `_paneStarsOwn` draws them at the foot of that Sefirah's **Stars** pane
  with their own `.star-mark[data-own]`, so the ordinary click handler and
  `starsSet()` mark them for free. The id is `starsOwnId()`, not
  `starIdFor()`, so it cannot collide with one of the day's and survives the
  pane being rebuilt. Added from the **path chooser's** foot, under a
  heading that says they are not among the thirty.

  **They must stay out of the ring.** The eleven stars are twenty-two halves
  and the day has exactly twenty-two companions, so `applyStarState` files a
  `[data-own]` mark into `litOwn` rather than `lit`. Without that they are
  either clamped away by `Math.min` or they fill a half belonging to the
  day's own. How many are gathered is said in the Study column's title.
- **Prayers** — `kotPrayersOwn` as `[{sef, label, url}]`, `url` optional.
  These *do* join the heart: it has never counted to ten but to
  `prayerSteps().length`, which is already five or seven for most readers,
  so an eleventh undertaken thing belongs in the count rather than beside
  it. That is the difference from the ring, whose eleven are a geometry.
  Marked in a key of their own (`kotPrayersOwn:<date>`, derived from
  `_prayerKey` so the two cannot fall on different days) rather than in
  `prayersMask`, which is ten bits and holds the ten. They live in the
  window the heart opens, not on the cards — the ten tags sit in a label
  column with no room for an eleventh. Added from the prayer chooser's foot.

The two forms toggle **by index**, not by id: an id built from a reader's
own words would have to survive being quoted into an `onclick` attribute.

### The travelling bar

**Four** doors beside the lit step, in the day's own order: `.kt-med` (the
hour's face), `.kt-pray` (its prayer), `.kt-study` (the step) and `.kt-act`
(its menorah). Each is a chip — outlined while undone, filled in its own
colour when done: blue, red, gold, gold. The step and the menorah share
gold because gold is the step's colour everywhere here; the shapes tell
them apart. The action's "done" is **the bearer being gathered**, because
the fund itself is never marked; the door goes to the pane where both
stand. The step's "done" is `_hourStepIdx(currentOffset) === -1`, the same
test the ladder skips the step on.

**All four go up together or none does.** Each used to answer for itself,
so an hour whose fund was set aside showed two chips and an hour outside a
prayer's window showed one — a ragged row reads as something having gone
missing rather than as a set. `_travelMarks` gathers what each can say in
`ups` and applies one verdict to all four at the end.

The study chip draws a **bare rim**, not the counter's moon: that one
carries `maalot-moon-rim` and `maalot-moon-fill`, and a second copy would
put duplicate ids in the document — the same trap the flame is kept out of,
where a cloned `med-clip` made the bar's flame fill from the counter.

`_travelMarks()` must be called from wherever a mark is taken. The faces
and the prayers already did it; `applyStarState` did not, because until the
third door the bar carried nothing that depended on star state — so the
chip lit only on the next render. It calls it now.

### The meditation face falls through to the heading

**`_faceOf` cannot fail.** It walks a chain — the card's `FACE_RULE`, then the
first non-position `<strong>`, then the first block, then the sub-text — and
**ends at the card's `.sefirah-cycle-name`, which is a heading and never a
face**. So when a card's face stops being findable, nothing throws and
nothing fails. The ladder quietly starts naming the section instead of the
day, and it reads plausibly enough that nobody looks.

It happened twice in one sitting and **shipped twice**. Chesed's day-Name was
the only bold thing on that card that was not a number, so `_strongFace`
found it by accident. The rewritten face bolds a number on every line:

| version | what the Ladder named |
| --- | --- |
| v374 | `יבמ` — the day's Name ✓ |
| v375 | `וְיִשְׁמְרֶךָ` — the gold blessing word |
| v376–v377 | `Shem Ayin-Bet — 72-Day Cycle` — the card's own heading |

So **a card whose face a reader meditates on must name it outright**, not
leave `_faceOf` to find it. Chesed has `#chesed-day-face` and Gevurah has
`#gevurah-day-face`, each with a one-line `FACE_RULE`, and both survive the
face being reshuffled under them. On Gevurah the span sits on the **Face**
line, and on the three break-days — which have no face — on the **Season**
line, so the standing rule that a break-day names its Chaya is kept by the
meditation too.

`check.mjs` has a **`faces`** section for this: all ten cards must name a
face, and none of it may equal that card's own heading. Landing on the
heading is the signature of the whole class and costs one render to ask.
Proved by reverting the fix and watching it fire:

```
FAIL the meditation face — Chesed: the face is the cycle heading,
     "Shem Ayin-Bet — 72-Day Cycle"
```

Every other check passed through both broken versions, because **every other
check reads the card and this one reads the ladder**.

### The meditation flames

`injectMedMarks` puts each card's flame **inside** its first
`.sefirah-main-text`. So anything that rewrites that element throws the
flame away, and only the next render puts it back.

Yesod is the one card whose face is written by a second function with a
caller of its own — `displayParasha`, which `render()` calls and which is
*also* called at DOMContentLoaded. When that second call lands after the
marks have gone in, Yesod is left the only card without a flame for the
rest of the visit. Reproduced on the live build: one `displayParasha()`
and Yesod alone loses it.

`displayParasha` asks for the marks again at both its exits now. Anything
else added that rewrites a card's main text must do the same;
`injectMedMarks` only fills a host that has no mark, so asking is cheap.

### The dial's name, and its unit

The dial is **מַעֲלוֹת הַזְּמַן** and its fifty-two half-hours are
**steps**. One of the four panes on every card is also **מעלות**, and the
thirty readings are steps in prose 48 times over. **Both overlaps are
settled rather than open, and neither is to be renamed again.**

Four candidates were tried in one sitting and each was worse than the step
it replaced:

- **stretch** — what the unit was. Not a climbing word, which was the
  objection to it.
- **מדרגות / rung** — already the word for R. Pinchas ben Yair's ten, for
  the Ramchal's ladder, for `pathAddRung` and the path chooser's own offer
  of "another rung", and for the micro-step's `Rung N:` detail row. It did
  not resolve the collision; it moved it onto a word carrying three things
  already.
- **week** — what the fifty-two actually are, and the one candidate with
  nothing in its way. Declined.
- a title without מעלות at all — declined; the dial keeps its name.

The lesson is that every climbing word in this app is spoken for, so a
fifth synonym is not available. What carries the distinction instead is
**prose, in both depths of the dial's ⓘ**: both are steps and both climb,
but these are the steps of the clock, fifty-two half-hours, and those are
the steps of the learning, of which there are thirty. Said outright rather
than left to be noticed.

A **"Dial" line at the head of Today's Ladder** was built three times and
rejected three times. The four lines under it are already in the journey's
order; what the block does not do is name where to begin. Leave it so.

#### The band straddles Chatzot, and Keter / Da'at was never once named

`weekAtH` found the Mochin only at `h >= SEVEN_END`. The band opens there —
23.183 dial hours, 12:54 AM — but it **closes three steps later at 24.603**,
which is 0.603 PAST Chatzot: 2:19 AM, the hour `NIGHT_FLOOR_H` already calls
*"the band's close"*. `nowH()` wraps at 24, so that tail was unreachable:

- **week 52, Keter / Da'at, was returned on no minute of any day**
- Binah stopped eight minutes short, at Chatzot instead of 1:51
- 1:43 to 2:19 read as weeks 1 and 2

**The fifty-two do not fit in a day, and that is deliberate.** `STEP` is
`SEVEN_END/49` = 28.388 min, so 52 steps are **24.6 hours**. The comment over
`MOCHIN_STEP_MIN` names the surplus — *"the forward overlap comes to 8.92
days against a lived mean of 9.05"* — and keeps one step for all fifty-two on
purpose. So 1:43 to 2:19 is double-booked and **one of the fifty-two must
lose it**: the overlap is 36 minutes and a step is 28.4, so a whole step is
always swallowed, whichever way it goes.

It goes to the Mochin, at the author's word: *"show the Mochin and not the
ones they overlap with."* So **Chesed of Chesed is never "now"** — its whole
arc, 1:43 to 2:11, lies inside the band.

**That is the year, not the price of the fix**, and this file recorded it as
a cost for a day. The author's word again: *"Chesed shebeChesed is hidden,
just like in the 52-week year itself."* The comment over `weekHours` had
already said the same thing from the other side — *"weeks 50–52 hold the rest
and spill past the seam — the year as lived, where nothing runs alongside
Chochmah or Binah and only Keter/Da'at overlaps the year that follows."* The
band's tail past the seam is h 0 to 0.603 and week 1's arc is 0 to 0.473, so
**what the Mochin stand over is the first week of the year that follows.**
The dial hides it because the year does. Week 1 is still drawn on the ring,
and weeks 2 to 49 are untouched.

Said in the dial's ⓘ at both depths that mention the band — `main` in a
sentence, `advanced` in two. The `beginner` depth does not name the Mochin at
all and was left alone.

```
week 49   00:26–00:54
week 50   00:54–01:23   Chochmah
week 51   01:23–01:51   Binah
week 52   01:51–02:20   Keter / Da'at
week  1   never — inside the band
week  2   02:20–02:40
```

**Only this one reading changed.** The step is untouched, `weekHours` lays
the arcs out exactly as before, and `NIGHT_FLOOR_H` and the night plan are
not touched — narrowing the band to fit all fifty-two was the other candidate
and it would have moved the night's floor from 2:19 to 1:43 and lengthened
the mishmar by 36 minutes. That is a change to the night plan, not to a
caption, and it was declined.

Checked all **1440 minutes** of a day: every week from 2 to 52 is reached,
week 1 is the only one that is not, and the three Mochin take a full step
each.

### Today's Ladder is one line

The block asks **one thing**. It shows the next of the hour's four still
undone, in the order the day's work goes — **the face, the prayer, the
step, the deed** — all of them the Sefirah's whose hour it is. Mark one and
the next comes up. Four lines at once was a menu, and a menu is not an
instruction.

`_ladderDone()` answers all four with **the same tests the travelling bar's
chips fill from**, so a line and its chip can never disagree. The deed's
"done" is the bearer gathered, because a fund is never marked.

**Catching up comes last.** The hour's own step is third, where the order
puts it (`_hourStepIdx`); anything outstanding from earlier is offered
again *after* the deed. That is the Baal Shem Tov's rule for the Psalms of
Elul, already written into `_pathNow`: today's portion first, the backlog
after, never before. An hour holding none of the thirty skips the step
rather than borrowing somebody else's to stand in third place.

**`_ladderNext` and `_ladderShow` are two questions, not one.** The first
is what is being *asked for* — null when nothing is, which is what lights
nothing and hides the bar. The second is what to *draw*, and when nothing
is asked it keeps the last line up in its done state so the block is never
empty. Collapsed into one, the line reading *"Done · the month complete"*
was lit as though it were still being asked for.

**No verb.** The lines carried one for a while — `Dwell on`, `Say`, `Read`,
`Give`, in a `.t-do` span after the chip. The pill already names the kind,
so the verb said it twice, and the bar inherited it because
`_travelTextFrom` strips the chip and the arrow but not that span. Gone:
the CSS, `_ladderVerb`, `_ladderVerbFor` and the call.

**The wrapper hides, never the row.** Rows go away by `.ladder-off`
(`display:none !important`), not by their own `style.display` — each
builder writes that to say whether the row holds anything at all, and
`_travelMarks` reads exactly that to decide whether to draw the row's chip.
Those chips are the only way to reach the other three now.

`applyLadderNext` also runs on the **30-second beat**, because which of the
four is asked for turns with the hour.

**Three** places have to stay honest with this, not two: the welcome box, the
Help Guide's **Where to start**, and the ladder's own **ⓘ** (`CYCLE_INFO.ladder`).
The first two have twice said the ladder "names all four and goes straight to
each", and twice been made false by a change here.

The ⓘ was the one nobody listed, so nobody checked it, and it rotted longest.
Its beginner and main depths still described **four lines** with a gold rule
down the lit one, and said that line carried **a verb** — a design removed
twice over, the fourth row when the block became one line, and the verbs in
this file's own "No verb" note above. It is rewritten around the four
movements and their directions. **Check all three after any change here.**

**Three said where the block sits, and none does now.** The welcome box and
the Help Guide both placed it "under the date", and the comment over
`#today-block` said the date was "in the bar directly above" — all three went
false the moment the companion moved up between the two. The locators are
gone rather than corrected: a sentence that says what the block *does* cannot
be falsified by moving it, and these have now rotted three times between
them. Do not put a position back into any of them.

### The companion comes first

`#companion` sits between the date bar and `#today-block`, above everything
else on the page. It is for the reader who has just arrived and does not know
what a Sefirah is, and the ladder asks that reader to do one of four things
before anything has explained why. It is shut by default and about 117px
tall, so a reader who already knows scrolls past one line and a two-line
peek. It stood below the ladder and below the welcome box until then.

### One gap down the column

Every card in the stack above the Sefirot is **16px** from the one before it:
the week artwork, the date bar, the companion, the Ladder, the welcome box
and the crown. They had drifted to 16, 24, 14, 12 and 24, which on a phone
read as the companion sitting closer to the Ladder than to anything else.

```
.week-card        margin: 16px auto
.date-bar         margin-bottom: 16px
.companion        margin: 16px 0 0
#today-block      margin: 16px 0 0
#kot-welcome      margin: 16px 0 0   (inline)
.keter-title-row  margin: 16px 0 0
```

**These are collapsing margins, so one stray value wins the whole gap.** The
date bar's old 24 beat the companion's 14 and made the first gap wider than
the second — the drift was invisible until two of the five sat next to each
other. Change one and change them all.

`.keter-card` keeps `margin-top: 0` on purpose: its own comment says the
heading and the dial are **one card, not two stacked**, so the crown's
heading carries the top of one outline and the card below carries the bottom.

### The acrostic psalms are not one verse a letter

Chochmah's 22-day cycles name a verse for the letter of the day, and two of
them were mapped **arithmetically** — `d => 34:${d+1}` and `25:${d}`. Both
psalms are missing the **ו** verse, so from day 6 onward every day sat
against the wrong letter, and the extra **פ** verse each closes with
(25:22, 34:23) landed on ת. Seventeen of twenty-two wrong in each.

Psalm 25 also has no **ק**: 25:18 and 25:19 both open with ר.

Both are hand-mapped now and checked verse by verse against `ACROSTIC_HE`,
which this file already holds — so the check costs no network call. A
letter the psalm does not have is `null`, and the card draws nothing:
`if (_raw)` guards it, the same way cycle 17 carries its ten empty days.

**A first-letter check gives false positives**, so do not "fix" the others
on one. The first verse of Psalms 25 and 37 takes its letter from the
second word (אליך, אל), Psalm 37's ת is the second letter of וּתְשׁוּעַת,
and Psalms 9–10 are a broken acrostic in the Masoretic text whose list here
is deliberate. Cycles 1 and 4 were examined and left alone.

### By the hour, or in order

Two modes, in `kotLadderMode`, chosen by two pills at the foot of the
ladder, **drawn with the app's own `.year-toggle-pill` / `.year-pill-btn`**
rather than anything of their own. Written fresh they were given 17px of
padding to reach the 44px tap target, which made them 46px slabs — exactly
what the note three hundred lines above the toggle's CSS warns against,
where growing a control "turned the Diaspora/Israel pill into a slab". The
control keeps its drawn height of 24px and the `::after` overlay does the
reaching. `white-space: nowrap` is the one rule of their own: "by the hour"
is three words where "Diaspora" is one, and at the largest text size it
wrapped and doubled the pill's height. **By the hour** (the default) asks for this hour's own four. **In
order** releases the clock and walks the four movements end to end, in
their own directions:

```
meditations   Keter → Malchut    1…10          medStepHas / medHas
the prayer    its own hour       the hour's    prayersMask
מעלות          Malchut → Keter    idx 0…14      pathSteps / _stepMarked
מיעוטים        Keter → Malchut    idx 15…29     (one pass: pathSteps is sorted)
מעשה          Malchut → Keter    fundOrderUp   bearer gathered, never the fund
```

**The prayer is never released from the clock, in either mode.** A prayer
has its hour in a way a face and a reading do not. But in order it sits
**after the meditations**, not ahead of them: the descent from Keter to
Malchut is one movement, and a prayer in the middle would break it in
half. So the meditations are never interrupted, and the prayer is the next
thing asked for once they are done — before the climb, and still waiting
while it is unsaid.

`_ladderFreePick()` returns the first undone thing in that order, and
`_ladderFaceSef()` / `_ladderActSef()` say which Sefirah each row is about
— the hour's by the hour, the movement's in order. **They must stay
separate:** the meditations come down while the deeds climb, so in order
the face row and the action row are rarely the same Sefirah and cannot be
made to share one.

Four things read those two: `applyTodayFace`, `applyTodayAction`, their
`todayFaceGo` / `todayActionGo` doors, and `_travelMarks`, so the bar's
chips answer for the same Sefirot the rows do. The study row passes
`{off:0, idx}` to `_todayLine`, which writes `dataset.idx`, so `todayGo`
follows without being told.

The study chip's "done" differs by mode: this hour's steps all marked
(`_hourStepIdx`) by the hour, none of the thirty left at all in order.

### Two cards nest, and two are read one count to a line

Binah's face reads **where the day stands in the smallest cycle, then that
cycle, then the large one**, and the tag under it repeats the large cycle
with the absolute day. Netzach holds the same shape and was not using it: it
led with the absolute day and left the nesting unsaid.

```
Binah     Day 6    · Week 2  · Cycle 2    >>  Cycle 2  · Day 13 of 49
Netzach   Day 7    · Level 3 · Cycle 2    >>  Cycle 2  · Day 27 of 41
```

**Chesed and Gevurah were made to nest and both have come back out of it.**
Each now reads **one count to a line, a number and its own name**, which is
the section below and the one after it. Chesed had `Mishmar 14 · Word 3 ·
Cycle 1` over a tag saying `Cycle 1 · Name 62 of 72`; Gevurah had `Letter 16
· Face 3 · Season 1` over `Eagle's Face of the Ox שׁוֹר · ט`.

**Neither carries a tag any more**, because on both the face now says the
count the tag was repeating.

**Netzach was the fourth and nobody had noticed.** Three rows stand under
its face — **Day**, **Level/World**, **Cycle** — and the face named only two
of them, so the middle count had no number anywhere on the card.

The first attempt printed `Day 23 · Level 3 · Cycle 2` — the absolute day
beside the level, which says the large count twice and the small one never.
The face takes the day **inside the level**, as Binah takes the day inside
the week, and the absolute day goes to the tag where the other three keep
theirs. Ten days to a level, four levels to the forty: the level is
`Math.ceil(day / 10)` and the day in it `((day - 1) % 10) + 1`.

**Day 41 keeps the plain day**, as Gevurah's break-days do. It is Yechidah
in Adam Kadmon, which stands *above* all four rather than being a fifth, so
it has no level to name — and `Math.ceil(41 / 10)` would otherwise index a
fifth that is not there. The guard is in both places for that reason.

**The trap that cost a round here.** Three statements below the face stood
`cards[5].querySelector('.sefirah-tags').innerHTML = ''`, meant for the foot
row. Once the face contains a `.sefirah-tags` of its own, `querySelector`
returns **that** one — so it emptied the tag just written and left
`<div class="sefirah-tags"></div>` behind. Both branches now say
`.sefirah-content-col > .sefirah-tags`, which the child combinator keeps off
anything nested in the face. **Any card that grows a tag inside `*-main`
needs its foot-row selector checked the same way.**

Checked across 44 consecutive days and a cycle roll: the level agrees with
the Level/World row on every one, the tag counts to 41, the foot row stays
empty, and the forty-first prints no level.

#### Chesed is one nest, and the face shows it

This section said the opposite for a while — that 5 × 72 and 15 × 24 were
**two factorings of the same 360 days**, and that the four lines were two
separate reckonings standing apart with 6px between them. That is true of the
year and **false inside a cycle**, which is where a reader stands.

The author put it back on the table himself: *"I feel like the Mishmar still
fits nicely into 72."* It does, exactly:

```
Name = (Word − 1) × 24 + Mishmar
```

held on **348 of 348 ordinary days**, with no exception. 72 = 3 × 24, so the
three words of a cycle **are** its thirds and the mishmar is the day inside
one of them. Fifteen words looks like a second grid, but fifteen is five
threes: three to each cycle. One nest, three levels, and the Name is not a
fourth — it is the same position written as one number instead of two, the
way `day 70 of the year` and `11 March` are one day.

```
Cycle     72 days     five of them
  Word    24 days     three to a cycle
    Mishmar  1 day    twenty-four to a word
```

**The boundaries are the proof, not the arithmetic**, because a second
reckoning would cut across. Read off the live card:

```
day  16   Cycle 2 · Word 1 · Mishmar 24 · Name 24
day  17   Cycle 2 · Word 2 · Mishmar  1 · Name 25     ← the word steps,
                                                        the Name runs on
day  64   Cycle 2 · Word 3 · Mishmar 24 · Name 72
day  65   a silent day
day  66   Cycle 3 · Word 1 · Mishmar  1 · Name  1     ← all three reset
```

No word ever begins in the middle of a cycle, on any of the 360 days. So the
face is **four lines in one group**, rising from the inside out as Binah's
and Netzach's do, with the Name at the head because the Name is what the
day's meditation is — the author's choice from three orders:

```
Name 49 (והו)
Mishmar 1 (יְהוֹיָרִיב)
Birkat Kohanim · Word 3 (יְבָרֶכְךָ ה׳ וְיִשְׁמְרֶךָ)   ← the third in gold
Cycle 1 (בְּרֵאשִׁית · משה ואהרון)
```

**Birkat Kohanim is named on the face**, not only in the detail. *"Blessing
Word 1"* says neither which blessing nor whose, and the detail that did say it
is filed into a pane by `_paneTakeFace`, so most readers never reach it.

**The Cycle's name is its lobe.** `_lobe` is `CHESED_LOBES[cycle - 1]`, the
app's own mapping, already drawn in the detail's *Lobe of the Lung* row.

**The soul of the cycle stands in the Cycle's own parenthesis**, beside the
name of the book — the author's ask. It was a second gold tag at the foot
before that, and a bare line of the face before that again.

This note used to say the parenthesis **had been measured and had lost**:
*"`Cycle 4 (בְּמִדְבַּר · הבעל שם טוב)` wraps at 390px, so four cycles drew at
108px and the fourth at 136 — one ragged card in five."* That measurement was
of a different face, and it was reporting a wrap as though a wrap were the
fault. **It is not. An orphan is**, and the fix is non-breaking spaces, not a
shorter line. Measured again, at 390px against the 208px column:

| | normal | large | larger |
| --- | --- | --- | --- |
| `Cycle N (lobe · soul)` whole | 148–219 | 170–252 | 192–285 |
| the head, `Cycle N (lobe ·` | ≤118 | ≤136 | **≤154** |
| the tail, `soul)` | ≤113 | ≤130 | **≤147** |

Both halves fit the column at every size, so the line can always break into
two and **can never overflow**. Cycles 2 and 3 never wrap at all; 1, 4 and 5
wrap at the two larger sizes.

**Three lines carry ` ` so they break only where they should**, which is
the trick `_wingLine` on Gevurah already uses:

- `Cycle N (…)` — the only break left is the middot inside the
  bracket, so the soul keeps its own closing bracket.
- **the soul's `<bdi>` is also `white-space:nowrap`**, and the nbsp is not
  enough without it. Two of the five souls are two words — משה ואהרון and
  רבי נחמן והחוזה — so the browser took the last break that fitted, which at
  `larger` was *inside the soul*, leaving `ואהרון)` alone on a row.
- the Birkat Kohanim line — **this one was a live fault, not something the
  change introduced.** It is the longest line on the card, 230px against 208
  on 156 days of 400 at the DEFAULT size, and it was putting `(וְיִשְׁמְרֶךָ)`
  alone on a row — the exact orphan this file already records as having
  killed an earlier shape of this face. It had come back and was shipping.
  The nbsp holds `Birkat Kohanim` and `Word N` each together but **not** the
  bracket to the number: the line is meant to break before it.

**The bracket holds all THREE of the cycle's words, with the day's own in
gold** — the author's ask, and the shape the detail row has always had. It
held the one word alone for a while, which said which word without showing
what it is a third of.

It costs almost nothing, because two of the fifteen words are `ה׳`:

| | normal | large | larger |
| --- | --- | --- | --- |
| three words, widest of the five cycles | 112 | 129 | **146** |
| one word, widest | 50 | 57 | 65 |
| the prefix `Birkat Kohanim · Word N` | 166 | 190 | **215** |

So the Hebrew is **pinned**, as the soul is: at 146px against a 208px column
it can never overflow, and pinned it cannot break between two of the three
and strand one. At `normal` and `large` the line is two rows, the prefix then
the bracket; at `larger` the prefix alone is 215px, so it takes a third row
rather than splitting the Hebrew.

Checked over 368 ordinary days: **all fifteen cycle-word pairs seen, the gold
word is the day's own on every one**, every bracket holds all three, and no
overflow at any size.

**Gold alone did not mark it, and the author said so: *"one cannot tell that
the first word is bold."*** `--gold` is `#5f490d` against `--ink` `#1e1a14`,
and on a vocalized Hebrew word at this size the two read as one colour. The
day's word carries `font-weight:600` as well now, in the detail row too.

Rendered side by side, gold alone was invisible, gold at 600 was plain at a
glance, and dimming the other two to `--ink-dim` did less — and would have
meant dimming words of the blessing.

**600 is a real weight, not a synthesized one.** The Hebrew file is a
variable face declared `font-weight: 300 700`, and the Cormorant Garamond
Hebrew range these cards draw in covers 300 to 600. Faux bold would have
thickened the nikud into the letters. It costs **2px**: the widest pinned run
goes 146 → 148 at `larger`, against a 208px column, with no overflow on any
of 368 days at any size.

**The nbsp is a trap for hand-written probes, and it caught me at once.** A
probe matching `/Cycle (\d)/` with an ordinary space does **not** match a
`Cycle` followed by U+00A0, so it returns null and the check quietly compares
nothing — the silent-failure shape this file already warns about. `check.mjs`
is safe only because every reader of these lines normalises first: `flat()`
is `innerText.replace(/\s+/g, ' ')`, the leap sweep's `chesed` does the same,
and JS `\s` matches U+00A0. **Any new probe must normalise too.**

**The day of Av is not on the face.** A bare date standing among four counts
of today read as *today's* date, which is what took the soul off the face the
first time, and it is still true. It is a sub-line of the detail now, under
the Lobe of the Lung row: *Soul of the cycle: משה ואהרון — Moshe Rabbeinu and
Aharon HaKohen · 1 Av, the Nine Days read the other way round.*

`NINE_DAYS_SOULS` was already in `index.html` with the whole idea in its
comment: the Nine Days are the year's **5-cycle/4-gap shape in miniature**,
five odd days marked and four even days between them, carrying Rebbe Nachman's
five holy souls. Read the other way round, **cycle N answers to the (2N-1)th
of Av**:

```
Cycle 1   1 Av   משה רבינו        Cycle 4   7 Av   הבעל שם טוב
Cycle 2   3 Av   רשב״י            Cycle 5   9 Av   רבי נחמן
Cycle 3   5 Av   האר״י
```

`_cycleSoul` **derives** this from that one table rather than listing the
five again, so the face and the Nine Days cannot name different souls for one
cycle. The Hebrew lives in `NINE_DAYS_SOULS` beside the English for the same
reason, unvocalized because that is how the app writes these five everywhere
else. Note `_cycleSoul` must be declared **with `ayinBetInfo`**, not beside
the table — the table is three hundred lines above the `const` that holds the
cycle number, and reading it there is a temporal-dead-zone throw.

**Two intermediate shapes came before it, and the history is the argument:**

```
Mishmar 21 · Word 3 · Cycle 1        the nest forced on it, over a tag
ראה                                   saying Cycle 1 · Name 69 of 72

Name 69 (ראה) · Cycle 1              two lines — but said Mishmar twice,
Mishmar 21 · Blessing Word 3          once here and again in the row under
Mishmar: יָכִין — Yachin              it
Birkat Kohanim: <three words>
```

Giving every count its name killed both sub-rows. Then the four would not
sit two to a line: at 390px the blessing word wrapped to a line by itself,
`(וְיִשְׁמְרֶךָ)` orphaned in brackets. **One count to a line** was chosen
from a render of both.

This note then said *"108px, and nothing wraps"*, which was wrong and stayed
wrong through several rewrites: the same orphan was still there at the
default size on 156 days of 400, because the Birkat Kohanim line is 230px
against a 208px column. **A wrap was being measured where an orphan was the
fault.** See the nbsp list above.

**Neither the transliteration nor the blessing's other two words are on the
face.** No line carries a transliteration, and the detail states
`Mishmar N of 24: יָכִין — Yachin` in full with its link, and the cycle's
three words with today's in gold under *one word each 24 days*.

**The tag is at the foot, not on the face.** It stood inside the face for a
while, under the day's name; with the face one count to a line its
`Cycle 1 · Name 62 of 72` read as the first line over again, so it came off
altogether — and then back, in `#chesed-tags`, where Binah keeps its own.
See *Where the day falls, in a tag*.

Each Hebrew word goes inside its **own `<bdi>`**: after a Latin label and an
opening bracket it is no longer a run of its own and has to be told which way
it reads.

**The seventy-two are Names, not days.** The tag and the detail both said
*Day N of 72*, so the day's own Name sat bare with its number named nowhere.
Both say **Name N** now. `nameNum` and `dayInCycle` are the same field,
returned twice under two names, so there is only ever one number to label.

**Two readers in `check.mjs` read this face, and both break when it moves.**
`flat()` is `innerText`, so the `<br>`s arrive as single spaces and the four
lines read as one run.

- the **calendar probe**, `/Name (\d+) \((\S+)\)[\s\S]*?Cycle \d+/`,
  assembled name-first to match the calendar cell. It fails loudly, and
  **it did**: it required the Name and the Cycle to be ADJACENT, and the
  regrouping into one nest moved the Mishmar and the Word between them. The
  bridge is non-greedy now — the shape Hod's own probe uses — so a line
  inserted between the two cannot unmatch both, while a face that loses its
  Cycle still fails. Matched to the current wording rather than widened to
  accept the old: this probe caught the Day→Name rename, and a probe that
  accepts every past spelling catches no future one.
- the **leap sweep's `name:`**, for check (d) *the 72 Names hold across each
  microcosm*. This one **failed silently**, and did for a long time: its
  pattern was still `/Day (\d+) · Cycle (\d+) of 5/`, wording the face had
  dropped at some earlier rewrite, and its only reader skips a row whose
  name is null — so the check printed **ok while comparing nothing at all**.

The quiet failure mode is the lesson, not the pattern. Two things now stand
against it. The Name and the Cycle are matched **separately** rather than as
one run, so a line inserted between them cannot unmatch both. And the check
**fails outright when a whole 1401-day sweep yields no name**:

```
FAIL the Chesed face reader has gone stale — no day in 1401 yielded a
     Name, so the check below compares nothing
```

That guard was proved by breaking the pattern on purpose and running the
suite: it fires, and the `ok` line no longer prints. The `mishmar:` field
beside it reads the *microcosm* branch, which still says `Mishmar N of 24:`,
and was never affected.

Swept 401 days: 369 ordinary days all five lines well-formed, all **15**
cycle-and-word pairs seen (5 × 3), all five souls on their own cycles, no tag
anywhere inside the face, and the height a constant **136px with nothing
wrapping** on any of them.

**Gevurah's** face is 22 letters and a season is four of them, so
`inQuarter` inside `quarter` inside `season`. The **break-days keep the
plain day**: the heart and the two kidneys have neither letter nor face,
which is what they are.

Gevurah's line carried the season's name and its half — *(Fall) · Shov* —
and both came off: they are said in full in the detail, under **Season**
and under **Motion**, where Motion also gives the Hebrew and what the word
means. Three numbers and nothing else, as Binah's line is. Taking them off
also stopped the line wrapping, which put the tag at 81px — Binah's own.

The absolute day left Gevurah's face and lives only in its tag, as Binah's
does. And "Mishmar N of 24" on Chesed's face lost its *of 24* — Mishmar is
one thing and the count was being said twice; the detail below still states
it in full.

**One word for it, and the word is Mishmar.** The face line said *Watch*
and everything else on the card said *Mishmar* — the microcosm branch, the
row under the face, the detail, and the link to I Divrei HaYamim 24, which
is where the twenty-four come from. The face was the only English in the
reckoning. Do not reintroduce *Watch*.

### The faces must be measured at every text size

A sweep at the default size says nothing about the other two. Six faces were
rebuilt one count to a line, swept over hundreds of days, and shipped — and
the author's next screenshot showed Yesod at the **large** setting with
`Moshe)` alone on a line, the closing bracket orphaned from the one it
opened. The overflow section of `check.mjs` has walked all three sizes for
years, for exactly this reason; the sweeps written by hand did not.

Measured properly, at 390px:

```
normal   every line on every card fits on one row
large    Yesod's Parasha line and Chochmah's Cycle line wrapped
larger   those two, plus all three of Binah's and one of Chesed's
```

**A wrapped line is not the fault. An orphaned bracket is.** Two lines were
shortened until they fit at `large`, and both lost the part the detail
already states:

- **Yesod** carried four things — label, letter in English, letter in Hebrew,
  tzaddik. The English name went; the detail says `Cycle 2: Vav`. What is
  left reads as Binah and Gevurah read, the name then its Hebrew, and the
  name here is the tzaddik: `Parasha 1 (Moshe — ש)`. **On five of the eight the Hebrew
  was not drawn at all** — see *Five of Yesod's eight letters were missing*
  below.
- **Chochmah's set line** names *two* letters, so English and Hebrew together
  made it twice the day line's length. It is Hebrew alone — `Cycle 4 (ז & ח)`
  — while the day's own letter keeps both, because that is the one being
  meditated on. The set's English is one tap below in *What the letters stand
  for*, which lists exactly the letters the face is showing.

At `larger`, Binah's three lines and Chesed's longest still wrap and are left
to. They are vocalized Hebrew words that cannot be shortened without losing
them, and the break falls after the em dash — `Day 7 (Malchut —` /
`מַלְכוּת)` — so the Hebrew and its bracket stay together and the line reads
as a continuation.

**Measuring this needs care.** `Range.getClientRects()` returns a rect per
inline *box*, not per line, so a probe built on it reported "10 rows" for a
three-word line and would have sent the fix in the wrong direction. Count
lines by dividing the rendered height by a one-line reference in the same
styles.

#### Five of Yesod's eight letters were missing, and nothing could see it

The Shovavim face reads `Parasha 3 (Mordechai — ב)` — the Tzaddik and the
letter of שובבים. **On five of the eight it drew the Tzaddik alone**, and had
for as long as the line has existed. The author saw it: *"I think the Yesod,
Shovavim cycle can add another element to the face along with the Tzadik; at
least the Hebrew letter of Shovavim."*

The glyph came from `SINGLE_LETTERS_22.find(l => l.letter === q.letter)`, and
**the two tables do not name their letters the same way.** The qualities
disambiguate, because שובבים ת"ת repeats a bet and a tav:

```
Shin  Vav  Beit (1)  Beit (2) (Heh)  Yud  Mem Sofit  Tav (1)  Tav (2)
 ש    ו       ב             ב         י      ם          ת        ת
```

The twenty-two are named `Bet` and `Tav`, and hold **no final mem at all**.
So only Shin, Vav and Yud ever matched: **14 of the 23 distinct lines in a
year drew no Hebrew.**

**Nothing caught it, and nothing could.** A missing letter reads as a line
that simply has none — there is no gap, no error and no wrong value, so every
check that reads the card passed. The comment over `qLine` even asserted the
opposite: *"A letter that is not in the twenty-two simply draws without one;
the sweep says none does."* The sweep had only ever looked at the first days
of a cycle.

Each quality carries its **own `he`** now, so a name with a disambiguator in
it cannot cost the letter again. `q.letter` still holds the English name and
is still what the detail and the script builder read.

**The bracket is one `white-space:nowrap` unit.** With the letters restored
the longest line — `Parasha 3 (Mordechai — ב)` — reaches 232px against the
208px column at `larger`, and left to itself it broke after the name:

```
Parasha 3 (Mordechai        Parasha 3
— ב)                        (Mordechai — ב)
   left to itself              held together
```

an em dash leading a fragment, against a whole bracket on its own row. Safe
to pin: Mordechai is the longest of the eight names and its bracket is
**147px** at the largest size, so no line of this card can overflow.

Checked: 380 days at all three text sizes — **0 lines missing Hebrew, 0
overflow**, and `#yesod-day-face` still reads `Esther — ב`, so the ladder's
meditation is unmoved.

### Where the day falls, in a tag

Every Sefirah card has a `*-tags` row under its face, and **only Binah used
it** — `Cycle 2 · Day 13 of 49`. Chesed, Gevurah and Chochmah all set it to
`''`, so on those cards the question a reader asks second, *where does
today stand in this count*, could only be answered by opening the detail.

**Chesed and Gevurah carry it at the foot**, in `#chesed-tags` and
`#gevurah-tags`, **parallel to Binah's** — the author's own ask: *"The golden
tag in the bottom of Binah can be paralleled in the bottom of Chesed and the
bottom of Gevurah."*

```
Binah     Cycle 2  · Day 13 of 49
Chesed    Cycle 1  · Name 70 of 72     A silent day   /  Microcosm · Day N of 28
       +  Soul of Cycle 1 · 1 Av (...)   — a second tag, ordinary days only
Gevurah   Season 1 · Day 70 of 91                        Microcosm · Day N of 28
Netzach   Cycle 2  · Day 27 of 41      (inside *-main)
```

**The tag has stood in three places, and this is the third.** At the foot
first; then drawn **inside `*-main`**, under the day's own name, because at
the foot it came after everything the face had to say; then **nowhere at
all**, when both faces were rebuilt one count to a line and the tag's two
numbers read as the first line over again. Back at the foot, where it is not
read against the face's own lines and the parallel with Binah is the point.

So **do not move it inside the face again**. The objection that sent it
there — that the foot is far from the face — is real, and it is outweighed by
the repetition it causes once the face names its own counts.

Netzach is the one that still draws its tag **inside `*-main`**, with
`<div class="sefirah-tags">` round it: that is all the row ever was — flex, a
5px gap and a 7px top margin — so it draws identically wherever it stands.

A **silent day** on Chesed says so instead of counting, because it has no
number in the seventy-two. Gevurah's three break-days **keep** their number —
the heart and the two kidneys are days of the ninety-one like any other, and
it is the letters that stop on them, not the count. Chochmah still sets its
tag row empty, and was left alone.

Checked over 461 days: all three cards carry a foot tag on **every** day, and
neither Chesed nor Gevurah draws one inside its face.

### The label column must not outrun the face

Gevurah was **the one card in the ten whose label column was taller than its
content** — 250px against 209 — so the margin punched a hole in the face
beside it. Two things did it, and both are fixed:

- **the songs' margins.** `#gevurah-kot-song` and `#gevurah-kot-song-8` each
  carried `margin-top:26px`, and most days show both, so the pair was 52px of
  a 250px column. They are **20px**, and **20 is the floor, not a
  preference** — see below.
- **the tag's return.** Putting it back at the foot gave the content column
  19px it did not have.

Together: **−40px of overhang became −9px** on an ordinary day.

**It does not reach zero, and two different things stop it.**

The first is the content: 18 days in 461 overhang badly whatever the margins
do — Gevurah's break-days, whose face is `Day 46 / Season 1 (Eagle — נֶשֶׁר)
/ Eicha 5` with no letter, no face and no verse text, and Chesed's four
silent days, which are one line. There the card has less to say than its own
margin.

The second is the **44px tap rule, and it cost a failed suite run.** The
margins went to 12px first, on the reasoning that `.study-pray-btn` reaches
14px below its text and the song links carry no `::after` overlay, so the
boxes would still stand 8px clear. **That reasoning was wrong.** `targets`
does not ask whether boxes overlap; it asks whether a control under 44px can
hit-test **21px above and below its own centre** and still land on itself. A
one-line song — `Perek Shirah`, 47×13 — therefore needs about 28px of clear
air above it, not 8. The 26 was load-bearing:

```
FAIL A "Perek Shirah" on Gevurah is 47x13 and reaches under 44px down
```

Walked 12, 16, 18, 20, 22, 24, 26 against the suite's own `reaches()` over a
fortnight of songs: **18 and below fail, 20 and above pass.** So Gevurah's
label column has four tappable things in it — a prayer arrow, the study
button and two song links — and each needs roughly 44px of its own. That sets
the column's height, and the last 9px is not available.

**A reach test needs the element scrolled into view.** `reaches()` returns
true for anything off-screen, as "cannot judge", so a probe that forgets
`scrollIntoView` passes everything silently — which is how 65 of 79 controls
once went untested, and how my first attempt to find the floor reported that
*every* candidate failed, 26 included.

### Gevurah reads one count to a line, with the English

```
Letter 12 (Lamed — ל)
Face 4 (Lion — אַרְיֵה)
Season 1 (Eagle — נֶשֶׁר)
Eicha אֵיכָה 4:12
    לֹא הֶאֱמִינוּ מַלְכֵי־אֶרֶץ …
    The kings of the earth believed not …
```

**Small to large, like every other card** — Binah's Day, Week, Cycle;
Chesed's Name, Mishmar, Word, Cycle; Netzach's Day, Level, Cycle.

**It was largest-first for a few days and has come back**, at the author's
ask both times: *"In Gevurah, I would change the order, having Season, Face,
Letter, Eicha"*, and then *"Gevurah's order is different than all the rest.
I'm not sure I like that."* The second reading won, so **do not reverse it
again without being asked.**

What the reversal bought was **adjacency**: the day's letter IS the letter of
its Eicha verse — that is why the chapter and the quarter share a shape — so
the Letter line stood directly above the Eicha reference rather than three
lines above it. That is given up here, and **the Hebrew of the verse is what
replaces it**: the verse opens with the day's own letter, so the connection
is now made by the text itself rather than by the stacking. In the English it
could not be seen at all.

It is `lines.join()` on an array pushed Letter, Face, Season, so the
break-day and microcosm branches — which push fewer lines — follow without a
second path. There was a `lines.reverse()` there while the order was
inverted. **The break-day's plain Day sits ABOVE the Season line**, standing
where the Letter it replaces would stand; it moved below for the reversal and
comes back up with the order.

The one-count-to-a-line shape is Chesed's, and the author asked for that
directly too. Before either, it was two lines —
three numbers, then the day's name, `Eagle's Face of the Lion אַרְיֵה · א` —
which **wrapped at 390px and left `· א` stranded on a line of its own**.

**With the English, which is where this differs from Chesed.** There the
parenthesis holds Hebrew alone and the transliteration lives in the detail.
Here the creatures and the letters have English names the card uses in prose,
and the author asked for both: *"I think this one should have the English,
too."*

#### The Eicha verse carries its Hebrew, with the translation under it

`eichaFor` returns a `textHe` beside its `text`, from `EICHA_HE`, which was
already in the file and already read by the verse window — nothing was
written in. `.eicha-verse-he` sits above `.eicha-verse`, which is **the shape
Chochmah's acrostic verse has always had**: the Hebrew at reading size in
`--ink`, the translation under it smaller, italic and `--ink-mid`.

**The acrostic is the reason.** The face names the day's letter, and the
English cannot show a letter a verse opens with — so the one line that bears
out the Letter line was the one the card did not carry.

`letter-spacing: 0` on that class is **not decoration**: `.tag` and the Latin
small-caps labels on these cards are tracked, and the `tracking` check in
`check.mjs` fails on any letterspaced Hebrew. It has failed that way twice
already.

**The translation takes Chochmah's rule exactly** — `0.82rem`, a 1.5 line,
italic in `--ink-mid` — at the author's ask: *"The font for the English
translation of Eicha should be smaller, to match Acrostics in Chochma."*

Measured side by side before changing it. At the **default** size the two were
already within 0.1px, 13.0 against 13.12, so nothing was wrong there:

| | normal | large | larger |
| --- | --- | --- | --- |
| Chochmah's translation | 13.12 | 13.12 | 13.12 |
| Eicha's, before | 13.0 | 14.95 | **16.9** |
| Eicha's, after | 13.12 | 13.12 | 13.12 |

**`rem` is the whole of the difference.** The app scales text with
`calc(Npx * var(--ts))`; a `rem` is measured against the root, which `--ts`
does not touch. So Chochmah's translation is **frozen at 13.12px** at every
setting, and matching it takes the freeze along.

**That is a real cost, and it is written down rather than hidden:** a reader
who turns the text up now gets no larger a translation on either card. The
two are wrong in the same way instead of differently, which is what was
asked. Making the pair scale together is a change to Chochmah as well and has
not been made. Checked after: 340 days with a translation, **0 overflow at
all three sizes**.

**The break-days have no Hebrew verse and must not get one.** They read Eicha
5 whole — twenty-two verses — so `eichaFor` returns no `text` for them at all,
and the Hebrew follows the same guard.

**The letter's English comes from `SINGLE_LETTERS_22` by glyph, never by
index.** Eicha 2, 3 and 4 set פ before ע, so the day's position in the
twenty-two is not its position in the alef-bet. Checked: 461 days, all 22
letters, **none mismatched**.

**Quarter 1 is the season's own face**, so those two lines name one creature
twice — on 88 days a year. That is the structure, not a fault.

**It carried `, its own` to say so, and the phrase is gone** — the author's
word: *"'Its own' is not necessary."* It had already been shortened once from
*", the season's own"*, which wrapped the line in two; and he asked what it
meant when he met it on his own card, which is the case against it entire —
**an explanation that has to be explained is not doing its work.** `f.own` is
still the flag `seasonFaceOf` sets, and still decides something: see the mark
below. Removing the phrase took the widest bracket from 195px to **172px**
against the 208px column, so the card is roomier than before it was added.

#### Yehuda ben Teima's four ride the Chayah, not the season

`animal` was a field of `GEVURAH_SEASONS` and drawn in one detail row keyed
to the season — so on a Winter day whose quarter wears the Lion the card
named the Lion and then said *bold as a leopard*. The posture now lives on
`CHAYOT_FACES`, where the creature is, and **follows the face through the
quarters**. The author's ask, and his answer on scope: *"it belongs to both
the Chayah (season) and its face"*, so both lines carry their own.

```
Face 2 (Ox — שׁוֹר · כַּצְּבִי)       the quarter's
Season 2 (Man — אָדָם · עַז)        the season's
```

**Which word the mark is differs by creature, and the author found the
reason: *"I like the adjective, but the only issue is the Ox doesn't run."***
An ox does not run — the gazelle does. So where Avot's animal IS the Chayah
the mark is the **quality**, and where it is a different animal the mark
names **that animal**:

| | Chayah | posture | mark |
| --- | --- | --- | --- |
| Fall | Eagle נֶשֶׁר | קַל כַּנֶּשֶׁר | קַל |
| Winter | Man אָדָם | עַז כַּנָּמֵר | **כַּנָּמֵר** |
| Spring | Ox שׁוֹר | רָץ כַּצְּבִי | **כַּצְּבִי** |
| Summer | Lion אַרְיֵה | גִּבּוֹר כָּאֲרִי | גִּבּוֹר |

Each line then says only what the comparison adds, and none attaches a
quality to a creature that has not got it. **Every mark is a word taken out
of its own `posture`** — nothing is composed, and the four postures are the
ones the advanced ⓘ already quotes.

**TWO of the four take the animal, not one.** The Man shipped with `עַז` for
one version — the quality, when a man is no more a leopard than an ox is a
gazelle. The author caught it in a sentence: *"Why is Adam not כנמר"*. The
comment in the code stated the rule correctly and the datum beside it broke
it, which is the shape this file keeps recording — and the widths quoted for
the change had **already assumed the leopard**, so the data disagreed with
the rule and with the measurement it was signed off on. Fixing it moved no
width: the widest line was never the Man's.

Measured at 390px against the 208px column, widest of the four: the mark
costs the same as a bare adjective (177 / 203 / 230) and far less than the
full posture (211 / 242 / 274, over at **every** size) or the English
(253 / 290 / 329).

**EVERY FACE CARRIES ITS MARK, the season's own quarter included** — the
author asked for the two lines to read alike:

```
Face 1 (Man — אָדָם · כַּנָּמֵר)
Season 2 (Man — אָדָם · כַּנָּמֵר)
```

The mark was held off quarter 1 for one version, to keep the two brackets
from being identical. **They are identical now, and that is the point:**
quarter 1 IS the season's own face, so saying the same thing twice is the
structure showing rather than a fault — the reading `, its own` was there to
explain, left to stand on its own.

It cannot overflow, and the reason is worth keeping: the mark on an own
quarter is **the same string that creature already draws on its other
three**, so the widest bracket does not move — 172px at `larger` against a
208px column, before and after. The distinct line-shapes in a year fall from
12 to 8, the own and non-own variants collapsing into one.

The phrase did once cause a real failure, and it is recorded because of how
it was missed: `, its own` plus a mark **overflowed the pinned bracket** —
216px at `large`, 245 at `larger` — and the measurement that signed the
change off had left `, its own` out of the candidate strings altogether.
**Measure the line a day actually draws, not the shape you are proposing.**

The bracket is one `white-space:nowrap` unit, as Yesod's is, so it breaks
before itself rather than inside. **The mark sits OUTSIDE
`#gevurah-day-face`**: that span is what the meditation reads, and the day's
face is the creature — the posture qualifies it rather than being it.

The detail draws **both** postures in full, labelled *this face* and *this
season*, and one row where the quarter is the season's own. It reads
`CHAYOT_FACES` at render time rather than off the season object, so there is
one source; reading it where the table is declared would be a
temporal-dead-zone throw, as `_cycleSoul` was.

Checked 380 days at all three text sizes: **0 overflow, every Face and
Season line carrying its mark**, all four face/season pairings seen
(Eagle/Eagle, Ox/Man, Lion/Man, Man/Man), and the break-day and microcosm
branches following without a second path.

**A break-day keeps the plain day and the Chaya**, the Day first:
`Day 69` over `Season 4 (Lion — אַרְיֵה)`. It has neither letter nor face —
that is what a break-day is — and which joint it is stays in the detail under
*This day*.

**No tag on the face, and no body rows.** The tag is at the foot in
`#gevurah-tags`, parallel to Binah's — on the face its `Season 1` read
against the Season line. `_gevBody` printed Yehuda ben Teima's posture, the
angel and the element — all three are detail rows already, at greater length,
and `Chayot HaKodesh` carries Winter's gloss about the Man who bears the
fish. `_gevBody`, `_gevWho` and `_gevTagRow` are all **deleted rather than
left unused**.

#### What the possessive used to carry

Gevurah's card named the day *"The Eagle's Face of the Ox"* and left the
reader to work out where the Ox came from. The rule was written down
twice — in the comment over `seasonFaceOf` and in the **advanced** depth
of the card's ⓘ — and in neither place a reader meets the words.

**That construction is gone, and the two lines say it better:** a reader who
sees `Face 3 (Ox — שׁוֹר)` over `Season 1 (Eagle — נֶשֶׁר)` has been told
outright what the possessive made them infer. The notes below are kept
because the reasoning still governs which face a day wears; the wording they
describe is no longer on the card.

The four turn in the seasons' own order, **Eagle → Man → Ox → Lion**,
beginning at the season's own face. So the Eagle's season runs Eagle, Man,
Ox, Lion and its third quarter is the Ox; the Lion's runs Lion, Eagle,
Man, Ox. Sixteen quarters in a year, each position carrying each face once
— a Latin square, which the advanced ⓘ still explains in full.

A line was added under the face that printed the season's own four with
today's marked — *the season turns Eagle → Man → Ox → Lion* — and it was
**taken out again the next day**. Do not add it back.

What answers the question now is the face line itself: *Letter 16 · Face 3
· Season 1*. A reader who sees the day is face 3 of the Eagle's season has
what the turn would have told them, and the ⓘ still explains the rule in
full at the advanced depth. The turn line said a third time what two lines
above it were already saying.

**A break-day's face is the Chaya itself, bare: *Eagle*.** The day has no
face, and what is left when the face goes is the creature whose season it
still is.

Two wrong answers came first. It said **The Left Kidney**, which named no
creature at all — so the one day a reader happened to look at was the one
day the card never mentioned the Chaya. Then **Eagle's Left Kidney**, which
named it but put a kidney in the possessive that belongs to a face. A kidney
is not a face. Both were mine; the author rejected the second in one line.

`_gevFace` returned for the heart and the kidneys **above** its call to
`seasonFaceOf`, so those three days never reached the possessive that the
other eighty-eight wear. And `seasonFaceOf` returns null without a quarter,
which a break-day has none of — so the creature had to be read straight from
the season, the same way that function derives its own `of`. Both now come
from `CHAYOT_FACES[(season - 1) % 4]`, so they cannot name different
creatures for one day.

The letter and the face **do** stop on a joint; that is what a joint is. The
season does not. The day is still inside the Eagle's ninety-one, and the tag
beside it says *Season 1*, so dropping the Eagle was an over-correction.
Read across the seam: *Eagle's Face of the Ox*, **Eagle**, *Eagle's Face of
the Lion*.

**Which joint it is belongs in the detail**, and was there all along —
`_placeLine`'s own note states the rule it was already keeping: *the face
carries only what the day is, and where it falls is read inside*. Two rows
say it, and the pane machinery files them out of `#gevurah-detail`, so look
for them in the panes rather than there:

```
Within the 91:  Left Kidney — 22 + 1 + 22 + 1 + 22 + 1 + 22 …
This day:       Left Kidney — between faces 3 and 4
                The Heart of Fall — near Rachel Imeinu's yahrzeit
```

The leap microcosm shares `_gevFace`, so its twelve break-days were corrected
by the same change. Swept a full year: all twelve of the season break-days
and all twelve of the microcosm's carry their creature, and no ordinary day
changed.

#### The heart of the ninety-one is the Ramchal's, not Yehoshua's

Gevurah's ⓘ said, in both depths, that the heart of the fixed stretch — day
46, 26 Iyar, the turn from ratzo to shov — was **Yehoshua's yahrtzeit**. It is
not. **26 Iyar is the Ramchal's.** Yehoshua bin Nun's is **26 Nissan**, which
is day sixteen of the same stretch: inside it, but not on one of its joints.

**The file already held the right date.** The Likutei Moharan entry for Torah
217 reads *"for the 26th of Nissan — Yahrzeit of Yehoshua Bin Nun, 11th day of
the Omer (Netzach shebeGevurah)"*. So `index.html` carried the correct date and
the wrong one together, in two different cycles, for as long as the ⓘ has
existed. **Nothing could catch it**: `check.mjs` compares the cards against the
calendars and the calendars against each other, and nothing compares a date
named in prose against a date named in a lesson summary.

**A claim leaned on the error and went with it.** The advanced depth said
*"Yehoshua holds two of the cores: this heart, and the close of Chesed's
seventy-two on 3 Tammuz."* With the heart gone that is one core, not two. The
sentence now keeps what is true — 3 Tammuz is his, the day the sun was held at
Giv'on — states 26 Nissan outright, and records that this was written as 26
Iyar here for a long time, so the error cannot quietly return.

The correction reads better than the error did. **The Ramchal's Mesilat
Yesharim is built on R. Pinchas ben Yair's ten rungs**, and the app already
carries him on Malchut's Thursday as Rashbi's heir through that same R.
Pinchas. The man whose book is the ladder now stands at the turn of the climb.

Two blog drafts in the scratchpad had already repeated the error, which is the
usual shape: a wrong fact in the app becomes a wrong fact in everything written
off it.

### Netzach was the only face with no Hebrew, and now has it

Measured rather than assumed: over 60 consecutive days, **Netzach carried no
Hebrew on 60 of 60**. Yesod lacked it on 7 and Malchut on 5, both only on
leap-microcosm days; the other six had Hebrew every day.

The cause was the sources. `TEN_COMMANDMENTS` held English alone, and
`soulLevel` is a plain string like `'Chayah / Atzilut'`. **Neither had any
Hebrew in the app at all**, so it had to be written in: the opening of each
Dibbur from Shemot 20 as a `he` field, and `SOUL_LEVEL_HE` for the five.

The face reads as Gevurah's does, a name and its Hebrew in the bracket —
the author's choice from four:

```
Day 4 (The Sabbath — זָכוֹר)
Level 4 (Chayah — חַיָּה)
Cycle 2 (No Other Gods — לֹא יִהְיֶה לְךָ)
```

**The brackets could come back**, and that is the whole reason this works.
The em dash was here for one documented reason — Netzach's values were whole
sentences, *"You shall not bear false witness against your neighbour"*, and a
bracket opened before one of those closed three lines later. Each line now
holds a short name and two or three Hebrew words.

**The full English of each commandment is not lost**: it is stated in the
detail, under `Commandment N`, which is where Chesed and Gevurah keep what
will not fit a face.

#### The forty-first day is not a commandment

It carried **"Do Not Covet"** — the tenth — because `commandmentDay` folds 41
to 10, and it shipped that way for a long time. The author named it: *"Day 41
in Netzach is supposed to be Yechidah. The commandment is no longer 'Do Not
Covet', it's the day Moshe comes down from Mount Sinai."*

**Two places in this file already said so while the face said otherwise.**
The card's own ⓘ: *"41 days = the count from Rosh Chodesh Elul through Yom
Kippur, the original 40 days Moshe stood on Sinai plus the day of
receiving."* And the monthly calendar's own reader gives day 41 `Yechidah`
and `between the cycles` rather than naming a commandment. Only the card
disagreed — **the same shape as the Malchut Yad fault, where the prose was
right and the code was wrong.**

```
Day 41 (Moshe Comes Down — וַיְהִי בְּרֶדֶת מֹשֶׁה מֵהַר סִינַי)
Yechidah — יְחִידָה
Cycle 1 (I Am the Lord — אָנֹכִי ה׳ אֱלֹהֶיךָ)
```

`NETZACH_41ST` sits beside `TEN_COMMANDMENTS` and `dayCmd` picks it on the
forty-first, so **the face, the detail's row and the exported fields all
change together**. `commandmentDay` still folds 41 to 10 and is left alone:
the calendar reads it and already handles the forty-first itself.

**Shemot 34:29, which is the SECOND luchot** — the descent the ⓘ's own Yom
Kippur reckoning lands on. Not 32:15, which is the first set, the one he
broke. A contiguous run from the verse's own opening, the rule the ten
commandments' Hebrew is kept under.

**The level line carries no number, and that is the point.** Yechidah in Adam
Kadmon stands *above* the four rather than after them — the ⓘ's own "the
forty-first above all four" — so there is no fifth level to count, and
`Math.ceil(41 / 10)` would index one that is not there. The line is the name
and its Hebrew and nothing else, the shape Gevurah's break-day keeps.

The detail's heading reads `The forty-first day` in place of
`Commandment N`, since `NETZACH_41ST` carries no number.

Checked: **7 forty-first days in the year, none saying Covet, all naming
Yechidah**, and no ordinary day claiming it. Swept 1120 days at all three
text sizes — **0 overflow**, and the leap branch's own day-55 Yechidah
untouched.

**The openings are fuller than the one or two words they carried first** —
the author's ask, *"I think the Hebrew commandments could have more words"* —
and each is a **contiguous run of its own verse**. An opening may stop early;
nothing is cut out of the middle, which would make a verse the Torah does not
have. Six, seven and eight are whole commandments in two words and have
nothing to lengthen.

**The Hebrew wraps, and it was pinned for one commit before that.** While it
was one or two words it carried `white-space:nowrap`, because the Cycle line
broke *inside* it — `(No Other Gods —` over `יִהְיֶה לְךָ)` — leaving a single
word at the end of a row. Pinned, the whole phrase moved down with its
bracket, which is what Binah does.

A pinned run of five vocalized words does not fit a 208px column, and the
measurement said so outright — 140 days, Netzach's face:

| | normal | large | larger |
| --- | --- | --- | --- |
| nowrap | 0 overflow | 0 | **49/140 overflow** |
| wrapping | 0 | 0 | **0** |

An overflow is a sideways scroll, which is a failure, not a wrap. So the pin
came off with the lengthening. **Nothing is stranded by that**: a line can
only break at a space and there is none before the `)`, so the bracket always
rides the last Hebrew word, and a five-word phrase breaking between its own
words is ordinary setting. **Lengthen the Hebrew and the pin must come off;
shorten it and the pin must go back** — they are one decision.

#### The leap branch is a second face, and it was missed first time

`inLeapCycle` draws an entirely different Netzach — `Day 1 of 55 ·
Year-Cycle 4` over a parasha and `Bereshit — Nefesh / Asiyah` — and it also
had no Hebrew. **91 of the 140 days swept landed on it**, so fixing only the
41-day branch would have left the card English on most days of a leap year
while the sweep of the other branch said it was fixed.

Its obvious Hebrew is the parasha's, and **the app holds no vocalized Hebrew
for the fifty-four parashiyot** — `P_NAMES`, `SLUG` and `PARASHA_TO_NUMBER`
are all English. Writing that table is a larger piece and was not done here.
What the line takes instead is the soul level's, from the same
`SOUL_LEVEL_HE`, and the Yechidah day names its level where it had named only
its world.

**Two splices cost a round here.** Cutting the old `_netzLine` out by index
took the three `const`s under it, the whole `.sefirah-main-text` assignment
and the foot-tag write with them — the card lost its gold tag silently,
because every probe pointed at the face. `check.mjs` reads Netzach's counts
from **the foot tag, not the face** (`/Cycle (\d+) · Day (\d+) of 41/` off
`whole(5)`), so that deletion would have failed the calendar section — but
only after four minutes. **Grep for what the cut region defined before
trusting a splice.**

Swept 140 days at all three text sizes: 0 days without Hebrew on either
branch, 0 malformed, no overflow, every 41-day line matching
`^(Day|Level|Cycle) \d+ \(.+\)$`. The face is taller for the fuller Hebrew —
74–179px at the default size where it was 74–127 — which is what more words
cost and was asked for.


### Hod's 728 are the letters, and the Names run over them

Each half-day carries one **combination of the twenty-seven letters** — the
twenty-two and the five finals, `ך ם ן ף ץ` — taken straight through: the
first letter with each of the twenty-seven, then the second, to the end.

`27 × 27 = 729` ordered pairs against 728 half-days, so exactly one is left
out, and it is **alef with itself**. The One is not a combination. What that
leaves is the number three times over:

```
729 − 1 = 728 = 26 × 28                      יהוה × כֹּחַ
pairs of two different letters  27 × 26 = 702 = שַׁבָּת
letters standing with themselves 27 − 1 =  26 = שֵׁם הֲוָיָה
```

The card's advanced ⓘ already asserted *728 is שבת joined to the Name* as
gematria. It is now the structure: 702 gates of two letters and 26 letters
standing alone are **the two kinds of half-day the cycle is made of**.

**The older count stands beside it, and that is deliberate.** A Name of the
Shem Ayin-Bet holds for five days — `72 × 5 = 360` days, 720 half-days — and
the four days Chesed keeps silent between its five readings of the
seventy-two are 8 half-days more. **720 + 8 = 728**, which is `27² − 1` again
by another road. Two constructions meeting on one number is the whole reason
to keep both, so **neither is written as the explanation of the other**: the
face names the Name over the day and a pair over each half of it, and the
foot carries a tag for each count.

The author asked for this after the letters shipped alone: *"I also want to
keep the 72-name × 5 + 8 combination."* The four cornerstone days keep their
branch — they have no Name, and say so — but they do have letters like every
other day, so the two half-day lines are drawn on all 364.

**The ten came out and then came back, and the difference is the matching.**
`HOD_SEFIROT` — the ten walked two to a day, in order, as the thing that made
728 — is deleted. The author's objection was never to the Sefirot but to that
ten having no claim on Hod: *"perhaps there's something that is ten that is
more true to Hod."* He then named the claim himself — *"The Sefirot are
specifically connected to Hod (Lag Ba'Omer!); question is how to match them to
the 10"* — Lag Ba'Omer being Hod she'b'Hod, the Omer's Sefirah within
Sefirah.

**FIVE OPPOSITE FIVE is the matching, and the card had already half-said it.**
Its half-days carry Sefer Yetzirah's letters, and that book's opening pairs
them with the ten and then divides the ten:

```
1:2  עשר ספירות בלי מה ועשרים ושתים אותיות יסוד
     ten Sefirot of nothingness AND twenty-two foundation letters
1:3  במספר עשר אצבעות חמש כנגד חמש
     in the number of ten fingers, five opposite five
```

A half-day is the day halved, so **the five mornings of a Name take the upper
five and the five afternoons the lower five.** Both columns descend. The
day-pairs it yields are Keter–Tiferet, Chochmah–Netzach, Binah–Hod,
Chesed–Yesod, Gevurah–Malchut — the middle two being the right and left
columns' own. Straight descent two to a day was the other candidate, and is
what the deleted matrix did; the author chose this from the two.

The arithmetic needs no new structure: **a Name holds five days, which is ten
half-days**, so the ten walk once inside every Name. `SEFIROT_10` is
`Object.keys(SEFIRAH_HE)` — derived, not a second list. A cornerstone day has
no Name, so no ten.

**The letters' English came off when the Sefirah went on**, and the
measurement is the argument. The line had held four things — Sefirah, count,
pair, and *"— Vav, Samech"* — and over a year of rows:

| line | wraps at normal | at large |
| --- | --- | --- |
| as built, four things | 168/240 | 237/240 |
| without the English gloss | **0/240** | **0/240** |
| gloss kept, "Half-Day" cut to a bare number | 22/240 | 104/240 |

So the gloss was the whole cost and the label none of it. It is the line
Chesed already keeps — no face here carries a transliteration — and the trade
Chochmah's set line made.

**The line reads count, then Sefirah, then letters** — `½ Day 149 · Chesed
· וס` — which is the author's own order: *"Half Day x - Sefirah - Letters."*
The Sefirah led the line for one version, standing where Ratzo and Shov had
stood; the count is what the line is a line of, so it goes first.

**All three units are at the line's own size, and two middots separate them.**
Both were asked about and both were leftovers of the old design. `Half-Day N`
carried `font-size:calc(11px * var(--ts,1))` and `--ink-dim` because it used
to be a dim PREFIX — *"Ratzo · Half-Day 113"* — set small to keep out of the
way of what followed; leading its own row at that size it read as a footnote
to itself. And there was no mark before the pair at all, the gold being asked
to do the separating on its own: three units want two marks.

**The label is `½ Day`, and the word was the width.** Measured over a year of
rows at 390px:

| label | normal | large | larger |
| --- | --- | --- | --- |
| `Half-Day N` | 0/280 | 87/280 | 253/280 |
| `½ Day N` | 0/280 | **10/280** | **89/280** |
| `1/2 Day N` | 0/280 | 26/280 | 151/280 |
| `N` alone | 0/280 | 0/280 | 0/280 |

The ligature is what does it — `1/2` is three glyphs where `½` is one, and it
wraps nearly twice as often. A bare number wraps none at all and was the
author's other offer (*"take out word Half Day or changed to 1/2 Day"*); the
unit is kept because the line sits beside a Sefirah and a pair of letters,
where a lone `149` names nothing.

**`check.mjs` reads this label.** Its Hod probe is `/½ Day (\d+)[\s\S]*?½ Day
(\d+)/` off `main(6)`, matched to the current wording rather than widened to
accept both — the rule the Chesed probes are kept under, since a probe that
accepts every past spelling catches no future one. **Rename the label and
change the probe in the same commit.**

**Where the line breaks is still set, because at `larger` it must.** The
Sefirah, both middots and the pair are **one `white-space:nowrap` group**, so
the only break is after the count:

```
½ Day 149
· Chesed · וס
```

Giving each middot its own unit was tried first and put the pair alone on the
second row, `· וס` by itself. Held together it is one thing under another.

**Ratzo and Shov are off these lines for good.** They named the morning and
afternoon halves while those halves walked the ten out and back; the
combinations do not run and return, and the Shulchan Aruch row says Morning
and Afternoon outright. Do not put those two words back.

`LETTERS_27` is `SINGLE_LETTERS_22.concat(FINAL_LETTERS_MIC)` — **derived, not
listed again**, so the letters and their spellings cannot drift from the
cycles that already use them. The author's own order, and the order the leap
microcosm already walks.

**`hodGate` folds at 728**, as `get13DayInfo` folds at 364, and returns the
folded number in `h` so the line printed and the pair drawn can never be two
different half-days. Without the fold the **year-seam** check walked past day
364, `LETTERS_27` handed back `undefined`, and the whole suite died on
`reading 'hebrew'`. The old matrix never showed this, because its index was a
modulo of five and could not leave its table — so a seam that had always been
walked became reachable the moment the lookup stopped folding.

**The meditation is the afternoon pair.** Hod's hour is 3:26–6:52, after
midday, so `#hod-day-face` sits on the second of the two. It was the Name
until the letters arrived, and **the Name is Chesed's own meditation
already** — Chesed's face names one of the seventy-two every day — so the
pair is what this card has that no other card does. The id is on the pair
alone, not the line: `_blockFace` would hand the ladder the label and the
number with it.

**Thirteen days a year turn letter at midday** — a block is 27 half-days and
a day is 2, so a boundary falls mid-day whenever it falls on an odd half-day.
The foot tag says so (`Letter 5 → 6 of 27`) rather than naming one and hiding
the other. Checked: 13 in a Kabbalah of Time year, all 27 blocks seen.

**The tag's Hebrew carries `letter-spacing:normal`.** `.tag` is tracked, as
the page's Latin small-caps labels are, and no tag had held Hebrew before
this one. Tracked Hebrew is exactly what the `tracking` check forbids, and it
failed the suite on the mem sofit the first time round.

Swept a year at all three text sizes: 0 malformed, no overflow, all 728 pairs
distinct, alef-alef absent, first `אב`, 27th `בא`, last `ץץ` — and with all
three counts on the face, 361 days naming a Name, 3 a cornerstone, two tags on
every one, **all five opposite-pairs seen, the morning never a lower Sefirah
and the afternoon never an upper one**, and nothing wrapping at any size.

**Three depths of the ⓘ say this**, not one — `beginner`, `main` and
`advanced` all describe the combinations now. Change the construction and
change all three.


### Malchut reads the Yad twice, and the face takes the books

Two counts, kept apart on purpose — the author's own words: *"There are two
separate counts for Yad HaChazakah: one with just the 14 books for the face,
and one with the 84 subsections in the stars."*

```
the face    14 books, one to each 28-day cycle       getYadInfo().books
the stars   84 subsections, three a day, whole Yad   getYadInfo().subs
            every 28 days                            (✡ row, filed to Stars)
```

**A leap year's 392 days give fourteen cycles, so one book each. A common
year has thirteen, so the Adar cycle carries two** — Haflaah and Zeraim —
exactly as it carries two of Kohelet's fourteen pairs, and for the same
reason. The books ride `pairNums`, the same array the ittim ride, so the two
can never fall out of step.

**The face used to show the 84-count** and nobody noticed, because it looked
right: it named the book the day's three subsections happened to fall in, so
it changed daily and straddled two books three days in each round. The card's
own ⓘ had said the other thing all along — *"the Adar cycle carrying two of
the 14 books"* — while the code swept all 84 every round. **The prose was
right and the code was wrong**, which is the reverse of the usual rot here.

The face now reads one count to a line with the pair of times under it:

```
Day 19 (Korbanot · Taharah)
Cycle 3 (Zemanim — Times)
עת להרוג ועת לרפוא — a time to kill, and a time to heal
[ Cycle 3 of 14 · Day 19 of 28 ]
```

**The DAY names its book too, and for a long time it named nothing.** The
round's number had a name and the day's number had none anywhere on the card
— the same fault Netzach had, where a count stood in a row with no number to
it. The author asked it outright: *"If it's Day 24 of 28, isn't there a book
(or books) of Yad Chazakah connected to the day?"*

There is, and the two counts are more alike than they look. The 84
subsections **march through the fourteen books in order**, about two days to
a book, so the day sits in one book or straddles two: **19 of the 28 days
fall inside one, 9 across two, and none across three** — which is why the
line is always short enough. So the whole Yad is read at two speeds at once,
the fourteen books once over the year and all fourteen again every
twenty-eight days, and the face now says both.

Smallest count first, as every other card reads. **The day's three chapters
themselves are still not on the face**: they wear a ✡ and are gathered in
Stars, and a companion belongs in one place. This names the book they fall
in, not the chapters.

`Day N (…)` carries non-breaking spaces, as Chesed's two long lines
do. A day that straddles two books is 211px against the 208px column at the
default size and 270 at the largest, so it must break at the middot between
the two books and nowhere else.

On the doubled Adar cycle both are drawn in full, each with its number, its
book and its own pair of times. **The et carries no number of its own** — the
Cycle line above it has already given one, and repeating it was the fault
that made Tiferet's two Nesi'im unreadable.

**The book name drops its "Sefer"** and keeps its English: the heading above
already says Yad HaChazakah, and the Stars pane and the detail both give each
book its Sefer in full. `_yadSplit` cuts `MISHNEH_TORAH_14`'s entries on the
em dash rather than a second list being written.

**`#malchut-day-face` is the book**, so the meditation holds for the whole
28-day cycle rather than turning daily. On a doubled cycle it is the first of
the two.

**Malchut has no foot row for its tag.** Its visible content is a stack of
sections and `_paneTakeFace` files most of them away, so "the foot" is
wherever the filing happens to end. The tag sits under these lines instead,
and `check.mjs` reads it there — `/Cycles? (\d+(?: & \d+)*) of 14 · Day
(\d+) of 28/` off `#malchut-yad-top`, which is always rendered.

**A `<bdi lang="he">` cost a suite run here.** Malchut's advanced note is a
double-quoted JS string with `\"under the sun\"` already escaped in it, so an
unescaped `lang="he"` closed the string: `Unexpected identifier 'he'`, and
with that script block dead `CYCLE_INFO`, `medGlyph` and `gregToHebrew` were
all undefined. The `parse` section catches it, but a hand probe that only
reads the DOM reports the symptom — "CYCLE_INFO is not defined" — rather than
the cause. **Check which quote the string uses before putting markup in it.**

Checked: the 14 books map one to a cycle in a leap year and 13 cycles in a
common one with Adar doubling; swept a year at all three text sizes, 0
malformed, no overflow; and the doubled round found at offset −645 draws both
books, both pairs of times, and the `Cycles 6 & 7 of 14` tag.


### No byline, anywhere

The app names **no person**. The two JSON-LD `author` fields are gone from
`index.html` and `kot-structure.html`; the footer credits the work rather
than the people — *Based on the book / Kabbalah of Time / kabbalahoftime.com*
— and the two in-text citations read *From "The Kabbalah of Time"*. None of
the twelve PDFs carries a name on any opening page; they never did.

**Do not put one back.** `check.mjs` used to require a Person as author and
now fails if it finds one: the assertion was inverted rather than dropped,
because a byline restored by a later edit, unnoticed, is exactly how the
name would return to the search engines.

The book keeps its credit and its own site, `kabbalahoftime.com`, still
leads to the authors. Removing the names here removed a co-author's credit
too, which was deliberate: leaving one name would have read as sole
authorship.

### The ma'amar in Hebrew is linked, not carried

Malchut's **Year-Round Connection** names the se'if and its month and links
Chabad's English. The Hebrew was nowhere on the card, and there was nothing
to put there without writing it: the twelve se'ifim are **numbered, not
titled**, and `VATAH_TITLES` holds the author's own English summaries, which
render in the monthly calendar and not in the pane.

So the pane links Sichos In English's bilingual edition — the whole ma'amar,
Hebrew facing a translation, with the summaries and the notes — at
`sie.org/media/pdf/1130/fkNX11307530.pdf`. **One link, not twelve:** the
document is the whole ma'amar and every se'if is in it.

**Linked rather than copied in**, which is the line this file already keeps:
Eicha reads the public-domain 1917 JPS here because the Steinsaltz and Chabad
translations could not be published. Extracting the twelve דיבור המתחיל from
that PDF was offered and declined.

The link is `http`, as supplied; `sie.org` is blocked from this session's
proxy so neither it nor an `https` variant could be checked from here.

### The cards are drawn as a ladder

The seven in `#sefirot-grid` carry a 4px rail on each side and a rung between
each pair. They already stood in a column with the Sefirot in their own order,
Keter at the top and Malchut at the foot, so the page was a ladder before it
was drawn as one — the meditation comes down it and the מעלות climb back up.

The rung is `::after` on `.sefirah-card:not(:last-child)`, `left:-4px;
right:-4px; bottom:-7px; height:7px`, which fills the 6px gap plus the 1px
bottom border exactly — so the rails run **unbroken** through it. Thinner and
centred in the gap, the rails would break at every junction and it would stop
reading as a ladder. **The last card has no rung**, because a ladder does not
end in one.

**Chochmah and Binah are not rungs of it.** They sit above the ◆ divider in
`#upper-sefirot-grid`, wear their accent on a top border, and have never
carried the left rail. `.upper-sefirah` switched off `border-left` alone, so
the new right rail reached them and they stood lopsided; both are off there
now. Anything added to `.sefirah-card`'s box reaches those two as well.

**One colour, named outright.** All three rules say `var(--gold)` rather than
`var(--sefirah-color, var(--gold))`, which is what the left rail asked for
before. That matters because of the next item.

### Two faults left standing, on purpose

Both are old, both were found while drawing the ladder, and the author has
said to leave them. **Do not "tidy" either without asking** — each is a
visible change to every card, not a cleanup.

- `index.html:1629` and the six rules after it declare **`–sefirah-color`
  with an EN DASH** (U+2013). A custom property must begin with two hyphens,
  so all seven have never set anything, and every `var(--sefirah-color,
  var(--gold))` in the file — the rails, the Sefirah name, two more — has
  always fallen back to gold. That fallback is what makes the ladder one
  colour. Repairing the dash would give each card its own rail and name
  colour, which is a change to look at first; it is also why the ladder's
  rules name gold directly, so a later repair cannot split the ladder into
  seven colours without anyone touching them.
- `index.html:245` is `- { margin: 0; padding: 0; box-sizing: border-box; }`
  — a hyphen where `*` was meant, so the global reset is dead. Harmless as it
  stands; applying it would reflow the whole page.

## Scratch work

Prototypes and experiments belong in the session scratchpad, not the repo.
Several explorations have been built, shown and deliberately left out.
