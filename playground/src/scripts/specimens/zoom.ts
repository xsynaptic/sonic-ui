import type { SonicButton, SonicWaveform } from '@xsynaptic/sonic-ui';

import { bindZoom } from '#scripts/zoom.ts';

for (const group of document.querySelectorAll('[data-zoom-specimen]')) {
	const waveform = group.querySelector<SonicWaveform>('sonic-waveform');

	if (waveform) {
		bindZoom({ buttons: [...group.querySelectorAll<SonicButton>('[data-zoom]')], waveform });
	}
}
