// controllers/Controller_Login.js

import pool from '../models/db_connection.js'; 
import bcrypt from 'bcrypt'; 

const LoginController = {
	showLoginForm: (req, res) => {
		const errorMessage = req.session.errorMessage;
		const successMessage = req.session.successMessage;
		
		req.session.errorMessage = null; 
		req.session.successMessage = null;

		res.render('login', { 
			pageTitle: 'Login - Gabaritando',
			errorMessage, 
			successMessage 
		});
	},

	authenticateUser: async (req, res) => {
		const { Email, Senha } = req.body;

		if (!Email || !Senha) {
			req.session.errorMessage = 'Preencha todos os campos.';
			return res.redirect('/login');
		}

		let connection;
		try {
			connection = await pool.getConnection();

			// SQL para buscar em ambas as tabelas (Professor e Aluno)
			const sql = `
				(SELECT id, Nome, Senha, cargo FROM professor WHERE Email = ?)
				UNION ALL
				(SELECT id, Nome, Senha, cargo FROM aluno WHERE Email = ?)
			`;

			const [rows] = await connection.execute(sql, [Email, Email]);

			if (rows.length === 0) {
				req.session.errorMessage = 'E-mail ou senha inválidos.';
				return res.redirect('/login');
			}

			const user = rows[0];
			const isMatch = await bcrypt.compare(Senha, user.Senha);

			if (isMatch) {
				// 🔑 Autenticação bem-sucedida: configura a sessão
				req.session.isAuth = true;
				req.session.userId = user.id;
				req.session.nome = user.Nome;
				req.session.cargo = user.cargo;
				
				// 🎯 CORREÇÃO CRÍTICA: Redireciona com base no cargo, 
				// usando os caminhos COMPLETOs definidos em routes.js (/professor/home e /aluno/home)
				if (user.cargo === 'Professor') {
					return res.redirect('/professor/home'); // CORRIGIDO
				} else if (user.cargo === 'Aluno') {
					return res.redirect('/aluno/home'); // CORRIGIDO
				} else {
					req.session.errorMessage = 'Cargo desconhecido.';
					return res.redirect('/login');
				}
			} else {
				req.session.errorMessage = 'E-mail ou senha inválidos.';
				return res.redirect('/login');
			}

		} catch (error) {
			console.error("Erro na autenticação:", error);
			req.session.errorMessage = 'Erro interno do servidor. Tente novamente mais tarde.';
			return res.redirect('/login');
		} finally {
			if (connection) {
				connection.release();
			}
		}
	}
};

export default LoginController;