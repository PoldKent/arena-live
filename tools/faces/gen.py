import torch
from paths import WORK
from diffusers import StableDiffusionXLPipeline,DPMSolverSinglestepScheduler
torch.set_num_threads(4)
def load():
    p=StableDiffusionXLPipeline.from_pretrained(WORK+'/m',variant='fp16',torch_dtype=torch.bfloat16,local_files_only=True)
    p.unet.to(memory_format=torch.channels_last)
    import warnings,logging;logging.disable(30)
    p.set_progress_bar_config(disable=True);return p
NEG='photo, 3d render, anime, chibi, cartoon, plastic, deformed, ugly, asymmetrical eyes, extra limbs, hands, text, watermark, frame, border, nude, cleavage, blurry, child, full body'
