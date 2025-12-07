const express = require('express');
const router = express.Router();
const chamadosController = require('../../../src/controllers/operacao/chamadosController');

// Rota para listar todos os chamados
router.get('/carregaListaChamados', chamadosController.getCarregaListaChamados);
router.get('/carregaListaRegistrosChamado/:idChamado', chamadosController.getCarregaListaRegistrosChamado);
router.get('/carregaListaChamadosEmpresa/:idEmpresa', chamadosController.getCarregaListaChamadosEmpresa);
router.get ('/buscaColaboradoresChamado/:id', chamadosController.getBuscaColaboradoresChamado);
router.get('/buscaDadosChamadoId/:id', chamadosController.getBuscaDadosChamado);
router.get('/autoCompletaCliente', chamadosController.getAutoCompletaCliente);
router.get('/buscaColaboradoresCliente/:id', chamadosController.getBuscaColaboradoresCliente);
router.get('/carregaListaComentariosChamado/:id', chamadosController.getCarregaListaComentariosChamado);
router.get('/buscaComentario/:id', chamadosController.getBuscaComentario);
router.get('/buscaRegistroChamado/:idRegistroChamado', chamadosController.getBuscaRegistroChamado);
router.get('/buscaProdutosEmpresa/:idEmpresa', chamadosController.getBuscaProdutosEmpresa);
router.get('/buscaQuantidadesChamadosAberto', chamadosController.getBuscaQuantidadesChamadosAberto);

router.put('/comentarioLido/:idComentario', chamadosController.putComentarioLido);
router.put('/alteraStatusOrcamento/:idChamado', chamadosController.putAlteraStatusOrcamento);
router.put('/ligaNotificacoesVisualizacao', chamadosController.putLigaNotificacoesVisualizacao);
router.post('/salvaChamado/:idChamado', chamadosController.postSalvaChamado);
router.post('/salvaChamadoCliente/:idChamado', chamadosController.postSalvaChamadoCliente);
router.post('/salvaComentario/:idComentario', chamadosController.postSalvaComentario);
router.delete('/excluirChamado/:id', chamadosController.deleteExcluirChamado);    
router.delete('/excluirArquivoAnexoChamado/:uniqueId', chamadosController.deletExcluirArquivoAnexoChamado);    
router.delete('/excluirArquivoAnexoComentario/:uniqueId', chamadosController.deletExcluirArquivoAnexoComentario);    

module.exports = router;