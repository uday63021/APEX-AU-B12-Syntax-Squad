const attempts = new Map();

function allowAttempt(key, limit = 10, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const previous = attempts.get(key);
  const current = !previous || previous.resetAt <= now
    ? { count: 0, resetAt: now + windowMs }
    : previous;

  current.count += 1;
  attempts.set(key, current);
  return current.count <= limit;
}

module.exports = { allowAttempt };