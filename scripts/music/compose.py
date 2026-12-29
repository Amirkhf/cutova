"""Musiques de fond de Cutova : compositions originales, jouées avec de vrais instruments enregistrés (VSCO-2-CE et VCSL, CC0)."""
from kit import *
from fractions import Fraction
import sys
from scipy.signal import resample_poly, butter, sosfilt
rng=np.random.default_rng(42)
V=R+'*/VSCO-2-CE/'
OCT={'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}
def nm(s): m=re.match(r'([A-G]#?)(\d)',s); return 12*(int(m[2])+2)+OCT[m[1]]-0 if 0 else 12*(int(m[2])+2)+OCT[m[1]]
def bank(pat,rx):
    d={}
    for p in glob.glob(V+pat):
        m=re.search(rx,os.path.basename(p)); 
        if m: d[nm(m[1])]=p
    return d
B={'piano':{21+2*int(p[-7:-4]):p for p in glob.glob(V+'Keys/Upright Piano/*.wav') if int(p[-7:-4])<=36},
 'violin':bank('Strings/Violin Section/susVib/*','_([A-G]#?[0-9])_v1'),'violinf':bank('Strings/Violin Section/susVib/*','_([A-G]#?[0-9])_v2'),
 'cello':bank('Strings/Cello Section/susvib/*','_([A-G]#?[0-9])_v1_1'),'cellof':bank('Strings/Cello Section/susvib/*','_([A-G]#?[0-9])_v3_1'),
 'spic':bank('Strings/Cello Section/spic/*','_([A-G]#?[0-9])_v2_RR1'),'spics':bank('Strings/Cello Section/spic/*','_([A-G]#?[0-9])_v1_RR1'),
 'horn':bank('Brass/F Horn/sus/*','_([A-G]#?[0-9])_v2')}
HIT={'kick':glob.glob(V+'*/drums/bass/bdrum_mp_1.wav')+glob.glob(V+'**/bdrum_mp_1.wav',recursive=True),'boom':glob.glob(V+'**/bdrum_ff_1.wav',recursive=True),'wood':glob.glob(R+'*/VCSL/**/wood_click_pp_rr1.wav',recursive=True),'wood2':glob.glob(R+'*/VCSL/**/wood_click_f_rr1.wav',recursive=True),'clave':glob.glob(R+'*/VCSL/**/Claves1*.wav',recursive=True),'timp':glob.glob(V+'**/Timpani3_Hit_v3_rr1_Sum.wav',recursive=True)}
cache={}
def raw(p):
    if p not in cache:
        a=onset(load(p)); cache[p]=a/np.abs(a).max()
    return cache[p]
def note(ins,p):
    k=(ins,p)
    if k in cache: return cache[k]
    b=B[ins]; n=min(b,key=lambda x:abs(x-p)); a=raw(b[n]); r=2**((p-n)/12)
    if r!=1:
        t=np.arange(0,len(a)-2,r); i=t.astype(int); f=(t-i)[:,None]; a=a[i]*(1-f)+a[i+1]*f
    cache[k]=a.astype(np.float32); return cache[k]
class Song:
    def __init__(s,bpm,beats): s.b=60/bpm; s.n=int(beats*s.b*SR); s.x=np.zeros((s.n,2),np.float32); s.w=np.zeros((s.n,2),np.float32)
    def put(s,a,t,g,pan,wet):
        i=int(t*SR)%s.n; a=a*np.array([g*np.cos((pan+1)*np.pi/4),g*np.sin((pan+1)*np.pi/4)],np.float32)*1.414
        # Boucle parfaite : ce qui dépasse la fin revient au début.
        while len(a):
            k=min(len(a),s.n-i); s.x[i:i+k]+=a[:k]; s.w[i:i+k]+=a[:k]*wet; a=a[k:]; i=0
    def play(s,ins,p,beat,dur,g=.5,pan=0,wet=.25):
        a=note(ins,p); L=dur*s.b; sus=ins in('violin','cello','violinf','cellof','horn')
        rel=.5 if ins=='piano' else .45 if sus else .15; n=min(len(a),int((L+rel)*SR)); a=a[:n].copy(); r=min(n,int(rel*SR)); a[-r:]*=(np.cos(np.linspace(0,np.pi,r))*.5+.5)[:,None]
        if sus: k=min(n,int(.12*SR)); a[:k]*=np.linspace(0,1,k)[:,None]
        s.put(a,beat*s.b+rng.normal(0,.005 if not sus else .01),g*rng.uniform(.9,1.05),pan,wet)
    def hit(s,k,beat,g=.5,pan=0,wet=.15): s.put(raw(HIT[k][0])[:int(3*SR)],beat*s.b,g,pan,wet)
    def done(s,name):
        n=int(2.2*SR); ir=rng.normal(0,1,(n,2))*np.exp(-np.arange(n)/SR*3.2)[:,None]; ir=sosfilt(butter(2,[250,5200],'band',fs=SR,output='sos'),ir,axis=0); ir/=np.sqrt((ir**2).sum(0))
        h=np.zeros((s.n,2)); m=min(n,s.n); h[:m]=ir[:m]
        rev=np.fft.irfft(np.fft.rfft(s.w,axis=0)*np.fft.rfft(h,axis=0),s.n,axis=0)
        y=s.x+rev; y=sosfilt(butter(2,35,'high',fs=SR,output='sos'),np.vstack([y,y]),axis=0)[s.n:]
        y/=np.sqrt((y**2).mean())/.12; y=np.tanh(y*1.05)/1.0; y*=.89/max(.89,np.abs(y).max())
        os.makedirs('out',exist_ok=True)
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-c:a','libmp3lame','-b:a','112k','-map_metadata','-1','out/'+name+'.mp3'],input=y.astype(np.float32).tobytes(),check=True); print(name,round(s.n/SR,1),'s')
def ch(root,kind='M'): return [root+i for i in {'M':(0,4,7),'m':(0,3,7),'7':(0,4,7,10),'M7':(0,4,7,11),'m7':(0,3,7,10),'s':(0,5,7)}[kind]]
C=60
def near(notes,c): return sorted(min((n+12*k for k in range(-3,4)),key=lambda x:abs(x-c)) for n in notes)

def matin():
    P=[(C,'M'),(C+7,'M'),(C+9,'m'),(C+5,'M7')]*2+[(C+5,'M'),(C+7,'M'),(C+9,'m'),(C+7,'M')]; s=Song(92,48); M=[76,None,79,77,76,74,72,None,74,None,76,None,72,None,69,None]
    for i,(r,k) in enumerate(P):
        t=i*4; c=near(ch(r,k),64); s.play('piano',near([r],45)[0],t,4,.55,-.15)
        for j,x in enumerate([0,1,2,1,2,1,0,2]): s.play('piano',c[x]+(12 if j==4 else 0),t+j/2,1.2,.26+.05*(j==0),.15)
        if i>=2: s.play('cello',near([r],48)[0],t,4,.16,.3,.6); [s.play('violin',n,t,4,.07,-.35,.7) for n in near(ch(r,k)[:3],70)]
    for i,m in enumerate(M*2+[81,None,79,None,77,None,79,None,76,None,74,None,74,None,71,None]):
        if m: s.play('piano',m,i+0,1.6,.38,.05,.4)
    s.done('matin-clair')
def souvenir():
    P=[(62,'M'),(69,'M'),(71,'m'),(66,'m'),(67,'M'),(62,'M'),(64,'m'),(69,'7')]*2; s=Song(100,48); M=[78,None,81,78,76,None,74,None,73,71,None,None,74,None,71,69,None,66,67,71,76,73,None,None]
    for i,(r,k) in enumerate(P):
        t=i*3; c=near(ch(r,k)[:3],62); s.play('piano',near([r],43)[0],t,2.6,.5,-.2); [s.play('piano',n,t+b,.9,.2,.15) for b in(1,2) for n in c]
        if i>7: [s.play('violin',n,t,3,.075,-.3,.7) for n in near(ch(r,k)[:3],69)]; s.play('cello',near([r],50)[0],t,3,.14,.3,.6)
    for i,m in enumerate(M*2):
        if m: s.play('piano',m+(0 if i<24 else 0),i,1.7,.4,.05,.45)
    s.done('souvenir')
def douceur():
    P=[(57,'m7'),(53,'M7'),(60,'M'),(55,'M')]*2+[(53,'M7'),(57,'m'),(50,'m7'),(55,'s')]; s=Song(68,48); M=[(0,76,2),(2,72,1),(3,74,1),(4,72,3),(8,79,2),(10,76,2),(12,74,3),(16,76,2),(18,81,2),(20,79,3),(24,76,1.5),(25.5,74,.5),(26,72,2),(28,71,3),(32,69,2),(34,72,2),(36,76,3),(40,74,2),(42,77,2),(44,74,2),(46,71,2)]
    for i,(r,k) in enumerate(P):
        t=i*4; c=near(ch(r,k),59); s.play('piano',near([r],41)[0],t,4,.45,-.15,.35); [s.play('piano',n,t+.5+j*.5,3.2-j*.4,.2,.1,.4) for j,n in enumerate(c)]
        [s.play('violin',n,t,4,.06,-.3,.8) for n in near(ch(r,k)[1:3],67)]; s.play('cello',near([r],45)[0],t,4,.13,.3,.7)
    for b,m,d in M: s.play('piano',m,b,d,.36,.05,.5)
    s.done('douceur')
def elan():
    P=[(62,'m'),(58,'M'),(65,'M'),(60,'M')]*3+[(55,'m'),(58,'M'),(62,'m'),(57,'M')]; s=Song(122,64)
    for i,(r,k) in enumerate(P):
        t=i*4; c=near(ch(r,k),57); lo=near([r],40)[0]
        for j in range(8): s.play('spic',c[[0,2,1,2,0,2,1,2][j]],t+j/2,.4,.34+.1*(j%4==0),.2)
        for j in range(4): s.play('spic',lo,t+j,.5,.4,-.2)
        if i>3: [s.play('violinf',n,t,4,.11,-.35,.5) for n in near(ch(r,k),72)]; s.play('cellof',lo+12,t,4,.16,.3,.4)
        if i>7: s.play('horn',near([r],58)[0],t,3.6,.2,.1,.6); s.hit('timp',t,.35); s.hit('kick',t+2.5,.3)
        if i>3: s.hit('kick',t,.45); s.hit('kick',t+2,.35)
    s.hit('boom',32,.4,0,.5); s.done('elan')
def balade():
    P=[(55,'M'),(64,'m'),(60,'M'),(62,'M')]*3; s=Song(106,48); M=[(0,74,.5),(.5,76,.5),(1,79,1.5),(4,78,.5),(4.5,76,.5),(5,74,1.5),(8,72,.5),(8.5,74,.5),(9,76,1),(10,79,1),(12,78,1),(13,76,.5),(13.5,74,1.5)]
    for i,(r,k) in enumerate(P):
        t=i*4; c=near(ch(r,k),62); lo=near([r],43)[0]
        for b,n in((0,lo),(1.5,lo+7),(2,lo),(3.5,lo+7)): s.play('spics',n,t+b,.5,.55,-.1)
        for b in(1,2.5,3): [s.play('piano',n,t+b,.35,.2,.2) for n in c]
        for b in(1,3): s.hit('wood',t+b,.25,.3)
        for b in(0,2): s.hit('kick',t+b,.3)
        if i%4==3: s.hit('clave',t+3.5,.12,-.3)
    for q in(0,16,32):
        for b,m,d in M: s.play('piano',m,q+b,d,.4,0,.3)
        if q: [s.play('violin',n,q+4*j,4,.07,-.3,.7) for j in range(4) for n in near(ch(*P[j])[:3],69)]
    s.done('balade')
def suspense():
    P=[(52,'m'),(48,'M'),(52,'m'),(47,'M')]*2; s=Song(76,32)
    for i,(r,k) in enumerate(P):
        t=i*4; lo=near([r],40)[0]; s.play('cellof',lo,t,4,.3,.2,.5); s.play('cello',lo+12,t,4,.14,-.2,.6)
        for j in range(8): s.play('spics',lo+(12 if j%2 else 0),t+j/2,.3,.34 if j%4 else .5,.1,.35)
        s.hit('timp',t,.45,0,.4); 
        if i%2: s.hit('timp',t+3.5,.25,0,.4)
        if i>1: [s.play('violin',n,t,4,.06,-.3,.8) for n in near(ch(r,k)[:2],79)]
        s.hit('clave',t+2,.05,.4,.8)
    s.done('suspense')
def fierte():
    P=[(63,'M'),(58,'M'),(60,'m'),(56,'M')]*4; s=Song(112,64); M=[(0,75,1),(1,77,1),(2,79,2),(4,77,1.5),(5.5,75,.5),(6,74,2),(8,75,1),(9,79,1),(10,82,2),(12,80,1.5),(13.5,79,.5),(14,75,2)]
    for i,(r,k) in enumerate(P):
        t=i*4; c=near(ch(r,k),63); lo=near([r],41)[0]; s.play('piano',lo,t,4,.45,-.15)
        for j in range(8): [s.play('piano',n,t+j/2,.45,.15+.05*(j%4==0),.15) for n in(c if j%2==0 else c[1:])]
        if i>3: s.play('cello',lo+12,t,4,.17,.3,.5); [s.play('violin',n,t,4,.075,-.35,.6) for n in near(ch(r,k),70)]; [s.hit('kick',t+b,.33) for b in range(4)]; [s.hit('wood2',t+b,.09,.3) for b in(1,3)]
        if i>7: [s.play('spics',c[j%3],t+j/2,.3,.25,.25) for j in range(8)]
    for q in(16,32,48):
        for b,m,d in M: s.play('piano',m,q+b,d,.38,0,.35); (q==48) and s.play('violinf',m,q+b,d,.13,-.2,.5)
    s.done('fierte')
def lumiere():
    P=[(53,'M7'),(50,'m7'),(58,'M7'),(60,'s')]*2; s=Song(60,32)
    for i,(r,k) in enumerate(P):
        t=i*4; s.play('cello',near([r],41)[0],t,4.2,.22,.3,.8); [s.play('violin',n,t,4.2,.09,-.3,.9) for n in near(ch(r,k),67)]; [s.play('cello',n,t,4.2,.08,.1,.8) for n in near(ch(r,k)[:3],58)]
        for j,b in enumerate((1,2.5,3)): s.play('piano',near(ch(r,k),76)[j%3],t+b,2,.17,.2-.2*j,.9)
    s.done('lumiere')
def jeu():
    P=[(60,'M'),(57,'m'),(62,'m'),(67,'7')]*3; s=Song(128,48); M=[(0,72,.4),(.5,76,.4),(1,79,.4),(2,76,.4),(2.5,79,.4),(3,84,.7),(4,81,.4),(5,79,.4),(6,76,.4),(7,72,.7),(8,74,.4),(8.5,77,.4),(9,81,.4),(10,77,.4),(11,74,.7),(12,79,.4),(13,77,.4),(14,74,.4),(15,71,.7)]
    for i,(r,k) in enumerate(P):
        t=i*4; lo=near([r],45)[0]; c=near(ch(r,k)[:3],60)
        for b in(0,2): s.play('spics',lo if b==0 else lo+7-(12 if lo>46 else 0),t+b,.4,.55,-.1)
        for b in(1,3): [s.play('spics',n,t+b,.3,.24,.2) for n in c]
        for b in(.5,1.5,2.5,3.5): s.hit('wood',t+b,.18,.35)
        s.hit('clave',t+3,.1,-.35)
    for q in(0,16,32):
        for b,m,d in M: s.play('piano',m+(12 if q==32 and m<79 else 0),q+b,d,.42,.05,.25)
    s.done('petit-jeu')
def final():
    P=[(60,'M'),(55,'M'),(57,'m'),(53,'M')]*2+[(53,'M'),(55,'M'),(60,'M'),(55,'M')]; s=Song(84,48); M=[(0,67,2),(2,72,2),(4,71,3),(7,67,1),(8,72,2),(10,76,2),(12,74,2),(14,72,2),(16,79,3),(19,76,1),(20,74,3),(24,76,2),(26,72,2),(28,69,4),(32,72,2),(34,77,2),(36,79,4),(40,76,4),(44,74,4)]
    for i,(r,k) in enumerate(P):
        t=i*4; lo=near([r],41)[0]; s.play('cellof',lo,t,4,.2,.3,.5); s.play('piano',lo,t,4,.4,-.2); c=near(ch(r,k),64); [s.play('piano',c[j%3]+12*(j//3%2),t+j/2,1,.2,.1) for j in range(8)]
        [s.play('violinf' if i>3 else 'violin',n,t,4,.085,-.3,.6) for n in near(ch(r,k),69)]
        if i>3: s.play('horn',near([r],55)[0],t,3.8,.17,.15,.6); s.hit('timp',t,.32,0,.4); s.hit('kick',t+2,.3)
    for b,m,d in M: s.play('piano',m,b,d,.36,.05,.45); (b>=16) and s.play('violinf',m,b,d,.12,-.15,.6)
    s.done('final')
for f in (matin,souvenir,douceur,elan,balade,suspense,fierte,lumiere,jeu,final): f()
