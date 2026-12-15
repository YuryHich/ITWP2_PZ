'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class User extends Model {}

  User.init(
    {
      email: { type: DataTypes.STRING(120), allowNull: false, unique: true },
      credentialHash: { type: DataTypes.STRING(64), allowNull: false },
      role: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'patient' },
      sessionToken: { type: DataTypes.STRING(64), allowNull: true },
    },
    { sequelize, modelName: 'User' },
  );

  return User;
};
