#!/usr/bin/env python3
"""Every Tanach summary against the chapters it claims to summarise.

    python3 -I tools/check_tanach_summaries.py \
        summaries/tanach.json docs/tanach-days.json docs/tanach-tokens.json

Two faults, and they are different from each other.

**The reading moved.** Entries are keyed by the day of the KoT year, but a
summary is of a text, not of a date. If TANACH_FLAT is ever edited the day
keys all stay valid and every summary after the edit is quietly about the
wrong chapters -- nothing throws, nothing looks wrong, and the card reads
plausibly. So each entry carries the `ref` it was written from, and this
compares that against the app's own reading for the day. A mismatch fails.

**A word the chapter never carried.** The companion's checker was written for
this and found the shape it is named after: "Isaiah 60:22", a citation the
source did not have. Here the risk is larger, because these summaries are
written by A.I. from the text and a famous story invites the detail that is
not in front of you -- the wrong king, a figure from the parallel account in
Kings. So every word and number in a summary is scored against the words of
its own chapters, and anything they do not hold is a fault.

The words come from docs/tanach-tokens.json, built by tools/tanach_source.py
from Sefaria's JPS English: a shared vocabulary of all of Nach with positions
into it per day. The index rather than the text because the text is CC-BY-NC
and not ours to commit -- and because a checker that needs the internet fails
on a train.

ALLOWED and ALIAS below are the standing lists: ordinary English the chapters
happen not to use, and the names this app spells its own way. **Match the
chapter's spelling rather than aliasing the check** unless the two really are
one word. Nothing that is a name, a place or a figure belongs in ALLOWED --
those are what this exists to catch.
"""
import json
import re
import sys
import unicodedata

# Ordinary English and the app's own vocabulary. Never a name, a place or a
# number.
ALLOWED = {
    # the One, however the verse renders the Name
    'god', 'hashem', 'lord', 'eternal', 'almighty', 'divine', 'presence',
    # what the books are called, in the app's words rather than the verse's
    'torah', 'tanach', 'nach', 'scripture', 'psalm', 'psalms', 'proverb',
    'proverbs', 'chronicler', 'chronicles', 'prophet', 'prophets',
    'israelite', 'israelites', 'judean', 'judeans', 'jew', 'jews', 'jewish',
    'levite', 'levites', 'levitical', 'sabbath', 'shabbat', 'passover',
    'pesach', 'sukkot', 'shavuot', 'temple', 'tabernacle', 'exile',
    # words for the writing itself, which a summary may need and a verse
    # never uses about itself
    'acrostic', 'chapter', 'chapters', 'verse', 'verses', 'book', 'books',
    'opens', 'closes', 'summary', 'reads', 'account', 'parallel',
}

# Where the app and JPS spell one name two ways.
ALIAS = {
    'moshe': 'moses', 'yehoshua': 'joshua', 'shmuel': 'samuel',
    'shlomo': 'solomon', 'yeshayahu': 'isaiah', 'yirmiyahu': 'jeremiah',
    'yechezkel': 'ezekiel', 'dovid': 'david', 'eliyahu': 'elijah',
    'hoshea': 'hosea', 'yonah': 'jonah', 'micha': 'micah',
    'nachum': 'nahum', 'tzefanaiah': 'zephaniah', 'chaggai': 'haggai',
    'zecharyah': 'zechariah', 'eichah': 'lamentations',
    'kohelet': 'ecclesiastes', 'nechemia': 'nehemiah',
}

# Only capitalised words and figures are checked. A summary is paraphrase, so
# its verbs and connectives are the writer's own and are not in the chapter by
# any right -- scoring every word fired 128 times on eight good summaries, on
# "goes", "asks", "riverbed". What cannot be the writer's own is a name, a
# place or a number.
#
# A capital at the head of a sentence is skipped: "Twelve men carry", "West of
# the Jordan", "Circumcision at Gibeath-haaraloth" are ordinary English the
# verse writes in lower case. That is a real hole -- an invented name opening
# a sentence passes -- and it is the price of a check anyone will run. Names
# mostly fall mid-sentence, where this still catches them.
# Any word; the capital is tested in Python, because a character class
# cannot say "an uppercase letter with any diacritic" and Koren's names
# carry several -- Ḥevron opens with one.
CAPWORD = re.compile(r"(?<![^\W\d_])[^\W\d_](?:[^\W\d_]|['\u2019\u1fbd\u1ffe-])*",
                     re.UNICODE)
# Not \b\d+\b: that misses the 17 in "the 17th year", which is exactly
# the shape a figure borrowed from somewhere else arrives in.
NUM = re.compile(r'\d+')
# A full stop, and nothing else. A colon was in this list and a planted
# name went straight through it -- "five daughters: Miriam, No'a..." --
# because a colon is what introduces a list of names, which is where
# names live. So is an em dash. Only a sentence that has actually ended
# licenses a capital.
SENTENCE_END = tuple('.!?')

MIN_CHARS, MAX_CHARS = 350, 1100


