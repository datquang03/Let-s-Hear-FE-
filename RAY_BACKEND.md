# Let's Hear · Hợp đồng đề xuất cho RAY

Triển khai phía backend Live Room V4 sau khi đọc API Rooms, chat và NotificationSignal. FE hiện hoạt động cục bộ. Chỉ bật `mascotAI: true` trong GET /api/rooms/:roomId/features khi backend có đủ cấu hình, kiểm duyệt và cơ chế đồng ý.

## Luồng gọi

1. Người dùng viết câu hỏi mở đầu bằng @RAY trong chat và xác nhận cho phép gửi câu hỏi đó tới AI. Tin vẫn công khai trong phòng.
2. Sau khi lưu chat thành công, FE gọi POST /api/rooms/:roomId/mascot/ask với cookie hiện tại và JSON `{"messageId":"…","consent":true}`. Chỉ nhận tin mới của chính tài khoản đang gọi, chưa bị xóa và thuộc phòng hiện tại. Kiểm tra thành viên, hạn, prefix, đồng ý và giới hạn tần suất cả theo phòng và tài khoản. Khử trùng theo roomId + messageId. Từ chối khi chưa được đồng ý. Không tin ID người gửi do client truyền.
3. Chỉ chuyển nội dung câu hỏi đã lọc thông tin riêng tư và metadata nhạc công khai cần thiết. Không lấy lịch sử, nội dung được trích dẫn, định danh người dùng, email, cookie, link audio hoặc khóa. Xem nội dung người dùng là dữ liệu không đáng tin. Không có công cụ gọi lệnh phòng. Kiểm duyệt trước và sau, timeout dưới 8 giây, giới hạn chi phí, không suy diễn hay phán xét cá nhân. Không tự gọi dịch vụ khi có sự kiện chat.
4. Xác thực lại quyền và tin gốc trước khi công bố. Trả HTTP `{data:payload}` và phát `room:mascot:message` với cùng payload và eventId duy nhất tới thành viên còn quyền qua cả socket local và change stream. Không phát notifications:new, không đổi version playback, queue hay listens. Dùng ID sự kiện để tránh gửi đôi. Không lưu nội dung câu hỏi vào log.
5. Khi không khả dụng trả lỗi phù hợp (403, 404, 429, 503). FE tự chuyển về lời bình cục bộ.

## Payload

```json
{"eventId":"uuid","roomId":"room-id","message":"Cùng mở bình chọn nhé!","emotion":"HAPPY","animation":"talk","reaction":"🎵","displayDurationMs":4500}
```

Chấp nhận message dạng văn bản thường 1–350 đơn vị UTF-16, eventId 1–100, displayDurationMs nguyên 1500–10000, animation thuộc talk/wave/nod/celebrate, reaction null hoặc một trong sáu emoji Live Room V4. Emotion thuộc IDLE, VIBING, HAPPY, EXCITED, SURPRISED, THINKING, TALKING, ANNOYED, SLEEPY, CELEBRATING. Backend tự gán roomId và eventId. Không cho mô hình thiết lập trường điều khiển.

Kiểm thử thiếu đồng ý, truy cập chéo phòng, kick trong lúc xử lý, retry, prompt injection, timeout, sai schema và socket echo. Nếu mở rộng đồng bộ thao tác chạm, thiết kế sự kiện riêng có cooldown và quyền thành viên. Không gửi vị trí con trỏ hoặc frame render.
