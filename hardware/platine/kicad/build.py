import pcbnew, re, sys
from pcbnew import VECTOR2I, FromMM as MM
FP='/usr/share/kicad/footprints/'
T='/home/claude/ext/rpmin/'
b=pcbnew.LoadBoard(T+'RP2040_minimal.kicad_pcb')
# --- remove template parts we replace
for r in ['J1','J2','J3','J4','U1','H1','H2','H3','H4','C1','C2']:
    b.Delete(b.FindFootprintByReference(r))
drop=re.compile(r'^(/GPIO\d+.*|VBUS|/USB_D[+-]|/~\{USB_BOOT\}|/RUN|/SWD|/SWCLK)$')
for t in list(b.GetTracks()):
    if drop.match(t.GetNetname()): b.Delete(t)
for z in list(b.Zones()): b.Delete(z)
for d in list(b.GetDrawings()):
    b.Delete(d)
for t in list(b.GetTracks()):
    bb=t.GetBoundingBox()
    if bb.GetTop()<pcbnew.FromMM(81.5): b.Delete(t)
# dangling cleanup
def pts_connected(t,p,layer):
    for f in b.GetFootprints():
        for pd in f.Pads():
            if pd.GetNetCode()==t.GetNetCode() and pd.IsOnLayer(layer) and pd.HitTest(p): return True
    for o in b.GetTracks():
        if o is t or o.GetNetCode()!=t.GetNetCode(): continue
        if o.Type()==pcbnew.PCB_VIA_T:
            if o.HitTest(p): return True
        elif o.GetLayer()==layer and (o.HitTest(p, 1)): return True
    return False
changed=True
while changed:
    changed=False
    for t in list(b.GetTracks()):
        if t.Type()==pcbnew.PCB_VIA_T:
            others=[o for o in b.GetTracks() if o is not t and o.GetNetCode()==t.GetNetCode() and o.Type()!=pcbnew.PCB_VIA_T and o.HitTest(t.GetPosition(),1)]
            if len(others)<1: b.Delete(t); changed=True
            continue
        L=t.GetLayer()
        if not pts_connected(t,t.GetStart(),L) or not pts_connected(t,t.GetEnd(),L):
            b.Delete(t); changed=True
# --- nets
def net(n):
    ni=b.FindNet(n)
    if ni is None:
        ni=pcbnew.NETINFO_ITEM(b,n); b.Add(ni)
    return ni
X0,Y0,W,H=60,76,100,64
LCSC={}
def add(ref,fp,val,lcsc,x,y,rot,pads):
    lib,name=fp.split(':')
    f=pcbnew.FootprintLoad(FP+lib+'.pretty',name) if lib!='RP' else None
    f.SetReference(ref); f.SetValue(val)
    f.SetPosition(VECTOR2I(MM(x),MM(y))); f.SetOrientationDegrees(rot)
    b.Add(f)
    for pd in f.Pads():
        n=pads.get(pd.GetNumber())
        if n: pd.SetNet(net(n))
    if lcsc: f.SetField('LCSC',lcsc) if hasattr(f,'SetField') else None
    LCSC[ref]=(val,fp,lcsc)
    return f
R0402='Resistor_SMD:R_0402_1005Metric'; C0402='Capacitor_SMD:C_0402_1005Metric'; C0805='Capacitor_SMD:C_0805_2012Metric'
LED='LED_SMD:LED_0603_1608Metric'; SOT23='Package_TO_SOT_SMD:SOT-23'; SOT235='Package_TO_SOT_SMD:SOT-23-5'
def R(ref,val,lc,x,y,rot,a,b_): return add(ref,R0402,val,lc,x,y,rot,{'1':a,'2':b_})
def C(ref,val,lc,x,y,rot,a,b_,fp=C0402): return add(ref,fp,val,lc,x,y,rot,{'1':a,'2':b_})
G='GND'
# ---------- USB-C + power (top edge)
add('J1','Connector_USB:USB_C_Receptacle_HRO_TYPE-C-31-M-12','TYPE-C-31-M-12','C165948',75,Y0+3.0,180,
    {**{k:'VBUS' for k in ['A4','B4','A9','B9']},**{k:G for k in ['A1','B1','A12','B12','S1']},
     'A5':'CC1','B5':'CC2','A6':'/USB_D+','B6':'/USB_D+','A7':'/USB_D-','B7':'/USB_D-'})
