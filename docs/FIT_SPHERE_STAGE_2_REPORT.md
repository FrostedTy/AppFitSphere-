# Fit Sphere — Etapa 2

> Registro histórico. Consulte o [cronograma vigente de 30 etapas](ROADMAP.md) e a [Etapa 4](FIT_SPHERE_STAGE_4_REPORT.md) para a sequência atual.

14/12/2026, São Paulo · develop local · base 0799581 · [auditoria original](FIT_SPHERE_TECHNICAL_AUDIT.md)

**Resultado local.** Os 24 testes passaram. A API separa fichas de sessões e protege exercícios privados e históricos. A migração foi ensaiada em PostgreSQL descartável. A interface mantém o fluxo avulso, com mudanças pontuais de sessão e autenticação. O editor visual de fichas pertence à Etapa 4. Aprovação prática em aparelho e prontidão para produção continuam pendentes. O servidor público não recebeu estas correções.

## Git, recuperação e segurança de arquivos

Status inicial com apenas AGENTS.md e o relatório anterior sem rastreamento. Fetch de FrostedTy/AppFitSphere- confirmou 0/0 entre main e origin/main. Branch develop criada antes das mudanças, sem upstream. Documentos da Etapa 1 preservados e versionados. Nenhum push, merge, deploy, APK, troca de credenciais ou mudança de painel.

A comparação por caminho e conteúdo normalizado com a pasta antiga confirmou 65 arquivos comuns, 10 divergências e 8 exclusivos antigos. Decisões:

- Recuperado apenas o favicon ausente após verificar a assinatura PNG. A exportação web produziu favicon.ico. Reconstruídos .gitignore central, .dockerignore por lista de inclusão e três exemplos de ambiente sanitizados. O arquivo raiz orienta a configuração dos pacotes. A cópia redundante de env.js não foi importada.
- Mantidos app.json, ícone, marca e estilos do clone. App.tsx e as telas receberam ajustes funcionais localizados. O workflow e eas.json do clone são a base das proteções novas. O fallback de api.ts para produção foi removido. O código antigo permanece intacto na origem.
- O Android antigo era com.gabriel.hipertrofiaapp, o clone usa com.gabriel.fitsphereapp. Mantidos pacote do clone, proprietário, slug, projectId e origem de assinatura. Confirmar a identidade instalada e o certificado antes da Etapa 9. Não há autorização para trocar de identidade.
- git check-ignore confirmou exclusões para variantes .env, credenciais, keystores, logs, dependências e artefatos. Nos arquivos rastreados, apenas exemplos sanitizados entre os nomes de ambiente verificados. A busca inicial em 78 blobs não PNG de todas as referências locais verificou nomes e padrões de chaves, URLs e atribuições. Os três guias sinalizados contêm marcadores e exemplos locais. Sem evidência de segredo real nesses resultados. A busca heurística não comprova ausência de qualquer vazamento. Rotacionar sob autorização se algum valor de exemplo tiver sido utilizado de verdade.

## Arquitetura e contratos

Antes, Workout misturava intenção e execução, Exercise era editável globalmente e não havia refresh. Mantivemos Express, Prisma 6.12, PostgreSQL, Expo 57 e o prefixo /api/v1.

| Modelo | Papel e regra |
|---|---|
| User → Exercise | official exige ownerId nulo. Privado ativo exige dono. archivedAt preserva referências. O estado sem dono e sem marca oficial só é permitido arquivado para preservar o legado |
| User → WorkoutTemplate → TemplateExercise → SetPrescription | Ficha com versão, divisão, dias ISO 1–7 e metas ordenadas. Edição otimista, duplicação independente e arquivo lógico |
| User → Workout → WorkoutExercise → WorkoutSet | Sessão avulsa ou originada de uma versão de ficha. Copia nome, divisão, notas, ordem, nome/grupo/instruções e séries iniciais. A identidade do exercício permanece para progressão. Apenas completed conta como execução |
| AuthSession → RefreshToken | Sessão por dispositivo, validade absoluta e revogação, hashes dos tokens utilizados e do identificador de repetição |
| MutationReceipt | Chave UUID única por conta e hash da operação. A transação reverte o recibo quando a alteração falha |

Os sete modelos anteriores permanecem. Seis foram adicionados. FKs ligam cada filho ao pai. A autorização de propriedade é aplicada pela API, sem depender de IDs informados no corpo. O banco não implementa RLS. Acesso administrativo direto continua privilegiado.

### Treinos

