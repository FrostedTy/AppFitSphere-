# Fit Sphere

## Fluxo Git

- Antes de cada etapa, verificar `git status`, branch, remotos e alterações locais. Executar `git fetch origin` e conferir divergências antes de sincronizar.
- Trabalhar em `develop` ou em branches de funcionalidades. Se a base não existir, alinhar sua criação antes de implementar. Manter local e remoto sincronizados, preferindo fast-forward quando possível.
- Preservar todas as alterações do usuário. Não sobrescrever divergências nem resolver conflitos automaticamente quando houver risco de perda. Nunca usar force push ou comandos destrutivos.
- Executar os testes pertinentes antes de cada commit e registrar limitações. Separar commits por funcionalidade, com mensagens descritivas.
- Solicitar autorização antes de qualquer `git push`. Push direto para `main` exige autorização explícita específica. Verificar antes os gatilhos de CI, build e deploy.
- Nunca enviar credenciais, tokens, chaves ou arquivos .env ao GitHub. Conferir exclusões e conteúdo preparado para commit. Não registrar segredos em logs ou documentação.

## Engenharia

- Atualizar a documentação junto com as mudanças. Manter compatibilidade entre frontend, API e banco com contratos testados e migrações incrementais revisadas. Usar banco isolado para testes com escrita.
- Priorizar segurança, isolamento por usuário, desempenho, estabilidade, escalabilidade e qualidade visual. Preservar o tema escuro com verde-limão e a usabilidade Android.
- Evitar soluções temporárias, funcionalidades simuladas e dados fictícios em produção. Não remover funcionalidades existentes sem autorização.
- Usar os serviços gratuitos existentes sempre que possível. Não criar serviços externos sem autorização.
- Priorizar a aprovação do módulo de treinos antes de ampliar nutrição, IA ou recursos sociais. Seguir o plano em [auditoria técnica](docs/FIT_SPHERE_TECHNICAL_AUDIT.md). A Etapa 2 depende de autorização expressa.
