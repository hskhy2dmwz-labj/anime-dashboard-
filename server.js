const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const TMDB_KEY = process.env.TMDB_API_KEY;

app.use(cors());
app.use(express.json());

const cache = new Map();
const CACHE_TTL = 1000 * 60 * 60 * 6;

async function tmdb(path) {
  if (!TMDB_KEY) {
    throw new Error('TMDB_API_KEY is not configured in Render');
  }

  const cached = cache.get(path);
  if (cached && Date.now() - cached.time < CACHE_TTL) {
    return cached.data;
  }

  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.searchParams.set('api_key', TMDB_KEY);

  const response = await fetch(url);

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`TMDB returned ${response.status}: ${error}`);
  }

  const data = await response.json();
  cache.set(path, { time: Date.now(), data });

  return data;
}

app.get('/api/search', async (req, res) => {
  try {
    const type = req.query.type;
    const query = String(req.query.query || '').trim();

    if (!['movie', 'tv'].includes(type)) {
      return res.status(400).json({ error: 'Invalid type' });
    }

    if (!query || query.length > 150) {
      return res.status(400).json({ error: 'Invalid search query' });
    }

    const data = await tmdb(
      `/search/${type}?query=${encodeURIComponent(query)}&include_adult=false`
    );

    res.json(data);
  } catch (error) {
    console.error('Search error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/details', async (req, res) => {
  try {
    const type = req.query.type;
    const id = Number(req.query.id);

    if (!['movie', 'tv'].includes(type) || !Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const data = await tmdb(`/${type}/${id}`);
    res.json(data);
  } catch (error) {
    console.error('Details error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/trending', async (req, res) => {
  try {
    const type = req.query.type;

    if (!['movie', 'tv'].includes(type)) {
      return res.status(400).json({ error: 'Invalid type' });
    }

    const data = await tmdb(`/trending/${type}/week`);
    res.json(data);
  } catch (error) {
    console.error('Trending error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'online' });
});

app.listen(PORT, () => {
  console.log(`FRAME API running on port ${PORT}`);
});
