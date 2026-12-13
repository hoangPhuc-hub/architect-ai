# ArchitectAI

Từ lời kể của người dùng đến hồ sơ nghiệm thu. Mỗi yêu cầu giữ một đoạn trích nguyên văn, vai trò, màn hình, dữ liệu dự kiến và ca kiểm thử. Người phân tích có thể sửa bản nháp, duyệt từng mục rồi xuất hồ sơ theo phiên bản.

![Hồ sơ mua hàng và thanh toán](overview.png)

## Chạy trên máy

Python 3.12 và [uv](https://docs.astral.sh/uv/). Từ thư mục dự án:

```sh
uv sync --frozen
uv run uvicorn studio:app --host 127.0.0.1 --port 8814
```

Mở `http://127.0.0.1:8814`. Lần đầu ứng dụng tạo một hồ sơ mẫu mua hàng. Dữ liệu nằm trong `data/studio.sqlite3`; dừng ứng dụng trước khi sao chép tệp để sao lưu. Đây là bản dùng cá nhân, không có đăng nhập hay phân quyền. Không mở cổng ra mạng công cộng.

## Thử một thay đổi

1. Trong sơ đồ mua hàng, chọn bước duyệt đơn. So điều kiện nghiệm thu với câu gốc. Sửa nếu cần, rồi duyệt.
2. Chọn **Sửa đầu vào**, đổi ngưỡng từ 20 triệu thành 30 triệu. Kiểm tra phần thay đổi và lưu.
3. Mở **Thay đổi**. Mục vừa sửa phải quay về bản nháp. Chọn phiên bản cũ để xem lại ngưỡng ban đầu.
4. **Xuất hồ sơ** tải ZIP gồm tài liệu, ma trận kiểm thử, cấu trúc dữ liệu và sơ đồ. `activity-draft.bpmn` là bản phác tuyến tính, mở được trong trình biên tập BPMN; chưa mô hình hoá các nhánh ngoại lệ.

## Âm thanh và gợi ý

Không cần mô hình để phân tích văn bản theo quy tắc. Muốn chép lời tiếng Việt, tải trọng số đúng một lần:

```sh
uv run python -c "from faster_whisper import WhisperModel; WhisperModel('base', device='cpu', compute_type='int8')"
```

Trong **Dự án mới**, chọn tệp âm thanh ngắn (tối đa 32 MB). Kiểm tra lại tên, số tiền và từ phủ định. Máy không lưu tệp gốc vào sổ; bản chép lời được lưu khi xác nhận phiên bản.

Muốn so sánh một phương án diễn giải khác, chạy Ollama tại `127.0.0.1:11434` và tải `ollama pull qwen3:1.7b`. Chọn **Đề xuất khác**. Mô hình chỉ nhận câu đang xét và vai trò, không tự duyệt hay đổi tài liệu. Có thể bỏ bước này.

## Giới hạn

- Thứ tự câu là giả thuyết về luồng công việc. Vai trò, quan hệ bảng, tiêu chí và câu hỏi cần được đối chiếu khi phỏng vấn. Bản mẫu chỉ thử nhập, không tác động đến hệ thống thật.
- Câu giống hệt giữ bản sửa và trạng thái duyệt. Khi câu thay đổi, hệ thống thử ghép cặp theo độ giống ký tự, không suy luận chắc chắn hai câu có cùng nghĩa. Liên đới dựa trên bảng và màn hình chung.
- Khi mở cùng dự án ở hai cửa sổ, ghi từ phiên bản cũ bị từ chối. Thử bằng `uv run pytest`.

Phông Be Vietnam Pro được phân phối theo SIL Open Font License, xem `static/OFL.txt`.
