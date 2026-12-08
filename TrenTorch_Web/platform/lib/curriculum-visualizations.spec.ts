import { describe, expect, it } from 'vitest';
import { curriculumVisualizationFor } from './curriculum-visualizations';

describe('curriculum visualization assignments', () => {
	it('assigns an interaction style per concept rather than per subject', () => {
		expect(curriculumVisualizationFor('python', 'Names & Objects')?.style).toBe('B');
		expect(curriculumVisualizationFor('python', 'Broadcasting')?.style).toBe('A');
		expect(curriculumVisualizationFor('modern-nlp', 'Tokenization')?.style).toBe('B');
		expect(curriculumVisualizationFor('modern-nlp', 'Attention')?.style).toBe('A');
		expect(
			curriculumVisualizationFor('inference', 'Quantization and Numerical Efficiency')?.style
		).toBe('A');
	});

	it('keys chapters by their displayed subsection title, not folder slug', () => {
		expect(curriculumVisualizationFor('inference', 'Inference Optimization')?.id).toBe('roofline');
		expect(curriculumVisualizationFor('inference', '01-roofline')).toBeUndefined();
	});

	it('leaves unregistered concepts untouched', () => {
		expect(curriculumVisualizationFor('python', 'Python Basics')).toBeUndefined();
		expect(curriculumVisualizationFor(undefined, 'Names & Objects')).toBeUndefined();
	});
});
