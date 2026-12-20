import sys; sys.path.insert(0,'.')
from scene_pixel import *
from PIL import Image
def frame(i):
    c=Canvas(W,H)
    mood='happy' if i>=6 else 'normal'
    cat_body(c,mood,'ladle' if i==1 else 'rest')
    counter(c)
    # tray fish
    n=3 if i==7 else 2
    for k in range(n): fish(c,6+k*8 if k<2 else 22,49 if k<2 else 47)
    mode={0:'empty',1:'empty',2:'batter',5:'gold',6:'empty',7:'empty'}.get(i)
    if mode: cavities(c,mode)
    if i in (3,4):
        c.shape(box(62,48,30,3),'#8a8e9e',O); c.rect(62,48,30,1,'#b4b8c6'); c.rect(92,49,4,1,'#6b4a32')
        steam(c,44 if i==3 else 40, i==4)
    if i==6:
        fish(c,72,38); sparkle(c,68,36); sparkle(c,88,38); sparkle(c,79,32,'#ffffff')
        c.shape(ell(88,29,2.5,2.5),'#ffd24a',O); c.set(88,29,'#e0a020')
        text(c,77,25,'+40','#ffffff','#4a2f2a')
    if i==7:
        sparkle(c,28,44,'#ffffff')
    return c
def png(cvs,path,s=4):
    im=Image.new('RGB',(W*s,H*s),'#000')
    for cv in cvs:
        for (x,y),col in cv.px.items():
            im.paste(col,(x*s,y*s,x*s+s,y*s+s))
    im.save(path)
B=bg()
frames=[frame(i) for i in range(8)]
if __name__=='__main__':
    ims=[]
    for i,f in enumerate(frames):
        png([B,f],f'/tmp/px{i}.png',3)
    strip=Image.new('RGB',(W*3*4+30,H*3*2+10),'#333')
    for i in range(8):
        strip.paste(Image.open(f'/tmp/px{i}.png'),((i%4)*(W*3+10),(i//4)*(H*3+10)))
    strip.save('/tmp/pxstrip.png')
