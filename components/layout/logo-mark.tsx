/** ロゴマーク（ドット絵の顔）。app/icon.svg と同じ形 */
export function LogoMark({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 8 8"
			shapeRendering="crispEdges"
			aria-hidden="true"
			className={className}
		>
			<path fill="#ffd028" d="M1 0h6v1h1v6H7v1H1V7H0V1h1z" />
			<path
				fill="#161616"
				d="M2 2h1v2H2zM5 2h1v2H5zM1 5h1v1H1zM6 5h1v1H6zM2 6h4v1H2z"
			/>
		</svg>
	);
}
