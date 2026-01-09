const esbuild = require("esbuild");
const fs = require("fs");
const path = require("path");

const isWatch = process.argv.includes("--watch");

// Build the main plugin code (runs in Figma's sandbox)
// Note: Figma's plugin sandbox uses an older JS engine that doesn't support ES2020+ features
// like nullish coalescing (??) - target ES6 for compatibility
const codeConfig = {
  entryPoints: ["src/code.ts"],
  bundle: true,
  outfile: "dist/code.js",
  target: "es6",
  format: "iife",
  minify: !isWatch,
  sourcemap: isWatch ? "inline" : false,
};

// Build the UI (runs in iframe)
const uiConfig = {
  entryPoints: ["src/ui.tsx"],
  bundle: true,
  outfile: "dist/ui.js",
  target: "es2020",
  format: "iife",
  minify: !isWatch,
  sourcemap: isWatch ? "inline" : false,
  loader: {
    ".tsx": "tsx",
    ".ts": "ts",
  },
  define: {
    "process.env.NODE_ENV": isWatch ? '"development"' : '"production"',
  },
};

// Function to create the HTML file with inlined JS and CSS
async function buildUI() {
  await esbuild.build(uiConfig);

  const jsContent = fs.readFileSync("dist/ui.js", "utf8");
  const cssContent = fs.readFileSync("src/ui.css", "utf8");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${cssContent}</style>
</head>
<body>
  <div id="root"></div>
  <script>${jsContent}</script>
</body>
</html>`;

  fs.writeFileSync("dist/ui.html", html);
  console.log("✅ UI built successfully");
}

async function build() {
  // Ensure dist directory exists
  if (!fs.existsSync("dist")) {
    fs.mkdirSync("dist");
  }

  try {
    await esbuild.build(codeConfig);
    console.log("✅ Plugin code built successfully");

    await buildUI();

    if (isWatch) {
      console.log("👀 Watching for changes...");

      // Watch mode for code
      const codeCtx = await esbuild.context(codeConfig);
      await codeCtx.watch();

      // Watch mode for UI
      const uiCtx = await esbuild.context({
        ...uiConfig,
        plugins: [
          {
            name: "rebuild-html",
            setup(build) {
              build.onEnd(async () => {
                await buildUI();
              });
            },
          },
        ],
      });
      await uiCtx.watch();

      // Watch CSS file
      fs.watch("src/ui.css", async () => {
        console.log("🔄 CSS changed, rebuilding...");
        await buildUI();
      });
    }
  } catch (error) {
    console.error("❌ Build failed:", error);
    process.exit(1);
  }
}

build();
