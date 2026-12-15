'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Users', 'role', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'patient',
    });
    await queryInterface.addColumn('Consultations', 'userId', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'Users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    await queryInterface.addIndex('Consultations', ['userId']);
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('Consultations', ['userId']);
    await queryInterface.removeColumn('Consultations', 'userId');
    await queryInterface.removeColumn('Users', 'role');
  },
};
