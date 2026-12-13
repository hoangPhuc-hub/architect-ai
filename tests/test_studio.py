import io
import sqlite3
import zipfile
from xml.etree import ElementTree as ET

import pytest
from fastapi.testclient import TestClient
from openpyxl import load_workbook

import studio


@pytest.fixture
def api(tmp_path, monkeypatch):
    monkeypatch.setattr(studio, "DB", tmp_path / "draft.sqlite3")
    return TestClient(studio.app)


def new(api):
    d = api.post("/api/preview", json={"name": "Tiền trọ & điện", "source":
        "Chủ trọ lập phiếu tiền phòng.\nKhách thuê thanh toán bằng tiền mặt."})
    assert d.status_code == 200, d.text
    draft = d.json()
    draft["rows"][-1].update(approved=True, title="Nhận tiền tại quầy")
    res = api.post("/api/projects/0", json=draft)
    assert res.status_code == 200, res.text
    return res.json()


def test_traceability_across_insert_and_conflict(api):
    first = new(api)
    draft = api.post("/api/preview?pid=1", json={"name": first["name"], "source":
        "Chủ trọ ghi nhận khách mới.\n"+first["source"]}).json()
    assert draft["rows"][-1] == first["rows"][-1]
    assert api.post("/api/projects/1", json=draft).status_code == 200
    assert api.post("/api/projects/1", json=draft).status_code == 409
    assert api.get("/api/projects/1?v=1").json() == first
    draft.update(base=2, source="Không khớp trích dẫn")
    assert api.post("/api/projects/1", json=draft).status_code == 422


def test_export_reopens_with_connected_nodes(api):
    doc = new(api)
    with zipfile.ZipFile(io.BytesIO(api.get("/api/projects/1/bundle?v=1").content)) as z:
        assert any(s.endswith(".xlsx") for s in z.namelist())
        root = ET.fromstring(z.read("activity-draft.bpmn"))
        assert len(root.findall(".//{*}sequenceFlow")) == len(doc["rows"])+1
        assert root.findall(".//{*}userTask")[-1].get("id") == doc["rows"][-1]["id"]


def test_export_relations_and_literal_spreadsheet_cells(api):
    draft = api.post("/api/preview", json={"name": "Đơn hàng", "source":
        "Nhân viên lập đơn đặt hàng.\nTrưởng phòng duyệt đơn trên 20 triệu đồng."}).json()
    draft["rows"][0]["actor"] = "=2+2"
    assert api.post("/api/projects/0", json=draft).status_code == 200
    with zipfile.ZipFile(io.BytesIO(api.get("/api/projects/1/bundle?v=1").content)) as z:
        con = sqlite3.connect(":memory:")
        con.executescript(z.read("schema.sql").decode())
        assert con.execute("PRAGMA foreign_key_list(Approval)").fetchone()[2] == "PurchaseOrder"
        sheet = load_workbook(io.BytesIO(z.read("UAT.xlsx"))).active
        assert sheet["B2"].data_type == "s"
        assert sheet.max_row == 4
