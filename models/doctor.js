'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Doctor extends Model {
    static associate(models) {
      Doctor.hasMany(models.Consultation, { foreignKey: 'doctorId', as: 'consultations' });
      Doctor.hasMany(models.Review, { foreignKey: 'doctorId', as: 'reviews' });
      Doctor.hasMany(models.Appointment, { foreignKey: 'doctorId', as: 'appointments' });
    }
  }

  Doctor.init(
    {
      fullName: { type: DataTypes.STRING, allowNull: false },
      specialty: { type: DataTypes.STRING, allowNull: false },
      experienceYears: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      pricePerHour: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
      rating: { type: DataTypes.DECIMAL(3, 2), allowNull: false, defaultValue: 0 },
      about: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    },
    { sequelize, modelName: 'Doctor' },
  );

  return Doctor;
};
