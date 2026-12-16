# Matriz de aceite ampliada • versão 1 • 16/12/2026

A série original de 45 capacidades permanece independente. Esta é uma medição preliminar do [cronograma de 30 etapas](ROADMAP.md), sujeita à aprovação da matriz. Não recalcular etapas históricas com estes pesos.

## Regras de evidência

Cada etapa tem cinco células de mesmo peso. Para valer 1, a célula precisa cumprir os dois ensaios abaixo no cenário da linha correspondente. Um ensaio demonstrado vale ½. Ausência de evidência, texto de intenção ou ambos pendentes valem zero. Guardar versão, responsável, data, ambiente e resultado. Nenhuma exclusão nesta edição.

| Célula | Primeiro ensaio | Segundo ensaio |
|---|---|---|
| F • função | Completar a jornada da linha | Completar a variação ou alternativa prevista |
| D • integração | Conferir entrada e saída na dependência real isolada | Reabrir após falha ou mudança e conferir preservação |
| S • segurança | Bloquear acesso indevido ou vazamento pertinente | Verificar proteção complementar da linha e ausência de exposição em erros |
| Q • qualidade | Regressão automatizada aprovada | Medir desempenho com carga representativa e verificar recuperação da falha indicada |
| A • aceite | Responsável aprova a jornada, com especialista quando aplicável | Validar o ambiente alvo e acessibilidade com evidência, inclusive aparelho real quando pertinente |

Os estados são registrados separadamente. Planejado exige escopo definido. Implementado exige código ou operação reproduzível. Testado localmente exige ensaio com resultado. Validado em aparelho físico exige modelo, sistema, build e roteiro. Validado profissionalmente exige parecer identificado. Validado em produção exige observação autorizada da versão publicada. Um estado não implica os demais. Uma falha crítica bloqueia o aceite. Uma etapa com aceite parcial continua aberta.

## Cenários obrigatórios

| Etapa | Jornada e variação | Dependência e falha a reproduzir | Proteção e aceite específico |
|---|---|---|---|
| 1 | Conferir origem e comparar cópia antiga | Git local e remoto divergentes | Preservar alterações e segredos, revisar gatilhos externos |
| 2 | Autenticar e renovar sessão | PostgreSQL com dados legados e repetição concorrente | Isolar contas e revogar token, revisar migração |
| 3 | Pesquisar e criar exercício privado | Importar catálogo duas vezes e interromper atualização | Preservar autoria e bloqueios, revisar biomecânica |
| 4 | Criar ficha semanal e duplicar com troca | API e conflito entre edições | Bloquear exercício alheio e preservar histórico, revisar prescrição |
| 5 | Treinar offline e registrar por voz | SQLite e PostgreSQL com perda de resposta e reinício | Trocar conta e negar microfone, validar Android e TalkBack |
| 6 | Comparar progressão e registrar medidas e fotos | Recalcular recordes após lacuna e restaurar mídia privada | Negar URL de terceiro e excluir foto, revisar fórmulas |
| 7 | Salvar perfil e alterar restrições | Sincronizar com campos ausentes e revogação | Minimizar dados e respeitar restrições, revisar com especialista |
| 8 | Registrar alimento por texto, foto, voz e código, incluir água | Base alimentar sem correspondência ou porção | Remover mídia e confirmar estimativa, conferir macros com nutricionista |
| 9 | Registrar sono e check-in manual | Reabrir após mudança de fuso e dia incompleto | Controlar acesso e origem, revisar escalas |
| 10 | Importar Huawei Watch Fit 5 e Health Connect | Deduplicar após desconexão e revogação | Bloquear leituras revogadas, conferir relógio e telefone |
| 11 | Ver painel com e sem relógio | Recalcular Readiness com sinal ausente | Exibir incerteza e origem, revisar interpretação |
| 12 | Gerar e revisar ficha por regras e modelos | Catálogo com provedor indisponível | Bloquear restrições e envio excessivo, revisar plano |
| 13 | Ajustar carga e reorganizar rotina | Histórico incompleto e sincronização atrasada | Exigir confirmação e manter versão anterior, avaliar progressão |
| 14 | Rever metas e editar sugestão alimentar | Registro parcial e provedor indisponível | Aplicar restrições e explicar ajuste, validar com nutricionista |
| 15 | Consultar assistente e abrir aula | Recuperar fontes após indisponibilidade | Recusar diagnóstico e proteger contexto, revisar conteúdo |
| 16 | Identificar ingredientes e corrigir detecção | Foto ambígua e envio interrompido | Consentir captura e remover imagem, verificar rótulos |
| 17 | Planejar receitas e consolidar compras | Estoque alterado e conversão de unidades | Respeitar restrições e separar listas, conferir quantidades |
| 18 | Entrar e sair de tribo | Reconectar após remoção | Aplicar moderação e privacidade do grupo |
| 19 | Convidar amigo e completar desafio | Evento duplicado de conquista | Bloquear contato e revogar compartilhamento |
| 20 | Completar jornadas com texto ampliado e leitor | Recuperar foco após modal e rotação | Evitar anúncio sensível e validar contraste em aparelhos |
| 21 | Executar regressão e ensaio de carga | Recuperar serviço após falha controlada | Revisar isolamento e obter parecer especializado |
| 22 | Publicar em ambiente autorizado e reverter | Assinatura duplicada e alerta de custos | Restringir painel e auditar cobrança, aprovar orçamento |
| 23 | Instalar e atualizar APK assinado | Atualizar com pendências offline e pouco espaço | Verificar assinatura e permissões em aparelhos reais |
| 24 | Concluir piloto e validar correção | Restaurar serviço após incidente de lançamento | Testar suporte e exclusão, obter aceite comercial |
| 25 | Analisar movimento e recusar vídeo inconclusivo | Reabrir após interrupção da análise | Remover vídeo e explicitar limites, comparar com especialista |
| 26 | Vincular profissional e revisar plano | Revogar vínculo durante edição | Segregar clientes e auditar autoria, validar papéis profissionais |
| 27 | Matricular e transferir aluno | Restaurar turma após conflito | Impedir acesso entre academias e revogar gestor |
| 28 | Editar na web e retomar no telefone | Conflito entre abas e sessão expirada | Proteger cache e validar teclado e navegadores |
| 29 | Registrar no iOS e importar Apple Health e Watch | Desconexão e dados duplicados | Revogar categoria e validar VoiceOver em hardware |
| 30 | Trocar idioma e unidades | Reabrir registros em outro fuso e localidade | Preservar consentimento e revisar tradução e conversões |

