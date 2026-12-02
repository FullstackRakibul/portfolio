// Content for the homepage. Edit here; components only render it.
// Experience, projects and certifications have their own files: experience.ts, projects.ts, certifications.ts.

export interface Fact { label: string; value: string }
export interface CapabilityGroup { id: string; name: string; note: string; items: string[] }
/** A real stack: tools that work together in one piece of work, drawn as a connected path. */
export interface CapabilityPath { id: string; label: string; note: string; items: string[] }
export type ModuleStatus = 'building' | 'planned'
export interface LabModule {
  id: string
  name: string
  latin?: string
  status: ModuleStatus
  summary: string
  /** position on the 600×440 system map */
  x: number
  y: number
  links: string[]
}
export type DiagramKind = 'local' | 'context' | 'gateway' | 'tracking' | 'template'
export interface Experiment {
  id: string
  title: string
  status: 'Ongoing' | 'Running in production' | 'Early notes'
  objective: string
  technology: string[]
  findings: string
  related: string[]
  /** drawn in code by components/lab/Diagram.vue */
  diagram: DiagramKind
  caption: string
}

export const CONTACT = {
  email: 'rakibul.cse.47@gmail.com',
  github: 'https://github.com/fullstackrakibul',
  linkedin: 'https://www.linkedin.com/in/fullstackrakibul/',
  website: 'https://rabbitic.com',
  medium: 'https://medium.com/@rakibul.h.rabbi',
}

/** Footer "agora": Greek original, English, who said it, and where it is recorded. Order matters. */
export interface Quote { greek: string; english: string; who: string; source: string }
export const QUOTES: Quote[] = [
  { greek: 'Πάντες ἄνθρωποι τοῦ εἰδέναι ὀρέγονται φύσει.', english: 'All men by nature desire to know.', who: 'Aristotle', source: 'Metaphysics, 980a' },
  { greek: 'δὶς ἐς τὸν αὐτὸν ποταμὸν οὐκ ἂν ἐμβαίης.', english: 'You could not step twice into the same river.', who: 'Heraclitus', source: 'as quoted in Plato’s Cratylus, 402a' },
  { greek: 'ὁ δὲ ἀνεξέταστος βίος οὐ βιωτὸς ἀνθρώπῳ.', english: 'The unexamined life is not worth living.', who: 'Socrates', source: 'in Plato’s Apology, 38a' },
  { greek: 'Γνῶθι σεαυτόν.', english: 'Know thyself.', who: 'Inscribed at the Temple of Apollo', source: 'Delphi' },
  { greek: 'Δός μοι πᾶ στῶ καὶ τὰν γᾶν κινάσω.', english: 'Give me a place to stand, and I will move the earth.', who: 'Archimedes', source: 'as recorded by Pappus of Alexandria' },
]

export const LOCATION ={ city: 'Dhaka, Bangladesh', lat: '23.8103° N', lon: '90.4125° E', timeZone: 'Asia/Dhaka' }

export const FACTS: Fact[] = [
  { label: 'Based in', value: 'Dhaka, Bangladesh' },
  { label: 'Works at', value: 'Ha-Meem Group' },
  { label: 'Role', value: 'Software Support Engineer, full-stack developer' },
]

export const BEYOND_WORK = [
  'Local AI infrastructure',
  'LLM-powered applications',
  'Developer productivity tools',
  'Automation',
]

