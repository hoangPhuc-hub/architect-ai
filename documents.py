import json
import re
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED

from docx import Document
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

REFERENCES = {"order_id": "PurchaseOrder", "invoice_id": "Invoice", "receipt_id": "Receipt"}


def bundle(name, source, rows, version):
    output = BytesIO()
    doc = Document()
    doc.core_properties.author = ""
    doc.add_heading(f"{name} · v{version}", 0)
    doc.add_heading("Phạm vi và lời kể", 1)
    doc.add_paragraph(source)
    doc.add_heading("Đặc tả chức năng", 1)
    book = Workbook()
    sheet = book.active
    sheet.title = "UAT"
    sheet.append(["Mã", "Vai trò", "Nguồn", "Màn hình", "Dữ liệu", "Điều kiện", "Bước", "Kỳ vọng", "Kết quả"])
    tables, flow, er = {}, ["flowchart TD"], ["erDiagram"]
    last = ""
    for row in rows:
        ref, table = row["id"], row["entity"]
        doc.add_heading(f"{ref} · {row['title']}", 2)
        doc.add_paragraph(f"{row['actor']} · {row['screen']} · {table} · {row['priority']} · "
                          + ("Đã duyệt" if row["approved"] else "Bản nháp"))
        doc.add_paragraph(row["quote"], style="Quote")
        doc.add_paragraph(row["story"])
        doc.add_heading("Điều kiện nghiệm thu", 3)
        for text in row["acceptance"]:
            doc.add_paragraph(text, style="List Bullet")
        for q in row["questions"]:
            doc.add_paragraph(f"Cần làm rõ: {q}")
        for i, test in enumerate(row["tests"], 1):
            sheet.append([f"{ref}-{i}", row["actor"], row["quote"], row["screen"], table,
                          test["given"], test["when"], test["then"], "Chưa chạy"])
            for cell in sheet[sheet.max_row]:
                cell.data_type = "s"
        tables.setdefault(table, set()).update(row["fields"])
        title = re.sub(r"[^\w .,-]", " ", row["title"])
        flow.append(f'    {last}{ref}["{title}"]')
        last = ref + " --> "
    sql, relations = ["PRAGMA foreign_keys = ON;"], []
    for table, fields in tables.items():
        columns = ['"id" INTEGER PRIMARY KEY']
        er.append(f"  {table} {{\n    int id PK")
        for field in sorted(fields - {"id"}):
            parent = REFERENCES.get(field)
            if parent in tables:
                columns.append(f'"{field}" INTEGER REFERENCES "{parent}"("id")')
                er.append(f"    int {field} FK")
                relations.append(f'  {parent} |o--o{{ {table} : "{field}"')
            else:
                columns.append(f'"{field}" TEXT')
                er.append(f"    string {field}")
        sql.append(f'CREATE TABLE "{table}" ({", ".join(columns)});')
        er.append("  }")
    er.extend(relations)
    for cell in sheet[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="12304C")
    for row in sheet.iter_rows(min_row=2):
        sheet.row_dimensions[row[0].row].height = 72
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical="top")
    sheet.freeze_panes = "B2"
    sheet.auto_filter.ref = sheet.dimensions
    for c in "ABCDEFGHI":
        sheet.column_dimensions[c].width = 36
    with ZipFile(output, "w", ZIP_DEFLATED) as z:
        for path, obj in [("BRD-SRS.docx", doc), ("UAT.xlsx", book)]:
            stream = BytesIO()
            obj.save(stream)
            z.writestr(path, stream.getvalue())
        z.writestr("source.txt", source)
        z.writestr("requirements.json", json.dumps(rows, ensure_ascii=False, indent=2))
        for path, lines in [("schema.sql", sql), ("activity.mmd", flow), ("entities.mmd", er)]:
            z.writestr(path, "\n".join(lines))
    return output.getvalue()
