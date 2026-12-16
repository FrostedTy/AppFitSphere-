# Fit Sphere • Etapa 3

> Registro histórico. A [Etapa 4](FIT_SPHERE_STAGE_4_REPORT.md) adotou o [cronograma de 30 etapas](ROADMAP.md). As referências a 24 etapas abaixo refletem a data desta entrega.

15/12/2026 · develop · catálogo v1 · [cronograma oficial](ROADMAP.md)

## Resultado e limites

Implementação local validada com PostgreSQL isolado e prévia web. Há **356 exercícios oficiais**, 40 testes aprovados e bundles Android e web exportados. A revisão por profissional de educação física e o teste físico Android continuam pendentes. Não houve publicação no GitHub, deploy, acesso de escrita ao Neon, alteração da identidade Android ou geração de APK. Saúde, dispositivos, nutrição adaptativa, editor de fichas e geração de treinos ficaram fora da implementação.

| Evidência | Alcance |
|---|---|
| Implementado e testado | Importação, migrações, API, busca, filtros, favoritos, privados, inclusão em lote, lógica da interface e classificação interna de alternativas |
| Observado na web | Conta temporária, sessão local, catálogo, busca por supino, estrela, seleção e detalhes |
| Arquitetura preparada | Metadados e critérios de comparação, contrato de mídia, métricas futuras e preferências |
| Planejado | Substituição interativa nas Etapas 4 e 5, perfil na 7, integrações na 10, geração na 12 e adaptação na 13 |
| Sem validação nesta entrega | Aparelho, concorrência em escala, rede móvel, Render, Neon e produção |

## Inventário e qualidade

