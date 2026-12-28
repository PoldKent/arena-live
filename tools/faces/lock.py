"""lock.py: the outfits of a fighter painted around one approved painting: the face and the pose are never repainted.
Each job: id | master | the areas that may change (480 px polygons) | words | seeds. Outside the areas every pixel is the master's."""
import sys,os,time,json
import numpy as np,torch
from PIL import Image,ImageDraw,ImageFilter
from fresh import painter
from diffusers import StableDiffusionXLInpaintPipeline
from paths import WORK
W=WORK+'/base/';NEG='cleavage, bare chest, photograph, anime, cartoon, 3d render, deformed, text, letters, logo, watermark, hands, weapon, frame, border'
q=painter();p=StableDiffusionXLInpaintPipeline(**q.components);p.set_progress_bar_config(disable=True);p.set_ip_adapter_scale(0)
def jobs(): # the list is read again before each painting: what is most urgent can be put on top
    while 1:
        n=next(((j,s,f) for l in sys.argv[1:] for j in json.load(open(l)) for s in j['seeds'] for f in[f"{W}{j['id']}-{s}.png"] if not os.path.exists(f) and os.path.exists(W+j['master']+'.png')),None)
        if not n:return
        yield n
for j,s,f in jobs():
    t=time.time();im=Image.open(W+j['master']+'.png').convert('RGB').resize((640,640),1);m=Image.new('L',(640,640),0);d=ImageDraw.Draw(m)
    for P in j['open']:d.polygon([(x*4/3,y*4/3) for x,y in P],fill=255)
    for P in j.get('keep',()):d.polygon([(x*4/3,y*4/3) for x,y in P],fill=0)
    if j.get('keepimg'):m=Image.fromarray(np.where(np.asarray(Image.open(j['keepimg']))>128,0,np.asarray(m)).astype(np.uint8)) # what stays by shape: braids over the clothes
    m=m.filter(ImageFilter.GaussianBlur(4))
    o=p(prompt='three-quarter view bust portrait on a plain grey background, '+j['say']+', painterly realistic game character art, soft side light',negative_prompt=(j.get('no','')+', '+NEG).lstrip(', '),image=im,mask_image=m,ip_adapter_image=Image.new('RGB',(512,512)),width=640,height=640,strength=j.get('S',.98),num_inference_steps=j.get('N',9),guidance_scale=j.get('G',3.),generator=torch.Generator().manual_seed(s)).images[0]
    a=np.asarray(m)[...,None]/255.;Image.fromarray((np.asarray(o)*a+np.asarray(im)*(1-a)).round().astype(np.uint8)).save(f);print(j['id'],s,round(time.time()-t,1),flush=True)
