# ends the cookie clip at 3.2s and paints out the last thin thread of chocolate so it rests on a clean picture
import subprocess,numpy as np
from PIL import Image
S='/tmp/ref/cookie-src.mp4'
subprocess.run(f'ffmpeg -v error -y -i {S} -vf "trim=end=3.2,scale=1080:-2:flags=lanczos,unsharp=5:5:0.6" -an e%03d.png',shell=True,check=True)
import glob;F=sorted(glob.glob('e[0-9][0-9][0-9].png'));a=np.asarray(Image.open(F[-1]).convert('RGB')).astype(float)
H,W,_=a.shape;b=a.copy();print(W,H,len(F))
edge=None
for y in range(int(H*.49)):
    bg=np.linspace(1,0,220)[:,None];l=a[y,330:345].mean(0);r=a[y,535:550].mean(0);b[y,330:550]=l*np.linspace(1,0,220)[:,None]+r*np.linspace(0,1,220)[:,None]
from scipy.ndimage import gaussian_filter
m=np.zeros((H,W));m[:int(H*.485),345:535]=1
d=np.abs(a-b).sum(2);col=[d[y,345:535].argmax()+345 for y in(50,300,600,800)];col[0]=405;print(col)
m=np.zeros((H,W))
for y in range(int(H*.503)):
    c=int(np.interp(y,[50,300,600,800],col));w=46 if y<H*.47 else 34;m[y,c-w:c+w+1]=1
    if y>=H*.49: b[y]=b[int(H*.49)-1]
g=np.random.default_rng(1).normal(0,1.2,(H,W,1))
m=gaussian_filter(m,5);out=a*(1-m[...,None])+(b+g)*m[...,None]
out[908:934,370:425]=out[880:906,370:425];Image.fromarray(out.clip(0,255).astype('uint8')).save('end.png')
n=len(F)
for k in range(1,13):
    t=k/12;Image.fromarray((a*(1-t)+out*t).clip(0,255).astype('uint8')).save(f'e{n+k:03d}.png')
