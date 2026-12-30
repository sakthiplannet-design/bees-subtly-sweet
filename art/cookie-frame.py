from PIL import Image,ImageFilter,ImageDraw
import numpy as np
W,H=1080,1920
yy,xx=np.mgrid[0:H,0:W];a=np.array([246,190,198.]);b=np.array([240,162,178.])
g=np.clip(np.hypot((xx-540)/1000,(yy-1000)/1500),0,1)[...,None]
im=Image.fromarray((a*(1-g)+b*g).astype('uint8')).convert('RGBA')
c=Image.open('c-cookies.png').convert('RGBA'); k=1380/c.width; c=c.resize((1380,round(c.height*k)),Image.LANCZOS); bb=c.getbbox(); print(c.size,bb)
sh=Image.new('RGBA',(W,H),0);d=ImageDraw.Draw(sh);y=820;d.ellipse((-60,y+bb[3]-150,760,y+bb[3]+50),fill=(120,30,50,150));d.ellipse((680,y+bb[3]-230,1400,y+bb[3]-40),fill=(120,30,50,140));im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(28)))
t=Image.new('RGBA',(W,H),0);t.paste(c,(0,y));im.alpha_composite(t)
def put(n,x,y,w,r):
    global im
    p=Image.open(f'p-{n}.png').rotate(r,resample=Image.BICUBIC,expand=True);p=p.crop(p.getbbox());p=p.resize((w,round(p.height*w/p.width)),Image.LANCZOS);im.alpha_composite(p,(x,y))
put('white',800,640,130,20);put('shard',110,690,140,-15);put('hazel',905,420,80,0);put('white',150,430,90,70);put('berry',830,1590,96,10);put('choc',140,1600,130,-30)
im.convert('RGB').save('start2.jpg',quality=95)
