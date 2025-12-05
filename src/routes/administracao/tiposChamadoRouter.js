const express = require('express');
const router = express.Router();

const caminhoTiposChamadoController = require('../../../src/controllers/administracao/tiposChamadoController');

router.get('/carregaListaTiposChamado', caminhoTiposChamadoController.getCarregaListaTiposChamado);
router.get('/carregaTipoChamado/:idTipoChamado', caminhoTiposChamadoController.getCarregaTipoChamado);
router.post('/salvaTipoChamado/:idTipoChamado', caminhoTiposChamadoController.postSalvaTipoChamado);
router.delete('/excluiTipoChamado/:id', caminhoTiposChamadoController.deleteExcluiTipoChamado);

module.exports = router;