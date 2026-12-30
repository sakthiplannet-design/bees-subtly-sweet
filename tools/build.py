"""python3 tools/build.py https://the-address.in  ->  dist/ ready to put online"""
import json,re,shutil,subprocess,sys,datetime
from pathlib import Path
R=Path(__file__).resolve().parent.parent; url=sys.argv[1].rstrip('/'); D=R/'dist'
shutil.rmtree(D,ignore_errors=True); shutil.copytree(R/'src',D)
for src,out in(('seller/main.js','seller.js'),('account/main.js','account.js'),('account/me.js','me.js'),('box/main.js','box.js')): subprocess.run(['npx','esbuild',src,'--bundle','--minify','--format=esm','--target=es2021',f'--outfile={D}/{out}','--log-level=error'],cwd=R,check=True)
M=json.loads(subprocess.check_output(['node','-e',"global.window={};require('./src/settings.js');console.log(JSON.stringify(window.BEES))"],cwd=R))
offer=lambda n,p,d='':{"@type":"Offer","price":p,"priceCurrency":"INR","itemOffered":{"@type":"Product","name":n,**({"description":d} if d else {})}}
ld={"@context":"https://schema.org","@type":"Bakery","name":"Bee's Subtly Sweet","url":url+'/',"image":url+"/share.jpg","address":{"@type":"PostalAddress","addressLocality":"Chennai","addressRegion":"Tamil Nadu","addressCountry":"IN"},"areaServed":"Chennai","priceRange":"₹50 to ₹300","sameAs":["https://www.instagram.com/bees.subtly.sweet"],
"makesOffer":[offer(f"{f['name']} cheesecake, {s['name'].lower()}",s['price']) for f in M['cheesecakes']['flavours'] for s in M['cheesecakes']['sizes']]+[offer(c['name'].rstrip('s')+' millet cookie',c['price'],'About 40g') for c in M['cookies']]+[offer('Popcorn cookies, 100g',M['popcorn']['pricePer100g'])]}
if M['whatsapp']: ld['telephone']='+'+M['whatsapp']
t="Bee's Subtly Sweet, home bakery in Chennai"; d="Baked cheesecakes, millet cookies and popcorn cookies. Build your box and order online."
head=f'''<link rel="canonical" href="{url}/">
<meta property="og:type" content="website"><meta property="og:url" content="{url}/">
<meta property="og:title" content="{t}"><meta property="og:description" content="{d}">
<meta property="og:image" content="{url}/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False)}</script>'''
p=D/'index.html'; h=p.read_text(); assert '<!--live-head-->' in h; h=re.sub(r'<meta name="claude:search"[^>]*>\n','',h); p.write_text(h.replace('<!--live-head-->',head))
(D/'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {url}/sitemap.xml\n')
(D/'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{url}/</loc><lastmod>{datetime.date.today()}</lastmod></url></urlset>\n')
(D/'404.html').write_text('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found</title><link rel="stylesheet" href="/style.css"><body style="background:var(--blue)"><div style="padding:18vh 24px;display:grid;gap:20px;justify-items:start"><h2>This page has been eaten</h2><p>The menu is still here.</p><a class="add wa" href="/">See the menu</a></div></body></html>')
print('built',sum(f.stat().st_size for f in D.rglob('*') if f.is_file())//1024,'KB', '' if M['whatsapp'] else '| WARNING: no WhatsApp number', '' if M['fssai'] else '| WARNING: no FSSAI number')
