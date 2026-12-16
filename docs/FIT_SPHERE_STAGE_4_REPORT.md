# Fit Sphere • Etapa 4

## 1. Resumo executivo

**Recomendação de aprovação técnica local para o escopo do editor.** Fichas reutilizáveis com vários treinos, agenda semanal, prescrição individual, preferências e substituição confirmada estão integradas à gestão de treinos. Foram aprovados 53 testes, incluindo os 40 anteriores. O fluxo principal foi exercitado no Expo web. A nota 10/10 não foi atribuída. Validação especializada, Android físico e produção continuam pendentes.

## 2. Funcionalidades implementadas

No menu de treinos, abra **Minhas fichas e planejamento semanal**. É possível criar uma ficha só com o nome, abri-la, editar, duplicar, ativar, desativar, arquivar e reativar. Ativar desativa a ficha anterior da conta. Só fichas arquivadas sem sessões vinculadas podem ser excluídas definitivamente. Operações destrutivas pedem confirmação. Treinos avulsos continuam acessíveis na lista de sessões.

## 3. Arquitetura

| Responsabilidade | Persistência |
|---|---|
| Ficha semanal | TrainingPlan |
| Treino planejado reutilizado em vários dias | WorkoutTemplate |
| Ordem, catálogo e notas | TemplateExercise |
| Metas de cada série | SetPrescription |
| Sessão efetivamente iniciada | Workout, com versão e cópia da prescrição |
| Identidade do exercício no momento do treino | WorkoutExercise |
| Dados registrados durante a sessão | WorkoutSet |
| Detecção de reenvios | MutationReceipt, por usuário e chave |

O [contrato de entrada](../backend/src/controllers/plans.js) exporta planDraft. O [cliente](../frontend/src/utils/plans.ts) gera um payload de escrita por lista explícita de campos. Uma futura proposta do Fit Sphere Intelligence deverá entrar como rascunho, resolver IDs visíveis, passar por esse contrato e pelas regras de contexto, volume, restrições, tempo e frequência e permitir revisão e confirmação antes do salvamento. O editor atual não invoca modelos de IA.

## 4. Modelos e migração

A [migração incremental](../backend/prisma/migrations/20261215050000_plans/migration.sql) adiciona training_plans, plan_id e position opcionais nos treinos, novas métricas e tipo de série, prescription em workouts e training_options no usuário. Índice único por titular e indicador ativo admite várias fichas inativas com NULL. Uma restrição impede ativar ficha arquivada. As prescrições antigas recebem o tipo padrão de trabalho, sem alterar seus valores. A geração do cliente e a comparação do schema migrado com o [Prisma](../backend/prisma/schema.prisma) passaram em banco local.

As fichas simples anteriores permanecem em /templates com planId nulo. Não houve conversão automática em fichas semanais. As rotas antigas não alteram integrantes de uma ficha nova. Treinos removidos da programação são arquivados para conservar vínculos. Ao salvar a ficha, a API atualiza os treinos por ID, reconstrói as linhas da prescrição em ordem e mantém o histórico separado.

## 5. APIs

