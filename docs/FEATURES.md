# FEATURES.md — 功能清單與行為描述

## 完成狀態總覽

| 功能模組 | 狀態 | 端點數 |
|---------|------|--------|
| 會員認證（Auth） | ✅ 完成 | 3 |
| 商品瀏覽（Products） | ✅ 完成 | 2 |
| 購物車（Cart） | ✅ 完成 | 4 |
| 訂單（Orders） | ✅ 完成 | 4 |
| 後台商品管理（Admin Products） | ✅ 完成 | 4 |
| 後台訂單管理（Admin Orders） | ✅ 完成 | 2 |
| 前台頁面（EJS） | ✅ 完成 | 7 頁 |
| 後台頁面（EJS） | ✅ 完成 | 2 頁 |
| 真實金流串接（ECPay AIO） | ✅ 完成 | 3 |
| 購物車登入合併 | ⏳ 待開發 | — |

---

## 1. 會員認證（Auth）

### POST /api/auth/register — 註冊新帳號

**行為描述**：
- 驗證 `email`（RFC 格式）、`password`（最少 6 字元）、`name` 三個必填欄位
- 若 email 已存在回 409 CONFLICT
- 使用 bcrypt（salt rounds = 10）雜湊密碼後寫入 users 表
- 註冊成功後立即簽發 JWT（7 天效期），回傳用戶資料與 token

**請求 Body（必填）**：

| 欄位 | 型別 | 限制 |
|------|------|------|
| email | string | 有效 email 格式 |
| password | string | 最少 6 字元 |
| name | string | 非空 |

**成功回應**（201）：

```json
{
  "data": {
    "user": { "id": "...", "email": "...", "name": "...", "role": "user" },
    "token": "<JWT>"
  },
  "error": null,
  "message": "註冊成功"
}
```

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 400 | VALIDATION_ERROR | 必填欄位缺失、email 格式錯誤、密碼不足 6 字元 |
| 409 | CONFLICT | Email 已被其他帳號使用 |

---

### POST /api/auth/login — 登入

**行為描述**：
- 驗證 `email`、`password` 必填
- 查詢 users 表，使用 `bcrypt.compareSync` 比對密碼
- email 不存在與密碼錯誤統一回 401（不透露哪個錯誤，防止帳號枚舉）
- 登入成功簽發 JWT（7 天效期）

**請求 Body（必填）**：email、password

**成功回應**（200）：與 register 相同結構，message 為「登入成功」

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 400 | VALIDATION_ERROR | 必填欄位缺失 |
| 401 | UNAUTHORIZED | Email 或密碼錯誤 |

---

### GET /api/auth/profile — 取得個人資料

**行為描述**：
- 需要 JWT Bearer Token
- 回傳 `id`, `email`, `name`, `role`, `created_at`（不含密碼 hash）

**成功回應**（200）：

```json
{
  "data": { "id": "...", "email": "...", "name": "...", "role": "user", "created_at": "..." },
  "error": null,
  "message": "成功"
}
```

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 401 | UNAUTHORIZED | 無 token 或 token 無效/已過期 |
| 404 | NOT_FOUND | token 有效但用戶已被刪除 |

---

## 2. 商品瀏覽（Products）

### GET /api/products — 商品列表

**行為描述**：
- 公開端點，無需認證
- 支援分頁，依 `created_at DESC` 排序（最新商品在前）
- `page` 最小值被 clamp 到 1；`limit` 最小值 1、最大值 100

**查詢參數**：

| 參數 | 型別 | 預設值 | 說明 |
|------|------|--------|------|
| page | integer | 1 | 頁碼 |
| limit | integer | 10 | 每頁筆數（最大 100） |

**成功回應**（200）：

```json
{
  "data": {
    "products": [
      {
        "id": "...", "name": "...", "description": "...",
        "price": 1680, "stock": 30, "image_url": "...",
        "created_at": "...", "updated_at": "..."
      }
    ],
    "pagination": { "total": 8, "page": 1, "limit": 10, "totalPages": 1 }
  },
  "error": null,
  "message": "成功"
}
```

---

### GET /api/products/:id — 商品詳情

**行為描述**：
- 公開端點
- 以 UUID 查詢單一商品

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 404 | NOT_FOUND | 商品 ID 不存在 |

---

## 3. 購物車（Cart）

> **關鍵設計**：購物車支援**雙模式認證**。未登入訪客使用 `X-Session-Id` header，登入用戶使用 JWT。兩種模式下的購物車資料完全隔離（分別以 `session_id` 或 `user_id` 識別），目前**不支援登入後自動合併**訪客購物車。

### GET /api/cart — 查看購物車

