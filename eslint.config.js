import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

// Library UI lain dilarang di semua file (TECH.md bagian UI).
const otherUiLibraries = {
	group: ['@heroui/*', '@mui/*', 'flowbite-svelte', 'flowbite-svelte/*', '@skeletonlabs/*'],
	message: 'Hanya shadcn-svelte yang dipakai untuk komponen UI.'
};

const anyRepository = {
	group: ['**/repository.server', '**/repository.server.*'],
	message: 'Akses data lewat service fitur, bukan repository.'
};

// Di dalam fitur, repository fitur lain tidak boleh diimpor; repository sendiri lewat ./repository.server.ts.
const otherFeatureRepository = {
	group: [
		'#lib/features/*/repository.server*',
		'../*/repository.server*',
		'../../**/repository.server*'
	],
	message: 'Pakai service fitur lain, bukan repository-nya.'
};

const dbFromRoutes = {
	group: ['#lib/server/db', '#lib/server/db/**'],
	message: 'Route tidak mengakses DB. Panggil service.'
};

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	{ ignores: ['src/lib/components/ui/**', 'drizzle/**', '.github/modernize/**'] },
	js.configs.recommended,
	ts.configs.recommendedTypeChecked,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: {
			parserOptions: { projectService: true },
			globals: { ...globals.browser, ...globals.node }
		},
		rules: {
			// typescript-eslint menyarankan no-undef dimatikan di proyek TypeScript.
			'no-undef': 'off',
			'no-await-in-loop': 'error',
			'no-console': 'error',
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/no-non-null-assertion': 'error',
			'@typescript-eslint/ban-ts-comment': 'error',
			'no-restricted-imports': ['error', { patterns: [otherUiLibraries, anyRepository] }]
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		files: ['src/lib/features/**'],
		rules: {
			'no-restricted-imports': ['error', { patterns: [otherUiLibraries, otherFeatureRepository] }]
		}
	},
	{
		files: ['src/routes/**'],
		rules: {
			'no-restricted-imports': [
				'error',
				{ patterns: [otherUiLibraries, anyRepository, dbFromRoutes] }
			]
		}
	}
);
