from paths import WORK
import numpy as np,cv2,onnxruntime as ort
from PIL import Image
_s=None
def matte(im):
    global _s
    if _s is None:_s=ort.InferenceSession(WORK+'/isnet.onnx')
    a=np.asarray(im.convert('RGB').resize((1024,1024),3)).astype(np.float32)/255;a=(a-.5).transpose(2,0,1)[None]
    m=_s.run(None,{_s.get_inputs()[0].name:a})[0][0,0];m=(m-m.min())/(m.max()-m.min()+1e-6)
    return cv2.resize(m,im.size)
def face(im):
    b=cv2.cvtColor(np.asarray(im.convert('RGB')),cv2.COLOR_RGB2BGR);d=cv2.FaceDetectorYN.create(WORK+'/yunet.onnx','',im.size,.5)
    r=d.detect(b)[1];return None if r is None else r[np.argmax(r[:,2]*r[:,3])]
