"""140 painted portraits -> the 20x7 sheet of 80 px that tools/build-faces.mjs packs."""
import os,sys
from pixels import *
def path(q):return WORK+f"/{'oni' if q[:-1]=='oni' else 'look' if q[:-1] in BEASTS else 'heal'}/{q}.png"
S=Image.new('RGBA',(20*N,7*N));miss=[];src=max(os.path.getmtime(f) for f in(HERE+'/pixels.py',HERE+'/heads.json',HERE+'/mask.py'))
for n,e in enumerate(LIST):
    q=f"{e['id']}{e['look']}";f=path(q);c=WORK+f'/px80/{q}.png'
    if not os.path.exists(f):miss.append(q);f=path(q[:-1]+'0');
    if q in miss or not os.path.exists(c) or os.path.getmtime(c)<max(src,os.path.getmtime(f)):
        p=portrait(source(q if q not in miss else q[:-1]+'0'),e['id'],0 if q in miss else e['look'])
        if q not in miss:p.save(c)
    else:p=Image.open(c)
    S.paste(p,(n%20*N,n//20*N))
S.save(WORK+'/sheet.png');S.save(WORK+'/sheet.webp',lossless=True,quality=100,method=6);print(os.path.getsize(WORK+'/sheet.webp')//1024,'KB faltan',miss)
