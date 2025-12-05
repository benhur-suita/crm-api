const express = require('express');
const router = express.Router();
const caminhoNegociacoesController = require('../../../src/controllers/operacao/negociacoesController');

router.get('/carregaListaNegociacoes', caminhoNegociacoesController.getCarregaListaNegociacoes);
router.get('/carregaNegociacao/:idNegociacao', caminhoNegociacoesController.getCarregaNegociacao);
router.post('/salvaNegociacao/:idNegociacao', caminhoNegociacoesController.postSalvaNegociacao);
router.delete('/excluirArquivoAnexoNegociacao/:uniqueId', caminhoNegociacoesController.deletExcluirArquivoAnexoNegocicacao);    
router.delete('/excluiNegociacao/:idNegociacao', caminhoNegociacoesController.deleteExcluiNegociacao);

module.exports = router;