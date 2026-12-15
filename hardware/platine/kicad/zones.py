import pcbnew,sys
from pcbnew import FromMM as MM, VECTOR2I
b=pcbnew.LoadBoard(sys.argv[1])
X0,Y0,W,H=60,76,100,64
P=[(X0,Y0),(X0+W,Y0),(X0+W,Y0+H),(X0,Y0+H)]
G=b.FindNet('GND')
def conn(t,p,layer):
    for f in b.GetFootprints():
        for pd in f.Pads():
            if pd.GetNetCode()==t.GetNetCode() and pd.IsOnLayer(layer) and pd.HitTest(p): return True
    for o in b.GetTracks():
        if o is t or o.GetNetCode()!=t.GetNetCode(): continue
        if o.Type()==pcbnew.PCB_VIA_T:
            if o.HitTest(p): return True
        elif o.GetLayer()==layer and o.HitTest(p,1): return True
    return False
ch=True
while ch:
    ch=False
    for t in list(b.GetTracks()):
        if t.Type()==pcbnew.PCB_VIA_T:
            if not any(o is not t and o.GetNetCode()==t.GetNetCode() and o.Type()!=pcbnew.PCB_VIA_T and o.HitTest(t.GetPosition(),1) for o in b.GetTracks()) and not any(pd.GetNetCode()==t.GetNetCode() and pd.HitTest(t.GetPosition()) for f in b.GetFootprints() for pd in f.Pads()):
                b.Delete(t); ch=True
            continue
        if t.GetLength()<1000 or not conn(t,t.GetStart(),t.GetLayer()) or not conn(t,t.GetEnd(),t.GetLayer()):
            b.Delete(t); ch=True
for f in b.GetFootprints():
    f.Reference().SetTextSize(VECTOR2I(MM(0.8),MM(0.8))); f.Reference().SetTextThickness(MM(0.15))
for layer in (pcbnew.F_Cu,pcbnew.B_Cu):
    z=pcbnew.ZONE(b); z.SetLayer(layer); z.SetNet(G)
    o=z.Outline(); o.NewOutline()
    for x,y in P: o.Append(MM(x+0.5 if x==X0 else x-0.5), MM(y+0.5 if y==Y0 else y-0.5))
    z.SetLocalClearance(MM(0.25)); z.SetMinThickness(MM(0.2)); z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL)
    z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)
    b.Add(z)
f=pcbnew.ZONE_FILLER(b); f.Fill(b.Zones())
# stitching vias on a grid where both layers are GND copper and nothing else nearby
added=0
zs=list(b.Zones())
for xi in range(int(X0+2),int(X0+W-1),4):
    for yi in range(int(Y0+2),int(Y0+H-1),4):
        p=VECTOR2I(MM(xi),MM(yi))
        if all(z.HitTestFilledArea(z.GetLayer(),p,MM(0.6)) for z in zs):
            # avoid footprints courtyards / NPTH
            bad=False
            for fp in b.GetFootprints():
                if fp.GetBoundingBox(False,False).Contains(p): bad=True;break
                for pd in fp.Pads():
                    if pd.HitTest(p, MM(0.9)): bad=True;break
                if bad: break
            if not bad:
                for t in b.GetTracks():
                    if t.HitTest(p, MM(0.65)): bad=True;break
            if bad: continue
            v=pcbnew.PCB_VIA(b); v.SetPosition(p); v.SetWidth(MM(0.6)); v.SetDrill(MM(0.3)); v.SetNet(G); b.Add(v); added+=1
f.Fill(b.Zones())
print('stitch',added)
b.Save(sys.argv[1])
pcbnew.WriteDRCReport(b,sys.argv[2],pcbnew.EDA_UNITS_MILLIMETRES,True)
