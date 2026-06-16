# ECPay 綠界金流串接計畫

## Context

花卉電商目前有完整的商品 / 購物車 / 訂單流程，但付款僅為模擬按鈕。本計畫將串接 ECPay AIO（全方位金流）信用卡付款。

**關鍵限制**：專案僅在本地端運行，ECPay 的 ReturnURL（Server-to-Server Notify）無法到達 localhost，因此：
- `ReturnURL` 設為本機 URL（ECPay 呼叫失敗後靜默重試，不影響流程）
- `OrderResultURL`（瀏覽器 redirect）可到達本機，作為付款完成的入口
- `/ecpay/result` 收到 redirect 後主動呼叫 `QueryTradeInfo` API 驗證付款狀態

## 付款流程

```
使用者 → 結帳 → POST /api/orders（建立訂單） → 訂單詳情頁
訂單詳情頁 → 點擊「前往 ECPay 付款」
  → POST /api/orders/:id/ecpay/checkout（JWT 驗證）
  → 後端計算 CheckMacValue，回傳 { checkoutUrl, params }
  → 前端動態建立 form，submit 到 ECPay 付款頁
ECPay 付款頁 → 使用者付款
  → 瀏覽器 redirect POST 到 /ecpay/result（OrderResultURL）
  → 後端呼叫 QueryTradeInfo 驗證 TradeStatus
  → 更新 orders.status（paid / failed）
  → redirect 到 /orders/:id?payment=success（或 failed）
```

## 測試帳號（staging）

| 欄位 | 值 |
|------|---|
| MerchantID | `3002607` |
| HashKey | `pwFHCqoQZGmho4w6` |
| HashIV | `EkRm7iFT261dpevs` |
| 測試信用卡 | `4311-9522-2222-2222` |
| 3DS 驗證碼 | `1234` |

## 新增檔案

- `src/ecpay.js` — ECPay 工具函式（CheckMacValue、QueryTradeInfo、日期格式）
- `src/routes/ecpayRoutes.js` — 三個路由：checkout API、OrderResultURL handler、ReturnURL placeholder

## 修改檔案

- `src/database.js` — 新增 `ecpay_merchant_trade_no` 欄位遷移
- `app.js` — 註冊 ECPay 路由
- `views/pages/order-detail.ejs` — 改為「前往 ECPay 付款」按鈕
- `public/js/pages/order-detail.js` — 新增 payWithEcpay()，動態建立表單提交至 ECPay
