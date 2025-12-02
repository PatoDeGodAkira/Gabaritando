// controllers/Controller_Questionario.js

// Importação CORRIGIDA: Usa imports nomeados para todas as funções de DB.
import { 
    query, 
    startTransaction, 
    commitTransaction, 
    rollbackTransaction 
} from '../models/db_connection.js';

// Função auxiliar para garantir que só o professor acesse
function ensureProfessor(req, res) {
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
        // Busca o nome da sala para exibição
        const result = await query('SELECT nome FROM sala WHERE id = ? AND professor_id = ?', [salaId, req.session.userId]);
        
        if (result.length === 0) {
            req.session.errorMessage = 'Sala não encontrada ou acesso negado.';
            return res.redirect('/professor/home');
        }
        
        const salaNome = result[0].nome;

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
        // Verifica se o professor é dono da sala
        const salaCheck = await query('SELECT id FROM sala WHERE id = ? AND professor_id = ?', [salaId, professorId]);
        if (salaCheck.length === 0) {
            req.session.errorMessage = 'Acesso negado. Você não é o professor desta sala.';
            return res.redirect('/professor/home');
        }
        
        // Insere o questionário com status 1 (Ativo/Publicado na criação, mas ainda sem questões)
        const insertResult = await query(
            'INSERT INTO questionario (sala_id, professor_id, titulo, tipo, data_criacao, data_publicacao, status_questionario) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [salaId, professorId, titulo, tipo, now, now, 1] 
        );
        
        const questionarioId = insertResult.insertId;

        // Redireciona para a tela de adicionar questões
        req.session.successMessage = `Questionário "${titulo}" criado e ATIVO com sucesso! Agora adicione as questões.`;
        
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
        // Busca info do questionário e verifica permissão
        const result = await query('SELECT titulo, sala_id, professor_id, status_questionario FROM questionario WHERE id = ?', [questionarioId]);

        if (result.length === 0 || result[0].professor_id !== req.session.userId) {
            req.session.errorMessage = 'Questionário não encontrado ou acesso negado.';
            return res.redirect('/professor/home');
        }

        const questionarioInfo = result[0];
        
        // Garante que o status seja 1 (ativo)
        if (Number(questionarioInfo.status_questionario) !== 1) {
             await query('UPDATE questionario SET status_questionario = 1 WHERE id = ?', [questionarioId]);
        }


        // Busca as questões já cadastradas
        const questoes = await query(
            `SELECT q.id, q.texto_questao, q.pontuacao, q.ordem, 
             (SELECT COUNT(id) FROM opcao_resposta WHERE questao_id = q.id) as numOpcoes
             FROM questao q
             WHERE q.questionario_id = ?
             ORDER BY q.ordem ASC`,
            [questionarioId]
        );

        res.render('professor-adicionar-questoes', {
            layout: 'professor_layout', 
            pageTitle: `Adicionar Questões a: ${questionarioInfo.titulo}`,
            username: req.session.username,
            questionarioId: questionarioId,
            questionarioTitulo: questionarioInfo.titulo,
            salaId: questionarioInfo.sala_id, 
            statusAtivo: true, 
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
            `SELECT COALESCE(MAX(q.ordem), 0) + 1 AS proxima_ordem, qt.professor_id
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
        const questaoResult = await query(
            'INSERT INTO questao (questionario_id, texto_questao, pontuacao, texto, ordem) VALUES (?, ?, ?, ?, ?)',
            [questionarioId, texto, pontuacaoFloat, texto, proximaOrdem],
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


// [POST] Função para "publicar" o questionário (agora, apenas confirma e garante data_publicacao)
export async function publicarQuestionario(req, res) {
    if (!ensureProfessor(req, res)) return;
    const questionarioId = req.params.questionarioId;
    const professorId = req.session.userId; 

    try {
        // 1. Verifica se o questionário existe e se o professor é o dono
        const checkResult = await query(
            'SELECT titulo, sala_id FROM questionario WHERE id = ? AND professor_id = ?', 
            [questionarioId, professorId]
        );

        if (checkResult.length === 0) {
            req.session.errorMessage = 'Questionário não encontrado ou você não tem permissão.';
            return res.redirect('/professor/home');
        }

        const questionarioTitulo = checkResult[0].titulo;
        const salaId = checkResult[0].sala_id;

        // 2. Verifica se há pelo menos 1 questão cadastrada
        const countQuestoes = await query(
            'SELECT COUNT(id) AS total FROM questao WHERE questionario_id = ?',
            [questionarioId]
        );
        
        if (countQuestoes[0].total === 0) {
            req.session.errorMessage = 'O questionário deve ter pelo menos uma questão antes de ser finalizado.';
            return res.redirect(`/questionario/${questionarioId}/adicionar-questoes`);
        }
        
        // REFORÇO: Confirma o status 1 e atualiza data_publicacao para fixar a publicação
        await query(
            'UPDATE questionario SET data_publicacao = NOW(), status_questionario = 1 WHERE id = ?', 
            [questionarioId]
        );

        req.session.successMessage = `Questionário "${questionarioTitulo}" FINALIZADO e disponível para os alunos!`;
        // Redireciona para a página de gerenciamento da sala
        return res.redirect(`/sala/${salaId}/gerenciar`);

    } catch (error) {
        console.error('Erro ao finalizar questionário:', error);
        req.session.errorMessage = 'Erro interno ao tentar finalizar o questionário.';
        return res.redirect(`/questionario/${questionarioId}/adicionar-questoes`);
    }
}


// =================================================================================
// === NOVAS FUNÇÕES: FLUXO DO ALUNO (RESPONDER) ===
// =================================================================================

/**
 * [GET] Renderiza a tela para o aluno iniciar e responder um questionário.
 * Busca os dados do questionário, questões e verifica permissões.
 */
export async function iniciarQuestionario(req, res) {
    const questionarioId = req.params.id;
    const userId = req.session.userId; // ID do aluno logado

    try {
        // 1. Busca detalhes do questionário, sala e professor, garantindo que o status seja 1 (liberado)
        const questResult = await query(
            `SELECT q.id, q.titulo, s.nome AS sala_nome, p.nome AS professor_nome, s.id as sala_id
             FROM questionario q
             JOIN sala s ON q.sala_id = s.id
             JOIN professor p ON q.professor_id = p.id
             WHERE q.id = ? AND q.status_questionario = 1`, 
            [questionarioId]
        );
        
        if (questResult.length === 0) {
            req.session.errorMessage = 'Questionário não encontrado ou não está liberado para resposta.';
            return res.redirect('/aluno/home');
        }

        const questionario = questResult[0];

        // 2. Verifica se o aluno é membro da sala
        const alunoSalaCheck = await query(
            'SELECT aluno_id FROM aluno_sala WHERE aluno_id = ? AND sala_id = ?', 
            [userId, questionario.sala_id]
        );

        if (alunoSalaCheck.length === 0) {
             req.session.errorMessage = 'Você não pertence à sala deste questionário.';
             return res.redirect('/aluno/home');
        }
        
        // 3. Verifica se o aluno já submeteu este questionário
        const existingSubmission = await query(
            'SELECT id FROM submissao_questionario WHERE aluno_id = ? AND questionario_id = ?',
            [userId, questionarioId]
        );
        
        if (existingSubmission.length > 0) {
            req.session.errorMessage = 'Você já enviou suas respostas para este questionário.';
            return res.redirect(`/sala/${questionario.sala_id}/ver`);
        }
        
        // 4. Buscar as questões associadas (apenas texto e id)
        const questoesResult = await query(
            'SELECT id, texto_questao, ordem FROM questao WHERE questionario_id = ? ORDER BY ordem', 
            [questionarioId]
        );
        
        const questoes = questoesResult.map((q, index) => ({
            id: q.id,
            texto_questao: q.texto_questao,
            numero: q.ordem || index + 1 // Garante numeração, usando 'ordem' ou índice
        }));

        // 5. Montar o objeto de contexto para o Handlebars
        const contexto = {
            layout: 'aluno_layout',
            pageTitle: `Responder: ${questionario.titulo}`,
            username: req.session.username,
            questionario: {
                id: questionario.id,
                titulo: questionario.titulo,
                sala_nome: questionario.sala_nome,
                professor_nome: questionario.professor_nome
            },
            questoes: questoes
        };

        // 6. Renderizar a view
        res.render('aluno-iniciar-questionario', contexto);

    } catch (error) {
        console.error('Erro ao carregar questionário para aluno:', error);
        req.session.errorMessage = 'Erro interno do servidor ao carregar questionário.';
        res.redirect('/aluno/home');
    }
}


/**
 * [POST] Processa o envio das respostas do aluno e finaliza o questionário.
 */
export async function finalizarQuestionario(req, res) {
    const questionarioId = req.params.id;
    const alunoId = req.session.userId; // ID do aluno logado
    // Objeto no formato {id_questao: 'resposta_texto', ...}
    const respostas = req.body.respostas; 

    if (!respostas || Object.keys(respostas).length === 0) {
        req.session.errorMessage = 'Nenhuma resposta foi enviada.';
        // Redireciona de volta para a tela de iniciar para tentar novamente
        return res.redirect(`/questionario/${questionarioId}/iniciar`); 
    }

    let conn;
    try {
        // 1. Inicia a Transação
        conn = await startTransaction();

        // 2. Insert a submission record
        const submissaoResult = await query(
            'INSERT INTO submissao_questionario (aluno_id, questionario_id, data_submissao, status) VALUES (?, ?, NOW(), ?)', 
            [alunoId, questionarioId, 'PENDENTE_CORRECAO'], // Usamos PENDENTE_CORRECAO
            conn
        );
        const submissaoId = submissaoResult.insertId;
        
        let respostasInjetadas = 0;
        
        // 3. Insere as respostas para cada questão
        for (const [questaoId, respostaTexto] of Object.entries(respostas)) {
            // Verifica se a resposta não é vazia
            if (respostaTexto && respostaTexto.trim()) {
                await query(
                    'INSERT INTO resposta_aluno (submissao_id, questao_id, aluno_id, texto_resposta, data_resposta) VALUES (?, ?, ?, ?, NOW())', 
                    [submissaoId, questaoId, alunoId, respostaTexto.trim()],
                    conn
                );
                respostasInjetadas++;
            }
        }
        
        // 4. Garante que pelo menos 1 resposta foi enviada
        if (respostasInjetadas === 0) {
             await rollbackTransaction(conn);
             req.session.errorMessage = 'Sua submissão falhou. Por favor, preencha pelo menos uma resposta.';
             return res.redirect(`/questionario/${questionarioId}/iniciar`);
        }
        
        // 5. Commit da Transação
        await commitTransaction(conn);
        
        req.session.successMessage = 'Respostas enviadas com sucesso! Aguarde a correção do professor.';
        
        // 6. Busca o ID da sala para redirecionar o aluno
        const questInfo = await query('SELECT sala_id FROM questionario WHERE id = ?', [questionarioId]);

        if (questInfo.length > 0) {
            return res.redirect(`/sala/${questInfo[0].sala_id}/ver`);
        } else {
            return res.redirect('/aluno/home'); // Fallback
        }

    } catch (error) {
        if (conn) {
            await rollbackTransaction(conn);
        }
        console.error('Erro na transação ao finalizar questionário e salvar respostas:', error);
        req.session.errorMessage = 'Erro interno ao salvar suas respostas. Tente novamente.';
        res.redirect('/aluno/home'); // Redireciona para home em caso de erro grave
    }
}

export const iniciarTesteAluno = async (req, res) => {
    // 1. Obter o ID do questionário. Assume-se que o ID vem da URL (ex: /teste/iniciar/:questionario_id)
    const questionario_id = req.params.questionario_id;

    if (!questionario_id) {
        return res.status(400).send("ID do questionário não fornecido.");
    }

    // 2. Query para buscar questões e suas opções de resposta.
    const sqlQuestoes = `
        SELECT 
            id, 
            texto_questao, 
            ordem,
            tipo_questao 
        FROM 
            questao
        WHERE 
            questionario_id = ?
        ORDER BY 
            ordem ASC
    `;

    const sqlOpcoes = `
        SELECT 
            id, 
            questao_id, 
            texto_opcao, 
            is_correta
        FROM 
            opcao_resposta
        WHERE 
            questao_id IN (
                SELECT id FROM questao WHERE questionario_id = ?
            )
        ORDER BY 
            questao_id, id 
    `;
    
    // Query para obter o título do questionário
    const sqlTitulo = `
        SELECT 
            titulo
        FROM 
            questionario
        WHERE 
            id = ?
    `;

    try {
        // 3. Executar as queries (CORREÇÃO: Removendo o destructuring para consistência)
        const questoes = await query(sqlQuestoes, [questionario_id]);
        const opcoes = await query(sqlOpcoes, [questionario_id]);
        const tituloResultArray = await query(sqlTitulo, [questionario_id]); // Nome alterado para evitar confusão de nome

        const tituloQuestionario = tituloResultArray.length > 0 ? tituloResultArray[0].titulo : 'Teste Sem Título';

        // 4. Mapear as opções para dentro das suas respectivas questões (Estruturação dos dados)
        const questoesComOpcoes = questoes.map(questao => {
            // Filtrar as opções que pertencem a esta questão e remover 'is_correta'
            const opcoesParaAluno = opcoes
                .filter(opcao => opcao.questao_id === questao.id)
                .map(opcao => ({
                    id: opcao.id,
                    texto_opcao: opcao.texto_opcao
                }));

            return {
                ...questao,
                opcoes: opcoesParaAluno
            };
        });

        // 5. Renderizar a view
        res.render('iniciar_teste', {
            titulo: tituloQuestionario,
            questionarioId: questionario_id,
            questoes: questoesComOpcoes
        });

    } catch (error) {
        console.error("Erro ao carregar o teste para o aluno:", error);
        res.status(500).send("Erro interno ao carregar o questionário. Verifique a conexão com o banco de dados.");
    }
};

export default {
    showCriarQuestionario,
    criarQuestionario,
    showAdicionarQuestoes,
    adicionarQuestao,
    publicarQuestionario,
    // Novos
    iniciarQuestionario,
    finalizarQuestionario,
    // Mantenho a exportação de iniciarTesteAluno mesmo com nomes inconsistentes, pois foi fornecida
    iniciarTesteAluno, 
};