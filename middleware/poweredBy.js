/** Подменяет стандартный X-Powered-By: Express на имя приложения и ставит безопасные заголовки. */
function poweredBy(req, res, next) {
  res.setHeader('X-Powered-By', 'MedConnect');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  next();
}

module.exports = poweredBy;
