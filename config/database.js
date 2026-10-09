require('dotenv').config();

const useSsl = process.env.DB_SSL === 'true';

const base = {
  use_env_variable: 'DATABASE_URL',
  dialect: 'postgres',
  logging: process.env.DB_LOGGING === 'true' ? console.log : false,
  dialectOptions: useSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  seederStorage: 'sequelize',
};

module.exports = {
  development: base,
  test: base,
  production: base,
};
