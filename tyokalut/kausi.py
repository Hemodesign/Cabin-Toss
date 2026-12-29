# Kevät-, syksy- ja talvimaisema mökkikuvasta p3.jpg. Aja tässä kansiossa: python3 kausi.py
import numpy as np, colorsys
from PIL import Image, ImageDraw, ImageFilter
W,H=1920,960; P=np.asarray(Image.open('p3.jpg').convert('RGB'),float)/255; Y,X=np.mgrid[0:H,0:W]
def blur(a,s):
    a=np.asarray(a,float)
    if a.ndim==3: return np.stack([blur(a[...,i],s) for i in range(a.shape[2])],-1)
    k=np.exp(-np.arange(-int(3*s),int(3*s)+1)**2/(2*s*s)); k/=k.sum(); r=len(k)//2
    f=lambda v: np.apply_along_axis(lambda q:np.convolve(np.pad(q,r,'edge'),k,'valid'),0,v)
    return f(f(a).T).T
def poly(*p,f=1.2): m=Image.new('L',(W,H)); ImageDraw.Draw(m).polygon(p,fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(f)),float)/255
def noise(sx,sy,seed):
    r=np.random.default_rng(seed).random((int(H/sy)+3,int(W/sx)+3)); return np.asarray(Image.fromarray((r*255).astype('uint8')).resize((int((r.shape[1])*sx),int(r.shape[0]*sy)),Image.BICUBIC),float)[:H,:W]/255
sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mix=lambda a,b,m: a*(1-m[...,None])+b*m[...,None]
C=lambda *c: np.ones((H,W,3))*np.array(c)
L=P@np.array([.3,.59,.11]); mx=P.max(-1); mn=P.min(-1); S=(mx-mn)/np.maximum(mx,1e-3)
lawn=poly((0,672),(110,655),(300,664),(440,648),(470,628),(690,632),(800,642),(806,646),(930,646),(1200,645),(1400,633),(1600,626),(1920,620),(1920,960),(0,960),f=2)
dock=poly((843,546),(913,546),(934,646),(801,646)); house=poly((483,480),(540,410),(576,408),(576,376),(608,376),(608,407),(742,403),(796,500),(778,505),(780,622),(680,612),(660,632),(506,632),(506,482))
roof=poly((483,476),(540,409),(742,402),(690,476)); porch=poly((700,492),(727,480),(778,486),(797,501),(776,494),(760,492)); boat=poly((918,570),(955,556),(1005,542),(1025,546),(1035,560),(1028,585),(1000,600),(945,600)); refl=poly((925,598),(945,598),(1000,598),(1030,588),(1037,612),(1000,638),(945,642),(922,615),f=3)
treeL=sm(660,600,X+.0)*sm(500,455,Y); treeR=sm(1470,1500,X)*sm(625,600,Y); tree=np.maximum(treeL,treeR)*(1-house)
far=sm(368,376,Y)*sm(440,434,Y)*(1-house)
# Taustan väri latvojen takana riveittäin
row=lambda a,b: np.median(P[:,a:b],1)
R0=blur(np.repeat(row(1330,1460)[:,None],3,1),3)[:,1]; L0=blur(np.repeat(row(650,700)[:,None],3,1),3)[:,1]
bg=np.where((X>960)[...,None],R0[:,None,:],L0[:,None,:]); Lb=bg@np.array([.3,.59,.11])
chroma=sm(-.02,.06,P[...,1]-P[...,2]); up=sm(376,366,Y)+sm(494,506,Y)
leaf=tree*chroma*np.maximum(up*sm(.16,.34,S)*sm(-.02,.10,np.where(X<960,Lb-.03,Lb+.02)-L),(1-up)*sm(.42,.62,S)*sm(.16,.26,L)*sm(.62,.5,L))
leaf=np.clip(blur(np.asarray(Image.fromarray((leaf*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)),float)/255,.9),0,1)
runko=np.zeros((H,W))
for p in [((40,0),(74,0),(82,430),(100,560),(122,655),(66,655),(56,520),(50,430)),((158,0),(192,0),(196,430),(203,560),(222,650),(146,650),(158,540),(154,430)),((310,0),(336,0),(328,200),(318,430),(312,500),(292,600),(296,650),(238,650),(262,590),(284,500),(290,430),(304,200)),((1706,230),(1714,230),(1724,430),(1738,592),(1716,592),(1708,430)),((1798,0),(1816,0),(1830,250),(1844,430),(1862,592),(1834,592),(1816,430),(1812,250)),((1890,60),(1904,60),(1900,430),(1894,520),(1886,592),(1868,592),(1880,500),(1884,430))]: runko=np.maximum(runko,poly(*p,f=1.5))
leaf=leaf*(1-.75*runko)
bush=np.maximum(poly((484,560),(660,560),(690,632),(480,632),f=5)*sm(.02,.1,P[...,1]-P[...,2])*sm(-.02,.03,P[...,1]-P[...,0]*.9),0)
reed=sm(500,540,Y)*(1-lawn)*(1-house)*(1-dock)*(1-boat)*sm(.02,.12,P[...,1]-P[...,2])*sm(.75,.5,L)
def out(a,n): Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(f'../img/{n}.jpg',quality=85,progressive=True)
def tone(rgb,k): return np.array(rgb)*k[...,None]
def specks(a,n,cols,y0,y1,seed,xs=None):      # lehtiä tai kukkia nurmelle, koko kasvaa lähemmäs
    im=Image.fromarray((np.clip(a,0,1)*255).astype('uint8')); d=ImageDraw.Draw(im,'RGBA'); r=np.random.default_rng(seed); ls=np.asarray(blur(L,2))
    for _ in range(n):
        y=y0+(y1-y0)*r.random()**1.5; x=r.uniform(*(xs or (0,W))); 
        if lawn[int(y),min(int(x),W-1)]<.9: continue
        s=.7+(y-620)/340*3.2; s*=r.uniform(.6,1.2); c=np.array(cols[r.integers(len(cols))])*np.clip(ls[int(y),min(int(x),W-1)]/.42,.45,1.1); d.ellipse((x-s*1.3,y-s*.55,x+s*1.3,y+s*.55),fill=(*np.clip(c,0,255).astype(int),215))
    return np.asarray(im,float)/255
