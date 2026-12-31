# Fit Sphere • Etapa 5 • Execução de treinos

16/12/2026 • develop local • base c0942cb • [cronograma oficial](ROADMAP.md)

## 1. Resumo executivo

**Recomendo aprovar o núcleo local de execução e manter a homologação da Etapa 5 aberta.** Passaram 71 testes, incluindo os 53 anteriores. Em teste integrado, uma ficha baixada originou uma sessão independente. O servidor gravou a operação, o cliente perdeu a confirmação, reabriu o SQLite e reenviou o mesmo pedido. O resultado foi uma série única, com carga realizada de 22,5 kg e meta original de 25 kg preservada mesmo depois de editar a ficha.

A prévia web completou uma sessão contra PostgreSQL descartável. Reconhecimento de áudio, alertas e ciclo de vida Android precisam de validação física. Sem nota máxima, publicação ou autorização presumida para a próxima etapa.

## 2. Funcionalidades implementadas

Em Treinos → Treinar agora, preparar dados locais com conexão. É possível começar pela ficha ativa, dia da semana, treino reutilizável da ficha ou treino avulso e repetir um anterior com novos identificadores. O editor também inicia a execução. Uma sessão local aberta oferece retomada. Para encerrá-la, revisar e confirmar. O fluxo legado segue disponível.

A tela mostra exercício atual, ordem, progresso, metas, dados realizados e estado do envio. Permite adicionar, navegar, mover, pular, reincluir, editar observações e metas da sessão, consultar histórico, copiar valores, concluir ou desmarcar séries e finalizar parcialmente.

## 3. Arquitetura de execução

TrainingPlan agrega WorkoutTemplate, TemplateExercise e SetPrescription. Ao iniciar, startPlan copia dados e ordem, normaliza metas e registra origem e versão. Cada item tem ID próprio, ID do catálogo, características e séries. A prescrição inicial fica separada das metas ajustadas. O protocolo conserva o retrato enviado pelo cliente, inclusive offline. A versão informada não autentica a fidelidade a uma ficha histórica arbitrária.

