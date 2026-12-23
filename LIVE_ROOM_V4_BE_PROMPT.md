# Let's Hear — Live Room V4 | Tương tác khi nghe chung

Hãy đọc source backend hiện tại và trực tiếp triển khai giai đoạn 1 bên dưới. Đọc routes/rooms.route.js, routes/room-chat.route.js, service/room-chat.service.js, notification-socket.service.js, model phòng, cơ chế quota, socket, change stream, các test V3 và tài liệu playback trước khi thay đổi. Giữ tương thích client cũ. Không sửa frontend trong nhiệm vụ này.

## Mục tiêu

Một người có thể biết ai đang nghe cùng, đánh dấu một đoạn nhạc để cả phòng trò chuyện và gọi đúng bạn bằng @mention. Phòng riêng tối đa 20 người. Tái sử dụng cookie, socket đã xác thực và cơ chế triển khai hiện có. Các tên endpoint sau là đề xuất. Nếu cần điều chỉnh theo kiến trúc dự án, ghi rõ hợp đồng cuối trong tài liệu.

## 1. Trạng thái nghe theo phòng

- Phân biệt tư cách thành viên, đang kết nối phòng, thiết bị báo đang phát, tạm dừng và chưa bật âm thanh. Không suy ra từ room.playing hoặc socket online toàn ứng dụng. Không tuyên bố biết người dùng thực sự nghe được âm thanh.
- GET /api/rooms/:roomId/presence trả snapshot có roomId, revision, serverTime và danh sách userId, state, expiresAt. Chỉ trả cho thành viên. Trạng thái không có tín hiệu hợp lệ phải là unknown hoặc offline.
- Thiết kế heartbeat nhẹ qua socket đã xác thực hoặc endpoint riêng nếu hạ tầng yêu cầu. Client chỉ báo khi đang ở phiên nghe chung, kể cả khi chuyển route mà player vẫn phát. Đề xuất heartbeat mỗi 20 giây, hết hiệu lực sau 65 giây. Cập nhật ngay khi đổi trạng thái. Nếu tab bị hệ điều hành treo, hiển thị mất tín hiệu. Không dừng nhạc hay tự rời phòng.
- Dùng định danh phiên theo thiết bị hoặc tab, gộp theo userId và ưu tiên phiên đang phát. Khi một tab đóng, giữ các phiên khác. Không nhận userId từ client. Xóa phiên khi thoát chế độ nghe chung, logout, kick, leave, close hoặc hết hạn.
- Phát room:presence theo thay đổi trạng thái tổng hợp, tránh broadcast từng heartbeat. Hỗ trợ nhiều instance với kho trạng thái có TTL phù hợp hạ tầng hiện có. Không dựa vào bộ nhớ của một tiến trình. Không để heartbeat làm thay đổi room.version, updatedAt phòng, chatVersion, hạn phòng, listens hoặc playback session. Quota riêng.
- Bổ sung chế độ nhận diện phiên bản tính năng cho FE nếu hạ tầng không hỗ trợ. Nêu rõ giới hạn và cấu hình cần thiết.

## 2. Khoảnh khắc âm nhạc trong chat

- Mở rộng POST /api/rooms/:roomId/chat với trường tùy chọn moment gồm queueItemId và positionMs. Giữ clientId, text, replyTo và giới hạn hiện có. Ví dụ body
  {"clientId":"moment-001","text":"Đoạn guitar này hay quá 🎸","moment":{"queueItemId":"<id mục đang phát>","positionMs":83000}}
- Backend kiểm tra tư cách thành viên, mục đang phát và thời lượng bài. Kiểm tra số nguyên hữu hạn, không âm, trong thời lượng và hợp lý so với đồng hồ phòng, có dung sai mạng được ghi rõ. Nếu bài đã đổi, trả 409 với mã ổn định để FE cho người dùng gửi lại văn bản sau khi bỏ mốc. Phân biệt hai lượt phát cùng songId.
- Server tự lấy songId, tiêu đề, nghệ sĩ và ảnh bìa từ dữ liệu hợp lệ. Không lưu URL audio hoặc token. Trả moment giống nhau trong HTTP, lịch sử, reply và room:chat. Không phát thêm một tin riêng. Tin cũ vẫn đọc được.
- Kiểm tra idempotency theo sender + clientId trước khi từ chối vì bài đã đổi. Retry cùng payload trả tin đã nhận, khác nội dung trả 409. Tránh ghi đè khi trùng với thao tác NEXT hoặc SEEK.
- Mốc chỉ là tham chiếu để trò chuyện. Không tự seek, replay, đổi queue, phát nhạc riêng, ghi lượt nghe hoặc cấp quyền điều khiển cho khách. Xóa tin phải gỡ cả metadata moment và dữ liệu xem trước.

