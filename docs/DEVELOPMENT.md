# DEVELOPMENT.md — 開發規範

## 命名規則對照表

| 分類 | 規則 | 範例 |
|------|------|------|
| 路由檔案 | camelCase + `Routes` 後綴 | `authRoutes.js`、`adminProductRoutes.js` |
| Middleware 檔案 | camelCase + `Middleware` 後綴 | `authMiddleware.js`、`sessionMiddleware.js` |
| 資料庫欄位 | snake_case | `user_id`、`product_name`、`created_at` |
| 請求 Body 欄位（用戶端） | camelCase | `productId`、`recipientName`、`recipientEmail` |
| 回應欄位（JSON） | snake_case（直接來自 DB 欄位） | `order_no`、`total_amount` |
| 錯誤碼（`error` 欄位） | SCREAMING_SNAKE_CASE | `VALIDATION_ERROR`、`NOT_FOUND`、`STOCK_INSUFFICIENT` |
| EJS 模板（頁面） | kebab-case | `product-detail.ejs`、`order-detail.ejs` |
| 前端 JS 頁面腳本 | kebab-case，置於 `public/js/pages/` | `admin-products.js`、`order-detail.js` |
| UUID | 使用 `uuid` 套件的 `uuidv4()` | `const id = uuidv4()` |

> **注意**：請求 Body 使用 camelCase（如 `productId`），但資料庫及 JSON 回應使用 snake_case（如 `product_id`）。此慣例已在整個 codebase 一致執行，新增 API 時需遵守。

## 模組系統

本專案使用 **CommonJS**（`require` / `module.exports`），不使用 ES Module（`import` / `export`）。`vitest.config.js` 使用 ES Module 語法，但這是 Vitest 設定檔的特殊情況。

## 新增 API 端點的步驟

1. **確認所屬路由檔案**：根據功能分類找到對應的 `src/routes/*.js`
2. **撰寫 JSDoc OpenAPI 標注**：在 handler 上方以 `/** @openapi ... */` 格式標注，swagger-jsdoc 會自動掃描
3. **實作路由 handler**：
   - 驗證請求參數（body / query / params）
   - 業務邏輯（DB 查詢）
   - 回傳統一格式 `{ data, error, message }`
4. **若需要新 middleware**：建立 `src/middleware/yourMiddleware.js`，在對應路由 `router.use()` 或個別路由上套用
5. **在 `app.js` 掛載**（若是全新路由前綴）：`app.use('/api/new-prefix', require('./src/routes/newRoutes'))`
6. **撰寫測試**：在 `tests/` 新增或擴充對應測試檔

## 新增 Middleware 的步驟

1. 建立 `src/middleware/yourMiddleware.js`，匯出函式
2. 若為全域 middleware（如 sessionMiddleware），在 `app.js` 中 `app.use(yourMiddleware)` 掛載
3. 若為路由層級，在路由檔案頂部 `router.use(yourMiddleware)` 或個別路由參數套用

```js
// 全域（app.js）
app.use(sessionMiddleware);

// 路由層級（routes 檔案）
router.use(authMiddleware, adminMiddleware);

// 個別端點
router.get('/profile', authMiddleware, handler);
```

## 新增資料表的步驟

1. 在 `src/database.js` 的 `initializeDatabase()` 函式中，在 `db.exec(` 模板字串內追加 `CREATE TABLE IF NOT EXISTS` 語句
2. 若需要種子資料，在同檔案新增 `seedXxx()` 函式並在 `initializeDatabase()` 末尾呼叫
3. SQLite 無原生 migration 系統；資料表一旦建立不會自動 ALTER。若需新增欄位，需手動刪除 `database.sqlite` 重建，或撰寫 `db.exec('ALTER TABLE ...')` 並在版本判斷後執行

## 環境變數表

| 變數 | 用途 | 必要性 | 預設值 |
|------|------|--------|--------|
| `JWT_SECRET` | JWT 簽名金鑰 | **必要**（未設定則啟動失敗） | — |
| `PORT` | HTTP server 監聽埠 | 選用 | `3001` |
| `BASE_URL` | 伺服器基礎 URL（OpenAPI spec 用） | 選用 | `http://localhost:3001` |
| `FRONTEND_URL` | CORS 允許的前端 origin | 選用 | `http://localhost:3001` |
| `ADMIN_EMAIL` | 種子管理員帳號 email | 選用 | `admin@hexschool.com` |
| `ADMIN_PASSWORD` | 種子管理員密碼 | 選用 | `12345678` |
| `ECPAY_MERCHANT_ID` | ECPay 特店編號 | 選用（金流功能未實作） | `3002607` |
| `ECPAY_HASH_KEY` | ECPay Hash Key | 選用 | `pwFHCqoQZGmho4w6` |
| `ECPAY_HASH_IV` | ECPay Hash IV | 選用 | `EkRm7iFT261dpevs` |
| `ECPAY_ENV` | ECPay 環境（staging/production） | 選用 | `staging` |
| `NODE_ENV` | 執行環境 | 選用 | — |

> **特殊行為**：`NODE_ENV === 'test'` 時，`seedAdminUser()` 使用 bcrypt salt rounds = 1（加快測試速度）。正式環境固定使用 10。

## JSDoc OpenAPI 標注格式

所有 API 路由在 handler 前需加上 OpenAPI 3.0.3 格式的 JSDoc 標注，供 `npm run openapi` 掃描產生 `openapi.json`。

**格式範例**（GET 帶 path param）：

```js
/**
 * @openapi
 * /api/products/{id}:
 *   get:
 *     summary: 取得商品詳情
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                 error:
 *                   type: string
 *                   nullable: true
 *                 message:
 *                   type: string
 *       404:
 *         description: 商品不存在
 */
router.get('/:id', (req, res) => { ... });
```

**需要認證的端點**需加上 `security`：

```yaml
security:
  - bearerAuth: []          # JWT
  - sessionId: []           # X-Session-Id（購物車用）
```

`securitySchemes` 定義在 `swagger-config.js`，掃描路徑設定為 `./src/routes/*.js`。

## 計畫歸檔流程

1. **計畫檔案命名格式**：`YYYY-MM-DD-<feature-name>.md`（例如 `2026-06-16-ecpay-integration.md`）
2. **計畫文件結構**：
   ```markdown
   # YYYY-MM-DD — 功能名稱

   ## User Story
   作為 <角色>，我希望 <行為>，以便 <目的>。

   ## Spec
   - 詳細規格列點

   ## Tasks
   - [ ] 任務 1
   - [ ] 任務 2
   ```
3. **進行中**：計畫文件置於 `docs/plans/`
4. **功能完成後**：移至 `docs/plans/archive/`
5. **同步更新**：
   - `docs/FEATURES.md`：將對應功能狀態改為 ✅，補充行為描述
   - `docs/CHANGELOG.md`：新增版本條目
