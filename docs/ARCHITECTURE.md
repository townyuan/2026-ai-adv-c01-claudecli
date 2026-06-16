# ARCHITECTURE.md — 系統架構

## 目錄結構

```
├── app.js                    # Express app 工廠（middleware 掛載、路由掛載、404/error handler）
├── server.js                 # 進入點：讀取 PORT、檢查 JWT_SECRET、app.listen()
├── swagger-config.js         # swagger-jsdoc 設定（OpenAPI 3.0.3 meta + securitySchemes）
├── generate-openapi.js       # 執行後掃描 JSDoc 產生 openapi.json
├── vitest.config.js          # 測試設定（執行順序、不並行）
├── database.sqlite           # SQLite 資料庫檔案（git ignored）
│
├── src/
│   ├── database.js           # DB 單例、初始化資料表、植入種子資料
│   ├── middleware/
│   │   ├── authMiddleware.js     # 驗證 JWT Bearer Token，注入 req.user
│   │   ├── adminMiddleware.js    # 驗證 req.user.role === 'admin'
│   │   ├── sessionMiddleware.js  # 讀取 X-Session-Id header，注入 req.sessionId
│   │   └── errorHandler.js      # 全域錯誤處理（Express 4-arg handler）
│   ├── ecpay.js              # ECPay 工具函式（CheckMacValue、QueryTradeInfo、日期格式化）
│   └── routes/
│       ├── authRoutes.js         # POST /register, POST /login, GET /profile
│       ├── productRoutes.js      # GET /products, GET /products/:id（公開）
│       ├── cartRoutes.js         # GET/POST/PATCH/DELETE /cart（雙模式認證）
│       ├── orderRoutes.js        # CRUD /orders（JWT 限定）
│       ├── ecpayRoutes.js        # POST /api/orders/:id/ecpay/checkout、POST /ecpay/result、POST /ecpay/return
│       ├── adminProductRoutes.js # GET/POST/PUT/DELETE /admin/products（admin）
│       ├── adminOrderRoutes.js   # GET /admin/orders（admin）
│       └── pageRoutes.js         # EJS 頁面路由（前台 + 後台）
│
├── views/
│   ├── layouts/
│   │   ├── front.ejs         # 前台版型（含 head、header、footer）
│   │   └── admin.ejs         # 後台版型（含 admin-header、admin-sidebar）
│   ├── pages/
│   │   ├── index.ejs         # 首頁（商品列表）
│   │   ├── product-detail.ejs  # 商品詳情
│   │   ├── cart.ejs          # 購物車
│   │   ├── checkout.ejs      # 結帳
│   │   ├── login.ejs         # 登入/註冊
│   │   ├── orders.ejs        # 我的訂單列表
│   │   ├── order-detail.ejs  # 訂單詳情（含付款結果 query param）
│   │   ├── 404.ejs           # 404 頁面
│   │   └── admin/
│   │       ├── products.ejs  # 後台商品管理
│   │       └── orders.ejs    # 後台訂單管理
│   └── partials/
│       ├── head.ejs          # <head> 標籤
│       ├── header.ejs        # 前台導覽列
│       ├── footer.ejs        # 頁尾
│       ├── admin-header.ejs  # 後台頂部列
│       ├── admin-sidebar.ejs # 後台側邊選單
│       └── notification.ejs  # 通知 toast
│
├── public/
│   ├── css/
│   │   ├── input.css         # TailwindCSS 原始碼（@import tailwindcss）
│   │   └── output.css        # 編譯後的 CSS（由 npm run css:build 產生）
│   └── js/
│       ├── api.js            # 前端 API 請求封裝（含 token/session 注入）
│       ├── auth.js           # 前端 JWT 儲存與讀取（localStorage）
│       ├── header-init.js    # 前台 header 初始化（登入狀態、購物車數量）
│       ├── notification.js   # Toast 通知系統
│       └── pages/
│           ├── index.js          # 首頁邏輯
│           ├── product-detail.js # 商品詳情邏輯
│           ├── cart.js           # 購物車邏輯
│           ├── checkout.js       # 結帳邏輯
│           ├── login.js          # 登入/註冊邏輯
│           ├── orders.js         # 訂單列表邏輯
│           ├── order-detail.js   # 訂單詳情 + 付款邏輯
│           ├── admin-products.js # 後台商品 CRUD
│           └── admin-orders.js   # 後台訂單列表
│
└── tests/
    ├── setup.js              # 共用輔助函式（getAdminToken、registerUser）
    ├── auth.test.js
    ├── products.test.js
    ├── cart.test.js
    ├── orders.test.js
    ├── adminProducts.test.js
    └── adminOrders.test.js
```

