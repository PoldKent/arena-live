"""Kitsu's fox half mask, painted over her picture before it becomes pixels: brow to nose, red marks, open eyes."""
import numpy as np,cv2
from PIL import Image
def foxmask(im,marks,ink=(196,30,40)):
    S=3;f=im.width/640;a=np.asarray(im.convert('RGB'));p=marks*f;e0,e1=p[0],p[1];mo=(p[3]+p[4])/2;c=(e0+e1)/2;ux=(e1-e0)/np.linalg.norm(e1-e0);d=np.linalg.norm(e1-e0);uy=(mo-c)/np.linalg.norm(mo-c)
    at=lambda x,y:(c+ux*x*d+uy*y*d)
    H,W=a.shape[:2];big=cv2.resize(a,(W*S,H*S),interpolation=cv2.INTER_CUBIC);P=lambda l:np.int32([at(*q)*S for q in l])
    def sym(l):return l+[(-x,y) for x,y in reversed(l)]
    half=[(0,-.66),(.34,-.80),(.66,-.98),(.98,-1.02),(1.02,-.55),(1.03,-.1),(.90,.26),(.56,.50),(.30,.66),(.12,.80),(0,.82)]
    def fill(l,col):cv2.fillPoly(big,[P(l)],col,cv2.LINE_AA)
    k=1.07;fill(sym([(x*k,y*k-(.0)) for x,y in half]),(60,40,56));fill(sym(half),(246,242,236))
    fill([(0,-.62),(-.34,-.78),(-.66,-.95),(-.96,-1.0),(-1.0,-.1),(-.88,.24),(-.56,.47),(-.60,.05),(-.2,-.2)],(214,208,214))      # shaded side
    fill([(.13,-.05),(.20,.45),(.14,.76),(0,.80),(0,.62),(.05,.4)],(206,198,206));fill([(-.13,.0),(-.07,.0),(0,.55),(-.12,.6)],(226,220,222)) # snout
    fill([(-.13,.60),(.13,.60),(.07,.76),(-.07,.76)],(40,26,34))                                                    # nose
    for s in(1,-1):
        m=lambda l:[(x*s,y) for x,y in l]
        fill(m([(.18,-.42),(.44,-.62),(.86,-.84),(.70,-.52),(.42,-.36)]),ink)     # brow
        fill(m([(.16,.10),(.30,-.16),(.62,-.22),(.96,-.36),(.84,-.04),(.62,.17),(.34,.18)]),ink)   # around the eye
        fill(m([(.24,.05),(.34,-.10),(.60,-.13),(.78,-.10),(.62,.09),(.38,.12)]),(54,22,30))
        for y in(.28,.42):fill(m([(.94-.12*(y>.3),y-.07-.02),(.52,y),(.56,y+.06)]),ink) # whiskers
    fill([(-.07,-.60),(0,-.78),(.07,-.60),(0,-.34)],ink)
    return Image.fromarray(cv2.resize(big,(W,H),interpolation=cv2.INTER_AREA))
