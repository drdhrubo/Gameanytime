import React from 'react';
import { Link } from '../utils/router';
import { Button, Card } from '../components/ui/Primitives';

export function AboutPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">About Daily Puzzle Challenge</h1>
      <Card className="p-6 space-y-4 text-sm sm:text-base text-[#4A5362] dark:text-[#A3AEBE] leading-relaxed">
        <p>
          Daily Puzzle Challenge is built around a single idea: a calm, focused daily logic puzzle that opens directly into play in under three seconds—with no splash screens, no login walls, and no interruptions before you move.
        </p>
        <p>
          Every puzzle in Daily Path is deterministically generated from the current UTC date so players everywhere solve the exact same 7×7 Hard board each day, alongside a 100,000,000-level Hard campaign scaling up to 8×8 grids.
        </p>
        <div>
          <Link to="/">
            <Button variant="primary">Play Today’s Puzzle</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Privacy Policy</h1>
      <Card className="p-6 space-y-4 text-sm sm:text-base text-[#4A5362] dark:text-[#A3AEBE] leading-relaxed">
        <p>
          Daily Puzzle Challenge does not require an account and does not collect personal information, email addresses, or cross-site tracking cookies.
        </p>
        <p>
          Your puzzle progress, streak, solve times, and display settings are stored locally in your browser’s storage. You can export or delete this data at any time from the Stats or Settings menu.
        </p>
      </Card>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Terms of Use</h1>
      <Card className="p-6 space-y-4 text-sm sm:text-base text-[#4A5362] dark:text-[#A3AEBE] leading-relaxed">
        <p>
          Daily Puzzle Challenge is provided free for personal, non-commercial browser play. Puzzles and local progress tools are provided as-is without warranty.
        </p>
      </Card>
    </div>
  );
}

export function ContactPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Contact &amp; Bug Reports</h1>
      <Card className="p-6 space-y-4 text-sm sm:text-base text-[#4A5362] dark:text-[#A3AEBE] leading-relaxed">
        <p>
          Found an issue with a puzzle board, keyboard navigation, or mobile touch interaction? Send us a note and we will inspect it right away.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href="mailto:support@dailypuzzlechallenge.app?subject=Daily%20Path%20Feedback">
            <Button variant="primary">Email Support</Button>
          </a>
          <Link to="/">
            <Button variant="secondary">Back to Game</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
