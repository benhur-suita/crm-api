const express = require('express');
const router = express.Router();
const caminhosMensagensController = require('../../../src/controllers/administracao/mensagensController');

router.get('/carregaListaProvedores', caminhosMensagensController.getCarregaListaProvedores);
router.get('/carregaListaMensagens', caminhosMensagensController.getCarregaListaMensagens);
router.get('/carregaMensagem/:idMensagem', caminhosMensagensController.getCarregaMensagem);
router.post('/salvaMensagem/:idMensagem', caminhosMensagensController.postSalvaMensagem);
router.delete('/excluiMensagem/:id', caminhosMensagensController.deleteExcluiMensagem);  

module.exports = router;