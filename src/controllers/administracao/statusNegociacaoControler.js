require('dotenv').config();
const db = require('../../config/db');

class StatusClienteController {

    async getCarregaListaStatusNegociacao(req, res) {

        try {
                
            // Busca parâmetros de ordenação e filtro
            const textoBuscaStatusNegociacao = req.query.textoBuscaStatusNegociacao?.trim() || ''

            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaStatusNegociacao
                ? `AND (
                    nome LIKE ?
                )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaStatusNegociacao ? 
                [
                    `%${textoBuscaStatusNegociacao}%`
                ] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [countResult] = await connection.query(
                `SELECT COUNT(*) as total FROM status_negociacao WHERE 1=1
                    ${clausulaBusca}`, parametrosBusca
            )

            // Salva total de registros da tabela empresas
            const total = countResult[0].total
            
            // Busca parâmetros de pagina, limitee e início do resultado
            const paginaAtual = parseInt(req.query.paginaAtual) || 1;
            const itensPorPagina = parseInt(req.query.itensPorPagina) || total;
            const limite = itensPorPagina === -1 ? total : (itensPorPagina || total);
            const registroSaltar = (paginaAtual - 1) * limite
            const ordenacaoPor = req.query.ordenacaoPor || 'nome'
            const direcaoOrdenacao = req.query.direcaoOrdenacao || 'desc'

            // Consulta paginada com ordenação e filtro
            const [rows] = await connection.query(
                `SELECT 
                    id as idStatusNegociacao,
                    nome,
                    ativo FROM status_negociacao WHERE 1=1
                ${clausulaBusca}
                ORDER BY ${ordenacaoPor} ${direcaoOrdenacao}
                LIMIT ? OFFSET ?`,
                [...parametrosBusca, limite, registroSaltar]
            )

            // Retorna resultado da query
            res.json({
                data: rows,
                total,
                itensPorPagina,
                limite
            })

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Lista Status Negociação: ' + erro.message })
        }
    }

    // Carrega dados do ramo de atividade apontado pelo id
    async getCarregaStatusNegociacao(req, res){

        try {
            
            // Busca id da empresa
            const { idStatusNegociacao } = req.params;

            // Conecta com o banco de dados e busca a empresa apontada por idEmpresa
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT 
                    id as idStatusNegociacao,
                    nome,
                    ativo 
                FROM status_negociacao
                WHERE id = ?`, [idStatusNegociacao]
            );
            if (rows.length === 0) {
                return res.status(404).json({ erro: true, mensagem: 'Status Negociação Não Encontrado' });
            }
            
            res.json(rows[0]);

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Dados Status Negociação: ' + erro.message })
        }
    }
    
    // Salva ou atualiza status de crédito
    async postSalvaStatusNegociacao(req, res) {

        // Converte os campos booleanos para 0 e 1
        req.body.ativo = req.body.ativo ? 1 : 0;

        const Joi = require('joi')
                
        // Validação do dados de entrada com Joi
        const schemaEmpresa = Joi.object({
            idStatusNegociacao: Joi.number().required().messages({
                'number.base': 'ID Status Negociação Obrigatório.',
                'number.empty': 'ID Status Negociação Obrigatório.',
                'number.required': 'ID Status Negociação Obrigatório.'
            }),
            nome: Joi.string().required().messages({
                'string.base': 'Nome Status Negociação Obrigatório.',
                'string.empty': 'Nome Status Negociação Obrigatório.',
                'string.required': 'Nome Status Negociação Obrigatório.'
            }),
            ativo: Joi.number().required().messages({
                'number.base': 'Ativo Obrigatório.',
                'number.empty': 'Ativo Obrigatório.',
                'number.required': 'Ativo Obrigatório.'
            })
        })

        try {
            
            // Validação com Joi
            const { error, value } = schemaEmpresa.validate(req.body)

            // Se encontrar erro na validação sai da rotina
            if (error) {

                return res.status(400).json({ erro: true, mensagem: error.details[0].message });
            }

            // Função para ordenar os dados conforme a estrutura do INSERT
            function prepararDadosParaInsercao(dados) {
                return [
                    dados.nome,
                    dados.ativo
                ]
            }

            // Prepara os dados ordenados
            const parametros = prepararDadosParaInsercao(value);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Busca id da empresa
            let idStatusNegociacao = req.params.idStatusNegociacao || 0;

            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Se o id da empresa retornou em branco cria uma nova empresa
            // Caso contrário edita os dados
            if (idStatusNegociacao == 0 || idStatusNegociacao === '' ) {
                
                // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia
                const [rows] = await connection.execute(
                    'SELECT id FROM status_negociacao WHERE nome = ?',[value.nome]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json( { erro: true, mensagem: 'Status Negociação Já Cadastrado.' });
                };

                // Cria query de inserção de dados
                sql = `
                    INSERT INTO status_negociacao (
                        nome, 
                        ativo
                    ) VALUES (?, ?)`;

                // Executa a inserção no banco de dados
                const [salvaRamoAtividade] = await connection.execute(sql, parametros);

                res.status(201).json({ idStatusNegociacao: salvaRamoAtividade.insertId });

            } else {

                // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia e id diferente
                const [rows] = await connection.execute(
                    `SELECT id FROM status_negociacao WHERE id <> ? AND nome = ?`,[idStatusNegociacao, value.nome]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json({ erro: true, mensagem: 'Status Negociação Já Cadastrado.' })
                };

                // Para UPDATE também precisamos ordenar os dados corretamente
                sql = `
                    UPDATE status_negociacao SET
                        nome = ?, 
                        ativo = ? WHERE id = ?`;

                // Adiciona o idStatusNegociacao no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idStatusNegociacao];

                // Executa a atualização no banco de dados
                const [alteraRamoAtividade] = await connection.execute(sql, parametrosUpdate);

                res.status(201).json({ idStatusNegociacao: idStatusNegociacao });
            }
            
        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Salvar Dados Status Negociação: ' + erro.message })
        }
    }

    async deleteExcluiStatusNegociacaoCliente(req, res) {

        try
        {
            
            const { id } = req.params;

            const connection = await db.connect();
            const [result] = await connection.query('DELETE FROM status_negociacao WHERE id = ?', [id]);

            res.status(204).send();

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao excluir status de cliente: ' + erro.message });
        }
    }
}

const statusClienteController = new StatusClienteController();
module.exports = statusClienteController;