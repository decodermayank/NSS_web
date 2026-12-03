import { PDFDocument, StandardFonts, rgb } from "pdf-lib"
import * as fs from "fs"
import * as path from "path"
import { toDataURL } from "qrcode"

interface IDCardData {
  // Personal Info
  name: string
  nameHindi?: string
  photo?: string
  signature?: string
  bloodGroup?: string
  email?: string
  mobileNo?: string
  
  // Institution Info
  institutionName: string
  schoolName?: string
  enrollment?: string
  institutionalIdCard?: string
  formNo?: string
  
  // Project Info
  projectName?: string
  role?: string
  
  // Address
  addressType?: "hostler" | "dayscholar" | string
  hostelAddress?: string
  homeAddress?: string
  
  // Coordinator & Program Officer Info
  coordinatorName?: string
  coordinatorSign?: string
  programOfficerName?: string
  programOfficerSign?: string
  unitNo?: string
  volunteerId?: string
  dateOfIssue?: string
}

function loadLocalFile(relPath: string) {
  return fs.readFileSync(path.join(process.cwd(), relPath))
}

async function imageToBuffer(src?: string): Promise<Buffer | null> {
  if (!src) return null
  try {
    if (src.startsWith("data:image/")) {
      const base64 = src.split(",")[1] || ""
      return Buffer.from(base64, "base64")
    }
    if (src.startsWith("http://") || src.startsWith("https://")) {
      const res = await fetch(src)
      if (!res.ok) return null
      const ab = await res.arrayBuffer()
      return Buffer.from(ab)
    }
    const p = src.startsWith("/") ? path.join(process.cwd(), "public", src) : path.join(process.cwd(), src)
    if (fs.existsSync(p)) return fs.readFileSync(p)
  } catch (e) {
    console.error("imageToBuffer error:", e)
  }
  return null
}

async function generateQRCode(data: string): Promise<Buffer> {
  try {
    const qrCodeDataUrl = await toDataURL(data, {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      width: 600,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    })
    const base64 = qrCodeDataUrl.split(",")[1] || ""
    return Buffer.from(base64, "base64")
  } catch (error) {
    console.error("QR Code generation error:", error)
    throw error
  }
}

