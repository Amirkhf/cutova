import numpy as np, subprocess, glob, re, os
SR=44100
R=os.path.expanduser('~/ph/node_modules/@minicut/')
def load(f):
    b=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout
    return np.frombuffer(b,np.float32).reshape(-1,2).copy()
def onset(a):
    m=np.abs(a).max(1); t=m.max()*.04; i=np.argmax(m>t); return a[max(0,i-60):]
def f0(a,lo,hi):
    x=a.mean(1); s=x[int(.15*SR):int(.15*SR)+32768]
    if len(s)<8192: s=x[:32768]
    s=s*np.hanning(len(s)); n=len(s)*4; S=np.abs(np.fft.rfft(s,n)); f=np.fft.rfftfreq(n,1/SR)
    c=np.geomspace(lo,hi,int(np.log2(hi/lo)*120)); sc=np.zeros(len(c))
    for h in range(1,7): sc+=np.interp(c*h,f,np.log1p(S/S.max()*50))*(.85**h)
    for h in (.5,): sc-=np.interp(c*h,f,np.log1p(S/S.max()*50))*.4
    return c[sc.argmax()]
midi=lambda f:69+12*np.log2(f/440)
