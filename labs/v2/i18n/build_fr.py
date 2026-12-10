# Generate the French pages (/fr/...) and partials from the English sources.
# Only text nodes and user-facing attributes are translated; markup, classes and scripts are untouched.
# Prints any visible string that has no translation, so nothing ships half in English.
import json, re, html, os, sys
if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')  # the report prints French text and arrows
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# explicit UTF-8 and LF: the default encoding is cp1252 on Windows, which cannot read the French strings
def read(p): return open(p, encoding='utf-8').read()
def write(p, s): open(p, 'w', encoding='utf-8', newline='\n').write(s)
FR = json.loads(read(os.path.join(ROOT, 'i18n/fr.json')))
PAGES = ['index.html', 'work/index.html', 'work/sabboura/index.html', 'capabilities/index.html', 'lab/index.html', 'about/index.html', 'contact/index.html', '404/index.html']
PARTS = ['header', 'footer']
ATTR = re.compile(r'\b(alt|aria-label|placeholder|title|content|value|aria-roledescription)="([^"]*)"')
SECTIONS = ('/work/', '/capabilities/', '/lab/', '/about/', '/contact/')
missing = set()

def fr_typo(s):  # French spacing before ? ! : ;
    return re.sub(r' ([?!:;])', ' \\1', s)

def tr(raw):
    key = html.unescape(raw.strip())
    if not key or not re.search('[A-Za-z]{2}', key): return raw
    if key in FR:
        lead, trail = raw[:len(raw) - len(raw.lstrip())], raw[len(raw.rstrip()):]
        return lead + html.escape(fr_typo(FR[key]), quote=False) + trail
    missing.add(key); return raw

def translate(src):
    # keep scripts, styles and svg out of reach
    keep = []
    def stash(m): keep.append(m.group(0)); return f'\x00{len(keep)-1}\x00'
    s = re.sub(r'<(script|style|svg)\b.*?</\1>', stash, src, flags=re.S)
    s = re.sub(r'>([^<>\x00]+)<', lambda m: '>' + tr(m.group(1)) + '<', s)
    s = ATTR.sub(lambda m: f'{m.group(1)}="{html.escape(html.unescape(fr_typo(FR.get(html.unescape(m.group(2)), m.group(2)))), quote=True)}"' if html.unescape(m.group(2)) in FR else (missing.add(m.group(2)) if m.group(1) in ('alt','aria-label','placeholder','title') and re.search('[A-Za-z]{3}', m.group(2)) and m.group(2) not in FR else None) or m.group(0), s)
    s = re.sub('\x00(\\d+)\x00', lambda m: keep[int(m.group(1))], s)
    s = s.replace('<html lang="en"', '<html lang="fr"')
    # internal links stay inside /fr/
    s = re.sub(r'href="/((?:work|capabilities|lab|about|contact)/[^"]*)"', r'href="/fr/\1"', s)
    s = s.replace('href="/"', 'href="/fr/"')
    # module scripts are referenced from the site root
    s = re.sub(r'src="/src/', 'src="/src/', s)
    return s

for p in PAGES:
    out = os.path.join(ROOT, 'fr', p); os.makedirs(os.path.dirname(out), exist_ok=True)
    t = translate(read(os.path.join(ROOT, p))); i = t.index('\n') + 1
    write(out, t[:i] + '<!-- generated from /' + p + ' by i18n/build_fr.py: edit the English source and fr.json -->\n' + t[i:])
for p in PARTS:
    write(os.path.join(ROOT, 'partials', p + '.fr.html'), translate(read(os.path.join(ROOT, 'partials', p + '.html'))))
ignore = {'innovia', 'BURST', 'contact@innoviaburst.com', 'Sabboura', 'Facturra', 'Zorro Services', 'INV-1042', 'INV-1041', 'INV-1040', 'Atlas Trading', 'Medina Studio', 'Nord Logistics', 'WG', 'Walid Ghouili', 'TN · 36.8065° N / 10.1815° E · REF IB / V2', 'LinkedIn ↗', 'Instagram ↗'}
left = sorted(m for m in missing if m not in ignore)
print('fr pages written;', 'untranslated:', left if left else 'none')
if left: sys.exit(1)
