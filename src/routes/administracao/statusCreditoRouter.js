const express = require('express');
const router = express.Router();

const caminhoStatusCreditoController = require('../../../src/controllers/administracao/statusCreditoController');

router.get('/carregaListaStatusCredito', caminhoStatusCreditoController.getCarregaListaStatusCredito);
router.get('/carregaStatusCredito/:idStatusCredito', caminhoStatusCreditoController.getCarregaStatusCredito)
router.post('/salvaStatusCredito/:idStatusCredito', caminhoStatusCreditoController.postSalvaStatusCredito); 
router.delete('/excluiStatusCredito/:id', caminhoStatusCreditoController.deleteStatusCredito);

module.exports = router;