R('R10','5.1k','C25905',70,86.5,90,'CC1',G)
R('R11','5.1k','C25905',80,86.5,90,'CC2',G)
C('C20','10u','C15850',66,84,90,'VBUS',G,C0805)
add('D1','Diode_SMD:D_SOD-123','B5819W','C8598',86,79,0,{'1':'VSYS','2':'VBUS'})
add('U4','Battery_Management:MCP73831-2-OT'.replace('Battery_Management:MCP73831-2-OT',SOT235),'MCP73831T-2ACI/OT','C424093',123,82,0,
    {'1':'CHG_STAT','2':G,'3':'VBAT','4':'VBUS','5':'PROG'})
R('R12','2.2k','C25879',123,86,0,'PROG',G)
C('C21','10u','C15850',118,82,90,'VBUS',G,C0805)
C('C22','10u','C15850',128,82,90,'VBAT',G,C0805)
add('D2',LED,'LED rot (Laden)','C2286',117,87,0,{'1':'CHG_STAT','2':'CHG_A'})
R('R13','1k','C11702',117,89,0,'CHG_A','VBUS')
add('J2','Connector_JST:JST_PH_S2B-PH-SM4-TB_1x02-1MP_P2.00mm_Horizontal','Akku JST PH 2.0','C295747',137,Y0+5.3,180,{'1':'VBAT','2':G})
add('Q1',SOT23,'AO3401A','C15127',132,90.5,0,{'1':'VBUS','2':'VSYS','3':'VBAT'})
R('R14','100k','C25741',132,93.5,0,'VBUS',G)
add('SW1','Button_Switch_SMD:SW_SPDT_PCM12','Schalter PCM12SMTR','C221841',150,Y0+2.6,180,{'1':'VSYS','2':'PWR_EN'})
R('R15','100k','C25741',150,82,0,'PWR_EN',G)
C('C23','10u','C15850',140,90,90,'VSYS',G,C0805)
C('C24','10u','C15850',143,90,90,'VSYS',G,C0805)
add('U1',SOT235,'AP2112K-3.3','C51118',108,82.5,0,{'1':'VSYS','2':G,'3':'PWR_EN','5':'+3V3'})
C('C25','10u','C15850',103.5,82.5,90,'VSYS',G,C0805)
C('C26','10u','C15850',112.5,82.5,90,'+3V3',G,C0805)
# ---------- RP2040 helpers
R('R16','10k','C25744',88,99,90,'/RUN','+3V3')
add('SW6','Button_Switch_SMD:SW_Push_1P1T_XKB_TS-1187A','BOOTSEL','C318884',78,98,0,{'1':'/~{USB_BOOT}','2':G})
for i,(n,lab) in enumerate([('/GPIO0','TX'),('/GPIO1','RX'),(G,'GND'),('/SWD','SWD'),('/SWCLK','SWCLK'),('/RUN','RUN'),('+3V3','3V3'),('VSYS','VSYS')]):
    add(f'TP{i+1}','TestPoint:TestPoint_Pad_D1.5mm',lab,None,64.5,96+i*2.6 if i<4 else 96+i*2.6,0,{'1':n})
# ---------- SD card (right edge, slot to the right)
add('J3','Connector_Card:microSD_HC_Molex_104031-0811','microSD Molex 104031-0811','C585350',150,104,-90,
    {'1':'SD_DAT2','2':'/GPIO17','3':'/GPIO19','4':'+3V3','5':'/GPIO18','6':G,'7':'/GPIO16','8':'SD_DAT1','11':G})
for k,(n,y) in enumerate([('/GPIO17',96),('/GPIO19',97.2),('/GPIO16',98.4),('SD_DAT1',99.6),('SD_DAT2',100.8)]):
    R(f'R{20+k}','10k','C25744',137,y,0,n,'+3V3')
C('C27','10u','C15850',137,104,90,'+3V3',G,C0805)
C('C28','100n','C1525',139.5,104,90,'+3V3',G)
# ---------- amplifier + speaker
add('U5','Package_DFN_QFN:TQFN-16-1EP_3x3mm_P0.5mm_EP1.23x1.23mm','MAX98357AETE+T','C910544',124,112,0,
    {'1':'/GPIO10','3':G,'4':'/GPIO13','7':'VSYS','8':'VSYS','9':'SPK_P','10':'SPK_N','11':G,'14':'/GPIO12','15':G,'16':'/GPIO11','17':G})
R('R17','100k','C25741',119,114,90,'/GPIO13',G)
C('C29','10u','C15850',128.5,109,90,'VSYS',G,C0805)
C('C30','100n','C1525',126.5,108.5,0,'VSYS',G)
add('J4','Connector_Molex:Molex_PicoBlade_53261-0271_1x02-1MP_P1.25mm_Horizontal','Lautsprecher PicoBlade','C177225',152,117.5,0,{'1':'SPK_P','2':'SPK_N'})
# ---------- buttons + LEDs (front row)
BTN=[('Erzaehltaste','/GPIO2','/GPIO6','weiss','C2290','100','C25076'),
     ('Schwert','/GPIO3','/GPIO7','rot','C2286','220','C25091'),
     ('Schild','/GPIO4','/GPIO8','blau','C72041','100','C25076'),
     ('Laterne','/GPIO5','/GPIO9','gelb','C72038','220','C25091')]
