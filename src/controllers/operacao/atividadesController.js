require('dotenv').config();
const db = require('../../config/db');
const { formatarDataHoraBRparaISO } = require('../../utils/formataDataBrIso');

class AtividadesController {

    // Busca todad atividades limitados pelas variáveis limite e offset
    async getCarregaListaAtividades(req, res) {
    
        try {
        
            // Busca parâmetros de ordenação e filtro
            const ordernarPor = req.query.ordenacaoPor || 'atividades.id'
            const direcaoOrdenacao = req.query.direcaoOrdenacao
            const textoBuscaAtividade = req.query.textoBuscaAtividade?.trim() || ''

            const clausulaBusca = textoBuscaAtividade
                ? `AND
                    UPPER(atividades.descricao) LIKE '%${textoBuscaAtividade}%' ? OR 
                    UPPER(atividades.dataInicio) LIKE '%${textoBuscaAtividade}%' ? OR
                    UPPER(atividades.dataFim) LIKE '%${textoBuscaAtividade}%' ? OR
                    UPPER(produtos.nome) LIKE '%${textoBuscaAtividade}%' ? OR
                    UPPER(tipos_chamados.nome) LIKE '%${textoBuscaAtividade}%' ? OR 
                    UPPER(colaboradores.nome) LIKE '%${textoBuscaAtividade}%'
                )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaAtividade ? [`%${textoBuscaAtividade}%`, 
                                                           `%${textoBuscaAtividade}%`, 
                                                           `%${textoBuscaAtividade}%`, 
                                                           `%${textoBuscaAtividade}%`, 
                                                           `%${textoBuscaAtividade}%`, 
                                                           `%${textoBuscaAtividade}%`] : []
            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [countResult] = await connection.query(
                `SELECT COUNT(*) AS total FROM atividades
                LEFT JOIN empresas on empresas.id = atividades.idEmpresa
                LEFT JOIN produtos on produtos.id = atividades.idProduto
                LEFT JOIN tipos_chamados on tipos_chamados.id = atividades.idTipoChamado
                LEFT JOIN colaboradores on colaboradores.id = atividades.idColaborador 
                WHERE 1=1 ${clausulaBusca}`, parametrosBusca
            )

            // Salva total de registros da tabela empresas
            const total = countResult[0].total

            // Busca parâmetros de pagina, limitee e início do resultado
            const pagina = parseInt(req.query.page) || 1
            const porPagina = parseInt(req.query.perPage);
            const limite = porPagina === -1 ? total : (porPagina || total);
            const registroSaltar = (pagina - 1) * limite

            // Consulta paginada com ordenação e filtro
            const [rows] = await connection.query(
                `SELECT 
                    atividades.id,
                    atividades.idChamado,
                    empresas.nomeFantasia,	
                    atividades.descricao,
                    DATE_FORMAT(atividades.dataInicio, '%d/%m/%Y %H:%i') AS dataInicio,
                    DATE_FORMAT(atividades.dataFim, '%d/%m/%Y %H:%i') AS dataFim,
                    atividades.tempoAtividade,
                    atividades.tempoCliente,
                    produtos.nome AS nomeProduto,
                    tipos_chamados.nome as nomeTipoChamado,
                    colaboradores.nome as nomeColaborador 
                FROM atividades
                LEFT JOIN empresas on empresas.id = atividades.idEmpresa
                LEFT JOIN produtos on produtos.id = atividades.idProduto
                LEFT JOIN tipos_chamados on tipos_chamados.id = atividades.idTipoChamado
                LEFT JOIN colaboradores on colaboradores.id = atividades.idColaborador 
                WHERE 1=1 ${clausulaBusca}
                ORDER BY ${ordernarPor} ${direcaoOrdenacao}
                LIMIT ? OFFSET ?`, [...parametrosBusca, limite, registroSaltar]
            )

            // Retorna resultado da query
            res.json({
                data: rows,
                total,
                pagina,
                limite
            })

        } catch (erro) {
            console.log(erro.message);
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Chamados:' + erro.message });
        }
    }

    // Carrega os dados de uma empresa específica
    async getCarregaAtividade(req, res){

        try {
            
            // Busca id da empresa
            const { idAtividade } = req.params;

            // Conecta com o banco de dados e busca a empresa apontada por idEmpresa
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT * FROM atividades
                WHERE id = ?`, [idAtividade]
            );

            if (rows.length === 0) {
                return res.status(404).json({ erro: true, mensagem: 'Atividade não encontrada' });
            }
            
            res.json(rows[0]);

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Dados da Atividade: ' + erro.message })
        }
    }

    // Salva atividade se recebeu 0 no id ou edita
    async postSalvaAtividade(req, res){

        try {
                
            const dataAtual = new Date();
            
            req.body.dataInicio = formatarDataHoraBRparaISO(req.body.dataInicio) || dataAtual
            
            const Joi = require('joi');

            const schemaProdutoEmpresa = Joi.object({
                idEmpresa: Joi.number().required().messages({
                    'number.base': 'Id Empresa Obrigatório.',
                    'number.empty': 'Id Empresa Obrigatório.',
                    'number.required': 'Id Empresa Obrigatório.'
                }),
                idColaborador: Joi.number().required().messages({
                    'number.base': 'Id Colaborador Obrigatório.',
                    'number.empty': 'Id Colaborador Obrigatório.',
                    'number.required': 'Id Colaborador Obrigatório.'
                }),
                idProduto: Joi.number().allow('', null).optional(),
                idChamado: Joi.number().allow('', null).optional(),
                idTipoChamado: Joi.number().allow('', null).optional(),
                textoDescricao: Joi.string().required().messages({
                    'string.base': 'Descrição Obrigatório.',
                    'string.empty': 'Descrição Obrigatório.',
                    'string.required': 'Descrição Obrigatório.'
                }),dataInicio: Joi.date().required().messages({
                    'date.base': 'Nome Produto Obrigatório.',
                    'date.empty': 'Nome Produto Obrigatório.',
                    'date.required': 'Nome Produto Obrigatório.'
                }),
                tempoAtividade: Joi.string().allow('', null).optional(),
            });
        
            // Validação com Joi
            const { error, value } = schemaProdutoEmpresa.validate(req.body);

            // Se encontrar erro na validação sai da rotina
            if (error) {
                return res.status(400).json({ erro: true, mensagem: error.details[0].message });
            }

            // Função para ordenar os dados conforme a estrutura do INSERT
            function prepararDadosParaInsercao(dados) {
                return [
                    dados.idEmpresa,
                    dados.idColaborador,
                    dados.idChamado,
                    dados.idProduto,
                    dados.idTipoChamado,
                    dados.textoDescricao,
                    dados.dataInicio,
                    dados.tempoAtividade
                ]
            };

            // Prepara os dados ordenados
            var parametros = prepararDadosParaInsercao(value);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Busca id da atividade
            let idAtividade = req.params.idAtividade || 0;

            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Se o id da atividade retornou em branco cria uma nova atividade
            // Caso contrário edita os dados
            if (idAtividade == 0 || idAtividade === '' ) {
                
                sql = `
                    INSERT INTO atividades (
                        idEmpresa, 
                        idColaborador,
                        idChamado,
                        idProduto,
                        idTipoChamado,
                        descricao,
                        dataInicio,
                        tempoAtividade
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

                // Executa a inserção no banco de dados
                const [salvaAtividade] = await connection.execute(sql, parametros);

                res.status(201).json({ id: salvaAtividade.insertId });

            } else {

                sql = `
                    UPDATE atividades SET
                        idEmpresa = ?, 
                        idColaborador = ?,
                        idChamado = ?,
                        idProduto = ?,
                        idTipoChamado = ?,
                        descricao = ?,
                        dataInicio = ?,
                        tempoAtividade = ?
                    WHERE id = ?`;
                
                // Adiciona o idAtividade no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idAtividade];

                // Executa a atualização no banco de dados
                const [alteraAtividade] = await connection.execute(sql, parametrosUpdate);

                res.status(201).json({ id: idAtividade });
            }
            
        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao Salvar Dados Atividade: ' + erro.message });
        }  
    }

    // Esta rotina exclui uma atividade
    async deleteExcluiAtividade(req, res){

        try{

            const { idAtividade } = req.params;

            // Conecta com o banco de dados e busca a empresa apontada por idEmpresa
            const connection = await db.connect();
            const [resultado] = await connection.query(
                'DELETE FROM atividades WHERE id = ?',[idAtividade]
            );

            res.json(resultado.affectedRows);

        }catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Ocorreu Erro Ao Excluir Atividade: ' + erro.message })
        }

    }
}

const atividadesController = new AtividadesController();
module.exports = atividadesController;
