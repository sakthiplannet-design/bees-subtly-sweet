from PIL import Image,ImageFilter,ImageDraw
import numpy as np
W,H=1080,1920
yy,xx=np.mgrid[0:H,0:W]
a=np.array([246,228,212.]);b=np.array([236,208,188.])
g=np.clip(np.hypot((xx-540)/1100,(yy-900)/1500),0,1)[...,None]
im=Image.fromarray((a*(1-g)+b*g).astype('uint8')).convert('RGBA')
s=Image.open('/home/user/bees-subtly-sweet/src/img/slice.webp').convert('RGBA');s=s.resize((1180,round(657*1180/1100)),Image.LANCZOS)
sh=Image.new('RGBA',(W,H),0);ImageDraw.Draw(sh).ellipse((90,1360,1000,1600),fill=(96,48,28,120));im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(38)))
im.paste(s,(-50,930),s)
def put(n,x,y,w,r,blur=0):
    p=Image.open(f'p-{n}.png').rotate(r,resample=Image.BICUBIC,expand=True);p=p.crop(p.getbbox());p=p.resize((w,round(p.height*w/p.width)),Image.LANCZOS)
    if blur:p=p.filter(ImageFilter.GaussianBlur(blur))
    im.alpha_composite(p,(x,y))
put('choc',835,760,130,20);put('shard',90,850,150,-15);put('hazel',800,560,74,0);put('white',215,640,92,50,1);put('hazel',150,1640,90,60);put('choc',770,1650,140,-40);put('shard',930,1010,90,60,1)
im.convert('RGB').save('start.png')
