// Jalankan lewat `pnpm run zip:hostinger`. Membuat zip untuk "Upload your files" di Hostinger,
// yang menjalankan install dan build sendiri.
// Isinya semua file yang tidak di-.gitignore, termasuk perubahan yang belum di-commit.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUTPUT = join(ROOT, 'local-data', 'cam-ohis-ihc-hostinger.zip');
const REQUIRED_FILES = ['package.json', 'pnpm-lock.yaml', 'vite.config.ts', 'src/app.html'];
// Tidak boleh ikut walau lupa di-.gitignore: rahasia dan zip lama.
const EXCLUDED = [':(exclude,glob)**/.env*', ':(exclude,glob)**/*.zip'];

const tempDir = mkdtempSync(join(tmpdir(), 'zip-hostinger-'));

// Index sementara, supaya daftar stage Git milik user tidak berubah.
function git(...args: string[]): string {
	// File teks selalu memakai akhir baris LF, karena server Hostinger memakai Linux.
	const config = ['-c', 'core.autocrlf=input', '-c', 'core.safecrlf=false'];
	return execFileSync('git', [...config, ...args], {
		cwd: ROOT,
		encoding: 'utf8',
		env: { ...process.env, GIT_INDEX_FILE: join(tempDir, 'index') }
	}).trim();
}

try {
	git('add', '--all', '--', '.', ...EXCLUDED);
	git('add', '--', '.env.example');
	const files = git('ls-files', '-z').split('\0').filter(Boolean);
	const missing = REQUIRED_FILES.filter((file) => !files.includes(file));
	if (missing.length > 0) throw new Error(`File wajib tidak ada: ${missing.join(', ')}`);

	mkdirSync(dirname(OUTPUT), { recursive: true });
	git('archive', '--format=zip', `--output=${OUTPUT}`, git('write-tree'));

	const sizeMb = (statSync(OUTPUT).size / 1024 / 1024).toFixed(1);
	process.stdout.write(`Tertulis: ${OUTPUT}\n${files.length} file, ${sizeMb} MB\n`);
} finally {
	rmSync(tempDir, { recursive: true, force: true });
}
