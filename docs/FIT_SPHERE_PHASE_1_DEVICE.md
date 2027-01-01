# Fase 1 • Homologação física da Etapa 6.1

**Nove de 73 cenários físicos aprovados, pelo relato do responsável:** P0-11, P0-13, P0-14 e P0-57 na Beta 4, e P0-58, P0-59, P1-33, P1-40 e P1-67 na Beta 5. Os ensaios parciais estão registrados abaixo. Em 31/12/2026 entraram [16 cenários das funções da Fase 2](#funções-da-fase-2). Este roteiro substitui o procedimento antigo com preview. Usar somente o perfil homologation e o pacote com.gabriel.fitsphereapp.beta após as autorizações do [plano operacional](FIT_SPHERE_STAGE_6_1_PREBUILD_REPORT.md#plano-operacional). Preparar um Android intermediário e um segundo aparelho para conflitos. Usar contas descartáveis, dados sintéticos e imagens de objetos. Não usar fotos de participantes.

## Checklist executável

Preencher uma cópia por tentativa com data, responsável, aparelho, Android, versão, hash do APK, condições de rede, permissões, duração e ID de defeito. As duas colunas com travessão aguardam resultado observado e referência de evidência desidentificada. A gravidade é prevista e deve ser revista conforme o efeito. Acordar tolerâncias de tempo, memória, bateria e resposta antes dos ensaios. Não salvar tokens, rostos, imagens privadas ou dados pessoais nas evidências.

## P0 — Segurança e integridade antes do uso

| ID | Procedimento | Esperado | Observado | Evidência | Situação | Gravidade |
|---|---|---|---|---|---|---|
| P0-1 | Validar SHA-256, certificado, pacote Beta, permissões e instalar em perfil vazio | Assinatura aprovada, pacote principal intacto e instalação sem Metro | — | — | Pendente | Crítica |
| P0-2 | Abrir três vezes a frio e após reiniciar | Sem encerramento, nome Beta, ícone e splash legíveis | — | — | Pendente | Crítica |
| P0-3 | Conferir DNS, TLS, redirecionamentos, marcador de saúde e destinos antes de autenticar | Só API autorizada, nenhuma conexão à produção ou tráfego de credenciais fora dela | — | — | Pendente | Crítica |
| P0-4 | Em bancada controlada retirar o marcador de homologação | Solicitação bloqueada antes do envio de credenciais | — | — | Pendente | Crítica |
| P0-5 | Conferir migrações, banco e contagem após reaplicação do catálogo | Somente base isolada, 15 migrações, 356 oficiais sem duplicatas (378 depois da próxima importação do catálogo) | — | — | Pendente | Crítica |
| P0-6 | Cadastrar A e B com endereços descartáveis distintos | Contas separadas e nenhum dado de outro ambiente | — | — | Pendente | Crítica |
| P0-7 | Autenticar com senha incorreta e depois correta | Recusa segura seguida de acesso à conta correta | — | — | Pendente | Crítica |
| P0-8 | Expirar acesso, reabrir, depois revogar renovação e reconectar | Renova quando permitido, exige login ao confirmar revogação, fila preservada | — | — | Pendente | Crítica |
| P0-9 | Sair com pendências de A, abrir B, encerrar app e voltar a A | Aviso antes da saída, sem rascunho, arquivo, alerta, imagem ou envio cruzado | — | — | Pendente | Crítica |
| P0-10 | Baixar ficha e catálogo, ligar modo avião e reabrir | Base salva acessível, ausência de dados explícita quando sem cache | — | — | Pendente | Crítica |
| P0-11 | Iniciar treino por ficha com toque duplo | Uma sessão local e metas separadas dos resultados | Um treino só, em modo avião | [Relato na Beta 4](#reteste-na-beta-4-em-30122026) | Aprovado | Crítica |
| P0-12 | Registrar offline trabalho, aquecimento, RIR, RPE, tempo, assistência e distância nas modalidades correspondentes | Campos compatíveis, correções apenas na sessão aberta | — | — | Pendente | Crítica |
| P0-13 | Forçar parada após salvar séries e rascunho, reabrir offline | Recuperação fiel de séries, rascunho e fila | Série salva e edição recuperadas em modo avião | [Relato na Beta 4](#reteste-na-beta-4-em-30122026) | Aprovado | Crítica |
| P0-14 | Reiniciar celular sem rede com treino em andamento | Mesmo treino recuperável e pendências visíveis | Treino retomado, finalizado e enviado uma vez | [Relato na Beta 4](#reteste-na-beta-4-em-30122026) | Aprovado | Crítica |
| P0-15 | Concluir offline, reconectar e interromper a resposta após envio | Repetição idempotente, uma sessão remota e baixa só após confirmação | — | — | Pendente | Crítica |
| P0-16 | Em dois aparelhos editar a mesma sessão e encerrar em um deles | Conflito visível no outro, comparação e arquivo local antes do aceite, histórico remoto intacto | — | — | Pendente | Crítica |
| P0-17 | Editar ficha e substituir exercício após treino concluído | Sessão anterior permanece idêntica | — | — | Pendente | Crítica |
| P0-18 | Fotografar objeto sintético com permissão e salvar após consentimento | Foto acessível offline somente ao dono, nenhum upload | — | — | Pendente | Crítica |
| P0-19 | Verificar armazenamento privado, cache, cópias do sistema, recentes e logs com instrumentação autorizada | Sem exposição de imagem, chave ou token, arquivo persistente cifrado | — | — | Pendente | Crítica |
| P0-20 | Interromper gravação e exclusão de foto de objeto em bancada, simular pouco espaço, reabrir cofre | Falha visível, índice e arquivos reconciliados, foto confirmada preservada exceto exclusão solicitada | — | — | Pendente | Crítica |
| P0-21 | Excluir foto, testar logout e reinstalação só em perfil descartável autorizado | Chave e cópia removidas na exclusão, galeria preservada, reinstalação sem acesso a chaves antigas | — | — | Pendente | Crítica |

## P1 — Fluxos da primeira fase

| ID | Procedimento | Esperado | Observado | Evidência | Situação | Gravidade |
|---|---|---|---|---|---|---|
| P1-22 | Conferir catálogo e pesquisar com acentos, grupo e equipamento | 356 oficiais, ou 378 depois da próxima importação, e filtros coerentes | — | — | Pendente | Alta |
| P1-23 | Favoritar, rejeitar e atualizar equipamentos em A | Preferências persistem sem afetar B | — | — | Pendente | Alta |
| P1-24 | Criar exercício personalizado e tentar localizá-lo em B | Somente A visualiza e adiciona | — | — | Pendente | Alta |
| P1-25 | Criar ficha, reordenar exercícios e recuperar rascunho | Ordem, metas e notas persistem | — | — | Pendente | Alta |
| P1-26 | Repetir treino em dois dias, definir descanso e mudar semana | Mesma referência, dias corretos e descanso neutro | — | — | Pendente | Alta |
| P1-27 | Duplicar ficha e editar a cópia | Original intacta | — | — | Pendente | Alta |
| P1-28 | Substituir na ficha e na sessão após primeira série | Confirmação, restrições respeitadas e nenhuma carga transferida automaticamente | — | — | Pendente | Alta |
| P1-29 | Pausar 30 s, retomar e ajustar descanso com relógio externo | Total inclui pausa, tempo ativo a exclui, registrar desvio em segundos | — | — | Pendente | Alta |
| P1-30 | Bloquear tela, colocar em segundo plano, ativar economia e repetir após reinício | Tempo reconstituído ao voltar, medir atrasos ou supressão de avisos | — | — | Pendente | Alta |
| P1-31 | Alternar canal sonoro e silencioso, alterar prazo e cancelar antes do fim | Um alerta autorizado para o prazo atual, nenhum após cancelar | — | — | Pendente | Alta |
| P1-32 | Negar e revogar notificações | Aviso de indisponibilidade sem bloquear cronômetro | — | — | Pendente | Alta |
| P1-33 | Ditar em pt-BR números e decimal em silêncio, com ruído e em modo avião | Transcrição revisável, nenhuma gravação de série sem confirmação | Funcionou, inclusive com barulho; modo avião na Beta 4 | [Relato na Beta 5](#microfone-e-fotos-na-beta-5-em-31122026) | Aprovado | Alta |
| P1-34 | Cancelar fala, trocar de app e aguardar limite de 15 s | Captura interrompida, nenhuma alteração automática | — | — | Pendente | Alta |
| P1-35 | Negar microfone e repetir sem modelo local pt-BR; em Android 12 ou anterior, tentar usar a voz | Erro compreensível e digitação manual disponível | — | — | Pendente | Alta |
| P1-36 | Filtrar histórico por data e exercício, calendário em virada de mês e fuso | Semana na segunda, datas locais, descanso neutro e sem duplicatas | — | — | Pendente | Alta |
| P1-37 | Concluir três séries de 10 × 60 kg e aquecimento de 10 × 20 kg em exercício novo | Volume elegível 1.800 kg, melhor série 600 kg, recorde 60 kg | — | — | Pendente | Alta |
| P1-38 | Tocar barras, mudar período e comparar sem base anterior | Data e valor em texto, sem pontos inventados ou percentual sobre zero | — | — | Pendente | Alta |
| P1-39 | Registrar peso e cintura em datas distintas offline, comparar, sincronizar e excluir | Unidades corretas, ausência preservada, sem duplicação | — | — | Pendente | Alta |
| P1-40 | Negar câmera, selecionar duas imagens de objetos da galeria e comparar posições offline | Negação segura, comparação local e originais intactos | Câmera negada e comparação em modo avião corretas | [Relato na Beta 5](#microfone-e-fotos-na-beta-5-em-31122026) | Aprovado | Alta |
| P1-41 | Navegar com TalkBack, texto ampliado, teclado e botão voltar | Foco previsível, opções e gráficos anunciados, controles alcançáveis sem depender da cor | — | — | Pendente | Alta |

## P2 — Desempenho e acabamento

| ID | Procedimento | Esperado | Observado | Evidência | Situação | Gravidade |
|---|---|---|---|---|---|---|
| P2-42 | Carregar base sintética com 1.500 sessões e treino de 500 séries | Medir abertura, toque, memória e quadros dentro do orçamento acordado, sem travamento | — | — | Pendente | Média |
| P2-43 | Executar treino prolongado com várias alternâncias de rede e tela | Medir bateria e latência, nenhuma falha recorrente ou perda | — | — | Pendente | Média |
| P2-44 | Examinar máscaras de ícone distintas, splash, contraste e rotação permitida | Sem recorte relevante, texto legível e identidade Beta reconhecível | — | — | Pendente | Média |

## Decisão e reversão

Os cenários P0-01 a P2-44 continuam vigentes. A rodada de correções acrescenta os casos abaixo. O relato do primeiro APK sobre sobreposição, conexão e inconsistências consta no relatório 6.4. Cada nova execução deve indicar aparelho, versão do Android, build, data e evidência sem dados pessoais.

| ID | Procedimento | Esperado | Observado | Evidência | Situação | Gravidade de falha |
|---|---|---|---|---|---|---|
| P0-45 | Abrir Minhas fichas após suspensão natural da Beta; interromper e restaurar a rede. | Progresso, erro, lista local e vazio confirmado são distinguíveis. A conta continua conectada. | — | — | Pendente | Crítica |
| P0-46 | Alternar Wi-Fi/dados no meio da leitura e do envio de uma série. | A ficha volta a carregar. Uma série permanece uma vez após sincronização. | — | — | Pendente | Crítica |
| P0-47 | Iniciar na página inicial um treino de ficha com prescrição conhecida. | Um toque abre o bloco correto. Identidade, ordem e metas conferem com a ficha. | — | — | Pendente | Crítica |
| P0-48 | Escolher outro treino no descanso e repetir intencionalmente um treino concluído. | Agenda original preservada. Cada sessão intencional possui identidade própria. | — | — | Pendente | Crítica |
| P0-49 | Abrir avulso opcionalmente nomeado, registrar série, fechar e retomar em modo avião. | A mesma sessão reaparece com valores e rascunho da conta correta. | — | — | Pendente | Crítica |
| P0-50 | Abrir duas áreas com treino em andamento e tocar rapidamente em iniciar/retomar. | Uma única sessão aberta, sem descarte das séries. | — | — | Pendente | Crítica |
| P1-51 | Testar cabeçalhos e modais com recorte, gestos e três botões. | Relógio, câmera e barras do sistema não encobrem controles. | — | — | Pendente | Alta |
| P1-52 | Editar a última série com teclado visível, fonte ampliada e TalkBack. | Campo focado e ação alcançáveis, unidade, estado e ordem audíveis. | — | — | Pendente | Alta |
| P1-53 | Alternar as cinco abas durante edição e usar Voltar no Android. | Retorna ao contexto esperado. Nenhum rascunho desaparece. | — | — | Pendente | Alta |
| P1-54 | Deixar descanso seguir com tela bloqueada, pausar, ajustar e retomar. | Contagem e notificação correspondem ao prazo persistido. | — | — | Pendente | Alta |
| P1-55 | Registrar 60 kg × 12 e 65 kg × 8 como aquecimento; encerrar com uma meta pendente. | Resumo de 1.240 kg; aquecimento excluído da evolução; série não realizada no encerramento. | — | — | Pendente | Alta |
| P0-57 | Com a correção do relógio instalada, bloquear a tela por mais de 2 minutos durante um descanso. Depois manter o app em segundo plano por horas, iniciar outro treino e finalizar. | Descanso e duração conferem com um relógio externo. O treino finaliza sem pedir correção da hora. | 01:47:40 em segundo plano, duração igual à do relógio | [Relato na Beta 4](#reteste-na-beta-4-em-30122026) | Aprovado | Crítica |
| P2-56 | Revisar a ficha de um dia, uma semana, notas, navegação e telas vazias. | Plural, contraste e identidade consistentes em telas pequenas e grandes. | — | — | Pendente | Média |

### Funções da Fase 2

Testar na Beta 5 (versionCode 5, commit `24cd837`). Nenhuma destas funções está na Beta 4. Usar contas descartáveis, nunca a conta real, para excluir conta ou apagar dados. IA, consulta de produtos e sono do relógio não entram aqui enquanto estiverem desligados ou não existirem.

| ID | Procedimento | Esperado | Observado | Evidência | Situação | Gravidade |
|---|---|---|---|---|---|---|
| P0-58 | Instalar a Beta 5 por cima da Beta 4, com um treino ainda não enviado e fotos de objetos guardadas. | Conta, fichas, histórico, perfil e fotos continuam. O treino pendente é enviado uma vez. | Tudo preservado; treino pendente apareceu uma vez | [Relato na Beta 5](#instalação-da-beta-5-em-31122026) | Aprovado | Crítica |
| P0-59 | Em modo avião, registrar treino, refeição, água, metas, peso, sono e check-in. Forçar a parada, reabrir e só depois ligar a rede. | Tudo continua no aparelho e chega uma vez só à conta. | Roteiro completo, sem falhas | [Relato na Beta 5](#rodada-2-na-beta-5-em-31122026) | Aprovado | Crítica |
| P0-60 | Tentar registrar medida, sono e check-in antes de autorizar. Autorizar, registrar, retirar mantendo os dados e, em outra conta descartável, retirar apagando. | Nada é salvo sem autorização. A retirada respeita a escolha feita. | — | — | Pendente | Crítica |
| P0-61 | Registrar tudo na conta A, sair e entrar na B, com lembretes ligados na A. | B não vê diário, água, metas, sono, check-in, painel nem lembretes da A. | — | — | Pendente | Crítica |
| P0-62 | Em conta descartável, excluir com senha errada e depois certa. Abrir a mesma conta em outro aparelho. | Senha errada não apaga nada. A certa apaga a conta e os dados do aparelho. O outro aparelho avisa e oferece apagar. | — | — | Pendente | Crítica |
| P0-63 | Sair e apagar dados deste aparelho, com envio pendente e uma foto de objeto. Entrar de novo. | Aviso sobre o que será perdido. A foto e a cópia local somem, e volta só o que já estava na conta. | — | — | Pendente | Crítica |
| P1-64 | Baixar meus dados com um registro pendente, com e sem internet. | O arquivo abre e traz o que está na conta. O app avisa quando falta algo do aparelho. Sem internet, não cria arquivo. | — | — | Pendente | Alta |
| P1-65 | Buscar dois alimentos na tabela, salvar, corrigir, repetir, favoritar e excluir. Deixar valores em branco. | Totais corretos. O que está em branco aparece como não informado, nunca como zero. | — | — | Pendente | Alta |
| P1-66 | Ler um código de barras com a câmera, negar a câmera e digitar o código. | Leitura correta. Sem câmera, a digitação funciona. Com a consulta desligada, a opção não aparece. | — | — | Pendente | Alta |
| P1-67 | Ditar uma refeição em silêncio, com ruído e em modo avião. Negar o microfone. | O texto pode ser revisto e nada é salvo sozinho. A digitação continua disponível. | Funcionou com barulho e com o microfone negado | [Relato na Beta 5](#microfone-e-fotos-na-beta-5-em-31122026) | Aprovado | Alta |
| P1-68 | Registrar noite que cruza a meia-noite, cochilo e horário sobreposto. Corrigir e excluir. | O dia é o de acordar. A sobreposição é recusada, sem apagar nada. | — | — | Pendente | Alta |
| P1-69 | Responder o check-in de hoje e o de ontem em partes, corrigir e limpar respostas. | Cada resposta fica no dia certo. Pergunta sem resposta não vira valor. | — | — | Pendente | Alta |
| P1-70 | Abrir o painel e o histórico com dias vazios, com treino aberto e na virada do dia. | Valores iguais aos das áreas de origem. "Não registrado" e "Ainda não carregado" são distinguíveis. | — | — | Pendente | Alta |
| P1-71 | Ligar lembretes de água e de check-in, bloquear a tela e reiniciar o celular. Depois sair da conta. | Avisos na hora, sem dados pessoais na tela bloqueada. Nenhum aviso após sair. | — | — | Pendente | Alta |
| P1-72 | Bloquear um exercício, criar ficha com as sugestões do perfil e tentar adicionar o bloqueado. | Sugestões não substituem o que foi digitado. O exercício bloqueado fica sinalizado. | — | — | Pendente | Alta |
| P1-73 | Digitar uma medida e um sono sem salvar e usar o botão Voltar do aparelho. Repetir com um detalhe aberto em Evolução. | O app pergunta antes de descartar. Em Evolução, fecha primeiro o detalhe. | — | — | Pendente | Alta |

### Ensaio parcial de 30/12/2026

Relato e capturas do responsável em Android com navegação por gestos. Build Beta 1.0.0 informada como versionCode 2. Modelo e versão do Android a confirmar. Nenhum cenário completo foi aprovado, pois cada linha exige passos adicionais.

| Cenários | Observado | Tratamento |
|---|---|---|
| P0-12, P0-15 | Treino da ficha registrado e concluído offline, com 1.250 kg no total, 600 kg de trabalho e 650 kg de aquecimento. Cópia local e envio pendente visíveis. A sessão apareceu na lista após religar a internet e reiniciar o app. | Falta interromper a resposta do servidor. |
| P0-46 | O envio só foi percebido depois de reiniciar o app. | O app agora envia ao recuperar a conexão e atualiza a lista. Repetir no próximo APK. |
| P1-55 | Com sete exercícios sem registro e sem séries prescritas, o resumo mostrou 0 não realizadas. | O resumo agora informa também os exercícios não realizados. Repetir no próximo APK. |
| P1-51 | Relógio e barra de gestos não encobriram os controles nas três telas capturadas. | Faltam navegação por três botões e as demais telas. |

### Reteste na Beta 3 em 30/12/2026

Build 1.0.0, versionCode 3, commit `7069d2c`. Relato do responsável, sem capturas nem medidas. Modelo e versão do Android a confirmar. As três correções foram confirmadas no aparelho. Os cenários abaixo seguem abertos pelos passos restantes.

| Cenários | Confirmado | Falta para aprovar |
|---|---|---|
| P0-57, P1-54 | Descanso conferido com a tela bloqueada por mais de 2 minutos. | App por horas em segundo plano, seguido de novo treino finalizado. Pausa, ajuste e notificação com a tela bloqueada. |
| P1-55 | Resumo informou os exercícios não realizados. | Repetir com os valores do roteiro e uma meta pendente. Conferir a exclusão do aquecimento em Evolução. |
| P0-46 | Treino concluído offline foi enviado e apareceu na lista ao religar a rede, sem reiniciar o app. | Alternar Wi-Fi e dados móveis no meio da leitura e do envio. |

### Ensaio no computador em 30/12/2026

Mesmo código da Beta 3 (`7069d2c`), na versão web de desenvolvimento, com API e PostgreSQL locais e isolados e uma conta fictícia. A queda do servidor foi simulada. Este ensaio não usa Android e não aprova nenhum cenário físico.

| Cenários | Resultado no computador | Falta no aparelho |
|---|---|---|
| P0-11 | Toque duplo criou um treino, com metas separadas dos resultados. | Repetir o toque. |
| P0-47 | Nome, ordem e metas iguais aos da ficha. | Repetir com uma ficha real. |
| P0-13, P0-14 | Série e rascunho voltaram após recarregar a página. Em 12 processos encerrados à força durante a gravação em SQLite, nada confirmado se perdeu. | Forçar a parada e reiniciar o celular, sem rede. |
| P0-17 | Treino concluído ficou idêntico após mudar nome, exercício e metas da ficha pela API. | Repetir pela tela de edição. |
| P0-46 | Confirmação perdida gerou reenvio com a mesma chave e uma única série no banco. Ao simular a volta da rede, o envio ocorreu em menos de 1 segundo. | Alternar Wi-Fi e dados móveis. |
| P0-49 | Avulso com nome, série e rascunho criado sem servidor e recuperado com os valores corretos. A volta exigiu novo login, próprio da versão web. | Fechar e retomar em modo avião. |
| P1-55 | Resumo de 1.240 kg em aquecimento, excluído da Evolução. | Repetir com uma meta pendente. |
| P0-57 | Cálculo do relógio correto após 9 horas simuladas. | Deixar o app em segundo plano por horas. |

Achados corrigidos no código, ausentes da Beta 3 e a confirmar na Beta 4 (versionCode 4, commit `0914099`), que também substitui a Beta 3 nos cenários pendentes:

1. Finalizar com uma edição de série não salva não avisava sobre ela. O resumo e a confirmação agora citam o exercício, em qualquer ponto do treino, com atalho para recuperar os valores.
2. Sem usar antes "Preparar para uso offline", a busca de exercícios ficava vazia e sem explicação. A tela agora explica o motivo e permite preparar os dados ali mesmo.

### Ensaio da Beta 4 no computador em 30/12/2026

Código exato da Beta 4 (`0914099`), na versão web de desenvolvimento, com API e PostgreSQL locais e isolados e uma conta fictícia. O APK não foi executado. Nenhum cenário físico é aprovado por este ensaio.

| Item | Resultado no computador | Falta no aparelho |
|---|---|---|
| Perfil de treino | Criado, enviado e refletido em Preferências de treinamento. Sem servidor, ficou pendente. Ao simular a volta da rede, saiu em menos de 1 segundo. As duas escolhas de conflito foram conferidas na tela. | Repetir em modo avião. |
| Sair com perfil pendente | Aviso exibido antes da saída. | Repetir a saída. |
| Série não salva | Após fechar no meio da edição, o resumo avisou, levou ao exercício e recuperou 8 repetições com 45 kg. Ao tentar voltar com a série aberta, o app pergunta se deve descartar. | Forçar a parada durante a edição. |
| Encerramento forçado | 12 processos encerrados durante a gravação do perfil e 12 durante a do treino, sem perda de dado confirmado. | Forçar a parada pelo Android. |

Achado corrigido no código, presente na Beta 4 e sem perda de dados: se a rede volta enquanto uma tentativa de envio do perfil ainda está presa, o reenvio não é imediato e pode levar cerca de 2 minutos. O envio de treinos não tem esse problema. Após a correção, o app reenvia assim que a tentativa presa termina. No mesmo ensaio, o envio que seguia pendente após 20 segundos saiu em 3,2 segundos. Confirmar no próximo APK.

### Reteste na Beta 4 em 30/12/2026

Build 1.0.0, versionCode 4, commit `0914099`. O responsável instalou o APK e relatou que "tudo funcionou" após receber um roteiro de seis testes. O relato é geral, sem resultado por teste, capturas ou medidas. Depois, informou Android 17 e 01:47:40 com o app em segundo plano. O aparelho é um POCO X8 Pro. Com isso, P0-11, P0-13, P0-14 e P0-57 passam a aprovados, com base nesse relato.

| Cenários | Coberto pelo roteiro | Situação |
|---|---|---|
| P0-11 | Toque duplo em modo avião abre um treino só. | Aprovado. |
| P0-13 | Parada forçada com uma série salva e outra em edição, reabertura em modo avião e recuperação das duas. | Aprovado. |
| P0-14 | Reinício do celular em modo avião, treino retomado, finalizado e enviado uma vez. | Aprovado. |
| P0-57 | Treino em segundo plano por 01:47:40 e finalizado, com duração igual à do relógio. O descanso com a tela bloqueada foi conferido na Beta 3. | Aprovado. |
| Sem ID próprio | Perfil de treino salvo em modo avião e enviado depois. Aviso de série não salva ao finalizar, com recuperação dos valores. | Confirmado, fora da contagem dos 57. |

### Segunda rodada no computador em 30/12/2026

Código atual da develop (`48701f2`), posterior à Beta 4, na versão web de desenvolvimento, com API e PostgreSQL locais e isolados e duas contas fictícias. Dois endereços locais, com armazenamento separado, fizeram o papel de dois aparelhos. Nenhum cenário físico é aprovado por este ensaio.

| Cenários | Resultado no computador | Falta no aparelho |
|---|---|---|
| P0-9 | Sair com treino pendente mostrou o aviso, e recusar manteve a conta aberta. A conta B não viu fichas, treinos nem refeições da conta A, e nada foi enviado durante o acesso dela. Após recarregar a página e voltar à conta A, o treino foi recuperado e enviado uma vez. | Repetir com as duas contas, incluindo alerta e foto. |
| P0-16 | Com o primeiro aparelho sem rede, o segundo finalizou o mesmo treino. Ao reconectar, o primeiro mostrou o conflito e a comparação. O treino finalizado no servidor não mudou, e a cópia local ficou arquivada e legível. | Repetir com dois Android. |
| P1-33 | Comando digitado no lugar da fala: "Doze repetições com sessenta quilos" preencheu 12 e 60 sem concluir a série. A frase incompleta foi recusada. | Microfone, com silêncio, ruído e modo avião. |
| P1-35 | Sem reconhecimento de voz no ambiente, o app avisou e manteve a digitação. | Negar o microfone no Android. |
| P0-18, P0-20, P0-21 | Só testes automáticos do cofre: arquivo cifrado, separação por conta, recusa de arquivo adulterado, exclusão e recuperação após gravação interrompida. A tela de fotos não existe na versão web. | Todo o fluxo de fotos, com câmera e galeria. |

Achado corrigido no código, presente na Beta 4 e sem perda de dados: com um treino aberto em outro aparelho, o Início não o mostrava e permitia começar outro. O servidor ficava com dois treinos em andamento.

Após a correção, o Início consulta os treinos em andamento ao abrir, ao voltar para o app, ao recuperar a rede e ao fechar um treino:

- O treino aberto em outro aparelho aparece com "Retomar treino". O que foi finalizado lá deixa de aparecer como aberto.
- Se houver mais de um aberto, todos aparecem.
- Um treino na tela, com valores digitados ou com envio pendente não é alterado pela consulta. Se os dois aparelhos mudarem o mesmo treino, o conflito continua sendo mostrado.
- Limite: sem internet, ou antes de a resposta chegar, ainda é possível começar outro treino. Nesse caso, os dois aparecem depois.

Evidência: 82 testes do app, TypeScript e exportações Android e web. O ensaio com dois aparelhos simulados foi repetido e cobriu retomada, finalização no outro aparelho, dois treinos abertos e edição em tela. Confirmar no próximo APK.

### Fotos e voz na Beta 4 em 30/12/2026

Mesmo aparelho e APK do reteste acima (POCO X8 Pro, Android 17, versionCode 4). O responsável recebeu um roteiro e respondeu "fotos ok, voz ok, voz no modo avião ok". Sem capturas nem medidas. Nenhum cenário foi aprovado, pois cada linha exige passos que o roteiro não cobriu.

| Cenários | Coberto pelo roteiro | Falta para aprovar |
|---|---|---|
| P0-18 | Consentimento, foto da galeria guardada no aparelho e reaberta em modo avião após fechar o app. | Fotografar com a câmera pelo app, confirmar que a outra conta não vê a foto e que nada é enviado. |
| P0-21 | Foto excluída do app, com a original preservada na galeria. | Sair da conta, reinstalar em perfil descartável e confirmar a remoção da chave. |
| P1-33 | Fala "doze repetições com sessenta quilos", com 12 e 60 nos campos e a série sem concluir. Repetida em modo avião. | Número decimal, em silêncio e com ruído. O ambiente do teste não foi informado. |

O responsável também relatou que a área de fotos parece só uma tela de visualização, sem informações nem menu interativo. A leitura do código explica o relato: data, posição e nota só aparecem antes de guardar e não podem ser editadas depois. As fotos guardadas são botões de texto, sem miniatura, e a foto não é ligada ao peso nem às medidas do dia. A comparação de duas datas existe, mas com pouco destaque. É uma melhoria de uso, sem perda de dados, feita depois no [código](#nova-área-de-fotos-em-30122026).

### Complemento no computador em 30/12/2026

Código atual da develop, sem Android, câmera ou microfone. Passaram os 30 testes automáticos de medidas, fotos, voz e execução. Nenhum cenário físico é aprovado por este ensaio.

| Cenários | Resultado no computador | Falta no aparelho |
|---|---|---|
| P0-18, P0-21 | Cofre recusou a leitura por outra conta. Exclusão removeu arquivo e chave. | Câmera, segunda conta e reinstalação. |
| P1-33 | Texto com "doze vírgula cinco quilos", "22,5 kg" e "17.5 quilos" preencheu o decimal correto. | Falar o decimal, em silêncio e com ruído. |

Achado corrigido no código, presente na Beta 4 e sem perda de dados: "vinte e dois e meio quilos" e "vinte e dois quilos e meio" não eram entendidos, e os campos ficavam como estavam. Agora preenchem 22,5. "Meio" também vale para RPE e para descanso em minutos, como "um minuto e meio". Frases ambíguas continuam recusadas. Conferido por testes automáticos com frases escritas. Falta falar no aparelho, no próximo APK.

### Troca de conta no computador em 30/12/2026

Código atual da develop (`a319296`), posterior à Beta 4, na versão web de desenvolvimento, com API e PostgreSQL locais e isolados e duas contas fictícias. A queda do servidor foi simulada. O responsável estava sem o celular e pediu o ensaio. Nenhum cenário físico é aprovado por ele.

| Cenário | Resultado no computador | Falta no aparelho |
|---|---|---|
| P0-9 | Sem servidor, com treino aberto, série de 33 kg e refeição pendentes, sair mostrou o aviso, e recusar manteve a conta aberta. A conta B não viu ficha, treino nem refeições da A, e nada foi enviado durante o acesso dela. Após recarregar e voltar à A, a série e a refeição foram recuperadas e enviadas uma vez. O treino foi finalizado e apareceu uma vez no histórico. Um rascunho de série não salva também foi recuperado, com confirmação. | Repetir com as duas contas, incluindo alerta e foto. |
| P0-18 | Os testes automáticos do cofre recusaram a leitura por outra conta. | Câmera, foto em modo avião e conferência na segunda conta. |

O alerta de descanso só foi conferido pela leitura do código: sair da conta cancela a notificação agendada. Falta confirmar no Android.

Achado corrigido no código, sem perda de dados: se só houvesse refeição pendente, o app saía da conta sem mostrar "Sair com dados locais?". O aviso agora considera treinos, medidas, refeições e perfil, com a mesma verificação usada ao apagar o aparelho e ao baixar os dados. Repetido na versão web: sem pendência não avisa, com uma refeição pendente avisa, recusar mantém a conta, e a refeição foi enviada uma vez na volta. Vale só para o diário novo, ausente da Beta 4.

### Nova área de fotos em 30/12/2026

Só no código, ausente da Beta 4. As fotos continuam cifradas e apenas no aparelho.

- Galeria com miniaturas, filtro por posição e foto ampliada ao toque.
- Data, posição e nota podem ser editadas depois de guardar.
- "Comparar" mostra antes e depois, com os dias entre as fotos. Se as posições forem diferentes, o app avisa.
- O peso aparece quando há registro no mesmo dia local. Havendo mais de um, vale o mais próximo do horário da foto. Ele é lido das medidas e não é copiado para a foto. O app não interpreta o resultado.
- A edição grava uma cópia nova antes de apagar a antiga. Se for interrompida, uma das duas permanece inteira.
- A miniatura fica dentro do arquivo cifrado. Para fotos da versão anterior, ela é gerada a cada abertura.
- Ao sair do app, a foto aberta é fechada, e o que não foi salvo é descartado, com aviso ao voltar.

Evidência: 84 testes do app, TypeScript e exportações Android e web. Um dos testes interrompe a edição em cada gravação e confere que sempre resta uma cópia legível. A tela foi conferida no navegador em 375 × 812, com desenhos e armazenamento simulado: guardar, filtrar, ampliar, editar, falhar ao salvar, comparar e excluir. A versão web do app continua sem fotos.

Falta no aparelho: câmera, galeria, geração de miniaturas, tempo de abertura com muitas fotos, botão Voltar e abertura das fotos guardadas na Beta 4. P0-18, P0-20, P0-21 e P1-40 devem ser feitos no próximo APK.

### Ensaio da publicação no computador em 31/12/2026

App da Beta 4 (`0914099`) e app atual, na versão web de desenvolvimento, com a API e as migrações atuais, PostgreSQL local e isolado e contas fictícias. A Beta real não foi acessada. Nenhum cenário físico é aprovado por este ensaio.

| Cenário | Resultado no computador | Falta no aparelho |
|---|---|---|
| P0-5 | As sete migrações da Beta 4 passaram a 15, e as 15 tabelas antigas ficaram idênticas. Repetir a migração e o catálogo não mudou nada. | Conferir na Beta. |
| P0-15 | Beta 4 com a API nova: confirmação perdida, reenvio com a mesma chave e um único treino no banco. | Repetir no Android. |
| P0-58 | Treino iniciado sem servidor na Beta 4 e enviado uma vez pelo app novo, com histórico e peso preservados. | Instalar o APK por cima, com fotos. |
| P1-73 | Pergunta antes de descartar uma medida, e o valor descartado não reaparece. | Botão Voltar do Android. |

### Instalação da Beta 5 em 31/12/2026

Build 1.0.0, versionCode 5, commit `24cd837`. O responsável confirmou que "os treinos, fichas e fotos continuaram lá" depois da atualização. Sem capturas nem contagens. Depois, confirmou que um treino feito em modo avião antes da instalação apareceu uma vez só e que o perfil continua preenchido. **P0-58 aprovado por esse relato.**

O responsável também relatou que a opção de foto do prato sumiu e que o ditado não calcula as calorias. É o comportamento esperado com a IA desligada. O cálculo depende do [teste curto da IA](FIT_SPHERE_MEAL_AI_TEST.md#teste-curto-5-refeições).

### Rodada 2 na Beta 5 em 31/12/2026

Mesmo APK (versionCode 5). O responsável recebeu um roteiro com treino, refeição, água, meta, peso, sono e check-in em modo avião, parada forçada, reabertura ainda sem internet, retorno da rede e conferência de que cada registro aparece uma vez só. Respondeu "rodada 2 feita, tudo certo". O relato é geral, sem resultado por passo, capturas ou medidas. **P0-59 aprovado por esse relato.**

### Rodada 3 no computador em 31/12/2026

O responsável pediu que os testes fossem feitos por mim. Código da Beta 5 (`24cd837`) na versão web, com API e PostgreSQL locais e duas contas fictícias. Duas peças do Android foram trocadas por versões de ensaio: o microfone, com falas escolhidas por mim, e a câmera com o armazenamento das fotos, que usou imagens geradas e AES-GCM do navegador. Os 39 testes automáticos dessas áreas passaram. **Nenhum cenário físico é aprovado por este ensaio.**

| Cenário | Passou no computador | Falta no aparelho |
|---|---|---|
| P0-18 | Foto guardada após autorizar, aberta sem servidor, nenhum envio, e outra conta não a vê. | Câmera real e troca de conta no celular. |
| P0-20 | Falha ao gravar: aviso, formulário preservado e nenhum arquivo pela metade. | Pouco espaço de verdade. |
| P0-21 | Exclusão pede confirmação e remove arquivo e chave. | Original na galeria, já vista na Beta 4, e reinstalação em perfil descartável. |
| P1-33 | "Doze repetições com vinte e dois quilos e meio" preencheu 12 e 22,5 só depois de aplicar, sem concluir a série. Frases confusas foram recusadas. | Fala real, em silêncio e com ruído. |
| P1-34 | Cancelar não altera os campos, e a escuta para em 15 s. | Trocar de app durante a fala. |
| P1-40 | Câmera negada: explica e mantém a galeria. Edição, data inválida, descarte e comparação corretos. | Janela de permissão do Android e galeria real. |
| P1-66 | Com a consulta desligada, a opção não aparece. | Leitura com a câmera, quando for ligada. |
| P1-67 | Texto entra depois do que já havia, pode ser corrigido e nada é salvo ao ditar. Microfone negado, silêncio e idioma ausente têm aviso. Sem servidor, a refeição salva chegou depois uma vez só, com calorias não informadas. | Fala real, ruído e modo avião. |

O comando de voz do treino precisa começar pelas repetições. Falar só a carga, como "doze vírgula cinco quilos", pede revisão. É a regra atual, não perda de dados.

### Microfone e fotos na Beta 5 em 31/12/2026

Mesmo APK (versionCode 5). Depois do ensaio acima, o responsável relatou que "o microfone e o cofre de fotos está funcionando perfeitamente" no celular. Depois, perguntado sobre câmera negada, comparação em modo avião, voz com barulho e microfone negado, respondeu "Sim todos certos". Sem capturas nem medidas. **P1-33, P1-40 e P1-67 aprovados por esse relato.** Continuam abertos: P0-18, até conferir as fotos na segunda conta (rodada 4); P1-34, por não incluir a troca de app durante a fala; e P1-66, pois a leitura de código de barras está desligada.

### Rodada 4 no computador em 01/01/2027

O responsável pediu que eu fizesse a rodada 4. Sem acesso ao celular, usei o código da Beta 5 (`24cd837`) na versão web, com API e PostgreSQL locais, três contas fictícias e um segundo endereço no navegador como outro aparelho. Câmera, galeria e armazenamento das fotos eram versões de ensaio. Passaram os 166 testes automáticos do app e os 69 de integração da API. Nada foi feito na Beta nem na conta do responsável. **Nenhum cenário físico é aprovado por este ensaio.**

| Cenário | Passou no computador | Falta no aparelho |
|---|---|---|
| P0-18 | A conta B não viu a foto da A nem herdou a autorização dela. | Repetir com fotos da câmera real. |
| P0-61 | B não viu treinos, fichas, refeições, medidas, sono, check-in nem painel da A. | Lembrete ligado na A não tocar depois de sair: a versão web não agenda avisos. |
| P0-62 | A tela mostra o e-mail da conta. Senha errada não apagou nada. Sem servidor, o app não afirmou que excluiu e manteve os dados. Com a senha certa, a conta deixou de entrar e os dados sumiram do aparelho, sem afetar a conta A. O segundo aparelho avisou e apagou a cópia dele. | Repetir no celular com conta descartável. |
| P0-63 | Avisou sobre o envio pendente e as fotos, e cancelar não apagou nada. Depois de apagar e entrar de novo, voltaram a refeição e o peso enviados. A foto e a refeição pendente não voltaram, como avisado. | Repetir no celular com conta descartável. |
| P1-64 | O arquivo trouxe refeição e peso da conta, sem senha, chave de acesso ou dados da B. Sem servidor, nenhum arquivo foi criado. | Escolher a pasta no Android, abrir o arquivo e baixar com um registro pendente, o que não foi ensaiado. |

Parar diante de contato com produção, migração destrutiva, exposição de credenciais ou fotos, acesso cruzado, perda de séries ou sessões, sincronização destrutiva, corrupção, duplicação persistente, abertura instável ou autenticação inviável. Qualquer prioridade pode revelar um bloqueador. Restringir distribuição, preservar fila e evidências, isolar o serviço de testes e aplicar o procedimento de reversão do plano.

Exigir P0 aprovado antes de uso durante treinos. Para homologar a fase, exigir evidência por cenário aplicável, repetir falhas corrigidas, justificar indisponibilidades por modelo e obter revisão profissional e aceite do responsável. Manter pendente qualquer item sem evidência.
