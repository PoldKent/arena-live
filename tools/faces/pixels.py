"""Painting -> pixel portrait of 80x80: same head size for everyone, few flat tones and eyes drawn pixel by pixel."""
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
TINT=dict(zumbo1=(214,176,112),zumbo4=(206,140,62))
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
def tint(im,col):
    """Colours the grey scales and leaves the ears, eyes and gold as they are."""
    a=np.asarray(im.convert('RGB')).astype(np.float32);s=(a.max(2)-a.min(2))/(a.max(2)+1);w=np.clip((.42-s)/.2,0,1)[...,None]
    g=a.mean(2,keepdims=True)/150;return Image.fromarray(np.clip(a*(1-w)+w*np.minimum(np.array(col)*g,255),0,255).astype(np.uint8))
def eye(out,x,y,look,skin,fem,side):
    """x,y: centre. Upper lid, white, iris with its light and a soft lower lid; 6 pixels wide."""
    H,W=out.shape[:2];x=int(round(x))-3;y=int(round(y))-1
    lid=(34,20,26);iris=np.array(look,float);dark=tuple((iris*.42).astype(int));mid=tuple(np.clip(iris*.92+8,0,255).astype(int));b=np.clip(.55+np.mean(skin)/360,.66,1);white=tuple((np.array((238,230,222))*b).astype(int));grey=tuple((np.array((176,160,160))*b).astype(int))
    low=tuple((np.array(skin)*.74).astype(int));P={}
    for c in range(6):P[c,0]=lid
    P[0,1]=grey if side<0 else white;P[1,1]=white;P[2,1]=dark;P[3,1]=dark;P[4,1]=white;P[5,1]=white if side<0 else grey
    if fem:
        P[-1 if side<0 else 6,0]=lid;P[1,2]=white;P[2,2]=mid;P[3,2]=mid;P[4,2]=white;P[2,1]=dark;P[3,1]=(250,250,250)
        for c in(1,2,3,4):P[c,3]=low
        P[0,2]=low;P[5,2]=low
    else:
        P[2,1]=mid;P[3,1]=dark
        for c in(1,2,3,4):P[c,2]=low
    for (c,r),v in P.items():
        if 0<=x+c<W and 0<=y+r<H and out[y+r,x+c,3]:out[y+r,x+c,:3]=v
ONE=dict(leo='leo-31',roca='roca-32')
EAR={0:[(.68,.30),(.71,.17),(.80,.08),(.98,.06),(.97,.17),(.90,.33),(.82,.41)],1:[(.68,.30),(.71,.17),(.80,.08),(.97,.06),(.96,.17),(.89,.32),(.82,.41)],2:[(.68,.30),(.71,.17),(.80,.08),(.98,.06),(.97,.17),(.90,.33),(.82,.41)],3:[(.70,.26),(.74,.13),(.84,.05),(.93,.0),(.94,.1),(.88,.28),(.82,.38)],4:[(.70,.26),(.74,.13),(.84,.05),(.93,.0),(.94,.1),(.88,.30),(.82,.38)]}
def poly(m,l):
    H,W=m.shape[:2];return cv2.fillPoly(np.zeros((H,W),np.uint8),[np.int32([(x*W,y*H) for x,y in l])],1).astype(m.dtype)
_o=[]
def onimatte():
    """Onimaru stands the same way in his five colours: together they give the whole outline."""
    if not _o:
        m=np.max([matte(Image.open(WORK+f'/oni/oni{j}.png').convert('RGB')) for j in range(5)],0);b=(m>.4).astype(np.uint8)
        b=cv2.morphologyEx(b,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8));H,W=b.shape
        cv2.fillPoly(b,[np.int32([(x*W,y*H) for x,y in[(0,.86),(.14,.74),(.36,.66),(.66,.66),(.88,.73),(1,.84),(1,1),(0,1)]])],1);_o.append(horns(b,(1,)).astype(np.float32))
    return _o[0]
