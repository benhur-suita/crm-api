const express = require('express');
const router = express.Router();
const caminhoEmpresasController = require('../../../src/controllers/administracao/empresasController');

router.get('/carregaListaEmpresas', caminhoEmpresasController.getCarregaListaEmpresas);
router.get('/carregaEmpresa/:idEmpresa', caminhoEmpresasController.getCarregaEmpresa);
router.get('/carregaListaColaboradores/:idEmpresa', caminhoEmpresasController.getCarregaListaColaboradores);
router.get('/carregaColaborador/:idColaborador', caminhoEmpresasController.getCarregaColaborador);
router.get('/carregaListaProdutosEmpresa/:idEmpresa', caminhoEmpresasController.getCarregaListaProdutosEmpresa);
router.get('/carregaProdutoEmpresa/:idProduto', caminhoEmpresasController.getCarregaProdutoEmpresa);
router.get('/buscaPrecoTabelaProduto/:idProduto', caminhoEmpresasController.getBuscaPrecoTabelaProduto)

router.post('/salvaEmpresa/:idEmpresa', caminhoEmpresasController.postSalvaEmpresa);
router.post('/salvaColaborador', caminhoEmpresasController.postSalvaColaborador);
router.post('/salvaProdutoEmpresa/:idProdutoEmpresa', caminhoEmpresasController.postSalvaProdutoEmpresa);

router.delete('/excluiEmpresa/:id', caminhoEmpresasController.deleteExcluiEmpresa);
router.delete('/excluiColaborador/:id', caminhoEmpresasController.deleteExcluiColaborador);
router.delete('/excluiProdutoEmpresa/:id', caminhoEmpresasController.deleteExcluiProdutoEmpresa);

module.exports = router;