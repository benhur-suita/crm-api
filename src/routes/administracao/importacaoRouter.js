const express = require('express');
const router = express.Router();
const caminhoImportaDadosController = require('../../../src/controllers/administracao/importaDadosController');

router.post('/importaDados', caminhoImportaDadosController.postImportaDados);

module.exports = router;