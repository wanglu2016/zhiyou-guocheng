# 工具

## subset_fonts.py：按页面用字裁剪字体

页面使用思源宋体与思源黑体（Noto Serif / Sans CJK SC）。完整字体每个十几 MB，这里只保留页面实际用到的字，生成 woff2，总共约 1 MB。

**什么时候需要运行**：修改了 `index.html` 或 `assets/js/` 里的文字，且新增了此前没有出现过的汉字。否则新字会退回到系统字体显示。

**输入**：Noto CJK 仓库中的子集 OTF。只需取两个子目录：

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/notofonts/noto-cjk.git
cd noto-cjk
git sparse-checkout set Serif/SubsetOTF/SC Sans/SubsetOTF/SC
```

**依赖**：

```bash
pip install fonttools brotli
```

**运行**（在仓库根目录）：

```bash
python3 tools/subset_fonts.py /path/to/noto-cjk
```

脚本读取 `index.html` 与 `assets/js/*.js` 中的全部字符，输出到 `assets/fonts/`：

| 文件 | 字体 | 用字范围 |
|---|---|---|
| serif-400.woff2 | Noto Serif SC Regular | 全部 |
| serif-700.woff2 | Noto Serif SC Bold | 全部 |
| serif-900.woff2 | Noto Serif SC Black | 只含标题（h1、h2、章节号、品牌名） |
| sans-400.woff2 | Noto Sans SC Regular | 全部 |
| sans-500.woff2 | Noto Sans SC Medium | 全部 |

并重写 `assets/fonts/fonts.css`。字体许可为 SIL Open Font License 1.1，见 `assets/fonts/OFL.txt`。

## 重新生成离线包

在仓库根目录：

```bash
rm -rf /tmp/site && mkdir -p /tmp/site
cp -r index.html assets README.md /tmp/site/
cp tools/使用说明.txt /tmp/site/
(cd /tmp/site && zip -qr - .) > download/zhiyou-guocheng-site.zip
```
