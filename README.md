# VoltCore — Electronic Components & IoT Store

**VoltCore** là nền tảng web thương mại điện tử kết hợp blog kỹ thuật dành cho linh kiện điện tử, vi điều khiển, cảm biến, module nguồn và các dự án DIY/IoT. Dự án được xây dựng theo kiến trúc Full-stack hiện đại với **React 19 + Vite** ở Front-end và **Node.js + Express 5 + MongoDB** ở Back-end.

---

## Tính năng nổi bật

- **Cửa hàng linh kiện (`/`, `/shop`)**
  - Duyệt danh mục linh kiện (Microcontrollers, Sensors & Wireless, Power Modules, Tools & Accessories...).
  - Tìm kiếm theo từ khóa, lọc theo danh mục, sắp xếp theo giá/tên và phân trang đồng bộ trực tiếp trên URL.
  - Giỏ hàng trượt (`CartDrawer`) lưu trữ bền vững, cập nhật số lượng và tính tạm tính theo thời gian thực.
- **Đặt hàng & Thanh toán VietQR (`/checkout`, `/payment/:orderCode`)**
  - Khởi tạo đơn hàng mã chuẩn `VC-YYYYMMDD-XXXX`, tự động khấu trừ tồn kho và tính phí vận chuyển (miễn phí cho đơn từ `500.000đ`).
  - Hỗ trợ thanh toán **COD** hoặc **Chuyển khoản ngân hàng** tích hợp mã QR **VietQR** tự động điền số tiền và nội dung chuyển khoản.
  - Trang tra cứu chi tiết hóa đơn và lịch sử trạng thái đơn hàng.
- **Blog kỹ thuật & Dự án IoT (`/blog`, `/blog/:slug`, `/blog/create`, `/projects`)**
  - Kho bài viết hướng dẫn thực hành ESP32, Arduino, MQTT, giao thức UART/I2C/SPI...
  - Trình tạo bài viết có cấu trúc (`ArticleContentBuilder`) và trang giới thiệu các dự án phần cứng mẫu.
- **Xác thực & Quản lý tài khoản (`/login`, `/signup`, `/account`)**
  - Đăng ký / đăng nhập bằng Username hoặc Email (mật khẩu băm với `bcryptjs`, có cơ chế giới hạn tốc độ chống brute-force).
  - Hỗ trợ đăng nhập nhanh bằng **Google OAuth 2.0**.
  - Quản lý phiên đăng nhập an toàn qua `express-session` lưu trữ trên MongoDB (`connect-mongo`).
- **Bảng điều khiển Quản trị (`/admin`)**
  - Theo dõi thống kê hệ thống, người dùng và doanh thu.
  - Quản lý danh mục, sản phẩm, bài viết blog và trạng thái đơn hàng.
  - Lưu trữ ảnh sản phẩm/bài viết dưới dạng nhị phân (`BinData`) trực tiếp trong MongoDB kèm cơ chế tự động fallback sang dữ liệu mẫu khi mất kết nối DB.

---

## Công nghệ sử dụng

| Tầng | Công nghệ |
| :--- | :--- |
| **Front-end** | React 19, React Router v7, Vite 8 (tích hợp React Compiler), CSS theo từng trang (`usePageStyles`) |
| **Back-end** | Node.js (ES Modules), Express 5, Mongoose 9, `express-session`, `connect-mongo`, `bcryptjs`, `dotenv` |
| **Cơ sở dữ liệu** | MongoDB / MongoDB Atlas |
| **Tích hợp ngoài** | Google OAuth 2.0 (Google Identity Services), VietQR |

---

## Cấu trúc thư mục

```text
.
├── wwe-refactor/
│   ├── electrical-store/          # Front-end (React + Vite SPA)
│   │   ├── public/                # Tài nguyên tĩnh (assets, icons, ảnh mẫu, CSS gốc)
│   │   ├── src/
│   │   │   ├── components/        # Navbar, Footer, CartDrawer, ProductCard, ArticleContentBuilder...
│   │   │   ├── lib/               # Quản lý Auth, Cart, Toast, API hook, định dạng tiền tệ/ngày
│   │   │   └── pages/             # Home, Shop, Checkout, PaymentInvoice, Blog, Post, Projects, Auth, Admin
│   │   ├── index.html
│   │   ├── package.json
│   │   └── vite.config.js         # Cấu hình Vite & proxy /api -> localhost:3000
│   │
│   └── server/                    # Back-end (Express 5 + MongoDB API)
│       ├── src/
│       │   ├── admin/             # API quản trị sản phẩm, bài viết, đơn hàng, doanh thu
│       │   ├── auth/              # Đăng ký, đăng nhập, phiên làm việc & Google OAuth 2.0
│       │   ├── catalog/           # API danh mục, sản phẩm, bài viết & phục vụ ảnh nhị phân
│       │   ├── database/          # Kết nối Mongoose & dữ liệu khởi tạo (seed)
│       │   ├── handler/           # Xử lý lỗi tập trung & giới hạn tần suất request (rate-limit)
│       │   ├── models/            # Mongoose schemas: User, Product, Category, Article, Order
│       │   ├── orders/            # Xử lý đặt hàng, hóa đơn & tạo mã VietQR
│       │   ├── app.js             # Khởi tạo Express app & SPA fallback
│       │   ├── config.js          # Cấu hình cổng, session store, cookie
│       │   └── test-suite.js      # Bộ kiểm thử tích hợp API
│       ├── .env.example           # Mẫu cấu hình biến môi trường
│       ├── package.json
│       └── server.js              # Điểm khởi chạy Back-end server
├── .gitignore
└── README.md
```

