// controllers/Controller_Sala.js
// Importa a função de query para interação com o banco de dados.
import { query } from '../models/db_connection.js'; 
import crypto from 'crypto'; 

/**
 * Função utilitária para formatar datas no padrão PT-BR (dd/mm/aaaa).
 * @param {Date | string} date - Data a ser formatada.
 * @returns {string} Data formatada (Ex: 31/12/2024).
 */
const formatarData = (date) => {
    if (!date) return 'Data não informada';
    // Se a data for string, converte. Se for objeto Date, usa diretamente.
    const d = new Date(date); 
    // Garante que a data seja formatada no timezone correto para evitar problemas
    return d.toLocaleDateString('pt-BR', {
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric'
    });
};

/**
 * Função utilitária para gerar um código de sala único.
 * @returns {string} Código alfanumérico em maiúsculas (Ex: XYZ123).
 */
function gerarCodigoSala() {
    // Nota: Usamos o método nstatus_questionario crypto.randomBytes e toString para gerar o código.
    return crypto.randomBytes(3).toString('hex').toUpperCase();
}


// --- FUNÇÕES DE AÇÃO E RENDERIZAÇÃO (ROTAS DIRETAS) ---

/**
 * [ALUNO] Processa o formulário para o aluno entrar em uma sala usando o código.
 * Rota: POST /sala/entrar
 */
export const entrarEmSala = async (req, res) => {
    const userId = req.session.userId;
    const { codigo_sala } = req.body;

    if (!userId) {
        req.session.errorMessage = 'Sessão expirada. Faça login novamente.';
        return res.redirect('/login');
    }

    if (!codigo_sala || codigo_sala.trim() === '') {
        req.session.errorMessage = 'O código da sala não pode estar vazio.';
        return res.redirect('/aluno/home');
    }

    try {
        // 1. Encontrar a Sala pelo código
        const [sala] = await query('SELECT id, nome FROM sala WHERE codigo_sala = ?', [codigo_sala.toUpperCase()]);

        if (!sala) {
            req.session.errorMessage = `Código de sala inválido: ${codigo_sala}. Verifique e tente novamente.`;
            return res.redirect('/aluno/home');
        }

        // 2. Verificar se o aluno já está inscrito (na tabela de junção aluno_sala)
        const [inscricaoExistente] = await query(
            'SELECT * FROM aluno_sala WHERE aluno_id = ? AND sala_id = ?', 
            [userId, sala.id]
        );

        if (inscricaoExistente) {
            req.session.errorMessage = `Você já está inscrito na sala "${sala.nome}".`;
            return res.redirect('/aluno/home');
        }

        // 3. Inscrição do Aluno (Inserir na tabela aluno_sala)
        await query(
            'INSERT INTO aluno_sala (aluno_id, sala_id) VALUES (?, ?)', 
            [userId, sala.id]
        );

        // 4. Sucesso
        req.session.successMessage = `Você entrou na sala "${sala.nome}" com sucesso!`;
        return res.redirect('/aluno/home');

    } catch (error) {
        console.error('Erro ao processar a entrada na sala (SQL):', error);
        req.session.errorMessage = 'Ocorreu um erro interno ao tentar entrar na sala.';
        return res.redirect('/aluno/home');
    }
};

/**
 * [PROFESSOR] Processa o formulário para criar uma nova sala.
 * Rota: POST /sala/criar
 */
export const criarSala = async (req, res) => {
    const professorId = req.session.userId; 
    const { nome_sala, descricao_sala } = req.body; 

    if (!professorId) {
        req.session.errorMessage = 'Sessão expirada. Faça login novamente.';
        return res.redirect('/login');
    }

    if (!nome_sala || nome_sala.trim() === '') {
        req.session.errorMessage = 'O nome da sala não pode estar vazio.';
        return res.redirect('/professor/home');
    }

    try {
        let codigoUnico = '';
        let isUnique = false;
        
        // 1. Garantir que o código é único
        // Tenta gerar um código único até 5 vezes
        for(let i = 0; i < 5; i++) {
            codigoUnico = gerarCodigoSala();
            const existingSala = await query('SELECT id FROM sala WHERE codigo_sala = ?', [codigoUnico]);
            if (existingSala.length === 0) {
                isUnique = true;
                break;
            }
        }

        if (!isUnique) {
            throw new Error('Não foi possível gerar um código único para a sala. Tente novamente.');
        }

        // 2. Criar a Sala no banco
        await query(
            'INSERT INTO sala (nome, descricao, codigo_sala, professor_id) VALUES (?, ?, ?, ?)', 
            [nome_sala, descricao_sala || '', codigoUnico, professorId]
        );

        req.session.successMessage = `Sala "${nome_sala}" criada com sucesso! Código: ${codigoUnico}`;
        return res.redirect('/professor/home');

    } catch (error) {
        console.error('Erro ao criar a sala (SQL):', error);
        req.session.errorMessage = error.message || 'Ocorreu um erro interno ao criar a sala.';
        return res.redirect('/professor/home');
    }
};

