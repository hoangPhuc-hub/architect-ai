import re


PURPOSE = {
    "PurchaseOrder": "xác định đúng mặt hàng, số lượng và nơi cung cấp",
    "Approval": "kiểm soát cam kết chi trước khi gửi đơn",
    "Receipt": "biết chính xác số lượng còn chờ giao",
    "Reconciliation": "phát hiện chênh lệch trước khi chi tiền",
    "Payment": "tránh ghi trùng và truy lại từng lần thanh toán",
    "Invoice": "giải thích được từng khoản thu cho người thuê",
    "MeterReading": "đối chiếu mức sử dụng giữa hai kỳ",
    "Appointment": "tránh xếp trùng một khung giờ",
    "Deposit": "đối chiếu số tiền bàn giao khi trả phòng",
    "Video": "kiểm tra nội dung trước khi công bố",
}

# A template is a proposal, never evidence. Preserve the sentence separately.
TEMPLATES = [
    ("đối chiếu", "Đối chiếu ba chứng từ", "Reconciliation", "invoice_id receipt_id order_id result",
     "Hiển thị các dòng lệch số lượng hoặc đơn giá.", "Nếu nhận hàng nhiều đợt, đối chiếu theo đợt hay cộng dồn?"),
    ("duyệt", "Phê duyệt đơn", "Approval", "order_id reviewer decision reason",
     "Lưu người duyệt, thời điểm và kết quả trên đơn.", "Nếu số tiền đúng bằng ngưỡng quy định, có cần duyệt không?"),
    ("thực nhận|nhập kho", "Ghi nhận hàng nhập", "Receipt", "order_id quantity received_at",
     "Giữ nguyên số lượng đặt và thể hiện riêng số còn thiếu.", "Có cho phép nhập vượt số lượng đặt không?"),
    ("đặt hàng|đơn mua", "Lập đơn đặt hàng", "PurchaseOrder", "supplier quantity unit_price status",
     "Đơn có mã riêng và liên kết với nhà cung cấp.", "Ai được sửa đơn đã gửi?"),
    ("nợ|nhiều lần", "Theo dõi thanh toán từng phần", "Payment", "invoice_id amount method paid_at",
     "Dư nợ bằng tổng phải trả trừ các lần thu còn hiệu lực.", "Xử lý khoản thu vượt dư nợ thế nào?"),
    ("phiếu tiền|tính tiền", "Lập phiếu theo kỳ", "Invoice", "room_id period total",
     "Tổng phiếu khớp với tổng từng khoản.", "Khi đổi giá giữa tháng thì dùng đơn giá nào?"),
    ("chỉ số điện|công tơ", "Ghi chỉ số điện", "MeterReading", "room_id previous current",
     "Hiển thị kỳ trước để kiểm tra chênh lệch.", "Khi thay công tơ thì lấy chỉ số đầu ở đâu?"),
    ("cọc", "Xử lý tiền cọc", "Deposit", "tenant_id amount returned_at",
     "Ghi lại số tiền hoàn và ngày hoàn.", "Ai xác nhận khoản khấu trừ?"),
    ("thanh toán|thu tiền", "Ghi nhận thanh toán", "Payment", "invoice_id amount method paid_at",
     "Ghi một giao dịch duy nhất sau khi đủ điều kiện.", "Nếu bấm xác nhận hai lần thì nhận diện giao dịch trùng bằng gì?"),
    ("đặt lịch|lịch hẹn", "Đặt lịch hẹn", "Appointment", "customer starts_at status",
     "Lịch được gắn đúng khách và khung giờ.", "Khi trùng lịch thì ai được ưu tiên?"),
    ("kịch bản|video", "Soạn nội dung video", "Video", "topic script status",
     "Xem lại nội dung trước khi công bố.", "Ai được duyệt bản sửa cuối cùng?"),
]


def analyze(source):
    rows = []
    for text in re.split(r"(?:[;\n]+|(?<=[.!?])\s+)", source):
        quote = text.strip()
        if not quote:
            continue
        role = re.match(r"(.{1,44}?)\s+(?=chỉ |phải |không |có thể |ghi |nhập |lập |tạo |duyệt |gửi |cho phép |xem |đặt |đối chiếu |thu |thanh toán |trả |muốn )", quote, re.I)
        actor = role[1] if role else "Người dùng"
        action = quote[role.end():] if role else quote
        n = len(rows)+1
        fallback = ("", action[:70], f"Record{n}", "description status", quote, "Xác nhận đầu vào, vai trò và trường hợp bị từ chối?")
        _, title, entity, fields, rule, question = next(
            (tpl for tpl in TEMPLATES if re.search(tpl[0], action, re.I)), fallback)
        denied = re.search(r"\b(không được|cấm|không cho phép)\b", action, re.I)
        if denied:
            title, rule = "Ràng buộc: " + action[:60], "Từ chối thao tác bị cấm và không thay đổi dữ liệu."
        story = quote
        if entity in PURPOSE and not denied:
            story = f"Với vai trò {actor}, tôi cần {title.lower()} để {PURPOSE[entity]}."
        tests = [dict(given=f"Đăng nhập với vai trò {actor}", when=action, then=rule)]
        if not denied and "chỉ thanh toán khi" in action.lower():
            tests.append(dict(given="Điều kiện thanh toán chưa thỏa mãn",
                              when="Yêu cầu xác nhận thanh toán", then="Không ghi giao dịch, chỉ ra điều kiện còn thiếu."))
        if not denied and entity == "Approval" and "trên" in action.lower():
            tests.append(dict(given="Đơn vượt ngưỡng duyệt nhưng chưa được duyệt",
                              when="Gửi đơn cho nhà cung cấp", then="Không gửi đơn, thông báo cần phê duyệt."))
        rows.append(dict(id=f"R{n:02}", actor=actor, title=title, quote=quote, story=story,
                         screen=title, entity=entity, fields=fields.split(),
                         questions=[question], acceptance=list(dict.fromkeys([quote, rule])),
                         tests=tests,
                         priority="Should" if "có thể" in quote.lower() else "Must"))
    return rows
