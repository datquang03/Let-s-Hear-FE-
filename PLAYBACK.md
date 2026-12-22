# Global playback và AutoPlay

## Kiến trúc

MusicPlayerProvider vẫn là nơi duy nhất điều khiển phát nhạc. Hai phần tử audio cố định của engine cũ đảm nhiệm bài đang nghe và bài chuẩn bị cho crossfade. Cả hai dùng chung các handler, chỉ phần tử đang hoạt động được xử lý ended. Khi tắt crossfade, player có thể sử dụng nguồn đã chuẩn bị. Thời gian chuyển bài còn phụ thuộc mạng, bộ giải mã và bộ đệm của trình duyệt.

Trước đây một mảng trộn đề xuất với hàng đợi và tìm vị trí bằng ID bài. Thêm trùng bị từ chối, bật Shuffle đưa bài đã nghe trở lại, tắt Shuffle không phục hồi thứ tự và nút lặp chỉ có hai trạng thái. Việc đổi nguồn cũng có thể ghi đè các bài đã thêm.

Hiện tại playback.js quản lý từng lượt bằng queueItemId, songId và nguồn. Khi phát từ giữa danh sách, chỉ phần còn lại tham gia lượt phát đầu. Shuffle dùng Fisher–Yates, giữ nguyên bài đang nghe và các mục thủ công. Previous sau 3 giây tua về đầu, trước đó đi ngược lịch sử. Các lượt quay lại có hàng chờ tiến riêng. Lịch sử trong bộ nhớ giữ tối đa 150 lượt. Bảng hàng đợi chỉ dựng một cửa sổ 15 dòng cho từng nhóm trên 60 mục. Sắp xếp trong từng nhóm bằng tay nắm hoặc phím mũi tên.

Kết thúc tự nhiên ưu tiên Repeat One. Next bỏ qua Repeat One. Sau khi quay lại, Next tiếp tục thứ tự vừa đi qua, trừ bài được chèn lên đầu. Thứ tự bình thường là Play Next → nguồn đang nghe → Play Last → Repeat All → AutoPlay → dừng. Repeat All lấy danh sách nguồn ban đầu. Đổi nguồn hỏi có xóa bài thủ công hay không. Hủy giữ lại bài thủ công. Xóa hàng đợi cũng tắt lặp và ngăn tự bổ sung cho tới khi đổi nguồn hoặc bật lại AutoPlay.

Chỉ timeline và thanh tua đăng ký clock bằng useSyncExternalStore. Lưu localStorage theo tài khoản khi trạng thái thay đổi, sau mỗi 10 giây và lúc pagehide. Metadata được gom theo mã bài, bỏ lời bài hát. Khi tải lại, kiểm tra bài hiện tại trước khi đặt nguồn và tua. Không gọi play khi khôi phục. Logout giữ bản trên máy chủ, xóa phiên cục bộ và dừng cả hai khe audio. Nếu bộ nhớ trình duyệt bị chặn hoặc đầy thì phiên có thể không lưu được.

## Playback API V2

- Mỗi batch có requestId riêng. Retry lỗi tạm thời một lần với cùng body. playbackSessionId gắn với player và được dùng làm sessionId cho event. Session đề xuất độc lập theo chế độ. Chỉ AutoPlay gửi cặp recommendationSessionId và nextCursor trong snapshot. Chỉ tái sử dụng cặp server trả lại khi khôi phục.
- Radio dùng POST /songs/:songId/radio và giữ nguyên mã bài gốc. Smart Shuffle dùng POST /songs/me/smart-shuffle cho playlist và yêu thích, chèn sau nhóm ba bài gốc khi còn bài phía sau. Tắt chế độ sẽ gỡ các đề xuất tự chèn đang chờ, giữ các lượt thêm tay. Không sửa playlist.
- Bảy mix trong Thư viện gọi POST /songs/me/mixes/:kind khi chọn. Nhãn lý do chỉ hiển thị khi có recommendation.reason đã biết.
- Sau thao tác thành công, gửi PLAY_NEXT cho bài đầu nhóm được chèn và ADD_TO_PLAYLIST cho bài được lưu. Không tự tăng lượt nghe.

## API và xếp hạng