**行為描述**：
- 依認證模式（JWT → user_id / Session → session_id）查詢 cart_items
- JOIN products 取得商品最新名稱、單價、庫存、圖片
- `total` 為所有 `price * quantity` 的加總

**成功回應**（200）：

```json
{
  "data": {
    "items": [
      {
        "id": "...", "product_id": "...", "quantity": 2,
        "product": { "name": "...", "price": 1680, "stock": 30, "image_url": "..." }
      }
    ],
    "total": 3360
  },
  "error": null,
  "message": "成功"
}
```

---

### POST /api/cart — 加入商品

**行為描述**：
- 若該商品已在購物車中，**累加數量**（不新增第二筆記錄）
- 新增或累加前皆檢查庫存，`已有數量 + 要加入數量 > stock` 則拒絕
- `quantity` 預設值為 1，必須為正整數

**請求 Body**：

| 欄位 | 型別 | 必填 | 說明 |
|------|------|------|------|
| productId | string | ✅ | 商品 UUID |
| quantity | integer | ❌ | 數量，預設 1，最小 1 |

**成功回應**（200）：回傳 `{ id, product_id, quantity }`（累加後的最終數量）

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 400 | VALIDATION_ERROR | productId 缺失或 quantity 不是正整數 |
| 400 | STOCK_INSUFFICIENT | 加入後數量超過庫存 |
| 401 | UNAUTHORIZED | 無 JWT token 且無 X-Session-Id |
| 404 | NOT_FOUND | 商品 ID 不存在 |

---

### PATCH /api/cart/:itemId — 修改數量

**行為描述**：
- 以 itemId 查詢，確認所有者（user_id 或 session_id 必須吻合）
- 直接設定新數量（非累加），需先檢查庫存

**請求 Body**：`{ quantity: integer }`（必填，最小 1）

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 400 | VALIDATION_ERROR | quantity 不是正整數 |
| 400 | STOCK_INSUFFICIENT | 新數量超過庫存 |
| 404 | NOT_FOUND | 購物車項目不存在或不屬於當前用戶/session |

---

### DELETE /api/cart/:itemId — 移除商品

**行為描述**：
- 確認所有者後刪除單筆 cart_items 記錄

**成功回應**（200）：`{ data: null, error: null, message: '已從購物車移除' }`

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 404 | NOT_FOUND | 項目不存在或所有者不符 |

---

## 4. 訂單（Orders）

> **關鍵限制**：訂單功能**僅支援 JWT 認證**，不支援 session 模式。未登入用戶無法下單。

### POST /api/orders — 從購物車建立訂單

**行為描述**：
- 取出 `user_id` 對應的所有 cart_items（session 購物車的商品**不會**被帶入）
- 驗證收件資訊齊全後，再次確認每件商品的庫存足夠
- 使用 `better-sqlite3` transaction 確保原子性：建立訂單 → 建立 order_items（快照商品資訊）→ 扣減各商品庫存 → 清空 cart_items
- 訂單編號格式：`ORD-YYYYMMDD-XXXXX`（XXXXX 為 UUID v4 前 5 碼大寫）
- 初始狀態為 `pending`

**請求 Body（必填）**：

| 欄位 | 型別 | 限制 |
|------|------|------|
| recipientName | string | 非空 |
| recipientEmail | string | 有效 email 格式 |
| recipientAddress | string | 非空 |

**成功回應**（201）：

```json
{
  "data": {
    "id": "...", "order_no": "ORD-20260616-A1B2C",
    "total_amount": 1680, "status": "pending",
    "items": [
      { "product_name": "粉色玫瑰花束", "product_price": 1680, "quantity": 1 }
    ],
    "created_at": "..."
  },
  "error": null,
  "message": "訂單建立成功"
}
```

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 400 | VALIDATION_ERROR | 收件資訊缺失或 email 格式錯誤 |
| 400 | CART_EMPTY | 用戶購物車為空 |
| 400 | STOCK_INSUFFICIENT | 某商品庫存在建立訂單前已不足 |
| 401 | UNAUTHORIZED | 無 JWT |

---

### GET /api/orders — 我的訂單列表

**行為描述**：
- 回傳當前登入用戶的所有訂單，依 `created_at DESC` 排序
- 僅回傳訂單主記錄（不含 items）

**成功回應**（200）：`{ data: { orders: [...] } }`

---

### GET /api/orders/:id — 訂單詳情

**行為描述**：
- 查詢條件包含 `user_id` 確保只能看自己的訂單
- 回傳完整訂單資料，含 order_items 列表

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 404 | NOT_FOUND | 訂單不存在，或屬於其他用戶 |

---

### PATCH /api/orders/:id/pay — 模擬付款（已由 ECPay 取代）

