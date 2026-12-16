# Fit Sphere • Auditoria técnica da Etapa 1

> Registro histórico. Consulte o [cronograma vigente de 30 etapas](ROADMAP.md) e a [Etapa 4](FIT_SPHERE_STAGE_4_REPORT.md) para a sequência atual.

14/12/2026 (São Paulo) · Base `0799581` · **Recomendação: bloquear a distribuição para uso real até corrigir o isolamento e a integridade do histórico.**

Há um aplicativo Expo com API e persistência implementadas em código. A tela já permite montar um treino avulso. Concluí-lo impede iniciar de novo aquele registro, mas ainda permite mudar as séries que alimentam a progressão. Essa é a principal diferença entre o produto atual e um sistema de fichas reutilizáveis.

**Como ler.** “Testado” indica uma execução descrita na seção 17. “Código” indica inspeção estática, inclusive dos contratos e das duas migrações. Dados informados pelo responsável estão identificados. Propostas são para etapas futuras. Nenhuma escrita em produção, migração, publicação, geração de APK ou mudança de lógica nesta etapa.

## 1. Repositório

Clone em `Documentos/AppFitSphere-`. `git status` inicial limpo, 66 arquivos rastreados. Fetch e push de `origin` apontam para [FrostedTy/AppFitSphere-](https://github.com/FrostedTy/AppFitSphere-). O refspec inclui todas as branches. A análise abrange as fontes, configurações, SQL, manifests, lockfiles, referências de assets, READMEs, guias em docs e workflow. O código atual prevalece sobre trechos históricos de `docs/entrega-inicial.md`.

## 2. Branch e sincronização

`git fetch origin` concluído. `git ls-remote --heads origin` retornou somente `main`. HEAD, main e origin/main em `079958189010efc947ea02b54c7fe934758329a1`. `git rev-list --left-right --count main...origin/main` deu 0 / 0. Sem commits pendentes naquele instante. **Não existe develop local ou remota.** Permaneci em main para a auditoria exclusivamente documental. Os dois documentos novos ficam locais, sem stage, commit ou push. Nenhuma integração com main foi executada.

Na próxima etapa autorizada, refazer status e fetch, preservar os documentos, conferir se apareceu develop e, se continuar ausente, criar develop local a partir da referência verificada. Publicar somente com autorização separada, depois de verificar os gatilhos. Em caso de divergência, parar para revisão antes de integrar.

## 3. Comparação com a pasta antiga

Origem de leitura em `Desktop/hipertrofia-app-producao (1)`, 73 arquivos incluindo ocultos, sem .git. Comparação por caminho relativo e SHA-256, depois texto com CRLF/LF normalizado e diff dos divergentes. Dos 65 comuns, 4 são idênticos byte a byte, 51 equivalentes após normalização e 10 diferentes. Sem histórico da pasta antiga, não é possível atribuir autoria nem decidir qual versão deve prevalecer.

| Grupo | Resultado |
|---|---|
| Só na antiga (8) | `.gitignore`, `.env.example`, `backend/.dockerignore`, `backend/.env.example`, `backend/src/config/env - Copia.js` (idêntico ao env.js antigo), `frontend/.env.example`, `frontend/.gitignore`, `frontend/assets/favicon.png` |
| Só no clone (1) | `frontend/assets/fitsphere-icon.png`, requerido por App.tsx |
| Diferentes (10) | `.github/workflows/build-apk.yml` altera instalação, autenticação e disparo manual. Em frontend, `app.json` altera marca, esquema, identificadores e ícones, `eas.json` explicita credenciais remotas e URL, `App.tsx` e `assets/icon.png` mudam a marca, `src/services/api.ts` adiciona destino de produção automático. As quatro telas em `src/screens` têm mudanças predominantemente de estilo. |
| Sem divergência funcional detectada | Backend comum, Prisma, migrações, pacotes, lockfiles, blueprints e guias |

Não houve restauração nem cópia entre as pastas. Revisar exclusões e criar exemplos sanitizados antes de usar as instruções de cópia do README. Evitar reintroduzir a cópia de env.js. Conferir o favicon e o certificado antes de decidir sobre os assets e o identificador Android.

## 4. Arquitetura

`frontend/index.ts → App.tsx → screens → services → HTTPS /api/v1 → Express → controllers → Prisma → PostgreSQL`. Tipos TS locais, backend JavaScript ESM, contratos duplicados. JWT via Bearer. Foto e texto passam pelo servidor para Gemini. Lembretes ficam no aparelho. Dois pacotes npm independentes. Não há camada dedicada para regras de sessão ou fila de sincronização. Separar gradualmente domínio, acesso a dados e transporte, mantendo a API atual durante a transição.

## 5. Frontend

Expo 57, React Native 0.86.3, React 19.2.3, TypeScript estrito. App controla autenticação e tela ativa por estado. Dashboard busca alimentação diária e peso, com gráfico dos últimos sete registros. Nutrition usa texto, câmera/galeria e histórico. Reminders usa permissões, canal Android, agendamento e tentativa de restauração após erro. Workouts reúne lista, detalhe, modal, cartões, rascunhos, operações de rede e estilos no mesmo arquivo. Há indicadores de atividade, mensagens de erro, estados vazios e alguns rótulos acessíveis. Sem inspeção visual em aparelho.

**Planejamento de UX, sem implementação.** Manter fundo #0B100E, superfícies #131A16, destaque #B8F36A e texto #F4F7F4. Consolidar cores, espaços, tipografia, campos, botões e feedback. Usar Hevy, Strong e Fitbod como referências de fluxo, com composição própria.

1. Início de treinos com “Retomar”, treino do dia, semana e biblioteca. Separar histórico da edição.
2. Editor com nome, divisão livre ou A–D, dias, notas, duplicação, arquivo e confirmação de exclusão. Arrastar ou mover por botões acessíveis. Mostrar estado salvo ou pendente.
3. Seletor pesquisável com filtros, instruções, equipamento e criação privada, preservando o rascunho ao voltar.
4. Execução com última carga, série atual, teclado numérico, RIR/RPE, descanso ajustável e resumo antes de concluir. Diferenciar sincronizando, offline, falha e nova tentativa.
5. Histórico por data e exercício, indicadores de volume e recordes com texto além da cor. Testar TalkBack, fonte ampliada, teclado, voltar do Android, contraste, redução de movimento e alvos de pelo menos 48 dp.

## 6. Backend

Express 5, JSON até 1 MB, CORS por lista ou sem Origin, proxy de um salto em produção, tratamento de erros e encerramento com desconexão Prisma. Validar a topologia real do proxy. CORS vazio pode bloquear a versão web de outra origem. Zod valida vários corpos, UUIDs, paginação e datas. Prisma P2002/P2003 vira 409. Rotas relativas a /api/v1:

| Área | Contrato encontrado |
|---|---|
| auth | POST register/login, GET me protegido |
| exercises | GET com search, muscleGroup e paginação, POST, PATCH e DELETE por ID |
| workouts | GET lista com datas/status e detalhe, POST, PATCH, DELETE, POST start/finish |
| exercícios e séries do treino | POST, PATCH e DELETE em recursos aninhados. Verificação de treino do usuário e vínculo dos filhos |
| progression/exercises/:exerciseId | GET de séries concluídas em sessões encerradas |
| progress/body-weight | GET e POST por usuário |
| nutrition | GET history por data e fuso, POST analyze com gravação |

Uma transição condicional protege start/finish repetidos no mesmo treino. Outras mutações não verificam sistematicamente o estado. A rota pública /health é independente do Prisma.

## 7. Banco e migrações

`20260927123000_init` cria seis tabelas e MealSource. `20260927125500_body_weight_entries` acrescenta a sétima. As oito tabelas informadas podem incluir `_prisma_migrations`. Confirmar por metadados. Um usuário e nenhum outro registro são informações do responsável, sem leitura das linhas nesta auditoria.

- users tem UUID, e-mail único, hash e metas opcionais. meals e body_weight_entries têm FK com cascata, decimais e índices de usuário/data. Rever política de retenção antes de qualquer exclusão.
- workouts reúne usuário, divisão livre de até 20 caracteres, agendamento e início/fim opcionais. Índice por usuário/agendamento. Sem versão, modelo recorrente ou unicidade de sessão ativa.
- exercises tem nome indexado, grupo e instruções, sem equipamento, origem ou dono. workout_exercises referencia o exercício com RESTRICT e o treino com CASCADE. workout_sets cai em cascata, com carga decimal, repetições e descanso anuláveis, e booleano completed.
- Unicidade por treino/ordem e item/número impede duplicatas gravadas, mas não resolve trocas nem concorrência. Não há CHECKs equivalentes a todas as regras da API. Datas TIMESTAMP(3) exigem convenção UTC e fuso explícito na agenda.

**Modelo proposto.** Separar ficha, itens e metas de séries de sessão, itens executados e séries efetivas. Guardar na sessão cópia imutável de nome, divisão, exercício, unidade e prescrição, com referência opcional à versão da ficha. Arquivar fichas sem propagar exclusões ao histórico. Planejamento semanal por usuário, dia e fuso. Distinguir catálogo oficial somente leitura de exercícios privados com proprietário obrigatório. Aplicar escopo também ao vínculo, busca e progressão. Registrar fonte, licença e versão do catálogo. Decidir regra para sessão simultânea e impor no banco se for única.

**Transição proposta.** Primeiro backup verificável e ensaio de restauração isolado. Adicionar tabelas e campos opcionais, depois preencher em lotes idempotentes. Preservar IDs e datas. Separar concluídos, ativos e agendados, revisar ambíguos sem presumir que todo treino seja ficha. Não publicar exercícios antigos sem origem comprovada. Comparar contagens, vínculos, volumes e órfãos. Ativar leitura nova gradualmente com retorno à antiga compatível, reconciliar escritas e só então impor constraints. Não remover colunas nesta transição. Testar com banco vazio e povoado fora da produção.

## 8. Autenticação

Bcrypt custo 12, mínimo de 8 caracteres e limite UTF-8 de 72 bytes. Login usa hash auxiliar para conta inexistente, erro genérico e limite compartilhado com cadastro de 10 solicitações por 15 minutos. JWT HS256, emissor fixado, sub e e-mail, duração padrão de 15 minutos. SecureStore nativo e memória na web. A emissão e verificação local passaram. Login real e renovação não foram validados.

Não existe refresh ou revogação no servidor. App.tsx limpa o token em qualquer erro de restauração. api.ts perde o status ao lançar Error. Planejar refresh opaco rotativo por dispositivo, hash no servidor, expiração, detecção de reuso e revogação no logout. Uma renovação compartilhada entre requisições, uma repetição segura e idempotência para escritas. Preservar credenciais em timeout/5xx, bloquear exibição de dados de outra conta e solicitar login quando a sessão for definitivamente inválida.

## 9. Infraestrutura e gatilhos

- **Render.** /health respondeu, sem consultar Neon. `render-free.yaml` declara Node Free com `commit`, raiz backend, instalação, geração e **migrate deploy durante o build**. Um build que falhe depois disso pode deixar o banco alterado. `render.yaml` declara Starter Docker com `checksPass` e migração em preDeploy. Nenhum fixa branch. Nomes declarados diferem do host público. Os arquivos não provam qual configuração está ativa. Conferir painel, branch, diretório, filtros, comandos, versão efetiva e deploy automático antes de publicar. [Gatilhos do Render](https://render.com/docs/deploys).
- **Docker.** Node 22 bookworm slim em dois estágios, npm ci, generate, prune, usuário node, porta 10000 e npm start. Falta .dockerignore. COPY seletivo reduz conteúdo final, mas não protege o contexto enviado. Testar bibliotecas nativas e Prisma no Linux antes de adotar esse caminho.
- **Neon.** Prisma lê DATABASE_URL e directUrl de DIRECT_URL. env.js só exige a primeira como texto não vazio. Valores e TLS não foram inspecionados. Conferir destino comum, conexão agrupada para aplicação e direta para administração conforme [Neon e Prisma](https://neon.com/docs/guides/prisma). No ambiente existente do Render, quando houver acesso autorizado, usar o mesmo cliente da API com transação somente leitura, timeout curto, `SELECT 1` e consulta de existência das tabelas esperadas em information_schema. Retornar apenas sucesso, latência e contagem. Encerrar com ROLLBACK, sem imprimir DSN, linhas ou erros brutos. Conferir separadamente a conexão direta. Se não houver console, planejar verificação interna restrita à operação. Uma consulta apenas no console Neon não comprova o caminho do Render.
- **Expo.** app.json mantém owner `gabriel_leal`, slug `hipertrofia-app` e mesmo extra.eas.projectId da pasta antiga. A [página do projeto](https://expo.dev/accounts/gabriel_leal/projects/hipertrofia-app) pediu login. Confirmar ID, acesso, certificado e último applicationId em sessão autorizada antes de qualquer build. Não reinicializar o projeto. O pacote passou de `com.gabriel.hipertrofiaapp` na pasta antiga para `com.gabriel.fitsphereapp`. Se o APK instalado usar o antigo, tratar como instalação distinta. Preview de 28/09/2026 e expiração informados pelo responsável.
- **EAS.** development e preview internos APK, production AAB com incremento, credenciais remotas, versão remota. Preview e production apontam para a mesma API. A ausência de EXPO_PUBLIC_API_URL em release também direciona ao Render. Impedir testes com escrita nesse destino. [Perfis EAS](https://docs.expo.dev/eas/json/).
- **GitHub Actions.** build-apk.yml dispara em push para main sem filtro de caminhos, inclusive documentação, e manualmente. Usa checkout/setup-node v3, Node 18, eas-cli global sem versão fixa, npm install, EXPO_TOKEN e preview não interativo. Não há job de testes nem deploy explícito do Render. Conferir Actions habilitado e disponibilidade do segredo sem revelar valor. Separar CI de build manual antes do primeiro push autorizado.

## 10. Gemini

`gemini-3.8-flash` é um [identificador documentado pelo Google](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash), padrão em env.js e nos dois YAMLs. SDK @google/genai 2.24.0, interactions.create, texto ou imagem, store false, limite de 300 tokens, resposta JSON validada e gravação posterior. A chave é obrigatória até para iniciar a API de treinos. Mock restrito a ambiente test e nome de banco compatível. Validar disponibilidade por consulta autenticada de metadados no ambiente autorizado, sem enviar refeições. Cota, permissão, modelo efetivamente selecionado e compatibilidade da resposta permanecem sem teste. Não chamar analyze como teste de saúde, pois persiste dados.

## 11. Implementado no código

Há cadastro, login, perfil, painel de peso e alimentação, lembretes locais e fluxo de treino avulso. A tela cria nome e divisão livre, busca por nome com espera de 220 ms, cria exercício e associa ao treino, inicia e encerra, adiciona séries com kg, repetições e descanso em segundos, marca conclusão e mostra carga máxima recente e variação. Só os comportamentos da seção 17 foram exercitados.

## 12. Parcial

| Recurso | Limite atual |
|---|---|
| Catálogo | Busca por nome na tela e filtro de grupo na API. Criação global, sem propriedade. Só os 50 primeiros resultados |
| Organização | split aceita A/B/C/D ou outro texto. scheduledAt, PATCH e DELETE existem para treino avulso na API. Sem editor semanal e gerenciamento de fichas na tela |
| Ordenação | Campo order e PATCH individual sem operação atômica de troca. A tela acrescenta ao fim |
| Execução e retomada | Datas e séries confirmadas ficam no servidor. Pode reabrir pela lista. Não há retomada garantida de rascunho, fila offline ou restauração automática |
| Histórico | Listagem mista até 100 treinos, sem navegar páginas. Progressão usa até 20 sessões no cliente. Resumo mostra máximo e delta, não o volume retornado |
| Métricas | Backend soma kg × repetições de séries concluídas em treinos finalizados e compara máximos recentes. Valores ausentes contam como zero no volume. Falta regra para peso corporal e assistência |

## 13. Ausente no clone

Sem base inicial licenciada, filtro por equipamento, ficha reutilizável independente, duplicação, recorrência semanal, histórico congelado, cronômetro, RIR/RPE, recorde pessoal consolidado, renovação de autenticação ou suíte automatizada própria. Sem registro alimentar por voz, editor completo de metas e sugestões, assistente adaptativo, análise autorizada de sono/recuperação/atividade, inventário por foto, receitas, compras, tribos, desafios ou compartilhamento consentido. Preservar limites entre domínios e privacidade por padrão. Adiar essas expansões até a aprovação dos treinos.

## 14. Bugs e integridade

| Grau | Evidência estática e consequência | Correção proposta |
|---|---|---|
| Alto | workouts.controller.js bloqueia reinício, mas update/delete e mutações de filhos permitem alterar ou apagar histórico encerrado. WorkoutsScreen mantém botões de série disponíveis. Também permite marcar antes de começar e concluir sem séries | Máquina de estados no servidor e tela, cópia histórica e correções explícitas auditáveis |
| Alto | addExerciseToWorkout usa count ou posição do cliente. Com ordens 0 e 2, count retorna 2. Com séries 1 e 3, length + 1 retorna 3. Índices únicos geram conflito. Duas inserções simultâneas também disputam posição | Transação por pai, versão, idempotência e renumeração em duas fases sem colisão. Testar remoção intermediária e troca |
| Alto | App.restoreSession apaga credencial em falha de rede. Com TTL padrão uma sessão de treino pode ultrapassar o token | Diferenciar erro transitório e expiração, renovar e preservar rascunho por conta |
| Médio | POST de exercício e associação, ou gravação de série e releitura, podem ter sucesso parcial. Repetir pode duplicar dados | Identificador da operação, retorno canônico e nova tentativa só da parte pendente |
| Médio | POST/PATCH de série devolve Decimal do Prisma diretamente, detalhe converte para número. Tipagem permite string. API admite completed com campos nulos. Filtros de período usam scheduledAt | Uniformizar serialização, validar por modalidade e usar finishedAt no histórico |
| Médio | Multer rejeita MIME com Error sem status, tratado como 500. Dashboard memoriza a data apenas por fuso | Mapear 415 e atualizar dia ao retomar ou cruzar meia-noite |
| Baixo | app.json referencia favicon ausente, guias mandam copiar exemplos ausentes, marca antiga em identificadores internos | Revisar assets e instruções sem trocar chaves de dados existentes inadvertidamente |

## 15. Segurança

- **Crítico para liberação.** Exercise não possui owner. listExercises, updateExercise e deleteExercise usam escopo global, e addExerciseToWorkout aceita qualquer ID existente. O código permite que um usuário autenticado leia e altere exercícios de outros ou exclua os sem vínculo. RESTRICT só impede excluir referências em uso. Mudar um nome também muda a exibição histórica de terceiros. Não há evidência de exploração nem de leitura cruzada de treinos inteiros. Aplicar autorização por objeto em todas as operações, inclusive progressão, com testes de duas contas isoladas. [OWASP API1](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/).
- **Alto.** Nenhum .gitignore no clone. git check-ignore não protegeu .env, variantes locais, credentials.json, .jks, .pem, .expo e node_modules. Proteger também chaves, backups, artefatos e contexto Docker. A busca limitada por padrões nos rastreados encontrou exemplos PostgreSQL locais em dois guias, sem evidência de credencial real nesses resultados. Não foi uma varredura exaustiva do histórico.
- **Alto.** Prévia ligada à produção, migração automática prevista e dependências sinalizadas na seção 19. Não confundir severidade publicada de pacote com comprometimento do aplicativo.
- **Alto.** Upload de até 10 MB em memória por padrão, MIME declarado pelo cliente, sem cota específica para IA. Limitar partes, campos, concorrência e tamanho, validar conteúdo e impor timeout e limites por conta.
- **Médio.** AsyncStorage e agendamentos usam chave de aparelho compartilhada entre contas. Isolar preferências e cancelar agendamentos do usuário ao sair. Cadastro revela e-mail existente por 409. Avaliar resposta uniforme e monitorar abuso.

## 16. Desempenho

listWorkouts traz exercícios e séries de até 100 treinos, renderizados por map. Cada alteração pode recarregar o detalhe completo. Há leituras repetidas de usuário, treino e item. Busca contains insensível a caixa pode não aproveitar índice simples. Suspensão do serviço gratuito e fetch sem timeout explícito agravam a percepção de travamento. Medir consultas, bytes, memória e percentis separando primeira chamada e serviço aquecido. Adotar resumos paginados com desempate por ID, lista virtualizada e atualização local reconciliada. Avaliar índice por usuário/finishedAt e busca especializada com plano de consulta antes de adicionar índices.

## 17. Testes executados

Windows, Node 24.21.0 e npm 11.19.0. Exportação temporária do commit auditado, sem usar arquivos antigos. Dependências instaladas com npm ci --ignore-scripts. Diretório temporário de testes removido. Validações de banco usaram endereços locais inativos. Nenhuma alteração dos lockfiles no clone.

| Verificação | Resultado real |
|---|---|
| GET público https://api-fitsphere.onrender.com/health | 200, status ok, serviço hypertrophy-app-backend, 15/12/2026 01:45:37 UTC |
| GET público sem token em /api/v1/auth/me, /api/v1/workouts e /api/v1/exercises | 401 nos três, antes de acessar o banco |
| npm ci e npm ls --depth=0 | Passaram nos dois pacotes, 165 pacotes instalados no backend e 503 no frontend |
| npm run typecheck | tsc --noEmit passou |
| expo export --platform android e web | Ambos passaram. Android 664 módulos, bundle Hermes 1,7 MB. Web 593 KB. Não inclui compilação nativa |
| node --check | Passou nos 16 arquivos JS de backend/src |
| prisma validate e prisma generate | Schema válido e cliente 6.12.0 gerado. Sem migração ou conexão real |
| Ensaio local avulso em loopback | JWT assinado e verificado com sub correto. GET health 200, workouts sem token 401, login vazio 400, criação vazia de exercício 400, limit=0 em exercícios 400 e peso vazio 400. Últimos três com token efêmero local |
| expo install --check e npm audit | Encontraram pendências, detalhadas abaixo |

## 18. Limites dos testes

Sem scripts test ou arquivos de suíte próprios. `docs/teste-e2e-dispositivo.md` é roteiro manual. Não houve banco isolado provisionado, credenciais de teste autorizadas ou APK disponível. Não foram exercitados persistência, CRUD real, isolamento entre contas, concorrência, upload, IA, notificações, operação offline ou dispositivo. Docker e EAS CLI não encontrados no PATH. Sem inspeção autenticada dos painéis, logs ou segredos. Compilação nativa, build EAS, migrações e deploy ficaram fora do escopo. Nenhum teste de carga em produção.

## 19. Dependências

- **Alto.** Node 18 do workflow não satisfaz o engines de react-native 0.86.3 no lockfile (`^20.19.4 || ^22.13.0 || ^24.3.0 || >=25.0.0`). Padronizar versão suportada e testada, fixar EAS CLI, revisar versões das Actions e usar npm ci. Não se conclui que o último build falhou.
- **Médio.** Expo indicou versões esperadas de expo ~57.0.34 (atual 57.0.25), expo-dev-client ~57.0.22 (57.0.19), expo-image-picker ~57.0.22 (57.0.20) e expo-notifications ~57.0.26 (57.0.21). Aplicar em conjunto com testes e revisão do lockfile. Sem atualização nesta auditoria.
- **npm audit do frontend.** 15 pacotes sinalizados, 2 críticos, 5 altos e 8 moderados, inclusive com --omit=dev. npm ls localiza [cross-spawn 7.0.6](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) nas ferramentas Expo/depuração e [shell-quote 1.10.0](https://github.com/advisories/GHSA-pqg4-j6r4-53mv) em react-devtools-core. Priorizar correção da cadeia de ferramentas. Não há prova de caminho explorável no APK. Altos em @expo/cli, node-forge, source-map-js, ws e zod.
- **npm audit do backend.** 8 pacotes sinalizados, 4 altos e 4 moderados. Sem dev, 4 altos e 2 moderados. Altos em [body-parser](https://github.com/advisories/GHSA-27r3-jxmh-p828), [multer](https://github.com/advisories/GHSA-q7qp-rjg7-q26m), [ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) e [zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Revisar alcance e versões corrigidas, testar regressões e repetir auditoria. Evitar correções forçadas. Manter Prisma CLI e Client alinhados.

## 20. Mapa de arquivos para as próximas etapas

Os grupos abaixo identificam arquivos existentes e novos propostos. Não foram modificados nesta etapa.

| Grupo | Caminhos |
|---|---|
| Base | .gitignore, backend/.dockerignore, exemplos sanitizados, README.md, frontend/README.md, docs/*.md, ambos package.json e package-lock.json |
| Dados | backend/prisma/schema.prisma, novas migrations, futuro seed e manifesto de licenças. Preservar SQL já aplicado |
| API | backend/src/app.js, config/env.js, lib/{http,jwt,prisma}.js, middleware/require-auth.js, controllers e routes de auth/workouts sob backend/src, novos serviços de domínio e testes |
| Cliente | frontend/App.tsx, frontend/src/services/{api,auth,token-storage,workouts,reminders}.ts, types/{auth,workouts}.ts e screens/{DashboardScreen,WorkoutsScreen}.tsx sob frontend/src, novos componentes, armazenamento e testes |
| Entrega | .github/workflows/build-apk.yml, futuro workflow de CI, render-free.yaml, render.yaml, backend/Dockerfile, frontend/{app,eas}.json, assets e docs/deploy-producao.md |

## 21. Plano de implementação

Ordem obrigatória. Os grupos da seção 20 definem os caminhos. Cada etapa depende da aprovação da anterior. As ações abaixo ainda não estão autorizadas.

| Etapa e objetivo | Dependências e arquivos | Risco principal e mitigação |
|---|---|---|
| 2 — Arquitetura, banco e segurança | Autorização, develop, banco isolado, Base, Dados, API, Cliente e CI. Proteger segredos e gatilhos primeiro. Corrigir escopo, contratos, dependências e autenticação. Preparar modelo e transição da seção 7 | Vazamento ou perda de históricos. Ensaiar migração reversível por compatibilidade e validar autorização no servidor antes de expor recursos |
| 3 — Catálogo profissional | Propriedade definida. Dados, API, Cliente. Conteúdo autoral revisado em português ou fonte com licença verificada por item para texto e mídia. Registrar autoria, URL, versão, licença, atribuição e permissão de redistribuição. Taxonomia de grupos, equipamentos e aliases | Duplicação, cobertura insuficiente e direitos incertos. Aprovar matriz de cobertura e bloquear importação sem procedência |
| 4 — Fichas reutilizáveis | Catálogo pronto. Dados, API e Cliente. Biblioteca, criação, edição, duplicação independente, arquivo/exclusão, divisão e agenda, metas de séries e reordenação atômica | Concorrência e alterações retroativas. Versão otimista, confirmação e separação de histórico |
| 5 — Execução | Fichas estáveis. Dados, API, Cliente, armazenamento e notificações. Iniciar cópia da ficha, editar séries reais, RIR/RPE, descanso por horário-alvo, pausa, retomada e sincronização | Interrupção do Android, sessão expirada e duplicação. Persistência local por conta e operações idempotentes |
| 6 — Histórico e progressão | Sessões confiáveis. Consultas e índices em Dados, API, Cliente. Histórico por período, volume, máximos, recordes e comparações | Métricas incorretas por unidades, datas ou séries inválidas. Especificar fórmulas, empates e exclusões |
| 7 — Refinamento visual | Fluxos prontos. Cliente e assets. Aplicar plano da seção 5, componentes comuns e transições discretas | Regressão de legibilidade e desempenho. Testar aparelhos pequenos, fonte grande e navegação assistida |
| 8 — Integração, segurança e desempenho | Ambiente isolado, Base, API, Cliente, Dados e CI. Automatizar contratos, integração, regressão, concorrência e perfil de consultas | Teste atingir produção ou mascarar lentidão. Bloquear destinos reais e medir cenários frios e aquecidos separadamente |
| 9 — Deploy controlado e APK | Aprovação explícita, configuração remota verificada, Entrega e Dados. Preparar recuperação, publicar versão compatível e gerar preview no projeto existente | Migração indevida, cota ou assinatura errada. Separar disparos, conferir destino e interromper se faltar capacidade gratuita |
| 10 — Validação prática | APK identificado, aparelho Android e conta de teste isolada. Cliente, docs/teste-e2e-dispositivo.md e registro de resultados | Perda de dados com rede instável ou interrupção. Repetir jornada completa e registrar versão, aparelho, evidências e falhas sem dados pessoais |

## 22. Testes e critérios de conclusão propostos

| Etapa | Evidência mínima para aprovação |
|---|---|
| 2 | git check-ignore cobre segredos e artefatos. CI em Node compatível. Duas contas sem leitura, vínculo ou mutação cruzada. Catálogo oficial protegido. Migração ensaiada sem órfãos ou perda de séries. Troca e inserção concorrente sem duplicar posição. Refresh, reuso, logout, timeout e 5xx cobertos. Alertas críticos corrigidos ou demonstrados inaplicáveis com revisão registrada |
| 3 | Importar duas vezes sem duplicar. 100% da matriz aprovada e das licenças documentadas. Busca com e sem acento, grupo, equipamento, paginação e exercício privado verificados em duas contas |
| 4 | Criar A–D e divisão livre, agendar, reordenar, editar, duplicar e excluir. Reabrir e comparar ordem e metas. Edição de uma cópia não altera original nem sessão anterior |
| 5 | Realizar duas sessões da mesma ficha. Testar valores limite, modo avião, segundo plano, encerramento do processo e expiração. Retomar sem perder ou duplicar séries. Cronômetro recalculado com desvio de até 1 s ao retornar. Finalização repetida sem efeito duplicado |
| 6 | Exemplo de referência em teste isolado: 10 × 50 kg + 8 × 55 kg = 940 kg e máximo 55 kg. Conferir delta, recorde, empate, série incompleta, peso corporal, fuso, paginação e imutabilidade |
| 7 | Jornada integral com TalkBack, fonte ampliada e teclado sem ações inacessíveis. Conferir vazio, erro, carregamento, offline e nova tentativa em cada fluxo. Identidade visual aprovada |
| 8 | CI reproduzível com typecheck, Prisma, testes e bundle. Zero falhas críticas ou altas sem tratamento. Definir massa e orçamento antes de medir. Meta inicial proposta de p95 abaixo de 500 ms para listas aquecidas de 20 itens em ambiente controlado. Registrar resultado frio separado |
| 9 | Recuperação ensaiada, revisão de SQL e versão aprovada. Confirmar commit servido, health e leitura real do banco. APK assinado, identificado por versão e hash, com destino verificado e instalável |
| 10 | Em aparelho, completar criação → execução → interrupção → retomada → conclusão → histórico, repetir após reiniciar e trocar conta. Nenhuma perda, duplicação ou exposição cruzada. Registrar aprovação do responsável |

## 23. Progresso estimado

Estimativa de cobertura do escopo, não de horas ou confiabilidade. Cada grupo tem cinco capacidades de mesmo peso. **1** indica caminho básico presente no código ou evidência direta para a capacidade descrita, **½** indica entrega parcial e **0** ausência ou falta de confirmação essencial. Ordem dos pontos igual à ordem dos itens. Uma nota de código não substitui os testes da seção 22.

| Grupo | Cinco capacidades | Pontos / 5 | Cobertura |
|---|---|---|---|
| Catálogo | Base licenciada, nome/grupo, equipamento, personalizados privados, navegação paginada | 0 + ½ + 0 + ½ + ½ | 30% |
| Criação de treinos | Nome/divisão, composição com metas, reutilização, gestão/ordenação, agenda semanal | 1 + ½ + 0 + ½ + 0 | 40% |
| Execução | Iniciar/finalizar, marcar séries, cronômetro, RIR/RPE, recuperação | 1 + 1 + 0 + 0 + ½ | 50% |
| Histórico | Consulta histórica, comparação de carga, volume visível, recordes, preservação imutável | ½ + 1 + ½ + 0 + 0 | 40% |
| Infraestrutura | Git sincronizado, API pública, integração Neon, vínculo/build Expo, CI e entrega controlada | 1 + 1 + ½ + ½ + 0 | 60% |
| Conta e plataforma | Cadastro/login, armazenamento, renovação, isolamento, painel e lembretes | 1 + 1 + 0 + ½ + ½ | 60% |
| Nutrição | Texto/foto, histórico, voz, metas editáveis, sugestões | ½ + 1 + 0 + ½ + 0 | 40% |
| IA ampliada | Assistente, treino adaptativo, recuperação, geladeira, receitas/compras | 0 + 0 + 0 + 0 + 0 | 0% |
| Social | Tribos, compartilhamento, desafios, acompanhamento, consentimento | 0 + 0 + 0 + 0 + 0 | 0% |

**Treinos: 8/20 = 40%** nas quatro primeiras linhas. Criação está dentro desse total. O cadastro atual recebe crédito por um treino avulso, não por fichas reutilizáveis. **Geral: 16/45 ≈ 36%** considerando as nove linhas, com quatro dedicadas à prioridade de treinos. A IA nutricional conta apenas em nutrição. Os pesos são uma convenção desta auditoria, sujeitos à revisão quando houver backlog estimado. Nenhum percentual implica aprovação para produção.

## 24. Pendências manuais e decisão

1. Autorizar a Etapa 2 e a preparação da branch local. Qualquer push requer autorização própria. Não restaurar arquivos antigos divergentes sem decisão específica.
2. Confirmar no painel Render serviço, branch, gatilhos, filtros e comandos. Validar Neon em sessão autorizada sem compartilhar credenciais. Garantir ambiente isolado e recuperação antes de mudar o banco.
3. Conferir projeto e assinatura EAS, applicationId anterior e disponibilidade de Actions. Definir destino de teste que não grave em produção.
4. Aprovar cobertura e licenças do catálogo, política para sessões simultâneas e tratamento de históricos ambíguos. Reservar aparelho para aceite.

**Próxima decisão recomendada:** iniciar a Etapa 2 pela proteção de segredos e pela autorização por exercício, com testes de isolamento antes da mudança estrutural. Não avançar para novos módulos antes do aceite da Etapa 10.

