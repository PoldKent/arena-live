"""The frontal painting of an outfit put right: the fighter's own face, skin, cloth, accessories and eyes. turn.py turns it for the sketch of the final one."""
import sys,json,os
from matte import *
from paths import WORK,HERE,PICK,cast
from mask import foxmask
N=80;EYE=(40,35);CHIN=19.5;BEASTS={'lobo','cuervo','roca','zumbo','raiz','leo'} # where the eyes go and how far below them the chin is
LIST=cast()['list']
BOX=json.load(open(HERE+'/heads.json')) # animals and the like: middle of the eyes and distance to the chin, as fractions of the picture
_b={}
def base_marks(k,T=640):
    """Eyes and mouth of a fighter in every dressed picture: dress.py puts the face at the same place in all of them."""
    if k not in _b:
        b=Image.open(WORK+f'/base/{k}-{PICK[k]}.png').convert('RGB');r=face(b);x,y,w,h=r[:4];s=T/max(h*2.5,1)
        _b[k]=((r[4:14].reshape(5,2)-[x+w/2,y+h/2])*s+T/2,h*s)
    return _b[k]
def geometry(k,i,im):
    key=f'{k}{i}'
    if key in BOX or k in BOX:
        ex,ey,chin,*e=BOX.get(key,BOX.get(k));return ex*640,ey*640,chin*640/CHIN,None
    m,h=base_marks(k);u=(np.linalg.norm((m[3]+m[4])/2-(m[0]+m[1])/2)*1.72+h*.60)/2/CHIN # eyes to chin, from the mouth and from the face
    r=face(im);n=m.copy()
    if r is not None and np.abs(r[4:8].reshape(2,2)*640/im.width-m[:2]).max()<34:n[:2]=r[4:8].reshape(2,2)*640/im.width
    n[:2,1]=n[:2,1].mean() # heal.py levelled the head: both eyes in the same row
    e=(n[0]+n[1])/2;return e[0],e[1],u,n
def iris(c):
    """The game's eyes glow; a painted iris needs its hue but not its light."""
    if min(c)>200:return [104,70,48]
    l=.3*c[0]+.59*c[1]+.11*c[2];return [v*min(1,135/l) for v in c]
def horns(a,col,light=None):
    """The painting cuts Onimaru's horns: it goes down a little and they end in a point."""
    d=48;o=np.empty_like(a);o[:d]=0 if a.ndim==2 else a[:1];o[d:]=a[:-d]
    for t,l in(([(51,d+2),(97,d+2),(84,26),(92,4),(66,20)],[(51,d+2),(62,d+2),(74,22),(92,4),(66,20)]),([(499,d+2),(558,d+2),(546,24),(514,2),(518,24)],[(545,d+2),(558,d+2),(546,24),(514,2),(536,26)])):
        cv2.fillPoly(o,[np.int32(t)],col,cv2.LINE_AA if light else 8)
        if light:cv2.fillPoly(o,[np.int32(l)],light,cv2.LINE_AA)
    return o
def source(q):
    """The picture of a portrait. Raiz's outfits are the first one in other colours."""
    if q[:-1]=='oni':return Image.fromarray(horns(np.asarray(Image.open(WORK+f'/oni/{q}.png').convert('RGB')),(52,44,44),(112,98,92)))
    return Image.open(WORK+f"/{'look' if q[:-1] in BEASTS else 'heal'}/{'raiz0' if q[:-1]=='raiz' else q}.png").convert('RGB')
ANIMAL=dict(lobo=[(37,34),(50,34)],cuervo=[(38,34)],leo=[(41,35),(51,35)])
def eyes(k):
    """Eyes in the drawings of doll.py: always at the same height, as far apart as in the fighter's painting."""
    from doll import MAIN
    i=MAIN.get(k,0);ex,ey,u,n=geometry(k,i,source(f'{k}{i}'));return None if n is None else np.float32([[40+(x-ex)/u,35] for x,y in n[:2]])
def own(im,k,c):
    """The model repaints the face a little in every outfit: the fighter's own one goes back on top, as far as the outfit lets it be seen."""
    from doll import warped,MAIN,S
    W=warped(k,MAIN.get(k,0)).astype(np.float32);a=np.asarray(im).astype(np.float32);Y,X=np.mgrid[0:640,0:640].astype(np.float32)/S
    w=np.clip((1-np.sqrt(((X-40)/10.8)**2+((Y-40.5)/14.2)**2))/.28,0,1)*np.clip((Y-(30.5 if c.get('hat') or k in('rin','gorr','daigo') else 28))/2.5,0,1)
    if c.get('shades'):w*=np.clip((Y-41)/1.5,0,1)
    if c.get('mask') or k=='daigo':w*=np.clip((38.4-Y)/1.5,0,1)
    if c.get('beard'):w*=np.clip((42-Y)/2,0,1)
    if c.get('scar'):w*=1-np.clip(1.8-np.abs(X-46.6),0,1)*((Y<31.5)|(Y>38))
    w=w*w*(3-2*w);h=w>.6
    if h.sum()<50:return im
    W=np.clip(W+np.clip(a[h].mean(0)-W[h].mean(0),-16,16),0,255);return Image.fromarray((a*(1-w[...,None])+W*w[...,None]).astype(np.uint8))
