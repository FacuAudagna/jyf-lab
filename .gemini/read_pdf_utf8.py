import sys
import pypdf

sys.stdout.reconfigure(encoding='utf-8')

pdf_path = r"c:\Users\Facu\Desktop\Escritorio\Carpetas\TAREAS\Practica Profecionalizante 1\jyf-lab\docs\GrupoAudagna_Carpeta_Parcial1 (1).pdf"

reader = pypdf.PdfReader(pdf_path)

for i in range(10, 13): # Pages 11, 12, 13 (0-indexed 10, 11, 12)
    if i < len(reader.pages):
        print(f"\n================ PAGE {i+1} ================")
        print(reader.pages[i].extract_text())