---

## Yêu cầu hệ thống

- **Node.js** `>= 23.4`
- **npm** (hoặc **bun** cho Front-end)
- **MongoDB** (cài đặt cục bộ tại `mongodb://localhost:27017/voltcore_db` hoặc dùng **MongoDB Atlas**)

---

## Hướng dẫn cài đặt & Khởi chạy

### 1. Sao chép dự án

```bash
git clone <url-repository>
cd <ten-thu-muc-du-an>
```

### 2. Cấu hình biến môi trường cho Back-end

Tạo file `.env` trong thư mục `wwe-refactor/server/` dựa trên file mẫu `.env.example`:

```powershell
Copy-Item wwe-refactor/server/.env.example wwe-refactor/server/.env
```

Cập nhật các giá trị trong `wwe-refactor/server/.env`:

| Biến môi trường | Mô tả | Giá trị mặc định / Ví dụ |
| :--- | :--- | :--- |
| `PORT` | Cổng chạy Back-end API | `3000` |
| `MONGODB_URI` | Chuỗi kết nối MongoDB / MongoDB Atlas | `mongodb://localhost:27017/voltcore_db` |
| `SESSION_SECRET` | Chuỗi bí mật ký cookie phiên đăng nhập | Chuỗi ngẫu nhiên bảo mật |
| `GOOGLE_CLIENT_ID` | Client ID từ Google Cloud Console (tùy chọn) | `your_google_client_id_here` |
| `GOOGLE_CLIENT_SECRET` | Client Secret cho Google OAuth 2.0 (tùy chọn) | `your_google_client_secret_here` |
| `GOOGLE_REDIRECT_URI` | Callback URL cho Google OAuth 2.0 | `http://localhost:3000/api/auth/google/callback` |
| `FRONTEND_URL` | Địa chỉ Front-end để chuyển hướng sau đăng nhập OAuth | `http://localhost:5173` |

> **Lưu ý:** Không bao giờ đẩy file `.env` thật lên GitHub. Hệ thống `.gitignore` đã tự động chặn mọi biến thể `.env` và chỉ giữ lại `.env.example`.

### 3. Chạy ở môi trường Phát triển (Development)

Mở **2 cửa sổ terminal** song song:

**Terminal 1 — Chạy Back-end API (`http://localhost:3000`):**

```bash
cd wwe-refactor/server
npm install
npm run dev
```

*(Khi khởi động lần đầu, server sẽ tự động kết nối MongoDB và nạp dữ liệu mẫu nếu cơ sở dữ liệu đang trống.)*

**Terminal 2 — Chạy Front-end Vite (`http://localhost:5173`):**

```bash
cd wwe-refactor/electrical-store
npm install
npm run dev
```

*(Vite đã được cấu hình proxy tự động chuyển tiếp các request `/api` sang `http://127.0.0.1:3000`.)*

### 4. Khởi tạo lại dữ liệu mẫu (Tùy chọn)

Nếu muốn làm mới toàn bộ cơ sở dữ liệu kèm ảnh nhị phân gốc:

```bash
cd wwe-refactor/server
node src/database/seed-runner.js
```

### 5. Build & Chạy Production

Khi build Front-end ra thư mục `wwe-refactor/electrical-store/dist`, Back-end Express sẽ tự động nhận diện và phục vụ luôn cả giao diện SPA lẫn API trên cùng một cổng duy nhất:

```bash
# 1. Build giao diện Front-end
cd wwe-refactor/electrical-store
npm run build

# 2. Chạy server Production (phục vụ cả SPA + API tại cổng PORT)
cd ../server
npm start
```

---

## Các nhóm API chính

| Tiền tố Endpoint | Chức năng |
| :--- | :--- |
| `GET /health` | Kiểm tra trạng thái hoạt động và thời gian uptime của server |
| `/api/categories`, `/api/products`, `/api/articles` | Lấy danh mục, sản phẩm, bài viết và ảnh nhị phân (`/image`) |
| `/api/auth/*` | Đăng ký, đăng nhập, đăng xuất, thông tin phiên hiện tại & Google OAuth |
| `/api/orders/*` | Tạo đơn hàng mới, tra cứu hóa đơn theo `orderCode`, thông tin thanh toán VietQR |
| `/api/admin/*` | Đăng nhập quản trị, thống kê hệ thống/doanh thu, CRUD sản phẩm, bài viết & đơn hàng |

---

## Kiểm thử hệ thống

Chạy bộ kiểm thử tích hợp cho Back-end và kết nối MongoDB:

```bash
cd wwe-refactor/server
node src/test-suite.js
```

---

