# Etapa 12 • Plano da geração de treinos

Situação em 01/01/2027: **proposta, aguardando aprovação do responsável.** Nenhum código mudou. Não substitui a revisão de um profissional de Educação Física nem a revisão jurídica.

## Resumo

O app monta uma **ficha sugerida** a partir do perfil: objetivo, experiência, dias, tempo e equipamentos. Ela abre como rascunho no editor que já existe. A pessoa vê o motivo de cada escolha, muda o que quiser e só então salva.

**Recomendo começar por regras, sem IA.** As regras são gratuitas, explicáveis e testáveis, dão sempre o mesmo resultado para as mesmas respostas e não enviam dados a ninguém. A IA entra depois, como opção, e sempre limitada por essas regras.

## O que já existe

| Peça | Situação |
| --- | --- |
| Perfil de treino | Objetivo, experiência, dias, minutos, locais e equipamentos |
| Catálogo | 356 exercícios com músculo, padrão de movimento, equipamento e dificuldade |
| Bloqueios e preferências | Bloqueado, rejeitado, evitar e favorito, por conta |
| Editor de fichas | Recebe um rascunho, mostra séries por músculo e compara com o tempo do perfil |
| Salvar ficha | O servidor já confere exercícios, dias e limites. Não precisa de migração |

## O que falta no catálogo

Contei os exercícios que um iniciante poderia receber, sem saltos, mobilidade e aquecimento:

| Equipamento | Peito | Costas | Ombros | Agachar e afundo | Posterior de coxa |
| --- | ---: | ---: | ---: | ---: | ---: |
| Só peso corporal | 2 | **0** | **0** | 2 | **0** |
| Elástico | 2 | **0** | 4 | 2 | 1 |
| Halteres | 2 | 1 | 8 | 6 | 1 |
| Halteres e banco | 5 | 2 | 10 | 6 | 1 |
| Academia comum | 19 | 17 | 26 | 12 | 5 |

Duas conclusões:

1. **Em casa, a ficha sairia incompleta.** Falta, por exemplo, remada com elástico.
2. **A dificuldade do catálogo não basta.** A barra fixa está como "Iniciante", mas muitos iniciantes não fazem uma repetição. O gerador não pode confiar só nesse campo.

Por isso, a primeira parte é escolher uma **lista própria do gerador**, com cerca de 80 a 100 exercícios conferidos, e acrescentar os que faltam para casa. O resto do catálogo continua disponível para escolha manual.

## Como vai funcionar

1. Em Treinos, a pessoa toca em **"Montar com meu perfil"**.
2. Se faltar objetivo, experiência, dias, tempo ou equipamento, o app pergunta. **Não adivinha.** "Academia" não significa que todos os aparelhos existem.
3. Um aviso curto pede que procure um profissional quem tem dor, lesão, doença, gravidez ou está voltando de cirurgia. O app não pergunta nem guarda a resposta.
4. A proposta aparece com a divisão da semana, os exercícios, o tempo estimado e o porquê de cada escolha.
5. A pessoa pode trocar um exercício, pedir outra opção ou abrir no editor.
6. Ao salvar, a ficha nova fica **inativa**. A ficha atual não muda até a pessoa ativar a outra.

## Regras propostas, versão 1

As fontes dão o rumo. **Os números exatos da tabela são proposta minha e precisam de revisão profissional.**

**O que as fontes dizem, para adultos saudáveis:**