- GET /exercises e /exercises/:exerciseId expõem apenas oficiais e privados próprios ativos. POST cria privado pelo JWT. PATCH e DELETE exigem dono e recusam oficiais. ID indisponível retorna 404, inclusive ao associar. A progressão de um exercício arquivado pode usar o snapshot do próprio usuário.
- GET/POST /templates, GET/PATCH/DELETE /templates/:id, POST /templates/:id/duplicate e /sessions sob a mesma ficha. Versionamento otimista por version, edição transacional da prescrição e cópia independente a cada execução. Não executar uma ficha com exercício arquivado até substituí-lo. Exemplos em [treinos](treinos-api.md).
- /workouts preserva operações avulsas. Status derivado de startedAt e finishedAt. GET com status=in_progress recupera dados já persistidos. Uma série concluída requer treino iniciado e repetições positivas. Encerramento exige série concluída. Toda mutação normal de treino encerrado ou filhos retorna 409. Uma futura correção histórica exigirá fluxo auditável próprio.
- RIR inteiro de 0 a 10 e RPE de 1 a 10 opcionais. Carga em kg, descanso em segundos. O histórico não depende do nome atual do exercício. Volume soma kg × repetições das séries concluídas. Exemplo testado com 940 kg. Recordes, cronômetro, edição visual de RIR/RPE e retomada de rascunhos offline permanecem futuros.
- Escritas de treinos, catálogo e fichas obtêm bloqueio da linha do usuário na transação. IDs de filhos são conferidos em toda a cadeia. Trocas estacionam posições alteradas temporariamente em números negativos e aplicam a ordem definitiva antes do commit. Índices únicos continuam ativos. Posições explícitas desatualizadas falham com 409. O cliente inclui Idempotency-Key e mantém a chave na repetição após renovação. Reenvio com a mesma chave após sucesso retorna 409 e exige releitura. Sem chave, ou com chave nova, duas criações intencionais são possíveis. Não há fila durável de operações. Medir latência para listas grandes e planejar retenção de recibos antes de ampliar escala.

### Autenticação, API e privacidade

JWT HS256 com issuer, sub, sid, jti, 15 minutos por padrão e teto de 30 minutos. Cadastro e login criam sessão. Cada rota protegida verifica sessão, usuário e vencimento. Contas e hashes bcrypt existentes continuam válidos. Tokens da versão anterior sem sid exigem novo login.

POST /auth/refresh recebe refreshToken e requestId. O servidor bloqueia a sessão e armazena somente hashes. Para tolerar uma resposta perdida, a mesma operação pode recuperar o sucessor via HMAC em até 120 segundos enquanto ele não foi usado. Outro reuso revoga a família daquele dispositivo. Repetições fora da janela podem exigir novo login. Validade absoluta configurável de 1 a 90 dias, padrão 30. POST /auth/logout revoga por token da família. Referência para rotação e proteção contra replay em [RFC 9700, seção 4.14](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14).

O cliente mantém uma renovação compartilhada, repete a chamada uma vez e protege a troca de conta contra resposta atrasada. Distingue NETWORK, UNAVAILABLE, TOKEN_EXPIRED, SESSION_REVOKED e INVALID_CREDENTIALS. Falha transitória na restauração permite tentar novamente. O logout limpa localmente e pede revogação. Sem rede, a revogação remota pode falhar e o app exibe alerta. Tokens nativos em SecureStore. Na web o par vive só em memória e recarregar exige login. Cookies HttpOnly/Secure exigiriam outro contrato de origem, credenciais e CSRF. O modelo atual evita armazenamento persistente no navegador, mas scripts maliciosos em execução continuam um risco.

Lembretes usam chave por conta e reagendamento após troca. Preferências antigas sem proprietário não são atribuídas automaticamente. O usuário pode reconfigurá-las. JSON limitado a 1 MB, CORS explícito, Helmet, no-store, limites de taxa por IP e por usuário para IA. Verificação de assinatura inicial de imagens e limites de multipart complementam o MIME. Não há decodificação integral de segurança. Prisma sem logs de consulta, erros internos sem detalhes brutos. Peso e refeições filtram pelo usuário. Ausência de GEMINI_API_KEY resulta em 503 na análise, preservando treino e consulta histórica. O limite de taxa reside em memória por instância.

## Migração e contingência

