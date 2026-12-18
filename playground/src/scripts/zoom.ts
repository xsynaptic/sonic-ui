import type { SonicButton, SonicWaveform } from '@xsynaptic/sonic-ui';

interface Zoom {
	buttons: Array<SonicButton>;
	waveform: SonicWaveform;
}

export function bindZoom({ buttons, waveform }: Zoom): void {
	function render(): void {
		for (const button of buttons) {
			button.softDisabled = !waveform.canStepZoom(Number(button.dataset.zoom));
		}
	}

	for (const button of buttons) {
		button.addEventListener('click', () => {
			waveform.stepZoom(Number(button.dataset.zoom));
		});
	}
	waveform.addEventListener('sonic-zoom', render);
	render();
}