# --- Syksy
a=P.copy(); v=noise(90,70,1)*.6+noise(26,22,2)*.4
gold=mix(C(1.02,.70,.10),C(.98,.50,.08),sm(.45,.7,v)); a=mix(a,gold*(np.clip(L*1.75+.16,0,1.1))[...,None],leaf*.92)
v=noise(26,46,3)*.7+noise(9,14,4)*.3; band=(far*sm(.5,.36,L)+sm(434,440,Y)*sm(505,480,Y)*(1-house)*sm(.42,.34,L)*.75)*(1-tree*.6)
a=mix(a,mix(C(.95,.62,.12),C(.90,.38,.10),sm(.4,.7,noise(24,30,5)))*(L*1.7+.06)[...,None],band*sm(.44,.64,v)*.62)
g=(L*1.0)[...,None]; dull=np.array([1.12,1.02,.42])*g*1.06; a=mix(a,dull,lawn*.62*(1-dock)); a=mix(a,np.array([1.35,.98,.45])*g*1.05,np.clip(reed+bush*.8,0,1)*.7)
a=mix(a,(a*.55+L[...,None]*.45)*np.array([1.0,1.0,1.03]),sm(420,300,Y)*(1-leaf)*.55)
a=specks(a,2600,[(236,178,38),(226,146,30),(244,200,70),(196,104,34)],640,955,7); out(a,'syksy')
# --- Kevät: viileämpi aamu, hiirenkorvat, vanhaa heinää nurmessa
a=P.copy(); skyw=sm(620,560,Y)*(1-house); cool=(P*.45+L[...,None]*.55)*np.array([.96,1.03,1.13])+.02; a=mix(a,cool,skyw*.8*(1-leaf))
bgc=(bg*.45+Lb[...,None]*.55)*np.array([.96,1.03,1.13])+.02
bud=np.array([1.0,1.08,.36])*(L*1.25+.22)[...,None]; th=leaf*(.50+.35*noise(7,6,8)); a=mix(a,mix(bgc,bud,np.full((H,W),.76)),th)
a=mix(a,(P*.6+L[...,None]*.4)*np.array([.98,1.12,1.0]),far*.6)
g=L[...,None]; fresh=np.array([.98,1.10,.46])*(g*1.02+.06); straw=np.array([1.22,1.06,.62])*(g*1.0+.08); pv=sm(.46,.72,noise(170,34,9)*.6+noise(40,12,10)*.4)
a=mix(a,mix(fresh,straw,pv*.62),lawn*.92*(1-dock)); a=mix(a,np.array([1.22,1.08,.72])*(g*1.05+.06),np.clip(reed,0,1)*.75); a=mix(a,np.array([.95,1.12,.5])*(g*1.15+.04),bush*.7)
a=mix(a,P*np.array([.93,1.0,1.1]),house*.6)
ice=sm(436,440,Y)*sm(456,446,Y+4*noise(60,400,11))*(1-house)*(1-tree)*sm(.35,.6,noise(120,400,12)); a=mix(a,C(.84,.90,.95),ice*.75)
a=specks(a,150,[(250,250,250),(240,244,255)],660,730,13,(0,430)); out(a,'kevat')
# --- Talvi
skyc=(P*.42+L[...,None]*.58); a=skyc*mix(C(.96,1.0,1.10),C(1.10,.95,1.0),sm(230,370,Y))+.03; a=np.clip(a,0,1); bgw=(bg*.42+Lb[...,None]*.58)*np.where((Y<300)[...,None],np.array([.96,1.0,1.10]),np.array([1.10,.95,1.0]))+.03
# metsä ja jää
farT=sm(354,360,Y)*sm(440,434,Y)*(1-house)*np.maximum(sm(.62,.46,blur(L,.8)),sm(370,390,Y))
hz=blur(np.where((Y>380)&(Y<434),L,np.nan_to_num(np.median(L[384:432],0))[None,:]),18); fr=np.clip(L*np.minimum(1,.20/np.maximum(hz,.01))*1.25+.17,0,.80); a=mix(a,tone([.90,.97,1.10],fr),farT); n=noise(260,16,20)*.6+noise(70,6,21)*.4
icec=mix(C(.80,.85,.94),C(.93,.93,.97),np.clip(.25+.6*sm(437,640,Y)+.35*(n-.5),0,1)); wat=sm(434,438,Y)*(1-lawn)*(1-house)*(1-dock)*(1-boat)
wl=np.maximum(blur(np.where(Y>495,L,0),1),0); trunkL=sm(330,315,X)*sm(.40,.22,S)*sm(.60,.45,np.abs(L-.35)); keep=runko*sm(428,434,Y)
stalk=sm(500,520,Y)*sm(.02,.10,P[...,1]-P[...,2])*sm(.74,.5,L); lf=np.clip(leaf,0,1)*sm(.02,.12,.62-L)
runko=runko*np.where((X>1695)&(X<1745),sm(240,420,Y),1)*np.where(X>1862,np.maximum(sm(70,330,Y),(X<1868)*1.),1); leaf=leaf*sm(470,444,Y)*(1-runko); keep=runko; a=mix(a,icec,wat*(1-keep)); a=mix(a,mix(C(.62,.54,.46),C(.95,.95,.97),sm(.2,.62,L)),wat*np.clip(stalk*.6,0,1)*(1-keep))
# rungot viileiksi, oksat kuuraan
bark=(P*.25+L[...,None]*.75)*np.array([.97,1.0,1.06]); a=mix(a,bark,np.maximum(keep,tree*(1-leaf)*sm(.30,.12,S)*sm(.5,.3,np.abs(L-.4))*0))
d=np.clip((L-.06)/.42,0,1); frost=mix(C(.47,.46,.52),C(.97,.98,1.0),d**.8); a=mix(a,frost,leaf*(.70+.3*noise(6,5,22))*(1-keep))
# talo: kylmempi valo, lumikatto, valo ikkunassa
a=mix(a,(P*.8+L[...,None]*.2)*np.array([.95,.98,1.08])+.02,house)
for m,sh in ((roof,1),(porch,1)):
    up=np.maximum(m,np.maximum(np.roll(m,-7,0),np.roll(m,-4,0)))*(1-poly((576,376),(608,376),(608,407),(576,410),f=.8)); t=sm(-3,3,(X-690)*0+(Y-404)) ; a=mix(a,mix(C(.88,.90,.97),C(.97,.96,.97),noise(60,20,23)*.6+.2*t),up)