Arquivo [20261215021000_training_sessions](../backend/prisma/migrations/20261215021000_training_sessions/migration.sql), transação incremental. Nenhuma remoção das tabelas ou colunas antigas. Novas colunas de snapshot são preenchidas antes de exigir o nome. Todos os exercícios antigos sem autoria comprovável ficam arquivados, sem promoção automática ao catálogo. Conferir inventário e validar cada atribuição futura. O snapshot legado reflete o nome disponível na migração. Nomes anteriores que nunca foram registrados são irrecuperáveis.

Treinos antigos mantêm UUIDs, séries, datas, vínculos e status como sessões avulsas, inclusive os agendados. Não há conversão automática em fichas sem indício suficiente. Para reaproveitar planos legados, revisar junto ao titular, mapear exercícios arquivados para itens autorizados e criar ficha separada sem copiar o estado de conclusão.

**Procedimento de publicação futura, sujeito a autorização.**

1. Revalidar Git, identidade, configuração real do Render, TLS, URLs direta e agrupada e histórico de migrações. Fazer backup e ensaiar restauração fora da produção. Sem recuperação comprovada, suspender a publicação.
2. Conferir contagens, órfãos, IDs, versões, cópias de nomes e volumes. Ensaiar a atualização em dados representativos isolados. Reservar manutenção, interromper as escritas da API antiga e revisar o SQL. A versão antiga não preenche exercise_name e não respeita o escopo novo.
3. Somente com liberação específica aplicar o deploy Prisma no destino conferido, separado do build. Publicar manualmente backend compatível e coordenar atualização do cliente. Validar health, SELECT 1 em leitura, contagens e amostras autorizadas. Liberar tráfego depois do aceite.
4. Em falha antes do commit conferir rollback e o registro do Prisma antes de qualquer tentativa. Resolver o estado da migração somente após identificar a causa. Depois do commit manter escritas suspensas, preferir correção incremental compatível. Se necessário, restaurar backup em destino isolado, conferir consistência, reconciliar escritas posteriores e autorizar a troca coordenada da aplicação e do banco. Não reativar binário antigo sobre o novo schema.

## Ambientes e entrega

| Ambiente | Destino e proteção |
|---|---|
| Desenvolvimento | .env local separado por pacote, host local ou emulador. Sem dependência de Gemini para treinos |
| Testes | PostgreSQL 17.12 temporário em loopback, porta livre e senha aleatória. A suíte recusa URLs externas já exportadas e cria seu próprio endereço antes de importar o app |
| Preview | APK interno sob acionamento manual de main após CI. URL HTTPS isolada no ambiente EAS preview. Sem fallback de release. Validador e cliente bloqueiam host público conhecido. Conferir também aliases e banco de destino |
| Produção | Perfil AAB e API pública preservados. Blueprints locais limitados a main com autoDeployTrigger off. Build e pre-deploy não executam migrações. Sem alteração dos painéis |

