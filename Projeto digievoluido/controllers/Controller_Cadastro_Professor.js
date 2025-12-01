// controllers/Controller_Cadastro_Professor.js

import pool from '../models/db_connection.js'; 
import bcrypt from 'bcrypt'; 

const CadastroProfessorController = {
    // Rota GET para exibir o formulário (renderiza a view 'cadastro-professor')
    showFormCadastro_Professor: (req, res) => {
        const errorMessage = req.session.errorMessage;
        const successMessage = req.session.successMessage;
        
        req.session.errorMessage = null; 
        req.session.successMessage = null;

        res.render('cadastro-professor', { 
            errorMessage, 
            successMessage
        }); 
    },

    // Rota POST para processar o cadastro e inserir no MySQL
    addNewCadastro_Professor: async (req, res) => {
        const { Nome, Email, CPF, Senha } = req.body; 
        const cargoFixo = 'Professor'; 
        
        // 🚨 Validação: Verifica se todos os campos estão preenchidos
        if (!Nome || !Email || !CPF || !Senha) {
            req.session.errorMessage = 'Todos os campos são obrigatórios.';
            return res.redirect('/cadastro/professor');
        }
        
        let connection;
        try {
            // 1. Hash da Senha
            const saltRounds = 10; 
            const hashedPassword = await bcrypt.hash(Senha, saltRounds);
            
            // 2. Obtém a Conexão
            connection = await pool.getConnection(); 
            
            // 3. Comando SQL de Inserção
            const sql = `
                INSERT INTO professor (Nome, Email, CPF, Senha, cargo)
                VALUES (?, ?, ?, ?, ?)
            `;
            
            const values = [Nome, Email, CPF, hashedPassword, cargoFixo];
            
            // 4. Executa o INSERT
            await connection.execute(sql, values); 
            
            console.log(`✅ Novo Professor cadastrado: ${Nome}`);
            
            // 5. Redireciona para Login com mensagem de sucesso
            req.session.successMessage = 'Cadastro de Professor realizado com sucesso! Faça o login.';
            return res.redirect('/login'); 

        } catch (error) {
            console.error("❌ Erro ao cadastrar Professor (MySQL):", error);
            
            let message = "Erro interno ao cadastrar Professor. Verifique se o servidor MySQL está ativo e se o banco 'Gabaritando' existe.";
            
            // Tratamento de erro de chave duplicada (Email/CPF)
            if (error.code === 'ER_DUP_ENTRY') { 
                message = "O E-mail ou CPF já estão cadastrados. Verifique seus dados.";
            }
            
            // 6. Redireciona para o formulário com mensagem de erro
            req.session.errorMessage = message;
            return res.redirect('/cadastro/professor'); 
        } finally {
            if (connection) {
                connection.release(); // 🔑 Libera a conexão
            }
        }
    }
};

export default CadastroProfessorController;