/**
 * The maker's support page, and what this browser remembers about asking for it.
 *
 * One constant so every place links the same page. It is a plain link, opened in a new tab: no widget, no script and
 * no request from Buy Me a Coffee until someone presses it (the site loads nothing from third parties it does not
 * need, and a blocker list that hides the widget leaves a link alone).
 *
 * The memory is here, not with the results, because the landing reads it too (a first-screen chunk that must not
 * pull in the results): how many results this browser has seen, whether the results' bar is done (closed, or its own
 * link pressed; a press of the link anywhere else does not end it), and whether the landing's welcome banner is (the
 * same). localStorage `watched.colophon`; where storage throws (a private window), this tab's memory only. The rules
 * that read it are in src/ui/results/Colophon.tsx (the bar), here (the welcome) and src/ui/landing/Landing.tsx.
 *
 * The welcome (owner, 2026-12-05): a browser that has seen a result before is greeted on the landing it opens on with
 * the ask. Someone who closed an ask, the bar or the welcome, has said no: either × ends both, for good. Pressing the
 * welcome's link ends only the welcome, as a press elsewhere leaves the bar to come.
 */
export const SUPPORT_URL = 'https://buymeacoffee.com/armaangupt0'

const STORE_KEY = 'watched.colophon'

export interface AskState {
  /** Overviews this browser has shown (places and windows) */
  results: number
  /** The results' bar closed, or its own link pressed, or the welcome closed: the bar stops asking */
  done: boolean
  /** The welcome closed or its link pressed: it stops greeting */
  welcomed: boolean
}

let memory: AskState = { results: 0, done: false, welcomed: false }

export function readAsk(): AskState {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) {
      const v = JSON.parse(raw) as Partial<AskState>
      return { results: Number(v.results) || 0, done: !!v.done, welcomed: !!v.welcomed }
    }
  } catch {
    // no storage: this tab's memory
  }
  return { ...memory }
}

export function writeAsk(next: AskState) {
  memory = next
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(next))
  } catch {
    // kept in memory only
  }
}

/** Whether the landing this browser opens on greets it: it has seen a result before, and no ask has been closed. */
export function welcomeOnOpen(): boolean {
  const st = readAsk()
  return st.results >= 1 && !st.done && !st.welcomed
}

/** The welcome is over: `closed` by its ×, which ends the results' bar too, or its link pressed, which does not. */
export function finishWelcome(closed: boolean) {
  const st = readAsk()
  writeAsk({ ...st, welcomed: true, done: st.done || closed })
}

/** Tests: forget this tab's memory. */
export function resetAskForTests() {
  memory = { results: 0, done: false, welcomed: false }
}