a=mix(a,C(.96,.96,.99),poly((574,372),(610,372),(609,380),(575,380),f=1)); a=mix(a,C(1.0,.80,.42),poly((574,508),(608,508),(608,554),(574,554),f=1)*sm(.42,.22,L))
a=mix(a,mix(C(.55,.58,.68),C(.95,.96,.99),np.clip(sm(.10,.42,L)*.7+.35,0,1)),np.clip(bush*1.3,0,1)*sm(566,585,Y))
# laituri ja vene lumen alla
a=mix(a,mix(C(.70,.75,.86),C(.95,.95,.98),sm(.15,.45,blur(L,2.2))),dock*sm(545,552,Y)*.95); a=mix(a,icec,refl*(1-boat)); a=mix(a,(P*.6+L[...,None]*.4)*np.array([1,1.02,1.1])+.02,boat); a=mix(a,C(.95,.96,.99),poly((922,569),(955,556),(1005,541),(1026,545),(1033,558),(1000,562),(950,566),f=1.5)*.95); a=mix(a,C(.66,.73,.86),poly((930,599),(1000,599),(1032,585),(1036,594),(1002,608),(940,608),f=3)*.7)
# hanki: ruohon rakenne pois, varjot sinisiksi
s1,s2=blur(L,4),blur(L,13); lo=np.where(Y<700,s1,s2); lo=s1*(1-sm(640,800,Y))+s2*sm(640,800,Y); base=np.interp(np.arange(H),[620,700,800,960],[.42,.46,.44,.40])[:,None]; t=sm(.42,1.12,lo/base)
snow=mix(C(.66,.73,.88),C(.985,.965,.955),t); snow*= (1+.035*(noise(120,12,24)-.5)+.02*(noise(3,2,25)-.5))[...,None]; snow=mix(snow,C(.892,.900,.942),sm(670,860,Y)*.88); reuna=sm(500,470,X)*0+1; lw=np.maximum(blur(lawn,1),blur(poly((0,660),(110,646),(300,654),(440,640),(470,624),(690,627),(800,638),(930,640),(1200,638),(1400,626),(1600,619),(1920,613),(1920,960),(0,960),f=2),7))*(1-dock)*(1-house*sm(628,620,Y)); shore=lw
edge=sm(585,622,Y)*(1-lawn)*(1-house)*(1-dock)*(1-boat)*(1-keep)*sm(.5,.3,L); a=mix(a,C(.90,.92,.965),edge*.9); a=mix(a,snow,lw*(1-keep*sm(660,640,Y))); out(a,'talvi')
