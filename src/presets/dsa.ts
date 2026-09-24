import { DSA_ROWS } from "./dsa-data";

export const DSA_LISTS = [
  {
    id: "neetcode150",
    label: "NeetCode 150",
    description: "150 problems across 18 topics; the full NeetCode roadmap.",
    include: (row: (typeof DSA_ROWS)[number]) => row[4] === 1,
  },
  {
    id: "blind75",
    label: "Blind 75",
    description: "The original 75 must-do interview problems.",
    include: (row: (typeof DSA_ROWS)[number]) => row[5] === 1,
  },
] as const;
export type DsaListId = (typeof DSA_LISTS)[number]["id"];

export function dsaListRows(id: DsaListId) {
  const list = DSA_LISTS.find((l) => l.id === id);
  return list ? DSA_ROWS.filter(list.include) : [];
}

export function leetcodeUrl(slug: string) {
  return `https://leetcode.com/problems/${slug}/`;
}
