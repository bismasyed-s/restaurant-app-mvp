const express = require('express');
const { protect } = require('../middleware/auth');

const router = express.Router();

// OWASP M1: only this backend reads the private NEWS_API_KEY.
router.get('/', protect, async (req, res) => {
  if (!process.env.NEWS_API_KEY) {
    return res.status(503).json({ message: 'News API key is not configured on the server' });
  }
  try {
    const url = new URL('https://newsapi.org/v2/top-headlines');
    url.searchParams.set('country', 'us');
    const response = await fetch(url, {
      headers: { 'X-Api-Key': process.env.NEWS_API_KEY },
    });
    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (error) {
    return res.status(502).json({ message: 'News provider is unavailable' });
  }
});

module.exports = router;
