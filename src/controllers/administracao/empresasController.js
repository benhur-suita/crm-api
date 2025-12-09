require('dotenv').config();
const db = require('../../config/db');
const crypto = require('crypto');
const saltRounds = 12;

// Classe para tratar as requisições de empresas
class EmpresasController {

    // Carrega lista com todas empresas cadastradas
    async getCarregaListaEmpresas(req, res) {

        try {

            // Busca parâmetros de ordenação e filtro
            const textoBuscaEmpresa = req.query.textoBuscaEmpresa?.trim() || ''

            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaEmpresa
                ? `AND (
                    dadosEmpresa.nomeFantasia LIKE ? OR
                    dadosEmpresa.apelido LIKE ? OR
                    dadosEmpresa.cidade LIKE ? OR
                    dadosEmpresa.uf LIKE ?
                    )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaEmpresa ? 
                [
                    `%${textoBuscaEmpresa}%`, 
                    `%${textoBuscaEmpresa}%`, 
                    `%${textoBuscaEmpresa}%`, 
                    `%${textoBuscaEmpresa}%`
                ] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [quantidadeRegistros] = await connection.query(
                `SELECT COUNT(*) as total FROM empresas dadosEmpresa WHERE 1=1
                    ${clausulaBusca}`, parametrosBusca
            )

            // Salva total de registros da tabela empresas
            const total = quantidadeRegistros[0].total
            
            // Busca parâmetros de pagina, limitee e início do resultado
            const paginaAtual = parseInt(req.query.paginaAtual) || 1;
            const itensPorPagina = parseInt(req.query.itensPorPagina) || total;
            const limite = itensPorPagina === -1 ? total : (itensPorPagina || total);
            const registroSaltar = (paginaAtual - 1) * limite
            const ordenacaoPor = req.query.ordenacaoPor || 'dadosEmpresa.nomeFantasia'
            const direcaoOrdenacao = req.query.direcaoOrdenacao || 'desc'

            // Consulta paginada com ordenação e filtro
            const [rows] = await connection.query(
                `SELECT 
                    dadosEmpresa.id as idEmpresa,
                    dadosEmpresa.nomeFantasia,
                    dadosEmpresa.apelido,
                    dadosEmpresa.pais,
                    dadosEmpresa.uf,
                    dadosEmpresa.cidade,
                    dadosEmpresa.fonePrincipal,
                    dadosEmpresa.urlSite,
                    dadosEmpresa.ativo, 
                    ramo_atividade.nome as ramoAtividade,
                    (SELECT negociacoes_empresas.descricao FROM negociacoes_empresas  
                        WHERE negociacoes_empresas.idEmpresa = dadosEmpresa.id ORDER BY negociacoes_empresas.id DESC LIMIT 1) AS ultimo_status
                FROM empresas dadosEmpresa 
                INNER JOIN ramo_atividade ON ramo_atividade.id = dadosEmpresa.idRamoAtividade WHERE 1=1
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
            res.status(500).json({ erro: true, mensagem: 'Erro ao Buscar Empresas: ' + erro.message })
        }
    }

