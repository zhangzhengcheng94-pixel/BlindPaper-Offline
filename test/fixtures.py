from pathlib import Path
if any(Path.cwd().iterdir()): raise SystemExit("Use an empty temporary folder")
from reportlab.pdfgen.canvas import Canvas
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
import openpyxl
from pptx import Presentation
from PIL import Image,PngImagePlugin
from zipfile import ZipFile
c=Canvas("paper.pdf")
c.setTitle("Sample")
c.setAuthor("Demo Person")
c.drawString(100,600,"Contact demo@example.invalid. Sample paper. ORCID 0000-0000-0000-0000")
c.showPage()
c.save()
d=Document();d.core_properties.author="Demo Person";d.core_properties.last_modified_by="Test Editor"
p=d.add_paragraph()
p.add_run("demo@exam")
p.add_run("ple.invalid")
x=OxmlElement("w:ins");x.set(qn("w:author"),"Demo Person");x.set(qn("w:id"),"1");p._p.append(x)
d.add_paragraph("Example University")
d.save("paper.docx")
w=openpyxl.Workbook()
w.properties.creator="Demo Person"
w.active["A1"]="demo@example.invalid"
w.create_sheet("Data").sheet_state="veryHidden"
w.save("data.xlsx")
p=Presentation()
sl=p.slides.add_slide(p.slide_layouts[0]);sl.shapes.title.text="First slide"
sl.notes_slide.notes_text_frame.text="demo@example.invalid"
p.core_properties.author="Demo Person"
p.save("talk.pptx")
i=Image.new("RGB",(36,36),(9,22,33));ex=Image.Exif();ex[315]="Test Person"
i.save("figure.jpg",exif=ex)
pi=PngImagePlugin.PngInfo();pi.add_text("Author","Test Person")
i.save("figure.png",pnginfo=pi)
with ZipFile("bundle.zip","w") as z:
 z.write("paper.docx");z.write("paper.pdf");z.writestr(".DS_Store",b"example");z.writestr("data.R",r"setwd('C:\Users\example\test')")
