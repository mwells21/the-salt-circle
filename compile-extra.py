"""Build the three self-contained Thumb functions with clang."""
import pathlib,struct,subprocess,tempfile,json
out={}
with tempfile.TemporaryDirectory() as tmp:
 for kind in ['HUNT','PREP','FIELD']:
  obj=pathlib.Path(tmp)/'out.o'
  subprocess.run(['clang','-target','armv4t-none-eabi','-mthumb','-Os','-ffreestanding','-fno-builtin','-D'+kind,'-c','tower-extra.c','-o',obj],check=True)
  b=obj.read_bytes()
  off=struct.unpack_from('<I',b,32)[0]
  rows=[struct.unpack_from('<10I',b,off+i*40) for i in range(struct.unpack_from('<H',b,48)[0])]
  idx=next(i for i,r in enumerate(rows) if r[2]&4)
  assert not any(r[1] in [4,9] and r[7]==idx for r in rows),'unresolved relocation'
  r=rows[idx]
  out[kind]=b[r[4]:r[4]+r[5]].hex()
pathlib.Path('tower-extra.json').write_text(json.dumps(out,indent=2)+'\n')
