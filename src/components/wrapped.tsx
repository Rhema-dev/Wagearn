'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Maximize,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from './ui';

export type Slide = {
  label: string;
  value: string;
  caption?: string;
  share?: string;
  amount?: boolean;
  names?: boolean;
  source?: boolean;
};

export function Wrapped({
  challenge,
  personal,
  group,
  participant,
}: {
  challenge: string;
  personal: Slide[];
  group: Slide[];
  participant?: string;
}) {
  const [mode, setMode] = useState<'personal' | 'group'>(
    personal.length ? 'personal' : 'group',
  );
  const [index, setIndex] = useState(0);
  const [amounts, setAmounts] = useState(false);
  const [name, setName] = useState(false);
  const [source, setSource] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const reduced = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const slides = mode === 'personal' ? personal : group;
  const slide = slides[index];

  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest('input,textarea,select'))
        return;
      if (event.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
      if (event.key === 'ArrowRight')
        setIndex((i) => Math.min(slides.length - 1, i + 1));
      if (event.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [slides.length]);

  async function download() {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    await document.fonts.ready;
    ctx.fillStyle = '#d4fa81';
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.strokeStyle = '#426b293b';
    ctx.lineWidth = 2;
    for (let radius = 90; radius < 1000; radius += 47) {
      ctx.beginPath();
      ctx.arc(950, 990, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#192c1c';
    ctx.font = '650 29px Arial';
    ctx.fillText('WAGEARN  /  FINANCIAL WRAPPED', 75, 105);
    ctx.font = '600 32px Arial';
    ctx.fillText(slide.label.toUpperCase().slice(0, 48), 75, 420);
    const safeValue =
      (slide.amount && (mode === 'group' || !amounts)) ||
      slide.names ||
      (slide.source && !source)
        ? slide.share || 'Kept private'
        : slide.value;
    ctx.font = `700 ${safeValue.length > 22 ? 67 : 109}px Arial`;
    ctx.fillText(safeValue.slice(0, 70), 70, 580, 940);
    ctx.font = '500 29px Arial';
    ctx.fillText(
      mode === 'personal' && name && participant
        ? participant
        : 'Private challenge recap',
      75,
      936,
      900,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    );
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wagearn-wrapped.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  if (!slide) return null;
  return (
    <section
      className={`wrapped-player ${fullscreen ? 'wrapped-fullscreen' : ''}`}
      ref={stage}
      aria-label="Financial Wrapped story"
    >
      <div className="wrapped-toolbar">
        <div className="segmented" role="group" aria-label="Recap mode">
          {personal.length > 0 && (
            <button
              type="button"
              aria-pressed={mode === 'personal'}
              onClick={() => {
                setMode('personal');
                setIndex(0);
              }}
            >
              Personal
            </button>
          )}
          {group.length > 0 && (
            <button
              type="button"
              aria-pressed={mode === 'group'}
              onClick={() => {
                setMode('group');
                setIndex(0);
              }}
            >
              Competition
            </button>
          )}
        </div>
        <Button
          size="small"
          variant="secondary"
          type="button"
          onClick={() => setFullscreen(!fullscreen)}
        >
          <Maximize size={15} />
          {fullscreen ? 'Exit full screen' : 'Full screen'}
        </Button>
      </div>
      <div className={`wrapped-stage wrapped-palette-${index % 4}`}>
        <div className="wrapped-art-grid" />
        <div
          className="story-progress"
          aria-label={`Slide ${index + 1} of ${slides.length}`}
        >
          {slides.map((item, i) => (
            <button
              key={`${item.label}-${i}`}
              type="button"
              className={i <= index ? 'story-filled' : ''}
              onClick={() => setIndex(i)}
              aria-label={`Go to slide ${i + 1}: ${item.label}`}
            />
          ))}
        </div>
        <header>
          <Sparkles size={19} /> {challenge}
        </header>
        <AnimatePresence mode="wait">
          <motion.div
            className="story-content"
            key={`${mode}-${index}`}
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -12 }}
            transition={{ duration: reduced ? 0 : 0.21 }}
            aria-live="polite"
          >
            <span>{slide.label}</span>
            <strong>{slide.value}</strong>
            {slide.caption && <p>{slide.caption}</p>}
          </motion.div>
        </AnimatePresence>
        <div className="story-nav">
          <button
            type="button"
            onClick={() => setIndex(Math.max(0, index - 1))}
            disabled={index === 0}
            aria-label="Previous slide"
          >
            <ArrowLeft size={22} />
          </button>
          <div>
            {index + 1} / {slides.length}
          </div>
          {index === slides.length - 1 ? (
            <button
              type="button"
              onClick={() => setIndex(0)}
              aria-label="Replay Wrapped"
            >
              <RotateCcw size={21} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIndex(index + 1)}
              aria-label="Next slide"
            >
              <ArrowRight size={22} />
            </button>
          )}
        </div>
      </div>
      <div className="wrapped-export">
        <div>
          <strong>Share this slide</strong>
          <p>Exports hide exact amounts, names, and sources by default.</p>
        </div>
        {mode === 'personal' && (
          <div className="export-controls">
            <label className="check">
              <input
                type="checkbox"
                checked={amounts}
                onChange={(e) => setAmounts(e.target.checked)}
              />{' '}
              My amounts
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={name}
                onChange={(e) => setName(e.target.checked)}
              />{' '}
              My name
            </label>
            {personal.some((item) => item.source) && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={source}
                  onChange={(e) => setSource(e.target.checked)}
                />{' '}
                Income source
              </label>
            )}
          </div>
        )}
        <Button type="button" onClick={download}>
          <Download size={17} /> Download PNG
        </Button>
      </div>
    </section>
  );
}