- POST /songs/me/recommendations/context khi còn tối đa 3 mục thường và tối đa 3 đề xuất. Server xếp hạng. Mỗi đợt lấy 10 bài, giữ cursor một lần trong bộ nhớ, dừng khi hasMore=false. Gặp 409 thì thử phiên đề xuất mới một lần kèm ID hàng đợi và lịch sử. GET recommendations cũ dành cho trang khám phá.
- POST /songs/me/playback-events gửi SKIP, COMPLETE và REPLAY riêng với listens. PUT hoặc DELETE /songs/:id/not-interested do người dùng chủ động, GET /songs/me/not-interested phân trang để bỏ ẩn. Phản hồi riêng tư chỉ tác động tới đề xuất.
- GET /me/playback-session lúc vào tài khoản. PUT kèm version trên thiết bị đang điều khiển, gộp thay đổi trong 1 giây và checkpoint 50 giây. Tối đa 500 lượt kể từ bài hiện tại. Khi xung đột hoặc mất phản hồi, đọc lại và chờ người dùng chọn đồng bộ. DELETE có version chỉ khi xác nhận xóa. Trên thiết bị mới, lấy metadata bài hiện tại và bài kế tiếp khi cần. Đồng bộ tối đa 100 ID lịch sử và 500 ID thứ tự nguồn. Tự giảm trường tùy chọn khi gần 100 KiB. Bài chưa tải metadata có thể hiển thị nhãn tạm.
- Admin lưu đủ các cặp discNumber và trackNumber qua PUT /songs/album/:albumId/order cho album 1–500 bài.
- GET /songs/:id xác minh bài khi khôi phục. Các trang album và nghệ sĩ tiếp tục dùng /songs/album/:albumId và /songs/artist/:artistId. Album ưu tiên thứ tự đĩa và số bài từ API. Search và các danh sách rút gọn truyền tập bài đã tải.
- GET /playlists, /playlists/saved và /playlists/:id phục vụ thư viện. Chỉ thao tác lưu vào playlist rõ ràng mới gọi PUT /playlists/:id/songs/:songId. Thứ tự tạm thời không được ghi sang playlist.
- POST /songs/:id/listens sau 30 giây nghe thực tế, dùng playbackId chống trùng. PUT /me/now-playing khi phát và mỗi 50 giây nếu đã bật chia sẻ, DELETE khi dừng chia sẻ hoặc tạm dừng trong phiên đăng nhập. Không chỉnh backend.

## Kiểm tra

- node --test src/contexts/playback.test.js src/utils/lyrics.test.js đạt 40/40. Bao gồm thứ tự nguồn, phát từ giữa, chuyển sang đề xuất, lặp, trộn, thêm nhóm, lượt trùng, quay lại, xóa, di chuyển, nhảy lượt, tuần tự hóa, giới hạn payload, snapshot và lọc.
- npm run lint và npm run build thành công. Vite cảnh báo chunk chính trên 500 kB. Repo dùng JavaScript và không cấu hình typecheck, không có tsc cục bộ.
- Chrome headless trên bản build với tài khoản giả lập, API đọc cục bộ, một số phản hồi mô phỏng và tệp âm thanh thật. Đã thử cursor, xung đột 409, snapshot mô phỏng, lỗi audio, đổi nguồn trước khi request cũ hoàn tất, bấm Next liên tục, thêm trùng, kéo thả và xóa, điều hướng, Mini Player và Studio, tắt bật AutoPlay, reload, logout và đổi tài khoản. Mobile giả lập 390 × 844. Chưa thử trên thiết bị vật lý hoặc xác nhận ghi dữ liệu bằng tài khoản thật. URL nhạc vẫn công khai trên hạ tầng hiện tại.

## Tệp nguồn thay đổi

- src/components/ListeningHistory.jsx
- src/components/MusicControls.jsx
- src/components/MusicMiniPlayer.jsx
- src/components/SongCard.jsx
- src/components/studio/StudioPlayer.jsx
- src/components/studio/StudioTimeline.jsx
- src/contexts/MusicPlayerProvider.jsx
- src/contexts/musicPlayerContext.js
- src/pages/account/AlbumAdminPage.jsx
- src/pages/account/FavoritesPage.jsx
- src/pages/account/MemberProfilePage.jsx
- src/pages/home/DiscoveryMusic.jsx
- src/pages/home/HomeRecommendations.jsx
- src/pages/search/SearchTracks.jsx
- src/pages/songs/AlbumDetailsPage.jsx
- src/pages/songs/AlbumScene.jsx
- src/pages/songs/AlbumWorlds.jsx
- src/pages/songs/ArtistDetailsPage.jsx
- src/pages/songs/ArtistDiscovery.jsx
- src/pages/songs/ArtistMusic.jsx
- src/pages/songs/CompactTracks.jsx
- src/pages/songs/LibraryPage.jsx
- src/pages/songs/LibraryStage.jsx
- src/pages/songs/LibraryTracks.jsx
- src/pages/songs/SongDetailsPage.jsx
- src/components/studio/StudioQueue.jsx
- src/components/studio/studio-queue.css
- src/contexts/playback.js
- src/contexts/playback.test.js
- src/contexts/playbackContract.js
- src/contexts/sessionSync.js
- src/services/playbackApi.js
- src/pages/account/album-studio.css
- src/contexts/useAutoplay.js
