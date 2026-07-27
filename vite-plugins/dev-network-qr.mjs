import os from 'node:os'
import { execFileSync, spawnSync } from 'node:child_process'
import QRCode from 'qrcode'

function isPrivateIPv4(address) {
	const parts = address.split('.').map(Number)
	if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false
	const [a, b] = parts
	if (a === 10) return true
	if (a === 192 && b === 168) return true
	if (a === 172 && b >= 16 && b <= 31) return true
	return false
}

function scoreLanIPv4(address) {
	// Prefer home LAN 192.168.* (what phones usually share with the PC).
	if (address.startsWith('192.168.')) return 3
	if (address.startsWith('10.')) return 2
	if (isPrivateIPv4(address)) return 1
	return 0
}

function getLanIPv4() {
	const nets = os.networkInterfaces()
	/** @type {string[]} */
	const candidates = []

	for (const entries of Object.values(nets)) {
		for (const net of entries ?? []) {
			const family = net.family === 4 || net.family === 'IPv4'
			if (family && !net.internal && isPrivateIPv4(net.address)) {
				candidates.push(net.address)
			}
		}
	}

	candidates.sort((a, b) => scoreLanIPv4(b) - scoreLanIPv4(a))
	return candidates[0] ?? null
}

function getServerPort(server) {
	const address = server.httpServer?.address()
	if (typeof address === 'object' && address?.port) return address.port

	const fromConfig = server.config?.server?.port
	if (typeof fromConfig === 'number') return fromConfig

	return 5173
}

/**
 * Always announce the phone-friendly LAN URL.
 */
function resolveNetworkUrl(server) {
	const lan = getLanIPv4()
	if (!lan) return null

	const port = getServerPort(server)
	const https = Boolean(server.config?.server?.https)
	const protocol = https ? 'https' : 'http'
	return `${protocol}://${lan}:${port}/`
}

function copyToClipboard(text) {
	if (process.platform === 'win32') {
		execFileSync('clip', {
			input: text,
			stdio: ['pipe', 'ignore', 'ignore'],
			shell: true,
		})
		return
	}

	if (process.platform === 'darwin') {
		execFileSync('pbcopy', {
			input: text,
			stdio: ['pipe', 'ignore', 'ignore'],
		})
		return
	}

	const wayland = spawnSync('wl-copy', {
		input: text,
		stdio: ['pipe', 'ignore', 'ignore'],
	})

	if (wayland.status === 0) {
		return
	}

	execFileSync('xclip', ['-selection', 'clipboard'], {
		input: text,
		stdio: ['pipe', 'ignore', 'ignore'],
	})
}

/**
 * Dev-only Vite plugin: after server start, copy the LAN URL
 * to the clipboard and print a scannable QR code in the terminal.
 * @returns {import('vite').Plugin}
 */
export function devNetworkQrPlugin() {
	let done = false

	return {
		name: 'dev-network-qr',
		apply: 'serve',
		configureServer(server) {
			const announce = async () => {
				if (done) {
					return
				}

				const url = resolveNetworkUrl(server)
				if (!url) {
					return
				}

				done = true

				let copied = false
				try {
					copyToClipboard(url)
					copied = true
				} catch {
					// clipboard may be unavailable in some environments
				}

				let qr = ''
				try {
					qr = await QRCode.toString(url, {
						type: 'terminal',
						small: true,
						errorCorrectionLevel: 'L',
					})
				} catch {
					// terminal QR is optional
				}

				const lines = [
					'',
					`  Network: ${url}`,
					copied ? '  Copied to clipboard' : '  Could not copy to clipboard',
				]

				if (qr) {
					lines.push('', '  Scan to open on phone:', qr)
				} else {
					lines.push('', '  Could not render QR code', '')
				}

				server.config.logger.info(lines.join('\n'))
			}

			const httpServer = server.httpServer

			if (httpServer?.listening) {
				queueMicrotask(announce)
				return
			}

			httpServer?.once('listening', () => {
				// Wait until the socket has a real port.
				queueMicrotask(announce)
				setTimeout(announce, 50)
			})
		},
	}
}
