# Fit Sphere Beta • Etapa 6.2

**Situação em 17/12/2026. GitHub e Neon validados. O provisionamento do Render aguarda a verificação da franquia compartilhada. Recomendação de bloqueio do build.**

## GitHub e regressão

A etapa começou na develop limpa em 6d707fd, 36 commits à frente de origin/main. O Git Credential Manager autenticou a conta FrostedTy. A verificação de integridade passou. A varredura de caminhos e padrões nos objetos alcançáveis encontrou exemplos de configuração já revisados. Nenhuma credencial real foi identificada nesse escopo.

A develop foi publicada no [repositório público oficial](https://github.com/FrostedTy/AppFitSphere-/tree/develop). O commit 2c56d89 acrescentou o teste sintético de homologação. Os hashes publicados foram conferidos após o push. A main permaneceu em 0799581. As configurações observadas no Render vinculam produção a main com deploy por commit. A rotação do hook foi informada pelo responsável. A única execução observada para o push de código foi a [CI de validação](https://github.com/FrostedTy/AppFitSphere-/actions/runs/49954932880). Backend e frontend aprovados.

| Verificação | Resultado |
|---|---|
| Backend local | 50 testes aprovados em PostgreSQL real isolado, incluindo o novo teste sintético |
| Frontend local | 48 testes aprovados, TypeScript aprovado |
| Prisma local | Validate e Generate aprovados |
| Expo | Doctor 21/21 e dependências compatíveis |
| Exportações | Android e web concluídas |
| Auditoria | A CI passou com limiar high. Persistem como referência os três avisos moderados de minimatch registrados na Etapa 6.1 |

## Neon Beta e catálogo

O Neon CLI autenticou um perfil específico usando o cofre do sistema. A organização Free tinha um projeto antes da criação do projeto separado fitsphere-beta. Escolheu-se PostgreSQL 18 em Ohio, com compute mínimo e máximo de 0,25 CU. O banco fitsphere_homologation pertence à role exclusiva fitsphere_beta. A branch inicial tem parent_id vazio. O endereço direto e o agrupado passaram pela validação de host, role, banco e TLS. Ambos retornaram o banco e a role esperados e zero tabelas públicas antes da migração.

| Prova remota na Beta | Resultado observado |
|---|---|
| Migrações incrementais | 7 concluídas, migrate status aprovado |
| Comparação com schema Prisma | migrate diff com código 0 |
| Importação inicial | 356 inseridos, zero atualizações |
| Segunda simulação | 356 inalterados, zero inserções ou atualizações |
| Leitura pelo Prisma | 356 exercícios oficiais ativos e zero usuários após a importação |

O catálogo foi carregado a partir do repositório. A operação preservou o banco de produção. O plano Free anunciado inclui 100 projetos e, por projeto, 100 CU-h mensais, 1 GB de armazenamento e 5 GB de saída. [Limites do Neon](https://neon.com/pricing).

## Render, disponibilidade e custos

A CLI oficial 2.44.0 para Windows teve o SHA-256 conferido e autenticou o workspace. A consulta identificou api-fitsphere como serviço Free em Oregon, com branch main e auto-deploy commit. A CLI usada não forneceu o saldo mensal compartilhado. O Render publica franquia de 750 horas por workspace e suspensão dos serviços Free ao esgotá-la. Também contabiliza banda e minutos de build. [Render Free](https://render.com/docs/free).

**Ponto de retomada.** Em Billing → Monthly Included Usage do workspace, obter uso e limite de Free Instance Hours, Outbound Bandwidth e Build Pipeline Minutes. Basta informar os números. Conferir margem para a produção até o fim do ciclo e para as horas e o build da Beta. Se insuficiente, aguardar a renovação ou usar a bancada local isolada. [Painel do Render](https://dashboard.render.com/).

Com a margem confirmada, criar api-fitsphere-beta no plano Free, região Ohio, repositório oficial, develop, raiz backend, Docker e health check /health. Selecionar Auto-Deploy Off desde a criação. Usar somente URLs do projeto Beta, JWT_SECRET próprio, NODE_ENV=production, FIT_SPHERE_ENV=homologation e host direto aprovado. Manter CORS restrito ao cliente nativo, rate limiting existente e logs sem corpos, tokens ou URLs de conexão. O treinamento funciona independentemente do Gemini. As migrações e o catálogo já foram aplicados.

**URL pública da API Beta e latência remota:** pendentes da criação. O valor de approvedOrigin permanece null para impedir build com destino presumido. Fixar a origem pública real em frontend/homologation.json após verificar o serviço e o marcador de ambiente. Configurar EXPO_PUBLIC_API_URL no ambiente preview do EAS e conferir o escopo antes de salvar.

Em seguida, executar da raiz do repositório com Node compatível e a origem Beta aprovada no ambiente:

~~~powershell
node --experimental-strip-types backend/scripts/beta-smoke.mjs --synthetic-beta
~~~

O script exige a origem fixada e o marcador de saúde e registra status e latência por operação. Cria duas contas descartáveis. Verifica cadastro, login, renovação, catálogo, pesquisa, ficha, semana, isolamento, sessão, idempotência, série, conclusão, histórico, volume calculado de 240 kg, medidas, entrada inválida, logout e revogação. O teste da mesma rotina passou em loopback. A execução HTTP remota e as medições após suspensão natural e com serviço aquecido seguem pendentes. Usar uma única execução para as escritas e requisições de saúde separadas para medir o despertar após o período de inatividade.

## Expo, assinatura e decisão

O EAS confirmou a conta proprietária gabriel_leal e o projeto hipertrofia-app. O último preview consultado terminou com distribuição interna, versão 1.0.0 e versionCode 1. A consulta do pacote principal também retornou 1. O versionCode da variante Beta ainda precisa ser consultado após configurar a origem. O perfil homologation usa distribuição interna e formato APK. O identificador Beta é com.gabriel.fitsphereapp.beta e o principal é com.gabriel.fitsphereapp. A introspecção registrada na Etapa 6.1 confirmou câmera, microfone, notificações e backup desativado. SQLite, SecureStore e reconhecimento local de voz integram o projeto.

O EAS exibiu zero credenciais configuradas para o identificador principal na consulta do perfil preview. O registro histórico do build, sozinho, não identifica sua chave. A recomendação é manter o material anterior do principal e usar uma credencial dedicada à Beta, preservando o certificado nas atualizações futuras. Verificar primeiro o inventário do pacote Beta. Se necessário criar chave, requer autorização específica. Nenhuma chave foi criada ou substituída. [Assinatura com EAS](https://docs.expo.dev/app-signing/app-credentials/).

No ciclo consultado, EAS Free apresentou 0 de 15 builds Android consumidos. Conferir novamente antes da geração. O custo contratado nesta etapa foi R$ 0. O prazo de fila e as cotas futuras dependem dos provedores. [Planos Expo](https://expo.dev/pricing).

Comando reservado para autorização posterior, na pasta frontend:

~~~powershell
npx.cmd eas-cli@28.3.1 build --platform android --profile homologation --non-interactive
~~~

**Aceite.** A liberação depende do serviço Beta Free, validação HTTP remota, URL fixada e assinatura confirmada. Os 44 cenários físicos permanecem pendentes. Nenhum APK foi gerado. Progresso histórico de 30/45 capacidades (66,7%) e 19/150 pontos preliminares (12,7%). O ponto de código homologado no GitHub é 2c56d89, 37 commits à frente da main. O commit documental deste relatório sucede esse ponto na develop. A produção foi preservada e a Etapa 7 permanece fora do escopo.
