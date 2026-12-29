import { IconBook2, IconInbox, IconLayoutKanban, IconListCheck, IconMessages, IconUsersGroup } from "@tabler/icons-react";
import type { Metadata } from "next";
import Image from "next/image";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL, SITE_JARGON } from "@/lib/site";
import { GitHubStarButton } from "@/components/github-star";
import { MotionRoot, Pull, Reveal, Stagger, TiltCard } from "@/components/motion";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { absolute: SITE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  keywords: ["project management", "task tracking", "kanban board", "backlog", "team docs", "small teams"],
  openGraph: { type: "website", url: SITE_URL, siteName: SITE_NAME, title: SITE_TITLE, description: SITE_DESCRIPTION, images: ["/argon_og.png"] },
  twitter: { card: "summary", title: SITE_TITLE, description: SITE_DESCRIPTION, images: ["/argon_og.png"] },
};

const FEATURES = [
  { icon: IconLayoutKanban, title: "A board you can read at a glance", text: "Every project opens as a board with four columns: To do, In progress, In review and Done. Drag a card to move it. Prefer rows? Switch to the list view." },
  { icon: IconInbox, title: "A backlog for what comes next", text: "Park ideas and planned work in the project backlog. When it is time, move an item onto the board and it lands in To do." },
  { icon: IconListCheck, title: "Tasks with the details that matter", text: "Set an assignee, priority from low to urgent, labels, start and due dates. Break work down with sub-tasks you tick off as you go." },
  { icon: IconBook2, title: "Docs next to the work", text: "Write specs, notes and decisions in a block editor inside the project. Nobody has to hunt for the doc that explains the task." },
  { icon: IconMessages, title: "Comments and an activity trail", text: "Discuss a task where it lives. The project activity log records when it was created, when a status changed and when someone commented." },
  { icon: IconUsersGroup, title: "Access that follows the project", text: "Invite people by email. Give them every project, or only the ones they work on. Admins manage settings; members get on with the work." },
];

const STEPS = [
  { title: "Create your workspace", text: "Sign up with your email, confirm the one-time code, and name your workspace." },
  { title: "Add a project", text: "Start a project, add tasks, and see them on the board straight away." },
  { title: "Invite your team", text: "Send invitations by email and choose which projects each person can open." },
];

const AI_USES = [
  { title: "Turn a conversation into tasks", text: "Ask your assistant to file the bug you just found or break a plan into tasks, with a description, priority and labels, in the right project." },
  { title: "Work from the task itself", text: "It reads the description, sub-tasks and comments before it starts, so you do not have to paste the context in." },
  { title: "Keep the board up to date", text: "When the work moves, it changes the status and leaves a comment about what it did, where your team already looks." },
];

