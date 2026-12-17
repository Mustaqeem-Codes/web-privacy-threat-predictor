import Hero from '../components/Hero';
import SignalsStrip from '../components/SignalsStrip';
import LiveDemo from '../components/LiveDemo';
import HowItWorks from '../components/HowItWorks';
import VerdictLevels from '../components/VerdictLevels';
import Features from '../components/Features';
import PrivacyHonesty from '../components/PrivacyHonesty';
import Faq from '../components/Faq';
import FinalCta from '../components/FinalCta';
import { useDocumentTitle } from '../utils/useDocumentTitle';

export default function LandingPage() {
  useDocumentTitle('');

  return (
    <>
      <Hero />
      <SignalsStrip />
      <LiveDemo />
      <HowItWorks />
      <VerdictLevels />
      <Features />
      <PrivacyHonesty />
      <Faq />
      <FinalCta />
    </>
  );
}
