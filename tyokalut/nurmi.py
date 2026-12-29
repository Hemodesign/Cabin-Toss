# Mökkimaisema ja saumaton nurmipinta: python3 nurmi.py <maisemakuva> <nurmikuva>
import sys,numpy as np
from PIL import Image
pan,gr=sys.argv[1:3]; P=Image.open(pan).convert('RGB'); G=Image.open(gr).convert('RGB'); k=G.height; o=(G.width-k)//2; G=G.crop((o+4,4,o+k-4,k-4))
P.save('../img/yard.jpg',quality=84,progressive=True)
p=np.asarray(P.resize((720,360)),float); print('nurmi/rivi',[(y,p[y].mean(0).round().tolist()) for y in range(220,360,20)])
tgt=p[250:345,150:600].reshape(-1,3)
g=np.asarray(G.resize((1024,1024),Image.LANCZOS),float)
# Saumaton toisto: reunat häivytetään puolikkaan siirretyn kopion päälle
r=np.roll(g,(512,512),(0,1)); a=np.minimum(np.arange(1024),np.arange(1024)[::-1])/170; a=np.clip(a,0,1); a=(a*a*(3-2*a)); w=np.minimum.outer(a,a)[...,None]
g=g*w+r*(1-w)
# Vaaleat apilat häivytetään nurmen sekaan
lum=g.mean(2,keepdims=True); lim=np.percentile(lum,80); g=g*np.minimum(1,(lim+(np.maximum(lum,lim)-lim)*.25)/np.maximum(lum,1)); mm=g.reshape(-1,3).mean(0); hot=np.clip((g[...,2:]-mm[2]-25)/30,0,1); g=g*(1-hot)+mm*hot
m=tgt.mean(0); m=np.array([m[0],m[1],max(m[2],30)]); g=(g/g.reshape(-1,3).mean(0))*m; g=m+(g-m)*.8
Image.fromarray(np.clip(g,0,255).astype('uint8')).save('../img/grass.jpg',quality=82); print('kohde',m)
