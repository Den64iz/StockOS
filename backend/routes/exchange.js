const express = require('express');
const router = express.Router();

let cachedRates = null;
let cacheTime = 0;
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

// GET /api/exchange/rates
router.get('/rates', async (req, res, next) => {
  try {
    if (cachedRates && Date.now() - cacheTime < CACHE_TTL) {
      return res.json({ rates: cachedRates, cached: true });
    }

    const response = await fetch('https://open.exchangerate-api.com/v6/latest/USD');
    const data = await response.json();

    if (data && data.rates) {
      cachedRates = {
        USD: 1,
        EUR: data.rates.EUR,
        TRY: data.rates.TRY,
      };
      cacheTime = Date.now();
      return res.json({ rates: cachedRates, cached: false });
    }

    throw new Error('Invalid response from exchange rate API');
  } catch (err) {
    if (cachedRates) {
      return res.json({ rates: cachedRates, cached: true, stale: true });
    }
    res.json({ rates: null, fallback: true, error: err.message });
  }
});

module.exports = router;
