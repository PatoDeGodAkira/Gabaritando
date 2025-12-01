// models/Aluno.js
import { Sequelize, sequelize } from './db.js';

const ALUNO = sequelize.define('aluno', {
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    Nome: { 
      type: Sequelize.STRING,
      allowNull: false
    },
    Email: { 
      type: Sequelize.STRING,
      allowNull: false,
      unique: true
    },
    RA: { 
      type: Sequelize.STRING,
      allowNull: false,
      unique: true
    },
    Senha: { 
      type: Sequelize.STRING,
      allowNull: false
    },
    // --- NOVO CAMPO SIMPLES DE CARGO ---
    cargo: { 
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: 'Aluno' // Define o valor padrão para "Aluno"
    }
});

sequelize.sync({ force: false })
   .then(() => {  
      console.log('Tabela aluno sincronizada com o campo cargo!');
   })
   .catch((error) => {
      console.error('Erro ao sincronizar tabela aluno:', error);
   });

export default ALUNO;