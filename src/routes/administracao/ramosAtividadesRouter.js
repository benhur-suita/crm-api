const express = require('express');
const router = express.Router();
const caminhoRamosAtividadesController = require('../../../src/controllers/administracao/ramosAtividadesController');

router.get('/carregaListaRamosAtividade', caminhoRamosAtividadesController.getCarregaListaRamoAtividade);
router.get('/carregaRamoAtividade/:idRamoAtividade', caminhoRamosAtividadesController.getCarregaRamoAtividade);
router.post('/salvaRamoAtividade/:idRamoAtividade', caminhoRamosAtividadesController.postSalvaRamoAtividade);
router.delete('/excluiRamoAtividade/:id', caminhoRamosAtividadesController.deleteExcluiRamoAtividade);  

module.exports = router;