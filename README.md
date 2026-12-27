# THRVCLUB

Área de membros com cursos, matrícula por aluno, progresso salvo e painel de administração. Roda em um único Worker da Cloudflare, com banco D1.

## Rodar no computador

Precisa do Node 22 ou mais novo.

```bash
npm install
npm run setup
npm run admin:local -- voce@email.com "Seu Nome"
npm run dev
```

O terceiro comando mostra um link. Com o `npm run dev` ligado, abra o link e crie sua senha.

## Publicar

1. Entre na sua conta e crie o banco:

   ```bash
   npx cf auth login
   npx cf d1 create --name thrvclub
   ```

2. Copie o `uuid` da resposta para `id`, em `cloudflare.config.ts`.
3. Crie as tabelas: `npm run db:remote`
4. Crie o arquivo `.secrets.production` com uma linha. Ele não vai para o Git:

   ```
   AUTH_SECRET=<valor aleatório>
   ```

   Para gerar o valor: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

   Guarde uma cópia em lugar seguro. Se esse valor mudar, todas as senhas param de funcionar.

5. Publique: `npm run deploy -- --secrets-file .secrets.production`
6. Crie seu acesso com o endereço que o deploy mostrar:

   ```bash
   npm run admin:remote -- voce@email.com "Seu Nome" https://endereco-do-site
   ```

Nas próximas vezes, basta `npm run deploy`. Se houver arquivo novo em `migrations/`, rode `npm run db:remote` antes.

Se trocar o `id` do banco, rode `npm run setup` e `npm run admin:local` de novo: o banco local é separado por `id`.

## Usar

- **Curso:** em Admin, crie o curso, os módulos e as aulas. Ele começa como rascunho e só aparece depois de publicado.
- **Vídeo:** cole o link do YouTube ou do VK. Para vídeo do VK restrito a quem tem o link, cole o código de incorporação.
- **Aluno:** em Alunos, convide pelo e-mail, envie o link e marque os cursos liberados.
- **Senha esquecida:** gere um novo link em Alunos > Gerenciar.
- **Botão "Quero participar":** preencha `CONTACT_URL` em `cloudflare.config.ts`.

## Limites

- O site controla quem abre a aula, mas não impede um aluno de compartilhar o link do YouTube ou do VK.
- Mudanças feitas em `shared/` valem para o site e para a API.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Site local em http://localhost:5173 |
| `npm test` | Testes de regras, login e acesso |
| `npm run typecheck` | Checagem de tipos |
| `npm run build` | Versão de produção |
