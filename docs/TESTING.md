# TESTING.md — 測試規範與指南

## 測試技術棧

- **框架**：[Vitest](https://vitest.dev/) ^2.1（相容 Jest API）
- **HTTP 測試**：[Supertest](https://github.com/ladjs/supertest) ^7.2
- **測試資料庫**：`database.sqlite`（與開發共用同一個 SQLite 檔案）

## 測試檔案總覽

| 檔案 | 描述 | 測試重點 |
|------|------|---------|
| `tests/setup.js` | 輔助函式（非測試檔） | `getAdminToken`、`registerUser` |
| `tests/auth.test.js` | 會員認證 API | 註冊/登入成功與失敗、取得 profile |
| `tests/products.test.js` | 商品瀏覽 API | 列表、分頁、詳情、404 |
| `tests/cart.test.js` | 購物車 API | guest 模式、登入模式、CRUD、404 |
| `tests/orders.test.js` | 訂單 API | 建立、空購物車、無認證、列表、詳情、404 |
| `tests/adminProducts.test.js` | 後台商品管理 | CRUD、一般用戶 403、無 token 401 |
| `tests/adminOrders.test.js` | 後台訂單管理 | 列表、狀態過濾、詳情、一般用戶 403 |

## 執行測試

```bash
# 執行全部測試（依固定順序）
npm test

# 執行單一測試檔
npx vitest run tests/auth.test.js

# 監看模式（儲存時重跑）
npx vitest
```

## 測試執行順序與依賴關係

Vitest 設定（`vitest.config.js`）中關閉了檔案並行（`fileParallelism: false`），並固定執行順序：

```
1. auth.test.js         ← 無依賴，但需要種子 admin 帳號
2. products.test.js     ← 需要種子商品資料
3. cart.test.js         ← 需要種子商品 ID（從 GET /api/products 取得）
4. orders.test.js       ← 需要商品 ID + 建立用戶 + 加入購物車
5. adminProducts.test.js ← 需要 admin token（從種子 admin 登入取得）
6. adminOrders.test.js  ← 需要 admin token + 先建立一筆訂單
```

> **關鍵**：測試共用同一個 SQLite 資料庫，不使用 in-memory DB，因此測試順序與狀態會互相影響。`orders.test.js` 中的「空購物車」測試依賴前一個測試已建立訂單並清空購物車。

## 輔助函式說明（tests/setup.js）

### `getAdminToken()`

```js
async function getAdminToken()
```

呼叫 `POST /api/auth/login` 登入種子管理員帳號（`admin@hexschool.com` / `12345678`），回傳 JWT token。

**使用時機**：所有需要 admin 權限的測試 `beforeAll` 中呼叫。

### `registerUser(overrides)`

```js
async function registerUser(overrides = {})
// 回傳 { token, user }
```

自動產生唯一 email（含時間戳與隨機字串避免衝突），呼叫 `POST /api/auth/register` 建立新用戶，回傳 `{ token, user }`。

**參數**（選用）：

| 欄位 | 說明 |
|------|------|
| email | 自訂 email（預設自動產生） |
| password | 自訂密碼（預設 `password123`） |
| name | 自訂名稱（預設 `測試使用者`） |

**使用時機**：需要新用戶 token 的測試中，避免手動構造 POST 請求。

## 撰寫新測試的步驟

1. **選擇測試檔案**：依功能模組找到對應測試檔，或新建一個
2. **若需要新建**：在 `vitest.config.js` 的 `sequence.files` 陣列中加入，並維持合理的依賴順序
3. **使用輔助函式**：
   ```js
   const { app, request, getAdminToken, registerUser } = require('./setup');
   ```
4. **結構範本**：

   ```js
   describe('功能名稱 API', () => {
     let token;
     let resourceId;

     beforeAll(async () => {
       const { token: t } = await registerUser();
       token = t;
     });

     it('should 描述預期行為', async () => {
       const res = await request(app)
         .post('/api/something')
         .set('Authorization', `Bearer ${token}`)
         .send({ key: 'value' });

       expect(res.status).toBe(201);
       expect(res.body).toHaveProperty('data');
       expect(res.body).toHaveProperty('error', null);
       expect(res.body.data).toHaveProperty('id');

       resourceId = res.body.data.id;
     });
   });
   ```

5. **回應格式驗證**：每個成功測試都應驗證 `{ data, error: null, message }` 三個欄位；失敗測試應驗證 `data: null` 與 `error` 非 null

## 常見陷阱

### 1. bcrypt 速度慢造成 timeout

測試環境（`NODE_ENV === 'test'`）已自動將 bcrypt salt rounds 降為 1（見 `src/database.js` seedAdminUser）。若測試仍 timeout，可在 `vitest.config.js` 增加 `hookTimeout`（目前已設 10000ms）。

### 2. 測試污染 SQLite 資料

所有測試寫入的資料都會留在 `database.sqlite`。重跑測試前若資料有問題，可刪除 `database.sqlite` 讓應用重建。`registerUser()` 使用唯一 email（含時間戳）確保每次測試不衝突。

### 3. 訂單測試的 cart 狀態依賴

`orders.test.js` 中的「空購物車」測試，**依賴前一個「建立訂單」測試已執行並清空購物車**。若單獨跑此測試案例，購物車可能仍有商品，導致測試失敗。

### 4. Guest 購物車與登入購物車隔離

`cart.test.js` 中 guest 模式使用固定 `sessionId`（`'test-session-' + Date.now()`），登入模式使用 `registerUser()` 的 token。兩者操作的是完全不同的購物車記錄，不可混用。

### 5. Admin 路由需要 role === 'admin'

`registerUser()` 建立的用戶 role 為 `user`，無法存取 `/api/admin/*`。測試 admin 功能必須使用 `getAdminToken()`。

### 6. `vitest.config.js` 使用 ES Module

`vitest.config.js` 使用 `import { defineConfig }` 語法，其他所有 JS 檔案（包含測試檔）使用 `require()`。不要在測試檔中使用 `import`。
