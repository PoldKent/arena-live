"""Leo, Roca and two of Cuervo's outfits: one painting for each fighter, in the colours of every outfit, so that it is always the same face."""
import sys,time
import numpy as np,cv2,torch
from PIL import Image
from diffusers import StableDiffusionXLImg2ImgPipeline
from paths import WORK
from looks import jobs
def coat(im,L=1,up=0,sat=1,a=0,b=0,glow=None):
    """Light and colour of the whole painting; glow turns the red of the lava into another hue."""
    rgb=np.asarray(im);h=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV).astype(np.float32);red=np.clip((h[...,1]-120)/60,0,1)*np.clip((h[...,2]-90)/50,0,1)*((h[...,0]<14)|(h[...,0]>168))
    l=cv2.cvtColor(rgb,cv2.COLOR_RGB2LAB).astype(np.float32);l[...,0]=l[...,0]*L+up;l[...,1]=128+(l[...,1]-128)*sat+a;l[...,2]=128+(l[...,2]-128)*sat+b
    o=cv2.cvtColor(np.clip(l,0,255).astype(np.uint8),cv2.COLOR_LAB2RGB).astype(np.float32)
    if glow is not None:
        h[...,0]=glow;g=cv2.cvtColor(h.astype(np.uint8),cv2.COLOR_HSV2RGB);w=cv2.GaussianBlur(red.astype(np.float32),(0,0),1.5)[...,None];o=o*(1-w)+g*w
    return Image.fromarray(np.clip(o,0,255).astype(np.uint8))
BASE=dict(leo='leo-31',roca='roca-32',cuervo='cuervo-0')
COAT={'leo0':dict(L=1.08,b=3),'leo1':dict(L=1.2,up=34,sat=.12,b=-2),'leo2':dict(L=.78,a=3),'leo3':dict(L=.68,up=6,sat=.2,b=-3),'leo4':dict(L=1.2,up=8,a=3,b=12),
    'roca0':dict(L=1.3,up=2,sat=.3,b=4,glow=14),'roca1':dict(L=1.2,up=0,sat=.3,a=-14,b=20,glow=45),'roca2':dict(L=1.05,glow=2),'roca3':dict(L=1.6,up=18,sat=.3,a=-4,b=-14,glow=98),'roca4':dict(L=1.55,up=14,sat=.3,a=5,b=20,glow=100),
    'cuervo3':dict(L=1.25,up=8,a=-3,b=-14),'cuervo4':dict(L=1.15,up=8,a=12,b=-16)}
if __name__=='__main__':
    from gen import load
    p=load();q=StableDiffusionXLImg2ImgPipeline(**{k:v for k,v in p.components.items()});q.set_progress_bar_config(disable=True);sel=set(sys.argv[1:])
    for j in jobs():
        k,n=j['k'],f"{j['k']}{j['i']}"
        if n not in COAT or sel and n not in sel:continue
        t=time.time();im=coat(Image.open(WORK+f'/base/{BASE[k]}.png').convert('RGB'),**COAT[n])
        q('bust portrait, painterly game character illustration, '+j['who']+', '+j['wear']+', whole head and shoulders, plain dark grey background',image=im,strength=.4,num_inference_steps=10,guidance_scale=2.0,
            negative_prompt='photo, 3d render, anime, deformed, ugly, asymmetrical eyes, hands, weapon, text, human, blurry',generator=torch.Generator().manual_seed(7)).images[0].save(WORK+f'/look/{n}.png');print(n,round(time.time()-t,1),flush=True)
