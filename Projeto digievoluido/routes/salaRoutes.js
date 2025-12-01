import express from 'express';
const router = express.Router();

// 🔑 CORREÇÃO: Importação CORRETA das funções nomeadas do Controller_Sala.js
// O Controller_Sala.js não usa 'export default', por isso importamos as funções por nome.
import { 
    entrarEmSala, 
    criarSala, 
    removerAluno, 
    renderGerenciarSala 
} from '../controllers/Controller_Sala.js'; 

// Importa o DashboardController que possui a função ensureAuthenticated (export default)
import DashboardController from '../controllers/Controller_Dashboard.js'; 
const ensureAuthenticated = DashboardController.ensureAuthenticated;


// --- Rotas de Sala (Protegidas) ---

// Rota POST para CRIAR uma nova sala
router.post('/criar', ensureAuthenticated, criarSala);

// Rota POST para o Aluno ENTRAR em uma sala
router.post('/entrar', ensureAuthenticated, entrarEmSala); 

// Rota POST para remover um aluno (usada na tela de gerenciar)
router.post('/remover-aluno', ensureAuthenticated, removerAluno); 

// Rota GET para GERENCIAR a página da Sala (professor)
// NOTE: A rota principal /sala/:salaId foi mantida no routes.js para diferenciar Aluno/Professor. 
// Esta rota é para uso interno ou se o professor acessar via /sala/gerenciar/...
router.get('/gerenciar/:salaId', ensureAuthenticated, renderGerenciarSala);


export default router;