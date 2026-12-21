#!/usr/bin/env python3
"""Fetch Nach from Sefaria and serve it to whoever is writing the day's summary.

The Tanach cycle on Gevurah reads two chapters a day, all of Nevi'im and
Ketuvim in 364 days (day 250 takes Psalms 119-134 together). Every summary in
summaries/tanach.json is written from the text itself, which means the text
has to be in front of the writer -- not recalled. This fetches it.

    python3 -I tools/tanach_source.py cache            # fill the local cache
    python3 -I tools/tanach_source.py show 12 13 14    # print those days
    python3 -I tools/tanach_source.py tokens           # write the check index

The cache is the scratchpad's business, not the repo's: it is Sefaria's text
under CC-BY-NC and it is ~3 MB. What the repo keeps instead is the token
index -- every proper noun and number each chapter holds, and nothing else.
That is all tools/check_tanach_summaries.py needs to catch the one fault that
matters, a name or a figure the chapter never carried, and it is a tenth of
the size. A checker that needs the internet fails on a train.

Days come from docs/tanach-days.json, dumped from the app's own getTanachInfo
by tools/dump_tanach_days.mjs, so the readings here and the readings on the
card cannot drift apart.
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DAYS = os.path.join(ROOT, 'docs', 'tanach-days.json')
TOKENS = os.path.join(ROOT, 'docs', 'tanach-tokens.json')
CACHE = os.environ.get('TANACH_CACHE') or os.path.join(
    os.environ.get('TMPDIR', '/tmp'), 'tanach-text.json')

# The Koren Jerusalem Bible, at the author's word: "I'm not a big fan of the
# JPS translation." Metsudah was what he reached for, and Sefaria carries it
# in two editions that between them cover only 81 of the 364 days -- Judges,
# Shmuel, Kings and the five Megillot -- and not Joshua. Of the four English
# versions that cover the whole cycle, three are JPS and the fourth is this
# one. It is also the one that writes Moshe and Yehoshua, which is the app's
# own voice; JPS writes Moses and Joshua, and the Gender-Sensitive edition
# that was fetched first writes the Name as GOD and the ETERNAL.
#
# text_only, because the default serves each footnote's prose inline in the
# verse -- "the district of Dor" arrives as "the districtadistrict Meaning of
# Heb. uncertain. of Dor". That is unreadable for whoever is writing the
# summary, and worse for the token index: "Emendation", "Cf.", "Deut." are
# capitalised words the chapter does not contain, and indexing them would
# licence a summary to use them.
VERSION = 'The Koren Jerusalem Bible'


def api(ref):
    return ('https://www.sefaria.org/api/v3/texts/' + ref
            + '?version=english|' + urllib.parse.quote(VERSION)
            + '&return_format=text_only')

# Sefaria's own spelling of each book the app names. The app writes Shmuel I
# and Divrei HaYamim I; Sefaria wants I Samuel and I Chronicles.
SEFARIA = {
    'Shmuel I': 'I Samuel', 'Shmuel II': 'II Samuel',
    'Kings I': 'I Kings', 'Kings II': 'II Kings',
    'Divrei HaYamim I': 'I Chronicles', 'Divrei HaYamim II': 'II Chronicles',
    'Hoshea': 'Hosea', 'Yonah': 'Jonah', 'Micha': 'Micah',
    'Nachum': 'Nahum', 'Tzefanaiah': 'Zephaniah', 'Chaggai': 'Haggai',
    'Eichah': 'Lamentations', 'Kohelet': 'Ecclesiastes',
    'Shir HaShirim': 'Song of Songs', 'Nechemia': 'Nehemiah',
    'Obadiah': 'Obadiah', 'Tzefaniah': 'Zephaniah',
}


def strip(html):
    """Sefaria marks up footnotes and such; a summary is written from words."""
    t = re.sub(r'<[^>]+>', '', html or '')
    t = t.replace('&nbsp;', ' ').replace('&amp;', '&')
    t = t.replace('&thinsp;', ' ').replace('&quot;', '"')
    return re.sub(r'\s+', ' ', t).strip()


def refs_of(day):
    """The chapters one day reads, as (book, chapter) pairs."""
    text = re.sub(r'<[^>]*>', '', day['text']).replace('&amp;', '&')
    if day.get('maalot'):
        return [('Psalms', c) for c in range(119, 135)]
    out, book = [], None
    for part in text.split('&'):
        part = part.strip()
        m = re.match(r'^(.*?)\s*(\d+)$', part)
        if not m:
            continue
        if m.group(1):
            book = m.group(1).strip()
        out.append((book, int(m.group(2))))
    return out


def load_days():
    with open(DAYS, encoding='utf-8') as f:
        return json.load(f)


def load_cache():
    if os.path.exists(CACHE):
        with open(CACHE, encoding='utf-8') as f:
            return json.load(f)
    return {}


def save_cache(c):
    with open(CACHE, 'w', encoding='utf-8') as f:
        json.dump(c, f, ensure_ascii=False)


def fetch(book, chapter):
    name = SEFARIA.get(book, book).replace(' ', '_')
    url = api('%s.%d' % (name, chapter))
    with urllib.request.urlopen(url, timeout=60) as r:
        j = json.loads(r.read().decode('utf-8'))
    vers = j.get('versions') or []
    got = (vers[0].get('versionTitle') if vers else '(nothing)')
    # Sefaria answers with SOMETHING when a version name does not match, and
    # what it answers with is JPS. Indexing that silently is the whole shape
    # this repo keeps being bitten by, so the version is asserted rather than
    # assumed.
    if got != VERSION:
        raise RuntimeError('asked for %r, Sefaria served %r' % (VERSION, got))
    return [strip(v) for v in vers[0]['text']]


def cache_all(days, only=None):
    cache = load_cache()
    want = []
    for d in days:
        if only and d['d'] not in only:
            continue
        for b, c in refs_of(d):
            k = '%s %d' % (b, c)
            if k not in cache:
                want.append((k, b, c))
    seen = set()
    want = [w for w in want if not (w[0] in seen or seen.add(w[0]))]
    print('%d chapters to fetch (%d already cached)' % (len(want), len(cache)))
    for i, (k, b, c) in enumerate(want, 1):
        for attempt in range(4):
            try:
                cache[k] = fetch(b, c)
                break
            except Exception as e:                       # noqa: BLE001
                if attempt == 3:
                    print('  FAILED %s: %s' % (k, e))
                else:
                    time.sleep(2 * (attempt + 1))
        if i % 25 == 0:
            save_cache(cache)
            print('  %d/%d' % (i, len(want)))
    save_cache(cache)
    print('cached %d chapters -> %s' % (len(cache), CACHE))


def show(days, wanted):
    cache = load_cache()
    by_day = {d['d']: d for d in days}
    for n in wanted:
        d = by_day[n]
        ref = re.sub(r'<[^>]*>', '', d['text']).replace('&amp;', '&')
        print('=' * 70)
        print('DAY %d  %s   (week %d, day %d)' % (n, ref, d['week'], d['day']))
        print('=' * 70)
        for b, c in refs_of(d):
            k = '%s %d' % (b, c)
            vs = cache.get(k)
            if not vs:
                print('[%s not cached]' % k)
                continue
            print('--- %s ---' % k)
            for i, v in enumerate(vs, 1):
                if v:
                    print('%d. %s' % (i, v))
            print()


# Every word a day's chapters hold, lower-cased, and every number.
#
# Capitalised words alone were tried first and the index was a third the size
# -- but it made the checker cry wolf on its first run, twelve times in eight
# summaries, on "Twelve", "Circumcision", "Sun", "West": ordinary English
# standing at the head of a sentence, which the chapter has in lower case. A
# check with that noise rate is a check nobody runs. The whole vocabulary of
# Nach is only 11,241 distinct words, so the index holds them once and each
# day keeps positions into that list.
# \u1fbd and \u1fbe/\u1ffe are how Koren writes an alef or an ayin inside a
# name -- Yisra\u1fbdel, Giv\u1ffeon, \u1ffeAkhan. They are letters of the name here,
# so they must not split the word in two.
WORD = re.compile(r"[^\W\d_](?:[^\W\d_]|['\u2019\u1fbd\u1ffe-])*",
                  re.UNICODE)
NUM = re.compile(r'\b\d+\b')


def words_of(text):
    out = {w.lower().strip("'\u2019-") for w in WORD.findall(text)}
    out.discard('')
    return out | set(NUM.findall(text))


def build_tokens(days):
    cache = load_cache()
    per, vocab = {}, {}
    for d in days:
        toks = set()
        for b, c in refs_of(d):
            for v in cache.get('%s %d' % (b, c), []):
                toks |= words_of(v)
            toks |= {p.lower() for p in b.split()}
        idx = []
        for t in sorted(toks):
            if t not in vocab:
                vocab[t] = len(vocab)
            idx.append(vocab[t])
        per[str(d['d'])] = sorted(idx)
    doc = {
        'note': ('Every word and number the day\u2019s chapters hold, for '
                 'tools/check_tanach_summaries.py. words[] is the shared '
                 'vocabulary of all of Nach; days{} holds positions into it. '
                 'Built by tools/tanach_source.py from Sefaria\u2019s JPS '
                 'English, which is CC-BY-NC and is not committed here \u2014 '
                 'this index is not the text and cannot be read back as it.'),
        'words': [w for w, _ in sorted(vocab.items(), key=lambda kv: kv[1])],
        'days': per,
    }
    with open(TOKENS, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print('wrote %s: %d days, %d distinct words, %d KB'
          % (TOKENS, len(per), len(vocab), os.path.getsize(TOKENS) // 1024))


def main():
    days = load_days()
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'show'
    if cmd == 'cache':
        only = set(int(x) for x in sys.argv[2:]) or None
        cache_all(days, only)
    elif cmd == 'tokens':
        build_tokens(days)
    elif cmd == 'show':
        wanted = []
        for a in sys.argv[2:]:
            if '-' in a and not a.startswith('-'):
                lo, hi = a.split('-')
                wanted += list(range(int(lo), int(hi) + 1))
            else:
                wanted.append(int(a))
        show(days, wanted)
    else:
        print(__doc__)


if __name__ == '__main__':
    main()
