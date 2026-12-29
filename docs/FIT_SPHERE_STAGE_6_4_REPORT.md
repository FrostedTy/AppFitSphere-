# Fit Sphere Beta — relatório da Etapa 6.4 V3

## Parecer executivo

A revisão local permite abrir a sessão da ficha ativa a partir do Início, registrar uma série em modo foco, controlar o descanso e revisar o resultado. A principal correção em Minhas fichas separa falha transitória da confirmação de identidade da Beta. A reprodução web com dados sintéticos percorreu o fluxo até o resumo. A aceitação no Android depende de uma nova rodada física.

A base foi a branch develop no commit `090718e`, um commit à frente de origin/develop, com main em `0799581`. O APK instalado que motivou a revisão era a Beta 1.0.0, versionCode 1. A etapa utilizou o catálogo, o schema e os contratos existentes. O banco remoto e as fichas do responsável ficaram fora das operações de escrita.

## Conexão, autenticação e acesso local

A implementação anterior consultava /health antes de cada chamada protegida. Requisições concorrentes podiam realizar várias sondagens. Uma resposta HTTP transitória malsucedida podia acionar a mesma mensagem usada para identidade de ambiente incompatível. O código explica a mensagem observada em Minhas fichas. O horário, a rede e a resposta HTTP do episódio físico são desconhecidos. Isso impede atribuir o incidente especificamente à suspensão do Render, DNS, TLS ou expiração do token.

A consulta de leitura confirmou o marcador de homologação em /health. Na janela recente de até 100 mensagens consultadas no Render Beta, a busca textual não encontrou marcadores 500, 502, 503 ou 504. A janela não identifica o incidente original. Nenhum log bruto foi incluído no repositório.

O cliente compartilha uma sondagem anônima concorrente, memoriza a identidade por 30 segundos e tenta novamente uma única vez após 750 ms em falhas transitórias. Cada tentativa de confirmação tem limite de 95 segundos. Redirecionamento ou identidade divergente interrompem o acesso. As requisições privadas mantêm a origem permitida, o gerenciador de refresh e suas chaves de idempotência. A renovação só encerra a sessão por rejeição de autenticação. Rede desconectada, indisponibilidade e configuração incompatível têm mensagens distintas. O cartão mostra espera prolongada e permite atualizar. Nenhum tráfego periódico para manter o Render acordado foi adicionado.

Minhas fichas armazena a última listagem por conta e identifica a cópia local durante atualização ou erro. O estado vazio exige resposta válida. Uma lista em cache permite consultar os nomes. Para executar offline são necessários os detalhes da ficha já obtidos. O retorno da conexão dispara nova leitura. O tempo máximo combinado de duas sondagens ainda pode ser longo em redes degradadas.

## Interface, navegação e treinamento

- **Área segura e identidade.** O aplicativo e os modais de ficha, catálogo e execução usam react-native-safe-area-context. As telas internas usam contêineres comuns. A paleta central define fundo escuro, verde-limão nas ações, azul na evolução e laranja na nutrição. O cabeçalho passou a usar a esfera Fit Sphere. A varredura de App.tsx e src não encontrou a marca Hipertrofia em textos visíveis.
- **Navegação.** Início, Treinos, Nutrição, Evolução e Perfil têm abas inferiores rotuladas, indicação de seleção e estado preservado durante a troca. Perfil reúne conta, preferências, lembretes, Body, dados offline, sincronização e saída. O catálogo continua acessível para gerenciar favoritos. Android Voltar, leitor de tela e teclado permanecem no roteiro físico.
- **Treino do dia.** O cartão do Início e da central consulta a ficha ativa, respeita a data local e diferencia descanso, vários blocos, ficha ausente e sessão aberta. Um treino elegível começa com um toque. A escolha manual lista os blocos por dia, inclusive os sem agenda. A estimativa em minutos depende de execução e descanso registrados em todas as séries. Um treino concluído localmente no mesmo dia recebe ação explícita para repetir.
- **Sessões independentes.** O início utiliza o bloco selecionado e cria o snapshot com a ficha, o bloco e a versão. A retomada tem prioridade. O armazenamento verifica novamente se já existe sessão aberta antes de criar outra. O avulso aceita nome opcional e usa fluxo próprio. Trocar o treino de hoje não reorganiza a ficha.
- **Fichas e catálogo.** O editor mantém rascunhos, edição por série, aquecimento, observações, bloqueios e confirmação. As métricas avançadas da prescrição podem ser expandidas. A lista distingue falha de leitura e vazio confirmado. O catálogo também abre em modo de consulta, com busca, filtros, detalhes e favoritos, sem exigir uma sessão.
- **Execução e voz.** O modo foco destaca o exercício, a próxima prescrição e o registro de série. As demais ações, incluindo substituição e reordenação, continuam disponíveis. O editor distingue resultados realizados e metas. A voz mantém prévia do comando, confirmação e edição manual. O parser foi testado. Reconhecimento de áudio em português e microfone continuam sujeitos à validação em aparelho.
- **Descanso e sincronização.** A contagem e a barra usam o prazo persistido. Pausa, retomada, ajuste de 15 segundos e encerramento permanecem disponíveis. A sessão indica envio pendente e conflito. SQLite por conta, fila, conciliação explícita e proteção de sessão encerrada continuam sob testes de integração.
- **Evolução, Body e nutrição.** A evolução organiza os destinos em controles que podem quebrar linha. O histórico utiliza os snapshots e o resumo identifica volumes de aquecimento e de trabalho. Recordes no encerramento dependem do histórico disponível na conta. Body mantém medidas, comparações e fotografias privadas no armazenamento existente. Nutrição utiliza a paleta comum, apresenta ingestão registrada e distingue metas ausentes. As capturas utilizam uma conta sintética sem fotografias pessoais.

