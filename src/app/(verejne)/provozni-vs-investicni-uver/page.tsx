import Content from "@/content/clanky/provozni-vs-investicni-uver.mdx";
import { ArticlePage, articleMetadata } from "@/components/site/article-page";

const slug = "provozni-vs-investicni-uver";

export const metadata = articleMetadata(slug);

export default function Page() {
  return (
    <ArticlePage slug={slug}>
      <Content />
    </ArticlePage>
  );
}