    // Carrega os dados de uma empresa específica
    async getCarregaEmpresa(req, res){

        try {
            
            // Busca id da empresa
            const { idEmpresa } = req.params;

            // Conecta com o banco de dados e busca a empresa apontada por idEmpresa
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT 
                    nomeFantasia,
                    razaoSocial,
                    apelido,
                    cnpj,
                    inscricaoEstadual,
                    inscricaoMunicipal,
                    idRamoAtividade,
                    idStatusCredito,
                    urlSite,
                    emailPrincipal,
                    fonePrincipal,
                    pais,
                    cep,    
                    uf,
                    cidade,
                    bairro,
                    logradouro,
                    numero,
                    complemento,
                    empresaManutencao,
                    ativo 
                FROM empresas 
                WHERE id = ?`, [idEmpresa]
            );
            if (rows.length === 0) {
                return res.status(404).json({ erro: true, mensagem: 'Empresa Não Encontrada' });
            }
            
            res.json(rows[0]);

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Dados Empresa: ' + erro.message })
        }
    }

    // Salva/Edita dados de uma empresa
    async postSalvaEmpresa(req, res){

        // Converte os campos booleanos para 0 e 1
        req.body.empresaManutencao = req.body.empresaManutencao ? 1 : 0;
        req.body.ativo = req.body.ativo ? 1 : 0;
        
        const Joi = require('joi') // para validação

        // Validação do dados de entrada com Joi
        const schemaEmpresa = Joi.object({
            nomeFantasia: Joi.string().required().messages({
                'string.base': 'Nome Fantasia Obrigatório.',
                'string.empty': 'Nome Fantasia Obrigatório.',
                'string.required': 'Nome Fantasia Obrigatório.'
            }),
            razaoSocial: Joi.string().required().messages({
                'string.base': 'Razão Social Obrigatório.',
                'string.empty': 'Razão Social Obrigatório.',
                'string.required': 'Razão Social Obrigatório.'
            }),
            apelido: Joi.string().allow('', null).optional(),
            cnpj: Joi.string().required().messages({
                'string.base': 'CNPJ Obrigatório.',
                'string.empty': 'CNPJ Obrigatório.',
                'string.required': 'CNPJ Obrigatório.'
            }),
            inscricaoEstadual: Joi.string().required().messages({
                'string.base': 'Inscrição Estadual Obrigatório.',
                'string.empty': 'Inscrição Estadual Obrigatório.',
                'string.required': 'Inscrição Estadual Obrigatório.'
            }),
            inscricaoMunicipal: Joi.string().allow('', null).optional(),
            idRamoAtividade: Joi.number().required().messages({
                'number.base': 'Ramo Atividade Obrigatório.',
                'number.empty': 'Ramo Atividade Obrigatório.',
                'number.required': 'Ramo Atividade Obrigatório.'
            }),
            idStatusCredito: Joi.number().required().messages({
                'number.base': 'Status Crédito.',
                'number.empty': 'Status Crédito.',
                'number.required': 'Status Crédito.'
            }),
            urlSite: Joi.string().required().messages({
                'string.base': 'Site Obrigatório.',
                'string.empty': 'Site Obrigatório.',
                'string.required': 'Site Obrigatório.'
            }),
            emailPrincipal: Joi.string().required().messages({
                'string.base': 'E-mail Obrigatório.',
                'string.empty': 'E-mail Obrigatório.',
                'string.required': 'E-mail Obrigatório.'
            }),
            fonePrincipal: Joi.string().required().messages({
                'string.base': 'Telefone Obrigatório.',
                'string.empty': 'Telefone Obrigatório.',
                'string.required': 'Telefone Obrigatório.'
            }),
            pais: Joi.string().required().messages({
                'string.base': 'País Obrigatório.',
                'string.empty': 'País Obrigatório.',
                'string.required': 'País Obrigatório.'
            }),
            cep: Joi.string().required().messages({
                'string.base': 'Cep Obrigatório.',
                'string.empty': 'Cep Obrigatório.',
                'string.required': 'Cep Obrigatório.'
            }),
            uf: Joi.string().length(2).required().messages({
                'string.base': 'UF Obrigatório.',
                'string.empty': 'UF Obrigatório.',
                'string.required': 'UF Obrigatório.'
            }),
            cidade: Joi.string().required().messages({
                'string.base': 'Cidade Obrigatório.',
                'string.empty': 'Cidade Obrigatório.',
                'string.required': 'Cidade Obrigatório.'
            }),
            bairro: Joi.string().required().messages({
                'string.base': 'Bairro Obrigatório.',
                'string.empty': 'Bairro Obrigatório.',
                'string.required': 'Bairro Obrigatório.'
            }),
            logradouro: Joi.string().required().messages({
                'string.base': 'Logradouro Obrigatório.',
                'string.empty': 'Logradouro Obrigatório.',
                'string.required': 'Logradouro Obrigatório.'
            }),
            numero: Joi.string().required().messages({
                'string.base': 'Número Obrigatório.',
                'string.empty': 'Número Obrigatório.',
                'string.required': 'Número Obrigatório.'
            }),
            complemento: Joi.string().allow(''),
            empresaManutencao: Joi.number().allow(''),
            ativo: Joi.number().required().messages({
                'number.base': 'Ativo Obrigatório.',
                'number.empty': 'Ativo Obrigatório',
                'number.required':'Ativo Obrigatório'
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
                    dados.nomeFantasia,
                    dados.razaoSocial,
                    dados.apelido || '',
                    dados.cnpj,
                    dados.inscricaoEstadual || null,
                    dados.inscricaoMunicipal || null,
                    dados.idRamoAtividade,
                    dados.idStatusCredito,
                    dados.urlSite || null,
                    dados.emailPrincipal,
                    dados.fonePrincipal,
                    dados.pais,
                    dados.cep,
                    dados.uf,
                    dados.cidade,
                    dados.bairro,
                    dados.logradouro,
                    dados.numero,
                    dados.complemento || '',
                    dados.empresaManutencao || false,
                    dados.ativo
                ]
            }

            // Busca id da empresa
            let idEmpresa = req.params.idEmpresa || 0;

            // Prepara os dados ordenados
            const parametros = await prepararDadosParaInsercao(value, idEmpresa);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Se o id da empresa retornou em branco cria uma nova empresa
            // Caso contrário edita os dados
            if (idEmpresa == 0 || idEmpresa === '' ) {
                
                // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia
                const [rows] = await connection.execute(
                    'SELECT id FROM empresas WHERE cnpj = ?',[value.cnpj]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json( { erro: true, mensagem: 'Já Existe Uma Empresa Cadastrada Com Mesmo CNPJ.' });
                };

                // Cria query de inserção de dados
                sql = `
                    INSERT INTO empresas (
                        nomeFantasia, 
                        razaoSocial, 
                        apelido, 
                        cnpj, 
                        inscricaoEstadual, 
                        inscricaoMunicipal,
                        idRamoAtividade, 
                        idStatusCredito, 
                        urlSite,
                        emailPrincipal, 
                        fonePrincipal, 
                        pais, 
                        cep,
                        uf, 
                        cidade, 
                        bairro, 
                        logradouro, 
                        numero, 
                        complemento,
                        empresaManutencao, 
                        ativo
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

                // Executa a inserção no banco de dados
                const [salvaEmpresa] = await connection.execute(sql, parametros);

                res.status(201).json({ idEmpresa: salvaEmpresa.insertId });

            } else {

                // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia e id diferente
                const [rows] = await connection.execute(
                    `SELECT id FROM empresas WHERE id <> ? AND cnpj = ?`,[idEmpresa, value.cnpj]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(500).json({ erro: true, mensagem: 'Já Existe Uma Empresa Cadastrada Com Mesmo CNPJ.' })
                };

                // Para UPDATE também precisamos ordenar os dados corretamente
                sql = `
                    UPDATE empresas SET
                        nomeFantasia = ?, 
                        razaoSocial = ?, 
                        apelido = ?, 
                        cnpj = ?, 
                        inscricaoEstadual = ?, 
                        inscricaoMunicipal = ?,
                        idRamoAtividade = ?, 
                        idStatusCredito = ?, 
                        urlSite = ?, 
                        emailPrincipal = ?,
                        fonePrincipal = ?, 
                        pais = ?, 
                        cep = ?,
                        uf = ?, 
                        cidade = ?, 
                        bairro = ?, 
                        logradouro = ?, 
                        numero = ?, 
                        complemento = ?,
                        empresaManutencao = ?, 
                        ativo = ? WHERE id = ?`;

                // Adiciona o idEmpresa no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idEmpresa];

                // Executa a atualização no banco de dados
                const [alteraEmpresa] = await connection.execute(sql, parametrosUpdate);

                res.status(201).json({ idEmpresa: idEmpresa });
            }
            
        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Salvar Dados da Empresa: ' + erro.message })
        }
    }

