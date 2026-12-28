"""The portraits, each one a single painting in three-quarter view: head, neck, shoulders and clothes come out together.
Three things tell the model what to paint: the words taken from the figure (`say`), a blurred sketch with the figure's colours
(`guide`: doll.py's or beastdoll.py's drawing, turned to the right) and the fighter's approved face (IP-Adapter). Nothing is pasted
or drawn over the result. A painting that isn't good is thrown away and painted again with another seed.
fresh.py kenji3:5,6 mara:1 volta0:2:GUIDE=.75 -> new/kenji3-5.png, new/mara0-1.png ... new/mara4-1.png"""
import os,sys,time,numpy as np
from PIL import Image,ImageFilter
from paths import WORK
from looks import COL,HC
from doll import LIST,MAIN
WHO=dict(kai='handsome young adult japanese man, clean shaven, blue eyes',mara='beautiful adult woman, brown eyes',bruno='dignified old master man, wrinkles, brown skin',lobo='noble wolf warrior, realistic wolf head',
 rin='adult ninja man, sharp light blue eyes',kitsu='adult japanese woman',seki='handsome japanese ronin man in his thirties, thin moustache and goatee',cuervo='raven bird warrior, realistic raven head',
 gorr='rugged adult viking warrior man',petra='beautiful strong adult woman, dark brown skin',ulf='rugged nordic man, blue eyes',roca='stone golem warrior made of rough carved boulders, faceted rock head with a heavy brow slab and two rectangular glowing eyes, no hair, no ears',
 volta='beautiful adult woman, blue eyes',brasa='handsome adult dark skin man, amber eyes',escarcha='beautiful adult woman, pale skin, ice blue eyes',zumbo='adorable living baby storm dragon animal, smooth scales',
 silva='handsome woodland ranger man, green eyes, human ears',selene='beautiful adult sorceress woman, violet eyes',ceniza='beautiful adult woman, dark brown skin, amber eyes',raiz='mysterious forest spirit',
 kenji='handsome japanese samurai man, moustache, short goatee',hana='elegant adult japanese woman',daigo='fierce japanese samurai man',oni='fierce japanese oni demon warrior',
 aurelio='handsome noble man, clean shaven, blue eyes',elena='beautiful adult woman, green eyes',bastion='medieval knight',leo='noble lion warrior, realistic lion head')