export async function generateVolunteerIDCard(data: IDCardData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()

  // Classic crisp official ID card typography
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontMedium = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  // Standard CR80 ID card size: 85.6mm x 54mm (~3.375in x 2.125in) in PDF points (72 DPI)
  const MM_TO_PT = 72 / 25.4
  const cardWidth = 85.6 * MM_TO_PT // ~242.65 pt
  const cardHeight = 54 * MM_TO_PT  // ~153.07 pt

  // Cohesive color palette
  const navy = rgb(0.06, 0.19, 0.44)
  const crimson = rgb(0.82, 0.18, 0.22)
  const cardBg = rgb(0.985, 0.988, 0.995)
  const labelColor = rgb(0.35, 0.4, 0.48)
  const valueColor = rgb(0.09, 0.11, 0.15)
  const dividerColor = rgb(0.84, 0.87, 0.92)

  const truncate = (text: string, maxLen: number) =>
    text.length > maxLen ? text.substring(0, maxLen - 3) + "..." : text

  const toTitleCase = (text: string) =>
    text
      .trim()
      .toLowerCase()
      .replace(/(^|[\s.(])([a-z])/g, (match) => match.toUpperCase())

  const formatShortSchoolName = (school?: string): string => {
    if (!school) return "-"
    const normalized = school.trim()
    const lower = normalized.toLowerCase()

    if (lower.includes("soict") || lower.includes("information & communication")) {
      return "School of ICT"
    }
    if (lower.includes("(soe)") || lower.includes("school of engineering")) {
      return "School of Engineering"
    }
    if (lower.includes("(som)") || lower.includes("school of management")) {
      return "School of Management"
    }
    if (lower.includes("sohss") || lower.includes("humanities")) {
      return "School of Humanities"
    }
    if (lower.includes("(sol)") || lower.includes("school of law")) {
      return "School of Law"
    }
    if (lower.includes("sobsc") || lower.includes("buddhist")) {
      return "School of Buddhist Studies"
    }
    if (lower.includes("(sob)") || lower.includes("biotech")) {
      return "School of Biotech"
    }
    if (lower.includes("sovssd") || lower.includes("vocational")) {
      return "School of Vocational Studies"
    }
    if (lower.includes("soed") || lower.includes("school of education")) {
      return "School of Education"
    }

    return normalized.replace(/\s*\([^)]*\)\s*$/, "").trim() || "-"
  }

  const normalizedUnit = data.unitNo
    ? String(data.unitNo).replace(/^unit\s*/i, "").trim()
    : ""

  const unitProgramOfficers: Record<string, string> = {
    "1": "Dr. Gaurav Kumar",
    "2": "Dr. Bhaswati Banerjee",
    "3": "Dr. Rahul Kapoor",
    "4": "Dr. Rakesh Kumar (Y)",
    "5": "Dr. Shrutee Kanwar",
    "6": "Dr. Samar Raqshin",
  }

  const programOfficerDisplayName =
    data.programOfficerName || (normalizedUnit ? unitProgramOfficers[normalizedUnit] : "") || ""

  // FRONT SIDE
  const frontPage = pdfDoc.addPage([cardWidth, cardHeight])

  // Load logos
  let collegeLogo: any = null
  let nssLogo: any = null
  let myBharatLogo: any = null

  try { collegeLogo = await pdfDoc.embedPng(loadLocalFile("public/gbu-logo-full.png")) } catch {
    try { collegeLogo = await pdfDoc.embedPng(loadLocalFile("public/1.png")) } catch {}
  }
  try { nssLogo = await pdfDoc.embedPng(loadLocalFile("public/nssLogo.png")) } catch {}
  try { myBharatLogo = await pdfDoc.embedPng(loadLocalFile("public/myBharatLogo.png")) } catch {}

  // Background
  frontPage.drawRectangle({
    x: 0,
    y: 0,
    width: cardWidth,
    height: cardHeight,
    color: cardBg,
  })

  // Top header bar (white) + thin navy divider
  const headerH = 24
  frontPage.drawRectangle({
    x: 0,
    y: cardHeight - headerH,
    width: cardWidth,
    height: headerH,
    color: rgb(1, 1, 1),
  })
  frontPage.drawRectangle({
    x: 0,
    y: cardHeight - headerH - 0.8,
    width: cardWidth,
    height: 0.8,
    color: navy,
  })

  // Logos balanced inside white header
  const logoSize = 18
  const logoY = cardHeight - headerH + (headerH - logoSize) / 2

  if (collegeLogo) {
    const collegeW = (collegeLogo.width / collegeLogo.height) * logoSize
    frontPage.drawImage(collegeLogo, {
      x: 10,
      y: logoY,
      width: collegeW,
      height: logoSize,
    })
  }

  if (nssLogo) {
    frontPage.drawImage(nssLogo, {
      x: 134,
      y: logoY,
      width: logoSize,
      height: logoSize,
    })
  }

  if (myBharatLogo) {
    frontPage.drawImage(myBharatLogo, {
      x: cardWidth - (logoSize + 8) - 10,
      y: logoY,
      width: logoSize + 8,
      height: logoSize,
    })
  }

  // Centered title below header
  const line1 = "NSS VOLUNTEER"
  const line2 = "IDENTITY CARD"
  const line1Size = 6.6
  const line2Size = 5.5
  const line1W = fontBold.widthOfTextAtSize(line1, line1Size)
  const line2W = fontMedium.widthOfTextAtSize(line2, line2Size)

  const badgeW = Math.max(line1W, line2W) + 14
  const badgeH = 16
  const badgeX = (cardWidth - badgeW) / 2
  const badgeY = cardHeight - 43.5

  frontPage.drawRectangle({
    x: badgeX,
    y: badgeY,
    width: badgeW,
    height: badgeH,
    color: rgb(0.95, 0.97, 1),
    borderWidth: 0.5,
    borderColor: rgb(0.82, 0.86, 0.93),
  })

  frontPage.drawText(line1, {
    x: (cardWidth - line1W) / 2,
    y: badgeY + 8.8,
    size: line1Size,
    font: fontBold,
    color: navy,
  })

  frontPage.drawText(line2, {
    x: (cardWidth - line2W) / 2,
    y: badgeY + 2.2,
    size: line2Size,
    font: fontMedium,
    color: labelColor,
  })

  // Serial Number on top-right corner as usual
  if (data.formNo) {
    const yearShort = new Date().getFullYear().toString().slice(-2)
    const serialNumber = `${yearShort}${data.formNo}`
    const serialBoxW = 54
    const serialBoxH = 10
    const serialBoxX = cardWidth - serialBoxW - 8
    const serialBoxY = cardHeight - 40

    frontPage.drawRectangle({
      x: serialBoxX,
      y: serialBoxY,
      width: serialBoxW,
      height: serialBoxH,
      borderWidth: 0.6,
      borderColor: navy,
      color: rgb(1, 1, 1),
    })

    frontPage.drawText("S. No:", {
      x: serialBoxX + 3,
      y: serialBoxY + 2.6,
      size: 5.2,
      font: fontBold,
      color: labelColor,
    })

    frontPage.drawText(serialNumber, {
      x: serialBoxX + 20,
      y: serialBoxY + 2.6,
      size: 5.6,
      font: fontBold,
      color: navy,
    })
  }

  // Subtle divider under title
  frontPage.drawLine({
    start: { x: 9, y: cardHeight - 49 },
    end: { x: cardWidth - 9, y: cardHeight - 49 },
    thickness: 0.5,
    color: dividerColor,
  })

  // Photo area (right side)
  const photoW = 46
  const photoH = 52
  const photoX = cardWidth - photoW - 10
  const photoY = cardHeight - 106

  frontPage.drawRectangle({
    x: photoX - 1.5,
    y: photoY - 1.5,
    width: photoW + 3,
    height: photoH + 3,
    borderWidth: 1.2,
    borderColor: navy,
    color: rgb(1, 1, 1),
  })

  if (data.photo) {
    try {
      const buf = await imageToBuffer(data.photo)
      if (buf) {
        let photoImg
        try {
          photoImg = await pdfDoc.embedPng(buf)
        } catch {
          photoImg = await pdfDoc.embedJpg(buf)
        }
        frontPage.drawImage(photoImg, {
          x: photoX,
          y: photoY,
          width: photoW,
          height: photoH,
        })
      }
    } catch (e) {
      console.error("Photo embedding error:", e)
    }
  }

  // Volunteer details (left column)
  const labelX = 10
  const valueX = 62
  const rowStep = 12.5
  let currentY = cardHeight - 60

  const drawField = (
    label: string,
    value: string,
    opts?: { bold?: boolean; color?: ReturnType<typeof rgb>; size?: number; maxLen?: number }
  ) => {
    const valSize = opts?.size ?? 6.2
    const valFont = opts?.bold ? fontBold : fontMedium
    const valColor = opts?.color ?? valueColor
    const displayVal = truncate(value, opts?.maxLen ?? 28)

    frontPage.drawText(`${label}:`, {
      x: labelX,
      y: currentY,
      size: 5.7,
      font: fontBold,
      color: labelColor,
    })
    frontPage.drawText(displayVal, {
      x: valueX,
      y: currentY,
      size: valSize,
      font: valFont,
      color: valColor,
    })
    currentY -= rowStep
  }

  drawField("Name", toTitleCase(data.name), { bold: true, color: navy, size: 6.7, maxLen: 26 })
  drawField("School", formatShortSchoolName(data.schoolName), { maxLen: 30 })
  drawField("Roll No", data.institutionalIdCard || "-", { maxLen: 24 })
  drawField("Project", data.projectName || "-", { maxLen: 28 })
  drawField("Mobile No", data.mobileNo || "-", { maxLen: 20 })

  const unitText = normalizedUnit ? `Unit ${normalizedUnit}` : "-"
  frontPage.drawText("Unit:", {
    x: labelX,
    y: currentY,
    size: 5.7,
    font: fontBold,
    color: labelColor,
  })
  frontPage.drawText(unitText, {
    x: valueX,
    y: currentY,
    size: 6.2,
    font: fontBold,
    color: navy,
  })

  frontPage.drawText("Blood Group:", {
    x: 102,
    y: currentY,
    size: 5.7,
    font: fontBold,
    color: labelColor,
  })
  frontPage.drawText(data.bloodGroup ? data.bloodGroup.toUpperCase() : "-", {
    x: 145,
    y: currentY,
    size: 6.2,
    font: fontMedium,
    color: valueColor,
  })
  currentY -= rowStep

  drawField("Program Officer", toTitleCase(programOfficerDisplayName || "-"), { bold: true, color: navy, maxLen: 26 })

  // Volunteer Signature (bottom right)
  if (data.signature) {
    try {
      const buf = await imageToBuffer(data.signature)
      if (buf) {
        let sigImg
        try {
          sigImg = await pdfDoc.embedPng(buf)
        } catch {
          sigImg = await pdfDoc.embedJpg(buf)
        }
        const sigW = 46
        const sigH = 14
        const sigX = cardWidth - sigW - 10
        const sigY = 17

        frontPage.drawRectangle({
          x: sigX,
          y: sigY,
          width: sigW,
          height: sigH,
          borderWidth: 0.5,
          borderColor: dividerColor,
          color: rgb(1, 1, 1),
        })

        frontPage.drawImage(sigImg, {
          x: sigX + 1,
          y: sigY + 1,
          width: sigW - 2,
          height: sigH - 2,
        })

        const sigLabel = "Volunteer Signature"
        const sigLabelW = fontMedium.widthOfTextAtSize(sigLabel, 4.8)
        frontPage.drawText(sigLabel, {
          x: sigX + (sigW - sigLabelW) / 2,
          y: 9.5,
          size: 4.8,
          font: fontMedium,
          color: labelColor,
        })
      }
    } catch (e) {
      console.error("Signature embedding error:", e)
    }
  }

  // Border around entire front card
  frontPage.drawRectangle({
    x: 0,
    y: 0,
    width: cardWidth,
    height: cardHeight,
    borderWidth: 1.5,
    borderColor: navy,
  })

  // BACK SIDE
  const backPage = pdfDoc.addPage([cardWidth, cardHeight])

  // Background
  backPage.drawRectangle({
    x: 0,
    y: 0,
    width: cardWidth,
    height: cardHeight,
    color: cardBg,
  })

  // Back Header (white) + thin navy divider
  const backHeaderH = 22
  backPage.drawRectangle({
    x: 0,
    y: cardHeight - backHeaderH,
    width: cardWidth,
    height: backHeaderH,
    color: rgb(1, 1, 1),
  })
  backPage.drawRectangle({
    x: 0,
    y: cardHeight - backHeaderH - 0.8,
    width: cardWidth,
    height: 0.8,
    color: navy,
  })

  const backTitle = "GUIDELINES & INFORMATION"
  const backTitleW = fontBold.widthOfTextAtSize(backTitle, 7.2)
  backPage.drawText(backTitle, {
    x: (cardWidth - backTitleW) / 2,
    y: cardHeight - 14,
    size: 7.2,
    font: fontBold,
    color: navy,
  })

  // Guidelines text (left side)
  const guidelines = [
    "1. This ID card is the property of the institution.",
    "2. Must be carried during all NSS activities.",
    "3. Non-transferable to any other person.",
    "4. Report loss or damage immediately.",
    "5. Valid for the current academic year only.",
  ]

  let guideY = cardHeight - 36
  guidelines.forEach((guideline) => {
    backPage.drawText(guideline, {
      x: 10,
      y: guideY,
      size: 5.5,
      font: fontRegular,
      color: valueColor,
    })
    guideY -= 10.5
  })

  if (data.dateOfIssue) {
    backPage.drawText("Date of Issue:", {
      x: 10,
      y: 50,
      size: 5.8,
      font: fontBold,
      color: navy,
    })
    backPage.drawText(data.dateOfIssue, {
      x: 53,
      y: 50,
      size: 5.8,
      font: fontBold,
      color: valueColor,
    })
  }

  // QR Code section (right side)
  const qrSize = 50
  const qrX = cardWidth - qrSize - 10
  const qrTopY = cardHeight - 30

  try {
    const rawUnit = data.unitNo
      ? String(data.unitNo)
          .replace(/^unit\s*/i, "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
      : ""
    const unitSegment = rawUnit ? `unit-${rawUnit}` : "unit-nss"

    const nameSlug = (data.name || "volunteer")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "volunteer"

    const yearShort = new Date().getFullYear().toString().slice(-2)
    const serialNumber = data.formNo ? `${yearShort}${data.formNo}`.trim() : ""
    const idSegment = serialNumber || (data.volunteerId || "").trim()
    const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/+$/, "")

    const qrUrl = idSegment
      ? `${baseUrl}/${unitSegment}/${encodeURIComponent(idSegment)}/${nameSlug}`
      : `${baseUrl}/qr/${encodeURIComponent(
          JSON.stringify({
            name: data.name,
            institution: data.institutionName,
            rollNo: data.institutionalIdCard || "",
            project: data.projectName || "",
            role: data.role || "Volunteer",
            id: "",
          })
        )}`

    const qrBuffer = await generateQRCode(qrUrl)
    const qrImage = await pdfDoc.embedPng(qrBuffer)

    backPage.drawRectangle({
      x: qrX - 1.5,
      y: qrTopY - qrSize - 1.5,
      width: qrSize + 3,
      height: qrSize + 3,
      borderWidth: 1.2,
      borderColor: navy,
      color: rgb(1, 1, 1),
    })

    backPage.drawImage(qrImage, {
      x: qrX,
      y: qrTopY - qrSize,
      width: qrSize,
      height: qrSize,
    })

    const scanText = "Scan to Verify"
    const scanW = fontMedium.widthOfTextAtSize(scanText, 5)
    backPage.drawText(scanText, {
      x: qrX + (qrSize - scanW) / 2,
      y: qrTopY - qrSize - 8.5,
      size: 5,
      font: fontMedium,
      color: labelColor,
    })
  } catch (error) {
    console.error("QR Code generation error:", error)
  }

  // Coordinator & Unit Program Officer section (compact bottom bar)
  backPage.drawLine({
    start: { x: 10, y: 42 },
    end: { x: cardWidth - 10, y: 42 },
    thickness: 0.7,
    color: navy,
  })

  backPage.drawLine({
    start: { x: cardWidth / 2, y: 6 },
    end: { x: cardWidth / 2, y: 38 },
    thickness: 0.5,
    color: dividerColor,
  })

  const coordinatorDisplayName = data.coordinatorName || "Dr. Nagendra Singh"

  const embedSignature = async (paths: string[], explicitSrc?: string) => {
    if (explicitSrc) {
      const buf = await imageToBuffer(explicitSrc)
      if (buf) {
        try {
          return await pdfDoc.embedPng(buf)
        } catch {
          try {
            return await pdfDoc.embedJpg(buf)
          } catch {}
        }
      }
    }
    for (const relPath of paths) {
      try {
        const fullPath = path.join(process.cwd(), relPath)
        if (!fs.existsSync(fullPath)) continue
        const buf = fs.readFileSync(fullPath)
        if (relPath.toLowerCase().endsWith(".png")) {
          return await pdfDoc.embedPng(buf)
        }
        return await pdfDoc.embedJpg(buf)
      } catch {}
    }
    return null
  }

  const drawFittedSignature = (img: any, x: number, y: number, maxW: number, maxH: number) => {
    const scale = Math.min(maxW / img.width, maxH / img.height)
    const w = img.width * scale
    const h = img.height * scale
    backPage.drawImage(img, {
      x,
      y: y + (maxH - h) / 2,
      width: w,
      height: h,
    })
  }

  // Left: Program Officer (signature above label & name, without unit number)
  const leftX = 14
  const poSignPaths = normalizedUnit
    ? [
        `public/signatures/unit-${normalizedUnit}.png`,
        `public/signatures/unit-${normalizedUnit}.jpg`,
        `public/signatures/unit-${normalizedUnit}.jpeg`,
        `public/signatures/unit${normalizedUnit}.png`,
        `public/signatures/unit${normalizedUnit}.jpg`,
      ]
    : []

  const poSign = await embedSignature(poSignPaths, data.programOfficerSign)

  if (poSign) {
    drawFittedSignature(poSign, leftX, 21.5, 48, 17)
  }

  if (programOfficerDisplayName) {
    backPage.drawText(toTitleCase(programOfficerDisplayName), {
      x: leftX,
      y: 14,
      size: 5.6,
      font: fontBold,
      color: valueColor,
    })
  }

  backPage.drawText("Program Officer", {
    x: leftX,
    y: 7,
    size: 5.2,
    font: fontBold,
    color: navy,
  })

  // Right: Program Coordinator (signature -> name -> post)
  const rightX = cardWidth / 2 + 12
  const coordSign = await embedSignature(
    ["public/coordinatorSign.png", "public/coordinatorSign.jpg", "public/coordinatorSign.jpeg"],
    data.coordinatorSign
  )

  if (coordSign) {
    drawFittedSignature(coordSign, rightX, 21.5, 48, 17)
  }

  backPage.drawText(toTitleCase(coordinatorDisplayName), {
    x: rightX,
    y: 14,
    size: 5.6,
    font: fontBold,
    color: valueColor,
  })

  backPage.drawText("Program Coordinator", {
    x: rightX,
    y: 7,
    size: 5.2,
    font: fontBold,
    color: navy,
  })

  // Border around entire back card
  backPage.drawRectangle({
    x: 0,
    y: 0,
    width: cardWidth,
    height: cardHeight,
    borderWidth: 1.5,
    borderColor: navy,
  })

  const pdfBytes = await pdfDoc.save()
  return pdfBytes
}
