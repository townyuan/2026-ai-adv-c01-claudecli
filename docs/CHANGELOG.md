# CHANGELOG.md

## [1.0.0] — 2026-06-16

### 新增

- **會員認證系統**：註冊（POST /api/auth/register）、登入（POST /api/auth/login）、個人資料查詢（GET /api/auth/profile）
- **JWT 認證**：HS256 簽名，7 天效期；`authMiddleware` 驗證並注入 `req.user`
- **商品瀏覽 API**：商品列表（分頁）、商品詳情（公開無需認證）
- **購物車 API（雙模式認證）**：支援 JWT 登入用戶及 `X-Session-Id` 訪客；商品累加邏輯；庫存即時驗證
- **訂單 API**：從購物車建立訂單（transaction 確保原子性）、我的訂單列表與詳情、模擬付款端點
- **後台商品管理**：CRUD 全功能，刪除前檢查 pending 訂單防護
- **後台訂單管理**：列表（含 status 過濾）、詳情（含用戶資訊）
- **EJS 前台頁面**：首頁、商品詳情、購物車、結帳、登入/註冊、我的訂單、訂單詳情（7 頁）
- **EJS 後台頁面**：商品管理、訂單管理（2 頁）
- **TailwindCSS 4.x**：前後台樣式
- **SQLite 資料庫**：WAL 模式，5 張資料表（users、products、cart_items、orders、order_items），含種子資料（8 件花卉商品 + 1 個管理員帳號）
- **Vitest + Supertest 測試套件**：6 個測試檔，涵蓋全部 API 路由，固定執行順序
- **swagger-jsdoc**：JSDoc 格式 OpenAPI 3.0.3 標注，`npm run openapi` 可輸出 `openapi.json`
