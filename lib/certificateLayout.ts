export interface ITextElementConfig {
  x: number // mm from left (A4 Landscape width = 297mm)
  y: number // mm from top (A4 Landscape height = 210mm)
  size: number // font size in pt
  color: string // hex e.g. "#202124"
  font: "Arial" | "Times" | "Courier"
  align?: "left" | "center" | "right"
  uppercase?: boolean
  visible: boolean
  bold: boolean
  italic: boolean
}

export interface ICertificateLayoutConfig {
  name: ITextElementConfig
  college: ITextElementConfig
  title: ITextElementConfig
  score: ITextElementConfig & { format?: string }
  date: ITextElementConfig
  cert_id: ITextElementConfig
  qr_code: { x: number; y: number; size: number; visible: boolean }
  custom: Array<ITextElementConfig & { text: string }>
}

export const DEFAULT_CERTIFICATE_LAYOUT: ICertificateLayoutConfig = {
  name: { x: 148.5, y: 105, size: 28, color: "#1e293b", font: "Times", align: "center", uppercase: false, visible: true, bold: true, italic: false },
  college: { x: 148.5, y: 120, size: 14, color: "#475569", font: "Arial", align: "center", uppercase: false, visible: true, bold: false, italic: false },
  title: { x: 148.5, y: 135, size: 16, color: "#0f172a", font: "Arial", align: "center", uppercase: false, visible: true, bold: true, italic: false },
  score: { x: 148.5, y: 148, size: 12, color: "#334155", font: "Arial", align: "center", uppercase: false, visible: false, bold: false, italic: false, format: "Score: {score} ({percentage})" },
  date: { x: 70, y: 180, size: 11, color: "#334155", font: "Arial", align: "center", uppercase: false, visible: true, bold: false, italic: false },
  cert_id: { x: 220, y: 180, size: 10, color: "#475569", font: "Courier", align: "center", uppercase: false, visible: true, bold: false, italic: false },
  qr_code: { x: 252, y: 148, size: 26, visible: true },
  custom: [],
}
