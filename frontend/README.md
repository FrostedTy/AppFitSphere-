# Frontend — Expo React Native

App móvel em Expo + TypeScript, com Login/Registro e rastreamento alimentar por foto ou texto usando a API Gemini do backend.

## Executar

```bash
cd frontend
cp .env.example .env
npm ci
npx expo start
```

Para rodar o preview web, use `npx expo start --web`.

Defina `EXPO_PUBLIC_API_URL` conforme o ambiente: simulador iOS usa `http://localhost:3333`, emulador Android usa `http://10.0.2.2:3333`; em dispositivo físico, configure o IP local do computador. O backend deve estar ativo e acessível pela rede.

## Catálogo da Etapa 3

Na gestão de treinos, abra uma sessão editável e adicione exercícios. Busque nomes em português ou inglês, combine filtros, toque na estrela para favoritar e no nome para ver detalhes. A seleção mantém a ordem entre páginas e aceita até 30 itens por envio. Em exercícios personalizados, abra os detalhes para editar ou arquivar. Os favoritos persistem por conta na API. Uma troca de conta descarta filtros, seleção e páginas locais.

Use a API local migrada com o catálogo importado em ambiente isolado. Veja o [relatório](../docs/FIT_SPHERE_STAGE_3_REPORT.md) e o [cronograma](../docs/ROADMAP.md).

## Fluxo atual

A tela alterna entre Login e Registro, valida os campos, mostra mensagens de erro/carregamento e chama `POST /api/v1/auth/login` ou `/register`. O par de tokens e o identificador de renovação são salvos com `expo-secure-store` em iOS e Android. No browser, fica somente em memória, sem ser gravado no `localStorage`. Na inicialização, o app tenta restaurar a sessão via `GET /api/v1/auth/me`; no logout, descarta a sessão local e solicita revogação ao servidor. Falhas transitórias permitem nova tentativa. JWT antigos sem sessão exigem novo login.

Após autenticar, o Dashboard é a tela inicial. O resumo calórico e os macros usam `GET /api/v1/nutrition/history` para o dia e fuso local e comparam com as metas existentes no perfil. O gráfico usa somente medições persistidas em `GET /api/v1/progress/body-weight`; registre uma pesagem em quilogramas no próprio painel. Quando não há registros, o gráfico fica em estado vazio (sem valores de exemplo).

Depois de autenticar, toque em **Registrar uma refeição** para abrir a tela alimentar. Ela recebe texto livre ou uma imagem da câmera/galeria; quando há imagem, envia `multipart/form-data` com o campo `image`, opcionalmente `description`, e o Bearer JWT a `POST /api/v1/nutrition/analyze`. Sem imagem, envia JSON `{ "description": "..." }`. Depois da resposta validada da IA, o backend persiste a refeição e devolve o registro criado. A tela atualiza `GET /api/v1/nutrition/history` com a data e o fuso do dispositivo e mostra totais de calorias/macros e refeições do dia. O app não envia credenciais Gemini; a chave fica no backend.

Para testes físicos sem chamada ao Gemini, o backend suporta uma fixture determinística habilitada apenas com `NODE_ENV=test`, `NUTRITION_AI_MODE=mock` e banco cujo nome contenha `test` ou `e2e`. O resultado é identificado como simulado no app e na descrição salva. Veja [../docs/teste-e2e-dispositivo.md](../docs/teste-e2e-dispositivo.md); a estimativa fixa não deve ser usada como informação nutricional real.

O atalho **Gestão de treinos e séries** permite criar treinos avulsos com divisões, adicionar exercícios do catálogo (ou cadastrar um exercício novo), iniciar/finalizar uma sessão, registrar séries com carga, repetições e descanso, marcar séries concluídas e consultar a progressão de carga por exercício. Todas as chamadas usam a sessão Bearer JWT e os endpoints descritos em `docs/treinos-api.md`.