export const CAPABILITIES: CapabilityGroup[] = [
  {
    id: 'backend',
    name: 'Backend engineering',
    note: 'C# and .NET for enterprise services; Laravel and Node.js where a project already lives.',
    items: ['C#', '.NET 8', 'ASP.NET Core', 'ASP.NET MVC', 'Laravel', 'Node.js', 'REST API architecture'],
  },
  {
    id: 'frontend',
    name: 'Frontend engineering',
    note: 'Vue and Nuxt by preference; React, Angular and Next.js when the team calls for them.',
    items: ['Vue.js', 'Nuxt.js', 'React', 'Angular', 'Next.js', 'TypeScript', 'Tailwind CSS'],
  },
  {
    id: 'database',
    name: 'Database engineering',
    note: 'SQL Server every working day: schema design and the queries production depends on.',
    items: ['Microsoft SQL Server', 'PostgreSQL', 'MySQL', 'SQLite', 'Query optimization', 'Database architecture'],
  },
  {
    id: 'infra',
    name: 'Infrastructure & DevOps',
    note: 'IIS and Windows services in production; Docker, Nginx and Linux for newer work.',
    items: ['Docker', 'IIS', 'Nginx', 'Git', 'CI/CD', 'Azure', 'AWS', 'Linux'],
  },
  {
    id: 'ai',
    name: 'AI & experimental',
    note: 'Ollama for local models, OpenAI-compatible providers when a task needs more, and context engineering: the ground Mostisko stands on.',
    items: ['Ollama', 'Local LLM infrastructure', 'OpenAI-compatible APIs', 'LLM context engineering', 'Hybrid search (BM25 + embeddings)', 'Agentic workflows', 'Document intelligence', 'AI-assisted development'],
  },
]

// Paths through the toolkit, from the work itself: confirm before launch.
export const CAPABILITY_PATHS: CapabilityPath[] = [
  {
    id: 'mostisko', label: 'Mostisko',
    note: 'The AI workspace: a Vue client over .NET services, SQL Server for state, and models from Ollama or MangoMind, chosen per role.',
    items: ['Vue.js', '.NET 8', 'Microsoft SQL Server', 'Ollama', 'OpenAI-compatible APIs', 'LLM context engineering', 'Agentic workflows'],
  },
  {
    id: 'enterprise', label: 'Enterprise systems',
    note: 'ERP and HRM work at Ha-Meem Group: C# services on IIS, SQL Server underneath, tuned queries for reporting.',
    items: ['ASP.NET MVC', 'C#', 'ASP.NET Core', 'Microsoft SQL Server', 'Query optimization', 'IIS'],
  },
  {
    id: 'tooling', label: 'Developer tools',
    note: 'Calcifer and Rookie: the API foundation and the scaffolding that stop the same work being done twice.',
    items: ['C#', 'ASP.NET Core', 'REST API architecture', 'Git'],
  },
]

// Status per module: confirm before launch.
export const MOSTISKO_MODULES: LabModule[] = [
  {
    id: 'oddity', name: 'Oddity', status: 'building', x: 300, y: 104, links: ['contextsource', 'workspace', 'core'],
    summary: 'The gateway every request passes through. It speaks Ollama’s request format, checks who is asking and which models their role may use, sends the request to Ollama or MangoMind, and records it for analytics.',
  },
  {
    id: 'contextsource', name: 'ContextSource', status: 'building', x: 130, y: 214, links: ['core'],
    summary: 'Context management that hands models structured, relevant context instead of raw documents, found with hybrid search: keywords (BM25) plus embeddings.',
  },
  {
    id: 'workspace', name: 'Agentic Workspace', status: 'building', x: 470, y: 214, links: ['core', 'contextsource'],
    summary: 'A workspace for intelligent task execution, document processing, data extraction and contextual AI workflows. This includes purchase-order extraction that checks the arithmetic and waits for a person before anything reaches the ERP.',
  },
  {
    id: 'hr', name: 'মানব সম্পদ', latin: 'Human Resources', status: 'building', x: 110, y: 370, links: ['contextsource'],
    summary: 'An HR assistant that answers in Bangla or English from the company’s HR library (policies, benefits, settlement rules and procedures) and shows the source behind each answer.',
  },
  {
    id: 'jiji', name: 'Jiji', status: 'building', x: 300, y: 380, links: ['core', 'workspace'],
    summary: 'A short-video pipeline: ideas, scripts, rendering with FFmpeg inside Mostisko, and scheduling. Nothing is uploaded until a person approves it.',
  },
  {
    id: 'bebshamitra', name: 'BebshaMitra', status: 'planned', x: 110, y: 104, links: ['oddity'],
    summary: 'A quotation maker for small businesses: set up the business once with its logo and details, fill a template, download a PDF. The first template is for lift servicing.',
  },
  {
    id: 'matrix', name: 'Matrix', status: 'planned', x: 490, y: 370, links: ['workspace'],
    summary: 'An experimental analytics engine that turns complex Excel and CSV reports into structured insight, dashboards and conversational analytics.',
  },
  {
    id: 'truth', name: 'সত্য মন্ত্রণালয়', latin: 'Ministry of Truth', status: 'planned', x: 490, y: 104, links: ['oddity'],
    summary: 'A public technology intelligence platform gathering programming news, cybersecurity updates and service status.',
  },
]