HOOD={1:(105,.45,2.6,60),2:(9,1.5,1.35,6),3:(163,.72,1.9,18),4:(24,.7,1.25,6)}
def hood(im,i):
    """Raiz's green hood in the colour of each outfit: snow, autumn, cherry blossom and old moss."""
    H,S,V,U=HOOD[i];a=cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2HSV).astype(np.float32);w=np.clip(1-np.abs(a[...,0]-62)/34,0,1)*np.clip((a[...,1]-50)/40,0,1);w=(w>.15)&(np.mgrid[0:a.shape[0],0:a.shape[1]][0]>a.shape[0]*.3)
    a[...,0][w]=H;a[...,1][w]*=S;a[...,2][w]=np.minimum(255,a[...,2][w]*V+U);return Image.fromarray(cv2.cvtColor(np.clip(a,0,255).astype(np.uint8),cv2.COLOR_HSV2RGB))
def portrait(im,k,i,colors=17,alpha=None):
    if k=='raiz' and i:alpha=matte(im) if alpha is None else alpha;im=hood(im,i)
    ex,ey,u,marks=geometry(k,i,im);n=N
    if k=='kitsu' and i<4:alpha=matte(im) if alpha is None else alpha;im=foxmask(im,marks)
    P=n*8;f=im.width/640;s=u*n*f;z=P/s;c=LIST[[j for j,e in enumerate(LIST) if e['id']==k][i]]['c']
    M=np.float32([[z,0,EYE[0]*8-ex*f*z],[0,z,EYE[1]*8-ey*f*z]]);a=cv2.cvtColor(np.asarray(im.convert('RGB')),cv2.COLOR_RGB2BGR);m=matte(im) if alpha is None else alpha
    if f'{k}{i}' in TINT:a=cv2.cvtColor(np.asarray(tint(im,TINT[f'{k}{i}'])),cv2.COLOR_RGB2BGR)
    if k=='oni':m=onimatte()
    if k in ONE or k=='cuervo' and i>2:m=matte(Image.open(WORK+f"/base/{'cuervo-0' if k=='cuervo' else ONE[k]}.png").convert('RGB'))
    if k=='kitsu':m=np.clip(m*6,0,1) # her ears and her white ponytail are faint for the background remover
    if k=='roca':m=np.maximum(m,poly(m,[(0,1),(0,.72),(.04,.64),(.20,.50),(.27,.55),(.34,.66),(.66,.66),(.72,.55),(.78,.50),(.96,.62),(1,.72),(1,1)]))
    if k=='zumbo':m=np.maximum(m,poly(m,EAR[i])) # the ear that the background remover takes for sky
    if f'{k}{i}'=='gorr4':m=np.maximum(m,poly(m,[(.0,.72),(.1,.62),(.32,.52),(.66,.52),(.9,.62),(1,.72),(1,1),(0,1)]))
    edge=cv2.BORDER_REPLICATE if marks is not None else cv2.BORDER_CONSTANT
    h0=a.shape[0];e=h0//3;a=np.vstack([a,a[-e:][::-1]]);m=np.vstack([m,m[-e:][::-1]]) # a little more chest under the picture
    if k=='oni': # the shoulder that stayed human takes his colour too
        hsv=cv2.cvtColor(a,cv2.COLOR_BGR2HSV).astype(np.float32);col=np.float32(((40,30,170),(150,80,20),(70,140,30),(100,55,75),(35,25,165))[i]);yy=np.arange(len(a))[:,None]/h0
        w=(np.clip(1-np.abs(hsv[...,0]-12)/12,0,1)*np.clip((hsv[...,1]-35)/40,0,1)*np.clip((210-hsv[...,1])/40,0,1)*(yy>.6))[...,None];w=cv2.GaussianBlur(np.clip(w*2,0,1).astype(np.float32),(0,0),2)[...,None]
        a=np.clip(a*(1-w)+w*col*(hsv[...,2:]/165),0,255).astype(np.uint8)
    A=cv2.warpAffine(cv2.GaussianBlur(a,(0,0),max(.1,.35/z)),M,(P,P),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);mm=cv2.warpAffine(m.astype(np.float32),M,(P,P),borderMode=edge)
    A=cv2.pyrMeanShiftFiltering(A,9,20);q=cv2.resize(A,(n,n),interpolation=cv2.INTER_AREA).astype(np.float32)
    q=np.clip(q+.6*(q-cv2.GaussianBlur(q,(0,0),1.0)),0,255);on=cv2.resize(mm,(n,n),interpolation=cv2.INTER_AREA)>.5
    kk,l=cv2.connectedComponents(on.astype(np.uint8))
    if kk>2:cc=np.bincount(l.ravel());cc[0]=0;on=l==cc.argmax()
    lab=cv2.cvtColor(q/255,cv2.COLOR_BGR2LAB);lab[...,0]=np.clip((lab[...,0]-50)*1.14+54,0,100);lab[...,1:]*=1.28
    yy,xx=np.mgrid[0:n,0:n];fc=(((xx-EYE[0])/12.)**2+((yy-EYE[1]-6)/15.)**2<1)&on
    if marks is not None:
        sk=(((xx-EYE[0])/9.)**2+((yy-EYE[1]-7)/11.)**2<1)&on;mb=np.median(lab[sk][:,2]);cold=fc&(yy>EYE[1]-6)&(lab[...,2]<mb*.45)&(lab[...,0]>np.median(lab[sk][:,0])-6);md=cv2.medianBlur(lab.astype(np.float32),5)
        lab[cold]=md[cold]
        if (c.get('hair') or ['bald',''])[0]!='hood' and (c.get('hair') or ['','hBlack'])[1] in('hBlack','hBrown','hAub','hRed','hBlond') and not(c.get('helm') or c.get('circlet') or k in('kitsu','daigo')):
            ch=np.hypot(lab[...,1],lab[...,2]);zone=(np.abs(xx-EYE[0])<12)&(yy>EYE[1]-15)&(yy<EYE[1]-1)
            if not c.get('mask') and not c.get('beard'):zone|=(np.abs(xx-EYE[0])<13)&(yy>EYE[1]+1)&(yy<EYE[1]+10)
            b=on&zone&(ch<np.median(ch[sk])*.75)&(lab[...,0]>np.median(lab[sk][:,0])-4);lab[b]=np.percentile(lab[sk],70,axis=0)
        top=np.percentile(lab[fc][:,0],80);lab[...,0]=np.where(fc,np.minimum(lab[...,0],top+(lab[...,0]-top)*.25),lab[...,0]) # no wet shine on the skin
    pts=np.concatenate([lab[on],lab[fc],lab[fc]]).astype(np.float32);cv2.setRNGSeed(7);_,_,ce=cv2.kmeans(pts,colors,None,(3,80,.1),4,cv2.KMEANS_PP_CENTERS)
    img=np.full((n,n),-1);img[on]=np.linalg.norm(lab[on][:,None]-ce[None],axis=2).argmin(1)
    for _ in range(3):
        o=img.copy()
        for y in range(1,n-1):
            for x in range(1,n-1):
                if o[y,x]<0:continue
                nb=[t for t in(o[y-1,x],o[y+1,x],o[y,x-1],o[y,x+1]) if t>=0]
                if nb and nb.count(o[y,x])<=(1 if not fc[y,x] else 0):
                    v,cc=np.unique(nb,return_counts=True);t=v[cc.argmax()]
                    if cc.max()>1 and np.linalg.norm(ce[t]-ce[o[y,x]])<(34 if not fc[y,x] else 22):img[y,x]=t
    rgb=(np.clip(cv2.cvtColor(ce[None],cv2.COLOR_LAB2RGB)[0],0,1)*255).round().astype(np.uint8)
    out=np.zeros((n,n,4),np.uint8);out[on,:3]=rgb[img[on]];out[on,3]=255
    if marks is not None:
        p=(marks*f)@np.array([[z,0],[0,z]])/8+M[:,2]/8;skin=np.median(out[int(EYE[1])+5:int(EYE[1])+9,30:50][:, :,:3].reshape(-1,3),0)
        for e,side in((p[0],-1),(p[1],1)):eye(out,e[0],e[1],iris(c['eye']),skin,c.get('fem'),side)
    ed=on&~cv2.erode(on.astype(np.uint8),np.array([[0,1,0],[1,1,1],[0,1,0]],np.uint8),borderValue=1).astype(bool);out[ed,:3]=(22,15,28)
    return Image.fromarray(out)
if __name__=='__main__': # a look at some of them: pixels.py kai0 mara2
    ids=sys.argv[1:];c=7;S=Image.new('RGB',(c*240,-(-len(ids)//c)*240),(70,56,100))
    for t,q in enumerate(ids):
        k,i=q[:-1],int(q[-1]);im=source(q);p=portrait(im,k,i).resize((240,240),0);S.paste(p,(t%c*240,t//c*240),p)
    S.save(WORK+'/v.png')