const FAQ = [
  { q: "What is Argon?", a: "Argon is a web-based project management tool for small teams. It combines a task board, a backlog, project docs and an activity log in one workspace." },
  { q: "Who is Argon for?", a: "Teams that want to see the status of their work without the weight of a large enterprise tool. A workspace holds many projects, and each project holds its own tasks, backlog and docs." },
  { q: "How do task statuses work?", a: "Every task is in one of four statuses: To do, In progress, In review or Done. Move a task by dragging its card on the board, or with the arrow buttons on the card." },
  { q: "What is the backlog for?", a: "The backlog holds planned and archived items for a project. Items carry the same details as tasks, and you can move one onto the board when you are ready to work on it." },
  { q: "Can I control who sees which project?", a: "Yes. When you invite someone you choose between access to all projects or access to selected projects only. Workspace admins can change a member's access and role later." },
  { q: "How do I sign up?", a: "Create an account with your email address and confirm it with a one-time code. Then create a workspace and your first project." },
  { q: "Can my AI assistant work with Argon?", a: "Yes. Argon has an MCP connector for tools that send an access token, such as Claude Code, Cursor and VS Code. The assistant can read, create, update and comment on tasks as you. It cannot delete anything through the connector." },
  { q: "Does Argon have a mobile app or other integrations?", a: "There is no mobile app today. Argon runs in the browser and the layout adapts to tablets and phones. The MCP connector is the only integration so far." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon.png` },
    { "@type": "WebSite", "@id": `${SITE_URL}/#site`, name: SITE_NAME, url: SITE_URL, description: SITE_DESCRIPTION, publisher: { "@id": `${SITE_URL}/#org` } },
    {
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      featureList: FEATURES.map((f) => f.title),
    },
    { "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ],
};

// The clock is read inside a cached scope so the page can still be prerendered; it refreshes within a day.
async function Year() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export default function Page() {
  return (
    <MotionRoot>
    <div className="flex min-h-screen flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-heading text-lg font-semibold tracking-tight">
          <Image src="/icon.png" alt="" width={28} height={28} className="rounded-md" />
          <span className="max-sm:sr-only">{SITE_NAME}</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          <a href="#features" className="hidden px-3 text-sm text-muted-foreground hover:text-foreground sm:inline">Features</a>
          <a href="#mcp" className="hidden px-3 text-sm text-muted-foreground hover:text-foreground sm:inline">AI agents</a>
          <a href="#faq" className="hidden px-3 text-sm text-muted-foreground hover:text-foreground sm:inline">FAQ</a>
          <span className="hidden sm:inline-flex"><GitHubStarButton owner="ronytampubolon" repo="argon-project-management"/></span>
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm"><Link href="/sign-in">Sign in</Link></Button>
          <Button asChild size="sm"><Link href="/sign-up">Get started</Link></Button>
        </nav>
      </header>

      <main className="flex flex-1 flex-col">
        {/* the backdrop sits behind the hero and the demo video */}
        <div className="relative isolate overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            {/* faint grid that fades out toward the edges and the bottom */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:3rem_3rem] opacity-40 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
          </div>
        <section className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-6 pt-16 pb-12 text-center md:pt-24">
          <p className="rounded-full border px-3 py-1 text-sm text-muted-foreground">{ SITE_JARGON }</p>
          <h1 className="max-w-3xl font-heading text-4xl font-bold tracking-tight text-balance md:text-6xl">Know where every task stands.</h1>
          <Stagger holdDelay={120} blur={{ initialBlur: 2 }}>
            <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
              Argon gives each project a board, a backlog and its own docs. Your team sees what is planned, what is moving and what is done, without a status meeting.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Pull><Button asChild size="lg"><Link href="/sign-up">Create your workspace</Link></Button></Pull>
              <Pull><Button asChild size="lg" variant="outline"><a href="#features">See how it works</a></Button></Pull>
            </div>
          </Stagger>
        </section>

        {/* no autoplay: the video has sound, moves for longer than 5s, and visitors may prefer reduced motion */}
        <section id="demo" className="mx-auto w-full max-w-5xl px-6 pb-20">
          <Reveal>
            <video
              src="/demo_video.mp4"
              poster="/demo_poster.jpg"
              width={1920}
              height={1080}
              controls
              playsInline
              preload="none"
              aria-label="10 second Argon demo: a card moves across the task board, then an AI assistant adds a task and sends it for review."
              className="aspect-video h-auto w-full rounded-2xl border bg-black shadow-lg"
            />
          </Reveal>
        </section>
        </div>

        <section id="features" className="border-t bg-muted/30 py-20">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6">
            <Reveal className="flex max-w-2xl flex-col gap-3">
              <h2 className="font-heading text-3xl font-semibold tracking-tight">Everything a project needs, in one place</h2>
              <p className="text-muted-foreground">No add-ons to wire up. Tasks, planning, writing and conversation live in the same project.</p>
            </Reveal>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Stagger holdDelay={80}>
                {FEATURES.map(({ icon: Icon, title, text }) => (
                  <li key={title}>
                    <TiltCard className="flex h-full flex-col gap-3 rounded-2xl border bg-card p-5">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-muted"><Icon className="size-5" /></span>
                      <h3 className="font-medium">{title}</h3>
                      <p className="text-sm text-muted-foreground">{text}</p>
                    </TiltCard>
                  </li>
                ))}
              </Stagger>
            </ul>
          </div>
        </section>

        <section className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-20">
          <Reveal><h2 className="max-w-2xl font-heading text-3xl font-semibold tracking-tight">Up and running in three steps</h2></Reveal>
          <ol className="grid gap-6 md:grid-cols-3">
            <Stagger holdDelay={140}>
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex flex-col gap-2">
                  <span className="font-heading text-sm text-muted-foreground">Step {i + 1}</span>
                  <h3 className="text-lg font-medium">{s.title}</h3>
                  <p className="text-muted-foreground">{s.text}</p>
                </li>
              ))}
            </Stagger>
          </ol>
        </section>

        <section id="mcp" className="border-t py-20">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6">
            <Reveal className="flex max-w-2xl flex-col gap-3">
              <h2 className="font-heading text-3xl font-semibold tracking-tight">Let your AI assistant contribute to the project</h2>
              <p className="text-muted-foreground">Connect Claude Code, Cursor, VS Code or another MCP client that sends an access token. Your assistant then works on the same board as your team.</p>
            </Reveal>
            <ul className="grid gap-6 md:grid-cols-3">
              <Stagger holdDelay={140}>
                {AI_USES.map((u) => (
                  <li key={u.title} className="flex flex-col gap-2">
                    <h3 className="text-lg font-medium">{u.title}</h3>
                    <p className="text-muted-foreground">{u.text}</p>
                  </li>
                ))}
              </Stagger>
            </ul>
            <Reveal>
              <p className="rounded-2xl border bg-muted/30 p-5 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">You stay in control.</span> Create a token under Settings → Tokens and add it to your client. The assistant sees only what you can open, its changes are recorded under your name, and it has no way to delete through the connector. Revoke the token at any time; it expires after 90 days.
              </p>
            </Reveal>
          </div>
        </section>

        <section id="faq" className="border-t bg-muted/30 py-20">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6">
            <Reveal><h2 className="font-heading text-3xl font-semibold tracking-tight">Frequently asked questions</h2></Reveal>
            <dl className="flex flex-col divide-y">
              <Stagger holdDelay={60}>
                {FAQ.map((f) => (
                  <div key={f.q} className="flex flex-col gap-2 py-5">
                    <dt className="font-medium">{f.q}</dt>
                    <dd className="text-muted-foreground">{f.a}</dd>
                  </div>
                ))}
              </Stagger>
            </dl>
          </div>
        </section>

        <section className="mx-auto flex w-full max-w-6xl flex-col items-center gap-5 px-6 py-24 text-center">
          <Stagger holdDelay={120}>
            <h2 className="max-w-2xl font-heading text-3xl font-semibold tracking-tight text-balance md:text-4xl">Give your next project a board, a backlog and a home for its docs.</h2>
            <Pull><Button asChild size="lg"><Link href="/sign-up">Create your workspace</Link></Button></Pull>
          </Stagger>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-sm text-muted-foreground">
          <span>{SITE_NAME}: {SITE_JARGON}</span>
          <p>© <Year /> {SITE_NAME}. All rights reserved.</p>
          <nav aria-label="Footer" className="flex gap-4">
            <Link href="/sign-in" className="hover:text-foreground">Sign in</Link>
            <Link href="/sign-up" className="hover:text-foreground">Sign up</Link>
            <a href="/llms.txt" className="hover:text-foreground">llms.txt</a>
          </nav>
        </div>
      </footer>
    </div>
    </MotionRoot>
  );
}