HAIR=dict(spiky='wild spiky {} hair',spikyS='short tousled spiky {} hair',braid='{} hair gathered at the nape, full bangs',ponytail='{} hair in a high ponytail',long='long loose {} hair',topknot='{} hair in a high topknot',mohawk='tall spiked {} mohawk crest, bald shaved sides of the head',short='short {} hair')
SKIN=dict(wolf='grey',hWhite='snow white',rust='rust red',char='charcoal black',sand='golden sand',crow='glossy black',white='snow white',slate='slate blue grey',dpurp='dark purple',stone='grey',rockMoss='mossy green',basalt='dark brown basalt',ice='pale blue ice',liz='sky blue',green='green',night='dark indigo',bronze='golden bronze',oni='vivid red',blue='deep blue',jade='jade green',lion='golden tawny')
EXTRA=dict(silva1='',roca2='',volta0='',brasa3='')
GLOW=lambda e:'red' if e[0]>200 and e[1]<120 else 'pink' if e[0]>240 and e[2]>200 and e[1]<200 else 'violet' if e[0]>180 and e[2]>220 and e[1]<180 else 'white' if min(e)>230 else 'yellow' if e[0]>200 and e[1]>200 else 'orange' if e[0]>200 else 'green' if e[1]>e[2] else 'blue'
def say(q):
    """What the figure is and wears, the head first: only some forty words reach the model."""
    k,c=q[:-1],LIST[q];w=lambda m:HC.get(m) or COL.get(m,m);a=[WHO[k]];sk=SKIN.get(c['skin'],'');h=c.get('hair') or ['bald',''];eye=GLOW(c['eye']);A=a.append
    if k=='lobo':a[0]+=f", {sk} fur, {w(c['belly'])} muzzle, {eye} eyes"
    if k=='leo':a[0]+=f", {sk} fur, thick {['reddish orange','silver white','reddish orange','black','reddish orange'][int(q[-1])]} mane, {eye} eyes"
    if k=='cuervo':a[0]+=f', {sk} feathers, golden beak, {eye} eyes'
    if k=='roca':a[0]+=f", {sk} rock, glowing {eye} eyes, glowing {w(c.get('crackMat') or 'orange') if c.get('crackMat')!='fire' else 'orange lava'} cracks"
    if k=='oni':a[0]+=f', {sk} skin, two tall ivory horns on the forehead, two big curved white tusks rising from the lower lip, glowing {eye} eyes, wild white hair swept back, clean shaven, snarling'
    if k=='zumbo':a[0]+=f", {sk} skin, big golden eyes, two small {'ivory' if c.get('horn')=='bone' else 'golden'} horns, long ear fins with {w(c['crest'])} tips, fluffy {w(c['cloud'])} cloud tuft on the head, {w(c['belly'])} muzzle and belly, rosy cheeks"
    if k=='raiz':a[0]+=f", smooth plain long pale ivory bone mask without mouth, two round eye holes glowing {eye}, {w(c.get('hoodM') or 'forest')} hood over the head, two {w(c.get('antler') or 'wood')} branches like antlers, deer ears"
    H=c.get('helm')
    if H=='kabuto':a=[f"samurai wearing a {w(c['plate'])} kabuto helmet with a golden crescent crest and a forged dark iron menpo mask with ridges, glowing gold eyes and white metal fangs that hides the whole face"];A=a.append
    elif H:a=[f"warrior wearing a fully closed {w(c['plate'])} great helm that hides the whole face, narrow black visor slit with {eye} glowing eyes",'two ivory bull horns on the helmet' if H=='horned' else f"{w(c.get('plume') or 'crim')} feather plume falling behind the helmet"];A=a.append
    elif not c.get('head') and k!='zumbo':
        if h[0]=='hood':A(f"{'chainmail' if h[1]=='steel' else w(h[1])+' cloth'} hood over the head")
        elif k=='kai':A('big black hair standing straight up in tall thick spikes'+(' out of an olive green knitted headband' if c.get('beanie') else ''))
        elif h[0]!='bald':A(HAIR[h[0]].format(w(h[1])))
        else:A('bald head')
    if c.get('hat')=='straw':A('pointed conical asian straw hat')
    if c.get('hat')=='wizard':A(f"pointed {'purple' if c['hatM']=='night' else w(c['hatM'])} wizard hat with a gold band")
    if c.get('fox'):A('white japanese kitsune fox mask with dark eye holes and red markings over the upper half of her face')
    if q=='daigo3':A('black cloth mask covering nose and mouth')
    elif c.get('beard'):A(f"full {w(c['beard'])} beard")
    if c.get('mask') and k!='kitsu':A(f"{w(c['mask'])} cloth mask covering nose and mouth")
    if c.get('mask') and k=='kitsu':A('red kabuki eye makeup')
    if c.get('shades'):A('black sunglasses over the eyes')
    if c.get('goggles'):A(f"round goggles with {w(c['goggles'])} lenses on the forehead")
    if c.get('beanie') and k!='kai':A(f"{w(c['beanie'])} knitted beanie")
    if c.get('band'):A(f"{w(c['band'])} cloth headband knotted behind")
    if c.get('circlet'):A(f"{w(c['circlet'])} {'crown' if c.get('head') or q in('aurelio4','silva4') else 'circlet around the forehead'}")
    if c.get('horns'):A(dict(elena='small ivory horns on the circlet',ulf='helmet band with two ivory horns').get(k,f"two {w(c['horns'])} horns on the head"))
    if c.get('scar'):A('one red scar line across his eye')
    if c.get('earring'):A(f"{w(c['earring'])} earrings")
    if c.get('scarf'):A(f"{w(c['scarf'])} scarf around the neck")
    if c.get('collar'):A(f"{w(c['collar'])} metal collar")
    if c.get('mossy') and k in('roca','raiz'):A(f"{w(c['mossy'])} {'moss' if c['mossy'] in('moss','green') else 'leaves' if c['mossy']=='orange' else 'flowers' if c['mossy']=='pink' else 'frost'} on the shoulders")
    if c.get('furC'):A(f"{w(c['furC'])} {'' if 'fur' in w(c['furC']) else 'fur '}collar")
    if c.get('mantle'):A(f"{w(c['mantle'])} mantle")
    if c.get('plate'):A(f"{w(c['plate'])} plate armor")
    else:
        for f,n in(('coat','coat'),('jacket','jacket'),('vest','vest')):
            if c.get(f):A(f'{w(c[f])} {n}');break
        if c.get('pauld') and k not in('roca','oni'):A(f"{w(c['pauld'])} shoulder armor")
        t=c.get('top')
        if t:A(f"{w(t)} {'kimono' if k in('kai','bruno','kitsu','seki','kenji','hana') else 'robe' if c.get('robe') else 'tunic'}"+(f" with {w(c['trim'])} trim" if c.get('trim') else ''))
        elif k in('ulf','gorr','brasa','oni','leo'):A('bare muscular shoulders')
    if c.get('tabard'):A(f"{w(c['tabard'])} {'apron' if k in('petra','brasa') else 'tabard'}")
    if c.get('cape'):A(f"{w(c['cape'])} cloak")
    if c.get('pendant'):A(f"{w(c['pendant'])} pendant")
    return ', '.join(x for x in a if x)
