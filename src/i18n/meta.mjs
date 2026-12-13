/**
 * 各页面 SEO 标题与描述（6 语言）
 * ---------------------------------------------------------------------------
 * - 每个条目：{ zh: { t, d }, en: { t, d }, 'zh-hant': …, ja: …, ru: …, ar: … }
 * - t = <title>，d = meta description
 * - 值可以是字符串，也可以是 (ctx) => string，用于插入件号数量等动态数据
 * - 缺失语言回退到英语（见 pick()）—— 但这会在 Google 眼里造成多语言重复标题，
 *   所以六种语言必须逐条提供，缺一条就等于四种语言共用一个标题。
 */

import { pick } from './index.mjs'

/** @typedef {{ groups?: number, products?: number, categories?: number }} MetaCtx */

export const pageMeta = {
  home: {
    zh: {
      t: '工程机械滤清器_滤芯件号查询_9000+ 件号现货',
      d: '供应工程机械、商用车、空压机、工业滤芯 9000+ 件号，支持件号/机型查询、规格核对、现货直发与出口报关。',
    },
    en: {
      t: 'Construction Machinery Filters & Part Finder | 9,000+ Numbers in Stock',
      d: 'Filters for construction machinery, trucks, compressors and industry — 9,000+ catalogued part numbers with real dimensions, part finder, same-day dispatch and export support.',
    },
    'zh-hant': {
      t: '工程機械濾清器_濾芯件號查詢_9000+ 件號現貨',
      d: '供應工程機械、商用車、空壓機、工業濾芯 9000+ 件號，支援件號／機型查詢、規格核對、現貨直發與出口報關。',
    },
    ja: {
      t: '建設機械用フィルター・部品番号検索｜9,000点以上を在庫',
      d: '建設機械・商用車・コンプレッサー・産業用フィルターを9,000点以上の部品番号でご用意。番号検索、寸法確認、即日出荷、輸出対応までまとめて承ります。',
    },
    ru: {
      t: 'Фильтры для спецтехники и поиск по номеру | 9 000+ артикулов',
      d: 'Фильтры для спецтехники, грузовиков, компрессоров и промышленности: более 9 000 артикулов с реальными размерами, поиск по номеру, отгрузка со склада и экспорт.',
    },
    ar: {
      t: 'فلاتر معدات الإنشاءات والبحث برقم القطعة | أكثر من 9000 رقم',
      d: 'فلاتر لمعدات الإنشاءات والشاحنات والضواغط والتطبيقات الصناعية: أكثر من 9000 رقم مُفهرس بأبعاد حقيقية وبحث بالرقم وشحن سريع ودعم التصدير.',
    },
  },
  products: {
    zh: {
      t: '产品中心_滤清器滤芯全品类目录_件号与规格查询',
      d: (c) =>
        `滤清器产品目录，按 ${c.groups ?? 8} 大应用类目整理，已收录 ${(c.products ?? 0).toLocaleString()} 个件号，含规格尺寸与实物图。`,
    },
    en: {
      t: 'Products — Filter Part Numbers, Dimensions & Stock',
      d: (c) =>
        `Filtration catalogue organised into ${c.groups ?? 8} application groups with ${(c.products ?? 0).toLocaleString()} part numbers, real dimensions and product photos.`,
    },
    'zh-hant': {
      t: '產品中心_濾清器濾芯全品類目錄_件號與規格查詢',
      d: (c) =>
        `濾清器產品目錄，按 ${c.groups ?? 8} 大應用類目整理，已收錄 ${(c.products ?? 0).toLocaleString()} 個件號，含規格尺寸與實物圖。`,
    },
    ja: {
      t: '製品カタログ｜フィルター部品番号・寸法・在庫',
      d: (c) =>
        `用途別${c.groups ?? 8}カテゴリーに整理したフィルターカタログ。${(c.products ?? 0).toLocaleString()}点の部品番号を実寸法・実物写真つきで掲載しています。`,
    },
    ru: {
      t: 'Каталог фильтров — номера, размеры и наличие',
      d: (c) =>
        `Каталог фильтров в ${c.groups ?? 8} товарных группах: ${(c.products ?? 0).toLocaleString()} артикулов с реальными размерами и фотографиями.`,
    },
    ar: {
      t: 'كتالوج الفلاتر — الأرقام والأبعاد والتوفر',
      d: (c) =>
        `كتالوج فلاتر مُنظّم في ${c.groups ?? 8} مجموعات تطبيقية يضم ${(c.products ?? 0).toLocaleString()} رقم قطعة مع الأبعاد الحقيقية والصور.`,
    },
  },
  finder: {
    zh: {
      t: '件号查询_滤芯件号与规格在线检索',
      d: (c) =>
        `富滤盛件号在线查询工具，已收录 ${(c.products ?? 0).toLocaleString()} 个件号，支持按件号、前缀、规格尺寸与品类关键词实时检索，附实物图与规格参数。`,
    },
    en: {
      t: 'Part Finder — Search FILTERSUN Part Numbers & Dimensions',
      d: (c) =>
        `Search ${(c.products ?? 0).toLocaleString()} catalogued FILTERSUN part numbers by number, prefix, dimensions or category, with photos and specifications.`,
    },
    'zh-hant': {
      t: '件號查詢_濾芯件號與規格線上檢索',
      d: (c) =>
        `富濾盛件號線上查詢工具，已收錄 ${(c.products ?? 0).toLocaleString()} 個件號，支援按件號、前綴、規格尺寸與品類關鍵詞即時檢索，附實物圖與規格參數。`,
    },
    ja: {
      t: '部品番号検索｜フィルター番号と寸法のオンライン検索',
      d: (c) =>
        `収録${(c.products ?? 0).toLocaleString()}点の部品番号を、番号・プリフィックス・寸法・カテゴリーでリアルタイム検索。実物写真と仕様も掲載しています。`,
    },
    ru: {
      t: 'Поиск по номеру — артикулы и размеры фильтров',
      d: (c) =>
        `Поиск среди ${(c.products ?? 0).toLocaleString()} артикулов FILTERSUN по номеру, префиксу, размерам или категории — с фотографиями и характеристиками.`,
    },
    ar: {
      t: 'البحث برقم القطعة — أرقام الفلاتر والأبعاد',
      d: (c) =>
        `ابحث بين ${(c.products ?? 0).toLocaleString()} رقم قطعة من FILTERSUN بالرقم أو البادئة أو الأبعاد أو الفئة، مع الصور والمواصفات.`,
    },
  },
  applications: {
    zh: {
      t: '应用领域_工程机械/商用车/空压机滤芯解决方案',
      d: '按行业查看推荐滤芯配置与常见故障点，覆盖工程机械、商用车队、空压机、泵车、注塑机、线切割、发电机组、洁净室新风、农机、船舶等 18 个领域。',
    },
    en: {
      t: 'Applications — Filters by Industry & Machine Type',
      d: 'Filter sets and selection advice by industry: construction machinery, truck and bus fleets, compressed air, concrete pumps, injection moulding, EDM, gensets, cleanrooms, agriculture and marine.',
    },
    'zh-hant': {
      t: '應用領域_工程機械／商用車／空壓機濾芯解決方案',
      d: '按行業查看推薦濾芯配置與常見故障點，涵蓋工程機械、商用車隊、空壓機、泵車、注塑機、線切割、發電機組、潔淨室新風、農機、船舶等 18 個領域。',
    },
    ja: {
      t: '用途別フィルター｜建設機械・商用車・コンプレッサー',
      d: '業界別に推奨フィルター構成とトラブル箇所を解説。建設機械、トラック運行、コンプレッサー、コンクリートポンプ車、射出成形機、放電加工機、発電機、クリーンルーム、農業機械、船舶など18分野を掲載。',
    },
    ru: {
      t: 'Применение — фильтры по отраслям и типам техники',
      d: 'Подбор фильтров по отраслям: спецтехника, автопарки, компрессоры, бетононасосы, термопластавтоматы, электроэрозионные станки, генераторы, чистые помещения, сельхозтехника и суда.',
    },
    ar: {
      t: 'التطبيقات — فلاتر حسب القطاع ونوع المعدة',
      d: 'مجموعات فلاتر ونصائح اختيار حسب القطاع: معدات الإنشاءات، أساطيل الشاحنات، الضواغط، مضخات الخرسانة، ماكينات الحقن، القطع بالشرارة، المولدات، الغرف النظيفة، الزراعة والسفن.',
    },
  },
  service: {
    zh: {
      t: '服务与支持_选型报价_现货发货_质保与出口',
      d: '从需求确认、选型报价到备货发货与使用跟踪的四步服务流程；3000+ 件号常备现货，工作日 16:00 前确认当日发出，支持出口报关与定制开发。',
    },
    en: {
      t: 'Service & Support — Selection, Stock, Warranty and Export',
      d: 'A four-step service flow from requirement to follow-up: part number matching and quotation, same-day dispatch from 3,000+ stocked numbers, technical support, CPIC-insured warranty and export documentation.',
    },
    'zh-hant': {
      t: '服務與支援_選型報價_現貨發貨_質保與出口',
      d: '從需求確認、選型報價到備貨發貨與使用追蹤的四步服務流程；3000+ 件號常備現貨，工作日 16:00 前確認當日發出，支援出口報關與客製開發。',
    },
    ja: {
      t: 'サービス｜選定・見積・在庫出荷・保証・輸出',
      d: '要件確認から選定見積、在庫出荷、使用フォローまでの4ステップ。3,000点以上を常在庫し、平日16時までのご確認で当日出荷。技術支援、CPIC製品賠償責任保険、輸出書類にも対応します。',
    },
    ru: {
      t: 'Сервис и поддержка — подбор, наличие, гарантия, экспорт',
      d: 'Четыре шага: уточнение задачи, подбор и расчёт цены, отгрузка со склада, сопровождение. Более 3 000 позиций на складе, отгрузка в день заказа, техподдержка, страхование ответственности и экспортные документы.',
    },
    ar: {
      t: 'الخدمة والدعم — الاختيار والتسعير والتوفر والضمان والتصدير',
      d: 'أربع خطوات من تحديد الطلب إلى المتابعة: مطابقة الرقم والتسعير، شحن من أكثر من 3000 رقم متوفر، دعم فني، ضمان مغطى بتأمين المسؤولية، ومستندات تصدير.',
    },
  },
  quality: {
    zh: {
      t: '品牌与品质_富滤盛工厂实力_认证与专利',
      d: (c) =>
        `${c.principalZh ?? '富滤盛'}通过 IATF 16949、ISO 9001、ISO 14001、ISO 45001 体系认证及 TÜV GMC 认证，拥有 ${c.patents ?? ''}项国家专利、${c.plantArea ?? ''}㎡ 生产面积，产品出口 ${c.countries ?? ''} 国家和地区。`,
    },
    en: {
      t: 'Brand & Quality — Factory Strength, Certifications and Patents',
      d: (c) =>
        `${c.principalEn ?? 'FILTERSUN'} is certified to IATF 16949, ISO 9001, ISO 14001 and ISO 45001 with TÜV-verified GMC status, holds ${c.patents ?? ''}+ patents, operates ${c.plantArea ?? ''} m² of production space and exports to ${c.countries ?? ''}+ countries.`,
    },
    'zh-hant': {
      t: '品牌與品質_富濾盛工廠實力_認證與專利',
      d: (c) =>
        `${c.principalZh ?? '富濾盛'}通過 IATF 16949、ISO 9001、ISO 14001、ISO 45001 體系認證及 TÜV GMC 認證，擁有 ${c.patents ?? ''}項國家專利、${c.plantArea ?? ''}㎡ 生產面積，產品出口 ${c.countries ?? ''} 個國家和地區。`,
    },
    ja: {
      t: 'ブランドと品質｜工場体制・認証・特許',
      d: (c) =>
        `${c.principalEn ?? 'FILTERSUN'}は IATF 16949、ISO 9001、ISO 14001、ISO 45001 を取得し、TÜV GMC 認証も取得。特許${c.patents ?? ''}件以上、生産面積${c.plantArea ?? ''}㎡、${c.countries ?? ''}か国以上へ輸出しています。`,
    },
    ru: {
      t: 'Бренд и качество — производство, сертификаты, патенты',
      d: (c) =>
        `${c.principalEn ?? 'FILTERSUN'} сертифицирован по IATF 16949, ISO 9001, ISO 14001 и ISO 45001, имеет статус TÜV GMC, ${c.patents ?? ''}+ патентов, ${c.plantArea ?? ''} м² производственных площадей и поставки в ${c.countries ?? ''}+ стран.`,
    },
    ar: {
      t: 'العلامة والجودة — قوة المصنع والشهادات وبراءات الاختراع',
      d: (c) =>
        `${c.principalEn ?? 'FILTERSUN'} حاصل على IATF 16949 وISO 9001 وISO 14001 وISO 45001 وشهادة TÜV GMC، ولديه أكثر من ${c.patents ?? ''} براءة اختراع و${c.plantArea ?? ''} م² من مساحات الإنتاج ويصدّر إلى أكثر من ${c.countries ?? ''} دولة.`,
    },
  },
  about: {
    zh: {
      t: '关于我们_滤清器供应与选型支持',
      d: (c) =>
        `专注${c.principalZh ?? '富滤盛'}滤清器的供应与选型支持，覆盖工程机械、商用车、空压机与工业过滤，规格尺寸与实物图齐全，可提供批次与出入库记录用于溯源。`,
    },
    en: {
      t: 'About Us — Filtration Supply & Selection Support',
      d: (c) =>
        `Supplying ${c.principalEn ?? 'FILTERSUN'} filtration products with part-number matching, standing stock, technical support and export documentation.`,
    },
    'zh-hant': {
      t: '關於我們_濾清器供應與選型支援',
      d: (c) =>
        `專注${c.principalZh ?? '富濾盛'}濾清器的供應與選型支援，涵蓋工程機械、商用車、空壓機與工業過濾，規格尺寸與實物圖齊全，可提供批次與出入庫紀錄用於溯源。`,
    },
    ja: {
      t: '会社概要｜フィルター供給と選定サポート',
      d: (c) =>
        `${c.principalEn ?? 'FILTERSUN'}のフィルター供給と選定サポートに特化。建設機械・商用車・コンプレッサー・産業用ろ過に対応し、実寸法と実物写真、ロット追跡情報もご用意します。`,
    },
    ru: {
      t: 'О компании — поставка фильтров и подбор',
      d: (c) =>
        `Поставка фильтров ${c.principalEn ?? 'FILTERSUN'} и подбор по каталогу: спецтехника, грузовики, компрессоры и промышленная фильтрация. Реальные размеры, фото и прослеживаемость по партиям.`,
    },
    ar: {
      t: 'من نحن — توريد الفلاتر ودعم الاختيار',
      d: (c) =>
        `توريد فلاتر ${c.principalEn ?? 'FILTERSUN'} ودعم الاختيار: معدات الإنشاءات والشاحنات والضواغط والترشيح الصناعي، مع أبعاد حقيقية وصور وتتبّع للدفعات.`,
    },
  },
  contact: {
    zh: {
      t: '联系我们_滤清器询价与技术支持',
      d: (c) =>
        `销售热线 ${c.salesPhone ?? ''}，手机 ${c.mobile ?? ''}，WhatsApp ${c.whatsapp ?? ''}，微信 ${c.wechat ?? ''}，邮箱 ${c.email ?? ''}。提供件号核对、批量报价与出口咨询。`,
    },
    en: {
      t: 'Contact Us — Filter Enquiries & Technical Support',
      d: (c) =>
        `Sales ${c.salesPhone ?? ''}, mobile ${c.mobile ?? ''}, WhatsApp ${c.whatsapp ?? ''}, email ${c.email ?? ''}. Part number matching, volume pricing and export enquiries welcome.`,
    },
    'zh-hant': {
      t: '聯絡我們_濾清器詢價與技術支援',
      d: (c) =>
        `銷售熱線 ${c.salesPhone ?? ''}，手機 ${c.mobile ?? ''}，WhatsApp ${c.whatsapp ?? ''}，微信 ${c.wechat ?? ''}，信箱 ${c.email ?? ''}。提供件號核對、批量報價與出口諮詢。`,
    },
    ja: {
      t: 'お問い合わせ｜フィルター見積・技術相談',
      d: (c) =>
        `営業 ${c.salesPhone ?? ''}、携帯 ${c.mobile ?? ''}、WhatsApp ${c.whatsapp ?? ''}、メール ${c.email ?? ''}。部品番号の照合、数量見積、輸出のご相談を承ります。`,
    },
    ru: {
      t: 'Контакты — заявки на фильтры и техподдержка',
      d: (c) =>
        `Телефон ${c.salesPhone ?? ''}, мобильный ${c.mobile ?? ''}, WhatsApp ${c.whatsapp ?? ''}, e-mail ${c.email ?? ''}. Сверка номеров, оптовые цены и экспортные запросы.`,
    },
    ar: {
      t: 'اتصل بنا — استفسارات الفلاتر والدعم الفني',
      d: (c) =>
        `الهاتف ${c.salesPhone ?? ''}، الجوال ${c.mobile ?? ''}، واتساب ${c.whatsapp ?? ''}، البريد ${c.email ?? ''}. مطابقة أرقام القطع وأسعار الكميات واستفسارات التصدير.`,
    },
  },
  faq: {
    zh: {
      t: '常见问题_滤清器采购_正品授权_起订量_交期_质保',
      d: '关于滤清器选型、件号查询、起订量与混批、交期与现货、质保与责任险、出口报关、非标定制的常见问题解答。',
    },
    en: {
      t: 'FAQ — Genuine Parts, MOQ, Lead Time and Warranty',
      d: 'Answers on filter selection, part number matching, minimum order quantity, lead times and stock, warranty and product liability insurance, export documentation and custom builds.',
    },
    'zh-hant': {
      t: '常見問題_濾清器採購_正品授權_起訂量_交期_質保',
      d: '關於濾清器選型、件號查詢、起訂量與混批、交期與現貨、質保與責任險、出口報關、非標客製的常見問題解答。',
    },
    ja: {
      t: 'よくある質問｜純正品・MOQ・納期・保証',
      d: 'フィルター選定、部品番号の照合、最低ロットと混載、納期と在庫、保証と製品賠償責任保険、輸出書類、特注対応についての回答をまとめました。',
    },
    ru: {
      t: 'Вопросы и ответы — оригинальность, MOQ, сроки, гарантия',
      d: 'Ответы о подборе фильтров, сверке номеров, минимальной партии и смешанных заказах, сроках и наличии, гарантии и страховании ответственности, экспорте и нестандартных изделиях.',
    },
    ar: {
      t: 'الأسئلة الشائعة — الأصالة والحد الأدنى والمواعيد والضمان',
      d: 'إجابات عن اختيار الفلاتر ومطابقة الأرقام والحد الأدنى للطلب والمواعيد والتوفر والضمان وتأمين المسؤولية ومستندات التصدير والتصنيع الخاص.',
    },
  },
  news: {
    zh: {
      t: '新闻资讯_滤清器选型指南与运维笔记',
      d: '滤清器选型指南、运维要点与采购防坑经验：空气滤芯更换周期、液压滤芯精度选择、国六重卡柴油滤清器、空压机油气分离器压差、车队库存规划等。',
    },
    en: {
      t: 'News & Guides — Filter Selection and Maintenance Notes',
      d: 'Practical filtration guides: air filter change intervals, hydraulic micron ratings, China VI truck fuel filtration, compressor separator pressure drop and fleet filter stock planning.',
    },
    'zh-hant': {
      t: '新聞資訊_濾清器選型指南與運維筆記',
      d: '濾清器選型指南、運維要點與採購防坑經驗：空氣濾芯更換週期、液壓濾芯精度選擇、國六重卡柴油濾清器、空壓機油氣分離器壓差、車隊庫存規劃等。',
    },
    ja: {
      t: 'ニュース｜フィルター選定ガイドと保守ノート',
      d: 'エアフィルターの交換時期、油圧フィルターのろ過精度、中国VIトラックの燃料ろ過、コンプレッサー油分離器の圧力損失、車両フィルター在庫計画など実務ガイド。',
    },
    ru: {
      t: 'Новости — руководства по подбору и обслуживанию фильтров',
      d: 'Практические материалы: интервалы замены воздушных фильтров, тонкость гидравлических фильтров, топливная фильтрация для China VI, перепад давления маслоотделителя и планирование запасов автопарка.',
    },
    ar: {
      t: 'الأخبار والأدلة — اختيار الفلاتر وصيانتها',
      d: 'أدلة عملية: مواعيد تغيير فلتر الهواء، دقة فلاتر الهيدروليك، ترشيح وقود شاحنات China VI، فرق ضغط فاصل الزيت في الضواغط، وتخطيط مخزون الفلاتر للأساطيل.',
    },
  },
  sitemap: {
    zh: {
      t: '网站地图_全部栏目与件号索引',
      d: '本站全部栏目导航与件号索引，按产品大类列出已收录件号，便于快速定位页面。',
    },
    en: {
      t: 'Sitemap — All Sections and Part Number Index',
      d: 'Every section of this site plus a part number index grouped by application family.',
    },
    'zh-hant': {
      t: '網站地圖_全部欄目與件號索引',
      d: '本站全部欄目導覽與件號索引，按產品大類列出已收錄件號，便於快速定位頁面。',
    },
    ja: {
      t: 'サイトマップ｜全セクションと部品番号索引',
      d: '当サイトの全セクションと、カテゴリー別の部品番号索引。目的のページをすぐに見つけられます。',
    },
    ru: {
      t: 'Карта сайта — все разделы и индекс артикулов',
      d: 'Все разделы сайта и индекс артикулов, сгруппированный по товарным категориям.',
    },
    ar: {
      t: 'خريطة الموقع — كل الأقسام وفهرس الأرقام',
      d: 'جميع أقسام الموقع مع فهرس أرقام القطع مجمّعًا حسب الفئة التطبيقية.',
    },
  },
  notFound: {
    zh: {
      t: '页面不存在',
      d: '你访问的页面不存在或已失效。可以返回首页、使用件号查询，或直接联系我们。',
    },
    en: {
      t: 'Page not found',
      d: 'The page you requested does not exist or has moved. Go back home, use the part finder, or contact us directly.',
    },
    'zh-hant': {
      t: '頁面不存在',
      d: '你造訪的頁面不存在或已失效。可以返回首頁、使用件號查詢，或直接聯絡我們。',
    },
    ja: {
      t: 'ページが見つかりません',
      d: 'お探しのページは存在しないか、移動しました。トップページに戻るか、部品番号検索をご利用いただくか、お問い合わせください。',
    },
    ru: {
      t: 'Страница не найдена',
      d: 'Такой страницы нет или она перемещена. Вернитесь на главную, воспользуйтесь поиском по номеру или напишите нам.',
    },
    ar: {
      t: 'الصفحة غير موجودة',
      d: 'الصفحة المطلوبة غير موجودة أو تم نقلها. عُد إلى الصفحة الرئيسية أو استخدم البحث برقم القطعة أو تواصل معنا.',
    },
  },
}

/**
 * 取页面 SEO 文案
 * @param {string} lang
 * @param {keyof typeof pageMeta} key
 * @param {object} [ctx]
 */
export function pageTitle(lang, key, ctx = {}) {
  const entry = pageMeta[key]
  if (!entry) return ''
  const v = pick(lang, entry).t
  return typeof v === 'function' ? v(ctx) : v
}

export function pageDesc(lang, key, ctx = {}) {
  const entry = pageMeta[key]
  if (!entry) return ''
  const v = pick(lang, entry).d
  return typeof v === 'function' ? v(ctx) : v
}