def warm(im,k,c,skin):
    """The skin of the neck, the ears and the shaded cheek in the tone of the fighter's own face; Bruno a little darker, as his figure."""
    from doll import warped,MAIN,S
    W=cv2.cvtColor(warped(k,MAIN.get(k,0)),cv2.COLOR_RGB2LAB).astype(np.float32);core=W[38*S:42*S,36*S:44*S].reshape(-1,3) if k!='rin' else np.float32([[140,143,150]]);t=np.median(core,0)
    if k=='bruno':t=t+[-34,8,11]
    a=cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2LAB).astype(np.float32);w=cv2.GaussianBlur(skin,(0,0),3);h=skin>.8
    if h.sum()<200:return im
    Y,X=np.mgrid[0:640,0:640]/S;lips=np.exp(-((X-40)/6)**2-((Y-47)/2.6)**2);l=a[...,0];lo=np.clip(l/max(t[0],1),.35,1.15);f=np.clip((l-28)/30,0,1)*(1-.8*lips)
    f=f*np.where(Y>56,np.clip((a[...,1]+a[...,2]-256-9)/8,0,1),1) # cloth that the model drew over the neck stays cloth
    for j in(1,2):a[...,j]+=((128+(t[j]-128)*lo**.5)-a[...,j])*w*f*.8
    a[...,0]+=np.clip(t[0]-np.percentile(l[h],62),-26,18)*w*np.where(Y>56,f,1)*np.clip(l/60,0,1)*.7
    return Image.fromarray(cv2.cvtColor(np.clip(a,0,255).astype(np.uint8),cv2.COLOR_LAB2RGB))
def dye(im,q,skin):
    """The model fades some cloth: the hue of the drawing, which is the figure's, comes back under the painting's light."""
    a=cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2LAB).astype(np.float32);b=cv2.GaussianBlur(cv2.cvtColor(np.asarray(Image.open(WORK+f'/draw/{q}.png').convert('RGB')),cv2.COLOR_RGB2LAB).astype(np.float32),(0,0),3)
    w=.55*(1-cv2.GaussianBlur(skin,(0,0),4))*np.clip((a[...,0]-25)/50,0,1)
    for j in(1,2):a[...,j]+=(b[...,j]-a[...,j])*w
    return Image.fromarray(cv2.cvtColor(np.clip(a,0,255).astype(np.uint8),cv2.COLOR_LAB2RGB))
def gaze(im,marks,c):
    """The irises of the painting in the colour of the figure's eyes; everything else in them stays as painted."""
    a=cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2LAB).astype(np.float32);t=cv2.cvtColor(np.uint8([[iris(c['eye'])]]),cv2.COLOR_RGB2LAB)[0,0].astype(np.float32);Y,X=np.mgrid[0:640,0:640].astype(np.float32)/8
    for x,y in marks:
        w=np.clip((1.45-np.hypot(X-x,Y-y))/.5,0,1)*np.clip((165-a[...,0])/40,0,1);a[...,0]+=8*w*(a[...,0]>45)
        for j in(1,2):a[...,j]+=(128+(t[j]-128)*.5-a[...,j])*w*.8
    return Image.fromarray(cv2.cvtColor(np.clip(a,0,255).astype(np.uint8),cv2.COLOR_LAB2RGB))
def front(q,folder='d78'):
    """The frontal painting with everything the model may have changed put right: the fighter's own face, skin, cloth, accessories and eyes."""
    k,i=q[:-1],int(q[-1]);c=LIST[[j for j,e in enumerate(LIST) if e['id']==k][i]]['c'];im=Image.open(WORK+f'/{folder}/{q}.png').convert('RGB');shut=c.get('helm');marks=eyes(k) if not c.get('head') and k!='zumbo' and not shut else None
    drawn,skin,acc=np.load(WORK+f'/draw/{q}.npy').astype(np.float32)/255
    im=dye(im,q,skin);w=(cv2.GaussianBlur(acc,(0,0),2)*.72)[...,None];im=Image.fromarray((np.asarray(im)*(1-w)+np.asarray(Image.open(WORK+f'/draw/{q}.png').convert('RGB'))*w).astype(np.uint8))
    if marks is not None:
        im=warm(own(im,k,c),k,c,skin)
        if not c.get('shades'):im=gaze(im,marks,c)
    if k in ANIMAL:im=gaze(im,[(x+.6,y+.2) for x,y in ANIMAL[k]],c)
    if c.get('fox'):im=foxmask(im,np.vstack([marks,[[40,42],[36.4,47],[43.6,47]]]).astype(np.float32)*8)
    if shut: # behind the visor only the light of the eyes is seen
        g=np.array(c['eye'],float);y0=35.6 if shut!='kabuto' else 34.6;yy,xx=np.mgrid[0:640,0:640]/8;a=np.asarray(im).astype(float)
        for ex in(33.4,46.6):w=np.clip(1.15-np.hypot((xx-ex)/2.7,(yy-y0)/.95),0,1)[...,None]**.6;a=np.clip(a*(1-w)+w*(g+(255-g)*np.clip(w-.75,0,1)*2),0,255)
        im=Image.fromarray(a.astype(np.uint8))
    return im