FULL=('bastion','raiz','zumbo','roca') # no face to recognise
def hidden(q):return q[:-1] in FULL or bool(LIST[q].get('helm'))
def guide(q,R=640):
    """The front drawing turned to the right: mirrored, so that tails and plumes fall behind, and its middle moved towards the right."""
    f=f'{WORK}/draw34/{q}.png'
    import cv2
    light=lambda a,on:(a*on+np.float32((58,58,64) if q=='raiz1' else (112,112,118))*(1-on)).astype(np.uint8) # a background light enough for black hair
    if os.path.exists(f):
        a=np.asarray(Image.open(f).convert('RGB').resize((R,R))).copy()
        if q=='kitsu1':b=np.asarray(Image.open(f.replace('kitsu1','kitsu3')).convert('RGB').resize((R,R)));y,x=np.mgrid[0:R,0:R]*80/R;m=(y>43)&(y<56.5)&(x>33)&(x<54);a[m]=b[m] # her chin is bare
        if q in('leo1','leo3'): # the fur of the face in the colour of his figure: white and slate
            y,x=np.mgrid[0:R,0:R].astype(np.float32)*80/R;b=np.clip((1.12-np.hypot((x-45.5)/13.6,(y-41)/19.6))/.3,0,1)[...,None];g=a.mean(2,keepdims=True)
            a=(a*(1-b)+np.clip((g*.75+105)*(1,1,1.02) if q=='leo1' else g*(.62,.68,.78),0,255)*b).astype(np.uint8)
        on=cv2.resize(np.load(f[:-3]+'npy')[0],(R,R)).astype(np.float32)/255
        if q[:-1]=='zumbo':a=np.roll(a,22,1);on=np.roll(on,22,1);a[:,:22]=a[:,22:23];on[:,:22]=0 # the cloud of the tail stays inside
        return Image.fromarray(light(a,cv2.GaussianBlur(on,(0,0),1.5)[...,None]))
    if os.path.exists(f'{WORK}/turn/{q}.png'):
        a=np.asarray(Image.open(f'{WORK}/turn/{q}.png').convert('RGB').resize((R,R)))
        if q=='lobo1':a=(255*(a/255.)**.5).astype(np.uint8) # white as snow
        if q[:-1] in('lobo','cuervo'):return Image.fromarray(a)
        on=cv2.GaussianBlur(cv2.resize(np.load(f'{WORK}/turn/{q}.npy')[0],(R,R)).astype(np.float32)/255,(0,0),2)[...,None];a=light(a,on)
        if q[:-1]=='ceniza': # as dark as her figure
            yy,xx=np.mgrid[0:R,0:R].astype(np.float32)*80/R;b=np.clip(1.5-1.2*np.hypot((xx-45.5)/9.5,(yy-41)/14),0,1);b=np.maximum(b,np.clip(1.5-1.2*np.hypot((xx-45)/6,(yy-55)/7),0,1))[...,None]
            a=(a*(1-b*(1-np.float32((.68,.6,.56))))).astype(np.uint8)
        if q=='brasa3': # a short black mantle over the crimson tunic
            yy,xx=np.mgrid[0:R,0:R].astype(np.float32)*80/R;b=cv2.GaussianBlur(((yy>60)&(yy>84-np.abs(xx-42)*.9)).astype(np.float32),(0,0),3)[...,None]*on
            a=(a*(1-b)+np.clip(np.float32((168,30,38))*(.7+np.clip(a.mean(2,keepdims=True)/70,0,.6)),0,255)*b).astype(np.uint8)
        if q=='kenji2': # the full beard of his figure, from ear to ear
            B=np.int32([(u*R/80,v*R/80) for u,v in((33.4,38),(35.6,46),(39.5,49),(42.6,46.6),(47,45),(51,46.4),(53.4,45),(55.6,38),(55.4,50),(53,58),(48,64),(43,64),(37,58),(33.6,49))]);m=np.zeros((R,R),np.uint8);cv2.fillPoly(m,[B],255);cv2.fillPoly(m,[np.int32([(u*R/80,v*R/80) for u,v in((44.4,48.6),(47.4,47.8),(50.6,48.6),(50,50.6),(45,50.6))])],0)
            m=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),3)[...,None];yy,xx=np.mgrid[0:R,0:R];a=(a*(1-m)+np.float32((36,30,34))*(1+.5*np.sin(xx*.5+yy*.12))[...,None]*m).clip(0,255).astype(np.uint8)
        if q=='ulf2': # bare arms of his own skin and a brown fur collar
            yy,xx=np.mgrid[0:R,0:R].astype(np.float32)*80/R;b=cv2.GaussianBlur((yy>61+np.abs(xx-42)*.12).astype(np.float32),(0,0),6)[...,None]*on
            g=a.mean(2,keepdims=True);g=g/max(1,np.percentile(g[R*7//8:],80));a=(a*(1-b)+np.clip(np.float32((206,154,128))*(.62+.4*np.clip(g,0,1.1)),0,255)*b).astype(np.uint8)
            w=np.clip(1.6-np.abs(yy-(64+np.abs(xx-42)*.16))/3.6,0,1)*np.clip((30-np.abs(xx-42))/3,0,1)*np.clip((np.abs(xx-43)-5)/3+(yy>66),0,1);a=(a*(1-w[...,None])+np.float32((92,60,38))*(.8+.3*np.sin(xx*3+yy*2))[...,None]*w[...,None]).clip(0,255).astype(np.uint8)
        if LIST[q].get('helm')=='kabuto': # his menpo: forged iron with ridges, gold eyes and four fangs over a dark grille
            P=lambda *p:np.int32([(u*R/80,v*R/80) for u,v in p]);fill=lambda c,*p:cv2.fillPoly(a,[P(*p)],c,cv2.LINE_AA)
            fill((66,68,80),(33.5,34),(35,44),(36,51),(40.5,57.4),(47.6,58.6),(53,55),(55,46),(54.4,34),(45,38));fill((20,20,26),(35.4,33.4),(44.6,36),(54,33.4),(53.6,38.6),(46,37.6),(36.4,39))
            for u,w in((41,2.6),(50.6,2.1)):cv2.ellipse(a,(int(u*R/80),int(36.2*R/80)),(int(w*R/80),int(1.2*R/80)),0,0,360,(255,206,84),-1,cv2.LINE_AA)
            fill((104,108,124),(45,37),(48.6,37),(50.4,44.6),(47,46.4),(43.8,44.8));fill((92,96,112),(35.6,41),(42,43.6),(40,46),(36.6,46.4));fill((84,88,102),(51.6,43.4),(54.4,41.4),(54,46),(52,45.6))
            fill((30,28,34),(39.6,49.4),(47,47.4),(53.4,49),(52.4,53.4),(47,54),(40.6,54));cv2.polylines(a,[P((39.6,49.4),(47,47.4),(53.4,49),(52.4,53.4),(47,54),(40.6,54))],True,(150,44,42),5,cv2.LINE_AA)
            for u,v,e in((41.4,49.6,52.6),(51.6,49.2,52.2),(43.6,53.4,50.2),(49.8,53.2,50)):fill((240,234,220),(u-1,v),(u+1,v),(u,e))
            cv2.polylines(a,[P((34.2,42),(36,51),(40.5,57.4),(47.6,58.6),(53,55),(54.8,46))],False,(196,150,52),6,cv2.LINE_AA)
        if q in('rin0','rin1','silva2'): # the hood swallowed the scarf of his figure
            from doll import rgb;c=np.float32(rgb(LIST[q]['scarf']));yy,xx=np.mgrid[0:R,0:R].astype(np.float32)*80/R;b=np.abs(yy-(62+3.5*np.cos((xx-44)/9)))<4.5;b=cv2.GaussianBlur((b&(xx>27)&(xx<59)).astype(np.float32),(0,0),R/160)[...,None]
            a=(a*(1-b)+c*(.75+.12*np.sin(xx*.9+yy*.7))[...,None]*b).clip(0,255).astype(np.uint8)
        s=R/80;y,x=np.mgrid[0:R,0:R].astype(np.float32)/s;h=1/(1+np.exp(-(y-64)/2)) # shoulders as wide as the picture
        return Image.fromarray(cv2.remap(a,(40+(x-40)*(1-.3*h))*s,y*s,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE))
    a=np.asarray(Image.open(f'{WORK}/draw/{q}.png').convert('RGB').resize((R,R)))
    if q[:-1]=='cuervo':return Image.fromarray(a)
    a=a[:,::-1].copy();s=R/80;y,x=np.mgrid[0:R,0:R].astype(np.float32)/s;h=1/(1+np.exp((y-59)/2.5))
    return Image.fromarray(cv2.remap(a,(x-h*8*np.exp(-((x-44)/13)**2)-(1-h)*4*np.exp(-((x-44)/24)**2))*s,y*s,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE))
def pad(im,k): # the sketch a little smaller, so that horns, hats and plumes stay inside the picture
    if k==1:return im
    R=im.width;w=int(R*k);b=Image.new('RGB',(R,R));x=(R-w)//2;y=R-w;a=im.resize((w,w),1);b.paste(a.crop((0,0,w,2)).resize((R,y)),(0,0));b.paste(a.crop((0,0,2,w)).resize((x,w)),(0,y));b.paste(a.crop((w-2,0,w,w)).resize((R-x-w,w)),(x+w,y));b.paste(a,(x,y));return b
def hat(im,q):
    """The witch hats came out flat: a tall crown whose tip leans back, over the brim of the sketch."""
    if LIST[q].get('hat')!='wizard':return im
    import cv2
    from doll import rgb
    a=np.asarray(im).astype(np.float32);bg=a[3,3].copy();c=np.float32(rgb(LIST[q]['hatM']));a[:190]=bg;R=640
    p=np.int32([(204,212),(216,172),(232,122),(226,86),(200,62),(158,44),(208,30),(264,38),(312,66),(350,112),(392,164),(432,212)]);m=np.zeros((R,R),np.uint8);cv2.fillPoly(m,[p],255);m[206:]=0;m=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),1.5)[...,None]
    y,x=np.mgrid[0:R,0:R].astype(np.float32);t=np.clip((x-(212+(212-y)*.05))/(220-(212-y)*.85+1e-3),0,1);l=(.62+.62*np.clip(np.sin(np.pi*t),0,1)**1.3+.1*np.sin(y*.09+x*.03))[...,None]
    a=a*(1-m)+np.clip(np.maximum(c,34)*l*1.05,0,255)*m;b=m*((y>182)&(y<206))[...,None];a=a*(1-b)+np.clip(np.float32((222,166,44))*l*1.05,0,255)*b;return Image.fromarray(a.clip(0,255).astype(np.uint8))
def spikes(im,q):
    """Kai's hair stands up in long locks, as in his figure; the painted face it comes from has it flat."""
    if q=='gorr3': # shaved sides and a crest of spikes from the forehead to the nape
        import cv2
        a=np.asarray(im).astype(np.float32);R=640;y,x=np.mgrid[0:R,0:R].astype(np.float32);bg=a[3,3].copy();a[:172]=bg;a[:,:228][:330]=bg
        def lay(p,c,soft=1.5):
            nonlocal a
            m=np.zeros((R,R),np.uint8);cv2.fillPoly(m,[np.int32(p)],255,cv2.LINE_AA);m=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),soft)[...,None];a=a*(1-m)+c*m
        skin=np.float32((136,98,82));sh=lambda:skin*(np.clip(.62+.5*np.exp(-((x-330)/90)**2),0,1.05)[...,None])
        lay([(236,330),(232,270),(238,215),(258,178),(300,156),(360,154),(400,172),(424,206),(430,246),(380,250),(330,246),(282,262),(276,300),(276,340)],sh(),4);lay([(232,310),(222,318),(224,352),(238,376),(262,380),(268,340),(262,312)],skin*.8,2)
        for t,b0,b1,l in(((176,214),(236,262),(238,206),.8),((186,132),(236,222),(262,176),.95),((236,66),(250,190),(296,160),1.1),((300,34),(286,176),(340,158),1.25),((366,38),(326,190),(384,168),1.15),((420,76),(360,204),(404,190),1.)):
            lay([b0,((b0[0]+t[0])/2-8,(b0[1]+t[1])/2),t,((b1[0]+t[0])/2+8,(b1[1]+t[1])/2),b1],np.float32((44,40,54))*(l*(1+.4*np.sin(np.arctan2(y-300,x-300)*50)))[...,None])
        return Image.fromarray(a.clip(0,255).astype(np.uint8))
    if q[:-1]!='kai':return im
    import cv2
    a=np.asarray(im).astype(np.float32);m=np.zeros((640,640),np.uint8);g=np.zeros((640,640),np.float32)
    for tip,b0,b1,l in(((118,250),(205,300),(215,215),.8),((92,168),(200,262),(232,168),.9),((140,78),(215,215),(268,140),1.),((222,28),(240,190),(312,128),1.15),((318,8),(285,170),(368,130),1.25),((404,40),(332,170),(412,158),1.1),((462,112),(372,190),(424,214),.9)):
        tip=((b0[0]+b1[0])/2*.3+tip[0]*.7,(b0[1]+b1[1])/2*.3+tip[1]*.7);p=np.float32([b0,((b0[0]+tip[0])/2-10,(b0[1]+tip[1])/2-4),tip,((b1[0]+tip[0])/2+10,(b1[1]+tip[1])/2+4),b1,((b0[0]+b1[0])/2+20,(b0[1]+b1[1])/2+44)]);z=np.zeros_like(m);cv2.fillPoly(z,[np.int32(p)],255,cv2.LINE_AA);m=np.maximum(m,z);g=np.where(z>0,l,g)
    low=230 if LIST[q].get('band') or LIST[q].get('beanie') else 244;m=m.astype(np.float32)/255;y,x=np.mgrid[0:640,0:640].astype(np.float32);m*=np.clip((low-y)/22+.5+np.clip((205-x)/60,0,2)*2,0,1);m=cv2.GaussianBlur(m,(0,0),1.2)[...,None]
    t=np.arctan2(y-330,x-300);l=(g*(1+.35*np.sin(t*46)+.2*np.sin(t*97)))[...,None];c=np.float32((44,40,58))
    if LIST[q].get('beanie'):o=np.float32((112,116,58));w=np.clip(1-np.abs(y-(222-(x-300)*.02))/24,0,1)*(np.abs(x-296)<92);w=np.clip(w*4,0,1)[...,None];a=a*(1-m)+c*l*m;return Image.fromarray((a*(1-w)+o*(.8+.25*np.sin(x*.35))[...,None]*w).clip(0,255).astype(np.uint8))
    return Image.fromarray((a*(1-m)+c*l*m).clip(0,255).astype(np.uint8))