/**
 * [PROFESSOR] Função para renderizar a página de gerenciamento de uma sala específica.
 * Rota: GET /sala/:id/gerenciar
 */
export const showProfessorGerenciarSala = async (req, res) => {
    const professorId = req.session.userId;
    // O ID vem da rota definida como /sala/:id/gerenciar
    const salaId = req.params.id; 

    if (!professorId) {
        req.session.errorMessage = 'Sessão expirada. Faça login novamente.';
        return res.redirect('/login');
    }
    
    // Pega as mensagens flash da sessão
    const errorMessage = req.session.errorMessage;
    const successMessage = req.session.successMessage;
    delete req.session.errorMessage;
    delete req.session.successMessage;

    try {
        // 1. Busca Detalhes da Sala, Professor e Autorização
        const [salaData] = await query(`
            SELECT 
                s.id, s.nome, s.descricao, s.codigo_sala, s.data_criacao,
                p.nome AS professor_nome
            FROM sala s
            JOIN professor p ON s.professor_id = p.id
            WHERE s.id = ? AND s.professor_id = ?
        `, [salaId, professorId]);

        if (!salaData) {
            req.session.errorMessage = "Sala não encontrada ou você não tem permissão para gerenciá-la.";
            return res.redirect('/professor/home');
        }

        // 2. Busca Questionários da Sala (CORRIGIDO: Usando 'titulo')
        const questionarios = await query(`
        SELECT id, titulo, data_criacao,  status_questionario
            FROM questionario 
            WHERE sala_id = ?
            ORDER BY data_criacao DESC
        `, [salaId]);

        // 3. Busca Alunos Matriculados na Sala
        const alunos = await query(`
            SELECT a.id, a.nome
            FROM aluno a 
            JOIN aluno_sala als ON a.id = als.aluno_id 
            WHERE als.sala_id = ?
            ORDER BY a.nome ASC
        `, [salaId]);

        // 4. Formatar Dados para a View
        const salaFormatada = {
            ...salaData,
            data_criacao_formatada: formatarData(salaData.data_criacao)
        };
        const questionariosFormatados = questionarios.map(q => ({
            id: q.id,
            // CORREÇÃO: Mapeia o campo 'titulo' para a view
            titulo: q.titulo, 
            data_criacao_formatada: formatarData(q.data_criacao),
            status_questionario: q.status_questionario 
        }));

        res.render('professor-gerenciar-sala', {
            sala: salaFormatada,
            professor: { nome: salaData.professor_nome },
            questionarios: questionariosFormatados,
            alunos: alunos,
            hasQuestionarios: questionarios.length > 0,
            hasAlunos: alunos.length > 0,
            errorMessage: errorMessage,
            successMessage: successMessage,
        });

    } catch (error) {
        console.error('Erro ao Gerenciar Sala:', error);
        req.session.errorMessage = 'Erro interno ao carregar a página de gerenciamento.';
        res.redirect('/professor/home');
    }
};

/**
 * [ALUNO] Função para renderizar a página de visualização de uma sala específica.
 * Rota: GET /sala/:id/ver
 */
export const showAlunoVerSala = async (req, res) => {
    const alunoId = req.session.userId;
    // O ID vem da rota definida como /sala/:id/ver
    const salaId = req.params.id; 
    
    if (!alunoId) { return res.redirect('/login'); }
    
    // Pega as mensagens flash da sessão
    const errorMessage = req.session.errorMessage;
    const successMessage = req.session.successMessage;
    delete req.session.errorMessage;
    delete req.session.successMessage;

    try {
        // 1. Verifica se o aluno está inscrito na sala (Segurança)
        const [inscricao] = await query(
            'SELECT * FROM aluno_sala WHERE aluno_id = ? AND sala_id = ?', 
            [alunoId, salaId]
        );

        if (!inscricao) {
            req.session.errorMessage = 'Acesso negado. Você não está inscrito nesta sala.';
            return res.redirect('/aluno/home');
        }

        // 2. Busca Detalhes da Sala e do Professor
        const [salaData] = await query(`
            SELECT 
                s.id, s.nome, s.descricao, s.codigo_sala, s.data_criacao,
                p.nome AS professor_nome
            FROM sala s
            JOIN professor p ON s.professor_id = p.id
            WHERE s.id = ?
        `, [salaId]);

        if (!salaData) {
            req.session.errorMessage = "Sala não encontrada.";
            return res.redirect('/aluno/home');
        }

        // 3. Busca Questionários da Sala E status de conclusão do Aluno (CORRIGIDO: Usando 'titulo')
        const questionariosRaw = await query(`
            SELECT 
                q.id, q.titulo, q.data_criacao, q.status_questionario,
                r.aluno_id IS NOT NULL AS concluido /* Verifica se existe um resultado para este aluno neste questionário */
            FROM questionario q
            LEFT JOIN resultado r ON q.id = r.questionario_id AND r.aluno_id = ?
            WHERE q.sala_id = ?
            ORDER BY q.data_criacao DESC
        `, [alunoId, salaId]);

        // 4. Formatar Dados para a View
        const questionariosFormatados = questionariosRaw.map(q => ({
            id: q.id,
            // CORREÇÃO: Mapeando q.titulo (selecionado na SQL)
            titulo: q.titulo, 
            concluido: q.concluido === 1, 
            status_questionario: q.status_questionario, 
            data_criacao_formatada: formatarData(q.data_criacao)
        }));

        res.render('aluno-ver-sala', {
            sala: salaData,
            professor: { nome: salaData.professor_nome },
            questionarios: questionariosFormatados,
            hasQuestionarios: questionariosFormatados.length > 0,
            errorMessage: errorMessage,
            successMessage: successMessage,
        });

    } catch (error) {
        console.error('Erro ao Visualizar Sala (Aluno):', error);
        req.session.errorMessage = 'Ocorreu um erro interno ao carregar a página da sala.';
        res.redirect('/aluno/home');
    }
};