    // Exclui empresa do banco de dados
    async deleteExcluiEmpresa(req, res){

        try {
        
            const { id } = req.params;
            
            const connection = await db.connect();
            await connection.query(`UPDATE empresas SET ativo = 0 WHERE id = ?`, [id]);
            
            res.status(201).json({ idEmpresa: id });

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Desativar Empresa: ' + erro.message })
        }
    }

    // Carrega todos colaboradores da empresa que estejam ativos
    async getCarregaListaColaboradores(req, res) {

        // Busca idEmpresa
        const idEmpresa = req.params.idEmpresa

        try {
        
            // Busca parâmetros de ordenação e filtro
            const textoBuscaColaboradorEmpresa = req.query.textoBuscaColaboradorEmpresa?.trim() || ''
            
            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaColaboradorEmpresa
                ? `AND (
                    UPPER(departamento) LIKE ? OR
                    UPPER(nome) LIKE ? OR
                    UPPER(login) LIKE ? OR
                    UPPER(cargo) LIKE ? OR
                    UPPER(sexo) LIKE ? OR
                    UPPER(email) LIKE ? OR
                    UPPER(telefone) LIKE ?
                    )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaColaboradorEmpresa ? [`%${textoBuscaColaboradorEmpresa}%`, 
                                                                    `%${textoBuscaColaboradorEmpresa}%`, 
                                                                    `%${textoBuscaColaboradorEmpresa}%`, 
                                                                    `%${textoBuscaColaboradorEmpresa}%`, 
                                                                    `%${textoBuscaColaboradorEmpresa}%`, 
                                                                    `%${textoBuscaColaboradorEmpresa}%`, 
                                                                    `%${textoBuscaColaboradorEmpresa}%`, 
                                                                    `%${textoBuscaColaboradorEmpresa}%`] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [quantidadeRegistros] = await connection.query(
                `SELECT COUNT(*) as total FROM colaboradores WHERE idEmpresa = ${idEmpresa}
                    ${clausulaBusca}`, parametrosBusca
            )

            // Salva total de registros da tabela empresas
            const total = quantidadeRegistros[0].total

            // Busca parâmetros de pagina, limitee e início do resultado
            const paginaAtual = parseInt(req.query.paginaAtual) || 1;
            const itensPorPagina = parseInt(req.query.itensPorPagina) || total;
            const limite = itensPorPagina === -1 ? total : (itensPorPagina || total);
            const registroSaltar = (paginaAtual - 1) * limite
            const ordenacaoPor = req.query.ordenacaoPor || 'nome'
            const direcaoOrdenacao = req.query.direcaoOrdenacao || 'asc'
            
            // Consulta paginada com ordenação e filtro
            const [rows] = await connection.query(
                `SELECT * FROM colaboradores WHERE idEmpresa = ${idEmpresa}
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
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Lista Colaboradores: ' + erro.message });
        }
    }

