import express from 'express';
import { engine } from 'express-handlebars';
import path from 'path';
import session from 'express-session';
// Se você está usando import/export (módulos ES6), você precisa destas linhas para resolver __dirname:
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// IMPORTAÇÃO CORRIGIDA: Importa os helpers personalizados
import helpers from './config/handlebars-helpers.js';

// --- Variáveis de Ambiente ES6 (necessário para __dirname) ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);


// --- Importação de Rotas ---
import mainRoutes from './routes/routes.js'; 
import salaRoutes from './routes/salaRoutes.js'; // 🔑 NOVO: Importa as rotas de sala

const app = express();
const PORT = process.env.PORT || 3000;

// Configuração do Handlebars
app.engine('handlebars', engine({
    defaultLayout: 'main',
    layoutsDir: path.join(__dirname, 'views', 'layouts'),
    partialsDir: path.join(__dirname, 'views', 'partials'),
    // REGISTRO OBRIGATÓRIO DOS HELPERS AQUI
    helpers: helpers 
}));
app.set('view engine', 'handlebars');
app.set('views', path.join(__dirname, 'views'));

// Servir arquivos estáticos (CSS, JS, Imagens)
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true })); // Para ler dados de formulário
app.use(express.json()); // Para ler payloads JSON

// 🔑 Configuração de Sessão (CRÍTICO para LoginController) 🔑
app.use(session({
    // Use uma variável de ambiente para isso em produção!
    secret: 'sua_chave_secreta_muito_segura', 
    resave: false, 
    saveUninitialized: false, 
    cookie: { 
        maxAge: 1000 * 60 * 60 * 24 // 24 horas
    } 
}));

// --- Uso de Rotas ---

// 🌐 1. Uso das Rotas de Sala (prefixo /sala)
// Esta linha garante que POST /sala/criar seja encontrado.
app.use('/sala', salaRoutes); 

// 🌐 2. Uso do Arquivo de Rotas Principal (routes.js) para todas as outras rotas
app.use('/', mainRoutes); 

// Rota de Logout (Essencial)
app.get('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            console.error("Erro ao destruir a sessão:", err);
            return res.redirect('/');
        }
        res.clearCookie('connect.sid'); 
        // Usa a rota de Login, que agora exibe mensagem de sucesso de logout.
        req.session.successMessage = 'Você foi desconectado(a) com sucesso.';
        res.redirect('/login');
    });
});


// 404 Handler
app.use((req, res) => {
    res.status(404).send("Página não encontrada!");
});


// Iniciar o Servidor
app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
    console.log(`❗ Lembre-se: A conexão MySQL só será testada quando uma rota do DB for acessada.`);
});