## 3. @mention trong phòng

- Tái sử dụng cách chuẩn hóa mention hiện có nếu phù hợp. Chỉ cho phép nhắc thành viên hiện tại, tối đa 5 người khác nhau mỗi tin. FE có thể gợi ý từ danh sách thành viên, không cần tìm toàn bộ user.
- Định nghĩa mentions tùy chọn gồm userId, start, end theo UTF-16, end exclusive trên text đã chuẩn hóa. Xác thực chuỗi, tên, giới hạn, vùng không chồng lấn, emoji và tiếng Việt. Không tin tên hay avatar do client tự gửi. Ghi rõ cách xử lý trim.
- Trả mentions trong cùng message và room:chat để FE tô sáng, mở hồ sơ và đếm lượt nhắc. Không phát chuông, không tạo thông báo ngoài phòng, không tiết lộ nội dung cho người đã rời. Xóa tin gỡ mentions. Giữ reply công khai và chống trùng khi retry.

## 4. Cải thiện Live Reactions hiện tại

- Bổ sung eventId, queueItemId khi có và serverTime cho payload REACTION hiện có. Giữ trường user và emoji mà client cũ sử dụng. Hỗ trợ clientReactionId tùy chọn để client ghép hiệu ứng tại chỗ với echo server. Chống xử lý trùng trong cửa sổ ngắn, hỗ trợ nhiều tab và nhiều máy chủ.
- Không phát hai loại event cho cùng một reaction. Không ghi từng reaction vào chat hoặc listens. Giữ riêng cảm xúc trên tin nhắn và cảm xúc bay quanh bìa. Công bố danh sách emoji hợp lệ cho từng loại. Giới hạn tần suất phía server, trả lỗi 429 rõ ràng.
- Mục đích là để FE đếm số người khác nhau cùng thả cảm xúc trong vài giây. Không cần lưu bảng xếp hạng hoặc phát sinh dữ liệu giả.

## 5. Kiểm thử và bàn giao

- Giữ nguyên REST V3, quyền host, quy tắc thành viên, thời hạn, giới hạn lịch sử chat, phân trang, dedup và thứ tự revision. Socket chỉ phát tới thành viên hợp lệ. Kiểm tra cả đường socket trực tiếp và change stream nếu được sử dụng, tránh gửi đôi. Không dùng GET room sau mỗi tương tác.
- Viết test cho 20 thành viên, nhiều tab một người, reconnect, mất heartbeat, kick, leave, close, phòng hết hạn, truy cập chéo phòng, rate limit, bài trùng ID trong queue, đổi bài đúng lúc gửi, retry sau khi đổi bài, mention tiếng Việt và emoji, xóa tin và client cũ. Chứng minh playback version, vị trí, quota playback và listens không bị thay đổi bởi tính năng xã hội.
- Chạy test hiện có, lint và build nếu có. Báo kết quả thực tế, file thay đổi, index TTL hoặc migration cần chạy, biến môi trường và giới hạn chưa kiểm thử. Tạo LIVE_ROOM_SOCIAL_API.md cho FE với JSON mẫu request, response, socket, error codes, đơn vị thời gian, reconnect, cleanup và cách tương thích ngược.

## Giai đoạn 2 chỉ đề xuất thiết kế trong tài liệu

Đề xuất một cuộc bình chọn nhanh mỗi phòng, do host mở, 2–4 lựa chọn, 15–60 giây, mỗi thành viên một phiếu có thể đổi trước hạn. Server quản lý thời điểm kết thúc, gửi kết quả tổng hợp và hỗ trợ reconnect. Tách khỏi vote bài tiếp theo. Không tự chuyển bài, không tự thay đổi playback. Chưa triển khai phần này trong giai đoạn 1.
