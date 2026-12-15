'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const revision = {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
    };
    await queryInterface.addColumn('Doctors', 'revision', revision);
    await queryInterface.addColumn('Consultations', 'revision', revision);
    await queryInterface.addColumn('Reviews', 'revision', revision);
    await queryInterface.createTable('Users', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER },
      email: { type: Sequelize.STRING(120), allowNull: false, unique: true },
      credentialHash: { type: Sequelize.STRING(64), allowNull: false },
      sessionToken: { type: Sequelize.STRING(64), allowNull: true },
      createdAt: { allowNull: false, type: Sequelize.DATE },
      updatedAt: { allowNull: false, type: Sequelize.DATE },
    });
    await queryInterface.addIndex('Users', ['sessionToken']);
    await queryInterface.dropTable('Appointments');
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.createTable('Appointments', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER },
      doctorId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Doctors', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      hours: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      createdAt: { allowNull: false, type: Sequelize.DATE },
      updatedAt: { allowNull: false, type: Sequelize.DATE },
    });
    await queryInterface.dropTable('Users');
    await queryInterface.removeColumn('Reviews', 'revision');
    await queryInterface.removeColumn('Consultations', 'revision');
    await queryInterface.removeColumn('Doctors', 'revision');
  },
};
