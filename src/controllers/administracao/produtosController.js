require('dotenv').config();
const db = require('../../config/db');

class ProdutoController {

    // Carrega todos produtos cadastrados
    async getCarregaListaProdutos(req, res){

        try {

            // Busca parâmetros de ordenação e filtro
            const textoBuscaProduto = req.query.textoBuscaProduto?.trim() || ''

            // Monta cláusula de filtro
            const clausulaBusca = textoBuscaProduto
                ? `AND (
                    nome LIKE ? OR
                    precoTabela LIKE ?
                    )`
                : ''

            // Monta parâmetros da busca
            const parametrosBusca = textoBuscaProduto ? 
                [
                    `%${textoBuscaProduto}%`, 
                    `%${textoBuscaProduto}%`
                ] : []

            // Conecta com banco de dados
            const connection = await db.connect()

            // Busca total de registros com filtro aplicado
            const [countResult] = await connection.query(
                `SELECT COUNT(*) as total FROM produtos WHERE 1=1
                    ${clausulaBusca}`,
                    parametrosBusca
            )

            // Salva total de registros da tabela empresas
            const total = countResult[0].total
            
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
                    id AS idProduto,
                    nome,
                    precoTabela,
                    ativo FROM produtos WHERE 1=1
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
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Lista Produtos: ' + erro.message });
        }
    }

    // Busca dados de um prodiuto apontado por idProduto
    async getCarregaProduto(req, res){

        // Busca idColaborador
        const idProduto = req.params.idProduto

        try{

            // Busca dados do produto apontado por idProduto
            const connection = await db.connect();
            const [rows] = await connection.query(
                `SELECT
                id as idProduto, 
                nome, 
                precoTabela,
                ativo FROM produtos WHERE id = ?`,[idProduto]);
            
            // Retorna resultado da query
            res.json(rows[0]);

        } catch(erro){
            res.status(500).json({ erro: true, mensagem: 'Erro ao Carregar Produto: ' + erro.message });
        }  
    }

    // Esta api insere ou altera um produto
    async postSalvaProduto(req, res) {
      
         // Converte os campos booleanos para 0 e 1
        req.body.ativo = req.body.ativo ? 1 : 0;
        
        // Retira a formatação monetária do campo precoTabela
        req.body.precoTabela.replace('R$', '').trim().replace(/\./g, '').replace(',', '.');

        const Joi = require('joi') // para validação  
      
        // Validação com Joi
        const schemaEmpresa = Joi.object({
            idProduto: Joi.number().required().messages({
                'number.base': 'ID Produto Obrigatório.',
                'number.empty': 'ID Produto Obrigatório.',
                'number.required': 'ID Produto Obrigatório.'
            }),
            nome: Joi.string().required().messages({
                'string.base': 'Nome Produto Obrigatório.',
                'number.empty': 'ID Produto Obrigatório.',
                'number.required': 'ID Produto Obrigatório.'
            }),
            precoTabela: Joi.string().required().messages({
                'string.base': 'Preço Licença Obrigatório.',
                'string.empty': 'ID Produto Obrigatório.',
                'string.required': 'ID Produto Obrigatório.'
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
                  dados.precoTabela || 0.0,
                  dados.ativo
              ]
          }
          
          // Prepara os dados ordenados
          const parametros = prepararDadosParaInsercao(value);

          // Cria conexão com o banco de dados
          const connection = await db.connect();
          
          // Busca id da empresa
          let idProduto = req.params.idProduto || '';

          // Cria variável para salvar a query de inserção ou alteração
          var sql = '';

          // Se o id da empresa retornou em branco cria uma nova empresa
          // Caso contrário edita os dados
          if (idProduto == 0 || idProduto == '' ) {

              const [rows] = await connection.query('SELECT id FROM produtos WHERE nome = ?', [value.nome]);

              if (rows.length > 0) {
                  return res.status(409).json({ erro: true, mensagem: 'Produto Já Cadastrado.' });
              }

              sql = `
                INSERT INTO produtos (                                                      
                  nome,
                  precoTabela, 
                  ativo) VALUES (?, ?, ?)`;

              // Executa a inserção no banco de dados
              const [salvaProduto] = await connection.execute(sql, parametros);

              res.status(201).json({ idProduto: salvaProduto.insertId });

          } else {

              // Verificação se já existe uma empresa cadastrada com mesmo nome fantasia e id diferente
              const [rows] = await connection.execute(
                  `SELECT id FROM produtos WHERE id <> ? AND nome = ?`,[idProduto, value.nome]
              );

              // Se existir sai da api
              if (rows.length > 0) {
                  return res.status(409).json({ erro: true, mensagem: 'Produto Já Cadastrado.' });
              };

              // Para UPDATE também precisamos ordenar os dados corretamente
              sql = `
                  UPDATE produtos SET 
                    nome = ?,
                    precoTabela = ?,
                    ativo = ? WHERE id = ?`

              // Adiciona o idProduto no final dos parâmetros para o UPDATE
              const parametrosUpdate = [...parametros, idProduto];

              // Executa a atualização no banco de dados
              const [alteraproduto] = await connection.execute(sql, parametrosUpdate);

              res.status(201).json({ idProduto: idProduto });
          }

        } catch (erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro ao Salvar Dados Produto: ' + erro.message });
        }
    }

  // Esta api desativa um determinado produto
  async deleteExcluiProduto(req, res) {

    try {

      const { id } = req.params;

      const connection = await db.connect();  
      const [result] = await connection.query('UPDATE produtos SET ativo = 0 WHERE id = ?', [id]);
  
      res.status(201).json({ idProduto: id });
    
    } catch (erro) {
        res.status(500).json({ erro: true, mensagem: 'Erro ao Desativar Produto: ' + erro.message });
    }
  }
}  

const produtoController = new ProdutoController();
module.exports = produtoController; 