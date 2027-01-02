# Lista para os testes finais e o lançamento

**Decisão do responsável em 01/01/2027:** seguir com o desenvolvimento e deixar para o fim, com o app totalmente desenvolvido, os testes no celular que faltam, o e-mail à Unicamp e as demais pendências burocráticas.

Até lá, nada disso impede programar. **Nada aqui está aprovado nem dispensado:** tudo continua obrigatório antes de lançar ou cobrar.

## Testes no celular

Situação: 9 de 73 cenários aprovados, 6 deles críticos. Restam 28 dos 34 críticos. O [roteiro físico](FIT_SPHERE_PHASE_1_DEVICE.md) tem todos.

- [ ] **Rodada 4:** duas contas, lembrete que não toca depois de sair, baixar dados, apagar o aparelho e excluir a conta. Ensaiada no computador. Usar conta de teste, **nunca a do responsável**.
- [ ] **Rodada 5:** lembretes, leitor de tela, letra grande e relógio.
- [ ] Código de barras com a câmera, depois de ligar a consulta.
- [ ] **Sugestão de ficha**, depois de ligar o recurso e gerar um novo APK: montar com o perfil, trocar, usar o Voltar do Android, salvar inativa, abrir no editor e ficar sem internet.
- [ ] **Sugestão de carga**, depois de ligar o recurso e gerar um novo APK: usar hoje em modo avião, salvar na ficha, desfazer, recusar, corrigir o aumento e ver a lista ao finalizar.
- [ ] **O que tenho em casa**, no próximo APK: ditar vários itens dizendo "vírgula", guardar e tirar em modo avião, fechar à força, desfazer e conferir o botão Voltar com algo digitado. Em "O que cabe agora?", ligar "Com o que tenho em casa", conferir o que foi achado e pôr um item no diário.
- [ ] **Lista de compras**, no próximo APK: ditar vários itens, marcar no carrinho e guardar em casa em modo avião, fechar à força logo depois de guardar, desfazer, enviar como texto por outro aplicativo e conferir o botão Voltar.
- [ ] **Minhas receitas**, no próximo APK: ditar ingredientes e preparo, salvar em modo avião, fechar à força no meio e continuar o rascunho, mudar porções, pôr nas compras, registrar no diário, excluir e desfazer, e conferir o botão Voltar.
- [ ] **Minha semana**, no próximo APK: planejar em modo avião, gerar as compras, refazer a conta depois de mudar a lista de casa, registrar com Comi isso, repetir a semana anterior, abrir em dois aparelhos e conferir o botão Voltar.
- [ ] **Semana**, com o mesmo recurso ligado: encaixar um treino perdido em modo avião, pular, trocar o dia, desfazer e conferir os lembretes.
- [ ] **Aprender**, em um novo APK da Beta: abrir aulas em modo avião, abrir uma fonte, usar o Voltar do Android, leitor de tela, letra grande e "Já li" com duas contas.
- [ ] **Pergunte ao Fit Sphere**, no mesmo APK: perguntar em modo avião, ditar uma pergunta, conferir a resposta sobre o próprio diário, usar o Voltar do Android e o leitor de tela.
- [ ] Mesmo treino em dois aparelhos. Precisa de um segundo celular.
- [ ] Os demais cenários pendentes do roteiro, e as funções criadas daqui em diante.

## Burocracia antes de lançar ou cobrar

