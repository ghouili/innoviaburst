"""Pixel contrast audit: for every visible text node captured by qa.mjs, compare its
computed colour with the rendered pixels in a 3-4 px ring around the text box
(worst 5% of the ring). WCAG thresholds: 4.5:1, or 3:1 for large text."""
import json, re, glob, sys
from PIL import Image
def lum(c):
    c=[x/255 for x in c]; c=[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]
    return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def cr(a,b):
    la,lb=sorted([lum(a),lum(b)],reverse=True); return (la+0.05)/(lb+0.05)
for d in sys.argv[1:]:
    res=[]; fails=[]
    for rep in glob.glob(d+'/report-*.json'):
        for item in json.load(open(rep))['contrast']:
            im=Image.open(item['shot']).convert('RGB'); W,H=im.size; pix=im.load()
            for b in item['boxes']:
                m=re.findall(r'[\d.]+', b['color']); tc=tuple(int(float(x)) for x in m[:3])
                if len(m)>3 and float(m[3])<0.99: continue
                x0,y0,x1,y1=int(b['x'])-4,int(b['y'])-3,int(b['x']+b['w'])+4,int(b['y']+b['h'])+3
                ring=[pix[x,y] for x in range(max(0,x0),min(W,x1)) for y in (y0,y1) if 0<=y<H]
                ring+=[pix[x,y] for y in range(max(0,y0),min(H,y1)) for x in (x0,x1) if 0<=x<W]
                ring=[p for p in ring if sum(abs(p[i]-tc[i]) for i in range(3))>60] or ring
                if not ring: continue
                ring.sort(key=lambda p: abs(lum(p)-lum(tc))); c=cr(tc,ring[len(ring)//20])
                large=b['size']>=24 or (b['size']>=18.66 and int(b['weight'])>=700); need=3.0 if large else 4.5
                res.append(c)
                if c<need: fails.append((round(c,2),need,b['t'],round(b['size']),item['shot'].split('/')[-1]))
    print(d,'text boxes',len(res),'min',round(min(res),2),'median',round(sorted(res)[len(res)//2],2),'below threshold',len(fails))
    for f in sorted(fails)[:30]: print('  ',f)
