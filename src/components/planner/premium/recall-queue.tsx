'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { GlowCard } from '@/components/planner/premium/glow-card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { awardXp } from '@/lib/gamification/xp-service';
import { reviewCard, subscribeDueCards } from '@/lib/flashcards/flashcard-service';
import type { Flashcard } from '@/lib/firestore/flashcard-schema';
import type { Grade } from '@/lib/flashcards/sm2';

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const GRADES: { grade: Grade; label: string; hint: string }[] = [
  { grade: 2, label: 'Again', hint: 'Could not recall' },
  { grade: 3, label: 'Hard', hint: 'Needed effort' },
  { grade: 4, label: 'Good', hint: 'Recalled correctly' },
  { grade: 5, label: 'Easy', hint: 'Very confident' }
];

export function RecallQueue() {
  const { user } = useAuth();
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!user) {
      setCards([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setFailed(false);
    return subscribeDueCards(user.uid, todayKey(), (next) => {
      setCards(next);
      setLoading(false);
      setRevealed(false);
    }, () => {
      setFailed(true);
      setLoading(false);
    });
  }, [user]);

  const current = cards[0];
  const dueCount = cards.length;
  const dueLabel = useMemo(() => dueCount === 30 ? '30+' : String(dueCount), [dueCount]);

  async function gradeCard(grade: Grade) {
    if (!user || !current || saving) return;
    setSaving(true);
    try {
      await reviewCard(user.uid, current, grade);
      void awardXp(user.uid, 'reviewFlashcard');
      setRevealed(false);
      toast.success('Recall saved · +2 XP');
    } catch {
      toast.error('Could not save this review. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <GlowCard accent="#38bdf8" className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.18em] text-sky-300"><BookOpenCheck className="h-4 w-4" /> Active Recall · Spaced Repetition</div>
          <h2 className="mt-1 text-lg font-bold">Recall Queue</h2>
          <p className="mt-1 text-xs text-muted-foreground">Review what is due. Rate honestly so SM-2 can schedule the next revision.</p>
        </div>
        <span className="rounded-xl border border-sky-400/20 bg-sky-400/10 px-3 py-2 text-center"><strong className="block text-xl text-sky-200">{loading ? '—' : dueLabel}</strong><span className="text-[9px] font-bold uppercase tracking-wider text-sky-200/70">due cards</span></span>
      </div>

      {loading ? <p className="py-5 text-center text-sm text-muted-foreground">Loading your review queue…</p>
        : failed ? <div className="rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-muted-foreground">Your review queue could not load. Check your connection and reopen Planner.</div>
        : !current ? <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.05] p-5 text-center"><CheckCircle2 className="mx-auto h-7 w-7 text-emerald-300" /><p className="mt-2 font-semibold">All caught up</p><p className="mt-1 text-xs text-muted-foreground">No flashcards are due right now. Add cards or return when your next review is due.</p></div>
        : <div className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"><span>Card 1 of {dueLabel}</span><span>Due {current.dueDate}</span></div>
            <p className="min-h-20 whitespace-pre-wrap text-base font-semibold leading-7">{revealed ? current.back : current.front}</p>
            {!revealed ? <Button variant="outline" className="mt-4 w-full" onClick={() => setRevealed(true)}><Sparkles className="h-4 w-4" /> Reveal answer</Button>
              : <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{GRADES.map(({ grade, label, hint }) => <Button key={grade} variant={grade === 2 ? 'outline' : 'gradient'} disabled={saving} onClick={() => void gradeCard(grade)} className="h-auto min-h-14 flex-col gap-0.5 py-2"><span>{label}</span><span className="text-[9px] font-normal opacity-70">{hint}</span></Button>)}</div>}
          </div>
          <div className="flex items-center justify-between text-[10px] text-muted-foreground"><span>Be honest: rate memory, not effort.</span><span className="inline-flex items-center gap-1"><RotateCcw className="h-3 w-3" /> SM-2 schedule</span></div>
        </div>}
    </GlowCard>
  );
}
