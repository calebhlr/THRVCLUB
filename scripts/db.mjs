// Tarefas do banco. Uso: node scripts/db.mjs <setup|migrate|admin> <--local|--remote> [email] ["Nome"] [endereço do site]
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const PLACEHOLDER = '00000000-0000-4000-8000-000000000000';
const [task, target, ...args] = process.argv.slice(2);
const stop = (message) => {
  console.error(`\n${message}\n`);
  process.exit(1);
};
if (!['--local', '--remote'].includes(target)) stop('Informe --local ou --remote.');
const local = target === '--local';
const databaseId = readFileSync('cloudflare.config.ts', 'utf8').match(/bindings\.d1\(\{[^}]*\bid:\s*'([\w-]+)'/)?.[1];
if (!databaseId) stop('Não encontrei o id do banco em cloudflare.config.ts.');
if (!local && databaseId === PLACEHOLDER) stop('Troque o id do banco em cloudflare.config.ts antes de usar --remote. Veja o README.');

function cf(...command) {
  try {
    return execFileSync(process.execPath, ['node_modules/cf/bin/cf', ...command, ...(local ? ['--local'] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    return stop(`O Cloudflare recusou o comando:\n${error.stdout ?? ''}${error.stderr ?? error.message}`);
  }
}
const sql = (text) => cf('d1', 'raw', databaseId, `--sql=${text}`);
const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const migrate = () => {
  cf('d1', 'migrations', 'apply', databaseId);
  console.log('Banco atualizado.');
};

if (task === 'migrate') migrate();
else if (task === 'setup') {
  if (!local) stop('O setup é só para o ambiente local.');
  if (!existsSync('.dev.vars')) writeFileSync('.dev.vars', `AUTH_SECRET=${randomBytes(32).toString('hex')}\n`, { mode: 0o600 });
  migrate();
  sql(readFileSync('seed/demo.sql', 'utf8'));
  console.log('Cursos de exemplo criados.\n\nAgora crie seu admin: npm run admin:local -- voce@email.com "Seu Nome"');
} else if (task === 'admin') {
  const email = args[0]?.trim().toLowerCase();
  const name = args[1]?.trim();
  if (!email?.includes('@') || !name) stop('Uso: npm run admin:local -- voce@email.com "Seu Nome"');
  const site = local ? 'http://localhost:5173' : args[2]?.replace(/\/+$/, '');
  if (!local && !site?.startsWith('https://')) stop('Uso: npm run admin:remote -- voce@email.com "Seu Nome" https://endereco-do-site');
  const token = randomBytes(32).toString('hex');
  const hash = createHash('sha256').update(token).digest('hex');
  const now = Date.now();
  sql(`INSERT INTO members (id, email, name, role, created_at) VALUES (${quote(randomUUID())}, ${quote(email)}, ${quote(name)}, 'admin', ${now}) ON CONFLICT (email) DO UPDATE SET role = 'admin';
INSERT OR REPLACE INTO invites (member_id, token_hash, expires_at) SELECT id, '${hash}', ${now + 7 * 86_400_000} FROM members WHERE email = ${quote(email)};`);
  console.log(`\nAbra este link para criar sua senha (vale 7 dias, uma vez):\n${site}/invite#${token}\n`);
} else stop('Tarefa desconhecida. Use setup, migrate ou admin.');
