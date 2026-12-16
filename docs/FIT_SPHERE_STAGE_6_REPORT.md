# Fit Sphere • Etapa 6 • Histórico, progressão e Fit Sphere Body

16/12/2026 • develop local • referência 397bcbe • [cronograma de 30 etapas](ROADMAP.md)

## 1. Resumo executivo

**Recomendo aceitar a implementação local com ressalvas e manter a homologação da Fase 1 em aberto.** Foram aprovados 90 testes locais, incluindo os 71 anteriores. A jornada web ligou o painel a uma sessão de origem e salvou uma medida sem peso. O módulo de fotos foi implementado para ambiente nativo. A validação da câmera, arquivos privados, restauração, reconhecimento de voz e comportamento em hardware continua pendente. Sem nota máxima.

## 2. Funcionalidades implementadas

A tela inicial oferece Minha evolução. O painel dá acesso a histórico, calendário, exercício, recordes, músculos e Body. Os serviços determinísticos separam cálculos de interface, chamadas HTTP e armazenamento. Nenhuma recomendação automática de carga, diagnóstico ou chamada a modelo de IA.

**Auditoria do bloco A.** TrainingPlan e WorkoutTemplate descrevem a agenda atual. TemplateExercise e SetPrescription guardam metas. Workout.execution contém os itens, suas classificações, vínculos de substituição, tempos e valores da sessão. WorkoutExercise e WorkoutSet preservam o realizado nos encerramentos. MutationReceipt permite recuperar confirmações. BodyWeightEntry já registrava peso. Faltavam circunferências, paginação própria e uma resolução explícita de divergências. Registros legados podem não ter modalidade, origem, pausas, metas ou músculos secundários. Não há histórico completo das revisões semanais nem convenção de carga por lado.

## 3. Histórico

GET /api/v1/progress/history lista somente sessões encerradas do titular. Ordenação por término e UUID decrescentes, cursor exclusivo, até 25 por resposta. As relações legadas são consultadas em lote. A tela reúne as páginas e a cópia local, ordena pela data de início disponível e UUID, mostra dez sessões por página e permite inverter a ordem. A pesquisa considera treino, ficha, exercício e nota de sessão, sem exigir acentos. Há filtros por período, ID de exercício, ficha e grupo principal. A tela de detalhes informa origem disponível, duração, notas, séries, esforço, substituições e estado de sincronização.

A sessão aberta pode aparecer como contexto local. Ela não gera desempenho. A consulta é somente leitura. Correção histórica exigiria fluxo separado com auditoria. Corrigido também um erro da rota legada /workouts em que status=completed substituía o intervalo de datas.

## 4. Calendário

Semana de segunda a domingo e mês com grade de seis semanas. A seleção abre os registros daquele dia. O dia civil é o do início no fuso atual do aparelho, com término como alternativa. Uma viagem pode deslocar a data exibida. A grade indica programação, descanso, realização, pendência e sessão parcial. Uma pessoa pode ter duas sessões no mesmo dia e apenas um dia ativo.

GET /api/v1/progress/schedule traz a ficha ativa resumida. A comparação conta correspondências por dia e ID do treino reutilizável na agenda exibida até hoje. É uma referência baseada na ficha atual. Não representa adesão histórica comprovada quando a agenda mudou. Dias de descanso não são falhas.

## 5. Progressão

Escolher o exercício pelo ID, inclusive entre nomes iguais. O gráfico mostra o melhor valor elegível por sessão ou volume agregado do mesmo exercício. Os cartões preservam os valores de cada série, incluindo repetições, RIR, RPE, duração, distância, adicional e assistência conforme o registro. A maior carga e a maior repetição podem vir de séries diferentes. A frequência conta sessões e dias. O período admite 7, 30 ou 90 dias, 6 ou 12 meses, todo o histórico disponível ou datas personalizadas.

## 6. Recordes pessoais

As marcas usam séries concluídas de trabalho em sessões fechadas, agrupadas por exercício e modalidade conhecida. Consideram carga, repetições na mesma carga, volume de série e de sessão, tempo, distância, menor assistência, maior adicional e repetições de peso corporal. Empates conservam a primeira ocorrência ordenada por tempo e ID. A tela permite abrir a sessão. A troca conserva a identidade dos dois exercícios. Não são emitidas notificações de recordes. O período Tudo cobre o acervo disponível. O cálculo é refeito por ID, sem acumular a mesma sessão após sincronização.

## 7. Metodologia dos cálculos

