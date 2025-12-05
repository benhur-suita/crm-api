require('dotenv').config();
const db = require('../../config/db');
const striptags = require('striptags');
const { formatarDataHoraBRparaISO } = require('../../utils/formataDataBrIso');
const path = require('path');

class NegociacoesController {

    // Carrega lista de negociações
    async getCarregaListaNegociacoes(req, res){

        try {
                
            // Busca parâmetros de ordenação e filtro
            const textoBusca = req.query.textoBusca?.trim() || ''

            // Monta cláusula de filtro
            const clausulaBusca = textoBusca
                ? `AND (UPPER(empresas.nomeFantasia) LIKE '%${textoBusca}%' OR 
                        UPPER(colaboradores.nome) LIKE '%${textoBusca}%' OR
                        UPPER(produtos.nome) LIKE '%${textoBusca}%' OR
                        UPPER(negociacoes_empresas.descricao) LIKE '%${textoBusca}%') )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBusca ? 
                [
                    `%${textoBusca}%`, 
                    `%${textoBusca}%`, 
                    `%${textoBusca}%`, 
                    `%${textoBusca}%`
                ] : []
            
            // Conecta com o banco de dados
            const connection = await db.connect();            
            
            // Busca quantidade de registros
            var [quantidadeRegistros] = await connection.query(
                `SELECT COUNT(*) AS total FROM negociacoes_empresas WHERE 1=1 
                    ${clausulaBusca}`, parametrosBusca
            );
            
            // Salva total de registros da tabela empresas
            const total = quantidadeRegistros[0].total
            
            // Busca parâmetros de pagina, limitee e início do resultado
            const paginaAtual = parseInt(req.query.paginaAtual) || 1;
            const itensPorPagina = parseInt(req.query.itensPorPagina) || total;
            const limite = itensPorPagina === -1 ? total : (itensPorPagina || total);
            const registroSaltar = (paginaAtual - 1) * limite
            const ordenacaoPor = req.query.ordenacaoPor || 'negociacoes_empresas.id'
            const direcaoOrdenacao = req.query.direcaoOrdenacao || 'desc'
            
            var [rows] = await connection.query(
                `SELECT 
                    negociacoes_empresas.id,
                    empresas.nomeFantasia,
                    colaboradores.nome AS colaborador,
                    negociacoes_empresas.dataHoraContato,
                    status_negociacao.nome AS statusNegociacao,
                    GROUP_CONCAT(produtos.nome ORDER BY produtos.nome SEPARATOR ', ') AS produtosInteresse,
                    GROUP_CONCAT(produtos.id ORDER BY produtos.nome SEPARATOR ', ') AS idProdutosInteresse,
                    negociacoes_empresas.descricao
                FROM crmnodenovo.negociacoes_empresas
                INNER JOIN empresas ON empresas.id = negociacoes_empresas.idEmpresa
                INNER JOIN colaboradores ON colaboradores.id = negociacoes_empresas.idColaborador
                INNER JOIN produtos_negociacoes ON produtos_negociacoes.idNegociacao = negociacoes_empresas.id
                INNER JOIN produtos ON produtos.id = produtos_negociacoes.idProduto
                INNER JOIN status_negociacao on status_negociacao.id = negociacoes_empresas.idStatusNegociacao
                WHERE 1=1 ${clausulaBusca}
                GROUP BY 
                    negociacoes_empresas.id,
                    empresas.nomeFantasia,
                    colaboradores.nome,
                    negociacoes_empresas.dataHoraContato,
                    negociacoes_empresas.descricao
                ORDER BY ${ordenacaoPor} ${direcaoOrdenacao}
                LIMIT ? OFFSET ?`,
                [...parametrosBusca, limite, registroSaltar]
            );
            
            // Retorna resultado da query
            // Retorna resultado da query
            res.json({
                data: rows,
                total,
                itensPorPagina,
                limite
            });

        } catch (erro) {
            console.log(erro.message);
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Chamados:' + erro.message });
        }
    }

    // Carrega negociação apontada pelo id
    async getCarregaNegociacao(req, res){

        try {
            
            // Busca id da empresa
            const { idNegociacao } = req.params;

            // Conecta com o banco de dados e busca a empresa apontada por idEmpresa
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT 
                    negociacoes_empresas.id,
                    negociacoes_empresas.idEmpresa,
                    empresas.nomeFantasia,
                    colaboradores.id AS idColaborador,
                    status_negociacao.id as idStatusNegociacao,
                    negociacoes_empresas.dataHoraContato,
                    negociacoes_empresas.descricao
                FROM crmnodenovo.negociacoes_empresas
                INNER JOIN empresas ON empresas.id = negociacoes_empresas.idEmpresa
                INNER JOIN colaboradores ON colaboradores.id = negociacoes_empresas.idColaborador
                INNER JOIN status_negociacao on status_negociacao.id = negociacoes_empresas.idStatusNegociacao
                WHERE negociacoes_empresas.id = ${idNegociacao}`                
            );

            if (rows.length === 0) {
                return res.status(404).json({ erro: true, mensagem: 'Negociação Não Encontrada' });
            }

            const negociacao = rows[0];
            
            // Busca produtos de interesse do cadastro
            const [produtos] = await connection.query(
                `SELECT idProduto FROM produtos_negociacoes 
                 WHERE idNegociacao = ?`, [idNegociacao]);

            // Monta o objeto de resposta
            const resposta = {
                id: negociacao.id,
                idEmpresa: negociacao.idEmpresa,
                nomeFantasia: negociacao.nomeFantasia,
                idColaborador: negociacao.idColaborador,
                idStatusNegociacao: negociacao.idStatusNegociacao,
                dataHoraContato: negociacao.dataHoraContato,
                descricao: negociacao.descricao,
                produtosInteresse: produtos
            };

            res.json({ 
                erro: false,
                data: resposta 
            });

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Dados E-mail: ' + erro.message })
        }
    }

    // Salva atividade se recebeu 0 no id ou edita
    async postSalvaNegociacao(req, res){

        try {
             
            req.body.dataHoraContato = formatarDataHoraBRparaISO(req.body.dataHoraContato)

            const Joi = require('joi');

            const schemaProdutoEmpresa = Joi.object({
                id: Joi.number().required().messages({
                    'number.base': 'Id Obrigatório',
                    'number.empty': 'Id Obrigatório',
                    'any.required': 'Id Obrigatório'
                }),
                idEmpresa: Joi.number().required().messages({
                    'number.base': 'Id Empresa Obrigatório',
                    'number.empty': 'Id Empresa Obrigatório',
                    'any.required': 'Id Empresa Obrigatório'
                }),
                idColaborador: Joi.number().required().messages({
                    'number.base': 'Id Colaborador Obrigatório',
                    'number.empty': 'Id Colaborador Obrigatório',
                    'any.required': 'Id Colaborador Obrigatório'
                }),
                idStatusNegociacao: Joi.number().required().messages({
                    'number.base': 'Status Negociação Obrigatório',
                    'number.empty': 'Status Negociação Obrigatório',
                    'any.required': 'Status Negociação Obrigatório'
                }),
                dataHoraContato: Joi.date().required().messages({
                    'date.base': 'Data Contato Obrigatório',
                    'date.empty': 'Data Contato obrigatória',
                    'any.required': 'Data Contato obrigatória'
                }),
                produtosInteresse: Joi.array().items(Joi.number()).optional().messages({
                    'array.base': 'Produtos de Interesse Obrigatório',
                    'number.empty': 'Produtos de Interesse Obrigatório',
                    'number.required': 'Produtos de Interesse Obrigatório'
                }),
                descricao: Joi.string().required().messages({
                    'string.base': 'Descrição Obrigatório',
                    'string.empty': 'Descrição obrigatória',
                    'any.required': 'Descrição obrigatória'
                }),
                arquivosAnexosNegociacao: Joi.array().allow(null).optional()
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
                    dados.idStatusNegociacao,
                    dados.dataHoraContato,
                    dados.descricao
                ]
            };

            // Prepara os dados ordenados
            var parametros = prepararDadosParaInsercao(value);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Busca id da atividade
            let idNegociacao = req.params.idNegociacao || 0;

            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Se o id da atividade retornou em branco cria uma nova atividade
            // Caso contrário edita os dados
            if (idNegociacao == 0 || idNegociacao === '' ) {
                
                sql = `
                    INSERT INTO negociacoes_empresas (
                        idEmpresa, 
                        idColaborador,
                        idStatusNegociacao,
                        dataHoraContato,
                        descricao
                    ) VALUES (?, ?, ?, ?, ?)`;

                // Executa a inserção no banco de dados
                const [salvaNegociacao] = await connection.execute(sql, parametros);

                // Salva o id da negociação criado
                idNegociacao = salvaNegociacao.insertId;

            } else {

                sql = `
                    UPDATE negociacoes_empresas SET
                        idEmpresa = ?, 
                        idColaborador = ?,
                        idStatusNegociacao = ?,
                        dataHoraContato = ?,
                        descricao = ?                        
                    WHERE id = ?`;
                
                // Adiciona o idNegociacao no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idNegociacao];

                // Executa a atualização no banco de dados
                const [alteraAtividade] = await connection.execute(sql, parametrosUpdate);
            }

            // Remove anexos vinculados ao chamado
            await connection.execute('DELETE FROM produtos_negociacoes WHERE idNegociacao = ?', [idNegociacao]);
        
            for (var produtos = 0; produtos < req.body.produtosInteresse.length; produtos++) {

                await connection.query(`
                    INSERT INTO produtos_negociacoes (
                        idNegociacao,
                        idProduto) VALUES (
                        ?,
                        ?)`,
                        [
                            idNegociacao,
                            req.body.produtosInteresse[produtos]
                        ]
                )
            }

            // Remove anexos vinculados ao chamado
            await connection.execute('DELETE FROM anexos_negociacoes WHERE idNegociacao = ?', [idNegociacao]);
        
            for (var arquivos = 0; arquivos < req.body.arquivosAnexosNegociacao.length; arquivos++) {
            
                // Insere novos anexos vinculados ao chamado
                const nomeSalvo = path.basename(req.body.arquivosAnexosNegociacao[arquivos].path);

                // Insere novos anexos vinculados ao chamado
                await connection.query(
                    `INSERT INTO anexos_negociacoes (
                    idNegociacao, 
                    nomeSalvo,
                    nomeOriginal, 
                    caminhoArquivo, 
                    nomeServidor,
                    tamanhoArquivo,
                    idUnico) VALUES (
                    ?,
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?,
                    ?)`, 
                    [
                        idNegociacao, 
                        nomeSalvo,
                        req.body.arquivosAnexosNegociacao[arquivos].originalName,
                        req.body.arquivosAnexosNegociacao[arquivos].path,
                        req.body.arquivosAnexosNegociacao[arquivos].serverName,
                        req.body.arquivosAnexosNegociacao[arquivos].size,
                        req.body.arquivosAnexosNegociacao[arquivos].uniqueId
                    ]
                );        
            }

            // Retorna com o id da negociação                
            res.status(201).json({ idNegociacao: idNegociacao });
            
        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao Salvar Dados Negociação: ' + erro.message });
        }  
    }

    // Eclui arquivo anexo da negociação
    async deletExcluirArquivoAnexoNegocicacao(req, res){

        // Pega o id do arquivo anexo
        const { uniqueId } = req.params;

        if (uniqueId === 'null') {
            res.status(200).json({ erro: true, mensagem: 'Arquivo Ainda Não Foi Salvo.'});
        }

        try {
        
            // Conecta com o banco de dados
            const connection = await db.connect();    

            // Executa a query para deletar o arquivo anexo
            const [result] = await connection.query('DELETE FROM anexos_negociacoes WHERE idUnico = ?', [uniqueId]);
        
            // Verifica se o arquivo foi encontrado
            if (result.affectedRows === 0) {
                res.status(200).json({ erro: true, messagem: 'Arquivo Ainda Não Foi Salvo.' });
            } else {
                res.status(200).json({ erro: false, messagem: 'Arquivo Removido Com Sucesso' });
            }
        
        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Remover Arquivo Anexo:' + erro.message });
        }

    }


    async deleteExcluiNegociacao(req, res){

    }

}

const negociacoesController = new NegociacoesController();
module.exports = negociacoesController;
