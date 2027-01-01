# Privacidade • Plano para aprovação

Situação em 30/12/2026: as entregas 1 a 3 foram aprovadas e estão prontas só no código. A entrega 4 continua como proposta e depende das decisões do responsável. Não substitui revisão jurídica.

## Recomendação

Fazer em quatro entregas, nesta ordem, todas antes de abrir o app ao público:

1. **Excluir conta** no app e apagar os dados do aparelho.
2. **Registrar o aceite** das medidas corporais e do envio de refeições à IA.
3. **Baixar meus dados** e apagar refeições.
4. **Política de privacidade** pública e página web para pedir a exclusão.

A primeira vem antes porque é a maior lacuna e não exige migração de banco. A quarta depende de decisões do responsável, listadas no fim.

## Que dados existem hoje

| Dado | Onde fica | Observação |
| --- | --- | --- |
| Nome, e-mail e senha protegida por hash | Servidor | Não há recuperação de senha |
| Sessões de acesso | Servidor e armazenamento seguro do aparelho | |
| Fichas, treinos, séries, exercícios próprios, favoritos | Servidor e aparelho | |
| Perfil de treino e preferências | Servidor e aparelho | |
| Peso, medidas e observações | Servidor e aparelho | Tratar como dado de saúde. A tela pede autorização, mas não registra o aceite |
| Refeições: descrição, calorias e macros | Servidor | Não há rota para apagar uma refeição |
| Foto da refeição | Não é guardada pelo servidor | Segue para o Google Gemini quando a análise está ativa |
| Fotos corporais | Só no aparelho, criptografadas | Não são enviadas. O aceite não fica registrado |
| Voz | Só no aparelho | O áudio não é guardado |
| Lembretes | Só no aparelho | |
| Recibos de operações | Servidor | Resumo técnico de cada envio, sem prazo de limpeza |

Os servidores da API ficam nos Estados Unidos, no Render. A região dos bancos no Neon precisa ser conferida no painel.

## Entrega 1: excluir conta

**Como a pessoa vê**

1. Perfil → "Excluir minha conta".
2. O app lista o que será apagado e avisa que não dá para desfazer.
3. A pessoa digita a senha e confirma.
4. Ao terminar, o app apaga os dados do aparelho e volta à tela de entrada.

**Regras**

- Exige internet. Sem confirmação do servidor, nada é apagado no aparelho.
- Exclusão imediata, sem período de espera.
- Apaga tudo da conta no servidor numa única operação. Se uma parte falhar, nada é apagado.
- No aparelho: treinos, perfil, medidas, bloqueios, rascunhos, lembretes, notificações, fotos corporais e suas chaves. Só da conta excluída.
- Senha errada não apaga nada, e as tentativas são limitadas.
- Se a resposta se perder, o app orienta a tentar entrar para confirmar, em vez de afirmar que excluiu.

**Cuidado técnico:** apagar só a linha do usuário falharia para quem criou exercícios próprios ou treinou com uma ficha, porque o banco protege esses vínculos. A exclusão precisa seguir uma ordem: treinos, fichas, exercícios próprios e, por fim, a conta.

**Limites a informar**

- Outro celular com a mesma conta perde o acesso, mas a cópia local fica nele até ser apagada. Por isso, a tela de saída também terá "Apagar dados deste aparelho".
- Cópias de segurança do banco duram até o fim do prazo de retenção do Neon. Conferir esse prazo antes de escrever o texto.

**Como ficou (só no código)**

- `POST /api/v1/auth/delete` com a senha. Responde 204 ao excluir, 403 para senha errada e 429 depois de cinco tentativas em 15 minutos por conta. Não há migração de banco.
- Uma conta excluída passa a responder 401 com `ACCOUNT_DELETED`, inclusive para um acesso já vencido. Assim o app confirma a exclusão mesmo quando a resposta se perde.
- Outro aparelho da mesma conta, ao se conectar, avisa que ela foi excluída e pergunta se deve apagar a cópia local. Nada é apagado nele sem toque.
- Perfil ganhou "Sair e apagar dados deste aparelho", que avisa quando há dados não enviados.
- O arquivo local é reconstruído depois de apagar, para não sobrarem trechos em espaço livre.
- Evidência: backend 52 testes em PostgreSQL isolado, frontend 77 testes, TypeScript e exportações Android e web. Na versão web: senha errada, resposta perdida, saída com limpeza e conta excluída por outro acesso.
- Falta conferir em Android real: fotos corporais, chaves, lembretes, notificações e reinício. A API precisa ser publicada antes do APK que traz essa tela.

