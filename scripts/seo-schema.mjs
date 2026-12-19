import { isDeepStrictEqual } from "node:util";

// Optional offline Schema.org vocabulary check. Follow superclass relationships
// when testing property domains and the types of nested values.
export function vocabularyCheck(graph) {
  const terms = new Map(graph.map((term) => [term["@id"], term]));
  const refs = (value) => [value].flat().filter(Boolean).map((ref) => ref["@id"]);
  const compatible = (type, allowed) => allowed.includes(type) ||
    refs(terms.get(type)?.["rdfs:subClassOf"]).some((parent) => compatible(parent, allowed));
  return (node, report) => {
    const type = "schema:" + node["@type"];
    if (![terms.get(type)?.["@type"]].flat().includes("rdfs:Class")) return report(`unknown type ${type}`);
    for (const [key, value] of Object.entries(node)) {
      if (key.startsWith("@")) continue;
      const prop = terms.get("schema:" + key);
      if (![prop?.["@type"]].flat().includes("rdf:Property")) {
        report(`unknown property ${key}`);
        continue;
      }
      const domain = refs(prop["schema:domainIncludes"]);
      if (domain.length && !compatible(type, domain)) report(`unexpected property ${type}.${key}`);
      const range = refs(prop["schema:rangeIncludes"]);
      for (const item of [value].flat()) {
        if (item?.["@type"] && range.length && !compatible("schema:" + item["@type"], range)) {
          report(`unexpected object type for ${type}.${key}`);
        }
      }
    }
  };
}

// Site contracts, not a prediction of search-engine rich result eligibility.
export function checkSchema(page, report, link, validateType, businessFacts) {
  const { canonical, questions, videos, blocks } = page;
  const business = "https://www.us1pools.com/#business";
  const isArea = canonical.includes("/areas/");
  const hasText = (value) => typeof value === "string" && value.trim();
  const normalize = (text) => text?.replace(/\s+/g, " ").trim();
  const dates = new Set();
  let nodes = 0;

  function visit(node) {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    const type = node["@type"];
    if (hasText(type)) {
      nodes++;
      validateType?.(node, report);
    } else if (!hasText(node["@id"])) report("untyped JSON-LD node");
    if (node.dateModified) dates.add(node.dateModified);
    if (type === "SpeakableSpecification" && (!Array.isArray(node.cssSelector) || !node.cssSelector.length ||
        !node.cssSelector.every((selector) => page.classSelectors.includes(selector)))) {
      report("speakable selector not found");
    }
    if (node.url) link(node.url);
    if (typeof node.image === "string") link(node.image);
    if (!validateType) {
      if (node.speakable && !["WebPage", "FAQPage", "Article"].includes(type)) report(`speakable on ${type}`);
      if (node.dateModified && ["Service", "LocalBusiness", "Product"].includes(type)) report(`dateModified on ${type}`);
    }
    if (type === "LocalBusiness") {
      if (node["@id"] !== business || node.name !== "US-1 Pools") report("inconsistent business identity");
      if (node.address && (!node.address.streetAddress || !node.address.addressLocality || !node.telephone)) {
        report("incomplete business contact details");
      }
      for (const key of ["telephone", "address", "geo"]) {
        if (!node[key]) continue;
        if (!businessFacts.has(key)) businessFacts.set(key, node[key]);
        if (!isDeepStrictEqual(node[key], businessFacts.get(key))) report(`inconsistent business ${key}`);
      }
    }
    if (type === "AggregateOffer" && node.lowPrice == null) report("unpriced AggregateOffer");
    if (type === "ImageObject") {
      const image = page.images.find((img) => img.url === node.url);
      if (!image || image.width !== node.width || image.height !== node.height) report("gallery image mismatch");
    }
    if (type === "VideoObject") {
      if (!videos.includes(node.embedUrl?.split("/").pop()) || !node.name || !node.thumbnailUrl || !node.uploadDate) {
        report("video mismatch");
      }
    }
    if (type === "ItemList" || type === "BreadcrumbList") {
      const items = node.itemListElement;
      const crumbs = type === "BreadcrumbList";
      if (!Array.isArray(items) || items.length < (crumbs ? 2 : 1)) return report(`invalid ${type}`);
      items.forEach((item, i) => {
        if (item["@type"] !== "ListItem" || item.position !== i + 1) report(`invalid ${type} position`);
        if (!crumbs) return;
        if (!hasText(item.name) || (i < items.length - 1 && !item.item)) report("incomplete breadcrumb");
        if (item.item) link(item.item);
        if (i === items.length - 1 && item.item && item.item !== canonical) report("wrong final breadcrumb URL");
      });
    }
    Object.values(node).forEach(visit);
  }

  const types = [];
  for (const source of blocks) {
    let root;
    try {
      root = JSON.parse(source);
    } catch {
      report("invalid JSON-LD syntax");
      continue;
    }
    const type = root?.["@type"];
    types.push(type);
    if (root?.["@context"] !== "https://schema.org" || !hasText(type)) {
      report("invalid JSON-LD context or type");
      continue;
    }
    visit(root);
    if (type === "BreadcrumbList") continue;
    if (type === "FAQPage") {
      const entries = root.mainEntity;
      if (!Array.isArray(entries) || !entries.length || questions.length !== entries.length) {
        report("FAQ count differs from visible questions");
        continue;
      }
      entries.forEach((entry, i) => {
        if (entry["@type"] !== "Question" || entry.acceptedAnswer?.["@type"] !== "Answer" ||
            normalize(entry.name) !== normalize(questions[i].name) ||
            normalize(entry.acceptedAnswer.text) !== normalize(questions[i].answer)) report(`FAQ mismatch #${i + 1}`);
      });
      continue;
    }
    if (!hasText(root.name) || !URL.canParse(root.url)) report(`missing ${type} name or URL`);
    else if (type !== "LocalBusiness" && new URL(root.url).href !== canonical) report(`noncanonical ${type} URL`);
    if (type === "LocalBusiness" && (!root.address || !root.geo)) report("missing business location");
    if (type === "Service") {
      if (root.provider?.["@id"] !== business || !hasText(root.serviceType)) report("missing type or provider");
      if (isArea && (root.areaServed?.["@type"] !== "City" || !page.h1.includes(root.areaServed.name))) {
        report("service area differs from heading");
      }
      if (root.hasOfferCatalog) {
        const offers = root.hasOfferCatalog.itemListElement.map((item) => item.itemOffered?.name);
        if (JSON.stringify(offers) !== JSON.stringify(page.services)) report("service catalog differs from page");
      }
    }
    if (type === "HowTo" && (!root.step?.length || root.step.length !== page.steps.length ||
        !root.step.every((s, i) => s["@type"] === "HowToStep" && s.name && normalize(s.text) === normalize(page.steps[i])))) {
      report("HowTo differs from visible checklist");
    }
    if (type === "ImageGallery" && (!Array.isArray(root.image) ||
        JSON.stringify(root.image.map((img) => img.caption)) !== JSON.stringify(page.captions))) report("gallery captions differ");
  }
  if (!page.noindex && !blocks.length) report("missing JSON-LD");
  if (isArea && !types.includes("Service")) report("missing area Service");
  if (page.captions.length && !types.includes("ImageGallery")) report("missing gallery schema");
  if (questions.length && !types.includes("FAQPage")) report("missing visible FAQ schema");
  return { types, dates, nodes };
}
