"""Third coat: the hair, headgear and clothes of the figure that fights.
The words of a prompt do not copy a hat: here every piece of the figure is drawn over the fighter's own face, in the game's colours,
and the model only paints over that drawing. Everything is measured in the pixels of the final 80x80 portrait: eyes at (40,35), chin at 54.5.
doll.py [ids] paints into doll/; doll.py --draw [ids] leaves only the drawings."""
import sys,os,time,colorsys
import numpy as np,cv2
from PIL import Image
from paths import WORK,cast
S=8;T=640;MAT=cast()['MAT'];LIST={f"{e['id']}{e['look']}":e['c'] for e in cast()['list']}
MAIN=dict(seki=1,silva=0) # the outfit that lends its face to the others
BG=(66,66,72)
def rgb(m,k=1.):
    h,s,l=MAT[m];return np.clip(np.array(colorsys.hls_to_rgb((h%360)/360,l*.92,s*.8))*255*k,0,255)
def low(p):
    """Tall hats and horns shorten towards the top edge instead of being cut by it."""
    p=np.array(p,np.float32);y=p[...,1];p[...,1]=np.where(y<12,12-11.4*(1-np.exp(-np.maximum(12-y,0)/11.4)),y);return p
def curve(p,n=9):
    """A closed line that goes smoothly through its points."""
    p=np.float32(p);o=[]
    for i in range(len(p)):
        a,b,c,d=p[i-1],p[i],p[(i+1)%len(p)],p[(i+2)%len(p)]
        for t in np.linspace(0,1,n,False):o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o)
