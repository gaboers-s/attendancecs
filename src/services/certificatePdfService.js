function waitForImages(root) {
	const images = Array.from(root.querySelectorAll('img'))
	return Promise.all(images.map(async (img) => {
		if (!img.complete || img.naturalWidth === 0) {
			await new Promise((resolve) => {
				img.addEventListener('load', resolve, { once: true })
				img.addEventListener('error', resolve, { once: true })
			})
		}
		if (img.decode) {
			try { await img.decode() } catch { /* ignore */ }
		}
	}))
}

async function renderCertificateCanvas(element, captureWidth = 1754, captureHeight = 1240) {
	if (!element) throw new Error('Certificate preview is not ready.')
	await Promise.all([
		document.fonts?.ready ?? Promise.resolve(),
		waitForImages(element),
	])
	await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

	const html2canvas = (await import('html2canvas')).default
	const clone = element.cloneNode(true)
	const wrapper = document.createElement('div')
	wrapper.style.position = 'fixed'
	wrapper.style.left = '-10000px'
	wrapper.style.top = '0'
	wrapper.style.width = `${captureWidth}px`
	wrapper.style.height = `${captureHeight}px`
	wrapper.style.zIndex = '-1'
	wrapper.style.background = '#ffffff'
	clone.style.width = `${captureWidth}px`
	clone.style.height = `${captureHeight}px`
	clone.style.maxWidth = 'none'
	clone.style.margin = '0'
	wrapper.appendChild(clone)
	document.body.appendChild(wrapper)

	try {
		await waitForImages(clone)
		return await html2canvas(clone, {
			scale: 1,
			useCORS: true,
			allowTaint: false,
			backgroundColor: '#ffffff',
			width: captureWidth,
			height: captureHeight,
			windowWidth: captureWidth,
			windowHeight: captureHeight,
			logging: false,
		})
	} finally {
		document.body.removeChild(wrapper)
	}
}

export async function generateCertificatePdfBlob(element) {
	const canvas = await renderCertificateCanvas(element, 1403, 992)
	const { jsPDF } = await import('jspdf')
	const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
	const imgData = canvas.toDataURL('image/jpeg', 0.62)
	pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210, undefined, 'FAST')
	return pdf.output('blob')
}

export async function generateCertificatePdfDataUrl(element, format = 'image/jpeg', quality = 0.62) {
	const blob = await generateCertificatePdfBlob(element)
	return await new Promise((resolve, reject) => {
		const reader = new FileReader()
		reader.onload = () => resolve(reader.result)
		reader.onerror = () => reject(new Error('Could not read certificate PDF.'))
		reader.readAsDataURL(blob)
	})
}

export async function exportCertificatePdf(element, fileName) {
	const canvas = await renderCertificateCanvas(element)
	const { jsPDF } = await import('jspdf')
	const imgData = canvas.toDataURL('image/png')
	const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
	pdf.addImage(imgData, 'PNG', 0, 0, 297, 210, undefined, 'FAST')
	pdf.save(fileName)
}