O [contrato detalhado](treinos-api.md#fichas-semanais-da-etapa-4) cobre GET e POST de /api/v1/plans, GET e PUT por ID, duplicação, transições de estado, sessões, preferências e alternativas. As escritas usam a transação e o bloqueio da linha do usuário já existentes. Edição e mudanças de estado exigem a versão lida. Conflito produz 409 e exige releitura. A API valida IDs, titular, dias, ordem por posição dos arrays, modalidade, limites e conjunto de exercícios visíveis antes de persistir.

## 6. Interface

[PlanEditor](../frontend/src/components/PlanEditor.tsx) reúne biblioteca, edição, semana, treino, séries, preferências, troca e resumo. A [tela de treinos](../frontend/src/screens/WorkoutsScreen.tsx) distingue sessão avulsa de planejamento. Foram reutilizados o tema escuro com verde-limão e o [seletor virtualizado](../frontend/src/components/ExerciseCatalog.tsx). Há cabeçalho com estado de rascunho, botões com áreas mínimas de 46 unidades, rótulos acessíveis, carregamento, estados vazios, erros e confirmação de descarte. A web solicita confirmação ao sair com alterações. O rascunho é mantido em memória.

## 7. Editor de fichas

A ficha aceita nome, descrição, objetivo, observações e divisão opcional. Há Full Body, AB até ABCDEF, Upper Lower, Push Pull Legs e texto livre. Os atalhos ajudam na nomenclatura, sem prescrever séries. O seletor permite filtros, favoritos, itens oficiais e privados e até 30 seleções por vez. O editor confirma repetições intencionais e permite reordenar treinos e exercícios. A duplicação copia a estrutura e as séries com novas identidades e mantém referências aos mesmos exercícios do catálogo.

## 8. Semana e resumo

Segunda a domingo usam valores 1 a 7. Cada dia fica em descanso, disponível sem treino ou associado a um treino. Foi adotado um treino por dia. Um treino pode ser reutilizado em vários dias. A edição da semana permite mover o vínculo sem clonar prescrições.

O resumo conta exercícios e séries da ficha uma vez e multiplica as séries semanais pelos dias programados. A frequência direta usa dias distintos por grupo. As participações secundárias aparecem separadas. O total inclui aquecimento. A estimativa soma segundos de execução e descanso informados por série agendada, inclusive o último descanso, sem transições. Fica indisponível se faltarem dados. Nenhuma classificação de adequação do volume é atribuída.

## 9. Prescrição individual

Cada série pode ser de trabalho, aquecimento, drop set ou outra. A interface permite adicionar, copiar, editar e remover séries, informar repetições fixas ou intervalo, carga, descanso, RIR, RPE, tempo, distância, peso corporal, assistência, carga adicional e notas conforme a modalidade. O frontend aceita vírgula decimal. O backend verifica as combinações e os limites. Séries incompletas podem ser planejadas. Não há geração automática de metas.

## 10. Substituição inteligente

O [motor determinístico](../backend/src/catalog/compatibility.js) compara foco, secundários, padrão, tipo de movimento, lateralidade, resistência, dificuldade, equipamento, apoio e métrica. As opções aparecem como padrão semelhante, foco comum com movimento diferente ou compatibilidade limitada. Há justificativas e diferenças sem percentual de equivalência científica. A interface oferece até seis opções por classe e informa ausência de resultados.

Equipamento ocupado ou indisponível só modifica a busca atual. As preferências persistentes filtram o conjunto antes da ordenação por afinidade. Diante de desconforto, o editor interrompe as sugestões e indica avaliação profissional. Personalizados sem classificação suficiente exigem escolha manual. O catálogo manual permite decisões fora do ranking. A confirmação descarta séries e notas anteriores do item e solicita novas metas. A alteração só persiste ao salvar. O servidor valida a nova ficha, mas não certifica equivalência biomecânica de edições manuais.

## 11. Preferências

Favoritos continuam na relação individual da Etapa 3. Rejeitar, evitar e bloquear são escolhas distintas que excluem o item das sugestões, mesmo quando favorito. Motivos opcionais são categorias sem relato clínico. O usuário pode consultar, editar e remover as opções, selecionar equipamentos incluindo apoios e configurar o nível máximo de dificuldade. A lista versionada em JSON pertence ao titular autenticado. Itens arquivados ficam fora das consultas. Não há perfil de saúde nesta versão.

## 12. Histórico e execução

Ao iniciar pela ficha semanal, a sessão recebe a cópia das metas, dos exercícios e das notas. O painel exibe o planejado e deixa vazias as séries realizadas até o registro. O teste gravou uma meta de 25 kg e uma série realizada de 15 kg. Ambas permaneceram distintas depois de editar e arquivar a ficha. Outro teste substituiu o exercício na ficha e preservou os 32,5 kg prescritos na sessão anterior. O fluxo legado de /templates ainda pré-preenche séries pendentes por compatibilidade. O novo editor usa /plans.

## 13. Resultados de testes

| Validação | Resultado |
|---|---|
| npm ci nos dois pacotes | Concluído |
| Backend com HTTP e PostgreSQL real temporário | 36 de 36, sendo 28 anteriores e 8 novos |
| Frontend com funções de domínio e sessão | 17 de 17, sendo 12 anteriores e 5 novos |
| Prisma 6.12.0 | validate, generate, deploy vazio, migração populada e verificação de divergência aprovados |
| TypeScript e sintaxe dos arquivos JS do backend | Aprovados |
| Expo install --check | Dependências compatíveis |
| Expo export Android e web | Bundles gerados localmente, sem APK |

Nenhum teste ignorado. A suíte de fichas inicia outra instância HTTP local para não consumir a janela de 300 chamadas por minuto dos testes anteriores. O limitador da aplicação permanece ativo. A primeira rodada detectou a falta de setNumber em uma requisição de teste e o limite compartilhado. Ambos foram corrigidos na suíte. O npm avisou sobre scripts de instalação e o Node sobre detecção de módulos TypeScript. A geração explícita do Prisma e os testes subsequentes passaram.

Os casos cobrem criação vazia, semana, reordenação, métricas, duplicação, ativação, arquivamento, reativação, exclusão, preferências, candidatos excluídos, busca sem resultados, sessão independente, fotografia da prescrição, conflito concorrente, reenvio, falha de rede e isolamento. O teste de migração inclui favorito e série preexistentes. A automação do frontend exercita funções da tela e é complementada pela prévia web.

## 14. Segurança e dependências

O JWT determina o titular. Não há identificador de usuário aceito no corpo de criação. Os testes rejeitam vínculos de terceiros, edição indireta de treinos da ficha, versões obsoletas e preferências sobre itens privados alheios. Reenvios com a mesma chave não reaplicam a escrita. A chave de repetição do editor é mantida em memória por operação e conta após falha de rede ou conflito. Não há fila offline durável. Não foram identificadas credenciais nas alterações revisadas.

npm audit reportou zero alertas no backend e três moderados no frontend, na cadeia Expo 57.0.34 → @expo/fingerprint 0.20.17 → minimatch 10.2.6. O pacote pede ^10.2.6. Os avisos [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) e [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) indicam correções em 11.0.1 e 11.0.8 respectivamente. A cópia 11.0.13 da CLI é outra dependência. A sugestão automática de instalar Expo 52.0.49 foi descartada. Evitar padrões de origem não confiável nas ferramentas e testar uma versão compatível de fingerprint quando disponível. A auditoria de pacotes não comprova ausência de vulnerabilidades.

## 15. Desempenho local

| Leitura HTTP autenticada em loopback | Aquecimento | Amostras sequenciais | Mediana | p95 | Máximo |
|---|---:|---:|---:|---:|---:|
| Detalhe de ficha, um treino em dois dias, um exercício e uma série | 3 | 30 | 2,74 ms | 3,11 ms | 3,37 ms |
| Catálogo completo, cinco cenários com páginas de até 20 | 5 | 50 | 7,96 ms | 10,01 ms | 13,74 ms |

Amostras ordenadas pelo tempo de resposta do cliente de teste. Esses números não medem grandes fichas, renderização móvel, concorrência em escala, internet ou partida a frio do Render.

## 16. Capturas reais

Prévia Expo web local em 390 × 844 com conta descartável e banco isolado. Foi criada uma ficha AB, associado o mesmo treino a segunda e quinta, configurada e copiada uma série de supino e conferido o resumo de quatro séries semanais. A barra ocupada levou à opção com halteres. Depois da confirmação e do salvamento, a sessão abriu com o novo exercício sem carga transferida. As imagens antecedem ajustes de texto no resumo e refatoração interna.

![Editor de séries](series-web.jpg)
![Alternativas com a barra ocupada](alternativas-web.jpg)

## 17. Arquivos modificados

~~~text
README.md
backend/prisma/migrations/20261215050000_plans/migration.sql
backend/prisma/schema.prisma
backend/src/controllers/plans.js
backend/src/controllers/workouts.controller.js
backend/src/routes/workouts.routes.js
backend/test/database.js
backend/test/integration.test.js
docs/FIT_SPHERE_STAGE_2_REPORT.md
docs/FIT_SPHERE_STAGE_3_REPORT.md
docs/FIT_SPHERE_STAGE_4_REPORT.md
docs/FIT_SPHERE_TECHNICAL_AUDIT.md
docs/ROADMAP.md
docs/alternativas-web.jpg
docs/arquitetura.md
docs/series-web.jpg
docs/treinos-api.md
frontend/src/components/ExerciseCatalog.tsx
frontend/src/components/PlanEditor.tsx
frontend/src/screens/WorkoutsScreen.tsx
frontend/src/types/workouts.ts
frontend/src/utils/plans.ts
frontend/test/plans.test.mjs
~~~

## 18. Commits locais

- a88efba — modelo e migração.
- 46aa052 — rotas, regras, integração PostgreSQL e contrato da API.
- 3256ca6 — editor, seleção, resumo, apresentação da prescrição e testes.
- O commit documental que contém este relatório registra as capturas e o cronograma. Consultar git log --oneline 6212939..HEAD.

## 19. Estado do Git

Repositório FrostedTy/AppFitSphere-, develop local, base limpa em 6212939, 15 commits anteriores preservados. O fetch confirmou origin/main em 0799581, sem origin/develop. Quatro commits desta etapa levam a 19 à frente de origin/main. Sem push, merge, deploy, alteração de credenciais, alteração na pasta antiga ou escrita no Neon.

## 20. Limitações e riscos

Ainda faltam avaliação especializada, TalkBack, validação física em telas pequenas com teclado e testes de carga. O rascunho não sobrevive ao encerramento do app. Em conflito de versões, o usuário precisa reler a ficha antes de reaplicar alterações. Os limites operacionais estão na API. A execução atual registra repetições e carga. O suporte completo a tempo e distância na execução permanece para a próxima etapa. O acervo da Etapa 3 mantém 356 oficiais e requer revisão profissional das classificações.

## 21. Critérios de qualidade

| Área | Evidência e decisão |
|---|---|
| Editor, agenda, catálogo e substituição | Fluxo integrado observado na web e regras testadas |
| Persistência, isolamento, duplicação e proteção histórica | Testes locais aprovados em banco real |
| Compatibilidade e regressão | 40 testes originais preservados, 13 novos aprovados e duas exportações concluídas |
| Planejamento futuro | [Cronograma oficial de 30 etapas](ROADMAP.md) com seis fases, preços propostos e requisitos de privacidade |
| Especialistas, aparelho e produção | Pendentes, sem nota máxima ou aceite comercial |

## 22. Série original de 45 capacidades

Mantida a [rubrica original](FIT_SPHERE_TECHNICAL_AUDIT.md#23-progresso-estimado). Somente a criação mudou. Nome e divisão já valiam 1. Composição com metas, reutilização, gestão e ordenação e agenda semanal passaram de ½ para 1 cada, com interface integrada, persistência e testes. A cobertura básica da criação passa de 3 para 5 pontos. Isso não mede qualidade geral nem prontidão comercial.

| Área | Etapa 3 | Etapa 4 |
|---|---:|---:|
| Aplicativo na série histórica | 24/45 ≈ 53% | 26/45 ≈ 58% |
| Treinamento | 14/20 = 70% | 16/20 = 80% |
| Criação | 60% | 100% |
| Catálogo | 100% | 100% |
| Execução e histórico, cada | 60% | 60% |
| Infraestrutura | 70% | 70% |
| Conta e plataforma | 90% | 90% |
| Nutrição | 40% | 40% |
| IA ampliada e social, cada | 0% | 0% |

Substituição implementada em fichas, pendente durante sessões. IA personalizada apenas preparada. Sem pontos adicionais por esses itens ou por planos futuros.

## 23. Escopo ampliado

A [proposta de avaliação](ROADMAP.md#como-medir) cobre 30 etapas e cinco dimensões por etapa, até 150 células. Abrir nova série após aprovação da matriz. Não converter os 58% históricos em uma medida do novo escopo.

## 24. Pendências para a Etapa 5

Separar substituição temporária da alteração permanente, registrar métricas realizadas por modalidade, preservar metas originais, testar cronômetro em segundo plano, retomada após interrupção, fila offline com chaves duráveis e reconciliação de versões. Comandos de voz precisam de permissão, confirmação de ações sensíveis e alternativa manual. Esses recursos não foram iniciados.

## 25. Decisão

Recomenda-se aceitar a entrega técnica local do editor. Não há regressão crítica conhecida na suíte executada. Publicação, aprovação profissional, validação física e início da Etapa 5 dependem de decisões separadas. Aguardar autorização.
