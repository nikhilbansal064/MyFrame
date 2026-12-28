'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useRouter } from 'next/navigation';
import { logger } from '@/lib/logger';
import { 
  Sparkles, 
  ArrowRight, 
  BarChart3, 
  ShieldCheck, 
  UploadCloud, 
  Flame, 
  Smartphone, 
  Globe,
  Terminal
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import GoogleIcon from '@/components/GoogleIcon';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageContainer } from '@/components/ui/PageContainer';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function Home() {
  const { user, loading, devBypassEnabled, signInWithGoogle, signInWithDevMode } = useAuth();
  const router = useRouter();
  
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    logger.debug('LandingPage', 'Rendered, loading status:', loading, 'User:', user?.email);
  }, [loading, user]);

  const handleCreateCampaignClick = () => {
    if (user) {
      router.push('/dashboard');
    } else {
      setShowAuthModal(true);
    }
  };

  const handleDevModeSignIn = () => {
    setShowAuthModal(false);
    signInWithDevMode()
      .then(() => {
        router.push('/dashboard');
      })
      .catch(err => {
        logger.error('LandingPage', 'Developer login error', err);
      });
  };

  const features = [
    {
      icon: UploadCloud,
      tone: 'text-purple-600 bg-purple-100 ring-purple-200',
      title: 'Launch in 60 Seconds',
      body: 'Sign in with Google, name your campaign, pick a custom link (e.g. yoursite.com/c/pride), upload a transparent PNG frame and publish.',
    },
    {
      icon: ShieldCheck,
      tone: 'text-emerald-600 bg-emerald-100 ring-emerald-200',
      title: '100% Client-Side Privacy',
      body: "Supporters' selfies are composited entirely in their own browser. No participant photo is ever uploaded to a server.",
    },
    {
      icon: BarChart3,
      tone: 'text-sky-600 bg-sky-100 ring-sky-200',
      title: 'Built-in Analytics',
      body: 'Track views, downloads and conversion, with device and locale breakdowns in interactive charts.',
    },
    {
      icon: Smartphone,
      tone: 'text-cyan-600 bg-cyan-100 ring-cyan-200',
      title: 'Fluid Touch Editor',
      body: 'Drag, zoom and align with mouse or touch. Supporters see the frame live and download a high-resolution JPEG instantly.',
    },
    {
      icon: Globe,
      tone: 'text-rose-600 bg-rose-100 ring-rose-200',
      title: 'Rich Link Previews',
      body: 'Every campaign is server-rendered with OpenGraph tags, so shared links show your frame in WhatsApp, X and more.',
    },
    {
      icon: Sparkles,
      tone: 'text-amber-600 bg-amber-100 ring-amber-200',
      title: 'Future-Proof Flexibility',
      body: 'Flexible JSONB settings make room for multi-slot layouts, custom text fields, custom domains and brand palettes.',
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      
      {/* 1. Header Navigation */}
      <header className="sticky top-0 z-40 w-full app-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <BrandLogo />
          
          <div className="flex items-center gap-2">
            {loading ? (
              <div className="w-6 h-6 rounded-full border-2 border-purple-500/30 border-t-purple-500 animate-spin"></div>
            ) : user ? (
              <Button onClick={() => router.push('/dashboard')} variant="light" size="sm">
                Go to Dashboard
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <>
                {/* Local Dev Mode bypass trigger button */}
                {devBypassEnabled && (
                  <Button 
                    onClick={handleDevModeSignIn}
                    variant="ghost"
                    size="sm"
                    className="hidden sm:inline-flex"
                    title="Bypass Google OAuth for local offline testing"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    Dev Mode
                  </Button>
                )}
                <Button onClick={handleCreateCampaignClick} variant="light" size="sm">
                  Organiser Sign In
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section className="w-full pt-16 pb-20 sm:pt-20 lg:pt-28 lg:pb-32">
        <PageContainer className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-12 items-center">
          
          {/* Left Column: Headline */}
          <div className="lg:col-span-7 flex flex-col items-start text-left">
            <div className="inline-flex items-center gap-2 h-7 px-3 rounded-full text-xs font-medium border border-purple-200 bg-purple-50 text-purple-700">
              <Flame className="w-3.5 h-3.5 text-purple-600" />
              <span>Launch a Frame Campaign in 5 Minutes</span>
            </div>
            
            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-slate-900 text-balance">
              Empower Supporters.<br />
              <span className="text-gradient">Branded Photos</span> at Scale.
            </h1>
            
            <p className="mt-6 text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              The ad-free alternative to Twibbonize. Create beautiful transparent photo frames for festivals, elections or corporate events, shared through a single link with <span className="text-slate-900 font-medium">zero friction</span> and <span className="text-slate-900 font-medium">complete client-side privacy</span>.
            </p>

            <div className="mt-10 flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Button onClick={handleCreateCampaignClick} size="lg" className="w-full sm:w-auto">
                Start Free Campaign
                <ArrowRight className="w-4 h-4" />
              </Button>
              
              {/* Dev mode bypass login button for local testing */}
              {!user && devBypassEnabled && (
                <Button onClick={handleDevModeSignIn} size="lg" variant="outline" className="w-full sm:w-auto">
                  <Terminal className="w-4 h-4 text-purple-600" />
                  Developer Bypass
                </Button>
              )}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-500">
              <span className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-600" />No sign-up for supporters</span>
              <span className="flex items-center gap-2"><Smartphone className="w-4 h-4 text-sky-600" />Works on any device</span>
            </div>
          </div>

          {/* Right Column: Static visual showcase */}
          <div className="lg:col-span-5 w-full flex items-center justify-center lg:justify-end">
            <div className="relative w-full max-w-[420px]">
              <div aria-hidden className="absolute -inset-8 rounded-[40px] bg-gradient-to-tr from-purple-400/20 via-fuchsia-400/10 to-transparent blur-3xl" />
              <Card className="relative w-full p-5 sm:p-6 rounded-3xl bg-white/95">
              
                {/* Showcase Header */}
                <div className="w-full flex justify-between items-center mb-4">
                  <span className="eyebrow">Sample Campaign Output</span>
                  <span className="text-xxs text-slate-500 font-mono font-medium">
                    1080 × 1080
                  </span>
                </div>

                {/* Static Composited Frame Showcase */}
                <div className="relative w-full aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-purple-50 via-white to-fuchsia-50 flex items-center justify-center select-none">
                  {/* Illustrated Supporter Portrait */}
                  <svg aria-hidden="true" viewBox="0 0 400 400" className="w-full h-full">
                    <defs>
                      <linearGradient id="hero-portrait-bg" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#ede9fe" />
                        <stop offset="100%" stopColor="#fae8ff" />
                      </linearGradient>
                    </defs>
                    <rect width="400" height="400" fill="url(#hero-portrait-bg)" />
                    <circle cx="200" cy="155" r="56" fill="#c4b5fd" />
                    <path d="M92 360c12-66 56-102 108-102s96 36 108 102" fill="#a78bfa" />
                  </svg>

                  {/* Branded Frame Overlay */}
                  <div className="absolute inset-0 pointer-events-none border-[12px] border-purple-600/85 rounded-2xl flex flex-col justify-between p-5">
                    <div className="flex justify-between items-start">
                      <div className="bg-purple-600 text-white font-semibold text-xxs px-2.5 py-1 rounded-md shadow-sm uppercase tracking-wider">
                        #MyStory
                      </div>
                      <div className="w-7 h-7 rounded-full bg-white/90 ring-1 ring-purple-200 flex items-center justify-center text-purple-600 text-xs shadow-xs">
                        ★
                      </div>
                    </div>
                    <div className="text-center bg-white/95 backdrop-blur ring-1 ring-purple-200/80 py-2.5 px-3 rounded-xl shadow-sm">
                      <p className="text-slate-900 font-semibold text-xs uppercase tracking-wider">
                        Green Planet 2026
                      </p>
                      <p className="text-purple-700 text-xxs mt-0.5 font-medium">
                        I Stand For Sustainable Futures
                      </p>
                    </div>
                  </div>
                </div>

                {/* Simple 3-step caption */}
                <div className="w-full mt-4 grid grid-cols-3 gap-2 text-center">
                  {['1. Upload photo', '2. Align in frame', '3. Save & share'].map((step) => (
                    <span key={step} className="rounded-lg bg-slate-100/80 border border-slate-200/70 py-1.5 px-2 text-xxs font-medium text-slate-600">
                      {step}
                    </span>
                  ))}
                </div>
              </Card>
            </div>
          </div>

        </PageContainer>
      </section>

      {/* 3. Features Matrix */}
      <section id="features" className="w-full border-t border-slate-200/80 bg-white/60 py-20 lg:py-28">
        <PageContainer>
          <div className="text-center max-w-2xl mx-auto mb-14 lg:mb-16 flex flex-col gap-4">
            <span className="eyebrow text-purple-600">Features</span>
            <h2 className="text-3xl lg:text-4xl font-semibold tracking-tight text-slate-900 text-balance">
              Engineered for Speed, Growth, and Privacy
            </h2>
            <p className="text-slate-600 text-base leading-relaxed">
              No intrusive ads or clunky editors. My Story gives you fast, focused tools that put your campaign front and centre.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
            {features.map(({ icon: Icon, tone, title, body }) => (
              <Card key={title} className="card-hover p-6 lg:p-7 flex flex-col">
                <div className={`w-10 h-10 rounded-xl ring-1 ring-inset flex items-center justify-center ${tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="mt-5 text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-slate-600 text-sm leading-relaxed">{body}</p>
              </Card>
            ))}
          </div>
        </PageContainer>
      </section>

      {/* 4. Footer */}
      <footer className="w-full border-t border-slate-200/80 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <BrandLogo size="sm" />
          <p className="text-center sm:text-right">© 2026 My Story. Ad-free, privacy-first photo frame campaigns.</p>
        </div>
      </footer>

      {/* Auth Selection Modal */}
      <Dialog open={showAuthModal} onOpenChange={setShowAuthModal}>
        <DialogContent className="max-w-md">
          
          {/* Header */}
          <DialogHeader className="items-center text-center pt-2">
            <div className="w-12 h-12 mb-2 rounded-2xl bg-purple-100 ring-1 ring-inset ring-purple-200 flex items-center justify-center text-purple-600">
              <Sparkles className="w-6 h-6" />
            </div>
            <DialogTitle>Organiser Sign In</DialogTitle>
            <DialogDescription className="max-w-sm">
              Access your organiser dashboard to launch frame campaigns and view supporter analytics.
            </DialogDescription>
          </DialogHeader>

          {/* Info Box explaining offline behavior */}
          {devBypassEnabled && (
            <div className="p-4 rounded-xl border border-purple-200 bg-purple-50 text-sm flex gap-3 items-start">
              <Terminal className="w-4 h-4 shrink-0 mt-0.5 text-purple-600" />
              <div className="flex flex-col gap-1 leading-relaxed text-left">
                <span className="font-medium text-slate-900">Local testing</span>
                <span className="text-slate-600 text-xs">Google Sign-In needs a local Supabase stack running in Docker. For offline testing, use the bypass option below.</span>
              </div>
            </div>
          )}

          {/* CTA Buttons */}
          <div className="flex flex-col gap-3">
            {devBypassEnabled && (
              <Button onClick={handleDevModeSignIn} variant="accent" size="lg" className="w-full">
                <Terminal className="w-4 h-4" />
                <span>Developer Bypass (Offline Sandbox)</span>
              </Button>
            )}

            <Button 
              onClick={() => {
                setShowAuthModal(false);
                signInWithGoogle().catch(err => {
                  logger.error('LandingPage', 'Google Sign-In error', err);
                });
              }}
              variant="light"
              size="lg"
              className="w-full"
            >
              <GoogleIcon />
              <span>Sign In with Google Account</span>
            </Button>
          </div>

          {/* Privacy note */}
          <p className="text-xs text-slate-500 text-center leading-relaxed">
            By continuing, you agree to secure data isolation. Organiser settings are stored locally or in your own PostgreSQL backend.
          </p>
        </DialogContent>
      </Dialog>

    </div>
  );
}
