import HeroSection from "@/components/shared/HeroSection";
import ServicesSection from "@/components/shared/ServicesSection";
import FeaturedCarsSection from "@/components/shared/FeaturedCarsSection";
import HowItWorksSection from "@/components/shared/HowItWorksSection";
import TestimonialSection from "@/components/shared/TestimonialSection";
import { loadPublicCatalogCars } from "@/lib/public-catalog";

export const dynamic = "force-dynamic";

export default async function Home() {
  const cars = await loadPublicCatalogCars();

  return (
    <div className="flex flex-col bg-white">
      <HeroSection cars={cars} />
      <ServicesSection />
      <FeaturedCarsSection cars={cars} />
      <HowItWorksSection />
      <TestimonialSection />
    </div>
  );
}
