#!/usr/bin/env node
// Checks for index.html — the ones that have actually caught bugs here.
//
//   node check.mjs
//
// Needs Playwright. If it isn't installed, the browser checks are skipped and
// only the parse check runs, which still catches the most common breakage.
//   npm i -D playwright && npx playwright install chromium
//
// Set CHROMIUM=/path/to/chromium to use a browser you already have.
//
// What it looks for, and why each one is here:
//   1. parse      — every inline <script> parses. A stray brace in a 16,000
//                   line file gives a blank page and no other warning.
//   2. sweep      — no exception on any day across several years. The Hebrew
//                   calendar work (leap years, folded weeks, the 392-day year)
//                   is where the arithmetic goes wrong, and it goes wrong on
//                   dates nobody is looking at.
//   3. holes      — no "undefined" or "NaN" reaching the page. This is how the
//                   Binah card was found reading "undefined she'beundefined"
//                   for every date before the anchor.
//   4. ids        — no duplicated element id. Mirroring a card's face into the
//                   Now card once cloned 23 ids and quietly broke both.
//   5. perek      — each of the 52 weekly creatures resolves to a song, and no
//                   song sits in the table that no week ever reaches. The verses
//                   are keyed by the weekly table's own creature names, and a
//                   renamed creature would otherwise fall silent unnoticed.
//   6. alef-bet   — the 22-day cycle stays inside its 17 sets on every day of
//                   several years, on the card and in the calendar. 16 × 22 + 12
//                   = 364; a set above 17 means the year failed to roll over.
//                   Every other folded cycle is held to its bound the same way
//                   — the 13 Attributes to 28, the 41-day to 9, the 72 Names to
//                   5 — since all three of the faults found so far were one
//                   fault: a year-long count handed the count from the epoch.
//                   Each of the 27 letters also has its one sentence, keyed by
//                   the name the card shows — a rename loses it silently.
//   7. seo        — canonical, description and JSON-LD on every page, and a
//                   sitemap on the right namespace naming only pages that
//                   exist. All of it is served to crawlers and never to a
//                   reader, so nothing else would ever notice it rot.
//   8. targets    — no control under 44px that isn't a link inside a sentence.
//                   Each is scrolled into view before it is measured: the
//                   reach test reads an off-screen probe as "cannot judge"
//                   and passes it, and on this page 65 of 79 controls sat
//                   below the fold and so were never actually tested.
//   9. overflow   — the page never scrolls sideways, at any phone width, at
//                   any of the three reader text sizes, with the cards shut
//                   and with every one of them open, and no detail value is
//                   squeezed too narrow to hold a word. The text scale is
//                   included because it is exactly the setting that would push
//                   a tight row sideways and the one nobody would re-test
//                   after an unrelated layout change.
//  10. hebrew     — every Hebrew glyph is drawn by one face. Asked of the
//                   browser, not the stylesheet: a family with no Hebrew in it
//                   falls through silently to whatever the device happens to
//                   own, which differs on every device.
//  11. tracking   — no Hebrew-only text is letterspaced.
//  12. calendar   — each of the ten monthly calendars is compared against the
//                   card whose cycle it draws. They are two readings of one
//                   count, and if they part company the reader cannot tell
//                   which is wrong. This has caught two real faults already.
//  13. a11y       — every control named, reachable by keyboard, and announcing
//                   its state; every Hebrew run marked lang="he". 46 controls
//                   were divs no keyboard could reach and 64 Hebrew runs went
//                   unmarked. The state assertion caught a fault in the fix
//                   itself: the attribute was written once per render while the
//                   class it mirrors is toggled without one, so a marked prayer
//                   still announced "not pressed" — worse than announcing none.
//  14. year seam  — the ~10 days that belong to two KoT years at once. Which
//                   year a day defaults to is a decision, and it was silently
//                   the wrong one: every year opened on day 2, 4, 5 or 6 and
//                   the alef was never reached. Each seam must open on day 1,
//                   and the tail the new year displaces must still be reachable
//                   through the toggle, so nothing is lost either way.
//  15. leap       — the 392-day year and its 28-day Adar I microcosm: the window
//                   falls once per leap year and runs 1–28; every card face
//                   that speaks on either side of it still speaks inside it;
//                   the 24 priestly watches run once through with four
//                   silences; and both the KoT day-count and the 72 Names
//                   resume one step on when it ends. That last pair is the
//                   assertion that matters. A bound cannot make it — the
//                   day-of-year is read back off a folded display and so can
//                   never exceed 364 however wrong the feed is — and against
//                   the naive dEff (no step back over the extra 28) a bound
//                   passes while the seam check fails, 29 Names swallowed.
//                   Seven years in nineteen, one month in each: the least
//                   walked path here, and the same shape as the three faults
//                   already found.
//  16. timezone   — the same day must read the same in a zone that keeps
//                   daylight saving as it does in UTC. The suite runs in UTC,
//                   so every other section agreed with itself while a reader
//                   in New York was shown the wrong parasha for a third of
//                   every year: the reading cycle was walked in 7 * 864e5
//                   jumps from a local midnight, and the first fall-back after
//                   Simchat Torah moved every later row onto the Friday. 326
//                   of 938 readings wrong in New York, 384 in London, 372 in
//                   Jerusalem, none in UTC — which is why 501 readings checked
//                   against Hebcal said nothing was wrong. The daf floored the
//                   same kind of difference and ran a day behind for half the
//                   year. Asserted against UTC rather than an almanac: the
//                   answer must not depend on where the reader is standing.
//
// Exits non-zero if any check fails, so it can gate a commit.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8731);
const FILE = 'index.html';

// A date the app is exercised on. Fixed rather than "today" so a run in
// December tests the same thing a run in June did.
const FIXED_NOW = process.env.CHECK_DATE || '2026-08-07T09:00:00';
const SWEEP_FORWARD = Number(process.env.SWEEP_FORWARD || 1500);
const SWEEP_BACK    = Number(process.env.SWEEP_BACK    || 1500);
// 375 earns its place: it is the iPhone SE / mini width, and it is the worst
// case for anything that wraps below 375px — one pixel too wide for the relief
// and 15px narrower than the next size up. The Daily Script bar broke here
// before it broke at 390.
const WIDTHS = [320, 375, 390, 430];
// The one face every Hebrew letter in the app should be drawn with.
const HEBREW_FACE = process.env.HEBREW_FACE || 'Frank Ruhl Libre';

let failures = 0;
const pass = m => console.log('  \x1b[32mok\x1b[0m   ' + m);
const fail = m => { failures++; console.log('  \x1b[31mFAIL\x1b[0m ' + m); };
const note = m => console.log('  \x1b[2m--\x1b[0m   ' + m);

// ── 1. parse ────────────────────────────────────────────────────────────────
// Every inline script must be JavaScript that parses — except the JSON-LD,
// which is data wearing a script tag. That one is JSON.parsed by checkSeo
// instead; running new Function() over it fails on the first colon.
function checkParse() {
  console.log('\nparse');
  const src = fs.readFileSync(path.join(ROOT, FILE), 'utf8');
  const re = /<script(?![^>]*src=)(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g;
  let m, n = 0, bad = 0;
  while ((m = re.exec(src))) {
    n++;
    try { new Function(m[1]); }
    catch (e) { bad++; fail(`script block ${n}: ${e.message}`); }
  }
  if (!bad) pass(`${n} inline script blocks parse`);
  return src;
}

// ── seo — the things that are wrong only where nobody looks ────────────────
// A canonical pointing at the wrong host, a sitemap listing a page that was
// renamed, a JSON-LD block with a trailing comma: all silent, all served to
// crawlers rather than to people, so nothing in the app ever complains.
const SITE = 'https://www.reflectionsofitall.com';
function checkSeo() {
  console.log('\nseo');
  const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const pages = [['index.html', SITE + '/'],
                 ['kot-structure.html', SITE + '/kot-structure.html'],
                 ['maalot.html', SITE + '/maalot.html']];
  let bad = 0;
  for (const [file, want] of pages) {
    const src = read(file);
    const can = (src.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
    if (can !== want) { bad++; fail(`${file}: canonical is ${can || 'missing'}, expected ${want}`); }
    const desc = (src.match(/<meta name="description" content="([^"]*)"/) || [])[1];
    if (!desc || desc.length < 40) { bad++; fail(`${file}: description ${desc ? 'is too thin' : 'is missing'}`); }
    for (const m of src.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let ld = null;
      try { ld = JSON.parse(m[1]); }
      catch (e) { bad++; fail(`${file}: ld+json does not parse — ${e.message}`); continue; }
      // Authorship is the one field a search engine reads as a claim about a
      // person, and this site deliberately makes no such claim: the bylines
      // were taken out of all three pages, the footer credits the book rather
      // than its authors, and none of the twelve PDFs carries a name.
      //
      // So the assertion is inverted rather than dropped. It used to require
      // a Person and guard against one going missing; it now catches one
      // being put back, which is the failure that would matter — a byline
      // restored by a later edit, unnoticed, is exactly how the name would
      // return to the search engines.
      if (ld.author && ld.author['@type'] === 'Person')
        { bad++; fail(`${file}: ld+json names a Person as author — the bylines are deliberately absent`); }
    }
  }
  if (!bad) pass(`${pages.length} pages: canonical, description and any JSON-LD all sound`);

  // the sitemap must be well-formed, on the right namespace, and every page it
  // names must actually be here
  const sm = read('sitemap.xml');
  let smBad = 0;
  if (!sm.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')) {
    smBad++; fail('sitemap.xml: wrong or missing namespace (it is sitemaps.org, plural)');
  }
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  if (!locs.length) { smBad++; fail('sitemap.xml names no pages'); }
  for (const loc of locs) {
    if (!loc.startsWith(SITE + '/')) { smBad++; fail(`sitemap.xml: ${loc} is not on ${SITE}`); continue; }
    const rel = loc.slice(SITE.length + 1) || 'index.html';
    if (!fs.existsSync(path.join(ROOT, rel))) { smBad++; fail(`sitemap.xml names ${rel}, which is not here`); }
  }
  if (!fs.existsSync(path.join(ROOT, 'robots.txt'))) { smBad++; fail('robots.txt is missing'); }
  else if (!read('robots.txt').includes(SITE + '/sitemap.xml')) {
    smBad++; fail('robots.txt does not point at the sitemap');
  }
  if (!smBad) pass(`sitemap names ${locs.length} pages, all present, and robots points at it`);
  return bad + smBad;
}

// ── a static server, so no python or global install is needed ───────────────
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
                '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
                '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain' };

function serve() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || FILE;
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

// Playwright ships as CommonJS, and a bare directory is not something an ESM
// import can resolve — so it is loaded through require, which also lets a
// globally installed copy be found by absolute path.
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const tries = ['playwright', process.env.PLAYWRIGHT_PATH,
                 '/opt/node22/lib/node_modules/playwright',
                 '/usr/lib/node_modules/playwright',
                 '/usr/local/lib/node_modules/playwright'].filter(Boolean);
  for (const spec of tries) {
    try { return require(spec).chromium; } catch (e) { /* try the next */ }
  }
  return null;
}

