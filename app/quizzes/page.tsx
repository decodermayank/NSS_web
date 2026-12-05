import VolunteerQuizzesPage from "@/app/dashboard/quizzes/page"
import PublicNavbar from "@/components/public-navbar"
import Footer from "@/components/footer"

export default function PublicQuizzesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-background">
      <PublicNavbar />
      <main className="flex-1 py-6">
        <VolunteerQuizzesPage />
      </main>
      <Footer />
    </div>
  )
}
