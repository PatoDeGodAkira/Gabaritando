// controllers/Controller_Dashboard.js
// Importa as funções específicas de busca de dados (exports nomeados) do Controller_Sala.js.
import { getSalasCriadas, getSalasInscritas } from './Controller_Sala.js'; 
// A importação de 'pool' foi removida pois não era utilizada.

const DashboardController = {
    // Middleware para verificar se o usuário está autenticado
    ensureAuthenticated: (req, res, next) => {
        if (req.session.isAuth) {
            return next();
        }
        // Se não estiver autenticado, redireciona para o login com uma mensagem
        req.session.errorMessage = 'Você precisa fazer login para acessar esta página.';
        res.redirect('/login');
    },

    // 1. Mostrar o Dashboard do Professor
    showProfessorHome: async (req, res) => {
        // Limpa mensagens de erro e sucesso antigas para a próxima requisição
        const errorMessage = req.session.errorMessage;
        const successMessage = req.session.successMessage;
        req.session.errorMessage = null;
        req.session.successMessage = null;

        // Verifica se o cargo é "Professor" antes de buscar salas de professor
        if (req.session.cargo !== 'Professor') {
            // Redireciona para o login ou home do aluno, se estiver logado, para evitar acesso indevido.
            req.session.errorMessage = 'Acesso negado. Apenas professores podem acessar esta página.';
            return res.redirect('/login');
        }

        const professorId = req.session.userId;
        let salas = [];
        
        try {
            // 🔑 Chama a função nomeada de busca de salas criadas
            salas = await getSalasCriadas(professorId);
            
            res.render('professor-home', {
                layout: 'main',
                username: req.session.username,
                cargo: req.session.cargo,
                salas: salas, // 🔑 Passa a lista de salas para o template
                errorMessage: errorMessage,
                successMessage: successMessage,
                hasSalas: salas.length > 0 // Variável auxiliar para o Handlebars
            });
        } catch (error) {
            console.error("Erro ao renderizar professor-home:", error);
            // Em caso de erro, renderiza a página com uma mensagem de erro
            res.render('professor-home', {
                layout: 'main',
                username: req.session.username,
                cargo: req.session.cargo,
                salas: [],
                errorMessage: 'Erro ao carregar as salas: ' + (error.message || 'Erro de conexão.'),
                successMessage: successMessage,
                hasSalas: false
            });
        }
    },

    // 2. Mostrar o Dashboard do Aluno
    showAlunoHome: async (req, res) => {
        // Limpa mensagens de erro e sucesso
        const errorMessage = req.session.errorMessage;
        const successMessage = req.session.successMessage;
        req.session.errorMessage = null;
        req.session.successMessage = null;

        // Verifica se o cargo é "Aluno"
        if (req.session.cargo !== 'Aluno') {
            req.session.errorMessage = 'Acesso negado. Apenas alunos podem acessar esta página.';
            return res.redirect('/login');
        }

        const alunoId = req.session.userId;
        let salasInscritas = [];

        try {
            // 🔑 Chama a função nomeada de busca de salas inscritas
            salasInscritas = await getSalasInscritas(alunoId);

            res.render('aluno-home', {
                layout: 'main',
                username: req.session.username,
                cargo: req.session.cargo,
                salasInscritas: salasInscritas, // Passa as salas inscritas
                errorMessage: errorMessage,
                successMessage: successMessage,
                hasSalas: salasInscritas.length > 0
            });
        } catch (error) {
            console.error("Erro ao renderizar aluno-home:", error);
            // Em caso de erro, renderiza a página com uma mensagem de erro
            res.render('aluno-home', {
                layout: 'main',
                username: req.session.username,
                cargo: req.session.cargo,
                salasInscritas: [],
                errorMessage: 'Erro ao carregar as salas: ' + (error.message || 'Erro de conexão.'),
                successMessage: successMessage,
                hasSalas: false
            });
        }
    }
};

export default DashboardController;