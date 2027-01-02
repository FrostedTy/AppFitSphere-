# Etapa 7 • Limitações físicas, plano para aprovação

Situação em 30/12/2026: parte 1 aprovada e feita no código, ainda fora do APK. Parte 2 é proposta, sem código e sem dado coletado. Não substitui revisão jurídica nem de profissional de saúde.

## Recomendação

Fazer em duas partes:

1. **Agora, sem dado de saúde:** melhorar o bloqueio de exercícios que já existe. A pessoa diz o que não quer fazer, sem dizer o motivo.
2. **Depois, com dado de saúde:** registrar regiões do corpo com limitação, só no aparelho. Começa apenas quando um profissional habilitado tiver revisado quais exercícios envolvem cada região.

Motivo da ordem: o catálogo não informa quais articulações cada exercício exige. Sem essa revisão, o app guardaria um dado sensível sem uso real, ou daria uma falsa sensação de segurança.

## Como estava antes da parte 1

- "Bloquear", "Evitar" e "Rejeitar" ficam em Preferências de treinamento e só tiram o exercício das sugestões de troca. Não há marcação ao escolher exercícios para a ficha.
- O motivo "Desconforto" não é salvo pela API: ela devolve uma lista vazia e o app orienta procurar um profissional.
- Não foram encontradas no app exclusão de conta nem política de privacidade.
- Medidas corporais já pedem autorização na tela, mas o aceite não fica registrado.
- O cadastro não pergunta idade.

## Parte 1: bloqueio sem dado de saúde

- Bloquear ou desbloquear direto na lista de exercícios e na ficha.
- Exercício bloqueado aparece marcado, e adicioná-lo pede confirmação. Fichas existentes não mudam sozinhas.
- Não perguntar o motivo nem sugerir que seja por dor ou lesão.
- Usa os dados e as rotas atuais. Sem migração prevista.

## Parte 2: limitações, só no aparelho

### O que guardar

| Guardar | Não guardar |
| --- | --- |
| Região, de uma lista fechada: ombro, cotovelo, punho, coluna, quadril, joelho, tornozelo | Diagnóstico, laudo, remédio, CID, intensidade da dor |
| Data em que foi informada | Texto livre |
| Versão do texto aceito e data do aceite | Qualquer dedução a partir de treinos, peso ou medidas |

### Consentimento

- Tela própria, separada do cadastro, com o botão desmarcado. Recusar não limita o resto do app.
- Texto proposto: "Quero guardar minhas limitações neste aparelho para o Fit Sphere avisar quando um exercício envolver essas regiões. Elas não são enviadas à internet nem à IA. Posso apagar quando quiser."
- Uma finalidade só. Um novo uso, como sincronizar ou enviar à IA, exige novo pedido.
- Se o texto mudar, o app pergunta de novo antes de continuar usando.

### Privacidade

- Armazenamento criptografado do aparelho, separado por conta. Fora da API, dos logs, da IA e das estatísticas.
- O backup automático do Android já está desligado no app.
- Consequência: trocar de celular ou reinstalar apaga as limitações. O app avisa isso antes.

### Exclusão

- "Apagar limitações" remove tudo e retira o consentimento no mesmo toque, com confirmação e sem internet.
- Dá para remover uma região sem apagar as outras.
- Sair da conta pergunta se deve manter ou apagar.
- Depois de 6 meses, o app pergunta se a informação ainda vale. Não apaga sozinho.

### O que o app faz com isso

- Avisa: "Este exercício envolve o ombro, que você marcou." A pessoa decide.
- Nunca diz que um exercício é seguro, não prescreve, não trata e não altera a ficha sozinho.
- Dor durante o treino mantém a orientação atual: parar e procurar um profissional.

### Por que não sincronizar agora

Sincronizar exigiria também tabela separada, registro do aceite no servidor, prazo de eliminação nas cópias do banco e plano para incidentes. Há ainda um ponto técnico: cada envio deixa no servidor um resumo criptográfico permanente do conteúdo. Com tão poucas opções possíveis, esse resumo permitiria descobrir a resposta mesmo depois de apagada. Teria de ser resolvido antes.

## Base na LGPD

Conferido no [texto compilado do Planalto](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/L13709compilado.htm) em 30/12/2026.

| Artigo | Efeito neste plano |
| --- | --- |
| 8º e 11 | Consentimento específico e destacado, com prova do aceite e retirada gratuita e fácil |
| 9º | Informar finalidade, duração, responsável, contato e direitos antes do aceite |
| 14 | Cuidados próprios para crianças e adolescentes |
| 15, 16 e 18 | Acesso, correção e eliminação ao retirar o consentimento |
| 38 | A autoridade pode pedir um relatório de impacto |
| 46 e 48 | Medidas de segurança e aviso de incidentes |

## Decisões do responsável pelo projeto

1. Confirmar que a parte 2 espera a revisão profissional. A parte 1 foi aprovada em 30/12/2026.
2. Aprovar "só no aparelho" para a parte 2.
3. Definir quem é o responsável pelos dados e o contato que aparecerá no app.
4. Definir a idade mínima. Proposta: parte 2 só para maiores de 18 anos.
5. Indicar quem fará as revisões jurídica e profissional.
6. Incluir na revisão jurídica se avisar sobre exercícios por região do corpo aproxima o app das regras da Anvisa para dispositivos médicos. A dúvida surgiu no [plano da Etapa 9](FIT_SPHERE_SLEEP_PLAN.md) e ficou mais forte com o documento da Anvisa de dezembro de 2026, resumido no [plano da Etapa 15](FIT_SPHERE_ASSISTANT_ACADEMY_PLAN.md#um-achado-que-vale-para-outras-etapas).

## Aceite da parte 2

- Sem aceite, nada é gravado. Com aceite, nenhuma chamada de rede contém as regiões.
- Apagar remove o dado do armazenamento e isso continua valendo após reiniciar o app.
- Uma conta não vê as limitações de outra no mesmo aparelho.
- Ligação entre exercícios e regiões assinada por profissional habilitado. Exercício sem revisão aparece como "não avaliado", nunca como liberado.
- Teste em aparelho Android real.

## Fora deste plano, mas necessário

Exclusão de conta, política de privacidade e registro do aceite das medidas corporais valem para dados que o app já guarda. Devem ser resolvidos antes de abrir o app ao público, mesmo que a parte 2 não aconteça.
