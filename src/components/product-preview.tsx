'use client';

import { useState } from 'react';
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  Trophy,
  TrendingUp,
} from 'lucide-react';
import { Avatar } from './ui';
import { EarningsChart } from './earnings-chart';
import { demoPeople, demoGroupPoints } from '@/lib/demo';
import { money } from '@/lib/finance';

export function ProductPreview() {
  const [view, setView] = useState<'board' | 'activity'>('board');
  return (
    <div
      className="product-preview"
      aria-label="Interactive product preview with demo data"
    >
      <div className="preview-window">
        <div className="preview-dots">
          <i />
          <i />
          <i />
        </div>
        <span>
          <span className="preview-window-lock" /> private challenge
        </span>
        <span className="demo-tag">DEMO DATA</span>
      </div>
      <div className="preview-body">
        <div className="preview-heading">
          <div>
            <span className="preview-kicker">
              <span /> LIVE CHALLENGE
            </span>
            <h2>The Side Hustle Sprint</h2>
          </div>
          <div className="preview-trophy">
            <Trophy size={21} />
          </div>
        </div>
        <div className="preview-totals">
          <div>
            <div className="preview-label">Total tracked earnings</div>
            <strong>
              {money(
                demoPeople.reduce((sum, p) => sum + p.amount, 0),
                'USD',
              ).replace('.00', '')}
            </strong>
          </div>
          <div className="preview-growth">
            <TrendingUp size={14} /> 6 participants
          </div>
        </div>
        <div className="preview-switch" role="group" aria-label="Preview view">
          <button
            aria-pressed={view === 'board'}
            onClick={() => setView('board')}
          >
            <Trophy size={13} /> Leaderboard
          </button>
          <button
            aria-pressed={view === 'activity'}
            onClick={() => setView('activity')}
          >
            <ChartNoAxesCombined size={13} /> Earnings trend
          </button>
        </div>
        {view === 'board' ? (
          <ol className="preview-ranks">
            {demoPeople.slice(0, 3).map((person, index) => (
              <li key={person.handle}>
                <b className="preview-rank">
                  {String(index + 1).padStart(2, '0')}
                </b>
                <Avatar name={person.name} index={index} />
                <span className="preview-person">
                  <strong>{person.name}</strong>
                  <small>@{person.handle}</small>
                </span>
                <strong className="rank-amount">
                  {money(person.amount, 'USD').replace('.00', '')}
                </strong>
                {index === 0 && (
                  <ArrowUpRight size={13} className="preview-up" />
                )}
              </li>
            ))}
          </ol>
        ) : (
          <EarningsChart points={demoGroupPoints} currency="USD" compact />
        )}
      </div>
    </div>
  );
}