Workout.execution guarda o documento em andamento. Workout.revision controla concorrência. A transação de encerramento materializa WorkoutExercise e WorkoutSet e conserva o documento para retomada do histórico. MutationReceipt guarda a confirmação. Consulte o [contrato HTTP](treinos-api.md#execução-sincronizável).

## 4. Persistência local

O adaptador nativo usa [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/) com WAL, synchronous FULL e chaves por conta. Cada gravação da sessão e sua fila é um único UPSERT. Cache, configurações e rascunhos têm chaves próprias. Uma falha de escrita mantém o valor anterior. A prévia web usa localStorage, sujeito a cota e limpeza pelo navegador.

## 5. Funcionamento offline

Após login e preparação, ficam disponíveis as fichas baixadas não arquivadas, o catálogo acessível à conta, registro e edição de séries, notas, adição de exercícios, cronômetros, retomada e finalização. Atualize o cache depois de modificar o planejamento. A data de preparação permite verificar a atualidade.

Primeiro acesso, renovação remota, publicação de fichas, sugestões classificadas, atualização de histórico remoto e envio exigem rede. Dados nunca baixados podem faltar. O login nativo salvo nesta versão inclui perfil para abertura sem rede. Sessões antigas podem exigir novo login online. A web mantém tokens em memória e exige login após recarga. Não há promessa de inicialização web offline.

## 6. Sincronização

PUT /api/v1/execution usa JWT, owner, base, run e Idempotency-Key. O cliente mantém a primeira operação pendente e consolida alterações posteriores ainda não enviadas. Conserva a desmarcação necessária antes da remoção. Cada retorno precisa indicar a sessão e a próxima revisão. O servidor serializa mutações por titular e repete a confirmação para pedido idêntico.

O envio ocorre após edição, na abertura, na volta ao primeiro plano, manualmente e em ciclos de 20 s, com espera crescente limitada a dois minutos para falhas. Cada passagem processa até oito operações por sessão. A renovação usa o coordenador de autenticação. Após expiração definitiva, entrar novamente na mesma conta.

Respostas 400, 403, 404, 409 ou 413 bloqueiam a fila afetada para revisão. Em conflito, preservar a cópia local, consultar a revisão e contagem remotas e comparar antes de decidir. Não há fusão automática nem resolução completa pelo aplicativo. Não apagar a cópia, reinstalar ou forçar reenvio sobre a versão remota. A identificação estável cobre repetição do mesmo pedido. Dois aparelhos offline podem iniciar sessões distintas com IDs diferentes.

## 7. Recuperação de sessões

O cliente relê a sessão, notas, séries, substituições, horários e fila pela conta. As alterações relevantes são gravadas antes do envio. Uma versão recebida não substitui pendências locais. O teste reabriu um arquivo SQLite após perder a resposta HTTP. Encerramento forçado do processo Android e reinício do aparelho ainda precisam ser reproduzidos.

## 8. Cronômetros

O total deriva dos instantes de início e fim. O tempo ativo desconta pausas. O intervalo da interface apenas atualiza a exibição. A comparação com relógio monotônico durante o processo sinaliza diferenças acima de 60 s. Não há referência absoluta confiável após reinício e mudança simultânea da hora. Verificar suspensão prolongada no aparelho.

O descanso automático usa a meta ou o padrão configurável de 90 s. Permite ajustes de 15 s, pausa, retomada e encerramento antecipado. Registra tempo até o fim previsto ou interrupção, preservando valor informado. Essa contagem não comprova a duração fisiológica do repouso. [Notificações locais](https://docs.expo.dev/versions/latest/sdk/notifications/) opcionais usam identificador único, cancelamento e canais silencioso ou com som e vibração. A entrega depende das permissões, canal e economia de bateria.

## 9. Registro de séries

Metas não contam como execução. Cada série admite tipo, notas, repetições, carga, RIR, RPE, tempo, distância, descanso, uso de peso corporal, adicional ou assistência conforme modalidade. Peso corporal é um indicador, sem estimar massa em kg. Permite salvar pendente, editar, concluir, desmarcar e remover pendente. A consulta anterior usa a conta e o exercício, com cópia explícita. O resultado assíncrono só aparece no item correspondente.

O resumo conta séries concluídas, pendências, repetições, trocas e tempo. Volume convencional soma kg × repetições somente em séries concluídas da modalidade de carga e repetições. Quando não calculável, isso é informado. Não se atribui recorde sem critério consolidado.

## 10. Comandos por voz

Integração com [expo-speech-recognition](https://github.com/jamsch/expo-speech-recognition) 57.0.0, reconhecimento local pt-BR sob demanda, permissão no uso, indicação de captura, cancelamento, limite de 15 s, interrupção ao sair do primeiro plano e sem persistir áudio. O app não envia áudio ao backend ou ao Gemini.

O interpretador aceita repetições com carga decimal, RIR, RPE, descanso e conclusão. Exibe uma prévia editável e exige confirmação. Comandos inválidos ou ambíguos não aplicam valores. Na prévia, “Doze repetições com sessenta quilos” digitado preencheu 12 e 60 após confirmação. A conclusão da série foi explícita.

## 11. Limitações do reconhecimento de voz

A configuração Expo reconheceu RECORD_AUDIO e manteve com.gabriel.fitsphereapp. É necessário development build autorizado com módulo nativo, serviço compatível e idioma local instalado. Expo Go e exportação de JavaScript não exercitam o áudio. Sem suporte ou permissão, usar digitação. Testes de texto e controle de permissão não medem acurácia, ruído ou funcionamento do microfone.

**Atualização em 31/12/2026, só no código:** o comando por voz passou a exigir Android 13 ou mais novo. No Android 12, "só no aparelho" era apenas uma preferência, e o sistema podia usar um serviço que envia o áudio para fora. Nesses celulares, o app agora explica o motivo antes de pedir o microfone, e a digitação do comando continua disponível.

## 12. Substituições

A busca online reutiliza o motor de alternativas da ficha, com motivo, bloqueios, preferências e justificativas. A troca confirmada marca o anterior como pulado, mantém suas séries e cria um item vinculado, sem carga ou metas herdadas. Revisar a nova prescrição. Desconforto interrompe a recomendação automática e mostra orientação de cautela. Offline, é possível pular e adicionar manualmente um exercício baixado. Essa inclusão manual não cria o vínculo de substituição classificada.

## 13. Proteção do histórico

O servidor valida propriedade, visibilidade, modalidade, IDs, ordem, origem persistida, revisão e vínculos de substituição. Recusa sumiço direto de série concluída e alterações em sessão fechada. Mutações legadas não podem contornar a proteção. Só séries efetivamente concluídas entram na consulta de progressão. O encerramento não atualiza a ficha.

## 14. Recuperação de rascunhos

O editor grava alterações locais por conta e oferece retomar ou descartar com confirmação. O salvamento remoto continua explícito. Há um rascunho de ficha por conta e edição de série por sessão e item. O teste exercitou persistência, isolamento e limpeza da chave. Falta reproduzir a interrupção da interface nativa durante digitação.

## 15. Segurança e isolamento

A conta delimita chaves locais, cliente autenticado, exercícios privados e mutações. Sair com pendências oferece permanecer ou sair preservando dados. Tokens nativos ficam em SecureStore. SQLite e localStorage não têm criptografia adicional da aplicação. Um aparelho comprometido ou scripts na mesma origem podem expor dados. Antes da distribuição, revisar retenção, backups, limpeza explícita após sincronização e proteção em dispositivo compartilhado.

npm audit registrou zero vulnerabilidades no backend e três moderadas na cadeia Expo, @expo/fingerprint e minimatch no frontend. A atualização compatível de semver foi aplicada. A faixa ^10.2.6 do fingerprint 0.20.17 não aceita a correção indicada em 11.0.8. Não aplicar downgrade forçado para Expo 52. Restringir padrões glob não confiáveis nas ferramentas e reavaliar a próxima versão compatível. Ver [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) e [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4). A revisão local de arquivos e padrões de segredo não equivale a auditoria independente.

## 16. Resultados dos testes

| Bloco | Evidência |
|---|---|
| A | 40 testes de backend com migrações, isolamento, idempotência, modalidade, substituição e fechamento |
| B e C | Sete casos de execução, incluindo arquivos SQLite reais, falha de escrita, temporização, troca de conta e reconexão |
| D | Oitavo caso de execução para desmarcar antes de remover, mais verificação web do fluxo |
| E | Três testes de interpretação, confirmação e recusa de permissão. Nenhum ensaio de áudio |
| F | Duas integrações adicionais no backend e um teste adicional do limite em bytes no cliente |

**42/42 backend e 29/29 frontend, 71/71 no total.** Foram mantidos 36 e 17 anteriores respectivamente. Zero falhas, cancelamentos ou ignorados. O Node avisou sobre detecção do tipo de módulo TypeScript. Em cada pacote foram executados npm ci, npm test e auditoria. Prisma Validate e Generate passaram com Prisma 6.12.0. TypeScript, expo install --check e expo export para Android e web passaram. O bundle Android Hermes de cerca de 2 MB é uma exportação. Não foi gerado APK.

Para repetir, usar Node 24.21.0, dependências dos lockfiles, backend sem variáveis de banco externo e npm test em cada pacote. O suporte de testes cria PostgreSQL temporário em loopback. Os testes do cliente usam node:sqlite e o mesmo SQL do adaptador. Transporte simulado cobre falhas controladas. A integração adicional percorre SQLite, HTTP autenticado e PostgreSQL real com perda deliberada da confirmação.

## 17. Resultados de desempenho

Windows local, Node 24.21.0, última execução das suítes. Tempos em milissegundos. As medições de operações únicas indicam ordem de grandeza.

| Ensaio | Resultado |
|---|---|
| Ficha com 50 itens e 500 metas, criação, leitura HTTP e conversão local | 62,27 / 12,58 / 1,50 |
| Sessão com 50 itens e 500 séries, envio e projeção transacional | 59,20 |
| SQLite com 500 séries, média de 100 gravações e 50 leituras | 2,00 / 0,83 |
| Variação do heap JS nesse laço | +4.016.256 bytes, sem controle da coleta de lixo |
| Reabertura da fila de 60 sessões, processamento de 120 confirmações locais simuladas | 55,37 para o processamento |
| Catálogo, 50 páginas sequenciais após cinco aquecimentos, p50 / p95 | 8,08 / 10,96 |
| Ficha simples, 30 leituras após três aquecimentos, p50 / p95 | 2,61 / 3,02 |

O relógio atualiza um componente próprio e o resumo usa memoização. A listagem ainda relê documentos locais quando recebe atualizações. SQLite síncrono e serialização de sessões grandes podem afetar a interface. Não houve perfil de quadros, consumo de bateria, RAM nativa, carga concorrente de produção ou sincronização de 120 pedidos reais pela internet.

## 18. Migrações

20261215060000_execution é incremental e transacional. Adiciona execution e revision a workouts, ack a mutation_receipts e kind, seconds, meters, bodyweight, added_kg, assistance_kg e notes a workout_sets. Preserva linhas anteriores com valores opcionais e padrões. Aplicação e testes de legado ocorreram em PostgreSQL isolado. Nada foi aplicado ao Neon.

## 19. Arquivos modificados

- Raiz e documentação — README.md, docs/ROADMAP.md, docs/treinos-api.md, docs/FIT_SPHERE_ACCEPTANCE.md, este relatório e as duas capturas abaixo.
- Backend — package-lock.json, prisma/schema.prisma, prisma/migrations/20261215060000_execution/migration.sql, src/controllers/{execution,plans,workouts.controller}.js, src/routes/workouts.routes.js e test/integration.test.js.
- Frontend — App.tsx, README.md, app.json, package.json, package-lock.json, src/components/{Execution,PlanEditor,Voice}.tsx, src/screens/WorkoutsScreen.tsx, src/services/{local.native,local,reminders,session,training}.ts, src/types/workouts.ts, src/utils/{execution,local,voice}.ts e test/{execution,voice}.test.mjs.

## 20. Capturas reais

Prévia web de desenvolvimento em 390 × 844, conta descartável, 356 exercícios baixados. A tela mostrou envio pendente e depois sincronizado. Capturas anteriores ao ajuste de singular e vírgula decimal. Botões e campos foram inspecionados pela árvore de acessibilidade web.

| Descanso após 12 × 60 kg | Encerramento confirmado |
|---|---|
| ![Treino sincronizado](execucao-web.jpg) | ![Resumo com volume de 720 kg](resumo-execucao-web.jpg) |

## 21. Commits locais

- 6c92de4 — protocolo de revisão e recibos.
- d3e6deb — persistência e relógios.
- 1e23380 — restauração, fila e rascunhos.
- f1264c1 — execução, substituições e resumo.
- cc78195 — comandos pt-BR.
- e080dce — histórico por item, alerta silencioso, limites e testes entre bancos.
- O commit documental que contém este relatório encerra o bloco F. Consultar git log --oneline c0942cb..HEAD.

## 22. Estado do Git

develop local no repositório FrostedTy/AppFitSphere-. A base c0942cb continha 19 commits à frente de origin/main (0799581). Antes do fechamento documental, 25 à frente e zero atrás. Os 19 anteriores permanecem na ancestralidade. Sem push, merge, deploy, mudança de credenciais ou escrita na pasta antiga.

## 23. Limitações e riscos

Conflitos exigem reconciliação assistida. Respeitar o teto de 1 MiB por corpo HTTP, 150 itens, 100 séries por item e 2.000 séries por sessão. O cliente recusa excesso de bytes antes de alterar a fila. Perda do dispositivo antes da confirmação pode perder registros locais. Não existe garantia de envio com o app encerrado. Faltam testes nativos, avaliação especializada, resolução dos alertas transitivos e validação de produção.

## 24. Critérios de qualidade

| Critério | Estado |
|---|---|
| Ficha independente, séries, metas, encerramento parcial, proteção de histórico | Implementado e testado localmente |
| Isolamento, recibos, perda de resposta, retomada SQLite e fila | Testado localmente com bancos reais |
| Substituição após série, origem preservada e ausência de transferência | Testes de lógica e API, sem validação física |
| Cronômetros e rascunhos | Lógica e armazenamento testados, interrupção nativa pendente |
| Registro por comando | Texto testado, reconhecimento de áudio pendente |
| Interface e acessibilidade | Fluxo web observado, sem homologação TalkBack |
| Regressão | 53 casos anteriores aprovados, sem regressão crítica conhecida nos cenários executados |
| Aparelho físico, parecer profissional e produção | Sem validação nesta etapa |

## 25. Progresso original

Pela [rubrica histórica](FIT_SPHERE_TECHNICAL_AUDIT.md#23-progresso-estimado), a [Etapa 4](FIT_SPHERE_STAGE_4_REPORT.md) permanece com 26/45. Na leitura de cobertura funcional local, cronômetro passa de 0 a 1, RIR/RPE e recuperação passam de ½ a 1 cada. Iniciar/finalizar e marcar séries mantêm 1 cada. A execução cobre as cinco capacidades básicas. Voz, substituição e documentação não somam pontos extras.

**28/45 ≈ 62,2%** no escopo original e **18/20 = 90%** em treinamento. Criação, catálogo e execução têm 5/5 cada em cobertura básica. Histórico mantém 3/5. Infraestrutura permanece em 70%, conta e plataforma em 90%, nutrição em 40%, IA ampliada e social em zero. A pontuação não mede prontidão comercial ou confiabilidade em hardware.

## 26. Progresso ampliado

A [matriz v1](FIT_SPHERE_ACCEPTANCE.md) consolida critérios para as 30 etapas. A primeira leitura preliminar representa **16/150 ≈ 10,7%** das evidências ponderadas, com 3/5 na Etapa 5. A série formal depende de aprovação da matriz. Sem equivalência direta com os 45 itens históricos.

## 27. Pendências para validação física

Em development build isolado e autorizado, registrar modelo, versão do Android, build, duração e resultado de cada tentativa.

1. Entrar, baixar ficha, ativar modo avião, iniciar e editar. Bloquear tela, alternar apps, encerrar processo e reiniciar aparelho. Conferir cada série, notas, fila e retomada do rascunho de ficha.
2. Comparar duração total e ativa com relógio externo. Alterar a hora e testar pausa, ajuste, encerramento e cancelamento do alerta. Conferir silêncio, permissão negada e bateria restrita.
3. Testar pt-BR disponível e ausente, números decimais, ruído, cancelamento, recusa e revogação. Confirmar ausência de captura em segundo plano e de gravações persistentes.
4. Reconectar, expirar credenciais, alternar contas e editar em dois aparelhos. Conferir uma única projeção e conflito explícito. Verificar também histórico tardio após navegação.
5. Repetir com TalkBack, texto ampliado, teclado aberto, tela pequena e sessão de 500 séries. Medir resposta ao toque, memória e tempo de recuperação.

## 28. Pendências para a Etapa 6

Somente após autorização, definir critérios para recordes por modalidade, histórico, volume, progressão, frequência, consistência, distribuição muscular e análise de esforço. Projetar privacidade, consentimento e retenção para medidas e fotos do Fit Sphere Body. Nenhum desses módulos foi iniciado aqui.

## 29. Recomendação

Aceitar a entrega técnica local com ressalvas. **Aprovação integral pendente**, em especial para o reconhecimento de voz e a recuperação nativa. O ponto de retomada é a seção 27, com ambiente isolado autorizado. Manter a Etapa 6 e publicação suspensas até decisão expressa.
