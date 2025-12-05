   
require('dotenv').config();
const db = require('../../config/db');
const crypto = require('crypto');
const saltRounds = 12;

class InicializacaoLoginController {
    
    // Esta api valida o login do usuário
    async postLoginUsuario(req, res){

        try {

            // Busca login e senha do colaborador
            const { loginColaborador, senhaColaborador } = req.body;

            // Transforma a senha do colaborador no padrão md5
            const senhaDigitada = crypto.createHash('md5').update(senhaColaborador).digest('hex');

            // Busca usuário na tabela 
            const connection = await db.connect();
            const [rows] = await connection.query(
                    `SELECT 
                        colaboradores.id AS idColaborador,
                        empresas.id AS idEmpresa,
                        colaboradores.departamento AS departamentoColaborador,
                        colaboradores.nome AS nomeColaborador,
                        colaboradores.senha,
                        colaboradores.email AS emailColaborador,
                        empresas.empresaManutencao,
                        empresas.nomeFantasia,
                        empresas.ativo FROM colaboradores 
                    JOIN empresas on empresas.id = colaboradores.idEmpresa 
                    WHERE colaboradores.ativo = 1 AND login = ? AND colaboradores.senha = ?`, [loginColaborador, senhaDigitada]
            );            
            
            // Verifica se não encontrou usuário
            if (rows.length == 0){

                // Verifica se existe alguma empresa cadastrada
                const [rows] = await connection.query(`SELECT id FROM empresas LIMIT 0,1`);   

                // Se não encontrou empresa cadastrada, retorna com a mensagem INICIALIZAR
                // assim será chamada a api de inicialização pelo frontend
                if (rows.length == 0){
                  res.status(200).json({ erro: true, mensagem: 'INICIALIZAR' });
                } else {          
                  res.status(500).json({ erro: true, mensagem: 'Usuário Não Encontrado Ou Senha Inválida' });
                }        
                return;
            }

            // Cria um array para salvar os dados das empresas que o colaborador está cadastrado
            var empresasAtivas = [];

            // Percorre as empresas encontradas procurando uma que esteja ativa
            for (var indice = 0; indice < rows.length; indice++){
                
                // Se a empresa estiver ativa, insere no array
                if (rows[indice].ativo == 1){
                    empresasAtivas.push(rows[indice]);
                }
            }

            // Verifica se não encontrou nenhum empresa ativa e sai com erro
            if (empresasAtivas.length == 0){
                res.status(500).json({ erro: true, mensagem: 'Sua Empresa Não Está Ativa Em Nosso Sistema.\nEntre Em Contato Com Suporte Suita Sistemas.' });
            } else {
                res.status(200).json({ erro: false, data: empresasAtivas });
            }            

        } catch(erro) {
            res.status(500).json({ erro: true, mensagem: 'Erro Efetuar Login Usuário:' + erro.message });
        }
    }

    // Esta api inicializa o sistema criando a empresa e o usuário administrador
    async postInicializaSistema(req, res){

        const nomeEmpresa = req.body.nomeEmpresa;
        const loginColaborador = req.body.loginColaborador;
        const senhaColaborador = MD5(req.body.senhaContato).toString();

        try{

            const connection = await db.connect();

            await connection.beginTransaction();

            // Cria ramo de atividade inicial
            const [criaRamosAtv] = await connection.query(
                `INSERT INTO ramo_atividade (nome, ativo) VALUES (?, ?)`,['DESENVOLVIMENTO SOFTWARE', 1]
            );
            const idRamoAtividade = criaRamosAtv.insertId;
            
            // Cria status de crédito inicial
            const [criaStatusCredito] = await connection.query(
                `INSERT INTO status_credito (nome, bloqueado, ativo) values (?, ?, ?)`,['LIBERADO', 0, 1]
            );
            const idStatusCredito = criaStatusCredito.insertId;

            // Cria empresa inicial
            const [criaEmpresaInicial] = await connection.query(`INSERT INTO empresas (
                nomeFantasia,
                razaoSocial,
                idRamoAtividade,
                idStatusCredito,
                empresaManutencao,
                ativo) VALUES (
                ?,
                ?,
                ?,
                ?,
                ?,
                ?)`,
                [nomeEmpresa,
                nomeEmpresa,
                idRamoAtividade,
                idStatusCredito,
                1,
                1
                ]);

            const idEmpresaInicial = criaEmpresaInicial.insertId;

            const [criaColaboradorInicial] = await connection.query(`INSERT INTO colaboradores (
                idEmpresa,
                departamento,
                login,
                nome,
                senha,
                cargo,
                ativo) VALUES (
                ?,
                ?, 
                ?, 
                ?, 
                ?,
                ?, 
                ?)`,
                [idEmpresaInicial, 
                'TI',
                loginColaborador,
                loginColaborador,
                senhaColaborador,
                'ADMINISTRADOR',
                1
                ]);
              
              const idColaboradorInicial = criaColaboradorInicial.insertId;
              
              await connection.commit();

              res.status(200).json({ 
                  erro: false, 
                  data: {
                      idEmpresa: idEmpresaInicial,
                      idColaborador: idColaboradorInicial , 
                      loginColaborador: loginColaborador, 
                      administrador: 1 
                  }
              });

          } catch(erro){

              await connection.rollback;
              res.status(500).json({ erro: true, mensagem: 'Erro ao buscar Dados do Chamado:' + erro.message });
          }
    }

    async postAlteraSenha(req, res){

        try{

            // Busca login e senha do colaborador
            const { idColaborador, loginColaborador, senhaAtual, novaSenha } = req.body;

            const connection = await db.connect();
            const [rows] = await connection.query(
                  `SELECT senha FROM colaboradores WHERE colaboradores.ativo = 1 AND login = ?`, [loginColaborador]
            );  

            // Verifica se não encontrou usuário
            if (rows.length == 0){
                res.status(500).json({ erro: true, mensagem: 'Usuário Não Encontrado:' + erro.message });
            }

            // BUsca dados do colaborador
            const dadosColaborador = rows[0];

            const senhaCorreta = await bcrypt.compare(senhaAtual, dadosColaborador.senha);

            if (!senhaCorreta){
                res.status(500).json({ erro: true, mensagem: 'Senha Atual Não Confere' });      
            }

            const novaSenhaCripto = await bcrypt.hash(novaSenha, saltRounds);

            // Executa a atualização no banco de dados
            const [alteraSenha] = await connection.execute(`
                UPDATE colaboradores SET
                    senha = ? WHERE id = ?`, [novaSenhaCripto, idColaborador]);
            
            res.status(200).json({ erro: false, mensagem: 'Senha Alterada Com Sucesso.' });

        } catch(erro){
          res.status(500).json({ erro: true, mensagem: 'Erro ao Alterar Senha:' + erro.message });
        }

    }   
}

const inicializacaoLoginController = new InicializacaoLoginController();
module.exports = inicializacaoLoginController;  