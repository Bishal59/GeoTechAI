export function Toolbar({ children }: { children: React.ReactNode }) {
	return (
		<div
			style={{
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				gap: '8px',
				flexWrap: 'wrap',
				width: '40%',
				padding: '10px 16px',
				borderRadius: '12px',
				backgroundColor: '#171717', // solid black background
				border: '1px solid #262626', // subtle dark gray border
				boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
				backdropFilter: 'blur(10px)',
				WebkitBackdropFilter: 'blur(10px)',
				userSelect: 'none',
				zIndex: 50,
				position: 'absolute',
				top: 35,
				left: '38%',
				transform: 'translateX(-50%)'
			}}
		>
			{children}
		</div>
	);
}
