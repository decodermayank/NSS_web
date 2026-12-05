import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib"
import fontkit from "@pdf-lib/fontkit"
import * as fs from "fs"
import * as path from "path"
import QRCode from "qrcode"
import {
  DEFAULT_CERTIFICATE_LAYOUT,
  type ICertificateLayoutConfig,
  type ITextElementConfig,
} from "@/lib/certificateLayout"

// A4 Landscape in points (297mm x 210mm)
const MM_TO_PT = 72 / 25.4
const PAGE_WIDTH_PT = 297 * MM_TO_PT // ~841.89
const PAGE_HEIGHT_PT = 210 * MM_TO_PT // ~595.28

function mmToPt(mm: number): number {
  return mm * MM_TO_PT
}

function parseHexColor(hex: string | undefined) {
  const clean = (hex || "#1e293b").replace("#", "")
  if (clean.length !== 6) return rgb(0.12, 0.16, 0.23)
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return rgb(0.12, 0.16, 0.23)
  }
  return rgb(r, g, b)
}

async function fetchImageBytes(url: string): Promise<{ bytes: Uint8Array; isPng: boolean } | null> {
  if (!url) return null
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const contentType = res.headers.get("content-type") || ""
    const ab = await res.arrayBuffer()
    const bytes = new Uint8Array(ab)
    const isPng =
      contentType.includes("png") ||
      url.toLowerCase().includes(".png") ||
      (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return { bytes, isPng }
  } catch {
    return null
  }
}

function loadFontFile(fileName: string): Buffer | null {
  try {
    const p = path.join(process.cwd(), "lib", "fonts", fileName)
    if (fs.existsSync(p)) return fs.readFileSync(p)
    return null
  } catch {
    return null
  }
}

export interface CertificateRenderInput {
  certificateNumber: string
  studentName: string
  collegeName?: string
  title: string
  score?: number
  totalPoints?: number
  percentage?: number
  showScore?: boolean
  issuedAt: Date | string
  templateUrl?: string
  layout?: ICertificateLayoutConfig
  verifyUrl: string
}

