// Choose-your-own-adventure graph. Nodes come from the Notion "Story Branches" database through
// scripts/sync-story-branches.mjs (src/data/storyBranches.json). Saved progress stores node ids only.
import graphJson from '../data/storyBranches.json';

export interface BranchChoice { label: string; next: string; tags: string[]; sideQuest: string | null }
export interface BranchNode {
  id: string;
  scene: string;
  status: 'Ready' | 'Retired';
  sample: boolean;
  ending: 'A' | 'B' | null;
  lines: string[];
  /** 0 = ending, 1 = carries straight on, 2 = a choice */
  choices: BranchChoice[];
  bonusLine: string | null;
  title: string;
  character: string;
  spellLine: string;
  sideQuest: string | null;
  eveningLine: string;
}
export interface BranchGraph { source?: string; syncedAt?: string; mode: string; start: string; nodes: BranchNode[] }

let GRAPH = graphJson as unknown as BranchGraph;
let INDEX = new Map(GRAPH.nodes.map((n) => [n.id, n]));

export const branchGraph = () => GRAPH;
export const nodeById = (id: string | undefined): BranchNode | undefined => (id ? INDEX.get(id) : undefined);

/** Tests only: swap the graph, returns a function that puts the bundled one back. */
export function swapGraphForTests(g: BranchGraph): () => void {
  const prev = GRAPH;
  GRAPH = g;
  INDEX = new Map(g.nodes.map((n) => [n.id, n]));
  return () => {
    GRAPH = prev;
    INDEX = new Map(prev.nodes.map((n) => [n.id, n]));
  };
}

export const isChoiceNode = (n: BranchNode | undefined) => !!n && !n.ending && n.choices.length >= 2;
export const isLinearNode = (n: BranchNode | undefined) => !!n && !n.ending && n.choices.length === 1;

/** First Ready node a node leads to, used when a saved id or target is missing. */
export function readyAfter(id: string | undefined): string {
  const n = nodeById(id);
  const t = n?.choices.map((c) => nodeById(c.next)).find((x) => x && x.status === 'Ready');
  return t?.id ?? GRAPH.start;
}
