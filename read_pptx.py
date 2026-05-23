import zipfile
import xml.etree.ElementTree as ET
import sys

if len(sys.argv) < 2:
    print("用法: python read_pptx.py <pptx文件路径>")
    sys.exit(1)

pptx_path = sys.argv[1]

ns = {
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
    'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
}

with zipfile.ZipFile(pptx_path, 'r') as z:
    slides = [name for name in z.namelist() if name.startswith('ppt/slides/slide') and name.endswith('.xml')]
    slides.sort()
    for slide_name in slides:
        slide_num = slide_name.replace('ppt/slides/slide', '').replace('.xml', '')
        print(f"\n=== Slide {slide_num} ===")
        with z.open(slide_name) as f:
            tree = ET.parse(f)
            root = tree.getroot()
            texts = []
            for t in root.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}t'):
                if t.text:
                    texts.append(t.text)
            if texts:
                print('\n'.join(texts))
            else:
                print("(no text)")
