require('dotenv').config();
const db = require('../../config/db');
const striptags = require('striptags');
const path = require('path');
const { formatarDataHoraBRparaISO } = require('../../utils/formataDataBrIso');
const axios = require('axios');

class ChamadosController {

    // Busca todos chamados limitados pelas variáveis limite e offset
    async getCarregaListaChamados(req, res) {

    try {

        // Busca id do colaborador logado
        const idUsuarioLogado = req.query.idColaborador;

        // Processa o filtro de status dos chamados
        const raw = req.query.filtroChamados;
        
        // Transforma a string em um array, removendo aspas simples e espaços
        const filtroChamados = raw.replace(/'/g, '').split(',');
        
        // Cria placeholders para a query SQL
        const placeholders = filtroChamados.map(() => '?').join(',');
        
        // Parâmetros para a query SQL
        const parametrosQuery = [...filtroChamados];

        // Conecta com o banco de dados
        const connection = await db.connect();

        // Verifica se recebeu algum texto para busca
        if (req.query.textoBusca) {
        
        let textoBusca = striptags(req.query.textoBusca).toUpperCase();

        // Verifica se o texto de busca é um número (ID do chamado)
        if (!isNaN(textoBusca) && isFinite(textoBusca)) {
        
            var queryBusca = `chamados.id = ${textoBusca}`;

        } else {

            var queryBusca = `UPPER(empresas.nomeFantasia) LIKE '%${textoBusca}%' OR 
                            UPPER(chamados.solicitado) LIKE '%${textoBusca}%' OR
                            UPPER(chamados.executado) LIKE '%${textoBusca}%' OR
                            UPPER(chamados.pendencia) LIKE '%${textoBusca}%' OR
                            UPPER(chamados.prioridade) LIKE '%${textoBusca}%' OR 
                            UPPER(chamados.status) LIKE '%${textoBusca}%' OR 
                            UPPER(tipos_chamados.nome) LIKE '%${textoBusca}%' OR 
                            UPPER(chamados.tagChamado) LIKE '%${textoBusca}%' OR
                            UPPER(chamados.descricaoOrcamento) LIKE '%${textoBusca}%' OR
                            UPPER(apontado.nome) LIKE '%${textoBusca}%' OR
                            UPPER(solicitante.nome) LIKE '%${textoBusca}%' OR
                            UPPER(comentarios_chamado.textoComentario) LIKE '%${textoBusca}%' `;
        }

        var [rows] = await connection.query(`
            SELECT
                chamados.id as idChamado, 
                chamados.status AS Status,
                empresas.nomeFantasia AS Cliente,
                solicitante.nome AS Solicitante,
                chamados.prioridade AS Prioridade,
                IF(ISNULL(chamados.dataAbertura), '', DATE_FORMAT(chamados.dataAbertura, '%d/%m/%Y %H:%i')) AS Abertura,
                IF(ISNULL(chamados.dataPendencia), '', DATE_FORMAT(chamados.dataPendencia, '%d/%m/%Y %H:%i')) AS Pendente,
                IF(ISNULL(chamados.dataConclusao), '', DATE_FORMAT(chamados.dataConclusao, '%d/%m/%Y %H:%i')) AS Concluído,
                tipos_chamados.nome AS Tipo,
                IF(ISNULL(chamados.tagChamado), '', chamados.tagChamado) AS Tag,
                MAX(CASE 
                    WHEN comentarios_chamado.comentarioLido = 0 
                    AND comentarios_chamado.idComentou != ${idUsuarioLogado}
                    THEN 1 
                    ELSE 0 
                END) AS existeComentario,
                GROUP_CONCAT(DISTINCT apontado.nome SEPARATOR ', ') AS Recursos
            FROM chamados 
                JOIN tipos_chamados ON tipos_chamados.id = chamados.idTipoChamado 
                JOIN empresas ON empresas.id = chamados.idEmpresa 
                JOIN colaboradores AS solicitante ON solicitante.id = chamados.idAbriuChamado
                LEFT JOIN recursos_chamado AS rc1 ON rc1.idChamado = chamados.id 
                LEFT JOIN colaboradores AS apontado ON apontado.id = rc1.idColaborador
                LEFT JOIN comentarios_chamado ON comentarios_chamado.idChamado = chamados.id
            WHERE ${queryBusca}
            GROUP BY chamados.id, chamados.status, empresas.nomeFantasia, solicitante.nome,
                    chamados.prioridade, chamados.dataAbertura, chamados.dataPendencia,
                    chamados.dataConclusao, tipos_chamados.nome, chamados.tagChamado
            ORDER BY ${req.query.ordenacaoPor} ${req.query.direcaoOrdenacao}`);

        } else {
        
            // Busca os chamados com os recursos associados
            // Utiliza GROUP_CONCAT para agregar os recursos associados a cada chamado
            var [rows] = await connection.query(`
                SELECT
                    chamados.id as idChamado, 
                    chamados.status AS Status,
                    empresas.nomeFantasia AS Cliente,
                    solicitante.nome AS Solicitante,
                    chamados.prioridade AS Prioridade,
                    IF(ISNULL(chamados.dataAbertura), '', DATE_FORMAT(chamados.dataAbertura, '%d/%m/%Y %H:%i')) AS Abertura,
                    IF(ISNULL(chamados.dataPendencia), '', DATE_FORMAT(chamados.dataPendencia, '%d/%m/%Y %H:%i')) AS Pendente,
                    IF(ISNULL(chamados.dataConclusao), '', DATE_FORMAT(chamados.dataConclusao, '%d/%m/%Y %H:%i')) AS Concluído,
                    tipos_chamados.nome AS Tipo,
                    IF(ISNULL(chamados.tagChamado), '', chamados.tagChamado) AS Tag,
                    MAX(CASE 
                        WHEN comentarios_chamado.comentarioLido = 0 
                        AND comentarios_chamado.idComentou != ${idUsuarioLogado}
                        THEN 1 
                        ELSE 0 
                    END) AS existeComentario,
                    GROUP_CONCAT(DISTINCT apontado.nome SEPARATOR ', ') AS Recursos
                FROM chamados 
                    JOIN tipos_chamados ON tipos_chamados.id = chamados.idTipoChamado 
                    JOIN empresas ON empresas.id = chamados.idEmpresa 
                    JOIN colaboradores AS solicitante ON solicitante.id = chamados.idAbriuChamado
                    LEFT JOIN recursos_chamado AS rc1 ON rc1.idChamado = chamados.id 
                    LEFT JOIN colaboradores AS apontado ON apontado.id = rc1.idColaborador
                    LEFT JOIN comentarios_chamado ON comentarios_chamado.idChamado = chamados.id
                WHERE chamados.status IN (${placeholders})
                GROUP BY chamados.id, chamados.status, empresas.nomeFantasia, solicitante.nome,
                        chamados.prioridade, chamados.dataAbertura, chamados.dataPendencia,
                        chamados.dataConclusao, tipos_chamados.nome, chamados.tagChamado
                ORDER BY ${req.query.ordenacaoPor} ${req.query.direcaoOrdenacao}`,parametrosQuery);
        }

            res.json( { retornoApi: rows })

    } catch (erro) {
        console.log(erro.message);
        res.status(500).json({ erro: true, mensagem: 'Erro Buscar Chamados:' + erro.message });
    }
    }

    // Busca todos registros de um chamado apontado por idEmpresa
    async getCarregaListaRegistrosChamado(req, res){
        
        try {

            // Busca idEmpresa que deve mostrar os chamados
            const { idChamado } = req.params;
        
            // Conecta com o banco de dados
            const connection = await db.connect();

            // Busca registos do chamado usando os parâmetros de busca
            var [rows] = await connection.query(`
                SELECT 
                    registro_chamados.id,
                    empresas.nomeFantasia,
                    registro_chamados.status,
                    registro_chamados.versaoChamado,
                    registro_chamados.dataRegistro
                FROM crmnodenovo.registro_chamados
                INNER JOIN empresas on empresas.id = registro_chamados.idEmpresa WHERE registro_chamados.idChamado = ?
                ORDER BY registro_chamados.versaoChamado DESC`,[idChamado]);
            
            res.json({ data: rows })

        } catch (erro) {
            console.log(erro.message);
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Chamados:' + erro.message });
        }
    }

    // Função qe carrega a lista de todos chamados da empresa apontada por idEmpresa
    async getCarregaListaChamadosEmpresa(req, res){

        try {

            // Busca idEmpresa que deve mostrar os chamados
            const { idEmpresa } = req.params;
        
            // Busca id do colaborador logado
            const idUsuarioLogado = req.query.idColaborador;

            // Processa o filtro de status dos chamados
            const raw = req.query.filtroChamados;
            
            // Transforma a string em um array, removendo aspas simples e espaços
            const filtroChamados = raw.replace(/'/g, '').split(',');
            
            // Cria placeholders para a query SQL
            const placeholders = filtroChamados.map(() => '?').join(',');
            
            // Parâmetros para a query SQL
            const parametrosQuery = [...filtroChamados];

            // Conecta com o banco de dados
            const connection = await db.connect();

            // Verifica se recebeu algum texto para busca
            if (req.query.textoBusca) {
            
            let textoBusca = striptags(req.query.textoBusca).toUpperCase();

            // Verifica se o texto de busca é um número (ID do chamado)
            if (!isNaN(textoBusca) && isFinite(textoBusca)) {
            
                var queryBusca = `chamados.id = ${textoBusca}`;

            } else {

                var queryBusca = `(UPPER(empresas.nomeFantasia) LIKE '%${textoBusca}%' OR 
                                    UPPER(chamados.solicitado) LIKE '%${textoBusca}%' OR
                                    UPPER(chamados.executado) LIKE '%${textoBusca}%' OR
                                    UPPER(chamados.pendencia) LIKE '%${textoBusca}%' OR
                                    UPPER(chamados.prioridade) LIKE '%${textoBusca}%' OR 
                                    UPPER(chamados.status) LIKE '%${textoBusca}%' OR 
                                    UPPER(tipos_chamados.nome) LIKE '%${textoBusca}%' OR 
                                    UPPER(chamados.tagChamado) LIKE '%${textoBusca}%' OR
                                    UPPER(chamados.descricaoOrcamento) LIKE '%${textoBusca}%' OR
                                    UPPER(apontado.nome) LIKE '%${textoBusca}%' OR
                                    UPPER(solicitante.nome) LIKE '%${textoBusca}%' OR
                                    UPPER(comentarios_chamado.textoComentario) LIKE '%${textoBusca}%')`;
            }

            // Busca chamados usando os parâmetros de busca
            var [rows] = await connection.query(`
                SELECT
                    chamados.id as idChamado, 
                    chamados.status AS Status,
                    empresas.nomeFantasia AS Cliente,
                    solicitante.nome AS Solicitante,
                    chamados.prioridade AS Prioridade,
                    IF(ISNULL(chamados.dataAbertura), '', DATE_FORMAT(chamados.dataAbertura, '%d/%m/%Y %H:%i')) AS Abertura,
                    IF(ISNULL(chamados.dataPendencia), '', DATE_FORMAT(chamados.dataPendencia, '%d/%m/%Y %H:%i')) AS Pendente,
                    IF(ISNULL(chamados.dataConclusao), '', DATE_FORMAT(chamados.dataConclusao, '%d/%m/%Y %H:%i')) AS Concluído,
                    tipos_chamados.nome AS Tipo,
                    IF(ISNULL(chamados.tagChamado), '', chamados.tagChamado) AS Tag,
                MAX(CASE 
                    WHEN comentarios_chamado.comentarioLido = 0 
                    AND comentarios_chamado.idComentou != ${idUsuarioLogado}
                    THEN 1 
                    ELSE 0 
                END) AS existeComentario,
                GROUP_CONCAT(DISTINCT apontado.nome SEPARATOR ', ') AS Recursos
                FROM chamados 
                    JOIN tipos_chamados ON tipos_chamados.id = chamados.idTipoChamado 
                    JOIN empresas ON empresas.id = chamados.idEmpresa 
                    JOIN colaboradores AS solicitante ON solicitante.id = chamados.idAbriuChamado
                    LEFT JOIN recursos_chamado AS rc1 ON rc1.idChamado = chamados.id 
                    LEFT JOIN colaboradores AS apontado ON apontado.id = rc1.idColaborador
                    LEFT JOIN comentarios_chamado ON comentarios_chamado.idChamado = chamados.id
                WHERE ${queryBusca} AND chamados.idEmpresa = ${idEmpresa}
                GROUP BY chamados.id, chamados.status, empresas.nomeFantasia, solicitante.nome,
                    chamados.prioridade, chamados.dataAbertura, chamados.dataPendencia,
                    chamados.dataConclusao, tipos_chamados.nome, chamados.tagChamado
                ORDER BY ${req.query.ordenacaoPor} ${req.query.direcaoOrdenacao}`);

            } else {
            
                // Busca os chamados com os recursos associados
                // Utiliza GROUP_CONCAT para agregar os recursos associados a cada chamado
                var [rows] = await connection.query(`
                    SELECT
                        chamados.id as idChamado, 
                        chamados.status AS Status,
                        empresas.nomeFantasia AS Cliente,
                        solicitante.nome AS Solicitante,
                        chamados.prioridade AS Prioridade,
                        IF(ISNULL(chamados.dataAbertura), '', DATE_FORMAT(chamados.dataAbertura, '%d/%m/%Y %H:%i')) AS Abertura,
                        IF(ISNULL(chamados.dataPendencia), '', DATE_FORMAT(chamados.dataPendencia, '%d/%m/%Y %H:%i')) AS Pendente,
                        IF(ISNULL(chamados.dataConclusao), '', DATE_FORMAT(chamados.dataConclusao, '%d/%m/%Y %H:%i')) AS Concluído,
                        tipos_chamados.nome AS Tipo,
                        IF(ISNULL(chamados.tagChamado), '', chamados.tagChamado) AS Tag,
                    MAX(CASE 
                        WHEN comentarios_chamado.comentarioLido = 0 
                        AND comentarios_chamado.idComentou != ${idUsuarioLogado}
                        THEN 1 
                        ELSE 0 
                    END) AS existeComentario,
                    GROUP_CONCAT(DISTINCT apontado.nome SEPARATOR ', ') AS Recursos
                    FROM chamados 
                        JOIN tipos_chamados ON tipos_chamados.id = chamados.idTipoChamado 
                        JOIN empresas ON empresas.id = chamados.idEmpresa 
                        JOIN colaboradores AS solicitante ON solicitante.id = chamados.idAbriuChamado
                        LEFT JOIN recursos_chamado AS rc1 ON rc1.idChamado = chamados.id 
                        LEFT JOIN colaboradores AS apontado ON apontado.id = rc1.idColaborador
                        LEFT JOIN comentarios_chamado ON comentarios_chamado.idChamado = chamados.id
                    WHERE chamados.status IN (${placeholders}) AND chamados.idEmpresa = ${idEmpresa}
                    GROUP BY chamados.id, chamados.status, empresas.nomeFantasia, solicitante.nome,
                        chamados.prioridade, chamados.dataAbertura, chamados.dataPendencia,
                        chamados.dataConclusao, tipos_chamados.nome, chamados.tagChamado
                    ORDER BY ${req.query.ordenacaoPor} ${req.query.direcaoOrdenacao}`,parametrosQuery);
            }

            res.json({ retornoApi: rows })

        } catch (erro) {
            console.log(erro.message);
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Chamados:' + erro.message });
        }
    }

    // Busca contatos do cliente
    async getBuscaColaboradoresChamado(req, res){

        const { id } = req.params;

        if (!id) {
            return res.status(400).json({ erro: true, mensagem: 'ID Cliente Não Fornecido' });
        }

        try {
            
            const connection = await db.connect();
            
            // Executa a query
            const [rows] = await connection.query(
                `SELECT 
                colaboradores.id, 
                colaboradores.nome FROM colaboradores
                JOIN chamados ON chamados.idAbriuChamado = colaboradores.id 
                WHERE 
                colaboradores.ativo = 1 AND 
                chamados.id = ?`, [id]
            );

            return res.json(rows);

        } catch(erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao buscar Dados do Chamado' + erro.message });
        }
    }

    // Esta api buscada os dados de um chamado
    async getBuscaDadosChamado(req, res){

        const { id } = req.params;

        if (!id) {
            return res.status(400).json({ erro: true, mensagem: 'ID Cliente Não Fornecido.' });
        }

        try{

            const connection = await db.connect();
            const [rows] = await connection.query(`
                SELECT 
                    chamados.id AS idChamado,
                    empresas.id AS idEmpresa,
                    CONCAT(empresas.nomeFantasia, ' - ', empresas.cidade) AS Cliente,
                    chamados.idAbriuChamado,
                    solicitante.nome as Aberto_Por,
                    chamados.idProduto,
                    chamados.idTipoChamado,
                    chamados.status,
                    rc1.idColaborador as idRecurso,
                    chamados.solicitado,
                    chamados.executado,
                    chamados.pendencia,
                    chamados.dataAbertura,
                    chamados.dataPrevisao,
                    chamados.dataExecucao,
                    chamados.dataConclusao,
                    chamados.dataPendencia,
                    chamados.dataOrcamento,
                    chamados.tempoExecucao,
                    chamados.custoChamado,
                    chamados.custoOrcamento,
                    chamados.descricaoOrcamento,
                    chamados.prioridade,
                    chamados.tagChamado,
                    chamados.orcamentoLiberado,
                    GROUP_CONCAT(apontado.nome SEPARATOR ',') AS recursos
                FROM chamados 
                JOIN empresas ON empresas.id = chamados.idEmpresa
                JOIN colaboradores AS solicitante ON solicitante.id = chamados.idAbriuChamado
                LEFT JOIN recursos_chamado AS rc1 ON rc1.idChamado = chamados.id 
                LEFT JOIN colaboradores AS apontado ON apontado.id = rc1.idColaborador
                WHERE chamados.id = ?
                GROUP BY chamados.id ORDER BY chamados.ordemExibicao`, [id]);

                // Busca anexos vinculados ao chamado
                const [arquivosAnexosChamado] = await connection.query(`
                SELECT * FROM anexos_chamados WHERE idChamado = ?`, [id]);

                // Se encontrar anexos, adiciona ao objeto retornado
                if (arquivosAnexosChamado.length > 0) {
                
                    rows[0].arquivosAnexosChamado = arquivosAnexosChamado.map(arquivoAnexoChamado => ({
                    name: arquivoAnexoChamado.nomeOriginal,
                    size: arquivoAnexoChamado.tamanhoArquivo,
                    serverName: arquivoAnexoChamado.nomeServidor,
                    path: arquivoAnexoChamado.caminhoArquivo,
                    isExisting: true,
                    displayName: arquivoAnexoChamado.nomeOriginal,
                    uniqueId: arquivoAnexoChamado.idUnico
                    }));
                }
            
            res.json(rows);

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Dados Chamado:' + erro.message });
        }
    }

    // Esta rotina serve para autocomplete
    async getAutoCompletaCliente(req, res){

        try {

            const connection = await db.connect();
            
            // Executa a query
            const [rows] = await connection.query(
                `SELECT 
                id, 
                CONCAT(nomeFantasia, ' - ', cidade) as nomeFantasia FROM 
                    empresas 
                WHERE 
                    ativo = 1 AND 
                    nomeFantasia LIKE ? 
                ORDER BY nomeFantasia`, 
                [`%${req.query.termo}%`]
            );

            return res.json(rows);

        } catch(erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Buscar Dados Empresa:' + erro.message });
        }
    }

    // Esta api busca os contados de um cliente pelo id do mesmo
    async getBuscaColaboradoresCliente(req, res) {
    
        const { id } = req.params;

        if (!id) {
            return res.status(500).json({ erro: true, mensagem: 'ID do cliente não fornecido' });
        }

        try {

            const connection = await db.connect();
            
            // Busca id e nome dos contatos
            const [rows] = await connection.query(
                `SELECT 
                        colaboradores.id, 
                        colaboradores.nome FROM colaboradores 
                    JOIN empresas ON empresas.id =  colaboradores.idEmpresa
                    WHERE 
                        colaboradores.ativo = 1 AND 
                        idEmpresa = ? 
                    ORDER BY colaboradores.nome`, [id]
            );

            return res.json(rows);

        } catch(erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao buscar Dados do Chamado:' + erro.message });
        }
    }

    // Busca comentários de um chamado
    async getCarregaListaComentariosChamado(req, res){

        // Busca id do chamado
        const { id } = req.params;

        // Verifica se o id do chamado foi fornecido
        if (!id) {
            return res.status(400).json({ erro: true, mensagem: 'ID do Chamado não fornecido' });
        }

        try {

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [buscaTotalRegistros] = await connection.query(
                `SELECT COUNT(*) as total FROM comentarios_chamado WHERE idChamado = ${id}`
            )

            // Salva total de registros da tabela empresas
            const total = buscaTotalRegistros[0].total

            // Busca parâmetros de pagina, limitee e início do resultado
            const paginaAtual = parseInt(req.query.paginaAtual) || 1
            const itensPorPagina = parseInt(req.query.itensPorPagina);
            const limite = itensPorPagina === -1 ? total : (itensPorPagina || total);
            const registroSaltar = (paginaAtual - 1) * limite

            // Executa a query para buscar os comentários do chamado
            const [rows] = await connection.query(
                `SELECT 
                    comentarios_chamado.id,
                    comentarios_chamado.idChamado,
                    comentarios_chamado.textoComentario,
                    comentarios_chamado.dataComentario,
                    colaboradores.nome AS nomeQuemComentou,
                    comentarios_chamado.comentarioLido,
                    leitor.nome AS nomeQuemLeu
                FROM comentarios_chamado 
                LEFT JOIN colaboradores ON colaboradores.id = comentarios_chamado.idComentou
                LEFT JOIN colaboradores AS leitor ON leitor.id = comentarios_chamado.idQuemLeu WHERE comentarios_chamado.idChamado = ${id}
                ORDER BY ${req.query.ordenacaoPor} ${req.query.direcaoOrdenacao}
                LIMIT ? OFFSET ?`,
                [limite, registroSaltar]
            );

            // Retorna resultado da query
            res.json({
                data: rows,
                total,
                paginaAtual,
                limite
            })

        } catch(erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao buscar Dados do Chamado' + erro.message });
        }
    }

    // Busca comentário específico apontado por id
    async getBuscaComentario(req, res){

        const { id } = req.params;

        if (!id) {
            return res.status(500).json({ erro: true, mensagem: 'ID do Comentário Não Encontrado' });
        }

        try {

            const connection = await db.connect();
            
            // Busca id e nome dos contatos
            const [rows] = await connection.query(
                `SELECT 
                comentarios_chamado.id,
                comentarios_chamado.idChamado,
                comentarios_chamado.idComentou,
                comentarios_chamado.idQuemLeu,
                comentarios_chamado.textoComentario,
                comentarios_chamado.dataComentario,
                comentarios_chamado.comentarioLido,
                colaboradores.nome AS nomeQuemComentou,
                leitor.nome AS nomeQuemLeu
                FROM comentarios_chamado 
                LEFT JOIN colaboradores ON colaboradores.id = comentarios_chamado.idComentou
                LEFT JOIN colaboradores AS leitor ON leitor.id = comentarios_chamado.idQuemLeu              
                WHERE comentarios_chamado.id = ?`,[id]
            );

            // Busca anexos vinculados ao chamado
            const [arquivosAnexosComentario] = await connection.query(`
            SELECT * FROM anexos_comentarios WHERE idComentario = ?`, [id]);

            // Se encontrar anexos, adiciona ao objeto retornado
            if (arquivosAnexosComentario.length > 0) {
            
                rows[0].arquivosAnexosComentario = arquivosAnexosComentario.map(arquivoAnexoComentario => ({
                    name: arquivoAnexoComentario.nomeOriginal,
                    size: arquivoAnexoComentario.tamanhoArquivo,
                    serverName: arquivoAnexoComentario.nomeServidor,
                    path: arquivoAnexoComentario.caminhoArquivo,
                    isExisting: true,
                    displayName: arquivoAnexoComentario.nomeOriginal,
                    uniqueId: arquivoAnexoComentario.idUnico
                }));

            } else {
                rows[0].arquivosAnexosComentario = [];
            }
            
            return res.json(rows);

        } catch(erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao buscar Dados do Chamado' + erro.message });
        }
    }

    // Busca todos os registros de um chaamdo
    async getBuscaRegistroChamado(req, res){

        const { idRegistroChamado } = req.params;

        if (!idRegistroChamado) {
            return res.status(500).json({ erro: true, mensagem: 'ID do Registro Não Encontrado' });
        }

        try {

            var arquivosAnexos = '';
            var comentarios = '';
            var colaboradores = '';

            const connection = await db.connect();
            
            // Busca id e nome dos contatos
            const [rows] = await connection.query(
                `SELECT 
                    empresas.nomeFantasia,
                    colaboradores.nome AS nomeColaboradorCliente,
                    produtos.nome AS nomeProduto,
                    tipos_chamados.nome AS nomeTipoChamado,
                    registro_chamados.idChamado,
                    registro_chamados.solicitado,
                    registro_chamados.executado,
                    registro_chamados.pendencia,
                    registro_chamados.status,
                    registro_chamados.custoChamado,
                    registro_chamados.descricaoOrcamento,
                    registro_chamados.custoOrcamento,
                    registro_chamados.dataAbertura,
                    registro_chamados.dataExecucao,
                    registro_chamados.dataConclusao,
                    registro_chamados.dataPendencia,
                    registro_chamados.dataPrevisao,
                    registro_chamados.tempoExecucao,
                    registro_chamados.tagChamado,
                    registro_chamados.prioridade 
                FROM registro_chamados
                INNER JOIN empresas ON empresas.id = registro_chamados.idEmpresa
                INNER JOIN produtos ON produtos.id = registro_chamados.idProduto
                INNER JOIN tipos_chamados ON tipos_chamados.id = registro_chamados.idTipoChamado
                INNER JOIN colaboradores ON colaboradores.id = registro_chamados.idAbriuChamado WHERE registro_chamados.id = ?`,[idRegistroChamado]
            );

            if (rows.length != 0){

                // Busca anexos vinculados ao chamado
                const [colaboradoresChamado] = await connection.query(`
                    SELECT colaboradores.nome FROM recursos_chamado
                    INNER JOIN colaboradores ON colaboradores.id = recursos_chamado.idColaborador
                    WHERE idChamado = ?`, [rows[0].idChamado]);

                for (var indiceColaborador = 0; indiceColaborador < colaboradoresChamado.length; indiceColaborador++){
                    colaboradores += colaboradoresChamado[indiceColaborador].nome + ', '
                }

                // Remover a última vírgula e espaço
                if (colaboradores.length > 0) {
                    colaboradores = colaboradores.slice(0, -2);
                }

                // Adicionar ao objeto rows[0]
                rows[0].colaboradoresSuporte = colaboradores;

                // Busca anexos vinculados ao chamado
                const [arquivosAnexosChamado] = await connection.query(`
                    SELECT * FROM anexos_chamados WHERE idChamado = ?`, [rows[0].idChamado]);

                for (var indiceAnexos = 0; indiceAnexos < arquivosAnexosChamado.length; indiceAnexos++){
                    arquivosAnexos += arquivosAnexosChamado[indiceAnexos].nomeOriginal + ', '
                }

                // Remover a última vírgula e espaço
                if (arquivosAnexos.length > 0) {
                    arquivosAnexos = arquivosAnexos.slice(0, -2);
                }

                // Adicionar ao objeto rows[0]
                rows[0].anexosChamado = arquivosAnexos;

            
                // Busca comentarios vinculados ao chamado
                const [comentariosChamado] = await connection.query(`
                    SELECT * FROM comentarios_chamado WHERE idChamado = ?`, [rows[0].idChamado]);

                for (var indiceComentarios = 0; indiceComentarios < comentariosChamado.length; indiceComentarios++){
                    comentarios += comentariosChamado[indiceComentarios].textoComentario + '<br>'
                }

                // Remover o último <br>
                if (comentarios.length > 0) {
                    comentarios = comentarios.slice(0, -4);
                }

                // Adicionar ao objeto rows[0]
                rows[0].comentariosChamado = comentarios;

            }
            return res.json(rows);

        } catch(erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao buscar Dados do Chamado' + erro.message });
        }
    }

    // Busca os produtos cadastrados na empresa
    async getBuscaProdutosEmpresa(req, res){

        try{

            const { idEmpresa } = req.params;   
            
            const connection = await db.connect();
            
            // Busca id e nome dos contatos
            const [rows] = await connection.query(
                `SELECT 
                    produtos.id AS idProduto,
                    produtos.nome,
                    produtos_empresa.ativo FROM produtos_empresa
                INNER JOIN produtos on produtos.id = produtos_empresa.idProdutoEmpresa 
                WHERE produtos_empresa.idEmpresa = ?`,[idEmpresa]);
            
            res.json({ data: rows });

        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao buscar Produtos Empresa' + erro.message });
        }
    }

    async getBuscaQuantidadesChamadosAberto(req, res) {

        try {
            
            const connection = await db.connect();
            const [rows] = await connection.query(`
                SELECT 
                    COUNT(*) AS totalChamadosAbertos
                FROM chamados
                WHERE status = 'ABERTO' AND notificadaAbertura = 0
            `);

            res.json({ data: rows[0] });

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao buscar Quantidades de Chamados Abertos: ' + erro.message });
        }
    }


    // Esta api salva ou edita um chamado da empresa de manutenção
    async postSalvaChamado(req, res) {
        
        try {

            // Transforma as datas do chamado para padrão mysql
            const dataEntradaAbertura = req.body.dataAbertura;
            const dataEntradaExecucao = req.body.dataExecucao;
            const dataEntradaConclusao = req.body.dataConclusao;
            const dataEntradaPendencia = req.body.dataPendencia;
            const dataEntradaPrevisao = req.body.dataPrevisao;
            const dataEntradaOrcamento = req.body.dataOrcamento;
            
            req.body.dataAbertura = formatarDataHoraBRparaISO(dataEntradaAbertura);
            req.body.dataExecucao = formatarDataHoraBRparaISO(dataEntradaExecucao);
            req.body.dataConclusao = formatarDataHoraBRparaISO(dataEntradaConclusao);
            req.body.dataPendencia = formatarDataHoraBRparaISO(dataEntradaPendencia);
            req.body.dataPrevisao = formatarDataHoraBRparaISO(dataEntradaPrevisao);
            req.body.dataOrcamento = formatarDataHoraBRparaISO(dataEntradaOrcamento);

            const Joi = require('joi') // para validação

            const schemaEmpresa = Joi.object({
                idChamado: Joi.number().required().messages({
                    'number.base': 'Código Chamado Obrigatório.',
                    'number.empty': 'Código Chamado Obrigatório.',
                    'number.required': 'Código Chamado Obrigatório.'
                }),
                Cliente: Joi.string().required().messages({
                    'string.base': 'Cliente Obrigatório.',
                    'string.empty': 'Cliente Obrigatório.',
                    'string.required': 'Cliente Obrigatório.'
                }),
                idEmpresa: Joi.number().required().messages({
                    'number.base': 'Empresa Obrigatório.',
                    'number.empty': 'Empresa Obrigatório.',
                    'number.required': 'Empresa Obrigatório.'
                }),
                idAbriuChamado: Joi.number().required().messages({  
                    'number.base': 'Colaborador que abriu o chamado é obrigatório.',
                    'number.empty': 'Colaborador que abriu o chamado é obrigatório.',
                    'number.required': 'Colaborador que abriu o chamado é obrigatório.'

                }),
                nomeColaboradorCliente: Joi.array().allow('', null).optional(),
                idProduto: Joi.number().required().messages({
                    'number.base': 'Produto Obrigatório.',
                    'number.empty': 'Produto Obrigatório.',
                    'number.required': 'Produto Obrigatório.'
                }),
                produtos: Joi.array().allow('', null).optional(),
                idTipoChamado: Joi.number().required().messages({
                    'number.base': 'Tipo Chamado Obrigatório.',
                    'number.empty': 'Tipo Chamado Obrigatório.',
                    'number.required': 'Tipo Chamado Obrigatório.'
                }),
                tipoChamados: Joi.array().allow('', null).optional(),
                status: Joi.string().required().messages({  
                    'string.base': 'Status do Chamado Obrigatório.',
                    'string.empty': 'Status do Chamado Obrigatório.',
                    'string.required': 'Status do Chamado Obrigatório.'
                }),
                prioridade: Joi.string().required().messages({    
                    'string.base': 'Prioridade do Chamado Obrigatório.',
                    'string.empty': 'Prioridade do Chamado Obrigatório.',
                    'string.required': 'Prioridade do Chamado Obrigatório.'
                }),
                idColaboradorSuporte: Joi.array().items(Joi.number()).required().messages({
                    'array.base': 'Recurso do Chamado Obrigatório.',
                    'array.empty': 'Recurso do Chamado Obrigatório.',
                    'array.required': 'Recurso do Chamado Obrigatório.'
                }),
                nomeColaboradorSuporte: Joi.array().allow('', null).optional(),
                custoChamado: Joi.number().allow('', null).optional(),
                custoOrcamento: Joi.number().allow('', null).optional(),
                solicitado: Joi.string().required().messages({
                    'string.base': 'Solicitado Obrigatório.',
                    'string.empty': 'Solicitado Obrigatório.',
                    'string.required': 'Solicitado Obrigatório.'
                }),
                executado: Joi.string().allow('', null).optional(),
                pendencia: Joi.string().allow('', null).optional(),
                dataAbertura: Joi.date().required().messages({
                    'date.base': 'Data Abertura Obrigatório.',
                    'date.empty': 'Data Abertura Obrigatório.',
                    'date.required': 'Data Abertura Obrigatório.'
                }),
                dataExecucao: Joi.date().allow('', null).optional(),
                dataConclusao: Joi.date().allow('', null).optional(),
                dataPendencia: Joi.date().allow('', null).optional(),
                dataPrevisao: Joi.date().allow('', null).optional(),
                dataOrcamento: Joi.date().allow('', null).optional(),
                tempoExecucao: Joi.string().allow('', null).optional(),
                tagChamado: Joi.string().allow('', null).optional(),
                ordemExibicao: Joi.number().required().messages({
                    'number.base': 'Ordem Exibição Obrigatório.',
                    'number.empty': 'Ordem Exibição Obrigatório.',
                    'number.required': 'Ordem Exibição Obrigatório.'
                }),            
                descricaoOrcamento: Joi.string().allow('', null).optional(),
                orcamentoLiberado: Joi.number().required().messages({
                    'number.base': 'Orçamento Liberado Obrigatório.',
                    'number.empty': 'Orçamento Liberado Obrigatório.',
                    'number.required': 'Orçamento Liberado Obrigatório.'
                }),
                arquivosAnexosChamado: Joi.array().allow('', null).optional()
            })
        
            // Valida os dados recebidos em req.body conforme o schema
            const { error, value } = schemaEmpresa.validate(req.body)

            // Se encontrar erro na validação sai da rotina com a mensagem de erro
            if (error) {
                return res.status(400).json({ erro: true, mensagem: error.details[0].message });
            }
        
            // Função para preparar os dados para inserção no banco
            function prepararDadosParaInsercao(dados) {
                return [
                    dados.idEmpresa,
                    dados.idProduto,
                    dados.idTipoChamado,
                    dados.idAbriuChamado,
                    dados.status,
                    dados.prioridade,
                    dados.solicitado,
                    dados.pendencia || null,
                    dados.executado || null,
                    dados.descricaoOrcamento || null,
                    dados.tagChamado || null,
                    dados.tempoExecucao || null,
                    dados.dataAbertura,
                    dados.dataPrevisao || null,
                    dados.dataExecucao || null,
                    dados.dataPendencia || null,
                    dados.dataConclusao || null,
                    dados.dataOrcamento || null,
                    dados.ordemExibicao,
                    dados.custoChamado || null,
                    dados.custoOrcamento || null,
                    dados.orcamentoLiberado
                ]
            }

            // Prepara os dados para inserção de forma ordenada
            const parametros = prepararDadosParaInsercao(value);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Pega o id do chamado, se for 0 é um novo chamado
            var idChamado = value.idChamado || 0; 
            
            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Definine operação como novo chamado
            var operacao = 0;

            // Inicia transação
            await connection.beginTransaction();

            if (idChamado == 0 || idChamado == '') {

                // Insere novo chamado na base de dados
                sql = `
                    INSERT INTO chamados (
                        idEmpresa,
                        idProduto,
                        idTipoChamado,
                        idAbriuChamado,
                        status,
                        prioridade,
                        solicitado,
                        pendencia,
                        executado,
                        descricaoOrcamento,    
                        tagChamado,
                        tempoExecucao,
                        dataAbertura,
                        dataPrevisao,
                        dataExecucao,
                        dataPendencia,
                        dataConclusao,
                        dataOrcamento,
                        ordemExibicao,
                        custoChamado,
                        custoOrcamento,
                        orcamentoLiberado
                    ) VALUES (
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?, 
                    ?,
                    ?,
                    ?,
                    ?)`;

                // Executa a query de inserção
                const [criaChamado] = await connection.query(sql, parametros);
                
                // Pega o id do chamado inserido
                idChamado = criaChamado.insertId;

            } else {
            
                // Definine operação como alteração do chamado
                var operacao = 1;

                // Atualiza os dados do chamado
                sql = `UPDATE chamados SET
                        idEmpresa = ?,
                        idProduto = ?,
                        idTipoChamado = ?,
                        idAbriuChamado = ?,
                        status = ?,
                        prioridade = ?,
                        solicitado = ?,
                        pendencia = ?,
                        executado = ?,
                        descricaoOrcamento = ?,
                        tagChamado = ?,
                        tempoExecucao = ?,
                        dataAbertura = ?,
                        dataPrevisao = ?,
                        dataExecucao = ?,
                        dataPendencia = ?,
                        dataConclusao = ?,
                        dataOrcamento = ?,
                        ordemExibicao = ?,
                        custoChamado = ?,
                        custoOrcamento = ?,
                        orcamentoLiberado = ? 
                    WHERE id = ?`;

                // Adiciona o id do chamado ao final dos parâmetros
                const parametrosUpdate = [...parametros, idChamado];

                // Executa a query de atualização
                const [alteraChamado] = await connection.query(sql, parametrosUpdate);
            }

            // Remove recursos vinculados ao chamado
            await connection.execute('DELETE FROM recursos_chamado WHERE idChamado = ?', [idChamado]);

            // Verifica se existirem recursos (usuários) selecionados salva
            if (req.body.idColaboradorSuporte.length > 0) {
            
                // Varre os usuário recebidos
                for (const idColaborador of req.body.idColaboradorSuporte) {
                
                    // Insere na tabela fk_recursos_chamado
                    await connection.query(
                        'INSERT INTO recursos_chamado (idChamado, idColaborador) VALUES (?, ?)', [idChamado, idColaborador]
                    );
                } 
                
                
            }

            // Conctaena na variável registro recursos os colaboradores que iram executar o chamado
            const registroRecursos = req.body.idColaboradorSuporte
                .map(id => {
                    const colaborador = req.body.nomeColaboradorSuporte.find(col => col.value === id);
                    return colaborador ? colaborador.title : null;
                })
                .filter(nome => nome !== null)
                .join(';');

            var registroAnexos = '';

            // Remove anexos vinculados ao chamado
            await connection.execute('DELETE FROM anexos_chamados WHERE idChamado = ?', [idChamado]);
        
            for (var arquivos = 0; arquivos < req.body.arquivosAnexosChamado.length; arquivos++) {
            
                // Insere novos anexos vinculados ao chamado
                const nomeSalvo = path.basename(req.body.arquivosAnexosChamado[arquivos].path);

                // Insere novos anexos vinculados ao chamado
                await connection.query(
                    `INSERT INTO anexos_chamados (
                        idChamado, 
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
                        idChamado, 
                        nomeSalvo,
                        req.body.arquivosAnexosChamado[arquivos].originalName,
                        req.body.arquivosAnexosChamado[arquivos].path,
                        req.body.arquivosAnexosChamado[arquivos].serverName,
                        req.body.arquivosAnexosChamado[arquivos].size,
                        req.body.arquivosAnexosChamado[arquivos].uniqueId
                    ]
                );

                // Salva nome do arquivo em anexo encontrado
                registroAnexos += req.body.arquivosAnexosChamado[arquivos].originalName + ';'
            }

            // Remove o último caractere (ponto e vírgula)
            if (registroAnexos != '') {
                registroAnexos = registroAnexos.slice(0, -1);
            }

            // Busca nome do colaborador que abriu o chamado
            const [dadosChamado] = await connection.query(`
                SELECT 
                    empresas.nomeFantasia nomeCliente,
                    colaboradores.nome nomeSolicitante,
                    colaboradores.email,
                    produtos.nome nomeProduto,
                    tipos_chamados.nome tipoChamado,
                    chamados.solicitado,
                    chamados.executado,
                    chamados.pendencia,
                    chamados.descricaoOrcamento,
                    CONCAT('R$ ', 
                    REPLACE(
                        REPLACE(
                            REPLACE(FORMAT(chamados.custoChamado, 2), ',', '|'), 
                            '.', ','
                        ),
                        '|', '.'
                    )
                ) as custoChamado,
                CONCAT('R$ ', 
                    REPLACE(
                        REPLACE(
                            REPLACE(FORMAT(chamados.custoOrcamento, 2), ',', '|'), 
                            '.', ','
                        ),
                        '|', '.'
                    )
                ) as custoOrcamento
                FROM chamados
                INNER JOIN empresas on empresas.id = chamados.idEmpresa
                INNER JOIN colaboradores on colaboradores.id = chamados.idAbriuChamado
                INNER JOIN produtos on produtos.id = chamados.idProduto
                INNER JOIN tipos_chamados on tipos_chamados.id = chamados.idTipoChamado 
                WHERE chamados.id = ?`,[idChamado]);

            if (dadosChamado.length != 0 && dadosChamado[0].email != null && dadosChamado[0].email != ''){

                // Busca mensagem configurarada para provedor SUPORTE
                const [mensagemEmail] = await connection.query(`
                    SELECT mensagens_email.mensagem FROM crmnodenovo.mensagens_email
                    INNER JOIN provedor_email ON provedor_email.id = mensagens_email.idProvedor 
                    WHERE provedor_email.nome = 'SUPORTE' AND mensagens_email.assunto = ?`,[req.body.status]);

                if (mensagemEmail.length != 0){

                    var assunto = '';
                    var mensagem = mensagemEmail[0].mensagem;
                    
                    mensagem = mensagem.replace("@CODIGO@", idChamado);
                    mensagem = mensagem.replace("@DATAABERTURA@", dataEntradaAbertura);
                    mensagem = mensagem.replace("@CLIENTE@", dadosChamado[0].nomeCliente);
                    mensagem = mensagem.replace("@COLABORADOR@", dadosChamado[0].nomeSolicitante);
                    mensagem = mensagem.replace("@SOLICITACAO@", dadosChamado[0].solicitado);
                    
                    if (req.body.status == 'ABERTO'){

                        assunto = 'ABERTURA CHAMADO'

                    } else if (req.body.status == 'EXECUCAO'){

                        assunto = 'EXECUÇÃO CHAMADO'
                        mensagem = mensagem.replace("@DATAEXECUCAO@", dataEntradaExecucao);
                        mensagem = mensagem.replace("@DATAPREVISAOCONCLUSAO@", dataEntradaPrevisao);
                        
                    } else if (req.body.status == 'CONCLUIDO'){
                    
                        assunto = 'CONCLUSÃO CHAMADO'

                        mensagem = mensagem.replace("@DATACONCLUSAO@", dataEntradaConclusao);
                        mensagem = mensagem.replace("@EXECUTADO@", dadosChamado[0].executado);
                                                        
                    } else if (req.body.status == 'PENDENTE' || req.body.status == 'PENDENTE CLIENTE'){

                        assunto = 'PENDÊNCIA CHAMADO'

                        mensagem = mensagem.replace("@DATAPENDENCIA@", dataEntradaPendencia);
                        mensagem = mensagem.replace("@MOTIVOPENDENCIA@", dadosChamado[0].pendencia);
                    
                    } else if (req.body.status == 'ORCAMENTO'){

                        assunto = 'ORÇAMENTO CHAMADO'

                        mensagem = mensagem.replace("@CUSTOORCAMENTO@", dadosChamado[0].custoOrcamento);
                        mensagem = mensagem.replace("@DESCRICAOORCAMENTO@", dadosChamado[0].descricaoOrcamento);

                    } else if (req.body.status == 'ORCAMENTO APROVADO'){

                        assunto = 'ORÇAMENTO APROVADO'

                        mensagem = mensagem.replace("@CUSTOORCAMENTO@", dadosChamado[0].custoOrcamento);
                        mensagem = mensagem.replace("@DESCRICAOORCAMENTO@", dadosChamado[0].descricaoOrcamento);
                    
                    } else if (req.body.status == 'ORCAMENTO REJEITADO'){

                        assunto = 'ORÇAMENTO REJEITADO'

                        mensagem = mensagem.replace("@CUSTOORCAMENTO@", dadosChamado[0].custoOrcamento);
                        mensagem = mensagem.replace("@DESCRICAOORCAMENTO@", dadosChamado[0].descricaoOrcamento);
                    }
                }

                const enviaEmial = 1;

                if (enviaEmial == 1){

                    // Insere mensagem na fila de e-mail
                    await connection.query(`
                        INSERT INTO fila_email (
                            destinatario,
                            assunto,
                            corpo,
                            texto,
                            nome_remetente,
                            enviado,
                            tentativas) VALUES (
                            ?, ?, ?, ?, ?, ?, ?)`,
                            [
                                dadosChamado[0].email,
                                assunto,
                                mensagem,
                                mensagem,
                                'SUPORTE SUITA SISTEMAS',
                                0,
                                0
                            ]
                    );
                }

                // Envia mensagem pelo telegram
                await axios.post(`https://api.telegram.org/bot7274503542:AAENjy96R9LC5SUXbvzrOv337LYec1_Q59U/sendMessage`, {
                    chat_id: -4799240918,
                    text: limparHTML(mensagem)
                });
                
                // Busca todos colaboradores envolvidos no chamado
                const [colaboradoresChamado] = await connection.query(`
                    SELECT 
                    colaboradores.nome,
                    colaboradores.email FROM colaboradores 
                    INNER JOIN recursos_chamado on recursos_chamado.idColaborador = colaboradores.id
                    WHERE recursos_chamado.idChamado = ?`,[idChamado]);

                // ENvia mensagem de e-mail para os colaboradores 
                for(var indice = 0; indice < colaboradoresChamado.length; indice++){

                    await connection.query(`
                    INSERT INTO fila_email (
                        destinatario,
                        assunto,
                        corpo,
                        texto,
                        nome_remetente,
                        enviado,
                        tentativas) VALUES (
                        ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            colaboradoresChamado[indice].email,
                            assunto,
                            mensagem,
                            mensagem,
                            'SUPORTE SUITA SISTEMAS',
                            0,
                            0
                        ]
                    );
                }
            }

            // Efetiva a transação
            await connection.commit();
            
            // Cria variável onde a versão do chamado será armazenada
            var versaoChamado = 0;
            
            // Busca última versão do chaamdo
            const [buscaVersao] = await connection.query(`SELECT versaoChamado FROM registro_chamados WHERE idChamado = ? ORDER BY id DESC LIMIT 0,1`,[idChamado]);
            
            if (buscaVersao.length == 0){
                versaoChamado = 1;
            } else {
                versaoChamado = buscaVersao[0].versaoChamado += 1;
            }

            // Busca a data atual para salvar no registro
            const dataRegistro = new Date();

            // Salva registgro do chamado
            await connection.query(`
                INSERT INTO registro_chamados (
                    idChamado,
                    idEmpresa,
                    idProduto,
                    idTipoChamado,
                    idAbriuChamado,
                    status,
                    prioridade,
                    solicitado,
                    pendencia,
                    executado,
                    descricaoOrcamento,    
                    tagChamado,
                    tempoExecucao,
                    dataAbertura,
                    dataPrevisao,
                    dataExecucao,
                    dataPendencia,
                    dataConclusao,
                    dataOrcamento,
                    ordemExibicao,
                    custoChamado,
                    custoOrcamento,
                    orcamentoLiberado,
                    versaoChamado,
                    operacao,
                    dataRegistro,
                    colaboradoresSuporte,
                    arquivosAnexos
                ) VALUES (
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?,
                ?,
                ?,
                ?,
                ?,
                ?,
                ?,
                ?,
                ?,
                ?)`,
                [
                    idChamado,
                    req.body.idEmpresa,
                    req.body.idProduto,
                    req.body.idTipoChamado,
                    req.body.idAbriuChamado,
                    req.body.status,
                    req.body.prioridade,
                    req.body.solicitado,
                    req.body.pendencia,
                    req.body.executado,
                    req.body.descricaoOrcamento,
                    req.body.tagChamado,
                    req.body.tempoExecucao,
                    req.body.dataAbertura,
                    req.body.dataPrevisao,
                    req.body.dataExecucao,
                    req.body.dataPendencia,
                    req.body.dataConclusao,
                    req.body.dataOrcamento,
                    req.body.ordemExibicao,
                    req.body.custoChamado,
                    req.body.custoOrcamento,
                    req.body.orcamentoLiberado,
                    versaoChamado,
                    operacao,
                    dataRegistro,
                    registroRecursos,
                    registroAnexos
                ]
            );

            // Retorna id do chamado criado
            res.status(200).json({ erro: false, idChamado: idChamado });

        } catch (erro) {

        // Desfaz a transação
        await connection.rollback();

        // Retorna status de erro e a mensagem
        res.status(500).json({ erro: true, mensagem: 'Erro ao Salvar Chamado:' + erro.message });
        }
    }

    // Esta api salva ou edita um chamado do cliente
    async postSalvaChamadoCliente(req, res) {
        
        try {

            // Transforma as datas do chamado para padrão mysql
            const dataEntradaAbertura = req.body.dataAbertura;
            const dataEntradaExecucao = req.body.dataExecucao;
            const dataEntradaConclusao = req.body.dataConclusao;
            const dataEntradaPendencia = req.body.dataPendencia;
            const dataEntradaPrevisao = req.body.dataPrevisao;
            const dataEntradaOrcamento = req.body.dataOrcamento;
            
            req.body.dataAbertura = formatarDataHoraBRparaISO(dataEntradaAbertura);
            req.body.dataExecucao = formatarDataHoraBRparaISO(dataEntradaExecucao);
            req.body.dataConclusao = formatarDataHoraBRparaISO(dataEntradaConclusao);
            req.body.dataPendencia = formatarDataHoraBRparaISO(dataEntradaPendencia);
            req.body.dataPrevisao = formatarDataHoraBRparaISO(dataEntradaPrevisao);
            req.body.dataOrcamento = formatarDataHoraBRparaISO(dataEntradaOrcamento);

            const Joi = require('joi') // para validação

            const schemaEmpresa = Joi.object({
                idChamado: Joi.number().required().messages({
                    'number.base': 'Código Chamado Obrigatório.',
                    'number.empty': 'Código Chamado Obrigatório.',
                    'number.required': 'Código Chamado Obrigatório.'
                }),
                Cliente: Joi.string().required().messages({
                    'string.base': 'Cliente Obrigatório.',
                    'string.empty': 'Cliente Obrigatório.',
                    'string.required': 'Cliente Obrigatório.'
                }),
                idEmpresa: Joi.number().required().messages({
                    'number.base': 'Empresa Obrigatório.',
                    'number.empty': 'Empresa Obrigatório.',
                    'number.required': 'Empresa Obrigatório.'
                }),
                idAbriuChamado: Joi.number().required().messages({  
                    'number.base': 'Colaborador que abriu o chamado é obrigatório.',
                    'number.empty': 'Colaborador que abriu o chamado é obrigatório.',
                    'number.required': 'Colaborador que abriu o chamado é obrigatório.'

                }),
                nomeColaboradorCliente: Joi.array().allow('', null).optional(),
                idProduto: Joi.number().required().messages({
                    'number.base': 'Produto Obrigatório.',
                    'number.empty': 'Produto Obrigatório.',
                    'number.required': 'Produto Obrigatório.'
                }),
                produtos: Joi.array().allow('', null).optional(),
                idTipoChamado: Joi.number().required().messages({
                    'number.base': 'Tipo Chamado Obrigatório.',
                    'number.empty': 'Tipo Chamado Obrigatório.',
                    'number.required': 'Tipo Chamado Obrigatório.'
                }),
                tipoChamados: Joi.array().allow('', null).optional(),
                status: Joi.string().required().messages({  
                    'string.base': 'Status do Chamado Obrigatório.',
                    'string.empty': 'Status do Chamado Obrigatório.',
                    'string.required': 'Status do Chamado Obrigatório.'
                }),
                prioridade: Joi.string().required().messages({    
                    'string.base': 'Prioridade do Chamado Obrigatório.',
                    'string.empty': 'Prioridade do Chamado Obrigatório.',
                    'string.required': 'Prioridade do Chamado Obrigatório.'
                }),
                custoOrcamento: Joi.number().allow('', null).optional(),
                solicitado: Joi.string().required().messages({
                    'string.base': 'Solicitado Obrigatório.',
                    'string.empty': 'Solicitado Obrigatório.',
                    'string.required': 'Solicitado Obrigatório.'
                }),
                executado: Joi.string().allow('', null).optional(),
                pendencia: Joi.string().allow('', null).optional(),
                descricaoOrcamento: Joi.string().allow('', null).optional(),
                dataAbertura: Joi.date().required().messages({
                    'date.base': 'Data Abertura Obrigatório.',
                    'date.empty': 'Data Abertura Obrigatório.',
                    'date.required': 'Data Abertura Obrigatório.'
                }),
                dataExecucao: Joi.date().allow('', null).optional(),
                dataConclusao: Joi.date().allow('', null).optional(),
                dataPendencia: Joi.date().allow('', null).optional(),
                dataPrevisao: Joi.date().allow('', null).optional(),
                dataOrcamento: Joi.date().allow('', null).optional(),
                tempoExecucao: Joi.date().allow('', null).optional(),
                ordemExibicao: Joi.number().required().messages({
                    'number.base': 'Ordem Exibição Obrigatório.',
                    'number.empty': 'Ordem Exibição Obrigatório.',
                    'number.required': 'Ordem Exibição Obrigatório.'
                }),            
                orcamentoLiberado: Joi.number().allow('', null).optional(),
                arquivosAnexosChamado: Joi.array().allow('', null).optional()
            })
        
            // Valida os dados recebidos em req.body conforme o schema
            const { error, value } = schemaEmpresa.validate(req.body)

            // Se encontrar erro na validação sai da rotina com a mensagem de erro
            if (error) {
                return res.status(400).json({ erro: true, mensagem: error.details[0].message });
            }
        
            // Função para preparar os dados para inserção no banco
            function prepararDadosParaInsercao(dados) {
                return [
                    dados.idEmpresa,
                    dados.idProduto,
                    dados.idTipoChamado,
                    dados.idAbriuChamado,
                    dados.status,
                    dados.prioridade,
                    dados.solicitado,
                    dados.dataAbertura,
                    dados.ordemExibicao,
                    dados.orcamentoLiberado
                ]
            }

            // Prepara os dados para inserção de forma ordenada
            const parametros = prepararDadosParaInsercao(value);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Pega o id do chamado, se for 0 é um novo chamado
            var idChamado = value.idChamado || 0; 
            
            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Inicia transação
            await connection.beginTransaction();

            if (idChamado == 0 || idChamado == '') {

                // Insere novo chamado na base de dados
                sql = `
                INSERT INTO chamados (
                    idEmpresa,
                    idProduto,
                    idTipoChamado,
                    idAbriuChamado,
                    status,
                    prioridade,
                    solicitado,
                    dataAbertura,
                    ordemExibicao,
                    orcamentoLiberado
                ) VALUES (
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?, 
                ?,
                ?)`;

                // Executa a query de inserção
                const [criaChamado] = await connection.query(sql, parametros);
                
                // Pega o id do chamado inserido
                idChamado = criaChamado.insertId;

            } else {
            
                // Atualiza os dados do chamado
                sql = `UPDATE chamados SET
                        idEmpresa = ?,
                        idProduto = ?,
                        idTipoChamado = ?,
                        idAbriuChamado = ?,
                        status = ?,
                        prioridade = ?,
                        solicitado = ?,
                        dataAbertura = ?,
                        ordemExibicao = ?,
                        orcamentoLiberado = ? 
                    WHERE id = ?`;

                // Adiciona o id do chamado ao final dos parâmetros
                const parametrosUpdate = [...parametros, idChamado];

                // Executa a query de atualização
                const [alteraChamado] = await connection.query(sql, parametrosUpdate);
            }

            // Remove anexos vinculados ao chamado
            await connection.execute('DELETE FROM anexos_chamados WHERE idChamado = ?', [idChamado]);
        
            for (var arquivos = 0; arquivos < req.body.arquivosAnexosChamado.length; arquivos++) {
            
            // Insere novos anexos vinculados ao chamado
            const nomeSalvo = path.basename(req.body.arquivosAnexosChamado[arquivos].path);

            // Insere novos anexos vinculados ao chamado
            await connection.query(
                `INSERT INTO anexos_chamados (
                idChamado, 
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
                    idChamado, 
                    nomeSalvo,
                    req.body.arquivosAnexosChamado[arquivos].originalName,
                    req.body.arquivosAnexosChamado[arquivos].path,
                    req.body.arquivosAnexosChamado[arquivos].serverName,
                    req.body.arquivosAnexosChamado[arquivos].size,
                    req.body.arquivosAnexosChamado[arquivos].uniqueId
                ]
            );        
            }
            
            // Busca nome do colaborador que abriu o chamado
            const [dadosChamado] = await connection.query(`
                SELECT 
                empresas.nomeFantasia nomeCliente,
                colaboradores.nome nomeSolicitante,
                colaboradores.email,
                produtos.nome nomeProduto,
                tipos_chamados.nome tipoChamado,
                chamados.solicitado,
                chamados.executado,
                chamados.pendencia,
                chamados.descricaoOrcamento,
                CONCAT('R$ ', 
                    REPLACE(
                        REPLACE(
                            REPLACE(FORMAT(chamados.custoChamado, 2), ',', '|'), 
                            '.', ','
                        ),
                        '|', '.'
                    )
                ) as custoChamado,
                CONCAT('R$ ', 
                    REPLACE(
                        REPLACE(
                            REPLACE(FORMAT(chamados.custoOrcamento, 2), ',', '|'), 
                            '.', ','
                        ),
                        '|', '.'
                    )
                ) as custoOrcamento
                FROM chamados
                INNER JOIN empresas on empresas.id = chamados.idEmpresa
                INNER JOIN colaboradores on colaboradores.id = chamados.idAbriuChamado
                INNER JOIN produtos on produtos.id = chamados.idProduto
                INNER JOIN tipos_chamados on tipos_chamados.id = chamados.idTipoChamado 
                WHERE chamados.id = ?`,[idChamado]);

            if (dadosChamado.length != 0 && dadosChamado[0].email != null && dadosChamado[0].email != ''){

                const [mensagemEmail] = await connection.query(`
                    SELECT mensagens_email.mensagem FROM crmnodenovo.mensagens_email
                    INNER JOIN provedor_email ON provedor_email.id = mensagens_email.idProvedor 
                    WHERE provedor_email.nome = 'SUPORTE' AND mensagens_email.assunto = ?`,[req.body.status]);

                if (mensagemEmail.length != 0){

                    var assunto = '';
                    var mensagem = mensagemEmail[0].mensagem;
                    
                    mensagem = mensagem.replace("@CODIGO@", idChamado);
                    mensagem = mensagem.replace("@DATAABERTURA@", dataEntradaAbertura);
                    mensagem = mensagem.replace("@CLIENTE@", dadosChamado[0].nomeCliente);
                    mensagem = mensagem.replace("@COLABORADOR@", dadosChamado[0].nomeSolicitante);
                    mensagem = mensagem.replace("@SOLICITACAO@", dadosChamado[0].solicitado);
                    
                    if (req.body.status == 'ABERTO'){

                        assunto = 'ABERTURA CHAMADO'

                    } else if (req.body.status == 'EXECUCAO'){

                        assunto = 'EXECUÇÃO CHAMADO'
                        mensagem = mensagem.replace("@DATAEXECUCAO@", dataEntradaExecucao);
                        mensagem = mensagem.replace("@DATAPREVISAOCONCLUSAO@", dataEntradaPrevisao);
                        
                    } else if (req.body.status == 'CONCLUIDO'){
                    
                        assunto = 'CONCLUSÃO CHAMADO'

                        mensagem = mensagem.replace("@DATACONCLUSAO@", dataEntradaConclusao);
                        mensagem = mensagem.replace("@EXECUTADO@", dadosChamado[0].executado);
                                                        
                    } else if (req.body.status == 'PENDENTE' || req.body.status == 'PENDENTE CLIENTE'){

                        assunto = 'PENDÊNCIA CHAMADO'

                        mensagem = mensagem.replace("@DATAPENDENCIA@", dataEntradaPendencia);
                        mensagem = mensagem.replace("@MOTIVOPENDENCIA@", dadosChamado[0].pendencia);
                    
                    } else if (req.body.status == 'ORCAMENTO'){

                        assunto = 'ORÇAMENTO CHAMADO'

                        mensagem = mensagem.replace("@CUSTOORCAMENTO@", dadosChamado[0].custoOrcamento);
                        mensagem = mensagem.replace("@DESCRICAOORCAMENTO@", dadosChamado[0].descricaoOrcamento);

                    } else if (req.body.status == 'ORCAMENTO APROVADO'){

                        assunto = 'ORÇAMENTO APROVADO'

                        mensagem = mensagem.replace("@CUSTOORCAMENTO@", dadosChamado[0].custoOrcamento);
                        mensagem = mensagem.replace("@DESCRICAOORCAMENTO@", dadosChamado[0].descricaoOrcamento);
                    
                    } else if (req.body.status == 'ORCAMENTO REJEITADO'){

                        assunto = 'ORÇAMENTO REJEITADO'

                        mensagem = mensagem.replace("@CUSTOORCAMENTO@", dadosChamado[0].custoOrcamento);
                        mensagem = mensagem.replace("@DESCRICAOORCAMENTO@", dadosChamado[0].descricaoOrcamento);
                    }
                }

                const enviaEmial = 1;

                if (enviaEmial == 1){

                    // Insere mensagem na fila de e-mail
                    await connection.query(`
                    INSERT INTO fila_email (
                        destinatario,
                        assunto,
                        corpo,
                        texto,
                        nome_remetente,
                        enviado,
                        tentativas) VALUES (
                        ?, ?, ?, ?, ?, ?, ?)`,[
                        dadosChamado[0].email,
                        assunto,
                        mensagem,
                        mensagem,
                        'SUPORTE SUITA SISTEMAS',
                        0,
                        0
                        ]
                    );
                }

                // Envia mensagem pelo telegram
                await axios.post(`https://api.telegram.org/bot7274503542:AAENjy96R9LC5SUXbvzrOv337LYec1_Q59U/sendMessage`, {
                chat_id: -4799240918,
                text: limparHTML(mensagem)
                });
            }

            // Efetiva a transação
            await connection.commit(); 

            // Retorna id do chamado criado
            res.status(200).json({ erro: false, idChamado: idChamado });

        } catch (erro) {

        // Desfaz a transação
        await connection.rollback();

        // Retorna status de erro e a mensagem
        res.status(500).json({ erro: true, mensagem: 'Erro ao Salvar Chamado:' + erro.message });
        }
    }

    // Esta api aponta que comentário foi lido
    async putComentarioLido(req, res){

        try{

            // Busca id do comentário
            const { idComentario } = req.params;

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Liga indicação que comentário foi lido
            const [comentarioLido] = await connection.query(`
                UPDATE comentarios_chamado 
                SET comentarioLido = 1 
                WHERE id = ?`,[idComentario]);

            // Retorna id do comentário
            res.status(200).json({ erro: false, idComentario: idComentario });

        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro Marcar Comentário Como Lido:' + erro.message });
        }
    }

    // Muda status do orçamento
    async putAlteraStatusOrcamento(req, res){

        try {

            // Busca id do chamado
            const { idChamado } = req.params;

            // Busca o novo status do chamado
            const status = req.body.status

            // Liga indicação que comentário foi lido
            const [comentarioLido] = await connection.query(`
                UPDATE chamados 
                SET status = ? 
                WHERE id = ?`,[status, idChamado]);

            // Retorna id do comentário
            res.status(200).json({ erro: false, idChamado: idChamado });

        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro Marcar Comentário Como Lido:' + erro.message });
        }
    }

    // Ativa as notificações de visualização de chamados
    async putLigaNotificacoesVisualizacao(req, res) {

        try {
            
            // Cria conexão com o banco de dados
            const connection = await db.connect();  
            
            // Atualiza a configuração de notificações de visualização
            const [atualizaAbertos] = await connection.query(`
                UPDATE chamados     
                SET notificadaAbertura = 1
            `);

            // Retorna sucesso
            res.status(200).json({ erro: false, mensagem: 'Notificações de visualização ativadas com sucesso.' });
            
        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao ativar notificações de visualização: ' + erro.message });
        }   
    }

    // Esta api cria um comentario
    async postSalvaComentario(req, res){

        try{

            // Transforma a data do comentario para padrão mysql
            req.body.dataComentario = formatarDataHoraBRparaISO(req.body.dataComentario)

            const Joi = require('joi') // para validação

            const schemaEmpresa = Joi.object({
                id: Joi.number().required().messages({
                    'number.empty': 'Id Comentário Obrigatório.'
                }),
                idChamado: Joi.number().required().messages({
                    'number.empty': 'Id Chamado Obrigatório.'
                }),
                idComentou: Joi.number().required().messages({
                    'number.empty': 'Id Colaborador Obrigatório.'
                }),
                idQuemLeu: Joi.number().allow('', null).optional(),
                textoComentario: Joi.string().required().messages({
                    'string.empty': 'Texto Comentário Obrigatório.'
                }),
                dataComentario: Joi.date().required().messages({
                    'date.empty': 'Data Comentário Obrigatório.'
                }),
                nomeQuemComentou: Joi.string().allow('', null).optional(),
                nomeQuemLeu: Joi.string().allow('', null).optional(),
                comentarioLido: Joi.number().allow('', null).optional(),
                arquivosAnexosComentario: Joi.array().allow('', null).optional()
            })

            // Validação com Joi
            const { error, value } = schemaEmpresa.validate(req.body);

            // Se encontrar erro na validação sai da rotina
            if (error) {
                return res.status(400).json({ erro: true, mensagem: error.details[0].message });
            }

            // Função para ordenar os dados conforme a estrutura do INSERT
            function prepararDadosParaInsercao(dados) {
                return [
                    dados.idChamado,
                    dados.idComentou,
                    dados.idQuemLeu,
                    dados.textoComentario,
                    dados.dataComentario,
                    dados.comentarioLido
                ]
            }
            
            // Prepara os dados ordenados
            const parametros = prepararDadosParaInsercao(value);

            // Cria conexão com o banco de dados
            const connection = await db.connect();
            
            // Busca id do colaborador
            let idComentario = value.id || 0;

            // Cria variável para salvar a query de inserção ou alteração
            var sql = '';

            // Se o id do colaborador retornou em branco cria um novo colaborador
            // Caso contrário edita os dados
            if (idComentario == 0 || idComentario === '' ) {
            
                sql = `
                    INSERT INTO comentarios_chamado (
                    idChamado,
                    idComentou,
                    idQuemLeu,
                    textoComentario,
                    dataComentario,
                    comentarioLido) VALUES (
                    ?, 
                    ?, 
                    ?, 
                    ?,
                    ?,
                    ?)`;
            
                // Executa a inserção no banco de dados
                const [salvaComentario] = await connection.execute(sql, parametros);

                // Pega o id do comentário inserido
                idComentario = salvaComentario.insertId;
            
            } else {

                // Monta a query de alteração
                sql = `UPDATE comentarios_chamado SET
                    idChamado = ?,
                    idComentou = ?,
                    idQuemLeu = ?,
                    textoComentario = ?,
                    dataComentario = ?,
                    comentarioLido = ? WHERE id = ?`;
            
                // Adiciona o idColaborador no final dos parâmetros para o UPDATE
                const parametrosUpdate = [...parametros, idComentario];
            
                // Executa a atualização no banco de dados
                const [alteraComentario] = await connection.execute(sql, parametrosUpdate);              
            }
                
            if (value.arquivosAnexosComentario.length > 0) {
            
                for (var arquivos = 0; arquivos < value.arquivosAnexosComentario.length; arquivos++) {
                
                    // Insere novos anexos vinculados ao chamado
                    const nomeSalvo = path.basename(value.arquivosAnexosComentario[arquivos].path);

                    // Insere novos anexos vinculados ao chamado
                    await connection.query(
                    `INSERT INTO anexos_comentarios (
                        idComentario, 
                        nomeSalvo,
                        nomeOriginal, 
                        caminhoArquivo, 
                        nomeServidor,
                        tamanhoArquivo,
                        idUnico
                        ) VALUES (
                        ?,
                        ?, 
                        ?, 
                        ?, 
                        ?, 
                        ?,
                        ?)`, 
                        [
                        idComentario, 
                        nomeSalvo,
                        value.arquivosAnexosComentario[arquivos].originalName,
                        value.arquivosAnexosComentario[arquivos].path,
                        value.arquivosAnexosComentario[arquivos].serverName,
                        value.arquivosAnexosComentario[arquivos].size,
                        value.arquivosAnexosComentario[arquivos].uniqueId
                        ]
                    );        
                }
            }

            // Retorna id do chamado criado
            res.status(200).json({ erro: false, idComentario: idComentario });
            
        } catch(erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao criar comentário:' + erro.message });
        }
    }

    // Esta api exclui um chamado
    async deleteExcluirChamado(req, res) {

        const { id } = req.params;
        
        if (!id) {
            return res.status(400).json({ erro: true, mensagem: 'ID Cliente Não Fornecido.' });
        }

        try {

        const connection = await db.connect();

        const [result] = await connection.query('DELETE FROM chamados WHERE id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(500).json({ erro: true, mensagem: 'Chamado Não Encontrado' });
        }

        res.json({ erro: false, messagem: 'Chamado removido com sucesso' });

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Excluir Chamado:' + erro.message });
        }
    }

    // Esta api exclui um arquivos do comentário
    async deletExcluirArquivoAnexoChamado(req, res) {

        // Pega o id do arquivo anexo
        const { uniqueId } = req.params;

        try {
        
            // Conecta com o banco de dados
            const connection = await db.connect();    

            // Executa a query para deletar o arquivo anexo
            const [result] = await connection.query('DELETE FROM anexos_chamados WHERE idUnico = ?', [uniqueId]);
        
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

    // Esta api exclui um arquivos do comentário
    async deletExcluirArquivoAnexoComentario(req, res) {

        // Pega o id do arquivo anexo
        const { uniqueId } = req.params;

        try {

        // Conecta com o banco de dados
        const connection = await db.connect();    

        // Executa a query para deletar o arquivo anexo
        const [result] = await connection.query('DELETE FROM anexos_comentarios WHERE idUnico = ?', [uniqueId]);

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
}

function limparHTML(htmlString) {
    if (!htmlString) return '';
    
    return htmlString
        .replace(/<[^>]*>/g, '') // Remove tags HTML
        .replace(/\s+/g, ' ') // Normaliza espaços em branco
        .trim(); // Remove espaços do início e fim
}

const chamadosController = new ChamadosController();
module.exports = chamadosController;  