## Primeira leitura, sem homologação

| Base de evidência | F | D | S | Q | A | Soma |
|---|---:|---:|---:|---:|---:|---:|
| [1 • inspeção e Git](FIT_SPHERE_TECHNICAL_AUDIT.md) | 1 | 1 | ½ | 0 | 0 | 2,5 |
| [2 • autenticação e migrações](FIT_SPHERE_STAGE_2_REPORT.md) | 1 | 1 | 1 | ½ | 0 | 3,5 |
| [3 • catálogo e importação](FIT_SPHERE_STAGE_3_REPORT.md) | 1 | 1 | 1 | ½ | 0 | 3,5 |
| [4 • editor e versões](FIT_SPHERE_STAGE_4_REPORT.md) | 1 | 1 | 1 | ½ | 0 | 3,5 |
| [5 • sessão e reconexão](FIT_SPHERE_STAGE_5_REPORT.md) | ½ | 1 | ½ | 1 | 0 | 3 |
| 6 a 30 • sem campanha própria de aceite | 0 | 0 | 0 | 0 | 0 | 0 |

**16/150 ≈ 10,7%** de evidências ponderadas. Soma das células dividida por 150, equivalente à média simples das 30 médias. Sem aceite formal inferido. Faltam confirmação externa na primeira etapa, ensaios completos de carga e recuperação nas etapas 2 a 4, microfone e ciclo de vida físicos na quinta. A fila e o banco real isolado sustentam D e Q da Etapa 5. A contagem conservadora das etapas futuras evita creditar componentes legados sem verificar a jornada inteira. Nenhum ponto por escrever esta matriz.

## Revisão 1.1 • proposta ao responsável • 16/12/2026

Decisão solicitada ao responsável — aprovar ou revisar os cinco pesos iguais e os ensaios de cada linha para medições futuras. Nenhum aceite foi presumido. Mantêm-se os 16/150 publicados na Etapa 5 e os denominadores. A leitura da Etapa 6 é adicional. Os 30 cenários anteriores constituem as linhas. Aplicar a cada um os dois ensaios de cada coluna da tabela de evidências, totalizando 150 células. Cada cenário depende da integração indicada na sua linha, de uma versão identificável e de um ambiente autorizado.

Cada etapa representa 1/30 do total. Cada dimensão vale 20% da etapa, cada ensaio vale 10%. O peso uniforme evita inventar prioridade comercial ou estimativa de esforço. Segurança e integridade também têm poder de veto. Uma média alta não compensa exposição, corrupção ou perda de dados. Zero por plano, documentação, duplicação de teste ou evidência ausente. Meio ponto por um dos dois ensaios demonstrado e um ponto por ambos. Uma etapa só recebe aceite integral com as cinco células demonstradas, ausência de bloqueador crítico e responsáveis identificados. Sem exclusões. Revisões futuras devem preservar a série anterior e sua data.

Para evitar dupla contagem, F observa a jornada, D a persistência e recuperação, S a fronteira de acesso, Q a regressão e o custo medido e A o aceite externo. Uma mesma execução pode produzir evidências independentes, por exemplo uma tela funcional e uma leitura SQL posterior. Repetir a mesma asserção não gera crédito. Estados físico, profissional e produção permanecem independentes da nota. A confirmação de entrega em produção exige versão publicada e monitorada.

| Etapa 6 | Evidência local | Falta ou dependência | Pontos |
|---|---|---|---:|
| F | Fluxo web do painel ao registro, histórico, recordes e medidas | Fluxo de captura e comparação no Android | ½ |
| D | SQLite → HTTP → PostgreSQL, perda de confirmação, leitura única e exclusão. Conflito entre dois bancos locais | Repetir em hardware para aceite | 1 |
| S | Filtro de titular, isolamento de índices, acesso cruzado negado | Confirmar SecureStore, backups, caches e exclusão no dispositivo | ½ |
| Q | 90 testes, histórico sintético e recuperação de falha de gravação | Perfil de renderização em aparelho permanece em A | 1 |
| A | Sem parecer ou teste físico | Revisão profissional e [roteiro de aparelho](FIT_SPHERE_PHASE_1_DEVICE.md) | 0 |

Leitura preliminar acumulada de **19/150 ≈ 12,7%**. As etapas 1 a 5 conservam os 16 pontos. A Etapa 6 acrescenta 3. Etapas 7 a 30 continuam com zero. [Resultados e limitações](FIT_SPHERE_STAGE_6_REPORT.md). Sem homologação física, profissional ou de produção para esta versão.
