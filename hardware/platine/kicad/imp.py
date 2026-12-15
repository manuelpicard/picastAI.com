import pcbnew,re,sys
from pcbnew import VECTOR2I
b=pcbnew.LoadBoard(sys.argv[1]); s=open(sys.argv[2]).read()
s=s[s.rfind('(',0,s.find('network_out')):]
def toks(s):
    return re.findall(r'\(|\)|"[^"]*"|[^\s()]+',s)
T=toks(s); i=0
def parse():
    global i
    assert T[i]=='('; i+=1; out=[]
    while T[i]!=')':
        if T[i]=='(': out.append(parse())
        else: out.append(T[i].strip('"')); i+=1
    i+=1; return out
tree=parse()
L={'F.Cu':pcbnew.F_Cu,'B.Cu':pcbnew.B_Cu}
def u(v): return int(round(float(v)*100))  # 0.1um -> nm
nt=nv=0
for n in tree[1:]:
    if n[0]!='net': continue
    net=b.FindNet(n[1])
    for it in n[2:]:
        if any(isinstance(x,list) and x[0]=='type' and x[1]=='protect' for x in it): continue
        if it[0]=='wire':
            p=[x for x in it if isinstance(x,list) and x[0]=='path'][0]
            lay=L[p[1]]; w=u(p[2]); c=p[3:]
            pts=[(u(c[k]),-u(c[k+1])) for k in range(0,len(c),2)]
            for a,z in zip(pts,pts[1:]):
                t=pcbnew.PCB_TRACK(b); t.SetStart(VECTOR2I(*a)); t.SetEnd(VECTOR2I(*z)); t.SetWidth(w); t.SetLayer(lay); t.SetNet(net); b.Add(t); nt+=1
        elif it[0]=='via':
            m=re.search(r'_(\d+):(\d+)_um',it[1]); v=pcbnew.PCB_VIA(b)
            v.SetPosition(VECTOR2I(u(it[2]),-u(it[3]))); v.SetWidth(int(m.group(1))*1000); v.SetDrill(int(m.group(2))*1000); v.SetNet(net); b.Add(v); nv+=1
print('tracks',nt,'vias',nv)
f=pcbnew.ZONE_FILLER(b); f.Fill(b.Zones())
b.Save(sys.argv[3])
pcbnew.WriteDRCReport(b,sys.argv[4],pcbnew.EDA_UNITS_MILLIMETRES,True)