CI independente por pacote, Node 24.21.0, npm ci, audit, testes, Prisma, TypeScript, Expo e exportações. Filtros em backend, frontend e workflows. Alterações só em docs/ ou README da raiz não acionam a CI. Nenhum push gera APK. EAS CLI 28.3.1 no workflow manual. Consultar [Render](https://render.com/docs/blueprint-spec), [EAS CLI](https://docs.expo.dev/eas/cli/) e [guia atualizado](deploy-producao.md). Nenhuma execução remota foi solicitada.

## Dependências e vulnerabilidades

Contagem de pacotes sinalizados por npm audit, incluindo efeitos transitivos, não contagem de explorações confirmadas.

| Pacote | Antes, críticas / altas / moderadas | Depois | Redução |
|---|---|---|---|
| Backend | 0 / 4 / 4 | 0 / 0 / 0 | 8 → 0, inclusive zero sem dev |
| Frontend | 2 / 5 / 8 | 0 / 0 / 3 | 15 → 3 |
| Total | 2 / 9 / 12 | 0 / 0 / 3 | 23 → 3 |

| Origem e exposição | Resolução verificada nos lockfiles |
|---|---|
| Backend direto em produção, upload e validação | multer 2.5.0 e zod 4.6.7 |
| Backend transitivo em produção, processamento HTTP, rede e SDK | body-parser 2.4.0, qs 6.17.2, ip-address 10.7.7 e ws 8.23.2 |
| Backend de desenvolvimento | nodemon e sua cadeia minimatch substituídos por node --watch. embedded-postgres 17.12.0-beta.19 somente dev. Validar binários na plataforma de CI |
| Expo direto e pacotes nativos | expo 57.0.34, dev-client 57.0.22, image-picker 57.0.22 e notifications 57.0.26. Adicionado expo-crypto 57.0.4 para UUID. React Native 0.86.3 preservado |
| Ferramentas transitivas de build e depuração, inclusive execução de comandos no Windows | cross-spawn 7.1.2, shell-quote 1.12.0, node-forge 1.4.5, source-map-js 1.3.0, terser 5.51.4, ws 7.5.15 e 8.23.2 |
| Ferramentas transitivas Expo | @expo/cli 57.0.35, @expo/config-plugins 57.0.13, glob 14.0.9 e xcode 4.0.0. As antigas cadeias vulneráveis de uuid e zod saíram do lockfile frontend |

Restam três sinalizações moderadas na mesma cadeia expo → @expo/fingerprint 0.20.17 → minimatch 10.2.6, por [amplificação de glob](https://github.com/advisories/GHSA-g3hv-75wg-m249) e [escape](https://github.com/advisories/GHSA-c859-jr93-m5j4). A versão 11.0.13 já atende glob, mas está fora da faixa ^10.2.6 do fingerprint. O npm sugere downgrade incompatível para Expo 52. Mantido SDK 57, sem override forçado. Restringir builds com segredos a código revisado, não aceitar padrões externos e acompanhar correção compatível. O pacote aparece em dependências do Expo, com uso identificado em tooling e sem prova de exposição no aplicativo instalado.

## Verificações executadas

Windows, Node 24.21.0, npm 11.19.0. Repetir npm ci em cada pacote e npm test sem variáveis de banco exportadas. Para validar e gerar o cliente Prisma usar apenas URLs locais de teste. O teste integrado do backend também importa o módulo TypeScript de sessão do frontend do mesmo checkout.

| Verificação | Resultado |
|---|---|
| npm ci | 158 pacotes backend e 510 frontend. Aviso de node-domexception obsoleto |
| Prisma validate, generate, migrate diff | Cliente 6.12 gerado e sem divergência estrutural detectada após migração. CHECKs adicionais são verificados separadamente |
| Banco vazio | Prisma migrate deploy das três migrações em empty_test descartável |
| Banco anterior | Dois SQL originais, inserção de usuário, exercício, sessão concluída e série, depois SQL incremental. IDs, vínculo, nome, conclusão e carga de 55 kg preservados |
| npm test backend | 19/19. Inclui cadastro, login, autenticação expirada, rotação, replay, logout, revogação, escopo, montagem, cópia, histórico, restrições, concorrência, proteção do ambiente e teste combinado cliente/API |
| npm test frontend | 5/5. Requisições paralelas, restauração sob falha de rede e 503, revogação e logout durante renovação. Node emite aviso de detecção de módulo TS |
| Sintaxe e tipos | node --check em 18 JS do backend e testes, npm run typecheck no cliente. Aprovados |
| Expo | expo install --check aprovado. Export Android com 672 módulos, bundle 1,7 MB. Web 607 KB e favicon |
| Entrega e Git | YAML dos dois workflows e dois blueprints lido com parser. Preview recusou URL ausente e host de produção, aceitou endereço HTTPS de teste sem consultá-lo. Exclusões conferidas e alterações revisadas |

**Resultado automatizado final: 24 aprovados, 0 reprovados, 0 bloqueados ou ignorados.** O primeiro ensaio avulso no sandbox Windows aplicou o SQL mas falhou na limpeza do processo. O processo temporário foi encerrado e os ensaios posteriores terminaram normalmente fora do sandbox. Esta ocorrência não está contada como teste automatizado aprovado.

**Limites de evidência.** Sem Docker no PATH, imagem não compilada. Sem APK e aparelho de teste, a experiência nativa, SecureStore, permissões e notificações não foram exercitados no Android. Sem execução de Actions ou EAS, sem conexão ao Neon real, sem teste de Gemini externo ou medição de carga. A configuração remota pode continuar com gatilhos anteriores. As validações locais não comprovam disponibilidade externa. Antes da publicação, testar Android e Docker e confirmar filtros, certificado, quotas, backup e ambiente de preview. Sem regressão crítica conhecida nos testes locais.

## Progresso comparável à Etapa 1

Mantidas as cinco capacidades por linha da [seção 23](FIT_SPHERE_TECHNICAL_AUDIT.md#23-progresso-estimado), mesma ordem, pesos e valores 0, ½ e 1. A coluna de evidências descreve o que mudou. Itens apenas acessíveis por API recebem crédito parcial quando a jornada exige interface.

| Grupo | Pontos atuais | Antes → agora | Evidência |
|---|---|---|---|
| Catálogo | 0 + ½ + 0 + 1 + ½ | 30% → 40% | Personalizados privados verificados. Sem base licenciada nem equipamentos |
| Criação | 1 + ½ + ½ + ½ + ½ | 40% → 60% | Ficha reutilizada e dias persistidos via API. Editor e agenda visual pendentes |
| Execução | 1 + 1 + 0 + ½ + ½ | 50% → 60% | RIR/RPE disponíveis na API. Sem cronômetro ou fila offline |
| Histórico | ½ + 1 + ½ + 0 + 1 | 40% → 60% | Cópia independente e proteção de encerrados verificadas |
| Infraestrutura | 1 + 1 + ½ + ½ + ½ | 60% → 70% | Base Git sincronizada na abertura e API pública validada na Etapa 1. CI local configurada, sem execução remota |
| Conta e plataforma | 1 + 1 + 1 + 1 + ½ | 60% → 90% | Renovação integrada e isolamento. Validação física do painel e lembretes pendente |
| Nutrição | ½ + 1 + 0 + ½ + 0 | 40% → 40% | Sem ampliação |
| IA ampliada e social | 0 em cada uma das dez capacidades | 0% → 0% | Fora do escopo |

Treinos = 11/20 = 55% ante 8/20. Geral = 21/45 ≈ 47% ante 16/45. Autenticação usa a mesma categoria composta de conta e plataforma. A nota não mede horas, cobertura de linhas nem prontidão de produção.

## Próxima etapa

Aguardar aprovação da Etapa 3. Definir matriz de cobertura muscular e equipamentos, fontes e licenças de texto e mídia, revisão em português, identidades estáveis e importação idempotente com modo de conferência. Preservar a separação entre oficiais e privados. Depois seguir para editor, execução, histórico, acabamento, integração, publicação e validação física das Etapas 4 a 10. Novos módulos dependem de aprovação dos treinos.

## Rastreabilidade

Commits locais de implementação em ordem: 26cb490 (proteção e arquivos recuperados), 0769eea (dependências), 0c72129 (schema e migração), ccedfc3 (API e login), 835e73a (treinos), d90767f (integração), e861d89 (sessão e lembretes), 75551c0 (cliente de treino), b4099f5 (CI e entrega), 9d9319d (testes de contrato e schema). O commit documental que contém este relatório fecha a etapa.

Inventário relativo a main. A indica inclusão no Git, inclusive os dois documentos preexistentes, M indica modificação.

```text
A	.env.example
M	.github/workflows/build-apk.yml
A	.github/workflows/ci.yml
A	.gitignore
A	AGENTS.md
M	README.md
A	backend/.dockerignore
A	backend/.env.example
M	backend/Dockerfile
M	backend/package-lock.json
M	backend/package.json
A	backend/prisma/migrations/20261215021000_training_sessions/migration.sql
M	backend/prisma/schema.prisma
M	backend/src/app.js
M	backend/src/config/env.js
M	backend/src/controllers/auth.controller.js
M	backend/src/controllers/body-weight.controller.js
M	backend/src/controllers/nutrition.controller.js
M	backend/src/controllers/workouts.controller.js
M	backend/src/lib/jwt.js
M	backend/src/lib/prisma.js
M	backend/src/middleware/require-auth.js
M	backend/src/routes/auth.routes.js
M	backend/src/routes/nutrition.routes.js
M	backend/src/routes/workouts.routes.js
A	backend/test/database.js
A	backend/test/integration.test.js
A	docs/FIT_SPHERE_TECHNICAL_AUDIT.md
M	docs/arquitetura.md
M	docs/autenticacao.md
M	docs/deploy-producao.md
M	docs/treinos-api.md
A	frontend/.env.example
M	frontend/App.tsx
M	frontend/README.md
A	frontend/assets/favicon.png
M	frontend/eas.json
M	frontend/package-lock.json
M	frontend/package.json
A	frontend/scripts/check-preview.cjs
M	frontend/src/screens/RemindersScreen.tsx
M	frontend/src/screens/WorkoutsScreen.tsx
M	frontend/src/services/api.ts
M	frontend/src/services/nutrition.ts
M	frontend/src/services/reminders.ts
A	frontend/src/services/session.ts
M	frontend/src/services/token-storage.ts
M	frontend/src/services/workouts.ts
M	frontend/src/types/auth.ts
M	frontend/src/types/workouts.ts
A	frontend/test/session.test.mjs
M	render-free.yaml
M	render.yaml
A	docs/FIT_SPHERE_STAGE_2_REPORT.md
```
