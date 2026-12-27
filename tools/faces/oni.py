import numpy as np,torch
from PIL import Image
from gen import load
from diffusers import StableDiffusionXLImg2ImgPipeline
from matte import *
from paths import WORK
# An oni is painted as a man with horns; its skin takes the colour of the outfit afterwards.
ONI=[(172,.86,.9),(104,.72,.86),(74,.66,.8),(125,.32,.5),(172,.92,.8)]
def oni(im,i):
    h,s,v=cv2.split(cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2HSV).astype(np.float32));H,S,V=ONI[i];n=im.width
    skin=np.clip(1-np.abs(h-11)/14,0,1)*np.clip((s-26)/30,0,1)
    fg=matte(im);y,x=np.mgrid[0:n,0:n]/n;horn=((np.abs(x-.5)>.17)&(y<.27)).astype(np.float32);skin*=fg*(1-cv2.GaussianBlur(horn,(0,0),n*.012));skin=cv2.GaussianBlur(np.clip(skin*1.6,0,1),(0,0),1.4)[...,None]
    g=np.clip(v*V*1.02,0,255);t=cv2.cvtColor(np.stack([np.full_like(h,H),np.clip(255*S-(v-150)*.55,40,255),g],2).astype(np.uint8),cv2.COLOR_HSV2RGB)
    return Image.fromarray((np.asarray(im)*(1-skin)+t*skin).astype(np.uint8))
p=load();q=StableDiffusionXLImg2ImgPipeline(**p.components);q.set_progress_bar_config(disable=True)
NAMES=['crimson red','cobalt blue','jade green','dark charcoal violet','crimson red'];W=['thick rope collar','thick rope collar','brown fur mantle','violet collar','black mantle, gold collar, gold shoulder armor']
for i in range(5):
    im=oni(Image.open(WORK+'/look/oni0.png').convert('RGB'),i)
    im=q('close-up bust portrait, painterly game character illustration, handsome fierce demon warrior man, '+NAMES[i]+' skin, dark horns, long white hair, '+W[i]+', plain dark grey background',image=im,strength=.5,num_inference_steps=10,guidance_scale=2.2,negative_prompt='photo, 3d render, anime, deformed, ugly, text, nude, blurry',generator=torch.Generator().manual_seed(5)).images[0]
    im.save(WORK+f'/oni/oni{i}.png');print('oni',i,flush=True)
