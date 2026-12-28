"""Three-quarter view: the frontal painting of a fighter is laid over a simple volume (head, hat and shoulders, with the relief the
depth model sees in it) and turned to the right. Only the sketch from which fresh.py paints the final portrait. `python turn.py ids…`"""
import os,sys,numpy as np,cv2
from PIL import Image
from doll import LIST
from paths import WORK
T=640;S=8;YAW=float(os.environ.get('YAW',36))
SIDE=('lobo','cuervo') # painted looking to the right already
TAILS=('ponytail',)
def relief(q):
    """Depth of the painting (bigger is nearer) and its silhouette, from Depth Anything."""
    d=np.load(f'{WORK}/depth/{q}.npy').astype(np.float32);lo,hi=np.percentile(d,2),np.percentile(d,98);d=(d-lo)/(hi-lo)
    on=(d>.3).astype(np.uint8);n,lab,st,_=cv2.connectedComponentsWithStats(on);return d,lab==1+np.argmax(st[1:,4])
def volume(q,d,on):
    """Depth in the units of the drawing (80 across), with the axis of the neck at x=40."""
    c=LIST[q];Y,X=np.mgrid[0:T,0:T].astype(np.float32)/S;hat=c.get('hat');n=np.zeros((T,),np.float32)
    for y in range(T):
        r=np.where(on[y])[0];n[y]=min(40-r[0]/S,r[-1]/S-40) if len(r) else 0
    n=cv2.GaussianBlur(n[:,None],(1,0) if 0 else (1,41),6)[:,0];neck=54.
    body=np.clip((Y-neck)/7,0,1);head=np.clip(n,5,17.5)
    if hat:head=np.where(np.arange(T)/S<30,np.clip(n,5,31),head)
    w=head[:,None];z=w*np.sqrt(np.clip(1-((X-40)/(w+1.5))**2,0,1))*1.02-np.where(np.abs(X-40)>w,4,0)*(0 if hat else 1)
    b=15*np.sqrt(np.clip(1-((X-40)/44)**2,0,1))-3;z=z*(1-body)+b*body
    fine=d-cv2.GaussianBlur(d,(0,0),34);fine[~on]=0;return z+np.clip(fine,-.3,.3)*26
def turn(q,yaw=YAW):
    from front import front
    im=np.asarray(front(q)).astype(np.float32);d,on=relief(q);keep=np.load(f'{WORK}/draw/{q}.npy')[2].astype(np.float32)/255;c=LIST[q]
    if q[:-1] in SIDE:return Image.fromarray(im.astype(np.uint8)),on.astype(np.float32),keep*0
    if c.get('helm'): # the light of the eyes behind the visor
        yy,xx=np.mgrid[0:T,0:T]/S
        for x in(33.4,46.6):keep=np.maximum(keep,np.clip(1.25-np.hypot((xx-x)/2.7,(yy-(35.6 if c['helm']!='kabuto' else 34.6))/1.),0,1))
    if c.get('scar'):yy,xx=np.mgrid[0:T,0:T]/S;keep=np.maximum(keep,np.clip(1.7-np.abs(xx-46.6),0,1)*(((yy>27.5)&(yy<31.5))|((yy>38)&(yy<45))))
    if c.get('hair',('',))[0] in TAILS or c.get('band'):im,d,on,keep=im[:,::-1],d[:,::-1].copy(),on[:,::-1].copy(),keep[:,::-1]
    z=cv2.GaussianBlur(volume(q,d,on),(0,0),2.2);U=6;a=np.radians(yaw)
    big=lambda m,i=cv2.INTER_LINEAR:cv2.resize(m,(T*U,T),interpolation=i)
    im=np.dstack([im,keep*255]).astype(np.float32);C,Z,M=big(im),big(z),big(on.astype(np.uint8),cv2.INTER_NEAREST)>0;X=(np.arange(T*U)+.5)/U/S-40
    nx=(40+X*np.cos(a)+Z*np.sin(a)-6*np.sin(a))*S;
    if c.get('hat'):nx[:29*S]=(40+X)*S # a round hat looks the same from every side
    nz=Z*np.cos(a)-X*np.sin(a);out=np.zeros((T,T,4),np.float32);got=np.zeros((T,T),bool)
    y,x=np.where(M);px=nx[y,x].astype(int);ok=(px>=0)&(px<T);y,x,px=y[ok],x[ok],px[ok];o=np.argsort(nz[y,x],kind='stable')
    out[y[o],px[o]]=C[y[o],x[o]];got[y,px]=True
    full=cv2.morphologyEx(got.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,25),np.uint8))>0
    keep=out[...,3]/255;out=out[...,:3];out[~got]=(38,37,40);out=cv2.inpaint(out.astype(np.uint8),((full&~got)*255).astype(np.uint8),5,cv2.INPAINT_TELEA)
    return Image.fromarray(out),full.astype(np.float32),cv2.morphologyEx(keep,cv2.MORPH_CLOSE,np.ones((3,9),np.uint8))
def depth(ids):
    import torch;from transformers import AutoImageProcessor,AutoModelForDepthEstimation
    n=WORK+'/depth-anything';P=AutoImageProcessor.from_pretrained(n);M=AutoModelForDepthEstimation.from_pretrained(n)
    for q in ids:
        im=Image.open(f'{WORK}/d78/{q}.png').convert('RGB')
        with torch.no_grad():d=torch.nn.functional.interpolate(M(**P(images=im,return_tensors='pt')).predicted_depth[None],size=(T,T),mode='bicubic')[0,0].numpy()
        np.save(f'{WORK}/depth/{q}.npy',d)
if __name__=='__main__':
    ids=[q for a in sys.argv[1:] if a[0]!='-' for q in([a] if a in LIST else [a+str(j) for j in range(5)])] or list(LIST)
    for f in('depth','turn'):os.makedirs(f'{WORK}/{f}',exist_ok=True)
    need=[q for q in ids if not os.path.exists(f'{WORK}/depth/{q}.npy')]
    if need:depth(need)
    for q in ids:
        im,on,keep=turn(q);im.save(f'{WORK}/turn/{q}.png');np.save(f'{WORK}/turn/{q}.npy',(np.stack([on,keep])*255).astype(np.uint8))
