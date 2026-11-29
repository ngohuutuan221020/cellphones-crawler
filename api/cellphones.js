const cheerio = require("cheerio");

const BASE = "https://cellphones.com.vn";
const SOURCES = {
  sale: `${BASE}/danh-sach-khuyen-mai`,
  popular: `${BASE}/danh-sach-khuyen-mai`,
  featured: `${BASE}/`,
  new: `${BASE}/`,
  all: `${BASE}/danh-sach-khuyen-mai`
};

const CATEGORIES = {
  "dien-thoai": { name: "Điện thoại", url: `${BASE}/dien-thoai` },
  "may-tinh-bang": { name: "Máy tính bảng", url: `${BASE}/may-tinh-bang` },
  "laptop": { name: "Laptop", url: `${BASE}/laptop` },
  "man-hinh-pc": { name: "Màn hình, PC", url: `${BASE}/man-hinh` },
  "dong-ho-am-thanh": { name: "Đồng hồ, âm thanh", url: `${BASE}/dong-ho` },
  "tivi-dien-may": { name: "Tivi, điện máy", url: `${BASE}/tivi` },
  "phu-kien": { name: "Phụ kiện", url: `${BASE}/phu-kien` }
};

const CATEGORY_HINTS = [
  ["dien-thoai", /dien-thoai|iphone|samsung-galaxy|xiaomi|oppo/],
  ["may-tinh-bang", /may-tinh-bang|tablet|ipad/],
  ["laptop", /laptop|macbook/],
  ["man-hinh-pc", /man-hinh|pc-gaming|may-tinh-de-ban|build-pc/],
  ["dong-ho-am-thanh", /dong-ho|apple-watch|tai-nghe|loa|am-thanh/],
  ["tivi-dien-may", /tivi|dien-may|gia-dung|may-giat|tu-lanh/],
  ["phu-kien", /phu-kien|sac|cap|chuot|ban-phim|op-lung/]
];

