# Fit Sphere • Primeiro APK Android Beta

**Resultado de 17/12/2026.** O EAS concluiu uma compilação gratuita do perfil homologation. A assinatura e o manifesto do arquivo baixado passaram na verificação local. O aceite em aparelho aguarda o responsável.

| Entrega | Valor verificado |
|---|---|
| Aplicativo | Fit Sphere Beta, com.gabriel.fitsphereapp.beta, versão 1.0.0, versionCode 1 |
| Distribuição | APK interno independente, developmentClient desativado |
| Build EAS | f9117042-3bc2-426d-8e22-c43f46438129, FINISHED |
| Horário de Brasília | Criado em 17/12/2026 às 12h34, concluído às 12h47 |
| Expiração informada pelo EAS | 31/12/2026 às 12h34 de Brasília |
| Arquivo | 80.051.138 bytes, cerca de 80,05 MB |
| SHA-256 do APK | FC5609B160E73559732CCA92BCEDD99E648BBDA120CC89F6A4667D16935A9026 |
| Certificado SHA-256 | E52C37D7DA1FA6218A26F1598E485A3479569F294ABEDEA9690976A1C3C5D393 |
| Custo contratado | R$ 0. EAS Free passou de 0/15 para 1/15 builds Android no ciclo |

Distribuição interna pelo responsável pela homologação.

Cópia local em `C:\Users\gabob\Documentos\AppFitSphere-\artifacts\android-beta\Fit-Sphere-Beta-1.0.0-vc1.apk`. O QR gerado localmente a partir da URL do Expo está na mesma pasta como `instalar.png`. A pasta é ignorada pelo Git. Os endereços de instalação são distribuídos em particular.

## Origem e verificações

A develop começou limpa, sincronizada com origin/develop em dc04a11. O EAS registrou o mesmo commit. Git fsck passou. A varredura de nomes sensíveis e padrões de tokens/chaves nos arquivos versionados retornou zero ocorrências nos padrões pesquisados. A consulta autenticada confirmou a CI desse commit como concluída com sucesso. [Execução do GitHub Actions](https://github.com/FrostedTy/AppFitSphere-/actions/runs/50087429995).

As instalações por npm ci, TypeScript, Prisma Validate e Generate, os 50 testes de backend em banco isolado e os 48 de frontend passaram. Expo Doctor 21/21, compatibilidade de dependências e exportação Android aprovadas. npm audit indicou zero alertas no backend e três moderados no frontend na cadeia expo, @expo/fingerprint e minimatch. O risco identificado nas ferramentas de build continua documentado na Etapa 6.1.

O ambiente preview do projeto EAS gabriel_leal/hipertrofia-app forneceu a URL HTTPS exclusiva. O cliente exige a origem fixada e o marcador de homologação. O teste remoto confirmou saúde, cadastro, login, renovação, catálogo, fichas, semana, sessão, série, idempotência, histórico, medidas, isolamento e logout. A primeira leitura de saúde levou 17,36 s. Em consulta independente ao Neon Beta, o banco fitsphere_homologation e a role fitsphere_beta retornaram sete migrações concluídas e 356 exercícios oficiais ativos. [API Beta](https://api-fitsphere-beta.onrender.com/health).

O EAS confirmou ausência de versão remota para a Beta, inicializou o versionCode 1 e criou a nova keystore na nuvem. Usar a credencial remota desse mesmo pacote nas próximas atualizações e incrementar o versionCode. O pacote principal com.gabriel.fitsphereapp preservou sua identidade e credenciais.

O comando usado em frontend foi `npx.cmd --yes eas-cli@28.3.1 build --platform android --profile homologation --no-wait`. A consulta posterior confirmou o término. Android Build Tools 36 verificou a assinatura pelo APK Signature Scheme v2 com um signatário. O manifesto final contém a activity inicial, nome, ícone, pacote, target SDK 36 e permissões de internet, câmera, microfone e notificações. O APK inclui assets/index.android.bundle com 1.790.696 bytes e a URL real da Beta. O bundle embarcado permite abrir o aplicativo sem Metro, Expo Go ou computador ligado.

O projeto inclui tema escuro, splash com arte Fit Sphere, SQLite, SecureStore, câmera e seletor, fotos locais protegidas com AES-256-GCM, reconhecimento local de voz, cronômetros por timestamps, notificações, armazenamento persistente, fila offline e sincronização por conta. Confirmar no telefone permissões, primeira abertura, idioma pt-BR, entrega de alertas em segundo plano e recuperação de dados.

## Instalação no telefone

1. Abrir o link do APK no Android ou ler o QR local com a câmera do celular.
2. Baixar o arquivo e abrir o download. Se o Android solicitar, abrir Configurações e habilitar temporariamente **Permitir desta fonte** para o navegador ou gerenciador de arquivos utilizado.
3. Tocar em **Instalar** e abrir **Fit Sphere Beta**. Após instalar, voltar a **Instalar apps desconhecidos** nas configurações e desligar a permissão concedida à fonte.
4. Com internet, criar uma conta de homologação com dados de teste, entrar, pesquisar um exercício e abrir uma ficha. A primeira conexão pode demorar enquanto o serviço gratuito desperta.

## Homologação física

Os 44 casos originais continuam pendentes. Usar a prioridade e os campos de evidência do [checklist executável](FIT_SPHERE_PHASE_1_DEVICE.md#checklist-executável). Executar os casos P0 antes do primeiro treino real.

| Grupo | Casos do checklist |
|---|---|
| A · Instalação e autenticação | P0-1 a P0-4, P0-6 a P0-8 |
| B · Catálogo e fichas | P0-5, P1-22 a P1-28 |
| C · Execução | P0-11 e P0-12 |
| D · Cronômetros e notificações | P1-29 a P1-32 |
| E · Offline e recuperação | P0-10, P0-13 e P0-14 |
| F · Sincronização | P0-15 e P0-16 |
| G · Reconhecimento de voz | P1-33 a P1-35 |
| H · Histórico e progressão | P0-17, P1-36 a P1-38 |
| I · Body e fotografias privadas | P0-18 a P0-21, P1-39 e P1-40 |
| J · Segurança, acessibilidade e desempenho | P0-9, P1-41, P2-42 a P2-44 |

**Fechamento.** O commit documental local na develop sucede dc04a11. A main permanece em 0799581. O aplicativo e os ensaios desta etapa usaram a Beta. A homologação física e a autorização do responsável são os próximos marcos.
