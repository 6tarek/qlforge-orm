import * as path from 'path';
import { writeDefaultConfigFile } from './runtime/config';

function main(): void {
  if (process.env.npm_config_global === 'true') return;

  const initCwd = process.env.INIT_CWD;
  if (!initCwd) return;

  const pkgRoot = path.resolve(__dirname, '..');
  const targetRoot = path.resolve(initCwd);
  if (targetRoot === pkgRoot || targetRoot.split(path.sep).includes('node_modules')) return;

  const dbDir = path.join(targetRoot, 'database');
  const configFile = path.join(dbDir, 'config.json');

  try {
    if (writeDefaultConfigFile(configFile)) {
      console.log(`🆕 تم إنشاء ${path.relative(targetRoot, configFile) || 'database/config.json'}`);
    }
  } catch (err) {
    console.warn(`⚠️  تعذر إنشاء database/config.json تلقائياً: ${(err as Error).message}`);
  }
}

main();
