"""The approved 80 px portraits, one PNG each. OUTFITS.json says which one each fighter wears in each outfit.
tiles.py out <folder>: takes them out of portable/mobile-faces.js.   tiles.py in <folder>: packs them in WORK/sheet.webp for tools/build-faces.mjs."""
import sys,os,re,json,io,base64
from PIL import Image
from paths import WORK,HERE
N,COLS=80,20
IDS=[q for row in json.load(open(HERE+'/OUTFITS.json')).values() for q in row];spot=lambda n:(n%COLS*N,n//COLS*N)
if __name__=='__main__':
    way,folder=sys.argv[1:3]
    if way=='out':
        os.makedirs(folder,exist_ok=True);src=re.search(r"base64,([^']+)",open(HERE+'/../../portable/mobile-faces.js').read())[1];S=Image.open(io.BytesIO(base64.b64decode(src))).convert('RGBA')
        for n,q in enumerate(IDS):x,y=spot(n);S.crop((x,y,x+N,y+N)).save(f'{folder}/{q}.png')
    else:
        S=Image.new('RGBA',(COLS*N,-(-len(IDS)//COLS)*N))
        for n,q in enumerate(IDS):S.paste(Image.open(f'{folder}/{q}.png').convert('RGBA'),spot(n))
        S.save(WORK+'/sheet.webp',lossless=True,quality=100,method=6);print(len(IDS),'portraits',os.path.getsize(WORK+'/sheet.webp')//1024,'KB')