def strip_tags(t):
    return re.sub(r'<[^>]+>', '', t or '')


def norm_ref(t):
    t = strip_tags(t).replace('&amp;', '&')
    t = t.replace('\u2013', '-').replace('\u2014', '-')
    return re.sub(r'\s+', ' ', t).strip()


def norm(word):
    """One spelling of a name, whatever marks it is wearing.

    Koren writes Yeriĥo, Ḥevron and Yisra᾽el -- Hebrew het as an h with a
    mark, and an ayin or alef inside a name as a Greek koronis. A summary
    that writes Yeriho or Yisrael is using the same name, so both sides are
    folded to bare letters before they are compared. Nothing here can hide a
    different name: it only removes marks.
    """
    w = word.lower()
    for mark in ('\u2019', "'", '\u1fbd', '\u1ffe', '\u1fbe', '\u02bc', '\u02bf'):
        w = w.replace(mark, '')
    w = unicodedata.normalize('NFD', w)
    w = ''.join(c for c in w if not unicodedata.combining(c))
    return unicodedata.normalize('NFC', w)


def forms(word):
    """The shapes one word of a summary might wear against the chapter's own.

    A possessive, a plural, and the gentilic a place name takes -- Gibeon
    gives Gibeonites, and the chapter may carry only the place.
    """
    w = norm(word)
    out = {w}
    for suffix in ("'s", "'"):
        if w.endswith(suffix):
            out.add(w[:-len(suffix)])
    base = sorted(out)[0]
    for v in list(out):
        if v.endswith('s'):
            out.add(v[:-1])
        else:
            out.add(v + 's')
    # The gentilic, both ways round: the chapter may carry Gibeon where the
    # summary says Gibeonites, or the Benjaminites where the summary says
    # Benjamin.
    for v in list(out):
        for suffix in ('ites', 'ite', 'im'):
            if v.endswith(suffix) and len(v) > len(suffix) + 2:
                out.add(v[:-len(suffix)])
            else:
                out.add(v + suffix)
    out.discard('')
    return out, base


def main():
    if len(sys.argv) < 4:
        print(__doc__)
        return 2
    with open(sys.argv[1], encoding='utf-8') as f:
        doc = json.load(f)
    with open(sys.argv[2], encoding='utf-8') as f:
        days = {str(d['d']): d for d in json.load(f)}
    with open(sys.argv[3], encoding='utf-8') as f:
        idx = json.load(f)
    vocab = idx['words']
    per_day = idx['days']

    entries = doc.get('entries') or {}
    fails, notices = [], []

    if not doc.get('disclaimer'):
        fails.append('the file carries no disclaimer, and the app will not '
                     'render a summary without one')

    for key in sorted(entries, key=lambda k: int(k)):
        e = entries[key]
        summary = e if isinstance(e, str) else (e.get('summary') or '')
        ref = '' if isinstance(e, str) else (e.get('ref') or '')
        day = days.get(key)
        where = 'day %s' % key

        if not day:
            fails.append('%s: no such day in the cycle' % where)
            continue
        if not ref:
            fails.append('%s: no ref, so nothing says which chapters this is '
                         'a summary of' % where)
        elif norm_ref(ref) != norm_ref(day['text']):
            fails.append('%s: the ref says %r and the cycle reads %r — the '
                         'reading has moved under the summary'
                         % (where, norm_ref(ref), norm_ref(day['text'])))
        if not summary.strip():
            fails.append('%s: empty summary' % where)
            continue
        n = len(summary)
        if n < MIN_CHARS:
            fails.append('%s: %d characters — too short to have been written'
                         % (where, n))
        elif n > MAX_CHARS:
            notices.append('%s: %d characters, over the %d band'
                           % (where, n, MAX_CHARS))

        have = set(norm(vocab[i]) for i in (per_day.get(key) or []))
        if not have:
            fails.append('%s: no words indexed for this day, so the summary '
                         'is being checked against nothing' % where)
            continue
        for m in CAPWORD.finditer(summary):
            if not m.group(0)[:1].isupper():
                continue                      # not a name
            before = summary[:m.start()].rstrip()
            if not before or before.endswith(SENTENCE_END):
                continue                      # the head of a sentence
            w = m.group(0)
            shapes, base = forms(w)
            if shapes & have or base in ALLOWED or shapes & ALLOWED:
                continue
            if ALIAS.get(base) in have:
                continue
            fails.append('%s: "%s" is not in %s' % (where, w, norm_ref(ref)))
        for d in NUM.findall(summary):
            if d not in have:
                fails.append('%s: the number %s is not in %s'
                             % (where, d, norm_ref(ref)))

    print('%d of 364 days written' % len(entries))
    for n in notices:
        print('  notice  %s' % n)
    if fails:
        for f in fails:
            print('  FAIL    %s' % f)
        print('\n%d fault%s' % (len(fails), '' if len(fails) == 1 else 's'))
        return 1
    print('all %d summaries agree with their own chapters' % len(entries))
    return 0


if __name__ == '__main__':
    sys.exit(main())
