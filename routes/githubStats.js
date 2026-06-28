const express = require('express');
const router = express.Router();

// Simple in-memory cache — GitHub's unauthenticated API is rate-limited to
// 60 req/hour, and this data doesn't need to be fresher than a few minutes.
let cache = { data: null, fetchedAt: 0 };
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

async function fetchGithubStats(username) {
  const headers = { 'User-Agent': 'portfolio-app' };

  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${username}`, { headers }),
    fetch(`https://api.github.com/users/${username}/repos?per_page=100`, { headers }),
  ]);

  if (!userRes.ok || !reposRes.ok) {
    throw new Error('GitHub API request failed');
  }

  const user = await userRes.json();
  const repos = await reposRes.json();

  const totalStars = Array.isArray(repos)
    ? repos.reduce((sum, repo) => sum + (repo.stargazers_count || 0), 0)
    : 0;

  return {
    username: user.login,
    publicRepos: user.public_repos ?? 0,
    followers: user.followers ?? 0,
    totalStars,
    profileUrl: user.html_url,
    avatarUrl: user.avatar_url,
  };
}

// GET /api/github-stats?username=yourusername
router.get('/', async (req, res) => {
  const username = req.query.username || process.env.GITHUB_USERNAME;

  if (!username) {
    return res.status(400).json({
      success: false,
      message: 'No GitHub username configured',
    });
  }

  const now = Date.now();
  if (cache.data && cache.username === username && now - cache.fetchedAt < CACHE_TTL_MS) {
    return res.json({ success: true, data: cache.data, cached: true });
  }

  try {
    const data = await fetchGithubStats(username);
    cache = { data, fetchedAt: now, username };
    return res.json({ success: true, data, cached: false });
  } catch (err) {
    console.error('[github-stats] fetch failed:', err.message);

    // Serve stale cache rather than nothing if GitHub is down/rate-limited
    if (cache.data) {
      return res.json({ success: true, data: cache.data, cached: true, stale: true });
    }

    return res.status(502).json({
      success: false,
      message: 'Could not fetch GitHub stats right now',
    });
  }
});

module.exports = router;
