import sys; sys.path.insert(0,'.')
from scene_pixel import *
from build_pixel import frame, png
from PIL import Image
SEAS={
 'winter':dict(aw='#e8604c',awd='#c94a37',sky=['#6f8fd6','#7f9fe0','#94b2ea','#acc5f2','#c6d8f8'],gnd='#ffffff',part='#ffffff'),
 'spring':dict(aw='#f28da6',awd='#d46c86',sky=['#9fd3f5','#b0dbf7','#c3e4f9','#d6edfb','#e7f5fd'],gnd='#a6dc8a',part='#ffc0d0'),
 'summer':dict(aw='#5fb2e6',awd='#3f8fc4',sky=['#58b6f0','#6cc0f2','#84cbf4','#9cd6f6','#b6e1f8'],gnd='#6cc46a',part=None),
 'fall':dict(aw='#e58b3a',awd='#c46d22',sky=['#f6c68a','#f8d09a','#f9dbad','#fbe5c1','#fdefd6'],gnd='#d9a05a',part='#e0782e'),
}
def season_layer(k):
    s=SEAS[k]; c=Canvas(W,H)
    for j in range(22): c.rect(7,15+j,22,1,s['sky'][min(4,j//5)])
    for (x,y) in ell(13,37,9,4)+ell(25,38,8,3):
        if 15<=y<=36 and 7<=x<=28: c.set(x,y,s['gnd'])
    if k=='summer':
        c.shape(ell(23,20,3,3),'#ffe066'); c.pts([(23,15),(23,16),(28,20),(18,20)],'#fff3a0')
    if k=='spring':
        for (x,y) in [(8,17),(9,18),(10,18),(11,19),(12,19)]: c.set(x,y,'#8a5a3c')
        for (x,y) in [(9,17),(11,18),(13,19),(10,20)]: c.set(x,y,'#ff9fb8')
    if k=='fall':
        c.shape(ell(10,33,2.5,3),'#d9622b'); c.rect(10,35,1,2,'#8a5a3c')
    if k=='winter':
        c.pts([(22,18),(24,17),(26,19)],'#fff6c8')
    c.rect(17,15,2,22,'#a8673f'); c.rect(7,25,22,2,'#a8673f')
    # awning
    for x in range(W):
        col=s['aw'] if (x//8)%2==0 else '#fff7ee'
        c.rect(x,0,1,7,col)
    for kx in range(0,W,8):
        col=s['aw'] if (kx//8)%2==0 else '#fff7ee'
        for (x,y) in ell(kx+4,7,4,2.6):
            if y>=7: c.set(x,y,col)
    for x in range(W):
        y=7
        while c.px.get((x,y)) in (s['aw'],'#fff7ee'): y+=1
        c.set(x,y,s['awd'] if (x//8)%2==0 else '#e9cdb9')
    c.rect(0,0,W,1,s['awd'])
    return c
def particles(k):
    s=SEAS[k]; c=Canvas(W,H)
    if not s['part']: return c
    import random; r=random.Random(3)
    for y in range(7,38,8):
        for x in (9,15,21,26):
            xx=x+r.randint(-1,1); yy=y+r.randint(0,4)
            c.set(xx,yy,s['part'])
            if k in ('spring','fall'): c.set(xx+1,yy,s['part'])
    return c
def frame2(i):
    c=frame(i)
    if i==6:
        # redo pop with cleaner placement
        c=Canvas(W,H)
        cat_body(c,'happy','rest'); counter(c)
        for k in range(2): fish(c,6+k*8,49)
        cavities(c,'empty')
        fish(c,62,38); sparkle(c,60,35); sparkle(c,74,33,'#ffffff')
        c.shape(box(77,38,18,9),'#fff7ee','#4a2f2a')
        c.shape(ell(80.5,42.5,2.5,2.5),'#ffd24a','#8a5a1a'); c.set(80,42,'#e0a020'); c.set(79,41,'#fff3a0')
        text(c,84,40,'+10','#e8604c')
    return c
B=bg(); F=[frame2(i) for i in range(8)]
SL={k:season_layer(k) for k in SEAS}; PT={k:particles(k) for k in SEAS}
if __name__=='__main__':
    for k in SEAS:
        png([B,SL[k],PT[k],F[0]],f'/tmp/pa_{k}.png',3)
    strip=Image.new('RGB',(W*3*4+30,H*3*2+10),'#333')
    for i in range(8):
        png([B,SL['winter'],F[i]],f'/tmp/pf{i}.png',3)
        strip.paste(Image.open(f'/tmp/pf{i}.png'),((i%4)*(W*3+10),(i//4)*(H*3+10)))
    strip.save('/tmp/pastrip.png')
    s2=Image.new('RGB',(W*3*4+30,H*3),'#333')
    for j,k in enumerate(SEAS): s2.paste(Image.open(f'/tmp/pa_{k}.png'),(j*(W*3+10),0))
    s2.save('/tmp/paseas.png')