for i,(nm,gb,gl,col,lc,rv,rl) in enumerate(BTN):
    x=72+24*i; y=131
    add(f'SW{2+i}','Button_Switch_SMD:SW_Push_1P1T_XKB_TS-1187A',nm,'C318884',x,y,0,{'1':gb,'2':G})
    add(f'D{3+i}',LED,f'LED {col}',lc,x,y-7,0,{'1':f'LED_K{i}','2':f'LED_A{i}'})
    R(f'R{30+i}',rv,rl,x+3,y-7,90,f'LED_A{i}','VSYS')
    add(f'Q{2+i}',SOT23,'2N7002','C8545',x-4,y-7,0,{'1':gl,'2':G,'3':f'LED_K{i}'})
# ---------- mounting holes
for i,(x,y) in enumerate([(X0+3.5,Y0+15),(X0+W-4,Y0+14),(X0+4,Y0+44),(X0+60,Y0+16)]):
    add(f'H{i+1}','MountingHole:MountingHole_2.7mm_M2.5','MountingHole',None,x,y,0,{})
# ---------- outline
def line(a,c):
    s=pcbnew.PCB_SHAPE(b); s.SetShape(pcbnew.SHAPE_T_SEGMENT); s.SetStart(VECTOR2I(MM(a[0]),MM(a[1]))); s.SetEnd(VECTOR2I(MM(c[0]),MM(c[1]))); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(MM(0.1)); b.Add(s)
P=[(X0,Y0),(X0+W,Y0),(X0+W,Y0+H),(X0,Y0+H)]
for i in range(4): line(P[i],P[(i+1)%4])
# texts
def txt(s,x,y,size=1.0,layer=pcbnew.F_SilkS):
    t=pcbnew.PCB_TEXT(b); t.SetText(s); t.SetPosition(VECTOR2I(MM(x),MM(y))); t.SetTextSize(VECTOR2I(MM(size),MM(size))); t.SetLayer(layer); b.Add(t)
txt('Ritter Kunibert  Prototyp 2  RP2040 ohne Funk',110,Y0+H-2.0,1.0)
txt('+ AKKU',137,Y0+9.5,0.8)
txt('AUS  AN',150,Y0+6,0.8)
txt('picastAI.com 2026-12',75,Y0+H-2.0,0.8,pcbnew.B_SilkS)
# design rules
ds=b.GetDesignSettings()
ds.m_TrackMinWidth=MM(0.15); ds.m_MinClearance=MM(0.15); ds.m_ViasMinSize=MM(0.6); ds.m_MinThroughDrill=MM(0.3)
nc=ds.m_NetSettings.m_DefaultNetClass
nc.SetClearance(MM(0.15)); nc.SetTrackWidth(MM(0.2)); nc.SetViaDiameter(MM(0.6)); nc.SetViaDrill(MM(0.3))
pw=pcbnew.NETCLASS('Power'); pw.SetClearance(MM(0.2)); pw.SetTrackWidth(MM(0.5)); pw.SetViaDiameter(MM(0.8)); pw.SetViaDrill(MM(0.4))
ds.m_NetSettings.m_NetClasses['Power']=pw
pwc=ds.m_NetSettings.m_NetClasses['Power']
for n in ['VBUS','VSYS','VBAT','SPK_P','SPK_N','GND']:
    b.FindNet(n).SetNetClass(pwc)

def zone(layer):
    z=pcbnew.ZONE(b); z.SetLayer(layer); z.SetNet(b.FindNet('GND'))
    o=z.Outline(); o.NewOutline()
    for x,y in P: o.Append(MM(x+0.3) if x==X0 else MM(x-0.3), MM(y+0.3) if y==Y0 else MM(y-0.3))
    z.SetLocalClearance(MM(0.25)); z.SetMinThickness(MM(0.2)); z.SetThermalReliefGap(MM(0.3)); z.SetThermalReliefSpokeWidth(MM(0.4))
    b.Add(z)
b.Save('kunibert-p2-placed.kicad_pcb')
import json; json.dump(LCSC,open('lcsc.json','w'),indent=1)
print('ok', len(list(b.GetFootprints())), 'tracks', len(list(b.GetTracks())))