// --- FUNÇÕES UTILITÁRIAS DE BUSCA DE DADOS ---

/**
 * Busca todas as salas criadas por um professor específico, incluindo a contagem de alunos.
 * @param {string} professorId - O ID do professor.
 * @returns {Promise<Array<object>>} Lista de salas formatadas.
 */
export const getSalasCriadas = async (professorId) => {
    try {
        const salasCriadas = await query(`
            SELECT 
                id, 
                nome, 
                descricao, 
                codigo_sala, 
                data_criacao,
                (SELECT COUNT(*) FROM aluno_sala WHERE sala_id = sala.id) AS totalAlunos 
            FROM sala 
            WHERE professor_id = ?
            ORDER BY data_criacao DESC
        `, [professorId]);

        // Mapeia para garantir que o totalAlunos é um número e formata a data
        return salasCriadas.map(sala => ({
            ...sala,
            totalAlunos: Number(sala.totalAlunos),
            data_criacao_formatada: formatarData(sala.data_criacao)
        }));
    } catch (error) {
        console.error('Erro na função getSalasCriadas (SQL):', error);
        throw new Error('Falha ao buscar salas criadas.');
    }
};

/**
 * Busca todas as salas nas quais um aluno está inscrito.
 * @param {string} alunoId - O ID do aluno.
 * @returns {Promise<Array<object>>} Lista de salas inscritas.
 */
export const getSalasInscritas = async (alunoId) => {
    try {
        const salasInscritas = await query(`
            SELECT 
                S.id AS salaId, 
                S.nome AS salaNome, 
                S.codigo_sala,
                P.nome AS professorNome 
            FROM sala S
            JOIN aluno_sala AS ALS ON S.id = ALS.sala_id
            JOIN professor P ON S.professor_id = P.id
            WHERE ALS.aluno_id = ?
        `, [alunoId]);

        return salasInscritas;
    } catch (error) {
        console.error('Erro na função getSalasInscritas (SQL):', error);
        throw new Error('Falha ao buscar salas inscritas.');
    }
};

/**
 * [PROFESSOR] Rota para remover um aluno de uma sala.
 * Rota: POST /sala/remover-aluno
 */
export const removerAluno = async (req, res) => {
    const professorId = req.session.userId;
    const { salaId, alunoId } = req.body; 

    if (!professorId) {
        return res.status(401).send({ message: 'Não autorizado. Sessão expirada.' });
    }

    if (!salaId || !alunoId) {
        return res.status(400).send({ message: 'Dados insuficientes (salaId e alunoId são obrigatórios).' });
    }

    try {
        // 1. Verificar se o professor é o dono da sala (Segurança)
        const [sala] = await query('SELECT professor_id, nome FROM sala WHERE id = ?', [salaId]);

        if (!sala || sala.professor_id !== professorId) {
            return res.status(403).send({ message: 'Acesso negado. Você não é o proprietário desta sala.' });
        }

        // 2. Executar a remoção na tabela de junção aluno_sala (SQL DELETE)
        const result = await query(
            'DELETE FROM aluno_sala WHERE sala_id = ? AND aluno_id = ?', 
            [salaId, alunoId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).send({ message: 'Inscrição do aluno não encontrada nesta sala.' });
        }
        
        // 3. Sucesso
        const [aluno] = await query('SELECT nome FROM aluno WHERE id = ?', [alunoId]);
        const alunoNome = aluno ? aluno.nome : 'O aluno';
        
        req.session.successMessage = `${alunoNome} removido com sucesso da sala "${sala.nome}".`;
        return res.status(200).send({ 
            success: true, 
            message: `${alunoNome} removido com sucesso.`,
            redirectUrl: `/sala/${salaId}/gerenciar` 
        });

    } catch (error) {
        console.error('Erro ao remover aluno (SQL):', error);
        return res.status(500).send({ message: 'Erro interno do servidor ao remover o aluno.' });
    }
};

// Renomeando as exports para corresponder aos nomes esperados na importação do routes.js
export { 
    showProfessorGerenciarSala as renderGerenciarSala, // Professor
    showAlunoVerSala as renderVisualizarSala, // Aluno
};