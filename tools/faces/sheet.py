"""140 portraits -> the 20x7 sheet of 80 px that tools/build-faces.mjs packs."""
from pixels import *
from paths import cast
from concurrent.futures import ProcessPoolExecutor
if __name__=='__main__':
    ids=[f"{e['id']}{e['look']}" for e in cast()['list']];S=Image.new('RGBA',(20*N,7*N))
    with ProcessPoolExecutor(int(os.environ.get('JOBS',2))) as pool:
        for n,(q,p) in enumerate(zip(ids,pool.map(portrait,ids))):p.save(WORK+f'/px80/{q}.png');S.paste(p,(n%20*N,n//20*N))
    S.save(WORK+'/sheet.png');S.save(WORK+'/sheet.webp',lossless=True,quality=100,method=6);print(os.path.getsize(WORK+'/sheet.webp')//1024,'KB')
