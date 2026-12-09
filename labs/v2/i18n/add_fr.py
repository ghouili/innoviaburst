# Add French strings safely when several people edit at once.
# usage: python3 i18n/add_fr.py pairs.json   (pairs.json = {"English text node": "Texte français", ...})
import json, sys, os, fcntl
ROOT = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(ROOT, 'fr.json')
add = json.load(open(sys.argv[1], encoding='utf-8'))
with open(os.path.join(ROOT, '.fr.lock'), 'w', encoding='utf-8') as lock:
    fcntl.flock(lock, fcntl.LOCK_EX)
    d = json.load(open(P, encoding='utf-8')); n = 0
    for k, v in add.items():
        if d.get(k) != v: d[k] = v; n += 1
    json.dump(d, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); open(P, 'a', encoding='utf-8').write('\n')
print('added/updated', n)
