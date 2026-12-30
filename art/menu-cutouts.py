from PIL import Image,ImageDraw,ImageFilter
import numpy as np
P={'biscoff':[(62,505),(75,455),(110,415),(180,380),(300,345),(430,318),(560,295),(650,287),(740,292),(800,315),(845,365),(885,430),(925,490),(938,540),(925,590),(890,630),(858,660),(835,715),(800,745),(700,765),(560,800),(430,845),(330,880),(285,884),(240,865),(210,815),(170,795),(130,765),(105,715),(85,640),(68,560)],
'dark':[(45,520),(60,480),(110,420),(170,360),(230,310),(290,282),(350,275),(450,285),(560,305),(670,330),(740,352),(780,385),(792,425),(775,480),(740,540),(700,600),(695,660),(675,735),(640,770),(590,783),(530,775),(430,750),(330,715),(250,690),(210,670),(180,630),(150,600),(100,580),(60,555)]}
for n,p in P.items():
    im=Image.open(n+'.png').convert('RGBA'); p=np.array(p,float); q=[]
    for i in range(len(p)):
        a,b,c,d=[p[(i+k)%len(p)] for k in(-1,0,1,2)]
        for t in np.linspace(0,1,12,endpoint=False): q.append(tuple(2*(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))))
    m=Image.new('L',(im.width*2,im.height*2),0); ImageDraw.Draw(m).polygon(q,fill=255); m=m.resize(im.size,Image.LANCZOS).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.1)); im.putalpha(m); im=im.crop(im.getbbox()); im.save(f'm-{n}.png')
O='/home/user/bees-subtly-sweet/src/img/'
def out(im,name,w,q=84): im=im.crop(im.getbbox()); im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); im.save(O+name+'.webp',quality=q); print(name,im.size)
out(Image.open('m-biscoff.png'),'m-biscoff',800);out(Image.open('m-dark.png'),'m-dark',800)
b=Image.open('c-real-blueberry.png');out(b,'m-blueberry',760)
c=Image.open('c-cookies.png');out(c.crop((0,0,int(c.width*.522),c.height)),'m-coconut',800)
out(Image.open('c-tray.png'),'m-popcorn',800)
v=Image.open(O+'real-velvet.webp').convert('RGBA');out(v,'m-velvet',900)
for n in['choc','white','hazel','berry','shard']: out(Image.open(f'p-{n}.png'),'f-'+n,260,86)