## Sete observações da homologação

| Observação | Conclusão e tratamento |
|---|---|
| Push A com costas e bíceps | Nome e composição são editáveis independentemente. O teste de início preserva o bloco escolhido. A origem do conteúdo da ficha real é indeterminada. |
| Pull com peito e tríceps | Mesma separação entre nome e exercícios. Sem evidência de troca de bloco nem autorização para alterar a ficha real. |
| Resumo com 1.240 kg e painel sem volume | 60 × 12 + 65 × 8 = 1.240. As duas séries informadas são aquecimentos. O resumo inclui esse total, enquanto Evolução exclui aquecimentos. O teste também adiciona uma série de trabalho e verifica o subtotal. |
| 19 restantes após encerrar | A apresentação usava o texto de sessão aberta. Após o encerramento o aplicativo mostra “19 séries não realizadas”. |
| 358 no catálogo local e 356 oficiais | A contagem local inclui exercícios acessíveis à conta. O novo rótulo explicita o escopo. A composição dos dois registros adicionais da conta real permanece desconhecida. |
| Ordem semanal | A escolha manual e o resumo usam ordem semanal. A cópia ordenada preserva a ordem manual dos blocos. Dias compartilhados são contados uma vez para frequência. |
| Ficha aparecendo como divisão livre | A listagem dá prioridade ao nome da ficha no snapshot de execução. Registros antigos sem essa informação permanecem sem atribuição inferida. |

## Verificações e desempenho

| Verificação | Resultado local |
|---|---|
| npm ci | Frontend e backend instalados pelos lockfiles. Um bloqueio transitório da DLL Prisma no Windows foi superado. A instalação final no checkout passou. |
| TypeScript e Prisma | Typecheck, Validate e Generate passaram. Nenhuma nova migração de produto. A integração exercitou migrações em PostgreSQL temporário. |
| Testes | 54 do frontend e 50 do backend, 104 aprovados, incluindo os 98 anteriores. Casos novos cobrem sondagem compartilhada, cold start simulado, identidade, timeout, recuperação, calendário de lançamento, snapshot manual, português e critérios de volume. |
| Expo | Doctor 21/21 e verificação de compatibilidade aprovados. Exportações JavaScript Android e web concluídas. |
| Interface | Prévia local Edge com conta e API sintéticas. Login em 390 × 844 e 360 × 740. Fluxo da ficha, edição, execução, registro, descanso e resumo capturados. |
| Git e segredos | git fsck de conectividade executado. Verificação do diff, padrões de segredo no conteúdo preparado e exclusões para arquivos de ambiente e credenciais. O teste por padrões tem cobertura limitada. |
| Desempenho | Três percursos por revisão em Edge local mediram 107, 133 e 115 ms antes e 87, 101 e 101 ms depois até loadEventEnd. As medianas foram 115 e 101 ms. A amostra pequena e o cache do sistema impedem concluir ganho de desempenho no aplicativo. O teste de concorrência comprova uma única sondagem para várias leituras simultâneas. Bateria, memória nativa, quadros e latência durante um treino longo dependem de medição física. |

