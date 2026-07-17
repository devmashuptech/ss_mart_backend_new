import { existsSync, rmSync } from 'fs';
import { execSync } from 'child_process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(projectRoot);

const routesDir = join('resources', 'js', 'routes');
const actionsDir = join('resources', 'js', 'actions');

for (const dir of [routesDir, actionsDir]) {
    if (existsSync(dir)) {
        rmSync(dir, { recursive: true, force: true });
    }
}

function resolvePhp() {
    if (process.env.PHP_BINARY) {
        return process.env.PHP_BINARY;
    }

    if (process.platform === 'win32') {
        const xamppPhp = 'C:\\xampp\\php\\php.exe';
        if (existsSync(xamppPhp)) {
            return xamppPhp;
        }
    }

    return 'php';
}

const php = resolvePhp();

function runArtisan(args) {
    execSync(`"${php}" artisan ${args}`, { stdio: 'inherit' });
}

runArtisan('wayfinder:generate --with-form --skip-routes');
runArtisan('wayfinder:generate --with-form --skip-actions');
