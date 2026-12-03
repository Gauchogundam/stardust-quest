// Toolbox content imported from Katja's Notion "Inner OS > Toolbox" database
// (https://app.notion.com/p/1b9351023fa280679afde4fe2c9bcba3). Wording is hers, lightly trimmed.
// PLACEHOLDER: which belief/problem each tool supports (`problems`) is a first guess for Katja to tweak,
// except tool1-tool3 whose problem tags come from the Topic column in her Notion Toolbox.
// Descriptions (`about`) come from her Notion page bodies, synced into src/data/toolDescriptions.json.
// Core stays UI-free: no React, no skin imports.
import toolDescriptions from '../data/toolDescriptions.json';

export interface ToolEntry {
  id: string;
  name: string;
  /** her full line from Notion (trimmed to fit) */
  text: string;
  /** her Notion Type: Tool, Fuel, Game, ... */
  kind: string;
  icon: string;
  /** problem ids (see persona.ts PROBLEMS) this tool supports */
  problems: string[];
  /** her page body / notes, shown under "About this tool". Empty if she hasn't written one yet. */
  about: string;
}

const BASE: Omit<ToolEntry, 'about'>[] = [
  { id: "tool1", name: "Prime the pump", text: "Prime the pump", kind: "Tool", icon: "⛽", problems: ["procrastination", "blocks"] },
  { id: "tool2", name: "Practice feeling good for no reason", text: "Practice feeling good for no reason", kind: "Tool", icon: "🌈", problems: ["pit", "bad"] },
  { id: "tool3", name: "Old news / stop time", text: "Old news/stop time", kind: "Tool", icon: "⏳", problems: ["overwhelm", "pit"] },
  { id: "tool4", name: "Puzzles not problems", text: "Puzzles not problems", kind: "Tool", icon: "🧩", problems: ["blocks", "worry"] },
  { id: "tool5", name: "Ponder it while it's fun, then let it go", text: "Ponder problems when it’s fun, then remember it’s done and let it go", kind: "Tool", icon: "🫧", problems: ["worry", "overwhelm"] },
  { id: "tool6", name: "Do you hold your breath?", text: "Do you hold your breath? Practice breathing throughout day", kind: "Tool", icon: "🌬️", problems: ["overwhelm", "fear"] },
  { id: "tool7", name: "What does it mean to be chill - practice daily", text: "What does it mean to be chill - practice daily", kind: "Tool", icon: "🧊", problems: ["overwhelm", "worry"] },
  { id: "tool8", name: "Find a ritual to get you in the mood", text: "If you don't feel like doing something, find a ritual to get you in the mood - a song, rampage, timing tasks, game, anything to enjoy it", kind: "Game", icon: "🎶", problems: ["procrastination", "resistance"] },
  { id: "tool9", name: "Pair all mundane tasks with raising momentum", text: "Pair all mundane tasks with raising momentum", kind: "Tool", icon: "🚀", problems: ["procrastination"] },
  { id: "tool10", name: "Make everything into one and done projects", text: "Make everything into one and done projects", kind: "Tool", icon: "1️⃣", problems: ["procrastination", "overwhelm"] },
  { id: "tool11", name: "Climb the stairs if you can’t make the jump", text: "Climb the stairs if you can’t make the jump", kind: "Metaphor", icon: "🪜", problems: ["overwhelm", "procrastination"] },
  { id: "tool12", name: "Place the basket where you can reach it", text: "Place the basket where you can reach it but not so close it doesn’t thrill you", kind: "School", icon: "🧺", problems: ["procrastination", "impatience"] },
  { id: "tool13", name: "Thank the contrast/look for the new desires", text: "Thank the contrast/look for the new desires", kind: "Tool", icon: "🙏", problems: ["pit", "resistance"] },
  { id: "tool14", name: "When something breaks, ooh good something to want", text: "When something breaks, ooh good something to want", kind: "Tool", icon: "🔧", problems: ["bad", "resistance"] },
  { id: "tool15", name: "Appreciate someone every day for 30 days", text: "Appreciate someone every day for 30 days, tell them you're going to do it -", kind: "Tool", icon: "💌", problems: ["pit", "unworthy"] },
  { id: "tool16", name: "Compliment someone", text: "Compliment someone", kind: "Fuel", icon: "💬", problems: ["pit", "unworthy"] },
  { id: "tool17", name: "Appreciation is the magic formula", text: "Appreciation is the magic formula you've been seeking", kind: "Tool", icon: "🪄", problems: ["pit", "bad"] },
  { id: "tool18", name: "Celebrate the wins", text: "Celebrate the wins - look for the parts are like you want without noticing what hasn't come - the feeling will come first", kind: "Tool", icon: "🎉", problems: ["impatience", "unworthy"] },
  { id: "tool19", name: "Get sunlight", text: "Get sunlight", kind: "Fuel", icon: "☀️", problems: ["pit", "bad"] },
  { id: "tool20", name: "Move around", text: "Move around", kind: "Fuel", icon: "💃", problems: ["pit", "blocks"] },
  { id: "tool21", name: "Do something fun", text: "Do something fun", kind: "Fuel", icon: "🎈", problems: ["pit", "bad"] },
  { id: "tool22", name: "Listen to happy music before bed", text: "Listen to happy music before bed", kind: "Tool", icon: "🌙", problems: ["pit", "worry"] },
  { id: "tool23", name: "Start a “now” song list", text: "Anytime you hear a song you like so much, add it to a now list that you add to and take away as you feel. Add them to an all list or individual lists…", kind: "Tool", icon: "🎧", problems: ["pit", "bad"] },
  { id: "tool24", name: "Stay longer in a good feeling moment", text: "When you find a good feeling moment, stay longer. Play a song twice, stop in the sun, why? Feel good momentum.", kind: "Tool", icon: "🌻", problems: ["bad", "pit"] },
  { id: "tool25", name: "Make peace with where you are to move forward", text: "Make peace with where you are to move forward", kind: "School", icon: "🕊️", problems: ["impatience", "resistance"] },
  { id: "tool26", name: "Let that be enough", text: "Let that be enough", kind: "Tool", icon: "🫶", problems: ["overwhelm", "unworthy"] },
  { id: "tool27", name: "Stop waiting for the adventure, you are in it", text: "Stop waiting for the adventure, you are in it", kind: "Tool", icon: "🧭", problems: ["impatience"] },
  { id: "tool28", name: "Look at your life like a story", text: "Look at your life like a story, this is just before the good part", kind: "Tool", icon: "📖", problems: ["pit", "impatience"] },
  { id: "tool29", name: "Set your navigation, and fuel before leaving the dock", text: "Set your navigation, and fuel before leaving the dock", kind: "Tool", icon: "⚓", problems: ["procrastination", "blocks"] },
  { id: "tool30", name: "Wake up as the new you", text: "Wake up in this day as the new you in your new life, before you get out of bed. What would it be like?", kind: "Tool", icon: "🌅", problems: ["unworthy", "bad"] },
  { id: "tool31", name: "Remember when you feel bad, you are creating", text: "Remember when you feel bad, you are creating", kind: "Tool", icon: "🎨", problems: ["fear", "worry"] },
  { id: "tool32", name: "Worrying is using your imagination", text: "Worrying is using your imagination to create something you don’t want", kind: "School", icon: "💭", problems: ["worry"] },
  { id: "tool33", name: "Don't go alone, find your guide", text: "Don't go alone, find your guide", kind: "Tool", icon: "🧙", problems: ["pit", "overwhelm"] },
  { id: "tool34", name: "If you feel unworthy, it's just because you're separated", text: "If you feel unworthy etc. it’s just because you’re separated, not true", kind: "School", icon: "✨", problems: ["unworthy"] },
  { id: "tool35", name: "Fear only exists when you forget your power", text: "Fear only exists when you do not understand that you have the power to project thought and that the universe will respond", kind: "School", icon: "🛡️", problems: ["fear"] },
  { id: "tool36", name: "If tomorrow was your last day, would it matter?", text: "If tomorrow was your last day on earth how would you feel about what you are currently doing? Would it matter?", kind: "Tool", icon: "🕯️", problems: ["overwhelm", "fear"] },
  { id: "tool37", name: "Put blinders on", text: "Put blinders on", kind: "Tool", icon: "🐴", problems: ["overwhelm", "blocks"] },
  { id: "tool38", name: "Talk about what you want and why, not how", text: "Talk about what you want and why, not how", kind: "Tool", icon: "🗣️", problems: ["blocks", "worry"] },
  { id: "tool39", name: "Pick a nice outfit and take a picture", text: "Pick a nice outfit and take a picture", kind: "Tool", icon: "📸", problems: ["unworthy", "bad"] },
];

export const TOOLS: ToolEntry[] = BASE.map((t) => ({
  ...t,
  about: String((toolDescriptions as { descriptions: Record<string, string> }).descriptions[t.id] ?? ''),
}));

export const TOOL_NOTION_URL = 'https://app.notion.com/p/1b9351023fa280679afde4fe2c9bcba3';

/** Tools that support a given problem/belief first, then the rest, each group keeping its order. */
export function splitByProblem<T extends { id: string }>(items: T[], problemId: string | null): { matching: T[]; other: T[] } {
  if (!problemId) return { matching: [], other: items };
  const has = (id: string) => TOOLS.find((t) => t.id === id)?.problems.includes(problemId) ?? false;
  return { matching: items.filter((i) => has(i.id)), other: items.filter((i) => !has(i.id)) };
}

export const toolsForProblem = (problemId: string): string[] => TOOLS.filter((t) => t.problems.includes(problemId)).map((t) => t.id);
