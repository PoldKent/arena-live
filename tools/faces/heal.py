"""Second coat over the dressed portraits: levels the eyes, makes the face as large as its head and paints face and head again as one.
dress.py keeps the face and paints the rest, and that leaves small faces, seams and cheeks drawn twice."""
import sys,os,time
import numpy as np,cv2,torch
from PIL import Image
from diffusers import StableDiffusionXLImg2ImgPipeline
from paths import WORK,PICK
from matte import face
from looks import jobs
T=640
def base_marks(k):
    b=Image.open(WORK+f'/base/{k}-{PICK[k]}.png').convert('RGB');r=face(b);x,y,w,h=r[:4];s=T/max(h*2.5,1)
    return (r[4:14].reshape(5,2)-[x+w/2,y+h/2])*s+T/2
def prepare(im,k,masked):
    a=np.asarray(im).copy();m=base_marks(k);r=face(im);ratio=2.2
    if r is not None:
        n=r[4:14].reshape(5,2)
        if np.abs(n[:2]-m[:2]).max()<16:
            m[:2]=n[:2]
            if not masked:m=n
        ratio=r[2]/np.linalg.norm(m[1]-m[0])
    e=(m[0]+m[1])/2;d=m[1]-m[0];L=np.linalg.norm(d);c=e+[0,L*.45]
    # the colour of the outfit that ran over the cheeks and the forehead goes away
    if not masked:
        lab=cv2.cvtColor(a,cv2.COLOR_RGB2LAB).astype(np.float32);yy,xx=np.mgrid[0:T,0:T];R=((xx-c[0])/(L*1.05))**2+((yy-c[1])/(L*1.4))**2
        core=((xx-c[0])/(L*.6))**2+((yy-c[1])/(L*.6))**2<1;med=[np.median(lab[...,j][core]) for j in(1,2)]
        for j in(1,2):
            o=lab[...,j]-med[j-1];w=np.clip((np.abs(o)-7)/8,0,1)*np.clip((1.25-R)/.3,0,1)*np.clip((lab[...,0]-85)/30,0,1)*(R>.32);lab[...,j]-=o*w*.85
        a=cv2.cvtColor(np.clip(lab,0,255).astype(np.uint8),cv2.COLOR_LAB2RGB)
    # level the eyes
    M=cv2.getRotationMatrix2D((float(e[0]),float(e[1])),float(np.degrees(np.arctan2(d[1],d[0]))),1);a=cv2.warpAffine(a,M,(T,T),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);c=M[:,:2]@c+M[:,2]
    # a larger face, fading into the same head
    s=float(np.clip(ratio/2.02,1.05,1.24));yy,xx=np.mgrid[0:T,0:T].astype(np.float32);q=np.sqrt(((xx-c[0])/(L*1.0))**2+((yy-c[1])/(L*1.25))**2);t=np.clip((q-.9)/1.1,0,1);t=t*t*(3-2*t);g=(1-t)/s+t
    return Image.fromarray(cv2.remap(a,((xx-c[0])*g+c[0]).astype(np.float32),((yy-c[1])*g+c[1]).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)),s
MAIN=dict(seki=1) # the outfit whose face the other four take; the first one unless it came out badly
def marks(im,k):
    r=face(im);return None if r is None else r[4:14].reshape(5,2)
def same(a,ref,ma,mr,masked,tight):
    """Puts the fighter's own face, brow to chin, on another of the outfits: one fighter, one face."""
    d=lambda m:np.linalg.norm(m[1]-m[0]);s=d(ma)/d(mr);ea,er=(ma[0]+ma[1])/2,(mr[0]+mr[1])/2;L=d(ma);M=np.float32([[s,0,ea[0]-er[0]*s],[0,s,ea[1]-er[1]*s]])
    A=np.asarray(a).astype(np.float32);R=cv2.warpAffine(np.asarray(ref),M,(T,T),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    yy,xx=np.mgrid[0:T,0:T].astype(np.float32);x,y=(xx-ea[0])/L,(yy-ea[1])/L
    q=np.sqrt((x/(.98 if not tight else .86))**2+((y-(.42 if not masked else -.02))/((1.06 if not tight else .95) if not masked else .34))**2);w=np.clip((1.12-q)/.3,0,1);w=(w*w*(3-2*w))[...,None]
    core=q<.8;R=np.clip(R+np.clip(A[core].mean(0)-R[core].mean(0),-14,14),0,255)
    return Image.fromarray((A*(1-w)+R*w).astype(np.uint8))
if __name__=='__main__':
    from gen import load
    p=load();q=StableDiffusionXLImg2ImgPipeline(**{k:v for k,v in p.components.items()});q.set_progress_bar_config(disable=True);sel=set(sys.argv[1:])
    for j in sorted(jobs(),key=lambda j:(j['i']!=MAIN.get(j['k'],0),j['i'])):
        k,i=j['k'],j['i'];n=f'{k}{i}';f=WORK+f'/heal/{n}.png';src=WORK+f'/look/{n}.png'
        if j['beast'] or k=='oni' or (sel and k not in sel and n not in sel) or (os.path.exists(f) and os.path.getmtime(f)>os.path.getmtime(src)):continue
        t=time.time();main=i==MAIN.get(k,0);a,s=prepare(Image.open(src).convert('RGB'),k,j['masked']);note=''
        if not main:
            ref=Image.open(WORK+f'/heal/{k}{MAIN.get(k,0)}.png').convert('RGB');mr,ma=marks(ref,k),marks(a,k)
            if mr is None or ma is None:note=' no face'
            else:a=same(a,ref,ma,mr,j['masked'],False)
        im=q('close-up bust portrait, painterly game character illustration, '+j['who']+', '+j['wear']+', well proportioned face, symmetrical eyes, looking at viewer, plain dark grey background',image=a,strength=.45 if main else .34,num_inference_steps=9,guidance_scale=2.0,
            negative_prompt='photo, 3d render, anime, deformed, ugly, asymmetrical eyes, crossed eyes, double face, small face, hands, weapon, text, nude, cleavage, blurry, child',generator=torch.Generator().manual_seed(7)).images[0]
        if not main and not note:
            mi=marks(im,k);im=same(im,ref,ma if mi is None or np.abs(mi[:2]-ma[:2]).max()>12 else mi,mr,j['masked'],True)
        im.save(f);print(n,'%.2f'%s,round(time.time()-t,1),note,flush=True)
