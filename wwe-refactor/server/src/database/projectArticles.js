import sharp from "sharp";

/**
 * Các bài đăng dự án thực tế từ cộng đồng Maker (được chuyển sang hệ thống Blog VoltCore).
 * Mỗi bài viết bao gồm danh sách linh kiện (BOM) liên kết trực tiếp tới cửa hàng,
 * hướng dẫn đấu nối chân chi tiết, cấu hình firmware và ghi chú thực chiến từ kỹ sư.
 */

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncateText(str, max = 26) {
  const s = String(str || "").trim();
  return s.length > max ? s.slice(0, max - 1) + "..." : s;
}

/**
 * Sinh chuỗi SVG sơ đồ khối đấu nối tự động (dùng để kết xuất sang ảnh WebP sắc nét qua sharp).
 */
export function buildProjectSchematicSvg(title, componentList = []) {
  const items =
    Array.isArray(componentList) && componentList.length > 0
      ? componentList
      : ["ESP32 / Arduino MCU", "Sensor Module", "Power 5V / GND"];

  const mcuIdx = items.findIndex((it) =>
    /esp32|esp8266|arduino|nano|uno|mega|stm32|pico|raspberry|mcu|devkit|lora32/i.test(it)
  );
  const mcuName = mcuIdx >= 0 ? items[mcuIdx] : items[0];
  const peripherals = items
    .filter((_, i) => i !== (mcuIdx >= 0 ? mcuIdx : 0))
    .slice(0, 6);

  const width = 920;
  const height = 480;
  const cx = 460;
  const cy = 248;

  const wireColors = ["#00e5ff", "#00ff88", "#ffd93d", "#b06bff", "#ff6b35", "#38bdf8"];
  const pinNames = ["GPIO / D2", "ADC / A0", "I2C SDA/SCL", "PWM / D5", "UART TX/RX", "SPI / IO"];

  let nodesSvg = "";
  peripherals.forEach((comp, idx) => {
    const isLeft = idx % 2 === 0;
    const row = Math.floor(idx / 2);
    const totalRowsSide = Math.ceil(peripherals.length / 2);
    const ySpacing = totalRowsSide <= 1 ? 0 : 118;
    const startY = cy - ((totalRowsSide - 1) * ySpacing) / 2;
    const ny = startY + row * ySpacing;
    const nx = isLeft ? 148 : 772;

    const mcuAnchorX = isLeft ? cx - 110 : cx + 110;
    const mcuAnchorY = cy - 42 + row * 42;
    const compAnchorX = isLeft ? nx + 102 : nx - 102;
    const midX = (mcuAnchorX + compAnchorX) / 2;
    const color = wireColors[idx % wireColors.length];
    const pinLabel = pinNames[idx % pinNames.length];

    nodesSvg += `
      <path d="M ${compAnchorX} ${ny} L ${midX} ${ny} L ${midX} ${mcuAnchorY} L ${mcuAnchorX} ${mcuAnchorY}"
            fill="none" stroke="${color}" stroke-width="2.4" stroke-dasharray="5,3" />
      <path d="M ${compAnchorX} ${ny - 12} L ${midX - 10} ${ny - 12} L ${midX - 10} ${mcuAnchorY - 8} L ${mcuAnchorX} ${mcuAnchorY - 8}"
            fill="none" stroke="#ff5f57" stroke-width="1.5" opacity="0.78" />
      <path d="M ${compAnchorX} ${ny + 12} L ${midX + 10} ${ny + 12} L ${midX + 10} ${mcuAnchorY + 8} L ${mcuAnchorX} ${mcuAnchorY + 8}"
            fill="none" stroke="#64748b" stroke-width="1.5" opacity="0.85" />
      <circle cx="${compAnchorX}" cy="${ny}" r="4" fill="${color}" />
      <circle cx="${mcuAnchorX}" cy="${mcuAnchorY}" r="4" fill="${color}" />
      <rect x="${midX - 40}" y="${ny - 22}" width="80" height="16" rx="4" fill="#0b1320" stroke="${color}" stroke-width="1" />
      <text x="${midX}" y="${ny - 11}" text-anchor="middle" fill="${color}" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="9" font-weight="bold">${escapeXml(pinLabel)}</text>
      <rect x="${nx - 102}" y="${ny - 34}" width="204" height="68" rx="10" fill="#0f1724" stroke="${color}" stroke-width="1.8" />
      <text x="${nx}" y="${ny - 12}" text-anchor="middle" fill="#607a94" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="9.5" font-weight="bold">MODULE #${idx + 1}</text>
      <text x="${nx}" y="${ny + 6}" text-anchor="middle" fill="#e2e8f0" font-family="DejaVu Sans, Arial, sans-serif" font-size="11.5" font-weight="bold">${escapeXml(truncateText(comp, 25))}</text>
      <text x="${nx}" y="${ny + 23}" text-anchor="middle" fill="#ff5f57" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="8.5">VCC  •  SIG  •  GND</text>
    `;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <defs>
      <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(0,229,255,0.06)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="#060a10" />
    <rect width="100%" height="100%" fill="url(#grid)" />
    <rect x="10" y="10" width="${width - 20}" height="${height - 20}" rx="14" fill="none" stroke="rgba(0,229,255,0.22)" stroke-width="1.5" />
    <text x="28" y="36" fill="#00ff88" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="11" font-weight="bold">$ voltcore schematic --auto-render</text>
    <text x="28" y="57" fill="#d8e8f2" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="bold">${escapeXml(truncateText(title || "Sơ đồ khối đấu nối phần cứng", 70))}</text>
    <g transform="translate(${width - 255}, 24)">
      <rect x="0" y="0" width="226" height="34" rx="6" fill="#0f141c" stroke="rgba(0,229,255,0.2)" />
      <line x1="12" y1="17" x2="28" y2="17" stroke="#ff5f57" stroke-width="2.5" />
      <text x="33" y="21" fill="#d8e8f2" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="10">VCC</text>
      <line x1="72" y1="17" x2="88" y2="17" stroke="#64748b" stroke-width="2.5" />
      <text x="93" y="21" fill="#d8e8f2" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="10">GND</text>
      <line x1="132" y1="17" x2="152" y2="17" stroke="#00e5ff" stroke-width="2.5" stroke-dasharray="4,2" />
      <text x="157" y="21" fill="#00e5ff" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="10">SIGNAL</text>
    </g>
    ${nodesSvg}
    <g>
      <rect x="${cx - 110}" y="${cy - 80}" width="220" height="160" rx="14" fill="#0b1524" stroke="#00e5ff" stroke-width="2.5" />
      <rect x="${cx - 98}" y="${cy - 68}" width="196" height="24" rx="5" fill="rgba(0,229,255,0.12)" />
      <text x="${cx}" y="${cy - 52}" text-anchor="middle" fill="#00e5ff" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="10.5" font-weight="bold">CENTRAL CONTROLLER</text>
      <text x="${cx}" y="${cy - 14}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, Arial, sans-serif" font-size="13.5" font-weight="bold">${escapeXml(truncateText(mcuName, 24))}</text>
      <text x="${cx}" y="${cy + 12}" text-anchor="middle" fill="#00ff88" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="10">3.3V / 5V  •  GND  •  GPIO</text>
      <text x="${cx}" y="${cy + 34}" text-anchor="middle" fill="#607a94" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="9.5">I2C / SPI / UART / PWM</text>
      <rect x="${cx - 46}" y="${cy + 50}" width="92" height="18" rx="4" fill="#141c28" stroke="rgba(0,255,136,0.35)" />
      <text x="${cx}" y="${cy + 62}" text-anchor="middle" fill="#00ff88" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="9">USB / PWR IN</text>
    </g>
    <text x="${width / 2}" y="${height - 18}" text-anchor="middle" fill="#607a94" font-family="DejaVu Sans, Arial, sans-serif" font-size="10.5">
      VoltCore Lab Schematic • Tổng linh kiện: ${items.length} mục • Kiểm tra chung chân GND trước khi cấp nguồn
    </text>
  </svg>`;
}

/**
 * Kết xuất sơ đồ mạch SVG sang ảnh WebP nhúng trực tiếp vào nội dung HTML bài viết Blog.
 */
export async function renderProjectArticleHtml(article) {
  const rawHtml = String(article?.content || "");
  if (!rawHtml.includes("<!-- VOLTCORE_SCHEMATIC -->")) {
    return rawHtml;
  }
  try {
    const svg = buildProjectSchematicSvg(article.title, article.componentList);
    const webpBuf = await sharp(Buffer.from(svg))
      .webp({ quality: 84, effort: 4 })
      .toBuffer();
    const dataUrl = `data:image/webp;base64,${webpBuf.toString("base64")}`;
    const figureHtml = `<figure class="vc-post-schematic"><img src="${dataUrl}" alt="Sơ đồ khối đấu nối: ${escapeXml(article.title)}" loading="lazy" /><figcaption>Sơ đồ khối đấu nối phần cứng tự động tạo bởi VoltCore Lab</figcaption></figure>`;
    return rawHtml.replace("<!-- VOLTCORE_SCHEMATIC -->", figureHtml);
  } catch {
    return rawHtml.replace("<!-- VOLTCORE_SCHEMATIC -->", "");
  }
}

export const PROJECT_ARTICLES = [
  {
    slug: "smart-watering-esp32-mqtt",
    title: "Hệ thống tưới cây tự động Smart Watering v2.1 qua WiFi & MQTT",
    category: "Projects",
    cat_label: "Dự án",
    cat_color: "#ea580c",
    author: "Sigma Skibidi",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-18",
    minutes: 6,
    reads: 342,
    img: "/assets/posts/mqtt.png",
    emoji: "🌱",
    gradient: "linear-gradient(135deg,#0d2218,#194530)",
    excerpt:
      "Tự tay lắp ráp hệ thống tưới cây tự động dùng ESP32 DevKit V1, cảm biến độ ẩm đất, DHT22, màn hình OLED 0.96\" I2C và điều khiển bơm 5V từ xa qua giao thức MQTT.",
    tags: ["ESP32", "MQTT", "Smart Watering", "IoT", "DHT22", "OLED"],
    componentList: [
      "ESP32 DevKit V1 x1",
      "Cảm biến độ ẩm đất FC-28 x1",
      "Cảm biến DHT22 x1",
      "Module Relay 5V 1 kênh x1",
      "Máy bơm chìm mini 5V x1",
      "Màn hình OLED 0.96 I2C x1",
      "Breadboard & Dây jumper",
    ],
    toc: [
      "Danh mục linh kiện sử dụng (BOM)",
      "Sơ đồ đấu nối phần cứng",
      "Nạp code & Cấu hình MQTT Broker",
      "Kinh nghiệm vận hành thực tế",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Danh mục linh kiện sử dụng (BOM)</h2>
      <p>Hệ thống <strong>Smart Watering v2.1</strong> giám sát độ ẩm đất theo thời gian thực, hiển thị thông số tại chỗ qua OLED và tự động tưới tiêu hoặc gửi cảnh báo về điện thoại qua MQTT:</p>
      <ul>
        <li><a href="/shop?q=ESP32">ESP32 DevKit V1</a> × 1 — vi điều khiển trung tâm tích hợp WiFi</li>
        <li><a href="/shop?q=Sensor">Cảm biến độ ẩm đất FC-28 (hoặc bản điện dung)</a> × 1</li>
        <li><a href="/shop?q=Sensor">Cảm biến nhiệt độ &amp; độ ẩm DHT22</a> × 1</li>
        <li><a href="/shop?q=Power">Module Relay 5V 1 kênh cách ly quang</a> × 1 + Máy bơm chìm mini 5V × 1</li>
        <li><a href="/shop?q=OLED">Màn hình OLED 0.96" / 1.3" giao tiếp I2C</a> × 1 + Breadboard &amp; dây jumper</li>
      </ul>

      <!-- VOLTCORE_SCHEMATIC -->

      <h2 id="s1">Sơ đồ đấu nối phần cứng</h2>
      <ul>
        <li>Chân <code>AOUT</code> của cảm biến độ ẩm đất FC-28 nối vào <code>GPIO34</code> (kênh <code>ADC1</code> không bị xung đột khi bật WiFi) trên ESP32 DevKit V1.</li>
        <li>Chân <code>IN</code> của module Relay 5V nối vào <code>GPIO26</code>; chân <code>VCC</code> nối <code>5V (VIN)</code>, nối chung <code>GND</code> với nguồn điều khiển.</li>
        <li>Cảm biến nhiệt ẩm DHT22 nối chân <code>DATA</code> vào <code>GPIO4</code> (kèm điện trở kéo lên <code>10kΩ</code> lên <code>3.3V</code>).</li>
        <li>Màn hình OLED I2C nối chân <code>SDA → GPIO21</code> và <code>SCL → GPIO22</code>.</li>
      </ul>

      <h2 id="s2">Nạp code &amp; Cấu hình MQTT Broker</h2>
      <p>Cài đặt hai thư viện <code>PubSubClient</code> và <code>DHT sensor library</code> trên Arduino IDE hoặc PlatformIO. Trong vòng lặp chính, đọc giá trị ADC 12-bit từ <code>GPIO34</code> và nội suy ra phần trăm độ ẩm đất (<code>0–100%</code>).</p>
      <ul>
        <li>Khi độ ẩm đất giảm xuống dưới <code>35%</code>, kích hoạt Relay bật máy bơm mini 5V trong đúng <strong>8 giây</strong>, sau đó ngắt nghỉ 2 phút để nước ngấm đều vào bầu đất trước khi đo lại.</li>
        <li>Định kỳ mỗi <strong>30 giây</strong> đẩy gói JSON telemetry (độ ẩm đất, nhiệt độ, độ ẩm không khí, trạng thái bơm) lên MQTT Broker để theo dõi trực quan trên điện thoại.</li>
      </ul>

      <h2 id="s3">Kinh nghiệm vận hành thực tế</h2>
      <div class="info-box">
        <span class="icon">💡</span>
        <p><strong>Chống nhiễu sụt áp khi ngắt bơm (@SyNguyen_Maker):</strong> Hãy mắc ngược một diode dập xung <code>1N4007</code> song song sát hai cực máy bơm chìm 5V để triệt tiêu suất điện động cảm ứng, giúp ESP32 không bị treo hoặc reset khi nhả tiếp điểm Relay.</p>
      </div>
      <blockquote>
        <p><strong>Mẹo tăng tuổi thọ ngoài ban công (@MinhQuan_VKU):</strong> Thay đầu dò mạ kẽm FC-28 bằng cảm biến độ ẩm đất điện dung (Capacitive Soil Moisture Sensor v1.2) giúp chống ăn mòn điện hóa cực tốt khi cắm ngoài trời liên tục nhiều tháng.</p>
      </blockquote>
    `,
  },
  {
    slug: "robot-2wd-obstacle-avoidance-arduino-hc-sr04",
    title: "Hướng dẫn lắp Robot xe 2 bánh tự hành tránh vật cản với Arduino & HC-SR04",
    category: "Projects",
    cat_label: "Dự án",
    cat_color: "#ea580c",
    author: "MinhQuan_VKU",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-20",
    minutes: 7,
    reads: 278,
    img: "/assets/products/Arduino Nano Every.png",
    emoji: "🤖",
    gradient: "linear-gradient(135deg,#1f1508,#3d260c)",
    excerpt:
      "Quy trình đấu nối mạch cầu H L298N, cảm biến siêu âm HC-SR04 gắn trên cổ quay Servo và thuật toán quét góc tự động né vật cản mượt mà trên Arduino Nano Every.",
    tags: ["Arduino Nano Every", "Robotics", "HC-SR04", "L298N", "Servo", "PWM"],
    componentList: [
      "Arduino Nano Every x1",
      "Module điều khiển động cơ L298N x1",
      "Cảm biến siêu âm HC-SR04 x1",
      "Động cơ Servo SG90 / MG996R x1",
      "Động cơ giảm tốc vàng V1 x2",
      "Khung xe mica + Hộp pin 18650 2 cell",
    ],
    toc: [
      "Danh mục linh kiện lắp xe (BOM)",
      "Đấu nối mạch động cơ L298N & HC-SR04",
      "Thuật toán quét góc & Tự hành né vật cản",
      "Lưu ý phân tách nguồn Servo",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Danh mục linh kiện lắp xe (BOM)</h2>
      <p>Mô hình xe robot 2 bánh tự hành (2WD Obstacle-Avoiding Robot) là bài thực hành kinh điển giúp nắm vững điều rộng xung PWM, điều khiển động cơ DC qua cầu H và đo khoảng cách bằng sóng siêu âm:</p>
      <ul>
        <li><a href="/shop?q=Arduino%20Nano%20Every">Arduino Nano Every</a> × 1 — vi điều khiển ATMega4809 20MHz nhỏ gọn</li>
        <li><a href="/shop?q=Power">Module điều khiển động cơ cầu H L298N</a> × 1</li>
        <li><a href="/shop?q=Sensor">Cảm biến siêu âm HC-SR04</a> × 1</li>
        <li><a href="/shop?q=Servo">Động cơ Servo</a> × 1 để xoay radar siêu âm trái/phải</li>
        <li>Động cơ giảm tốc DC × 2 + Khung xe mica 2 tầng + Hộp pin Li-ion 18650 2S (<code>7.4V – 8.4V</code>)</li>
      </ul>

      <!-- VOLTCORE_SCHEMATIC -->

      <h2 id="s1">Đấu nối mạch động cơ L298N &amp; HC-SR04</h2>
      <ul>
        <li><strong>Kênh bánh trái:</strong> <code>ENA → D5 (PWM)</code>, <code>IN1 → D6</code>, <code>IN2 → D7</code>.</li>
        <li><strong>Kênh bánh phải:</strong> <code>ENB → D10 (PWM)</code>, <code>IN3 → D8</code>, <code>IN4 → D9</code>.</li>
        <li><strong>Khối nguồn:</strong> Cấp nguồn 2 cell pin 18650 (<code>7.4V – 8.4V</code>) vào cọc <code>12V</code> của module L298N và bắt buộc nối chung dây <code>GND</code> giữa L298N với chân <code>GND</code> của Arduino Nano Every.</li>
        <li><strong>Cụm quét siêu âm:</strong> Gắn HC-SR04 lên giá đỡ quay ở đầu xe; nối chân tín hiệu Servo vào <code>D3</code>, chân <code>TRIG → D11</code> và chân <code>ECHO → D12</code>.</li>
      </ul>

      <h2 id="s2">Thuật toán quét góc &amp; Tự hành né vật cản</h2>
      <p>Thay vì rẽ ngẫu nhiên dễ kẹt góc tường, xe thực hiện chu trình đo so sánh hai hướng trước khi quyết định quỹ đạo:</p>
      <ul>
        <li>Khi khoảng cách phía trước <code>&gt; 25 cm</code>: giữ Servo hướng thẳng <code>90°</code>, cấp xung PWM mức <code>180/255</code> cho hai bánh tiến đều.</li>
        <li>Khi phát hiện vật cản <code>≤ 25 cm</code>: phanh dừng xe, lùi nhẹ trong <code>200 ms</code>, sau đó quay cổ Servo sang trái (<code>150°</code>) và sang phải (<code>30°</code>) để đọc khoảng cách hai bên rồi xoay thân xe về phía có không gian thoáng hơn.</li>
      </ul>

      <h2 id="s3">Lưu ý phân tách nguồn Servo</h2>
      <div class="info-box">
        <span class="icon">⚡</span>
        <p><strong>Tránh sụt áp LDO trên Arduino:</strong> Nên cấp nguồn 5V cho Servo từ mạch hạ áp rời hoặc ngõ ra 5V ổn áp trên L298N (khi áp pin ≤ 8.4V) kết hợp tụ lọc <code>470µF</code> để mỗi lần Servo đảo góc nhanh không làm treo vi điều khiển.</p>
      </div>
    `,
  },
  {
    slug: "fix-esp32-brownout-detector-wifi",
    title: "Cách xử lý triệt để lỗi Brownout detector was triggered khi bật WiFi trên ESP32",
    category: "Projects",
    cat_label: "Dự án",
    cat_color: "#ea580c",
    author: "SyNguyen_Maker",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-22",
    minutes: 5,
    reads: 415,
    img: "/assets/products/ESP32-S3-DevKitC-1.png",
    emoji: "⚡",
    gradient: "linear-gradient(135deg,#121a2b,#1e3252)",
    excerpt:
      "Phân tích nguyên nhân sụt áp tức thời khi khối RF WiFi/BLE của ESP32 phát xung dòng đỉnh 500mA và sơ đồ bổ sung tụ bù áp phần cứng dứt điểm lỗi khởi động lại.",
    tags: ["ESP32", "ESP32-S3-DevKitC-1", "Brownout", "Power Supply", "WiFi", "Hardware Debug"],
    componentList: [
      "ESP32-S3-DevKitC-1 x1",
      "Tụ hóa 470uF 16V ESR thấp x1",
      "Tụ gốm 100nF (104) x1",
      "Nguồn 5V 2A chuẩn x1",
      "Dây cáp USB-C dữ liệu bọc chống nhiễu",
    ],
    toc: [
      "Linh kiện chuẩn bị kiểm thử",
      "Nguyên nhân gốc rễ gây sụt áp Brownout",
      "Sơ đồ đấu tụ bù áp phần cứng chuẩn xác",
      "Kiểm chứng trên Serial Monitor 115200",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Linh kiện chuẩn bị kiểm thử</h2>
      <p>Lỗi <code>Brownout detector was triggered</code> là sự cố phần cứng phổ biến số một khi làm mạch IoT với họ chip ESP32 / ESP32-S3. Để xử lý tận gốc mà không tắt bộ bảo vệ phần cứng, bạn chỉ cần:</p>
      <ul>
        <li><a href="/shop?q=ESP32-S3-DevKitC-1">ESP32-S3-DevKitC-1</a> (hoặc ESP32 DevKit bất kỳ) × 1</li>
        <li>Tụ hóa <code>100µF – 470µF / 16V</code> (ưu tiên loại Low-ESR) × 1 + Tụ gốm <code>100nF (mã 104)</code> × 1</li>
        <li><a href="/shop?q=Power">Nguồn 5V / 2A ổn định</a> × 1 và cáp USB-C lõi đồng tiết diện chuẩn</li>
      </ul>

      <!-- VOLTCORE_SCHEMATIC -->

      <h2 id="s1">Nguyên nhân gốc rễ gây sụt áp Brownout</h2>
      <p>Ngay khoảnh khắc gọi hàm <code>WiFi.begin()</code> hoặc khởi tạo ngăn xếp Bluetooth BLE, tầng khuếch đại công suất RF bên trong ESP32 rút xung dòng đỉnh từ <strong>350mA đến 500mA</strong> chỉ trong vài micro-giây.</p>
      <p>Nếu cáp USB quá mảnh có điện trở dây lớn hoặc IC ổn áp tuyến tính <code>AMS1117-3.3</code> trên bo không kịp đáp ứng quá độ, điện áp tại chân <code>VDD3P3</code> sụt chớp nhoáng xuống dưới ngưỡng <code>2.43V</code>, kích hoạt mạch giám sát Brownout ép chip khởi động lại liên tục.</p>

      <h2 id="s2">Sơ đồ đấu tụ bù áp phần cứng chuẩn xác</h2>
      <ul>
        <li>Cắm hoặc hàn song song <strong>1 tụ hóa 470µF/16V</strong> (chú ý đúng cực âm <code>-</code> vào <code>GND</code>, cực dương <code>+</code> vào <code>3V3</code>) kết hợp <strong>1 tụ gốm 100nF</strong> càng sát hai chân <code>3V3</code> và <code>GND</code> của module ESP32 càng tốt.</li>
        <li>Thay thế các sợi cáp sạc mỏng chỉ dùng để sạc tai nghe bằng cáp dữ liệu ngắn dưới <code>80cm</code> hoặc cấp nguồn <code>5V/2A</code> trực tiếp vào chân <code>5V (VIN)</code>.</li>
      </ul>

      <h2 id="s3">Kiểm chứng trên Serial Monitor 115200</h2>
      <div class="info-box">
        <span class="icon">⚠️</span>
        <p><strong>Tuyệt đối không tắt thanh ghi <code>WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0)</code> trong sản phẩm thực tế:</strong> Việc vô hiệu hóa bộ phát hiện sụt áp bằng phần mềm có thể khiến bộ nhớ Flash SPI ghi sai bit dữ liệu và làm hỏng phân vùng NVS khi nguồn yếu.</p>
      </div>
    `,
  },
  {
    slug: "lora32-epaper-agri-telemetry-3km",
    title: "Trạm quan trắc nông nghiệp không dây tầm xa 3km với LoRa32 SX1276 & E-Paper 2.9\"",
    category: "Projects",
    cat_label: "Dự án",
    cat_color: "#ea580c",
    author: "HoangLong_Robotics",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-24",
    minutes: 8,
    reads: 364,
    img: "/assets/products/LoRa32 SX1276 Module.png",
    emoji: "📡",
    gradient: "linear-gradient(135deg,#0d2129,#173f4f)",
    excerpt:
      "Thiết kế cặp Node cảm biến Deep Sleep chạy năng lượng mặt trời và trạm thu hiển thị màn hình mực điện tử E-Paper 2.9\" kết nối sóng LoRa khoảng cách gần 3km không cần WiFi.",
    tags: ["LoRa32 SX1276 Module", "E-Paper 2.9 HAT", "LoRa", "IoT", "Deep Sleep", "Sensors"],
    componentList: [
      "LoRa32 SX1276 Module x2",
      "E-Paper 2.9\" HAT x1",
      "Cảm biến BME280 I2C x1",
      "Cảm biến ánh sáng BH1750 x1",
      "Pin Li-ion 18650 3000mAh + Tấm pin mặt trời 5V",
    ],
    toc: [
      "Danh mục phần cứng cho Node & Gateway",
      "Kiến trúc Node phát ngoài vườn (Deep Sleep)",
      "Trạm thu Gateway hiển thị E-Paper 2.9\" siêu tiết kiệm điện",
      "Lưu ý bảo vệ khối thu phát RF ngoài trời",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Danh mục phần cứng cho Node &amp; Gateway</h2>
      <p>Ở các nông trại, nhà kính hoặc vườn cây cách xa khu dân cư hàng kilomet không có sóng WiFi, sự kết hợp giữa truyền dẫn <strong>LoRa Sub-GHz</strong> và màn hình mực điện tử <strong>E-Paper</strong> mang lại độ bền bỉ vượt trội:</p>
      <ul>
        <li><a href="/shop?q=LoRa32%20SX1276">LoRa32 SX1276 Module</a> × 2 (1 chiếc làm Node phát ngoài vườn, 1 chiếc làm Gateway thu trong nhà)</li>
        <li><a href="/shop?q=E-Paper%202.9">E-Paper 2.9" HAT</a> × 1 hiển thị thông số sắc nét dưới nắng gắt và giữ nguyên hình ảnh cả khi mất điện</li>
        <li><a href="/shop?q=Sensors">Cảm biến nhiệt ẩm áp suất BME280 I2C</a> × 1 + Cảm biến cường độ sáng BH1750 × 1</li>
        <li><a href="/shop?q=LiPo">Pin lưu trữ 3.7V</a> kết hợp tấm pin mặt trời 5V mini sạc tự duy trì quanh năm</li>
      </ul>

      <!-- VOLTCORE_SCHEMATIC -->

      <h2 id="s1">Kiến trúc Node phát ngoài vườn (Deep Sleep)</h2>
      <ul>
        <li>Node ngoài vườn giao tiếp cùng lúc với cảm biến BME280 và BH1750 trên cùng bus I2C (<code>SDA → GPIO21</code>, <code>SCL → GPIO22</code>).</li>
        <li>Cứ mỗi <strong>10 phút</strong>, chip ESP32 thức dậy từ chế độ <code>Deep Sleep</code> (dòng nghỉ chỉ vài chục <code>µA</code>), lấy mẫu thông số môi trường + điện áp pin, đóng gói khung tin gọn gửi qua sóng LoRa (<code>SF10</code>, băng thông <code>125 kHz</code>) về trạm trung tâm cách xa tới <strong>2.8 – 3 km</strong> đường thoáng.</li>
      </ul>

      <h2 id="s2">Trạm thu Gateway hiển thị E-Paper 2.9" siêu tiết kiệm điện</h2>
      <p>Tại nhà điều hành, module LoRa32 thứ hai thu gói tin kèm chỉ số cường độ sóng <code>RSSI / SNR</code>, đồng bộ lên máy chủ nội bộ đồng thời cập nhật giao diện bảng số lên màn hình <strong>E-Paper 2.9" HAT</strong> qua chuẩn giao tiếp SPI.</p>
      <p>Ưu điểm lớn nhất của tấm nền mực điện tử là chỉ tiêu thụ điện trong khoảng 2 giây chuyển trạng thái hạt mực — ngay cả khi cúp điện hoàn toàn, số liệu lần đo gần nhất vẫn hiển thị rõ ràng trên mặt màn hình.</p>

      <h2 id="s3">Lưu ý bảo vệ khối thu phát RF ngoài trời</h2>
      <blockquote>
        <p><strong>Quy tắc sống còn với chip SX1276 (@Hachimi Mambo):</strong> Luôn vặn chặt ăng-ten đúng dải tần vào đầu nối SMA/IPEX trước khi cấp nguồn cho module LoRa32, và quấn băng keo tự kết dính chống thấm quanh khớp nối ăng-ten khi treo ngoài trời để bảo vệ tầng khuếch đại công suất RF.</p>
      </blockquote>
    `,
  },
  {
    slug: "bench-power-monitor-oled-sh1106-ina226",
    title: "Đồng hồ vạn năng để bàn hiển thị thông số nguồn & nhiệt độ mỏ hàn trên OLED 1.3\" SH1106",
    category: "Projects",
    cat_label: "Dự án",
    cat_color: "#ea580c",
    author: "Kukukaka",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-25",
    minutes: 6,
    reads: 295,
    img: "/assets/products/OLED 1.3 SH1106.png",
    emoji: "📟",
    gradient: "linear-gradient(135deg,#101d2c,#1c3550)",
    excerpt:
      "Chế tạo bộ giám sát điện áp, dòng tiêu thụ mili-Ampe và đồ thị công suất thời gian thực trên bàn kỹ thuật sử dụng Arduino Nano Every, cảm biến INA226 và màn hình OLED 1.3\" SH1106.",
    tags: ["OLED 1.3 SH1106", "Arduino Nano Every", "INA226", "I2C", "Power Monitor", "Tools"],
    componentList: [
      "Arduino Nano Every x1",
      "OLED 1.3\" SH1106 x1",
      "Cảm biến dòng áp INA226 I2C x1",
      "Còi chip Buzzer 5V x1",
      "Vỏ hộp in 3D",
    ],
    toc: [
      "Danh mục linh kiện chế tạo",
      "Sơ đồ kết nối bus I2C tốc độ cao",
      "Cấu hình thư viện U8g2 không bị lệch cột điểm ảnh",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Danh mục linh kiện chế tạo</h2>
      <p>Một thiết bị đo dòng/áp nhỏ gọn đặt cố định ngay trên bàn hàn giúp bạn phát hiện tức thì hiện tượng chập mạch hoặc theo dõi biểu đồ dòng tiêu thụ của mạch nhúng mà không cần cắm lại que đo đồng hồ vạn năng:</p>
      <ul>
        <li><a href="/shop?q=Arduino%20Nano%20Every">Arduino Nano Every</a> × 1 — sở hữu <code>6KB SRAM</code> dư dả để lưu bộ đệm khung hình và mảng đồ thị</li>
        <li><a href="/shop?q=OLED%201.3%20SH1106">OLED 1.3" SH1106</a> × 1 — màn hình tự phát sáng độ tương phản cực cao</li>
        <li>Module cảm biến dòng &amp; áp độ chính xác cao <code>INA226</code> giao tiếp I2C (đo dải <code>0–36V</code>, ADC 16-bit) × 1</li>
        <li>Còi báo quá dòng Buzzer 5V × 1 + Vỏ hộp nghiêng 45° in 3D</li>
      </ul>

      <!-- VOLTCORE_SCHEMATIC -->

      <h2 id="s1">Sơ đồ kết nối bus I2C tốc độ cao</h2>
      <ul>
        <li>Màn hình <strong>OLED 1.3" SH1106</strong> và module <strong>INA226</strong> dùng chung hai đường tín hiệu I2C trên Arduino Nano Every: <code>SDA → A4</code> và <code>SCL → A5</code>, cấp nguồn <code>5V</code> ổn định.</li>
        <li>Đường nguồn cần đo đi nối tiếp qua điện trở Shunt trên module INA226; khi dòng vượt ngưỡng an toàn cài đặt (ví dụ <code>1.5A</code>), chân GPIO kích còi Buzzer cảnh báo ngay lập tức.</li>
        <li>Tận dụng bộ nhớ <code>6KB SRAM</code> của vi điều khiển ATMega4809 để lưu mảng trượt 128 mẫu dòng điện và vẽ đồ thị sóng thời gian thực toàn chiều ngang màn hình.</li>
      </ul>

      <h2 id="s2">Cấu hình thư viện U8g2 không bị lệch cột điểm ảnh</h2>
      <div class="info-box">
        <span class="icon">🖥️</span>
        <p><strong>Lưu ý driver SH1106 vs SSD1306:</strong> Màn hình OLED 1.3" sử dụng IC điều khiển <code>SH1106</code> (RAM nội 132×64). Hãy khởi tạo thư viện <code>U8g2</code> với constructor <code>U8G2_SH1106_128X64_NONAME_F_HW_I2C</code> và bật xung <code>Wire.setClock(400000)</code> để tốc độ làm tươi khung hình mượt mà và không bị sọc nhiễu 2 cột sát mép phải.</p>
      </div>
    `,
  },
  {
    slug: "robot-arm-4dof-mg996r-nema17-bms3s",
    title: "Cánh tay Robot phân loại vật phẩm 4 bậc tự do dùng MG996R, NEMA 17 & BMS 3S 40A",
    category: "Projects",
    cat_label: "Dự án",
    cat_color: "#ea580c",
    author: "The Electronic Guy",
    avatar: "/assets/icons/userlogo.svg",
    published: "2026-11-26",
    minutes: 8,
    reads: 468,
    img: "/assets/products/NEMA 17 Stepper Motor.png",
    emoji: "🦾",
    gradient: "linear-gradient(135deg,#261207,#4a220d)",
    excerpt:
      "Kiến trúc cấp nguồn kép từ khối pin 3S 12.6V qua BMS 3S 40A kéo động cơ bước NEMA 17 ở mâm xoay kết hợp mạch hạ áp Buck 6V/5A nuôi cụm 3 động cơ MG996R êm ái.",
    tags: [
      "ESP32-S3-DevKitC-1",
      "MG996R Servo Motor",
      "NEMA 17 Stepper Motor",
      "BMS 3S 40A Module",
      "Robotics",
      "Robot Arm",
    ],
    componentList: [
      "ESP32-S3-DevKitC-1 x1",
      "MG996R Servo Motor x3",
      "NEMA 17 Stepper Motor x1",
      "BMS 3S 40A Module x1",
      "Driver TMC2209 x1",
      "Mạch hạ áp Buck 6V 5A x1",
    ],
    toc: [
      "Danh mục linh kiện cơ điện tử (BOM)",
      "Thiết kế khối nguồn kép chịu dòng đỉnh cao",
      "Thuật toán nội suy quỹ đạo Smoothstep S-curve",
      "Mẹo lọc nhiễu nguồn cụm Servo tải nặng",
    ],
    featured: 0,
    content: `
      <h2 id="s0">Danh mục linh kiện cơ điện tử (BOM)</h2>
      <p>Cánh tay robot phân loại vật phẩm 4 bậc tự do (4-DOF Robotic Arm) kết hợp độ chính xác góc quay của động cơ bước ở khớp đế và mô-men xoắn lớn của cụm Servo bánh răng kim loại trên các khớp vươn:</p>
      <ul>
        <li><a href="/shop?q=ESP32-S3-DevKitC-1">ESP32-S3-DevKitC-1</a> × 1 — vi điều khiển lõi kép phát xung Step/Dir và 3 kênh PWM phần cứng độc lập</li>
        <li><a href="/shop?q=NEMA%2017">NEMA 17 Stepper Motor</a> × 1 + Driver <code>TMC2209</code> cho trục mâm xoay đế chính xác <code>1/16</code> vi bước</li>
        <li><a href="/shop?q=MG996R">MG996R Servo Motor</a> × 3 đảm nhiệm khớp vai, khớp khuỷu và ngàm kẹp vật phẩm</li>
        <li><a href="/shop?q=BMS%203S%2040A">BMS 3S 40A Module</a> × 1 bảo vệ &amp; cân bằng khối pin Li-ion <code>3S2P (12.6V)</code> + Mạch hạ áp Buck <code>6V / 5A</code> × 1</li>
      </ul>

      <!-- VOLTCORE_SCHEMATIC -->

      <h2 id="s1">Thiết kế khối nguồn kép chịu dòng đỉnh cao</h2>
      <ul>
        <li><strong>Nhánh cao áp 12.6V:</strong> Đi từ ngõ ra <code>P+ / P-</code> của mạch <strong>BMS 3S 40A</strong> cấp trực tiếp vào chân <code>VMOT</code> của driver <code>TMC2209</code> giúp động cơ bước <strong>NEMA 17</strong> giữ mô-men xoắn vững chắc và xoay êm không gây tiếng rít.</li>
        <li><strong>Nhánh hạ áp 6V dòng cao:</strong> Qua mạch Buck <code>6V / 5A</code> cấp riêng cho thanh nguồn của 3 động cơ <strong>MG996R Servo Motor</strong> (tuyệt đối không lấy đường 5V từ bo ESP32-S3). Nhớ nối chung <code>GND</code> toàn mạch để xung điều khiển PWM không bị trôi mức tham chiếu.</li>
      </ul>

      <h2 id="s2">Thuật toán nội suy quỹ đạo Smoothstep S-curve</h2>
      <p>Nếu gán thẳng góc đích mới cho Servo, cánh tay sẽ giật mạnh gây rung lắc khung cơ khí và trượt bước ở mâm xoay. Giải pháp là chia nhỏ hành trình mỗi chu kỳ <code>15 ms</code> theo hàm nội suy bậc ba <strong>Smoothstep S-curve</strong> (<code>3t² - 2t³</code>), giúp cánh tay tăng tốc mềm ở đầu quỹ đạo và giảm tốc êm trước khi chạm vị trí gắp.</p>

      <h2 id="s3">Mẹo lọc nhiễu nguồn cụm Servo tải nặng</h2>
      <blockquote>
        <p><strong>Kinh nghiệm chống sụt áp tức thời (@Yes King):</strong> Hàn bổ sung một tụ hóa <code>1000µF / 16V</code> ngay sát thanh cấp nguồn 6V của cụm 3 động cơ MG996R giúp điện áp phẳng lì kể cả ở khoảnh khắc cả 3 khớp cùng đảo chiều nâng vật nặng.</p>
      </blockquote>
    `,
  },
];
