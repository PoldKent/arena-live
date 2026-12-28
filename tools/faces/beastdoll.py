"""The seven that are not people: the wolf, the raven, the golem and the lion keep their painting and take the figure's colours and
accessories; Onimaru gets his ivory horns and tusks; Raiz and Zumbo are drawn whole, piece by piece like their figures."""
from doll import *
def coat(W,col,light=None,ref=118,keep=0.):
    """The painting's light with another colour; what is almost white in it takes the second colour."""
    g=W.mean(2,keepdims=True);o=rgb(col)*np.clip(g/ref,.12,1.75)
    if light:t=np.clip((g-150)/50,0,1);o=o*(1-t)+rgb(light)*np.clip(g/205,.5,1.1)*t
    return np.clip(o*(1-keep)+W*keep,0,255)
def on(d,W,m):
    m=cv2.GaussianBlur(m.astype(np.float32),(0,0),2);d.a=d.a*(1-m[...,None])+W*m[...,None];d.on=np.maximum(d.on,m)
def look(d,x,y,c,r=2.3):d.oval(x,y,r+.9,r+.5,(20,14,18));d.oval(x,y,r,r,np.float32(c),line=False);d.oval(x,y,r*.42,r*.62,(12,8,12),line=False);d.oval(x-.8,y-.9,.6,.6,(255,255,255),line=False)
def crown(d,m,a,b,c,tall=6,n=3):
    """A band through three points, with its spikes."""
    for t in np.linspace(.22,.78,n):
        p=(1-t)**2*np.array(a)+2*t*(1-t)*(2*np.array(b)-(np.array(a)+np.array(c))/2)+t*t*np.array(c);d.shape([(p[0]-2.6,p[1]),(p[0],p[1]-tall-1),(p[0]+2.6,p[1])],m,'metal',soft=False)
    d.tube([a,b,c],(4,4),m,'metal');d.oval(b[0],b[1],1.8,2,'sky')
def shoulders(d,c,sk):clothes(d,c,sk)
def lobo(q):
    from front import source,matte
    c=LIST[q];W=warped('lobo',0).astype(np.float32);d=Draw();sk=rgb(c['skin']);al=silhouette('lobo',0)
    for p in([(-4,92),(0,72),(12,60),(30,54),(52,58),(66,68),(74,92)],):d.shape(p,c['skin'],'fur',flow=(40,20))
    head=al*(1-np.clip((np.mgrid[0:T,0:T][0]/S-(56+.0*np.mgrid[0:T,0:T][1]))/4,0,1));K=coat(W,c['skin'],c['belly'],ref=dict(hWhite=150,sand=120).get(c['skin'],104));no=d.mask([(46,46),(51,44.6),(56,46),(55.6,50.6),(51,51.6),(47,50.6)]);K=K*(1-no[...,None])+W*no[...,None]*.8
    d.shape([(6,60),(9,47),(20,42),(34,56),(48,62),(60,56),(65,68),(56,76),(40,72),(24,74),(10,70)],'wolfL' if c['skin']!='hWhite' else 'frost','fur',flow=(34,34))
    on(d,K,head)
    for x in(37.6,51.4):look(d,x,34.2,c['eye'],2.1)
    d.tag=.9
    if c.get('band'):
        d.tube([(17,30),(26,25.5),(42,23),(55,25),(59,28)],(5.4,5.4),rgb(c['band'],1.45))
        for a in([(17,30),(9,34),(5,43)],[(17,30),(7,29),(1,33)]):d.tube(a,(3.6,2.6),rgb(c['band'],1.4),'cloth')
    d.tag=0.
    if c.get('scarf'):d.shape([(8,52),(20,58),(36,64),(50,61),(60,55),(63,64),(52,71),(36,74),(18,69),(7,62)],c['scarf'],'cloth');d.shape([(14,64),(24,68),(20,84),(8,86)],c['scarf'],'cloth')
    d.tag=.9
    if c.get('collar'):d.tube([(12,61),(26,68),(40,70),(52,66),(60,60)],(5,5),c['collar'],'metal')
    d.tag=0.
    if c.get('mantle'):d.shape([(0,84),(3,68),(14,62),(28,68),(44,71),(58,64),(68,70),(74,84),(56,84),(38,82),(18,86)],c['mantle'],'cloth')
    return d,None
