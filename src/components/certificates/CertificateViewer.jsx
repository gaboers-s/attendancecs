function renderFooterWithSup(text) {
	if (!text) return null
	const parts = []
	const re = /(\b\d{1,2})(st|nd|rd|th)\b/g
	let last = 0
	let match
	let i = 0
	while ((match = re.exec(text)) !== null) {
		if (match.index > last) parts.push(<span key={`t${i++}`}>{text.slice(last, match.index)}</span>)
		parts.push(<span key={`d${i++}`}>{match[1]}<sup style={{ fontSize: '0.55em', verticalAlign: 'super', lineHeight: 0 }}>{match[2]}</sup></span>)
		last = re.lastIndex
	}
	if (last < text.length) parts.push(<span key={`t${i++}`}>{text.slice(last)}</span>)
	return parts.length ? parts : text
}

function replaceTokens(text, values) {
	return (text || '').replace(/\{(student_name|event_name|event_date|venue|course|student_id|organizers)\}/g, (_, key) => values[key] || '')
}

export default function CertificateViewer({ template, studentName, values, certificateRef }) {
	const footerText = replaceTokens(template.footer || 'Given on {event_date} at {venue}.', values)
	const bodyText = replaceTokens(template.body || 'In recognition of your active participation and valuable contribution to the activity.', values)
	const navy = template.accentColor || '#174779'
	const name = studentName || 'NAME'
	const nameLength = name.length
	const nameFontSize = nameLength > 28 ? '6.8cqw' : nameLength > 22 ? '7.4cqw' : nameLength > 16 ? '8cqw' : '8cqw'

	const sizes = {
		title: '6.36cqw',
		subtitle: '2.23cqw',
		intro: '1.91cqw',
		body: '1.7cqw',
		footer: '1.64cqw',
		logoContainerW: '11.66cqw',
		logoContainerH: '7.95cqw',
		logoTop: '9%',
		logoEdge: '5%',
	}

	return (
		<div
			ref={certificateRef}
			className="relative mx-auto overflow-hidden bg-white text-black select-none"
			style={{
				width: '100%',
				aspectRatio: '297 / 210',
				containerType: 'inline-size',
				fontFamily: '"Cormorant Garamond", "Times New Roman", serif',
				'--certificate-title-size': sizes.title,
				'--certificate-subtitle-size': sizes.subtitle,
				'--certificate-intro-size': sizes.intro,
				'--certificate-body-size': sizes.body,
				'--certificate-footer-size': sizes.footer,
			}}
		>
			<svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden="true">
				<g opacity="0.045" fill="none" stroke="#6b7280" strokeWidth="0.18">
					<path d="M-7 52 C 30 37, 52 74, 37 104 C 22 134, 52 156, 30 186" />
					<path d="M4 45 C 42 33, 64 71, 49 101 C 34 131, 64 153, 42 183" />
					<path d="M16 48 C 53 39, 71 74, 56 104 C 42 134, 68 157, 48 184" />
					<path d="M304 52 C 267 37, 245 74, 260 104 C 275 134, 245 156, 267 186" />
					<path d="M293 45 C 255 33, 233 71, 248 101 C 263 131, 233 153, 255 183" />
					<path d="M281 48 C 244 39, 226 74, 241 104 C 255 134, 229 157, 249 184" />
					<path d="M74 175 C 111 160, 141 190, 178 175 C 215 160, 245 187, 282 175" />
					<path d="M67 184 C 107 169, 146 196, 181 184 C 217 169, 250 193, 285 184" />
				</g>
			</svg>

			<div className="pointer-events-none absolute" style={{ inset: '1.2%', border: `0.18cqw solid ${navy}` }} />
			<div className="pointer-events-none absolute" style={{ inset: '2.5%', border: `0.09cqw solid ${navy}` }} />
			<div className="pointer-events-none absolute" style={{ inset: '4%', border: `0.09cqw solid ${navy}` }} />

			{template.leftLogo && (
				<div className="absolute flex items-center justify-center" style={{ left: '5%', top: '9%', width: '11.66cqw', height: '7.95cqw' }}>
					<img src={template.leftLogo} alt="Computer Society logo" crossOrigin="anonymous" style={{ display: 'block', width: 'auto', height: 'auto', maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
				</div>
			)}
			{template.rightLogo && (
				<div className="absolute flex items-center justify-center" style={{ right: '5%', top: '9%', width: '11.66cqw', height: '7.95cqw' }}>
					<img src={template.rightLogo} alt="STI Alabang logo" crossOrigin="anonymous" style={{ display: 'block', width: 'auto', height: 'auto', maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
				</div>
			)}

			<div className="absolute w-full text-center" style={{ top: '27%', left: 0, transform: 'translateY(-50%)' }}>
				<h1 className="m-0 font-bold text-black" style={{ fontSize: 'var(--certificate-title-size)', letterSpacing: '0.04em', lineHeight: 0.95, fontFamily: '"Cormorant Garamond", "Times New Roman", serif' }}>
					{template.title || 'CERTIFICATE'}
				</h1>
			</div>

			<div className="absolute flex w-full items-center justify-center" style={{ top: '38%', left: 0, transform: 'translateY(-50%)' }}>
				<div className="flex items-center justify-center" style={{ width: '62%', gap: '1.2cqw' }}>
					<div className="flex flex-1 items-center" style={{ gap: '0.8cqw' }}>
						<div className="flex-1" style={{ height: '0.09cqw', background: navy }} />
						<div style={{ width: '0.55cqw', height: '0.55cqw', background: navy, transform: 'rotate(45deg)', flexShrink: 0 }} />
					</div>
					<span className="shrink-0 whitespace-nowrap" style={{ fontSize: 'var(--certificate-subtitle-size)', letterSpacing: '0.28em', fontFamily: '"Cormorant Garamond", "Times New Roman", serif', color: '#111', fontWeight: 400 }}>
						{template.subtitleLine || 'OF APPRECIATION'}
					</span>
					<div className="flex flex-1 items-center" style={{ gap: '0.8cqw' }}>
						<div style={{ width: '0.55cqw', height: '0.55cqw', background: navy, transform: 'rotate(45deg)', flexShrink: 0 }} />
						<div className="flex-1" style={{ height: '0.09cqw', background: navy }} />
					</div>
				</div>
			</div>

			<div className="absolute w-full text-center" style={{ top: '46.5%', left: 0, transform: 'translateY(-50%)' }}>
				<p className="m-0" style={{ fontFamily: '"Montserrat", "Poppins", sans-serif', fontSize: 'var(--certificate-intro-size)', color: '#777777', fontWeight: 400 }}>
					{template.intro || 'This certificate is given to:'}
				</p>
			</div>

			<div className="absolute w-full text-center" style={{ top: '55.5%', left: 0, transform: 'translateY(-50%)', padding: '0 8%' }}>
				<p className="m-0 text-black" style={{ fontFamily: '"Cormorant Garamond", "Times New Roman", serif', fontSize: nameFontSize, fontWeight: 400, lineHeight: 0.98, whiteSpace: nameLength > 28 ? 'normal' : 'nowrap' }}>
					{name}
				</p>
			</div>

			<div className="absolute flex w-full items-center justify-center" style={{ top: '65.5%', left: 0, transform: 'translateY(-50%)' }}>
				<div className="flex items-center justify-center" style={{ width: '44%' }}>
					<div className="flex-1" style={{ height: '0.09cqw', background: navy }} />
					<svg viewBox="0 0 120 36" style={{ width: '6cqw', height: '1.8cqw', overflow: 'visible', flexShrink: 0 }} aria-hidden="true">
						<line x1="0" y1="18" x2="42" y2="18" stroke={navy} strokeWidth="2" />
						<line x1="78" y1="18" x2="120" y2="18" stroke={navy} strokeWidth="2" />
						<path d="M42 18 Q50 10 60 18 Q50 26 42 18 Z" fill="none" stroke={navy} strokeWidth="1.5" />
						<path d="M78 18 Q70 10 60 18 Q70 26 78 18 Z" fill="none" stroke={navy} strokeWidth="1.5" />
						<polygon points="60,6 66,18 60,30 54,18" fill={navy} />
						<circle cx="30" cy="18" r="2.2" fill={navy} />
						<circle cx="90" cy="18" r="2.2" fill={navy} />
					</svg>
					<div className="flex-1" style={{ height: '0.09cqw', background: navy }} />
				</div>
			</div>

			<div className="absolute w-full text-center" style={{ top: '69.5%', left: 0 }}>
				<p className="mx-auto m-0 text-black" style={{ width: '65%', fontSize: 'var(--certificate-body-size)', lineHeight: 1.4, fontFamily: '"Cormorant Garamond", "Times New Roman", serif' }}>
					{bodyText}
				</p>
			</div>

			<div className="absolute w-full text-center" style={{ top: '82.5%', left: 0, transform: 'translateY(-50%)', padding: '0 8%' }}>
				<p className="m-0 text-black" style={{ fontSize: 'var(--certificate-footer-size)', lineHeight: 1.3, fontFamily: '"Cormorant Garamond", "Times New Roman", serif' }}>
					{renderFooterWithSup(footerText)}
				</p>
			</div>
		</div>
	)
}