// Minimal HTTP server to mock product lookup and UK benchmark fetching.
// Run: node server.js

const http = require("http");
const fs = require("fs");
const path = require("path");
const PORT = process.env.PORT || 8000;

// Simple in-memory dataset to simulate external lookups.
const catalog = [
  {
    url: "https://example.jp/sneaker-1",
    brand: "Asahi",
    name: "Runner 01",
    jpPrice: 12800,
    ukPrice: 95
  },
  {
    url: "https://example.jp/bag-2",
    brand: "Kumo",
    name: "Day Pack",
    jpPrice: 18400,
    ukPrice: 120
  },
  {
    url: "https://example.jp/watch-3",
    brand: "Sora",
    name: "Field Watch",
    jpPrice: 42500,
    ukPrice: 310
  }
];

function json(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*"
  });
  res.end(JSON.stringify(payload));
}

function parseJSONBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(data || "{}"));
      } catch (err) {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(200, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    return res.end();
  }

  if (req.method === "POST" && req.url === "/api/product-lookup") {
    const body = await parseJSONBody(req);
    const { url, name } = body;

    // First try by URL.
    let found = catalog.find((item) => item.url === url);

    // If not found, loosely match by name fragments.
    if (!found && name) {
      const lower = name.toLowerCase();
      found = catalog.find((item) => item.name.toLowerCase().includes(lower) || item.brand.toLowerCase().includes(lower));
    }

    if (found) {
      return json(res, 200, { ok: true, product: found });
    }

    // Fallback: mock a scraped result with slightly random prices.
    const mock = {
      brand: name ? name.split(" ")[0] || "Brand" : "Brand",
      name: name || "Item",
      jpPrice: 15000 + Math.floor(Math.random() * 5000),
      ukPrice: 90 + Math.floor(Math.random() * 60),
      url: url || "n/a"
    };
    return json(res, 200, { ok: true, product: mock, note: "mocked search result" });
  }

  if (req.method === "POST" && req.url === "/api/benchmark") {
    const body = await parseJSONBody(req);
    const { query } = body;
    if (!query) {
      return json(res, 400, { ok: false, message: "query required" });
    }

    // Mock search result: pretend we fetched first UK listing.
    const base = 80 + Math.floor(Math.random() * 120);
    return json(res, 200, {
      ok: true,
      benchmark: {
        retailer: "mock-retailer",
        priceGBP: base,
        title: query,
        url: "https://example.co.uk/search?q=" + encodeURIComponent(query)
      }
    });
  }

  if (req.method === "GET" && req.url === "/health") {
    return json(res, 200, { status: "ok" });
  }

  // Serve static files (index.html and assets).
  if (req.method === "GET") {
    const safePath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const filePath = path.join(__dirname, safePath);
    if (filePath.indexOf(__dirname) !== 0) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end("Not found");
      }
      const ext = path.extname(filePath);
      const type =
        ext === ".html"
          ? "text/html"
          : ext === ".js"
          ? "application/javascript"
          : ext === ".css"
          ? "text/css"
          : "application/octet-stream";
      res.writeHead(200, { "Content-Type": type });
      res.end(data);
    });
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