A auditoria do lockfile do frontend retornou 14 entradas, 2 moderadas e 12 altas, propagadas principalmente pelas ferramentas Expo, minimatch, plist, simple-plist e xcode. O backend retornou zero entradas. As versões corrigidas nas linhas principais são minimatch 11.0.8 para os dois avisos e plist 5.0.1 para a recursão do parser binário. Não foi demonstrado um caminho desses parsers a partir das entradas de treino do usuário no APK. O ambiente de build permanece relevante. Para uma atualização, validar a cadeia suportada do Expo, os plugins nativos e as duas exportações. Nenhuma correção forçada foi aplicada. [Minimatch e padrões](https://github.com/advisories/GHSA-g3hv-75wg-m249) · [Minimatch e escape](https://github.com/advisories/GHSA-c859-jr93-m5j4) · [Parser plist](https://github.com/advisories/GHSA-rwwr-mcmf-whxp)

## Matriz de qualidade

Avaliação de engenharia local, em escala de 0 a 10. As notas expressam julgamento sobre as evidências abaixo. A homologação física e a avaliação profissional continuam pendentes em todos os critérios aplicáveis.

| Critério | Nota local | Evidência e limite |
|---|---:|---|
| Identidade visual | 8 | Marca consistente nas capturas. Ícone no launcher pendente. |
| Hierarquia | 8 | O treino aparece acima da nutrição na tela inicial. |
| Consistência | 7 | Tokens e componentes compartilhados. Ainda há telas de estilos anteriores. |
| Navegação | 8 | Cinco destinos percorridos em prévia. Voltar físico pendente. |
| Facilidade de uso | 7 | Percurso com uma ficha sintética. Estudo com usuários pendente. |
| Inicialização | 8 | Um toque, descanso, escolha manual, sessão existente e snapshot. |
| Execução | 8 | Série, descanso e resumo percorridos. Uso com uma mão pendente. |
| Responsividade | 7 | Capturas em duas dimensões. Recortes e teclado nativos pendentes. |
| Acessibilidade | 6 | Rótulos e seleção disponíveis. TalkBack e ampliação em aparelho pendentes. |
| Desempenho | 6 | Sondagens concorrentes consolidadas. Amostragem visual pequena. |
| Estabilidade | 8 | Suítes e exportações aprovadas. Ciclo de vida nativo pendente. |
| Segurança | 7 | Origem Beta, conta e idempotência testadas. Avisos transitivos em aberto. |
| Offline | 8 | SQLite isolado, fila e conflitos cobertos. Reconexão em rede móvel pendente. |
| Integridade | 8 | Snapshots, sessão imutável e critérios de métricas em testes. |
| Português | 8 | Correções de estado, plural e unidades verificadas. Revisão física pendente. |
| Testes | 8 | Suítes locais e capturas com dados sintéticos. Sem ensaio físico desta revisão. |

## Evidências, alterações e decisão

[Comparação das 18 telas](stage-6-4/README.md) · [Checklist de homologação atualizado](FIT_SPHERE_PHASE_1_DEVICE.md). Os 44 casos originais continuam disponíveis. Foram acrescentados 12 cenários, P0-45 a P2-56. O primeiro APK forneceu os relatos de conexão, sobreposição e inconsistências. O resultado dos 12 novos cenários continua pendente até instalação da revisão em aparelho.

Arquivos principais: App.tsx, package.json e lockfile do frontend, tsconfig, tema, serviços de API, saúde Beta, treino e lembretes, utilitários de planejamento, início, execução, volume, análise e lembretes, componentes TrainToday, PlanEditor, ExerciseCatalog e Execution, telas de Início, Treinos, Nutrição, Evolução, Body e Lembretes, testes beta-health e launch. As capturas e o checklist acompanham o relatório. Os commits locais de implementação são `42ad519` (confirmação Beta), `245373d` (treino e navegação) e `c96973b` (resumo e métricas). O commit documental seguinte reúne relatório, checklist e capturas. A sequência parte de `090718e` e permanece exclusivamente na develop local.

A metodologia original permanece em **30/45 (66,7%)** e a ampliada em **19/150 pontos preliminares**. O cronograma mantém as 30 etapas. A recomendação é submeter esta revisão à autorização do responsável para um segundo APK interno, com o risco das dependências documentado. O aceite físico permanece em aberto. Não houve push, deploy, build EAS, intervenção em produção ou avanço à Etapa 7.
