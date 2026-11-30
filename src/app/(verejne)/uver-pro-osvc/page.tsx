import Content from "@/content/clanky/uver-pro-osvc.mdx";
import { ArticlePage, articleMetadata } from "@/components/site/article-page";

const slug = "uver-pro-osvc";

export const metadata = articleMetadata(slug);

export default function Page() {
  return (
    <ArticlePage slug={slug}>
      <Content />
    </ArticlePage>
  );
}
