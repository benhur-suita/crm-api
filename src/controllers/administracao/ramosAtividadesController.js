require('dotenv').config();
const db = require('../../config/db');

class RamosAtividadesController {

    // Busca lista dos ramos de atividade cadastrados
    async getCarregaListaRamoAtividade(req, res) {

        try {
        
            // Busca parâmetros de ordenação e filtro
            const textoBuscaRamoAtividade = req.query.textoBuscaRamoAtividade?.trim() || ''

            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaRamoAtividade
                ? `AND (
                    nome LIKE
                )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaRamoAtividade ? 
                [
                    `%${textoBuscaRamoAtividade}%`
                ] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [countResult] = await connection.query(
                `SELECT COUNT(*) as total FROM ramo_atividade WHERE 1=1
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
                    id as idRamoAtividade,
                    nome,
                    ativo FROM ramo_atividade WHERE 1=1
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
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Lista Ramos Atividade: ' + erro.message })
        }
    }

    // Carrega dados do ramo de atividade apontado pelo id
    async getCarregaRamoAtividade(req, res){

        try {
            
            // Busca id da empresa
            const { idRamoAtividade } = req.params;

            // Conecta com o banco de dados e busca a empresa apontada por idEmpresa
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT 
                    id as idRamoAtividade,
                    nome,
                    ativo 
                FROM ramo_atividade
                WHERE id = ?`, [idRamoAtividade]
            );
            if (rows.length === 0) {
                return res.status(404).json({ erro: true, mensagem: 'Ramo Atividade Não Encontrado' });
            }
            
            res.json(rows[0]);

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Dados Ramo Atividade: ' + erro.message })
        }
    }

    // Salva ou altera o ramo de atividade
    async postSalvaRamoAtividade(req, res) {

        // Converte os campos booleanos para 0 e 1
        req.body.ativo = req.body.ativo ? 1 : 0;

        const Joi = require('joi') // para validação
        
        // Validação do dados de entrada com Joi
        const schemaRamoAtividade = Joi.object({
            idRamoAtividade: Joi.number().required().messages({
                'number.base': 'ID Ramo Atividade Obrigatório.',
                'number.empty': 'ID Ramo Atividade Obrigatório.',
                'number.required': 'ID Ramo Atividade Obrigatório.'
            }),
            nome: Joi.string().required().messages({
                'string.empty': 'Nome Ramo Atividade Obrigatório.'
            }),
            ativo: Joi.number().required().messages({
                'number.base': 'Ativo Obrigatório.',
                'number.empty': 'Ativo Obrigatório.',
                'number.required': 'Ativo Obrigatório.'
            })
        })

        try {
            
            // Validação com Joi
            const { error, value } = schemaRamoAtividade.validate(req.body)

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
            let idRamoAtividade = req.params.idRamoAtividade || 0;

            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Se o id da empresa retornou em branco cria uma nova empresa
            // Caso contrário edita os dados
            if (idRamoAtividade == 0 || idRamoAtividade === '' ) {
                
                // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia
                const [rows] = await connection.execute(
                    'SELECT id FROM ramo_atividade WHERE nome = ?',[value.nome]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json( { erro: true, mensagem: 'Ramo Atividade Já Cadastrado.' });
                };

                // Cria query de inserção de dados
                sql = `
                    INSERT INTO ramo_atividade (
                        nome, 
                        ativo
                    ) VALUES (?, ?)`;

                // Executa a inserção no banco de dados
                const [salvaRamoAtividade] = await connection.execute(sql, parametros);

                res.status(201).json({ idRamoAtividade: salvaRamoAtividade.insertId });

            } else {

                // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia e id diferente
                const [rows] = await connection.execute(
                    `SELECT id FROM ramo_atividade WHERE id <> ? AND nome = ?`,[idRamoAtividade, value.nome]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json({ erro: true, mensagem: 'Ramo de Atividade Já Cadastrado.' })
                };

                // Para UPDATE também precisamos ordenar os dados corretamente
                sql = `
                    UPDATE ramo_atividade SET
                        nome = ?, 
                        ativo = ? WHERE id = ?`;

                // Adiciona o idRamoAtividade no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idRamoAtividade];

                // Executa a atualização no banco de dados
                const [alteraRamoAtividade] = await connection.execute(sql, parametrosUpdate);

                res.status(201).json({ idRamoAtividade: idRamoAtividade });
            }
            
        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Salvar Dados Ramo Atividade: ' + erro.message })
        }
    }

    // Desativa o ramo de atividade
    async deleteExcluiRamoAtividade(req, res) {

        try {

            const { id } = req.params;

            const connection = await db.connect();
            await connection.query(`UPDATE ramo_atividade SET ativo = 0 WHERE id = ?`, [id]);            
            res.status(204).send();

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Desativar Ramo Atividade: ' + erro.message });
        }
    }
}

const ramosAtividadesController = new RamosAtividadesController();
module.exports = ramosAtividadesController;     