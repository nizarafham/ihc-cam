import type { z } from 'zod';
import { ExternalServiceError, ForbiddenError, NotFoundError } from '#lib/server/errors.ts';
import { log } from '#lib/server/log.ts';
import {
	API_PREFIX,
	CONTRACT_ROLE_OF,
	employeeListContract,
	errorContract,
	HEADER,
	MAX_PER_PAGE,
	mcuHistoryContract,
	toEmployeePage,
	toMcuHistory
} from './contract.ts';
import type { ActingContext, EmployeeSummary, McuSummary, Page, WithRequestId } from './types.ts';

export type RingkasanClientConfig = {
	// Mode mock memberi fetch palsu dari mock.server.ts; mode live memberi fetch global.
	fetch: typeof fetch;
	baseUrl: string;
	apiKey: string;
	timeoutMs?: number;
};

export type EmployeeQuery = { search?: string; page?: number; perPage?: number };

const DEFAULT_TIMEOUT_MS = 10_000;

export function createRingkasanClient(config: RingkasanClientConfig) {
	const baseUrl = config.baseUrl.replace(/\/+$/, '');

	async function get<Schema extends z.ZodType>(
		context: ActingContext,
		path: string,
		schema: Schema,
		query?: URLSearchParams
	): Promise<WithRequestId<z.output<Schema>>> {
		const contractRole = CONTRACT_ROLE_OF[context.role];
		if (!contractRole) throw new ForbiddenError();

		const requestId = crypto.randomUUID();
		const url = `${baseUrl}${API_PREFIX}${path}${query?.size ? `?${query}` : ''}`;
		const response = await config
			.fetch(url, {
				method: 'GET',
				headers: {
					[HEADER.AUTHORIZATION]: `Bearer ${config.apiKey}`,
					[HEADER.ACTING_USER_ID]: context.userId,
					[HEADER.ACTING_ROLE]: contractRole,
					[HEADER.ACTING_COMPANY_ID]: context.companyId,
					[HEADER.REQUEST_ID]: requestId,
					Accept: 'application/json'
				},
				signal: AbortSignal.timeout(config.timeoutMs ?? DEFAULT_TIMEOUT_MS)
			})
			.catch((cause: unknown) => {
				log('error', 'medicalcitra request failed', { requestId, path, error: cause });
				throw new ExternalServiceError({ cause });
			});

		// 404 juga dipakai untuk data di luar scope perusahaan (ERR-17); keduanya sama bagi IHC.
		if (response.status === 404) throw new NotFoundError();
		if (!response.ok) throw await unexpectedStatus(response, requestId, path);

		const parsed = schema.safeParse(await response.json().catch(() => undefined));
		if (!parsed.success) {
			log('error', 'medicalcitra response does not match contract', {
				requestId,
				path,
				issues: parsed.error.issues.map((issue) => ({ path: issue.path, code: issue.code }))
			});
			throw new ExternalServiceError({ cause: parsed.error });
		}
		return { data: parsed.data, requestId };
	}

	return {
		async listEmployees(
			context: ActingContext,
			query: EmployeeQuery = {}
		): Promise<WithRequestId<Page<EmployeeSummary>>> {
			const params = new URLSearchParams();
			if (query.search) params.set('cari', query.search);
			if (query.page) params.set('halaman', String(query.page));
			if (query.perPage) params.set('per_halaman', String(Math.min(query.perPage, MAX_PER_PAGE)));
			const path = `/perusahaan/${encodeURIComponent(context.companyId)}/pasien`;
			const result = await get(context, path, employeeListContract, params);
			return { data: toEmployeePage(result.data), requestId: result.requestId };
		},

		async getMcuHistory(
			context: ActingContext,
			patientId: string
		): Promise<WithRequestId<McuSummary[]>> {
			const path = `/pasien/${encodeURIComponent(patientId)}/ringkasan-mcu`;
			const result = await get(context, path, mcuHistoryContract);
			return { data: toMcuHistory(result.data), requestId: result.requestId };
		}
	};
}

export type RingkasanClient = ReturnType<typeof createRingkasanClient>;

async function unexpectedStatus(response: Response, requestId: string, path: string) {
	const body = errorContract.safeParse(await response.json().catch(() => undefined));
	log('error', 'medicalcitra returned an error', {
		requestId,
		path,
		status: response.status,
		code: body.success ? body.data.error.kode : undefined
	});
	return new ExternalServiceError({ cause: { status: response.status } });
}
