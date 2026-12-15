# Publicação controlada do Fit Sphere

Procedimento futuro sujeito a autorização. Ver [relatório da Etapa 2](FIT_SPHERE_STAGE_2_REPORT.md) para compatibilidade de schema e contingência.

## A. Projeto e ambiente existentes

Usar o repositório FrostedTy/AppFitSphere-, o serviço Render Free, o banco Neon e o projeto Expo gabriel_leal/hipertrofia-app existentes. Não executar inicialização de Git ou EAS. Confirmar owner, projectId, assinatura e identificador Android antes de solicitar build. O clone usa com.gabriel.fitsphereapp e a pasta anterior usa com.gabriel.hipertrofiaapp. Não gerar outra chave nem trocar identificadores sem confirmar o APK original.

Conferir DATABASE_URL agrupada e DIRECT_URL direta para o mesmo destino Neon e TLS. Guardar JWT_SECRET apenas no servidor. JWT_ACCESS_TOKEN_TTL padrão de 15m e REFRESH_TTL_DAYS padrão de 30. CORS_ORIGIN vazio permite o cliente nativo sem Origin. Listar as origens exatas da web. GEMINI_API_KEY é necessária apenas para análise de alimentos.

## B. Render e banco

Os dois blueprints apontam para main com publicação automática desligada e nenhuma migração durante build ou pre-deploy. Conferir o painel real antes de qualquer push. Não aplicar render.yaml Starter no serviço gratuito. O render-free.yaml usa Node, npm ci --omit=dev, geração Prisma e npm start. O serviço deve usar uma versão de Node compatível, preferencialmente 24.21.0. Confirmar a disponibilidade de recuperação e as cotas gratuitas.

Após autorização, validar CI e ensaiar SQL em banco isolado, interromper escritas, conferir backup restaurável e destino e executar a migração separadamente em ambiente administrativo com o commit aprovado. Publicar manualmente API compatível, conferir /health e conexão real em transação de leitura. Não retomar a versão antiga escrevendo no novo schema. Consultar a contingência no relatório antes de reabrir o serviço.

## C. Expo

Em desenvolvimento usar o host local acessível ao aparelho. Para preview configurar EXPO_PUBLIC_API_URL no ambiente preview do EAS com URL HTTPS isolada, separada do serviço de produção e do Neon real. Sem ambiente isolado, adiar o preview. Em production conferir o destino público declarado em eas.json. Valores EXPO_PUBLIC são públicos e não devem conter segredos. O workflow manual de main valida o ambiente antes de chamar EAS. Os comandos abaixo são referências para uma publicação autorizada.

### C2. APK instalável no telefone (preview)

No diretório `frontend/`:

```bash
npx eas-cli@28.3.1 env:exec preview 'node scripts/check-preview.cjs' --non-interactive
npx eas-cli@28.3.1 build --platform android --profile preview
```

Interrompa se a ferramenta pedir assinatura nova. Ao terminar, o CLI e o painel Expo mostram a página da build e o link de instalação/download do `.apk`. Abra o link no Android e autorize a instalação da aplicação de origem desconhecida se o sistema pedir.

### C3. Preparar AAB para Google Play (futuro)

```bash
npx eas-cli@28.3.1 build --platform android --profile production
```

O perfil `production` gera `.aab`, formato para envio à Play Store, e incrementa o `versionCode` remoto. AAB não é o arquivo para instalação direta por sideload. Para publicar, será preciso criar conta Google Play Console, aceitar seus termos/pagar a taxa de cadastro vigente, preencher a ficha de conteúdo/privacidade e passar pelo processo de revisão. Fazer o build não publica automaticamente na loja.

### Instalar APK via computador (alternativa)

Com Android Debug Bridge instalado e depuração USB habilitada, depois de baixar o arquivo:

```bash
adb install ./hipertrofia-preview.apk
```

## D. Testes finais antes de entregar a testadores

1. `GET /health` retorna 200 pela URL HTTPS Render.
2. No telefone, abra o APK Preview e crie uma conta de teste.
3. Confira Login/Registro e restauração de sessão.
4. Registre uma refeição por texto e por imagem; confirme retorno do Gemini e persistência no histórico diário.
5. Crie treino, registre séries e valide a evolução de carga.
6. Registre peso e confirme atualização do dashboard.
7. Configure lembretes locais e confirme solicitação/permissão do Android.
8. Revise o painel de logs do Render após os testes; não registre tokens/chaves em logs.

O endpoint `/health` é um liveness simples da API, não executa teste de escrita no banco ou chamada ao Gemini. Diagnostique falhas de dependências pelo log da aplicação sem expor segredos.

## Documentação oficial consultada

- [Neon — Prisma](https://neon.com/docs/guides/prisma) e [connection pooling](https://neon.com/docs/connect/connection-pooling)
- [Render — Blueprint spec](https://render.com/docs/blueprint-spec), [monorepos](https://render.com/docs/monorepo-support), [pre-deploy](https://render.com/docs/deploys), [free](https://render.com/docs/free)
- [Expo — APK](https://docs.expo.dev/build-reference/apk/), [eas.json](https://docs.expo.dev/build/eas-json/), [variáveis EAS](https://docs.expo.dev/eas/environment-variables/), [primeiro build](https://docs.expo.dev/build/setup/)
