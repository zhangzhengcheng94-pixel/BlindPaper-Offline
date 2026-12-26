# BlindPaper · 匿名投稿检查

**Check a journal submission before double-blind peer review.** Drop a local manuscript, figures or a ZIP into an offline page. BlindPaper points to possible identity leaks, lets you add watch terms and can produce metadata-reduced copies for selected formats.

**中英文双语 · 无需安装 · 本地处理**　检查投稿包中的作者信息、修订、隐藏内容和路径。请在投稿前逐条复核。

[Download ZIP · 下载离线包](https://github.com/zhangzhengcheng94-pixel/BlindPaper-Offline/releases/latest) · [中文说明](#中文说明) · [Test notes · 测试记录](docs/TESTS.md)

### 1.0.1 · 离线复查

Changes to watch terms pause report and copy downloads until the next scan. The checker warns about more than 20 distinct terms and checks ZIP comments. Preparing another copy keeps earlier verified copies available until you rescan or clear the list.

修改关键词后请重新检查，再下载报告或副本。超过 20 个不同关键词会提示缩减。检查器新增 ZIP 注释检查，逐个准备副本时保留本轮已经复查的其他副本。

![English interface using fictional samples](docs/en.png)

## Get started

1. Extract the ZIP on your own drive and open **BlindPaper.html** in an up-to-date desktop Chrome or Edge on Windows or Mac. WebKit is also tested. No server, account or package manager is required. The page refuses remote hosting.
2. Try the built-in synthetic sample. For your own files, optionally enter surnames, labs or grant codes (2+ characters, up to 20 terms). Choose files or drop a ZIP. Rescan after changing the watch list.
3. Review each position. A match is a reason to check the original. Keep disclosures required by your journal. Empty results do not guarantee anonymity.
4. If offered, prepare a reduced copy. The second scan runs in memory. Save it under a neutral name, open it, and compare it with your original before submission. A report lists rule types and structural locations without filenames, excerpts or search terms. Clear the session when finished.

| Format | Checks | Copy |
|---|---|---|
| DOCX, XLSX, PPTX | Core properties, comments, changes, hidden content, notes, relationships, common embedded images and text | Selected properties only |
| PDF | Info, XMP, extractable text and annotations | Selected Info / XMP where supported |
| JPEG, PNG | EXIF, IPTC, XMP, comments and text chunks as applicable | Selected metadata blocks when orientation permits |
| TIFF | Selected first-directory tags | Inspect manually |
| Source and text | Home paths, emails, ORCID, repository links, affiliation and funding phrases, watch list | Inspect manually |
| ZIP | Names, unintended files, supported members in archive order | Scan only |

### Limits that matter

- No OCR or identity inference. Human names, author order, self-citations, figures, thumbnails, extra image frames, custom fields, hidden identifiers, annotations and attachments can survive. A reduced copy is **not** a certified anonymization. Signed, encrypted or complex documents may be skipped or altered by rewriting. Never use a rewritten file as proof of a digital signature.
- Only standard Office XML layouts are supported. No legacy binary Office formats or macro-enabled exports. Reports indicate a part / sequence, sheet cell, PDF page, archive index or line where possible. Catalog symbols and XML part names stay in their native technical notation.
- Up to 30 files, 48 MiB each, 160 MiB total. ZIP expansion up to 96 MiB, 2,048 entries, 150 top-level members. One outer ZIP, Office packages allowed inside. Large XML parts, text over 10 MiB, non-Unicode text, PDF pages after 200 and findings after 250 may be omitted. Each job times out after 45 seconds. Incomplete scans require manual review.
- The app uses in-memory workers, bundled dependencies and a restrictive content security policy. No URLs from documents are followed. No telemetry, analytics, server, local listener, upload, AI API or app database. A browser, extension, operating system or synced folder has separate privacy settings. Use a trusted local drive and browser profile with cloud spelling and sync disabled. Never submit sensitive files to a public issue.

## 中文说明

![中文界面，使用虚构案例](docs/zh.png)

1. 下载 ZIP 并解压到本机非同步目录。Windows 或 Mac 用新版 Chrome、Edge 打开 **BlindPaper.html**。可断网运行，无需账号。点右上角切换简体中文或 English。
2. 先体验内置虚构案例。检查自己的稿件时，可输入姓名、机构、项目代号等，再拖入论文或投稿包。修改关键词后点「重新检查」。
3. 点击左侧文件，按右侧提示到原件核对。批注、作者属性、修订、隐藏工作表、讲者备注、外链、邮箱、ORCID 和本机路径等都可能泄露身份。按期刊要求保留必要披露。
4. 可为部分 DOCX、XLSX、PPTX、PDF、JPEG 和 PNG 生成去元数据副本。副本在内存中复查，**不会覆盖原件**。下载后请用中性文件名另存、打开核对。报告去掉了文件名、命中内容和搜索词。结束后点「清空」。
5. TIFF、代码、文本和 ZIP 仅检查。ZIP 按包内顺序编号。无 OCR，不保证识别全部身份线索。不会代为删除正文、批注、修订、隐藏内容、附件或图中署名。电子签名文件请保留原件，必要时从源文件导出审稿版。
6. 支持 30 个文件，每个至多 48 MiB，合计 160 MiB。ZIP 限一层、解压累计 96 MiB、2048 项，检查前 150 份附件。PDF 检查前 200 页，每份文件最多显示 250 个位置。超限、加密、损坏及不支持的格式需人工核对。
7. 应用不上传、不保存扫描历史，不会跟随文中链接。浏览器插件、云端拼写检查和同步文件夹由系统另行控制。**请勿向公开反馈区提交真实稿件。**

## Build & test · 构建与测试

Node 22.13+ with npm. Network access is needed only to provision development dependencies and test browsers. The release HTML needs none. 开发环境下载依赖需要网络，离线成品无需安装依赖。

~~~sh
npm ci --ignore-scripts
npm run build
npm test
npx playwright install chromium webkit
npm run test:ui
~~~

Open dist/BlindPaper.html. The source is MIT. Dependencies retain their own licenses, included in the offline page and download. [License](LICENSE)
