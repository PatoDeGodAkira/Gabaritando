import express from 'express';
// Importa todos os controllers que usam export default
import LoginController from '../controllers/Controller_Login.js';
import CadastroProfessorController from '../controllers/Controller_Cadastro_Professor.js';
import CadastroAlunoController from '../controllers/Controller_Cadastro_Aluno.js';
import DashboardController from '../controllers/Controller_Dashboard.js'; 

// Importa o módulo de rotas da sala (para rotas POST, como criar, entrar, remover)
import salaRoutes from './salaRoutes.js'; 

// 🔑 Importa as funções nomeadas do Controller_Sala.js
// As funções abaixo renderizam as páginas de visualização/gerenciamento da sala
import { 
    showProfessorGerenciarSala, // Função para o Professor gerenciar a sala
    showAlunoVerSala // Função para o Aluno visualizar os questionários
} from '../controllers/Controller_Sala.js'; 

// Importa as funções do Controller_Questionario.js para criação, edição e, agora, resposta de provas
import QuestionarioController from '../controllers/Controller_Questionario.js';


const router = express.Router();

// O middleware `ensureAuthenticated` vem do Controller_Dashboard.js
const ensureAuthenticated = DashboardController.ensureAuthenticated;

// --- Rotas de Sala (POST/USE) ---
// Usa o módulo salaRoutes para rotas como /sala/criar, /sala/entrar e /sala/remover-aluno
router.use('/sala', salaRoutes);


// --- Rotas Públicas ---
router.get('/', (req, res) => {
    // Redireciona para o login por padrão
    res.redirect('/login'); 
});

router.get('/Choice', (req, res) => {
    // Rota para a escolha de perfil (Aluno/Professor) antes do cadastro
    res.render('cadastro-choice');
});

router.get('/sobre', (req, res) => {
    // Rota para a página "Sobre"
    res.render('Sobre');
});

router.get('/Minhas_Provas', ensureAuthenticated, (req, res) => {
    // Rota para a página de provas (acesso protegido)
    res.render('Provas');
});


// --- Rotas de Cadastro ---
router.get('/cadastro/aluno', CadastroAlunoController.showFormCadastro_Aluno);
router.post('/cadastro/aluno', CadastroAlunoController.addNewCadastro_Aluno);

router.get('/cadastro/professor', CadastroProfessorController.showFormCadastro_Professor);
router.post('/cadastro/professor', CadastroProfessorController.addNewCadastro_Professor);

// --- Rotas de Login ---
router.get('/login', LoginController.showLoginForm);
router.post('/login', LoginController.authenticateUser);


// --- Rotas Protegidas de DASHBOARD (Home) ---
router.get('/aluno/home', ensureAuthenticated, DashboardController.showAlunoHome);
router.get('/professor/home', ensureAuthenticated, DashboardController.showProfessorHome);


// ------------------------------------------------------------------
// --- ROTAS DE QUESTIONÁRIO/PROVA (Professor) ---
// ------------------------------------------------------------------

// [GET] Exibe o formulário de criação de questionário para uma sala específica
// Ex: /sala/123/questionario/criar
router.get('/sala/:salaId/questionario/criar', ensureAuthenticated, (req, res) => {
    if (req.session.cargo === 'Professor') {
        return QuestionarioController.showCriarQuestionario(req, res);
    } else {
        req.session.errorMessage = 'Acesso negado.';
        return res.redirect('/aluno/home');
    }
});

// [POST] Processa a criação do questionário (título e tipo)
router.post('/sala/:salaId/questionario/criar', ensureAuthenticated, (req, res) => {
    if (req.session.cargo === 'Professor') {
        return QuestionarioController.criarQuestionario(req, res);
    } else {
        req.session.errorMessage = 'Acesso negado.';
        return res.redirect('/professor/home'); 
    }
});

// [GET] Rota para a página de ADIÇÃO/EDIÇÃO de questões
// Ex: /questionario/45/adicionar-questoes
router.get('/questionario/:questionarioId/adicionar-questoes', ensureAuthenticated, (req, res) => {
    if (req.session.cargo === 'Professor') {
        return QuestionarioController.showAdicionarQuestoes(req, res);
    } else {
        req.session.errorMessage = 'Acesso negado.';
        return res.redirect('/aluno/home');
    }
});

// [POST] Rota para salvar uma nova questão (Correção)
router.post('/questionario/:questionarioId/adicionar-questao', ensureAuthenticated, (req, res) => {
    if (req.session.cargo === 'Professor') {
        return QuestionarioController.adicionarQuestao(req, res);
    } else {
        req.session.errorMessage = 'Acesso negado.';
        return res.redirect('/professor/home'); 
    }
});

// [POST] Rota para publicar/liberar o questionário para os alunos
router.post('/questionario/:questionarioId/publicar', ensureAuthenticated, (req, res) => {
    if (req.session.cargo === 'Professor') {
        return QuestionarioController.publicarQuestionario(req, res);
    } else {
        req.session.errorMessage = 'Acesso negado.';
        return res.redirect('/aluno/home'); 
    }
});


// ------------------------------------------------------------------
// --- ROTAS DO QUESTIONÁRIO/PROVA (Aluno) ---
// ------------------------------------------------------------------

// [NOVO] Rota para o aluno iniciar o questionário (GET)
// Carrega as questões e renderiza a tela de respostas.
router.get('/questionario/:id/iniciar', ensureAuthenticated, (req, res) => {
    if (req.session.cargo === 'Aluno') {
        return QuestionarioController.iniciarQuestionario(req, res);
    } else {
        req.session.errorMessage = 'Acesso negado. Esta rota é apenas para alunos.';
        // Redireciona para o home do professor se for um professor
        return res.redirect('/professor/home'); 
    }
});

// [NOVO] Rota para o aluno finalizar o questionário e enviar as respostas (POST)
// Processa o envio das respostas e salva no banco de dados.
router.post('/questionario/:id/finalizar', ensureAuthenticated, (req, res) => {
    if (req.session.cargo === 'Aluno') {
        return QuestionarioController.finalizarQuestionario(req, res);
    } else {
        req.session.errorMessage = 'Acesso negado. Esta rota é apenas para alunos.';
        // Redireciona para o home do professor se for um professor
        return res.redirect('/professor/home'); 
    }
});


// ------------------------------------------------------------------
// --- ROTAS DE SALA (ACESSO/VISUALIZAÇÃO) ---
// ------------------------------------------------------------------

// 1. Rota de GERENCIAMENTO (Professor)
// Exemplo de URL: /sala/123/gerenciar
router.get('/sala/:id/gerenciar', ensureAuthenticated, (req, res) => {
    if (req.session.cargo === 'Professor') {
        // Chama a função do Controller_Sala.js
        return showProfessorGerenciarSala(req, res);
    } else {
        req.session.errorMessage = 'Acesso negado. Esta rota é apenas para professores.';
        return res.redirect('/professor/home');
    }
});

// 2. Rota de VISUALIZAÇÃO (Aluno)
// Exemplo de URL: /sala/456/ver
router.get('/sala/:id/ver', ensureAuthenticated, (req, res) => {
    if (req.session.cargo === 'Aluno') {
        // Chama a função do Controller_Sala.js
        return showAlunoVerSala(req, res);
    } else {
        req.session.errorMessage = 'Acesso negado. Esta rota é apenas para alunos.';
        // Redireciona para o home do professor se for um professor
        return res.redirect('/professor/home');
    }
});


export default router;