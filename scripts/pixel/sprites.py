import sys; sys.path.insert(0,'.')
from pix import *
O='#4a2f2a'
# ---------- desserts, drawn with top-left (x,y), roughly 12x9 ----------
def d_fish(c,x,y): 
    from scene_pixel import fish; fish(c,x,y)
def d_cake(c,x,y):
    c.shape(box(x,y+3,11,6),'#fff3e6',O)
    c.rect(x,y+5,11,1,'#f59ca6'); c.rect(x,y+3,11,1,'#ffffff')
    c.rect(x,y+8,11,1,'#f1d9c4')
    for i in (1,5,9): c.shape([(x+i,y),(x+i+1,y),(x+i,y+1),(x+i+1,y+1)],'#e8485f',O); 
    for i in (1,5,9): c.set(x+i,y+1,'#ff8a9a'); c.set(x+i+1,y-1,'#5dbb9b')
def d_cone(c,x,y):
    c.shape(ell(x+5,y+3,4.5,3.5),'#ffc0d0',O)
    for (i,j) in ell(x+5,y+3,4.5,3.5):
        if j<=y+1: c.set(i,j,'#ffe0ea')
    c.shape(tri((x+1,y+6),(x+9,y+6),(x+5,y+13)),'#e9a85a',O)
    c.set(x+4,y+8,'#c47a2a'); c.set(x+6,y+8,'#c47a2a'); c.set(x+5,y+10,'#c47a2a')
    c.set(x+5,y-1,'#e8485f'); c.set(x+5,y-2,O)
def d_mont(c,x,y):
    c.shape(box(x+1,y+8,10,2),'#f6dcb8',O)
    c.shape(ell(x+6,y+5,5,4.5),'#b07a4a',O)
    for j in range(y+2,y+9,2):
        for i in range(x+1,x+12):
            if c.px.get((i,j))=='#b07a4a' and (i+j)%3==0: c.set(i,j,'#8a5a34')
    c.shape(ell(x+6,y+1,2,1.6),'#e0a35a',O); c.set(x+5,y,'#ffd27a')
