'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Review extends Model {
    static associate(models) {
      Review.belongsTo(models.Doctor, { foreignKey: 'doctorId', as: 'doctor' });
    }
  }

  Review.init(
    {
      doctorId: { type: DataTypes.INTEGER, allowNull: false },
      author: { type: DataTypes.STRING, allowNull: false },
      rating: { type: DataTypes.INTEGER, allowNull: false },
      comment: { type: DataTypes.TEXT, allowNull: false },
      revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    },
    { sequelize, modelName: 'Review' },
  );

  return Review;
};
