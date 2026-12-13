/**
 * SEO 工具 / SEO helpers
 * ---------------------------------------------------------------------------
 * 统一生成：canonical、hreflang、Open Graph、Twitter Card 与 JSON-LD 结构化数据。
 * 中英双语页面互为 alternate，帮助 Google 正确区分语言版本。
 */

import siteConfig from '../../site.config.mjs'
import { LANGS, langMeta, localizePath, neutralPath, bi, pick, isCjk } from '../i18n/index.mjs'

const ORIGIN = siteConfig.url.replace(/\/+$/, '')

/** 拼接绝对地址 */
export const abs = (path = '/') => {
  const clean = '/' + String(path).replace(/^\/+/, '')
  return ORIGIN + clean
}

/** 组合页面标题：页面名 | 品牌名 */
export function pageTitle(lang, title) {
  const brand = isCjk(lang) ? siteConfig.brand.shortNameZh : siteConfig.brand.shortNameEn
  if (!title) return brand
  // 已经包含品牌名就不再拼接
  if (title.includes(brand) || title.includes(siteConfig.brand.shortNameZh)) return title
  return `${title} | ${brand}`
}

/** 截断描述到合适长度（中英文长度阈值不同） */
export function clampDesc(text, lang = 'zh') {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim()
  const max = lang === 'en' ? 158 : 78
  if (s.length <= max) return s
  return s.slice(0, max - 1).trimEnd() + '…'
}

/**
 * 生成 hreflang alternate 列表。
 * @param {string} pathname 当前页面的中性路径（如 /products/）
 */
export function alternates(pathname) {
  const neutral = neutralPath(pathname)
  const list = LANGS.map((l) => ({
    hreflang: langMeta[l].htmlLang,
    href: abs(localizePath(neutral, l)),
  }))
  // x-default 指向中文版（主要市场）
  list.push({ hreflang: 'x-default', href: abs(localizePath(neutral, 'zh')) })
  return list
}

/* ==========================================================================
   JSON-LD 结构化数据
   ========================================================================== */

/** 组织信息（全站注入一次即可） */
export function organizationJsonLd(lang = 'zh') {
  const contact = siteConfig.contact
  const isEn = !isCjk(lang)
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${ORIGIN}/#organization`,
    name: bi(lang, siteConfig.brand, 'legalName'),
    alternateName: lang === 'en' ? siteConfig.brand.shortNameZh : siteConfig.brand.shortNameEn,
    url: abs(localizePath('/', lang)),
    logo: {
      '@type': 'ImageObject',
      url: abs('/brand/logo-512.png'),
      width: 512,
      height: 512,
    },
    description: bi(lang, siteConfig.brand, 'positioning'),
    foundingDate: String(siteConfig.compliance.since),
    address: {
      '@type': 'PostalAddress',
      streetAddress: bi(lang, contact, 'address'),
      addressCountry: 'CN',
      addressRegion: isEn ? 'Guangdong' : '广东省',
      addressLocality: isEn ? 'Dongguan' : '东莞市',
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: contact.salesPhone,
        contactType: 'sales',
        areaServed: 'Worldwide',
        availableLanguage: ['zh-CN', 'en'],
      },
      {
        '@type': 'ContactPoint',
        telephone: contact.techPhone,
        contactType: 'technical support',
        availableLanguage: ['zh-CN', 'en'],
      },
    ],
    email: contact.email,
    sameAs: [
      ...(siteConfig.principal.officialSite ? [siteConfig.principal.officialSite] : []),
      `https://wa.me/${contact.whatsapp}`,
    ],
    knowsLanguage: ['zh-CN', 'zh-Hant', 'en', 'ja', 'ru', 'ar'],
    areaServed: { '@type': 'GeoShape', name: isEn ? 'Worldwide' : '全球' },
  }
}