## Entrega 2: registro do aceite

- Guardar por finalidade: qual texto foi aceito, a versão, a data e a data de retirada. Exige uma tabela nova e migração revisada.
- Dois aceites no servidor, separados e desmarcados: **medidas corporais** e **enviar refeições à IA**.
- Fotos corporais: o aceite fica no aparelho, junto com as fotos.
- Retirar o aceite das medidas pergunta se a pessoa quer apagar as já salvas. Retirar o da IA impede novos envios.
- Quem já registrou medidas verá o pedido na próxima abertura da tela. Recusar não bloqueia treinos.
- O servidor também confere o aceite, não só a tela. Versões antigas do app continuam funcionando até o próximo APK; a data de corte será definida com o responsável.

**Como ficou (só no código)**

- Tabela `consents`, criada pela migração `20261230120000_consents`: finalidade, versão do texto, data do aceite, data de registro e data de retirada. Cada aceite é uma linha, e a retirada não apaga a prova. A exclusão da conta apaga tudo; se for preciso guardar alguma prova depois disso, a revisão jurídica deve dizer.
- Os textos de cada versão ficam em `backend/src/consents/texts.js`. Um teste exige que o app mostre exatamente o texto arquivado. Depois do lançamento, um texto não é editado: cria-se a versão seguinte, e o app pede novo aceite.
- `GET /api/v1/consents` lista os aceites ativos. `PUT /api/v1/consents` registra aceite ou retirada, com `Idempotency-Key`.
- Medidas: aceite e retirada funcionam sem internet e seguem na mesma fila das medidas, na ordem em que foram feitos. Ao retirar, a pessoa escolhe apagar ou manter as medidas salvas. Ver e excluir continuam liberados sem aceite.
- Se a autorização foi retirada em outro aparelho, a medida feita sem internet espera uma nova decisão ou pode ser excluída. Um aceite antigo que chega atrasado não desfaz uma retirada mais recente.
- IA de refeições: o botão de análise só libera depois do aceite, e o servidor confere antes de receber a foto.
- Fotos corporais: o aceite fica no aparelho, com data. Retirar apaga as fotos guardadas no app.
- Versões antigas do app não têm como pedir o aceite. Com `CONSENT_REQUIRED=false`, o padrão, o servidor só recusa quem retirou a autorização. Ligar essa opção faz o servidor recusar também quem nunca aceitou. **Ligar antes de abrir o app ao público**, depois que as Betas 1 a 4 saírem de uso.
- Publicação: aplicar a migração antes da API nova, e a API antes do APK.
- Evidência: backend 55 testes em PostgreSQL isolado, frontend 80 testes, TypeScript e exportações Android e web. Na versão web: aceite e medida sem servidor, envio posterior, retirada com exclusão e bloqueio da análise. Fotos e reinício faltam em Android real.
- Os textos precisam de revisão jurídica antes do lançamento.
- **Falha encontrada depois e corrigida no código:** "Registrar pesagem", na tela inicial, gravava o peso sem mostrar o pedido de autorização. Detalhes na entrega 0 do [plano de nutrição](FIT_SPHERE_NUTRITION_PLAN.md).

## Entrega 3: baixar e apagar

- "Baixar meus dados": um arquivo com tudo o que o servidor guarda da conta, em formato aberto. Fotos corporais ficam de fora, com aviso, porque só existem no aparelho.
- Apagar uma refeição do histórico.
- Limpar recibos de operações antigos. O prazo precisa ser maior que o tempo em que um celular pode ficar offline, para não duplicar treinos.

**Como ficou (só no código)**