export async function generateCertificatePDF(
  input: CertificateRenderInput
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  pdfDoc.registerFontkit(fontkit)
  const page = pdfDoc.addPage([PAGE_WIDTH_PT, PAGE_HEIGHT_PT])

  const layout: ICertificateLayoutConfig = {
    ...DEFAULT_CERTIFICATE_LAYOUT,
    ...(input.layout || {}),
  }

  // Embed standard fonts (Arial -> Helvetica, Times -> TimesRoman, Courier -> Courier)
  const fonts: Record<string, PDFFont> = {
    "Arial-normal": await pdfDoc.embedFont(StandardFonts.Helvetica),
    "Arial-bold": await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    "Arial-italic": await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
    "Arial-bolditalic": await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique),
    "Times-normal": await pdfDoc.embedFont(StandardFonts.TimesRoman),
    "Times-bold": await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
    "Times-italic": await pdfDoc.embedFont(StandardFonts.TimesRomanItalic),
    "Times-bolditalic": await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic),
    "Courier-normal": await pdfDoc.embedFont(StandardFonts.Courier),
    "Courier-bold": await pdfDoc.embedFont(StandardFonts.CourierBold),
    "Courier-italic": await pdfDoc.embedFont(StandardFonts.CourierOblique),
    "Courier-bolditalic": await pdfDoc.embedFont(StandardFonts.CourierBoldOblique),
  }

  // Embed NotoSansDevanagari if available for Hindi/Devanagari strings
  const devRegularBytes = loadFontFile("NotoSansDevanagari-Regular.ttf")
  const devBoldBytes = loadFontFile("NotoSansDevanagari-Bold.ttf")
  const devRegularFont = devRegularBytes ? await pdfDoc.embedFont(devRegularBytes) : null
  const devBoldFont = devBoldBytes ? await pdfDoc.embedFont(devBoldBytes) : devRegularFont

  const pickFont = (el: ITextElementConfig, text: string): { font: PDFFont; safeText: string } => {
    const hasNonLatin = /[^\u0000-\u00FF]/.test(text)
    if (hasNonLatin) {
      if (devRegularFont) {
        return { font: el.bold && devBoldFont ? devBoldFont : devRegularFont, safeText: text }
      }
      // Strip non-WinAnsi characters only if no Unicode font is available
      return { font: fonts["Arial-normal"], safeText: text.replace(/[^\u0000-\u00FF]/g, "") }
    }

    const family = el.font || "Arial"
    const style =
      el.bold && el.italic
        ? "bolditalic"
        : el.bold
          ? "bold"
          : el.italic
            ? "italic"
            : "normal"
    return { font: fonts[`${family}-${style}`] || fonts["Arial-normal"], safeText: text }
  }

  // 1. Background template or clean default NSS frame
  let drewBg = false
  if (input.templateUrl) {
    const bg = await fetchImageBytes(input.templateUrl)
    if (bg) {
      try {
        const img = bg.isPng
          ? await pdfDoc.embedPng(bg.bytes)
          : await pdfDoc.embedJpg(bg.bytes)
        page.drawImage(img, {
          x: 0,
          y: 0,
          width: PAGE_WIDTH_PT,
          height: PAGE_HEIGHT_PT,
        })
        drewBg = true
      } catch {
        drewBg = false
      }
    }
  }

  if (!drewBg) {
    page.drawRectangle({
      x: 18,
      y: 18,
      width: PAGE_WIDTH_PT - 36,
      height: PAGE_HEIGHT_PT - 36,
      borderColor: rgb(0.12, 0.25, 0.56),
      borderWidth: 3,
      color: rgb(0.99, 0.99, 1),
    })
    page.drawRectangle({
      x: 26,
      y: 26,
      width: PAGE_WIDTH_PT - 52,
      height: PAGE_HEIGHT_PT - 52,
      borderColor: rgb(0.85, 0.65, 0.2),
      borderWidth: 1,
    })
    const headerFont = fonts["Times-bold"]
    const headerText = "NATIONAL SERVICE SCHEME (NSS) - GAUTAM BUDDHA UNIVERSITY"
    const hw = headerFont.widthOfTextAtSize(headerText, 14)
    page.drawText(headerText, {
      x: (PAGE_WIDTH_PT - hw) / 2,
      y: PAGE_HEIGHT_PT - 75,
      size: 14,
      font: headerFont,
      color: rgb(0.12, 0.25, 0.56),
    })
    const subFont = fonts["Times-italic"]
    const subText = "This is to certify that"
    const sw = subFont.widthOfTextAtSize(subText, 14)
    page.drawText(subText, {
      x: (PAGE_WIDTH_PT - sw) / 2,
      y: PAGE_HEIGHT_PT - 190,
      size: 14,
      font: subFont,
      color: rgb(0.35, 0.4, 0.48),
    })
  }

  const drawTextElement = (el: ITextElementConfig | undefined, rawText: string) => {
    if (!el || !el.visible || !rawText) return
    let text = rawText.trim()
    if (!text) return
    if (el.uppercase) text = text.toUpperCase()
    const { font, safeText } = pickFont(el, text)
    if (!safeText) return
    const size = Math.max(6, Math.min(72, el.size || 12))
    const textWidth = font.widthOfTextAtSize(safeText, size)
    const align = el.align || "center"
    const baseX = mmToPt(el.x)
    const xPt =
      align === "left"
        ? baseX
        : align === "right"
          ? baseX - textWidth
          : baseX - textWidth / 2
    const yPt = PAGE_HEIGHT_PT - mmToPt(el.y) - size * 0.35
    page.drawText(safeText, {
      x: xPt,
      y: yPt,
      size,
      font,
      color: parseHexColor(el.color),
    })
  }

  const formattedDate = new Date(input.issuedAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })

  const scoreStr =
    input.score !== undefined
      ? input.totalPoints
        ? `${input.score}/${input.totalPoints}`
        : String(input.score)
      : ""
  const pctStr = input.percentage !== undefined ? `${input.percentage}%` : ""

  const replaceTokens = (tpl: string) =>
    tpl
      .replace(/\{score\}|\[score\]/gi, scoreStr)
      .replace(/\{percentage\}|\[percentage\]/gi, pctStr)
      .replace(/\{marks\}|\[marks\]/gi, scoreStr)
      .replace(/\{name\}|\[name\]/gi, input.studentName || "")
      .replace(/\{college\}|\[college\]/gi, input.collegeName || "")
      .replace(/\{title\}|\[title\]/gi, input.title || "")
      .replace(/\{date\}|\[date\]/gi, formattedDate)
      .replace(/\{cert_id\}|\[cert_id\]/gi, input.certificateNumber)

  drawTextElement(layout.name, input.studentName)
  drawTextElement(layout.college, input.collegeName || "")
  drawTextElement(layout.title, input.title)

  if (layout.score?.visible && input.showScore && scoreStr) {
    const format = layout.score.format || "Score: {score} ({percentage})"
    drawTextElement(layout.score, replaceTokens(format))
  }

  drawTextElement(layout.date, `Issued: ${formattedDate}`)
  drawTextElement(layout.cert_id, `ID: ${input.certificateNumber}`)

  if (Array.isArray(layout.custom)) {
    for (const customEl of layout.custom) {
      if (customEl?.visible && customEl.text) {
        drawTextElement(customEl, replaceTokens(customEl.text))
      }
    }
  }

  // 2. Embed QR code
  if (layout.qr_code?.visible) {
    try {
      const qrBuffer = await QRCode.toBuffer(input.verifyUrl, {
        type: "png",
        width: 240,
        margin: 1,
        color: { dark: "#0f172a", light: "#ffffff" },
      })
      const qrImg = await pdfDoc.embedPng(qrBuffer)
      const qrSizePt = mmToPt(layout.qr_code.size || 25)
      const qrX = mmToPt(layout.qr_code.x) - qrSizePt / 2
      const qrY = PAGE_HEIGHT_PT - mmToPt(layout.qr_code.y) - qrSizePt / 2
      page.drawImage(qrImg, {
        x: qrX,
        y: qrY,
        width: qrSizePt,
        height: qrSizePt,
      })
    } catch (err) {
      console.error("QR generation failed during certificate PDF render:", err)
    }
  }

  return await pdfDoc.save()
}
