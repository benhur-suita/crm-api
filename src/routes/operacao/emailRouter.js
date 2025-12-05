const express = require('express');
const router = express.Router();
const caminhoEmailController = require('../../../src/controllers/operacao/emailController');

router.get('/carregaListaEmail/', caminhoEmailController.getCarregaListaEmail);
router.get('/carregaEmail/:idEmail', caminhoEmailController.getCarregaEmail);
router.post('/salvaEmail/:idEmail', caminhoEmailController.postSalvaEmail);
router.delete('/excluiEmail/:idEmail', caminhoEmailController.deleteExcluiEmail);

module.exports = router;