_a={}
def silhouette(k,i):
    from front import source,geometry,matte
    if (k,i) not in _a:
        from paths import WORK
        im=source(f'{k}{i}');ex,ey,u,_=geometry(k,i,im);z=S/u;f=640/im.width
        ref={'cuervo':'base/cuervo-0','leo':'base/leo-31','roca':'base/roca-32'}.get(k);m=matte(Image.open(WORK+f'/{ref}.png').convert('RGB') if ref else im);m=cv2.resize(m,(640,640));_a[k,i]=np.clip(cv2.warpAffine(m,np.float32([[z,0,40*S-ex*z],[0,z,35*S-ey*z]]),(T,T),borderMode=cv2.BORDER_REPLICATE)*1.6-.3,0,1)
    return _a[k,i]
def cuervo(q):
    c=LIST[q];W=warped('cuervo',0).astype(np.float32);d=Draw();yy,xx=np.mgrid[0:T,0:T]/S;d.shape([(-8,92),(-4,74),(6,62),(22,55),(48,57),(62,66),(72,78),(76,92)],c.get('cape') or c['top'],'cloth');d.shape([(8,92),(12,72),(26,62),(48,62),(58,74),(60,92)],c['top'],'fur',flow=(34,40))
    if c.get('vest'):d.shape([(4,92),(8,70),(24,61),(28,76),(26,92)],c['vest'],'cloth');d.shape([(48,60),(60,72),(66,92),(50,92)],c['vest'],'cloth')
    al=silhouette('cuervo',0)*(1-np.clip((yy-(58+(xx-20)*.28))/4,0,1))*(1-np.clip((yy-44)/3,0,1)*np.clip((14-xx)/3,0,1));dark=c['skin'] in('crow','dpurp');K=coat(W,c['skin'],None,ref=dict(crow=40,dpurp=42,slate=36,white=62)[c['skin']]);K=np.minimum(K,255)
    if c['skin']=='white':K=np.clip(K*.55+118*np.array([.98,1,1.05]),0,255)
    beak=d.mask([(39.4,41),(47,36),(49.6,32),(55,33),(61,39),(64.6,48),(64,55),(61,50),(54,46.4),(46,44)]).astype(np.float32);K=K*(1-beak[...,None])+np.clip(W*1.12,0,255)*beak[...,None];on(d,K,al)
    look(d,38.6,34.6,c['eye'],2.4)
    d.tag=.9
    if c.get('band'):
        d.tube([(16,30),(27,27),(41,25.6),(53.6,29)],(4.2,4.2),c['band'])
        for a in([(16,30),(8,36),(4,45)],[(16,30),(6,31),(0,37)]):d.tube(a,(3.2,2.4),c['band'],'cloth')
    d.tag=.9
    if c.get('circlet'):crown(d,c['circlet'],(18,24),(37,20.4),(52.6,25.6),8,4)
    d.tag=.9
    if c.get('earring'):d.oval(27,45,2,2.8,c['earring'],'metal')
    d.tag=0.
    if c.get('mantle'):d.shape([(-2,84),(2,68),(14,60),(28,66),(44,69),(56,68),(66,76),(70,86),(48,84),(24,86)],c['mantle'],'metal')
    d.tag=.9
    if c.get('collar'):d.tube([(11,59),(26,66),(42,69),(53,66)],(5,5),c['collar'],'metal')
    d.tag=0.
    if c.get('scarf'):d.shape([(9,54),(22,60),(38,64),(53,62),(55,69),(42,74),(24,71),(8,64)],c['scarf'],'cloth');d.shape([(10,60),(20,66),(12,82),(0,86)],c['scarf'],'cloth')
    d.tag=.9
    if c.get('pendant'):d.oval(44,74,3,3,c['pendant'],'metal')
    return d,None
