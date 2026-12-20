import math
class Canvas:
    def __init__(s,w,h): s.w,s.h=w,h; s.px={}
    def set(s,x,y,c):
        if 0<=x<s.w and 0<=y<s.h and c: s.px[(x,y)]=c
    def rect(s,x,y,w,h,c):
        for j in range(y,y+h):
            for i in range(x,x+w): s.set(i,j,c)
    def pts(s,ps,c):
        for p in ps: s.set(p[0],p[1],c)
    def shape(s,ps,fill,out=None):
        ps=set(ps)
        if out:
            o=set()
            for (x,y) in ps:
                for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    q=(x+dx,y+dy)
                    if q not in ps: o.add(q)
            s.pts(o,out)
        if callable(fill):
            for p in ps: s.set(p[0],p[1],fill(*p))
        else: s.pts(ps,fill)
    def svg(s,scale=1):
        out=[]
        for y in range(s.h):
            x=0
            while x<s.w:
                c=s.px.get((x,y))
                if not c: x+=1; continue
                x0=x
                while x<s.w and s.px.get((x,y))==c: x+=1
                out.append(f'<rect x="{x0}" y="{y}" width="{x-x0}" height="1" fill="{c}"/>')
        return ''.join(out)
def ell(cx,cy,rx,ry):
    r=[]
    for y in range(int(cy-ry)-1,int(cy+ry)+2):
        for x in range(int(cx-rx)-1,int(cx+rx)+2):
            if ((x+.5-cx)/rx)**2+((y+.5-cy)/ry)**2<=1: r.append((x,y))
    return r
def box(x,y,w,h): return [(i,j) for j in range(y,y+h) for i in range(x,x+w)]
def tri(a,b,c):
    xs=[a[0],b[0],c[0]]; ys=[a[1],b[1],c[1]]; r=[]
    def sgn(p1,p2,p3): return (p1[0]-p3[0])*(p2[1]-p3[1])-(p2[0]-p3[0])*(p1[1]-p3[1])
    for y in range(min(ys),max(ys)+1):
        for x in range(min(xs),max(xs)+1):
            p=(x+.5,y+.5); d1=sgn(p,a,b); d2=sgn(p,b,c); d3=sgn(p,c,a)
            if not ((d1<0 or d2<0 or d3<0) and (d1>0 or d2>0 or d3>0)): r.append((x,y))
    return r
FONT={'+':['...','.#.','###','.#.','...'],'1':['.#.','##.','.#.','.#.','###'],'0':['###','#.#','#.#','#.#','###'],'4':['#.#','#.#','###','..#','..#']}
def text(cv,x,y,t,c,sh=None):
    for ch in t:
        g=FONT[ch]
        for j,row in enumerate(g):
            for i,v in enumerate(row):
                if v=='#':
                    if sh: cv.set(x+i+1,y+j+1,sh)
                    cv.set(x+i,y+j,c)
        x+=4