A implementação em frontend/src/utils/analysis.ts recebe sessões e filtros. Uma sessão conta se encerrada e com pelo menos uma série concluída no recorte. Metas não viram resultados. Séries incompletas ficam visíveis nos detalhes. A duração representa a sessão inteira e desconta pausas conhecidas. Registros sem início não ganham duração fictícia. O painel separa séries concluídas e aquecimentos.

A comparação usa o mesmo número de dias civis imediatamente anteriores. Percentual igual a 100 × (atual − anterior) / anterior somente com referência positiva. Intervalos em curso são indicados e a cobertura depende dos registros disponíveis. A sequência de semanas ativas termina na última semana com treino do recorte. Não há penalidade ou incentivo a ignorar pausas.

## 8. Estimativa de 1RM

A expressão de [Brzycki descrita na tabela de equações deste estudo](https://pmc.ncbi.nlm.nih.gov/articles/PMC8471343/) é carga × 36 / (37 − repetições). Para este produto, adotei como condição conservadora de exibição 2 a 10 repetições, carga externa positiva, série de trabalho, RIR explicitamente zero e RPE 10 se informado. Um teste com 80 kg e dez repetições produz cerca de 106,67 kg estimados. A marca de carga registrada permanece 80 kg. O resultado fica separado dos recordes medidos. Ausência de reserva informada, assistência, peso corporal e adicional não produzem estimativa. Técnica, exercício e esforço relatado afetam a aproximação. Não constitui garantia, prescrição ou sugestão de tentativa máxima. Falta parecer especializado.

## 9. Volume

Para carga externa, somar kg registrados × repetições concluídas, em centésimos de kg antes da soma. Halteres, máquinas, movimentos uni e bilaterais usam os valores digitados uma única vez. Não se infere peso de cada lado, massa de acessórios ou razão de polias. Comparações dependem de manter a mesma convenção. Sem modalidade histórica identificada, o painel não presume carga externa.

Volume do painel inclui trabalho, drop e outras séries convencionais concluídas fora do aquecimento. Recordes de volume consideram somente trabalho. O resumo original de execução da Etapa 5 mantém sua regra de todas as séries convencionais concluídas, podendo incluir aquecimento. Tempo, metros, assistência, adicional e peso corporal permanecem separados. Volume incalculável aparece indisponível. O filtro de músculo usa a participação principal.

## 10. Distribuição muscular

Uma série concluída fora do aquecimento conta uma vez no grupo principal identificado e uma participação por grupo secundário distinto. O principal é removido das participações secundárias. A tela mostra séries e dias diretos por semana. Sem coeficientes de ativação, diagnóstico ou classificação de volume ideal. Movimentos sem classificação conhecida podem não aparecer nessa distribuição.

## 11. Gráficos

Barras nativas com seis registros por página, seleção de ponto, data, unidade, valor textual e indicação da escala. Sem dados inventados entre registros. O painel mostra sessões por semana e mês. No exercício, Ver registro abre a sessão do ponto. No Body, selecionar uma medida e comparar datas. A árvore de acessibilidade web foi inspecionada durante a navegação. TalkBack, fonte ampliada e responsividade nativa continuam pendentes.

## 12. Fit Sphere Body

Módulo independente em Minha evolução → Body. Evolução mostra o histórico, Medir cria uma entrada e Fotos abre o recurso nativo. O registro rápido de peso da tela inicial continua atendido pela API de pesagem. O novo fluxo usa o mesmo modelo e permite medida sem peso. Não há estimativa de gordura, leitura médica ou classificação de mudança corporal como sucesso.

## 13. Medidas corporais

Peso em kg e 14 medidas em cm. Cintura, abdômen, peitoral, quadril, braço, antebraço, coxa e panturrilha de cada lado, ombros e pescoço. Todos os campos são opcionais com ao menos um valor. Data e hora local são convertidas para UTC. A interface aceita vírgula decimal, no máximo duas casas e nota opcional de até 500 caracteres. Limites operacionais de 20 a 500 kg e 1 a 400 cm, sem interpretação clínica. Chaves extras são recusadas. Campos personalizados ficaram fora desta versão para evitar mistura de unidades ou significados.

O gráfico usa somente observações presentes. A comparação inicial mostra a diferença entre primeira e última medidas e aceita duas datas selecionadas. Sem extrapolação ou tendência ajustada. A exclusão confirmada remove o registro inteiro, inclusive o peso quando presente.

## 14. Fotografias

No app nativo, mediante aceite, há seletor, câmera, prévia, data, nota, posição frontal, lateral, posterior ou personalizada, comparação de até duas imagens e exclusão individual confirmada. O app reprocessa a imagem em JPEG com dimensão máxima pretendida de 1.440 px quando o tamanho é conhecido, sem solicitar EXIF. Tenta limpar arquivos temporários no cache do próprio app. A galeria original não é administrada pelo Fit Sphere. A remoção efetiva de metadados precisa ser inspecionada no dispositivo.

Cada arquivo usa AES-256-GCM, chave aleatória independente no SecureStore e identificação da conta e foto nos dados autenticados. A cópia persistente cifrada fica em Paths.document. A aplicação confere a decifração antes de publicar o identificador no índice local. O conteúdo, posição e nota ficam dentro do arquivo cifrado. Não há imagem no PostgreSQL, SQLite, Render ou Gemini. A versão web não captura nem exibe fotos. A exclusão remove chave, arquivo e índice. Desinstalação, perda de chave ou de aparelho pode causar perda irreversível. Sem backup em nuvem.

## 15. Privacidade

O registro no Body exige autorização de armazenamento e sincronização de medidas. Fotos ficam locais e o app limpa prévias ao sair do primeiro plano. Não há publicação, compartilhamento ou análise automática. O aplicativo solicita câmera no uso. A configuração Android desabilita backup automático. Conferir comportamento em transferências entre aparelhos, caches do seletor, miniaturas do sistema, acesso a dispositivo desbloqueado e capturas de tela. A implementação usa [Expo Crypto](https://docs.expo.dev/versions/latest/sdk/crypto/) e [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/).

Para o futuro fluxo de direitos conforme a [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm), validar finalidade e base legal com responsável, registrar consentimentos e revogação, permitir exportação autenticada por titular em formato estruturado, exportação local opcional das fotos, exclusão por conta com confirmação, expiração de backups e trilha mínima sem conteúdo corporal. Definir retenção e exceções antes do lançamento. O aceite atual de tela não equivale a certificação de conformidade.

## 16. Persistência offline

Uma chave por sessão encerrada e um índice por conta permitem reabrir os dados baixados. O índice só é publicado após a leitura completa e gravação. Uma falha conserva a referência anterior. Medidas, fila e versão local são gravadas juntas. Alterações locais durante atualização impedem substituição por uma leitura atrasada. A consulta depende de dados já disponíveis. Credenciais nativas usam SecureStore, enquanto treino e medidas no SQLite dependem da proteção do sistema. A prévia usa localStorage e novo login após recarregar. Não há criptografia própria de medidas e treinos. Fotos usam proteção separada.

## 17. Sincronização

A fila do Body usa UUID por registro, chave por operação, recibo transacional por titular e verificação de ID e ação. Tentativas são marcadas antes do envio. Apagar uma inclusão nunca enviada cancela a operação. Após envio incerto, repetir a inclusão com a mesma chave e processar a retirada em ordem. Se a remoção retornar 404, o cliente verifica a ausência na lista autenticada. Sessões usam o protocolo da Etapa 5. A saída avisa sobre pendências. Registros diferentes lançados manualmente em dois aparelhos com IDs independentes não são fundidos por semelhança.

## 18. Conflitos entre dispositivos

Em Treinar agora, consultar a versão remota, comparar notas e séries e decidir se deseja usar o servidor. A confirmação preserva documento local e fila em arquivo lógico separado, visível sem reenvio. Se gravar o arquivo falhar ou o estado local mudar, a substituição é recusada. Sem confirmação, o conflito permanece bloqueado. Não há mesclagem de campos ou reabertura da versão concluída. Caso não exista versão remota utilizável, manter a cópia local para revisão. No teste com dois clientes SQLite e PostgreSQL, a série local de 40 kg permaneceu arquivada, a remota de 20 kg ficou ativa e só uma sessão entrou no histórico.

## 19. Segurança

Rotas autenticadas usam o titular do JWT. Consultas com cursor inválido e tamanho excessivo são recusadas. Os testes cobriram acesso cruzado, exclusão indevida, rejeição de dados inválidos, reenvio e adulteração de arquivo cifrado. A auditoria npm encontrou zero vulnerabilidades no backend e três moderadas no frontend, na cadeia Expo → @expo/fingerprint → minimatch 10.2.6. Há também uma instalação 11.0.13, que não substitui a versão vulnerável na faixa ^10.2.6. Acompanhar [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) e [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4). Não foi feito downgrade nem override incompatível. Evitar entradas glob não confiáveis nas ferramentas e revisar atualização antes da distribuição. Conferência de arquivos preparados e padrões de segredo não substitui avaliação independente.

## 20. Modelos e migrações

A migração incremental 20261216070000_progress acrescenta measurements JSONB e torna weight_kg opcional, com restrição de presença de peso ou objeto não vazio. A listagem antiga ignora linhas sem peso. Dois índices passam a terminar em UUID depois de titular e data de medição ou conclusão. O índice anterior de exercício permanece. Sem nova tabela de fotos. Migração aplicada apenas em PostgreSQL efêmero com testes de preservação. Ver [API](progresso-api.md).

## 21. Resultados dos testes

| Bloco | Evidência |
|---|---|
| A | 44 testes do servidor após histórico, cursor, isolamento e medidas. Prisma Format, Validate e Generate passaram |
| B | 37 testes de cliente após oito casos de análise, calendário, datas e cálculos conhecidos |
| C | Prévia web real, painel, recordes, seleção de ponto, agenda e detalhe da sessão |
| D | Validação de medidas e cofre com conteúdo sintético, arquivo real e AES-GCM via WebCrypto do Node. Sem câmera ou SecureStore nativo |
| E | Perda de confirmação, reabertura de SQLite, dois clientes e conflito real de revisão em PostgreSQL |
| F | 47/47 backend e 43/43 frontend. Zero falhas e ignorados. 71 anteriores e 19 novos |
| G | Plano e checklist preparados. Nenhuma execução física ou remota |

npm ci concluído nos dois pacotes. Avisos npm sobre scripts de instalação e aviso Node de detecção de módulo TypeScript. Prisma 6.12.0 gerado explicitamente. TypeScript, expo install --check e exportações Android e web aprovados. Bundle Hermes de cerca de 2,2 MB. Nenhum APK. Para repetir, usar Node 24.21.0, dependências dos lockfiles, npm test em cada pacote, sem URLs externas no processo do suporte de testes do backend.

## 22. Resultados de desempenho

Windows local, Node 24.21.0. Tempos da última execução, sem extrapolação para Android ou produção.

| Carga sintética | Medição |
|---|---:|
| 1.500 sessões diárias a partir de 2021, 24.000 séries, agregações e recordes | 46,28 ms |
| Mesmo conjunto, análise de um exercício e 1.500 pontos | 27,09 ms |
| Filtro de 90 dias por exercício | 0,84 ms |
| Variação do heap JS no ensaio, coleta de lixo não controlada | +2.353.280 bytes |
| Reabrir SQLite em arquivo e ler 1.500 retratos com 24.000 séries | 44,90 ms |
| Sessão de 500 séries, médias SQLite de gravação e leitura | 2,96 e 1,30 ms |
| Ensaio local de duas instâncias SQLite com HTTP, conflito e Body | 60,79 ms para o caso completo |

O teste de paginação percorreu cursores unitários com horários iguais. A interface limita barras e linhas por página e memoriza agregações. A atualização ainda baixa o conjunto completo em páginas. Há custo de memória e leituras síncronas na abertura, e a lista de fotos decifra arquivos para ler metadados. Medir em hardware, considerar sincronização incremental, virtualização e índice cifrado de miniaturas antes de escalar. Não foram medidos FPS, bateria, latência WAN ou carga concorrente de produção.

## 23. Capturas reais

Prévia web local em 390 × 844, seis sessões e medidas sintéticas, servidor e banco descartáveis. O painel exibiu 18 séries e 9.900 kg. Selecionar 56 kg abriu três séries de dez repetições e RIR 2. A prévia também sincronizou uma medida de 80,5 cm sem peso. Capturas feitas antes dos ajustes finais de paginação e separação de estimativas.

| Painel | Exercício | Body |
|---|---|---|
| ![Painel](painel6-web.jpg) | ![Carga](carga6-web.jpg) | ![Medidas](body6-web.jpg) |

## 24. Arquivos modificados

- Backend — prisma/schema.prisma, prisma/migrations/20261216070000_progress/migration.sql, src/controllers/{body-weight.controller,progress,workouts.controller}.js, src/routes/progress.routes.js e test/integration.test.js.
- Frontend — App.tsx, README.md, app.json, package.json, package-lock.json, src/components/{Execution,PrivatePhotos,PrivatePhotos.native,ProgressChart}.tsx, src/screens/{DashboardScreen,ProgressScreen,BodyScreen}.tsx, src/services/{history,training}.ts, src/utils/{analysis,body,local,vault}.ts e test/{analysis,body}.test.mjs.
- Documentação — README.md na raiz, docs/progresso-api.md, ROADMAP.md, FIT_SPHERE_ACCEPTANCE.md, FIT_SPHERE_PHASE_1_DEVICE.md, este relatório e três capturas em docs.

## 25. Commits locais

- 24d4301 — contratos de histórico e medidas, schema e migração.
- f7dc27a — cálculo determinístico e testes.
- 6fc192e — reconciliação, fila, persistência e testes locais.
- bb6a665 — agenda ativa, filtro de data e integração entre dispositivos.
- 15eab82 — gráficos, Body, arquivos privados e dependências.
- 1f72786 — painel, navegação, calendário e histórico.
- O commit documental que contém este relatório fecha a etapa. Consultar git log --oneline 397bcbe..HEAD.

## 26. Estado do Git

Base confirmada após git fetch origin, repositório FrostedTy/AppFitSphere-, develop limpa em 397bcbe, 26 commits à frente e zero atrás de origin/main. Antes do commit documental, 32 à frente e zero atrás. Os anteriores permanecem ancestrais. Sem push, merge, deploy, APK, alteração de credenciais, serviço contratado, acesso ao Neon ou escrita na pasta antiga.

## 27. Limitações e riscos

Nenhuma regressão crítica conhecida nos cenários executados. Permanecem pendentes o ciclo de vida nativo, auditoria de fotos e backups, conflito físico, voz, TalkBack, avaliação profissional, minimatch e validação em produção. O histórico pode ser parcial sem atualização. A agenda não é versionada por dia. A versão local arquivada não é reenviada automaticamente. O cache de medidas ainda depende do isolamento do sistema. Não foi adicionada edição de sessões finalizadas nem campos corporais arbitrários.

## 28. Progresso original

A [série de 45 capacidades](FIT_SPHERE_TECHNICAL_AUDIT.md#23-progresso-estimado) passa de 28/45 para **30/45 ≈ 66,7%** em cobertura básica local. Histórico passou de ½ + 1 + ½ + 0 + 1 para 1 + 1 + 1 + 1 + 1. Consulta e volume ganharam meio ponto cada e recordes ganharam um. Comparação de cargas e proteção histórica já tinham crédito. Treinamento passa de 18/20 para **20/20 em cobertura funcional original**. Esse indicador não atesta qualidade máxima nem homologação. Body, fotos e documentação não acrescentam pontos à escala anterior. Mantidos os demais módulos e resultados anteriores.

## 29. Progresso ampliado

**19/150 ≈ 12,7%** de evidências ponderadas na proposta atual. Mantidos os 16/150 históricos. A etapa acrescenta 3 pontos, com crédito parcial para entrega e segurança, integral nos ensaios locais de integração e qualidade e zero em aceite. Sem crédito por etapas futuras.

## 30. Matriz de qualidade

A [revisão 1.1](FIT_SPHERE_ACCEPTANCE.md) está submetida ao responsável para aprovação. Mantém 30 linhas e cinco dimensões de peso igual com dois ensaios por célula. Distingue planejado, implementado, testado localmente e validado em hardware, profissionalmente e em produção. Apenas os três primeiros estados têm evidência nesta entrega.

## 31. Preparação do APK intermediário

Ver [plano de homologação](FIT_SPHERE_PHASE_1_DEVICE.md). Projeto e pacote Android conferidos localmente. Perfil preview interno, credenciais remotas e exigência de HTTPS isolado. Pendentes certificado, cotas, backend de teste e autorização. Não foram alterados painéis.

## 32. Checklist de homologação física

O [checklist com 24 cenários](FIT_SPHERE_PHASE_1_DEVICE.md#checklist-executável) inclui resultados esperados, instalação, reversão, privacidade e critérios de bloqueio. Todos os ensaios físicos seguem pendentes.

## 33. Pendências para a Etapa 7

Após autorização, definir perfil individual, objetivos, preferências, limitações, finalidade e revogação de consentimentos e regras de acesso. Evitar inferir saúde a partir de registros de treino ou corpo. Nenhum módulo da Etapa 7 foi iniciado.

## 34. Recomendação

Aceitar a implementação técnica local com ressalvas. Manter a Fase 1 sem homologação integral, sem lançamento e sem nota 10/10. Próximo ponto de decisão do responsável — revisão da matriz e do plano físico. APK, publicação e Etapa 7 dependem de autorizações posteriores.