export const MOSTISKO_CORE = { x: 300, y: 250, label: 'Models · Ollama + MangoMind' }
export const MOSTISKO_STACK = ['.NET 8', 'Vue.js', 'SQL Server', 'Ollama', 'MangoMind', 'RBAC', 'Hybrid search', 'FFmpeg', 'Context engineering']
export const MOSTISKO_URL = 'https://mostisko.vercel.app'
export const MOSTISKO_REPO = 'https://github.com/FullstackRakibul/rabbitiChat'

// "Findings so far" are sample wording: confirm before launch.
export const EXPERIMENTS: Experiment[] = [
  {
    id: 'ollama',
    title: 'Running LLMs locally with Ollama',
    status: 'Ongoing',
    objective: 'Run useful language models on company hardware so documents never leave the building.',
    technology: ['Ollama', '.NET 8', 'Local LLMs'],
    findings: 'Temperature is a task setting, not a personality: near zero for extracting invoice fields, higher only when variation is the point.',
    related: ['Mostisko', 'Oddity'],
    diagram: 'local',
    caption: 'Documents stay inside the company network; the model runs beside them.',
  },
  {
    id: 'context',
    title: 'Context engineering',
    status: 'Ongoing',
    objective: 'Give a small local model the right few pages instead of everything, and measure the difference.',
    technology: ['Embeddings', 'SQL Server', 'Vue.js'],
    findings: 'Similarity search decides what the model sees; the quality of that selection matters more than model size.',
    related: ['ContextSource', 'Mostisko'],
    diagram: 'context',
    caption: 'Similarity search picks three pages of twenty-four for a small model.',
  },
  {
    id: 'gateway',
    title: 'An Ollama-compatible API gateway',
    status: 'Ongoing',
    objective: 'Keep the Ollama request shape so existing clients work, and add tracking, analytics and per-user settings behind it.',
    technology: ['ASP.NET Core', 'RBAC', 'Ollama API'],
    findings: 'Matching an existing protocol is the cheapest integration there is: every client that speaks Ollama works on day one.',
    related: ['Oddity'],
    diagram: 'gateway',
    caption: 'Any Ollama client, through Oddity, to the local model.',
  },
  {
    id: 'efcore',
    title: 'Read-only queries in EF Core',
    status: 'Running in production',
    objective: 'Cut the overhead of reporting screens that only read data in ASP.NET Core applications.',
    technology: ['ASP.NET Core', 'EF Core', 'SQL Server'],
    findings: 'Turning off change tracking for read-only queries removes work the screen never needed.',
    related: ['Ha-Meem ERP'],
    diagram: 'tracking',
    caption: 'The same query with and without change tracking.',
  },
  {
    id: 'tooling',
    title: 'Scaffolding instead of repeating',
    status: 'Running in production',
    objective: 'Stop rebuilding auth, RBAC and project structure for every new .NET service.',
    technology: ['C#', '.NET CLI', 'Clean Architecture'],
    findings: 'A template earns its keep the third time; Calcifer and Rookie exist because the same foundation kept coming back.',
    related: ['Calcifer', 'Rookie'],
    diagram: 'template',
    caption: 'One template, stamped into each new service.',
  },
]

/** Page sections in order. `bar: false` keeps a section out of the header bar (the menu and palette list all). */
export const SECTIONS: { id: string; label: string; bar?: false }[] = [
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Experience' },
  { id: 'engineering', label: 'Engineering', bar: false },
  { id: 'projects', label: 'Projects' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'experiments', label: 'Experiments', bar: false },
  { id: 'writing', label: 'Writing' },
  { id: 'contact', label: 'Contact', bar: false },
]