// ── the browser checks ──────────────────────────────────────────────────────
async function checkInBrowser(chromium) {
  const launch = {};
  if (process.env.CHROMIUM) launch.executablePath = process.env.CHROMIUM;
  else if (fs.existsSync('/opt/pw-browsers/chromium')) launch.executablePath = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(launch);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

  const crashes = [];
  page.on('pageerror', e => crashes.push(e.message));

  await page.clock.setFixedTime(new Date(FIXED_NOW));
  await page.goto(`http://127.0.0.1:${PORT}/${FILE}`, { waitUntil: 'load' });
  await page.waitForTimeout(2500);

  // 2. sweep — every day for several years, forward and back
  console.log('\nsweep');
  const sweep = await page.evaluate(([fwd, back]) => {
    const out = { errors: [], holes: [], days: 0 };
    const look = () => {
      const t = document.body.innerText;
      return /\bundefined\b/.test(t) ? 'undefined' : /\bNaN\b/.test(t) ? 'NaN' : null;
    };
    const run = (dir, n) => {
      for (let i = 0; i < n; i++) {
        try {
          changeDay(dir);
          out.days++;
          const hole = look();
          if (hole && out.holes.length < 6) {
            out.holes.push({ offset: currentOffset, what: hole,
                             date: (document.body.innerText.match(/[A-Z]+ \d+, \d{4}/) || [])[0] });
          }
        } catch (e) {
          if (out.errors.length < 6) out.errors.push({ offset: currentOffset, msg: e.message });
        }
      }
      currentOffset = 0; render();
    };
    run(1, fwd);
    run(-1, back);
    return out;
  }, [SWEEP_FORWARD, SWEEP_BACK]);

  if (sweep.errors.length) sweep.errors.forEach(e => fail(`threw at offset ${e.offset}: ${e.msg}`));
  else pass(`${sweep.days.toLocaleString()} days rendered, no exception`);

  console.log('\nholes');
  if (sweep.holes.length) {
    sweep.holes.forEach(h => fail(`"${h.what}" on the page at offset ${h.offset} (${h.date || '?'})`));
  } else pass('no "undefined" or "NaN" on any day swept');

  // 4. duplicate ids
  console.log('\nids');
  const dups = await page.evaluate(() => {
    const seen = {}, out = [];
    document.querySelectorAll('[id]').forEach(e => {
      seen[e.id] = (seen[e.id] || 0) + 1;
      if (seen[e.id] === 2) out.push(e.id);
    });
    return out;
  });
  if (dups.length) fail(`duplicated id: ${dups.slice(0, 8).join(', ')}`);
  else pass('every element id is unique');

  // zohar — every section name the app links to is a section Sefaria has.
  // The Zohar links have been wrong three times, and each time the fault was
  // the same shape: a name written the way the printed volumes spell it rather
  // than the way Sefaria's schema does, with nothing to tell the difference.
  // So the schema's own section titles are held here, and every slug the app
  // can produce — for every parasha name it can produce, across five years of
  // Shabbatot — is looked for among them. A slug that is not a title is a link
  // to a page that does not exist.
  console.log('\nzohar');
  const ZOHAR_SECTION_TITLES = [
    'Introduction', 'Bereshit', 'Noach', 'Lech Lecha', 'Vayera', 'Chayei Sara',
    'Toldot', 'Vayetzei', 'Vayishlach', 'Vayeshev', 'Miketz', 'Vayigash',
    'Vayechi', 'Shemot', 'Vaera', 'Bo', 'Beshalach', 'Yitro', 'Mishpatim',
    'Terumah', 'Sifra DiTzniuta', 'Tetzaveh', 'Ki Tisa', 'Vayakhel', 'Pekudei',
    'Vayikra', 'Tzav', 'Shmini', 'Tazria', 'Metzora', 'Achrei Mot', 'Kedoshim',
    'Emor', 'Behar', 'Bechukotai', 'Bamidbar', 'Nasso', 'Idra Rabba',
    "Beha'alotcha", "Sh'lach", 'Korach', 'Chukat', 'Balak', 'Pinchas', 'Matot',
    'Vaetchanan', 'Eikev', 'Shoftim', 'Ki Teitzei', 'Vayeilech', "Ha'Azinu",
    'Idra Zuta', 'Addenda',
  ].map(t => t.replace(/ /g, '_'));
  const zoh = await page.evaluate(() => {
    if (typeof zoharParashaLinks !== 'function') return { err: 'zoharParashaLinks is not there' };
    const names = new Set();
    const d0 = new Date(2025, 0, 1);
    for (let i = 0; i < 365 * 5; i++) {
      const n = window.getParashaForDate && window.getParashaForDate(new Date(d0.getTime() + i * 86400000));
      if (n) names.add(n);
    }
    const linked = [], gaps = [];
    for (const n of [...names].sort()) {
      const html = zoharParashaLinks(n) || '';
      [...html.matchAll(/Zohar%2C_([^?"]+)\?/g)].forEach(m => linked.push({ n, slug: decodeURIComponent(m[1]) }));
      if (/<span style="color:var\(--ink-mid\)">/.test(html)) gaps.push(n);
    }
    return { names: names.size, linked, gaps: gaps.length };
  });
  if (zoh.err) fail(zoh.err);
  else if (zoh.names < 50) fail(`only ${zoh.names} parasha names swept — the check measured nothing`);
  else {
    const strays = zoh.linked.filter(e => !ZOHAR_SECTION_TITLES.includes(e.slug));
    if (strays.length)
      strays.slice(0, 8).forEach(e => fail(`Zohar link for ${e.n} points at "${e.slug}", which is not a section of the Zohar`));
    else pass(`${zoh.linked.length} Zohar section links, every one a section Sefaria has ` +
              `(${zoh.gaps} weeks the Zohar does not comment on, named without a link)`);
  }

  // hebrew calendar — a year has one of six legal lengths and its months add up
  // to it. The molad arithmetic alone does not guarantee either: without the
  // correction that follows it, 5789 and 5796 came out 356 days long, the months
  // summed to 354, and the two days left over made Elul 29 repeat three times.
  console.log('\nhebrew calendar');
  const cal = await page.evaluate(() => {
    const LEGAL = [353, 354, 355, 383, 384, 385];
    const badLen = [], badSum = [], badRepeat = [];
    for (let y = 5700; y <= 5900; y++) {
      const len = hebrewElapsedDays(y + 1) - hebrewElapsedDays(y);
      if (!LEGAL.includes(len)) badLen.push(`${y}: ${len} days`);
      let sum = 0;
      for (const m of [7, 8, 9, 10, 11, 12, 13, 1, 2, 3, 4, 5, 6]) {
        if (m === 13 && !hebrewLeapYear(y)) continue;
        sum += daysInHebMonth(m, y);
      }
      if (sum !== len) badSum.push(`${y}: months sum to ${sum}, year is ${len}`);
    }
    // and no civil day may repeat a Hebrew date, across a decade of real days
    const seen = new Set();
    const d = new Date(2025, 8, 23);
    for (let i = 0; i < 3700; i++) {
      const h = gregToHebrew(d);
      const key = `${h.year}-${h.month}-${h.day}`;
      if (seen.has(key)) badRepeat.push(`${d.toISOString().slice(0, 10)} repeats ${key}`);
      seen.add(key);
      d.setDate(d.getDate() + 1);
    }
    return { badLen, badSum, badRepeat, years: 201 };
  });
  cal.badLen.slice(0, 5).forEach(m => fail(`Hebrew year of an impossible length — ${m}`));
  cal.badSum.slice(0, 5).forEach(m => fail(`Hebrew year's months do not fill it — ${m}`));
  cal.badRepeat.slice(0, 5).forEach(m => fail(`a Hebrew date falls on two civil days — ${m}`));
  if (!cal.badLen.length && !cal.badSum.length && !cal.badRepeat.length)
    pass(`all ${cal.years} years 5700-5900 are a legal length and their months fill them, ` +
         `and no Hebrew date repeats across 3,700 days`);

  // perek shirah — every week's creature has its song, keyed by the same name
  console.log('\nperek shirah');
  const ps = await page.evaluate(() => {
    const out = { weeks: 0, missing: [], thin: [], unused: [] };
    const used = new Set();
    for (let w = 1; w <= 52; w++) {
      const a = getWeeklyData(w).b1_animal;
      out.weeks++;
      const v = PEREK_SHIRAH_VERSES[a];
      if (!v) { out.missing.push(`week ${w}: ${a}`); continue; }
      used.add(a);
      // [chapter, source, verse, qualifier?] — a verse under 20 characters or
      // a citation with no number in it is extraction damage, not a song.
      if (!/^Ch [456]$/.test(v[0]) || !/\d/.test(v[1]) || !v[2] || v[2].length < 20)
        out.thin.push(`${a}: ${JSON.stringify(v).slice(0, 70)}`);
    }
    out.unused = Object.keys(PEREK_SHIRAH_VERSES).filter(k => !used.has(k));
    // The elements of Chapters 1-3 share their 33 slots with the tractates, so
    // the ids must stay aligned — the leap-year microcosm reads both off the
    // same index. But the element itself goes by the 22-day set, not by an
    // eleven-day half of one: the two elements of a set belong to its two
    // letters, and the card names both for all 22 days. So each set must hold
    // a full pair, and the pair must sit in one chapter, because the face
    // prints a single "Ch n" for the two of them.
    out.elems = { n: PEREK_SHIRAH_ELEMENTS.length, halves: TRACTATE_CYCLES.length, bad: [] };
    PEREK_SHIRAH_ELEMENTS.forEach((p, i) => {
      const t = TRACTATE_CYCLES[i];
      if (!t || t.id !== p.id) out.elems.bad.push(`slot ${i}: element ${p.id} against tractate ${t ? t.id : '—'}`);
      if (!/^Ch [123]$/.test(p.ch)) out.elems.bad.push(`${p.id}: chapter "${p.ch}" is not 1-3`);
      if (!p.el || !p.heb || !/\d/.test(p.src || '') || !p.verse || p.verse.length < 20)
        out.elems.bad.push(`${p.id}: incomplete — ${JSON.stringify(p).slice(0, 70)}`);
      if (!/^[֐-׿\s]+$/.test(p.heb || '')) out.elems.bad.push(`${p.id}: "${p.heb}" is not Hebrew`);
    });
    out.sets = { n: 0, bad: [] };
    for (let c = 1; c <= 17; c++) {
      const want = c === 17 ? ['17a'] : [`${c}a`, `${c}b`];
      const got = want.map(id => PEREK_SHIRAH_ELEMENTS.find(p => p.id === id));
      if (got.some(g => !g)) { out.sets.bad.push(`set ${c}: missing ${want.filter((id, i) => !got[i]).join(', ')}`); continue; }
      const chs = [...new Set(got.map(g => g.ch))];
      if (chs.length > 1) out.sets.bad.push(`set ${c}: ${got.map(g => g.el).join(' & ')} straddle ${chs.join(' and ')}`);
      out.sets.n++;
    }
    return out;
  });
  ps.missing.forEach(m => fail(`no Perek Shirah verse for ${m}`));
  ps.thin.forEach(m => fail(`Perek Shirah entry looks damaged — ${m}`));
  ps.unused.forEach(m => fail(`Perek Shirah verse for "${m}" is never reached by any week`));
  if (!ps.missing.length && !ps.thin.length && !ps.unused.length)
    pass(`all ${ps.weeks} weekly creatures have their song, and none is unreachable`);
  if (ps.elems.n !== ps.elems.halves)
    fail(`${ps.elems.n} Perek Shirah elements against ${ps.elems.halves} tractate slots`);
  ps.elems.bad.forEach(m => fail(`Perek Shirah element — ${m}`));
  if (ps.elems.n === ps.elems.halves && !ps.elems.bad.length)
    pass(`all ${ps.elems.n} Perek Shirah elements sit on the tractate cycle's own slots`);
  ps.sets.bad.forEach(m => fail(`Perek Shirah set — ${m}`));
  if (!ps.sets.bad.length)
    pass(`all ${ps.sets.n} Alef-Bet sets hold their elements — a pair each, one chapter apiece, and one for the vowels`);

  // ── alef-bet — the 22-day cycle stays inside its 17 sets, every day of every
  // year. The count is 16 × 22 + 12 = 364, so a set number above 17 means the
  // year did not roll over: the card read the alphabet off a count that only
  // reset when the page was reloaded, and froze on the vowels for anyone who
  // read forward past a Rosh Hashanah. The last set clamps rather than throws,
  // so nothing else on the page would have shown it.
  console.log('\nalef-bet');
  const ab = await page.evaluate(() => {
    const out = { card: { days: 0, bad: [] }, cal: [], well: { days: 0, bad: [], marked: 0 },
                  shown: { days: 0, bad: [], least: 99 } };
    for (let o = -400; o <= 800; o++) {
      currentOffset = o; render();
      const face = document.getElementById('chochmah-main').innerText;
      // Every letter the face names — the day's and the set's — must carry
      // its sentence in the pop-up the line beneath them opens; a letter
      // named with nothing behind it is the whole point of having them.
      // Vowels are not a letter. The control used to list the letters too,
      // and was checked for it; it sits with the names now and says only
      // "What the letters stand for", so only its presence is checked.
      const named = new Set();
      const dayLt = (face.match(/Day:\s*(.+?)\s+[֐-׿]/) || [])[1];
      const setLt = (face.match(/Cycle:\s*(.+?)\s+[֐-׿]/) || [])[1];
      if (dayLt) named.add(dayLt.trim());
      (setLt || '').split('&').forEach(x => x.trim() && named.add(x.trim()));
      named.delete('Vowels');
      if (named.size) {
        out.shown.days++;
        const box = document.createElement('div');
        box.innerHTML = _ltDetailMain;
        const lines = new Set([...box.querySelectorAll('[data-letter]')].map(e => e.dataset.letter));
        out.shown.least = Math.min(out.shown.least, lines.size);
        named.forEach(n => { if (!lines.has(n)) out.shown.bad.push(`offset ${o}: ${n} named with no sentence`); });
        lines.forEach(n => { if (!named.has(n)) out.shown.bad.push(`offset ${o}: a sentence for ${n}, which is not on the face`); });
        if (!document.querySelector('#chochmah-main .kot-summary'))
          out.shown.bad.push(`offset ${o}: the letters are explained but nothing opens them`);
      }

      // The Song of the Well runs on the same index this card counts — one
      // word to each half of a 22-day set — and it is opened from Chesed, so
      // the two are checked together here rather than apart.
      //
      // Thirty-two words over thirty-three halves: במחקק is held across both
      // halves of the stars and drawn once. So the song must always draw 32
      // and always mark at least one, which is exactly what a naive index
      // into a 33-long array would get wrong.
      openWellSong();
      const pm = document.getElementById('info-popup-main');
      const drawn = pm.querySelectorAll('.well-word').length;
      const marked = pm.querySelectorAll('.well-now').length;
      out.well.days++;
      out.well.marked = Math.max(out.well.marked, marked);
      if (drawn !== 32) out.well.bad.push(`offset ${o}: the song drew ${drawn} words, not 32`);
      if (!marked) out.well.bad.push(`offset ${o}: no word of the song marked for today`);
      const m = (() => { const _d = face.match(/Day (\d+)/), _c = face.match(/Cycle (\d+)/);
                         return _d && _c ? [null, _d[1], _c[1]] : null; })();
      if (!m) continue;               // the leap year's microcosm names no set
      out.card.days++;
      if (+m[2] > 17 || +m[2] < 1 || +m[1] > 22 || +m[1] < 1)
        out.card.bad.push(`offset ${o}: ${m[0]}`);
    }
    // The song was opened 1,200 times to be read; shut it, or everything
    // after this runs with a modal over the page.
    document.getElementById('info-popup-modal').style.display = 'none';
    currentOffset = 0; render();
    // and the calendar's own lens, over a whole year — the card and the lens
    // are two readings of one count, and both were reading it from the epoch.
    const built = _yrBuild();
    if (built) {
      const bad = [], sets = new Set();
      for (const D of built.days) {
        const s = YR_LENSES[1].seg(D);
        if (s.mic) continue;
        const m = (s.cell2 || '').match(/set (\d+) · day (\d+) of 22/);
        if (!m) { bad.push(`${D.date.toDateString()}: the lens named no set`); continue; }
        sets.add(+m[1]);
        if (+m[1] > 17 || +m[2] > 22) bad.push(`${D.date.toDateString()}: ${m[0]}`);
      }
      out.cal.push({ hYear: built.hYear, days: built.days.length, sets: sets.size, bad });
    }
    // Every cycle that is bounded rather than rolling must stay inside its
    // bound on every day of the year. Each of these folds at 364 and each was
    // once handed the epoch count instead, which is a wrong reading and not an
    // error — the alef-bet froze on the vowels, the thirteen named itself a
    // microcosm it had left behind, and the forty-one reported cycle 30 of 10.
    out.bounds = [];
    const bound = (name, fn, max) => {
      let worst = 0, first = null;
      for (let day = 1; day <= 1200; day++) {
        const c = fn(day);
        if (c > max || c < 1) { worst = Math.max(worst, c); if (first === null) first = day; }
      }
      out.bounds.push({ name, max, worst, first });
    };
    bound('the 22-day alef-bet', d => get22DayInfo(d).cycle, 17);
    bound('the 13 Attributes',   d => get13DayInfo(d).cycle, 28);
    bound('the 41-day cycle',    d => get41DayInfo(d).cycle, 9);
    bound('the 72 Names',        d => getAyinBetInfo(d).cycle || 1, 5);
    // and each of the 27 letters has its sentence, keyed by the name the card
    // shows. A renamed letter would silently lose its meaning, since the face
    // simply omits the line when the lookup misses.
    const names = SINGLE_LETTERS_22.map(l => l.letter).concat(FINAL_LETTERS_MIC.map(l => l.letter));
    out.meanings = { n: names.length, missing: [], thin: [], unused: [] };
    names.forEach(n => {
      const m = LETTER_MEANINGS[n];
      if (!m) { out.meanings.missing.push(n); return; }
      // one sentence: some length, and no full stop before the last character
      if (m.length < 40) out.meanings.thin.push(`${n}: "${m}"`);
      if (/\.\s+\S/.test(m)) out.meanings.thin.push(`${n}: more than one sentence`);
    });
    out.meanings.unused = Object.keys(LETTER_MEANINGS).filter(k => !names.includes(k));
    return out;
  });
  ab.card.bad.slice(0, 5).forEach(m => fail(`the 22-day cycle left its 17 sets — ${m}`));
  if (!ab.card.bad.length) pass(`${ab.card.days.toLocaleString()} days on the card, every one inside sets 1–17`);
  ab.cal.forEach(c => {
    c.bad.slice(0, 5).forEach(m => fail(`the Chochmah calendar left its 17 sets — ${m}`));
    if (!c.bad.length) pass(`the Chochmah calendar for ${c.hYear} draws ${c.days} days across all ${c.sets} sets`);
  });
  ab.bounds.forEach(c => {
    if (c.first !== null)
      fail(`${c.name} runs to cycle ${c.worst} against a bound of ${c.max} — first at day ${c.first}`);
  });
  if (ab.bounds.every(c => c.first === null))
    pass(`all ${ab.bounds.length} folded cycles stay inside their bounds across 1,200 days`);
  ab.meanings.missing.forEach(m => fail(`the letter ${m} has no sentence`));
  ab.meanings.thin.forEach(m => fail(`letter meaning — ${m}`));
  ab.meanings.unused.forEach(m => fail(`a sentence for "${m}", which is no letter the card names`));
  if (!ab.meanings.missing.length && !ab.meanings.thin.length && !ab.meanings.unused.length)
    pass(`all ${ab.meanings.n} letters stand for something, one sentence each`);
  ab.shown.bad.slice(0, 5).forEach(m => fail(`the face and its sentences disagree — ${m}`));
  if (!ab.shown.bad.length)
    pass(`on ${ab.shown.days.toLocaleString()} days every letter the face names has its sentence, and no other does`);
  ab.well.bad.slice(0, 5).forEach(m => fail(`the Song of the Well — ${m}`));
  if (!ab.well.bad.length)
    pass(`on ${ab.well.days.toLocaleString()} days the Song of the Well draws its 32 words and marks today's (at most ${ab.well.marked})`);

  // ── leap ──────────────────────────────────────────────────────────────────
  // The 392-day year and its 28-day Adar I microcosm. This is the least-walked
  // path in the app — seven years in nineteen, one month in each — and it is
  // the same shape as the three faults already found here: a count that does
  // not know about the extra days. The sweep is widened past the usual 1,200
  // so that more than one leap year is crossed; being accidentally right for
  // 5787 alone would prove nothing.
  console.log('\nleap');
  const leap = await page.evaluate(() => {
    // Every card face, found by class rather than by a list of ids — a list
    // gets stale silently, and an id that has gone away reads as "nothing is
    // wrong" instead of "nothing was looked at".
    const faces = () => {
      const out = {};
      document.querySelectorAll('.sefirah-main-text[id]').forEach(el => {
        out[el.id] = el.innerText.trim();
      });
      return out;
    };
    const hollowIn = f => Object.keys(f).filter(id =>
      !f[id] || f[id] === 'Loading…' || /undefined|NaN/.test(f[id]));
    const rows = [];
    for (let o = 0; o <= 1400; o++) {
      currentOffset = o; render();
      const ind = document.getElementById('day-indicator').innerText.replace(/\s+/g, ' ');
      const face = document.getElementById('chochmah-main').innerText;
      const chesed = document.getElementById('chesed-main').innerText.replace(/\s+/g, ' ');
      const xm = ind.match(/Extra Day (\d+) of 28/);
      const cm = (() => { const _d = face.match(/Day (\d+)/), _c = face.match(/Cycle (\d+)/);
                         return _d && _c ? [null, _d[1], _c[1]] : null; })();
      const row = {
        o,
        extra: xm ? +xm[1] : 0,
        // the day of the KoT year, read back off the 22-day cycle: sixteen sets
        // of 22 and then the twelve vowels, 16 × 22 + 12 = 364. It is the value
        // every folded cycle is handed, and the one that ran from the epoch.
        yearDay: cm ? (+cm[2] - 1) * 22 + (+cm[1]) : null,
        // THIS PATTERN HAD GONE STALE AND NOBODY NOTICED, because its only
        // reader skips a row whose name is null — so check (d) below, "the 72
        // Names hold across each microcosm", printed ok while comparing
        // nothing at all. The face stopped saying "Day N · Cycle N of 5" when
        // it was rewritten, and reads "Name 69 (ראה) / Cycle 1 (בראשית) / …"
        // now, four lines that innerText joins with spaces.
        //
        // The two numbers are matched SEPARATELY rather than as one run, so
        // that a line inserted between them does not silently unmatch both —
        // and (d) below now fails outright if a whole sweep yields no name,
        // which is the fault this line had and could not report.
        name: (() => {
          const n = chesed.match(/Name (\d+) \(/), c = chesed.match(/Cycle (\d+)/);
          return n && c ? n[1] + '/' + c[1] : null;
        })(),
        // Read off the MICROCOSM branch, not the ordinary one — the rows this
        // is used on are the 28 days inside a window, and that branch still
        // prints "Mishmar N of 24:". Unchanged by the ordinary face's rewrite.
        mishmar: (chesed.match(/Mishmar (\d+) of 24/) || [])[1] || null,
        silent: /a silent day/i.test(chesed)
      };
      rows.push(row);
    }

    // Second pass, only around each window: does the microcosm leave a card
    // with nothing to say? Asked differentially — a face that is blank on the
    // day before and the day after is blank by design, and only a face that
    // speaks on both sides and falls silent between them is a fault.
    const wins = [];
    for (const r of rows) {
      if (!r.extra) continue;
      const last = wins[wins.length - 1];
      if (last && r.o === last.lastO + 1) last.lastO = r.o;
      else wins.push({ startO: r.o, lastO: r.o });
    }
    const wentHollow = [];
    for (const w of wins) {
      currentOffset = w.startO - 1; render();
      const before = faces();
      currentOffset = w.lastO + 1; render();
      const after = faces();
      const speaks = Object.keys(before).filter(id =>
        !hollowIn(before).includes(id) && !hollowIn(after).includes(id));
      for (let o = w.startO; o <= w.lastO; o++) {
        currentOffset = o; render();
        const f = faces();
        const gone = hollowIn(f).filter(id => speaks.includes(id));
        if (gone.length) wentHollow.push({ o, extra: rows.find(r => r.o === o).extra, gone });
      }
    }
    currentOffset = 0; render();
    return { rows, wentHollow, faceCount: Object.keys(faces()).length };
  });
  const { rows: leapRows, wentHollow } = leap;

  // (a) the window: 28 consecutive days, numbered 1..28 in order, once a leap year
  const windows = [];
  for (const r of leapRows) {
    if (!r.extra) continue;
    const last = windows[windows.length - 1];
    if (last && r.o === last.lastO + 1) { last.lastO = r.o; last.days.push(r.extra); }
    else windows.push({ startO: r.o, lastO: r.o, days: [r.extra] });
  }
  const badWin = windows.filter(w => w.days.length !== 28 || !w.days.every((v, i) => v === i + 1));
  badWin.slice(0, 3).forEach(w => fail(`the Adar I microcosm ran ${w.days.length} days, not 28, from offset ${w.startO}`));
  if (windows.length < 2) fail(`only ${windows.length} leap window(s) in 1,400 days — the sweep must cross more than one`);
  else if (!badWin.length) pass(`${windows.length} Adar I microcosms, each 28 days numbered 1–28 in order`);

  // (b) the count resumes one step on. A bound cannot make this assertion: the
  //     day-of-year is read back off a folded display, so it can never exceed
  //     364 however wrong the feed is — a bound here passes even against the
  //     naive dEff, which was checked. Only the step across the seam shows
  //     whether the 28 days were held or swallowed.
  const stepBad = [];
  for (const w of windows) {
    const before = leapRows.find(r => r.o === w.startO - 1);
    const after  = leapRows.find(r => r.o === w.lastO + 1);
    if (!before || !after || before.yearDay === null || after.yearDay === null) continue;
    const want = before.yearDay % 364 + 1;
    if (after.yearDay !== want)
      stepBad.push(`offset ${w.startO}: day ${before.yearDay} before it, ${after.yearDay} after, expected ${want}`);
  }
  stepBad.forEach(m => fail(`the KoT count lost its place across the microcosm — ${m}`));
  if (!stepBad.length && windows.length)
    pass(`the KoT day-of-year resumes one step on after each microcosm, nothing skipped`);

  // (c) no card falls silent inside the window that speaks on either side of it
  wentHollow.slice(0, 3).forEach(r =>
    fail(`offset ${r.o} (extra day ${r.extra}): ${r.gone.join(', ')} speaks either side of the microcosm but not inside it`));
  if (!wentHollow.length) {
    const n = leapRows.filter(r => r.extra).length;
    pass(`all ${leap.faceCount} card faces hold across every one of the ${n} microcosm days`);
  }

  // (d) the 72 Names hold across the window and resume — "no Name is said twice
  //     and none is missed" is the claim the cycle note makes, so it is checked.
  //
  // THE READER ITSELF IS CHECKED FIRST. This loop skips a row it cannot
  // parse, so when the face was rewritten and the pattern went stale the
  // check printed ok having compared nothing at all — silent, not red. A
  // sweep of 1401 days that yields no name at all means the reader is
  // broken, not that the Names are fine, and that is now a failure.
  const named = leapRows.filter(r => r.name).length;
  if (!named) fail('the Chesed face reader has gone stale — no day in 1401 ' +
                   'yielded a Name, so the check below compares nothing');
  const resumeBad = [];
  for (const w of windows) {
    const before = leapRows.find(r => r.o === w.startO - 1);
    const after = leapRows.find(r => r.o === w.lastO + 1);
    if (!before || !after || !before.name || !after.name) continue;
    const [bd, bc] = before.name.split('/').map(Number);
    const [ad, ac] = after.name.split('/').map(Number);
    const stepped = (ac === bc && ad === bd + 1) || (ac === bc + 1 && ad === 1) || (bd === 72 && ad === 1);
    if (!stepped) resumeBad.push(`offset ${w.startO}: held at ${before.name}, resumed at ${after.name}`);
  }
  resumeBad.forEach(m => fail(`the 72 Names lost their place across the microcosm — ${m}`));
  if (!resumeBad.length && windows.length && named)
    pass(`the 72 Names hold across each microcosm and resume one step on, none said twice`);

  // (e) the 24 priestly watches run once through the 28 days, four silences
  //     parting them — 24 + 4 = 28, five to a lobe and four to the last.
  const watchBad = [];
  for (const w of windows) {
    const inWin = leapRows.filter(r => r.o >= w.startO && r.o <= w.lastO);
    const watches = inWin.map(r => r.mishmar).filter(Boolean).map(Number);
    const silences = inWin.filter(r => r.silent).length;
    if (watches.length !== 24 || !watches.every((v, i) => v === i + 1))
      watchBad.push(`offset ${w.startO}: ${watches.length} watches, in order ${watches.every((v, i) => v === i + 1)}`);
    if (silences !== 4) watchBad.push(`offset ${w.startO}: ${silences} silent days, not 4`);
  }
  watchBad.slice(0, 3).forEach(m => fail(`the priestly watches — ${m}`));
  if (!watchBad.length && windows.length)
    pass(`24 watches in order and 4 silences in each microcosm, 24 + 4 = 28`);

  // ── year seam ─────────────────────────────────────────────────────────────
  // A common Hebrew year is 354 days and the KoT year is 364, so about ten days
  // belong to two KoT years at once. That is not an error to remove, it is what
  // the toggle is for — but which year the day *defaults* to is a decision, and
  // it was silently the wrong one: defaulting to the old year left day 1, the
  // alef, unreached in every year, and started each year raggedly at day 2, 4,
  // 5 or 6 depending on how the calendar fell. The rule is that the new year
  // wins its own days; the old year's tail stays behind the toggle.
  console.log('\nyear seam');
  const seam = await page.evaluate(() => {
    const yd = () => {
      const m = (() => { const _f = document.getElementById('chochmah-main').innerText;
        const _d = _f.match(/Day (\d+)/), _c = _f.match(/Cycle (\d+)/);
        return _d && _c ? [null, _d[1], _c[1]] : null; })();
      return m ? (+m[2] - 1) * 22 + (+m[1]) : null;
    };
    const rows = [];
    for (let o = -400; o <= 800; o++) {
      // kotYearAlt = null is what changeDay() leaves behind, so this is the
      // reading a person actually gets when they walk day to day.
      currentOffset = o; kotYearAlt = null; render();
      const pill = document.getElementById('year-toggle');
      const overlap = pill ? getComputedStyle(pill).display !== 'none' : false;
      const def = yd();
      let other = null;
      if (overlap) { setKotYear(!kotYearAlt); other = yd(); }
      rows.push({ o, overlap, def, other });
    }
    currentOffset = 0; kotYearAlt = null; render();
    return rows;
  });

  // every year begins at day 1 in the default reading
  const seams = [];
  for (let i = 1; i < seam.length; i++) {
    const a = seam[i - 1], c = seam[i];
    if (a.def === null || c.def === null) continue;
    if (c.def < a.def) seams.push({ o: c.o, from: a.def, to: c.def });
  }
  const ragged = seams.filter(x => x.to !== 1);
  ragged.slice(0, 3).forEach(x =>
    fail(`the KoT year opens on day ${x.to}, not day 1, at offset ${x.o} (previous day was ${x.from})`));
  if (!seams.length) fail('no year seam in 1,200 days — the sweep must cross one');
  else if (!ragged.length) pass(`all ${seams.length} year seams open on day 1`);

  // and the tail the new year displaces is still reachable, so nothing is lost
  const viaToggle = new Set(seam.filter(r => r.other !== null).map(r => r.other));
  const byDefault = new Set(seam.filter(r => r.def !== null).map(r => r.def));
  const unreachable = [];
  for (let v = 1; v <= 364; v++) if (!byDefault.has(v) && !viaToggle.has(v)) unreachable.push(v);
  if (unreachable.length)
    fail(`year-days reachable by neither the default nor the toggle: ${unreachable.slice(0, 12).join(',')}`);
  else
    pass(`all 364 year-days reachable — ${byDefault.size} by default, ${viaToggle.size} of the tail behind the toggle`);

  // ── a11y ──────────────────────────────────────────────────────────────────
  // The app grew 80-odd click handlers on divs. Every one was unreachable by
  // keyboard and silent to a screen reader, and 64 of 148 Hebrew runs were
  // unmarked, so a screen reader read them in an English voice. The state
  // assertion is the one that caught a real fault in the fix itself: the aria
  // attribute was written once per render, while the class it mirrors is
  // toggled without one — so a marked prayer still announced "not pressed".
  console.log('\na11y');
  // applyA11y is scheduled with setTimeout(…, 0) after each render, so a
  // measurement taken the instant a render finishes reads a page that is still
  // a tick away from being marked. That produced six phantom failures — three
  // unreachable .maalah spans and three unmarked Hebrew runs, all in Tiferet —
  // on roughly every other run. Give any pending pass its turn first. This
  // only waits; nothing below is relaxed.
  await page.evaluate(() => new Promise(r => setTimeout(r, 50)));
  const a11y = await page.evaluate(() => {
    // Open every fold first, and shut them again at the end. A control inside
    // a closed <details> is not hidden the way display:none hides a thing —
    // Chromium leaves it an offsetParent, so vis() below lets it through —
    // but its innerText reads empty, so a perfectly well-named link comes back
    // nameless. Shutting the fold out of the sweep would have been the easy
    // answer and the wrong one: those controls would then never be checked at
    // all. Opening them checks them, which is what this is for.
    const _folds = [...document.querySelectorAll('details')].map(d => [d, d.open]);
    _folds.forEach(([d]) => { d.open = true; });
    const vis = el => {
      const s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && el.offsetParent !== null;
    };
    const sel = 'button, a[href], [onclick], [role="button"], .prayer-tag, .maalah, .star-mark, .kot-summary, .year-pill-btn';
    // A box that holds controls is not one. Several elements here carry an
    // onclick only to stop a tap reaching what is under them — a modal's
    // card, the strip the language buttons sit in. The page does not call
    // those buttons any more, and neither does this: asking them to be
    // focusable would be asking for a tab stop with no name wrapped around a
    // row of real ones, which is what was there before.
    const controls = [...document.querySelectorAll(sel)].filter(vis).filter((el) =>
      !(el.hasAttribute('onclick') &&
        !['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName) &&
        el.querySelector('button, a[href], input, select, textarea, [role="button"]')));
    const named = el => (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || '').trim();
    const focusable = el => el.hasAttribute('tabindex')
      ? +el.getAttribute('tabindex') >= 0
      : ['BUTTON','A','INPUT','SELECT','TEXTAREA'].includes(el.tagName);

    const out = { controls: controls.length, unnamed: [], unreachable: [], stateless: [], hebrew: 0, unmarkedHe: [] };
    for (const el of controls) {
      const id = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '.' + String(el.className).split(' ')[0]);
      if (!named(el)) out.unnamed.push(id);
      if (!focusable(el)) out.unreachable.push(id);
    }
    for (const [s2, cls, attr] of [['.prayer-tag','done','aria-pressed'], ['.maalah','done','aria-pressed'],
                                   ['.star-mark','lit','aria-pressed']])
      document.querySelectorAll(s2).forEach(el => {
        if (!el.hasAttribute(attr)) { out.stateless.push(s2 + ' has no ' + attr); return; }
        const want = el.classList.contains(cls) ? 'true' : 'false';
        if (el.getAttribute(attr) !== want) out.stateless.push(`${s2} says ${attr}=${el.getAttribute(attr)} but is ${want}`);
      });
    // The cards open by a strip of panes rather than by an arrow, so what has
    // to be announced is which pane is chosen, not whether the card is open.
    // Every button says so, and exactly the chosen one says true.
    //
    // A strip may also carry a button that is not a tab — the week's Video
    // opens a window instead of turning the card over. Those carry no
    // data-pane, and selected is not a state they are ever in; what they owe
    // the reader instead is to say that they open something, which
    // aria-haspopup does, and that is checked here rather than excused.
    document.querySelectorAll('.pane-host').forEach(host => {
      const open = host.getAttribute('data-pane') || '';
      host.querySelectorAll('.pane-strip .pane-btn:not([data-pane])').forEach(b2 => {
        if (b2.getAttribute('aria-haspopup') !== 'dialog')
          out.stateless.push('.pane-btn that is not a tab does not say it opens a dialog');
        if (b2.hasAttribute('aria-selected'))
          out.stateless.push('.pane-btn that is not a tab claims aria-selected');
      });
      host.querySelectorAll('.pane-strip .pane-btn[data-pane]').forEach(b2 => {
        if (!b2.hasAttribute('aria-selected')) { out.stateless.push('.pane-btn has no aria-selected'); return; }
        const want = b2.dataset.pane === open ? 'true' : 'false';
        if (b2.getAttribute('aria-selected') !== want)
          out.stateless.push(`.pane-btn[${b2.dataset.pane}] says aria-selected=${b2.getAttribute('aria-selected')} but is ${want}`);
      });
    });

    const HE = /[\u0590-\u05FF]/;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!HE.test(n.nodeValue) || !n.nodeValue.trim()) continue;
      const el = n.parentElement;
      if (!el || !vis(el)) continue;
      out.hebrew++;
      const lang = el.closest('[lang]');
      if (!lang || !/^he/i.test(lang.getAttribute('lang'))) out.unmarkedHe.push(n.nodeValue.trim().slice(0, 30));
    }

    // and the state must follow the class when the class is toggled without a
    // render — which is how every marking in this app actually happens
    const tag = document.querySelector('.prayer-tag');
    let follows = 'no prayer tag found';
    if (tag) {
      const was = tag.getAttribute('aria-pressed');
      tag.click();
      const mid = tag.getAttribute('aria-pressed');
      const cls = tag.classList.contains('done') ? 'true' : 'false';
      tag.click();
      follows = (mid === cls && mid !== was) ? null : `aria-pressed went ${was} -> ${mid} while the class says ${cls}`;
    }
    out.follows = follows;
    _folds.forEach(([d, was]) => { d.open = was; });
    return out;
  });
  a11y.unnamed.slice(0, 3).forEach(m => fail(`a control with no accessible name — ${m}`));
  a11y.unreachable.slice(0, 3).forEach(m => fail(`a control no keyboard can reach — ${m}`));
  a11y.stateless.slice(0, 3).forEach(m => fail(`state not announced — ${m}`));
  a11y.unmarkedHe.slice(0, 3).forEach(m => fail(`Hebrew not marked as Hebrew — "${m}"`));
  if (a11y.follows) fail(`the announced state does not follow the class — ${a11y.follows}`);
  if (!a11y.unnamed.length && !a11y.unreachable.length)
    pass(`all ${a11y.controls} controls are named and keyboard-reachable`);
  if (!a11y.stateless.length && !a11y.follows)
    pass(`every toggle announces its state, and it follows the class when marked`);
  if (!a11y.unmarkedHe.length) pass(`all ${a11y.hebrew} Hebrew runs marked lang="he"`);

  // 5. tap targets — a link inside a sentence is exempt, as WCAG has it
  console.log('\ntargets');
  // What matters is what the finger can reach, not what the box measures: a
  // control may keep its drawn size and carry a transparent overlay that grows
  // the hit area without moving the layout. So the page is asked what is
  // actually at a point 21px out from the centre, in each direction.
  const small = await page.evaluate(() => {
    const out = [];
    // Each control is brought into view before it is probed. Without this the
    // reach test silently passed anything below the fold: elementFromPoint
    // returns null outside the viewport, which the off-screen guard below
    // reads as "cannot judge" and lets through. Measured on this page, 65 of
    // 79 controls were never actually tested — including, for a while, the
    // reading controls themselves.
    const reaches = (el, dx, dy) => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2 + dx, y = r.top + r.height / 2 + dy;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true;  // off-screen, cannot judge
      const hit = document.elementFromPoint(x, y);
      return !!hit && (hit === el || el.contains(hit) || hit.contains(el));
    };
    // .cycle-info-btn is in this list by name: it is a span reached by a
    // delegated listener, so it matches none of the four above and was never
    // measured. It was 17x13 for as long as it has existed.
    document.querySelectorAll('button,a,input,select,[onclick],.cycle-info-btn').forEach(e => {
      let r = e.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      e.scrollIntoView({ block: 'center' });
      r = e.getBoundingClientRect();
      const wideEnough = r.width  >= 44 || (reaches(e, -21, 0) && reaches(e, 21, 0));
      const tallEnough = r.height >= 44 || (reaches(e, 0, -21) && reaches(e, 0, 21));
      if (wideEnough && tallEnough) return;
      const parentText = e.parentElement ? (e.parentElement.textContent || '').trim().length : 0;
      const ownText = (e.textContent || '').trim().length;
      const inlineInProse = e.tagName === 'A' &&
        getComputedStyle(e).display.startsWith('inline') && parentText > ownText + 8;
      if (inlineInProse) return;
      out.push({ what: e.id || (e.className || '').toString().split(/\s+/)[0] || e.tagName,
                 w: Math.round(r.width), h: Math.round(r.height),
                 inTag: !!e.closest('.prayer-line'),
                 // What it says and which card it is on, so a failure names
                 // the control rather than leaving it to be hunted for.
                 txt: ((e.getAttribute('aria-label') || e.textContent || '').trim()
                        .replace(/\s+/g, ' ').slice(0, 24)),
                 where: (() => { const c = e.closest('.sefirah-card, .keter-card');
                   return c ? ((c.querySelector('.sefirah-name') || {}).textContent || 'Keter').trim()
                            : 'the page'; })(),
                 narrow: !wideEnough, short: !tallEnough });
    });
    return out;
  });
  // The language bar holds six buttons in a fixed strip; they are full height
  // and cannot also be full width without overflowing it.
  // Two deliberate exceptions, both from controls packed into a row where a
  // 44px reach would have to be taken from the control beside them:
  //   • the six language buttons — full height, but six of them cannot each be
  //     44px wide inside a 233px strip;
  //   • the toggle halves — 24px tall, the size WCAG requires, with the
  //     jump-to-date line about 30px below them;
  //   • the arrow that opens a prayer's text on a card — it sits at the end
  //     of the name in a label column 70px wide, and every direction it could
  //     grow into holds something real: the flame of the same Sefirah just
  //     past the column's edge, Gevurah's song link 16px below its tag, the
  //     pane strip 21px below Chesed's, and, where a name has wrapped, the
  //     tag's own first line above, where a tap must go on marking the prayer
  //     said. 26px square, twice the glyph, with nothing else tappable in it
  //     — and the same arrow in Today's Ladder and in the heart's list, where
  //     there is room, keeps the full 44.
  const excused = small.filter(s =>
    (/^lang-btn|^beginner-btn/.test(s.what) && !s.short) ||
    (/^year-pill-btn|^pr-|^tm-/.test(s.what) && s.h >= 24) ||
    (s.what === 'prayer-src' && s.inTag && s.w >= 26 && s.h >= 26));
  const offenders = small.filter(s => !excused.includes(s));
  if (offenders.length) {
    offenders.slice(0, 10).forEach(s => fail(
      `${s.what} "${s.txt}" on ${s.where} is ${s.w}x${s.h} and reaches under 44px ${
        s.narrow && s.short ? 'both ways' : s.narrow ? 'across' : 'down'}`));
    if (offenders.length > 10) fail(`…and ${offenders.length - 10} more`);
  } else pass(`all controls at least 44px${excused.length ? ` (${excused.length} in the language bar excused on width)` : ''}`);

  // 5b. the way out of every modal
  //
  // The sweep above cannot see these: a modal is shut while it runs, and a
  // shut box has no size. So each one is opened and asked two things — is the
  // control that closes it big enough to hit, and is it the thing actually at
  // its own centre. The second is the one that matters: the video's × was
  // 44px and drawn and still could not be pressed, because the frame went
  // fullscreen over it and took the tap. A window you cannot leave is the
  // worst thing this app could do to someone, and nothing was watching for it.
  const ways = await page.evaluate(() => {
    const OPEN = { 'video-modal': 'openVideoModal', 'prayers-modal': 'openPrayers',
                   'meditations-modal': 'openMeditations', 'todays-path-modal': 'openTodaysPath',
                   'year-modal': 'openYearView', 'date-picker-modal': 'openDatePicker' };
    const out = [];
    document.querySelectorAll('[id$="-modal"]').forEach((m) => {
      const fn = OPEN[m.id];
      if (fn && typeof window[fn] === 'function') { try { window[fn](); } catch (e) {} }
      else m.style.display = 'flex';
      if (!m.getClientRects().length) { m.style.display = 'none'; return; }
      const shut = m.querySelector('.heb-picker-close, .wr-close, .yr-close, .wr-btn-close');
      if (!shut) out.push(m.id + ' has nothing that closes it');
      else {
        const r = shut.getBoundingClientRect();
        if (r.width < 44 || r.height < 44)
          out.push(m.id + '\u2019s \u00d7 is ' + Math.round(r.width) + 'x' + Math.round(r.height));
        const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (at && at !== shut && !shut.contains(at))
          out.push(m.id + '\u2019s \u00d7 is covered by ' + at.tagName.toLowerCase() +
                   (at.className ? '.' + String(at.className).split(/\s+/)[0] : ''));
      }
      m.style.display = 'none';
    });
    return out;
  });
  ways.slice(0, 6).forEach((w) => fail(`no way out — ${w}`));
  if (!ways.length) pass('every modal has a way out that is 44px and unobstructed');

  // 7. one Hebrew face — asked of the browser, not of the stylesheet
  //
  // Declaring a font is not the same as getting it. Cinzel and Cormorant
  // Garamond carry no Hebrew, so Hebrew set in them silently fell through to
  // whatever serif the device owned — Times on an iPhone, Liberation here.
  // Three faces were drawing Hebrew on one page. Chromium is asked which font
  // actually put each glyph on the screen, so the answer cannot be wishful.
  console.log('\nhebrew');
  const runs = await page.evaluate(() => {
    let i = 0;
    const nodes = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const node of nodes) {
      if (!/[֐-׿]/.test(node.nodeValue)) continue;
      if (!node.parentElement || /SCRIPT|STYLE/.test(node.parentElement.tagName)) continue;
      const frag = document.createDocumentFragment();
      for (const part of node.nodeValue.split(/([֐-׿]+)/)) {
        if (!part) continue;
        if (/^[֐-׿]+$/.test(part)) {
          const s = document.createElement('span');
          s.setAttribute('data-heb-check', String(i++));
          s.textContent = part;
          frag.appendChild(s);
        } else frag.appendChild(document.createTextNode(part));
      }
      node.parentNode.replaceChild(frag, node);
    }
    return i;
  });

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await cdp.send('DOM.querySelectorAll',
    { nodeId: root.nodeId, selector: '[data-heb-check]' });

  const faces = {};
  const strays = [];
  for (const nodeId of nodeIds) {
    let fonts;
    try { ({ fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })); } catch (e) { continue; }
    for (const f of (fonts || [])) {
      if (!f.glyphCount) continue;
      faces[f.familyName] = (faces[f.familyName] || 0) + f.glyphCount;
      if (f.familyName !== HEBREW_FACE && strays.length < 8) {
        const attrs = (await cdp.send('DOM.getAttributes', { nodeId })).attributes;
        const idx = attrs[attrs.indexOf('data-heb-check') + 1];
        const info = await page.evaluate(j => {
          const el = document.querySelector(`[data-heb-check="${j}"]`);
          const cs = getComputedStyle(el);
          return { text: el.textContent.slice(0, 14), declared: cs.fontFamily,
                   where: (el.closest('[id]') || {}).id || el.parentElement.tagName };
        }, idx);
        strays.push({ face: f.familyName, ...info });
      }
    }
  }
  if (strays.length) {
    strays.forEach(s => fail(`"${s.text}" in ${s.where} drawn by ${s.face}, declared ${s.declared}`));
  } else {
    pass(`all Hebrew (${runs} runs, ${faces[HEBREW_FACE] || 0} glyphs) drawn by ${HEBREW_FACE}`);
  }

  // 8. Hebrew is not letterspaced — tracking belongs to the Latin small-caps
  console.log('\ntracking');
  const tracked = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('*').forEach(el => {
      const own = [...el.childNodes].filter(c => c.nodeType === 3).map(c => c.nodeValue).join('').trim();
      if (!own || !/[֐-׿]/.test(own) || /[A-Za-z]/.test(own)) return;
      const cs = getComputedStyle(el);
      if (parseFloat(cs.letterSpacing)) {
        out.push({ where: el.id || (el.className || '').toString().split(/\s+/)[0] || el.tagName,
                   ls: cs.letterSpacing, text: own.slice(0, 16) });
      }
    });
    return out;
  });
  if (tracked.length) tracked.slice(0, 6).forEach(t =>
    fail(`Hebrew "${t.text}" in ${t.where} is letterspaced ${t.ls}`));
  else pass('no Hebrew-only text is letterspaced');

  // 9. the monthly calendars against the cards
  //
  // Each calendar draws a card's cycle. If the two ever disagree, one of them
  // is lying to the reader and there is no way to tell which from the outside.
  // So every lens is asked, on sampled days, to produce a value the card also
  // states, and the two are compared. This has already caught two real faults:
  // Gevurah measuring from the wrong year across the leap-year seam, and
  // Netzach still counting to 41 where the card had opened out to 55.
  console.log('\ncalendar');
  const agree = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.sefirah-card')].filter(c => c.id !== 'now-sefirah-featured');
    const flat = el => el ? el.innerText.replace(/\s+/g, ' ').trim() : '';
    const main = i => flat(cards[i] && cards[i].querySelector('.sefirah-main-text'));
    // The whole card, for a probe whose string may sit in the face or in the
    // foot tag. Those two have swapped places repeatedly, and a probe bound
    // to one of them goes quiet the next time they do.
    const whole = i => flat(cards[i]);
    const m = (s, re) => (s || '').match(re);
    const pair = (x, a, b) => x ? x[a] + '|' + x[b] : '';
    // every match of a repeating pattern, order-independent
    const sig = (s, re, norm) => {
      const out = []; const r = new RegExp(re.source, 'g'); let x;
      while ((x = r.exec(s || ''))) out.push(x.slice(1).map(v => (norm && norm[v]) || v).join(':'));
      return out.sort().join(' , ');
    };
    const combo = s => { const x = m((s || '').replace(/'/g, ''), /(\w+) shebe(\w+) shebe(\w+)/); 
                         return x ? x[1] + '|' + x[2] + '|' + x[3] : ''; };

    // For each lens: what the card says, and what the calendar cell says.
    const PROBES = [
      { lens: 0, name: 'Keter',
        card: () => sig(flat(document.getElementById('keter-lm-main')),
                        /(Part I · Lesson|Tinyana · Torah) (\d+)/,
                        { 'Part I · Lesson': 'I', 'Tinyana · Torah': 'II' }),
        cell: s => sig(s.cell, /(Torah|Tinyana) (\d+)/, { Torah: 'I', Tinyana: 'II' }) },
      { lens: 1, name: 'Chochmah',
        // "Day 4 (Dalet ד)" — the face is one count to a line now and the
        // "Day:" label this read is gone with the labelled rows.
        card: () => (m(main(0), /Day \d+ \((\w+)/) || [])[1] || '',
        cell: s => (m(s.cell, /^\S+ (\w+)/) || [])[1] || '' },
      { lens: 2, name: 'Binah',
        // The combo phrase has left the face — "Malchut she'beTiferet
        // she'beGevurah" was those three lines in order, so the card said each
        // count twice. It is still in the detail, which innerText skips while
        // the card is shut, so the three Sefirot are read off the lines
        // themselves and joined in the order combo() would have given them:
        // day, then week, then cycle. The cell side is unchanged.
        card: () => { const t = main(1);
                      const d = m(t, /Day \d+ \((\w+)/),
                            w = m(t, /Week \d+ \((\w+)/),
                            c = m(t, /Cycle \d+ \((\w+)/);
                      // The Mochin weeks have no cycle and no third she'be.
                      return d && w ? d[1] + '|' + w[1] + (c ? '|' + c[1] : '') : ''; },
        cell: s => combo((s.cell || '') + ' ' + (s.cell2 || '')) },
      // Both faces were rewritten, and neither reads the way it used to.
      // Gevurah nests its numbers the way Binah's does — the small cycle,
      // then its cycle, then the large one — with the absolute day in a tag
      // beneath the name; that tag is drawn inside .sefirah-main-text, so
      // main() still reaches it. Chesed went the other way: it holds two
      // reckonings rather than one nest, so it is two lines and no tag.
      { lens: 3, name: 'Chesed',
        // "Name 49 (<name>) / Mishmar 1 (<he>) / Birkat Kohanim · Word 3
        // (<he>) / Cycle 1 (<he> · <soul>)" — four lines, each a number and
        // the Hebrew thing it points at, rising from the inside out. flat()
        // turns the <br>s into single spaces, so all four read as one run.
        // The tag this used to read is gone: it repeated both of that line's
        // numbers. So the number comes from the line and the name from the
        // parentheses, and the pair is assembled name-first to match the cell.
        //
        // THE NAME AND THE CYCLE ARE NO LONGER ADJACENT. They were, and this
        // pattern required it — then the face was regrouped into one nest and
        // the Mishmar and the Word moved between them, so it stopped matching
        // and failed the suite, which is the behaviour it was built for. The
        // bridge is non-greedy, the shape Hod's own probe already uses, so a
        // line inserted between the two cannot unmatch both; the Cycle is
        // still required, so a face that loses it still fails.
        //
        // Matched to the current wording rather than widened to accept the
        // old. This probe is what caught the Day→Name rename, and a probe
        // that accepts every past spelling catches no future one.
        card: () => pair(m(main(2), /Name (\d+) \((\S+)\)[\s\S]*?Cycle \d+/), 2, 1),
        cell: s => pair(m(s.cell, /^(\S+) · (\d+) of 72$/), 1, 2) },
      { lens: 4, name: 'Gevurah',
        // The face no longer prints the season's name at all — it is in the
        // detail, under Season — so the card gives the number and the cell's
        // name is turned into one. The order is fixed in GEVURAH_SEASONS and
        // cannot drift: Fall, Winter, Spring, Summer. Compared this way the
        // check is exactly as strong, still asserting that the calendar and
        // the card name one season and one day.
        //
        // READ OFF THE WHOLE CARD, not .sefirah-main-text. "Day N of 91" is
        // in the foot tag now, which is a SIBLING of the main text, so main()
        // stopped reaching it the moment the tag went back to the foot where
        // Binah keeps its own. The face and the tag have each moved three
        // times in two days; the card contains both wherever they sit.
        card: () => pair(m(whole(3), /Season (\d+) · Day (\d+) of 91/), 1, 2),
        cell: s => { const x = m(s.cell, /^(\w+) · (\d+) of 91$/);
                     const n = { Fall: '1', Winter: '2', Spring: '3', Summer: '4' };
                     return x ? (n[x[1]] || x[1]) + '|' + x[2] : ''; } },
      { lens: 5, name: 'Tiferet',
        // The position line "Day 5, 1st Cycle 6:" is gone — the face is one
        // count to a line, so the day and the round-and-cycle are two runs
        // now and are matched separately. The round still has to come out of
        // the Cycle line, which is where it moved to.
        //
        // The foot tag is NOT read here: it says "1st Cycle 6 · Day 5 of 13",
        // the same two numbers, and a probe should read what the card tells a
        // reader rather than the pill that repeats it.
        card: () => { const t = main(4);
                      const d = m(t, /Day (\d+) \(/);
                      const c = m(t, /(?:(\d)(?:st|nd|rd|th) Cycle|Microcosm Cycle) (\d+)/);
                      return (d && c) ? (c[1] || '3') + '|' + c[2] + '|' + d[1] : ''; },
        cell: s => { const x = m((s.cell || '') + ' ' + (s.cell2 || ''),
                                 /(?:(\d)(?:st|nd|rd|th)|microcosm) cycle (\d+)(?: of 2)? day (\d+) of 13/);
                     return x ? (x[1] || '3') + '|' + x[2] + '|' + x[3] : ''; } },
      { lens: 6, name: 'Netzach',
        // READ OFF THE WHOLE CARD. The absolute day of the forty-one is in
        // the foot tag now, a sibling of the main text, so main() no longer
        // reaches it — and the tag is the authoritative count, which is why
        // it is read rather than the face's day-inside-the-level.
        card: () => pair(m(whole(5), /Cycle (\d+) · Day (\d+) of 41/), 1, 2) ||
                    pair(m(whole(5), /Day (\d+) of 55 · Year-Cycle (\d+)/), 2, 1),
        cell: s => pair(m(s.cell, /Cycle (\d+) · day (\d+) of 41/), 1, 2) ||
                   pair(m(s.cell, /Year-Cycle (\d+) · day (\d+) of 55/), 1, 2) },
      { lens: 7, name: 'Hod',
        // The face names each half-day on its own line, with the Sefirah and
        // the letter combination it carries — so the two numbers are read
        // from two runs. The label is "½ Day", not "Half-Day": the word was
        // costing the line its width at the larger text sizes. Matched to
        // the current wording rather than widened to accept both, which is
        // the rule the Chesed probes are kept under — a probe that accepts
        // every past spelling catches no future one.
        // The "Half-Days N & M" fallback that stood here was for the four
        // cornerstone days, which used to write their numbers that way for
        // want of a Sefirah to hang them on. They carry letters like every
        // other day now, so both lines are drawn on all 364 and the fallback
        // is gone rather than left to rot unmatched.
        card: () => pair(m(main(6), /½ Day (\d+)[\s\S]*?½ Day (\d+)/), 1, 2),
        cell: s => pair(m(s.cell, /OC (\d+)–(\d+)/), 1, 2) },
      { lens: 8, name: 'Yesod',
        // A double parasha carries two numbers on each side — "Cycle 6 & 7" —
        // so the run has to be taken whole, not up to the first space.
        // The face is one count to a line, and a double parasha simply draws
        // two Parasha lines where the old numbers line compressed them into
        // "Parasha 3 & 4". So the numbers are gathered from every line and
        // re-joined in that shape, which is what the calendar cell still says.
        card: () => { const t = main(7);
                      const d  = m(t, /Day (\d+)/);
                      const ps = [...t.matchAll(/Parasha (\d+)/g)].map(x => x[1]);
                      const cs = [...new Set([...t.matchAll(/Cycle (\d+)/g)].map(x => x[1]))];
                      return (d && ps.length && cs.length)
                        ? d[1] + '|' + ps.join(' & ') + '|' + cs.join(' & ') : ''; },
        cell: s => { const x = m(s.cell2, /D(\d+) · P(\d+(?: & \d+)*) · C(\d+(?: & \d+)*)/);
                     return x ? x[1] + '|' + x[2] + '|' + x[3] : ''; } },
      { lens: 9, name: 'Malchut',
        // The Yad tag sits in the collapsed detail, which innerText skips —
        // textContent sees it whether the card is open or shut.
        // The round can be a double — "Cycles 6 & 7" in a common year — so the
        // run is taken whole, as the Chochmah probe above takes its parasha.
        // READ OFF THE FACE. This used to read the detail, where the same
        // tag was drawn; the tag has moved to the head of the Yad block on
        // the face, gold like Binah's, and the detail's copy is gone rather
        // than left to say it twice. #malchut-yad-top is always rendered, so
        // no textContent-versus-innerText dodge is needed any more.
        card: () => pair(m((document.getElementById('malchut-yad-top') || {}).textContent,
                           /Cycles? (\d+(?: & \d+)*) of 14 · Day (\d+) of 28/), 1, 2),
        cell: s => pair(m(s.cell, /set (\d+(?: & \d+)*) · (\d+)\/28/), 1, 2) },
    ];

    if (typeof openYearView !== 'function') return { missing: true };
    openYearView();
    const days = _yrDays.days;
    // Every lens's reading of every day, gathered before any card is drawn.
    const segs = PROBES.map(p => { yrSetLens(p.lens); return days.map(d => ({ ...d._seg })); });
    closeYearView();

    // Sample across the year, and take the last stretch whole — the year seam
    // is where the two have disagreed before.
    const idx = new Set();
    for (let i = 0; i < days.length; i += 11) idx.add(i);
    for (let i = Math.max(0, days.length - 15); i < days.length; i++) idx.add(i);

    const tally = PROBES.map(p => ({ name: p.name, compared: 0, skipped: 0 }));
    const bad = [];
    const held = currentOffset;
    [...idx].forEach(i => {
      const d = days[i];
      currentOffset = Math.round((localMidnight(d.date) - localMidnight(new Date())) / 86400000);
      render();
      PROBES.forEach((p, j) => {
        const a = p.card(), b = p.cell(segs[j][i]);
        if (!a || !b) { tally[j].skipped++; return; }
        tally[j].compared++;
        if (a !== b && bad.length < 8)
          bad.push(`${p.name} on ${d.date.toDateString()}: card "${a}" vs calendar "${b}"`);
        else if (a !== b) tally[j].mismatch = (tally[j].mismatch || 0) + 1;
      });
    });
    currentOffset = held; render();
    return { days: idx.size, tally, bad };
  });

  if (agree.missing) {
    fail('the monthly calendars are not present — openYearView is missing');
  } else {
    const dead = agree.tally.filter(t => t.compared === 0);
    if (agree.bad.length) agree.bad.forEach(x => fail(x));
    // A probe that never compared anything is a broken probe, not a pass.
    dead.forEach(t => fail(`${t.name}: nothing could be compared — the probe no longer matches`));
    if (!agree.bad.length && !dead.length) {
      const total = agree.tally.reduce((n, t) => n + t.compared, 0);
      const skipped = agree.tally.reduce((n, t) => n + t.skipped, 0);
      pass(`${total} readings across ${agree.tally.length} calendars match their cards ` +
           `(${agree.days} days sampled${skipped ? `, ${skipped} not comparable` : ''})`);
    }
  }

  // 5b. the ten meditation faces — each card says what the day's face is
  //
  // _faceOf walks a chain of strategies and ENDS AT THE CARD'S CYCLE-NAME
  // HEADING, which is a heading and never a face. So when a card's face
  // stops being findable, nothing breaks and nothing fails: the ladder just
  // starts naming the section instead of the day, and it reads plausibly.
  //
  // That happened twice in one sitting, and shipped twice. Chesed's day-Name
  // was the only bold thing on the card that was not a number, so _strongFace
  // found it by accident; the rewritten face bolds a number on every line,
  // and _faceOf fell through to the gold blessing word (v375) and then to
  // "Shem Ayin-Bet — 72-Day Cycle" (v376). Every other check passed both
  // times, because every other check reads the card and this reads the
  // ladder.
  //
  // Landing on the heading is the signature of the whole class, and it costs
  // one render to ask. A face that is empty, or that is only a position
  // ("Day 7 of 41"), is the same fault one strategy earlier.
  console.log('\nfaces');
  const facesSeen = await page.evaluate(() => {
    if (typeof _faceOf !== 'function' || typeof _faceCardFor !== 'function')
      return { missing: true };
    const names = ['Keter', 'Chochmah', 'Binah', 'Chesed', 'Gevurah',
                   'Tiferet', 'Netzach', 'Hod', 'Yesod', 'Malchut'];
    return { rows: names.map(n => {
      const card = _faceCardFor(n);
      let face = '';
      try { face = _faceOf(card, n) || ''; } catch (e) { face = ''; }
      const head = card ? ((card.querySelector('.sefirah-cycle-name') || {}).textContent || '')
        .replace(/\s+/g, ' ').trim() : '';
      return { n, face, head };
    }) };
  });
  if (facesSeen.missing) {
    fail('the meditation faces cannot be read — _faceOf is missing');
  } else {
    const faceBad = [];
    for (const r of facesSeen.rows) {
      if (!r.face) faceBad.push(`${r.n}: no face at all`);
      else if (r.head && r.face === r.head)
        faceBad.push(`${r.n}: the face is the cycle heading, "${r.face}" — ` +
                     `_faceOf fell through every strategy`);
    }
    faceBad.forEach(m => fail(`the meditation face — ${m}`));
    if (!faceBad.length)
      pass(`all 10 cards name a face, and none of them is the card's own heading`);
  }

  // 6. sideways scroll at phone widths, shut and open
  //
  // Measuring only with the cards shut missed a real one: a long unbreakable
  // title in the Yad HaChazakah list pushed the page 7px sideways, but only
  // once Malchut was expanded. Most of the app's text lives inside a card that
  // has to be opened to be seen, so both states are measured.
  console.log('\noverflow');
  // Every text size, not only the default: the reader-controlled scale is
  // exactly the setting that would push a tight row sideways, and it is the
  // one nobody would think to re-test after an unrelated layout change.
  const TEXT_SIZES = ['normal', 'large', 'larger'];
  for (const w of WIDTHS) {
   for (const ts of TEXT_SIZES) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.waitForTimeout(250);
    // The text size is set in its own turn, and two frames are let by before
    // anything is measured. Reading scrollWidth in the same task that changed
    // --ts returns the OLD scrolling area: the computed value is already the
    // new one, the layout is already the new one, and the document's overflow
    // region is not. This check reported nine clean widths for months while
    // the page really did scroll sideways at the largest text — the ▾ on the
    // Daily Script hung 14px off a 390px phone the whole time.
    const settle = () => page.evaluate(() => new Promise(r =>
      requestAnimationFrame(() => requestAnimationFrame(r)))).then(() => page.waitForTimeout(120));

    await page.evaluate((tsz) => { if (typeof setTextSize === 'function') setTextSize(tsz); }, ts);
    await settle();
    const shut = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);

    // Opening the cards is a layout change too, and gets the same treatment.
    // Only one pane of a card can be open at a time, so opening them one by
    // one would be forty measurements. A stylesheet shows all of them at once
    // instead, which is the widest the page can ever be asked to be.
    await page.evaluate(() => {
      const st = document.createElement('style');
      st.id = '__all-panes';
      // .pane-extra is the matter a card's ⓘ shows rather than a pane; it is
      // hidden in the card, and its rows measure zero there, so it is opened
      // with the rest.
      st.textContent = '.pane-body, .pane-extra { display: block !important }';
      document.head.appendChild(st);
    });
    await settle();
    const over = await page.evaluate(() => {
      const open = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      // A value column too narrow to hold a word is not a sideways scroll, so
      // nothing above would catch it: at 320px the label claimed 110 of the
      // row's 145 and "Torah Ohr" came down the page a letter at a time.
      const vals = [...document.querySelectorAll('.detail-row')]
        .filter(r => r.children.length === 2)
        .map(r => Math.round(r.querySelector('.detail-value').getBoundingClientRect().width));
      const narrowest = vals.length ? Math.min(...vals) : null;
      // Whatever is sticking out is worth naming — "scrolls sideways by 14px"
      // sends you hunting, "#daily-script-expand-icon" does not.
      const lim = document.documentElement.clientWidth;
      const culprits = [...document.querySelectorAll('body *')].filter(e => {
        const cs = getComputedStyle(e);
        if (cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return false;
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.right > lim + 1;
      }).map(e => e.id || (e.className || '').toString().trim().split(/\s+/)[0] || e.tagName)
        .filter((v, i, a) => a.indexOf(v) === i).slice(0, 4);
      const st = document.getElementById('__all-panes');
      if (st) st.remove();
      return { open, narrowest, rows: vals.length, culprits };
    });
    over.shut = shut;
    const blame = over.culprits.length ? ` — ${over.culprits.join(', ')}` : '';
    const at = `${w}px wide, text ${ts}`;
    if (over.shut > 0) fail(`${at}, cards shut: page scrolls sideways by ${over.shut}px${blame}`);
    else if (over.open > 0) fail(`${at}, cards open: page scrolls sideways by ${over.open}px${blame}`);
    else pass(`${at}: no sideways scroll, shut or open`);
    if (over.narrowest !== null && over.narrowest < 120)
      fail(`${at}: the narrowest of ${over.rows} detail values is ${over.narrowest}px — too narrow to hold a word`);
    else if (over.narrowest !== null)
      pass(`${at}: every detail value at least ${over.narrowest}px across ${over.rows} rows`);
   }
  }
  await page.evaluate(() => { if (typeof setTextSize === 'function') setTextSize('normal'); });

  if (crashes.length) crashes.slice(0, 5).forEach(c => fail('uncaught: ' + c));

  // 16. timezone — the same day read in a zone that keeps daylight saving
  // must give the same reading as UTC.
  //
  // This section exists because the suite runs in UTC and the whole of the
  // rest of it therefore agreed with itself while a reader in New York was
  // shown the WRONG PARASHA for a third of every year. p_cycle walked the
  // year in 7 * 864e5 jumps from a local midnight, so the first daylight
  // saving fall-back after Simchat Torah moved every remaining row onto the
  // Friday; the Saturday lookup then missed and fell through to the next
  // week's reading. 326 of 938 readings wrong in New York, 384 in London,
  // 372 in Jerusalem — and none at all in UTC or São Paulo, which is exactly
  // why 501 readings checked against Hebcal said nothing was wrong.
  // getDafYomi floored the same kind of millisecond difference and was a day
  // behind for about half of every year in the same zones.
  //
  // So the assertion is not against an almanac — it is that the answer does
  // not depend on where the reader is standing. UTC is the baseline the rest
  // of the suite has already checked against Hebcal; every other zone must
  // agree with it, reading for reading. That needs no network and no table.
  //
  // The zones are chosen for their transitions, not their offsets: New York
  // and London change on different dates, Jerusalem on its own, Sydney is in
  // the southern hemisphere, where the error runs the other way and floor
  // still lands on the right day — which is why a one-zone check would have
  // missed it. Both reckonings, because the Israel one was where the reader
  // first saw the card come up blank.
  console.log('\ntimezone');
  {
    const ZONES = ['America/New_York', 'Europe/London', 'Asia/Jerusalem', 'Australia/Sydney'];
    const readAll = async (tz) => {
      const ctx = await browser.newContext(
        { viewport: { width: 390, height: 844 }, ...(tz ? { timezoneId: tz } : {}) });
      const pg = await ctx.newPage();
      await pg.goto(`http://127.0.0.1:${PORT}/${FILE}`, { waitUntil: 'load' });
      await pg.waitForFunction(() => typeof window.getParashaForDate === 'function',
        null, { timeout: 60000 });
      await pg.waitForTimeout(1200);
      const out = await pg.evaluate(() => {
        const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
          + '-' + String(d.getDate()).padStart(2, '0');
        const r = { parasha: {}, daf: {} };
        for (const region of ['diaspora', 'israel']) {
          if (window.setParashaRegion) window.setParashaRegion(region);
          const d = new Date(2024, 0, 6, 12);
          while (d.getFullYear() < 2031) {
            r.parasha[region + ' ' + iso(d)] = window.getParashaForDate(new Date(d)) || '(null)';
            d.setDate(d.getDate() + 7);
          }
        }
        if (window.setParashaRegion) window.setParashaRegion('diaspora');
        // The daf at LOCAL MIDNIGHT, which is the shape new Date(y, m, d)
        // gives and what the year view hands it. At noon it was always right,
        // so a probe that used noon would have passed throughout.
        const g = window.getDafYomi || (typeof getDafYomi === 'function' ? getDafYomi : null);
        if (g) {
          const d = new Date(2024, 0, 1);
          while (d.getFullYear() < 2028) {
            let f = null;
            try { f = g(new Date(d.getFullYear(), d.getMonth(), d.getDate())); } catch (e) {}
            r.daf[iso(d)] = f ? f.name + ' ' + f.daf : '(null)';
            d.setDate(d.getDate() + 1);
          }
        }
        return r;
      });
      await ctx.close();
      return out;
    };
    const base = await readAll(null);
    const nP = Object.keys(base.parasha).length, nD = Object.keys(base.daf).length;
    const nulls = Object.values(base.parasha).filter(v => v === '(null)').length;
    if (!nP || !nD) fail(`the timezone baseline came back empty — ${nP} readings, ${nD} dapim`);
    else if (nulls) fail(`${nulls} of ${nP} readings are null in the baseline zone`);
    else pass(`baseline: ${nP} readings and ${nD} dapim, none null`);
    for (const tz of ZONES) {
      const r = await readAll(tz);
      const pBad = Object.keys(base.parasha).filter(k => r.parasha[k] !== base.parasha[k]);
      const dBad = Object.keys(base.daf).filter(k => r.daf[k] !== base.daf[k]);
      if (pBad.length)
        fail(`${tz}: ${pBad.length} of ${nP} readings differ from the baseline` +
             ` — e.g. ${pBad[0]} is ${base.parasha[pBad[0]]} there but ${r.parasha[pBad[0]]} here`);
      else if (dBad.length)
        fail(`${tz}: ${dBad.length} of ${nD} dapim differ from the baseline` +
             ` — e.g. ${dBad[0]} is ${base.daf[dBad[0]]} there but ${r.daf[dBad[0]]} here`);
      else pass(`${tz}: all ${nP} readings and ${nD} dapim agree with the baseline`);
    }
  }

  await browser.close();
}

// ── run ─────────────────────────────────────────────────────────────────────
console.log(`checking ${FILE}`);
checkParse();
checkSeo();

const chromium = loadPlaywright();
if (!chromium) {
  console.log('\nbrowser');
  note('Playwright not found — browser checks skipped.');
  note('npm i -D playwright && npx playwright install chromium');
} else {
  const server = await serve();
  try { await checkInBrowser(chromium); }
  finally { server.close(); }
}

console.log(failures ? `\n\x1b[31m${failures} check${failures > 1 ? 's' : ''} failed\x1b[0m\n`
                     : '\n\x1b[32mall checks passed\x1b[0m\n');
process.exit(failures ? 1 : 0);
