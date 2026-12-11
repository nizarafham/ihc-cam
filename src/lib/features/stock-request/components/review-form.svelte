<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ToneButton from '#lib/components/shared/tone-button.svelte';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { formatNumber } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import { REVIEW_DECISION, type ReviewDecision } from '../constants.ts';
	import { reviewNeedsReason } from '../reasons.ts';
	import { reviewSchema, type ReviewInput } from '../schema.ts';

	type Props = {
		data: SuperValidated<ReviewInput>;
		items: {
			id: number;
			itemCode: string;
			itemName: string;
			baseUnitName: string;
			qtyRequestedBase: number;
		}[];
	};

	let { data, items }: Props = $props();

	const form = actionForm(
		untrack(() => data),
		{
			id: 'review',
			dataType: 'json',
			validators: zod4Client(reviewSchema),
			confirm: ({ decision }) =>
				decision === REVIEW_DECISION.APPROVE
					? { title: 'Setujui permintaan ini?', label: 'Setujui', tone: 'success' }
					: { title: 'Tolak permintaan ini?', label: 'Tolak', tone: 'danger' }
		}
	);
	const { form: formData, errors, enhance, submitting } = form;

	let sort = $state.raw(DEFAULT_SORT);
	const rows = $derived(numberRows($formData.items, sort));

	const requestedById = $derived(new Map(items.map((item) => [item.id, item.qtyRequestedBase])));
	const reasonRequired = $derived(
		reviewNeedsReason(
			REVIEW_DECISION.APPROVE,
			$formData.items.map((line) => ({
				qtyRequestedBase: requestedById.get(line.requestItemId) ?? 0,
				qtyApprovedBase: line.qtyApprovedBase
			}))
		)
	);

	function setApproved(index: number, event: Event) {
		const qty = (event.currentTarget as HTMLInputElement).valueAsNumber;
		$formData.items = $formData.items.map((line, position) =>
			position === index ? { ...line, qtyApprovedBase: qty } : line
		);
	}

	// Keputusan diisi sebelum submit; superforms membaca store saat form dikirim.
	function decide(decision: ReviewDecision) {
		$formData.decision = decision;
	}
</script>

<form method="POST" action="?/tinjau" class="space-y-4" use:enhance>
	<Table.Root>
		<Table.Header>
			<Table.Row>
				<SortHead label="No." by={SORT_BY.NUMBER} {sort} onSort={(next: Sort) => (sort = next)} />
				<Table.Head>Item</Table.Head>
				<Table.Head>Diminta</Table.Head>
				<Table.Head class="w-40">Disetujui</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each rows as { row: line, index, no } (line.requestItemId)}
				{@const item = items.find((option) => option.id === line.requestItemId)}
				<Table.Row>
					<Table.Cell>{no}</Table.Cell>
					<Table.Cell>{item?.itemName}</Table.Cell>
					<Table.Cell>
						{formatNumber(item?.qtyRequestedBase ?? 0)}
						{item?.baseUnitName}
					</Table.Cell>
					<Table.Cell>
						<Input
							type="number"
							min="0"
							max={item?.qtyRequestedBase}
							value={line.qtyApprovedBase}
							oninput={(event: Event) => setApproved(index, event)}
							aria-label="Jumlah disetujui {item?.itemName}"
						/>
						{#if $errors.items?.[index]?.qtyApprovedBase}
							<p class="text-sm text-destructive">{$errors.items[index].qtyApprovedBase[0]}</p>
						{/if}
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>

	<div class="space-y-2">
		<Label for="review-reason">
			Alasan {reasonRequired ? '(wajib karena disetujui sebagian)' : '(wajib jika ditolak)'}
		</Label>
		<Textarea id="review-reason" bind:value={$formData.reason} />
	</div>

	<div class="flex flex-wrap gap-2">
		<ToneButton
			type="submit"
			tone="success"
			disabled={$submitting}
			onclick={() => decide(REVIEW_DECISION.APPROVE)}
		>
			Setujui
		</ToneButton>
		<ToneButton
			type="submit"
			tone="danger"
			disabled={$submitting}
			onclick={() => decide(REVIEW_DECISION.REJECT)}
		>
			Tolak
		</ToneButton>
	</div>
</form>