- Perfil → "Baixar meus dados" gera um arquivo JSON. No Android, a pessoa escolhe a pasta na tela do sistema, sem nova permissão nem biblioteca.
- `GET /api/v1/auth/export` reúne conta, perfil e preferências, autorizações com o texto aceito, medidas, refeições, metas, água, exercícios próprios, favoritos, fichas, ajustes de carga, trocas de dia, treinos e acessos. Senha e chaves de acesso ficam de fora. Os registros técnicos de envio entram só como quantidade. São até dez pedidos em 15 minutos por conta.
- Um teste falha se uma nova tabela ligada à conta não for acrescentada ao arquivo.
- O app tenta enviar o que está pendente antes de gerar o arquivo e avisa se algo ficou de fora.
- `DELETE /api/v1/nutrition/meals/:id` apaga uma refeição, com confirmação na tela e exige conexão. O total do dia é recalculado.
- Os recibos de operações com mais de 180 dias são apagados quando a pessoa entra na conta. Quem nunca volta a entrar mantém os seus até excluir a conta. Um celular que passe mais de 180 dias sem enviar pode receber um aviso de conflito em vez da confirmação.
- Sem migração de banco.
- Evidência: backend 57 testes em PostgreSQL isolado, frontend 80 testes, TypeScript e exportações Android e web. Na versão web: geração do arquivo, falha de conexão ao excluir e nova tentativa. Falta conferir em Android real a escolha da pasta e a gravação.

## Entrega 4: política e página web

A política precisa dizer, em linguagem simples: quem é o responsável, contato, dados coletados, finalidade, onde ficam, com quem são compartilhados (Render, Neon e Google), por quanto tempo, como apagar e quais são os direitos.

- Link no cadastro, no Perfil e na loja.
- Página para pedir a exclusão sem o app instalado, com e-mail e senha.
- Quem esqueceu a senha usa o contato do responsável, que confirma a identidade antes de apagar.
- As páginas podem ficar na própria API, sem contratar outro serviço.

**Situação:** há um [rascunho da política](FIT_SPHERE_PRIVACY_POLICY_DRAFT.md), com lacunas para o responsável e perguntas para a revisão jurídica. Nada foi publicado, e a página web não existe.

Ao escrever o rascunho, a leitura do código mostrou que a foto da refeição pode levar ao servidor e ao Google os metadados da imagem original, como data, modelo do aparelho e localização. As fotos corporais não saem do aparelho.

**Correção (só no código):** o app recria a imagem antes de mostrá-la e enviá-la, sem os dados da câmera, e usa sempre o mesmo nome de arquivo. Se não conseguir, avisa e não envia. Na versão web, uma foto de teste com modelo e localização chegou ao envio sem eles e na orientação correta. Falta conferir em Android real. Versões já instaladas não têm a correção.

## Atenção: IA de refeições

Os [termos da API Gemini](https://aistudio.google.com/docs/terms), em vigor desde 23/03/2026 e conferidos em 30/12/2026, trazem três pontos que afetam o app:

- O app que usa a API não pode ser direcionado a menores de 18 anos nem ser acessível a eles.
- Na cota gratuita, o Google pode usar o conteúdo enviado para melhorar produtos, com possível leitura por revisores humanos. Os termos pedem para não enviar informações pessoais ou sensíveis nessa cota.
- Não é permitido usar a API para orientação médica.

O app já pede ao Gemini que não armazene a conversa, mas isso não muda as regras da cota gratuita. Recomendação: antes do lançamento, usar a cota paga ou deixar a análise por IA desligada. A Beta já funciona sem ela. Falta conferir qual cota a produção usa.

## Outras regras conferidas

- **Google Play:** app que permite criar conta precisa oferecer exclusão dentro do app e também por um link na web ([regra oficial](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)).
- **LGPD:** consentimento específico para dados de saúde, prova do aceite, retirada fácil, acesso e eliminação. Os artigos estão no [plano de limitações](FIT_SPHERE_LIMITATIONS_PLAN.md). O envio de dados ao exterior precisa de análise jurídica.

## Decisões do responsável pelo projeto

1. Aprovar a ordem das quatro entregas.
2. Exclusão imediata, como proposto, ou com alguns dias para desistir.
3. Idade mínima. Proposta: 18 anos, por causa dos termos do Gemini.
4. Nome do responsável e e-mail de contato públicos. Sugestão: criar um e-mail só para o app.
5. IA de refeições: cota paga ou desligada no lançamento.
6. Quem fará a revisão jurídica.

As entregas 1 e 3 não dependem das decisões 3 a 6.

## Aceite

- Excluir uma conta com fichas, treinos, exercícios próprios, medidas e refeições não deixa linhas dela no banco e não altera outra conta.
- Senha errada, falta de internet e falha no meio não apagam nada.
- Depois da exclusão, sessões antigas são recusadas e o mesmo e-mail pode criar uma conta nova e vazia.
- Fotos, chaves, lembretes e dados locais da conta somem do aparelho e continuam ausentes após reiniciar.
- Medida ou refeição sem aceite é recusada pelo servidor.
- Teste com banco isolado e em Android real.
