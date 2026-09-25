/** Markdown files are bundled as text (tsup loader, and a Vitest plugin in tests). */
declare module "*.md" {
  const content: string;
  export default content;
}
