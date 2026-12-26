# Verification · 验证

Version 1.0.1 was exercised on macOS (Apple Silicon). Browser tests ran in desktop Chromium (Chrome) with offline mode during analysis and in Playwright WebKit with HTTP(S) blocked. WebKit’s forced offline emulation also prevented local blob workers from starting, so that engine used request interception. The final tests observed zero external page requests. No native Windows, Safari or Edge session was available. Windows support uses the same HTML and browser APIs. This is a functional test, not a formal privacy audit.

- Run the commands in README to test synthetic identities, Office XML, incomplete archives, reparse checks, image orientation, redacted reports, language switching and saved copies.
- For the additional format checks, install reportlab, python-docx, openpyxl, python-pptx, Pillow and PyMuPDF in a development environment. In an empty temporary folder, run test/fixtures.py using its absolute path. Set FIXTURES to that folder and run npm run test:ui from the repository. Run test/verify.py from the temporary folder with arguments chromium webkit.
- Both browser runs used fictional data. Six reduced files per engine were independently reopened. The verifier compared Office parts outside edited properties, JPEG and PNG pixels, and PDF text and page rasters. The test deliberately preserves reviewer-visible content so a human can resolve it.

1.0.1 使用 Apple 芯片 Mac 上的 Chrome 和 Playwright WebKit 测试。Chrome 在检查时模拟断网。WebKit 的模拟断网也会阻断本地工作线程，因此改用拦截 HTTP(S) 的方式。两次正式测试均未观察到外发请求。未使用实体 Windows、Safari 或 Edge 验证。本记录不等于正式隐私审计。

两种浏览器分别导出六种虚构文件的副本，再用独立工具重新打开。比较 Office 未清理的内部文件、两类图片像素、PDF 文字与渲染结果。修订、备注和正文保留给作者复核。

1.0.1 also tests watch-list changes after preparing a copy, the 20-term and 250-finding limits, preserving multiple prepared copies, Office run boundaries and archive comments.

1.0.1 还检查了修改关键词后的下载限制、20 个关键词和 250 条发现的上限、多份副本的保留、Office 分段文字以及压缩包注释。
