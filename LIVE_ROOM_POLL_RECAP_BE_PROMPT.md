# Let's Hear · Live Poll và Listening Party Recap

Hãy đọc backend Rooms V3, live-social V4, chat và NotificationSignal trước khi triển khai hai tính năng dưới đây. Giữ tương thích với FE cũ. Không sửa logic phát nhạc, lượt nghe, thời hạn hay version playback để xử lý tương tác xã hội.

## Live Poll

Thêm cờ polls trong GET /api/rooms/:roomId/features. Hiện FE chỉ dùng tin nhắn và cảm xúc để hỏi ý kiến. Giữ tin cũ, không chuyển chúng thành cuộc bình chọn chính thức.

- POST /api/rooms/:roomId/polls cho host, body gồm clientId, question, options gồm 2–4 lựa chọn khác nhau, durationSeconds từ 15 đến 60. Chỉ một poll đang mở trong phòng. Chống tạo trùng và kiểm tra quyền tại thời điểm ghi.
- PUT /polls/:pollId/vote nhận optionId, DELETE cùng đường dẫn để rút phiếu. Một phiếu mỗi tài khoản, cho đổi trước hạn. Xử lý đồng thời nhiều tab, kiểm tra tư cách thành viên và thời gian server trong thao tác ghi. Từ chối sau endsAt kể cả khi worker chưa chạy.
- GET /polls/current trả poll hiện tại hoặc kết quả gần nhất gồm pollId, question, options với id, label, count, endsAt, status, revision, serv erTime, myOptionId. Socket room:poll gửi snapshot công khai theo roomId, không để lộ ai chọn gì. Chốt một lần, hỗ trợ reconnect, REST và MongoDB change stream. Tách riêng khỏi vote hàng đợi.

## Listening Party Recap

Thêm cờ recap. GET /api/rooms/:roomId/recap trả kết quả thống nhất phía server. Xác định rõ phạm vi từng chỉ số.

- Lưu startedAt, endedAt, số thành viên duy nhất, lượt bài thực sự bắt đầu phát theo queueItemId, thời lượng phát không tính pause, số tin gửi, số phản ứng trực tiếp và danh sách bài nổi bật. Tách cảm xúc trên tin khỏi reaction trên nhạc. Retry, seek, nhiều tab hay reconnect không nhân đôi. Không tự suy diễn thời gian người dùng nghe.
- Tổng hợp từ các thao tác đã được server chấp nhận. Không ghi text, mã mời, token, audio URL hay nội dung trích dẫn vào recap. Không dựng số liệu lịch sử chưa từng thu thập. Ghi rõ nếu chỉ có dữ liệu một phần.
- Trước CLOSE, người cuối LEAVE hoặc TTL xóa phòng, lưu bản tổng kết độc lập và idempotent. Đề xuất TTL 24 giờ. Kiểm tra quyền truy cập dựa trên snapshot thành viên hợp lệ trước khi kết thúc, loại tài khoản bị kick. Endpoint sau khi đóng phải hoạt động khi tài liệu phòng gốc đã bị xóa. Socket chỉ gửi tín hiệu room:recap cho người có quyền.
- Viết test cho 20 thành viên, phiếu đồng thời, đổi host, mất kết nối, hết giờ, hết hạn phòng, retry, xóa phòng, lộ dữ liệu chéo phòng và tính đúng số liệu. Chạy test và bàn giao tài liệu JSON REST/socket, error codes, quota, index/migration và cấu hình triển khai cho FE.