**行為描述**：
- 此端點為早期模擬用途，前台已改為 ECPay 真實金流，端點仍保留供測試使用
- 只允許對自己的 `pending` 訂單執行
- `action: 'success'` → 狀態更新為 `paid`
- `action: 'fail'` → 狀態更新為 `failed`
- 狀態一旦更新（paid 或 failed），無法再次付款（保護 idempotency）

**請求 Body**：`{ action: 'success' | 'fail' }`

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 400 | VALIDATION_ERROR | action 不是 success 或 fail |
| 400 | INVALID_STATUS | 訂單狀態不是 pending |
| 404 | NOT_FOUND | 訂單不存在或屬於他人 |

---

## 9. ECPay 真實金流串接

> 採用 ECPay AIO（全方位金流）信用卡付款方案。
>
> **本地端限制**：專案運行於 localhost，ECPay 的 ReturnURL（Server-to-Server Notify）無法到達本機。付款驗證改由 `/ecpay/result` 收到瀏覽器 redirect 後，主動呼叫 ECPay `QueryTradeInfo` API 查詢交易狀態。

### POST /api/orders/:id/ecpay/checkout — 產生 ECPay 付款參數

**行為描述**：
- 需 JWT 認證，且訂單必須屬於當前用戶、狀態為 `pending`
- 生成 `ecpay_merchant_trade_no`（格式：`EC` + Unix timestamp 毫秒，最長 20 字元），寫入 `orders.ecpay_merchant_trade_no`
- 從 `order_items` 組合 `ItemName`（多項以 `#` 分隔，超過 200 字元則截斷）
- 使用 SHA256 計算 `CheckMacValue`（依 ECPay URL Encode 規則：`encodeURIComponent` → `%20→+` → `~→%7e` → `'→%27` → 全部小寫 → `.NET 7 個字元還原`）
- 回傳 JSON 供前端動態建立 form 並 submit，**不直接輸出 HTML**（避免 CSP 問題）

**成功回應**（200）：

```json
{
  "data": {
    "checkoutUrl": "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5",
    "params": {
      "MerchantID": "3002607",
      "MerchantTradeNo": "EC1750000000000",
      "MerchantTradeDate": "2026/06/16 12:00:00",
      "PaymentType": "aio",
      "TotalAmount": 1680,
      "TradeDesc": "花卉電商結帳",
      "ItemName": "粉色玫瑰花束 x1",
      "ReturnURL": "http://localhost:3000/ecpay/return",
      "OrderResultURL": "http://localhost:3000/ecpay/result",
      "ClientBackURL": "http://localhost:3000/orders/<id>?payment=cancel",
      "ChoosePayment": "Credit",
      "EncryptType": 1,
      "CheckMacValue": "..."
    }
  },
  "error": null,
  "message": "成功"
}
```

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 401 | UNAUTHORIZED | 無 JWT 或 token 無效 |
| 400 | INVALID_STATUS | 訂單狀態不是 pending |
| 404 | NOT_FOUND | 訂單不存在或屬於他人 |

---

### POST /ecpay/result — OrderResultURL（付款結果接收）

**行為描述**：
- 公開端點，由 ECPay 付款完成後將**使用者瀏覽器** redirect（Form POST）至此
- 從 `req.body.MerchantTradeNo` 反查 `orders.ecpay_merchant_trade_no` 取得訂單
- 主動呼叫 ECPay `QueryTradeInfo/V5` API 查詢 `TradeStatus`（而非信任 redirect 帶來的參數）
  - `TradeStatus === '1'` → 訂單更新為 `paid`，redirect 到 `/orders/:id?payment=success`
  - 其他 → 訂單更新為 `failed`，redirect 到 `/orders/:id?payment=failed`
- 若 QueryTradeInfo 呼叫失敗（網路問題），同樣標記 `failed` 並 redirect

> **安全設計**：以主動查詢取代信任 redirect 參數，防止惡意偽造付款結果。

---

### POST /ecpay/return — ReturnURL（Server-to-Server placeholder）

**行為描述**：
- 公開端點，為 ECPay Server-to-Server 通知的接收點
- 在 localhost 環境 ECPay 無法實際呼叫到此端點（靜默失敗後重試最多 4 次/天）
- 收到請求後以 timing-safe 方式驗證 `CheckMacValue`（SHA256）
- 若驗證通過且 `RtnCode === '1'`，將對應訂單更新為 `paid`
- **一律回應純文字 `1|OK`**（HTTP 200），格式錯誤會導致 ECPay 重試

---

### 前台付款流程（order-detail.js）

訂單詳情頁的「前往 ECPay 付款」按鈕觸發 `payWithEcpay()`：

