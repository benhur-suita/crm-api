const express = require('express');
const router = express.Router();
const caminhoAtividadesController = require('../../../src/controllers/operacao/atividadesController');

router.get('/carregaListaAtividades/', caminhoAtividadesController.getCarregaListaAtividades);
router.get('/carregaAtividade/:idAtividade', caminhoAtividadesController.getCarregaAtividade);
router.post('/salvaAtividade/:idAtividade', caminhoAtividadesController.postSalvaAtividade);
router.delete('/excluiAtividade/:idAtividade', caminhoAtividadesController.deleteExcluiAtividade);

module.exports = router;