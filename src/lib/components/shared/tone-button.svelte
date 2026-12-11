<script lang="ts">
	import { Button, type ButtonProps } from '#lib/components/ui/button/index.js';
	import { BUTTON_STYLE, type ButtonTone } from './button-style.ts';

	type Props = Omit<ButtonProps, 'variant' | 'class'> & { tone?: ButtonTone };

	let { tone = 'primary', ...rest }: Props = $props();

	const style = $derived(BUTTON_STYLE[tone]);
</script>

<Button variant={style.variant} class={style.class} {...rest} />
