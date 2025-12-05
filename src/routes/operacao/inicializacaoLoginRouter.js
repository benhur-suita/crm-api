const express = require('express');
const router = express.Router();
const caminhoInicializacaoLogin = require('../../../src/controllers/operacao/inicializacaoLoginController');

router.post('/loginUsuario', caminhoInicializacaoLogin.postLoginUsuario);
router.post('/inicializaSistema', caminhoInicializacaoLogin.postInicializaSistema);
router.post('/alterarSenha', caminhoInicializacaoLogin.postAlteraSenha);

module.exports = router;