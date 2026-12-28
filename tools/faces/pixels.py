"""From the painting to the face of the menu: 80 pixels, few colours in flat patches and a dark outline. The painting is only framed and
reduced; no part of it is moved or redrawn. PICK.json says which painting of new/ was chosen for each outfit and how to frame it."""
import os,sys,json,numpy as np,cv2
from PIL import Image
from paths import WORK,HERE
from matte import matte,face
N=80;U8=np.uint8
PICKS=json.load(open(HERE+'/PICK.json')) if os.path.exists(HERE+'/PICK.json') else {}
yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
oval=lambda e:np.clip(1.6-1.2*np.hypot((xx-e[0])/e[2],(yy-e[1])/e[3]),0,1)
def cut(im,gaps=(),solid=()):
    """The figure on its plain background: the model's cutout plus whatever clearly isn't the background (white hair, plumes, horns).
    gaps: ovals of the painting (x, y, rx, ry) where the background shows between locks of hair or horns; solid: where it doesn't."""
    m=matte(im);a=np.asarray(im)[...,::-1].copy();R=640;lab=cv2.cvtColor((a/255.).astype(np.float32),cv2.COLOR_BGR2LAB);far=m<.05;Y,X=np.mgrid[0:R,0:R]
    B=np.stack([X.ravel()/R,Y.ravel()/R,(X*Y).ravel()/R**2,np.ones(R*R)],1);f=(far&((Y<40)|(X<40)|(X>600))).ravel()
    if f.sum()<500:f=far.ravel()
    for _ in range(3):bg=(B@np.linalg.lstsq(B[f],lab.reshape(-1,3)[f],rcond=None)[0]).reshape(R,R,3);d=np.linalg.norm((lab-bg)*(1,1.6,1.6),axis=2);f=(far&(d<9)&(Y<420)).ravel()
    g=np.full((R,R),cv2.GC_PR_BGD,U8);g[(d>20)|(m>.2)|(d>10)&(Y>460)]=cv2.GC_PR_FGD;g[(m>.7)|(d>38)|(m>.3)&(d>14)|(d>14)&(Y>520)]=cv2.GC_FGD;g[(d<5)&(m<.05)]=cv2.GC_BGD;h=lambda q,i:cv2.resize(q,(320,320),interpolation=i)
    s=cv2.grabCut(h(a,cv2.INTER_AREA),h(g,cv2.INTER_NEAREST),None,np.zeros((1,65)),np.zeros((1,65)),3,cv2.GC_INIT_WITH_MASK)[0];s=((s==1)|(s==3)).astype(U8);n,l,st,_=cv2.connectedComponentsWithStats(1-s)
    for j in range(1,n): # holes inside the body
        if st[j,4]<1500 and st[j,0]>0 and st[j,0]+st[j,2]<320 and st[j,1]>210:s[l==j]=1
    for x,y,rx,ry in gaps:s[(h(d.astype(np.float32),cv2.INTER_AREA)<16)&(np.hypot((X[::2,::2]-x)/rx,(Y[::2,::2]-y)/ry)<1)]=0
    for x,y,rx,ry in solid:s[np.hypot((X[::2,::2]-x)/rx,(Y[::2,::2]-y)/ry)<1]=1
    return cv2.resize(s.astype(np.float32),(R,R),interpolation=cv2.INTER_LINEAR)
EYES=(372,302);SPAN=95. # where most paintings have the middle of the eyes, and from there to the mouth
def frame(im,m,p):
    """The square of the painting that is shown (every head at the same size) and, in its pixels, the eyes and the middle of the face."""
    r=None if p.get('noface') else face(im);ok=r is not None and r[14]>.8 and 250<r[4]<450
    e=(r[4:6],r[6:8]) if ok else (np.float32((EYES[0]-42,EYES[1]+4)),np.float32((EYES[0]+42,EYES[1]-3)));mid=(e[0]+e[1])/2;span=np.hypot(*(mid-(r[10:12]+r[12:14])/2)) if ok else SPAN
    w=np.clip(N*span/13.2,540,610);on=np.where((m>.5).sum(1)>6)[0];top=on[0] if len(on) else 60;w=max(w,min(640,636-top+8)) # hats and hair stay inside
    x,y=mid[0]-46.5/N*w,634-w;col=np.where((m[:400]>.5).sum(0)>4)[0]
    if len(col) and col[0]<x and col[-1]<x+w-8:x=max(col[0]-6,col[-1]-w+8) # and what falls behind the head
    x=float(np.clip(x,0,640-w));y=float(np.clip(y,0,640-w))
    if 'box' in p:x,y,w=p['box']
    k=N/w;return (x,y,w),[((q[0]-x)*k,(q[1]-y)*k) for q in e],((mid[0]-x)*k,(mid[1]-y)*k+6)
