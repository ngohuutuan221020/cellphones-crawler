# MCM Product Radar - CellphoneS

## Cài đặt trong dự án Vercel hiện tại

Giữ nguyên các file hiện có. Chỉ thêm:
- `cellphones.html` vào thư mục gốc.
- `api/cellphones.js` vào thư mục `api`.

Trong `package.json` hiện tại, thêm dependency sau vào `dependencies` (không ghi đè các dependency khác):

```json
"cheerio": "^1.0.0"
```

Sau đó chạy `npm install` và deploy lại Vercel.

## Truy cập

`https://TEN-MIEN-VERCEL-CUA-BAN/cellphones.html`

API:
- `/api/cellphones?type=sale`
- `/api/cellphones?type=popular`
- `/api/cellphones?type=featured`
- `/api/cellphones?type=new`
- `/api/cellphones?type=all`
- Thêm `&category=laptop` hoặc slug danh mục tương ứng.

## Lưu ý kỹ thuật quan trọng

Đây là bản tích hợp scraper HTML dự phòng, không phải API chính thức của CellphoneS. Website có thể tải một số khu vực bằng JavaScript, thay đổi cấu trúc HTML hoặc chặn truy cập tự động. Khi đó API có thể trả về ít sản phẩm hoặc không lấy được dữ liệu; cần điều chỉnh selector hoặc dùng API/feed được CellphoneS cho phép.

- Nhóm giảm giá được nhận diện khi đọc được cả giá hiện tại và giá gốc.
- Nhóm phổ biến không đồng nghĩa với doanh số bán thực tế; cần xác minh cách CellphoneS triển khai sort "Phổ biến".
- Hot Trend / Hàng mới trên trang chủ có thể được render động; scraper HTML có thể không lấy được đầy đủ.
- Không có lịch sử giá trong bản này, vì vậy chưa thể nhận diện "vừa hạ giá" theo biến động giá qua các ngày.
