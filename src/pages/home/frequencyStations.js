export const frequencyStations = [
  { name: "Jazz", slug: "jazz", bpm: 112, frequency: "88.5", color: "#ffc484", tone: "#59351e", energy: .72, title: "Nghệ thuật ngẫu hứng", description: "Tự do, ngẫu hứng và đầy chiều sâu. Những thanh âm không bao giờ lặp lại theo cùng một cách." },
  { name: "Electronic", slug: "electronic", bpm: 126, frequency: "92.3", color: "#bea3ff", tone: "#352065", energy: 1.45, title: "Vượt qua tần số", description: "Bước vào những tầng âm thanh điện tử, nơi nhịp điệu và năng lượng liên tục đổi hình." },
  { name: "Chill", slug: "chill", bpm: 82, frequency: "96.7", color: "#7be8d4", tone: "#12454d", energy: .5, title: "Tìm lại khoảng lặng", description: "Để thế giới chậm lại. Một khoảng lặng dành riêng cho những cảm xúc của bạn." },
  { name: "Rock", slug: "rock", bpm: 124, frequency: "101.2", color: "#ff96af", tone: "#591b39", energy: 1.7, title: "Phá vỡ im lặng", description: "Mạnh mẽ, tự do và đầy cá tính. Để năng lượng dẫn lối cho từng nhịp điệu." },
  { name: "Classical", slug: "classical", bpm: 96, frequency: "107.5", color: "#f5d8a6", tone: "#4d3729", energy: .84, title: "Hòa âm vượt thời gian", description: "Vẻ đẹp vượt thời gian, được kể lại bằng những giai điệu tinh tế và sâu lắng." },
].map((station, index) => ({
  ...station,
  index,
  image: `/exhibition/studio-${station.slug}.webp`,
}));