def portrait(q,file=None,colors=32):
    p=PICKS.get(q,{});im=Image.open(file or f"{WORK}/new/{q}-{p.get('seed',1)}.png").convert('RGB').resize((640,640),1);m=cut(im,p.get('gaps',()),p.get('solid',()));(x,y,w),eyes,(cx,cy)=frame(im,m,p)
    c=(x,y,x+w,y+w);im=im.crop(c).resize((640,640),1);m=np.asarray(Image.fromarray((m*255).astype(U8)).crop(c).resize((640,640),1))/255.
    a=np.asarray(im)[...,::-1].astype(np.float32);a=np.clip(a+.7*(a-cv2.GaussianBlur(a,(0,0),9)),0,255).astype(U8);small=lambda q:np.asarray(Image.fromarray(q).resize((N,N),Image.LANCZOS)).astype(np.float32)
    F=p.get('face',(cx,cy,17,21));fc=oval(F)[...,None];more=np.max([oval(e) for e in p.get('keep',())]+[fc[...,0]],0)[...,None]
    s=small(a);s=np.clip(s+.4*(s-cv2.GaussianBlur(s,(0,0),1.)),0,255).round().astype(U8);t=small(cv2.pyrMeanShiftFiltering(cv2.resize(a,(160,160),interpolation=cv2.INTER_AREA),4,17,maxLevel=1))*(1-more)+cv2.bilateralFilter(s,5,22,1.6)*more
    for i,(ex,ey) in enumerate(eyes):e=oval((ex,ey,4.8-i*.6,2.6))[...,None];t=np.clip(t+e*p.get('eyes',.6)*(t-cv2.GaussianBlur(t,(0,0),2.2)),0,255) # the eyes have to read at this size
    if p.get('eyes',.6)>0: # and their white a touch lighter
        L=t.mean(2)
        for i,(ex,ey) in enumerate(eyes):
            z=oval((ex,ey+.4,4.4-i*.6,1.7))>.6;v=L[z];w=np.clip((L-np.percentile(v,55))/(np.ptp(v)+1e-3)*2.5,0,1)*z;t=t+(w*p.get('white',38))[...,None]*np.float32((1.05,1,.95))
        t=np.clip(t,0,255)
    on=cv2.resize(m.astype(np.float32),(N,N),interpolation=cv2.INTER_AREA)>.42;o3=np.ones((3,3),U8);on&=cv2.dilate(cv2.morphologyEx(on.astype(U8),cv2.MORPH_OPEN,o3),o3)>0
    n,l=cv2.connectedComponents(on.astype(U8),connectivity=4);z=np.bincount(l.ravel());z[0]=0;on=l==z.argmax()
    lab=cv2.cvtColor((t/255).astype(np.float32),cv2.COLOR_BGR2LAB);lab[...,0]=np.clip((lab[...,0]-50)*1.12+54+p.get('light',0),0,100);lab[...,1:]*=1.08;lip=oval((cx,cy+8,11,6))>.5;lab[...,2]=np.where(lip&(lab[...,1]>7)&(lab[...,2]<10)&bool(p.get('lips')),10,lab[...,2]);f=(fc[...,0]>.5)&on
    km=lambda v,k:cv2.kmeans(v.astype(np.float32),k,None,(3,80,.1),4,cv2.KMEANS_PP_CENTERS)[2]
    cv2.setRNGSeed(7);kf=colors*7//12;ce=np.concatenate([km(lab[f],kf),km(lab[on&~f],colors-kf)]);ds=np.linalg.norm(lab[...,None,:]-ce,axis=-1);ds[~f]+=np.r_[np.full(kf,6.),np.zeros(colors-kf)];ix=ds.argmin(-1)
    for _ in range(2): # outside the face, a pixel alone in its colour joins its neighbours
        P=np.pad(ix,1,mode='edge');V=np.stack([P[i:i+N,j:j+N] for i in range(3) for j in range(3)],-1);cnt=(V[...,None]==np.arange(len(ce))).sum(2);own=np.take_along_axis(cnt,ix[...,None],-1)[...,0];ix=np.where((own<=2)&(more[...,0]<.5),cnt.argmax(-1),ix)
    rgb=(np.clip(cv2.cvtColor(ce[None],cv2.COLOR_LAB2RGB)[0],0,1)*255).round().astype(U8);o=np.zeros((N,N,4),U8);o[on,:3]=rgb[ix[on]];o[on,3]=255
    if 'scar' in p: # Kenji's, over the near eye: x and how strong
        x,w=p['scar'];e=int(round(eyes[0][1]))
        for y in[*range(e-6,e-2),*range(e+3,e+9)]:o[y,x+(y>e),:3]=(o[y,x+(y>e),:3]*(1-w)+np.float32((168,48,42))*w).astype(U8)
    for e in p.get('iris',()): # animals: the coloured pixels of the eye take the colour that the figure has, with their own light
        v=o[...,:3].astype(np.float32);z=(np.hypot((xx-e[0])/e[2],(yy-e[1])/e[3])<=1)&(np.ptp(v,-1)>34)&on
        if z.any():l=v.max(-1);o[z,:3]=(np.float32(p['light_of'])*np.clip(l[z]/l[z].max(),.45,1)[:,None]).astype(U8)
    for x,y,w in p.get('glow',()): # the lights that the figure has behind the visor: where they start and how wide
        g=np.float32(p['light_of']);o[y,x:x+w,:3]=g;o[y+1,x:x+w,:3]=(g*.55).astype(U8);o[y,x+1:x+max(2,w-1),:3]=np.minimum(g*.5+128,255)
    o[on&~cv2.erode(on.astype(U8),np.array([[0,1,0],[1,1,1],[0,1,0]],U8),borderValue=1).astype(bool),:3]=(22,15,28);return Image.fromarray(o)
if __name__=='__main__': # pixels.py kai0 mara: leaves a look at them in v.png
    ids=[q for a in sys.argv[1:] for q in([a] if a[-1].isdigit() else [a+str(j) for j in range(5)])];c=7;S=Image.new('RGB',(c*240,-(-len(ids)//c)*240),(70,56,100))
    for t,q in enumerate(ids):p=portrait(q).resize((240,240),0);S.paste(p,(t%c*240,t//c*240),p)
    S.save(WORK+'/v.png')
