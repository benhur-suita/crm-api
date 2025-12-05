require('dotenv').config();
const dbOrigem = require('../../config/dbOrigem.js');
const dbDestino = require('../../config/db');

class ImportaDadosController {

    async postImportaDados(req, res) {
     
        try{

            var idSuita = 0;

            // Cria conexão com o banco origem
            var conexaoOrigem = await dbOrigem.connect()

            // Cria conexão com o banco de dados destino
            var conexaoDestino = await dbDestino.connect();

            const [deleta1] = await conexaoDestino.execute('DELETE FROM crmnodenovo.anexos_chamados WHERE id <> 0');
            const [deleta2] = await conexaoDestino.execute('DELETE FROM crmnodenovo.anexos_comentarios WHERE id <> 0');
            const [deleta3] = await conexaoDestino.execute('DELETE FROM crmnodenovo.anexos_negociacoes WHERE id <> 0');
            const [deleta4] = await conexaoDestino.execute('DELETE FROM crmnodenovo.atividades WHERE id <> 0');
            const [deleta5] = await conexaoDestino.execute('DELETE FROM crmnodenovo.recursos_chamado WHERE id <> 0');
            const [deleta6] = await conexaoDestino.execute('DELETE FROM crmnodenovo.chamados WHERE id <> 0');
            const [deleta7] = await conexaoDestino.execute('DELETE FROM crmnodenovo.produtos_negociacoes WHERE id <> 0');
            const [deleta8] = await conexaoDestino.execute('DELETE FROM crmnodenovo.negociacoes_empresas WHERE id <> 0');
            const [deleta9] = await conexaoDestino.execute('DELETE FROM crmnodenovo.colaboradores  WHERE id <> 0');
            const [deleta11] = await conexaoDestino.execute('DELETE FROM crmnodenovo.produtos_empresa WHERE id <> 0');
            const [deleta12] = await conexaoDestino.execute('DELETE FROM crmnodenovo.empresas WHERE id <> 0');
            const [deleta13] = await conexaoDestino.execute('DELETE FROM crmnodenovo.mensagens_email WHERE id <> 0');
            const [deleta14] = await conexaoDestino.execute('DELETE FROM crmnodenovo.produtos WHERE id <> 0');
            const [deleta15] = await conexaoDestino.execute('DELETE FROM crmnodenovo.provedor_email WHERE id <> 0');
            const [deleta16] = await conexaoDestino.execute('DELETE FROM crmnodenovo.ramo_atividade WHERE id <> 0');
            const [deleta17] = await conexaoDestino.execute('DELETE FROM crmnodenovo.recursos_chamado WHERE id <> 0');
            const [deleta18] = await conexaoDestino.execute('DELETE FROM crmnodenovo.registro_negociacoes WHERE id <> 0');
            const [deleta19] = await conexaoDestino.execute('DELETE FROM crmnodenovo.status_credito WHERE id <> 0');
            const [deleta20] = await conexaoDestino.execute('DELETE FROM crmnodenovo.status_negociacao WHERE id <> 0');
            const [deleta21] = await conexaoDestino.execute('DELETE FROM crmnodenovo.tipos_chamados WHERE id <> 0');
            const [deleta22] = await conexaoDestino.execute('DELETE FROM crmnodenovo.anexos_chamados WHERE id <> 0');
            const [deleta23] = await conexaoDestino.execute('DELETE FROM crmnodenovo.anexos_comentarios WHERE id <> 0');
            const [deleta10] = await conexaoDestino.execute('DELETE FROM crmnodenovo.comentarios_chamado WHERE id <> 0');
            const [deleta25] = await conexaoDestino.execute('DELETE FROM crmnodenovo.chamados WHERE id <> 0');
            
            await conexaoDestino.beginTransaction();

            // Busca ramos de atividade
            const [ramos] = await conexaoOrigem.query(`SELECT * FROM ramos`);
            for (var indice = 0; indice < ramos.length; indice++){

                const sqlRamo = `
                    INSERT INTO crmnodenovo.ramo_atividade
                        (id, nome, ativo) 
                    VALUES 
                         (?, ?, ?)`

                const [salvaRamo] = await conexaoDestino.execute(sqlRamo, [
                    ramos[indice].id,
                    ramos[indice].ramo,
                    ramos[indice].ativo
                ]);
            }
            
            // Busca produtos
            const [produtos] = await conexaoOrigem.query(`SELECT * FROM produtos`);
            for (var indice = 0; indice < produtos.length; indice++){
            
                const sqlProduto = `
                    INSERT INTO crmnodenovo.produtos
                        (id, nome, precoTabela, ativo)
                    VALUES
                        (?, ?, ?, ?)`

                const [salvaProduto] = await conexaoDestino.execute(sqlProduto, [
                    produtos[indice].id,
                    produtos[indice].descricao,
                    0,
                    produtos[indice].ativo
                ]);
            }

            // Importa tipo chamado
            const [tipoChamado] = await conexaoOrigem.query(`SELECT * FROM tipos_chamados`);
            for (var indice = 0; indice < tipoChamado.length; indice++){
            
                const sqlTipoChamado = `
                    INSERT INTO crmnodenovo.tipos_chamados
                        (id, nome, ativo)
                    VALUES
                        (?, ?, ?)`

                const [salvaTipoChamado] = await conexaoDestino.execute(sqlTipoChamado, [
                    tipoChamado[indice].id,
                    tipoChamado[indice].tipo,
                    tipoChamado[indice].ativo
                ]);
            }

            // Importa status negociacao cliente
            const [statusCliente] = await conexaoOrigem.query(`SELECT * FROM status_cliente`);
            for (var indice = 0; indice < statusCliente.length; indice++){
            
                const sqlStatusChamado = `
                    INSERT INTO crmnodenovo.status_negociacao
                        (id, nome, ativo)
                    VALUES
                        (?, ?, ?)`

                const [salvaStatusCliente] = await conexaoDestino.execute(sqlStatusChamado, [
                    statusCliente[indice].id,
                    statusCliente[indice].descricao,
                    statusCliente[indice].ativo
                ]);
            }

            // Importa status credito
            const [statusCredito] = await conexaoOrigem.query(`SELECT * FROM status_credito`);
            for (var indice = 0; indice < statusCredito.length; indice++){
            
                const sqlStatusCredito = `
                    INSERT INTO crmnodenovo.status_credito
                        (id, nome, bloqueado, ativo)
                    VALUES
                        (?, ?, ?, ?)`

                const [salvaStatusCredito] = await conexaoDestino.execute(sqlStatusCredito, [
                    statusCredito[indice].id,
                    statusCredito[indice].descricao,
                    statusCredito[indice].bloqueado,
                    statusCredito[indice].ativo
                ]);
            }    
                        
            // Importa empresas
            const [empresas] = await conexaoOrigem.query(`SELECT * FROM clientes`);
            for (var indice = 0; indice < empresas.length; indice++){
            
                const sqlEmpresa = `
                    INSERT INTO crmnodenovo.empresas
                        (id, 
                         idRamoAtividade, 
                         idStatusCredito, 
                         idCadastrou,
                         nomeFantasia, 
                         razaoSocial, 
                         apelido, 
                         cnpj, 
                         inscricaoEstadual, 
                         inscricaoMunicipal, 
                         urlSite, 
                         fonePrincipal, 
                         pais, 
                         cep, 
                         uf, 
                         cidade, 
                         bairro, 
                         logradouro, 
                         numero, 
                         complemento, 
                         empresaManutencao,  
                         ativo)
                    VALUES
                        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`

                const [salvaEmpresa] = await conexaoDestino.execute(sqlEmpresa, [
                    empresas[indice].id,
                    empresas[indice].ramos_id,
                    empresas[indice].status_credito_id,
                    empresas[indice].cadastrado_por,
                    empresas[indice].nome_fantasia,
                    empresas[indice].razao_social,
                    empresas[indice].apelido,
                    empresas[indice].cnpj,
                    empresas[indice].ins_estadual,
                    empresas[indice].ins_municipal,
                    empresas[indice].site,
                    empresas[indice].telefone_principal,
                    empresas[indice].pais,
                    empresas[indice].cep,
                    empresas[indice].uf,
                    empresas[indice].cidade,
                    empresas[indice].bairro,
                    empresas[indice].logradouro,
                    empresas[indice].numero,
                    empresas[indice].complemento,
                    empresas[indice].nome_fantasia === 'SUITA SISTEMAS' ? 1 : 0,
                    empresas[indice].ativo                    
                ]);

                // Se nome da empresa for igual a SUITA busca colaboradores na tabela usuários antiga
                if (empresas[indice].nome_fantasia == 'SUITA SISTEMAS'){
                    idSuita = empresas[indice].id
                }

                // Importa colaboradores da empresa
                const [colaboradores] = await conexaoOrigem.query(`SELECT * FROM crm.contatos WHERE clientes_id = ?`,[empresas[indice].id]);
                for (var indiceColaborador = 0; indiceColaborador < colaboradores.length; indiceColaborador++){
                
                    const [buscaDepartamento] = await conexaoOrigem.query(`SELECT departamento FROM departamentos WHERE id =?`,[colaboradores[indiceColaborador].departamentos_id]);

                    const sqlColaboradores = `
                        INSERT INTO crmnodenovo.colaboradores
                            (id, 
                            idEmpresa, 
                            departamento, 
                            nome, 
                            login, 
                            senha, 
                            cargo, 
                            sexo, 
                            email, 
                            telefone, 
                            whatsapp, 
                            valorHora, 
                            ativo)
                        VALUES
                            (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`

                    const [salvaColaboradorEmpresa] = await conexaoDestino.execute(sqlColaboradores, [
                        colaboradores[indiceColaborador].id,
                        colaboradores[indiceColaborador].clientes_id,
                        buscaDepartamento[0].departamento,
                        colaboradores[indiceColaborador].nome,
                        colaboradores[indiceColaborador].email || 'importacao.suita',
                        colaboradores[indiceColaborador].senha_acesso_externo || 'senha',
                        colaboradores[indiceColaborador].cargo,
                        colaboradores[indiceColaborador].sexo,
                        colaboradores[indiceColaborador].email,
                        colaboradores[indiceColaborador].telefone_1,
                        colaboradores[indiceColaborador].telefone_1,
                        0,
                        colaboradores[indiceColaborador].ativo
                    ]);                
                }

                // const [produtosEmpresa] = await conexaoOrigem.query(`SELECT * FROM crm.produtos_comercializados WHERE clientes_id = ?`,[empresas[indice].id]);
                // for (var indiceProdutoEmpresa = 0; indiceProdutoEmpresa < produtosEmpresa.length; indiceProdutoEmpresa++){
                    
                //     const sqlProdutosEmpresa = `
                //         INSERT INTO crmnodenovo.produtos_empresa
                //             (id,
                //              idEmpresa,
                //              idProdutoEmpresa,
                //              dataCompra,
                //              precoTabela,
                //              quantidadeLicencas,
                //              precoTotal,
                //              ativo) 
                //         VALUES 
                //             (?, ?, ?, ?, ?, ?, ?, ?)`

                //     const [salvaProdutoEmpresa] = await conexaoDestino(sqlProdutosEmpresa,[
                //         produtosEmpresa[indiceProdutoEmpresa].id,
                //         produtosEmpresa[indiceProdutoEmpresa].clientes_id,
                //         produtosEmpresa[indiceProdutoEmpresa].produtos_id,
                //         produtosEmpresa[indiceProdutoEmpresa].data_compra,
                //         produtosEmpresa[indiceProdutoEmpresa].preco_licenca,
                //         produtosEmpresa[indiceProdutoEmpresa].nro_licencas,
                //         produtosEmpresa[indiceProdutoEmpresa].valor_total,
                //         produtosEmpresa[indiceProdutoEmpresa].ativo
                //     ])
                // }
            }

            // Importa usuarios
            const [usuarios] = await conexaoOrigem.query(`SELECT * FROM crm.usuarios`);
            for (var indiceUsuarios = 0; indiceUsuarios < usuarios.length; indiceUsuarios++){
            
                const sqlUsuarios = `
                    INSERT INTO crmnodenovo.colaboradores
                        (idEmpresa, 
                        idChatTelegran,
                        departamento, 
                        nome, 
                        login, 
                        senha, 
                        cargo, 
                        sexo, 
                        email, 
                        telefone, 
                        whatsapp, 
                        valorHora, 
                        ativo)
                    VALUES
                        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`

                const [salvaUsuarioEmpresa] = await conexaoDestino.execute(sqlUsuarios, [
                    idSuita,
                    usuarios[indiceUsuarios].chat_id_telegram,
                    'TI',
                    usuarios[indiceUsuarios].nome,
                    usuarios[indiceUsuarios].email || 'importacao.suita',
                    usuarios[indiceUsuarios].senha || 'senha',
                    usuarios[indiceUsuarios].funcao,
                    'M',
                    usuarios[indiceUsuarios].email,
                    usuarios[indiceUsuarios].telefone,
                    usuarios[indiceUsuarios].telefone,
                    usuarios[indiceUsuarios].valor_hora,
                    usuarios[indiceColaborador].ativo
                ]);
            }

            // Busca chamados
            const [chamados] = await conexaoOrigem.query(`SELECT * FROM chamados`);
            for (var indice = 0; indice < chamados.length; indice++){
            
                const sqlChamados = `
                    INSERT INTO crmnodenovo.chamados 
                        (id,
                         idEmpresa,
                         idProduto,
                         idTipoChamado,
                         idAbriuChamado,
                         status,
                         prioridade,
                         solicitado,
                         pendencia,
                         executado,
                         descricaoOrcamento,
                         tagChamado,
                         tempoExecucao,
                         dataAbertura,
                         dataPrevisao,
                         dataExecucao,
                         dataPendencia,
                         dataConclusao,
                         dataOrcamento,
                         ordemExibicao,
                         custoChamado,
                         orcamentoLiberado)
                    VALUES 
                        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`

                const [salvaChamado] = await conexaoDestino.execute(sqlChamados, [
                    chamados[indice].id,
                    chamados[indice].clientes_id,
                    chamados[indice].produtos_id,
                    chamados[indice].tipos_chamados_id,
                    chamados[indice].contatos_id,
                    chamados[indice].status,
                    chamados[indice].prioridade,
                    chamados[indice].solicitado,
                    chamados[indice].pendencia,
                    chamados[indice].executado,
                    chamados[indice].descricao_orcamento,
                    chamados[indice].tagChamado,
                    chamados[indice].tempo_chamado,
                    validarData(chamados[indice].data_abertura),
                    validarData(chamados[indice].previsao_conclusao),
                    validarData(chamados[indice].data_execucao),
                    validarData(chamados[indice].data_pendencia),
                    validarData(chamados[indice].data_conclusao),
                    validarData(chamados[indice].data_orcamento),
                    chamados[indice].ordem_exibicao,
                    chamados[indice].custo_orcamento,
                    chamados[indice].orcamentoLiberado
                ]);

                // Busca recursos do chamado
                const [recursosChamado] = await conexaoOrigem.query(`SELECT usuarios.nome, fk_recursos_chamados.chamados_id FROM fk_recursos_chamados
                                                                    JOIN usuarios on usuarios.id = fk_recursos_chamados.usuarios_id 
                                                                    WHERE fk_recursos_chamados.chamados_id = ?`,[chamados[indice].id]);
                for (var indiceRecursosChamado = 0; indiceRecursosChamado < recursosChamado.length; indiceRecursosChamado++){

                    var idRecurso = 0;
                    
                    const [buscaRecursoNome] = await conexaoDestino.query(`SELECT id FROM crmnodenovo.colaboradores WHERE nome = ?`,[recursosChamado[indiceRecursosChamado].nome])

                    if (buscaRecursoNome.length != 0){
                        idRecurso = buscaRecursoNome[0].id;                        
                    } else {
                        idRecurso = 36;
                    }

                    const sqlRecursosChamado = `
                        INSERT INTO crmnodenovo.recursos_chamado
                            (idChamado,
                            idColaborador) VALUES (
                            ?,
                            ?)`

                    const [salvaRecursosChamado] = await conexaoDestino.execute(sqlRecursosChamado, [
                        chamados[indice].id,
                        idRecurso
                    ]);                
                }
                
                // Busca anexos do chamado
                const [anexosChamados] = await conexaoOrigem.query(`SELECT * FROM anexos_chamados WHERE chamados_id = ?`,[chamados[indice].id]);
                for (var indiceAnexos = 0; indiceAnexos < anexosChamados.length; indiceAnexos++){

                    const sqlAnexosChamado = `
                        INSERT INTO crmnodenovo.anexos_chamados 
                            (id,
                            idChamado,
                            nomeSalvo,
                            nomeOriginal,
                            caminhoArquivo,
                            nomeServidor,
                            tamanhoArquivo,
                            idUnico)
                        VALUES 
                            (?, ?, ?, ?, ?, ?, ?, ?)`

                    const [salvaAnexosChamado] = await conexaoDestino.execute(sqlAnexosChamado, [
                        anexosChamados[indiceAnexos].id,
                        anexosChamados[indiceAnexos].chamados_id,
                        anexosChamados[indiceAnexos].anexo_chamado,
                        anexosChamados[indiceAnexos].nome_arquivo,
                        process.env.PATH_UPLOAD + '/' + anexosChamados[indiceAnexos].anexo_chamado,
                        'srv-teste',
                        0,
                        `arquivo-srv-teste-0-${Date.now()}`
                    ]);
                }

                // Busca comentários do chamado apontado chamados[indice].id
                const [comentariosChamados] = await conexaoOrigem.query(`SELECT * FROM comentarios_chamado WHERE chamados_id = ?`,[chamados[indice].id]);
                for (var indiceComentarios = 0; indiceComentarios < comentariosChamados.length; indiceComentarios++){

                    var idQuemComentou = 0;

                    // Busca o id de quem comentou o chamado
                    const [quemComentou] = await conexaoOrigem.query(`SELECT id FROM contatos WHERE nome = ?`,[comentariosChamados[indiceComentarios].comentarista])

                    // Se não achar o id assume o id de quem abriu o chamado
                    if (quemComentou.length == 0){
                        idQuemComentou = chamados[indice].contatos_id;
                    } else{
                        idQuemComentou = quemComentou[0].id;
                    }

                    const sqlAnexosChamado = `
                        INSERT INTO crmnodenovo.comentarios_chamado 
                            (id,
                            idChamado,
                            idComentou,
                            textoComentario,
                            dataComentario,
                            comentarioLido)
                        VALUES 
                            (?, ?, ?, ?, ?, ?)`

                    const [salvaAnexosChamado] = await conexaoDestino.execute(sqlAnexosChamado, [
                        comentariosChamados[indiceComentarios].id,
                        comentariosChamados[indiceComentarios].chamados_id,
                        idQuemComentou,
                        comentariosChamados[indiceComentarios].comentario,
                        comentariosChamados[indiceComentarios].data, 
                        1
                    ]);

                    // Busca anexos do comentário
                    const [anexosComentario] = await conexaoOrigem.query(`SELECT * FROM anexos_comentarios WHERE comentarios_id = ?`,[comentariosChamados[indiceComentarios].id]);
                    for (var indiceAnexosComentario = 0; indiceAnexosComentario < anexosComentario.length; indiceAnexosComentario++){

                        const sqlAnexosComentario = `
                            INSERT INTO crmnodenovo.anexos_comentarios
                                (id,
                                idComentario,
                                nomeSalvo,
                                nomeOriginal,
                                caminhoArquivo,
                                nomeServidor,
                                tamanhoArquivo,
                                idUnico)
                            VALUES 
                                (?, ?, ?, ?, ?, ?, ?, ?)`

                        const [salvaAnexosComentario] = await conexaoDestino.execute(sqlAnexosComentario, [
                            anexosComentario[indiceAnexosComentario].id,
                            comentariosChamados[indiceComentarios].id,
                            anexosComentario[indiceAnexosComentario].anexo_comentario,
                            anexosComentario[indiceAnexosComentario].nome_arquivo,
                            process.env.PATH_UPLOAD + '/' + anexosComentario[indiceAnexosComentario].anexo_comentario,
                            'srv-teste',
                            0,
                            `arquivo-srv-teste-0-${Date.now()}`
                        ]);
                    }
                }
            }

            await conexaoDestino.commit();

            console.log("Importação Terminada.")

        } catch(erro){
            console.log(erro.message)
            await conexaoDestino.rollback();
        }
    }
}

// Função para validar data
function validarData(data) {
    if (!data) return null;
    
    const date = new Date(data);
    return isNaN(date.getTime()) ? null : data;
}

const importaDadosController = new ImportaDadosController();
module.exports = importaDadosController;
