// models/db_connection.js

import mysql from 'mysql2/promise'; // Usaremos a versão 'promise' para Async/Await

// Configurações do seu MySQL
const dbConfig = {
    host: 'localhost',
    user: 'root', // Seu usuário do MySQL
    password: 'ifsp', // Sua senha do MySQL
    database: 'Gabaritando', // O nome do banco que você criou acima
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

// Criação do Pool de Conexão
const pool = mysql.createPool(dbConfig);

// Teste de Conexão
pool.getConnection()
    .then(connection => {
        console.log('🔗 Conexão direta com MySQL estabelecida com sucesso!');
        connection.release(); // Libera a conexão
    })
    .catch(err => {
        console.error('❌ ERRO CRÍTICO ao conectar com MySQL:', err);
        console.error('Verifique o serviço MySQL e as credenciais em db_connection.js');
    });

export default pool;