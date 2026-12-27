# Dresses each face: the face stays as drawn and everything around it is painted again for every outfit.
import sys,os,time,colorsys
import numpy as np,cv2,torch
from PIL import Image,ImageFilter
from gen import load,NEG
from looks import jobs
from matte import face,matte
from paths import WORK,PICK as pick,cast
SEED=dict(raiz4=11,seki0=141,bastion0=101,kenji1=303,bruno1=209)
MAT=cast()['MAT']
def rgb(m):
    h,s,l=MAT[m];return np.array(colorsys.hls_to_rgb((h%360)/360,l*.8+.03,s*.85))*255
from diffusers import StableDiffusionXLInpaintPipeline
PRE='close-up bust portrait, painterly game character illustration, ';ST=', elegant detailed, plain dark grey background'
p=load();q=StableDiffusionXLInpaintPipeline(**{k:v for k,v in p.components.items()});q.set_progress_bar_config(disable=True)
R=640
sel=set(sys.argv[1:])
J=sorted(jobs(),key=lambda j:j['i'])
for j in J:
    k,i=j['k'],j['i']
    if sel and k not in sel and f'{k}{i}' not in sel:continue
    f=WORK+f'/look/{k}{i}.png'
    if os.path.exists(f):continue
    if k=='oni':continue
    if k not in pick:continue
    t=time.time();prompt=PRE+j['who']+', '+j['wear']+ST;neg='photo, 3d render, anime, plastic, deformed, ugly, hands, weapon, text, watermark, frame, nude, cleavage, blurry, child'
    if j['beast']:
        im=p(prompt+', head centered',negative_prompt=neg+', human face',width=R,height=R,num_inference_steps=6,guidance_scale=2.0,generator=torch.Generator().manual_seed(SEED.get(f'{k}{i}',pick[k]))).images[0]
    else:
        b=Image.open(WORK+f'/base/{k}-{pick[k]}.png').convert('RGB');r=face(b);x,y,w,h=r[:4];s=1
        # the head sits lower and smaller than the face detector's box: leave room above it for hats and helmets
        S=max(h*2.5,1);T=R;cx,cy=x+w/2,y+h/2;sc=T/S
        M=np.float32([[sc,0,T/2-cx*sc],[0,sc,T*.50-cy*sc]]);A=cv2.warpAffine(np.asarray(b),M,(T,T),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE)
        lm=(r[4:14].reshape(5,2)*sc+M[:,2]);W,H=w*sc,h*sc;fx,fy=T/2,T*.5
        m=np.full((T,T),255,np.uint8)
        cv2.ellipse(m,(int(fx),int(fy+H*.06)),(int(W*.44),int(H*.42)),0,0,360,0,-1)
        if j['masked']:m[int(lm[2,1]-H*.07):]=255
        # the outfit's colours are washed over the old hair and clothes, so what is painted there starts from them
        fg=cv2.GaussianBlur(matte(Image.fromarray(A)),(0,0),4)[...,None];g=A.mean(2,keepdims=True);low=1/(1+np.exp(-(np.arange(T)-(fy+H*.62))/10))[:,None,None]
        tint=(1-low)*rgb(j['up'])+low*rgb(j['down']);wash=np.clip(tint*(.55+g/170),0,255);keepface=1-cv2.GaussianBlur(m,(0,0),12)[...,None]/255.
        neck=np.exp(-((np.arange(T)-fx)/(W*.33))**4)[None,:,None]*np.exp(-((np.arange(T)-(fy+H*.62))/(H*.16))**4)[:,None,None]
        a=.8*fg*(1-keepface)*(1-neck);A=(A*(1-a)+wash*a).astype(np.uint8)
        m=Image.fromarray(m).filter(ImageFilter.GaussianBlur(9))
        im=q(prompt,image=Image.fromarray(A),mask_image=m,negative_prompt=neg,width=T,height=T,strength=.9,num_inference_steps=7,guidance_scale=2.2,generator=torch.Generator().manual_seed(SEED.get(f'{k}{i}',100+i))).images[0]
    im.save(f);print(k,i,round(time.time()-t,1),flush=True)
