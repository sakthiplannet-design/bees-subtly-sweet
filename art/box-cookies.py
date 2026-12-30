"""python3 art/box-cookies.py  ->  src/img/box-*.webp (cut-outs for the cards) and src/img/tex-*.webp (skins for the 3D cookies)
box-cookies.webp is one AI picture, drawn from the real cookie photos."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter
R=Path(__file__).resolve().parent.parent; im=Image.open(R/'art/box-cookies.webp').convert('RGBA'); W,H=im.size
ids=['velvet','blueberry','coconut','cocodark','brookie','bluenut']
for i,n in enumerate(ids):
    c=im.crop((i%3*W//3,i//3*H//2,(i%3+1)*W//3,(i//3+1)*H//2)); a=np.array(c)[...,3]>128
    ys,xs=np.where(a); c=c.crop((xs.min(),ys.min(),xs.max()+1,ys.max()+1)).resize((560,560),Image.LANCZOS)
    c.resize((260,260),Image.LANCZOS).save(R/f'src/img/box-{n}.webp',quality=82)
    # skin: stretch the outline to an exact circle, so the skin never shows an empty edge
    p=np.array(c.filter(ImageFilter.GaussianBlur(.9))).astype(float); al=np.array(c)[...,3]; S=512
    y,x=np.mgrid[0:S,0:S]; dx=(x+.5)/S*2-1; dy=(y+.5)/S*2-1; r=np.minimum(np.hypot(dx,dy),1); t=np.arctan2(dy,dx)
    ang=np.linspace(-np.pi,np.pi,361); rad=np.array([max(k for k in range(150,280) if al[int(np.clip(280+k*np.sin(q),0,559)),int(np.clip(280+k*np.cos(q),0,559))]>200) for q in ang])
    rad=np.convolve(np.r_[rad[-8:-1],rad,rad[1:8]],np.ones(9)/9,'same')[7:-7]-5
    q=r*np.interp(t,ang,rad); sx=np.clip(280+q*np.cos(t),0,558); sy=np.clip(280+q*np.sin(t),0,558)
    x0=sx.astype(int);y0=sy.astype(int);fx=(sx-x0)[...,None];fy=(sy-y0)[...,None]
    o=(p[y0,x0]*(1-fx)+p[y0,x0+1]*fx)*(1-fy)+(p[y0+1,x0]*(1-fx)+p[y0+1,x0+1]*fx)*fy
    Image.fromarray(o[...,:3].clip(0,255).astype('uint8')).save(R/f'src/img/tex-{n}.webp',quality=80)
