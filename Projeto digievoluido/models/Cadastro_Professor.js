// models/Professor.js
import { Sequelize, sequelize } from './db.js';

const PROFESSOR = sequelize.define('professor', {
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    // Corresponde ao name="Nome" do formulário
    Nome: { 
      type: Sequelize.STRING,
      allowNull: false
    },
    // Corresponde ao name="Email" do formulário
    Email: { 
      type: Sequelize.STRING,
      allowNull: false,
      unique: true // E-mails devem ser únicos
    },
    // Corresponde ao name="Idade" do formulário
    Idade: { 
      type: Sequelize.INTEGER, // Idade é um número inteiro
      allowNull: false
    },
    // Corresponde ao name="Instituicao" do formulário
    Instituicao: { 
      type: Sequelize.STRING,
      allowNull: false
    },
    // Corresponde ao name="Senha" do formulário
    Senha: { 
      type: Sequelize.STRING,
      allowNull: false
      // Lembre-se: Use hash de senha (bcrypt) aqui!
    },
    // Campo extra para definir o cargo/nível de acesso
    cargo: { 
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: 'Professor' // Padrão definido para "Professor"
    }
});

sequelize.sync({ force: false })
   .then(() => {  
      console.log('Tabela professor sincronizada com sucesso!');
   })
   .catch((error) => {
      console.error('Erro ao sincronizar tabela professor:', error);
   });

export default PROFESSOR;