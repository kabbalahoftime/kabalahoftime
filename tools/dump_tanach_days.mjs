// The 364 days of the Tanach cycle, asked of the app rather than re-derived.
//
//   node tools/dump_tanach_days.mjs http://127.0.0.1:8731/index.html docs/tanach-days.json
//
// getTanachInfo() is the only place the cycle is worked out — two chapters a
// day, with day 250 taking Psalms 119-134 together — so everything downstream
// reads it from here. Re-run it and diff the file: a non-empty diff means the
// reading on some day has moved, and every summary written for a moved day is
// now a summary of the wrong chapters. tools/check_tanach_summaries.py fails
// on exactly that, by comparing each entry's own `ref` against this file.
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:8731/index.html';
const out = process.argv[3] || 'docs/tanach-days.json';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(2500);

const days = await page.evaluate(() => {
  if (typeof getTanachInfo !== 'function') throw new Error('getTanachInfo is not reachable');
  const rows = [];
  for (let d = 1; d <= 364; d++) {
    const i = getTanachInfo(d);
    rows.push({
      d, week: i.week, day: i.day,
      maalot: !!i.isMaalotDay,
      text: i.text,
      sub: i.sub,
      book: i.tag1,
      url: i.seferiaUrl,
    });
  }
  return rows;
});

await browser.close();
writeFileSync(out, JSON.stringify(days, null, 1) + '\n');
console.log(`wrote ${days.length} days to ${out}`);
