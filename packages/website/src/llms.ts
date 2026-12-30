// Modified in 2026 for Concurrent (@chof64/concurrent)
import { getAlternativePages } from "~/data/alternative-pages";
import { AGENT_PAGES, getAgentPage } from "~/data/agent-pages";
import { type Doc, getDocsInSidebarOrder } from "~/docs";
import { getTranslator, type Locale, localizePath, withLocalePrefix } from "~/i18n";

const SITE_URL = "https://paseo.sh";

interface LlmsCopy {
  preamble: string;
  docs: string;
  alternatives: string;
  agents: string;
  optional: string;
  /** Pages under "Optional", by language-neutral path. */
  pages: { path: string; title: string; description: string }[];
}

const COPY: Record<Locale, LlmsCopy> = {
  en: {
    preamble: `# Paseo

> Open source agentic development environment for desktop, mobile, web, and CLI.

Paseo is a full agentic development environment. For agent-driven development, it replaces your IDE: run coding agents, edit files, review diffs and pull requests, run tests in terminals, and check your app in the built-in desktop browser. Arrange agents, files, terminals, and browser tabs in split panes within a workspace.

Run many agents in parallel, each in its own git worktree and branch. Choose a provider and model for each task, inspect the results, and decide what to merge. Agents can also create worktrees, launch other agents, and communicate with them through Paseo's orchestration tools.

Agents run on your own machines with your existing tools, configuration, and credentials. Work from desktop, the full native iOS and Android app, a web browser, or the CLI. The desktop app starts its local daemon automatically. For remote work, run the daemon on another machine and connect directly or through the optional end-to-end encrypted relay.

Paseo supports Claude Code, Codex, GitHub Copilot, OpenCode, Pi, Antigravity, Mistral Vibe, Muse Code, and additional ACP-compatible agents. The CLI, TypeScript SDK, and MCP tools expose agent and workspace operations for automation. Plugins extend providers, workflows, and the app's interface.

Distribution: native apps for Mac, Windows, Linux, iOS, and Android; web app; Homebrew; npm. Source: Apache-2.0 at https://github.com/getpaseo/paseo. Marketing site: https://paseo.sh.
`,
    docs: "Docs",
    alternatives: "Alternatives",
    agents: "Supported agents",
    optional: "Optional",
    pages: [
      {
        path: "/changelog",
        title: "Changelog",
        description: "Release notes for the Paseo daemon, CLI, desktop, and mobile apps.",
      },
      {
        path: "/download",
        title: "Download",
        description: "Install Paseo on Mac, Windows, Linux, iOS, Android, or run the web app.",
      },
      {
        path: "/hub",
        title: "Paseo Hub",
        description:
          "Connect daemons and automate agents from GitHub, Linear, Slack, Discord, schedules, and webhooks through the hosted service or your own deployment.",
      },
      {
        path: "/blog",
        title: "Blog",
        description: "Updates and technical posts from the Paseo team.",
      },
      { path: "/privacy", title: "Privacy", description: "Privacy policy." },
      {
        path: "/terms",
        title: "Terms",
        description: "Terms for the official relay and hosted Hub.",
      },
      {
        path: "https://github.com/getpaseo/paseo",
        title: "GitHub",
        description: "Source code, issues, and releases.",
      },
    ],
  },
};

function absoluteUrl(path: string, locale: Locale): string {
  const localized = localizePath(path, locale);
  return localized.startsWith("/") ? `${SITE_URL}${localized}` : localized;
}

function docLine(doc: Doc, locale: Locale): string {
  const url = `${SITE_URL}${withLocalePrefix(doc.href, locale)}.md`;
  const description = doc.frontmatter.description?.trim();
  const suffix = description ? `: ${description}` : "";
  return `- [${doc.frontmatter.title}](${url})${suffix}`;
}

function agentLine(agent: (typeof AGENT_PAGES)[number], locale: Locale): string {
  const page = getAgentPage(agent.slug, getTranslator(locale));
  return `- [${page.name}](${absoluteUrl(`/${page.slug}`, locale)}): ${page.subtitle}`;
}

function alternativeLine(
  page: ReturnType<typeof getAlternativePages>[number],
  locale: Locale,
): string {
  const description = page.description.trim();
  const suffix = description ? `: ${description}` : "";
  return `- [${page.title}](${absoluteUrl(page.href, locale)})${suffix}`;
}

/** The site index for language models, in a language: `/llms.txt` or `/zh-CN/llms.txt`. */
export function buildLlmsTxt(locale: Locale): string {
  const copy = COPY[locale];
  const docs = getDocsInSidebarOrder(locale)
    .map((doc) => docLine(doc, locale))
    .join("\n");
  const alternatives = getAlternativePages(locale)
    .map((page) => alternativeLine(page, locale))
    .join("\n");
  const agents = AGENT_PAGES.map((agent) => agentLine(agent, locale)).join("\n");
  const pages = copy.pages
    .map((page) => `- [${page.title}](${absoluteUrl(page.path, locale)}): ${page.description}`)
    .join("\n");

  return `${copy.preamble}
## ${copy.docs}

${docs}

## ${copy.alternatives}

${alternatives}

## ${copy.agents}

${agents}

## ${copy.optional}

${pages}
`;
}
