// controllers/Controller_Questionario.js

// Importação CORRIGIDA: Usa imports nomeados para todas as funções de DB, 
// o que resolve o erro de pool.getConnection() nas funções de transação.
import { 
    query, 
    startTransaction, 
    commitTransaction, 
    rollbackTransaction 
} from '../models/db_connection.js';

// Função auxiliar para garantir que só o professor acesse
function ensureProfessor(req, res) {
    // 💡 IMPORTANTE: Adicionar verificação de userId também
    if (!req.session.userId || req.session.cargo !== 'Professor') {
        req.session.errorMessage = 'Acesso negado. Esta função é apenas para professores.';
        res.redirect('/professor/home');
        return false;
    }
    return true;
}

// [GET] Exibe o formulário de criação de questionário
export async function showCriarQuestionario(req, res) {
    if (!ensureProfessor(req, res)) return;
    const salaId = req.params.salaId;

    if (!salaId) {
        req.session.errorMessage = 'ID da sala é obrigatório para criar um questionário.';
        return res.redirect('/professor/home');
    }

    try {
        // Verifica se o professor realmente pertence à sala.
        const result = await query('SELECT nome_sala FROM sala WHERE id = ? AND professor_id = ?', [salaId, req.session.userId]);
        
        if (result.length === 0) {
            req.session.errorMessage = 'Sala não encontrada ou acesso negado.';
            return res.redirect('/professor/home');
        }
        
        const salaNome = result[0].nome_sala;

        res.render('professor-criar-questionario', {
            layout: 'professor_layout', 
            pageTitle: 'Criar Novo Questionário',
            username: req.session.username,
            salaId: salaId,
            salaNome: salaNome,
            errorMessage: req.session.errorMessage,
            successMessage: req.session.successMessage
        });
        // Removendo mensagens flash após a renderização
        delete req.session.errorMessage;
        delete req.session.successMessage;

    } catch (error) {
        console.error('Erro ao carregar a página de criação de questionário:', error);
        req.session.errorMessage = 'Erro interno ao carregar a página de criação do questionário.';
        return res.redirect('/professor/home'); 
    }
}

// [POST] Processa a criação de um novo questionário (título e tipo)
export async function criarQuestionario(req, res) {
    if (!ensureProfessor(req, res)) return;
    const { salaId, titulo, tipo } = req.body;
    const professorId = req.session.userId; 
    const now = new Date();

    if (!salaId || !titulo || !tipo) {
        req.session.errorMessage = 'Todos os campos (Sala ID, Título, Tipo) são obrigatórios.';
        return res.redirect(`/sala/${salaId}/questionario/criar`);
    }

    if (tipo !== 'multipla_escolha') {
        req.session.errorMessage = 'Por enquanto, apenas questionários de Múltipla Escolha podem ser criados.';
        return res.redirect(`/sala/${salaId}/questionario/criar`);
    }

    try {
        const salaCheck = await query('SELECT id FROM sala WHERE id = ? AND professor_id = ?', [salaId, professorId]);
        if (salaCheck.length === 0) {
            req.session.errorMessage = 'Acesso negado. Você não é o professor desta sala.';
            return res.redirect('/professor/home');
        }
        
        // CORRIGIDO: Garante que professor_id esteja na inserção
        const insertResult = await query(
            'INSERT INTO questionario (sala_id, professor_id, titulo, tipo, data_criacao, status_questionario) VALUES (?, ?, ?, ?, ?, ?)',
            // ProfessorId é crucial. O status 0 é para Rascunho/Inativo.
            [salaId, professorId, titulo, tipo, now, 0] 
        );
        
        const questionarioId = insertResult.insertId;

        req.session.successMessage = `Questionário "${titulo}" criado com sucesso! Agora adicione as questões.`;
        
        return res.redirect(`/questionario/${questionarioId}/adicionar-questoes`);

    } catch (error) {
        console.error('Erro ao criar questionário:', error);
        req.session.errorMessage = 'Erro interno ao tentar criar o questionário.';
        return res.redirect(`/sala/${salaId}/gerenciar`);
    }
}


