"""python3 art/cookie-blend.py old.mp4  ->  src/video/cookie-wide.mp4, src/img/cookie-wide-first.webp, src/img/cookie-wide-last.webp
clip melts into the page. Also marks the colours as bt709: without that mark, browsers showed the pink lighter than the page."""
import subprocess,sys
from pathlib import Path
import numpy as np
from PIL import Image
R=Path(__file__).resolve().parent.parent; W,H,P=1080,1890,360; SRC=sys.argv[1]; TMP=R/'src/video/cookie-new.mp4'
fps=subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=r_frame_rate','-of','csv=p=0',SRC],text=True).strip()
raw=subprocess.check_output(['ffmpeg','-v','error','-i',SRC,'-vf','scale=in_color_matrix=bt601:in_range=tv:out_range=pc,format=rgb24','-f','rawvideo','-'])
F=np.frombuffer(raw,np.uint8).reshape(-1,H,W,3); y=np.arange(H)
smooth=lambda a,k:np.stack([np.convolve(np.pad(a[:,c],k,'edge'),np.ones(2*k+1)/(2*k+1),'valid') for c in range(3)],1)
edge=smooth(np.median(F[:,:,2:14].astype(float),(0,2)),6)
clean=(y<.44*H)|(y>.865*H); bg=smooth(np.stack([np.interp(y,y[clean],edge[clean,c]) for c in range(3)],1),40)
# the shadow at the edge, only where the cookie itself does not reach it
sh=np.ones((H,3)); a,b=int(.69*H),int(.865*H); sh[a:b]=np.minimum(1,edge[a:b]/bg[a:b]); k=np.clip((y-.655*H)/(.05*H),0,1); sh[:a]=1-(1-sh[a])*k[:a,None]; sh=smooth(sh,14)
x=np.arange(P); f=(np.clip(1-(P-1-x)/300,0,1)**2)[None,:,None]
pad=bg[:,None]*(1-(1-sh[:,None])*f)+np.random.default_rng(3).normal(0,.8,(H,P,1)); g=pad
blend=np.linspace(0,1,14)[None,:,None]; row=((y<.52*H)|(y>.7*H))[:,None,None]
# the photo ends in a straight line at the cookie's left side: round it off
q=(y/H-.6)/.075; c=np.where(np.abs(q)<1.25,4+20*np.abs(q)**2.6,0)[:,None]; cut=np.where(np.abs(q)[:,None]<1.25,np.clip((np.arange(40)[None]-c)/5+.5,0,1),1)[...,None]
enc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W+P}x{H}','-r',fps,'-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-crf','23','-preset','slow','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-movflags','+faststart','-an',str(TMP)],stdin=subprocess.PIPE)
for i,fr in enumerate(F):
    o=np.empty((H,W+P,3)); o[:,:P]=g; o[:,P:]=fr
    s=o[:,P:P+14]; o[:,P:P+14]=np.where(row,g[:,-1:]*(1-blend)+s*blend,s)
    o[:,P:P+40]=o[:,P:P+40]*cut+(o[:,P-1:P])*(1-cut); o=o.clip(0,255).astype('uint8'); enc.stdin.write(o.tobytes())
    if i in(0,len(F)-1): Image.fromarray(o).save(R/f"src/img/cookie-wide-{'first' if i==0 else 'last'}.webp",quality=80)
enc.stdin.close(); assert enc.wait()==0; TMP.replace(R/'src/video/cookie-wide.mp4')
v=[.3,.36,.42,.48,.54,.6,.66,.72,.78,.84,.9]; print(len(F),'frames; page colours:',[(q,'#%02X%02X%02X'%tuple(bg[int(q*H)].round().astype(int))) for q in [0,.05,.1,.2]+v+[.99]])
