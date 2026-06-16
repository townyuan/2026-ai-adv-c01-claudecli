const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const db = require('../database');
const {
  MERCHANT_ID,
  CHECKOUT_URL,
  generateCheckMacValue,
  verifyCheckMacValue,
  getMerchantTradeDate,
  queryTradeInfo,
} = require('../ecpay');

const router = express.Router();

const PORT = process.env.PORT || 3001;
const SERVER_BASE = process.env.SERVER_BASE || `http://localhost:${PORT}`;

// 產生 ECPay AIO 表單參數，回傳 JSON 供前端動態建立 form 並 submit
router.post('/api/orders/:id/ecpay/checkout', authMiddleware, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.userId);

  if (!order) {
    return res.status(404).json({ data: null, error: 'NOT_FOUND', message: '訂單不存在' });
  }

  if (order.status !== 'pending') {
    return res.status(400).json({ data: null, error: 'INVALID_STATUS', message: '訂單狀態不是 pending，無法付款' });
  }

  // MerchantTradeNo 最長 20 字元，僅英數字
  const merchantTradeNo = ('EC' + Date.now()).slice(0, 20);

  db.prepare('UPDATE orders SET ecpay_merchant_trade_no = ? WHERE id = ?')
    .run(merchantTradeNo, order.id);

  // ItemName 最長 200 字元，多項以 # 分隔
  const items = db.prepare('SELECT product_name, quantity FROM order_items WHERE order_id = ?')
    .all(order.id);
  let itemName = items.map(i => `${i.product_name} x${i.quantity}`).join('#');
  if (itemName.length > 200) itemName = itemName.substring(0, 200);

  const params = {
    MerchantID: MERCHANT_ID,
    MerchantTradeNo: merchantTradeNo,
    MerchantTradeDate: getMerchantTradeDate(),
    PaymentType: 'aio',
    TotalAmount: order.total_amount,
    TradeDesc: '花卉電商結帳',
    ItemName: itemName,
    ReturnURL: `${SERVER_BASE}/ecpay/return`,
    OrderResultURL: `${SERVER_BASE}/ecpay/result`,
    ClientBackURL: `${SERVER_BASE}/orders/${order.id}?payment=cancel`,
    ChoosePayment: 'Credit',
    EncryptType: 1,
  };

  params.CheckMacValue = generateCheckMacValue(params);

  res.json({
    data: { checkoutUrl: CHECKOUT_URL, params },
    error: null,
    message: '成功',
  });
});

// OrderResultURL：ECPay 付款後瀏覽器 redirect 的 Form POST
// 本機無法接收 ReturnURL（server-to-server），改由此處主動呼叫 QueryTradeInfo 驗證
router.post('/ecpay/result', async (req, res) => {
  const { MerchantTradeNo } = req.body;

  if (!MerchantTradeNo) {
    return res.redirect('/');
  }

  const order = db.prepare('SELECT * FROM orders WHERE ecpay_merchant_trade_no = ?')
    .get(MerchantTradeNo);

  if (!order) {
    return res.redirect('/');
  }

  try {
    const tradeInfo = await queryTradeInfo(MerchantTradeNo);

    if (tradeInfo.TradeStatus === '1') {
      if (order.status === 'pending') {
        db.prepare('UPDATE orders SET status = ? WHERE id = ?').run('paid', order.id);
      }
      return res.redirect(`/orders/${order.id}?payment=success`);
    } else {
      if (order.status === 'pending') {
        db.prepare('UPDATE orders SET status = ? WHERE id = ?').run('failed', order.id);
      }
      return res.redirect(`/orders/${order.id}?payment=failed`);
    }
  } catch (err) {
    console.error('[ECPay] QueryTradeInfo 失敗:', err.message);
    return res.redirect(`/orders/${order.id}?payment=failed`);
  }
});

// ReturnURL placeholder：本機 ECPay 無法回呼，但格式正確以防萬一
router.post('/ecpay/return', (req, res) => {
  const params = { ...req.body };

  if (verifyCheckMacValue(params)) {
    const { MerchantTradeNo, RtnCode } = params;
    if (MerchantTradeNo && RtnCode === '1') {
      const order = db.prepare('SELECT * FROM orders WHERE ecpay_merchant_trade_no = ?')
        .get(MerchantTradeNo);
      if (order && order.status === 'pending') {
        db.prepare('UPDATE orders SET status = ? WHERE id = ?').run('paid', order.id);
      }
    }
  }

  res.type('text').send('1|OK');
});

module.exports = router;