def roca(q):
    i=int(q[-1]);c=LIST[q];W=warped('roca',i).astype(np.float32);d=Draw();K=np.clip(W*.45+coat(W,c['skin'],ref=[112,112,70,150,135][i])*.62,0,255);on(d,K,np.maximum(silhouette('roca',i),d.mask([(-9,90),(-7,68),(2,62),(18,45),(25,52),(31,60),(49,60),(55,52),(62,45),(78,62),(87,68),(89,90)],False)))
    for x in(33.4,46.6):d.oval(x,34.8,3.6,1.9,(16,12,14));d.oval(x,34.8,2.9,1.4,np.float32(c['eye']),line=False)
    if c.get('mossy'):
        m=c['mossy'];d.shape([(25,24),(24,17),(29,11),(37,8.6),(46,9.4),(53,15),(55,22),(50,20),(47,24),(43,19),(38,22),(34,18),(30,25)],m,'fur',flow=(40,4))
        for f in(lambda p:p,mir):d.shape(f([(2,66),(6,58),(14,55),(22,58),(24,63),(18,64),(14,69),(9,64)]),m,'fur',flow=(14,50))
    d.tag=0.
    if c.get('horns'):
        for f in(1,-1):d.shape([(40-f*8,17),(40-f*17,9),(40-f*17.6,-3),(40-f*13.4,-12),(40-f*22,-4),(40-f*23,11),(40-f*15,24)],rgb(c['horns'],1.35),'metal')
    d.tag=0.
    if c.get('mantle'):d.shape([(-4,84),(-1,66),(12,58),(27,60),(40,67),(53,60),(68,58),(81,66),(84,84),(60,88),(40,83),(20,88)],c['mantle'],'cloth')
    d.tag=.9
    if c.get('collar'):d.tube([(25,59),(40,67),(55,59)],(5,5),c['collar'],'metal')
    d.tag=.9
    if c.get('circlet'):crown(d,c['circlet'],(24.6,23),(40,20),(55.4,23),9,3)
    return d,None
def leo(q):
    i=int(q[-1]);c=LIST[q];W=warped('leo',i).astype(np.float32);d=Draw();K=W if i in(0,1,4) else np.clip(W*(1.2 if i==2 else 1),0,255);on(d,K,silhouette('leo',i))
    if not c.get('plate'):
        d.shape([(20,80),(22,73),(40,70),(58,73),(60,80)],c['skin'],'fur',flow=(40,60))
        for f in(lambda p:p,mir):d.tube(f([(16,70),(28,78),(38,88)]),(3.4,3.4),c['straps'])
    for f in(1,-1):d.oval(40-f*34,70,9,10,c['pauld'],'metal',rot=-f*14)
    for x in(33.2,46.8):look(d,x,35,c['eye'],1.9)
    d.tag=0.
    if c.get('mantle'):d.shape([(-4,90),(0,76),(14,70),(28,75),(40,78),(52,75),(66,70),(80,76),(84,90)],c['mantle'],'cloth')
    d.tag=.9
    if c.get('circlet'):crown(d,c['circlet'],(23,22),(40,18),(57,22),9,3)
    return d,None
