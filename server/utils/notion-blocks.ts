import { isIP } from 'node:net'
import { isSafeRemoteUrl } from './content-security'

type NotionRichText = { plain_text?: string; href?: string | null; annotations?: { bold?: boolean; italic?: boolean; code?: boolean } }
export type NotionBlock = { type: string; [key: string]: unknown }
export interface EvidenceImage {
  url: string
  alt: string
  caption: string
  source_urls: string[]
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

function safeHttpsUrl(value: string): URL | null {
  if (!isSafeRemoteUrl(value)) return null
  const url = new URL(value)
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (url.username || url.password || url.port || isIP(host) || !host.includes('.') || /\.(localhost|local|internal|test|invalid)$/.test(host)) return null
  return url
}

function safeImageUrl(value: string, allowedHosts: string): boolean {
  const url = safeHttpsUrl(value)
  if (!url || url.search || url.hash || !/\.(png|jpe?g|webp|avif)$/i.test(url.pathname)) return false
  // Expiring Discord media is never a durable evidence asset, even if misconfigured.
  if (/(^|\.)(discordapp\.(com|net)|discord\.com)$/.test(url.hostname)) return false
  const hosts = ['www.pwijaya.com', ...allowedHosts.split(',').map(host => host.trim().toLowerCase()).filter(Boolean)]
  return hosts.includes(url.hostname)
}

function renderRichText(nodes: NotionRichText[] = [], strictLinks = false): string {
  return nodes.map(node => {
    let value = escapeHtml(node.plain_text ?? '')
    if (node.annotations?.code) value = `<code>${value}</code>`
    if (node.annotations?.bold) value = `<strong>${value}</strong>`
    if (node.annotations?.italic) value = `<em>${value}</em>`
    const href = node.href && (strictLinks ? safeHttpsUrl(node.href) : /^https?:\/\//i.test(node.href)) ? node.href : null
    return href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${value}</a>` : value
  }).join('')
}

function evidenceImage(block: NotionBlock, allowedHosts: string): EvidenceImage | null {
  if (block.type !== 'image') return null
  if (!block.image || typeof block.image !== 'object' || Array.isArray(block.image)) return null
  const data = block.image as { type?: string; external?: { url?: string }; file?: { url?: string }; caption?: NotionRichText[] } | undefined
  const url = data?.type === 'external' ? data.external?.url : data?.type === 'file' ? data.file?.url : undefined
  if (typeof url !== 'string' || !Array.isArray(data?.caption)
    || !data.caption.every(node => node && typeof node === 'object' && typeof node.plain_text === 'string'
      && (node.href == null || typeof node.href === 'string'))) return null
  const caption = data?.caption?.map(node => node.plain_text ?? '').join('') ?? ''
  if (!url || !safeImageUrl(url, allowedHosts) || !caption.trim()) return null
  return {
    url,
    alt: caption,
    caption,
    source_urls: [...new Set((data?.caption ?? []).flatMap(node => node.href && safeHttpsUrl(node.href) ? [node.href] : []))],
  }
}

export function getEvidenceImages(blocks: NotionBlock[], allowedHosts = ''): EvidenceImage[] {
  return blocks.flatMap(block => {
    const image = evidenceImage(block, allowedHosts)
    return image ? [image] : []
  })
}

export function renderNotionBlocks(blocks: NotionBlock[], allowedHosts = ''): string {
  return blocks.map(block => {
    if (block.type === 'image') {
      const image = evidenceImage(block, allowedHosts)
      if (!image) return ''
      const data = block.image as { caption: NotionRichText[] }
      return `<figure><img data-research-evidence="true" src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer"><figcaption>${renderRichText(data.caption, true)}</figcaption></figure>`
    }
    const data = block[block.type] as { rich_text?: NotionRichText[] } | undefined
    const text = renderRichText(data?.rich_text)
    if (!text) return ''
    if (block.type === 'heading_1') return `<h1>${text}</h1>`
    if (block.type === 'heading_2') return `<h2>${text}</h2>`
    if (block.type === 'heading_3') return `<h3>${text}</h3>`
    if (block.type === 'bulleted_list_item') return `<ul><li>${text}</li></ul>`
    if (block.type === 'numbered_list_item') return `<ol><li>${text}</li></ol>`
    if (block.type === 'quote') return `<blockquote>${text}</blockquote>`
    return block.type === 'paragraph' ? `<p>${text}</p>` : ''
  }).join('\n')
}
