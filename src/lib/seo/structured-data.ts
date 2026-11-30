import { site } from "@/config/site";
import { absoluteUrl } from "./metadata";

/** Strukturovaná data schema.org (JSON-LD). */

export type BreadcrumbItem = { name: string; path: string };
export type FaqItem = { question: string; answer: string };

export function organizationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${site.url}/#organizace`,
    name: site.name,
    url: site.url,
    // [DOPLNIT] legalName, logo, sameAs, contactPoint po doplnění údajů provozovatele
    description: site.description,
    areaServed: { "@type": "Country", name: "Česko" },
  };
}

export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${site.url}/#web`,
    name: site.name,
    url: site.url,
    inLanguage: "cs-CZ",
    publisher: { "@id": `${site.url}/#organizace` },
  };
}

export function breadcrumbLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqLd(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export function howToLd(input: {
  name: string;
  description: string;
  steps: { name: string; text: string }[];
  totalTime?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: input.name,
    description: input.description,
    inLanguage: "cs-CZ",
    ...(input.totalTime ? { totalTime: input.totalTime } : {}),
    step: input.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.name,
      text: step.text,
    })),
  };
}

export function articleLd(input: {
  title: string;
  description: string;
  path: string;
  published: string;
  modified: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.title,
    description: input.description,
    inLanguage: "cs-CZ",
    mainEntityOfPage: absoluteUrl(input.path),
    url: absoluteUrl(input.path),
    datePublished: input.published,
    dateModified: input.modified,
    image: absoluteUrl(`${input.path}/opengraph-image`),
    author: { "@id": `${site.url}/#organizace` },
    publisher: { "@id": `${site.url}/#organizace` },
  };
}

export function webApplicationLd(input: { name: string; description: string; path: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    inLanguage: "cs-CZ",
    offers: { "@type": "Offer", price: "0", priceCurrency: "CZK" },
  };
}
