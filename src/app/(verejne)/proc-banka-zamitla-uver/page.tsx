import Content from "@/content/clanky/proc-banka-zamitla-uver.mdx";
import { ArticlePage, articleMetadata } from "@/components/site/article-page";

const slug = "proc-banka-zamitla-uver";

export const metadata = articleMetadata(slug);

export default function Page() {
  return (
    <ArticlePage slug={slug}>
      <Content />
    </ArticlePage>
  );
}
