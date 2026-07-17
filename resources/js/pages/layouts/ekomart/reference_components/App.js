import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { Header } from "@/components/Header";
import { FeaturesBar } from "@/components/FeaturesBar";
import { HeroSection } from "@/components/HeroSection";
import { Categories } from "@/components/Categories";
import { PromoBanners } from "@/components/PromoBanners";
import { PopularProducts } from "@/components/PopularProducts";
import { WeeklySales } from "@/components/WeeklySales";
import { BlogSection } from "@/components/BlogSection";
import { Newsletter } from "@/components/Newsletter";
import { Footer } from "@/components/Footer";

const HomePage = () => {
  return (
    <div className="min-h-screen bg-cream" data-testid="home-page">
      <Header />
      <FeaturesBar />
      <HeroSection />
      <Categories />
      <PromoBanners />
      <PopularProducts />
      <WeeklySales />
      <BlogSection />
      <Newsletter />
      <Footer />
    </div>
  );
};

function App() {
  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </>
  );
}

export default App;
