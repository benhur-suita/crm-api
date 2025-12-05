const express = require('express');
const router = express.Router();
const caminhoProdutosController = require('../../../src/controllers/administracao/produtosController');

router.get('/carregaListaProdutos', caminhoProdutosController.getCarregaListaProdutos);
router.get('/carregaProduto/:idProduto', caminhoProdutosController.getCarregaProduto);
router.post('/salvaProduto/:idProduto', caminhoProdutosController.postSalvaProduto);
router.delete('/excluiProduto/:id', caminhoProdutosController.deleteExcluiProduto);

module.exports = router;