'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Consultation extends Model {
    static associate(models) {
      Consultation.belongsTo(models.Doctor, { foreignKey: 'doctorId', as: 'doctor' });
    }
  }

  Consultation.init(
    {
      doctorId: { type: DataTypes.INTEGER, allowNull: false },
      patientName: { type: DataTypes.STRING, allowNull: false },
      date: { type: DataTypes.DATEONLY, allowNull: false },
      startTime: { type: DataTypes.STRING, allowNull: false },
      endTime: { type: DataTypes.STRING, allowNull: false },
      format: { type: DataTypes.STRING, allowNull: false },
      status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'scheduled' },
      price: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
      revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      userId: { type: DataTypes.INTEGER, allowNull: true },
    },
    { sequelize, modelName: 'Consultation' },
  );

  return Consultation;
};
