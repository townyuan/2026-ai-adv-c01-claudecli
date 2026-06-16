# CLAUDE.md

## 專案概述

花卉電商網站後端 — Node.js + Express + SQLite (better-sqlite3)，提供完整的會員、商品、購物車、訂單 REST API，並附帶 EJS 伺服器端渲染的前台與後台管理頁面。

## 常用指令

```bash
# 啟動（先編譯 CSS，再啟動 server）
npm start

# 開發模式（僅啟動 server，不編譯 CSS）
npm run dev:server

# 開發模式（僅監看並編譯 TailwindCSS）
npm run dev:css

# 執行測試
npm test

# 產生 OpenAPI 規格檔（輸出 openapi.json）
npm run openapi
```

## 關鍵規則

- **統一回應格式**：所有 API 回應必須為 `{ data, error, message }` 結構，error 成功時為 `null`
- **購物車雙模式認證**：`/api/cart` 路由接受 JWT Bearer Token 或 `X-Session-Id` header 擇一，未登入訪客使用 Session ID 操作購物車
- **建立訂單必須登入**：`/api/orders` 路由只接受 JWT，不支援 Session 模式；訂單建立在 transaction 中完成（含扣庫存、清購物車）
- **管理員路由雙層保護**：`/api/admin/*` 路由同時套用 `authMiddleware`（JWT）與 `adminMiddleware`（role === 'admin'）
- **功能開發使用 `docs/plans/` 記錄計畫；完成後移至 `docs/plans/archive/`**

## 詳細文件

- [./docs/README.md](./docs/README.md) — 項目介紹與快速開始
- [./docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — 架構、目錄結構、資料流
- [./docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md) — 開發規範、命名規則
- [./docs/FEATURES.md](./docs/FEATURES.md) — 功能列表與完成狀態
- [./docs/TESTING.md](./docs/TESTING.md) — 測試規範與指南
- [./docs/CHANGELOG.md](./docs/CHANGELOG.md) — 更新日誌
