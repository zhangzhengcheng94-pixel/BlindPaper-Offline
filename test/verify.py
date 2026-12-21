import fitz,docx,openpyxl,pptx,os,sys
from PIL import Image
from pathlib import Path
from zipfile import ZipFile
for prefix in sys.argv[1:]:
 name=prefix+'-copy-'
 with fitz.open("paper.pdf") as orig,fitz.open(name+"paper.pdf") as cp:
  assert orig.metadata["author"] and not cp.metadata["author"]
  assert orig[0].get_text()==cp[0].get_text() and orig[0].get_pixmap().samples==cp[0].get_pixmap().samples
 for file in ['data.xlsx','talk.pptx','paper.docx']:
  with ZipFile(file) as a,ZipFile(name+file) as b:
   assert not b.testzip() and a.namelist()==b.namelist()
   assert b'Demo Person' in a.read('docProps/core.xml') and b'Demo Person' not in b.read('docProps/core.xml')
   assert all(a.read(p)==b.read(p) for p in a.namelist() if p not in ['docProps/core.xml','docProps/app.xml'])
 assert docx.Document(name+'paper.docx').paragraphs[0].text=='demo@example.invalid'
 assert openpyxl.load_workbook(name+'data.xlsx')['Data'].sheet_state=='veryHidden'
 assert pptx.Presentation(name+'talk.pptx').slides[0].notes_slide.notes_text_frame.text=='demo@example.invalid'
 for ext in ['jpg','png']:
  a=Image.open('figure.'+ext);b=Image.open(name+'figure.'+ext)
  assert a.tobytes()==b.tobytes() and not b.getexif() and not b.info.get('Author')
 print(prefix,'PASS · 6 independent reopens, 2 image pixel comparisons, PDF raster and text, Office part identity')