Consulta em 15/12/2026. A fonte de identificadores, nomes em inglês e dificuldade foi [Free Exercise DB de yuhonas](https://github.com/yuhonas/free-exercise-db/tree/1970b4a8326c2e2f65d289aca7f9b7420fddf48e), derivada de wrkout/exercises.json de Ollie Jennings. A revisão fixada declara o JSON em domínio público pela [Unlicense](https://github.com/yuhonas/free-exercise-db/blob/1970b4a8326c2e2f65d289aca7f9b7420fddf48e/LICENSE), com redistribuição e uso comercial permitidos sem obrigação de compartilhar alterações sob a mesma licença. Crédito preservado por rastreabilidade. Não foram incorporadas imagens, vídeos ou instruções da base. A declaração do repositório não comprova a cadeia de direitos das mídias.

O [wger](https://github.com/wger-project/wger) foi avaliado e descartado para esta versão. A licença AGPL do software é distinta da CC BY-SA indicada para dados iniciais. Qualquer inclusão exigiria conferência individual de autoria, atribuição e compartilhamento das adaptações, inclusive de imagens. Nenhum material de aplicativos comerciais foi incorporado.

Dos 887 registros considerados, **531 ficaram fora** por critérios de escopo, sobreposição de nomes ou variantes, instrução ambígua ou falta de classificação suficientemente clara. A exclusão é editorial, sem contagem individual por motivo. Os 356 selecionados incluem 146 de membros superiores e tronco superior, 58 de braços, 90 de membros inferiores e 62 no arquivo de core, mobilidade e atividades funcionais. Sinônimos ficam no mesmo registro. Mudanças de apoio, trajetória, resistência, posição ou lateralidade podem justificar variantes. Stiff e terra romeno têm IDs diferentes.

Nomes brasileiros, sinônimos, grupos, técnica por família e classificações são elaboração do projeto. A descrição curta usa o campo de execução. A dificuldade traduz o nível da fonte. Foco muscular é uma classificação editorial, sem percentuais de ativação nem promessa de isolamento anatômico. Conferir com profissional as variantes, equivalências semânticas, equipamento, níveis, instruções específicas, amplitudes e apoios antes de usar em recomendações. Os testes cobrem estrutura, chaves, nomes normalizados e regras de foco para padrões selecionados. Não certificam a técnica de todos os movimentos.

## Distribuição da versão 1

Cada exercício tem um foco e um padrão principais. As colunas secundárias e de equipamento admitem múltiplas marcações. As regiões gerais da busca agregam rótulos específicos sem replicar exercícios. Há 28 focos principais e 30 rótulos musculares considerando secundários.

| Músculo ou região | Principal ou obrigatório | Secundário |
|---|---:|---:|
| Abdômen | 16 | 20 |
| Abdutores | 2 | 1 |
| Adutores | 3 | 22 |
| Antebraços | 8 | 0 |
| Bíceps | 20 | 50 |
| Braquial | 6 | 36 |
| Braquiorradial | 4 | 26 |
| Costas | 19 | 0 |
| Deltoide anterior | 27 | 57 |
| Deltoide lateral | 13 | 25 |
| Deltoide posterior | 9 | 2 |
| Gastrocnêmio | 10 | 15 |
| Glúteo máximo | 20 | 62 |
| Glúteo médio | 2 | 18 |
| Iliopsoas | 5 | 3 |
| Latíssimo do dorso | 20 | 23 |
| Lombar | 3 | 19 |
| Manguito rotador | 4 | 3 |
| Oblíquos | 12 | 3 |
| Peitoral | 31 | 14 |
| Peitoral inferior | 7 | 0 |
| Peitoral superior | 9 | 0 |
| Posteriores de coxa | 18 | 22 |
| Quadríceps | 48 | 14 |
| Romboides | 0 | 43 |
| Sóleo | 3 | 8 |
| Supraespinal | 0 | 7 |
| Transverso do abdômen | 2 | 7 |
| Trapézio | 5 | 35 |
| Tríceps | 30 | 57 |

### Equipamentos e apoios

| Sinalizador | Principal ou obrigatório | Opcional |
|---|---:|---:|
| Anilhas | 5 | 60 |
| Argolas | 1 | 0 |
| Banco declinado | 7 | 0 |
| Banco inclinado | 15 | 0 |
| Banco reto | 50 | 0 |
| Banco romano | 1 | 0 |
| Banco Scott | 8 | 0 |
| Barra fixa | 9 | 0 |
| Barra hexagonal | 1 | 0 |
| Barra reta | 63 | 0 |
| Barra W | 4 | 0 |
| Base landmine | 2 | 0 |
| Bola medicinal | 3 | 0 |
| Bola suíça | 5 | 0 |
| Cadeira | 1 | 0 |
| Caixote | 10 | 0 |
| Corda de pular | 1 | 0 |
| Correntes | 3 | 0 |
| Discos deslizantes | 1 | 0 |
| Elástico | 18 | 0 |
| Fixador de tornozelos | 1 | 0 |
| GHD | 1 | 0 |
| Halteres | 72 | 0 |
| Kettlebell | 17 | 0 |
| Máquina | 29 | 0 |
| Paralelas | 3 | 0 |
| Parede | 1 | 0 |
| Peso corporal | 83 | 0 |
| Plataforma | 2 | 0 |
| Polia | 57 | 0 |
| Prancha de supino | 1 | 0 |
| Rack | 11 | 0 |
| Roda abdominal | 1 | 0 |
| Smith | 12 | 0 |
| Suspensão | 4 | 0 |
| Trenó | 1 | 0 |
| Triângulo | 1 | 0 |

### Padrões

Há 48 padrões principais. Adução de ombro é um padrão secundário filtrável na puxada aberta e na barra fixa pronada.

| Padrão principal | Itens |
|---|---:|
| Abdução de ombro | 7 |
| Abdução de quadril | 3 |
| Abdução horizontal | 6 |
| Adução de quadril | 3 |
| Adução horizontal | 11 |
| Afundo | 12 |
| Afundo lateral | 1 |
| Agachamento | 19 |
| Antiextensão | 4 |
| Antirrotação | 1 |
| Dobradiça de quadril | 20 |
| Elevação escapular | 5 |
| Empurrar declinado | 4 |
| Empurrar horizontal | 29 |
| Empurrar inclinado | 6 |
| Empurrar para baixo | 6 |
| Empurrar vertical | 20 |
| Estabilização | 6 |
| Extensão de cotovelo | 21 |
| Extensão de joelho | 2 |
| Extensão de ombro | 5 |
| Extensão de punho | 2 |
| Extensão de quadril | 9 |
| Extensão de tronco | 2 |
| Flexão de cotovelo | 30 |
| Flexão de joelho | 8 |
| Flexão de ombro | 6 |
| Flexão de punho | 4 |
| Flexão de quadril | 4 |
| Flexão de tronco | 11 |
| Flexão lateral | 3 |
| Flexão plantar | 9 |
| Locomoção | 2 |
| Mobilidade de coluna | 1 |
| Mobilidade de ombro | 1 |
| Mobilidade de quadril | 2 |
| Mobilidade de tornozelo | 2 |
| Preensão | 1 |
| Pressão de pernas | 2 |
| Puxar diagonal | 3 |
| Puxar horizontal | 22 |
| Puxar vertical | 12 |
| Remada vertical | 6 |
| Rotação de tronco | 7 |
| Rotação externa | 2 |
| Rotação interna | 2 |
| Salto | 9 |
| Subida no degrau | 3 |

### Tipo, categoria, movimento, dificuldade e registro previsto

| Tipo | Itens |
|---|---:|
| Composto | 203 |
| Estabilizador | 4 |
| Isolador | 143 |
| Mobilidade | 6 |

| Categoria | Itens |
|---|---:|
| Aquecimento | 3 |
| Calistenia | 64 |
| Funcional | 19 |
| Mobilidade | 6 |
| Musculação | 264 |

| Movimento | Itens |
|---|---:|
| Dinâmico | 332 |
| Explosivo | 14 |
| Isométrico | 4 |
| Mobilidade | 6 |

| Nível de origem | Itens |
|---|---:|
| Avançado | 14 |
| Iniciante | 242 |
| Intermediário | 100 |

| Métrica prevista | Itens |
|---|---:|
| Assistência e repetições | 1 |
| Carga adicional e repetições | 2 |
| Carga e repetições | 269 |
| Distância | 2 |
| Peso corporal e repetições | 76 |
| Tempo | 6 |

## Persistência e reprodução

A [migração incremental](../backend/prisma/migrations/20261215040000_catalog/migration.sql) adiciona campos a exercises, preenche termos antigos e cria exercise_favorites com chave composta de usuário e exercício, chaves estrangeiras e índice inverso. Índices GIN cobrem equipamentos, secundários e termos. Há índices para visibilidade, grupo e padrão e unicidade de source_key. O controle de acesso continua na API, com escopo derivado do JWT. Favoritos não tornam privados públicos. Arquivar um personalizado limpa a estrela e retém o histórico. Itens arquivados ficam fora de consultas e sugestões.

O [compilador](../backend/src/catalog/data.js) gera UUID determinístico por SHA-256 do identificador da fonte com prefixo do projeto. O par sourceKey e catalogVersion remete ao manifesto com revisão, data e licença. Conferidos 356 trios de ID, nome inglês e nível contra a fonte. O hash SHA-256 do JSON dos trios ordenados é `6d8dd69c5dca33c0b7f4be6f510c854bc8cc35649a6816581daec1770f4075f0`. Atualizações exigem nova conferência da origem, versão, hash e preservação das chaves anteriores. Zod rejeita registros inválidos. Nomes PT e EN, IDs e chaves normalizados são únicos em cada coluna. Conflitos de identidade abortam a transação.

Em backend, após npm ci e geração do Prisma Client, execute npm test sem DATABASE_URL nem DIRECT_URL exportadas. O teste constrói um PostgreSQL temporário, aplica migrações em banco vazio, verifica divergência do schema e repete a migração com dados legados. O [importador](../backend/src/catalog/import.js) também oferece `npm run catalog:import` para simular e `npm run catalog:import -- --apply` para gravar exclusivamente com NODE_ENV=test, PostgreSQL em 127.0.0.1, nome terminado em _test e sem parâmetros de URL. Não há seed automático no deploy.

O importador usa bloqueio transacional, insere ausentes em lote, compara campos e atualiza só diferenças. Ignora arquivados e não remove itens ausentes do novo arquivo. A simulação previu 356 inserções sem escrita. A aplicação inseriu 356. A segunda manteve 356 sem mudanças. Uma alteração controlada resultou em uma atualização. Ficha da Etapa 2, autoria privada, usuário, sessão, séries concluídas e nome histórico foram preservados.

O modelo conserva carga e repetições. Tracking descreve a futura métrica e não habilita registro de tempo, distância ou assistência na execução atual. Biomechanics aceita atributos opcionais de trajetória, apoio e padrão secundário. Dados desconhecidos ficam ausentes. Media é JSON opcional reservado para uma lista de recursos com tipo, URL, autor, origem, licença, atribuição, revisão e texto alternativo. Prever imagem, ilustração, GIF, animação, vídeo e mapa muscular, validar direitos antes da exibição. Nenhuma demonstração incluída.

## API e interface

O [contrato de treinos](treinos-api.md) descreve GET de listagem, filtros e detalhes, POST de criação, PATCH e DELETE para privados, PUT e DELETE de favorito e POST de exercícios em lote. Cada operação exige sessão válida. A inclusão confere dono e contagem, valida todos os IDs e grava os snapshots em ordem na mesma transação.

A busca normaliza maiúsculas, acentos e pontuação. Prioriza nome exato, termos exatos, prefixos e fragmentos, depois erros simples em palavras de 5 a 18 caracteres. Usa SQL parametrizado, escopo antes da ordenação, desempate por nome e UUID e leitura consistente dos IDs e da página. A pesquisa aproximada pode percorrer os termos de todos os candidatos. Rever planos e indexação textual com aumento do acervo. Paginação por offset pode mudar quando há edições entre pedidos.

[ExerciseCatalog e ExerciseDetails](../frontend/src/components/ExerciseCatalog.tsx) integram a tela de treinos com o tema escuro e verde-limão. Usam FlatList, páginas de 20, espera de 250 ms, descarte de respostas antigas, cache em memória por sessão com até 12 páginas por 30 s e invalidação nas mutações. Há limpeza de filtros, contagem, estado vazio, erro, nova tentativa, feedback acessível, favoritos, edição e arquivamento confirmado. A seleção ordenada persiste entre páginas e aceita 30 itens por lote. A página de detalhes mostra até quatro variações oficiais do mesmo foco, tipo, movimento e padrão. Futuramente receberá blocos separados de alternativas justificadas, preferências, mídia e histórico por ID.

Prévia real do Expo web a 390 × 844 com API local, antes dos ajustes finais de seleção combinada nos detalhes e padrão secundário. O catálogo mostrou 27 resultados para supino. As imagens demonstram o fluxo web, sem atestar o comportamento nativo.

![Catálogo na web](catalogo-web.jpg)
![Detalhes na web](detalhes-web.jpg)

## Substituição inteligente

O [serviço interno](../backend/src/catalog/compatibility.js) recebe origem, candidatos e contexto confiável. Não depende de Gemini. Exclui o próprio item, terceiros, arquivados, registros sem classificação básica, focos primários diferentes, restrições, indisponibilidades e rejeições. Considera equipamentos obrigatórios se informados, padrões vetados, dificuldades permitidas e opção de manter a métrica. Uma necessidade explícita de revisão interrompe a sugestão.

A primeira classe requer foco, padrão, movimento e tipo em comum. A segunda indica foco semelhante com execução diferente. A heurística soma 12 por padrão, 6 por movimento, 5 por tipo, 2 por cada coincidência de lateralidade, resistência e registro, 1 por dificuldade, 2 por algum secundário comum, 2 por padrão priorizado e 1 por favorito ou equipamento preferido, cada. Desempata por ID. Expõe motivos, diferenças de equipamento e apoio e exige rever a carga. A pontuação é ordinal e experimental. Não representa percentual de equivalência, segurança individual ou efeito garantido.

No teste, o supino com halteres aparece antes do crucifixo para substituir o supino com barra. Sem o banco necessário, essa opção sai da lista. Uma restrição prevalece sobre o favorito. Ângulos, amplitude, estabilidade e objetivos ainda precisam de validação específica. A Etapa 4 deverá mostrar diferenças e pedir confirmação antes da troca. Manter o desempenho por ID, sem transportar carga automaticamente. A Etapa 5 separará trocas de sessão das alterações permanentes de ficha.

## Arquitetura integrada planejada

O [cronograma de 24 etapas](ROADMAP.md) organiza treinamento (1–6), saúde, alimentação e recuperação (7–11), IA (12–17), comunidade (18–19) e finalização (20–24). A geração passou para a Etapa 12. A Etapa 7 é o perfil. Builds intermediários só em isolamento e com autorização. Esta seção define contratos futuros, sem criar coleta de saúde.

1. **Perfil e preferências.** Projetar perfil opcional com idade, altura, peso, experiência, objetivo, prioridades musculares, dias, duração, ambiente, divisão e equipamentos. Distinguir hipertrofia, força, condicionamento, preservação de massa e objetivos de peso. Favoritos já persistem. Projetar preferência com titular, alvo (exercício, grupo, movimento, equipamento ou modalidade), escolha, data e validade. Separar desagrado, evitar, indisponibilidade temporária e motivo opcional da troca (preferência, equipamento ausente ou ocupado, dificuldade, desconforto, restrição ou outro). Restrições e orientações profissionais voluntárias ficam em domínio protegido e prevalecem sobre preferências.
2. **Módulos independentes.** Cada domínio controla seus registros por titular. Consultas autorizadas por período retornam valor, unidade, instante, fuso, origem manual, importada, estimada ou gerada por IA, referência de origem, qualidade e validade. Ausência, recusa e indisponibilidade ficam explícitas. Deduplicar importações pelo identificador de origem. Preservar correções manuais e distinguir estimativas de medições. Painel e recomendações devem funcionar com fontes parciais, sem relógio e sem compartilhamento de saúde.
3. **Contexto opcional.** Relacionar alimentação, energia, macronutrientes, hidratação, sono, atividade física, frequência cardíaca, peso, recuperação percebida, disposição, fadiga e estresse com o histórico de sessões concluídas, frequência, carga, repetições, volume, RIR, RPE, trocas e feedback. Health Connect depende de compatibilidade e autorização por tipo de dado. Nenhuma integração de dispositivo foi feita aqui.
4. **Regras e catálogo.** Aplicar regras determinísticas versionadas, com fonte, população aplicável, condições e revisão profissional. Gerar uma lista de IDs ativos e visíveis com equipamento e restrições verificáveis. Se faltar informação essencial, pedir esclarecimento ou suspender a sugestão. Sem inventar dados ou usar limites universais.
5. **Planejamento e validação.** Quando autorizado, o Gemini receberá só contexto minimizado e candidatos permitidos. Esperar proposta estruturada com versão do catálogo, dias, divisão, IDs, ordem, metas de séries, repetições, descanso, duração e justificativas. Revalidar no servidor cada ID, visibilidade, equipamento, rejeições, restrições, volume, frequência muscular, semana, tempo, descanso, metas, experiência, recuperação e progressão. Rejeitar IDs desconhecidos, desatualizados ou incompatíveis. Se o provedor falhar, manter criação manual.
6. **Revisão e adaptação.** Explicar fundamentos, incertezas e alterações. Exigir edição possível e confirmação explícita de treinos e sugestões alimentares antes de salvar. Revalidar permissões e versão da ficha na gravação. Não modificar fichas automaticamente. Comparar histórico e feedback na Etapa 13, preservando originais.

### Saúde e privacidade

Planejar segundo a [LGPD](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm), especialmente arts. 5, 6, 11, 18, 33 e 46. Validar base legal, finalidade, necessidade, retenção e transferências internacionais antes de ativar integrações. Exigir autorização granular, explícita, revogável por dado, finalidade e destinatário. Registrar versão e data do consentimento. Na revogação, cortar leituras, sincronizações e envios, invalidar derivados e aplicar o fluxo de exclusão conforme obrigações de retenção. Prever acesso, correção, exportação e exclusão, controle por titular, criptografia, auditoria sem conteúdo sensível e testes de isolamento. O planejamento não certifica conformidade.

Não enviar identificadores pessoais desnecessários, prontuários, relatos brutos ou dados de sensores sem necessidade e autorização. Indicar o uso de IA. Não diagnosticar, prescrever tratamento, ignorar restrições profissionais ou prometer prevenção de lesões. Desconfortos e sinais de alerta devem interromper a recomendação pertinente e orientar avaliação profissional. Indicadores de recuperação são contextuais, sem garantia de segurança.

## Validação

| Verificação | Resultado local |
|---|---|
| npm ci nos dois pacotes | Concluído. O npm avisou sobre scripts de instalação no backend. Geração explícita e testes executados |
| Prisma 6.12.0 | validate, generate, migração vazia e populada, verificação de divergência e reimportação aprovados |
| Backend | 28/28, incluindo 19 anteriores e 9 novos. PostgreSQL real efêmero, HTTP autenticado, isolamento, concorrência, preservação e compatibilidade |
| Frontend | 12/12, incluindo 5 anteriores e 7 novos. Busca, filtros, seleção, favoritos, formulários, estados, cache, contas e respostas obsoletas em funções usadas pela tela |
| Compilação | node --check, tsc --noEmit e expo install --check aprovados. Exportações Android Hermes e web concluídas |
| Segurança | npm audit backend sem alertas. Frontend com três moderados na cadeia Expo, @expo/fingerprint e minimatch. Nenhum alto ou crítico informado |
| Git | Revisão de arquivos, padrões de segredos e diferenças. Nenhuma credencial identificada nas alterações |

A suíte passou de 24 para **40**, sem falhas nem testes ignorados. Node emitiu aviso de detecção de módulos nos testes TypeScript. As funções de tela não substituem testes completos de interação nativa. A auditoria sugeriu downgrade incompatível para Expo 52 via correção forçada. Manter acompanhamento dos avisos [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) e [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) e testar atualização compatível antes do lançamento.

**Desempenho.** Na execução final, cinco consultas de aquecimento e 50 requisições HTTP autenticadas sequenciais em loopback com o catálogo completo, páginas de até 20 e dez repetições de cada cenário (sem filtro, supino, halteres compostos, triceps, squat). Tempos ordenados da 25ª, 48ª e 50ª amostras deram mediana **7,13 ms**, p95 **8,57 ms** e máximo **9,29 ms**. Não incluem espera da interface, rede móvel, concorrência nem partida a frio do Render.

## Comparação histórica

Mantida a [metodologia original](FIT_SPHERE_TECHNICAL_AUDIT.md#23-progresso-estimado) de 0, ½ ou 1 por capacidade. Somente catálogo muda, de 0 + ½ + 0 + 1 + ½ para 1 + 1 + 1 + 1 + 1 por base licenciada, busca por nome e grupo, equipamento, privados e paginação. O resultado de 100% cobre esses cinco caminhos básicos. Não mede qualidade clínica, amplitude definitiva do catálogo ou prontidão de lançamento.

| Área | Etapa 2 | Etapa 3 |
|---|---:|---:|
| Aplicativo histórico | 21/45 ≈ 47% | 24/45 ≈ 53% |
| Treinos | 11/20 = 55% | 14/20 = 70% |
| Catálogo | 40% | 100% |
| Criação | 60% | 60% |
| Execução | 60% | 60% |
| Histórico | 60% | 60% |
| Infraestrutura | 70% | 70% |
| Conta e autenticação | 90% | 90% |
| Nutrição | 40% | 40% |
| IA ampliada | 0% | 0% |
| Social | 0% | 0% |

Avaliações separadas fora da nota histórica. A substituição tem motor interno testado, sem fluxo de troca. A IA personalizada tem catálogo estruturado e arquitetura proposta, sem gerador. A matriz ampliada de até 120 células consta no cronograma para aprovação futura.

## Git e arquivos

Repositório oficial FrostedTy/AppFitSphere-. Após fetch, origin/main e main em 0799581, sem origin/develop. Base local efb3c18 com 11 commits preservados. O fluxo de validação pode rodar em push de develop. O fluxo de APK é manual em main e a configuração versionada de Render não indica publicação automática em develop. Gatilhos externos do painel não confirmados. Sem push ou merge.

- 30809b1 — catálogo, importador e migração.
- 73edde9 — API, compatibilidade e persistência testada.
- f7464e8 — integração Expo e testes de interface.
- O commit documental que contém este relatório fecha a entrega local. Consultar `git log --oneline efb3c18..HEAD`.

```text
README.md
backend/package.json
backend/prisma/migrations/20261215040000_catalog/migration.sql
backend/prisma/schema.prisma
backend/src/catalog/arms.json
backend/src/catalog/compatibility.js
backend/src/catalog/core.json
backend/src/catalog/data.js
backend/src/catalog/import.js
backend/src/catalog/legs.json
backend/src/catalog/query.js
backend/src/catalog/upper.json
backend/src/controllers/workouts.controller.js
backend/src/routes/workouts.routes.js
backend/test/database.js
backend/test/integration.test.js
docs/FIT_SPHERE_STAGE_2_REPORT.md
docs/FIT_SPHERE_STAGE_3_REPORT.md
docs/FIT_SPHERE_TECHNICAL_AUDIT.md
docs/ROADMAP.md
docs/catalogo-web.jpg
docs/detalhes-web.jpg
docs/treinos-api.md
frontend/README.md
frontend/package.json
frontend/src/components/ExerciseCatalog.tsx
frontend/src/screens/WorkoutsScreen.tsx
frontend/src/services/api.ts
frontend/src/services/catalog.ts
frontend/src/services/workouts.ts
frontend/src/theme.ts
frontend/src/utils/catalog.ts
frontend/test/catalog.test.mjs
```

## Próximo aceite

Na Etapa 4, após autorização, reutilizar o seletor em fichas versionadas, com divisão, agenda, metas e ordenação. Mostrar alternativas e diferenças, permitir recusa, exigir confirmação e testar concorrência, privacidade e preservação do histórico. Validar ergonomia e acessibilidade em Android isolado quando autorizado.
