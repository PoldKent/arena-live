"""The figure's hair, headgear and clothes drawn already in three-quarter view, over the fighter's own turned face (face34/).
Same materials and brushes as doll.py; what changes is where each piece goes: `F` lays a point of the front view on the turned
face, `O` moves an outline that looks the same from every side and `B` turns the chest. Everything looks to the right, like the figures.
Eyes at (41.5,35) and (51.5,35), chin at 55."""
from doll import *
MAT['dusk']=[260,.5,.31]
A=np.radians(36);CX=36.5
def F(p,R=17.):p=np.float32(p);u=np.clip(p[...,0]-40,-R,R);o=p.copy();o[...,0]=CX+u*np.cos(A)+np.sqrt(R*R-u*u)*np.sin(A);return o
def O(p,dx=-3.5):p=np.float32(p).copy();p[...,0]+=dx;return p
def B(p):p=np.float32(p).copy();u=p[...,0]-40;p[...,0]=40+u*.94+5*np.clip(1-(u/46)**2,0,1);return p
class Turned(Draw):
    """A sheet whose pieces go through the current projection."""
    to=staticmethod(lambda p:p)
    def mask(s,p,soft=True):return super().mask(s.to(np.float32(p)),soft)
    def oval(s,x,y,*a,**k):x,y=s.to(np.float32((x,y)));super().oval(float(x),float(y),*a,**k)
    def tube(s,p,*a,**k):super().tube(s.to(np.float32(p)),*a,**k)
