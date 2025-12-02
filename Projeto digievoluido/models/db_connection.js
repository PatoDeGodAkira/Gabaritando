// models/db_connection.js

// Importa o módulo mysql2 e as variáveis de ambiente
import mysql from 'mysql2/promise';
import 'dotenv/config'; // Garante que as variáveis de ambiente sejam carregadas

// Configuração do pool de conexões
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    // Adiciona o parâmetro para tratar tipos de data e booleanos de forma nativa
    dateStrings: true 
});

// Verifica a conexão
pool.getConnection()
    .then(connection => {
        console.log('Conexão com MySQL estabelecida com sucesso!');
        connection.release();
    })
    .catch(err => {
        console.error('Erro ao conectar ao MySQL:', err.message);
    });

/**
 * Função para executar uma query SQL simples.
 * @param {string} sql - A string SQL.
 * @param {Array} params - Array de parâmetros a serem bindados.
 * @param {Object} [connection=pool] - Objeto de conexão (pool ou transação específica).
 * @returns {Promise<Array|Object>} - Resultado da query.
 */
export async function query(sql, params, connection = pool) {
    try {
        const [results] = await connection.execute(sql, params);
        return results;
    } catch (error) {
        console.error("Erro na query SQL:", error);
        throw error;
    }
}

/**
 * Inicia uma nova transação.
 * @returns {Promise<Object>} - O objeto de conexão da transação.
 */
export async function startTransaction() {
    const connection = await pool.getConnection();
    await connection.beginTransaction();
    return connection;
}

/**
 * Confirma (commit) a transação.
 * @param {Object} connection - O objeto de conexão da transação.
 */
export async function commitTransaction(connection) {
    try {
        await connection.commit();
    } catch (error) {
        console.error("Erro ao commitar transação:", error);
        await connection.rollback(); // Tenta o rollback se o commit falhar
        throw error;
    } finally {
        connection.release();
    }
}

/**
 * Reverte (rollback) a transação.
 * @param {Object} connection - O objeto de conexão da transação.
 */
export async function rollbackTransaction(connection) {
    try {
        await connection.rollback();
    } catch (error) {
        console.error("Erro ao dar rollback na transação:", error);
        throw error;
    } finally {
        connection.release();
    }
}

// Exporta o pool (se necessário, embora seja melhor usar as funções) e as funções de transação
export default pool; // Exportação padrão do pool (apenas por compatibilidade se algum código antigo usar)
// As funções nomeadas são as principais