- [ ] **Unicamp (NEPA):** enviar o e-mail sobre o uso da tabela TACO em um app com plano pago. A [mensagem](#mensagem-para-a-unicamp) está redigida. Se a resposta for não, trocar a fonte.
- [ ] **E-mail público do app.** Também liga a consulta de produtos por código de barras.
- [ ] **Política de privacidade:** nome do responsável, idade mínima e publicação. Há um [rascunho](FIT_SPHERE_PRIVACY_POLICY_DRAFT.md).
- [ ] **Revisão jurídica:** política, textos de autorização, envio de dados ao exterior, licença da base de produtos, regras da Anvisa ([três pontos novos](FIT_SPHERE_ASSISTANT_ACADEMY_PLAN.md#um-achado-que-vale-para-outras-etapas)) e a [geração de fichas](FIT_SPHERE_WORKOUT_GENERATION_PLAN.md) diante das regras da Educação Física.
- [ ] **Revisão de profissionais:** saúde e educação física (limitações, perguntas do check-in, [regras e fichas de exemplo](FIT_SPHERE_WORKOUT_GENERATION_SAMPLES.md) da geração de treinos, exercícios novos para casa, [carga e semana](FIT_SPHERE_TRAINING_PROGRESSION_PLAN.md#parte-4-documento-para-revisão)) e nutrição. O documento de fichas, carga e semana está pronto; falta enviar, receber o parecer e aplicar as correções antes de ligar as sugestões para o público. O [documento de nutrição](FIT_SPHERE_ADAPTIVE_NUTRITION_PLAN.md#parte-4-documento-para-nutricionista) também está pronto, e o ajuste de calorias só liga depois do parecer, com o limite de [meta muito baixa](FIT_SPHERE_ADAPTIVE_NUTRITION_PLAN.md#aviso-de-meta-muito-baixa) preenchido no código.
- [ ] **Revisão das 12 aulas:** de 1 a 5 e 10 por profissional de Educação Física; de 6 a 9 e 11 por nutricionista. Sem ela, as aulas [não aparecem no app publicado](FIT_SPHERE_ASSISTANT_ACADEMY_PLAN.md#parte-1-academy).
- [ ] **Frases sobre validade e conservação** da [lista de casa](FIT_SPHERE_SMART_FRIDGE_PLAN.md#segurança-dos-alimentos), por profissional de nutrição ou de segurança dos alimentos.
- [ ] **Respostas de segurança das perguntas:** saúde, alimentação e sofrimento, com as listas de palavras. Precisa de nutricionista e de psicólogo. O documento está pronto e não foi enviado. As listas [deixam passar frases indiretas](FIT_SPHERE_ASSISTANT_ACADEMY_PLAN.md#parte-4-documento-para-revisão), e os profissionais devem indicar quais faltam.

## Depende do responsável, sem data

- [ ] **IA de refeições:** [teste curto com 5 refeições](FIT_SPHERE_MEAL_AI_TEST.md), chave do Gemini e autorização de envio. Sem isso, o app não calcula calorias por foto ou fala. Pode ser feito antes do fim, se o responsável quiser.
- [ ] **Próximo APK.** Só com autorização própria. Antes dele, o [banco e a API da Beta](FIT_SPHERE_BETA_UPDATE_PLAN.md#próxima-atualização-beta-6), com atualização já ensaiada no computador.

## O risco desta ordem

O [plano da Fase 2](FIT_SPHERE_PHASE_2_CLOSING_PLAN.md) recomendava aprovar os cenários críticos no celular antes da Fase 3. Com esta decisão, a Fase 2 fica **com o código feito, mas não homologada**, e um erro que só apareça no aparelho pode ser descoberto mais tarde e custar mais para corrigir. Para reduzir isso, cada entrega continua com testes automáticos e ensaio no computador, e novas telas que dependam do aparelho entram nesta lista.

Se surgir suspeita de perda de dados ou de mistura entre contas, o teste no celular volta a ser prioridade.

## Mensagem para a Unicamp

**Não enviada.** Revisar e preencher os colchetes na hora do envio, sem salvar dados pessoais neste arquivo, que é público. Para `nepa@unicamp.br`, endereço que consta no [site do NEPA](https://nepa.unicamp.br/fale-com-o-nepa/); conferir se continua valendo. Guardar a resposta como comprovante.

```text
Assunto: Uso da Tabela TACO em aplicativo com plano pago

Prezada equipe do NEPA,

Meu nome é [seu nome completo] e sou responsável pelo Fit Sphere, um
aplicativo brasileiro de treino e alimentação em desenvolvimento. Ele
ainda não foi lançado e deverá ter uma versão gratuita e um plano pago.

Gostaria de usar os dados da Tabela Brasileira de Composição de Alimentos
(TACO), 4ª edição revisada e ampliada, 2011, para que as pessoas busquem
alimentos e registrem suas refeições. A publicação permite a reprodução
total ou parcial, desde que citada a fonte. Os dados já são usados na
versão de desenvolvimento, com a citação. Como a publicação não menciona
uso comercial, prefiro confirmar antes do lançamento.

1. Podemos incluir os dados da TACO em um aplicativo com plano pago,
   citando a fonte? Se for necessária autorização formal ou licença, como
   devemos solicitá-la?
2. Podemos adaptar o formato, por exemplo calculando os valores para a
   porção informada pela pessoa e guardando a tabela no celular para uso
   sem internet?
3. A citação abaixo está adequada?
   "Tabela Brasileira de Composição de Alimentos (TACO). 4. ed. rev. e
   ampl. Campinas: NEPA/UNICAMP, 2011."
4. A 4ª edição é a mais recente? Existe alguma errata que devamos seguir?

Os valores originais por 100 g serão mantidos, e os dados ausentes
aparecerão como não informados, nunca como zero. O aplicativo não dará a
entender que tem apoio ou vínculo com o NEPA ou a Unicamp.

Se este assunto for de outro setor, agradeço a indicação do contato.

Atenciosamente,
[seu nome completo]
[seu e-mail ou telefone]
```