def oni(q):
    i=int(q[-1]);c=LIST[q];W=warped('oni',i).astype(np.float32);d=Draw();sk=rgb(c['skin'])*(1.5 if c['skin']=='char' else 1.05);H=dict(tex='hair',flow=(40,16))
    for f in(lambda p:p,mir):d.shape(f([(34,8),(22,8),(12,16),(3,18),(11,25),(1,33),(11,38),(3,50),(13,51),(8,66),(20,62),(28,52),(28,24)]),'hWhite',soft=False,**H)
    clothes(d,c,sk);d.shape([(25.6,28),(25.6,40),(28,49),(34,56),(40,58),(46,56),(52,49),(54.4,40),(54.4,28),(49,18),(40,14.6),(31,18)],sk)
    for f in(lambda p:p,mir):d.shape(f([(26.6,34),(17,26),(20,37),(26.6,44)]),sk)
    Y,X=np.mgrid[0:T,0:T].astype(np.float32)/S;k=np.clip((1.05-np.sqrt(((X-40)/12.6)**2+((Y-36)/17)**2))/.25,0,1)*np.clip((Y-20)/4,0,1);k*=.75
    d.a=d.a*(1-k[...,None])+np.clip(W*(1.5 if c['skin']=='char' else 1.25),0,255)*k[...,None]
    d.shape([(24,32),(22.6,22),(28,12),(40,8.6),(52,12),(57.4,22),(56,32),(53,25),(48,20),(44,23),(40,19),(36,23),(32,20),(27,25)],'hWhite',**H)
    for f in(1,-1):
        d.shape([(40-f*5.4,24),(40-f*10,10),(40-f*10.4,-7),(40-f*14.6,8),(40-f*13.4,24)],'bone','metal');d.shape([(40-f*2,31.6),(40-f*8,28.4),(40-f*14,27.4),(40-f*13,30),(40-f*7,32.6),(40-f*2,34)],(30,16,20),soft=False,line=False)
        d.oval(40-f*6.6,35,3.7,2.2,(24,12,16));d.oval(40-f*6.6,35,3,1.6,np.float32(c['eye']),line=False);d.oval(40-f*6.6,35,.9,1.5,(16,8,10),line=False)
    d.shape([(31,46),(40,44.4),(49,46),(47.4,51),(40,52),(32.6,51)],(74,14,26))
    for x in(35.6,38.5,41.5,44.4):d.shape([(x-1.3,45.4),(x+1.3,45.4),(x+.8,48),(x-.8,48)],(240,234,220),soft=False,line=False)
    for f in(1,-1):d.shape([(40-f*5.6,51),(40-f*8,42),(40-f*9.6,37.6),(40-f*11,44),(40-f*10,51)],(250,246,235),'metal')
    return d,None
def raiz(q):
    c=LIST[q];d=Draw();sk=rgb(c['skin']);an=c.get('antler') or 'tan';hm=c.get('hoodM') or 'forest'
    for f in(lambda p:p,mir):
        d.tube(f([(32,16),(26,9),(17,6),(11,-3),(9,-12)]),(4.4,2),an,'metal');d.tube(f([(18,6.4),(9,7),(3,2)]),(2.8,1.6),an);d.tube(f([(25,8.4),(25,1),(21,-7)]),(3,1.6),an);d.tube(f([(12.6,-1),(5,-4),(2,-11)]),(2.4,1.4),an);d.tube(f([(28.6,12),(33,5),(32,-3)]),(2.6,1.4),an)
    for f in(1,-1):d.shape([(40-f*15,34),(40-f*23,24),(40-f*33,22),(40-f*30,31),(40-f*21,38)],sk,'cloth');d.shape([(40-f*18,33),(40-f*24,27.6),(40-f*30,25.6),(40-f*26,31.4)],sk*.6,line=False)
    clothes(d,dict(c,sleeve='wide',cape=c['robe']),sk);d.shape([(20,64),(20.6,44),(20.6,28),(25,15),(33,8.6),(40,7),(47,8.6),(55,15),(59.4,28),(59.4,44),(60,64),(48,62),(40,65),(32,62)],hm,'cloth')
    d.shape([(26,30),(26.6,46),(32,58),(40,61),(48,58),(53.4,46),(54,30),(49,17),(40,13),(31,17)],rgb(hm,.45),line=False)
    d.shape([(28,32),(28.6,40),(32.6,47),(34.6,55),(37,59.6),(40,60.6),(43,59.6),(45.4,55),(47.4,47),(51.4,40),(52,32),(48.6,20),(40,15.4),(31.4,20)],'bone','metal',light=.98)
    for f in(1,-1):
        d.shape([(40-f*2.6,36),(40-f*4,31.6),(40-f*8.4,30.4),(40-f*11,33.4),(40-f*9.6,38.6),(40-f*5,39.6)],(22,14,22));d.oval(40-f*6.8,35,2.3,2.1,np.float32(c['eye']),line=False);d.oval(40-f*7.4,34.4,.7,.7,(255,255,255),line=False);d.oval(40-f*2.2,54,1,1.8,(40,28,30),line=False);d.tube([(40-f*2.4,41),(40-f*3.2,50)],(.9,.6),rgb('bone',.72),line=False)
    d.tube([(40,17),(40,27)],(.8,.6),rgb('bone',.7),line=False);m=c['mossy']
    for f in(lambda p:p,mir):d.shape(f([(6,72),(9,62),(18,58),(28,59),(33,65),(28,68),(24,74),(18,69),(12,76)]),m,'fur',flow=(24,50))
    d.tag=0.
    if c.get('scarf'):d.shape([(22,60),(32,63.6),(40,65),(48,63.6),(58,60),(59,67),(48,71.6),(40,73),(32,71.6),(21,67)],c['scarf'],'cloth')
    d.tag=0.
    if c.get('mantle'):d.shape([(2,84),(6,71),(20,65),(40,71),(60,65),(74,71),(78,84),(58,86),(40,82),(22,86)],c['mantle'],'fur',flow=(40,50))
    d.tag=.9
    if c.get('collar'):d.tube([(25,62),(40,69),(55,62)],(4.4,4.4),c['collar'],'metal')
    return d,None
