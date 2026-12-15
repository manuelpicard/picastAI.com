set -e
cd /home/claude/pcb
timeout 600 python3 build.py | tail -1
python3 -c "
import pcbnew;b=pcbnew.LoadBoard('kunibert-p2-placed.kicad_pcb');pcbnew.ExportSpecctraDSN(b,'k.dsn')"
python3 - <<'PY'
import re
s=open('k.dsn').read(); pw=['VBUS','VSYS','VBAT','SPK_P','SPK_N']
m=re.search(r'\(class kicad_default(.*?)\(circuit',s,re.S); body=m.group(1)
for n in pw: body=re.sub(r'(?<=\s)'+n+r'(?=\s)','',body)
s=s[:m.start(1)]+body+s[m.end(1):]; s=s.replace('(class Power\n','(class Power '+' '.join(pw)+'\n')
open('k2.dsn','w').write(s)
PY
rm -f k.ses; timeout 900 xvfb-run -a java -jar /home/claude/tools/freerouting.jar -de k2.dsn -do k.ses -mp ${MP:-40} -host-mode cli > fr.log 2>&1 || true
grep -iE "completed in" fr.log | tail -2
python3 imp.py kunibert-p2-placed.kicad_pcb k.ses kunibert-p2.kicad_pcb drc0.txt
python3 zones.py kunibert-p2.kicad_pcb drc.txt
grep -E "^\*\* Found" drc.txt; grep -oE "^\[[a-z_]+\]" drc.txt | sort | uniq -c
