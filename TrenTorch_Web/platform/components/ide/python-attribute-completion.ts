import type { CompletionSource } from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import type { SyntaxNode } from '@lezer/common';

const scopeNodes = new Set(['ClassDefinition', 'FunctionDefinition', 'LambdaExpression']);

function isSelfMember(node: SyntaxNode | null, state: EditorState): boolean {
	const receiver = node?.firstChild;
	return (
		node?.name === 'MemberExpression' &&
		receiver?.name === 'VariableName' &&
		receiver.nextSibling?.name === '.' &&
		state.sliceDoc(receiver.from, receiver.to) === 'self'
	);
}

function instanceMethodBody(method: SyntaxNode | null, state: EditorState): SyntaxNode | null {
	if (method?.name !== 'FunctionDefinition') return null;
	const firstParameter = method.getChild('ParamList')?.firstChild?.nextSibling;
	if (
		firstParameter?.name !== 'VariableName' ||
		state.sliceDoc(firstParameter.from, firstParameter.to) !== 'self'
	)
		return null;
	if (method.parent?.name === 'DecoratedStatement') {
		const decorators = method.parent.getChildren('Decorator');
		if (
			decorators.some((decorator) => {
				const name = decorator.getChild('VariableName');
				return name && ['classmethod', 'staticmethod'].includes(state.sliceDoc(name.from, name.to));
			})
		)
			return null;
	}
	return method.getChild('Body');
}

export const pythonAttributeCompletion: CompletionSource = ({ state, pos }) => {
	const token = syntaxTree(state).resolveInner(pos, -1);
	const member = token.parent;
	if (
		(token.name !== 'PropertyName' && token.name !== '.') ||
		!member ||
		!isSelfMember(member, state)
	) {
		return null;
	}

	let method = member.parent;
	while (method && !scopeNodes.has(method.name)) method = method.parent;
	const methodBody = instanceMethodBody(method, state);
	if (!method || !methodBody || member.from < methodBody.from) return null;
	const classBody =
		method.parent?.name === 'DecoratedStatement' ? method.parent.parent : method.parent;
	if (classBody?.name !== 'Body' || classBody.parent?.name !== 'ClassDefinition') return null;

	const names = new Set<string>();
	for (let child = classBody.firstChild; child; child = child.nextSibling) {
		const definition =
			child.name === 'DecoratedStatement' ? child.getChild('FunctionDefinition') : child;
		instanceMethodBody(definition, state)
			?.cursor()
			.iterate((node) => {
				if (scopeNodes.has(node.name)) return false;
				if (node.name !== 'AssignStatement') return;

				// In a chained assignment, each direct target precedes the last equals sign.
				const assignment = node.node;
				const equals = assignment.getChildren('AssignOp').at(-1);
				if (!equals) return false;
				for (
					let target = assignment.firstChild;
					target && target.to <= equals.from;
					target = target.nextSibling
				) {
					if (target.from === member.from || !isSelfMember(target, state)) continue;
					const property = target.getChild('PropertyName');
					if (property) names.add(state.sliceDoc(property.from, property.to));
				}
				return false;
			});
	}
	if (names.size === 0) return null;

	const property = member.getChild('PropertyName');
	return {
		from: token.name === '.' ? pos : token.from,
		to: property?.to ?? pos,
		options: Array.from(names, (label) => ({ label, type: 'property' }))
	};
};
