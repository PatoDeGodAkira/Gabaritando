import Sequelize from 'sequelize';
const sequelize = new Sequelize('Gabaritando', 'root', 'ifsp', {
   host: "localhost",
   dialect: 'mysql'
});
export { Sequelize, sequelize };