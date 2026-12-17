# Fit Sphere • Etapa 6.1 • Preparação Android da Fase 1

**16/12/2026 · Preparação local concluída com ressalvas. Build e uso em treino real bloqueados.** A origem aprovada ainda está vazia por escolha de segurança. São necessários autorização, infraestrutura isolada, conferência da assinatura e testes físicos. Nenhum APK, serviço, deploy, pagamento, chave ou push foi realizado. Produção, pasta antiga e cronograma de 30 etapas preservados. A Etapa 7 segue fechada.

## Base, Git e publicação

A conferência inicial e o fetch de origin mostraram develop limpa em 3382af0, 33 commits locais à frente e zero atrás de origin/main. [FrostedTy/AppFitSphere-](https://github.com/FrostedTy/AppFitSphere-) era a origem, com apenas main publicada. A referência anterior continua válida para os 356 exercícios, 90 testes, 30/45 capacidades e 19/150 pontos preliminares. Preparação e roteiro não rendem pontos.

Varredura local de caminhos históricos, conteúdo dos blobs, commits e tags alcançáveis em todas as referências por padrões de chaves privadas, tokens, DSNs e atribuições longas. Antes do commit documental, 382 objetos sem árvores, nenhum caminho sensível detectado. Os candidatos em backend/.env.example, docs/autenticacao.md, docs/entrega-inicial.md e docs/teste-e2e-dispositivo.md correspondem a exemplos ou endereços locais. Nenhuma credencial real identificada. A inspeção não cobre segredos ofuscados, objetos inacessíveis, serviços externos ou credenciais de contas. Gitleaks indisponível. git check-ignore confirmou env da raiz e dos pacotes, credentials.json, keystore.properties, APK, DB e JKS. Ampliadas exclusões para arquivos locais, fotos, backups e assinatura. Repetir a análise do conteúdo efetivo antes de cada envio.

- .github/workflows/ci.yml valida pushes a develop/main e PRs que toquem backend, frontend ou workflows, além de workflow_call. Consome minutos e pode falhar. Sem publicação nesse fluxo. build-apk.yml exige disparo manual e restringe o trabalho de APK a main com preview. Não utilizá-lo para a Beta.
- render.yaml descreve hipertrofia-api, main, plano Starter e disparo automático desligado. Não aplicar esse blueprint. O serviço público api-fitsphere permanece intocado. Painéis, hooks e integrações externas não foram consultados. A configuração versionada não comprova os gatilhos reais.
- O backup remoto proposto publica toda a ancestralidade de develop e pode expor código e ativar CI ou integrações externas. Conferir visibilidade e acessos antes de pedir autorização. A cópia no GitHub não inclui arquivos ignorados, chaves ou dados locais.

## Resultados reproduzíveis

Windows, PowerShell, Node 24.21.0, npm 11.19, Expo SDK 57.0.34 e Prisma 6.12. Em cópia limpa usar npm.cmd ci por pacote. Executar scripts Prisma em backend com variáveis locais descartáveis. Abrir outra sessão sem DATABASE_URL ou DIRECT_URL para npm.cmd test. Não reutilizar um terminal de homologação para a suíte.

| Verificação local | Resultado |
|---|---|
| npm ci backend e frontend | Ambos concluídos com lockfiles |
| npm run prisma:validate e prisma:generate | Aprovados com destino local |
| npm test em backend | 49 aprovados, nenhum ignorado. PostgreSQL real efêmero em loopback, migrações em base vazia e evolução de registros legados |
| npm run typecheck e npm test em frontend | TypeScript aprovado, 48 testes aprovados, nenhum ignorado. SQLite real no Node |
| Regressões | 90 anteriores + 7 novos = 97 aprovados. Destinos Neon, marcador da API, origem HTTPS, identidade de serviço, variante, recuperação do cofre e prazo de alertas |
| npx expo-doctor@1.21.9, expo install --check, expo-modules-autolinking verify --platform android | 21/21 no Doctor, dependências alinhadas e verificação de vínculo nativo aprovada |
| expo config --type introspect --json | Base e variante Beta, esta em cópia temporária com origem sintética sem rede. Pacotes distintos, backup desativado e remoção da sobreposição solicitada na Beta |
| Guardas manuais | check-homologation.cjs sem origem e homologation.mjs check sem variáveis encerraram com código 1 conforme esperado |
| expo export --platform android e --platform web | Ambas concluídas no perfil padrão. Bundle Hermes Android de 2,2 MB. Repetir com origem homologada antes do build |
| npm audit | Backend 0, frontend 3 moderados na mesma cadeia |
| Pendências | Sem Gradle, APK, assinatura, validação de contêiner Docker, ensaio EAS remoto ou aparelho. Docker, JDK e adb indisponíveis no PATH local |

Amostras em máquina local com dados sintéticos incluem p95 de 9,76 ms em 50 leituras autenticadas sequenciais de catálogo e 41,37 ms para reler 1.500 snapshots SQLite na última execução. Os tempos excluem rede móvel, verificação remota de saúde e renderização Android.

### Dependências e segurança

Expo → @expo/fingerprint 0.20.17 → minimatch 10.2.6. Os três avisos refletem dependência e propagação. [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) trata de consumo excessivo de recursos ao processar padrões. [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) trata de correspondência incorreta ao escapar literais. A cadeia pede ^10.2.6, inclusive na consulta de fingerprint 0.22.0. A maior 10.x encontrada foi 10.2.6. A série 11 com correções fica fora dessa faixa.

A exposição identificada concentra-se em ferramentas de fingerprint, build e CI. Não há uso direto pelo aplicativo identificado. O conteúdo final do APK ainda precisa de conferência. Usar padrões e configurações de confiança, revisar alterações nas entradas do build, limitar tempo de CI e repetir a auditoria quando houver correção compatível. Nenhum downgrade, override incompatível ou audit fix forçado. O audit sozinho não certifica segurança.

## Identidade e revisão nativa

- Projeto configurado gabriel_leal/hipertrofia-app, UUID d468d26b-9a15-40d4-8f1f-53556a665cc3. Fit Sphere 1.0.0, com.gabriel.fitsphereapp, esquema fitsphere. O pacote histórico com.gabriel.hipertrofiaapp é distinto. Conta ativa, vínculo remoto, certificado e versionCode efetivo ainda precisam de consulta autorizada. [Versionamento remoto EAS](https://docs.expo.dev/build-reference/app-versions/).
- Proposta local de [variante](https://docs.expo.dev/build-reference/variants/) Fit Sphere Beta, com.gabriel.fitsphereapp.beta e fitsphere-beta. Isola dados e instalação. Preserva identificador principal e projeto existente. Aprovar a variante antes de registrar credenciais ou enviar código. development usa cliente de desenvolvimento e Metro. homologation usa ambiente EAS preview, distribuição interna, [APK independente](https://docs.expo.dev/build-reference/apk/), developmentClient e autoIncrement desligados. production gera AAB com API pública. Não selecionar preview legado, development ou production para o ensaio.
- Assinatura remota. O EAS poderá usar credencial existente se estiver associada ao identificador e certificado corretos. O novo pacote pode exigir configuração própria. Parar se surgir pedido de nova chave, substituição ou vínculo inesperado. Preservar a chave anterior e verificar SHA-256 antes de qualquer atualização. Registrar versionCode aceito e planejar incremento compatível no próximo build.
- Ícone anterior retangular e camadas duplicadas substituídos pela arte existente 1024 × 1024, fundo #0B100E, expo-system-ui e [expo-splash-screen](https://docs.expo.dev/versions/latest/sdk/splash-screen/). Conferir bordas da arte opaca, máscaras e recortes em launchers reais.
- Introspecção Beta mostrou INTERNET, VIBRATE, CAMERA, POST_NOTIFICATIONS e RECORD_AUDIO. READ_EXTERNAL_STORAGE e WRITE_EXTERNAL_STORAGE limitadas até SDK 32. SYSTEM_ALERT_WINDOW com instrução de remoção apenas na Beta. Conferir manifesto mesclado final, necessidade das permissões legadas e exclusões de backup. Plugins nativos requerem binário compatível. Expo Go não valida esse conjunto.
- expo-speech-recognition 57, plugin, módulo ExpoSpeechRecognition e consultas de serviço Android identificados. Checa disponibilidade e suporte local, solicita microfone, requer reconhecimento no aparelho em pt-BR, frase única, sem persistir áudio, limite de 15 s. Cancelamento, segundo plano, correção manual e confirmação antes de aplicar. Modelo de idioma, serviço instalado, ruído e áudio real pendentes. Parser aprovado não comprova captura.
- [Notificações locais](https://docs.expo.dev/versions/latest/sdk/notifications/) com opt-in e canais silencioso/sonoro. Agenda por data, cancela o identificador anterior fit-sphere-rest, recompõe alerta futuro ao abrir ou resolver conflito e cancela sem sessão autenticada. Timestamps persistidos permitem recalcular o descanso. Medir deriva de relógio, bloqueio e reinício. [Restrições do Android](https://developer.android.com/develop/background-work/services/alarms/schedule), Doze, bateria, parada forçada e revogação podem atrasar ou impedir entrega. Sem promessa de alarme exato ou processo contínuo.
- SQLite nativo com WAL e synchronous FULL, chaves por conta, fila local, revisão, idempotência, retentativa e arquivo de conflito antes de aceitar a versão remota. Credenciais no SecureStore nativo. Histórico e catálogo offline dependem de cache prévio. SQLite não tem criptografia integral nesta etapa. Conferir expiração, reconexão, fechamento e dois aparelhos.
- Botões compartilhados com mínimo de 48 unidades, rolagem horizontal no gráfico, marca de seleção além da cor, valores textuais, seleção acessível no calendário e anúncio de escuta. Pendente verificar grade estreita, contraste em estados desabilitados, foco, ampliação e TalkBack.

### Fotos privadas

Chave AES-256 gerada pelo módulo nativo para cada foto, nonce aleatório de 12 bytes e tag GCM de 16 bytes. Uma gravação por chave reduz risco de reutilização. Identificador de conta e foto autenticado como dado adicional. Sem chave fixa. Arquivo cifrado em Paths.document, releitura e autenticação após escrita. Chave separada no [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/), opção WHEN_UNLOCKED_THIS_DEVICE_ONLY com garantias dependentes da plataforma. Não exige biometria. Novo diário SQLite por conta retoma exclusões e remove gravações sem índice ao abrir a lista. O teste usa interrupções simuladas com SQLite real. A prova de integridade local com WebCrypto não certifica a implementação nativa.

[Seletor e câmera](https://docs.expo.dev/versions/latest/sdk/imagepicker/) sem solicitação de EXIF, reprocessamento JPEG até 1.440 px, exclusão dos temporários conhecidos no cache em finally. O original da galeria fica fora do controle do app. Queda durante a captura, caches do SO, memória, capturas de tela e tela de recentes merecem inspeção. Ocultar prévia em segundo plano não garante proteção contra captura. A exclusão remove chave e arquivo sem garantia de apagamento físico em flash. Logout preserva o cofre do dono, sem mostrá-lo na outra conta. allowBackup=false e plugin SecureStore exigem teste de restauração e transferência entre aparelhos. Desinstalação, perda do telefone ou da chave podem tornar fotos irrecuperáveis. Sem backup em nuvem ou envio ao backend/IA. A Beta também recusa envio de FormData.

## Ambientes e custos

| Opção | Benefício | Limite e condição de uso |
|---|---|---|
| Desenvolvimento local | Node, PostgreSQL exclusivo e cliente de desenvolvimento. Sem custo de serviço adicional | Emulador usa 10.0.2.2. Telefone requer IP da máquina em rede confiável, firewall restrito e configuração própria. Não publicar a porta. Para uma homologação local posterior exigir HTTPS confiável, API e banco dedicados e revisão explícita das travas do perfil. A Beta atual recusa LAN e HTTP |
| Homologação remota, preferida | HTTPS em Render dedicado e Neon vazio separado, acessível fora de casa | Exige autorização, cotas disponíveis, revisão de logs, credenciais independentes e verificação de isolamento. Caso haja risco à produção, suspender preparação externa e reavaliar alternativa local |
| Produção | Identificador e serviço atuais preservados | Sem testes, importação, cópia de dados, credenciais compartilhadas ou alterações |

Custo contratado nesta preparação de R$ 0. Meta remota de R$ 0 condicionada às franquias reais. Nenhuma assinatura prevista dentro delas. Rever os painéis e condições no dia da autorização.

- [Render Free](https://render.com/docs/free) divulga 750 horas de instância por workspace por mês. Se compartilhadas, o esgotamento pode suspender inclusive a produção gratuita. Verificar também tráfego e minutos de build. Após 15 min ociosos o serviço pode dormir e levar cerca de um minuto para voltar. Não usar keep-alive. Prever esperas e retomada da fila.
- [Neon Free](https://neon.com/pricing) anuncia 100 projetos, 100 CU-h mensais, 1 GB de armazenamento e 5 GB de saída por projeto. Preferir novo projeto vazio com recursos independentes. Branch apenas a partir de base comprovadamente vazia e isolada, com usuário exclusivo e controle das cotas compartilhadas. Nunca derivar de produção com dados pessoais.
- [Expo Free](https://expo.dev/pricing) anuncia 15 builds Android e 15 iOS, fila de baixa prioridade. Verificar saldo mensal, limite de duração, acesso ao artefato e retenção. Se houver custo, parar e solicitar aprovação específica. Adiar até renovação ou limitar-se à bancada local.

## Plano operacional

**Somente para execução futura autorizada.** Parar a cada falha, divergência ou cobrança. Não colar segredos em terminal com histórico, documentos ou chat. Usar sessão exclusiva e injeção segura de variáveis. Cada autorização vale apenas para a operação indicada.

1. **Confirmar referência e gatilhos.** Conferir visibilidade do GitHub, integrações, Actions, deploy hooks, branches e consumo dos planos com autorização de consulta. Validar árvore limpa e ausência de divergências. Não fazer merge ou force push.

~~~powershell
git status -sb
git fetch origin
git rev-list --left-right --count origin/main...HEAD
git ls-remote --heads origin develop
git rev-parse HEAD
~~~

2. **Backup remoto após autorização explícita de publicação.** Se develop já existir, comparar primeiro e interromper se houver divergência. Enviar exclusivamente develop. Comparar o hash publicado com o aprovado, aguardar CI e conferir ausência de deploy.

~~~powershell
git push --set-upstream origin develop
git ls-remote --heads origin develop
~~~

3. **Provisionar Neon somente após aprovação.** Criar projeto vazio e registrar de forma privada o ID e host direto verificados por segunda conferência. Criar role exclusiva fitsphere_beta e banco fitsphere_homologation com essa proprietária. Não importar dumps. Verificar banco vazio e permissões, preparar recuperação antes de migrações. Em sessão separada configurar FIT_SPHERE_ENV=homologation, NODE_ENV=production, HOMOLOGATION_DB_HOST com host direto ep-…neon.tech, DIRECT_URL direta e DATABASE_URL com host -pooler equivalente, porta 5432, sslmode=require e credenciais próprias. Sem CORS_ORIGIN, GEMINI_API_KEY ou mock. O validador verifica formato e coerência, mas uma configuração que indique o projeto errado de forma coerente exige detecção humana.

4. **Migrar e importar após aprovação de escrita exclusiva em homologação.** Na pasta backend local da referência aprovada, sem arquivo de produção ou variáveis herdadas. Rever SQL das sete migrações. A última relaxa nulabilidade do peso e troca dois índices dentro da transação. Sem reset, drop de tabelas ou migrate dev. Executar linha por linha e parar se o código de saída for diferente de zero.

~~~powershell
npm.cmd ci
node scripts/homologation.mjs check
npm.cmd run prisma:validate
npm.cmd run prisma:generate
node scripts/homologation.mjs deploy
node scripts/homologation.mjs status
node scripts/homologation.mjs inspect
~~~

Em base nova exigir total 356, insert 356, update e archived zero. Se já importada, conferir origem e versão antes de prosseguir. O script usa o importador transacional original com trava e conexão direta. O comando catalog:import continua exclusivo de testes locais.

~~~powershell
node scripts/homologation.mjs apply
node scripts/homologation.mjs inspect
~~~

Exigir unchanged 356 e insert, update e archived zero. Encerrar a sessão de administração. Falha de migração exige análise isolada antes de nova tentativa.

5. **Criar e implantar serviço separado somente com autorização para ambos.** A criação pode iniciar a primeira implantação. Selecionar plano Free confirmado, referência develop no hash aprovado, raiz backend, Docker, contexto ponto, ./Dockerfile e /health. [Desligar deploy automático](https://render.com/docs/deploys). Não conectar ao serviço api-fitsphere. Imagem Node 22 bookworm-slim com OpenSSL e certificados explícitos para Prisma nas duas fases, usuário node, npm start e nenhuma migração no boot. Usar as variáveis exclusivas da etapa 3 do plano e JWT_SECRET aleatório independente com ao menos 32 caracteres no cofre do servidor. PORT fornecida pelo Render. Não compartilhar grupos de variáveis. Limitar privilégios e acesso aos logs.

6. **Validar isolamento antes de fornecer tokens.** Confirmar origem final HTTPS sem redirecionamentos, DNS e certificado. A API exige configuração coerente quando marcada como homologação. Verificar resposta pelo endereço aprovado, sem incluir credenciais.

~~~powershell
curl.exe --fail --silent --show-error --max-time 120 "$env:EXPO_PUBLIC_API_URL/health"
~~~

Exigir HTTP 200, status ok, service hypertrophy-app-backend e environment homologation. Saúde é indicador do processo. Confirmar banco por consulta autenticada do catálogo, duas contas descartáveis e isolamento de registros com autorização para testes. Conferir ausência de segredos, conteúdo de corpos e dados pessoais em logs. CORS vazio admite cliente nativo sem Origin e rejeita origens web. Helmet, no-store em /api, proxy de um salto e limites por IP de 300/min em /api, 10/15 min em cadastro/login e 60/min em refresh/logout. Conferir IP real atrás do proxy. Limites em memória não são globais após reinício. O serviço público pode receber cadastros externos. Restringir exposição e monitorar consumo.

7. **Fixar a origem pública revisada.** Em frontend/homologation.json trocar approvedOrigin de null somente pelo endereço exato HTTPS do subdomínio dedicado onrender.com, sem barra final, credenciais, porta ou caminho. Revisar e testar essa alteração em novo commit. Nova publicação exige autorização própria. O cliente Beta exige igualdade, recusa o endereço público conhecido e consulta /health sem token antes de cada operação. Essa verificação acrescenta uma ida à rede e compartilha timeout de 120 s com a operação. Confirmar comportamento de redirects em Android. Esse marcador não autentica o banco. Nunca inserir segredos em EXPO_PUBLIC_*.

8. **Revisar EAS e assinatura com autorização.** Na pasta frontend, conferir conta e projeto antes de qualquer alteração. Avaliar impacto no ambiente preview existente. Com autorização, configurar EXPO_PUBLIC_API_URL no [ambiente EAS preview](https://docs.expo.dev/eas/environment-variables/) e localmente com a mesma origem pública. Evitar variáveis de estágio conflitantes. O perfil injeta EXPO_PUBLIC_STAGE=homologation. Conferir credenciais remotas por pacote e versão sem criar ou substituir chaves.

~~~powershell
npx.cmd eas-cli@28.3.1 whoami
npx.cmd eas-cli@28.3.1 project:info
npx.cmd eas-cli@28.3.1 env:exec preview 'node scripts/check-homologation.cjs' --non-interactive
$env:EXPO_PUBLIC_STAGE = 'homologation'
node scripts/check-homologation.cjs
npx.cmd expo config --type introspect --json
~~~

Repetir validações locais em sessões limpas, inclusive exportações da variante aprovada. Conferir arquivo de upload e [exclusões de arquivos](https://docs.expo.dev/build-reference/easignore/), inclusive raiz do monorepo. Sem credenciais, dumps, cache ou imagens privadas. Registrar commit, package, versionCode, assinatura esperada, responsáveis e cotas.

9. **Somente após autorização específica de envio ao EAS e geração do APK**, com assinatura já configurada, usar o comando a seguir. Não aceitar geração automática de chaves ou custos. Restringir acesso ao link de distribuição interna.

~~~powershell
npx.cmd eas-cli@28.3.1 build --platform android --profile homologation --non-interactive
~~~

10. **Validar artefato e instalar apenas no dispositivo autorizado.** Baixar pelo build ID conferido e guardar em local privado com hash, certificado e versão. Validar manifesto e ausência de permissões inesperadas antes da instalação.

~~~powershell
Get-FileHash -Algorithm SHA256 .\fitsphere-beta.apk
apksigner verify --print-certs .\fitsphere-beta.apk
apkanalyzer manifest print .\fitsphere-beta.apk
adb devices
adb -s SERIAL_DE_TESTE install .\fitsphere-beta.apk
~~~

11. **Aplicar o [checklist de 44 cenários](FIT_SPHERE_PHASE_1_DEVICE.md#checklist-executável)**. Todos pendentes. Priorizar P0 antes de treinos reais. Registrar testes físicos separadamente da revisão profissional e do aceite de produção, ambos pendentes.

12. **Reversão em caso de falha.** Interromper distribuição, isolar a Beta, preservar filas e evidências e revogar sessões de teste com autorização. Preferir correção compatível com mesma assinatura e versionCode superior. Não forçar downgrade. Somente desinstalar em perfil descartável com consentimento para perda de chaves, fotos e filas. Recuperar exclusivamente snapshot verificado de homologação se necessário. Não depender de APK expirado.

## Rastreabilidade e decisão

- 4d9d6a0 cobre .gitignore e, em backend, Dockerfile, scripts/homologation.mjs, src/app.js, src/config/env.js, src/config/homologation.js e test/integration.test.js.
- 4cad0d1 cobre em frontend App.tsx, app.config.js, app.json, eas.json, homologation.json, package.json, package-lock.json, scripts/check-homologation.cjs, src/components/{PlanEditor,PrivatePhotos.native,ProgressChart,Voice}.tsx, src/screens/ProgressScreen.tsx, src/services/{api.ts,target.cjs,training.ts}, src/utils/{execution,vault}.ts e test/{body,homologation}.test.mjs.
- Commit documental “Registra preparação Android e roteiro físico da Etapa 6.1” com README.md, docs/ROADMAP.md, docs/FIT_SPHERE_PHASE_1_DEVICE.md e este relatório. Antes dele, develop estava 35 à frente e zero atrás de origin/main. Conferir o fechamento com git log --oneline 3382af0..HEAD e git status -sb.

**Recomendação** — aceitar a preparação local com ressalvas. Aguardar decisão sobre a variante, revisão de gatilhos e cotas e autorização específica antes de publicar develop. Não liberar build, treino real ou Etapa 7 nesta entrega.
