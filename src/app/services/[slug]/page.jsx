import { notFound } from "next/navigation";
import ServiceDetailsContent from "@/components/ServiceDetailsContent";

// Robust dataset to feed the dynamic rich-ui layout
const servicesData = {
  "web-development": {
    title: "Web Development",
    icon: "web",
    tagline: "High-Performance Next-Gen Web Solutions",
    longDescription: "Web development is the process of building and maintaining websites and web applications. It includes everything from creating simple static pages to complex systems like e-commerce platforms, social networks, and enterprise solutions. In today’s digital world, having a strong online presence is essential for businesses and individuals alike. A well-designed website not only attracts users but also builds trust and drives growth.",
    features: [
      { title: "Custom Architecture", desc: "Tailored frontend & backend systems built using bleeding-edge frameworks." },
      { title: "E-Commerce Systems", desc: "Highly secure, performant checkouts coupled with flexible catalog management." },
      { title: "Enterprise Grade Portal", desc: "Robust data panels, advanced analytics, and custom user role management workflows." },
      { title: "SEO & Core Web Vitals Optimization", desc: "Blazing fast interaction speeds yielding index positioning on search engines." }
    ],
    techStack: ["React / Next.js", "Tailwind CSS", "Node.js", "PostgreSQL", "GraphQL", "TypeScript"],
    workflow: ["Discovery & Scope", "UI/UX High-Fidelity Wireframes", "Agile Component Engineering", "Automated QA & Launch"]
  },
  "mobile-apps": {
    title: "Mobile App Development",
    icon: "mobile",
    tagline: "Native & Cross-Platform Mobile Excellence",
    longDescription: "We build high-performance mobile applications for Android and iOS platforms. By utilizing standard rendering runtimes and native hardware bridges, we ensure fluid transitions, immediate system processing speeds, and a stunning presentation across form factors.",
    features: [
      { title: "Cross-Platform Frameworks", desc: "Write once, deploy seamlessly across iOS and Android systems using React Native." },
      { title: "Native API Bridges", desc: "Direct optimization access for biocaching, file systems, camera APIs, and core features." },
      { title: "Offline Synchronization", desc: "Local data hydration systems that automatically sync once internet access stabilizes." },
      { title: "App Store Lifecycle Management", desc: "Full submission coverage ensuring seamless compliance reviews with Apple and Google stores." }
    ],
    techStack: ["React Native", "Flutter", "Swift / Kotlin", "Firebase", "Redux Toolkit", "Node.js"],
    workflow: ["Mobile Wireframing", "Asset Optimization", "Native Build Cycles", "Beta Flight Distribution"]
  },
  "cloud-solutions": {
    title: "Cloud Infrastructure",
    icon: "cloud",
    tagline: "Scalable and High Availability Cloud Systems",
    longDescription: "Scalable cloud infrastructure and deployment solutions for modern businesses. We design resilient network grids capable of managing concurrent system request surges automatically while scaling down resource costs during off-peak windows.",
    features: [
      { title: "Infrastructure as Code", desc: "Repeatable, automated cloud grid deployments mapped entirely via configuration layers." },
      { title: "Containerization Grids", desc: "Isolated microservice deployments managed cleanly through Docker clusters." },
      { title: "CI/CD Deployment Pipelines", desc: "Zero-downtime integration loops pushing updates instantly upon automated checkouts." },
      { title: "Serverless Optimization", desc: "Event-driven runtime setups trimming hosting costs to zero when idle." }
    ],
    techStack: ["AWS Cloud", "Docker", "Kubernetes", "Terraform", "GitHub Actions", "Redis Caching"],
    workflow: ["Infrastructure Audit", "Schema Map Design", "Pipeline Provisioning", "Stress Load Testing"]
  },
  "ai-systems": {
    title: "AI & Smart Automation",
    icon: "ai",
    tagline: "Intelligent Systems Powered by Modern Automation",
    longDescription: "AI-powered systems including automation, analytics, and smart applications. We integrate intelligent logic directly into standard production workflows, allowing businesses to extract automated patterns, generate insights, and simplify tasks.",
    features: [
      { title: "Predictive Behavior Systems", desc: "Analyze historical timelines to predict market trends and inventory flows accurately." },
      { title: "Large Language Integration", desc: "Contextual assistant loops designed to interact natively with internal documentation." },
      { title: "Computer Vision Platforms", desc: "High-speed automated image filtering, tagging, and contextual recognition algorithms." },
      { title: "Intelligent ETL Pipelines", desc: "Extract unstructured application data and format it into clean dashboards automatically." }
    ],
    techStack: ["Python / PyTorch", "OpenAI API", "LangChain", "FastAPI", "Vector DBs (Pinecone)", "Pandas"],
    workflow: ["Dataset Collection", "Model Weight Tuning", "API Gateway Integration", "Bias Evaluation"]
  }
};

export default async function ServicesDetails({ params }) {
  const { slug } = await params;
  const service = servicesData[slug];

  if (!service) return notFound();

  return <ServiceDetailsContent service={service} />;
}