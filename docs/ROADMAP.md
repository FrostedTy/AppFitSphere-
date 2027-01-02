# Fit Sphere • Cronograma oficial de 30 etapas

Este plano substitui a sequência anterior de 24 etapas. Situação em 31/12/2026: as Etapas 1 a 6 estão implementadas e testadas localmente, ainda sem aceite físico completo. As subetapas 6.1 a 6.4 entregaram a preparação, a infraestrutura Beta, quatro APKs internos e as [correções da homologação](FIT_SPHERE_STAGE_6_4_REPORT.md), sem alterar a numeração oficial. Dos 73 cenários do [roteiro físico](FIT_SPHERE_PHASE_1_DEVICE.md), nove foram aprovados pelo relato do responsável, quatro na Beta 4 e cinco na Beta 5. O terceiro APK (versionCode 3, commit `7069d2c`) inclui as correções do cronômetro após repouso, do resumo do treino e do envio ao reconectar. Assinatura e identidade foram verificadas no arquivo. O responsável confirmou as três correções no aparelho em 30/12/2026. Um ensaio no computador cobriu nove cenários e levou a dois ajustes, o aviso de série não salva e a explicação da busca sem dados offline, incluídos no quarto APK (versionCode 4, commit `0914099`). O aviso foi confirmado no aparelho; a explicação da busca, ainda não. A Etapa 7 foi aberta em um [primeiro recorte autorizado](FIT_SPHERE_STAGE_7_REPORT.md), com objetivo, experiência, rotina, local e equipamentos, sem dados de saúde, publicado na API da Beta e incluído no quarto APK. Depois dele, só no código, vieram as sugestões do perfil em fichas novas, o bloqueio de exercícios sem motivo informado e a junção de alterações do perfil feitas em lugares diferentes. O Início também passou a mostrar o treino aberto em outro aparelho, e a área de fotos ganhou miniaturas, edição, comparação e peso do dia. O registro de limitações físicas tem um [plano](FIT_SPHERE_LIMITATIONS_PLAN.md) e aguarda decisão do responsável e revisão profissional. O [plano de privacidade](FIT_SPHERE_PRIVACY_PLAN.md), tem três das quatro entregas feitas só no código: exclusão de conta, registro de aceite e acesso aos dados, com exclusão de refeições. A política de privacidade tem um [rascunho](FIT_SPHERE_PRIVACY_POLICY_DRAFT.md) não publicado e depende das decisões do responsável e de revisão jurídica. A Etapa 8 tem um [plano de nutrição](FIT_SPHERE_NUTRITION_PLAN.md) aguardando aprovação. Só a correção da pesagem na tela inicial, que agora pede autorização e funciona sem internet, foi feita, apenas no código. Por decisão do responsável, o próximo APK sai no fim da Fase 2, com autorização própria. Builds intermediários exigem autorização específica e ambiente isolado. A expansão após o lançamento depende de validação técnica e comercial. Na Etapa 8, o responsável decidiu adiantar o [diário alimentar manual](FIT_SPHERE_NUTRITION_PLAN.md), que funciona sem IA e sem internet, e depois as metas definidas pela pessoa e o registro de água, sem valores sugeridos: estão prontos só no código, sem teste em celular. Em 31/12/2026, adiantou também a busca de alimentos com a tabela TACO e o produto por código de barras, igualmente só no código. O leitor pela câmera só pode ser conferido em celular, e a consulta de produtos fica desligada até haver um e-mail público de contato. Da última entrega da nutrição, [IA com revisão e voz](FIT_SPHERE_MEAL_AI_PLAN.md), estão prontos só no código a revisão da estimativa antes de salvar, os limites diários de uso e o ditado da refeição, testados com IA e microfone simulados. O ditado ainda precisa ser conferido em celular, e a IA real continua desligada até o [teste de qualidade](FIT_SPHERE_MEAL_AI_TEST.md), que tem só o roteiro e o script prontos. A confirmação do NEPA/Unicamp para uso em um app com plano pago ficou como **condição obrigatória antes de lançar ou cobrar**. A Etapa 9 tem um [plano de sono e check-in](FIT_SPHERE_SLEEP_PLAN.md): as três entregas, registro manual do sono, check-in do dia e histórico ao lado dos treinos, estão prontas só no código, sem teste em celular. O [plano de fechamento da Fase 2](FIT_SPHERE_PHASE_2_CLOSING_PLAN.md) foi aprovado em 31/12/2026: versões enxutas das Etapas 10 e 11, sem nota de prontidão, antes do próximo APK. A Etapa 11 está **entregue em parte**, só no código: o painel do dia reúne treino, sono, check-in, refeições e água. O índice Readiness não foi feito e depende de regra fundamentada, revisão profissional e nova autorização. A Etapa 10 ainda não começou e ficou para depois do próximo APK: em 31/12/2026, o Huawei Health do celular do responsável não oferecia o Health Connect, só o Strava. A revisão geral e o ensaio local da publicação foram feitos em 31/12/2026, com quatro correções no app e 16 cenários novos no roteiro físico. No mesmo dia, com autorização, o banco e a API da Beta foram [atualizados](FIT_SPHERE_BETA_UPDATE_PLAN.md), com cópia prévia e sem alterar os dados existentes. A Beta 5 (versionCode 5) foi gerada, conferida e instalada, e três das cinco rodadas no celular foram aprovadas. Em 01/01/2027, o responsável decidiu seguir com o desenvolvimento e deixar os testes restantes e as pendências burocráticas para a [lista final](FIT_SPHERE_FINAL_CHECKLIST.md), obrigatória antes de lançar ou cobrar. Em 02/01/2027, com autorização, o banco, a API e o catálogo da Beta foram [atualizados de novo](FIT_SPHERE_BETA_UPDATE_PLAN.md#próxima-atualização-beta-6), sem alterar os dados existentes. As telas novas dependem do próximo APK.

## Fase 1 — Treinamento profissional

1. Auditoria técnica e integração Git.
2. Arquitetura, banco de dados e segurança.
3. Catálogo profissional e fundamentos da IA.
4. Editor profissional de fichas e substituição inteligente.
5. Execução de treinos, comandos por voz, modo offline, cronômetro e substituições durante sessões.
6. Histórico, progressão, recordes pessoais e Fit Sphere Body, com medidas e fotografias privadas de evolução corporal.

## Fase 2 — Saúde, alimentação e recuperação

7. Perfil individual de saúde, objetivos, preferências e limitações.
8. Nutrição por texto, fotografia, voz e código de barras, calorias, macronutrientes e hidratação.
9. Sono, fadiga, estresse, disposição, recuperação e check-in manual.
10. Integração autorizada com Huawei Health Kit, priorizando Huawei Watch Fit 5, Health Connect e outros dispositivos compatíveis.
11. Painel integrado de saúde e Fit Sphere Readiness.

## Fase 3 — Inteligência artificial

12. Fit Sphere Intelligence, motor central de personalização e geração inteligente de treinos. [Plano](FIT_SPHERE_WORKOUT_GENERATION_PLAN.md) aprovado em 01/01/2027. As partes 1 e 2, com regras sem IA, exercícios para casa e a tela da sugestão, estão prontas só no código e desligadas. O documento da revisão profissional está pronto. Faltam o parecer do profissional e a IA opcional.
13. Treinamento adaptativo, progressão e planejamento inteligente da rotina. [Plano](FIT_SPHERE_TRAINING_PROGRESSION_PLAN.md) aprovado em 01/01/2027. As partes 1, 2 e 3, com as regras da carga, a tela para usar hoje, salvar na ficha e desfazer, e a semana, para encaixar treino perdido e trocar o dia, estão prontas só no código e desligadas. As regras e exemplos foram incluídos no documento de revisão da Etapa 12. Faltam o parecer do profissional e o teste no celular.
14. Nutrição adaptativa. [Plano](FIT_SPHERE_ADAPTIVE_NUTRITION_PLAN.md) aprovado em 01/01/2027. A parte 1, a semana alimentar, com dias marcados como completos e médias ao lado das metas, e a parte 2, a ideia de refeição com o que a própria pessoa já registrou, estão prontas só no código. A parte 3, o ajuste de calorias pelo peso, também, mas desligada no servidor até o parecer do nutricionista. O documento para o nutricionista está pronto, sem respostas. Faltam o parecer e o teste no celular. O [aviso de meta muito baixa](FIT_SPHERE_ADAPTIVE_NUTRITION_PLAN.md#aviso-de-meta-muito-baixa) está pronto só no código, com o limite vazio até o parecer.
15. Assistente pessoal Fit Sphere AI e Fit Sphere Academy. Em andamento, 3 de 4 partes do [plano](FIT_SPHERE_ASSISTANT_ACADEMY_PLAN.md): 12 aulas com fontes, uma tela de perguntas sem IA e o documento para revisão, em rascunho e escondidas do público até a revisão profissional. Falta testar no celular.
16. Geladeira inteligente e reconhecimento de ingredientes. Em andamento, 2 de 3 partes do [plano](FIT_SPHERE_SMART_FRIDGE_PLAN.md): a lista do que a pessoa tem em casa e o uso dela na ideia de refeição, sem IA e sem internet, estão prontos só no código. Faltam a foto com IA e o teste no celular.
17. Receitas, planejamento alimentar e lista de compras inteligente. Em andamento, 3 de 4 partes do [plano](FIT_SPHERE_RECIPES_SHOPPING_PLAN.md): a lista de compras, ligada à lista de casa, as receitas da pessoa, com valores por porção, e a semana, que gera as compras, estão prontas só no código, sem IA e com uso sem internet. Faltam as receitas prontas do app e o teste no celular.

## Fase 4 — Comunidade

18. Tribos e comunidades.
19. Amigos, desafios, conquistas e funcionalidades sociais.

## Fase 5 — Qualidade e lançamento comercial

20. Identidade visual premium, acessibilidade e experiência do usuário.
21. Testes integrados, segurança, desempenho e validação especializada.
22. Deploy controlado, infraestrutura, assinaturas, painel administrativo e controle de custos.
23. APK Android e validação em dispositivos reais.
24. Validação comercial, correções finais e lançamento.

## Fase 6 — Expansão profissional e internacional

25. Fit Sphere Motion, análise de movimentos por vídeo.
26. Fit Sphere Pro, plataforma para profissionais de educação física e nutrição.
27. Plataforma para academias.
28. Versão web completa.
29. Versão iOS, Apple Health e Apple Watch.
30. Internacionalização.

## Requisitos para as próximas fases

Todos os módulos devem continuar utilizáveis sem relógio, sem importações e sem autorizar o compartilhamento de saúde. Manter preenchimento manual. Registrar origem manual, dispositivo, estimativa ou IA, data, unidade, qualidade, finalidade e lacunas. Não preencher ausências com suposições. Validar compatibilidade, disponibilidade regional, permissões, custos e revogação em aparelhos reais antes de anunciar suporte. O relógio citado é uma prioridade para avaliação.

Aplicar minimização e isolamento por titular, consentimento granular e revogável por fonte, dado, finalidade e destinatário, retenção definida, acesso, exclusão e análise das obrigações da [LGPD](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm). Fotos e vídeos privados por padrão, sem compartilhamento com a comunidade ou terceiros por inferência. Revisar segurança e base legal antes da coleta.

Fit Sphere Intelligence deverá combinar regras fundamentadas e versionadas, histórico, preferências, catálogo biomecânico e adaptadores para diferentes modelos, sem dependência exclusiva do Gemini. Usar apenas dados necessários e autorizados. Validar IDs, acesso, restrições, carga, volume, descanso, frequência e contexto antes de apresentar uma proposta explicável e editável. Exigir confirmação humana antes de aplicar. Preservar o fluxo manual se o modelo falhar. Readiness e sugestões não constituem diagnósticos, tratamento ou garantia de segurança. Exigir revisão especializada das regras e das recomendações antes do lançamento.

## Hipóteses comerciais

| Plano | Preço proposto | Escopo preliminar |
|---|---:|---|
| Free | Gratuito | Funções essenciais e IA limitada |
| Premium | R$ 29,90 por mês | Personalização e análises avançadas |
| Anual | R$ 249,90 por ano | Mesmos recursos do Premium |
| Pro | R$ 79,90 por mês | Futuro uso profissional |

Validar demanda, custo por usuário, inferência, armazenamento, comissões e margem antes de comercializar. Não há pagamentos ou assinaturas implementados nesta etapa.

## Como medir

Manter a [série original de 45 capacidades](FIT_SPHERE_TECHNICAL_AUDIT.md#23-progresso-estimado), inclusive seus pesos e resultados anteriores. Acompanhar substituição e IA personalizada em linhas separadas. A [Etapa 4](FIT_SPHERE_STAGE_4_REPORT.md) detalha o editor. A [Etapa 5](FIT_SPHERE_STAGE_5_REPORT.md) registra a execução e os testes de sincronização. A [Etapa 6](FIT_SPHERE_STAGE_6_REPORT.md) documenta o histórico, Fit Sphere Body e a [homologação pendente da Fase 1](FIT_SPHERE_PHASE_1_DEVICE.md).

**[Matriz ampliada v1.1](FIT_SPHERE_ACCEPTANCE.md), com leitura preliminar para aprovação.** Para cada uma das 30 etapas, aprovar antes da execução um conjunto de critérios de aceite observáveis em cinco dimensões. Cada dimensão precisa de uma evidência reproduzível.

| Dimensão | Evidência esperada |
|---|---|
| Entrega funcional | Jornada concluída ou artefato operacional conferido |
| Dados e integração | Contrato exercitado com dependências presentes e ausentes, preservação dos registros |
| Segurança e privacidade | Testes de isolamento, minimização, revogação e falhas aplicáveis |
| Qualidade técnica | Regressão, desempenho e recuperação de erro medidos |
| Aceite | Revisão do responsável e validação no ambiente alvo, inclusive aparelho quando aplicável |

São até 150 células. Cada célula aplicável vale 1 com todos os critérios demonstrados, ½ com parte demonstrada e 0 sem evidência ou apenas planejada. Justificar e aprovar exclusões antes de medir. Calcular a média das dimensões aplicáveis por etapa e a média simples das 30 etapas para o total. Publicar numerador, denominador, versão da matriz, evidências, data e pendências. Registrar em separado a disponibilidade em produção. Uma falha crítica impede aceite mesmo com média alta. Iniciar nova série após aprovação da matriz, sem recalcular notas históricas.