function text(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function absolute(url) {
  if (!url) return "";
  try { return new URL(url, BASE).href; } catch { return ""; }
}

function numberFromPrice(value) {
  if (value === null || value === undefined) return null;
  const digits = String(value).replace(/[^\d]/g, "");
  return digits ? Number(digits) : null;
}

function classify(url, title, fallback = "phu-kien") {
  const sample = `${url || ""} ${title || ""}`.toLowerCase();
  for (const [slug, pattern] of CATEGORY_HINTS) {
    if (pattern.test(sample)) return slug;
  }
  return fallback;
}

function getImage($, card, anchor) {
  const img = $(card).find("img").first().length ? $(card).find("img").first() : $(anchor).find("img").first();
  if (!img.length) return "";
  const candidates = [
    img.attr("data-src"),
    img.attr("data-lazy-src"),
    img.attr("data-original"),
    img.attr("data-zoom-image"),
    img.attr("src"),
    img.attr("srcset"),
    img.attr("data-srcset")
  ].filter(Boolean);
  for (let candidate of candidates) {
    if (candidate.includes(",")) candidate = candidate.split(",").pop().trim().split(/\s+/)[0];
    if (/^data:image/i.test(candidate) || /placeholder|loading/i.test(candidate)) continue;
    const result = absolute(candidate);
    if (result) return result;
  }
  return "";
}

function parseCard($, anchor, type, fallbackCategory) {
  const a = $(anchor);
  const url = absolute(a.attr("href"));
  if (!url || !/cellphones\.com\.vn/.test(new URL(url).hostname)) return null;
  if (!/(\/[^/]+\.html|\/[^/]+\.html\?|\/product\/)/i.test(url)) return null;

  let card = a.closest("li, article, .product-item, .product, .item-product, .product-info, .product-card");
  if (!card.length) card = a.parent().parent();
  const cardLinks = card.find('a[href*=".html"]').filter((_, el) => {
    const href = absolute($(el).attr("href"));
    return href && href === url;
  });
  if (!card.length || !card.find("img").length) return null;

  const name = text(
    a.attr("title") ||
    a.find("img").attr("alt") ||
    card.find(".product__name, .product-name, .product__title, h3, h4").first().text() ||
    a.text()
  );
  if (!name || name.length < 4) return null;

  const cardText = text(card.text());
  const priceNodes = card.find(
    ".product__price, .product-price, .price, .special-price, .sale-price, .product__price--show"
  );
  let priceText = text(priceNodes.first().text());
  let originalText = text(card.find(
    ".product__price--through, .old-price, .price-old, .product__price--old, del, s"
  ).first().text());

  const priceMatches = [...cardText.matchAll(/([\d.]{5,})\s*đ/gi)].map(match => match[1]);
  const price = numberFromPrice(priceText) || (priceMatches.length ? numberFromPrice(priceMatches[0]) : null);
  const originalPrice = numberFromPrice(originalText) ||
    (priceMatches.length > 1 ? numberFromPrice(priceMatches[1]) : null);
  const discountPercent = originalPrice && price && originalPrice > price
    ? Math.round((1 - price / originalPrice) * 100)
    : 0;

  const categorySlug = classify(url, name, fallbackCategory);
  const category = CATEGORIES[categorySlug]?.name || "Khác";
  return {
    id: url,
    name,
    url,
    image: getImage($, card, a),
    price,
    originalPrice: originalPrice && originalPrice > (price || 0) ? originalPrice : null,
    discountPercent,
    category,
    categorySlug,
    sourceType: type
  };
}

function extractProducts(html, type, fallbackCategory) {
  const $ = cheerio.load(html);
  const found = new Map();

  // Ưu tiên các thẻ sản phẩm, sau đó dùng anchor sản phẩm làm phương án dự phòng.
  const selectors = [
    ".product-item a[href]",
    ".product__item a[href]",
    ".product-card a[href]",
    "li.product a[href]",
    "article a[href]",
    'a[href$=".html"]'
  ];

  for (const selector of selectors) {
    $(selector).each((_, anchor) => {
      const product = parseCard($, anchor, type, fallbackCategory);
      if (product && !found.has(product.url)) found.set(product.url, product);
    });
  }

  // Dự phòng: một số trang render card không có class đồng nhất.
  if (!found.size) {
    $('a[href*=".html"]').each((_, anchor) => {
      const product = parseCard($, anchor, type, fallbackCategory);
      if (product && !found.has(product.url)) found.set(product.url, product);
    });
  }
  return [...found.values()];
}

async function fetchPage(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8"
      }
    });
    if (!response.ok) throw new Error(`CellphoneS trả về HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ success: false, error: "Method not allowed" });

  const type = String(req.query.type || "sale").toLowerCase();
  const categorySlug = String(req.query.category || "all").toLowerCase();
  const limit = Math.min(Math.max(Number(req.query.limit) || 120, 1), 200);

  if (!SOURCES[type]) {
    return res.status(400).json({ success: false, error: "type không hợp lệ: sale, popular, featured, new, all" });
  }

  try {
    const targetUrl = categorySlug !== "all" && CATEGORIES[categorySlug]
      ? CATEGORIES[categorySlug].url
      : SOURCES[type];
    const html = await fetchPage(targetUrl);
    let products = extractProducts(html, type, categorySlug);

    // Với danh mục cụ thể, chỉ giữ sản phẩm có URL hoặc tên khớp danh mục.
    if (categorySlug !== "all") {
      const filtered = products.filter(p => p.categorySlug === categorySlug);
      if (filtered.length) products = filtered;
    }

    if (type === "sale") products = products.filter(p => p.discountPercent > 0);
    if (type === "popular") {
      // Trang khuyến mãi có lựa chọn sắp xếp "Phổ biến"; parser lấy các card xuất hiện trên trang.
      // Không gắn nhãn số lượng bán vì website không công khai con số đó trong HTML.
    }
    if (type === "featured" || type === "new") {
      // Trang chủ có khu vực Hot Trend / Hàng mới; kết quả được giới hạn theo dữ liệu render được.
    }

    products = products.slice(0, limit);
    return res.status(200).json({
      success: true,
      source: "CellphoneS",
      sourceUrl: targetUrl,
      type,
      category: categorySlug,
      count: products.length,
      fetchedAt: new Date().toISOString(),
      note: type === "popular"
        ? "Danh sách lấy từ trang khuyến mãi; thứ tự phổ biến cần xác minh theo HTML thực tế của CellphoneS."
        : "Dữ liệu được đọc từ HTML công khai của CellphoneS; một số khối tải động có thể không xuất hiện khi cào HTML.",
      products
    });
  } catch (error) {
    return res.status(502).json({
      success: false,
      source: "CellphoneS",
      error: error.name === "AbortError" ? "CellphoneS phản hồi quá thời gian." : error.message
    });
  }
};