// [GET] Exibe o formulário de adição de questões
export async function showAdicionarQuestoes(req, res) {
    if (!ensureProfessor(req, res)) return;
    const questionarioId = req.params.questionarioId;
    
    try {
        // Busca info do questionário E o professor_id para garantir acesso
        const result = await query('SELECT titulo, sala_id, professor_id FROM questionario WHERE id = ?', [questionarioId]);

        if (result.length === 0 || result[0].professor_id !== req.session.userId) {
            req.session.errorMessage = 'Questionário não encontrado ou acesso negado.';
            return res.redirect('/professor/home');
        }

        const questionarioInfo = result[0];

        // Busca as questões já existentes para popular a tela
        // CORRIGIDO: Usando 'texto_questao' e 'ordem_questao' em vez de 'texto' e 'ordem'
        const questoes = await query(
            `SELECT q.id, q.texto_questao, q.pontuacao, q.ordem_questao, 
                    (SELECT COUNT(id) FROM opcao_resposta WHERE questao_id = q.id) as numOpcoes
            FROM questao q
            WHERE q.questionario_id = ?
            ORDER BY q.ordem_questao ASC`,
            [questionarioId]
        );

        res.render('professor-adicionar-questoes', {
            layout: 'professor_layout', 
            pageTitle: `Adicionar Questões a: ${questionarioInfo.titulo}`,
            username: req.session.username,
            questionarioId: questionarioId,
            questionarioTitulo: questionarioInfo.titulo,
            salaId: questionarioInfo.sala_id, 
            successMessage: req.session.successMessage,
            errorMessage: req.session.errorMessage,
            questoes: questoes 
        });
        // Removendo mensagens flash após a renderização
        delete req.session.successMessage;
        delete req.session.errorMessage;

    } catch (error) {
        console.error('Erro ao carregar a página de adição de questões:', error);
        req.session.errorMessage = 'Erro interno ao carregar a página de questões.';
        return res.redirect('/professor/home');
    }
}

// [POST] Processa a adição de uma nova questão
export async function adicionarQuestao(req, res) {
    if (!ensureProfessor(req, res)) return;
    const questionarioId = req.params.questionarioId;
    // Mapeia o campo 'texto' do formulário para 'texto_questao'
    const { texto, pontuacao, opcao1, opcao2, opcao3, opcao4, correta } = req.body; 
    let connection = null;

    // 1. Validação
    if (!texto || !pontuacao || !opcao1 || !opcao2 || !opcao3 || !opcao4 || !correta) {
        req.session.errorMessage = 'Todos os campos de texto e a opção correta são obrigatórios.';
        return res.redirect(`/questionario/${questionarioId}/adicionar-questoes`);
    }
    
    // Converte a pontuação para número
    const pontuacaoFloat = parseFloat(pontuacao);
    if (isNaN(pontuacaoFloat) || pontuacaoFloat <= 0) {
        req.session.errorMessage = 'A pontuação deve ser um número positivo válido.';
        return res.redirect(`/questionario/${questionarioId}/adicionar-questoes`);
    }

    // 2. Busca a próxima ordem
    try {
        const nextOrderResult = await query(
            `SELECT COALESCE(MAX(q.ordem_questao), 0) + 1 AS proxima_ordem, qt.professor_id
             FROM questionario qt
             LEFT JOIN questao q ON qt.id = q.questionario_id
             WHERE qt.id = ?
             GROUP BY qt.id`,
            [questionarioId]
        );

        if (nextOrderResult.length === 0 || nextOrderResult[0].professor_id !== req.session.userId) {
            req.session.errorMessage = 'Questionário não encontrado ou acesso negado.';
            return res.redirect('/professor/home');
        }

        const proximaOrdem = nextOrderResult[0].proxima_ordem;

        // 3. Inicia a Transação
        connection = await startTransaction();
        
        // 4. Insere a Questão
        // CORRIGIDO: Usa os nomes de coluna corretos e não inclui 'tipo' (que pertence ao questionário)
        const questaoResult = await query(
            'INSERT INTO questao (questionario_id, texto_questao, pontuacao, ordem_questao) VALUES (?, ?, ?, ?)',
            [questionarioId, texto, pontuacaoFloat, proximaOrdem],
            connection
        );
        const questaoId = questaoResult.insertId;

        // 5. Prepara as Opções
        const opcoes = [
            { texto: opcao1, correta: correta === 'opcao1' },
            { texto: opcao2, correta: correta === 'opcao2' },
            { texto: opcao3, correta: correta === 'opcao3' },
            { texto: opcao4, correta: correta === 'opcao4' }
        ];

        // 6. Insere as Opções
        for (const opcao of opcoes) {
            await query(
                'INSERT INTO opcao_resposta (questao_id, texto, correta) VALUES (?, ?, ?)',
                [questaoId, opcao.texto, opcao.correta ? 1 : 0], // Usando 1/0 para boolean
                connection
            );
        }

        // 7. Commit da Transação
        await commitTransaction(connection);

        req.session.successMessage = `Questão ${proximaOrdem} (valendo ${pontuacaoFloat} pontos) adicionada com sucesso!`;
        return res.redirect(`/questionario/${questionarioId}/adicionar-questoes`);

    } catch (error) {
        // 8. Rollback em caso de erro
        if (connection) {
            await rollbackTransaction(connection);
        }
        console.error('Erro na transação ao adicionar questão:', error);
        req.session.errorMessage = 'Erro interno ao adicionar a questão. Tente novamente.';
        return res.redirect(`/questionario/${questionarioId}/adicionar-questoes`);
    }
}


export default {
    showCriarQuestionario,
    criarQuestionario,
    showAdicionarQuestoes,
    adicionarQuestao
};