- O [ACSM, em março de 2026](https://acsm.org/resistance-training-guidelines-update-2026/), resumiu 137 revisões. Ser constante importa mais do que o plano perfeito. Recomenda treinar os grandes grupos ao menos 2 vezes por semana, cerca de 10 séries semanais por grupo para massa e cargas em torno de 80% do máximo, em 2 a 3 séries por exercício, para força. Falha, tipo de equipamento e periodização complexa não mudaram os resultados de forma consistente. Li o comunicado, não o artigo completo.
- A [OMS](https://www.ncbi.nlm.nih.gov/books/NBK566048/) recomenda fortalecer os grandes grupos em 2 ou mais dias por semana.
- Uma [revisão de 2024](https://pubmed.ncbi.nlm.nih.gov/39205815/) achou pequena vantagem para massa em descansos acima de 60 segundos, sem diferença clara acima de 90. São poucos estudos.
- Um [estudo ainda em versão preliminar](https://sportrxiv.org/index.php/server/preprint/view/460) achou ganho com mais séries, cada vez menor, e melhor ajuste contando meia série para músculos secundários.

**Divisão da semana:**

| Dias | Proposta |
| --- | --- |
| 1 | Corpo inteiro, avisando que as recomendações pedem 2 ou mais |
| 2 ou 3 | Corpo inteiro |
| 4 | Superior e inferior, duas vezes |
| 5 | Superior e inferior, duas vezes, e um dia de corpo inteiro mais leve |
| 6 ou 7 | Empurrar, puxar e pernas, duas vezes. Com 7 dias marcados, sobra um de descanso |

Com dias seguidos, a regra evita repetir o mesmo grupo principal. Se não der, o app avisa.

**Séries, repetições e descanso:**

| Objetivo | Repetições | Descanso | Séries semanais por grande grupo |
| --- | --- | --- | --- |
| Massa muscular | 8 a 12 | 90 s | Iniciante 6 a 8; demais, cerca de 10 |
| Força | 4 a 6 nos principais; iniciante, 6 a 8 | 150 s | 6 a 10 |
| Resistência | 15 a 20 | 60 s | 6 a 10 |
| Condicionamento geral | 10 a 15 | 60 s | 4 a 8 |
| Manter a rotina | 8 a 12 | 75 s | 4 a 6 |

- **Carga:** fica em branco. O app não sabe quanto a pessoa levanta e não inventa. Orienta a terminar com cerca de 2 ou 3 repetições sobrando.
- **Tempo:** séries, descanso e transições. Se não couber, saem primeiro os exercícios de braço, panturrilha e abdômen, depois séries. O app mostra o que ficou abaixo da meta.
- **Condicionamento:** o catálogo quase não tem exercícios aeróbicos. A tela dirá que a ficha cobre só a parte muscular.
- **Nunca entram:** bloqueados, rejeitados, arquivados, exercícios sem o equipamento informado, saltos e movimentos avançados para iniciantes.
- **Favoritos** desempatam a escolha. Os marcados como "evitar" só entram se não houver outro, com aviso.
- **Sem opção segura para um grupo:** o app diz o que faltou, em vez de encaixar algo parecido.

## O que fica de fora

- Peso, sono, check-in, refeições e dor não entram nas regras. Usá-los exigiria nova autorização e revisão.
- Aumentar carga com o tempo é a Etapa 13.
- Reabilitação, grávidas, menores de idade e doenças. O app não promete resultado nem prevenção de lesão.
- Nenhuma ficha é criada, trocada ou ativada sozinha.

## Entregas

Cada uma tem autorização própria.

| Parte | O que entrega | Mexe em |
| --- | --- | --- |
| 1. Lista e motor | Lista de exercícios do gerador, os que faltam para casa e as regras no servidor, sem tela | API e catálogo |
| 2. Tela | "Montar com meu perfil", proposta explicada, troca, editor e salvar como inativa | App |
| 3. Revisão profissional | Documento simples com regras e fichas de exemplo para um profissional aprovar ou corrigir | Documento |
| 4. IA opcional | Pedido em texto livre, como "quero focar em glúteos" | API, app e custo |

- As regras ficam no servidor, com número de versão. Corrigi-las não exige novo APK. **Montar uma ficha precisa de internet;** treinar com ela, não.
- O recurso nasce **desligado**, por uma configuração do servidor. Pode ser ligado na Beta com a marca "em revisão". Na produção, só depois da parte 3.
- A parte 1 acrescenta exercícios ao catálogo, sem alterar os que já existem.

**Sobre a parte 4:** a IA escolheria só entre exercícios já permitidos pelas regras, e o servidor conferiria tudo de novo. Ela depende da chave, da cota paga, de um texto de autorização e de um teste próprio. Se a IA falhar, valem as regras. Proponho decidir depois do teste da IA de refeições.

## Como saber que funciona

- Teste automático com todas as combinações de objetivo, experiência, dias, tempo e kits de equipamento. Nenhuma pode trazer exercício bloqueado, sem equipamento, repetido no mesmo treino ou acima do tempo sem aviso.
- Mesmas respostas, mesma ficha.
- Duas contas: uma nunca recebe exercício privado, bloqueio ou favorito da outra.
- Toda ficha gerada é aceita pelo mesmo caminho de salvar usado hoje.
- Resposta do servidor em menos de 1 segundo no computador, com o catálogo inteiro.
- Entre 10 e 15 fichas de exemplo lidas pelo responsável e, depois, pelo profissional.
- Conferência no celular entra na [lista final](FIT_SPHERE_FINAL_CHECKLIST.md).

Na [matriz de aceite](FIT_SPHERE_ACCEPTANCE.md), a Etapa 12 pede regras **e** modelos de IA. Com as partes 1 a 3, ela fica feita em parte.

## Pontos legais a conferir

- A profissão de Educação Física é regulamentada. A [Resolução CONFEF 542/2024](https://abmes.org.br/legislacoes/detalhe/4879/resolucao-confef-n-542) trata de serviços prestados por profissional a distância. **Não encontrei regra específica para ficha gerada por aplicativo**, e não li o texto inteiro. Incluir na revisão jurídica se é preciso um responsável técnico.
- Usar "sugestão de ficha", nunca "prescrição".

## Riscos

| Risco | Como reduzir |
| --- | --- |
| Ficha inadequada para alguém | Lista conferida, aviso, edição livre, revisão profissional antes do público |
| Parecer ordem médica ou de treinador | Texto claro e origem "sugestão do app" em cada ficha |
| Pouca opção em casa | Completar o catálogo na parte 1 e avisar o que falta |
| Base ainda não aprovada no celular | Não alterar execução nem fichas existentes |

## Decisões do responsável

1. Aprovar começar por **regras, sem IA**. Recomendo sim.
2. Aprovar a parte 1: lista do gerador, exercícios que faltam para casa e motor no servidor.
3. Confirmar que os números da tabela valem como rascunho até a revisão profissional.
4. Deixar a parte 4 para depois do teste da IA de refeições. Recomendo sim.

As decisões 1, 2 e 3 bastam para começar.
