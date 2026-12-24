// Dollars of NIGHT that can be sold before the price falls 8%, from public order books. The result changes every minute.
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const books = {
  Binance: async () => (await get('https://api.binance.com/api/v3/depth?symbol=NIGHTUSDT&limit=5000')).bids,
  Kraken: async () => Object.values((await get('https://api.kraken.com/0/public/Depth?pair=NIGHTUSD&count=500')).result)[0].bids,
  OKX: async () => (await get('https://www.okx.com/api/v5/market/books?instId=NIGHT-USDT&sz=400')).data[0].bids,
  Bybit: async () => (await get('https://api.bybit.com/v5/market/orderbook?category=spot&symbol=NIGHTUSDT&limit=1000')).result.b,
  KuCoin: async () => (await get('https://api.kucoin.com/api/v1/market/orderbook/level2_100?symbol=NIGHT-USDT')).data.bids,
  Gate: async () => (await get('https://api.gateio.ws/api/v4/spot/order_book?currency_pair=NIGHT_USDT&limit=1000')).bids,
};
let sum = 0;
await Promise.all(Object.entries(books).map(async ([name, f]) => { try { const b = (await f()).map((x) => [+x[0], +x[1]]); const best = b[0][0]; const d = b.filter((x) => x[0] >= best * 0.92).reduce((a, x) => a + x[0] * x[1], 0); sum += d; console.log(name.padEnd(8), 'best bid', best, '| within 8%:', Math.round(d)); } catch (e) { console.log(name.padEnd(8), String(e)); } }));
console.log('together', Math.round(sum));
