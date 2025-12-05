require('dotenv').config();
const db = require('../../config/db');

class EmailController {

    // Busca lista dos e-mail cadastrados
    async getCarregaListaEmail(req, res) {

        try {
        
            // Busca parâmetros de ordenação e filtro
            const textoBuscaEmail = req.query.textoBuscaEmail?.trim() || ''

            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaEmail
                ? `AND (
                    nome LIKE ? OR
                    endereco LIKE ? OR
                    porta LIKE ? OR
                    servico LIKE ? OR
                    usuario LIKE ?
                )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaEmail ? 
                [
                    `%${textoBuscaEmail}%`
                ] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [countResult] = await connection.query(
                `SELECT COUNT(*) as total FROM provedor_email WHERE 1=1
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
                    id as idEmail,
                    nome,
                    email_fonte,
                    servidor,
                    porta,
                    usuario,
                    senha,
                    nome_remetente,
                    ativo,
                    prioridade FROM provedor_email WHERE 1=1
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
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Lista Email: ' + erro.message })
        }
    }

    // Carrega dados do e-mail apontado pelo id
    async getCarregaEmail(req, res){

        try {
            
            // Busca id da empresa
            const { idEmail } = req.params;

            // Conecta com o banco de dados e busca a empresa apontada por idEmpresa
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT 
                    id as idEmail,
                    nome,
                    email_fonte,
                    servidor,
                    porta,
                    usuario,
                    senha,
                    nome_remetente,
                    ativo,
                    prioridade FROM provedor_email 
                WHERE id = ?`, [idEmail]
            );
            if (rows.length === 0) {
                return res.status(404).json({ erro: true, mensagem: 'E-mail Não Encontrado' });
            }
            
            res.json(rows[0]);

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Dados E-mail: ' + erro.message })
        }
    }

    // Salva ou altera o e-mail
    async postSalvaEmail(req, res) {

        const Joi = require('joi') // para validação
        
        // Validação do dados de entrada com Joi
        const schemaEmpresa = Joi.object({
            idEmail: Joi.number().required().messages({
                'number.base': 'ID Email Obrigatório.',
                'number.empty': 'ID Email Obrigatório.',
                'number.required': 'ID Email Obrigatório.'
            }),
            nome: Joi.string().required().messages({
                'string.base': 'Nome E-mail Obrigatório.',
                'number.empty': 'ID Email Obrigatório.',
                'number.required': 'ID Email Obrigatório.'
            }),
            email_fonte: Joi.string().required().messages({
                'string.base': 'E-mail Obrigatório.',
                'number.empty': 'ID Email Obrigatório.',
                'number.required': 'ID Email Obrigatório.'
            }),
            servidor: Joi.string().required().messages({
                'string.base': 'Endereço Obrigatório.',
                'number.empty': 'ID Email Obrigatório.',
                'number.required': 'ID Email Obrigatório.'
            }),
            porta: Joi.number().required().messages({
                'number.base': 'Porta Obrigatório.',
                'number.empty': 'ID Email Obrigatório.',
                'number.required': 'ID Email Obrigatório.'
            }),
            usuario: Joi.string().required().messages({
                'string.base': 'Usuário Obrigatório.',
                'number.empty': 'ID Email Obrigatório.',
                'number.required': 'ID Email Obrigatório.'
            }),
            senha: Joi.string().required().messages({
                'string.base': 'Senha Obrigatório.',
                'number.empty': 'ID Email Obrigatório.',
                'number.required': 'ID Email Obrigatório.'
            }),
            nome_remetente: Joi.string().required().messages({
                'string.base': 'Remetente Obrigatório.',
                'number.empty': 'Remetente Obrigatório.',
                'number.required': 'Remetente Obrigatório.'
            }),
            ativo: Joi.boolean().required().messages({
                'number.base': 'Ativo Obrigatório.',
                'number.empty': 'ID Email Obrigatório.',
                'number.required': 'ID Email Obrigatório.'
            }),
            prioridade: Joi.number().required().messages({
                'number.base': 'Prioridade Obrigatório.',
                'number.empty': 'Prioridade Obrigatório.',
                'number.required': 'Prioridade Obrigatório.'
            }),
        })

        try {
            
            // Validação com Joi
            const { error, value } = schemaEmpresa.validate(req.body)

            // Se encontrar erro na validação sai da rotina
            if (error) {

                return res.status(400).json({
                    erro: true,
                    mensagem: error.details[0].message
                })
            }

            // Função para ordenar os dados conforme a estrutura do INSERT
            function prepararDadosParaInsercao(dados) {
                return [
                    dados.nome, 
                    dados.email_fonte,
                    dados.servidor,
                    dados.porta,
                    dados.usuario,
                    dados.senha,
                    dados.nome_remetente,
                    dados.prioridade,
                    dados.ativo
                ]
            }

            // Prepara os dados ordenados
            const parametros = prepararDadosParaInsercao(value);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Busca id da empresa
            let idEmail = req.params.idEmail || 0;

            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Se o id da empresa retornou em branco cria uma nova empresa
            // Caso contrário edita os dados
            if (idEmail == 0 || idEmail === '' ) {
                
                // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia
                const [rows] = await connection.execute(
                    'SELECT id FROM provedor_email WHERE nome = ?',[value.nome]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json( { erro: true, mensagem: 'E-mail Já Cadastrado.' });
                };

                // Cria query de inserção de dados
                sql = `
                    INSERT INTO provedor_email (
                        nome, 
                        email_fonte,
                        servidor,
                        porta,
                        usuario,
                        senha,
                        nome_remetente,
                        prioridade,
                        ativo
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

                // Executa a inserção no banco de dados
                const [salvaEmail] = await connection.execute(sql, parametros);

                res.status(201).json({ idEmail: salvaEmail.insertId });

            } else {

                // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia e id diferente
                const [rows] = await connection.execute(
                    `SELECT id FROM provedor_email WHERE id <> ? AND nome = ?`,[idEmail, value.nome]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(500).json({ erro: true, mensagem: 'Serviço E-mail Já Cadastrado.' })
                };

                // Para UPDATE também precisamos ordenar os dados corretamente
                sql = `
                    UPDATE provedor_email SET
                        nome = ?, 
                        email_fonte = ?,
                        servidor = ?,
                        porta = ?,
                        usuario = ?,
                        senha = ?,
                        nome_remetente = ?,
                        prioridade = ?,
                        ativo = ? WHERE id = ?`;

                // Adiciona o idEmail no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idEmail];

                // Executa a atualização no banco de dados
                const [alteraRamoAtividade] = await connection.execute(sql, parametrosUpdate);

                res.status(201).json({ idEmail: idEmail });
            }
            
        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Salvar Dados Serviço E-mail: ' + erro.message })
        }
    }

    // Desativa o ramo de atividade
    async deleteExcluiEmail(req, res) {

        try {

            const { id } = req.params;

            const connection = await db.connect();
            await connection.query(`UPDATE provedor_email SET ativo = 0 WHERE id = ?`, [id]);            
            res.status(204).send();

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Desativar E-mail: ' + erro.message });
        }
    }
}

const emailController = new EmailController();
module.exports = emailController;