/** 站点级搜索入口 */
export function websiteJsonLd(lang = 'zh') {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${ORIGIN}/#website`,
    url: abs(localizePath('/', lang)),
    name: lang === 'en' ? siteConfig.brand.shortNameEn : siteConfig.brand.shortNameZh,
    inLanguage: langMeta[lang].code,
    publisher: { '@id': `${ORIGIN}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${abs(localizePath('/search/', lang))}?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  }
}

/** 面包屑 */
export function breadcrumbJsonLd(lang, items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.label,
      item: abs(localizePath(item.href, lang)),
    })),
  }
}

/** 产品（用于件号详情页，是 B2B 采购搜索的核心结构化数据） */
export function productJsonLd(lang, product, group) {
  const isEn = !isCjk(lang)
  const name = isEn
    ? `${product.partNo} ${product.typeEn || product.type} — ${group?.nameEn ?? ''}`
    : `${product.partNo} ${product.type} — ${group?.nameZh ?? ''}`

  const props = []
  if (product.spec) props.push({ '@type': 'PropertyValue', name: isEn ? 'Dimensions' : '规格尺寸', value: product.spec })
  props.push({ '@type': 'PropertyValue', name: isEn ? 'Part No.' : '件号', value: product.partNo })
  if (product.categoryName)
    props.push({ '@type': 'PropertyValue', name: isEn ? 'Category' : '品类', value: product.categoryName })

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    sku: product.partNo,
    mpn: product.partNo,
    category: group ? (bi(lang, group, 'name')) : undefined,
    brand: { '@type': 'Brand', name: 'FILTERSUN' },
    manufacturer: { '@type': 'Organization', name: siteConfig.principal.nameEn },
    description: isEn
      ? `${product.partNo} ${product.typeEn || product.type}${product.spec ? `, dimensions ${product.spec}` : ''}. Genuine FILTERSUN replacement filter with triple-layer media, verifiable dimensions and traceable batch records.`
      : `${product.partNo} ${product.type}${product.spec ? `，规格 ${product.spec}` : ''}。三层复合滤材，规格可核对、批次可溯源，现货直发。`,
    image: product.image ? abs(product.image) : undefined,
    additionalProperty: props,
    url: abs(localizePath(`/p/${product.partNo}/`, lang)),
    offers: {
      '@type': 'Offer',
      availability: 'https://schema.org/InStock',
      url: abs(localizePath(`/p/${product.partNo}/`, lang)),
      seller: { '@id': `${ORIGIN}/#organization` },
      businessFunction: 'http://purl.org/goodrelations/v1#Sell',
      // B2B 目录件号：价格面议，不写 price 字段，避免向搜索引擎提供虚假价格
      description: isEn ? 'Price on request — contact us for a quotation.' : '价格面议，请联系我们获取报价。',
    },
  }
}

/** FAQ 富摘要 */
export function faqJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: it.q,
      acceptedAnswer: { '@type': 'Answer', text: it.a },
    })),
  }
}

/** 列表页（产品大类 / 应用领域） */
export function collectionJsonLd(lang, { name, description, url, items = [] }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url: abs(localizePath(url, lang)),
    inLanguage: langMeta[lang].code,
    isPartOf: { '@id': `${ORIGIN}/#website` },
    mainEntity: items.length
      ? {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.slice(0, 50).map((it, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: abs(localizePath(it.href, lang)),
            name: it.name,
          })),
        }
      : undefined,
  }
}

/** 新闻文章 */
export function articleJsonLd(lang, post) {
  // headline / description 必须是字符串，直接塞 { zh, en } 多语言对象会让整个
  // Article 结构化数据校验失败（Rich Results 判为无效项），这里按语言取值。
  const headline = pick(lang, post.title)
  const summary = pick(lang, post.summary)
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline,
    description: summary,
    datePublished: post.date,
    dateModified: post.updated ?? post.date,
    inLanguage: langMeta[lang].code,
    image: post.cover ? abs(post.cover) : undefined,
    author: { '@type': 'Organization', name: bi(lang, siteConfig.brand, 'legalName') },
    publisher: { '@id': `${ORIGIN}/#organization` },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': abs(localizePath(`/news/${post.slug}/`, lang)),
    },
  }
}
