const express = require('express');
const router = express.Router();
const caminhoStatusNegociacaoController = require('../../../src/controllers/administracao/statusNegociacaoControler');

router.get('/carregaListaStatusNegociacao', caminhoStatusNegociacaoController.getCarregaListaStatusNegociacao);
router.get('/carregaStatusNegociacao/:idStatusNegociacao', caminhoStatusNegociacaoController.getCarregaStatusNegociacao);
router.post('/salvaStatusNegociacao/:idStatusNegociacao', caminhoStatusNegociacaoController.postSalvaStatusNegociacao);
router.delete('/excluiStatusNegociacaoCliente/:id', caminhoStatusNegociacaoController.deleteExcluiStatusNegociacaoCliente);

module.exports = router;