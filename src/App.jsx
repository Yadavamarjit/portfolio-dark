import React, { useState } from 'react';
import AskPanel from './components/AskPanel';
import AssistantOrb from './components/AssistantOrb';
import Navbar from './components/Navbar';
import HeroNodeGraph from './components/HeroNodeGraph';
import CapabilityTicker from './components/CapabilityTicker';
import SystemsBento from './components/SystemsBento';
import ExperienceTimeline from './components/ExperienceTimeline';
import ArchitecturePhilosophy from './components/ArchitecturePhilosophy';
import TelemetryBenchmarks from './components/TelemetryBenchmarks';
import AboutTools from './components/AboutTools';
import ContactSection from './components/ContactSection';
import ElevatorHUD from './components/ElevatorHUD';
import Footer from './components/Footer';
import { useAnalyticsTracker } from './hooks/useAnalyticsTracker';
import { trackContactModalOpen, trackNodeGraphClick } from './utils/analytics';

export default function App() {
  useAnalyticsTracker();
  const [assistant, setAssistant] = useState(null);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [selectedSystemId, setSelectedSystemId] = useState(null);

  const handleSelectSystem = (systemId) => {
    trackNodeGraphClick(`node-${systemId}`);
    setSelectedSystemId(systemId);
  };

  const handleOpenContact = (source = 'direct') => {
    trackContactModalOpen(source);
    setIsContactOpen(true);
  };

  return (
    <div className="bg-[#060606] text-[#F4F4F5] min-h-screen selection:bg-white selection:text-black">
      {assistant && <AskPanel projectId={assistant.projectId}
        onClose={() => setAssistant(null)}
        onProject={id => { setAssistant(null); setSelectedSystemId(id); }} />}
      <button type="button" className="assistant-launcher" onClick={() => setAssistant({})} aria-haspopup="dialog" aria-label="Ask Amarjit">
        <AssistantOrb />
        <span className="assistant-launcher-label" aria-hidden="true">Ask Amarjit</span>
      </button>
      {/* Top Fixed Navbar */}
      <Navbar onOpenContact={() => handleOpenContact('navbar')} />

      {/* Main Layout Container (Left Content Viewport + Right Elevator HUD) */}
      <div className="relative flex min-h-screen pt-14">
        {/* Left / Main Scrollable Content — 100% Full-Width (Zero Extra Space) */}
        <main className="w-full min-w-0 relative overflow-x-clip">
          <HeroNodeGraph
            onSelectSystem={handleSelectSystem}
            onOpenContact={() => handleOpenContact('hero_cta')}
          />

          <CapabilityTicker />

          {/* Content sections with clean elevator corridor clearance on desktop */}
          <div className="pr-0 lg:pr-24">
            <SystemsBento
              onAsk={projectId => setAssistant({ projectId })}
              selectedSystemId={selectedSystemId}
              onSelectSystem={setSelectedSystemId}
            />

            <ExperienceTimeline />

            <ArchitecturePhilosophy />

            <TelemetryBenchmarks />

            <AboutTools />

            <ContactSection
              isOpen={isContactOpen}
              onClose={() => setIsContactOpen(false)}
            />
          </div>

          <Footer />
        </main>

        {/* Right HUD Precision Elevator Caliper */}
        <ElevatorHUD />
      </div>
    </div>
  );
}