def painter():
    from gen import load
    import torch
    from transformers import CLIPVisionModelWithProjection,CLIPImageProcessor
    from diffusers import StableDiffusionXLImg2ImgPipeline
    p=load();IP=WORK+'/ip';p.image_encoder=None
    p.register_modules(image_encoder=CLIPVisionModelWithProjection.from_pretrained(IP+'/models/image_encoder',torch_dtype=torch.bfloat16,local_files_only=True),feature_extractor=CLIPImageProcessor())
    p.load_ip_adapter(IP,subfolder='sdxl_models',weight_name='ip-adapter-plus-face_sdxl_vit-h.safetensors',image_encoder_folder=None,local_files_only=True)
    p=StableDiffusionXLImg2ImgPipeline(**p.components);p.set_progress_bar_config(disable=True);return p
def known(q):
    """The approved face: the fighter's new painting in face34/ once there is one, else the front painting."""
    from matte import face
    k=q[:-1];f=f'{WORK}/face34/{k}.png'
    if not os.path.exists(f):f=next(g for g in(f"{WORK}/turn/{k}{dict(rin=3,gorr=3,kitsu=4,selene=4,silva=1,daigo=3).get(k,0)}.png",f'{WORK}/heal/{k}{MAIN.get(k,0)}.png',f'{WORK}/look/{k}{q[-1]}.png',f'{WORK}/look/{k}0.png') if os.path.exists(g))
    b=Image.open(f).convert('RGB');r=face(b) if k not in('lobo','leo','cuervo','roca','oni') else None
    if r is not None:x,y,w,h=r[:4];s=h*.75;cx,cy=x+w/2,y+h/2;b=b.crop([int(v) for v in(cx-s,cy-s,cx+s,cy+s)])
    return b
