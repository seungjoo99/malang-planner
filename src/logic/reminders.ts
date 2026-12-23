/** What the character says in its speech bubble, most urgent first. */
import { isOff, openDeadlines, usualLoad } from './planner';
import type { T } from '../i18n';
import type { AppState, Lang, Species } from '../data/types';
import { daysBetween, minutesOf } from './dates';
import { liveStreak, progress } from './rewards';

const TAIL: Record<Lang, Record<Species, string>> = {
  ko: { female: '', male: '!', dog: ' 멍!', cat: ' 냥.', rabbit: ' 깡총!', bear: ' 곰곰.', hamster: ' 쪼르르~', penguin: ' 뒤뚱~' },
  en: { female: '', male: '!', dog: ' Woof!', cat: ' Meow.', rabbit: ' Hop!', bear: ' Grr~', hamster: ' Squeak!', penguin: ' Waddle~' },
};

interface Line { text: string; strong?: string }

export function reminderLines(s: AppState, today: string, now: Date, t: T): Line[] {
  const lang = s.settings.lang;
  const p = s.profile;
  if (!p) return [];
  const tail = TAIL[lang][p.species];
  const ko = lang === 'ko';
  const out: Line[] = [];
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // 1. something starting within the hour
  for (const it of s.items) {
    if (it.done || it.date !== today) continue;
    const m = minutesOf(it.time);
    if (m == null) continue;
    const diff = m - nowMin;
    if (diff >= 0 && diff <= 60) {
      out.push({ text: ko ? `${it.time} ${it.title}, ${diff}분 남았어${tail}` : `${it.title} at ${it.time}, ${diff} min to go${tail}` });
    }
  }
  // 2. due today / 3. D-3 or closer
  const deadlines = openDeadlines(s)
    .map(({ it, due }) => ({ it, n: daysBetween(today, due) }))
    .filter((x) => x.n >= -7 && x.n <= 3)
    .sort((a, b) => a.n - b.n);
  for (const { it, n } of deadlines) {
    if (n < 0) out.push({ text: ko ? `${it.title} 마감이 ${-n}일 지났어. 날짜를 다시 잡거나 끝내 버리자${tail}` : `${it.title} was due ${-n} day(s) ago. Reschedule it or wrap it up${tail}`, strong: `D+${-n}` });
    else if (n === 0) out.push({ text: ko ? `오늘이 ${it.title} 마감이야! 끝까지 힘내${tail}` : `${it.title} is due today! You've got this${tail}`, strong: 'D-DAY' });
    else out.push({ text: ko ? `${it.title} D-${n}! 오늘 조금만 해 두자${tail}` : `${it.title} is D-${n}. A little today goes a long way${tail}`, strong: `D-${n}` });
  }
  // 4. habits not done yet (after their usual time)
  const logs = s.habitLogs[today] ?? {};
  const hour = now.getHours();
  const meals = s.habits.filter((h) => h.type === 'meal' && (logs[h.id] ?? 0) < h.target);
  const ex = s.habits.filter((h) => h.type === 'exercise' && !h.day && (logs[h.id] ?? 0) < h.target);
  const mealDue = meals.find((h) => (h.id === 'h-b' && hour >= 10) || (h.id === 'h-l' && hour >= 14) || (h.id === 'h-d' && hour >= 20)) ?? (hour >= 13 ? meals.find((h) => !['h-b', 'h-l', 'h-d'].includes(h.id)) : undefined);
  if (mealDue) out.push({ text: ko ? `${mealDue.name} 챙겨 먹었어? 식단 칸에 체크해 줘${tail}` : `Did you have ${mealDue.name.toLowerCase()}? Tick it in Meals${tail}` });
  if (hour >= 17 && ex.length) out.push({ text: ko ? `${ex[0].name} 아직이야. 잠깐 몸 좀 풀자${tail}` : `${ex[0].name} isn't done yet. Quick stretch?${tail}` });
  // 5. cheering
  const pr = progress(s, today);
  const usual = usualLoad(s, today);
  if (pr.total - pr.done >= 4 && usual > 0 && pr.total >= Math.max(6, usual * 1.5)) out.push({ text: t('tooMany') + tail });
  if (isOff(s, today)) out.unshift({ text: ko ? `오늘은 휴무야. 푹 쉬자${tail}` : `Day off today. Rest well${tail}` });
  if (now.getDay() === 0 && hour >= 19) out.push({ text: ko ? `일요일 밤이야. 달력에서 주간 정산 보자${tail}` : `Sunday night: check the weekly summary in Calendar${tail}` });
  const streak = liveStreak(s, today);
  if (hour >= 23 || hour < 4) out.push({ text: ko ? `벌써 늦었어. 오늘은 영업 마감하고 푹 자자${tail}` : `It's late. Close the shop and get some rest${tail}` });
  if (pr.total > 0 && pr.done === pr.total) out.push({ text: t('cheerAll') + tail });
  else if (pr.total > 0) out.push({ text: ko ? `오늘 주문 ${pr.total}개 중 ${pr.done}개 했어. 하나만 더 가 보자${tail}` : `${pr.done} of ${pr.total} orders done. One more?${tail}` });
  else out.push({ text: ko ? `오늘의 주문을 받아 볼까? 할 일을 하나 적어 줘${tail}` : `Shall we take today's first order? Add a to-do${tail}` });
  if (streak >= 2) out.push({ text: ko ? `${streak}일 연속 영업 중! 대단해${tail}` : `${streak}-day streak! Amazing${tail}` });
  return out;
}

export function moodFor(s: AppState, today: string, now: Date): 'normal' | 'happy' | 'sleepy' {
  const h = now.getHours();
  if (h >= 23 || h < 4) return 'sleepy';
  const pr = progress(s, today);
  if (pr.total > 0 && pr.done / pr.total >= 0.5) return 'happy';
  return 'normal';
}
