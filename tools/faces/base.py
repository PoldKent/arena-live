import os,sys,torch
from gen import load,NEG
from cast import CAST
from paths import WORK
PRE='close-up bust portrait, painterly game character illustration, '
ST=', elegant refined face, detailed eyes, soft light, plain dark grey background'
p=load()
only=sys.argv[2:] or list(CAST);sd=int(sys.argv[1])
for k in only:
    f=WORK+f'/base/{k}-{sd}.png'
    if os.path.exists(f):continue
    a,b=CAST[k];an='woman' not in a and 'man,' not in a and 'man ' not in a
    im=p(PRE+a+', '+b+ST,negative_prompt=NEG+', old wrinkles, weapon'+(', human face' if an else ''),width=768,height=768,num_inference_steps=6,guidance_scale=2.0,generator=torch.Generator().manual_seed(sd)).images[0]
    im.save(f);print(k,flush=True)