## 啟動流程

```
server.js
  └─ require('./app')
       ├─ require('dotenv').config()          ← 讀取 .env
       ├─ require('./src/database')           ← 建立/連接 SQLite，WAL 模式，建表，植入種子
       ├─ app.use(cors)                       ← 限制 FRONTEND_URL origin
       ├─ app.use(express.json)
       ├─ app.use(express.urlencoded)
       ├─ app.use(sessionMiddleware)          ← 全域注入 req.sessionId
       ├─ app.use('/api/auth', ...)
       ├─ app.use('/api/admin/products', ...) ← authMiddleware + adminMiddleware 在路由內部套用
       ├─ app.use('/api/admin/orders', ...)
       ├─ app.use('/api/products', ...)
       ├─ app.use('/api/cart', ...)
       ├─ app.use('/api/orders', ...)
       ├─ app.use('/', ecpayRoutes)         ← ECPay checkout API + OrderResultURL + ReturnURL
       ├─ app.use('/', pageRoutes)
       ├─ 404 handler（API 回 JSON；頁面渲染 404.ejs）
       └─ errorHandler（全域 Express error handler）
  └─ 檢查 JWT_SECRET（若未設定則 process.exit(1)）
  └─ app.listen(PORT || 3001)
```

## API 路由總覽

| 前綴 | 檔案 | 認證 | 說明 |
|------|------|------|------|
| `POST /api/auth/register` | authRoutes.js | 無 | 註冊新帳號 |
| `POST /api/auth/login` | authRoutes.js | 無 | 登入取得 JWT |
| `GET /api/auth/profile` | authRoutes.js | JWT | 取得個人資料 |
| `GET /api/products` | productRoutes.js | 無 | 商品列表（分頁） |
| `GET /api/products/:id` | productRoutes.js | 無 | 商品詳情 |
| `GET /api/cart` | cartRoutes.js | JWT 或 Session | 查看購物車 |
| `POST /api/cart` | cartRoutes.js | JWT 或 Session | 加入商品 |
| `PATCH /api/cart/:itemId` | cartRoutes.js | JWT 或 Session | 修改數量 |
| `DELETE /api/cart/:itemId` | cartRoutes.js | JWT 或 Session | 移除商品 |
| `POST /api/orders` | orderRoutes.js | JWT | 從購物車建立訂單 |
| `GET /api/orders` | orderRoutes.js | JWT | 我的訂單列表 |
| `GET /api/orders/:id` | orderRoutes.js | JWT | 訂單詳情 |
| `PATCH /api/orders/:id/pay` | orderRoutes.js | JWT | 模擬付款（保留供測試，前台已改用 ECPay） |
| `POST /api/orders/:id/ecpay/checkout` | ecpayRoutes.js | JWT | 產生 ECPay AIO 付款參數 |
| `POST /ecpay/result` | ecpayRoutes.js | 無（OrderResultURL） | 接收 ECPay 瀏覽器 redirect，主動查詢並更新狀態 |
| `POST /ecpay/return` | ecpayRoutes.js | 無（ReturnURL） | 接收 ECPay Server-to-Server 通知（localhost 無法收到） |
| `GET /api/admin/products` | adminProductRoutes.js | JWT + admin | 後台商品列表 |
| `POST /api/admin/products` | adminProductRoutes.js | JWT + admin | 新增商品 |
| `PUT /api/admin/products/:id` | adminProductRoutes.js | JWT + admin | 編輯商品 |
| `DELETE /api/admin/products/:id` | adminProductRoutes.js | JWT + admin | 刪除商品 |
| `GET /api/admin/orders` | adminOrderRoutes.js | JWT + admin | 後台訂單列表 |
| `GET /api/admin/orders/:id` | adminOrderRoutes.js | JWT + admin | 後台訂單詳情 |

## 統一回應格式

所有 API 回應皆使用此結構，不允許例外：

```json
{
  "data": { ... } | null,
  "error": null | "ERROR_CODE_STRING",
  "message": "人類可讀的訊息"
}
```

成功時 `error` 為 `null`；失敗時 `data` 為 `null`，`error` 為大寫底線格式的錯誤碼（如 `VALIDATION_ERROR`、`NOT_FOUND`、`UNAUTHORIZED`）。

## 認證與授權機制

### JWT Bearer Token（標準認證）