def zumbo(q):
    c=LIST[q];d=Draw();sk=rgb(c['skin'],1.08);cr=c.get('crest') or 'yel';cl=c.get('cloud') or 'white';ho=c.get('horn') or 'gold';be=c['belly'];ch=c.get('cheek') or 'pink'
    d.tube([(52,84),(66,80),(70,66),(69,56)],(8,6),sk);K=[(69,50,7),(63,46,5),(75,46,5.4),(69,41,5.6),(64,53,4.4),(75,53,4.6)]
    for x,y,r in K:d.oval(x,y,r,r*.92,cl,'fur',flow=(x,y-8))
    d.shape([(70,42),(65,50),(69,50),(66,57),(74,47.6),(70,47.6),(73,42)],c.get('spark') or 'yel',soft=False)
    d.oval(40,72,20,22,sk);d.oval(40,77,12,19,be)
    for f in(1,-1):
        for (a,b,t,w) in(((40-f*17,32),(40-f*27,20),(40-f*38,7),14),((40-f*18,42),(40-f*28,41),(40-f*36,39),9)):
            d.tube([a,b,t],(w,2.4),sk);n=lambda u,v,z:(np.array(u)*(1-z)+np.array(v)*z)
            d.tube([n(a,b,.86),b,t],(w*.66,2.2),cr);d.tube([a,n(a,b,.75)],(w*.42,w*.3),rgb(cr,.82),line=False)
    d.shape([(20,38),(20,28),(26,20),(40,16.4),(54,20),(60,28),(60,38),(56,47),(48,53.6),(40,55),(32,53.6),(24,47)],sk,light=1.05)
    for f in(1,-1):d.shape([(40-f*9,21),(40-f*13,14),(40-f*14,6),(40-f*18,14),(40-f*15,24)],ho,'metal')
    for x,y,r in((34.6,16,4.6),(45.4,16,4.6),(40,12,6.2),(40,18.4,4.6)):d.oval(x,y,r,r*.9,cl,'fur',flow=(x,y-8))
    d.shape([(30.6,46),(33,41),(40,39.6),(47,41),(49.4,46),(46,51.6),(40,53),(34,51.6)],be,line=False);d.shape([(37.6,41),(42.4,41),(40,44)],(34,22,40));d.tube([(35.4,46.4),(38,48.4),(40,46.6),(42,48.4),(44.6,46.4)],(1,1),(58,28,44),line=False)
    for f in(1,-1):
        d.oval(40-f*16,43.6,3.6,2.3,ch,line=False);x=40-f*9.6;d.oval(x,34.6,5.4,6.4,(24,18,40));d.oval(x,36.8,4,3.9,(236,176,40),line=False);d.oval(x,35.4,2.6,3.9,(18,12,28),line=False);d.oval(x-1.7,31.8,1.9,2.1,(255,255,255),line=False);d.oval(x+1.8,38,1,1,(255,255,255),line=False)
    if c.get('collar') or c.get('saddle'):d.tube([(27,55),(40,60),(53,55)],(4.4,4.4),c.get('collar') or c['saddle']);d.oval(40,62,2.6,2.6,'gold','metal')
    return d,None
BEASTDOLL=dict(lobo=lobo,cuervo=cuervo,roca=roca,leo=leo,oni=oni,raiz=raiz,zumbo=zumbo)
