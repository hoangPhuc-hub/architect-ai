"""Portable, non-executable BPMN sketch of the order shown in the editor."""

from xml.etree import ElementTree as ET

MODEL = "http://www.omg.org/spec/BPMN/20100524/MODEL"
DI = "http://www.omg.org/spec/BPMN/20100524/DI"
DC = "http://www.omg.org/spec/DD/20100524/DC"
POINT = "http://www.omg.org/spec/DD/20100524/DI"
for prefix, uri in [("bpmn", MODEL), ("bpmndi", DI), ("dc", DC), ("di", POINT)]:
    ET.register_namespace(prefix, uri)


def diagram(doc):
    root = ET.Element(f"{{{MODEL}}}definitions", id="Sketch", targetNamespace="urn:architect:sketch")
    process = ET.SubElement(root, f"{{{MODEL}}}process", id="Process", name=doc["name"], isExecutable="false")
    chart = ET.SubElement(root, f"{{{DI}}}BPMNDiagram", id="Chart")
    plane = ET.SubElement(chart, f"{{{DI}}}BPMNPlane", id="Plane", bpmnElement="Process")
    nodes = [("startEvent", "Start", "Bắt đầu")]
    nodes.extend(("userTask", row["id"], f'{row["actor"]}: {row["title"]}') for row in doc["rows"])
    nodes.append(("endEvent", "End", "Kết thúc"))
    x = 56
    for i, (kind, ref, label) in enumerate(nodes):
        ET.SubElement(process, f"{{{MODEL}}}{kind}", id=ref, name=label)
        shape = ET.SubElement(plane, f"{{{DI}}}BPMNShape", id="Shape_"+ref, bpmnElement=ref)
        w, h = (176, 106) if kind == "userTask" else (36, 36)
        ET.SubElement(shape, f"{{{DC}}}Bounds", x=str(x), y=str(140-h//2), width=str(w), height=str(h))
        if i:
            edge = "Flow_"+ref
            ET.SubElement(process, f"{{{MODEL}}}sequenceFlow", id=edge, sourceRef=nodes[i-1][1], targetRef=ref)
            line = ET.SubElement(plane, f"{{{DI}}}BPMNEdge", id="Edge_"+ref, bpmnElement=edge)
            for end in (x-64, x):
                ET.SubElement(line, f"{{{POINT}}}waypoint", x=str(end), y="140")
        x += w + 64
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)