1. 呼叫 `POST /api/orders/:id/ecpay/checkout`（帶 JWT）
2. 從回應的 `data.params` 動態建立隱藏 `<form>`，`action` 設為 `data.checkoutUrl`
3. `form.submit()` → 瀏覽器跳轉至 ECPay 付款頁
4. 使用者付款完成 → 瀏覽器 redirect 至 `/ecpay/result` → 更新訂單狀態 → 顯示結果訊息

**測試資訊（staging 環境）**：

| 欄位 | 值 |
|------|---|
| 信用卡號 | `4311-9522-2222-2222` |
| 有效期限 | 任意未來日期 |
| CVV | 任意 3 碼 |
| 3DS 驗證碼 | `1234` |

---

## 5. 後台商品管理（Admin Products）

> 所有端點需同時滿足：JWT Bearer Token + role === 'admin'。

### GET /api/admin/products — 後台商品列表

**行為描述**：
- 與前台 GET /api/products 相同的分頁邏輯
- 差異：需要 admin 權限

**查詢參數**：`page`（預設 1）、`limit`（預設 10，最大 100）

---

### POST /api/admin/products — 新增商品

**必填欄位**：

| 欄位 | 型別 | 限制 |
|------|------|------|
| name | string | 必填，非空 |
| price | integer | 必填，正整數（> 0） |
| stock | integer | 必填，非負整數（>= 0） |

**選填欄位**：`description`（string）、`image_url`（string）

**成功回應**（201）：回傳完整商品物件

---

### PUT /api/admin/products/:id — 編輯商品

**行為描述**：
- 所有欄位皆為選填，僅更新有提供的欄位（Partial Update）
- 若提供 `name`，不可為空字串
- 若提供 `price`，必須為正整數
- 若提供 `stock`，必須為非負整數
- 自動更新 `updated_at` 為 `datetime('now')`

---

### DELETE /api/admin/products/:id — 刪除商品

**行為描述**：
- 刪除前先查詢是否有 `status = 'pending'` 的訂單關聯此商品
- 若有未完成訂單，回 409 CONFLICT 拒絕刪除（保護訂單資料完整性）
- 無待辦訂單時直接刪除（已完成/失敗的訂單 order_items 中的 product_id 會成為孤立 ID，但商品名稱快照已保存）

**錯誤碼**：

| HTTP | error | 情境 |
|------|-------|------|
| 404 | NOT_FOUND | 商品不存在 |
| 409 | CONFLICT | 存在 pending 狀態訂單引用此商品 |

---

## 6. 後台訂單管理（Admin Orders）

### GET /api/admin/orders — 後台訂單列表

**行為描述**：
- 可選用 `status` 過濾（只接受 `pending`、`paid`、`failed`，其他值被忽略）
- 支援分頁（同商品列表邏輯）
- 回傳所有用戶的訂單（不限當前用戶）

**查詢參數**：

| 參數 | 型別 | 預設值 | 說明 |
|------|------|--------|------|
| page | integer | 1 | 頁碼 |
| limit | integer | 10 | 每頁筆數 |
| status | string | — | 過濾狀態（pending/paid/failed） |

---

### GET /api/admin/orders/:id — 後台訂單詳情

**行為描述**：
- 比一般用戶的訂單詳情多回傳 `user` 物件（`{ name, email }`）
- 若下單用戶已被刪除，`user` 欄位為 `null`

---

## 7. 前台頁面（EJS）

| 路由 | 模板 | 前端 JS | 說明 |
|------|------|---------|------|
| GET / | pages/index.ejs | index.js | 首頁商品列表 |
| GET /products/:id | pages/product-detail.ejs | product-detail.js | 商品詳情 |
| GET /cart | pages/cart.ejs | cart.js | 購物車 |
| GET /checkout | pages/checkout.ejs | checkout.js | 結帳填寫收件資訊 |
| GET /login | pages/login.ejs | login.js | 登入/註冊（切換頁籤） |
| GET /orders | pages/orders.ejs | orders.js | 我的訂單列表 |
| GET /orders/:id | pages/order-detail.ejs | order-detail.js | 訂單詳情（?payment=success/fail 顯示結果） |

---

## 8. 後台頁面（EJS）

| 路由 | 模板 | 前端 JS | 說明 |
|------|------|---------|------|
| GET /admin/products | pages/admin/products.ejs | admin-products.js | 商品 CRUD 管理 |
| GET /admin/orders | pages/admin/orders.ejs | admin-orders.js | 訂單列表（含狀態過濾） |

---

## 待開發功能

### 登入後訪客購物車合併

- 目前訪客（session）購物車與登入用戶購物車完全獨立
- 可在登入成功後將 session 購物車合併到 user 購物車（需新增 merge API 或在前端 login.js 觸發）
