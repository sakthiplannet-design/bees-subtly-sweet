"""Takes the dark chocolate cheesecake out of its foil tray and puts it on a drawn plate -> src/img/newyear-cheesecake.webp
Everything on the cake is the real photo, except the front bottom corner that the tray hid, which is filled with crumb from beside it."""
import cv2,numpy as np
from pathlib import Path
R=Path(__file__).resolve().parent.parent
im=cv2.imread(str(R/'src/img/m-dark.webp'),-1);im=cv2.resize(im,(1600,1094),interpolation=cv2.INTER_LANCZOS4)
rgb=im[...,:3].astype(np.float32);H,W=rgb.shape[:2]
def poly(p,s=0):
    m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[np.array(p,np.int32)],255,cv2.LINE_AA);return cv2.GaussianBlur(m,(0,0),s) if s else m
inner=[(500,122),(640,130),(860,195),(1100,255),(1290,312),(1375,352),(1402,395),(1398,440),(1388,520),(1392,572),(1180,908),(1160,908),(240,622),(222,560),(206,505),(180,425),(330,250),(430,150)]
outer=[(470,90),(660,108),(880,178),(1095,215),(1300,285),(1400,345),(1415,400),(1410,470),(1400,560),(1392,572),(1180,908),(1160,908),(240,622),(218,560),(190,515),(165,430),(320,235),(420,130)]
# shavings that stick out past the straight edge: brown or very dark, unlike the grey foil
b,g,r=[rgb[...,i] for i in range(3)];food=((r-b>62)|(rgb.mean(-1)<62)).astype(np.uint8)*255
m=np.maximum(poly(inner),cv2.bitwise_and(poly(outer),food));m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8));m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
n,l,s,_=cv2.connectedComponentsWithStats((m>127).astype(np.uint8));m[l!=1+int(np.argmax(s[1:,4]))]=0
# the hidden corner: foil rim inside the cake outline gets crumb from further along the same side
rim=[(190,512),(224,512),(262,580),(300,612),(600,722),(800,790),(940,828),(1010,834),(1090,826),(1160,806),(1230,765),(1300,690),(1350,620),(1385,550),(1420,560),(1420,960),(190,960)]
hole=poly(rim).astype(np.float32)/255
shift=lambda dx,dy:cv2.warpAffine(rgb,np.float32([[1,0,dx],[0,1,dy]]),(W,H),borderMode=cv2.BORDER_REFLECT)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
side=np.clip((xx-1172)/14+.5,0,1)[...,None]                       # 0 long side, 1 short side
far=np.clip((xx-640)/60,0,1)[...,None];fill=(shift(400,170)*far+shift(-250,-22)*(1-far))*(1-side)+shift(-20,95)*side*.93
f=cv2.GaussianBlur(hole,(0,0),5)[...,None];rgb=rgb*(1-f)+fill*f
low=np.where(xx<1172,640+(xx-300)*.3115,908-(xx-1180)*1.585);rgb*=(1-.34*np.exp(-np.clip(low-yy,0,None)/26))[...,None]  # darker where it meets the plate
a=cv2.GaussianBlur(cv2.erode(m,np.ones((3,3),np.uint8)),(0,0),1.3).astype(np.float32)/255
# plate: white china with two gold lines, drawn at 1700 x 1130 with the cake at (50, 0)
PW,PH,CX,CY=1700,1130,850,630;y,x=np.mgrid[0:PH,0:PW].astype(np.float32);x0,y0=x-CX,y-CY
def ell(k,dy=0):r=np.sqrt((x0/800)**2+((y0-dy)/440)**2);return np.clip((k-r)*420,0,1)[...,None]
C=lambda r,g,b:np.array([b,g,r],np.float32)
light=(.5-.32*x0/800-.38*y0/440)[...,None]
out=np.zeros((PH,PW,3),np.float32);al=np.maximum(ell(1),ell(.985,24))
out[:]=C(150,112,96);put=lambda c,k:out*(1-k)+c*k
out=put(C(236,186,98)*(.72+.5*light),ell(1));out=put(C(255,247,236)*(.86+.15*light),ell(.982))
out=put(C(226,172,88)*(.8+.4*light),ell(.93));out=put(C(255,247,236)*(.86+.15*light),ell(.922))
out=put(C(214,190,176),ell(.735)*.75);out=put(C(255,248,239)*(.94-.12*light),ell(.727))
foot=np.zeros((PH,PW),np.uint8);cv2.fillPoly(foot,[np.array([(290,618),(1225,925),(1470,585),(560,330)],np.int32)],255)
for dx,dy,b,k in((-6,8,9,.55),(34,26,34,.38)):
    sh=cv2.GaussianBlur(cv2.warpAffine(foot,np.float32([[1,0,dx],[0,1,dy]]),(PW,PH)),(0,0),b).astype(np.float32)[...,None]/255;out=put(C(84,40,34),sh*k)
A=np.zeros((PH,PW,1),np.float32);A[:H,50:50+W,0]=a[:PH];F=np.zeros((PH,PW,3),np.float32);F[:H,50:50+W]=rgb
out=out*(1-A)+F*A;al=np.maximum(al,A)
o=np.dstack([out,al[...,0]*255]);ys,xs=np.where(al[...,0]>.02);o=np.clip(o[ys.min():ys.max()+1,xs.min():xs.max()+1],0,255).astype(np.uint8)
o=cv2.resize(o,(1000,round(o.shape[0]*1000/o.shape[1])),interpolation=cv2.INTER_AREA);print(o.shape)
cv2.imwrite(str(R/'src/img/newyear-cheesecake.webp'),o,[cv2.IMWRITE_WEBP_QUALITY,86])
