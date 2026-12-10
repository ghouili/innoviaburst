# List every translatable string in the page sources and partials (text nodes + user-facing attributes).
import re, sys, json
from html.parser import HTMLParser
FILES = ['index.html', 'work/index.html', 'work/sabboura/index.html', 'capabilities/index.html', 'lab/index.html', 'about/index.html', 'contact/index.html', '404/index.html', 'partials/header.html', 'partials/footer.html', 'partials/head.html']
ATTRS = {'alt', 'aria-label', 'placeholder', 'title', 'content', 'aria-roledescription'}
class P(HTMLParser):
    def __init__(s): super().__init__(); s.out = []; s.skip = 0
    def handle_starttag(s, t, a):
        if t in ('script', 'style', 'svg'): s.skip += 1
        for k, v in a:
            if k in ATTRS and v and re.search('[A-Za-z]{2}', v) and not v.startswith(('width=', '#', 'noindex')): s.out.append(v)
    def handle_endtag(s, t):
        if t in ('script', 'style', 'svg'): s.skip -= 1
    def handle_data(s, d):
        d = d.strip()
        if d and not s.skip and re.search('[A-Za-z]{2}', d): s.out.append(d)
seen = []
for f in FILES:
    p = P(); p.feed(open(f, encoding='utf-8').read())
    for x in p.out:
        if x not in seen: seen.append(x)
json.dump(seen, open('i18n/strings.en.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(len(seen))
