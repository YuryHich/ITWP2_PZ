/** Подменяет стандартный X-Powered-By: Express на имя приложения. */
function poweredBy(req, res, next) {
  res.setHeader('X-Powered-By', 'MedConnect');
  next();
}

module.exports = poweredBy;
