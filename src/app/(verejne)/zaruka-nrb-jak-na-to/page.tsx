import Content from "@/content/clanky/zaruka-nrb-jak-na-to.mdx";
import { ArticlePage, articleMetadata } from "@/components/site/article-page";

const slug = "zaruka-nrb-jak-na-to";

export const metadata = articleMetadata(slug);

export default function Page() {
  return (
    <ArticlePage slug={slug}>
      <Content />
    </ArticlePage>
  );
}
