'use client';
import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowUpRight, ChevronLeft, ChevronRight, Calendar, Globe, Tag, CheckCircle2, FileSignature, FileText, Users, Truck, Layers, Cpu } from 'lucide-react';
import { IMAGES } from '../assets/images';
import { ScrollReveal } from './ScrollReveal';
import { scrollBehavior } from '../lib/motion';
import { responsiveImage } from '../lib/responsiveImage';
import { reveal, hover } from '../lib/motionLite';
const featureIconMap = {
    Calendar,
    Globe,
    Tag,
    CheckCircle2,
    FileSignature,
    FileText,
    Users,
    Truck,
};
export const Features = () => {
    const { features, content } = useApp();
    const visibleFeatures = features.filter((f) => f && f.visible !== false);
    const carouselRef = useRef(null);
    const scrollWrapperRef = useRef(null);
    const stickyFrameRef = useRef(null);
    const trackViewportRef = useRef(null);
    const trackRef = useRef(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const [isDesktop, setIsDesktop] = useState(false);
    const [scrollX, setScrollX] = useState(0);
    const [maxShift, setMaxShift] = useState(0);
    const [wrapperHeight, setWrapperHeight] = useState(null);

    const STICKY_TOP = 84;

    useEffect(() => {
        const updateLayout = () => {
            const desktop = window.innerWidth >= 1024;
            setIsDesktop(desktop);
            if (!desktop || !trackViewportRef.current || !trackRef.current || !stickyFrameRef.current) {
                setMaxShift(0);
                setWrapperHeight(null);
                setScrollX(0);
                return;
            }
            const viewportW = trackViewportRef.current.clientWidth;
            const totalW = trackRef.current.scrollWidth;
            const shift = Math.max(0, totalW - viewportW);
            const frameH = stickyFrameRef.current.offsetHeight;
            setMaxShift(shift);
            setWrapperHeight(frameH + shift);
        };

        updateLayout();
        window.addEventListener('resize', updateLayout);
        const timer = setTimeout(updateLayout, 150);
        return () => {
            window.removeEventListener('resize', updateLayout);
            clearTimeout(timer);
        };
    }, [visibleFeatures.length]);

    useEffect(() => {
        if (!isDesktop || maxShift <= 0) return;
        let rafId = null;
        const onScroll = () => {
            if (rafId) return;
            rafId = requestAnimationFrame(() => {
                rafId = null;
                const wrapper = scrollWrapperRef.current;
                if (!wrapper) return;
                const rect = wrapper.getBoundingClientRect();
                const scrolled = STICKY_TOP - rect.top;
                const clamped = Math.min(maxShift, Math.max(0, scrolled));
                setScrollX(clamped);
                if (visibleFeatures.length > 1) {
                    const idx = Math.min(
                        visibleFeatures.length - 1,
                        Math.max(0, Math.round((clamped / maxShift) * (visibleFeatures.length - 1)))
                    );
                    setActiveIndex(idx);
                }
            });
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            window.removeEventListener('scroll', onScroll);
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [isDesktop, maxShift, visibleFeatures.length]);

    const scrollToForm = () => {
        const el = document.getElementById('buchen');
        if (el) {
            el.scrollIntoView({ behavior: scrollBehavior() });
        }
    };
    const getCardStep = () => {
        if (typeof window === 'undefined')
            return 335;
        if (window.innerWidth < 640)
            return 276;
        return 335;
    };
    const scrollCarousel = (direction) => {
        if (isDesktop && scrollWrapperRef.current && maxShift > 0 && visibleFeatures.length > 1) {
            const targetIdx = direction === 'next'
                ? Math.min(visibleFeatures.length - 1, activeIndex + 1)
                : Math.max(0, activeIndex - 1);
            const targetShift = (targetIdx / (visibleFeatures.length - 1)) * maxShift;
            const wrapperTop = scrollWrapperRef.current.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({
                top: wrapperTop - STICKY_TOP + targetShift,
                behavior: scrollBehavior(),
            });
            return;
        }
        const el = carouselRef.current;
        if (!el)
            return;
        const cardStep = getCardStep();
        const nextPos = direction === 'next' ? el.scrollLeft + cardStep : el.scrollLeft - cardStep;
        el.scrollTo({ left: nextPos, behavior: scrollBehavior() });
    };
    const handleCarouselScroll = () => {
        const el = carouselRef.current;
        if (!el || visibleFeatures.length === 0)
            return;
        const cardStep = getCardStep();
        const idx = Math.min(visibleFeatures.length - 1, Math.max(0, Math.round(el.scrollLeft / cardStep)));
        setActiveIndex(idx);
    };
    // Top 3 spotlight modules
    const spotlightModules = content.featuresSpotlightModules || [
        {
            num: '1',
            title: 'Flotten-Cockpit',
            desc: 'Alle Buchungen, Termine und Fahrzeugzustände in Echtzeit an einem zentralen Ort.',
            image: IMAGES.luxuryCockpitTablet,
            imageAlt: 'Flotten-Cockpit Übersicht auf Tablet',
        },
        {
            num: '2',
            title: 'Digitaler Vertrag',
            desc: 'Mietverträge papierlos und direkt digital unterschreiben, als PDF abgelegt.',
            image: IMAGES.heroMotorhomeHandover,
            imageAlt: 'Schlüsselübergabe und digitaler Vertrag',
        },
        {
            num: '3',
            title: 'Online-Buchungswidget',
            desc: 'Live-Verfügbarkeiten und Direktanfragen auf Deiner eigenen Website.',
            image: IMAGES.camperDigitalCockpit,
            imageAlt: 'Online-Buchungskalender auf Website',
        },
    ];
    return (<section id="funktionen" className="pt-14 sm:pt-20 lg:pt-28 pb-12 lg:pb-0 bg-white text-[#242E05] border-b border-[#A09048]/25 relative overflow-x-clip">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-10 lg:px-14 relative z-10">

        {/* TOP PART: Split Left (Site-Matching Heading + Intro + CTA) & Right (3 Vertical Photo Cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-stretch mb-14 sm:mb-24 lg:mb-28">
          {/* Left Column (5 Cols): Safe width so "KOMPLETTLÖSUNG" never touches the cards */}
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <ScrollReveal>
              <div>
                <div className="tech-tag mb-4">
                  <span className="tech-tagn">
                    <Layers size={13} strokeWidth={2.5} />
                  </span>
                  <span className="font-spartan font-bold text-xs uppercase tracking-wider text-[#384808]">
                    {content.featuresTag || 'HAUPTFUNKTIONEN & SYSTEM'}
                  </span>
                </div>

                <h2 className="font-spartan text-[24px] sm:text-4xl lg:text-[32px] xl:text-[44px] font-black uppercase text-[#384808] leading-[1.06] sm:leading-[1.03] tracking-tight mb-5 sm:mb-6">
                  {content.featuresHeadline || 'DIE KOMPLETTLÖSUNG FÜR VERMIETER IM BUND.'}
                </h2>

                <p className="text-sm sm:text-base text-[#585828] font-normal leading-relaxed font-body mb-6 sm:mb-8 max-w-md">
                  {content.featuresIntro || 'Anfragen, Buchungen, digitale Verträge und Fahrzeugübergaben greifen nahtlos ineinander – speziell entwickelt für Wohnmobil- und Caravan-Vermieter im CVB.'}
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.12}>
              <div>
                <button type="button" onClick={scrollToForm} className="inline-flex items-center justify-center gap-3.5 w-full sm:w-auto px-6 py-3.5 rounded-full bg-[#242E05] hover:bg-[#384808] text-white font-spartan font-extrabold text-xs uppercase tracking-wider transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 cursor-pointer group">
                  <span>{content.featuresCta || 'CVB-Office buchen'}</span>
                  <span className="w-7 h-7 rounded-full bg-[#A09048] text-white flex items-center justify-center font-black group-hover:rotate-45 transition-transform duration-300 shadow-xs">
                    <ArrowUpRight size={14} strokeWidth={3}/>
                  </span>
                </button>
              </div>
            </ScrollReveal>
          </div>

          {/* Right Column (7 Cols): 3 Clean Vertical Photo Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 lg:gap-5">
            {spotlightModules.map((item, idx) => (<div key={item.num} {...reveal({ y: 26, duration: 0.55, delay: idx * 0.1 })} {...hover({ y: -6, duration: 0.55, delay: idx * 0.1 })} onClick={scrollToForm} className={`relative min-h-[250px] sm:min-h-[300px] md:min-h-[380px] lg:min-h-[410px] rounded-[22px] sm:rounded-[26px] overflow-hidden shadow-lg hover:shadow-2xl border border-[#A09048]/25 cursor-pointer group flex flex-col justify-between bg-[#172002] ${idx === 2 ? 'sm:col-span-2 md:col-span-1' : ''}`}>
                {/* Full-Bleed Photo */}
                <img loading="lazy" decoding="async" {...responsiveImage(item.image, "(min-width: 1024px) 560px, (min-width: 640px) 50vw, 100vw")} alt={item.imageAlt || item.title} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" referrerPolicy="no-referrer"/>

                {/* Bottom Gradient Scrim */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1201] via-[#0D1201]/75 to-black/15"/>

                {/* Top Number Circle */}
                <div className="relative z-10 p-4">
                  <span className="w-8 h-8 rounded-full bg-white text-[#1C2405] font-spartan font-black text-xs flex items-center justify-center shadow-md">
                    {item.num}
                  </span>
                </div>

                {/* Bottom Text */}
                <div className="relative z-10 p-5 pt-12 flex flex-col justify-end">
                  <h3 className="font-spartan font-black text-lg sm:text-xl text-white tracking-tight leading-snug mb-2">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#F4F2E6]/85 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>))}
          </div>
        </div>

        {/* BOTTOM PART: 8 Compact Full-Gradient System Cards (Vertical Scroll -> Horizontal on Desktop) */}
        <div
          ref={scrollWrapperRef}
          style={isDesktop && wrapperHeight ? { height: `${wrapperHeight}px` } : undefined}
          className="pt-12 sm:pt-16 border-t border-[#A09048]/20 relative"
        >
          <div
            ref={stickyFrameRef}
            className="lg:sticky lg:top-[84px] lg:min-h-[calc(100vh-84px)] lg:flex lg:flex-col lg:justify-center lg:py-8"
          >
            <ScrollReveal>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 sm:gap-6 mb-8 sm:mb-10">
                <div>
                  <div className="tech-tag mb-4">
                    <span className="tech-tagn">
                      <Cpu size={13} strokeWidth={2.5} />
                    </span>
                    <span className="font-spartan font-bold text-xs uppercase tracking-wider text-[#384808]">
                      {content.featuresCarouselTag || 'WEITERE SYSTEMLEISTUNGEN'}
                    </span>
                  </div>

                  <h2 className="font-spartan text-[23px] sm:text-5xl lg:text-6xl font-black uppercase text-[#384808] leading-[1.05] sm:leading-[1.02] tracking-tight max-w-3xl">
                    {content.featuresCarouselHeadline || 'ALLE SYSTEMFUNKTIONEN IM ÜBERBLICK.'}
                  </h2>
                </div>

                <div className="flex items-center gap-3 self-start sm:self-end">
                  <span className="text-xs font-mono font-bold text-[#585828] tabular-nums">
                    {String(activeIndex + 1).padStart(2, '0')} / {String(visibleFeatures.length).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => scrollCarousel('prev')} disabled={activeIndex === 0} aria-label="Vorherige Funktionen" className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${activeIndex === 0
              ? 'bg-[#EAE7DA] text-[#585828]/50 cursor-not-allowed'
              : 'bg-[#1C2405] hover:bg-[#384808] text-white shadow-md cursor-pointer'}`}>
                      <ChevronLeft size={18}/>
                    </button>
                    <button type="button" onClick={() => scrollCarousel('next')} disabled={activeIndex >= visibleFeatures.length - 1} aria-label="Nächste Funktionen" className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${activeIndex >= visibleFeatures.length - 1
              ? 'bg-[#EAE7DA] text-[#585828]/50 cursor-not-allowed'
              : 'bg-[#1C2405] hover:bg-[#384808] text-white shadow-md cursor-pointer'}`}>
                      <ChevronRight size={18}/>
                    </button>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            {/* Horizontal Scrollable 8-Card Track */}
            <div ref={trackViewportRef} className="lg:overflow-hidden">
              <div
                ref={(node) => {
                  carouselRef.current = node;
                  trackRef.current = node;
                }}
                onScroll={!isDesktop ? handleCarouselScroll : undefined}
                style={isDesktop ? { transform: `translate3d(-${scrollX}px, 0, 0)` } : undefined}
                className={`flex gap-4 sm:gap-5 pb-4 pt-2 ${
                  isDesktop
                    ? 'will-change-transform w-max'
                    : 'overflow-x-auto snap-x snap-mandatory -mx-4 pl-0 pr-4 sm:mx-0 sm:px-0 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
                }`}
              >
                {visibleFeatures.map((feat, index) => {
              const Icon = featureIconMap[feat.icon] || FileText;
              const numLabel = String(index + 1).padStart(2, '0');
              const isAltGradient = index % 2 === 1;
              return (<div key={feat.id || index} {...hover({ y: -6, duration: 0.22 })} className={`relative shrink-0 w-[260px] sm:w-[295px] lg:w-[320px] snap-start rounded-[22px] sm:rounded-[26px] p-6 sm:p-7 text-white border border-[#A09048]/35 shadow-lg hover:shadow-xl hover:border-[#A09048] transition-colors duration-300 overflow-hidden flex flex-col justify-between min-h-[265px] sm:min-h-[310px] lg:min-h-[340px] group ${isAltGradient
                      ? 'bg-gradient-to-br from-[#384808] via-[#222E04] to-[#0D1201]'
                      : 'bg-gradient-to-br from-[#283505] via-[#1B2403] to-[#080B01]'}`}>
                      {/* Subtle warm ambient corner glow */}
                      <div className="absolute -top-8 -right-8 w-32 h-32 bg-[#A09048]/15 rounded-full blur-2xl pointer-events-none"/>

                      {/* Faint Outline Watermark Icon */}
                      <div className="absolute -bottom-3 -right-3 text-white/[0.06] pointer-events-none select-none">
                        <Icon size={110} strokeWidth={1.2}/>
                      </div>

                      {/* Card Top Row: Icon Badge Left + Ghost Numeral Right */}
                      <div className="relative z-10 flex items-start justify-between mb-8">
                        <div className="w-11 h-11 rounded-xl bg-[#889028] group-hover:bg-[#A09048] text-white flex items-center justify-center shadow-sm transition-colors">
                          <Icon size={20}/>
                        </div>

                        <span className="font-spartan font-black text-3xl text-white/15 group-hover:text-[#A09048]/45 transition-colors leading-none select-none">
                          {numLabel}
                        </span>
                      </div>

                      {/* Card Title & Description */}
                      <div className="relative z-10">
                        <h3 className="font-spartan font-black text-lg sm:text-xl uppercase tracking-tight text-white leading-snug mb-2.5">
                          {feat.title}
                        </h3>

                        <p className="text-xs sm:text-sm text-[#F4F2E6]/80 leading-relaxed">
                          {feat.text}
                        </p>
                      </div>
                    </div>);
          })}
              </div>
            </div>

            {isDesktop && maxShift > 0 && (
              <div className="mt-6 flex items-center gap-4">
                <div className="flex-1 h-1.5 rounded-full bg-[#EAE7DA] overflow-hidden">
                  <div
                    className="h-full bg-[#384808] rounded-full transition-[width] duration-75"
                    style={{ width: `${Math.min(100, Math.max(8, (scrollX / maxShift) * 100))}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#585828] shrink-0">
                  Weiter scrollen · {String(activeIndex + 1).padStart(2, '0')} / {String(visibleFeatures.length).padStart(2, '0')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>);
};
