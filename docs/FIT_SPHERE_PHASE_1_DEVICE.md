# Fase 1 • Plano de homologação física

**Estado em 16/12/2026 — pendente de autorização para build.** Nenhum APK gerado ou instalado nesta etapa. Usar apenas contas, treinos, medidas e imagens de teste sem identificação pessoal. Não usar fotos reais dos participantes antes da aprovação de privacidade. O roteiro abrange as etapas 1 a 6.

## Pré-requisitos e decisão de build

- Conferidos localmente frontend/app.json, eas.json, package.json, scripts/check-preview.cjs, serviços de API e configuração Expo por introspecção. Projeto gabriel_leal/hipertrofia-app, ID d468d26b-9a15-40d4-8f1f-53556a665cc3, pacote com.gabriel.fitsphereapp, versão declarada 1.0.0, fonte de versão remota. O identificador antigo com.gabriel.hipertrofiaapp precisa ser tratado como aplicativo separado.
- EAS CLI mínimo 16. O guia do projeto fixa 28.3.1. O perfil development inclui cliente de desenvolvimento. Para validar instalação independente do Metro, usar **preview**, distribuição interna, APK, ambiente preview e credentialsSource remote. O perfil production aponta ao serviço público e produz AAB, fora do roteiro. Referências de [APK](https://docs.expo.dev/build-reference/apk/) e [configuração EAS](https://docs.expo.dev/build/eas-json/).
- Após autorização, conferir conta, projeto, impressão digital SHA-256 do certificado prévio e versionCode remoto. Preservar a keystore original. Interromper se houver pedido de substituição, divergência de assinatura ou ausência da chave esperada. Nenhuma chave deve entrar no Git, logs ou relatório. Os painéis não foram consultados ou alterados.
- Reservar aparelho ou perfil de teste sem dados reais. O pacote coincide com o de produção. Instalar por cima poderia expor estado persistente à API errada. Não usar perfil de uso pessoal. Guardar artefato anterior autorizado, hash e assinatura para reversão. O APK expirado não é uma cópia recuperável garantida.
- Exigir backend de homologação isolado acessível em HTTPS, com banco PostgreSQL de teste próprio, credenciais e segredo JWT exclusivos, migrações revisadas, 356 exercícios importados e log sem conteúdo pessoal. Verificar /health, leitura autenticada e isolamento de contas antes da instalação. Não apontar ao Render ou Neon de produção. O PostgreSQL efêmero dos testes encerra com a suíte e não constitui serviço para o telefone.
- No ambiente preview, EXPO_PUBLIC_STAGE=preview e EXPO_PUBLIC_API_URL devem identificar exatamente a API autorizada. São valores públicos. DATABASE_URL, DIRECT_URL e JWT_SECRET ficam apenas no backend isolado. Para este ensaio, não ativar envios ao Gemini. Verificar DNS e destino real além da guarda do cliente. O script bloqueia a URL conhecida de produção e URLs sem HTTPS. Nunca configurar serviço ou túnel externo sem autorização.
- Custo desta etapa em serviços contratados igual a R$ 0. Para futuro build, mirar R$ 0 somente se houver franquia livre no EAS e infraestrutura isolada já disponível. Conferir cotas, tráfego e retenção antes de aceitar a fila. Caso haja cobrança ou falte ambiente de testes, não iniciar o build.
- Módulos nativos Expo SDK 57 incluem SQLite, SecureStore, Crypto AES, FileSystem, ImagePicker, ImageManipulator, Notifications, expo-speech-recognition e dev-client no perfil de desenvolvimento. A prévia instalada precisa carregar os módulos compilados. Expo Go não substitui o ensaio.
- Introspecção mostrou CAMERA, RECORD_AUDIO, POST_NOTIFICATIONS, VIBRATE e INTERNET. Revisar também READ_EXTERNAL_STORAGE, WRITE_EXTERNAL_STORAGE e SYSTEM_ALERT_WINDOW no manifesto final, em especial necessidade e limites por versão Android. Conferir allowBackup=false e exclusões do SecureStore. Verificar seletor do sistema, negação e revogação de câmera, microfone e alertas. Instalar reconhecimento pt-BR local quando disponível, testar também serviço ausente. Validar SQLite WAL em armazenamento privado e reabertura offline.

## Procedimento futuro, somente após autorização

1. Conferir árvore limpa, hash aceito, versão do Node e lockfiles. Repetir npm ci nos dois pacotes, Prisma Validate/Generate com URL de teste, testes, TypeScript, auditoria e exportações. Revisar o conteúdo a enviar ao EAS, excluindo segredos e dados pessoais. O build remoto envia código ao EAS e precisa de autorização própria.
2. A partir de frontend, conferir identidade e ambiente. Executar os comandos abaixo apenas depois das verificações e da autorização. Ver [variáveis do EAS](https://docs.expo.dev/eas/environment-variables/).

~~~powershell
npx.cmd eas-cli@28.3.1 whoami
npx.cmd eas-cli@28.3.1 project:info
npx.cmd eas-cli@28.3.1 env:exec preview 'node scripts/check-preview.cjs' --non-interactive
npx.cmd eas-cli@28.3.1 build --platform android --profile preview
~~~

3. Baixar apenas o artefato desse build autorizado. Registrar build ID, versão, commit, SHA-256 e certificado. Conferir pacote e permissões com ferramentas Android. Em perfil vazio, instalar pelo instalador autorizado ou por USB no aparelho de teste correto.

~~~powershell
Get-FileHash -Algorithm SHA256 .\fitsphere-preview.apk
apksigner verify --print-certs .\fitsphere-preview.apk
adb devices
adb -s SERIAL_DE_TESTE install .\fitsphere-preview.apk
~~~

4. Validar primeiro o destino de rede com dados descartáveis. Interromper se tocar produção. Testar atualização com adb install -r somente em perfil de teste com assinatura compatível, versionCode permitido e dados sintéticos recuperáveis.
5. **Reversão** — interromper o ensaio, preservar pendências e evidências desidentificadas, isolar a API, revogar sessões de teste e bloquear distribuição do artefato. Preferir correção assinada com versionCode superior e compatibilidade de schema. Um downgrade pode ser recusado pelo Android. Para ensaio limpo, desinstalar apenas com autorização e após aceitar a perda de fotos, rascunhos e fila local. Reinstalar uma versão conferida. Restaurar somente um snapshot do banco de testes se necessário. Não reverter produção nem rotacionar chaves.

## Checklist executável

Todos os itens abaixo estão **pendentes**. Registrar por tentativa aparelho, Android, build, hash, responsável, data, pré-condições, resultado observado, duração, evidência sem conteúdo sensível e defeito. Testar em pelo menos um aparelho intermediário e usar um segundo para o caso de concorrência.

| Nº | Ação | Resultado esperado para marcar aprovação |
|---|---|---|
| 01 | Cadastrar A e B, autenticar e sair | Sessões próprias e saída limpa, sem conteúdo cruzado |
| 02 | Expirar acesso, reabrir e simular revogação | Renovação válida recupera conta, revogação exige login e preserva pendências |
| 03 | Conferir catálogo, acentos, filtros de grupo e equipamento, favoritos e privados | Base oficial disponível, busca coerente, preferências isoladas |
| 04 | Criar ficha, montar semana, duplicar e retomar rascunho | Dias repetem referências, edição da cópia não altera original |
| 05 | Substituir na ficha e depois de registrar série na sessão | Restrições prevalecem, troca explícita, sem transferir carga ou série |
| 06 | Iniciar por ficha e tentar toque duplo | Uma sessão local, metas sem execução automática |
| 07 | Registrar e corrigir séries de trabalho e aquecimento, RIR, RPE, assistência, tempo e distância | Campos compatíveis, pendentes excluídas, correções apenas enquanto aberto |
| 08 | Pausar sessão por 30 s, ajustar descanso e bloquear tela | Tempo total inclui pausa, ativo a exclui, diferença avaliada com relógio externo |
| 09 | Alternar permissão, canais silencioso e sonoro e encerrar antes do alarme | Uma notificação quando autorizada, sem duplicata após cancelamento, timer funciona sem permissão |
| 10 | Preparar offline, ligar modo avião e abrir novamente | Ficha e catálogo baixados acessíveis, notas e séries gravadas |
| 11 | Forçar fechamento, reiniciar aparelho e alterar hora em perfil de teste | Retomar dados e fila, sinalizar desvio quando detectável, medir erro dos relógios |
| 12 | Finalizar offline, reconectar e interromper resposta | Uma única sessão remota, confirmação remove pendência e mantém histórico |
| 13 | Dois aparelhos editam mesma sessão, um encerra primeiro | Segundo recebe conflito, compara e arquiva antes de aceitar servidor, sem alterar encerramento |
| 14 | Ditar comandos pt-BR com números, decimal, ruído e ambiguidade, online e offline | Mostrar prévia e confirmar, rejeitar ambiguidade, sem gravação permanente |
| 15 | Negar microfone, cancelar e colocar em segundo plano | Digitação continua disponível, captura encerrada e sem envio externo |
| 16 | Navegar calendário, pesquisar, filtrar datas e abrir registro | Data local e segunda-feira corretas, descanso neutro e nenhuma duplicação |
| 17 | Usar 3 séries de trabalho de 10 × 60 kg e um aquecimento de 10 × 20 kg | Volume elegível 1.800 kg, melhor série 600 kg, recorde 60 kg, aquecimento separado |
| 18 | Tocar barras, consultar histórico completo e período anterior sem base | Origem correta e valores textuais, sem percentual sobre zero nem pontos inventados |
| 19 | Registrar peso e cintura separadamente, offline, comparar e excluir | Unidades e deltas corretos, nenhum peso ausente convertido em zero, reconexão sem duplicar |
| 20 | Usar imagens de teste de objetos, câmera, galeria e posição personalizada | Consentimento, comparação offline de duas datas, arquivos cifrados e nenhum upload |
| 21 | Negar câmera, simular pouco espaço, inspecionar EXIF, cache, backup e apagar foto | Falha segura, original preservado na galeria, cópia e chave removidas, sem miniaturas acessíveis a B |
| 22 | Sair com fila pendente, entrar em B e voltar a A | Aviso, isolamento de medidas, fotos e arquivos de conflito, fila apenas de A |
| 23 | Usar TalkBack, texto ampliado, teclado e navegação por retorno | Foco e rótulos compreensíveis, controles alcançáveis, valores sem depender de cor |
| 24 | Carregar histórico sintético de 1.500 sessões e treino de 500 séries | Medir abertura, toque, memória, quadros e bateria, sem travar, encerrar ou perder dados |

Qualquer vazamento, contato com produção, corrupção, duplicação persistente ou perda não confirmada bloqueia aprovação. Registrar atrasos e erros de temporização com números e condições. Definir orçamento de desempenho com o responsável antes do ensaio. Itens sem evidência ficam pendentes. Repetir falhas após correção. O aceite da fase exige os resultados aplicáveis, revisão profissional dos critérios de treino e aprovação do responsável.
