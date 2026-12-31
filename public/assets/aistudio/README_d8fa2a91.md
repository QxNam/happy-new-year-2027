# Pháo hoa 2027

Chạy `python3 server.py` rồi mở [bản xem thử](http://127.0.0.1:8765/). Bạn cũng có thể mở `index.html` trực tiếp để xem pháo hoa và thử lời chúc mẫu.

## Điều ước và thiệp

- Nhấn **Điều ước 2027**, nhập lời chúc hoặc chọn một gợi ý, rồi nhấn **Gửi lên trời**.
- Nhấn **Gửi thiệp** để sao chép liên kết chứa lời chúc, cảnh nền và phong cách. Để người khác mở được thiệp, hãy tạo liên kết từ địa chỉ web mà họ truy cập được. Địa chỉ `127.0.0.1` dành cho máy đang chạy trang.
- Kéo ngón tay hoặc chuột qua vùng trời trống, rồi thả để bắn pháo dọc theo nét vẽ.

## Bật gợi ý AI

Đặt biến môi trường `OPENAI_API_KEY` trong terminal chạy `server.py`. Nếu cần, đặt `OPENAI_WISH_MODEL` để chọn một mô hình hỗ trợ Responses API và Structured Outputs. Tên người nhận và phong cách được gửi đến API khi bấm **AI viết giúp**. Khi máy chủ hoặc API không khả dụng, trang hiển thị lời chúc mẫu. Server mặc định chỉ lắng nghe ở localhost.

[Tài liệu OpenAI API](https://developers.openai.com/api/docs/quickstart) · [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
