#!/bin/bash
# One picture of a job's stills: sheet.sh <lookdev/out/job> <out.jpg> [columns] [height]
PY=$(ls -d ~/.lore-films/_tools/python-*/bin/python)
"$PY" - "$@" <<'P'
import sys,glob,re
from PIL import Image
base,out=sys.argv[1:3]; h=int(sys.argv[4]) if len(sys.argv)>4 else 620
fs=sorted(glob.glob(base+'_*.jpg'),key=lambda f:int(re.findall(r'_(\d+)\.jpg',f)[0])); cols=int(sys.argv[3]) if len(sys.argv)>3 else len(fs)
w=round(h*9/16); rows=-(-len(fs)//cols); o=Image.new('RGB',(cols*(w+6),rows*(h+6)),'#777')
for i,f in enumerate(fs): o.paste(Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS),(i%cols*(w+6),i//cols*(h+6)))
o.save(out,quality=88)
P
