import * as vscode from 'vscode';

// 12 色高对比度调色板 (基于 HSV 黄金角跳变)
const DARK_THEME_COLORS = [
	'rgba(255, 140, 100, 0.15)', // 1. 珊瑚红
	'rgba(100, 220, 140, 0.15)', // 2. 薄荷绿
	'rgba(100, 160, 255, 0.15)', // 3. 天蓝
	'rgba(255, 100, 220, 0.15)', // 4. 品红
	'rgba(255, 210, 100, 0.15)', // 5. 琥珀黄
	'rgba(100, 255, 230, 0.15)', // 6. 青松石
	'rgba(200, 100, 255, 0.15)', // 7. 紫罗兰
	'rgba(255, 180, 80, 0.15)',  // 8. 橙色
	'rgba(80, 200, 100, 0.15)',  // 9. 翠绿
	'rgba(100, 180, 255, 0.15)', // 10. 湖蓝
	'rgba(255, 100, 160, 0.15)', // 11. 玫瑰粉
	'rgba(220, 255, 100, 0.15)'  // 12. 柠檬绿
];

let decorationTypes: vscode.TextEditorDecorationType[] = [];
let timeout: NodeJS.Timeout | undefined;
let lastKnownVersion: number = -1;

export function activate(context: vscode.ExtensionContext) {
	console.log('🌈 Lisp Rainbow Background activated.');
	createDecorations();

	context.subscriptions.push(
		vscode.workspace.onDidChangeConfiguration(e => {
			if (e.affectsConfiguration('lispRainbowBg')) {
				disposeDecorations();
				createDecorations();
				triggerUpdate(true);
			}
		})
	);

	context.subscriptions.push(
		vscode.window.onDidChangeActiveTextEditor(editor => {
			if (editor) {
				lastKnownVersion = -1;
				triggerUpdate(true);
			}
		})
	);

	context.subscriptions.push(
		vscode.workspace.onDidChangeTextDocument(event => {
			const editor = vscode.window.activeTextEditor;
			if (!editor || event.document !== editor.document) return;

			const isLargeChange = event.contentChanges.some(change =>
				change.text.length > 500 || change.rangeLength > 500
			);
			const versionJump = event.document.version - lastKnownVersion > 5;

			triggerUpdate(isLargeChange || versionJump);
		})
	);

	if (vscode.window.activeTextEditor) {
		triggerUpdate(true);
	}
}

function createDecorations() {
	decorationTypes = DARK_THEME_COLORS.map(color =>
		vscode.window.createTextEditorDecorationType({
			backgroundColor: color,
			isWholeLine: false
		})
	);
}

function disposeDecorations() {
	decorationTypes.forEach(dt => dt.dispose());
	decorationTypes = [];
}

function triggerUpdate(forceFullScan: boolean) {
	if (timeout) clearTimeout(timeout);
	const delay = forceFullScan ? 300 : 100;
	timeout = setTimeout(() => updateBrackets(), delay);
}

function updateBrackets() {
	const editor = vscode.window.activeTextEditor;
	if (!editor) return;

	const document = editor.document;
	lastKnownVersion = document.version;
	const text = document.getText();
	const len = text.length;
	const colorCount = DARK_THEME_COLORS.length;

	const ranges: vscode.Range[][] = Array.from({ length: colorCount }, () => []);

	let depth = 0;
	let startOffset = -1;
	let i = 0;
	let char: string;

	while (i < len) {
		char = text[i];

		if (char === '(' || char === '{' || char === '[') {
			if (depth > 0 && startOffset !== -1) {
				const colorIndex = (depth - 1) % colorCount;
				if (startOffset < i) {
					ranges[colorIndex].push(new vscode.Range(
						document.positionAt(startOffset),
						document.positionAt(i)
					));
				}
			}
			depth++;
			startOffset = i;
		} else if (char === ')' || char === '}' || char === ']') {
			if (depth > 0 && startOffset !== -1) {
				const colorIndex = (depth - 1) % colorCount;
				ranges[colorIndex].push(new vscode.Range(
					document.positionAt(startOffset),
					document.positionAt(i + 1)
				));
			}
			depth--;
			if (depth < 0) depth = 0;
			startOffset = (depth > 0) ? i + 1 : -1;
		}
		i++;
	}

	for (let k = 0; k < colorCount; k++) {
		editor.setDecorations(decorationTypes[k], ranges[k]);
	}
}

export function deactivate() {
	if (timeout) clearTimeout(timeout);
	disposeDecorations();
}