    // Carrega um colcaborador identificado por idColaborador
    async getCarregaColaborador(req, res){

        // Busca idColaborador
        const idColaborador = req.params.idColaborador

        try{

            // Busca dados do colaborador
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT
                id, 
                idEmpresa, 
                departamento, 
                nome, 
                login, 
                cargo, 
                sexo, 
                email, 
                telefone, 
                valorHora, 
                ativo FROM colaboradores WHERE id = ?`,[idColaborador]);
            
            rows[0].senha = '';
            
            // Retorna resultado
            res.json({
                data: rows[0] 
            });

        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Colaborador: ' + erro.message });
        }  
    }

    // Cria colaborador da empresa
    async postSalvaColaborador(req, res) {
        
        try {

            // Converte os campos booleanos para 0 e 1
            req.body.ativo = req.body.ativo ? 1 : 0;
            
            // Formata o valor da hora removendo máscara
            req.body.valorHora = req.body.valorHora.replace('R$', '').replace(/\./g, '').replace(',', '.').trim()
            
            const Joi = require('joi') // para validação

            const schemaEmpresa = Joi.object({
                id: Joi.number().required().messages({
                    'number.base': 'Id Colaborador Obrigatório.',
                    'number.empty': 'Id Colaborador Obrigatório.',
                    'number.required': 'Id Colaborador Obrigatório.'
                }),
                idEmpresa: Joi.number().required().messages({
                    'number.base': 'Id Empresa Obrigatório.',
                    'number.empty': 'Id Empresa Obrigatório.',
                    'number.required': 'Id Empresa Obrigatório.'
                }),
                departamento: Joi.string().required().messages({
                    'string.base': 'Departamento Obrigatório.',
                    'string.empty': 'Departamento Obrigatório.',
                    'string.required': 'Departamento Obrigatório.'
                }),
                nome: Joi.string().required().messages({
                    'string.base': 'Nome Colaborador Obrigatório.',
                    'string.empty': 'Nome Colaborador Obrigatório.',
                    'string.required': 'Nome Colaborador Obrigatório.'
                }),
                login: Joi.string().required().messages({
                    'string.base': 'Login Colaborador Obrigatório.',
                    'string.empty': 'Nome Colaborador Obrigatório.',
                    'string.required': 'Nome Colaborador Obrigatório.'
                }),
                senha: Joi.string().allow('', null).optional(),
                confereSenha: Joi.string().allow('', null).optional(),
                cargo: Joi.string().required().messages({
                    'string.base': 'Cargo Colaborador Obrigatório.',
                    'string.empty': 'Cargo Colaborador Obrigatório.',
                    'string.required': 'Cargo Colaborador Obrigatório.'
                }),
                sexo: Joi.number().required().messages({
                    'number.base': 'Sexo Colaborador Obrigatório.',
                    'number.empty': 'Sexo Colaborador Obrigatório.',
                    'number.required': 'Sexo Colaborador Obrigatório.'
                }),
                email: Joi.string().allow('', null).optional(),
                telefone: Joi.string().allow('', null).optional(),
                valorHora: Joi.string().allow('', null).optional(),
                ativo: Joi.number().required().messages({
                    'number.base': 'Ativo/Inativo Obrigatório.',
                    'number.empty': 'Ativo/Inativo Obrigatório.',
                    'number.required': 'Ativo/Inativo Obrigatório.'
                })
            })
        
            // Validação com Joi
            const { error, value } = schemaEmpresa.validate(req.body)

            // Se encontrar erro na validação sai da rotina
            if (error) {
                return res.status(500).json( { erro: true, mensagem: error.details[0].message });
            }

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Busca id do colaborador
            let idColaborador = value.id || 0;

            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Prepara os dados ordenados
            const parametros = await prepararDadosInsercao(value, idColaborador);
                
            // Se o id do colaborador retornou em branco cria um novo colaborador
            // Caso contrário edita os dados
            if (idColaborador == 0 || idColaborador === '' ) {
            
                // Verificação se já existe um colaborador cadastrado com mesmo nome na empresa
                const [rows] = await connection.execute(
                    'SELECT id FROM colaboradores WHERE login = ? AND idEmpresa = ?',[value.login, value.idEmpresa]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json('Login Já Cadastrado Nesta Empresa.');
                };
            
                sql = `
                    INSERT INTO colaboradores (
                        idEmpresa,
                        departamento,
                        nome,
                        login,
                        senha,
                        cargo,
                        sexo,
                        email,
                        telefone,
                        valorHora,
                        ativo
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

                // Executa a inserção no banco de dados
                const [salvaColaborador] = await connection.execute(sql, parametros);

                res.status(201).json({ idColaborador: salvaColaborador.insertId });

            } else {

                if (value.senha != ''){

                    sql = `
                        UPDATE colaboradores SET
                            idEmpresa = ?,
                            departamento = ?,
                            nome = ?,
                            login = ?,
                            senha = ?,
                            cargo = ?,
                            sexo = ?,
                            email = ?,
                            telefone = ?,
                            valorHora = ?,
                            ativo = ? WHERE id = ?`;
                    
                    
                } else {

                    sql = `
                        UPDATE colaboradores SET
                            idEmpresa = ?,
                            departamento = ?,
                            nome = ?,
                            login = ?,
                            cargo = ?,
                            sexo = ?,
                            email = ?,
                            telefone = ?,
                            valorHora = ?,
                            ativo = ? WHERE id = ?`;
                    
                }

                // Adiciona o idColaborador no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idColaborador];

                // Executa a atualização no banco de dados
                const [alteraColaborador] = await connection.execute(sql, parametrosUpdate);

                res.status(201).json({ idColaborador: idColaborador });
            }
            
        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao Salvar Dados Colaborador: ' + erro.message });
        }      
    }  
    
