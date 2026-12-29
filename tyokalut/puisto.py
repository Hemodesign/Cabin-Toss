# Puistomaisema omasta valokuvasta: python3 puisto.py <alkuperäinen kuva>. Peittää kaukana näkyvät ihmiset ja jättää kuvan tiedot (EXIF) pois.
import sys, numpy as np
from PIL import Image
im=np.asarray(Image.open(sys.argv[1]).convert('RGB'),float).copy(); k=im.shape[1]/1500
# Paikkaukset: (x keski, y ylä, y ala, puolileveys, siirto x) 1500 px leveän kuvan mitoissa
for cx,y0,y1,hw,dx in [(407,1176,1202,7,-16),(983,1190,1206,7,-15),(1022,1189,1207,6,-18),(1040,1189,1207,7,13),(1176,1184,1210,6,-13),(1194,1184,1210,7,15),(1470,1198,1219,7,-16)]:
    a,b,c,d=[int(round(v*k)) for v in (cx-hw,cx+hw,y0,y1)]; s=int(round(dx*k)); h,w=d-c,b-a
    fx=np.clip(np.minimum(np.arange(w),np.arange(w)[::-1])/3,0,1); fy=np.clip(np.minimum(np.arange(h),np.arange(h)[::-1])/3,0,1); m=np.minimum.outer(fy,fx)[...,None]
    im[c:d,a:b]=im[c:d,a:b]*(1-m)+im[c:d,a+s:b+s].copy()*m
o=Image.fromarray(im.clip(0,255).astype('uint8')); o.save('../img/puisto.jpg',quality=86,progressive=True)
print('nurmi', [im[int(y*k):int((y+40)*k)].reshape(-1,3).mean(0).round().tolist() for y in (1300,1500,1700)])
