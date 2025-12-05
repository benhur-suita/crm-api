require('dotenv').config();
const db = require('../../config/db');

class StatusCreditoController {

    async getCarregaListaStatusCredito(req, res) {

        try {
        
            // Busca parâmetros de ordenação e filtro
            const textoBuscaStatusCredito = req.query.textoBuscaStatusCredito?.trim() || ''
            
            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaStatusCredito
                ? `AND (
                    nome LIKE ?
                    )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaStatusCredito ? 
            [
                `%${textoBuscaStatusCredito}%`
            ] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [countResult] = await connection.query(
                `SELECT COUNT(*) as total FROM status_credito WHERE 1=1
                    ${clausulaBusca}`,
                    parametrosBusca
            )

            // Salva total de registros da tabela empresas
            const total = countResult[0].total
            
            // Busca parâmetros de pagina, limitee e início do resultado
            // Busca parâmetros de pagina, limitee e início do resultado
            const paginaAtual = parseInt(req.query.paginaAtual) || 1;
            const itensPorPagina = parseInt(req.query.itensPorPagina) || total;
            const limite = itensPorPagina === -1 ? total : (itensPorPagina || total);
            const registroSaltar = (paginaAtual - 1) * limite
            const ordenacaoPor = req.query.ordenacaoPor || 'nome'
            const direcaoOrdenacao = req.query.direcaoOrdenacao || 'asc'

            // Consulta paginada com ordenação e filtro
            const [rows] = await connection.query(
                `SELECT 
                    id as idStatusCredito,
                    nome,
                    ativo FROM status_credito WHERE 1=1
                    ${clausulaBusca}
                ORDER BY ${ordenacaoPor} ${direcaoOrdenacao}
                LIMIT ? OFFSET ?`,
                [...parametrosBusca, limite, registroSaltar]
            )

            // Retorna resultado da query
            res.json({
                data: rows,
                total,
                paginaAtual,
                limite
            })

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Status Credito: ' + erro.message });
        }
    }

    async getCarregaStatusCredito(req, res){
        
        try {
            
            // Busca id da empresa
            const { idStatusCredito } = req.params;

            // Conecta com o banco de dados e busca a empresa apontada por idEmpresa
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT 
                    id as idStatusCredito,
                    nome,
                    ativo 
                FROM status_credito
                WHERE id = ?`, [idStatusCredito]
            );
            if (rows.length === 0) {
                return res.status(404).json({ erro: true, mensagem: 'Status Crédito Não Encontrado' });
            }
            
            res.json(rows[0]);

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Dados Status Crédito: ' + erro.message })
        }
    }

    async postSalvaStatusCredito(req, res) {

        const Joi = require('joi') // para validação  
                      
            // Validação com Joi
            const schemaEmpresa = Joi.object({
                idStatusCredito: Joi.number().required().messages({
                    'number.base': 'ID Status Crédito Obrigatório.',
                    'number.empty': 'ID Status Crédito Obrigatório.',
                    'number.required': 'ID Status Crédito Obrigatório.'
                }),
                nome: Joi.string().required().messages({
                    'string.base': 'Nome Status Crédito Obrigatório.',
                    'string.empty': 'Nome Status Crédito Obrigatório.',
                    'string.required': 'Nome Status Crédito Obrigatório.'
                }),
                ativo: Joi.boolean().required().messages({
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
                    return res.status(400).json( { erro: true, mensagem:error.details[0].message })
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
                let idStatusCredito = req.params.idStatusCredito || '';
    
                // Cria variável para salvar a query de inserção ou alteração
                var sql = '';
    
                // Se o id da empresa retornou em branco cria uma nova empresa
                // Caso contrário edita os dados
                if (idStatusCredito == 0 || idStatusCredito == '' ) {
    
                    const [rows] = await connection.query('SELECT id FROM status_credito WHERE nome = ?', [value.nome]);
    
                    if (rows.length > 0) {
                        return res.status(409).json({ erro: true, mensagem: 'Status Crédito Já Cadastrado.' });
                    }
    
                    sql = `
                    INSERT INTO status_credito (                                                      
                        nome,
                        ativo) VALUES (?, ?)`;
    
                    // Executa a inserção no banco de dados
                    const [salvaTipoChamado] = await connection.execute(sql, parametros);
    
                    res.status(201).json({ idStatusCredito: salvaTipoChamado.insertId });
    
                } else {
    
                    // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia e id diferente
                    const [rows] = await connection.execute(
                        `SELECT id FROM status_credito WHERE id <> ? AND nome = ?`,[idStatusCredito, value.nome]
                    );
    
                    // Se existir sai da api
                    if (rows.length > 0) {
                        return res.status(409).json({ erro: true, mensagem: 'Status Crédito Já Cadastrado.' });
                    };
    
                    // Para UPDATE também precisamos ordenar os dados corretamente
                    sql = `
                        UPDATE status_credito SET 
                        nome = ?,
                        ativo = ? WHERE id = ?`
    
                    // Adiciona o idStatusCredito no final dos parâmetros para o UPDATE
                    const parametrosUpdate = [...parametros, idStatusCredito];
    
                    // Executa a atualização no banco de dados
                    const [alteraTipoChamado] = await connection.execute(sql, parametrosUpdate);
    
                    res.status(201).json({ idStatusCredito: idStatusCredito });
                }
    
            } catch (erro) {
                res.status(500).json({ erro: true, mensagem: 'Erro ao Salvar Status Crédito: ' + erro.message });
            }
    }

    async deleteStatusCredito(req, res) {

        try {
        
            const { id } = req.params;

            const connection = await db.connect();        
            const [result] = await connection.query('UPDATE status_credito SET ativo = 0 WHERE id = ?', [id]);

            res.status(204).send();

        } catch (erro) {   
            console.erro('Erro ao excluir status de crédito:', erro);
            res.status(500).json({ erro: true, mensagem: 'Erro Excluir Status De Crédito: ' + erro.message });
        }
    }
}

const statusCreditoController = new StatusCreditoController();
module.exports = statusCreditoController;