- **Middleware**：`src/middleware/authMiddleware.js`
- **Header**：`Authorization: Bearer <token>`
- **演算法**：HS256
- **有效期**：7 天（`expiresIn: '7d'`）
- **Payload**：`{ userId, email, role }`
- **行為**：
  1. 驗證 header 格式（必須以 `Bearer ` 開頭）
  2. `jwt.verify()` 驗證簽名與到期
  3. 資料庫查詢確認 userId 仍存在（防止刪除帳號後舊 token 仍有效）
  4. 將 `{ userId, email, role }` 注入 `req.user`

### Admin 角色驗證

- **Middleware**：`src/middleware/adminMiddleware.js`
- **前提**：必須先通過 `authMiddleware`（`req.user` 已存在）
- **行為**：檢查 `req.user.role === 'admin'`，否則回傳 403 FORBIDDEN

### 購物車雙模式認證（dualAuth）

- **定義位置**：`src/routes/cartRoutes.js`（inline function `dualAuth`）
- **優先順序**：JWT 優先，Session 次之
- **JWT 路徑**：若 `Authorization` header 存在，驗證 token；token 無效直接回 401（不 fallback 到 session）
- **Session 路徑**：若無 `Authorization` header 但有 `req.sessionId`（由 `sessionMiddleware` 注入），允許通過
- **均無**：回 401，提示需提供 Token 或 X-Session-Id
- **所有者判斷**（`getOwnerCondition`）：有 `req.user` 則用 `user_id`，否則用 `session_id`

### Session Middleware

- **Middleware**：`src/middleware/sessionMiddleware.js`
- **全域掛載**：在 `app.js` 對所有路由套用
- **行為**：讀取 `X-Session-Id` header，非空則注入 `req.sessionId`

## 資料庫 Schema

資料庫為 SQLite，啟用 WAL 模式與 Foreign Keys。

### users

| 欄位 | 型別 | 約束 | 說明 |
|------|------|------|------|
| id | TEXT | PK | UUID v4 |
| email | TEXT | UNIQUE NOT NULL | 登入帳號 |
| password_hash | TEXT | NOT NULL | bcrypt hash |
| name | TEXT | NOT NULL | 顯示名稱 |
| role | TEXT | NOT NULL, DEFAULT 'user', CHECK IN ('user','admin') | 角色 |
| created_at | TEXT | NOT NULL, DEFAULT datetime('now') | 建立時間（ISO 8601） |

### products

| 欄位 | 型別 | 約束 | 說明 |
|------|------|------|------|
| id | TEXT | PK | UUID v4 |
| name | TEXT | NOT NULL | 商品名稱 |
| description | TEXT | — | 商品描述 |
| price | INTEGER | NOT NULL, CHECK > 0 | 單價（新台幣整數） |
| stock | INTEGER | NOT NULL, DEFAULT 0, CHECK >= 0 | 庫存數量 |
| image_url | TEXT | — | 商品圖片 URL |
| created_at | TEXT | NOT NULL, DEFAULT datetime('now') | 建立時間 |
| updated_at | TEXT | NOT NULL, DEFAULT datetime('now') | 最後更新時間 |

> `updated_at` 在 `PUT /api/admin/products/:id` 呼叫時手動更新為 `datetime('now')`；資料庫層無自動觸發器。

### cart_items

| 欄位 | 型別 | 約束 | 說明 |
|------|------|------|------|
| id | TEXT | PK | UUID v4 |
| session_id | TEXT | — | 訪客 session（與 user_id 擇一） |
| user_id | TEXT | FK → users.id | 登入用戶（與 session_id 擇一） |
| product_id | TEXT | NOT NULL, FK → products.id | 商品 |
| quantity | INTEGER | NOT NULL, DEFAULT 1, CHECK > 0 | 數量 |

> `session_id` 與 `user_id` 均為可為 NULL；實際上由 dualAuth 模式決定哪個欄位有值。

### orders

| 欄位 | 型別 | 約束 | 說明 |
|------|------|------|------|
| id | TEXT | PK | UUID v4 |
| order_no | TEXT | UNIQUE NOT NULL | 訂單編號，格式 `ORD-YYYYMMDD-XXXXX` |
| user_id | TEXT | NOT NULL, FK → users.id | 下單用戶 |
| recipient_name | TEXT | NOT NULL | 收件人姓名 |
| recipient_email | TEXT | NOT NULL | 收件人 Email |
| recipient_address | TEXT | NOT NULL | 收件地址 |
| total_amount | INTEGER | NOT NULL | 訂單總金額 |
| status | TEXT | NOT NULL, DEFAULT 'pending', CHECK IN ('pending','paid','failed') | 付款狀態 |
| ecpay_merchant_trade_no | TEXT | — | ECPay 交易編號（格式 `EC` + Unix ms，最長 20 字元），付款前寫入 |
| created_at | TEXT | NOT NULL, DEFAULT datetime('now') | 建立時間 |

