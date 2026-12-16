const crypto = require('crypto');

function toBuffer(value) {
  if (value === undefined || value === null) {
    return Buffer.alloc(0);
  }
  return Buffer.from(String(value), 'utf8');
}

// Сравнение секретов без утечки времени по длине и по совпадению префикса.
// При разной длине сравниваются хэши одинаковой длины.
function safeEqual(left, right) {
  const a = toBuffer(left);
  const b = toBuffer(right);

  if (a.length === b.length) {
    return crypto.timingSafeEqual(a, b);
  }

  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

module.exports = {
  safeEqual,
};
