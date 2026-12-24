"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MAX_STEPS = 50;
/** ドラッグや連続入力を1回の操作としてまとめる時間 */
const SETTLE_MS = 400;

function isSame<T extends object>(a: T, b: T): boolean {
	return (Object.keys(a) as (keyof T)[]).every((key) => a[key] === b[key]);
}

/**
 * 編集内容（1階層のオブジェクト）の変化を記録し、元に戻す / やり直すを提供する。
 * 値は同一性で比べるので、変えていない項目は同じ参照のまま渡すこと。
 */
export function useUndoHistory<T extends object>(
	current: T,
	apply: (state: T) => void,
	/** true のあいだは記録しない（日本語入力の変換中など） */
	paused = false,
) {
	const historyRef = useRef({ stack: [current], index: 0 });
	const currentRef = useRef(current);
	currentRef.current = current;
	const [, setVersion] = useState(0);

	const record = useCallback(() => {
		const { stack, index } = historyRef.current;
		if (isSame(currentRef.current, stack[index])) return;
		const next = [...stack.slice(0, index + 1), currentRef.current].slice(
			-MAX_STEPS,
		);
		historyRef.current = { stack: next, index: next.length - 1 };
		setVersion((v) => v + 1);
	}, []);

	useEffect(() => {
		const { stack, index } = historyRef.current;
		if (paused || isSame(current, stack[index])) return;
		const timer = setTimeout(record, SETTLE_MS);
		return () => clearTimeout(timer);
	}, [current, paused, record]);

	const move = (step: -1 | 1) => {
		// まとめ待ちの変更を取りこぼさない
		record();
		const { stack, index } = historyRef.current;
		const target = stack[index + step];
		if (!target) return;
		historyRef.current = { stack, index: index + step };
		apply(target);
		setVersion((v) => v + 1);
	};

	const { stack, index } = historyRef.current;
	return {
		undo: () => move(-1),
		redo: () => move(1),
		canUndo: index > 0 || !isSame(current, stack[index]),
		canRedo: index < stack.length - 1 && isSame(current, stack[index]),
	};
}
