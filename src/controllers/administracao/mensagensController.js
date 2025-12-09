require('dotenv').config();
const db = require('../../config/db');

class MensagensController {

    // Carrega lista de provedores de e-mail
    async getCarregaListaProvedores(req, res){

        try{

            // Conecta com banco de dados
            const connection = await db.connect()

            // Consulta paginada com ordenação e filtro
            const [rows] = await connection.query(
                `SELECT 
                    id as idProvedor,
                    nome as provedor FROM provedor_email WHERE ATIVO = 1`
            )

            res.json({ data: rows })

        }catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Lista Mensagens: ' + erro.message })
        }
    }    
    
    // Busca lista de mensagens cadastradas
    async getCarregaListaMensagens(req, res) {

        try {
        
            // Busca parâmetros de ordenação e filtro
            const textoBuscaMensagem = req.query.textoBuscaMensagem?.trim() || ''

            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaMensagem
                ? `AND (
                    mensagens_email.mensagem LIKE ? OR
                    provedor_email.nome LIKE ?
                )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaMensagem ? 
                [
                    `%${textoBuscaMensagem}%,
                     %${textoBuscaMensagem}%`
                ] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [countResult] = await connection.query(
                `SELECT COUNT(*) as total FROM mensagens_email WHERE 1=1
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
                    mensagens_email.id as idMensagem,
                    provedor_email.id as idProvedor,
                    provedor_email.nome as provedor,
                    mensagens_email.assunto,
                    mensagens_email.ativo
                FROM mensagens_email
                LEFT JOIN provedor_email on provedor_email.id = mensagens_email.idProvedor WHERE 1=1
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
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Lista Mensagens: ' + erro.message })
        }
    }

    // Carrega dados da mensagem apontado pelo id
    async getCarregaMensagem(req, res){

        try {
            
            // Busca id da empresa
            const { idMensagem } = req.params;

            // Conecta com o banco de dados e busca a empresa apontada por idEmpresa
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT 
                    id as idMensagem,
                    idProvedor,
                    assunto,
                    mensagem,
                    fonte,
                    tamanho,
                    ativo 
                FROM mensagens_email
                WHERE id = ?`, [idMensagem]
            );
            if (rows.length === 0) {
                return res.status(404).json({ erro: true, mensagem: 'Mensagem Não Encontrada' });
            }
            
            res.json(rows[0]);

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Dados Mensagem: ' + erro.message })
        }
    }

    // Salva ou altera mensagem
    async postSalvaMensagem(req, res) {

         // Converte os campos booleanos para 0 e 1
        req.body.ativo = req.body.ativo ? 1 : 0;
        
        const Joi = require('joi') // para validação
        
        // Validação do dados de entrada com Joi
        const schemaEmpresa = Joi.object({
            idMensagem: Joi.number().required().messages({
                'number.base': 'ID Mensagem Obrigatório.',
                'number.empty': 'ID Mensagem Obrigatório.',
                'number.required': 'ID Mensagem Obrigatório.'
            }),
            idProvedor: Joi.number().required().messages({
                'number.base': 'ID Provedor Obrigatório.',
                'number.empty': 'ID Provedor Obrigatório.',
                'number.required': 'ID Provedor Obrigatório.'
            }),
            provedor: Joi.array().required().messages({
                'string.base': 'Provedor Obrigatório.',
                'string.empty': 'Provedor Obrigatório.',
                'string.required': 'Provedor Obrigatório.'
            }),            
            assunto: Joi.string().required().messages({
                'string.base': 'Título Obrigatório.',
                'string.empty': 'Título Obrigatório.',
                'string.required': 'Título Obrigatório.'
            }),
            mensagem: Joi.string().required().messages({
                'string.base': 'Mensagem Obrigatório.',
                'string.empty': 'Mensagem Obrigatório.',
                'string.required': 'Mensagem Obrigatório.'
            }),
            fonte: Joi.string().required().messages({
                'string.base': 'Fonte Obrigatório.',
                'string.empty': 'Fonte Obrigatório.',
                'string.required': 'Fonte Obrigatório.'
            }),
            tamanho: Joi.string().required().messages({
                'string.base': 'Corpo Obrigatório.',
                'string.empty': 'Corpo Obrigatório.',
                'string.required': 'Corpo Obrigatório.'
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
                    dados.idProvedor,
                    dados.assunto,
                    dados.mensagem,
                    dados.fonte,
                    dados.tamanho,
                    dados.ativo
                ]
            }

            // Prepara os dados ordenados
            const parametros = prepararDadosParaInsercao(value);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Busca id da empresa
            let idMensagem = req.params.idMensagem || 0;

            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Se o id da empresa retornou em branco cria uma nova empresa
            // Caso contrário edita os dados
            if (idMensagem == 0 || idMensagem === '' ) {
                
                // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia
                const [rows] = await connection.execute(
                    'SELECT id FROM mensagens_email WHERE assunto = ?',[value.assunto]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json( { erro: true, mensagem: 'Título Já Cadastrado.' });
                };

                // Cria query de inserção de dados
                sql = `
                    INSERT INTO mensagens_email (
                        idProvedor,    
                        assunto, 
                        mensagem,
                        fonte,
                        tamanho,
                        ativo
                    ) VALUES (?, ?, ?, ?, ?, ?)`;

                // Executa a inserção no banco de dados
                const [salvaMensagem] = await connection.execute(sql, parametros);

                res.status(201).json({ idMensagem: salvaMensagem.insertId });

            } else {

                // Verificação se já existe uma empresa cadastrada com mesmo assunto fantasia e id diferente
                const [rows] = await connection.execute(
                    `SELECT id FROM mensagens_email WHERE id <> ? AND assunto = ?`,[idMensagem, value.assunto]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json({ erro: true, mensagem: 'Assunto Já Cadastrado.' })
                };

                // Para UPDATE também precisamos ordenar os dados corretamente
                sql = `
                    UPDATE mensagens_email SET
                        idProvedor = ?, 
                        assunto = ?,
                        mensagem = ?,
                        fonte = ?,
                        tamanho = ?,
                        ativo = ? WHERE id = ?`;

                // Adiciona o idMensagem no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idMensagem];

                // Executa a atualização no banco de dados
                const [alteraMensagem] = await connection.execute(sql, parametrosUpdate);

                res.status(201).json({ idMensagem: idMensagem });
            }
            
        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Salvar Dados Mensagem: ' + erro.message })
        }
    }

    // Desativa mensagem
    async deleteExcluiMensagem(req, res) {

        try {

            const { id } = req.params;

            const connection = await db.connect();
            await connection.query(`UPDATE mensagens_email SET ativo = 0 WHERE id = ?`, [id]);            
            res.status(204).send();

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Desativar Mensagem: ' + erro.message });
        }
    }
}

const mensagensController = new MensagensController();
module.exports = mensagensController;