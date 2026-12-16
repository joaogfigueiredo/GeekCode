export type Language = 'python' | 'javascript' | 'php';

export const LANGUAGES: readonly Language[] = ['python', 'javascript', 'php'] as const;

export const LANGUAGE_LABEL: Record<Language, string> = {
  python: 'Python',
  javascript: 'JavaScript',
  php: 'PHP',
};

export type NeonColor = 'cyan' | 'blue' | 'pink' | 'green';

export interface Phase {
  id: string;
  levelNumber: number;
  title: string;
  subtitle: string;
  neonColor: NeonColor;
  lessons: Lesson[];
}

export interface Lesson {
  id: string;
  phaseId: string;
  order: number;
  title: string;
  summary: string;
  content: LessonContent;
  exercises: Exercise[];
}

export interface LessonSection {
  heading: string;
  explanation: string;
  realWorldExample: string;
  codeExample?: Record<Language, string>;
  diagramSvg?: string;
}

export interface LessonContent {
  introduction: string;
  sections: LessonSection[];
  keyTakeaways: string[];
}

export type Difficulty = 'Essencial' | 'Intermediário' | 'Avançado';

export interface ExerciseExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface Exercise {
  id: string;
  lessonId: string;
  phaseId: string;
  order: number;
  title: string;
  difficulty: Difficulty;
  description: string;
  examples: ExerciseExample[];
  constraints: string[];
  timeLimitMs: number;
  memoryLimitMb: number;
  starterCode: Record<Language, string>;
  /** Driver + casos de teste serializados para cada linguagem (gerado a partir de `tests`). */
  testHarness: Record<Language, string>;
  hiddenTestCount: number;
  officialSolutions: Record<Language, string>;
  solutionExplanation: string;
}

export interface UserProgress {
  completedExercises: string[];
  failedAttempts: Record<string, number>;
  savedCode: Record<string, Partial<Record<Language, string>>>;
  preferredLanguage: Language;
  streak: { current: number; lastActiveDate: string | null; activeDates: string[] };
}

/* ---------- Contrato do executor ---------- */

export type RunMode = 'run' | 'submit';

export type Verdict =
  | 'Accepted'
  | 'Wrong Answer'
  | 'Runtime Error'
  | 'Time Limit Exceeded'
  | 'Memory Limit Exceeded'
  | 'Compilation Error'
  | 'Runtime Unavailable';

export interface TestResult {
  name: string;
  passed: boolean;
  hidden?: boolean;
  expected?: string;
  actual?: string;
  error?: string;
}

export interface ExecutionResult {
  passed: boolean;
  verdict: Verdict;
  totalTests: number;
  passedTests: number;
  executionTimeMs: number;
  memoryMb: number | null;
  results: TestResult[];
  stdout?: string;
  stderr?: string;
  /** Preenchido quando o interpretador não está instalado. */
  diagnostic?: { command: string; installHint: string };
  engine: 'local-runner' | 'browser-worker';
}
