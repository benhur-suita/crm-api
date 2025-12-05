const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const app = express();
const os = require('os');

require('dotenv').config();

// Permitir qualquer origem (durante desenvolvimento)
app.use(cors());

// Configurar o Express para analisar JSON
app.use(express.json());

// Define endereço e porta do servidor
const port = 4000;

// Inicia o servidor
app.listen(port, () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
});

// Rota de teste
app.get('/', (req, res) => {
    res.send('Servidor Express rodando com Node.js 22');
});

// Configuração do Multer para upload
const storage = multer.diskStorage({

    destination: (req, file, cb) => {
      
        const uploadDir = process.env.PATH_UPLOAD;
      
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

// Configuração do tamanho máximo de arquivos para upload
const upload = multer({ 
  
    storage: storage,
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB
    }
});

// Rota de upload para arquivos do chamados
app.post('/api/uploadArquivos', upload.array('files'), (req, res) => {

    try {
      
      if (!req.files || req.files.length === 0) {
          return res.status(400).json({ erro: true, mensagem: 'Nenhum Arquivo Foi Enviado.' });
      }

      let nomeServidor = os.hostname();

      // Mapeia os detalhes dos arquivos enviados
      const fileDetails = req.files.map(file => ({

          name: file.filename,
          originalName: file.originalname,
          size: file.size,
          serverName: nomeServidor,
          path: file.path,
          originalName: file.originalname,
          uniqueId: `arquivo-${nomeServidor}-${file.size}-${Date.now()}`

      }));
      
      // Retorna os detalhes dos arquivos enviados
      res.json({ 
          erro: false,
          messagem: 'Arquivos enviados com sucesso',
          files: fileDetails
      });

    } catch (error) {
      res.status(500).json({ error: true, mensagem: 'Erro Fazer Upload No Servidor' });
    }
});

// Rota para download de arquivos
app.get('/api/download/:fileName', (req, res) => {

    // Busca nome do arquivo
    const fileName = req.params.fileName;
    
    // Construir o caminho completo do arquivo
    const filePath = path.join(process.env.PATH_UPLOAD, fileName);
    
    // Responde requisição de download
    res.download(filePath, fileName, (erro) => {

        if (erro) {

            console.error('Erro no download:', erro);
            
            // Verifica se é erro de arquivo não encontrado
            if (erro.code === 'ENOENT') {

                res.status(404).send({ 
                    erro: true, 
                    mensagem: 'Arquivo não encontrado' 
                });

            } else {
                
                res.status(500).send({ 
                    erro: true, 
                    mensagem: 'Erro ao baixar o arquivo: ' + erro.message 
                });
            }
        }
    });
});

// DEBUG: Middleware para log de todas as requisições
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.originalUrl}`);
    next();
});

const administracaoEmpresas = require('./src/routes/administracao/empresasRouter');
app.use('/administracao', administracaoEmpresas);

const administracaoRamosAtividades = require('./src/routes/administracao/ramosAtividadesRouter');
app.use('/administracao', administracaoRamosAtividades);

const administracaoTiposChamado = require('./src/routes/administracao/tiposChamadoRouter');
app.use('/administracao', administracaoTiposChamado);

const administracaoProdutos = require('./src/routes/administracao/produtosRouter');
app.use('/administracao', administracaoProdutos);

const administracaoStatusCredito = require('./src/routes/administracao/statusCreditoRouter');
app.use('/administracao', administracaoStatusCredito);

const administracaoStatusNegociacao = require('./src/routes/administracao/statusNegociacaoRouter');
app.use('/administracao', administracaoStatusNegociacao);

const mensagens = require('./src/routes/administracao/mensagensRouter');
app.use('/administracao', mensagens);

const inicializaLogin = require('./src/routes/operacao/InicializacaoLoginRouter');
app.use('/operacao', inicializaLogin);

const operacaoChamados = require('./src/routes/operacao/chamadosRouter');
app.use('/operacao', operacaoChamados);

const operacaoAtividades = require('./src/routes/operacao/atividadesRouter');
app.use('/operacao', operacaoAtividades);

const operacaoEmail = require('./src/routes/operacao/emailRouter');
app.use('/operacao', operacaoEmail);

const operacaoNegociacoes = require('./src/routes/operacao/negociacoesRouter');
app.use('/operacao', operacaoNegociacoes);

const importacaoDados = require('./src/routes/administracao/importacaoRouter');
app.use('/administracao', importacaoDados);

