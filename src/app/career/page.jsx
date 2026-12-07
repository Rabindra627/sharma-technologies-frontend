import CareerPageContent from "@/components/CareerPageContent";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";

export const metadata = {
  title: "Careers | Sharma Technologies",
  description:
    "Explore career opportunities at Sharma Technologies and share your experience with our team.",
};

export default function CareerPage() {
  return (
    <div className="public-site">
      <Navbar />
      <CareerPageContent />
      <Footer />
    </div>
  );
}