### order_items

| 欄位 | 型別 | 約束 | 說明 |
|------|------|------|------|
| id | TEXT | PK | UUID v4 |
| order_id | TEXT | NOT NULL, FK → orders.id | 所屬訂單 |
| product_id | TEXT | NOT NULL | 商品 ID（快照，商品刪除後仍保留） |
| product_name | TEXT | NOT NULL | 商品名稱快照 |
| product_price | INTEGER | NOT NULL | 下單時單價快照 |
| quantity | INTEGER | NOT NULL | 購買數量 |

> `order_items.product_name` 與 `product_price` 為快照欄位，在建立訂單時複製當下商品資料，與 `products` 表解耦，確保歷史訂單不受商品修改影響。

## 訂單建立 Transaction 流程

`POST /api/orders` 使用 `db.transaction()` 確保以下操作原子性完成：

```
1. INSERT INTO orders (建立訂單主記錄)
2. for each cartItem:
   a. INSERT INTO order_items (快照商品資訊)
   b. UPDATE products SET stock = stock - quantity (扣庫存)
3. DELETE FROM cart_items WHERE user_id = ? (清空購物車)
```

任一步驟失敗，整個 transaction rollback，庫存不會被扣除。

## 付款流程（ECPay AIO）

訂單建立後，前台透過以下流程完成真實付款：

```
[前台] 點擊「前往 ECPay 付款」
  → POST /api/orders/:id/ecpay/checkout（帶 JWT）
      ├─ 生成 ecpay_merchant_trade_no 並寫入 DB
      └─ 回傳 { checkoutUrl, params（含 CheckMacValue）}

[前台] 動態建立 <form>，submit 至 checkoutUrl
  → 瀏覽器跳轉至 ECPay 付款頁（payment-stage.ecpay.com.tw）

[使用者] 在 ECPay 頁面完成信用卡付款

[ECPay] 嘗試呼叫 ReturnURL（Server-to-Server）
  → POST /ecpay/return（localhost 無法接收，靜默失敗）

[ECPay] 將使用者瀏覽器 redirect 至 OrderResultURL
  → POST /ecpay/result（Form POST）
      ├─ 查詢 orders.ecpay_merchant_trade_no 取得訂單
      ├─ 呼叫 ECPay QueryTradeInfo/V5 API 主動驗證 TradeStatus
      │   ├─ TradeStatus === '1' → UPDATE orders SET status = 'paid'
      │   └─ 其他 → UPDATE orders SET status = 'failed'
      └─ redirect 到 /orders/:id?payment=success|failed
```

**關鍵設計**：以主動查詢（`QueryTradeInfo`）取代信任 redirect 帶來的參數，防止惡意偽造付款結果。即使 Server-to-Server ReturnURL 在 localhost 收不到，付款驗證流程仍可完整運作。

### ECPay 工具函式（src/ecpay.js）

| 函式 | 說明 |
|------|------|
| `ecpayUrlEncode(source)` | ECPay 專用 URL Encode（`encodeURIComponent` → `%20→+` → `~→%7e` → `'→%27` → 全部小寫 → 7 個 .NET 字元還原） |
| `generateCheckMacValue(params)` | SHA256 計算 CheckMacValue，Key 不區分大小寫排序後組合再 URL Encode |
| `verifyCheckMacValue(params)` | timing-safe 比較（`crypto.timingSafeEqual`），防止 timing attack |
| `getMerchantTradeDate()` | 以 UTC+8 格式化 `yyyy/MM/dd HH:mm:ss`，符合 ECPay `MerchantTradeDate` 要求 |
| `queryTradeInfo(merchantTradeNo)` | 呼叫 ECPay QueryTradeInfo/V5，回傳 URL-decoded 物件（含 `TradeStatus`） |

### 環境變數

| 變數 | 說明 |
|------|------|
| `ECPAY_MERCHANT_ID` | 特店編號（staging: 3002607） |
| `ECPAY_HASH_KEY` | 加密用 HashKey |
| `ECPAY_HASH_IV` | 加密用 HashIV |
| `ECPAY_ENV` | `staging`（測試）或 `production`（正式），決定 API 端點 domain |
| `SERVER_BASE` | 本機基底 URL（預設 `http://localhost:3000`），用於 ReturnURL / OrderResultURL 組合 |

### 模擬付款端點（保留）

`PATCH /api/orders/:id/pay` 仍存在於 `orderRoutes.js`，可直接指定 `success` 或 `fail` 更新狀態，供自動化測試（Vitest）使用，前台不再呼叫。
