import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  CircleDollarSign,
  Fingerprint,
  Gauge,
  LockKeyhole,
  MoveUpRight,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UsersRound,
} from 'lucide-react';
import { Brand, Button } from '@/components/ui';
import { ProductPreview } from '@/components/product-preview';

const steps = [
  {
    title: 'Set the rules',
    description:
      'Choose a timeframe, what counts as income, and how you’ll score. Everyone sees the rules before joining.',
    icon: SlidersHorizontal,
    tone: 'mint',
  },
  {
    title: 'Log what you earn',
    description:
      'Record money you’ve received, add redacted proof when required, and submit one entry to multiple eligible challenges.',
    icon: CircleDollarSign,
    tone: 'peach',
  },
  {
    title: 'Climb the ranks',
    description:
      'Follow the live leaderboard, celebrate the milestones and relive the full round in your Financial Wrapped.',
    icon: Trophy,
    tone: 'lavender',
  },
];
const faqs = [
  [
    'Do we put money into a challenge?',
    'Wagearn tracks income you receive elsewhere. Challenges have no entry fees, pooled funds, or cash prizes.',
  ],
  [
    'What can I count as earnings?',
    'Each challenge sets its own eligibility rules. Freelance payments, business revenue and salaries can count when allowed. Unpaid invoices, loans and transfers between your own accounts are excluded.',
  ],
  [
    'Who can see my proof of payment?',
    'Your payment files are private. When you submit an entry, designated reviewers may see its redacted evidence. Other participants see the leaderboard and details permitted by the rules.',
  ],
  [
    'What does “verified” mean?',
    'A designated reviewer checked the evidence against the challenge rules. Wagearn does not independently authenticate bank payments.',
  ],
  [
    'Can friends use different currencies?',
    'Yes. The challenge has one base currency. A foreign-currency entry includes an agreed historical rate, its date and its source for the reviewer to approve.',
  ],
];

export default function Home() {
  return (
    <div className="marketing">
      <header className="site-header">
        <div className="site-wrap site-header-inner">
          <Brand />
          <nav className="site-nav" aria-label="Main navigation">
            <Link href="#how-it-works">How it works</Link>
            <Link href="#wrapped">Wrapped</Link>
            <Link href="#faq">FAQ</Link>
          </nav>
          <div className="site-actions">
            <Link href="/login" className="header-login">
              Log in
            </Link>
            <Button asChild size="small" className="header-cta">
              <Link href="/signup">
                Get started <ArrowUpRight size={15} />
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <main id="main">
        <section className="hero">
          <div className="hero-grid" />
          <div className="hero-orbit" />
          <div className="site-wrap hero-inner">
            <div className="hero-copy">
              <div className="hero-tag">
                <span /> PRIVATE EARNINGS CHALLENGES
              </div>
              <h1>
                Make money.
                <br />
                Make it
                <br className="hero-break" /> <em>competitive.</em>
              </h1>
              <p>
                Challenge your friends, track your earnings, climb the
                leaderboard and see who comes out on top.
              </p>
              <div className="hero-actions">
                <Button asChild>
                  <Link href="/signup?next=/competitions/new">
                    Start a challenge <ArrowRight size={19} />
                  </Link>
                </Button>
                <Link className="hero-secondary" href="#how-it-works">
                  <Play size={16} /> See how it works
                </Link>
              </div>
            </div>
            <div className="hero-product">
              <div className="hero-product-label">THE CHALLENGE DASHBOARD</div>
              <ProductPreview />
              <Link className="preview-demo-link" href="/demo">
                Explore the demo <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
          <div className="site-wrap hero-bottom">
            <a href="#how-it-works" aria-label="Scroll to how it works">
              <ArrowDown size={17} />
            </a>
            <div>
              <span>
                <UsersRound size={16} /> Friends-only challenges
              </span>
              <span>
                <ShieldCheck size={16} /> Peer-reviewed earnings
              </span>
              <span>
                <Sparkles size={16} /> Financial Wrapped
              </span>
            </div>
          </div>
        </section>
        <section id="how-it-works" className="site-wrap how marketing-section">
          <div className="section-intro">
            <div>
              <div className="eyebrow">
                <span /> HOW IT WORKS
              </div>
              <h2>
                Good competition.
                <br />
                Better accountability.
              </h2>
            </div>
            <p>
              Turn the work you already do into a friendly challenge. You choose
              the rules and bring the people.
            </p>
          </div>
          <div className="steps-grid">
            {steps.map(({ title, description, icon: Icon, tone }) => (
              <article className="how-card" key={title}>
                <span className={`step-icon ${tone}`}>
                  <Icon size={23} />
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>
        <section
          id="wrapped"
          className="site-wrap marketing-section wrapped-section"
        >
          <div
            className="wrapped-art"
            aria-label="Financial Wrapped preview with fictional data"
          >
            <div className="wrapped-art-grid" />
            <span className="wrapped-art-label">
              <Sparkles size={15} /> FINANCIAL WRAPPED · DEMO
            </span>
            <div>
              <span>YOU FINISHED</span>
              <strong>#1</strong>
              <span>THE SIDE HUSTLE SPRINT</span>
            </div>
            <div className="wrapped-art-footer">
              <span>YOUR ROUND, IN REVIEW</span>
              <MoveUpRight size={24} />
            </div>
          </div>
          <div className="wrapped-copy">
            <div className="eyebrow">
              <span /> FINANCIAL WRAPPED
            </div>
            <h2>Every round tells a story.</h2>
            <p>
              Your biggest payment, best earning day, and final rank, brought
              together in a shareable recap. Keep amounts and names private by
              default.
            </p>
            <Button asChild variant="secondary">
              <Link href="/demo?view=wrapped">
                Preview Wrapped <ArrowUpRight size={17} />
              </Link>
            </Button>
          </div>
        </section>
        <section className="privacy-strip">
          <div className="site-wrap privacy-inner">
            <div>
              <div className="eyebrow">
                <span /> PRIVACY BY DESIGN
              </div>
              <h2>
                Your money.
                <br />
                Your circle.
              </h2>
            </div>
            <article>
              <LockKeyhole size={24} />
              <h3>Private from the start</h3>
              <p>
                Your personal ledger stays yours. You decide what to submit to
                each challenge.
              </p>
            </article>
            <article>
              <Fingerprint size={24} />
              <h3>Proof goes to reviewers</h3>
              <p>
                Share redacted evidence with designated reviewers. Peer approval
                checks the challenge rules.
              </p>
            </article>
          </div>
        </section>
        <section id="faq" className="site-wrap marketing-section faq-section">
          <div>
            <div className="eyebrow">
              <span /> THE DETAILS
            </div>
            <h2>
              Frequently asked
              <br />
              questions.
            </h2>
          </div>
          <div className="faq-list">
            {faqs.map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <ChevronDown size={19} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="site-wrap final-section">
          <div>
            <Gauge size={26} />
            <h2>
              Ready for a little
              <br />
              friendly competition?
            </h2>
            <Button asChild>
              <Link href="/signup?next=/competitions/new">
                Start a challenge <ArrowRight size={18} />
              </Link>
            </Button>
          </div>
        </section>
      </main>
      <footer className="site-wrap site-footer">
        <Brand />
        <div>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/demo">Live demo</Link>
        </div>
        <span>© Wagearn</span>
      </footer>
    </div>
  );
}
