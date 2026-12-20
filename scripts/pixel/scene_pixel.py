import sys; sys.path.insert(0,'.')
from pix import *
W,H=96,84
O='#4a2f2a'
def bg():
    c=Canvas(W,H)
    # wall stripes
    for y in range(0,58):
        for x in range(W):
            c.set(x,y,'#ffe4d6' if (x//4)%2==0 else '#ffd9c8')
    c.rect(0,44,W,1,'#e9b39c'); c.rect(0,45,W,13,'#f7c9b4')
    for x in range(0,W,6): c.rect(x,45,1,13,'#eab49d')
    # lamp glow dither
    for (x,y) in ell(48,18,22,14):
        if (x+y)%2==0 and y>8: c.set(x,y,'#fff1dd')
    # window
    c.shape(box(5,13,26,26),'#a8673f',O)
    bands=['#8fb4ea','#a3c3f0','#b9d3f5','#cfe1f9','#e2edfc']
    for j in range(22):
        c.rect(7,15+j,22,1,bands[min(4,j//5)])
    for (x,y) in ell(13,36,9,4)+ell(25,37,8,3): 
        if 15<=y<=36 and 7<=x<=28: c.set(x,y,'#ffffff')
    for x in range(7,29):
        if c.px.get((x,36))=='#ffffff' and c.px.get((x,35))!='#ffffff': pass
    c.rect(17,15,2,22,'#a8673f'); c.rect(7,25,22,2,'#a8673f')
    c.rect(4,39,28,2,'#8a5434'); c.rect(4,39,28,1,'#c98552')
    # shelves
    for sy in (18,32):
        c.rect(62,sy,32,2,'#a8673f'); c.rect(62,sy+2,32,1,'#7b4a2e')
    def jar(x,y,h,col,lid):
        c.shape(box(x,y-h,6,h),col,O); c.rect(x,y-h-2,6,2,lid); c.rect(x+1,y-h+1,1,h-2,'#ffffff')
        for i in range(6): c.set(x+i,y-h-3,O)
        c.set(x-1,y-h-2,O); c.set(x+6,y-h-2,O); c.set(x-1,y-h-1,O); c.set(x+6,y-h-1,O)
    jar(65,18,8,'#f7a8b8','#e8604c'); jar(74,18,6,'#ffd877','#5dbb9b'); jar(83,18,9,'#c9b8f0','#f2a93b')
    # cake box & cups on shelf 2
    c.shape(box(65,25,12,7),'#fff7ee',O); c.rect(65,28,12,1,'#f59ca6')
    c.shape(box(80,27,5,5),'#8cc8f0',O); c.shape(box(87,27,5,5),'#f7a8b8',O)
    # awning
    for x in range(W):
        col='#e8604c' if (x//8)%2==0 else '#fff7ee'
        c.rect(x,0,1,7,col)
    for k in range(0,W,8):
        col='#e8604c' if (k//8)%2==0 else '#fff7ee'
        for (x,y) in ell(k+4,7,4,2.6):
            if y>=7: c.set(x,y,col)
    for x in range(W):
        y=7
        while c.px.get((x,y)) in ('#e8604c','#fff7ee'): y+=1
        c.set(x,y,'#c94a37' if (x//8)%2==0 else '#e9cdb9')
    c.rect(0,0,W,1,'#b8432f')
    # bunting
    cols=['#5dbb9b','#ffd877','#8cc8f0','#f59ca6']
    for i,x in enumerate(range(36,60,6)):
        c.shape(tri((x,12),(x+5,12),(x+2,16)),cols[i%4])
    for x in range(34,62): c.set(x,11,'#a8673f')
    # lamp
    c.rect(48,9,1,3,'#6b4a32')
    c.shape(tri((43,16),(53,16),(48,11)),'#f2a93b',O)
    c.rect(46,16,4,1,'#fff4c2')
    return c
def counter(c):
    c.rect(0,56,W,3,'#f6dcb8'); c.rect(0,56,W,1,'#fff0d8'); c.rect(0,59,W,1,O)
    c.rect(0,60,W,24,'#c98552')
    for x in (6,30,66,90): c.rect(x,61,1,23,'#a86a3f')
    c.rect(0,60,W,1,'#8e5530')
    # sign plate
    c.shape(box(34,64,28,12),'#fff7ee',O)
    c.rect(34,75,28,1,'#e9cdb9')
    fish(c,43,67)
    # tray
    c.shape(box(5,53,26,2),'#e9cdb9',O)
    # mold base
    c.shape(box(62,51,30,5),'#5a5d6b',O); c.rect(62,51,30,1,'#8a8e9e'); c.rect(92,52,3,2,'#6b4a32'); c.set(95,52,O); c.set(95,53,O)
def fish(c,x,y,col='#f0a845',hi='#ffd27a',dk='#c47a2a'):
    body=ell(x+4.5,y+3,4.5,3)
    tail=tri((x+8,y+3),(x+11,y),(x+11,y+6))
    c.shape(body+tail,col,O)
    for (i,j) in body:
        if j<=y+1: c.set(i,j,hi)
    c.set(x+2,y+2,O)
    c.set(x+5,y+3,dk); c.set(x+6,y+2,dk); c.set(x+6,y+4,dk)
def cavities(c,mode):
    for x0 in (64,77):
        ps=[(x,y) for (x,y) in ell(x0+4,53.5,4,1.5)]+[(x0+8,53),(x0+9,52),(x0+9,54)]
        col={'empty':'#2c2d35','batter':'#ffe9a8','gold':'#f0a845'}[mode]
        c.pts(ps,col)
        if mode=='gold': c.set(x0+2,53,O); c.pts([(x,52) for (x,y) in ps if y==52],'#ffd27a')
def cat_body(c,mood='normal',arm='rest'):
    # ears
    c.shape(tri((37,31),(39,21),(46,27))+tri((59,31),(57,21),(50,27)),'#fffaf4',O)
    c.pts(tri((39,28),(40,24),(43,27)),'#ffb3c1'); c.pts(tri((57,28),(56,24),(53,27)),'#ffb3c1')
    # body
    c.shape(box(40,45,16,14),'#fff1dc',O)
    c.rect(42,47,12,12,'#f59ca6'); 
    for x in (44,47,50): c.rect(x,48,1,11,'#ffd0d6')
    c.rect(42,47,12,1,'#e07a88')
    c.pts([(47,51),(49,51),(46,52),(47,52),(48,52),(49,52),(50,52),(47,53),(48,53),(49,53),(48,54)],'#e8485f')
    # head
    head=ell(48,36,11.5,9.5)
    c.shape(head,lambda x,y:'#f1e2d6' if y>=42 or x>=57 else '#fffaf4',O)
    c.pts([(45,27),(45,28),(48,26),(48,27),(48,28),(51,27),(51,28)],'#f2a447')
    # face
    if mood=='happy':
        for ex in (42,51):
            c.pts([(ex,38),(ex+1,37),(ex+2,37),(ex+3,38)],'#2b1d1d')
    else:
        for ex in (43,51):
            c.rect(ex,36,2,3,'#2b1d1d'); c.set(ex,36,'#ffffff')
    c.rect(40,40,2,1,'#ff9aa8'); c.rect(55,40,2,1,'#ff9aa8')
    c.rect(47,39,2,1,'#ff7f95')
    c.pts([(46,40),(49,40),(47,41),(48,41)] if mood!='happy' else [(46,40),(47,41),(48,41),(49,40),(47,42),(48,42)],'#2b1d1d')
    if mood=='happy': c.pts([(47,42),(48,42)],'#e8485f')
    # arms
    if arm=='rest':
        c.shape(ell(39,52,2.5,3),'#fff1dc',O); c.shape(ell(57,52,2.5,3),'#fff1dc',O)
    else:
        c.shape(ell(39,52,2.5,3),'#fff1dc',O)
        c.shape(ell(59,47,3,2.5),'#fff1dc',O)
        for i in range(6): c.set(61+i,46-i//3,'#9a9da8')
        c.shape(ell(68,45,2,1.6),'#c4c7d0',O)
        c.set(68,47,'#ffe9a8'); c.set(68,49,'#ffe9a8'); c.set(68,50,'#ffe9a8')
def steam(c,y,big=False):
    for (x0,r) in ((68,2.2),(81,2.6))+(((74,2),) if big else ()):
        c.shape(ell(x0,y-(2 if x0==74 else 0),r,r*0.8),'#ffffff')
        c.set(int(x0-1),int(y-1),'#ffffff')
def sparkle(c,x,y,col='#fff6b0'):
    c.pts([(x,y-2),(x,y-1),(x,y+1),(x,y+2),(x-2,y),(x-1,y),(x+1,y),(x+2,y)],col); c.set(x,y,'#ffffff')
