from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse, hashlib, json, subprocess
from PIL import Image, ImageOps
parser=argparse.ArgumentParser()
parser.add_argument('folder', type=Path)
ROOT=parser.parse_args().folder.resolve()
ROOT.mkdir(parents=True, exist_ok=True)
MODELS=['mid_century_lounge_chair','dining_chair_02','potted_plant_01','potted_plant_02','ceramic_vase_01','bar_chair_round_01','outdoor_table_chair_set_01','small_wooden_table_01']
SURFACES={'wood_floor':['Diffuse','Rough','nor_gl'],'rough_linen':['Diffuse','Rough','nor_gl'],'clay_plaster':['Diffuse','Rough','nor_gl'],'wood_table_001':['Diffuse','Rough','nor_gl']}
HDRI='homecoming_center_rooftop'
def curl(url,target):
 target.parent.mkdir(parents=True,exist_ok=True)
 subprocess.run(['curl','-fsS','--retry','2','--max-time','45',url,'-o',str(target)],check=True)
def metadata(asset):
 f=ROOT/f'{asset}.json'
 if not f.exists(): curl(f'https://api.polyhaven.com/files/{asset}',f)
 return json.loads(f.read_text())
def file(info,target):
 if not target.exists() or hashlib.md5(target.read_bytes()).hexdigest()!=info['md5']:
  curl(info['url'],target)
  assert hashlib.md5(target.read_bytes()).hexdigest()==info['md5'], target
def process(job):
 asset, category=job
 data=metadata(asset)
 if category=='model':
  entry=data['gltf']['1k']['gltf']
  file(entry,ROOT/asset/f'{asset}.gltf')
  for name, info in entry['include'].items(): file(info,ROOT/asset/name)
 elif category=='surface':
  for channel in SURFACES[asset]:
   kinds=data[channel]['1k']
   file(kinds['jpg'], ROOT/asset/f'{channel}.jpg')
 else:
  kinds=data['hdri']['2k']
  file(kinds['hdr'],ROOT/f'{asset}.hdr')
 print(asset,flush=True)
jobs=[(a,'model') for a in MODELS]+[(a,'surface') for a in SURFACES]+[(HDRI,'hdri')]
with ThreadPoolExecutor(max_workers=7) as executor:
 for future in [executor.submit(process,job) for job in jobs]:
  future.result()

with Image.open(ROOT/'rough_linen'/'Diffuse.jpg') as image:
 grayscale=ImageOps.autocontrast(image.convert('L'),cutoff=1)
 for name,low,high in [('linen','#928371','#e2d8c6'),('rug','#7e755f','#bfb69f')]:
  ImageOps.colorize(grayscale,low,high).save(ROOT/'rough_linen'/(name+'.jpg'),quality=96)