class Draw:
    def __init__(s,im=None):
        s.a=np.full((T,T,3),BG,np.float32) if im is None else im.astype(np.float32);s.on=np.zeros((T,T),np.float32);s.r=np.random.RandomState(5);s.sk=None;s.skin=np.zeros((T,T),np.float32);s.acc=np.zeros((T,T),np.float32);s.tag=0. # skin: where it is bare
    def mask(s,p,soft=True):
        m=np.zeros((T,T),np.uint8);q=low(curve(p) if soft else p);cv2.fillPoly(m,[np.int32(q*S*16)],255,cv2.LINE_AA,4);return m/255.
    def put(s,m,col,tex=None,flow=None,line=True,light=1.):
        if m.max()<=0:return
        h=(m>.5).astype(np.uint8);d=cv2.distanceTransform(h,cv2.DIST_L2,3);yy,xx=np.nonzero(h)
        if len(yy)<9:return
        x0,x1,y0,y1=xx.min(),xx.max()+1,yy.min(),yy.max()+1;Y,X=np.mgrid[0:T,0:T].astype(np.float32)
        g=1.16-.3*((X-x0)/(x1-x0))-.26*((Y-y0)/(y1-y0));g*=.72+.28*np.clip(d/(1.6*S),0,1);c=np.asarray(col,np.float32)[None,None]*g[...,None]*light
        t=np.zeros((T,T),np.float32)
        if tex in('hair','fur'):
            fx,fy=flow or ((x0+x1)/2/S,y0/S)
            for _ in range(130 if tex=='hair' else 420):
                j=s.r.randint(len(yy));e=np.array([xx[j],yy[j]],float);o=np.array([fx,fy])*S;v=e-o;L=np.hypot(*v)+1e-3;q=e-v/L*min(L,(60 if tex=='hair' else 18)+s.r.rand()*30);side=np.array([-v[1],v[0]])/L*s.r.uniform(-6,6)
                cv2.polylines(t,[np.int32([q,(q+e)/2+side,e])],False,float(s.r.choice([-.3,-.22,.24,.34])),int(s.r.choice([2,3,4])),cv2.LINE_AA)
        if tex=='metal':
            t+=.42*np.exp(-(((X-(x0*.68+x1*.32))/((x1-x0)*.09))**2))-.22*np.exp(-(((X-(x0*.2+x1*.8))/((x1-x0)*.12))**2))
        if tex=='cloth':
            for _ in range(9):
                j=s.r.randint(len(yy));e=(int(xx[j]),int(yy[j]));cv2.line(t,e,(int(e[0]+s.r.uniform(-14,14)),int(e[1]+s.r.uniform(40,110))),float(s.r.choice([-.2,.12])),5,cv2.LINE_AA)
            t=cv2.GaussianBlur(t,(0,0),2)
        if tex=='straw':
            fx,fy=flow
            for u in np.linspace(-1.5,1.5,46):cv2.line(t,(int(fx*S),int(fy*S)),(int((fx+60*np.sin(u))*S),int((fy+22*np.cos(u))*S)),float(s.r.choice([-.2,-.1,.12])),3,cv2.LINE_AA)
        c=np.clip(c*(1+t[...,None]),0,255)
        u=np.asarray(col,np.float32);s.skin=s.skin*(1-m)+m*(s.sk is not None and np.abs(u/np.linalg.norm(u)-s.sk/np.linalg.norm(s.sk)).max()<.004)
        s.acc=s.acc*(1-m)+m*s.tag # small pieces that the model tends to forget
        if line:c=c*(1-.3*np.clip(1-d/5,0,1)[...,None])
        s.a=s.a*(1-m[...,None])+c*m[...,None];s.on=np.maximum(s.on,m)
    def shape(s,p,col,tex=None,soft=True,cut=None,**k):
        m=s.mask(p,soft)
        if cut is not None:m=m*(1-cut)
        s.put(m,rgb(col) if isinstance(col,str) else col,tex,**k)
    def oval(s,x,y,rx,ry,col,tex=None,cut=None,rot=0,**k):
        m=np.zeros((T,T),np.uint8);y=float(low((x,y))[1]);cv2.ellipse(m,((x*S,y*S),(rx*2*S,ry*2*S),rot),255,-1,cv2.LINE_AA);m=m/255.
        if cut is not None:m=m*(1-cut)
        s.put(m,rgb(col) if isinstance(col,str) else col,tex,**k)
    def tube(s,p,w,col,tex=None,cut=None,**k):
        """A thick line that thins out from w[0] to w[1]."""
        p=np.float32(p);n=24;m=np.zeros((T,T),np.uint8);t=np.linspace(0,len(p)-1,n*(len(p)-1)+1);q=[]
        ext=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]])
        for u in t:
            i=min(int(u),len(p)-2);v=u-i;a,b,c,d=ext[i:i+4];q.append(.5*(2*b+(c-a)*v+(2*a-5*b+4*c-d)*v*v+(3*b-a-3*c+d)*v**3))
        for (x,y),u in zip(low(np.array(q)),t):cv2.circle(m,(int(x*S*16),int(y*S*16)),max(1,int((w[0]+(w[1]-w[0])*u/(len(p)-1))*S*8)),255,-1,cv2.LINE_AA,4)
        m=m/255.
        if cut is not None:m=m*(1-cut)
        s.put(m,rgb(col) if isinstance(col,str) else col,tex,**k)
