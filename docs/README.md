# 花卉電商網站後端

花卉電商平台的完整後端實作，提供前台購物、後台管理的 REST API，並包含 EJS 伺服器端渲染頁面。

## 技術棧

| 分類 | 技術 |
|------|------|
| 執行環境 | Node.js |
| Web 框架 | Express ~4.16 |
| 資料庫 | SQLite（better-sqlite3 ^12.8） |
| 認證 | JWT（jsonwebtoken ^9.0，HS256，7 天效期） |
| 密碼雜湊 | bcrypt ^6.0 |
| 模板引擎 | EJS ^5.0 |
| CSS 框架 | TailwindCSS ^4.2 |
| 測試框架 | Vitest ^2.1 + Supertest ^7.2 |
| API 文件 | swagger-jsdoc ^6.2（JSDoc 格式） |
| UUID | uuid ^11.1 |

## 快速開始

```bash
# 1. 安裝相依套件
npm install

# 2. 複製環境變數範本並填入值
cp .env.example .env
# 編輯 .env，至少設定 JWT_SECRET

# 3. 啟動（自動初始化 SQLite DB 並植入種子資料）
npm start
# 伺服器預設監聽 http://localhost:3001

# 或開發模式（分兩個 terminal 執行）
npm run dev:server   # terminal 1：啟動 API server
npm run dev:css      # terminal 2：監看並編譯 CSS
```

> **注意**：首次啟動時會自動建立 `database.sqlite`、所有資料表，並植入 1 個管理員帳號與 8 件花卉商品。

## 預設種子帳號

| 角色 | Email | 密碼 |
|------|-------|------|
| Admin | admin@hexschool.com | 12345678 |

可透過 `.env` 的 `ADMIN_EMAIL` / `ADMIN_PASSWORD` 覆蓋預設值（僅在帳號不存在時有效）。

## 常用指令

| 指令 | 說明 |
|------|------|
| `npm start` | 編譯 CSS 後啟動 server |
| `npm run dev:server` | 僅啟動 server（不編譯 CSS） |
| `npm run dev:css` | 監看模式編譯 TailwindCSS |
| `npm run css:build` | 一次性最小化編譯 CSS |
| `npm test` | 執行全部測試 |
| `npm run openapi` | 掃描 JSDoc 產生 `openapi.json` |

## 文件索引

| 文件 | 內容 |
|------|------|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | 目錄結構、啟動流程、API 路由總覽、認證機制、資料庫 Schema |
| [DEVELOPMENT.md](./DEVELOPMENT.md) | 命名規則、新增 API/Middleware/DB 的步驟、環境變數表、JSDoc 格式 |
| [FEATURES.md](./FEATURES.md) | 功能清單、行為描述、業務邏輯、錯誤碼 |
| [TESTING.md](./TESTING.md) | 測試執行順序、輔助函式說明、撰寫新測試的步驟 |
| [CHANGELOG.md](./CHANGELOG.md) | 更新日誌 |
