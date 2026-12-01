/**
 * 16 bài báo kỹ thuật chuyên sâu cho từng linh kiện điện tử trong cửa hàng VoltCore
 * (4 nhóm: IoT & Wireless, Displays, Robotics, Tools).
 * Mỗi bài viết khớp tên sản phẩm chính xác để tính năng "About Device" tìm thấy ngay vị trí #1.
 */
export const COMPONENT_ARTICLES = [
  // =========================================================================
  // NHÓM 1: IoT & WIRELESS (4 LINH KIỆN)
  // =========================================================================
  {
    slug: "esp32s3-devkitc-1-guide",
    productSlug: "esp32s3",
    title: "ESP32-S3-DevKitC-1: Hướng Dẫn Toàn Diện Dual-Core AIoT, USB-OTG & 8MB PSRAM",
    category: "AI & IoT",
    cat_label: "AI & IoT",
    cat_color: "#7c3aed",
    author: "Hachimi Mambo",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-12",
    minutes: 9,
    reads: 8420,
    img: "/assets/products/ESP32-S3-DevKitC-1.png",
    emoji: "🧠",
    gradient: "linear-gradient(135deg,#180c2e,#2c1654)",
    excerpt:
      "ESP32-S3-DevKitC-1 trang bị vi xử lý lõi kép Xtensa LX7 240MHz có tập lệnh tăng tốc AI Vector, 8MB Octal PSRAM, Wi-Fi + Bluetooth 5.0 LE và hai cổng USB-C (UART & Native USB-OTG). Bài viết hướng dẫn cấu hình PSRAM, sơ đồ chân an toàn và chạy suy luận Edge AI.",
    tags: ["ESP32-S3-DevKitC-1", "ESP32-S3", "AIoT", "PSRAM", "USB-OTG", "Espressif"],
    toc: [
      "Kiến trúc Xtensa LX7 & Ưu thế 8MB PSRAM",
      "Phân biệt 2 cổng USB-C & Sơ đồ chân an toàn",
      "Bật PSRAM trên Arduino IDE & Code kiểm tra bộ nhớ",
      "Lưu ý thực tế khi thiết kế mạch với ESP32-S3",
    ],
    featured: 1,
    content: `
      <h2 id="s0">Kiến trúc Xtensa LX7 &amp; Ưu thế 8MB PSRAM</h2>
      <p><strong>ESP32-S3-DevKitC-1</strong> là bo mạch phát triển chủ lực của Espressif dành cho các bài toán <strong>Edge AI, nhận diện giọng nói và giao diện màn hình đồ họa LVGL</strong>. So với ESP32 đời đầu (LX6), nhân kép Xtensa 32-bit LX7 bổ sung tập lệnh vector PIE (Processor Instruction Extensions) giúp tăng tốc phép nhân ma trận Int8 lên gấp 3–5 lần khi chạy TensorFlow Lite Micro hoặc ESP-DL.</p>
      <p>Điểm đáng giá nhất trên phiên bản N16R8 / N8R8 là bộ nhớ đệm ngoài <strong>8MB Octal PSRAM</strong> đi kèm 512KB SRAM nội, cho phép lưu trữ trực tiếp khung hình camera độ phân giải cao, bộ đệm âm thanh I2S và mô hình AI mà không lo tràn RAM.</p>
      <div class="info-box">
        <span class="icon">💡</span>
        <p>Trên phiên bản dùng <strong>Octal PSRAM (R8)</strong>, các chân <code>GPIO35</code>, <code>GPIO36</code> và <code>GPIO37</code> đã được nối nội bộ với chip PSRAM tốc độ cao — tuyệt đối không dùng 3 chân này cho ngoại vi bên ngoài để tránh treo hệ thống.</p>
      </div>

      <h2 id="s1">Phân biệt 2 cổng USB-C &amp; Sơ đồ chân an toàn</h2>
      <p>Bo mạch ESP32-S3-DevKitC-1 sở hữu <strong>2 cổng USB Type-C độc lập</strong> rất tiện lợi cho lập trình viên firmware:</p>
      <ul>
        <li><strong>Cổng UART (USB-to-UART):</strong> Qua chip cầu giao tiếp phần cứng, ổn định để xem log khởi động Bootloader và nạp code truyền thống.</li>
        <li><strong>Cổng USB (Native USB-OTG — GPIO19/GPIO20):</strong> Kết nối trực tiếp vào ngoại vi USB phần cứng của chip S3, hỗ trợ gỡ lỗi <strong>Built-in USB JTAG</strong> không cần mạch nạp rời, hoặc giả lập bàn phím/chuột USB HID, ổ đĩa MSC.</li>
      </ul>
      <p>Ngoài ra trên mạch còn tích hợp sẵn đèn LED địa chỉ <strong>WS2812 RGB</strong> (thường nối tại <code>GPIO48</code> hoặc <code>GPIO38</code> tùy revision PCB) để báo trạng thái kết nối Wi-Fi/BLE trực quan.</p>

      <h2 id="s2">Bật PSRAM trên Arduino IDE &amp; Code kiểm tra bộ nhớ</h2>
      <p>Trong Arduino IDE 2.x, khi chọn board <code>ESP32S3 Dev Module</code>, hãy vào menu <strong>Tools → PSRAM → chọn "OPI PSRAM"</strong> (với bản R8) để mở khóa toàn bộ 8MB bộ nhớ mở rộng:</p>
      <pre><code>#include &lt;Arduino.h&gt;

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.printf("Chip Model: %s (Rev %d)\\n", ESP.getChipModel(), ESP.getChipRevision());
  Serial.printf("Internal Free Heap: %u bytes\\n", ESP.getFreeHeap());
  Serial.printf("Total PSRAM: %u bytes\\n", ESP.getPsramSize());
  Serial.printf("Free PSRAM:  %u bytes\\n", ESP.getFreePsram());

  // Cấp phát thử bộ đệm khung hình 640x480 RGB565 (600KB) trên PSRAM
  uint8_t* frameBuf = (uint8_t*) ps_malloc(640 * 480 * 2);
  if (frameBuf != nullptr) {
    Serial.println("Cap phat 600KB tren PSRAM thanh cong!");
    free(frameBuf);
  }
}

void loop() {
  delay(2000);
}</code></pre>

      <h2 id="s3">Lưu ý thực tế khi thiết kế mạch với ESP32-S3</h2>
      <p>Các chân strapping của ESP32-S3 gồm <code>GPIO0</code>, <code>GPIO3</code>, <code>GPIO45</code> và <code>GPIO46</code>. Khi khởi động hoặc nhấn Reset, không kéo <code>GPIO45</code> lên mức cao vì chân này quyết định điện áp cấp cho VDD_SPI (1.8V hay 3.3V).</p>
      <blockquote>
        <p>Mẹo gỡ lỗi nhanh: Nếu nạp code qua cổng Native USB mà quên bật <code>USB CDC On Boot: Enabled</code> khiến cổng COM biến mất, chỉ cần giữ nút <strong>BOOT</strong>, nhấn nhả <strong>RST</strong> rồi thả <strong>BOOT</strong> để đưa chip về chế độ Download Mode.</p>
      </blockquote>
    `,
  },

  {
    slug: "camera-ov7670-module-guide",
    productSlug: "ov7670",
    title: "Camera OV7670 Module: Giao Tiếp SCCB/DVP & Thu Ảnh VGA 640×480 Với Vi Điều Khiển",
    category: "Technical",
    cat_label: "Technical",
    cat_color: "#0284c7",
    author: "Edge Impulse",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-11",
    minutes: 8,
    reads: 5190,
    img: "/assets/products/Camera OV7670 Module.png",
    emoji: "📷",
    gradient: "linear-gradient(135deg,#081d2c,#0f3550)",
    excerpt:
      "Camera OV7670 Module của Omnivision cung cấp ảnh độ phân giải VGA 640×480 (RGB565 / YUV422) với chi phí siêu rẻ cho thị giác máy tính nhúng. Tìm hiểu cách cấp xung XCLK, cấu hình thanh ghi SCCB/I2C và đọc bus song song 8-bit.",
    tags: ["Camera OV7670 Module", "OV7670", "Omnivision", "Computer Vision", "I2C", "ESP32"],
    toc: [
      "Cấu trúc cảm biến CMOS OV7670 & Định dạng ảnh",
      "Sơ đồ đấu nối giao diện SCCB + Bus dữ liệu 8-bit",
      "Cấp xung nhịp XCLK & Cấu hình thanh ghi qua I2C",
      "Xử lý nhiễu sọc ngang & Tối ưu tốc độ khung hình",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Cấu trúc cảm biến CMOS OV7670 &amp; Định dạng ảnh</h2>
      <p><strong>Camera OV7670 Module</strong> sử dụng cảm biến ảnh CMOS 1/6-inch của Omnivision, hỗ trợ độ phân giải tối đa <strong>VGA (640×480 px) ở tốc độ 30fps</strong> cùng các chế độ nén khung hình nhỏ hơn như QVGA (320×240) và QQVGA (160×120) cực kỳ phù hợp cho bài toán phát hiện vật thể TinyML trên vi điều khiển.</p>
      <p>Cảm biến tích hợp sẵn bộ xử lý tín hiệu ảnh (ISP) hỗ trợ cân bằng trắng tự động (AWB), phơi sáng tự động (AEC), kiểm soát độ lợi (AGC) và xuất dữ liệu trực tiếp theo chuẩn <strong>RGB565, YUV422 hoặc Bayer RAW</strong>.</p>
      <div class="info-box">
        <span class="icon">⚡</span>
        <p>Phiên bản OV7670 tiêu chuẩn (không kèm FIFO AL422B) yêu cầu vi điều khiển phải cấp xung nhịp đầu vào <strong>XCLK (8MHz – 24MHz)</strong> trước khi chip có thể trả lời bất kỳ lệnh I2C/SCCB nào!</p>
      </div>

      <h2 id="s1">Sơ đồ đấu nối giao diện SCCB + Bus dữ liệu 8-bit</h2>
      <p>Module OV7670 hoạt động ở mức điện áp logic <strong>3.3V</strong> (lõi analog/digital bên trong nhạy cảm với điện áp 5V). Khi ghép nối trực tiếp với ESP32 hoặc STM32 (3.3V), bạn phân bổ chân như sau:</p>
      <ul>
        <li><strong>Nguồn:</strong> <code>3V3 → 3.3V</code>, <code>GND → GND</code>, chân <code>RESET → 3.3V</code> (qua trở 10kΩ), chân <code>PWDN → GND</code>.</li>
        <li><strong>Cấu hình SCCB (tương thích I2C):</strong> <code>SIOC (SCL)</code> và <code>SIOD (SDA)</code> gắn điện trở kéo lên <code>4.7kΩ</code> lên <strong>3.3V</strong> (tuyệt đối không kéo lên 5V).</li>
        <li><strong>Đồng bộ &amp; Dữ liệu DVP:</strong> <code>VSYNC</code> (báo đầu khung hình), <code>HREF</code> (báo dòng hợp lệ), <code>PCLK</code> (xung chốt từng byte pixel) và 8 đường dữ liệu song song <code>D0..D7</code>.</li>
      </ul>

      <h2 id="s2">Cấp xung nhịp XCLK &amp; Cấu hình thanh ghi qua I2C</h2>
      <p>Trên ESP32, ta có thể tận dụng bộ ngoại vi <code>LEDC</code> phần cứng để phát xung vuông 10MHz–20MHz ổn định cho chân <code>XCLK</code> trước khi đọc mã định danh sản phẩm (PID = <code>0x76</code>) tại địa chỉ I2C <code>0x21</code>:</p>
      <pre><code>#include &lt;Wire.h&gt;

#define OV7670_ADDR 0x21
#define PIN_XCLK    15
#define PIN_SDA     21
#define PIN_SCL     22

uint8_t readReg(uint8_t reg) {
  Wire.beginTransmission(OV7670_ADDR);
  Wire.write(reg);
  Wire.endTransmission();
  Wire.requestFrom(OV7670_ADDR, 1);
  return Wire.available() ? Wire.read() : 0xFF;
}

void setup() {
  Serial.begin(115200);
  // Phát xung XCLK 10MHz bằng PWM phần cứng trước khi gọi I2C
  ledcAttach(PIN_XCLK, 10000000, 1);
  ledcWrite(PIN_XCLK, 1);
  delay(20);

  Wire.begin(PIN_SDA, PIN_SCL, 100000);
  uint8_t pid = readReg(0x0A); // Thanh ghi PID kỳ vọng 0x76
  uint8_t ver = readReg(0x0B); // Thanh ghi VER kỳ vọng 0x73
  Serial.printf("OV7670 ID: 0x%02X%02X\\n", pid, ver);
}

void loop() { }</code></pre>

      <h2 id="s3">Xử lý nhiễu sọc ngang &amp; Tối ưu tốc độ khung hình</h2>
      <p>Khi truyền xung <code>PCLK</code> ở tần số trên 8MHz qua dây cắm Dupont dài hơn 15cm, nhiễu xuyên âm rất dễ gây lệch màu RGB565 hoặc sọc tím. Hãy dùng dây cáp dẹt ngắn dưới 10cm, gắn thêm tụ lọc <code>100nF + 10µF</code> sát chân <code>3V3</code> của module camera và xoay nhẹ thấu kính phía trước để lấy nét tiêu cự chuẩn.</p>
      <blockquote>
        <p>Nếu ghép Camera OV7670 với Arduino Uno/Nano 5V, bắt buộc dùng cầu phân áp cho <code>XCLK</code> và điện trở kéo lên 3.3V cho bus I2C để bảo vệ cảm biến CMOS.</p>
      </blockquote>
    `,
  },

  {
    slug: "esp8266-nodemcu-v3-guide",
    productSlug: "esp8266",
    title: "ESP8266 NodeMCU v3: Sơ Đồ Chân, Lập Trình WiFi MQTT & Lưu Ý Nguồn 3.3V",
    category: "Tutorials",
    cat_label: "Tutorial",
    cat_color: "#c8410f",
    author: "Hachimi Mambo",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-10",
    minutes: 7,
    reads: 11240,
    img: "/assets/products/ESP8266 NodeMCU v3.jpg",
    emoji: "📡",
    gradient: "linear-gradient(135deg,#1f1008,#3b1d0c)",
    excerpt:
      "ESP8266 NodeMCU v3 (Lolin CH340G, 4MB Flash, 80/160MHz) vẫn là lựa chọn kinh tế nhất cho công tắc thông minh, trạm cảm biến nhiệt ẩm và node MQTT. Nắm rõ bảng ánh xạ chân D0–D8 sang GPIO để tránh lỗi treo boot.",
    tags: ["ESP8266 NodeMCU v3", "ESP8266", "NodeMCU", "WiFi", "MQTT", "IoT"],
    toc: [
      "Vì sao ESP8266 NodeMCU v3 vẫn cực kỳ phổ biến?",
      "Bảng ánh xạ chân D0–D8 sang GPIO & Các chân nhạy cảm",
      "Code kết nối Wi-Fi tự phục hồi & Đọc cảm biến thực tế",
      "Mẹo cấp nguồn qua chân VU/VIN & Chế độ Deep Sleep",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Vì sao ESP8266 NodeMCU v3 vẫn cực kỳ phổ biến?</h2>
      <p>Dù dòng ESP32 ngày càng mạnh, <strong>ESP8266 NodeMCU v3</strong> với mức giá chưa tới 60.000₫ vẫn giữ vị trí "vua phân khúc phổ thông" cho các thiết bị nhà thông minh đơn nhiệm như ổ cắm Wi-Fi, bộ đọc nhiệt ẩm DHT22, cảm biến cửa từ hay hệ thống ESPHome / Tasmota.</p>
      <p>Bo mạch tích hợp module <strong>ESP-12E/12F (4MB Flash)</strong>, xung nhịp 80MHz (có thể ép xung lên 160MHz), chip nạp <strong>CH340G</strong> bền bỉ và mạch ổn áp AMS1117-3.3V chịu dòng tốt.</p>
      <div class="info-box">
        <span class="icon">📌</span>
        <p>Kích thước chiều ngang của <strong>NodeMCU v3 (Lolin)</strong> rộng hơn bản v2 một hàng lỗ cắm. Khi lắp trên breadboard tiêu chuẩn, bạn có thể ghép 2 breadboard song song hoặc dùng đế mở rộng NodeMCU Base để thao tác thuận tiện nhất.</p>
      </div>

      <h2 id="s1">Bảng ánh xạ chân D0–D8 sang GPIO &amp; Các chân nhạy cảm</h2>
      <p>Sai lầm phổ biến nhất của người mới là nhầm ký hiệu in trên vỏ mạch (<code>D1</code>, <code>D2</code>...) với số hiệu <code>GPIO</code> trong code. Dưới đây là nhóm chân an toàn nhất nên ưu tiên sử dụng:</p>
      <ul>
        <li><strong>Cặp chân vàng cho I2C / Relay an toàn:</strong> <code>D1 (GPIO5 - SCL)</code> và <code>D2 (GPIO4 - SDA)</code> — hoàn toàn không bị giật xung lúc khởi động!</li>
        <li><strong>Nhóm chân SPI / Ngoại vi tốt:</strong> <code>D5 (GPIO14)</code>, <code>D6 (GPIO12)</code>, <code>D7 (GPIO13)</code>.</li>
        <li><strong>Chân cần lưu ý khi Boot:</strong> <code>D3 (GPIO0)</code> và <code>D4 (GPIO2)</code> không được kéo xuống GND lúc cấp nguồn; <code>D8 (GPIO15)</code> không được kéo lên 3.3V lúc cấp nguồn.</li>
        <li><strong>Ngõ vào Analog:</strong> Chân <code>A0</code> trên NodeMCU đã có sẵn cầu phân áp điện trở (220kΩ + 100kΩ), đọc được dải điện áp <code>0V – 3.3V</code> với độ phân giải 10-bit (0–1023).</li>
      </ul>

      <h2 id="s2">Code kết nối Wi-Fi tự phục hồi &amp; Đọc cảm biến thực tế</h2>
      <p>Đoạn chương trình dưới đây cấu hình Wi-Fi ở chế độ Station tự kết nối lại khi rớt mạng mà không dùng vòng lặp chặn quá lâu:</p>
      <pre><code>#include &lt;ESP8266WiFi.h&gt;

const char* SSID = "VoltCore_Lab";
const char* PASS = "12345678";
const int RELAY_PIN = 5; // Chân D1 (GPIO5) an toàn khi boot

void setup() {
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, LOW);

  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.persistent(false);
  WiFi.begin(SSID, PASS);

  Serial.print("Dang ket noi WiFi");
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED &amp;&amp; millis() - t0 &lt; 15000) {
    delay(400);
    Serial.print(".");
  }
  Serial.println("\\nIP: " + WiFi.localIP().toString());
}

void loop() {
  int rawAdc = analogRead(A0);
  float voltage = rawAdc * (3.3f / 1023.0f);
  Serial.printf("ADC A0: %d (%.2f V) | RSSI: %d dBm\\n", rawAdc, voltage, WiFi.RSSI());
  delay(2000);
}</code></pre>

      <h2 id="s3">Mẹo cấp nguồn qua chân VU/VIN &amp; Chế độ Deep Sleep</h2>
      <p>Đặc sản riêng của bản <strong>NodeMCU v3 Lolin</strong> là chân <code>VU</code> (USB Voltage) xuất trực tiếp điện áp 5V từ cổng USB để nuôi module Relay 5V hoặc cảm biến siêu âm mà không làm sụt áp tuyến 3.3V.</p>
      <blockquote>
        <p>Để đánh thức ESP8266 từ chế độ <code>ESP.deepSleep()</code> tiết kiệm pin, hãy nối chân <code>D0 (GPIO16)</code> với chân <code>RST</code> qua một điện trở nhỏ <code>470Ω</code> (giúp bạn vẫn nạp lại code dễ dàng mà không phải rút dây!).</p>
      </blockquote>
    `,
  },

  {
    slug: "lora32-sx1276-module-guide",
    productSlug: "lora32",
    title: "LoRa32 SX1276 Module: Truyền Dữ Liệu Tầm Xa 868/915MHz Kết Hợp OLED 0.96\"",
    category: "AI & IoT",
    cat_label: "AI & IoT",
    cat_color: "#7c3aed",
    author: "Hachimi Mambo",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-09",
    minutes: 9,
    reads: 6850,
    img: "/assets/products/LoRa32 SX1276 Module.png",
    emoji: "🛰️",
    gradient: "linear-gradient(135deg,#131b2e,#1e2f52)",
    excerpt:
      "TTGO LoRa32 SX1276 tích hợp vi điều khiển ESP32, thu phát sóng vô tuyến LoRa Semtech SX1276 tầm xa hàng kilomet, màn hình OLED 0.96\" và mạch sạc pin LiPo trên một bo mạch nhỏ gọn. Xem ngay sơ đồ chân SPI nội bộ và quy tắc bảo vệ công suất RF.",
    tags: ["LoRa32 SX1276 Module", "LoRa32", "SX1276", "TTGO", "ESP32", "Wireless"],
    toc: [
      "Sức mạnh tất-cả-trong-một của TTGO LoRa32 SX1276",
      "Sơ đồ chân nội bộ nối chip SX1276 & Màn hình OLED",
      "Code phát/thu gói tin LoRa kèm chỉ số RSSI & SNR",
      "Quy tắc sống còn với ăng-ten IPEX/SMA & Tối ưu cự ly",
    ],
    featured: 1,
    content: `
      <h2 id="s0">Sức mạnh tất-cả-trong-một của TTGO LoRa32 SX1276</h2>
      <p>Khi triển khai cảm biến nông nghiệp thông minh, trạm quan trắc rừng hay mạng lưới Meshtastic ở nơi không có Wi-Fi và sóng 4G yếu, <strong>LoRa32 SX1276 Module</strong> (dòng TTGO) giải quyết gọn mọi bài toán phần cứng. Trên cùng một PCB nhỏ gọn, bạn có sẵn:</p>
      <ul>
        <li>Vi điều khiển lõi kép <strong>ESP32</strong> (Wi-Fi + BLE để làm Gateway đẩy dữ liệu lên Cloud).</li>
        <li>Chip thu phát điều chế trải phổ <strong>Semtech SX1276</strong> (tần số 868MHz/915MHz) đạt độ nhạy thu tới <code>-148 dBm</code>, truyền xa 2–8 km ngoài trời thoáng.</li>
        <li>Màn hình <strong>OLED 0.96" SSD1306</strong> gắn sẵn mặt trước và giắc cắm + IC sạc pin LiPo 3.7V tự động chuyển nguồn.</li>
      </ul>
      <div class="info-box">
        <span class="icon">⚠️</span>
        <p><strong>Cảnh báo phần cứng cực kỳ quan trọng:</strong> Luôn gắn ăng-ten lò xo hoặc cáp chuyển IPEX-sang-SMA <strong>TRƯỚC KHI</strong> cấp nguồn cho LoRa32! Phát sóng ở mức 17–20 dBm mà không gắn tải ăng-ten 50Ω sẽ dội sóng phản xạ làm cháy tầng khuếch đại RF của chip SX1276.</p>
      </div>

      <h2 id="s1">Sơ đồ chân nội bộ nối chip SX1276 &amp; Màn hình OLED</h2>
      <p>Trên bo TTGO LoRa32 V2.1 (1.6.1), các ngoại vi trên mạch được nối cố định vào những chân GPIO sau của ESP32:</p>
      <ul>
        <li><strong>Giao tiếp SPI LoRa SX1276:</strong> <code>SCK = GPIO5</code>, <code>MISO = GPIO19</code>, <code>MOSI = GPIO27</code>, <code>CS (NSS) = GPIO18</code>, <code>RST = GPIO23</code> (hoặc <code>GPIO14</code> ở bản V1), <code>DIO0 (IRQ) = GPIO26</code>.</li>
        <li><strong>Màn hình OLED 0.96" I2C (0x3C):</strong> <code>SDA = GPIO21</code>, <code>SCL = GPIO22</code>.</li>
        <li><strong>Đo điện áp pin LiPo:</strong> Cầu phân áp 100kΩ/100kΩ nối vào <code>GPIO35</code> (nhân đôi điện áp đo được để ra Vbat thực tế).</li>
      </ul>

      <h2 id="s2">Code phát/thu gói tin LoRa kèm chỉ số RSSI &amp; SNR</h2>
      <p>Sử dụng thư viện <code>LoRa</code> (Sandeep Mistry) kết hợp khởi tạo đúng bus SPI tùy chỉnh của bo mạch:</p>
      <pre><code>#include &lt;SPI.h&gt;
#include &lt;LoRa.h&gt;

#define LORA_SCK  5
#define LORA_MISO 19
#define LORA_MOSI 27
#define LORA_SS   18
#define LORA_RST  23
#define LORA_DIO0 26

uint32_t packetCounter = 0;

void setup() {
  Serial.begin(115200);
  SPI.begin(LORA_SCK, LORA_MISO, LORA_MOSI, LORA_SS);
  LoRa.setPins(LORA_SS, LORA_RST, LORA_DIO0);

  if (!LoRa.begin(915E6)) { // Đổi thành 868E6 tùy dải tần ăng-ten đi kèm
    Serial.println("Khong tim thay chip SX1276!");
    while (true) delay(1000);
  }
  LoRa.setSpreadingFactor(9);      // SF7..SF12: SF càng cao đi càng xa
  LoRa.setSignalBandwidth(125E3);  // Băng thông chuẩn 125 kHz
  LoRa.enableCrc();
  Serial.println("LoRa32 SX1276 san sang!");
}

void loop() {
  LoRa.beginPacket();
  LoRa.printf("VOLTCORE_NODE_1#%lu", packetCounter++);
  LoRa.endPacket();
  Serial.printf("Da gui goi tin #%lu\\n", packetCounter - 1);
  delay(5000);
}</code></pre>

      <h2 id="s3">Quy tắc sống còn với ăng-ten IPEX/SMA &amp; Tối ưu cự ly</h2>
      <p>Nếu cần xuyên tường bê tông hoặc truyền xa trên 3km, hãy nâng <code>Spreading Factor</code> từ <code>SF7</code> lên <code>SF10</code> hoặc <code>SF11</code> và đặt ăng-ten thẳng đứng cao tối thiểu 2 mét so với mặt đất để thoát vùng cản trở Fresnel Zone.</p>
      <blockquote>
        <p>Hai module phát và thu bắt buộc phải khớp hoàn toàn 4 thông số: Tần số sóng mang, Bandwidth, Spreading Factor và Sync Word (mặc định <code>0x12</code> cho mạng riêng, <code>0x34</code> cho LoRaWAN).</p>
      </blockquote>
    `,
  },

  // =========================================================================
  // NHÓM 2: DISPLAYS (4 LINH KIỆN)
  // =========================================================================
  {
    slug: "oled-13-sh1106-guide",
    productSlug: "oled128",
    title: "OLED 1.3\" SH1106: Khắc Phục Lỗi Lệch Cột 2 Pixel & Tối Ưu Đồ Họa I2C U8g2",
    category: "Tips & Tricks",
    cat_label: "Tips & Tricks",
    cat_color: "#d97706",
    author: "Sigma Boy",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-08",
    minutes: 6,
    reads: 7940,
    img: "/assets/products/OLED 1.3 SH1106.png",
    emoji: "🖥️",
    gradient: "linear-gradient(135deg,#091926,#112e45)",
    excerpt:
      "Màn hình OLED 1.3\" SH1106 (128×64 px) cho kích thước hiển thị lớn, sắc nét hơn bản 0.96\", nhưng nếu dùng nhầm thư viện SSD1306 sẽ bị sọc rác dọc mép phải và lệch khung 2 pixel. Đây là cách xử lý dứt điểm!",
    tags: ["OLED 1.3\" SH1106", "SH1106", "OLED", "I2C", "U8g2", "Displays"],
    toc: [
      "Khác biệt cốt lõi giữa driver SH1106 (1.3\") và SSD1306 (0.96\")",
      "Sơ đồ đấu nối 4 dây I2C với Arduino & ESP32",
      "Code hiển thị mượt mà với thư viện U8g2 / Adafruit_SH110X",
      "Mẹo chống lưu ảnh (Burn-in) khi chạy 24/7",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Khác biệt cốt lõi giữa driver SH1106 (1.3") và SSD1306 (0.96")</h2>
      <p><strong>OLED 1.3" SH1106</strong> sở hữu diện tích hiển thị rộng rãi hơn hẳn dòng 0.96", độ tương phản tuyệt đối nhờ từng điểm ảnh tự phát sáng mà không cần đèn nền, và dải nguồn linh hoạt từ <strong>3.3V đến 5V</strong>.</p>
      <p>Tuy nhiên, IC điều khiển <strong>SH1106</strong> bên trong có bộ nhớ RAM hiển thị rộng <code>132×64 bit</code>, trong khi tấm nền OLED thực tế là <code>128×64 pixel</code> được căn giữa từ cột <code>2</code> đến cột <code>129</code>. Vì vậy, nếu bạn nạp code của <code>Adafruit_SSD1306</code> vào màn hình 1.3", hình ảnh sẽ bị lệch sang trái 2 pixel và xuất hiện một dải nhiễu trắng lốm đốm ở cạnh phải!</p>
      <div class="info-box">
        <span class="icon">✨</span>
        <p>Chỉ cần chuyển sang driver chuẩn <strong>U8g2 (constructor SH1106)</strong> hoặc <strong>Adafruit_SH110X</strong>, bộ đệm sẽ tự bù offset 2 cột và xóa sạch hoàn toàn vệt nhiễu cạnh màn hình.</p>
      </div>

      <h2 id="s1">Sơ đồ đấu nối 4 dây I2C với Arduino &amp; ESP32</h2>
      <p>Màn hình giao tiếp qua chuẩn I2C địa chỉ mặc định <code>0x3C</code> chỉ với 4 chân cắm:</p>
      <ul>
        <li><strong>Với ESP32:</strong> <code>VCC → 3V3</code>, <code>GND → GND</code>, <code>SCK/SCL → GPIO22</code>, <code>SDA → GPIO21</code>.</li>
        <li><strong>Với Arduino Nano / Uno:</strong> <code>VCC → 5V</code>, <code>GND → GND</code>, <code>SCK/SCL → A5</code>, <code>SDA → A4</code>.</li>
      </ul>
      <p>Lưu ý nhỏ: Một số lô PCB Trung Quốc hoán đổi thứ tự hai chân đầu tiên (<code>GND - VCC</code> thay vì <code>VCC - GND</code>). Hãy luôn nhìn ký hiệu in lụa mặt trước trước khi cấp điện!</p>

      <h2 id="s2">Code hiển thị mượt mà với thư viện U8g2 / Adafruit_SH110X</h2>
      <p>Cài thư viện <code>U8g2</code> của Oliver trong Library Manager và khởi tạo chế độ Full Framebuffer (hậu tố <code>_F_</code>) kết hợp Hardware I2C tốc độ 400kHz:</p>
      <pre><code>#include &lt;Arduino.h&gt;
#include &lt;U8g2lib.h&gt;
#include &lt;Wire.h&gt;

// Khởi tạo chuẩn cho OLED 1.3" SH1106 128x64 qua I2C phần cứng
U8G2_SH1106_128X64_NONAME_F_HW_I2C u8g2(U8G2_R0, /* reset=*/ U8X8_PIN_NONE);

void setup() {
  u8g2.begin();
  u8g2.setBusClock(400000); // Đẩy xung I2C lên 400kHz để đạt ~35 FPS
}

void loop() {
  u8g2.clearBuffer();
  u8g2.drawRFrame(0, 0, 128, 64, 4);
  u8g2.setFont(u8g2_font_helvB10_tr);
  u8g2.drawStr(10, 20, "VOLTCORE LAB");
  u8g2.setFont(u8g2_font_6x12_tr);
  u8g2.drawStr(10, 40, "OLED 1.3\" SH1106 I2C");
  u8g2.drawStr(10, 55, "Status: 128x64 Ready");
  u8g2.sendBuffer();
  delay(500);
}</code></pre>

      <h2 id="s3">Mẹo chống lưu ảnh (Burn-in) khi chạy 24/7</h2>
      <p>Với các thiết bị bật liên tục nhiều tháng (đồng hồ bàn, bộ nguồn, tủ điện), việc giữ độ sáng tối đa ở cùng một tọa độ có thể làm già điểm ảnh OLED hữu cơ.</p>
      <blockquote>
        <p>Gọi <code>u8g2.setContrast(90)</code> (thay vì 255 mặc định) vừa giữ chữ sắc nét dịu mắt trong phòng, vừa tăng tuổi thọ tấm nền lên gấp 3 lần — và tắt màn hình bằng <code>u8g2.setPowerSave(1)</code> khi không có người thao tác.</p>
      </blockquote>
    `,
  },

  {
    slug: "tft-24-ili9341-guide",
    productSlug: "tft24",
    title: "TFT 2.4\" ILI9341: Tăng Tốc Vẽ SPI DMA & Hiệu Chuẩn Cảm Ứng XPT2046",
    category: "Tutorials",
    cat_label: "Tutorial",
    cat_color: "#c8410f",
    author: "Sigma Boy",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-07",
    minutes: 9,
    reads: 9120,
    img: "/assets/products/TFT 2.4 ILI9341.png",
    emoji: "🎨",
    gradient: "linear-gradient(135deg,#24101c,#451933)",
    excerpt:
      "Màn hình màu TFT 2.4\" ILI9341 độ phân giải 240×320 px tích hợp cảm ứng điện trở XPT2046 và khe thẻ nhớ SD trên cùng 1 bus SPI. Hướng dẫn cấu hình thư viện TFT_eSPI đạt xung nhịp 40MHz mượt như điện thoại.",
    tags: ["TFT 2.4\" ILI9341", "ILI9341", "XPT2046", "TFT_eSPI", "SPI", "Displays"],
    toc: [
      "Kiến trúc 3-trong-1 của module TFT 2.4\" ILI9341",
      "Đấu nối dùng chung bus SPI giữa Màn hình & Cảm ứng XPT2046",
      "Cấu hình TFT_eSPI tốc độ 40MHz & Đọc tọa độ chạm",
      "Khắc phục lỗi màn hình trắng xóa (White Screen)",
    ],
    featured: 1,
    content: `
      <h2 id="s0">Kiến trúc 3-trong-1 của module TFT 2.4" ILI9341</h2>
      <p><strong>TFT 2.4" ILI9341</strong> là màn hình LCD màu 65K sắc độ (RGB565, độ phân giải <strong>240×320 pixel</strong>) được giới làm HMI, đồng hồ thông minh để bàn và bộ điều khiển CNC/3D cực kỳ ưa chuộng vì tích hợp sẵn 3 phần cứng độc lập trên một bo mạch đỏ tiêu chuẩn:</p>
      <ol>
        <li><strong>Tấm nền màu ILI9341:</strong> Giao tiếp SPI tốc độ cao (lên tới 40MHz trên ESP32).</li>
        <li><strong>IC cảm ứng điện trở XPT2046:</strong> Nhận diện thao tác chạm tay hoặc bút stylus kèm chân ngắt <code>T_IRQ</code>.</li>
        <li><strong>Khe thẻ nhớ SD mặt sau:</strong> Lưu trữ font chữ tiếng Việt, icon PNG/BMP dung lượng lớn.</li>
      </ol>
      <div class="info-box">
        <span class="icon">⚡</span>
        <p>Dù chân <code>VCC</code> của module có LDO J3Y/662K nhận được 5V, các chân tín hiệu logic SPI (<code>MOSI</code>, <code>SCK</code>, <code>CS</code>, <code>DC</code>, <code>RST</code>) hoạt động chuẩn ở mức <strong>3.3V</strong>. Ghép với ESP32 là tương thích trực tiếp 100%, còn nếu ghép với Arduino 5V cần đệm mức logic (CD4050 hoặc cầu trở)!</p>
      </div>

      <h2 id="s1">Đấu nối dùng chung bus SPI giữa Màn hình &amp; Cảm ứng XPT2046</h2>
      <p>Để tiết kiệm chân GPIO trên ESP32 (VSPI), bạn nối chung 3 đường xung và dữ liệu SPI cho cả màn hình lẫn cảm ứng, chỉ tách riêng chân chọn chip <code>CS</code>:</p>
      <ul>
        <li><strong>Bus SPI dùng chung:</strong> <code>SCK + T_CLK → GPIO18</code>, <code>SDI(MOSI) + T_DIN → GPIO23</code>, <code>SDO(MISO) + T_DO → GPIO19</code>.</li>
        <li><strong>Điều khiển TFT ILI9341:</strong> <code>CS → GPIO15</code>, <code>DC → GPIO2</code>, <code>RESET → GPIO4</code>, <code>LED → 3.3V</code> (hoặc chân PWM để chỉnh độ sáng).</li>
        <li><strong>Điều khiển Touch XPT2046:</strong> <code>T_CS → GPIO21</code>, <code>T_IRQ → GPIO27</code> (tùy chọn).</li>
      </ul>

      <h2 id="s2">Cấu hình TFT_eSPI tốc độ 40MHz &amp; Đọc tọa độ chạm</h2>
      <p>Thư viện <code>TFT_eSPI</code> của Bodmer tận dụng tối đa thanh ghi phần cứng SPI và DMA của ESP32, nhanh gấp 5–8 lần thư viện chuẩn thông thường:</p>
      <pre><code>#include &lt;SPI.h&gt;
#include &lt;TFT_eSPI.h&gt;

TFT_eSPI tft = TFT_eSPI();

void setup() {
  Serial.begin(115200);
  tft.init();
  tft.setRotation(1); // Xoay ngang 320x240
  tft.fillScreen(TFT_NAVY);

  // Áp dụng ma trận hiệu chuẩn 5 điểm cho cảm ứng XPT2046
  uint16_t calData[5] = { 295, 3490, 280, 3520, 7 };
  tft.setTouch(calData);

  tft.setTextColor(TFT_WHITE, TFT_NAVY);
  tft.drawCentreString("TFT 2.4 ILI9341 Touch Demo", 160, 20, 4);
}

void loop() {
  uint16_t x = 0, y = 0;
  if (tft.getTouch(&amp;x, &amp;y)) {
    tft.fillCircle(x, y, 4, TFT_YELLOW);
    Serial.printf("Touch X=%u, Y=%u\\n", x, y);
  }
  delay(15);
}</code></pre>

      <h2 id="s3">Khắc phục lỗi màn hình trắng xóa (White Screen)</h2>
      <p>90% trường hợp cấp điện mà màn hình chỉ sáng trắng là do một trong ba nguyên nhân: quên nối chân <code>RESET</code> của màn hình (nên khai báo rõ <code>TFT_RST</code> hoặc kéo lên 3.3V), cấp 5V trực tiếp vào các chân SPI làm treo chip ILI9341, hoặc đặt <code>SPI_FREQUENCY</code> vượt quá 40MHz trên dây cắm dài.</p>
      <blockquote>
        <p>Khi vừa dùng màn hình vừa đọc thẻ SD trên cùng bus SPI, hãy kéo toàn bộ các chân <code>TFT_CS</code>, <code>TOUCH_CS</code> và <code>SD_CS</code> lên mức <code>HIGH</code> trong <code>setup()</code> trước khi gọi <code>init()</code> từng thiết bị để tránh xung đột đường MISO.</p>
      </blockquote>
    `,
  },

  {
    slug: "epaper-29-hat-guide",
    productSlug: "epaper",
    title: "E-Paper 2.9\" HAT: Thiết Kế Màn Hình Siêu Tiết Kiệm Pin & Partial Refresh SPI",
    category: "Technical",
    cat_label: "Technical",
    cat_color: "#0284c7",
    author: "Sigma Boy",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-06",
    minutes: 8,
    reads: 4860,
    img: "/assets/products/E-Paper 2.9 HAT.png",
    emoji: "📰",
    gradient: "linear-gradient(135deg,#1c1f24,#2e343d)",
    excerpt:
      "Màn hình mực điện tử E-Paper 2.9\" HAT (296×128 px) giữ nguyên hình ảnh sắc nét dưới nắng gắt ngay cả khi rút hoàn toàn nguồn điện! Khám phá cách điều khiển qua GxEPD2, cập nhật từng vùng Partial Refresh và kéo dài pin nhiều tháng.",
    tags: ["E-Paper 2.9\" HAT", "E-Paper", "Good Display", "GxEPD2", "Low Power", "SPI"],
    toc: [
      "Nguyên lý mực điện tử E-Ink & Lợi thế 0mA khi tĩnh",
      "Sơ đồ chân 8 dây SPI (kèm chân BUSY bắt buộc)",
      "Code hiển thị sắc nét & Partial Refresh với GxEPD2",
      "Quy tắc chống bóng mờ (Ghosting) giúp bền tấm nền",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Nguyên lý mực điện tử E-Ink &amp; Lợi thế 0mA khi tĩnh</h2>
      <p>Khác hoàn toàn với LCD hay OLED phải quét dòng liên tục 60 lần mỗi giây, <strong>E-Paper 2.9" HAT</strong> (độ phân giải <strong>296×128 pixel</strong>, góc nhìn gần 180°) sử dụng hàng triệu vi nang chứa hạt sắc tố đen và trắng mang điện tích trái dấu. Chỉ khi thay đổi nội dung màn hình mới tiêu thụ khoảng <code>8mA – 15mA</code> trong 0.3–2 giây; sau khi gửi lệnh <code>hibernate()</code>, dòng chờ gần như bằng <strong>0 µA</strong> mà chữ vẫn giữ nguyên hàng tháng trời kể cả khi tháo pin!</p>
      <p>Nhờ phản xạ ánh sáng tự nhiên giống giấy in thật, module là lựa chọn số 1 cho <strong>nhãn giá điện tử (ESL), bảng lịch để bàn, huy hiệu hội nghị và trạm thời tiết chạy pin đồng xu / LiPo</strong>.</p>
      <div class="info-box">
        <span class="icon">🔋</span>
        <p>Kết hợp E-Paper 2.9" HAT với chế độ Deep Sleep của ESP32 (thức dậy mỗi 15 phút cập nhật nhiệt độ/lịch rồi ngủ lại), một viên pin 18650 2500mAh có thể vận hành liên tục từ <strong>8 đến 14 tháng</strong>!</p>
      </div>

      <h2 id="s1">Sơ đồ chân 8 dây SPI (kèm chân BUSY bắt buộc)</h2>
      <p>Đế HAT tích hợp sẵn mạch chuyển mức logic TXS0108E nên tương thích cả Raspberry Pi (40-pin header), ESP32 (3.3V) lẫn Arduino (5V) qua cáp PH2.0 8-pin đi kèm:</p>
      <ul>
        <li><code>VCC → 3.3V</code>, <code>GND → GND</code>.</li>
        <li><code>DIN (MOSI) → GPIO23</code>, <code>CLK (SCK) → GPIO18</code>, <code>CS → GPIO5</code>.</li>
        <li><code>DC → GPIO17</code>, <code>RST → GPIO16</code>, <code>BUSY → GPIO4</code> (chân báo bận cực kỳ quan trọng để MCU biết khi nào điện tích mực đã ổn định).</li>
      </ul>

      <h2 id="s2">Code hiển thị sắc nét &amp; Partial Refresh với GxEPD2</h2>
      <p>Thư viện <code>GxEPD2</code> của Jean-Marc Zingg hỗ trợ đầy đủ cả chế độ làm tươi toàn phần (Full Refresh) và làm tươi cục bộ (Partial Refresh ~0.3 giây không chớp đen màn hình):</p>
      <pre><code>#include &lt;GxEPD2_BW.h&gt;
#include &lt;Fonts/FreeMonoBold9pt7b.h&gt;

// Khởi tạo driver 2.9" 296x128 (SSD1680 / IL3820 tùy revision)
GxEPD2_BW&lt;GxEPD2_290_T94_V2, GxEPD2_290_T94_V2::HEIGHT&gt; display(
  GxEPD2_290_T94_V2(/*CS=*/ 5, /*DC=*/ 17, /*RST=*/ 16, /*BUSY=*/ 4)
);

void setup() {
  display.init(115200);
  display.setRotation(1); // Chiều ngang 296x128
  display.setFont(&amp;FreeMonoBold9pt7b);
  display.setTextColor(GxEPD_BLACK);

  display.setFullWindow();
  display.firstPage();
  do {
    display.fillScreen(GxEPD_WHITE);
    display.setCursor(12, 36);
    display.print("VOLTCORE WEATHER NODE");
    display.setCursor(12, 75);
    display.print("Temp: 26.8 C | Hum: 62%");
  } while (display.nextPage());

  // Đưa màn hình về Deep Sleep để triệt tiêu điện áp phân cực
  display.hibernate();
}

void loop() { }</code></pre>

      <h2 id="s3">Quy tắc chống bóng mờ (Ghosting) giúp bền tấm nền</h2>
      <p>Nếu bạn dùng <code>setPartialWindow()</code> liên tục để cập nhật đồng hồ từng phút, các hạt mực có thể lưu lại bóng mờ nhẹ. Quy chuẩn công nghiệp của Good Display khuyến nghị: cứ sau mỗi <strong>10–20 lần Partial Refresh</strong>, hãy gọi 1 lần <strong>Full Refresh</strong> để đảo cực hoàn toàn các vi nang, và luôn gọi <code>display.hibernate()</code> ngay sau khi vẽ xong để tránh phân cực DC kéo dài làm ố vàng viền màn hình.</p>
      <blockquote>
        <p>Trước khi cất màn hình E-Paper vào hộp lưu kho dài ngày, hãy xóa trắng toàn bộ màn hình rồi gọi <code>hibernate()</code> để bảo vệ độ tương phản tối đa.</p>
      </blockquote>
    `,
  },

  {
    slug: "lcd-16x2-i2c-guide",
    productSlug: "lcd16",
    title: "LCD 16×2 with I2C: Quét Địa Chỉ PCF8574 (0x27/0x3F) & Tạo Ký Tự Tùy Chỉnh",
    category: "Tutorials",
    cat_label: "Tutorial",
    cat_color: "#c8410f",
    author: "Kukukaka",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-05",
    minutes: 6,
    reads: 10350,
    img: "/assets/products/LCD 16x2 with I2C.png",
    emoji: "📟",
    gradient: "linear-gradient(135deg,#072617,#0f472b)",
    excerpt:
      "Màn hình LCD 16×2 with I2C tích hợp sẵn mạch mở rộng chân PCF8574 giúp rút gọn 16 chân song song rườm rà xuống chỉ còn 4 dây cắm. Xem cách chỉnh biến trở tương phản, quét địa chỉ I2C và vẽ ký tự độ C / biểu tượng pin.",
    tags: ["LCD 16×2 with I2C", "LCD 16x2", "HD44780", "PCF8574", "I2C", "Arduino"],
    toc: [
      "Ưu điểm vượt trội của module LCD 16×2 kèm I2C Backpack",
      "Xử lý ngay 2 lỗi kinh điển: Chỉ hiện ô vuông & Sai địa chỉ I2C",
      "Code quét địa chỉ tự động & Tạo ký tự đặc biệt CGRAM",
      "Ghép nối an toàn LCD 5V với vi điều khiển 3.3V (ESP32/ESP8266)",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Ưu điểm vượt trội của module LCD 16×2 kèm I2C Backpack</h2>
      <p>Nếu dùng màn hình <code>HD44780</code> trần theo kiểu cổ điển, bạn mất tới 6–10 chân GPIO kèm một biến trở rời trên breadboard. Phiên bản <strong>LCD 16×2 with I2C</strong> hàn sẵn module chuyển đổi <strong>PCF8574</strong> ở mặt lưng, thu gọn toàn bộ giao tiếp về đúng 4 chân (<code>GND</code>, <code>VCC</code>, <code>SDA</code>, <code>SCL</code>) và cho phép bật/tắt đèn nền xanh trực tiếp bằng phần mềm!</p>
      <div class="info-box">
        <span class="icon">🔧</span>
        <p><strong>Mẹo khắc phục ngay trong 5 giây:</strong> Khi mới cấp nguồn lần đầu, nếu đèn nền sáng nhưng không thấy chữ (hoặc nổi kín 16 ô vuông trắng ở dòng trên), hãy dùng tua-vít nhỏ xoay nhẹ <strong>biến trở màu xanh ở mặt sau mạch I2C</strong> cho đến khi nét chữ hiện rõ ràng!</p>
      </div>

      <h2 id="s1">Xử lý ngay 2 lỗi kinh điển: Chỉ hiện ô vuông &amp; Sai địa chỉ I2C</h2>
      <p>Tùy thuộc vào chip mở rộng hàn trên mạch backpack, địa chỉ I2C mặc định sẽ thuộc một trong hai giá trị:</p>
      <ul>
        <li>Chip <strong>PCF8574T / PCF8574P</strong>: Địa chỉ mặc định là <code>0x27</code>.</li>
        <li>Chip <strong>PCF8574AT</strong> (có chữ <code>A</code>): Địa chỉ mặc định là <code>0x3F</code>.</li>
      </ul>
      <p>Ngoài ra trên mặt sau còn có 3 cặp pad hàn <code>A0</code>, <code>A1</code>, <code>A2</code> cho phép bạn đổi địa chỉ để gắn tới <strong>8 màn hình LCD 16×2 cùng lúc</strong> trên một đường bus I2C duy nhất!</p>

      <h2 id="s2">Code quét địa chỉ tự động &amp; Tạo ký tự đặc biệt CGRAM</h2>
      <p>Bộ nhớ CGRAM của chip HD44780 cho phép bạn tự thiết kế tối đa 8 ký tự đồ họa ma trận <code>5×8 pixel</code> (như ký hiệu độ <code>°C</code>, biểu tượng giọt nước hoặc dung lượng pin):</p>
      <pre><code>#include &lt;Wire.h&gt;
#include &lt;LiquidCrystal_I2C.h&gt;

// Thay 0x27 bằng 0x3F nếu mạch dùng chip PCF8574AT
LiquidCrystal_I2C lcd(0x27, 16, 2);

byte degreeChar[8] = {
  0b00110,
  0b01001,
  0b01001,
  0b00110,
  0b00000,
  0b00000,
  0b00000,
  0b00000
};

void setup() {
  lcd.init();
  lcd.backlight();
  lcd.createChar(0, degreeChar); // Lưu ký tự ° vào ô nhớ số 0

  lcd.setCursor(0, 0);
  lcd.print("VoltCore Sensor");
  lcd.setCursor(0, 1);
  lcd.print("Temp: 27.4 ");
  lcd.write(byte(0));
  lcd.print("C");
}

void loop() { }</code></pre>

      <h2 id="s3">Ghép nối an toàn LCD 5V với vi điều khiển 3.3V (ESP32/ESP8266)</h2>
      <p>Tấm nền tinh thể lỏng LCD 16×2 cần nguồn <strong>5V</strong> tại chân <code>VCC</code> để đạt độ tương phản chuẩn (nếu cấp 3.3V chữ sẽ rất mờ). Với ESP32 hoặc ESP8266, bạn có thể cấp <code>5V (VIN/VU)</code> cho <code>VCC</code> của LCD, hoặc an toàn nhất là dùng một mạch chuyển mức logic I2C 2 kênh (BSS138) nếu đường I2C dùng chung với các cảm biến 3.3V nhạy cảm như BMP280/OV7670.</p>
      <blockquote>
        <p>Tránh gọi <code>lcd.clear()</code> liên tục trong <code>loop()</code> vì sẽ gây nhấp nháy khó chịu — hãy dùng <code>lcd.setCursor(col, row)</code> và in đè khoảng trắng lên phần số thay đổi!</p>
      </blockquote>
    `,
  },

  // =========================================================================
  // NHÓM 3: ROBOTICS (4 LINH KIỆN)
  // =========================================================================
  {
    slug: "bms-3s-40a-module-guide",
    productSlug: "bms3s",
    title: "BMS 3S 40A Module: Đấu Nối Pin 18650 12.6V, Cân Bằng Cell & Chống Ngắt Tải Đột Ngột",
    category: "Technical",
    cat_label: "Technical",
    cat_color: "#0284c7",
    author: "Yes King",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-04",
    minutes: 8,
    reads: 9640,
    img: "/assets/products/BMS 3S 40A Module.png",
    emoji: "🔋",
    gradient: "linear-gradient(135deg,#092418,#12422c)",
    excerpt:
      "BMS 3S 40A Module bảo vệ khối pin Lithium 18650 3 cell nối tiếp (11.1V – 12.6V) khỏi quá sạc, xả kiệt, ngắn mạch và hỗ trợ cân bằng áp từng cell. Hướng dẫn thứ tự hàn dây chuẩn kỹ thuật và mẹo kích tải khởi động motor dòng lớn.",
    tags: ["BMS 3S 40A Module", "BMS 3S", "18650", "Battery", "Robotics", "Power"],
    toc: [
      "Thông số bảo vệ & Chức năng cân bằng cell của BMS 3S 40A",
      "Thứ tự hàn 4 điểm 0V – 4.2V – 8.4V – 12.6V không gây chập IC",
      "Chọn cell pin xả cao (High-Drain) & Kích hoạt mạch lần đầu",
      "Mẹo gắn tụ chống ngắt giả khi đề máy khoan / động cơ Robot",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Thông số bảo vệ &amp; Chức năng cân bằng cell của BMS 3S 40A</h2>
      <p>Khi đóng khối pin <strong>3S (3 cell 18650 mắc nối tiếp, danh định 11.1V, sạc đầy 12.6V)</strong> cho xe robot tự hành, máy khoan cầm tay, bộ nguồn di động hay loa kéo, <strong>BMS 3S 40A Module</strong> đóng vai trò là "lá chắn an toàn" bắt buộc với dàn MOSFET công suất nội trở thấp và dải điện trở cân bằng (Balancing) tích hợp:</p>
      <ul>
        <li><strong>Ngắt quá áp sạc (Overcharge):</strong> ~<code>4.25V ± 0.05V</code> mỗi cell (tổng sạc chuẩn <strong>12.6V CC-CV</strong>).</li>
        <li><strong>Ngắt xả kiệt (Over-discharge):</strong> ~<code>2.55V – 2.75V</code> mỗi cell, cứu pin khỏi hỏng hóa học vĩnh viễn.</li>
        <li><strong>Dòng xả liên tục tối đa:</strong> <code>40A</code> (với tản nhiệt thoáng khí) và dòng sạc khuyến nghị <code>≤ 10A – 20A</code>.</li>
        <li><strong>Cân bằng áp (Balance):</strong> Tự động xả bớt dòng nhỏ (~100mA) qua dàn trở công suất khi có cell chạm ngưỡng 4.20V sớm hơn các cell còn lại.</li>
      </ul>
      <div class="info-box">
        <span class="icon">⚠️</span>
        <p><strong>Tuyệt đối không dùng adapter 12V thông thường để sạc khối pin 3S!</strong> Bạn phải dùng <strong>bộ sạc Li-ion 3S 12.6V chuyên dụng (chế độ CC/CV)</strong> — mạch BMS là mạch bảo vệ và cân bằng, không phải mạch giới hạn dòng sạc!</p>
      </div>

      <h2 id="s1">Thứ tự hàn 4 điểm 0V – 4.2V – 8.4V – 12.6V không gây chập IC</h2>
      <p>Trước khi hàn, hãy đo và cân bằng điện áp cả 3 cell (hoặc 3 cặp cell 3S2P) chênh lệch nhau <strong>dưới 0.05V</strong>. Sau đó hàn theo đúng thứ tự tăng dần điện thế từ thấp lên cao:</p>
      <ol>
        <li><strong><code>0V</code>:</strong> Cực Âm của Cell 1 (đầu âm tổng của khối pin).</li>
        <li><strong><code>4.2V</code>:</strong> Điểm nối giữa cực Dương Cell 1 và cực Âm Cell 2.</li>
        <li><strong><code>8.4V</code>:</strong> Điểm nối giữa cực Dương Cell 2 và cực Âm Cell 3.</li>
        <li><strong><code>12.6V</code>:</strong> Cực Dương của Cell 3 (đầu dương tổng của khối pin).</li>
      </ol>
      <p>Hai pad lớn <code>P+</code> và <code>P-</code> là ngõ ra tải (đồng thời là ngõ cắm sạc chung). Không bao giờ lấy điện trực tiếp từ <code>0V/12.6V</code> bỏ qua <code>P+/P-</code>!</p>

      <h2 id="s2">Chọn cell pin xả cao (High-Drain) &amp; Kích hoạt mạch lần đầu</h2>
      <p>Sau khi hàn đủ 4 dây mà đo <code>P+</code> và <code>P-</code> thấy <code>0V</code>, đừng lo lắng — nhiều IC bảo vệ BMS ở trạng thái khóa an toàn khi mới lắp pin. Chỉ cần <strong>cắm bộ sạc 12.6V vào <code>P+ / P-</code> trong 2–3 giây</strong> là mạch sẽ mở khóa và xuất đủ điện áp khối pin!</p>
      <pre><code>// Kiểm tra sụt áp nội trở khối pin 3S trên Robot (qua cầu phân áp 30kΩ / 7.5kΩ vào ADC)
// Tỷ lệ chia = (30 + 7.5) / 7.5 = 5.0 -> 12.6V xuống còn 2.52V an toàn cho ESP32/Arduino
float readPackVoltage(int adcPin) {
  long sum = 0;
  for (int i = 0; i &lt; 16; i++) sum += analogRead(adcPin);
  float vPin = (sum / 16.0f) * (3.3f / 4095.0f);
  return vPin * 5.0f; // Cảnh báo về trạm sạc khi &lt; 9.9V (3.3V/cell)
}</code></pre>

      <h2 id="s3">Mẹo gắn tụ chống ngắt giả khi đề máy khoan / động cơ Robot</h2>
      <p>Với tải cảm kháng như mô-tơ chổi than 775 hoặc 4 động cơ giảm tốc đề-pa cùng lúc, dòng khởi động tức thời (Inrush Current) trong vài mili-giây có thể vọt quá ngưỡng bảo vệ ngắn mạch làm BMS ngắt tạm thời.</p>
      <blockquote>
        <p>Sử dụng cell pin dòng xả cao thực (<code>≥ 15A–20A</code> như Samsung 25R / Sony VTC5A hoặc ghép song song <code>3S2P</code>), đi kẽm hàn dày và trên phiên bản <em>Enhance/Motor</em> có thể hàn thêm 1 tụ gốm <code>100nF (104)</code> đúng vị trí hướng dẫn trên PCB để trì hoãn gai dòng khởi động mô-tơ mượt mà.</p>
      </blockquote>
    `,
  },

  {
    slug: "arduino-nano-every-guide",
    productSlug: "nano",
    title: "Arduino Nano Every: Khai Thác Chip ATMega4809 20MHz, 6KB SRAM & 4 Cổng Phần Cứng",
    category: "Reviews",
    cat_label: "Review",
    cat_color: "#16a34a",
    author: "QuantumCore Team",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-03",
    minutes: 7,
    reads: 6410,
    img: "/assets/products/Arduino Nano Every.png",
    emoji: "🤖",
    gradient: "linear-gradient(135deg,#072226,#0e434a)",
    excerpt:
      "Arduino Nano Every giữ nguyên kích thước chân cắm cổ điển nhưng nâng cấp mạnh mẽ lên vi điều khiển ATMega4809 xung nhịp 20MHz, 48KB Flash (tăng 50%), 6KB SRAM (gấp 3 lần Nano cũ) và mạch nguồn Buck 21V mát lạnh.",
    tags: ["Arduino Nano Every", "ATMega4809", "Arduino", "Robotics", "Microcontroller"],
    toc: [
      "So sánh trực diện Arduino Nano Every (ATMega4809) vs Nano V3 (ATmega328P)",
      "Mạch nguồn Buck MPM3610 chịu tới 21V — Tạm biệt nóng bỏng LDO",
      "Tận dụng cổng UART phần cứng Serial1 độc lập với USB Debug",
      "Lưu ý nhỏ về thư viện thanh ghi AVR & Chế độ giả lập Register Emulation",
    ],
    featured: 0,
    content: `
      <h2 id="s0">So sánh trực diện Arduino Nano Every (ATMega4809) vs Nano V3 (ATmega328P)</h2>
      <p>Nếu bạn từng làm dự án với Arduino Nano V3 cổ điển kết hợp màn hình OLED + thẻ nhớ SD + chuỗi cảm biến và gặp cảnh <em>"Low memory available, stability problems may occur"</em> vì vỏn vẹn 2KB RAM, <strong>Arduino Nano Every</strong> chính là bản nâng cấp phần cứng triệt để trên cùng kích thước <code>45 × 18 mm</code>:</p>
      <ul>
        <li><strong>Vi điều khiển ATMega4809:</strong> Xung nhịp tăng lên <strong>20MHz</strong> (so với 16MHz cũ).</li>
        <li><strong>Bộ nhớ vượt trội:</strong> <strong>48KB Flash</strong> (+50% dung lượng code) và <strong>6KB SRAM</strong> (gấp 300% RAM so với ATmega328P!).</li>
        <li><strong>Bề mặt đáy phẳng (Castellated Pads):</strong> Không gắn linh kiện mặt dưới PCB, cho phép bạn vừa cắm header lên breadboard, vừa có thể hàn dán trực tiếp Nano Every như một module SMD lên bo mạch mẹ tự thiết kế!</li>
      </ul>
      <div class="info-box">
        <span class="icon">🚀</span>
        <p>Thay vì chip cầu USB-Serial giá rẻ, Arduino Nano Every trang bị hẳn một vi điều khiển <strong>ATSAMD11D14A (ARM Cortex-M0+)</strong> chuyên trách giao tiếp USB và nạp chương trình UPDI siêu ổn định.</p>
      </div>

      <h2 id="s1">Mạch nguồn Buck MPM3610 chịu tới 21V — Tạm biệt nóng bỏng LDO</h2>
      <p>Trên các bo Nano cũ dùng IC ổn áp tuyến tính AMS1117, khi cấp nguồn 12V từ khối pin 3S vào chân <code>VIN</code>, phần áp dư 7V biến thẳng thành nhiệt lượng làm nóng rực bo mạch. Ngược lại, <strong>Arduino Nano Every</strong> sử dụng mạch hạ áp xung đồng bộ <strong>MPM3610 DC-DC Buck Converter</strong> hiệu suất trên 85%, chịu điện áp đầu vào từ <strong>7V đến 21V</strong> và cấp dòng 5V tới gần 1A mà mạch vẫn mát mẻ!</p>

      <h2 id="s2">Tận dụng cổng UART phần cứng Serial1 độc lập với USB Debug</h2>
      <p>Điểm cộng cực lớn cho dân làm Robotics: trên Nano cũ, hai chân <code>RX (D0)</code> và <code>TX (D1)</code> bị dùng chung với cổng USB nạp code nên mỗi lần gắn module GPS, Bluetooth HC-05 hay DFPlayer là phải rút dây hoặc dùng <code>SoftwareSerial</code> tốn CPU. Trên <strong>Arduino Nano Every</strong>:</p>
      <ul>
        <li><code>Serial</code> đi riêng qua cổng USB về máy tính để in log Debug.</li>
        <li><code>Serial1</code> là cổng <strong>Hardware UART riêng biệt trên chân RX (D0) và TX (D1)</strong> — chạy song song ở baudrate 115200 mà không hề đụng độ quá trình nạp code!</li>
      </ul>
      <pre><code>void setup() {
  Serial.begin(115200);   // Log về máy tính qua cáp USB
  Serial1.begin(9600);    // Giao tiếp phần cứng với GPS / Module RF trên chân RX0, TX1
  Serial.println("Arduino Nano Every Dual-UART Ready!");
}

void loop() {
  while (Serial1.available()) {
    char c = Serial1.read();
    Serial.write(c); // Chuyển tiếp dữ liệu cảm biến mượt mà không rớt byte
  }
}</code></pre>

      <h2 id="s3">Lưu ý nhỏ về thư viện thanh ghi AVR &amp; Chế độ giả lập Register Emulation</h2>
      <p>Trong Arduino IDE, hãy cài gói <strong>Arduino megaAVR Boards</strong>. Khi biên dịch các thư viện cũ can thiệp trực tiếp thanh ghi của ATmega328P, bạn có thể vào <strong>Tools → Registers Emulation → chọn "ATMEGA328"</strong> để tương thích ngược ngay lập tức, hoặc chọn <strong>"None (ATMEGA4809)"</strong> để đạt hiệu năng thực thi gốc cao nhất.</p>
      <blockquote>
        <p>Nano Every có thêm tính năng ngoại vi phần cứng độc đáo <strong>CCL (Configurable Custom Logic)</strong> — hoạt động như các cổng logic AND/OR/LUT nhỏ ngay trên chip mà không tốn chu kỳ lệnh CPU!</p>
      </blockquote>
    `,
  },

  {
    slug: "mg996r-servo-motor-guide",
    productSlug: "servo",
    title: "MG996R Servo Motor: Cấp Nguồn Đúng Chuẩn 6V Dòng Cao & Điều Khiển Xung PWM 50Hz",
    category: "Projects",
    cat_label: "Project",
    cat_color: "#ea580c",
    author: "The Electronic Guy",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-02",
    minutes: 7,
    reads: 8830,
    img: "/assets/products/MG996R Servo Motor.png",
    emoji: "🦾",
    gradient: "linear-gradient(135deg,#261207,#4a220d)",
    excerpt:
      "Tower Pro MG996R Servo Motor sở hữu hộp số bánh răng kim loại bền bỉ và lực kéo tới 11 kg·cm cho cánh tay robot 6 bậc tự do, cơ cấu lái RC và khóa cửa tự động. Tìm hiểu lý do tuyệt đối không lấy nguồn 5V từ bo Arduino và thuật toán nội suy góc mượt.",
    tags: ["MG996R Servo Motor", "MG996R", "Servo", "PWM", "Robotics", "Robot Arm"],
    toc: [
      "Thông số mô-men xoắn & Hộp số kim loại của MG996R",
      "Nguyên tắc cấp nguồn rời 5V–6V (2.5A/servo) & Nối chung GND",
      "Điều khiển độ rộng xung 500µs – 2500µs & Quét góc êm ái",
      "Chống rung giật (Jitter) tại vị trí giữ tải cánh tay Robot",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Thông số mô-men xoắn &amp; Hộp số kim loại của MG996R</h2>
      <p>So với dòng servo nhựa nhỏ SG90 (1.8 kg·cm), <strong>MG996R Servo Motor</strong> là dòng servo tiêu chuẩn (kích thước <code>40.7 × 19.7 × 42.9 mm</code>) được thiết kế cho tải cơ khí nặng với toàn bộ bánh răng hợp kim đồng – kim loại chịu va đập và ổ bi kép giúp trục ra cực kỳ chắc chắn:</p>
      <ul>
        <li><strong>Lực kéo giữ tải (Stall Torque):</strong> <code>9.4 kg·cm</code> ở điện áp 4.8V và đạt tới <strong><code>11 kg·cm</code> ở điện áp 6.0V</strong>.</li>
        <li><strong>Tốc độ quay:</strong> <code>0.17 giây / 60°</code> (ở 4.8V) và <code>0.14 giây / 60°</code> (ở 6.0V).</li>
        <li><strong>Tín hiệu điều khiển:</strong> Xung PWM chu kỳ <code>20ms (50Hz)</code>, góc quay tiêu chuẩn 180°.</li>
      </ul>
      <div class="info-box">
        <span class="icon">⚡</span>
        <p><strong>Quy tắc vàng số 1 khi dùng MG996R:</strong> Dòng khởi động và dòng kẹt tải (Stall Current) của <strong>một</strong> động cơ MG996R lên tới <code>1.5A – 2.5A</code>! Tuyệt đối không cắm dây nguồn Đỏ của MG996R vào chân <code>5V</code> của Arduino hay ESP32 vì sẽ gây sụt áp làm treo chip hoặc cháy diode USB.</p>
      </div>

      <h2 id="s1">Nguyên tắc cấp nguồn rời 5V–6V (2.5A/servo) &amp; Nối chung GND</h2>
      <p>Mỗi động cơ MG996R có 3 dây tiêu chuẩn: <strong>Nâu (GND)</strong>, <strong>Đỏ (VCC: 4.8V – 6.6V)</strong> và <strong>Cam (Signal PWM)</strong>. Sơ đồ cấp nguồn chuẩn cho cánh tay robot:</p>
      <ul>
        <li>Sử dụng mạch hạ áp Buck <code>LM2596 / XL4015</code> hoặc module điều khiển 16 kênh <code>PCA9685</code> chỉnh áp ngõ ra đúng <strong>5.5V – 6.0V</strong> để đạt lực kéo tối đa.</li>
        <li><strong>Bắt buộc nối chung dây GND của nguồn 6V với chân GND của Arduino / ESP32</strong> (nếu quên nối chung mass, servo sẽ quay loạn hoặc giật liên hồi vì xung PWM không có mức tham chiếu!).</li>
        <li>Hàn thêm 1 tụ hóa <code>470µF – 1000µF / 16V</code> ngay trên đường nguồn sát giắc cắm servo để triệt tiêu sụt áp tức thời.</li>
      </ul>

      <h2 id="s2">Điều khiển độ rộng xung 500µs – 2500µs &amp; Quét góc êm ái</h2>
      <p>Nếu chuyển đột ngột từ <code>0°</code> sang <code>120°</code> bằng một lệnh duy nhất, quán tính cơ khí của cánh tay robot sẽ giật rất mạnh. Hãy dùng hàm nội suy mượt theo đường cong <code>easeInOut</code> cùng xung <code>writeMicroseconds()</code> độ phân giải cao:</p>
      <pre><code>#include &lt;Servo.h&gt;

Servo jointServo;
int currentUs = 1500; // Vị trí trung tâm 90 độ (~1500 µs)

// Nội suy mượt từ xung hiện tại đến xung đích (500..2400 µs)
void moveSmoothUs(int targetUs, int durationMs) {
  int startUs = currentUs;
  int steps = durationMs / 15;
  for (int i = 1; i &lt;= steps; i++) {
    float t = (float)i / steps;
    float smooth = t * t * (3.0f - 2.0f * t); // Smoothstep S-curve
    currentUs = startUs + (int)((targetUs - startUs) * smooth);
    jointServo.writeMicroseconds(currentUs);
    delay(15);
  }
}

void setup() {
  jointServo.attach(9, 500, 2400);
  jointServo.writeMicroseconds(currentUs);
}

void loop() {
  moveSmoothUs(800, 900);   // Quay êm về ~30 độ trong 0.9s
  delay(600);
  moveSmoothUs(2100, 900);  // Quay êm sang ~150 độ trong 0.9s
  delay(600);
}</code></pre>

      <h2 id="s3">Chống rung giật (Jitter) tại vị trí giữ tải cánh tay Robot</h2>
      <p>Tránh ép servo chạm cứng vào giới hạn cơ khí ở sát <code>0°</code> hoặc <code>180°</code> (hãy giới hạn dải an toàn khoảng <code>550µs – 2350µs</code> và nghe tiếng mô-tơ: nếu đứng yên mà mô-tơ vẫn kêu "rè rè" nóng lên nghĩa là cơ cấu đang bị cấn hành trình cơ khí).</p>
      <blockquote>
        <p>Khi thiết kế khớp vai cánh tay robot dài trên 15cm, gắn thêm một lò xo trợ lực cân bằng trọng lực sẽ giúp MG996R giảm tới 60% dòng tiêu thụ khi đứng giữ tải!</p>
      </blockquote>
    `,
  },

  {
    slug: "nema-17-stepper-motor-guide",
    productSlug: "stepper",
    title: "NEMA 17 Stepper Motor: Chỉnh Dòng Vref Driver A4988/TMC2209 & Chạy Vi Bước Êm Ái",
    category: "Technical",
    cat_label: "Technical",
    cat_color: "#0284c7",
    author: "QuantumCore Team",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-01",
    minutes: 8,
    reads: 7520,
    img: "/assets/products/NEMA 17 Stepper Motor.png",
    emoji: "⚙️",
    gradient: "linear-gradient(135deg,#141b29,#24324d)",
    excerpt:
      "NEMA 17 Stepper Motor (góc bước 1.8°, 200 bước/vòng, lực giữ tải cao) là trái tim truyền động của máy in 3D, bàn trượt tuyến tính, CNC mini và robot cân bằng. Hướng dẫn xác định 2 cặp cuộn dây và công thức chỉnh áp Vref chuẩn xác.",
    tags: ["NEMA 17 Stepper Motor", "NEMA 17", "Stepper", "A4988", "TMC2209", "CNC"],
    toc: [
      "Đặc tính kỹ thuật mặt bích 42×42mm & Góc bước 1.8°",
      "Mẹo xác định nhanh 2 cặp cuộn dây A+/A- và B+/B- không cần đồng hồ",
      "Công thức chỉnh dòng giới hạn Vref trên A4988 & TMC2209",
      "Code điều khiển gia tốc êm ái (Acceleration Ramp) tránh trượt bước",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Đặc tính kỹ thuật mặt bích 42×42mm &amp; Góc bước 1.8°</h2>
      <p>Ký hiệu <strong>NEMA 17</strong> quy định chuẩn mặt bích lắp gá <code>1.7 × 1.7 inch (42 × 42 mm)</code> với 4 lỗ ốc M3 tiêu chuẩn. Động cơ thuộc loại lưỡng cực (Bipolar 2 pha, 4 dây), mỗi bước nguyên quay chính xác <strong><code>1.8°</code> (tương đương 200 bước / vòng)</strong>. Khi kết hợp chế độ vi bước <code>1/16 microstepping</code> trên driver A4988 hoặc TMC2209, độ phân giải tăng lên tới <strong>3.200 vi bước / vòng</strong>, cho chuyển động mượt mà chính xác từng phần trăm milimét mà không cần encoder phản hồi!</p>
      <div class="info-box">
        <span class="icon">🛑</span>
        <p><strong>Cấm kỵ tuyệt đối:</strong> Không bao giờ rút hoặc cắm giắc dây động cơ NEMA 17 khi nguồn VMOT (12V/24V) đang bật! Hồ quang tự cảm từ cuộn dây động cơ sẽ đánh thủng ngay lập tức chip driver A4988 / DRV8825 / TMC2209.</p>
      </div>

      <h2 id="s1">Mẹo xác định nhanh 2 cặp cuộn dây A+/A- và B+/B- không cần đồng hồ</h2>
      <p>Động cơ bước 4 dây gồm 2 cuộn dây độc lập (Cuộn A và Cuộn B). Nếu dây đi kèm không theo màu chuẩn: dùng đồng hồ đo thông mạch cặp nào lên điện trở nhỏ (~<code>1.5Ω – 3.5Ω</code>) là cùng một cuộn. Trường hợp không sẵn đồng hồ đo: chập thử 2 đầu dây bất kỳ lại với nhau rồi lấy tay xoay trục động cơ — nếu thấy <strong>trục nặng và khựng rõ rệt hơn bình thường</strong> thì chính xác 2 dây đó thuộc cùng một cuộn (ví dụ <code>1A - 1B</code>)!</p>

      <h2 id="s2">Công thức chỉnh dòng giới hạn Vref trên A4988 &amp; TMC2209</h2>
      <p>Động cơ bước được điều khiển bằng dòng không đổi (Chopper Constant-Current) ở nguồn cấp <code>12V – 24V</code> (hàn kèm tụ hóa <code>100µF/35V</code> sát chân <code>VMOT - GND</code>). Đặt dòng khoảng <strong>75% – 80% dòng định mức của mô-tơ</strong> giúp động cơ vừa khỏe vừa mát:</p>
      <ul>
        <li><strong>Với A4988 (điện trở sense <code>R100 = 0.10Ω</code>):</strong> <code>Vref = I_limit × 8 × Rsense</code>. Ví dụ muốn giới hạn dòng <code>1.2A</code> → xoay biến trở trên driver đạt <code>Vref = 1.2 × 8 × 0.10 = 0.96V</code>.</li>
        <li><strong>Với TMC2209 (chạy siêu êm StealthChop):</strong> <code>I_rms = (Vref × 1.77) / 2.5</code> → với <code>I_rms = 1.0A</code>, chỉnh <code>Vref ≈ 1.41V</code>.</li>
      </ul>

      <h2 id="s3">Code điều khiển gia tốc êm ái (Acceleration Ramp) tránh trượt bước</h2>
      <p>Ở tốc độ cao, rotor kim loại cần giai đoạn tăng tốc dần (trapezoidal ramp) để không bị trượt bước (missed steps). Dưới đây là mẫu tạo xung <code>STEP/DIR</code> có gia tốc mượt mà không cần thư viện ngoài:</p>
      <pre><code>#define PIN_DIR  4
#define PIN_STEP 5
#define PIN_EN   6

void moveStepsWithRamp(long totalSteps, bool clockwise, int minDelayUs, int startDelayUs) {
  digitalWrite(PIN_DIR, clockwise ? HIGH : LOW);
  long rampSteps = min(totalSteps / 4, 400L);

  for (long i = 0; i &lt; totalSteps; i++) {
    int pulseDelay = minDelayUs;
    if (i &lt; rampSteps) {
      pulseDelay = startDelayUs - (startDelayUs - minDelayUs) * i / rampSteps;
    } else if (i &gt; totalSteps - rampSteps) {
      pulseDelay = startDelayUs - (startDelayUs - minDelayUs) * (totalSteps - i) / rampSteps;
    }
    digitalWrite(PIN_STEP, HIGH);
    delayMicroseconds(5);
    digitalWrite(PIN_STEP, LOW);
    delayMicroseconds(pulseDelay);
  }
}

void setup() {
  pinMode(PIN_DIR, OUTPUT);
  pinMode(PIN_STEP, OUTPUT);
  pinMode(PIN_EN, OUTPUT);
  digitalWrite(PIN_EN, LOW); // Kích hoạt driver (Active LOW)
}

void loop() {
  moveStepsWithRamp(3200, true, 180, 900);  // Quay thuận 1 vòng (1/16 microstep)
  delay(800);
  moveStepsWithRamp(3200, false, 180, 900); // Quay ngược 1 vòng về gốc
  delay(800);
}</code></pre>
      <blockquote>
        <p>Nếu động cơ quay ngược chiều mong muốn, chỉ cần đảo biến logic chân <code>DIR</code> trong phần mềm hoặc xoay ngược giắc cắm 4 chân 180° (khi đã tắt nguồn hoàn toàn).</p>
      </blockquote>
    `,
  },

  // =========================================================================
  // NHÓM 4: TOOLS (4 LINH KIỆN)
  // =========================================================================
  {
    slug: "rd6006-power-supply-guide",
    productSlug: "psu",
    title: "RD6006 Power Supply Module: Dựng Bộ Nguồn Lab 60V 6A Có Bảo Vệ Quá Dòng OVP/OCP",
    category: "Reviews",
    cat_label: "Review",
    cat_color: "#16a34a",
    author: "Yes King",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-10-30",
    minutes: 8,
    reads: 6780,
    img: "/assets/products/RD6006 Power Supply Module.png",
    emoji: "⚡",
    gradient: "linear-gradient(135deg,#122414,#1f4024)",
    excerpt:
      "Riden RD6006 Power Supply Module biến một bộ nguồn tổ ong DC thành máy cấp nguồn phòng Lab lập trình được 0–60V / 0–6A (360W) độ phân giải 10mV/1mA, tích hợp cọc sạc pin chuyên biệt, đồ thị dòng-áp thời gian thực và giao tiếp PC.",
    tags: ["RD6006 Power Supply Module", "RD6006", "Riden", "Power Supply", "Lab Tools", "Electronics"],
    toc: [
      "Vì sao RD6006 là khoản đầu tư đáng giá nhất trên bàn kỹ sư phần cứng?",
      "Cách chọn nguồn sơ cấp DC Input để khai thác tối đa 60V – 6A",
      "Quy trình giới hạn dòng CC & Cài ngưỡng cắt OVP/OCP cứu bo mạch mới hàn",
      "Sử dụng cọc sạc pin màu xanh lá (Battery Charging Terminal) đúng chuẩn",
    ],
    featured: 1,
    content: `
      <h2 id="s0">Vì sao RD6006 là khoản đầu tư đáng giá nhất trên bàn kỹ sư phần cứng?</h2>
      <p>Mỗi khi cấp điện lần đầu (First Smoke Test) cho một bo mạch PCB vừa hàn xong, nếu cắm thẳng adapter hay pin LiPo mà trên mạch vô tình chạm thiếc chân IC nguồn, linh kiện sẽ bốc khói ngay tức khắc. <strong>RD6006 Power Supply Module</strong> của Riden là bộ nguồn hạ áp lập trình số (Programmable Buck Bench PSU) cho phép bạn kiểm soát chính xác từng mili-ampe:</p>
      <ul>
        <li><strong>Dải điều chỉnh rộng:</strong> Điện áp ra <code>0 – 60.00V</code> (bước chỉnh <code>0.01V</code>), dòng điện <code>0 – 6.000A</code> (bước chỉnh <code>0.001A</code>), công suất tối đa <strong>360W</strong>.</li>
        <li><strong>Màn hình màu LCD 2.4 inch trực quan:</strong> Hiển thị đồng thời điện áp đặt (U-SET), dòng đặt (I-SET), công suất thực (W), dung lượng tích lũy (Ah/Wh) và chế độ vẽ đồ thị sóng dòng/áp theo thời gian thực.</li>
        <li><strong>Bàn phím số vật lý + Núm xoay Encoder:</strong> Muốn cấp <code>3.3V</code> chỉ cần bấm <code>V-SET → 3.3 → ENTER</code> mất đúng 1 giây thay vì vặn chiết áp nhiều vòng!</li>
      </ul>
      <div class="info-box">
        <span class="icon">💡</span>
        <p>RD6006 là <strong>module hạ áp Buck DC-DC</strong>, nghĩa là điện áp ngõ vào DC (<code>IN+ / IN-</code>, dải <code>6V – 70V DC</code>) phải cao hơn điện áp ngõ ra tối đa bạn cần khoảng <code>1.1 lần + 2V</code>. Tuyệt đối không cấp điện xoay chiều AC 220V trực tiếp vào module!</p>
      </div>

      <h2 id="s1">Cách chọn nguồn sơ cấp DC Input để khai thác tối đa 60V – 6A</h2>
      <p>Tùy nhu cầu trên bàn làm việc, bạn có thể phối ghép RD6006 rất linh hoạt:</p>
      <ul>
        <li><strong>Cấu hình tối đa công suất:</strong> Ghép với nguồn xung MeanWell / nguồn tổ ong <code>65V – 68V DC / 400W</code> lắp chung trong vỏ hộp sắt chuyên dụng — cho phép xuất trọn dải <code>0V – 60V @ 6A</code>.</li>
        <li><strong>Cấu hình tận dụng sẵn có:</strong> Cấp từ sạc laptop <code>19.5V – 24V DC</code> hoặc nguồn máy in 3D <code>24V / 15A</code> — bạn đã có ngay bộ nguồn Lab cực êm dải <code>0V – 22V @ 6A</code> dư sức cho mọi mạch 3.3V, 5V, 12V và pin 3S/4S!</li>
      </ul>

      <h2 id="s2">Quy trình giới hạn dòng CC &amp; Cài ngưỡng cắt OVP/OCP cứu bo mạch mới hàn</h2>
      <p>Trước khi cấp điện cho một mạch ESP32/STM32 mới hàn lần đầu, hãy áp dụng quy trình 3 bước an toàn tuyệt đối:</p>
      <ol>
        <li>Chưa bật nút <code>ON/OFF</code> ngõ ra: đặt <code>U-SET = 5.00V</code> và giới hạn dòng thấp <code>I-SET = 0.120A (120mA)</code>.</li>
        <li>Cài thêm ngưỡng cắt cứng <code>OVP = 5.30V</code> (chống vọt áp do bấm nhầm phím) và <code>OCP = 0.250A</code> nếu muốn ngắt hẳn điện khi quá dòng thay vì giảm áp CC.</li>
        <li>Nhấn <code>ON/OFF</code>: nếu mạch tốt, màn hình hiện chữ <strong>CV</strong> xanh lá và dòng ăn khoảng <code>40mA – 80mA</code>; nếu có chạm chập, RD6006 lập tức nhảy sang <strong>CC</strong> (hoặc ngắt <strong>OCP</strong>) giữ an toàn 100% cho chip trên mạch!</li>
      </ol>
      <pre><code># Đọc telemetry thời gian thực từ RD6006 qua cổng USB Micro (Modbus RTU, 115200 8N1)
# Thanh ghi Holding 0x000A: Điện áp thực tế (chia 100 -> V)
# Thanh ghi Holding 0x000B: Dòng điện thực tế (chia 1000 -> A)
# Hỗ trợ lưu 9 tổ hợp bộ nhớ nhanh M1..M9 (VD: M1=3.3V/0.5A, M2=5.0V/1A, M3=12.0V/3A)</code></pre>

      <h2 id="s3">Sử dụng cọc sạc pin màu xanh lá (Battery Charging Terminal) đúng chuẩn</h2>
      <p>RD6006 trang bị riêng <strong>cọc dương màu xanh lá ở giữa</strong> có nối tiếp relay/diode chống dòng ngược bên trong chuyên dùng để sạc ắc quy chì, LiFePO4 và khối pin Li-ion:</p>
      <blockquote>
        <p>Khi sạc bất kỳ loại pin nào, hãy cắm dây Dương vào <strong>cọc Xanh lá</strong> (cực Âm vẫn cắm cọc Đen). Mạch sẽ tự động ngắt sạc khi dòng giảm xuống dưới ngưỡng dòng cắt (Cutoff Current ~10mA–50mA) và ngăn hoàn toàn hiện tượng pin phóng ngược điện vào nguồn khi mất điện lưới!</p>
      </blockquote>
    `,
  },

  {
    slug: "ut61e-digital-multimeter-guide",
    productSlug: "multimeter",
    title: "UT61E Digital Multimeter: Phân Tích True RMS 22,000 Counts & Đo Mạch Phần Cứng Chuẩn Xác",
    category: "Reviews",
    cat_label: "Review",
    cat_color: "#16a34a",
    author: "Yes King",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-10-29",
    minutes: 7,
    reads: 7190,
    img: "/assets/products/UT61E Digital Multimeter.png",
    emoji: "🔬",
    gradient: "linear-gradient(135deg,#260b0b,#471515)",
    excerpt:
      "UNI-T UT61E Digital Multimeter nổi danh trong giới kỹ sư điện tử nhờ độ phân giải lên tới 22,000 counts, đo hiệu dụng thực True RMS băng thông rộng, còi thông mạch phản hồi tức thì (0ms latch) và truyền dữ liệu cách ly quang học lên máy tính.",
    tags: ["UT61E Digital Multimeter", "UT61E", "UNI-T", "Multimeter", "True RMS", "Lab Tools"],
    toc: [
      "22,000 Counts & True RMS mang lại khác biệt gì so với đồng hồ phổ thông?",
      "Tốc độ còi thông mạch tức thì — Vũ khí dò mạch PCB nhiều lớp",
      "Đo dòng rò Deep Sleep micro-ampe (µA) & Tần số xung PWM/Crystal",
      "Quy tắc an toàn cắm cọc dòng (A / mAµA) bảo vệ cầu chì gốm",
    ],
    featured: 0,
    content: `
      <h2 id="s0">22,000 Counts &amp; True RMS mang lại khác biệt gì so với đồng hồ phổ thông?</h2>
      <p>Trên một chiếc đồng hồ vạn năng phổ thông 2,000 counts hay 4,000 counts, khi bạn đo điện áp pin Lithium <code>4.198V</code> hoặc điện áp chuẩn <code>5.012V</code>, màn hình chỉ hiện được <code>4.19V</code> hoặc <code>5.0V</code>. Ngược lại, <strong>UT61E Digital Multimeter</strong> của UNI-T trang bị chip ADC Cyrustek ES51922 độ phân giải <strong>22,000 counts</strong> kèm thanh biểu đồ tương tự (46-segment Analog Bar Graph) cập nhật 20 lần/giây:</p>
      <ul>
        <li>Đọc tới <strong>4 chữ số thập phân</strong> ở thang dưới 2.2V (ví dụ <code>1.7998V</code>) và <strong>3 chữ số thập phân</strong> ở toàn bộ dải 3.3V / 5V / 12V / 19V (ví dụ <code>12.584V</code>) — đủ chính xác để cân chỉnh áp cell pin BMS và mạch tham chiếu ADC!</li>
        <li><strong>True RMS băng thông rộng (45Hz – 10kHz):</strong> Đo chính xác giá trị hiệu dụng thực của sóng xung vuông PWM, ngõ ra biến tần, nguồn xung nhiễu hài chứ không chỉ đúng với sóng sin thuần túy 50Hz.</li>
      </ul>
      <div class="info-box">
        <span class="icon">🔊</span>
        <p>Điểm khiến các kỹ sư sửa bo mạch mê mẩn nhất trên UT61E là <strong>còi đo thông mạch không độ trễ (Unlatched/Instant Continuity)</strong>: chỉ cần quẹt nhanh đầu que đo lướt qua hàng chân IC QFP 64 chân, chân nào thông với GND sẽ kêu "bíp" ngay lập tức mà không cần giữ que đo chờ nửa giây!</p>
      </div>

      <h2 id="s1">Tốc độ còi thông mạch tức thì — Vũ khí dò mạch PCB nhiều lớp</h2>
      <p>Khi kiểm tra chạm chập trên mạch mới hàn hoặc dò sơ đồ mạch ngược (Reverse Engineering), hãy dùng đầu que đo mạ vàng nhọn kết hợp thang thông mạch. UT61E phát còi liên tục khi điện trở dưới <code>~10Ω</code>, đồng thời hiển thị ngay giá trị Ohm thực trên màn hình giúp bạn phân biệt rõ giữa một đường đồng nối thẳng (<code>0.2Ω</code>) và một cuộn cảm/điện trở cầu nhỏ (<code>15Ω</code>).</p>

      <h2 id="s2">Đo dòng rò Deep Sleep micro-ampe (µA) &amp; Tần số xung PWM/Crystal</h2>
      <p>Bên cạnh đo áp, trở và tụ điện dung lượng lớn tới <strong>220mF (220,000µF)</strong>, UT61E còn hỗ trợ hai phép đo đắc lực cho lập trình viên nhúng:</p>
      <ul>
        <li><strong>Thang đo <code>µA</code> độ phân giải <code>0.01µA (10nA)</code>:</strong> Đo trực tiếp dòng ngủ Deep Sleep của ESP32, STM32L hay cảm biến chạy pin CR2032 để săn tìm linh kiện gây hao pin ngầm.</li>
        <li><strong>Thang đo Tần số (Hz / Duty Cycle %) tới <code>220MHz</code>:</strong> Kiểm tra ngay xung PWM servo 50Hz, xung I2C 400kHz hay thạch anh 8MHz/16MHz có dao động hay không mà chưa cần bật máy hiện sóng!</li>
      </ul>
      <pre><code># Ghi log dữ liệu đo dài hạn lên máy tính qua cáp cách ly quang học (IR-to-USB / RS232)
# Nhờ truyền dữ liệu qua mắt hồng ngoại cách ly quang hoàn toàn mặt sau máy,
# bạn có thể log biến thiên điện áp pin / nhiệt độ mạch lên phần mềm sigrok / UltraDMM
# mà không sợ vòng lặp mass (Ground Loop) từ cổng USB máy tính!</code></pre>

      <h2 id="s3">Quy tắc an toàn cắm cọc dòng (A / mAµA) bảo vệ cầu chì gốm</h2>
      <p>Mọi kỹ sư kỳ cựu đều rèn thói quen vàng sau mỗi lần đo dòng điện: <strong>vừa đo dòng xong, rút ngay que Đỏ khỏi lỗ <code>10A</code> hoặc <code>mAµA</code> cắm trả về lỗ <code>VΩHz</code></strong>! Nếu để quên que ở lỗ đo dòng rồi chọc song song vào hai cực pin hay nguồn 12V, mạch tương đương bị nối tắt qua điện trở Shunt và sẽ làm đứt cầu chì bảo vệ bên trong đồng hồ.</p>
      <blockquote>
        <p>Sử dụng nút <strong>REL (Δ)</strong> trước khi đo tụ nhỏ pF hoặc điện trở mili-Ohm: chập hai đầu que đo (cho phép đo trở) hoặc để hở que đo (cho phép đo tụ) rồi bấm <code>REL</code> để trừ sạch sai số dây đo!</p>
      </blockquote>
    `,
  },

  {
    slug: "858d-hot-air-rework-guide",
    productSlug: "heatgun",
    title: "858D Hot Air Rework: Bảng Nhiệt Độ & Gió Chuẩn Khi Khò Hàn Chip SMD, QFP & QFN",
    category: "Tips & Tricks",
    cat_label: "Tips & Tricks",
    cat_color: "#d97706",
    author: "Yes King",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-10-28",
    minutes: 7,
    reads: 6310,
    img: "/assets/products/858D Hot Air Rework.png",
    emoji: "🔥",
    gradient: "linear-gradient(135deg,#2b1106,#52200a)",
    excerpt:
      "Trạm khò nhiệt 858D Hot Air Rework (200–480°C, cảm biến từ tự nghỉ khi đặt lên gác tay, quạt không chổi than êm ái) là trợ thủ không thể thiếu để hàn/tháo chip dán SMD, ESP32 module, IC nguồn QFN và co ống nhiệt gọn đẹp.",
    tags: ["858D Hot Air Rework", "858D", "SMD", "Soldering", "Rework", "Lab Tools"],
    toc: [
      "Cấu tạo tay khò quạt không chổi than & Cảm biến từ trên 858D",
      "Bảng tra nhanh Nhiệt độ & Cấp gió theo từng loại linh kiện SMD",
      "Quy trình 4 bước tháo/hàn IC QFP & QFN không bong pad đồng",
      "Quy tắc an toàn kéo dài tuổi thọ ruột nhiệt Ceramic",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Cấu tạo tay khò quạt không chổi than &amp; Cảm biến từ trên 858D</h2>
      <p>Khi bước qua giai đoạn cắm linh kiện chân xuyên lỗ (DIP) để tự làm mạch PCB nhỏ gọn với điện trở <code>0603/0805</code>, IC nạp <code>CH340C</code>, nguồn Buck hay module <code>ESP32-WROOM / QFN</code> có pad tản nhiệt bụng (Exposed Pad), một chiếc mỏ hàn nhọn không thể làm chảy thiếc dưới gầm chip. <strong>858D Hot Air Rework</strong> giải quyết trọn vẹn công việc này nhờ:</p>
      <ul>
        <li><strong>Điều khiển vòng kín PID kỹ thuật số:</strong> Dải nhiệt <code>200°C – 480°C</code> hiển thị LED 3 số rõ nét, lên nhiệt chuẩn chỉ sau 5–8 giây nhấc tay khò.</li>
        <li><strong>Quạt lồng sóc không chổi than (Brushless Blower):</strong> Luồng gió xoáy đều, êm và điều chỉnh vô cấp 8 mức qua núm vặn <code>AIR</code>.</li>
        <li><strong>Cảm biến từ trường tự động (Auto Cool-down):</strong> Ngay khi đặt tay khò trở lại giá đỡ bên hông, máy tự ngắt ruột đốt, tăng gió tối đa thổi nguội xuống dưới <code>100°C</code> rồi mới chuyển sang chế độ ngủ <code>---</code> cực kỳ an toàn!</li>
      </ul>
      <div class="info-box">
        <span class="icon">🧪</span>
        <p>Bí quyết của mối hàn khò bóng đẹp như nhà máy không nằm ở nhiệt độ thật cao, mà nằm ở <strong>mỡ hàn (Flux không rửa RMA-223 / AMTECH)</strong> và <strong>kem thiếc (Solder Paste Sn63/Pb37 nhiệt chảy 183°C hoặc Sn42/Bi58 138°C)</strong>!</p>
      </div>

      <h2 id="s1">Bảng tra nhanh Nhiệt độ &amp; Cấp gió theo từng loại linh kiện SMD</h2>
      <p>Mỗi nhóm linh kiện và độ dày lớp đồng PCB cần sự cân đối giữa nhiệt và lưu lượng gió (để không thổi bay các tụ gốm 0402/0603 xung quanh):</p>
      <ul>
        <li><strong>Co ống gen nhiệt (Heat Shrink Tubing):</strong> Nhiệt <code>220°C – 250°C</code>, Gió mức <code>4 – 5</code>, đầu khò đường kính lớn nhất (10mm).</li>
        <li><strong>Trở / Tụ dán 0603, 0805 &amp; SOT-23:</strong> Nhiệt <code>310°C – 330°C</code>, Gió nhỏ mức <code>2 – 3</code>, đầu khò nhỏ (5mm).</li>
        <li><strong>IC nhiều chân SOIC, TSSOP, LQFP (STM32, ATmega):</strong> Nhiệt <code>340°C – 360°C</code>, Gió mức <code>3.5 – 4.5</code>, đầu khò trung (8mm).</li>
        <li><strong>IC gầm bụng QFN, module lồng sắt ESP32 hoặc PCB 4 lớp phủ đồng dày:</strong> Nhiệt <code>360°C – 385°C</code>, Gió mức <code>4.5 – 5.5</code> (làm ấm đều vùng PCB xung quanh 15 giây trước khi tập trung vào chip).</li>
      </ul>

      <h2 id="s2">Quy trình 4 bước tháo/hàn IC QFP &amp; QFN không bong pad đồng</h2>
      <p>Sai lầm gây đứt đường mạch nhiều nhất là dùng nhíp bẩy mạnh khi thiếc chưa chảy hoàn toàn:</p>
      <ol>
        <li><strong>Che chắn cách nhiệt:</strong> Dán một dải <strong>băng keo chịu nhiệt Kapton</strong> phủ lên giắc nhựa USB, nút nhấn, màn hình hoặc tụ hóa nằm sát con IC cần khò.</li>
        <li><strong>Bơm mỡ hàn Flux:</strong> Bơm một vòng mỏng Flux bao quanh các hàng chân IC để dẫn nhiệt đều và phá lớp oxy hóa.</li>
        <li><strong>Khò xoay tròn thẳng đứng:</strong> Giữ đầu khò vuông góc mặt bo cách <code>1.5 – 2.5 cm</code>, đảo nhẹ theo vòng tròn quanh thân IC (không giữ chết một điểm).</li>
        <li><strong>Kiểm tra chảy lỏng tự định tâm:</strong> Chạm nhẹ đầu nhíp vào cạnh IC — chỉ khi thấy IC nhúc nhích bơi nhẹ trên sức căng bề mặt của thiếc lỏng mới nhấc thẳng đứng lên (hoặc thả nhẹ tay khi hàn chip mới để chip tự hút khít đúng tâm pad!).</li>
      </ol>
      <pre><code>// Tóm tắt cài đặt "ngọt" nhất cho 90% công việc DIY trên 858D:
// - Kem thiếc Sn63/Pb37 (183°C): Đặt nhiệt 330°C | Gió 3.5
// - Thiếc không chì SAC305 (217°C, bo mạch thương mại): Đặt nhiệt 365°C | Gió 4.5</code></pre>

      <h2 id="s3">Quy tắc an toàn kéo dài tuổi thọ ruột nhiệt Ceramic</h2>
      <p>Không bao giờ rút phích điện hoặc gạt công tắc nguồn chính phía sau ngay lập tức khi tay khò đang nóng ở <code>350°C+</code>!</p>
      <blockquote>
        <p>Luôn đặt tay khò lên giá đỡ từ tính trước, chờ quạt thổi hết hơi nóng tích tụ cho tới khi màn hình hiện <code>---</code> rồi mới tắt công tắc nguồn — thói quen 20 giây này giúp ruột sứ nhiệt và vỏ nhựa tay khò bền bỉ suốt nhiều năm.</p>
      </blockquote>
    `,
  },

  {
    slug: "logic-analyzer-8ch-guide",
    productSlug: "logic8",
    title: "Logic Analyzer 8CH 24MHz: Giải Mã Giao Thức I2C, SPI, UART Thực Tế Với PulseView & Logic 2",
    category: "Tips & Tricks",
    cat_label: "Tips & Tricks",
    cat_color: "#d97706",
    author: "Sigma Boy",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-10-27",
    minutes: 8,
    reads: 8150,
    img: "/assets/products/Logic Analyzer 8CH.png",
    emoji: "📊",
    gradient: "linear-gradient(135deg,#0f172a,#1e293b)",
    excerpt:
      "Khi viết firmware giao tiếp cảm biến I2C bị NACK, lệch pha SPI hay sai baudrate UART, đoán mò bằng Serial.println mất cả buổi chiều — trong khi Logic Analyzer 8CH 24MHz giải mã toàn bộ từng byte trên màn hình chỉ trong 30 giây!",
    tags: ["Logic Analyzer 8CH", "Logic Analyzer", "Saleae", "PulseView", "I2C", "SPI", "UART", "Debug"],
    toc: [
      "Khi nào bạn cần Logic Analyzer 8CH thay vì đồng hồ vạn năng?",
      "Quy tắc tần số lấy mẫu Nyquist (≥ 4–5× tốc độ tín hiệu) & Nối GND",
      "Thực hành bắt gói tin I2C / SPI / WS2812 trong 60 giây trên Logic 2 & PulseView",
      "Bảo vệ ngõ vào logic CMOS khi đo tín hiệu 3.3V – 5V",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Khi nào bạn cần Logic Analyzer 8CH thay vì đồng hồ vạn năng?</h2>
      <p>Đồng hồ vạn năng chỉ cho bạn biết điện áp trung bình (ví dụ đường SDA đang ở 3.3V), hoàn toàn "mù" trước hàng trăm nghìn xung số biến thiên mỗi giây. <strong>Logic Analyzer 8CH</strong> (tốc độ lấy mẫu tối đa <strong>24MHz trên đồng thời 8 kênh số CH1..CH8</strong>) thu lại dòng dữ liệu nhị phân thời gian thực qua cổng USB về máy tính và tự động dịch sang ký tự Hex / ASCII kèm đánh dấu rõ từng bit Start, Address, ACK/NACK, Stop cho hơn 50 giao thức nhúng:</p>
      <ul>
        <li><strong>Chuẩn giao tiếp phổ biến:</strong> I2C, SPI, Async Serial (UART), 1-Wire (DS18B20), I2S Audio, CAN Bus (sau chip transceiver).</li>
        <li><strong>Đo thời gian xung chính xác tuyệt đối:</strong> Độ rộng xung PWM servo, chuỗi xung điều khiển LED địa chỉ WS2812B (800kHz), tín hiệu hồng ngoại IR remote hay độ trễ ngắt GPIO!</li>
      </ul>
      <div class="info-box">
        <span class="icon">🎯</span>
        <p>Thiết bị tương thích hoàn toàn với cả hai phần mềm mạnh nhất hiện nay: <strong>Saleae Logic 2</strong> (giao diện hiện đại, zoom cực mượt) và <strong>sigrok PulseView</strong> (mã nguồn mở miễn phí 100%, tích hợp kho giải mã tầng cao cho từng loại IC như SSD1306, DS3231,BME280, nRF24L01!).</p>
      </div>

      <h2 id="s1">Quy tắc tần số lấy mẫu Nyquist (≥ 4–5× tốc độ tín hiệu) &amp; Nối GND</h2>
      <p>Vì bộ phân tích logic lấy mẫu rời rạc không đồng bộ với xung nhịp của vi điều khiển, bạn hãy chọn <strong>Sample Rate cao tối thiểu gấp 4 đến 8 lần tần số xung cần đo</strong> để không bỏ sót cạnh xung:</p>
      <ul>
        <li><strong>Đo UART 115200 bps hoặc I2C 100kHz:</strong> Chọn tốc độ lấy mẫu <code>2 MHz – 4 MHz</code>.</li>
        <li><strong>Đo I2C Fast Mode 400kHz hoặc LED WS2812 (800kHz):</strong> Chọn <code>8 MHz – 12 MHz</code>.</li>
        <li><strong>Đo bus SPI 2MHz – 4MHz:</strong> Chọn mức cao nhất <code>16 MHz – 24 MHz</code> (dùng cổng USB trực tiếp trên thân máy tính để đạt băng thông USB ổn định nhất).</li>
      </ul>
      <p>Và đừng quên cắm dây <strong><code>GND</code> của Logic Analyzer vào <code>GND</code> của mạch cần đo</strong> trước khi kẹp móc test clip lên các đường tín hiệu!</p>

      <h2 id="s2">Thực hành bắt gói tin I2C / SPI / WS2812 trong 60 giây trên Logic 2 &amp; PulseView</h2>
      <p>Ví dụ bạn muốn kiểm tra vì sao vi điều khiển không tìm thấy cảm biến trên đường I2C:</p>
      <ol>
        <li>Nối <code>GND → GND</code>, <code>CH1 → SCL</code>, <code>CH2 → SDA</code>.</li>
        <li>Mở <strong>Logic 2</strong> hoặc <strong>PulseView</strong>, thêm bộ giải mã <strong>I2C Analyzer</strong> (gán Clock = CH1, Data = CH2).</li>
        <li>Đặt <strong>Falling-Edge Trigger</strong> trên kênh SDA (vì điều kiện START của I2C luôn bắt đầu bằng cạnh xuống của SDA khi SCL đang mức cao!), bấm <strong>Start</strong> rồi nhấn Reset trên bo vi điều khiển.</li>
      </ol>
      <pre><code>// Bạn còn có thể dùng 1 chân GPIO trống kết hợp Logic Analyzer để đo chính xác
// thời gian chạy (Profiling) của bất kỳ hàm ngắt hay thuật toán AI/PID nào tới từng micro-giây:
#define DEBUG_PIN 4

void runSensorFusion() {
  digitalWrite(DEBUG_PIN, HIGH); // Bắt đầu bấm giờ trên kênh CH3
  computeKalmanFilter();
  digitalWrite(DEBUG_PIN, LOW);  // Kết thúc -> đọc ngay độ rộng xung trên màn hình!
}</code></pre>

      <h2 id="s3">Bảo vệ ngõ vào logic CMOS khi đo tín hiệu 3.3V – 5V</h2>
      <p>Các ngõ vào <code>CH1..CH8</code> của Logic Analyzer 8CH nhận biết mức logic <code>HIGH</code> từ khoảng <code>≥ 1.5V – 2.0V</code> và chịu được dải tín hiệu số tiêu chuẩn <strong><code>1.8V / 3.3V / 5.0V CMOS-TTL</code></strong>.</p>
      <blockquote>
        <p>Không cắm trực tiếp đầu đo của Logic Analyzer vào đường RS232 công nghiệp (±12V), đường nguồn 12V/24V của động cơ hay trực tiếp hai dây CANH/CANL chưa qua IC thu phát — hãy đo ở phía chân logic 3.3V/5V của vi điều khiển để thiết bị bền bỉ trọn đời!</p>
      </blockquote>
    `,
  },
];