No cabeçalho do Dashboard, **Lembretes** permite habilitar horários diários para café da manhã, almoço e jantar, além de escolher dias e horário semanal de treino. O app agenda notificações locais no sistema iOS/Android; as preferências ficam separadas por conta no dispositivo, sem backend, token push ou conexão após configurar. O sistema pode ajustar o momento exato de entrega conforme seus modos de foco/economia de bateria. O preview Web apenas informa que o recurso exige o app nativo; teste em um dispositivo/simulador pelo Expo Go, ou recompile seu development/production build próprio após a inclusão do plugin.

Para executar em um banco vazio, crie o banco PostgreSQL e aplique a migração inicial versionada com `cd backend && npx prisma migrate dev`. Se já havia tabelas criadas manualmente ou banco usado anteriormente, faça baseline da migration em vez de tentar recriar a estrutura.

Arquivos principais: `App.tsx`, `src/screens/DashboardScreen.tsx`, `src/screens/RemindersScreen.tsx`, `src/screens/NutritionScreen.tsx`, `src/screens/WorkoutsScreen.tsx`, `src/services/reminders.ts`, `src/services/progress.ts`, `src/services/nutrition.ts`, `src/services/workouts.ts`, `src/services/api.ts`, `src/services/auth.ts` e `src/services/token-storage.ts`.


## Persistência e retomada na Etapa 5

Os blocos B e C usam SQLite no aplicativo e localStorage na prévia web. O acesso offline nativo depende de login previamente salvo no SecureStore. Sessões, filas e rascunhos usam o ID da conta. Não limpar os dados do aplicativo antes de confirmar a sincronização. O armazenamento de treino depende do isolamento e da proteção do sistema operacional. A web exige novo login após recarregar.

TypeScript aprovado. Sete testes de execução com SQLite no Node validaram retomada, perda de conexão, fila, proteção contra gravação parcial, substituição, métricas e cronômetros. O adaptador Expo ainda precisa de validação em aparelho.

O bloco D integra Treinar agora, Minhas fichas, biblioteca local e o histórico da própria conta. Toque em Preparar para uso offline enquanto houver conexão. Use Atualizar dados offline após editar uma ficha. As alternativas classificadas e a consulta remota do histórico usam a rede. A ficha de origem fica intacta. TypeScript e oito testes de execução passaram, incluindo desmarcação antes da remoção offline.

No bloco E, abra Registrar série e Comando por voz. A captura exige um development build com expo-speech-recognition 57, permissão concedida no uso e reconhecimento local pt-BR disponível. Expo Go e a prévia web não comprovam essa integração. O registro manual e a conferência por texto independem do microfone. Três testes cobrem transcrições, confirmação e negação de permissão. A introspecção Expo encontrou RECORD_AUDIO e preservou o pacote Android.

## Etapa 6 • Minha evolução

Na tela inicial abra Histórico, recordes e Fit Sphere Body. Deslize as abas e períodos. O histórico guarda uma cópia de cada sessão finalizada em chave separada por conta. Atualizar requer rede. Uma falha conserva o índice anterior. O calendário usa a agenda ativa baixada. Toque em uma barra de exercício e depois em Ver registro para abrir a sessão.

No Body, registre somente os valores medidos. O app pede autorização antes de salvar e sincronizar. A fila confirma o identificador e o tipo de operação. A exclusão antes de qualquer envio cancela a inclusão. Fotos nativas são privadas, sem cópia remota. Desinstalar pode causar perda definitiva. Para uma divergência de treino, em Treinar agora consulte as duas versões e confirme se deseja arquivar os dados locais e usar os do servidor. Não existe mesclagem automática.

Blocos C–F passaram em TypeScript, 43 testes do cliente, Expo e exportações Android e web. Na web foram verificados painel, calendário, recordes, abertura de série pelo gráfico e medida sem peso. O cofre foi exercitado com criptografia no Node. A integração Expo precisa de aparelho.
