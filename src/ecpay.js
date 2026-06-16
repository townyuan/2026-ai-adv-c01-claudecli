const crypto = require('crypto');

const MERCHANT_ID = process.env.ECPAY_MERCHANT_ID || '3002607';
const HASH_KEY    = process.env.ECPAY_HASH_KEY    || 'pwFHCqoQZGmho4w6';
const HASH_IV     = process.env.ECPAY_HASH_IV     || 'EkRm7iFT261dpevs';
const IS_STAGE    = (process.env.ECPAY_ENV || 'staging') !== 'production';
const BASE_URL    = IS_STAGE
  ? 'https://payment-stage.ecpay.com.tw'
  : 'https://payment.ecpay.com.tw';
const CHECKOUT_URL = `${BASE_URL}/Cashier/AioCheckOut/V5`;
const QUERY_URL    = `${BASE_URL}/Cashier/QueryTradeInfo/V5`;

// Source: guides/13 §Node.js — encodeURIComponent 空格→%20（需換+）、不編碼~和'
function ecpayUrlEncode(source) {
  return encodeURIComponent(source)
    .replace(/%20/g, '+')
    .replace(/~/g, '%7e')
    .replace(/'/g, '%27')
    .toLowerCase()
    .replace(/%2d/g, '-')
    .replace(/%5f/g, '_')
    .replace(/%2e/g, '.')
    .replace(/%21/g, '!')
    .replace(/%2a/g, '*')
    .replace(/%28/g, '(')
    .replace(/%29/g, ')');
}

function generateCheckMacValue(params) {
  const { CheckMacValue: _, ...rest } = params;
  const sorted = Object.entries(rest)
    .sort(([a], [b]) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const raw = `HashKey=${HASH_KEY}&` +
    sorted.map(([k, v]) => `${k}=${v}`).join('&') +
    `&HashIV=${HASH_IV}`;
  return crypto.createHash('sha256').update(ecpayUrlEncode(raw)).digest('hex').toUpperCase();
}

function verifyCheckMacValue(params) {
  const received = (params.CheckMacValue || '').toUpperCase();
  const computed = generateCheckMacValue(params);
  const a = Buffer.from(computed);
  const b = Buffer.from(received);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// UTC+8，格式 yyyy/MM/dd HH:mm:ss（ECPay MerchantTradeDate 要求）
function getMerchantTradeDate() {
  return new Date().toLocaleString('sv-SE', {
    timeZone: 'Asia/Taipei',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).replace(/-/g, '/');
}

// TradeStatus: '1'=已付款, '0'=未付款, '10200095'=交易未成立
async function queryTradeInfo(merchantTradeNo) {
  const params = {
    MerchantID: MERCHANT_ID,
    MerchantTradeNo: merchantTradeNo,
    TimeStamp: Math.floor(Date.now() / 1000).toString(),
  };
  params.CheckMacValue = generateCheckMacValue(params);

  const resp = await fetch(QUERY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });

  const text = await resp.text();
  return Object.fromEntries(new URLSearchParams(text));
}

module.exports = {
  MERCHANT_ID,
  BASE_URL,
  CHECKOUT_URL,
  generateCheckMacValue,
  verifyCheckMacValue,
  getMerchantTradeDate,
  queryTradeInfo,
};
