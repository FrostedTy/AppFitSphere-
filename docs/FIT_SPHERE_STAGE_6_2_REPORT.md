# Fit Sphere Beta • Etapa 6.2

**Etapa 6.2 concluída em 17/12/2026. Infraestrutura remota aprovada para homologação. O primeiro APK depende de aprovação específica para configurar a assinatura Android da Beta e iniciar o build.**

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

O responsável apresentou o consumo mensal do workspace antes da criação. Havia 0,75 de 750 horas de instância usadas, 0 MB de 5 GB de banda, zero de 500 minutos de pipeline e 1 de 25 serviços. A margem permitiu criar a segunda instância Free. Essa leitura precede os testes e o build Docker.

A API Beta está em https://api-fitsphere-beta.onrender.com. O Render confirmou plano Free em Ohio, branch develop e auto-deploy desligado. O primeiro deploy Docker atingiu o estado live. A configuração usa raiz backend, health check /health, JWT exclusivo e credenciais do Neon Beta entregues como arquivo secreto ao contêiner. As configurações de rate limiting e CORS avaliadas na Etapa 6.1 permaneceram ativas. O estágio de homologação proíbe chave Gemini. A origem HTTPS está fixada em frontend/homologation.json e registrada no ambiente preview do projeto EAS.

### Validação HTTP remota

O ensaio com duas contas sintéticas terminou com código zero. O script verificou as respostas, a propriedade dos registros, a repetição idempotente da abertura da sessão e volume de 240 kg no histórico. Os registros sintéticos permanecem exclusivamente na Beta. As latências abaixo são amostras de uma execução, medidas pelo cliente.

| Operação | Resultado observado |
|---|---|
| Saúde, cadastro, login e renovação | Saúde 200 em 257 ms. Cadastros 201 em 4.276 e 3.405 ms. Login 200 em 2.995 ms. Renovação 200 em 293 ms |
| Catálogo e pesquisa | 356 exercícios para a conta nova, consulta 200 em 208 ms e pesquisa 200 em 180 ms |
| Ficha e semana | Criação 201 em 268 ms, ativação 200 em 197 ms, dias conferidos em 164 ms. Outra conta recebeu 404 |
| Execução e histórico | Início 221 ms, repetição 164 ms, série 191 ms e conclusão 234 ms. Histórico retornou uma única sessão em 166 ms. O histórico da segunda conta ficou vazio |
| Medidas e autenticação | Entrada inválida 400, registro e leitura 200, medidas isoladas por conta. Logout 204 e tentativa de renovação revogada 401 |
| Retomada | Após 17 minutos sem tráfego do ensaio, /health respondeu em 16.464 ms. A leitura imediatamente seguinte levou 196 ms. Ambas confirmaram homologation. O experimento mede o atraso observado e não identifica sozinho o estado interno do provedor |

Para repetir o ensaio com novas contas sintéticas, definir EXPO_PUBLIC_API_URL com a origem Beta e executar na raiz do repositório:

~~~powershell
node --experimental-strip-types backend/scripts/beta-smoke.mjs --synthetic-beta
~~~

## Expo, assinatura e decisão

O EAS confirmou a conta proprietária gabriel_leal e o projeto hipertrofia-app. O último preview consultado terminou com distribuição interna, versão 1.0.0 e versionCode 1. A consulta do pacote principal também retornou 1. A consulta específica do perfil homologation informou que ainda não existe versão remota configurada para a Beta. Confirmar o primeiro versionCode durante o build autorizado. O perfil homologation usa distribuição interna e formato APK. O identificador Beta é com.gabriel.fitsphereapp.beta e o principal é com.gabriel.fitsphereapp. A introspecção registrada na Etapa 6.1 confirmou câmera, microfone, notificações e backup desativado. SQLite, SecureStore e reconhecimento local de voz integram o projeto.

O EAS exibiu zero credenciais configuradas para o identificador principal na consulta do perfil preview. O registro histórico do build, sozinho, não identifica sua chave. A recomendação é manter o material anterior do principal e usar uma credencial dedicada à Beta, preservando o certificado nas atualizações futuras. A consulta oficial do perfil homologation mostrou “No credentials set up yet” para com.gabriel.fitsphereapp.beta. Solicitar autorização específica para configurar a chave da Beta e manter o mesmo certificado nas atualizações. Nenhuma chave foi criada ou substituída. [Assinatura com EAS](https://docs.expo.dev/app-signing/app-credentials/).

No ciclo consultado, EAS Free apresentou 0 de 15 builds Android consumidos. Conferir novamente antes da geração. O custo contratado nesta etapa foi R$ 0. O prazo de fila e as cotas futuras dependem dos provedores. [Planos Expo](https://expo.dev/pricing).

Comando reservado para autorização posterior, na pasta frontend:

~~~powershell
npx.cmd eas-cli@28.3.1 build --platform android --profile homologation --non-interactive
~~~

**Aceite.** Infraestrutura e fluxos HTTP aprovados para o primeiro ensaio Android. A geração permanece condicionada à autorização de assinatura e build. EAS ainda precisa atribuir ou confirmar o primeiro versionCode da Beta. A aplicação passou novamente pelo TypeScript, pelos 48 testes de frontend e pelas exportações Android e web com a origem real. Os 44 cenários físicos aguardam um APK assinado. Progresso histórico de 30/45 capacidades e 19/150 pontos preliminares.

**Git e preservação.** O backend validado corresponde ao código publicado em 2c56d89, seguido do relatório intermediário em ba8677c. O fechamento atualiza a origem Beta, exclui anexos locais do versionamento e registra os resultados nesta develop. A operação externa criou apenas o serviço e o banco de homologação. A main de produção foi preservada. Acompanhar o consumo compartilhado durante a homologação.
