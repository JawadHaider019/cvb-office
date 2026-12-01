'use client';
import React from 'react';
import { useApp } from '../context/AppContext';
import { defaultAudience } from '../data/defaultContent';
import {
  Clock,
  TrendingUp,
  ShieldCheck,
  Caravan,
  Compass,
  Laptop,
  MapPin,
  ArrowRight,
  MessageSquareQuote,
  Users,
} from 'lucide-react';
import { ScrollReveal } from './ScrollReveal';
import { scrollBehavior } from '../lib/motion';
import { Glow } from './Glow';
import { reveal, hover } from '../lib/motionLite';

// No invented quotes: testimonials appear only when the client adds real ones in the admin panel
const testimonialsData = [];

const audienceIcons = {
  Caravan,
  Compass,
  Laptop,
  MapPin,
};

export const Audience = () => {
  const { content, generalSettings } = useApp();

  const scrollToForm = () => {
    const el = document.getElementById('buchen');
    if (el) {
      el.scrollIntoView({ behavior: scrollBehavior() });
    }
  };

  const currentTestimonials = (content.testimonials || testimonialsData).filter((t) => t && t.quote);
  const showTestimonials = currentTestimonials.length > 0;
  const currentAudience = (content.audienceList || defaultAudience).filter((a) => a && a.visible !== false);

  return (
    <section id="zielgruppen" className="relative py-14 sm:py-20 lg:py-28 bg-gradient-to-b from-[#283505] via-[#131A02] to-[#060801] text-white border-b border-[#A09048]/25 overflow-hidden">
      {/* Soft centered glow behind cards */}
      <Glow className="absolute top-1/3 left-1/2 -translate-x-1/2" width={700} height={350} color="#889028" alpha={0.15} blur={150}/>

      <div className="relative max-w-[1280px] mx-auto px-4 sm:px-10 lg:px-14">
        {showTestimonials && (<>
        <ScrollReveal>
          <div className="text-center max-w-2xl mx-auto mb-9 sm:mb-12">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-[#A09048]/30 mb-4 backdrop-blur-md">
              <span className="w-5 h-5 rounded-full bg-[#889028] text-white flex items-center justify-center">
                <MessageSquareQuote size={12} strokeWidth={2.5} />
              </span>
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.2em] text-[#F4F2E6]">
                {(content.testimonialsTag || 'STIMMEN AUS DER VERMIETPRAXIS').replace(/^[★✦\s]+/, '')}
              </span>
            </div>
            <h2 className="font-spartan text-[26px] sm:text-4xl lg:text-[46px] font-black uppercase text-white tracking-tight leading-[1.06] sm:leading-[1.04]">
              {content.testimonialsHeadline || 'WAS VERMIETER AN CVB-OFFICE SCHÄTZEN.'}
            </h2>
          </div>
        </ScrollReveal>

        {/* 3 Testimonial Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 lg:gap-6 mb-8 sm:mb-10">
          {currentTestimonials.map((t, idx) => {
            const fallbackIcons = [Clock, TrendingUp, ShieldCheck];
            const Icon = t.icon || fallbackIcons[idx % fallbackIcons.length] || Clock;
            return (
              <div
                key={idx}
                {...reveal({ y: 24, duration: 0.5, delay: idx * 0.08 })}
                {...hover({ y: -5, duration: 0.5, delay: idx * 0.08 })}
                className="bg-white/[0.03] backdrop-blur-md border border-white/10 hover:border-[#A09048]/40 rounded-[22px] p-5 sm:p-7 flex flex-col justify-between shadow-xl transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between mb-4 sm:mb-6">
                    <div className="w-10 h-10 rounded-xl bg-[#889028] text-white flex items-center justify-center shadow-md">
                      <Icon size={19} />
                    </div>
                    <span className="font-spartan font-black text-3xl text-white/15 tracking-tight leading-none select-none">
                      {t.num || String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <h3 className="font-spartan font-bold text-base text-white tracking-tight mb-2 sm:mb-2.5">
                    {t.title}
                  </h3>

                  <p className="text-xs sm:text-[13px] text-[#F4F2E6]/75 leading-relaxed font-sans mb-4 sm:mb-5">
                    {t.quote}
                  </p>
                </div>

                <div className="text-[11px] font-mono font-semibold text-[#A09048] tracking-wide">
                  {t.region}
                </div>
              </div>
            );
          })}
        </div>
        </>)}

        {/* Bottom Centered Audience Banner */}
        <ScrollReveal delay={0.1}>
          <div className="relative rounded-[24px] sm:rounded-[32px] py-9 px-5 sm:py-16 sm:px-12 bg-gradient-to-br from-[#3D4F09] via-[#51680B] to-[#889028]/75 border border-[#A09048]/40 shadow-2xl overflow-hidden text-center">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_center,rgba(160,144,72,0.22),transparent_62%)] pointer-events-none" />

            <div className="relative z-10 max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.1] border border-white/20 mb-4 backdrop-blur-md">
                <span className="w-5 h-5 rounded-full bg-[#889028] text-white flex items-center justify-center">
                  <Users size={12} strokeWidth={2.5} />
                </span>
                <span className="text-[11px] font-mono font-bold uppercase tracking-[0.2em] text-[#F4F2E6]">
                  {(content.audienceTag || 'ZIELGRUPPEN & FLOTTEN').replace(/^[★✦\s]+/, '')}
                </span>
              </div>

              <h3 className="font-spartan text-[23px] sm:text-4xl lg:text-[46px] font-black uppercase tracking-tight leading-[1.08] sm:leading-[1.06] mb-4">
                <span className="text-white block">
                  {content.audienceHeadline || 'FÜR JEDE VERMIETUNG GEBAUT. VOM EINZELCAMPER BIS ZUR FLOTTE.'}
                </span>
              </h3>

              <p className="text-xs sm:text-sm text-[#F4F2E6]/85 max-w-xl mx-auto leading-relaxed mb-6">
                {content.audienceIntro ||
                  'Ob Wohnmobile, Wohnwagen, Anhänger oder Dachzelte – konzipiert für digitale Direktbuchungen und einen oder mehrere Standorte mit klarer Rechtestruktur.'}
              </p>

              {/* Minimal Inline Audience Pills */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mb-7 sm:mb-8">
                {currentAudience.map((aud, idx) => {
                  const Icon = audienceIcons[aud.icon] || Caravan;
                  return (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-[#172002]/40 border border-white/15 text-[11px] font-medium text-[#F4F2E6]/90"
                    >
                      <Icon size={13} className="text-[#F4F2E6] shrink-0" />
                      <span>{aud.title}</span>
                    </span>
                  );
                })}
              </div>

              {/* Centered 2 Pill CTAs */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-3.5">
                <button
                  type="button"
                  onClick={scrollToForm}
                  className="inline-flex items-center justify-center gap-2.5 w-full sm:w-auto h-12 px-6 rounded-full bg-white hover:bg-[#F4F2E6] text-[#172002] font-spartan font-black text-xs sm:text-sm uppercase tracking-wider transition-all shadow-lg hover:-translate-y-0.5 cursor-pointer group"
                >
                  <span>{content.audienceCtaPrimary || 'Jetzt anfragen'}</span>
                  <span className="w-6 h-6 rounded-full bg-[#384808] text-white flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:-rotate-45">
                    <ArrowRight size={13} strokeWidth={2.5} />
                  </span>
                </button>

                <a
                  href={generalSettings.trialLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto h-12 px-7 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/25 text-white font-sans font-bold text-xs sm:text-sm transition-all group"
                >
                  <span>{content.audienceCtaSecondary || '14 Tage kostenlos testen'}</span>
                  <ArrowRight size={14} className="text-[#A09048] shrink-0 -rotate-45 transition-transform duration-300 group-hover:translate-x-0.5" />
                </a>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
};

export default Audience;
