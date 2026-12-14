<script lang="ts">
	import { resolve } from '$app/paths';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import UserIcon from '@lucide/svelte/icons/user';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';

	type Props = { name: string; email: string };

	let { name, email }: Props = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" size="sm" class="max-w-64">
				<span class="truncate">Hi, {name}</span>
				<ChevronDownIcon />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-56">
		<DropdownMenu.Label>
			<p class="truncate font-medium">{name}</p>
			<p class="truncate text-xs font-normal text-muted-foreground">{email}</p>
		</DropdownMenu.Label>
		<DropdownMenu.Separator />
		<DropdownMenu.Item>
			{#snippet child({ props })}
				<a href={resolve('/(app)/profil')} {...props}>
					<UserIcon />
					Profil
				</a>
			{/snippet}
		</DropdownMenu.Item>
		<form method="POST" action="/login?/keluar">
			<DropdownMenu.Item variant="destructive" class="w-full">
				{#snippet child({ props })}
					<button type="submit" {...props}>
						<LogOutIcon />
						Keluar
					</button>
				{/snippet}
			</DropdownMenu.Item>
		</form>
	</DropdownMenu.Content>
</DropdownMenu.Root>
