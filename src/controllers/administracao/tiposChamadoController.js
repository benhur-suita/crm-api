require('dotenv').config();
const db = require('../../config/db');

class TipoChamadoController {

    // Carrega todos tipos de chamado cadastrados
    async getCarregaListaTiposChamado(req, res) {

        try {

            // Busca parâmetros de ordenação e filtro
            const textoBuscaTipoChamado = req.query.textoBuscaTipoChamado?.trim() || ''
            
            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaTipoChamado
                ? `AND (
                    nome LIKE ?
                    )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaTipoChamado ? 
            [
                `%${textoBuscaTipoChamado}%`
            ] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [countResult] = await connection.query(
                `SELECT COUNT(*) as total FROM tipos_chamados dadosEmpresa WHERE 1=1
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
                    id as idTipoChamado,
                    nome,
                    ativo FROM tipos_chamados WHERE 1=1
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
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Tipos Chamados: ' + erro.message });
        }
    }

    // Carrega um tipo de chamado específico apontado por idTipoChamado
    async getCarregaTipoChamado(req, res){

        // Busca idColaborador
        const idTipoChamado = req.params.idTipoChamado;

        try{

            // Busca dados do tipo de chamado apontado por idTipoChamado
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT
                id as idTipoChamado, 
                nome, 
                ativo FROM tipos_chamados WHERE id = ?`,[idTipoChamado]);
            
            // Retorna resultado
            res.json(rows[0]);

        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Tipo Chamado: ' + erro.message });
        }  
    }
    
    // Esta api insere um novo tipo de chamado
    async postSalvaTipoChamado(req, res) {
      
        // Converte os campos booleanos para 0 e 1
        req.body.ativo = req.body.ativo ? 1 : 0;

        const Joi = require('joi') // para validação  
              
        // Validação com Joi
        const schemaEmpresa = Joi.object({
            idTipoChamado: Joi.number().required().messages({
                'number.base': 'ID Tipo Chamado Obrigatório.',
                'number.empty': 'ID Tipo Chamado Obrigatório.',
                'number.required': 'ID Tipo Chamado Obrigatório.'
            }),
            nome: Joi.string().required().messages({
                'string.base': 'Nome Tipo Chamado Obrigatório.',
                'string.empty': 'Nome Tipo Chamado Obrigatório.',
                'string.required': 'Nome Tipo Chamado Obrigatório.'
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
              return res.status(400).json( { erro: true, mensagem:error.details[0].message });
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
          let idTipoChamado = req.params.idTipoChamado || '';

          // Cria variável para salvar a query de inserção ou alteração
          var sql = '';

          // Se o id da empresa retornou em branco cria uma nova empresa
          // Caso contrário edita os dados
          if (idTipoChamado == 0 || idTipoChamado == '' ) {

              const [rows] = await connection.query('SELECT id FROM tipos_chamados WHERE nome = ?', [value.nome]);

              if (rows.length > 0) {
                  return res.status(409).json({ erro: true, mensagem: 'Tipo de Chamado Já Cadastrado.' });
              }

              sql = `
                INSERT INTO tipos_chamados (                                                      
                  nome,
                  ativo) VALUES (?, ?)`;

              // Executa a inserção no banco de dados
              const [salvaTipoChamado] = await connection.execute(sql, parametros);

              res.status(201).json({ idTipoChamado: salvaTipoChamado.insertId });

          } else {

              // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia e id diferente
              const [rows] = await connection.execute(
                  `SELECT id FROM tipos_chamados WHERE id <> ? AND nome = ?`,[idTipoChamado, value.nome]
              );

              // Se existir sai da api
              if (rows.length > 0) {
                  return res.status(409).json({ erro: true, mensagem: 'Tipo Chamado Já Cadastrado.' });
              };

              // Para UPDATE também precisamos ordenar os dados corretamente
              sql = `
                  UPDATE tipos_chamados SET 
                    nome = ?,
                    ativo = ? WHERE id = ?`

              // Adiciona o idTipoChamado no final dos parâmetros para o UPDATE
              const parametrosUpdate = [...parametros, idTipoChamado];

              // Executa a atualização no banco de dados
              const [alteraTipoChamado] = await connection.execute(sql, parametrosUpdate);

              res.status(201).json({ idTipoChamado: idTipoChamado });
          }

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Salvar Tipo Chamado: ' + erro.message });
        }
    }

    // Desativa um tipo de chamado
    async deleteExcluiTipoChamado(req, res) {

        try {
        
            const { id } = req.params;
            const connection = await db.connect();
    
            const [result] = await connection.query('UPDATE tipos_chamados SET ativo = 0 WHERE id = ?', [id]);
    
            res.status(204).send();
    
        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Desativar Tipo Chamado: ' + erro.message });
        }
    }   
}

const tipoChamadoController = new TipoChamadoController();
module.exports = tipoChamadoController;
