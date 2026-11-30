import Content from "@/content/clanky/podklady-k-uveru-pro-sro.mdx";
import { ArticlePage, articleMetadata } from "@/components/site/article-page";

const slug = "podklady-k-uveru-pro-sro";

export const metadata = articleMetadata(slug);

export default function Page() {
  return (
    <ArticlePage slug={slug}>
      <Content />
    </ArticlePage>
  );
}
