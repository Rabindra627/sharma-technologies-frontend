import CareerJobApplyPage from "@/components/CareerJobApplyPage";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";

export const metadata = {
  title: "Apply for a Job | Sharma Technologies",
  description:
    "Review the job requirements and submit your application to Sharma Technologies.",
};

export default async function CareerJobApplyRoute({ params }) {
  const { id } = await params;

  return (
    <div className="public-site">
      <Navbar />
      <CareerJobApplyPage jobId={id} />
      <Footer />
    </div>
  );
}
