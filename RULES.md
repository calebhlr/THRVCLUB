# RULES — THRVCLUB

## Princípios

1. **O servidor é a única autoridade sobre acesso.** Toda rota passa por `requireMember` ou `requireAdmin`.
2. **Dado de vídeo só sai em `GET /api/lessons/:id`**, depois de `canWatch`. O catálogo não consulta essas colunas.
3. **O id do aluno vem da sessão**, nunca do corpo ou da URL. A exceção são as rotas do admin.
4. **Toda entrada passa por Zod** e todo SQL usa `bind`.
5. **Nada derivado é gravado.** Totais, duração e percentual são calculados em `shared/rules.ts`.
6. **Conteúdo é dado.** Nenhum curso fixo em componente.
7. **Erro de acesso falha fechado.** Se a consulta falhar, a aula não abre.

## Stack

React 19, React Router, TanStack Query e Tailwind 4 no site. Hono, Zod e D1 (SQL direto) no Worker. Vite, CLI `cf` e Vitest. Não use Wrangler neste projeto.

## Pastas

- `worker/`: `auth.ts` (sessão e convite), `catalog.ts` (aluno), `admin.ts`
- `shared/`: tipos e regras puras usados pelos dois lados
- `src/`: telas
- `migrations/`: SQL numerado. Migração aplicada não é editada; crie outra.

## Convenções

- Código em inglês, interface em português do Brasil.
- Cores só pelos tokens de `src/styles.css`. Rosa em ação, foco, estado ativo, selo e progresso.
- Log pelo `log()` de `worker/http.ts`, sem e-mail, senha, token ou id de vídeo.
- Conventional Commits.

## Limites do plano grátis

10 ms de CPU por requisição. Por isso o hash de senha usa poucas iterações e depende do `AUTH_SECRET`. Não aumente `ITERATIONS` sem medir em produção.

## Validação antes de publicar

1. `npm run typecheck`, `npm test` e `npm run build`.
2. Revisão do diff. Rota nova precisa de teste do caso negado.
3. Teste prático como visitante, aluno sem matrícula, aluno matriculado e admin, também em 375 px.

## Proibições

- Publicar, dar push ou migrar o banco remoto sem ordem do Caleb.
- Colocar segredo, e-mail de aluno ou id de vídeo pago em arquivo versionado.
- Esconder erro com `any`, `@ts-ignore` ou teste desativado.
