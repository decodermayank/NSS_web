import { notFound } from "next/navigation"
import VolunteerVerificationView from "@/components/qr/VolunteerVerificationView"

export default async function UnitVolunteerVerificationPage({
  params,
}: {
  params: Promise<{ unit: string; id: string; name: string }>
}) {
  const { unit, id, name } = await params

  if (!unit || !unit.toLowerCase().startsWith("unit-")) {
    notFound()
  }

  return <VolunteerVerificationView segments={[unit, id, name]} />
}