STYLE=', painterly realistic game character art, natural proportions, soft side light, plain light grey background'
NEG='front view, profile, photo, anime, cartoon, plastic, 3d render, deformed, bad anatomy, long neck, thick neck, asymmetrical eyes, closed eyes, cropped head, hands, weapon, text, calligraphy, watermark, ornate patterns, frame, nude, cleavage, blurry, child, plush toy'
if __name__=='__main__':
    import torch
    p=painter();os.makedirs(WORK+'/new',exist_ok=True);E=os.environ.get
    for a in sys.argv[1:]:
        k,seeds,*o=a.split(':');o=dict(v.split('=') for v in o);G=lambda n,v:o.get(n) or E(n) or v
        for q in([k] if k in LIST else [k+str(j) for j in range(5)]):
            for sd in seeds.split(','):
                f=f"{WORK}/new/{q}-{sd}.png"
                if os.path.exists(f):continue
                t=time.time();no=hidden(q);g=float(G('GUIDE','.72'));p.set_ip_adapter_scale(0. if no else float(G('IPS','.38')))
                im=p('three-quarter view portrait facing right, looking away to the right, head and shoulders, '+G('SAY',say(q))+STYLE,negative_prompt=(G('NO','')+', '+NEG).lstrip(', '),ip_adapter_image=Image.new('RGB',(512,512)) if no else known(q),
                    image=spikes(hat(pad(guide(q),float(G('PAD','.88' if LIST[q].get('hat')=='wizard' else '.86' if q[:-1]=='kai' or q=='gorr3' else '.94'))),q),q).filter(ImageFilter.GaussianBlur(float(G('BLUR','4')))),strength=g,num_inference_steps=round(7/g),guidance_scale=2.0,generator=torch.Generator().manual_seed(int(sd))).images[0]
                im.save(f);print(q,sd,round(time.time()-t,1),flush=True)
