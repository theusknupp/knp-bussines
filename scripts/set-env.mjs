import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const envPath = path.join(rootDir, '.env');
const envDir = path.join(rootDir, 'src', 'environments');

function parseDotEnv(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  const parsed = {};
  const content = fs.readFileSync(filePath, 'utf8');

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    parsed[key] = value;
  }

  return parsed;
}

const dotEnv = parseDotEnv(envPath);

const supabaseUrl =
  process.env['SUPABASE_URL'] ||
  process.env['NG_APP_SUPABASE_URL'] ||
  dotEnv['SUPABASE_URL'] ||
  dotEnv['NG_APP_SUPABASE_URL'] ||
  'https://SEU_PROJETO.supabase.co';

const supabaseKey =
  process.env['SUPABASE_KEY'] ||
  process.env['SUPABASE_ANON_KEY'] ||
  process.env['NG_APP_SUPABASE_KEY'] ||
  dotEnv['SUPABASE_KEY'] ||
  dotEnv['SUPABASE_ANON_KEY'] ||
  dotEnv['NG_APP_SUPABASE_KEY'] ||
  'SUA_CHAVE_ANON_PUBLICA_DO_SUPABASE';

function escapeSingleQuotes(val) {
  return String(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function buildFileContent(production) {
  return `// Arquivo gerado automaticamente por scripts/set-env.mjs (não versionar com chaves reais)
export const environment = {
  production: ${production},
  supabaseUrl: '${escapeSingleQuotes(supabaseUrl)}',
  supabaseKey: '${escapeSingleQuotes(supabaseKey)}',
};
`;
}

fs.mkdirSync(envDir, { recursive: true });
fs.writeFileSync(path.join(envDir, 'environment.ts'), buildFileContent(true), 'utf8');
fs.writeFileSync(
  path.join(envDir, 'environment.development.ts'),
  buildFileContent(false),
  'utf8'
);

const isConfigured =
  !supabaseUrl.includes('SEU_PROJETO') && !supabaseKey.includes('SUA_CHAVE');
console.log(
  `[set-env] Environments gerados (${isConfigured ? 'credenciais carregadas' : 'placeholders padrão'}).`
);