    // Torna inativo o colaborador
    async deleteExcluiColaborador(req, res) {

        try {

            const { id } = req.params;
            
            const connection = await db.connect();
            await connection.query('UPDATE colaboradores SET ativo = 0 WHERE id = ?', [id]);
            
            res.status(201).json({ idColaborador: id });

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Desativar Colaborador: ' + erro.message });
        }
    }

    // Carrega lista de produtos da empresa
    async getCarregaListaProdutosEmpresa(req, res) {
    
        // Carrega todos produtos da empresa
        const idEmpresa = req.params.idEmpresa

        try {
        
            // Busca texto para buscar na tabela 
            const textoBuscaProdutosEmpresa = req.query.textoBuscaProdutosEmpresa?.trim() || ''
            
            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaProdutosEmpresa
                ? `AND (
                    produtos.nome LIKE ?
                    )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaProdutosEmpresa ? [`%${textoBuscaProdutosEmpresa}%`] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [quantidadeRegistros] = await connection.query(
                `SELECT COUNT(*) as total FROM produtos_empresa 
                JOIN produtos on produtos.id = produtos_empresa.idProdutoEmpresa
                WHERE idEmpresa = ${idEmpresa}
                    ${clausulaBusca}`, parametrosBusca
            )

            // Salva total de registros da tabela empresas
            const total = quantidadeRegistros[0].total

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
                    produtos_empresa.id,
                    produtos_empresa.idProdutoEmpresa,
                    produtos.nome, 
                    produtos_empresa.precoTabela,
                    produtos_empresa.quantidadeLicencas,
                    produtos_empresa.precoTotal,
                    produtos_empresa.ativo
                FROM produtos_empresa
                JOIN produtos on produtos.id = produtos_empresa.idProdutoEmpresa WHERE idEmpresa = ${idEmpresa}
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
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Lista Produtos Empresa: ' + erro.message });
        }
    }
    
    // Carrega um determinado produto 
    async getCarregaProdutoEmpresa(req, res){

        // Busca Produto
        const idProduto = req.params.idProduto

        try{

            // Busca dados do colaborador
            const connection = await db.connect();
            const [rows] = await connection.query(
            `SELECT 
                produtos_empresa.id,
                produtos.id AS idProdutoEmpresa,
                produtos_empresa.precoTabela,
                produtos_empresa.quantidadeLicencas,
                produtos_empresa.precoTotal,
                produtos_empresa.ativo
            FROM produtos_empresa
            JOIN produtos on produtos.id = produtos_empresa.idProdutoEmpresa WHERE produtos_empresa.id = ?`, [idProduto]);
            
            // Retorna resultado
            res.json({
                data: rows[0] 
            });

        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Produto Empresa: ' + erro.message });
        }          
    }

    // Busca preço de tabela do produto
    async getBuscaPrecoTabelaProduto(req, res){

        // Busca Produto
        const idProduto = req.params.idProduto

        try{

            // Busca dados do colaborador
            const connection = await db.connect();
            const [rows] = await connection.query(
            `SELECT precoTabela FROM produtos WHERE id = ?`, [idProduto]);
            
            // Retorna resultado
            res.json({
                data: rows[0] 
            });

        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao Busca Preço Tabela do Produto Empresa: ' + erro.message });
        }
    }

    // Salva produtos da empresa
    async postSalvaProdutoEmpresa(req, res){

        try {

            // Converte os campos booleanos para 0 e 1
            req.body.ativo = req.body.ativo ? 1 : 0;

            // Converte prelo de tabela e preço total retirando a mascara
            req.body.precoTabela = req.body.precoTabela.replace('R$', '').replace(/\./g, '').replace(',', '.').trim()
            req.body.precoTotal = req.body.precoTotal.replace('R$', '').replace(/\./g, '').replace(',', '.').trim()

            const Joi = require('joi');

            const schemaProdutoEmpresa = Joi.object({
                id: Joi.number().required().messages({
                    'number.base': 'Id deve ser um número',
                    'number.empty': 'Id Produto Obrigatório.',
                    'any.required': 'Id Produto Obrigatório'
                }),
                idEmpresa: Joi.number().required().messages({
                    'number.base': 'Id Empresa Obrigatório.',
                    'number.empty': 'Id Empresa Obrigatório.',
                    'any.required': 'Id Empresa Obrigatório.'
                }),
                idProdutoEmpresa: Joi.number().required().messages({
                    'number.base': 'Id Produto Obrigatório.',
                    'number.empty': 'Id Produto Obrigatório.',
                    'number.required': 'Id Produto Obrigatório.'
                }),
                produtoEmpresa: Joi.array().required().messages({
                    'array.base': 'Nome Produto Obrigatório.',
                    'array.empty': 'Nome Produto Obrigatório.',
                    'array.required': 'Nome Produto Obrigatório.'
                }),
                quantidadeLicencas: Joi.number().required().messages({
                    'number.base': 'Quantidade Licenças Obrigatório.',
                    'number.empty': 'Quantidade Licenças Obrigatório.',
                    'number.required': 'Quantidade Licenças Obrigatório.'
                }),
                precoTabela: Joi.number().required().messages({
                    'number.base': 'Preço Tabela Licenças Obrigatório.',
                    'number.empty': 'Preço Tabela Licenças Obrigatório.',
                    'number.required': 'Preço Tabela Licenças Obrigatório.'
                }),
                precoTotal: Joi.number().required().messages({
                    'number.base': 'Preço Total Licenças Obrigatório.',
                    'number.empty': 'Preço Total Licenças Obrigatório.',
                    'number.required': 'Preço Total Licenças Obrigatório.'
                }),
                ativo: Joi.number().required().messages({
                    'number.base': 'Ativo Obrigatório.',
                    'number.empty': 'Ativo Obrigatório.',
                    'number.required': 'Ativo Obrigatório.'
                })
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
                    dados.idProdutoEmpresa,
                    dados.precoTabela,
                    dados.quantidadeLicencas,
                    dados.precoTotal,
                    dados.ativo
                ]
            };

            // Prepara os dados ordenados
            var parametros = prepararDadosParaInsercao(value);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Busca id do colaborador
            let idProdutoEmpresa = value.id || 0;

            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Se o id do colaborador retornou em branco cria um novo colaborador
            // Caso contrário edita os dados
            if (idProdutoEmpresa == 0 || idProdutoEmpresa === '' ) {
                
                // Verificação se já existe um produto cadastrado igual na empresa
                const [rows] = await connection.execute(
                    `SELECT id FROM produtos_empresa 
                    WHERE idProdutoEmpresa = ? AND idEmpresa = ?`,[value.idProdutoEmpresa, value.idEmpresa]
                );

                // Se existir sai da api
                if (rows.length > 0) {
                    return res.status(409).json( { erro:true, mensagem: 'Produto Já Cadastrado Nesta Empresa.' });
                };
            
                sql = `
                    INSERT INTO produtos_empresa (
                        idEmpresa, 
                        idProdutoEmpresa,
                        precoTabela,
                        quantidadeLicencas,
                        precoTotal,
                        ativo
                    ) VALUES (?, ?, ?, ?, ?, ?)`;

                // Executa a inserção no banco de dados
                const [salvaProdutoEmpresa] = await connection.execute(sql, parametros);

                res.status(201).json({ id: salvaProdutoEmpresa.insertId });

            } else {

                sql = `
                    UPDATE produtos_empresa SET
                        idEmpresa = ?,
                        idProdutoEmpresa = ?,
                        precoTabela = ?,
                        quantidadeLicencas = ?,
                        precoTotal = ?,
                        ativo = ? WHERE id = ?`;
                
                // Adiciona o idColaborador no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idProdutoEmpresa];

                // Executa a atualização no banco de dados
                const [alteraProdutoEmpresa] = await connection.execute(sql, parametrosUpdate);

                res.status(201).json({ id: idProdutoEmpresa });
            }
            
        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao Salvar Dados Produto Empresa: ' + erro.message });
        }      
    }
    
    async deleteExcluiProdutoEmpresa(req, res){

        try {

            const { id } = req.params;

            const connection = await db.connect();  
            const [result] = await connection.query(`UPDATE produtos_empresa SET ativo = 0 WHERE id = ?`, [id]);
        
            res.status(200).send();

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Editar Produto Empresa:' + erro.message });
        }
    }
}

const bcrypt = require('bcrypt');

// Função para ordenar os dados conforme a estrutura do INSERT
async function prepararDadosInsercao(dados, idColaborador) {

    // Verifica se está alterando o colaborador
    if (idColaborador != 0){

        // Verifica se recebeu senha
        if (dados.senha != ''){
            
            // Criptografa a senha do colaborador
            dados.senha = crypto.createHash('md5').update(dados.senha).digest('hex');

            // Retorna os dados com o campo senha
            return [
                dados.idEmpresa,
                dados.departamento,
                dados.nome,
                dados.login,
                dados.senha,
                dados.cargo,
                dados.sexo,
                dados.email || null,
                dados.telefone || null,
                dados.valorHora || null,
                dados.ativo
            ]

        } else {

            // Retorna os dados sem o campo senha
            return [
                dados.idEmpresa,
                dados.departamento,
                dados.nome,
                dados.login,
                dados.cargo,
                dados.sexo,
                dados.email || null,
                dados.telefone || null,
                dados.valorHora || null,
                dados.ativo
            ]
        }

    } else {

        // Criptografa a senha do colaborador
        dados.senha = await bcrypt.hash(dados.senha, saltRounds); 

        // Novo colaborador, retorna a senha
        return [
            dados.idEmpresa,
            dados.departamento,
            dados.nome,
            dados.login,
            dados.senha,
            dados.cargo,
            dados.sexo,
            dados.email || null,
            dados.telefone || null,
            dados.valorHora || null,
            dados.ativo
        ]

    }
}

const empresasController = new EmpresasController();
module.exports = empresasController;  