mir=lambda p:[(80-x,y) for x,y in p]
FACE=[(26.6,27),(26.4,36),(27.6,44),(31,50.5),(36,54.4),(40,55.4),(44,54.4),(49,50.5),(52.4,44),(53.6,36),(53.4,27),(49,19),(40,16),(31,19)]
def warped(k,i):
    """The fighter's finished painting, moved so that every face stands in the same place."""
    from front import source,geometry
    q=f'{k}{i}';im=source(q);ex,ey,u,mk=geometry(k,i,im);z=S/u;M=np.float32([[z,0,40*S-ex*z],[0,z,35*S-ey*z]]);im=im.resize((640,640)) if im.width!=640 else im
    return cv2.warpAffine(np.asarray(im),M,(T,T),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
SHO=[(-6,90),(-5,75),(6,67),(20,62),(31,58.5),(40,60),(49,58.5),(60,62),(74,67),(85,75),(86,90)]
def clothes(d,c,sk):
    neck=[(32,46),(48,46),(49,58),(54,63),(26,63),(31,58)];robe=c.get('trim') or c.get('hakama') or c.get('robe')
    if c.get('cape'):d.shape([(-8,92),(-6,72),(8,63),(24,56),(56,56),(72,63),(86,72),(88,92)],c['cape'],'cloth')
    bare=not c.get('top') and not c.get('plate');arm=c.get('arm') if c.get('sleeve')!='none' else None
    top=c.get('plate') or c.get('top');skc=sk*.95
    sl=c.get('sleeve');d.shape(SHO,skc if bare or sl=='none' else rgb(arm if arm and not c.get('sode') else top),None if bare else 'cloth')
    if not bare and sl=='none':d.shape([(14,90),(13,74),(18,64),(31,58.5),(40,62),(49,58.5),(62,64),(67,74),(66,90)],top,'cloth')
    d.shape(neck,skc*.8,line=False)
    V=[(31,58),(49,58),(40,72)];ply=c.get('plate')
    out=c.get('jacket') or c.get('vest') # a coat only shows its tails, under the waist
    if ply:
        d.shape([(12,90),(12,72),(20,64),(31,60),(40,63),(49,60),(60,64),(68,72),(68,90)],ply,'metal');d.shape([(29,57),(40,61),(51,57),(52,63),(40,67),(28,63)],rgb(ply,.8),'metal')
        d.tube([(28,63.5),(40,67.6),(52,63.5)],(1.6,1.6),c.get('trim') or 'gold')
    elif not bare:
        if out:d.shape([(24,90),(28,62),(40,66),(52,62),(56,90)],top,'cloth')
        d.shape(V,skc*.86,soft=False,line=False)
        if out:
            for f in(lambda p:p,mir):d.shape(f([(15,92),(17,69),(24,61),(31,57.5),(34.4,64),(33.4,78),(31,92)]),out,'cloth')
        if robe or not out:
            t=c.get('trim') or (c.get('under') if c.get('band') and not c.get('pauld') else None)
            if t or robe:
                for a in([(49.5,57),(47,65),(38,75),(28,86)],[(30.5,57),(33,65),(42,75),(52,86)]):d.tube(a,(3.6,3.6),t or top)
    if c.get('straps') and not c.get('vest'):
        for f in(lambda p:p,mir):d.tube(f([(17,63),(28,76),(44,92)]),(3.4,3.4),c['straps'])
    if c.get('tabard'):d.shape([(27,63),(53,63),(56,92),(24,92)],c['tabard'],'cloth',soft=False)
    if c.get('mantle'):
        m=c['mantle'];fur='fur' if m in('fur','wolfL') else 'cloth';d.shape([(2,82),(5,69),(18,62),(30,57),(40,64),(50,57),(62,62),(75,69),(79,92),(60,96),(40,96),(20,96),(0,92)],m,fur,flow=(40,40))
        d.shape(V,skc*.86,soft=False,line=False) if not robe else None
    if c.get('pauld'):
        for f in(1,-1):d.oval(40-f*30,72,12.5,9.5,c['pauld'],'metal',rot=-f*18);d.tube([(40-f*41,76),(40-f*30,80),(40-f*19,77)],(2,2),rgb(c['pauld'],.7))
    if c.get('furC'):d.shape([(4,76),(8,66),(20,60),(29,55),(40,65),(51,55),(60,60),(72,66),(76,76),(62,75),(50,70),(40,74),(30,70),(18,75)],c['furC'],'fur',flow=(40,46))
    if c.get('collar'):d.tube([(28,57),(40,64),(52,57)],(4.6,4.6),c['collar'],'metal')
    d.tag=.8
    if c.get('collar'):d.tube([(28,57),(40,64),(52,57)],(4.6,4.6),c['collar'],'metal')
    if c.get('pendant'):d.tube([(30,59),(35,68),(40,73),(45,68),(50,59)],(1.1,1.1),'gold' if c['pendant']!='wood' else 'brownD');d.oval(40,74.5,2.8,3,c['pendant'])
    d.tag=0.
    if c.get('scarf'):
        d.shape([(25,54),(33,57.5),(40,59),(47,57.5),(55,54),(57,61),(48,67),(40,68.5),(32,67),(23,61)],c['scarf'],'cloth');d.shape([(48,62),(56,60),(62,76),(60,88),(52,86),(50,74)],rgb(c['scarf'],.88),'cloth')
LONG=[(24,20),(19,34),(17,50),(16,66),(20,78),(27,72),(29,52),(29,28)]
def back(d,h,m,fem,tie=None):
    """Hair behind the face."""
    H=dict(tex='hair',flow=(40,8))
    if h in('long',) :
        for f in(lambda p:p,mir):d.shape(f(LONG),m,**H)
        d.shape([(22,24),(20,40),(20,60),(60,60),(60,40),(58,24),(40,12)],rgb(m,.7),**H)
    if h=='braid':
        d.shape([(23,24),(21,38),(23,52),(57,52),(59,38),(57,24),(40,12)],rgb(m,.7),**H)
        for j in range(5):d.oval(58.5+j*.5,49+j*6.2,4.4-j*.35,4.2,m,'hair',flow=(58,40+j*6))
        d.oval(60.8,78,2.4,2,'gold')
    if h=='ponytail':
        d.shape([(48,12),(58,7),(67,14),(70,30),(68,48),(63,60),(62,44),(60,28),(54,20)],m,tex='hair',flow=(50,10));d.oval(52,13,3.4,3.4,'red')
    if h=='topknot':
        d.shape([(35,14),(33,7),(35,0),(41,-4),(47,0),(48,7),(45,14)],m,tex='hair',flow=(40,14));d.oval(40.5,12.4,5,2.2,'red')
def cap(d,h,m,fem,noears=False):
    """Hair over the skull, with the forehead showing under it."""
    H=dict(tex='hair',flow=(40,8))
    if h=='topknot':d.shape([(25,35),(23.6,26),(26,16),(32,10.6),(40,9.4),(48,10.6),(54,16),(56.4,26),(55,35),(53,28),(50,21),(45,18.6),(40,18),(35,18.6),(30,21),(27,28)],m,tex='hair',flow=(40,6));return
    if h=='mohawk':
        d.shape([(26,33),(25,24),(29,16),(40,12),(51,16),(55,24),(54,33),(52,25),(47,19),(40,17),(33,19),(28,25)],rgb(m,.75),line=False,light=.8)
        d.shape([(32,25),(29,14),(23,6),(30,7),(28,-5),(36,2),(41,-10),(45,2),(54,-6),(51,7),(58,5),(51,15),(48,25),(44,20),(40,27),(36,20)],m,tex='hair',flow=(40,24),soft=False);return
    if h in('spiky','spikyS'):
        e=1 if h=='spiky' else .62;tip=[(15,42),(18,34),(8,29),(17,22),(8,12),(21,13),(19,1),(31,7),(35,-7),(42,5),(52,-6),(53,8),(67,3),(62,15),(74,19),(64,26),(71,36),(63,36)];c0=np.array([40,26.]);r=lambda p:tuple(c0+(np.array(p)-c0)*(1 if (e==1) else .82))
        d.shape([(27,40)]+[r(p) for p in tip]+[(53,40),(53.6,30),(50,24),(48,30),(45,23),(42,29),(38,22),(35,30),(32,23),(29,31),(26.4,30)],m,tex='hair',flow=(40,24),soft=False);return
    if h=='short':d.shape([(25,38),(23.6,28),(25,17),(32,10),(41,8.4),(50,10.6),(56,18),(56.6,28),(55,38),(53.4,29),(50,23),(44,24.5),(39,20.6),(34,24),(29,24),(26.8,30)],m,**H);return
    if fem:d.shape([(24,48),(21.6,34),(23,19),(31,10.4),(40,8.6),(49,10.4),(57,19),(58.4,34),(56,48),(53.4,40),(53,30),(50,26),(48,31),(44,25),(40,30.6),(36,25),(32,31),(29,26),(27,31),(26.6,40)],m,**H)
    else:d.shape([(24,50),(22,34),(23.6,19),(31,11),(40,9.4),(49,11),(56.4,19),(58,34),(56,50),(53.8,40),(53,29),(48,21),(40,18.4),(32,21),(27,29),(26.2,40)],m,**H)
def hood(d,m,face,shut=False):
    out=[(16,66),(17,48),(18.6,30),(23,15),(32,7),(41,3.6),(49,7),(57,15),(61.4,30),(63,48),(64,66),(52,64),(40,67),(28,64)]
    d.shape(out,m,'cloth',cut=face);r=cv2.dilate((face>.5).astype(np.uint8),np.ones((25,25),np.uint8)).astype(np.float32)*(1-face);r*=np.mgrid[0:T,0:T][0]<56*S
    d.put(r,rgb(m,.62))
def band(d,m,y=24.6,w=3.4,tails=True):
    if tails:
        for a in([(54,y),(62,y+5),(64,y+16)],[(54,y),(66,y+1),(71,y+9)]):d.tube(a,(3,2.4),m,'cloth')
    d.tube([(24.6,y+2),(31,y-.6),(40,y-1.4),(49,y-.6),(55.4,y+2)],(w,w),m)
def circlet(d,m,y=23):
    d.tube([(24.6,y+2),(31,y-.4),(40,y-1.2),(49,y-.4),(55.4,y+2)],(5,5),rgb(m,.42),line=False)
    d.tube([(24.8,y+2),(31,y-.4),(40,y-1.2),(49,y-.4),(55.2,y+2)],(3.4,3.4),m,'metal');d.oval(40,y-1.4,2.3,3,'sky')
def horns(d,m,x=9,y=16,tall=20,out=5):
    for f in(1,-1):
        b=40-f*x;d.shape([(b-f*3.2,y+1),(b-f*(out+3.6),y-tall*.45),(b-f*(out+.6),y-tall),(b-f*(out-1.4),y-tall*.45),(b+f*3.2,y-1)],m,tex='metal')
def goggles(d,m,y=20):
    d.tube([(24,y+3),(31,y),(49,y),(56,y+3)],(4,4),'black')
    for x in(32.4,47.6):d.oval(x,y,7.6,6.4,'char');d.oval(x,y,5.4,4.4,m,'metal')
def beard(d,m,kind='full'):
    p=[(26.4,38),(28,45),(33,43.6),(37,43),(40,44),(43,43),(47,43.6),(52,45),(53.6,38),(54,48),(50,56),(44,62),(40,65),(36,62),(30,56),(26,48)]
    mouth=d.mask([(35.6,46.6),(40,45.8),(44.4,46.6),(40,48.6)]);d.shape(p,m,tex='hair',flow=(40,34),cut=mouth)
def veil(d,m,y=40.5):d.shape([(26,y+.4),(33,y-.6),(40,y-2.6),(47,y-.6),(54,y+.4),(53,49),(48,54.6),(40,57.6),(32,54.6),(27,49)],m,'cloth')
def straw(d):
    f=(40,1);d.shape([(-3,24),(10,16),(26,6.6),(40,1),(54,6.6),(70,16),(83,24),(66,28.6),(40,30),(14,28.6)],'rope','straw',flow=f,soft=False,light=1.12);d.shape([(-3,24),(14,28.6),(40,30),(66,28.6),(83,24),(64,25.6),(40,26.6),(16,25.6)],rgb('rope',.6),soft=False,line=False)
def wizard(d,m):
    d.shape([(23.6,18),(29,8),(34,-2),(43,-10),(56,-11),(68,-4),(56,-4),(53,3),(54,10),(56.6,18),(40,22)],m,'cloth')
    d.shape([(4,23),(18,15),(40,12),(62,15),(76,23),(62,25),(40,22.4),(18,25)],m,'cloth');d.tube([(22,16.4),(40,13.6),(58,16.4)],(3.4,3.4),'gold');d.oval(40,13.2,2.8,2.6,'yel')
def beanie(d,m):
    d.shape([(23,26),(22.6,15),(30,5.6),(40,3),(50,5.6),(57.4,15),(57,26),(40,22)],m,'cloth');d.tube([(23.4,24.6),(31,22),(40,21),(49,22),(56.6,24.6)],(6.4,6.4),rgb(m,.84),'cloth')
def closed(d,m,kind,plume):
    """A helmet that hides the whole face: only the light of the eyes comes out."""
    if kind=='knight':
        for j in range(4):d.shape([(40,10),(38+j*3,-4-j),(48+j*5,-9+j*2),(58+j*4,-2+j*5),(64+j*2,12+j*6),(56+j,8+j*3),(48,4)],rgb(plume,1.1-j*.07),tex='hair',flow=(38,8))
    d.shape([(23,36),(22.6,24),(28,12),(40,6.6),(52,12),(57.4,24),(57,36),(56,48),(49,57),(40,60),(31,57),(24,48)],m,'metal')
    d.shape([(24.4,38),(40,41.6),(55.6,38),(54.4,48),(48,56),(40,58.6),(32,56),(25.6,48)],rgb(m,.86),'metal')
    d.shape([(24.6,32),(38,34.4),(40,37),(42,34.4),(55.4,32),(55,37.6),(43,39.6),(40,41.8),(37,39.6),(25,37.6)],(12,9,16),soft=False,line=False)
    d.tube([(40,8),(40,33)],(2.6,2.6),'gold' if kind=='horned' else rgb(m,1.25),'metal')
    for f in(1,-1):
        for j in range(3):d.tube([(40-f*4,46+j*3.2),(40-f*(11-j*1.6),44.6+j*3.2)],(1.2,1.2),(20,16,24),line=False)
        if kind=='horned':d.shape([(40-f*15.6,26),(40-f*24,24),(40-f*31,14),(40-f*32,-2),(40-f*36.5,14),(40-f*30,29),(40-f*21,33.6),(40-f*16,33)],'bone','metal')
    for f in(1,-1):d.oval(40-f*16.6,30,2.6,2.6,rgb(m,1.2),'metal')
def kabuto(d,m):
    """Black iron mask with its teeth, bowl and neck guard of the armour's colour and the golden crest."""
    for j in range(4):
        for f in(lambda p:p,mir):d.shape(f([(25,24+j*7),(17-j*1.6,27+j*7),(10-j*2,36+j*7),(24,33+j*7)]),rgb(m,1-j*.05) if j%2==0 else 'char','metal',soft=False)
    d.shape([(25,26),(25,40),(29,50),(35,57),(40,59),(45,57),(51,50),(55,40),(55,26)],'black','metal');sk=[(27,30),(53,30),(53,38),(46,39),(40,37.6),(34,39),(27,38)];d.shape(sk,(12,9,14),soft=False,line=False)
    d.shape([(36.6,36),(40,33),(43.4,36),(44,43),(40,45),(36,43)],rgb('char',1.1),'metal')
    d.shape([(29.4,51.6),(32,46.4),(40,44.8),(48,46.4),(50.6,51.6),(46,52),(40,50.8),(34,52)],(150,24,34),soft=False)
    for x in(35.6,38.5,41.5,44.4):d.shape([(x-1.25,46),(x+1.25,46),(x+.9,49.4),(x-.9,49.4)],(246,242,230),soft=False,line=False)
    for f in(1,-1):d.shape([(40-f*6.2,46),(40-f*8.4,47),(40-f*8,53)],(250,246,235),soft=False);d.tube([(40-f*3,55),(40-f*8,53.6)],(1,.6),(84,78,88))
    for f in(1,-1):d.tube([(40-f*4,43.6),(40-f*10,43),(40-f*13,39)],(1.8,.8),(70,64,72))
    d.shape([(22,25),(22.6,14),(30,5.6),(40,3),(50,5.6),(57.4,14),(58,25),(40,21)],m,'metal')
    for x in(31,40,49):d.tube([(40+(x-40)*.3,4),(x,20)],(1,1.2),rgb(m,.7),line=False)
    d.shape([(18,28),(24,22),(40,18.6),(56,22),(62,28),(54,28),(40,24.6),(26,28)],'gold','metal')
    for f in(1,-1):d.shape([(40-f*1,20),(40-f*9,15),(40-f*14.6,5),(40-f*13,-9),(40-f*18.6,4),(40-f*13.6,17),(40-f*5,24.6)],'gold','metal')
    d.oval(40,20.6,3.6,3.6,'gold','metal')
def person(q):
    k,i=q[:-1],int(q[-1]);c=LIST[q];W=warped(k,MAIN.get(k,0)).astype(np.float32);d=Draw();h,m=(c.get('hair') or ['bald','hGray']);fem=c.get('fem');helm=c.get('helm')
    face=cv2.GaussianBlur(d.mask(FACE).astype(np.float32),(0,0),3);sk=np.percentile(np.concatenate([W[39*S:43*S,x*S:(x+4)*S].reshape(-1,3) for x in(31,45)]),62,axis=0)
    if k=='rin':sk=rgb('skinB')
    d.sk=np.float32(sk)
    hd=h=='hood'
    if not helm and not hd:back(d,'' if h=='bald' or h=='topknot' and c.get('hat') else h,m,fem)
    clothes(d,c,sk)
    if helm:kabuto(d,c['plate']) if helm=='kabuto' else closed(d,c['plate'],helm,c.get('plume') or 'crim');scarfless=1
    else:
        d.shape(FACE,sk,line=False)
        if not hd:
            for f in(1,-1):d.oval(40-f*14.6,38.6,2.8,4.8,sk*.92)
        # the forehead and the temples keep only skin: the old hair or hat of the painting stays out
        Y,X=np.mgrid[0:T,0:T].astype(np.float32)/S;keep=np.clip((1.06-np.sqrt(((X-40)/12.2)**2+((Y-40.5)/15.2)**2))/.2,0,1)*np.clip((Y-(29.4 if k in('gorr','daigo') else 31 if k=='rin' else 25))/3,0,1)*(np.clip((41-Y)/3,0,1) if k=='rin' else 1);keep=(keep*keep*(3-2*keep))[...,None]
        d.a=d.a*(1-keep)+W*keep;d.skin=np.maximum(d.skin,keep[...,0])
        d.tag=1.
        if c.get('scar'):
            d.tube([(47.6,26),(47,31)],(1.1,1.1),(176,70,66),line=False);d.tube([(46.6,38.5),(45.6,45)],(1.2,.8),(176,70,66),line=False)
        d.tag=0.
        if k=='daigo':veil(d,'black',41.5)
        elif c.get('beard'):beard(d,c['beard'])
        if c.get('mask'):veil(d,c['mask'])
        if hd:hood(d,m,d.mask([(27.6,28),(26.8,38),(28.4,47),(33,54),(40,57),(47,54),(51.6,47),(53.2,38),(52.4,28),(47,22),(40,20),(33,22)]))
        elif h!='bald':cap(d,h,m,fem)
        d.tag=1.
        if c.get('band'):band(d,c['band'])
        if c.get('circlet'):circlet(d,c['circlet'])
        if c.get('horns'):horns(d,c['horns'])
        if c.get('goggles'):goggles(d,c['goggles'])
        d.tag=0.
        if c.get('beanie'):beanie(d,c['beanie'])
        d.tag=.8
        if c.get('earring') and not hd:
            for f in(1,-1):d.oval(40-f*15.4,46,1.8,2.8,c['earring'],'metal')
        d.tag=0.
        if c.get('hat')=='straw':straw(d)
        if c.get('hat')=='wizard':wizard(d,c['hatM'])
        if c.get('shades'):
            d.tube([(25.4,33.6),(54.6,33.6)],(2,2),'black')
            for x in(33.4,46.6):d.shape([(x-6.2,32),(x+6.2,32),(x+5.6,38),(x+1,40),(x-3,40),(x-5.8,37)],(16,14,24))
    return d,W
def light(d):
    """The light of the first portraits: from the upper left, with the far side and the chest falling into shade and less candy in the colours."""
    Y,X=np.mgrid[0:T,0:T].astype(np.float32)/S;k=1.16-.62*np.clip((X-36)/40,0,1)-.4*np.clip((Y-52)/34,0,1);a=d.a*k[...,None];g=a.mean(2,keepdims=True)
    n=cv2.GaussianBlur(np.random.RandomState(3).randn(T,T).astype(np.float32),(0,0),5);n=n/n.std()*.09+cv2.GaussianBlur(np.random.RandomState(4).randn(T,T).astype(np.float32),(0,0),1.2)*.22
    d.a=np.clip((g+(a-g)*.86)*(1+n[...,None]*(d.on[...,None]>.3)),0,255);return d
def sketch(q):
    from beastdoll import BEASTDOLL
    return BEASTDOLL[q[:-1]](q) if q[:-1] in BEASTDOLL else person(q)
STYLE=os.environ.get('STYLE','realistic oil painting, dark fantasy character concept art')
WHO=dict(raiz='forest spirit with a smooth bone mask, black eye sockets with glowing eyes, wooden branches as antlers, animal ears, cloth hood',oni='japanese oni demon warrior, ivory horns on the forehead, big ivory tusks, wild white hair, fierce scowl, bared teeth',zumbo='adorable baby storm dragon cub, big shiny eyes, fluffy cloud tuft, golden horns, long ear fins, rosy cheeks',daigo='samurai wearing a kabuto helmet with golden crest and a black iron menpo face mask with white teeth')
TAN=dict(skinA='warm fair skin',skinB='warm tan skin',skinC='warm dark brown skin')
def wear(c):
    """In words, what has just been drawn: enough for the model to know what it is painting."""
    from looks import COL,HC,HS
    w=lambda m:COL.get(m,m);a=[]
    if c.get('helm') in('horned','knight'):a.append(f"{w(c['plate'])} closed great helm with narrow dark visor, "+('bone horns' if c['helm']=='horned' else f"{w(c.get('plume') or 'crim')} plume"))
    elif c.get('hair') and not c.get('helm') and not c.get('head'):h,m=c['hair'];a.append(f'{w(m)} hood' if h=='hood' else HS[h].format(HC.get(m,w(m))) if h!='bald' else 'bald')
    for k,n in(('beard','beard'),('beanie','knitted beanie'),('band','cloth headband'),('circlet','circlet on the forehead'),('horns','horns'),('mask','cloth mask over nose and mouth'),('earring','earrings'),('scarf','scarf'),('furC','fur collar'),('plate','plate armor'),('jacket','open jacket'),('vest','vest'),('top','clothes'),('trim','collar trim'),('cape','cloak'),('mantle','mantle'),('pauld','shoulder armor'),('pendant','pendant')):
        if c.get(k):a.append(f"{HC.get(c[k],w(c[k]))} {n}")
    if not c.get('head') and not c.get('helm') and c.get('skin') in TAN:a.insert(0,TAN[c['skin']])
    if c.get('hat')=='straw':a.append('wide conical straw hat')
    if c.get('hat')=='wizard':a.append(w(c['hatM'])+' wizard hat')
    if c.get('shades'):a.append('black sunglasses')
    if c.get('goggles'):a.append(w(c['goggles'])+' lens goggles on the forehead')
    return ', '.join(a)
if __name__=='__main__':
    draw='--draw' in sys.argv;ids=[a for a in sys.argv[1:] if a[0]!='-'] or list(LIST);ids=[q for a in ids for q in([a] if a in LIST else [a+str(j) for j in range(5)])]
    os.makedirs(WORK+'/doll',exist_ok=True);os.makedirs(WORK+'/draw',exist_ok=True)
    if not draw:
        import torch;from gen import load;from looks import jobs;from diffusers import StableDiffusionXLImg2ImgPipeline
        p=load();p=StableDiffusionXLImg2ImgPipeline(**p.components);p.set_progress_bar_config(disable=True);J={f"{j['k']}{j['i']}":j for j in jobs()}
    for q in ids:
        d,W=sketch(q);light(d);a=Image.fromarray(d.a.astype(np.uint8));a.save(WORK+f'/draw/{q}.png');np.save(WORK+f'/draw/{q}.npy',(np.stack([d.on,d.skin,d.acc])*255).astype(np.uint8))
        if draw or os.path.exists(WORK+f"/{os.environ.get('OUT','doll')}/{q}.png") and '--again' not in sys.argv:continue
        t=time.time();c=LIST[q];K=float(os.environ.get('STRENGTH',.66));who=J[q]['who'] if q[:-1] not in('raiz','oni','zumbo') and not c.get('helm') else WHO.get(q[:-1],'battle-worn medieval warrior wearing a closed forged steel great helm that hides the face, engraved plates, rivets, scratches')
        im=p('close-up bust portrait, '+STYLE+', '+who+', '+wear(c)+', intricate realistic materials, worn metal, folded fabric, fine hair strands, dramatic side light, deep shadows, plain dark grey background',image=a,strength=K,num_inference_steps=max(6,round(4/K)),guidance_scale=2.0,
            negative_prompt='flat colors, cartoon, vector art, cel shading, simple shapes, photo, plastic, toy, clay, smooth 3d render, anime, deformed, ugly, asymmetrical eyes, hands, weapon, text, nude, blurry, child',generator=torch.Generator().manual_seed(7)).images[0]
        im.save(WORK+f"/{os.environ.get('OUT','doll')}/{q}.png");print(q,round(time.time()-t,1),flush=True)