same=lambda p:p
JAW=[(28,27),(28.6,38),(31,46),(36,51.6),(41.6,54.8),(46,55.6),(49.6,54.2),(52.2,49.8),(53.4,43),(53.8,38),(53.2,34),(54,28),(50,18),(42,15),(33,18)]
def face34(k):
    """The turned face of a fighter, both eyes in their place."""
    from matte import face
    im=Image.open(f'{WORK}/face34/{k}.png').convert('RGB').resize((T,T));r=face(im);e0,e1=r[4:6],r[6:8];z=10.*S/np.linalg.norm(e1-e0);t=np.arctan2(*(e1-e0)[::-1])*.6;c,s=np.cos(t)*z,np.sin(t)*z;m=(e0+e1)/2
    z=np.clip(z,.94,1.06);c,s=np.cos(t)*z,np.sin(t)*z;return cv2.warpAffine(np.asarray(im),np.float32([[c,s,46.5*S-c*m[0]-s*m[1]],[-s,c,35.2*S+s*m[0]-c*m[1]]]),(T,T),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
def back34(d,h,m,hat=False):
    H=dict(tex='hair',flow=(34,8))
    if h=='long':
        d.shape([(22,20),(16,32),(13,48),(11,64),(12,78),(20,82),(27,74),(33,60),(56,58),(58,44),(56,26),(40,12)],rgb(m,.72),**H);d.shape([(22,18),(17,32),(14,48),(12,64),(15,78),(22,74),(27,60),(29,44),(31,26)],m,**H)
    if h=='braid':d.shape([(22,20),(18,32),(18.6,44),(23,52),(31,54),(33,30),(40,12)],m,**H)
    if h=='ponytail':d.shape([(24,12),(16,6),(8,12),(4.6,28),(6,46),(10,62),(13.6,52),(14,40),(17,28),(24,20)],m,tex='hair',flow=(24,10));d.oval(22,14.6,3.2,3.4,'red' if m!='hAub' else 'gold')
    if h=='topknot' and not hat:
        d.shape([(26,14),(23.4,8),(24.4,2),(28.4,-4),(33,-1),(36.4,4),(38,10)],m,tex='hair',flow=(32,14));d.oval(31,11.6,5.4,2.2,'red')
def cap34(d,h,m):
    """Hair over the skull. The hairline lies on the turned forehead; the near temple comes down in front of the ear."""
    H=dict(tex='hair',flow=(33,8))
    if h=='topknot':d.shape([(26,42),(21,36),(19.4,26),(22,16),(28.6,10.6),(36.5,9.2),(45,10.8),(51,16),(54,24),(54,30),(52,25.6),(48,21.4),(43,20.4),(38,22),(34.6,26),(33.4,31),(32.6,40),(31,43)],m,tex='hair',flow=(31,8))
    elif h in('braid','ponytail'):d.shape([(27,45),(21,40),(18.6,30),(20.6,18),(27,10.6),(36.5,8.6),(46,10.6),(53,17.4),(55.6,27),(55.4,36),(53.6,32),(52,27),(49.6,31),(46.6,25.6),(43,31),(40,26),(37,31.6),(34.6,29),(33.2,36),(32,46),(29.6,50)],m,**H)
    elif h=='long':d.shape([(24,56),(19.6,42),(18.4,30),(20.6,18),(27,10.6),(36.5,8.6),(46,10.6),(53,17.4),(55.6,28),(55.6,42),(54.4,50),(53.6,38),(52.6,28),(48,21.6),(42,21),(36.6,24),(33.6,31),(32.6,42),(31,56)],m,**H)
def band34(d,m,y=24.4):
    for a in([(20,y+4),(13,y+7),(9,y+15)],[(20,y+4),(11,y+3.6),(4.6,y+9)]):d.tube(a,(3.2,2.6),m,'cloth')
    d.tube([(19.6,y+3.4),(27,y+1.4),(36,y-.4),(46.5,y-.8),(54,y+1.4)],(3.8,3.6),m);d.oval(19.6,y+3.6,3,3,rgb(m,1.12))
def circlet34(d,m,y=22.6):
    p=[(19.8,y+3.6),(27,y+1.4),(36,y-.4),(46.5,y-.8),(54.2,y+1.6)];d.tube(p,(5,5),rgb(m,.42),line=False);d.tube(p,(3.4,3.4),m,'metal');d.oval(46.6,y-1.4,2,3,'sky')
def straw34(d):
    d.shape([(9,25),(17,17),(28,8),(38,1.6),(48,8),(59,17),(67,25),(56,28.6),(38,30),(20,28.6)],'rope','straw',flow=(38,1),soft=False,light=1.12);d.shape([(9,25),(20,28.6),(38,30),(56,28.6),(67,25),(54,26),(38,26.8),(22,26)],rgb('rope',.55),soft=False,line=False)
def wizard34(d,m):
    m=rgb('violet',.82) if m=='night' else m
    d.shape([(21.6,23),(24.6,13),(26,3),(23,-6),(17,-15),(28,-13),(37,-4),(45,8),(51.6,23),(37,26)],m,'cloth')
    d.shape([(4,25),(14,20.6),(36.5,18.6),(58,20.6),(68,25),(57,28.4),(37,30),(16,28.4)],m,'cloth');d.tube([(20.6,20.4),(37,22.4),(52.4,20.4)],(4,4),'gold');d.oval(45,21.8,2.6,2.8,'yel')
def hood34(d,m):
    """Close to the skull, as a coif: the opening looks where the face looks."""
    hole=d.mask([(33.4,30),(32.6,40),(35.6,48.4),(41.4,54),(47,55),(51.4,50.6),(53.8,42),(53.6,31),(50.4,23.6),(44.6,21),(37.6,23.4)]);d.shape([(17,66),(19.6,54),(19,42),(18.4,29),(22,17),(29.6,9.6),(38,7.4),(46.6,10),(53,17.6),(56,29),(56.4,42),(55,52),(59,62),(48,65.6),(32,67)],m,'cloth',cut=hole)
    r=cv2.dilate((hole>.5).astype(np.uint8),np.ones((17,17),np.uint8)).astype(np.float32)*(1-hole);d.put(r,rgb(m,.66))
def helm34(d,m,kind,plume,glow):
    if kind=='knight':
        for j in range(4):d.shape([(39,9),(33,-4+j),(24,-9+j*2),(14,-6+j*3),(7+j,5+j*3),(4.6+j*2,19+j*3),(8+j*2,31+j*2),(13+j*2,20),(20+j,10+j),(30,7+j)],rgb(plume,1.12-j*.08),tex='hair',flow=(38,8))
    d.shape([(21,40),(18.8,29),(20.6,17),(27.6,9),(37,6.4),(46.6,9.6),(53,18),(55,30),(54,42),(49,57),(43,60),(33,57.6),(25,52)],m,'metal')
    d.shape([(30,38.6),(38,40),(47.6,42.6),(55.6,38.6),(55.4,47),(51.4,55),(45.6,59.6),(37,57),(30.6,50)],rgb(m,.9),'metal')
    d.shape([(30.6,31.6),(40,32.4),(48,34.4),(55.6,32),(55.6,37.6),(48,40.4),(39,38),(30.6,36.8)],(12,9,16),soft=False,line=False)
    d.tube([(38,7),(44.6,15),(47.6,24),(48,33)],(2.4,2.4),rgb(m,1.25),'metal');d.oval(26.4,33,2.8,2.8,rgb(m,1.2),'metal')
    for j in range(3):d.tube([(37,46+j*3),(43.6,47.4+j*3)],(1.2,1.2),(20,16,24),line=False)
def fox34(d):
    """Half mask of a fox turned with the head: ears up, snout forward, red marks."""
    w=(246,242,236);r=(196,30,40)
    d.shape([(33.4,21),(31.4,9),(36,12),(41,20)],w,soft=False);d.shape([(34.6,19),(33.2,12.4),(36.4,15),(38.6,19)],r,soft=False,line=False)
    d.shape([(48.6,20),(52.4,8.6),(55.4,13),(55.6,22)],w,soft=False);d.shape([(50.8,18.6),(53,12.6),(54.2,18)],r,soft=False,line=False)
    d.shape([(32,24),(37,20),(46,20.6),(52,19.6),(56,23),(56.4,32),(55.8,37),(56.8,42),(54.4,46.4),(50,47),(44,45),(37,42.6),(32.6,37),(31.4,30)],w)
    d.shape([(51.6,41.8),(55.6,41),(55.4,44.4),(52.6,45.4)],(40,26,34),soft=False,line=False)
    d.shape([(46.8,21),(48.2,26),(49.8,21.4),(48.2,18.8)],r,soft=False,line=False)
    d.shape([(45,28.6),(40,25),(33.6,24.4),(37,28),(43,30.8)],r,soft=False,line=False);d.shape([(50,28.8),(53,25.4),(56,25),(55,28.6),(51.4,30.8)],r,soft=False,line=False)
    d.shape([(47,37),(42,31.8),(34.4,30.4),(36,36),(41,39)],r,soft=False,line=False);d.shape([(49.8,36.6),(52.4,32),(56.4,30.6),(55.8,36.4),(52,38.6)],r,soft=False,line=False)
    d.oval(41.5,35,3.6,2,(26,12,18),line=False);d.oval(52.4,35,2.4,1.9,(26,12,18),line=False)
    for y in(40,42.8):d.tube([(35,y-1.6),(40.6,y+.6)],(1.2,.8),r,line=False)
def person34(q):
    k,c=q[:-1],LIST[q];d=Turned();h,m=c.get('hair') or ['bald','hGray'];helm=c.get('helm');hd=h=='hood';W=None if helm else face34(k);sk=rgb('skinA')
    if W is not None:sk=np.percentile(W[38*S:43*S,37*S:41*S].reshape(-1,3),62,axis=0)
    d.sk=np.float32(sk)
    if not helm and not hd:back34(d,h,m,bool(c.get('hat')))
    d.to=B;clothes(d,dict(c,collar=None,pendant=None,tabard=None,**({'top':'dusk'} if c.get('top')=='night' and c.get('hat') else {})),sk)
    if c.get('scarf') and not c.get('trim'):d.shape([(34,68.4),(46,68.4),(40,76)],c.get('plate') or c.get('top') or 'black',line=False)
    if c.get('trim') and not c.get('plate') and not c.get('scarf'): # the robe closes under its trim, without skin at the sides
        t=c['top'] if c['top']!='night' else 'dusk'
        for f,a in((lambda p:p,[(30.5,57),(33,65),(42,75),(52,86)]),(mir,[(49.5,57),(47,65),(38,75),(28,86)])):d.shape(f([(20,72),(23,61),(30,57),(32.6,64),(36,73)]),t,line=False,light=.92)
        for a in([(49.5,57),(47,65),(38,75),(28,86)],[(30.5,57),(33,65),(42,75),(52,86)]):d.tube(a,(3.6,3.6),c['trim'])
    if c.get('pauld') and c.get('top') and not c.get('plate'):
        d.shape([(25,92),(24,74),(27,62),(40,60),(53,62),(56,74),(55,92)],c['top'],'cloth')
        for f in(1,-1):d.oval(40-f*30,72,12.5,9.5,c['pauld'],'metal',rot=-f*18)
    if c.get('tabard'):d.tag=.8;d.tube([(40,70),(40,92)],(3,3),'gold');d.tube([(33,77),(47,77)],(3,3),'gold');d.tag=0. # his gold on the red tunic
    d.to=same
    if helm:d.shape([(26,46),(54,46),(56,64),(41,70),(26,64)],rgb(c['plate'],.5),line=False);helm34(d,c['plate'],helm,c.get('plume') or 'crim',c['eye']);return d
    d.shape([(28,44),(30,56),(27,64),(41,72),(55,64),(51,56),(50,46)],sk*.86,line=False) if not c.get('trim') and not c.get('scarf') and not hd and not c.get('mantle') else None
    d.shape(JAW,sk,line=False)
    if not hd:d.oval(28.6,38.4,3,5,sk*.96);d.oval(28.8,38.6,1.4,3,sk*.7,line=False)
    Y,X=np.mgrid[0:T,0:T].astype(np.float32)/S;w=np.clip((1.05-np.sqrt(((X-43.6)/10.8)**2+((Y-40.6)/15.2)**2))/.16,0,1)*np.clip((Y-25)/3,0,1);edge=cv2.GaussianBlur(d.mask(JAW).astype(np.float32),(0,0),2);w=(w*w*(3-2*w)*edge)[...,None];d.a=d.a*(1-w)+W*w;d.skin=np.maximum(d.skin,w[...,0])
    d.tag=1.
    if c.get('scar'):d.tube([(52.6,24.6),(52,31.4)],(1.5,1.3),(168,58,54),line=False);d.tube([(51.4,38.6),(50.2,45.4)],(1.4,1),(168,58,54),line=False)
    d.tag=0.
    if hd:hood34(d,m)
    elif h!='bald':cap34(d,h,m)
    if h=='topknot':d.oval(28.6,38.8,2.9,4.8,sk*.98);d.oval(28.9,39,1.3,2.8,sk*.68,line=False)
    d.tag=1.
    if c.get('band'):band34(d,c['band'])
    if c.get('circlet'):circlet34(d,c['circlet'])
    if c.get('fox'):fox34(d)
    if c.get('earring') and not hd:d.oval(28.6,46.6,1.9,2.9,c['earring'],'metal')
    d.tag=.7
    if c.get('hat'):s0=np.mgrid[0:T,0:T][0]<22*S;d.a[s0]=BG;d.on[s0]=0;d.skin[s0]=0 # no hair above the brim
    if c.get('hat')=='straw':straw34(d)
    if c.get('hat')=='wizard':wizard34(d,c['hatM'])
    d.tag=0.
    return d
def beastface(d,k,col,light=None,ref=118,keep=0.,below=60):
    """The turned painting of a beast with the figure's colour."""
    from beastdoll import coat
    from matte import matte
    im=Image.open(f'{WORK}/face34/{k}.png').convert('RGB').resize((T,T));W=np.asarray(im).astype(np.float32);m=np.clip(matte(im)*1.6-.3,0,1)*np.clip((below-np.mgrid[0:T,0:T][0]/S)/3,0,1);m=cv2.GaussianBlur(cv2.morphologyEx(m.astype(np.float32),cv2.MORPH_OPEN,np.ones((21,21),np.uint8)),(0,0),2)
    K=coat(W,col,light,ref,keep);d.a=d.a*(1-m[...,None])+K*m[...,None];d.on=np.maximum(d.on,m);return W
def roca34(q):
    """A boulder for a head, as in the figure: a slab of a brow over two square lights, a jaw of rock, no hair and no ears."""
    c=LIST[q];d=Turned();sk=rgb(c['skin'],1.05);pa=rgb(c['pauld'],1.);k=dict(line=False,soft=False);d.to=B
    d.shape([(-10,92),(-8,74),(4,63),(24,57),(40,58),(56,57),(76,63),(88,74),(90,92)],sk*.8,soft=False);d.shape([(8,92),(12,74),(24,64),(40,66),(56,64),(68,74),(72,92)],sk*.98,soft=False);d.shape([(14,76),(26,66),(38,68),(36,82),(20,86)],sk*1.12,**k)
    for f in(lambda p:p,mir):d.shape(f([(-9,84),(-9,70),(-1,60),(13,57),(23,62),(24,72),(16,81),(3,85)]),pa,soft=False);d.shape(f([(-3,68),(4,62),(13,60),(17,65),(8,70)]),pa*1.2,**k)
    if c.get('mantle'):d.shape([(16,60),(28,55),(40,60),(54,55),(64,60),(58,76),(44,90),(30,88),(20,74)],c['mantle'],'cloth')
    d.to=same
    d.shape([(27,20),(33,14),(44,12),(54,15),(60,23),(61.6,36),(60,47),(54,56),(45,60),(34,58),(26,50),(22.6,38),(23,28)],sk,soft=False)
    d.shape([(27,22),(34,15),(45,13.4),(54,16.6),(58,24),(40,25)],sk*1.18,**k);d.shape([(24.6,45),(32,47),(36,55),(35,58),(27,50)],sk*.84,**k);d.shape([(34,40),(58,40),(58.6,47),(53,55),(45,58.6),(36,55),(32,47)],sk*.94,**k)
    d.shape([(44,37),(49.4,37),(51.6,45),(47,47.4),(42.6,45)],sk*1.12,**k);d.tube([(38.6,52),(44,50.4),(50,50.6),(54.6,51.4)],(.9,.8),sk*.42,line=False)
    d.shape([(25,29),(30,23),(45,24.6),(60.6,23),(63.6,29),(61,34.4),(47,33),(32,36),(25.6,34)],sk*1.16,soft=False);
    for p in([(34,34.6),(46,33),(46,39.6),(35,41)],[(48.6,33),(59.4,34),(58.6,40),(49.2,39.4)]):d.shape(p,sk*.4,**k)
    d.tag=1.
    for x,w in((40.4,4.4),(53.6,3.4)):d.shape([(x-w,35.4),(x+w,34.8),(x+w,38.6),(x-w,39.2)],np.float32(c['eye']),**k)
    if c.get('cracks'):
        f=rgb(c.get('crackMat') or 'orange',1.1)
        for p in([(46,64),(44,70),(48,75),(43,83),(45,92)],[(48,75),(55,79),(54,87)],[(31,17),(34,21),(32,25)],[(28,41),(31,45),(29.6,51)]):d.tube(p,(1.5,.9),f,line=False)
    d.tag=.9
    if c.get('horns'):
        for p in([(31,18),(23,15),(18,6),(19,-6),(12,2),(12,14),(19,23),(27,26)],[(50,15),(57,9),(58,0),(55,-8),(63,0),(64,11),(60,20),(55,23)]):d.shape(p,rgb(c['horns'],1.25)*np.float32([1.3,1.15,1.05]),'metal')
    m=c.get('mossy')
    if m:
        for p in([(24,24),(30,14),(42,9),(54,12),(56,18),(47,17),(41,21),(33,20),(29,27)],[(-6,66),(4,56),(16,55),(24,61),(20,67),(11,63),(4,70)],[(62,62),(70,57),(80,60),(86,68),(76,66),(68,68)]):d.shape(p,rgb(m,1.05),'fur',flow=(40,-10))
    if c.get('circlet'):
        from beastdoll import crown
        crown(d,c['circlet'],(26,22),(43,19),(59,21.6),8,3)
    if c.get('collar'):d.tube([(24,57),(34,63),(48,64),(60,58)],(3.6,3.6),c['collar'],'metal')
    d.tag=0.;return d
def leo34(q):
    c=LIST[q];d=Turned();mane=np.float32({'hSilver':[214,218,226],'black':[46,42,52]}.get(c.get('manM'),[186,88,42]));d.to=B;d.shape(SHO,rgb(c['skin']),'fur',flow=(40,40));d.shape([(12,92),(14,74),(26,64),(40,67),(54,64),(66,74),(68,92)],c.get('plate') or 'gold','metal')
    for f in(1,-1):d.oval(40-f*33,73,12,9.5,c['pauld'],'metal',rot=-f*16)
    d.to=same;d.shape([(36,3),(26,2),(24,8),(13,8),(15,15),(5,18),(11,25),(2,31),(9,36),(2,44),(10,47),(5,56),(13,57),(12,66),(22,64),(27,71),(36,66),(45,70),(52,63),(59,62),(57,53),(62,48),(58,40),(62,33),(57,26),(60,18),(53,14),(52,5),(44,7)],mane,'hair',flow=(40,34),soft=False)
    for s,l in((1.,.72),(.86,.5)):d.shape([(45+(x-45)*s,41+(y-41)*s) for x,y in[(45,14),(36,15),(31,21),(26,24),(27,31),(23,37),(26,43),(24,51),(30,54),(31,61),(38,61),(45,66),(50,60),(56,57),(57,48),(59.6,41),(57,33),(58,25),(52,18)]],mane*l,'hair',flow=(45,38),soft=False,line=False)
    W=np.asarray(Image.open(f'{WORK}/face34/leo.png').convert('RGB').resize((T,T))).astype(np.float32);Y,X=np.mgrid[0:T,0:T].astype(np.float32)/S;m=np.clip((1.1-np.sqrt(((X-45.5)/13.6)**2+((Y-41)/19.6)**2))/.42,0,1)[...,None];d.a=d.a*(1-m)+np.clip(W*np.float32([1.22,1.1,.95]),0,255)*m
    d.tag=.9
    if c.get('circlet'):
        from beastdoll import crown
        crown(d,c['circlet'],(24,22),(42,18.6),(55,22),9,3)
    d.tag=0.;return d
def lobo34(q):
    """Only his own fur on the body: the figure wears nothing above the belt."""
    c=LIST[q];d=Turned();sk=rgb(c['skin']);d.to=B;d.shape([(-6,92),(-5,76),(6,67),(22,61),(40,63),(58,61),(74,67),(85,76),(86,92)],sk*.92,'fur',flow=(40,30));d.shape([(28,92),(27,74),(40,66),(53,74),(54,92)],rgb(c['belly'],.95),'fur',flow=(40,60));d.to=same
    d.shape([(20,26),(10,36),(2,46),(8,49),(1,60),(10,60),(8,70),(20,66),(30,70),(40,66),(50,68),(56,60),(56,48)],rgb(c['belly'],1.1),'fur',flow=(34,34))
    beastface(d,'lobo',c['skin'],c['belly'],ref=118,keep=.25,below=58);d.tag=0.;return d
def oni34(q):
    c=LIST[q];d=Turned();sk=rgb(c['skin'])*1.12;H=dict(tex='hair',flow=(34,16))
    d.shape([(36,9),(26,5),(17,8),(8,6),(11,15),(1,18),(8,26),(-2,34),(7,38),(0,50),(10,50),(8,62),(20,58),(30,50),(34,24)],'hWhite',soft=False,**H)
    d.to=B;clothes(d,c,sk);d.to=same;d.shape([(29,46),(31,57),(28,64),(41,70),(54,64),(51,56),(50,46)],sk*.72,line=False);d.shape(JAW,sk)
    W=np.asarray(Image.open(f'{WORK}/face34/oni.png').convert('RGB').resize((T,T))).astype(np.float32);Y,X=np.mgrid[0:T,0:T].astype(np.float32)/S;w=np.clip((1.02-np.sqrt(((X-43.6)/10.6)**2+((Y-37)/16)**2))/.25,0,1)*np.clip((Y-22)/4,0,1)*.6;g=W.mean(2,keepdims=True);w=w[...,None];d.a=d.a*(1-w)+np.clip(sk*np.clip(g/74,.3,1.5),0,255)*w
    d.shape([(27,41),(21,36),(18.6,28),(20.6,17),(27.6,10),(37,8.2),(47,10.6),(53.4,17.4),(55.4,27),(53,24),(49,19.4),(45,23),(41,19),(37,24),(34,22.6),(32.6,32)],'hWhite',**H)
    d.tag=1.;d.shape([(31,33),(22,24),(15,20),(18,31),(25,41),(31,44)],sk);d.shape([(29,35),(23,28),(19,24.6),(21.6,31),(26.4,38)],sk*.66,line=False)
    d.shape([(35.6,24.6),(33.4,12),(31,2),(26.4,-12),(37.6,-1),(42,11),(43.4,22.6)],'bone','metal');d.shape([(48.6,22.4),(50.4,11),(51.4,1),(50,-13),(56.6,-1),(57,11),(55,23)],rgb('bone',.94),'metal')
    d.shape([(47,33.4),(42,29.6),(34.6,27.4),(35.4,30.6),(41,33.4),(46.6,36)],(26,12,16),soft=False,line=False);d.shape([(49.4,33.2),(52,30),(55.4,28.4),(55,31.4),(52.4,33.8),(49.6,35.6)],(26,12,16),soft=False,line=False)
    for x,r in((41,4.2),(52,3)):d.oval(x,36,r,2.7,(24,10,14),line=False);d.oval(x,36,r-.8,2,np.float32(c['eye']),line=False);d.oval(x+.7,36,.9,1.8,(16,8,10),line=False)
    d.shape([(37,47),(44,45.6),(51,46.6),(52,50),(47,53),(41,52.4),(37.4,50)],(70,12,22))
    for x in(41.4,44,46.6,49):d.shape([(x-1.2,46.2),(x+1.2,46.2),(x+.7,48.8),(x-.7,48.8)],(240,234,220),soft=False,line=False)
    d.shape([(41.4,53),(37,50),(35,44),(35.6,37.4),(38.8,43.6),(41,48)],(250,246,235),'metal');d.shape([(49.4,52.6),(53,49.4),(54.4,43.6),(53.6,38),(51.6,44),(49.4,48)],(238,232,220),'metal')
    d.tag=0.;return d
def raiz34(q):
    c=LIST[q];d=Turned();sk=rgb(c['skin']);an=c.get('antler') or 'tan';hm=c.get('hoodM') or 'forest';d.tag=.8
    for p,w in(([(30,20),(26,13),(18,9.6),(10,8),(5,3)],(6,4.4)),([(19,10),(18,5),(20,1.6)],(4.6,4)),([(11,8.4),(6,10.6),(1.6,10)],(4.4,3.6)),([(26.4,13.6),(28,7.6),(26.6,2)],(4.6,3.8)),([(47,20),(51,13),(58,9.4),(65,7),(68.4,2)],(6,4.2)),([(57,9.8),(57,5),(55,1.6)],(4.4,3.8)),([(64,7.6),(69,9.6),(74,9)],(4.2,3.6))):d.tube(p,w,rgb(an,1.15),'metal')
    d.tag=.5;d.shape([(24,35),(15,26),(4,23),(8,33),(17,41)],sk,'cloth');d.shape([(20,34),(14,29),(8,26.6),(12,33)],sk*.6,line=False);d.shape([(54,33),(60,27),(66,26),(63,33),(56,38)],sk*.85,'cloth');d.tag=0.
    d.to=B;clothes(d,dict(c,sleeve='wide',cape=c['robe'],trim=None),sk);d.to=same
    d.shape([(17,66),(18,50),(17.6,31),(22,19.6),(30,13.4),(38,11.8),(47,13.6),(54,19.6),(57.4,30),(57.4,44),(56,60),(46,65),(30,66)],rgb(hm,1.15),'cloth');d.shape([(33,30),(33,46),(37,57),(44,61),(51,58),(55.6,46),(56,30),(51.6,20),(44,16.6),(36.6,20)],rgb(hm,.42),line=False)
    d.tag=.9;d.shape([(35.6,31),(35.4,40),(38.4,47),(41,55),(45,60),(49.4,60),(52,55),(54,47),(56,39),(55.8,31),(52.4,22.6),(45.6,18.6),(38.8,22.4)],'bone','metal',light=1.02)
    d.shape([(47,22),(49,31),(50.4,44),(50.6,57),(54,47),(56,39),(55.8,31),(52.4,22.6)],rgb('bone',.86),line=False)
    d.shape([(46.4,36.6),(45,31.6),(41,30),(37.4,32.6),(37.8,38.6),(42.6,40)],(18,12,20));d.shape([(50.8,36.4),(51.4,31.6),(53.6,30.4),(55.6,33),(55,38),(52.6,39.4)],(18,12,20))
    d.oval(42,35,2.7,2.4,np.float32(c['eye']),line=False);d.oval(53.4,35,1.7,2.2,np.float32(c['eye']),line=False)
    d.oval(47.4,55,.9,1.7,(40,28,30),line=False);d.oval(50.4,54.8,.8,1.6,(40,28,30),line=False);d.tag=0.
    d.to=B
    for f in(lambda p:p,mir):d.shape(f([(6,72),(9,62),(18,58),(28,59),(33,65),(28,68),(24,74),(18,69),(12,76)]),rgb(c['mossy'],1.1),'fur',flow=(24,50))
    d.to=same;return d
def zumbo34(q):
    c=LIST[q];d=Turned();sk=rgb(c['skin'],1.08);cr=rgb(c.get('crest') or 'yel');cl=c.get('cloud') or 'white';ho=c.get('horn') or 'gold';be=c['belly'];ch=c.get('cheek') or 'pink'
    d.tag=.8;d.tube([(30,77),(19,79),(11,75),(9,66)],(8.4,6.4),sk)
    for x,y,r in((9,59,7),(3,55,5),(15,55,5),(9,50.6,5),(3,63,4.6),(15,63,4.6)):d.oval(x,y,r,r*.92,cl,'fur',flow=(x,y-8))
    d.shape([(11,51),(4.6,60),(9,60),(6,68),(14.8,57.4),(10.4,57.4),(14,51)],c.get('spark') or 'yel',soft=False);d.tag=0.
    d.oval(40,73,18,22,sk);d.oval(46,77,10,19,be)
    n=lambda u,v,z:(np.array(u)*(1-z)+np.array(v)*z)
    for (a,b,t,w),e in((((57,30),(63,20),(68,8),10),.94),(((23,31),(14,20),(4,8),14),1),(((23,42),(14,40),(4,35),9),1)):
        d.tube([a,b,t],(w,2.4),sk*e);d.tag=.7;d.tube([n(a,b,.7),b,t],(w*.7,2.4),cr);d.tube([a,n(a,b,.75)],(w*.42,w*.3),cr*.82,line=False);d.tag=0.
    d.shape([(17.6,38),(17.6,28),(24,19.6),(37,16),(50,18.6),(58,27),(59,37),(58.6,46),(53,53),(44,55.4),(32,53.6),(22,47.6)],sk,light=1.05);d.tag=1.
    d.shape([(26.4,24),(23,15),(19,4),(31,11),(34.6,20)],ho,'metal');d.shape([(51,20.6),(53,12),(58,4),(59.6,14),(57,24)],ho,'metal')
    for x,y,r in((38,15.4,4.8),(48,15.8,4.4),(43.4,11.6,6),(43,18,4.6)):d.oval(x,y,r,r*.9,cl,'fur',flow=(x,y-8))
    d.tag=.8;d.shape([(38,46),(40,41.4),(48,39.6),(55.6,41),(59,45.6),(56,51.4),(49,53),(41,51.4)],be,line=False);d.shape([(48.6,40.8),(54,40.8),(51.6,44)],(34,22,40));d.tube([(45,46.4),(48,48.6),(51.4,46.6),(54,48.4),(56.4,46)],(1,1),(58,28,44),line=False);d.oval(29.4,44.6,3.6,2.3,ch,line=False)
    e=np.float32([244,190,50])
    for x,r in((38.4,5.6),(54,3.7)):d.oval(x,34.6,r,6.5,(24,18,40));d.oval(x,37,r-1.3,3.9,e,line=False);d.oval(x+.5,35.4,r*.5,4,(18,12,28),line=False);d.oval(x-r*.3,31.6,r*.36,2.1,(255,255,255),line=False);d.oval(x+r*.36,38.2,.9,.9,(255,255,255),line=False)
    if c.get('collar') or c.get('saddle'):d.tube([(24,55),(40,60),(54,55)],(4.4,4.4),c.get('collar') or c['saddle']);d.oval(46,61,2.6,2.6,'gold','metal')
    d.tag=0.;return d
BEAST34=dict(roca=roca34,leo=leo34,lobo=lobo34,oni=oni34,raiz=raiz34,zumbo=zumbo34)
def drawing(q):return BEAST34.get(q[:-1],person34)(q)
def shade(d):
    """One light for everybody, from the upper left; milder than in the front view so that the figure's colours stay."""
    Y,X=np.mgrid[0:T,0:T].astype(np.float32)/S;d.a=np.clip(d.a*(1.1-.3*np.clip((X-44)/36,0,1)-.22*np.clip((Y-56)/34,0,1))[...,None],0,255);return d
if __name__=='__main__': # quarter.py kenji3 zumbo
    ids=[q for a in sys.argv[1:] for q in([a] if a in LIST else [a+str(j) for j in range(5)])] or list(LIST);os.makedirs(WORK+'/draw34',exist_ok=True)
    for q in ids:
        d=shade(drawing(q));Image.fromarray(d.a.astype(np.uint8)).save(f'{WORK}/draw34/{q}.png');np.save(f'{WORK}/draw34/{q}.npy',(np.stack([d.on,d.skin,d.acc])*255).astype(np.uint8))