DESS={'spring':d_cake,'summer':d_cone,'fall':d_mont,'winter':d_fish}
# ---------- characters (head centre 48,36 ; body 40..56 x 45..59) ----------
SPC={
 'cat':dict(fur='#fffaf4',sh='#f1e2d6',inner='#ffb3c1',ears='cat',mark='#f2a447'),
 'dog':dict(fur='#f6dcb8',sh='#e8c79c',inner='#b07a4a',ears='dog',mark=None),
 'rabbit':dict(fur='#ffffff',sh='#eee6f0',inner='#ffb3c1',ears='rabbit',mark=None),
 'bear':dict(fur='#b07a4a',sh='#9a663a',inner='#e9c39a',ears='bear',mark=None,muzzle='#e9c39a'),
 'hamster':dict(fur='#f7c590',sh='#e9b07a',inner='#ffb3c1',ears='ham',mark=None,muzzle='#fff6ea'),
 'penguin':dict(fur='#3c4152',sh='#2d3140',inner=None,ears=None,mark=None,face='#ffffff'),
 'girl':dict(fur='#ffe2cf',sh='#f6cfb6',inner=None,ears=None,hair='#6b3d2a',style='girl'),
 'boy':dict(fur='#ffe2cf',sh='#f6cfb6',inner=None,ears=None,hair='#3a2a24',style='boy'),
}
OUT={ # apron/main, stripe, accent
 'apron':('#f59ca6','#ffd0d6','#e8485f'),
 'coat':('#ffffff','#e8eef6','#5fa0d8'),
 'scrubs':('#6cc4b0','#5ab0a0','#3a8a7a'),
 'school':('#3d4a7a','#2f3a64','#e8604c'),
 'casual':('#ffd877','#f2c04a','#5fb2e6'),
}
def char(c,sp='cat',outfit='apron',mood='normal',ox=0,oy=0):
    s=SPC[sp]; m,st,ac=OUT[outfit]
    def S(ps,f,o=O): c.shape([(x+ox,y+oy) for x,y in ps],f,o)
    def P(ps,col): c.pts([(x+ox,y+oy) for x,y in ps],col)
    def R(x,y,w,h,col): c.rect(x+ox,y+oy,w,h,col)
    E=s.get('ears')
    if E=='cat':
        S(tri((37,31),(39,21),(46,27))+tri((59,31),(57,21),(50,27)),s['fur'])
        P(tri((39,28),(40,24),(43,27))+tri((57,28),(56,24),(53,27)),s['inner'])
    if E=='rabbit':
        S(ell(42,20,2.6,8)+ell(54,20,2.6,8),s['fur']); P(ell(42,21,1,6)+ell(54,21,1,6),s['inner'])
    if E=='bear':
        S(ell(39,27,4,4)+ell(57,27,4,4),s['fur']); P(ell(39,27,2,2)+ell(57,27,2,2),s['inner'])
    if E=='ham':
        S(ell(39,28,3.2,3.2)+ell(57,28,3.2,3.2),s['fur']); P(ell(39,28,1.5,1.5)+ell(57,28,1.5,1.5),s['inner'])
    # body
    S(box(40,45,16,14),'#fff1dc' if sp not in('penguin',) else '#3c4152')
    if outfit=='coat':
        R(40,46,16,13,m); R(47,46,2,13,st); R(42,49,3,1,ac); P([(44,47),(45,48),(51,47),(50,48)],'#d6dde8')
    elif outfit=='school':
        R(41,46,14,13,m); P([(46,46),(47,47),(48,47),(49,46),(47,48),(48,48)],'#ffffff'); R(47,49,2,4,ac)
    else:
        R(42,47,12,12,m)
        for x in (44,47,50): R(x,48,1,11,st)
        R(42,47,12,1,ac)
        if outfit=='apron': P([(47,51),(49,51),(46,52),(47,52),(48,52),(49,52),(50,52),(47,53),(48,53),(49,53),(48,54)],ac)
    # head
    if s.get('style'):
        S(ell(48,35,12,10.5),s['hair'])
    S(ell(48,36,11.5,9.5),lambda x,y:s['sh'] if (y-oy)>=42 or (x-ox)>=57 else s['fur'])
    if E=='dog':
        S(ell(37,36,3,6)+[],'#b07a4a'); S(ell(59,36,3,6),'#b07a4a')
    if s.get('face'):
        P(ell(48,38,8,6.5),s['face'])
    if s.get('muzzle'): P(ell(48,40,3.5,2.2) if sp!='hamster' else ell(48,40,7,3.2),s['muzzle'])
    st_=s.get('style')
    if st_:
        P([(x,y) for (x,y) in ell(48,35,12,10.5) if y<=31],s['hair'])
        P([(x,y) for (x,y) in ell(48,35,12,10.5) if y<=33 and (x<42 or x>54)],s['hair'])
        if st_=='girl':
            S(ell(36,41,2.5,5)+ell(60,41,2.5,5),s['hair']); S([(56,26),(57,26),(58,27),(57,25),(59,26),(59,27)],'#e8485f')
        else:
            P([(44,32),(45,32),(46,33)],s['hair'])
    if s.get('mark'): P([(45,27),(45,28),(48,26),(48,27),(48,28),(51,27),(51,28)],s['mark'])
    ink='#2b1d1d'
    if mood=='happy':
        for ex in (42,51): P([(ex,38),(ex+1,37),(ex+2,37),(ex+3,38)],ink)
    elif mood=='sleepy':
        for ex in (42,51): P([(ex,38),(ex+1,38),(ex+2,38),(ex+3,38)],ink)
    else:
        for ex in (43,51): R(ex,36,2,3,ink); P([(ex,36)],'#ffffff')
    R(40,40,2,1,'#ff9aa8'); R(55,40,2,1,'#ff9aa8')
    if sp=='penguin':
        S([(47,39),(48,39),(49,39),(48,40)],'#f2a93b',None)
    else:
        R(47,39,2,1,'#ff7f95' if sp not in ('dog','bear') else '#4a2f2a')
    if mood=='happy': P([(46,40),(47,41),(48,41),(49,40),(47,42),(48,42)],ink); P([(47,42),(48,42)],'#e8485f')
    else: P([(46,40),(49,40),(47,41),(48,41)],ink)
    # arms
    armc='#3c4152' if sp=='penguin' else (m if outfit in('coat','school') else '#fff1dc')
    S(ell(39,52,2.5,3),armc); S(ell(57,52,2.5,3),armc)
